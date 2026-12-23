// Everything the dashboard can do to the site. The computer version and the online
// version both use this file, so they always behave the same.
import { slug, dur } from './site.mjs';

const int = v => { const n = Math.round(+v); if (!(n > 0 && n < 20000)) throw new Error('The image size is not valid.'); return n; };
const line = s => String(s || '').replace(/\s+/g, ' ').trim();
const rand = () => Math.random().toString(16).slice(2, 6).padEnd(4, '0');
const latin = b => String.fromCharCode(...b);

// env: site, lock(fn), change(fn), getUp(id), first(upload, n) -> bytes, trashList(), bringBack(id), toVersion(sha) -> name
export function makeActions({ site, lock, change, getUp, first, trashList, bringBack, toVersion }) {
  const readUp = async id => {
    const u = getUp(id);
    if (/^(webp|jpg|png)$/.test(u.ext)) { const b = await first(u, 12); const ok = u.ext === 'webp' ? latin(b.slice(8, 12)) === 'WEBP' : u.ext === 'jpg' ? b[0] === 0xff && b[1] === 0xd8 : b[1] === 0x50; if (!ok) throw new Error('The image file is not valid.'); }
    return u;
  };
  const readVid = id => { const v = getUp(id); if (!v.video) throw new Error('The video is still being prepared.'); return v; };
  async function placeItem(kind, it) {
    const name = slug(it.title);
    if (it.video) {
      const v = readVid(it.video), p = site.place((await readUp(it.poster)).file, 'assets/work/poster', name, 'webp');
      return { media: site.place(v.file, 'assets/work/video', name, 'mp4'), poster: p, thumb: p, w: int(it.w), h: int(it.h), duration: dur(v.sec), video: true };
    }
    if (kind === 'design') return { media: site.place((await readUp(it.full)).file, 'assets/My Designs', name, 'webp'), w: int(it.fw), h: int(it.fh), bg: it.bg };
    const dir = kind === 'visual' ? 'assets/work/visuals' : 'assets/work/posts';
    const media = site.place((await readUp(it.full)).file, dir, name, 'webp');
    return { media, thumb: site.place((await readUp(it.thumb)).file, dir, media.split('/').pop().replace(/\.webp$/, '') + '-sm', 'webp'), w: int(it.w), h: int(it.h) };
  }
  const nameOf = it => it.design ? it.design.t : it.i.title;

  return {
    ping: async () => ({}),
    archive: () => lock(async () => site.archive()),
    inspect: b => lock(async () => site.inspect(b.page, b.ids)),
    sections: b => lock(async () => site.sections(b.page)),
    details: () => lock(async () => site.details()),
    files: () => lock(async () => site.files()),
    trash: () => lock(async () => (await trashList()).map(t => ({ id: t.id, label: t.label, date: t.date, thumb: t.thumb }))),
    add: b => change(async () => {
      const sec = site.archive().sections.find(s => s.key === b.section); if (!sec) throw new Error('Section not found');
      if (!b.items?.length) throw new Error('Choose a file first.');
      const items = [];
      for (const i of b.items) { const title = line(i.title); if (!title) throw new Error('Give every item a title.'); items.push({ title, tools: line(i.tools), ...await placeItem(sec.kind, { ...i, title }) }); }
      for (const i of items) if (!!i.video !== ['film', 'reel'].includes(sec.kind)) throw new Error('This file cannot go in this section.');
      site.addItems(b.section, items, b.where);
      if (b.feature) for (const i of items) site.feature(i.media, true);
      return { msg: items.length === 1 ? `Add: ${items[0].title}` : `Add: ${items.length} items (${sec.name})` };
    }),
    edit: b => change(async () => {
      const it = site.byMedia(b.media), kind = it.design ? 'design' : it.i.kind; let files;
      if (b.files) {
        if (!it.design && it.i.video) {
          files = {}; const n = slug(b.title);
          if (b.files.video) { const v = readVid(b.files.video); files.media = site.place(v.file, 'assets/work/video', n, 'mp4'); files.duration = dur(v.sec); }
          if (b.files.poster) { files.poster = files.thumb = site.place((await readUp(b.files.poster)).file, 'assets/work/poster', n, 'webp'); files.w = int(b.files.w); files.h = int(b.files.h); }
        } else files = await placeItem(kind, { ...b.files, title: b.title });
      }
      site.editItem(b.media, { title: b.title, tools: b.tools, files });
      return { msg: `Edited: ${b.title}` };
    }),
    remove: b => change(async () => { const trash = site.removeItem(b.media); return { msg: `Delete: ${trash.label}`, trash }; }),
    move: b => change(async () => { const it = site.byMedia(b.media); site.moveItem(b.media, b.section, b.index); return { msg: `Moved: ${nameOf(it)}` }; }),
    feature: b => change(async () => { const it = site.byMedia(b.media); site.feature(b.media, b.on); return { msg: `${b.on ? 'Added to home page' : 'Removed from home page'}: ${nameOf(it)}` }; }),
    fields: b => change(async () => {
      for (const c of b.changes) if (c.type === 'image') {
        const n = slug(c.name || 'photo') + '-' + rand(), seen = new Map(); c.files = [];
        for (const f of c.uploads) { const u = await readUp(f.up); if (!seen.has(f.up)) seen.set(f.up, site.place(u.file, 'assets/uploads', n + '-' + int(f.w), 'webp')); c.files.push({ role: f.role, w: int(f.w), h: int(f.h), path: seen.get(f.up) }); }
      }
      site.setFields(b.page, b.rev, b.changes); return { msg: `Edited: ${String(b.name || 'text').slice(0, 60)}` };
    }),
    block: b => change(async () => { const r = site.block(b.page, b.rev, b.id, b.op); return { msg: `${{ copy: 'Copy', remove: 'Delete', up: 'Moved up', down: 'Moved down' }[b.op] || 'Edited'}: ${r.label}`, trash: r.trash }; }),
    section: b => change(async () => { const n = site.section(b.page, b.rev, b.id, b.op); return { msg: `${{ hide: 'Section hidden', show: 'Section shown', up: 'Section moved up', down: 'Section moved down', copy: 'Section copied', remove: 'Section deleted' }[b.op]}: ${n}` }; }),
    project: b => change(async () => { const key = site.addProject(b); return { msg: `New project: ${b.title}`, result: 'popup:' + key }; }),
    setDetails: b => change(async () => { site.setDetails(b); return { msg: 'Contact / Google details changed' }; }),
    setFile: b => change(async () => {
      const f = site.files().find(x => x.id === b.id); if (!f) throw new Error('File not found');
      for (const [i, p] of f.files.entries()) {
        const u = f.type === 'video' ? readVid(b.uploads[i]) : await readUp(b.uploads[i]);
        if (f.type === 'pdf' && latin(await first(u, 5)) !== '%PDF-') throw new Error('This is not a PDF file.');
        if (f.type === 'image' && u.ext !== p.split('.').pop()) throw new Error('The image format is not right.');
        site.io.put(u.file, p);
        if (f.id === 'reel') site.reelTime(u.sec);
      }
      return { msg: `File replaced: ${f.name}` };
    }),
    restore: b => change(async () => {
      const t = (await trashList()).find(x => x.id === b.id); if (!t) throw new Error('This is no longer in Trash.');
      await bringBack(t.id); site.restore(t);
      return { msg: `Restored: ${t.label}`, restored: t.id };
    }),
    version: b => change(async () => {
      if (!/^[a-z0-9]{8,40}$/.test(b.sha)) throw new Error('Version not found');
      return { msg: `Restored version: ${await toVersion(b.sha)}` };
    })
  };
}

// ---------- notes kept in the change history ----------
// Trash is stored with the change that deleted something, so every computer and phone sees the same Trash.
const b64 = s => btoa(latin1(new TextEncoder().encode(s))), latin1 = b => { let o = ''; for (let i = 0; i < b.length; i += 8192) o += String.fromCharCode(...b.subarray(i, i + 8192)); return o; };
const un64 = s => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));
export const message = (msg, id, { trash, restored } = {}) => `${msg.replace(/\s*\n\s*/g, ' ')}\n\nDash-Id: ${id}\n${trash ? `Dash-Trash: ${b64(JSON.stringify(trash))}\n` : ''}${restored ? `Dash-Restored: ${restored}\n` : ''}`;
export const notes = body => {
  const get = k => new RegExp(`^Dash-${k}: (.+)$`, 'm').exec(body)?.[1].trim(); let trash;
  try { const t = get('Trash'); trash = t && JSON.parse(un64(t)); } catch { /* not readable */ }
  return { dash: get('Id'), trash, restored: get('Restored') };
};
// log: newest first
export const trashOf = log => { const back = new Set(log.map(c => c.restored).filter(Boolean)); return log.filter(c => c.trash && !back.has(c.dash)).map(c => ({ ...c.trash, id: c.dash, date: c.time })); };
