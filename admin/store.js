// The site in memory, plus the changes that are not live yet. Those are kept on this device until published.
import * as gh from './github.js';
import { merge3 } from './lib/merge.mjs';
import { message, notes, trashOf } from './lib/actions.mjs';
import { isText } from './lib/site.mjs';

const db = new Promise((res, rej) => { const r = indexedDB.open('portfolio-admin', 1); r.onupgradeneeded = () => r.result.createObjectStore('work'); r.onsuccess = () => res(r.result); r.onerror = () => rej(new Error('This browser is not letting the dashboard save your work. Turn off private browsing and try again.')); });
const idb = async (mode, fn) => { const t = (await db).transaction('work', mode), q = fn(t.objectStore('work')); return new Promise((res, rej) => { t.oncomplete = () => res(q.result); t.onerror = t.onabort = () => rej(new Error('This device is out of space, so the change was not saved. Free some space and try again.')); }); };
const newId = () => [...crypto.getRandomValues(new Uint8Array(6))].map(b => b.toString(16).padStart(2, '0')).join('');
const same = (a, b) => a === b || (a == null && b == null) || (!!a?.sha && a.sha === b?.sha);

export class Store {
  base = null; drafts = []; redo = []; pending = new Map(); recent = new Map(); logs = null;

  // ---------- files, as the site code sees them ----------
  at(f, n = this.drafts.length, drafts = this.drafts, base = this.base) {
    for (let i = n - 1; i >= 0; i--) if (f in drafts[i].files) return drafts[i].files[f];
    return base.texts.get(f) ?? base.tree.get(f) ?? null;
  }
  get(f) { return this.pending.has(f) ? this.pending.get(f) : this.at(f); }
  read(f) { const v = this.get(f); if (typeof v !== 'string') throw new Error('Wrong file path'); return v; }
  write(f, s) { this.pending.set(f, s); }
  exists(f) { return this.get(f) !== null; }
  list() { return [...new Set([...this.base.tree.keys(), ...this.drafts.flatMap(d => Object.keys(d.files)), ...this.pending.keys()])].filter(f => this.exists(f)); }
  size(f) { const v = this.get(f); return typeof v === 'string' ? v.length : v.size; }
  remove(f) { this.pending.set(f, null); }
  put(blob, f) { this.pending.set(f, blob); }

  // ---------- keeping changes ----------
  changed() { return [...this.pending].filter(([f, v]) => !same(v, this.at(f))).map(([f]) => f); }
  commit(msg, extra = {}) {
    const files = Object.fromEntries(this.changed().map(f => [f, this.pending.get(f)])); this.pending = new Map();
    if (!Object.keys(files).length) return null;
    const d = { id: newId(), msg, time: Date.now(), files, ...extra }; this.drafts.push(d); return d.id;
  }
  save() { return idb('readwrite', s => s.put({ base: this.base, drafts: this.drafts, redo: this.redo }, 'work')); }
  async open() {
    const w = await idb('readonly', s => s.get('work'));
    if (!w?.base) { this.base = await this.load(await gh.head()); return; }
    // Work saved by an older dashboard does not hold the text of every page yet.
    await Promise.all([...w.base.tree.keys()].filter(f => isText(f) && !w.base.texts.has(f)).map(async f => w.base.texts.set(f, await gh.text(w.base.sha, f))));
    for (const d of [...w.drafts, ...w.redo]) for (const [f, v] of Object.entries(d.files)) if (isText(f) && v && typeof v === 'object') d.files[f] = await gh.text(v.from || w.base.sha, f);
    Object.assign(this, w);
  }
  async load(sha) {
    const tree = await gh.tree(sha), names = [...tree.keys()].filter(isText), old = this.base;
    const texts = new Map(await Promise.all(names.map(async f => [f, old?.texts.has(f) && old.tree.get(f)?.sha === tree.get(f).sha ? old.texts.get(f) : await gh.text(sha, f)])));
    return { sha, tree, texts };
  }
  async log() { if (this.logs?.sha !== this.base.sha) this.logs = { sha: this.base.sha, list: (await gh.log(this.base.sha)).map(c => ({ ...c, ...notes(c.body) })) }; return this.logs.list; }
  mine() { return [...this.drafts].reverse().map(d => ({ sha: d.id, dash: d.id, subject: 'Dashboard: ' + d.msg, time: d.time, trash: d.trash, restored: d.restored })); }
  async trash() { return trashOf([...this.mine(), ...await this.log()]); }

  // Put the unpublished changes on top of whatever is live now. Returns true when something new came in.
  // skip: id of a change to leave out, because it clashes with something newer.
  async sync(skip) {
    const sha = await gh.head(); if (sha === this.base.sha) return false;
    const base = await this.load(sha), old = this.drafts, out = [];
    for (const f of this.recent.keys()) if (base.tree.get(f)?.sha !== this.base.tree.get(f)?.sha) this.recent.delete(f);
    if (old.length) {
      // If a publish went through but its answer got lost, those changes are already live.
      const live = new Set((await gh.log(sha, 1)).map(c => notes(c.body).dash));
      if (old.every(d => live.has(d.id))) { this.base = base; this.drafts = []; this.redo = []; return true; }
    }
    for (const [i, d] of old.entries()) {
      if (d.id === skip) continue;
      const files = {};
      for (const [f, v] of Object.entries(d.files)) {
        const was = this.at(f, i, old), now = this.at(f, out.length, out, base); let next = v;
        if (!same(was, now) && !same(v, now)) {
          next = [was, now, v].every(x => typeof x === 'string') ? merge3(now, was, v, f) : undefined;
          if (next === null || next === undefined) throw Object.assign(new Error(`Your change "${d.msg}" touches the same place as something newer on the live site, so the two cannot be combined. Your work is safe.`), { clash: d.id });
        }
        if (!same(next, now)) files[f] = next;
      }
      if (Object.keys(files).length) out.push({ ...d, files });
    }
    this.base = base; this.drafts = out; this.redo = []; return true;
  }

  // Sends every change to GitHub, then moves the live site to them in one step.
  async publish(say) {
    let parent = this.base.sha, done = 0; const files = this.drafts.flatMap(d => Object.entries(d.files).filter(([, v]) => v instanceof Blob));
    this.sent ??= new WeakMap();
    for (const d of this.drafts) {
      const list = [];
      for (const [path, v] of Object.entries(d.files)) {
        if (typeof v === 'string') list.push({ path, content: v });
        else if (v instanceof Blob) { say(`Sending file ${++done} of ${files.length}…`); if (!this.sent.has(v)) this.sent.set(v, await gh.putBlob(v)); list.push({ path, sha: this.sent.get(v) }); }
        else list.push({ path, sha: v ? v.sha : null });
      }
      parent = await gh.commit(parent, message('Dashboard: ' + d.msg, d.id, d), list);
    }
    say('Going live…');
    await gh.moveMain(parent);
    // The live site takes a minute or two to update, so keep showing the new files from here until then.
    for (const d of this.drafts) for (const [f, v] of Object.entries(d.files)) if (v instanceof Blob) this.recent.set(f, v); else if (typeof v !== 'string') this.recent.delete(f);
    const drafts = this.drafts; this.drafts = []; this.redo = [];
    try { this.base = await this.load(parent); } catch (e) { this.drafts = drafts; throw e; }
  }

  async bringBack(id) {
    const n = this.drafts.findIndex(d => d.id === id);
    if (n >= 0) { for (const [f, v] of Object.entries(this.drafts[n].files)) if (v === null && !this.exists(f)) this.pending.set(f, this.at(f, n)); return; }
    const c = (await this.log()).find(x => x.dash === id), [a, b] = await Promise.all([gh.tree(c.parent), gh.tree(c.sha)]);
    for (const [f, v] of a) if (!b.has(f) && !this.exists(f)) this.pending.set(f, isText(f) ? await gh.text(c.parent, f) : { ...v, from: c.parent });
  }
  async toVersion(id) {
    const n = this.drafts.findIndex(d => d.id === id);
    if (n >= 0) { for (const d of this.drafts.slice(n + 1)) for (const f in d.files) this.pending.set(f, this.at(f, n + 1)); return this.drafts[n].msg; }
    const c = (await this.log()).find(x => x.sha === id); if (!c) throw new Error('Version not found');
    const t = await gh.tree(c.sha), keep = f => /^(_dashboard|admin)\//.test(f);
    for (const f of new Set([...this.base.tree.keys(), ...this.drafts.flatMap(d => Object.keys(d.files))])) if (!keep(f) && !t.has(f) && this.exists(f)) this.pending.set(f, null);
    for (const [f, v] of t) if (!keep(f)) { if (isText(f)) this.pending.set(f, this.base.tree.get(f)?.sha === v.sha ? this.base.texts.get(f) : await gh.text(c.sha, f)); else if (!same(this.get(f), v)) this.pending.set(f, { ...v, from: c.sha }); }
    return c.subject.replace(/^Dashboard: /, '');
  }
}
