import { B } from './backend.js';
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) { if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k in e && !k.startsWith('aria') && k !== 'list' && k !== 'form') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat(9).filter(k => k !== null && k !== undefined && k !== false)); return e;
};
const ico = n => el('i', { class: 'fas fa-' + n, 'aria-hidden': 'true' });
const view = $('#view'), dlg = $('#dlg');
let S = {}, route = 'archive', leave = null;

async function call(name, body) {
  const j = await B.call(name, body);
  if (j.state) { S = j.state; paint(); }
  return j;
}
let tt; const toast = (m, bad) => { clearTimeout(tt); $('#toast').replaceChildren(el('div', { class: bad ? 'bad' : '' }, m)); tt = setTimeout(() => $('#toast').replaceChildren(), bad ? 9000 : 3500); };
// Runs an action from a button: no double clicks, and errors always shown.
const act = (fn) => async e => { const b = e?.currentTarget; if (b?.disabled) return; if (b) b.disabled = true; try { await fn(e); } catch (x) { toast(x.message, true); } finally { if (b?.isConnected) b.disabled = false; paint(); } };
const src = p => B.src(p);
const phone = matchMedia('(max-width:820px)');
const kb = n => n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1e3)) + ' KB';
const when = t => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function open(title, body, foot, small) {
  dlg.className = small ? 'small' : '';
  dlg.replaceChildren(el('div', { class: 'dh' }, el('h2', { style: 'font-size:1.2rem', id: 'dt' }, title), el('button', { type: 'button', class: 'quiet', onclick: () => dlg.close(), 'aria-label': 'Close' }, ico('xmark'))), el('div', { class: 'db' }, body), foot ? el('div', { class: 'df' }, foot) : '');
  dlg.setAttribute('aria-labelledby', 'dt'); if (!dlg.open) dlg.showModal();
}
const ask = (title, text, yes, cls = 'main', no = 'Cancel') => new Promise(res => {
  let v = false; open(title, el('p', {}, text), [el('button', { type: 'button', onclick: () => dlg.close() }, no), el('button', { type: 'button', class: cls, onclick: () => { v = true; dlg.close(); } }, yes)], true);
  dlg.addEventListener('close', () => res(v), { once: true });
});

// ---------- frame ----------
const NAV = () => [['archive', 'layer-group', 'Work archive'], null, ...(S.pages || []).map(p => ['page:' + p.key, { home: 'house', work: 'images', blog: 'book-open', cv: 'file-lines' }[p.key] || 'window-restore', p.name]), null, ['files', 'photo-film', 'Photos and files'], ['details', 'address-card', 'Contact and Google'], null, ['trash', 'trash-can', 'Trash'], ['history', 'clock-rotate-left', 'History'], ...(B.signOut ? [null, ['out', 'right-from-bracket', 'Sign out']] : [])];
function paint() {
  if (S.setup) return;
  $('#nav').replaceChildren(...NAV().map(n => n ? el('button', { type: 'button', 'aria-current': route === n[0] ? 'page' : null, onclick: () => n[0] === 'out' ? signOut() : go(n[0]) }, ico(n[1]), el('span', {}, phone.matches ? n[2].replace('Project detail: ', '') : n[2])) : el('hr')));
  const n = S.drafts?.length || 0, st = $('#status');
  st.className = n ? 'drafts' : ''; st.textContent = (n ? `${n} ${n === 1 ? 'change' : 'changes'} not live yet` : 'Everything is live') + (S.online === false ? '. No internet connection' : '');
  $('#undo').disabled = !n; $('#redo').disabled = !S.redo; $('#publish').disabled = !n;
  $('#undo').title = n ? S.drafts[0].text : '';
  const pg = route.startsWith('page:') ? route.slice(5) : route === 'archive' ? 'work' : 'home';
  if (B.link) $('#open').href = B.link(pg); else { $('#open').removeAttribute('target'); $('#open').href = '#preview'; $('#open').onclick = e => { e.preventDefault(); preview(pg); }; }
}
async function signOut() {
  if (leave && !(await leave())) return;
  if (await ask('Sign out?', S.drafts?.length ? 'Changes that are not live yet stay saved on this device until you sign in again.' : 'You will need your access key to sign in again.', 'Sign out')) B.signOut();
}
// Full screen preview for the online version. Links between the pages work inside it.
let V;
function preview(key) {
  const fr = el('iframe', { title: 'Site preview' }), box = el('div', { class: 'frame' }, fr); let wide = phone.matches ? 0 : 1280;
  const fit = () => { const w = wide || box.clientWidth, k = Math.min(1, box.clientWidth / w), x = w === 1280 ? box.clientWidth / k : w; fr.style.cssText = `width:${x}px;height:${box.clientHeight / k}px;transform:scale(${k});left:${Math.max(0, (box.clientWidth - x * k) / 2)}px`; };
  const seg = el('div', { class: 'row seg' }), segs = () => seg.replaceChildren(...[[1280, 'Computer'], [390, 'Mobile']].map(([w, n]) => el('button', { type: 'button', 'aria-pressed': String((wide || 390) === w), onclick: () => { wide = w; fit(); segs(); } }, n))); segs();
  V = { fr, show: k => { V.key = k; B.show(fr, k); } };
  dlg.className = 'full'; dlg.removeAttribute('aria-labelledby'); dlg.setAttribute('aria-label', 'Preview');
  dlg.replaceChildren(el('div', { class: 'row between' }, el('b', {}, 'Preview'), seg, el('button', { type: 'button', onclick: () => dlg.close() }, ico('xmark'), 'Close')), box);
  if (!dlg.open) dlg.showModal(); new ResizeObserver(fit).observe(box); fit(); V.show(key);
  dlg.addEventListener('close', () => { V = null; fr.remove(); }, { once: true });
}
async function go(r, force) {
  if (!force && leave && !(await leave())) return;
  leave = null; route = r; location.hash = r; paint(); view.className = ''; view.scrollTop = 0;
  try { await ({ archive, files, details, trash, history: hist }[r] || (() => page(r.slice(5))))(); } catch (e) { view.replaceChildren(el('p', { class: 'err' }, e.message)); }
}
const again = async () => { const y = view.scrollTop; await go(route, true); view.scrollTop = y; };
$('#undo').onclick = act(async () => { if (leave && !(await leave())) return; const t = S.drafts[0].text; await call('undo'); await again(); toast('Undone: ' + t); });
$('#redo').onclick = act(async () => { if (leave && !(await leave())) return; await call('redo'); await again(); toast('Redone'); });
$('#publish').onclick = act(async () => {
  if (leave && !(await leave())) return;
  const list = S.drafts, btn = el('button', { type: 'button', class: 'main' }, 'Yes, publish');
  btn.onclick = act(async () => { btn.textContent = 'Publishing…'; B.say = t => btn.textContent = t; try { await call('publish', { confirm: true, drafts: list.map(d => d.sha) }); } catch (e) { btn.textContent = 'Yes, publish'; if (!e.clash) throw e; return clash(e); } dlg.close(); await again(); toast('Published. It will show on the live site in 1 to 2 minutes.'); });
  open('Publish to the live site?', [el('p', {}, 'Everyone will see these changes. Check the preview first.'), el('div', { class: 'list', style: 'margin:0' }, list.map(d => el('div', {}, el('span', { class: 'grow' }, d.text), el('small', { class: 'hint' }, when(d.time)))))], [B.link ? el('a', { class: 'btn', href: $('#open').href, target: '_blank', rel: 'noopener' }, 'Open preview') : el('button', { type: 'button', onclick: () => { dlg.close(); $('#open').click(); } }, 'Open preview'), btn], true);
});

// Someone changed the same place on the live site first. Offer a way forward that loses nothing else.
async function clash(e) {
  while (e) {
    if (!(await ask('This change clashes', e.message + ' You can remove this one change, keep all the others, and make it again on top of the newer version.', 'Remove this change'))) return;
    try { await call('sync', { skip: e.clash }); e = null; } catch (x) { if (!x.clash) throw x; e = x; }
  }
  await again(); toast('Removed. Check the preview, then publish again.');
}

// ---------- pictures and videos ----------
const bitmap = async f => { try { return await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch { throw new Error(`"${f.name || 'Image'}" could not be opened. Choose a JPG, PNG or WebP file.`); } };
// Shrinks in halves so fine text in designs stays sharp.
async function encode(source, w, h, type = 'image/webp', q = .92) {
  const sw = source.videoWidth || source.width, sh = source.videoHeight || source.height;
  const k = h ? Math.max(w / sw, h / sh) : 0;
  if (!h) { w = Math.min(w, sw); h = Math.round(sh * w / sw); }
  const cw = k ? w / k : sw, ch = k ? h / k : sh;
  let c = new OffscreenCanvas(Math.round(cw), Math.round(ch)), x = c.getContext('2d');
  x.drawImage(source, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, c.width, c.height);
  while (c.width / 2 > w) { const n = new OffscreenCanvas(Math.round(c.width / 2), Math.round(c.height / 2)), y = n.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, n.width, n.height); c = n; }
  const o = new OffscreenCanvas(w, h), y = o.getContext('2d'); y.imageSmoothingQuality = 'high';
  if (type === 'image/jpeg') { y.fillStyle = '#fff'; y.fillRect(0, 0, w, h); }
  y.drawImage(c, 0, 0, w, h);
  let blob = await o.convertToBlob({ type, quality: q });
  if (type === 'image/webp' && blob.type !== type && B.webp) blob = await B.webp(y.getImageData(0, 0, w, h), q); // iPhones cannot make WebP on their own
  return { blob, w, h, canvas: o };
}
const upload = (blob, ext, onp) => B.upload(blob, ext, onp);
const dims = u => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('The current image could not be opened.')); i.src = u; });
const edge = c => { const n = new OffscreenCanvas(16, 16), x = n.getContext('2d'); x.drawImage(c, 0, 0, 16, 16); const d = x.getImageData(0, 0, 16, 16).data; let r = 0, g = 0, b = 0, k = 0; for (let i = 0; i < 256; i++) { const a = i % 16, y = i >> 4; if (a && y && a < 15 && y < 15) continue; r += d[i * 4]; g += d[i * 4 + 1]; b += d[i * 4 + 2]; k++; } return '#' + [r, g, b].map(v => Math.round(v / k).toString(16).padStart(2, '0')).join(''); };
const FULL = { visual: 1600, post: 1080, design: 1600 }, SMALL = { visual: 720, post: 520 };
async function prepImage(file, kind) {
  const b = await bitmap(file), full = await encode(b, FULL[kind]);
  const out = { full: await upload(full.blob, 'webp'), fw: full.w, fh: full.h, bg: edge(full.canvas), size: full.blob.size, url: URL.createObjectURL(full.blob) };
  if (SMALL[kind]) { const s = await encode(b, SMALL[kind], 0, 'image/webp', .88); Object.assign(out, { thumb: await upload(s.blob, 'webp'), w: s.w, h: s.h }); }
  b.close(); return out;
}
const POSTER = { film: [800, 450], reel: [480, 853] };
async function prepVideo(file, say, max) {
  const ext = file.name.split('.').pop().toLowerCase();
  const id = await upload(file, ext, p => say('Upload', p * 100));
  await call('convert', { id, max });
  for (;;) { const j = await call('job', { id }); if (j.done) return { ...j, video: id }; say('Making the file smaller', j.pct); await new Promise(r => setTimeout(r, 700)); }
}
const seek = (v, t) => new Promise((res, rej) => { v.onseeked = res; v.onerror = () => rej(new Error('The video could not be opened.')); v.currentTime = t; });
const loadVideo = u => new Promise((res, rej) => { const v = el('video', { src: u, muted: true, preload: 'auto', playsInline: true }); v.onloadeddata = () => res(v); v.onerror = () => rej(new Error('The video could not be opened.')); });
async function frame(v, t, kind) { await seek(v, Math.min(Math.max(t, 0.05), Math.max(.05, v.duration - .1))); const p = await encode(v, ...POSTER[kind], 'image/webp', .88); return { poster: await upload(p.blob, 'webp'), w: p.w, h: p.h, url: URL.createObjectURL(p.blob) }; }
const isVid = k => k === 'film' || k === 'reel';
const pick = (accept, multi) => new Promise(res => { const i = el('input', { type: 'file', accept, multiple: multi }); i.onchange = () => res([...i.files]); i.oncancel = () => res([]); i.click(); });
const IMG = 'image/png,image/jpeg,image/webp,image/avif', VID = 'video/mp4,video/quicktime,video/webm,.mkv,.m4v,.avi';

// ---------- archive ----------
let A, tab = 'all', q = '';
async function archive() {
  A = await call('archive');
  const groups = [...new Map(A.sections.map(s => [s.group, s.groupName]))];
  const body = el('div'), search = el('input', { type: 'search', placeholder: 'Search by title or tool', 'aria-label': 'Search', value: q, oninput: e => { q = e.target.value; draw(); } });
  const tabs = el('div', { class: 'tabs' });
  const draw = () => {
    tabs.replaceChildren(...[['all', 'All', A.total], ...groups.map(([k, n]) => [k, n, A.by[k]])].map(([k, n, c]) => el('button', { type: 'button', 'aria-pressed': String(tab === k), onclick: () => { tab = k; draw(); } }, `${n} ${c}`)));
    const words = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
    const secs = A.sections.filter(s => tab === 'all' || s.group === tab).map(s => ({ s, items: s.items.filter(i => words.every(w => (i.title + ' ' + i.tools).toLowerCase().includes(w))) })).filter(x => x.items.length || !words.length);
    body.replaceChildren(...(secs.length ? secs.map(({ s, items }) => el('section', { class: 'group' },
      el('div', { class: 'row between' }, el('h3', {}, `${s.groupName}: ${s.name} `, el('span', { class: 'n' }, s.items.length)), s.fixed ? '' : el('button', { type: 'button', onclick: () => addDlg(s.key) }, ico('plus'), isVid(s.kind) ? 'Add video' : 'Add images')),
      el('div', { class: 'grid' }, items.map(i => card(s, i, !words.length))))) : [el('p', { class: 'lead' }, 'Nothing matches your search.')]));
  };
  view.replaceChildren(el('div', { class: 'row between' }, el('div', {}, el('h2', {}, `${A.total} items in the archive`), el('p', { class: 'lead' }, `${phone.matches ? 'Tap' : 'Click'} any item to change its title, replace its file or delete it. ${phone.matches ? '' : 'Drag items to reorder them. '}The counts update themselves on every page.`)), el('button', { class: 'main', type: 'button', onclick: () => addDlg(tab === 'all' ? 'design/Campaign artwork' : A.sections.find(s => s.group === tab && !s.fixed)?.key) }, ico('plus'), 'Add new work')), el('div', { class: 'bar' }, tabs, search), body);
  draw();
}
let drag;
function card(s, i, sortable) {
  const t = el('button', { type: 'button', class: 'tile', draggable: sortable && !s.fixed, onclick: () => editDlg(s, i) },
    el('span', { class: 'pic' }, el('img', { src: src(i.thumb), alt: '', loading: 'lazy', draggable: false })), i.featured ? el('span', { class: 'tag' }, 'Home page') : '', i.video ? el('span', { class: 'tag t' }, ico('play'), ' ', i.duration || 'Video') : '',
    el('span', { class: 'cap' }, el('b', {}, i.title), el('small', {}, i.tools)));
  if (sortable && !s.fixed) {
    t.ondragstart = e => { drag = { s, i, t }; e.dataTransfer.effectAllowed = 'move'; setTimeout(() => t.classList.add('drag')); };
    t.ondragend = () => { t.classList.remove('drag'); drag = null; };
    t.ondragover = e => { if (!drag || drag.i === i || isVid(drag.s.kind) !== isVid(s.kind) || (drag.s.kind === 'design') !== (s.kind === 'design')) return; e.preventDefault(); t.classList.add('drop'); };
    t.ondragleave = () => t.classList.remove('drop');
    t.ondrop = async e => { e.preventDefault(); t.classList.remove('drop'); const d = drag; if (!d) return; let n = s.items.indexOf(i); if (d.s === s && s.items.indexOf(d.i) < n) n--; try { await call('move', { media: d.i.media, section: s.key, index: n }); await again(); } catch (x) { toast(x.message, true); } };
  }
  return t;
}
const f = (label, input, hint) => { const id = 'f' + Math.random().toString(36).slice(2); input.id = id; return el('div', { class: 'f' }, el('label', { htmlFor: id }, label), input, hint ? el('span', { class: 'hint' }, hint) : ''); };
const secName = s => `${s.groupName}: ${s.name}`;

function addDlg(key) {
  const secs = A.sections.filter(s => !s.fixed), items = [];
  let busy = 0;
  const sel = el('select', {}, secs.map(s => el('option', { value: s.key }, `${secName(s)} (${isVid(s.kind) ? 'video' : 'image'})`))); if (key) sel.value = key;
  const list = el('div'), zone = el('button', { type: 'button', class: 'zone' }), where = el('select', {}, el('option', { value: 'start' }, 'At the start'), el('option', { value: 'end' }, 'At the end')), feat = el('input', { type: 'checkbox' });
  const kind = () => secs.find(s => s.key === sel.value).kind;
  const save = el('button', { type: 'button', class: 'main' }, 'Add');
  const sync = () => { save.disabled = busy > 0 || !items.some(i => i.ready); save.textContent = busy ? 'Preparing the file…' : items.length > 1 ? `Add ${items.length} items` : 'Add'; sel.disabled = items.length > 0; const v = isVid(kind()); zone.replaceChildren(ico(v ? 'film' : 'image'), el('strong', {}, phone.matches ? (v ? 'Tap to choose a video' : 'Tap to choose images') : v ? 'Drop a video here, or click to choose' : 'Drop images here, or click to choose'), el('span', { class: 'hint' }, v ? (kind() === 'reel' ? 'Vertical (9:16) video. ' : 'Wide (16:9) video. ') + 'Large files are made smaller automatically.' : 'You can choose several at once. Files are made smaller automatically and still look sharp.')); };
  const take = async files => {
    const k = kind();
    for (const file of files) {
      if (file.type.startsWith('video/') !== isVid(k) && !(isVid(k) && /\.(mkv|m4v|avi|mov)$/i.test(file.name))) { toast(`"${file.name}" cannot go in this section.`, true); continue; }
      const it = { file, title: '', tools: k === 'design' ? '' : isVid(k) ? '' : 'Photoshop' }; items.push(it); busy++;
      const note = el('span', { class: 'hint' }, file.name), pr = el('progress', { max: 100 }), th = el('div', { class: 'thumb' });
      const ti = el('input', { oninput: e => it.title = e.target.value, placeholder: 'Example: Christmas offer post' }), to = el('input', { value: it.tools, oninput: e => it.tools = e.target.value, placeholder: 'Example: Photoshop · Illustrator' }), extra = el('div');
      const row = el('div', { class: 'item' }, th, el('div', { class: 'fields' }, f('Title', ti), f(k === 'design' ? 'Short description' : 'Tools', to), extra, note, pr), el('button', { type: 'button', class: 'quiet danger', 'aria-label': 'Remove from list', onclick: () => { items.splice(items.indexOf(it), 1); it.gone = true; row.remove(); sync(); } }, ico('xmark')));
      list.append(row); sync();
      try {
        if (isVid(k)) {
          const v = await prepVideo(file, (t, p) => { note.textContent = `${t}: ${Math.round(p)}%`; pr.value = p; }, 1280);
          const vid = await loadVideo(B.tmp(v.video));
          const shot = async t => { const p = await frame(vid, t, k); Object.assign(it, { video: v.video, ...p }); th.replaceChildren(el('img', { src: p.url, alt: '' })); };
          await shot(Math.min(1, vid.duration / 3));
          const r = el('input', { type: 'range', min: 0, max: vid.duration, step: .1, value: Math.min(1, vid.duration / 3) }); r.onchange = () => { busy++; sync(); shot(+r.value).catch(e => toast(e.message, true)).finally(() => { busy--; sync(); }); };
          extra.append(f('Which moment of the video to use as the thumbnail', r));
          note.textContent = `${kb(file.size)} to ${kb(v.size)}` + ((v.h > v.w) !== (k === 'reel') ? '. Check this: the video does not seem to have the right shape for this section.' : '');
        } else {
          const p = await prepImage(file, k); Object.assign(it, p); th.replaceChildren(el('img', { src: p.url, alt: '' })); note.textContent = `${file.name}: ${kb(file.size)} to ${kb(p.size)}`;
        }
        it.ready = true;
      } catch (e) { note.textContent = e.message; note.className = 'err'; if (!it.gone) items.splice(items.indexOf(it), 1); ti.disabled = to.disabled = true; } finally { pr.remove(); busy--; sync(); }
    }
  };
  zone.onclick = async () => take(await pick(isVid(kind()) ? VID : IMG, !isVid(kind())));
  zone.ondragover = e => { e.preventDefault(); zone.classList.add('over'); }; zone.ondragleave = () => zone.classList.remove('over'); zone.ondrop = e => { e.preventDefault(); zone.classList.remove('over'); take([...e.dataTransfer.files]); };
  sel.onchange = sync;
  save.onclick = act(async () => {
    const miss = items.find(i => !i.title.trim()); if (miss) throw new Error('Give every item a title.');
    await call('add', { section: sel.value, where: where.value, feature: feat.checked, items: items.map(({ file, url, ready, size, ...i }) => i) });
    const n = items.length; dlg.close(); await again(); toast(n === 1 ? 'Added' : `${n} items added`);
  });
  open('Add new work', [f('Where to add it', sel), zone, el('p', { class: 'hint' }, 'Remember: do not put client or company names in titles.'), list, el('div', { class: 'two' }, f('Position in the section', where), el('label', { class: 'check' }, feat, 'Also show on the home page'))], [el('button', { type: 'button', onclick: () => dlg.close() }, 'Cancel'), save]);
  sync();
}

function editDlg(s, i) {
  const files = {}; let busy = 0;
  const title = el('input', { value: i.title }), tools = el('input', { value: i.tools });
  const media = el('div', { class: 'media' }, i.video ? el('video', { src: src(i.media), poster: src(i.poster), controls: true, preload: 'metadata' }) : el('img', { src: src(i.media), alt: '' }));
  const note = el('p', { class: 'hint' }), secs = A.sections.filter(x => !x.fixed && isVid(x.kind) === isVid(s.kind) && (x.kind === 'design') === (s.kind === 'design'));
  const sel = el('select', {}, secs.map(x => el('option', { value: x.key }, secName(x)))); sel.value = s.key;
  const feat = el('input', { type: 'checkbox', checked: i.featured }), n = s.items.indexOf(i);
  const save = el('button', { type: 'button', class: 'main' }, 'Save');
  const work = async fn => { busy++; save.disabled = true; try { await fn(); } catch (e) { note.textContent = ''; toast(e.message, true); } finally { busy--; save.disabled = busy > 0; } };
  const swap = () => work(async () => {
    const [file] = await pick(i.video ? VID : IMG); if (!file) return;
    if (i.video) {
      const v = await prepVideo(file, (t, p) => note.textContent = `${t}: ${Math.round(p)}%`, 1280), p = await frame(await loadVideo(B.tmp(v.video)), 1, i.kind);
      Object.assign(files, { video: v.video, poster: p.poster, w: p.w, h: p.h }); media.replaceChildren(el('video', { src: B.tmp(v.video), poster: p.url, controls: true })); note.textContent = `New video: ${kb(file.size)} to ${kb(v.size)}`;
    } else { const p = await prepImage(file, s.kind); Object.assign(files, p); media.replaceChildren(el('img', { src: p.url, alt: '' })); note.textContent = `New image: ${kb(file.size)} to ${kb(p.size)}`; }
  });
  const thumb = () => work(async () => { const [file] = await pick(IMG); if (!file) return; const p = await encode(await bitmap(file), ...POSTER[i.kind], 'image/webp', .9); Object.assign(files, { poster: await upload(p.blob, 'webp'), w: p.w, h: p.h }); $('video', media).poster = URL.createObjectURL(p.blob); $('video', media).load(); note.textContent = 'The new thumbnail is ready. Press Save.'; });
  const grab = () => work(async () => { const v0 = $('video', media), u = v0.currentSrc; const b = await (await fetch(u)).blob(); const v = await loadVideo(URL.createObjectURL(b)); const p = await frame(v, v0.currentTime, i.kind); Object.assign(files, { poster: p.poster, w: p.w, h: p.h }); v0.poster = p.url; v0.load(); note.textContent = 'The new thumbnail is ready. Press Save.'; });
  save.onclick = act(async () => {
    let m = i.media; const has = Object.keys(files).length;
    if (title.value.trim() !== i.title || tools.value.trim() !== i.tools || has) { const { url, size, ...x } = files; await call('edit', { media: m, title: title.value, tools: tools.value, files: has ? x : null }); if (has) m = (await call('archive')).sections.find(x => x.key === s.key).items[n].media; }
    if (sel.value !== s.key && !s.fixed) await call('move', { media: m, section: sel.value, index: 0 });
    if (feat.checked !== i.featured) await call('feature', { media: m, on: feat.checked });
    dlg.close(); await again(); toast('Saved');
  });
  const mv = d => act(async () => { await call('move', { media: i.media, section: s.key, index: n + d }); dlg.close(); await again(); });
  const del = act(async () => { await call('remove', { media: i.media }); dlg.close(); await again(); toast('Deleted. You can restore it from Trash.'); });
  open('Edit work', el('div', { class: 'two' }, el('div', { class: 'fields' }, media, el('div', { class: 'row' }, el('button', { type: 'button', onclick: swap }, i.video ? 'Replace video' : 'Replace image'), i.video ? el('button', { type: 'button', onclick: grab }, 'Use this frame as thumbnail') : '', i.video ? el('button', { type: 'button', onclick: thumb }, 'Upload a thumbnail') : ''), note),
    el('div', { class: 'fields' }, f('Title', title, 'Do not use client or company names.'), f(s.kind === 'design' ? 'Short description' : 'Tools', tools), s.fixed ? '' : f('Section', sel), s.group ? el('label', { class: 'check' }, feat, 'Also show on the home page') : '', s.fixed ? '' : el('div', { class: 'row' }, el('button', { type: 'button', disabled: n < 1, onclick: mv(-1) }, 'Move earlier'), el('button', { type: 'button', disabled: n > s.items.length - 2, onclick: mv(1) }, 'Move later')))),
    [s.fixed ? el('span') : el('button', { type: 'button', class: 'danger', onclick: del }, ico('trash-can'), 'Delete'), save]);
}

// ---------- pages: click to edit ----------
const ICONS = 'cube fire film video image images camera camera-retro pen-nib pen-ruler palette magic wand-sparkles wand-magic-sparkles sun moon bullhorn laptop-code code globe music microphone headphones clapperboard photo-film play-circle eye users user user-astronaut robot microchip brain bolt star heart gem crown trophy award medal graduation-cap book-open book language briefcase building location-dot envelope phone comments thumbs-up rocket lightbulb layer-group shapes vector-square brush paint-brush font bezier-curve crop scissors sliders gamepad mountain tree car plane bag-shopping chart-line wind person-running hat-wizard music compact-disc file-pdf file-code download link calendar clock check-circle tools'.split(' ');
let P;
async function page(key) {
  view.className = 'editor'; const wide = P?.wide ?? (phone.matches ? 390 : 1280);
  P = { key, wide };
  const fr = el('iframe', { title: 'Site preview' }), box = el('div', { class: 'frame' }, fr), panel = el('aside', { class: 'panel', 'aria-label': 'Edit panel' }), secs = el('div', { class: 'secs' });
  Object.assign(P, { fr, panel, secs, dirty: false }); B.show(fr, key, { edit: true });
  const fit = () => { const k = Math.min(1, box.clientWidth / P.wide); fr.style.cssText = `width:${P.wide}px;height:${box.clientHeight / k}px;transform:scale(${k});left:${Math.max(0, (box.clientWidth - P.wide * k) / 2)}px`; };
  const seg = el('div', { class: 'row seg' }); const segs = () => seg.replaceChildren(...[[1280, 'Computer'], [390, 'Mobile']].map(([w, n]) => el('button', { type: 'button', 'aria-pressed': String(P.wide === w), onclick: () => { P.wide = w; fit(); segs(); } }, n))); segs();
  view.replaceChildren(el('div', { class: 'ed' }, secs, el('div', { class: 'stage' }, el('div', { class: 'row between' }, el('span', { class: 'hint' }, phone.matches ? 'Tap anything to change it.' : 'Click anything you want to change.'), el('div', { class: 'row' }, el('button', { type: 'button', class: 'secbtn', onclick: () => secs.classList.toggle('open') }, 'Sections'), seg)), box), panel));
  new ResizeObserver(fit).observe(box); fit(); hello(); await sections();
  leave = settle;
}
function hello() {
  P.sel = null; P.dirty = false; P.fr.contentWindow?.postMessage({ dash: 1, select: null }, '*');
  P.panel.classList.remove('open');
  P.panel.replaceChildren(el('div', { class: 'in' }, el('h3', {}, 'Change anything'), el('p', { class: 'hint' }, 'Click any text, image, skill, service or job on the site. All its details open here.'), P.key === 'home' ? el('button', { type: 'button', onclick: projectDlg }, ico('plus'), 'New project') : '', P.key === 'home' || P.key === 'work' ? el('p', { class: 'hint' }, 'Click an archive item to edit it.') : '', P.key.startsWith('popup:') ? el('p', { class: 'hint' }, 'These are the details people see when they open the project on the home page.') : '', P.key === 'cv' ? el('p', { class: 'hint' }, 'This is the web version of the CV. The PDF is a separate file. Replace it in "Photos and files".') : ''));
}
async function settle() {
  if (!P?.dirty) return true;
  const v = await ask('Save changes?', 'Your changes are not saved yet.', 'Save', 'main', 'Discard');
  if (v) { try { await P.save(); } catch (e) { toast(e.message, true); return false; } }
  P.dirty = false; return true;
}
const reload = async () => { P.dirty = false; B.show(P.fr, P.key, { edit: true }); await sections(); };
async function sections() {
  const r = await call('sections', { page: P.key }); P.secs.hidden = !r.items.length;
  const op = (s, o) => act(async () => { if (!(await settle())) return; if (o === 'remove' && !(await ask('Delete this section?', `"${s.name}" will be removed. You can bring it back with Undo.`, 'Delete', 'main danger'))) return; await call('section', { page: P.key, rev: r.rev, id: s.id, op: o }); hello(); await reload(); });
  P.secs.replaceChildren(el('h3', {}, 'Sections'), ...r.items.map((s, n) => { const d = el('div', { class: 'sec' + (s.hidden ? ' off' : '') }, el('button', { type: 'button', onclick: () => { P.secs.querySelectorAll('.sec').forEach(x => x.classList.toggle('on', x === d)); P.secs.classList.remove('open'); P.fr.contentWindow.postMessage({ dash: 1, anchor: s.anchor, sec: r.popup ? n : undefined }, '*'); } }, s.name), el('div', { class: 'row' }, s.fixed ? '' : [el('button', { type: 'button', disabled: !s.up, onclick: op(s, 'up') }, 'Up'), el('button', { type: 'button', disabled: !s.down, onclick: op(s, 'down') }, 'Down'), r.popup ? [el('button', { type: 'button', onclick: op(s, 'copy') }, 'Copy'), el('button', { type: 'button', class: 'danger', onclick: op(s, 'remove') }, 'Delete')] : el('button', { type: 'button', onclick: op(s, s.hidden ? 'show' : 'hide') }, s.hidden ? 'Show' : 'Hide')])); return d; }));
}
addEventListener('message', async e => {
  if (V && e.source === V.fr.contentWindow && e.data?.go && S.pages.some(p => p.key === e.data.go)) return V.show(e.data.go);
  if (!B.fromPage(e) || !e.data?.dash || !P || e.source !== P.fr?.contentWindow) return;
  const m = e.data;
  if (m.ready) { if (P.sel) P.fr.contentWindow.postMessage({ dash: 1, select: P.sel }, '*'); return; }
  try {
    if (!(await settle())) return;
    if (m.tile) return tile(m.tile);
    if (m.ids) await select(m.ids); else hello();
  } catch (x) { toast(x.message, true); }
});
async function tile(media) {
  A = await call('archive');
  for (const s of A.sections) { const i = s.items.find(x => x.media === media); if (i) return editDlg(s, i); }
  toast('This item was not found in the archive.', true);
}
async function select(ids) {
  const r = await call('inspect', { page: P.key, ids });
  if (r.tile) return tile(r.tile);
  if (r.empty) return hello();
  P.sel = r.id; P.dirty = false; P.fr.contentWindow.postMessage({ dash: 1, select: r.id }, '*');
  const changes = new Map(), save = el('button', { type: 'button', class: 'main', disabled: true }, 'Save'); let busy = 0;
  const set = (x, value, extra) => { changes.set(x, { id: x.id, type: x.type, n: x.n, value, ...extra }); P.dirty = true; save.disabled = busy > 0; };
  P.save = async () => { if (busy) throw new Error('The image is still being prepared.'); await call('fields', { page: P.key, rev: r.rev, name: `${r.name}: ${r.fields.find(x => x.type === 'text' || x.type === 'rich')?.value?.replace(/<[^>]+>/g, '') || ''}`, changes: [...changes.values()] }); P.dirty = false; };
  save.onclick = act(async () => { await P.save(); await reload(); await select([r.id]); toast('Saved'); });
  const field = x => {
    const inp = (tag, p = {}) => el(tag, { value: x.value, oninput: e => set(x, e.target.value), ...p });
    switch (x.type) {
      case 'text': return f(x.label, inp(String(x.value).length > 60 ? 'textarea' : 'input'));
      case 'rich': {
        const d = el('div', { class: 'rich', contentEditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': x.label, innerHTML: x.value });
        d.oninput = () => set(x, d.innerHTML); d.onpaste = e => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\s+/g, ' ')); }; d.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); if (e.shiftKey) document.execCommand('insertHTML', false, '<br>'); } }; d.onclick = e => { if (e.target.closest('a')) e.preventDefault(); };
        const keep = fn => ({ onmousedown: e => e.preventDefault(), onclick: () => { fn(); set(x, d.innerHTML); } });
        return el('div', { class: 'f' }, el('span', {}, x.label), d, el('div', { class: 'row' }, el('button', { type: 'button', ...keep(() => document.execCommand('bold')) }, 'Bold'), el('button', { type: 'button', ...keep(() => { const u = prompt('Enter the link (leave it empty to remove the link)', 'https://'); if (u === null) return; if (u.trim() && u !== 'https://') document.execCommand('createLink', false, u.trim()); else document.execCommand('unlink'); }) }, 'Link')));
      }
      case 'link': case 'alt': case 'caption': return f(x.label, inp('input'));
      case 'youtube': return f(x.label, inp('input'), 'Changing the link also updates the thumbnail.');
      case 'level': case 'cat': return f(x.label, el('select', { onchange: e => set(x, e.target.value) }, [...new Set([x.value, ...x.options])].filter(Boolean).map(o => el('option', { selected: o === x.value }, o))));
      case 'percent': { const o = el('output', {}, x.value + '%'), i = el('input', { type: 'range', min: 0, max: 100, value: x.value, oninput: e => { o.textContent = e.target.value + '%'; set(x, +e.target.value); } }); const b = f(x.label, i); b.append(o); return b; }
      case 'icon': return el('details', {}, el('summary', {}, 'Icon: ', el('i', { class: 'fas fa-' + x.value })), el('div', { class: 'icons' }, ICONS.map(n => el('button', { type: 'button', title: n, 'aria-label': n, 'aria-pressed': String(n === x.value), onclick: e => { set(x, n); e.currentTarget.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget))); } }, ico(n)))));
      case 'image': {
        const im = el('img', { src: /^https?:/.test(x.value) ? x.value : src(x.value), alt: '' }), note = el('span', { class: 'hint' });
        return el('div', { class: 'f' }, el('span', {}, x.label), im, el('button', { type: 'button', onclick: act(async () => {
          const [file] = await pick(IMG); if (!file) return; busy++; save.disabled = true; note.textContent = 'Preparing…';
          try { const b = await bitmap(file), done = new Map(), ups = []; for (const v of x.variants) { const w = Math.min(v.w, b.width); if (!done.has(w)) { const p = await encode(b, w); done.set(w, { up: await upload(p.blob, 'webp'), w: p.w, h: p.h, url: URL.createObjectURL(p.blob), size: p.blob.size }); } const { up, w: pw, h } = done.get(w); ups.push({ role: v.role, up, w: pw, h }); } im.src = done.get(Math.max(...done.keys())).url; busy--; set(x, file.name, { uploads: ups, name: 'photo' }); note.textContent = 'The new image is ready. Press Save.'; } catch (e) { busy--; note.textContent = ''; throw e; }
        }) }, 'Replace image'), note);
      }
      default: return el('p', { class: 'hint' }, `${x.label}: ${x.value}`);
    }
  };
  const op = o => act(async () => {
    if (!(await settle())) return;
    if (o === 'remove' && r.ops.last && !(await ask('This is the last one', `This is the only "${r.name}" left here. If you delete it, you will have to restore it from Trash before you can add a new one.`, 'Delete anyway'))) return;
    await call('block', { page: P.key, rev: r.rev, id: r.id, op: o }); hello(); await reload();
    toast({ copy: 'Copied. Now click the copy to change its details.', remove: 'Deleted. You can restore it from Trash.', up: 'Moved', down: 'Moved' }[o]);
  });
  const o = r.ops;
  P.panel.classList.add('open'); P.panel.scrollTop = 0;
  P.panel.replaceChildren(el('div', { class: 'in' }, el('div', { class: 'row between' }, el('h3', {}, r.name), el('button', { type: 'button', class: 'quiet', 'aria-label': 'Close', onclick: async () => { if (await settle()) hello(); } }, ico('xmark'))),
    r.parents?.length ? el('div', { class: 'row' }, r.parents.slice(0, 2).map(p => el('button', { type: 'button', style: 'white-space:normal;text-align:left', onclick: async () => { if (await settle()) select([p.id]); } }, 'All of: ' + p.name))) : '',
    o.remove ? el('div', { class: 'row' }, o.project ? el('button', { type: 'button', onclick: projectDlg }, ico('plus'), 'New project') : el('button', { type: 'button', onclick: op('copy') }, ico('plus'), 'Add another like this'), el('button', { type: 'button', disabled: !o.up, onclick: op('up'), 'aria-label': 'Move earlier', title: 'Move earlier' }, ico('arrow-up')), el('button', { type: 'button', disabled: !o.down, onclick: op('down'), 'aria-label': 'Move later', title: 'Move later' }, ico('arrow-down')), el('button', { type: 'button', class: 'danger', onclick: op('remove') }, 'Delete')) : '',
    ...r.fields.map(field)), el('div', { class: 'df' }, el('span'), save));
}
function projectDlg() {
  const t = el('input'), d = el('textarea'), v = el('input', { placeholder: 'https://www.youtube.com/watch?v=...' }), k = el('input', { value: 'Film & VFX' });
  open('New project', [f('Title', t, 'Do not use client or company names.'), f('Description', d), f('YouTube video link', v, 'The thumbnail comes from this video.'), f('Category', k)], [el('button', { type: 'button', onclick: () => dlg.close() }, 'Cancel'), el('button', { type: 'button', class: 'main', onclick: act(async () => { const r = await call('project', { title: t.value, desc: d.value, video: v.value, type: k.value }); dlg.close(); await go(route, true); toast('Project created. Write its full details under "Project detail" in the left menu.'); void r; }) }, 'Create project')], true);
}

// ---------- files, details, trash, history ----------
async function files() {
  const list = await call('files');
  view.replaceChildren(el('h2', {}, 'Photos and files'), el('p', { class: 'lead' }, 'These files have fixed places on the site. A new file goes in the same place at the same size.'), el('div', { class: 'list' }, list.map(x => {
    const note = el('small', { class: 'hint' }, kb(x.size));
    const prev = x.type === 'image' ? el('img', { src: B.fresh(x.files[0]), alt: '', loading: 'lazy' }) : el('i', { class: 'fas fa-' + (x.type === 'pdf' ? 'file-pdf' : 'film'), style: 'width:56px;text-align:center;font-size:1.5rem' });
    return el('div', {}, prev, el('div', { class: 'grow' }, el('div', {}, x.name), note), el('a', { class: 'btn quiet', href: src(x.files[0]), target: '_blank', rel: 'noopener' }, 'View'), el('button', { type: 'button', onclick: act(async () => {
      const [file] = await pick(x.type === 'pdf' ? 'application/pdf' : x.type === 'video' ? VID : IMG); if (!file) return;
      const ups = [];
      if (x.type === 'pdf') ups.push(await upload(file, 'pdf'));
      else if (x.type === 'video') ups.push((await prepVideo(file, (t, p) => note.textContent = `${t}: ${Math.round(p)}%`, 1920)).video);
      else { note.textContent = 'Preparing…'; const b = await bitmap(file); for (const p of x.files) { const o = await dims(src(p)); const e = p.split('.').pop(), r = await encode(b, o.naturalWidth, o.naturalHeight, e === 'jpg' ? 'image/jpeg' : 'image/webp', .92); ups.push(await upload(r.blob, e)); } }
      await call('setFile', { id: x.id, uploads: ups }); await again(); toast(x.name + ' replaced. Check it in the preview.');
    }) }, 'Replace'));
  })));
}
async function details() {
  const d = await call('details'), i = {}, inp = (k, p) => i[k] = el('input', { value: d[k], ...p });
  const names = { 'index.html': 'Home page', 'work.html': 'Work page', 'blog.html': 'Blog' }, seo = {};
  view.replaceChildren(el('h2', {}, 'Contact and Google'), el('p', { class: 'lead' }, 'Change it once here and it updates everywhere on the site.'), el('div', { class: 'form' }, f('Email', inp('email', { type: 'email' }), 'Contact form messages go to the email set in Web3Forms. That cannot be changed here.'), f('Phone / WhatsApp', inp('phone')), f('Instagram link', inp('instagram')), f('YouTube channel link', inp('youtube')), el('p', { class: 'hint' }, 'The CV PDF is a separate file. If you change your email or number, upload a new PDF in "Photos and files".'),
    ...Object.entries(d.seo).flatMap(([k, v]) => { seo[k] = { title: el('input', { value: v.title }), description: el('textarea', { value: v.description }) }; return [el('h3', {}, 'On Google: ' + names[k]), f('Title', seo[k].title), f('Description', seo[k].description)]; }),
    el('div', {}, el('button', { type: 'button', class: 'main', onclick: act(async () => { await call('setDetails', { ...Object.fromEntries(Object.entries(i).map(([k, e]) => [k, e.value.trim()])), seo: Object.fromEntries(Object.entries(seo).map(([k, v]) => [k, { title: v.title.value, description: v.description.value }])) }); await again(); toast('Saved'); }) }, 'Save'))));
}
async function trash() {
  const t = await call('trash');
  view.replaceChildren(el('h2', {}, 'Trash'), el('p', { class: 'lead' }, t.length ? 'Everything you delete is kept here, even after you publish.' : 'Nothing has been deleted yet. You can restore anything you delete from here.'), el('div', { class: 'list' }, t.map(x => el('div', {}, el('div', { class: 'grow' }, el('div', {}, x.label), el('small', { class: 'hint' }, when(x.date))), el('button', { type: 'button', onclick: act(async () => { await call('restore', { id: x.id }); await again(); toast('Restored: ' + x.label); }) }, 'Restore')))));
}
async function hist() {
  const h = await call('history');
  view.replaceChildren(el('h2', {}, 'History'), el('p', { class: 'lead' }, 'You can take the whole site back to any earlier version. It shows in the preview first and only goes live when you press Publish.'), el('div', { class: 'list' }, h.map((x, n) => el('div', {}, el('div', { class: 'grow' }, el('div', {}, x.text), el('small', { class: x.live ? 'live' : 'draft' }, (x.live ? 'Live, ' : 'Not live yet, ') + when(x.time))), n ? el('button', { type: 'button', onclick: act(async () => { if (!(await ask('Go back to this version?', `The site will go back to how it was at "${x.text}". Later changes will be removed, but you can bring them back with Undo.`, 'Go back'))) return; await call('version', { sha: x.sha }); await again(); toast('The earlier version is in the preview'); }) }, 'Go back to this') : el('small', { class: 'hint' }, 'Current version')))));
}
addEventListener('beforeunload', e => { if (P?.dirty) e.preventDefault(); });
(async function boot() {
  B.busy = () => P?.dirty || dlg.open || !!P?.sel; B.changed = (s, moved) => { S = s; paint(); if (moved) again(); };
  await B.start(t => view.replaceChildren(el('p', { class: 'lead' }, t)));
  for (;;) { S = await call('state').catch(e => ({ setup: e.message })); if (!S.setup) break; view.replaceChildren(el('p', { class: 'lead' }, S.setup)); await new Promise(r => setTimeout(r, 1200)); }
  const r = decodeURIComponent(location.hash.slice(1)); go(NAV().some(n => n?.[0] === r) ? r : 'archive');
})();
