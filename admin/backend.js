// The online version: runs in the browser and saves straight to GitHub.
import { OWNER, REPO, SITE } from './config.js';
import * as gh from './github.js';
import { Store } from './store.js';
import { Site } from './lib/site.mjs';
import { makeActions } from './lib/actions.mjs';
import { toMp4, toWebp } from './codecs.js';

const store = new Store(), site = new Site(store), up = new Map(), jobs = new Map(), kept = {}, pages = new Map(), urls = new WeakMap();
let online = true, clash = '';
const urlOf = b => { if (!urls.has(b)) urls.set(b, URL.createObjectURL(b)); return urls.get(b); };
const getUp = id => { const u = up.get(id); if (!u) throw new Error('The upload was not found. Choose the file again.'); return u; };
let queue = Promise.resolve();
const lock = fn => { const p = queue.then(fn); queue = p.catch(() => {}); return p; };
const commit = (msg, extra) => { site.bump(store.changed()); return store.commit(msg, extra); };
const state = async () => ({ drafts: [...store.drafts].reverse().map(d => ({ sha: d.id, text: d.msg, time: d.time })), redo: store.redo.length, online, clash, pages: site.pages(), ...site.counts() });
const change = fn => lock(async () => {
  const before = { drafts: [...store.drafts], redo: store.redo };
  try {
    const { msg, trash, restored, result } = await fn();
    if (commit(msg, { trash, restored })) store.redo = [];
    await store.save(); return { result, state: await state() };
  } catch (e) { store.pending = new Map(); Object.assign(store, before); throw e; }
});
async function refresh(skip) {
  try { online = true; clash = ''; if (await store.sync(skip)) { site.finish(); commit('Counts update'); await store.save(); } }
  catch (e) { store.pending = new Map(); if (e instanceof gh.SignedOut) throw e; if (e.clash) clash = e.message; else online = false; throw e; }
}
const api = {
  ...makeActions({ site, lock, change, getUp, first: async (u, n) => new Uint8Array(await u.file.slice(0, n).arrayBuffer()), trashList: () => store.trash(), bringBack: id => store.bringBack(id), toVersion: id => store.toVersion(id) }),
  state: () => lock(state),
  history: () => lock(async () => [...store.mine().map(c => ({ ...c, live: false })), ...(await store.log()).map(c => ({ ...c, live: true }))].slice(0, 60).map(c => ({ sha: c.sha, text: c.subject.replace(/^Dashboard: /, ''), time: c.time, live: c.live }))),
  undo: () => lock(async () => { if (!store.drafts.length) throw new Error('Nothing to undo. Use "History" to go back on something already published.'); store.redo.push(store.drafts.pop()); await store.save(); return { state: await state() }; }),
  redo: () => lock(async () => { if (!store.redo.length) throw new Error('Nothing to redo.'); store.drafts.push(store.redo.pop()); await store.save(); return { state: await state() }; }),
  sync: b => lock(async () => { await refresh(b.skip); return { state: await state() }; }),
  publish: b => lock(async () => {
    if (b.confirm !== true) throw new Error('Confirm the publish first.');
    if ([...store.drafts].reverse().map(d => d.id).join() !== String(b.drafts)) throw new Error('The list of changes is different now. Check it again, then publish.');
    if (!store.drafts.length) throw new Error('There is nothing new to publish.');
    for (let i = 0; ; i++) {
      B.say('Checking the live site…'); await refresh();
      if (store.drafts.length) {
        const n = store.drafts.length; site.sitemap([...new Set(store.drafts.flatMap(d => Object.keys(d.files)))]); commit('Update sitemap date'); await store.save();
        try { await store.publish(t => B.say(t)); } catch (e) { if (store.drafts.length > n) store.drafts.pop(); if (i < 2 && [409, 422].includes(e.status)) continue; await store.save(); throw e; }
      }
      await store.save(); return { state: await state() };
    }
  }),
  convert: async b => {
    if (jobs.has(b.id)) return {}; const u = getUp(b.id), job = { pct: 0 }; jobs.set(b.id, job);
    toMp4(u.file, b.max === 1920 ? 1920 : 1280, job).then(r => { Object.assign(u, { file: r.blob, ext: 'mp4', sec: r.sec, w: r.w, h: r.h, video: true }); Object.assign(job, { done: true, pct: 100, w: r.w, h: r.h, sec: r.sec, size: r.blob.size }); }, e => job.error = e.message);
    return {};
  },
  job: async b => jobs.get(b.id) || { error: 'Job not found' }
};

const PATHS = { home: '', work: 'work.html', blog: 'blog.html', cv: 'assets/resume.html' }, TYPE = { js: 'text/javascript', css: 'text/css' };
let overlay;
addEventListener('message', async e => {
  const p = [...pages].find(([f]) => f.contentWindow === e.source)?.[1]; if (!p) return;
  if (e.data?.keep) kept[e.data.keep[0]] = e.data.keep[1];
  if (!e.data?.boot) return;
  try {
    overlay ??= await (await fetch('overlay.js')).text();
    const m = await lock(async () => {
      const files = new Map(store.recent);
      for (const d of store.drafts) for (const [f, v] of Object.entries(d.files)) if (v instanceof Blob) files.set(f, v); else files.delete(f);
      return { html: site.render(p.key, { edit: p.edit }), base: SITE + (p.key === 'cv' ? 'assets/' : ''), site: SITE, raw: gh.rawUrl(store.base.sha, ''), kept, files: [...files].filter(([f]) => !(f in TYPE)), texts: [...['script.js', 'showreel.js', 'styles.css'].filter(f => store.exists(f)).map(f => [f, store.read(f), TYPE[f.split('.').pop()]]), ['/__overlay.js', overlay, TYPE.js]] };
    });
    e.source.postMessage(m, '*');
  } catch (x) { console.error(x); }
});

let frames = 0;
export const B = {
  online: true, say: () => {},
  async call(name, body = {}) {
    if (!Object.hasOwn(api, name)) throw new Error('Not found');
    try { return await api[name](body); } catch (e) { if (e instanceof gh.SignedOut) { gh.signOut(); await B.login(e.message); return B.call(name, body); } throw e; }
  },
  async upload(blob, ext, onp) { if (!/^(webp|jpg|png|pdf|mp4|mov|m4v|webm|mkv|avi)$/.test(ext)) throw new Error('This file type is not supported.'); if (ext === 'pdf' && blob.size > 35e6) throw new Error('This PDF is too large. Choose one under 35 MB.'); const id = crypto.randomUUID(); up.set(id, { file: blob, ext }); onp?.(1); return id; },
  tmp: id => urlOf(getUp(id).file),
  src(p) { const v = store.get(p) ?? null, b = v instanceof Blob ? v : store.recent.get(p); return b ? urlOf(b) : v?.from ? gh.rawUrl(v.from, p) : new URL('../' + p.split('/').map(encodeURIComponent).join('/'), location.href).href; },
  fresh: p => B.src(p),
  show(frame, key, { edit = false } = {}) { for (const f of pages.keys()) if (!f.isConnected && f !== frame) pages.delete(f); pages.set(frame, { key, edit }); frame.setAttribute('sandbox', 'allow-scripts'); frame.src = 'frame.html?' + ++frames; },
  fromPage: e => e.origin === 'null',
  webp: toWebp,
  async signOut() { gh.signOut(); location.reload(); },
  // Opens the dashboard: sign in, load the site, bring in anything published elsewhere.
  async start(wait) {
    if (navigator.locks) await new Promise(res => { navigator.locks.request('portfolio-admin', { ifAvailable: true }, async l => { if (l) { res(); return new Promise(() => {}); } wait('The dashboard is already open in another tab. Close that tab and this one will continue.'); navigator.locks.request('portfolio-admin', () => { res(); return new Promise(() => {}); }); }); });
    if (!gh.signedIn()) await B.login();
    wait('Loading your site…'); navigator.storage?.persist?.();
    for (;;) {
      try { await store.open(); break; } catch (e) { if (e instanceof gh.SignedOut) { gh.signOut(); await B.login(e.message); } else { wait(e.message); await new Promise(r => setTimeout(r, 4000)); } }
    }
    await lock(refresh).catch(async e => { if (e instanceof gh.SignedOut) { gh.signOut(); await B.login(e.message); await lock(refresh).catch(() => {}); } });
    // Look for changes published from the computer when coming back to this tab.
    let seen = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - seen > 60000 && !B.busy?.()) { seen = Date.now(); const was = store.base.sha; B.call('sync').then(r => B.changed?.(r.state, was !== store.base.sha), () => {}); } });
  },
  login(note = '') {
    const url = 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({ name: 'Portfolio dashboard', description: 'Lets the online dashboard change my portfolio site', target_name: OWNER, expires_in: '366', contents: 'write' });
    const box = document.createElement('div'); box.id = 'login';
    box.innerHTML = `<form><h1>Sign in to your dashboard</h1><p class="hint">You sign in with an access key from your own GitHub account. You make it once, and only this device keeps it.</p><p class="err" role="alert"></p>
      <ol><li><span>Open GitHub. The form is already filled in.</span><a class="btn main" target="_blank" rel="noopener">Open GitHub</a></li>
      <li><span>Under <b>Repository access</b>, choose <b>Only select repositories</b> and pick <b class="repo"></b>.</span></li>
      <li><span>Press <b>Generate token</b> at the bottom, then copy the key.</span></li>
      <li><input type="text" autocomplete="username" hidden><label for="key">Paste the key here</label><input id="key" type="password" autocomplete="current-password" autocapitalize="off" spellcheck="false" placeholder="github_pat_..." required></li></ol>
      <label class="check"><input type="checkbox" checked> Keep me signed in on this device</label><button class="main" type="submit">Sign in</button>
      <p class="hint">Never share this key. Anyone who has it can change your site. You can delete it on GitHub at any time.</p></form>`;
    box.querySelector('a').href = url; box.querySelector('[autocomplete=username]').value = OWNER; box.querySelector('.repo').textContent = REPO; box.querySelector('.err').textContent = note;
    document.querySelector('dialog[open]')?.close(); document.body.append(box);
    return new Promise(res => box.querySelector('form').onsubmit = async e => {
      e.preventDefault(); const b = box.querySelector('button'), err = box.querySelector('.err'); b.disabled = true; b.textContent = 'Signing in…'; err.textContent = '';
      try { await gh.signIn(box.querySelector('#key').value, box.querySelector('[type=checkbox]').checked); box.remove(); res(); } catch (x) { err.textContent = x.message; err.scrollIntoView({ block: 'center' }); } finally { b.disabled = false; b.textContent = 'Sign in'; }
    });
  }
};
// A picture published a moment ago may not be on the live site yet. Show GitHub's copy meanwhile.
document.addEventListener('error', e => { const t = e.target, here = new URL('../', location.href).href; if (t instanceof HTMLImageElement && t.src.startsWith(here) && !t.dataset.again && store.base) { t.dataset.again = 1; t.src = gh.rawUrl(store.base.sha, '') + t.src.slice(here.length); } }, true);
