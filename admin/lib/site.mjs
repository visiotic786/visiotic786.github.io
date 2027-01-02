// Everything the dashboard knows about this particular site.
import { parse as parseJs } from './acorn.mjs';
import * as D from './dom.mjs';
const { attr, has, classes, kids, find, findAll, closest, clean, text, loc, escText, escAttr } = D;

const PAGES = { home: 'index.html', work: 'work.html', blog: 'blog.html', cv: 'assets/resume.html' };
// Every page in the main folder belongs to the site. A page made later is picked up on its own where the files can be listed.
const HTML = ['index.html', 'work.html', 'blog.html', 'services.html', 'ai.html', 'blender.html', 'jugaarhi.html', 'articles.html', 'vfx-artist-kashmir.html', 'start-vfx-with-a-phone.html', 'vfx-software-fantasy-film.html', 'flying-cake-cg-boost.html', '404.html'];
const NAMES = { 'index.html': 'Home page', 'work.html': 'Work page', 'blog.html': 'Blog / story', 'services.html': 'Services', 'ai.html': 'AI Lab', 'blender.html': 'Blender', 'jugaarhi.html': 'Jugaarhi', 'articles.html': 'Articles', 'vfx-artist-kashmir.html': 'VFX artist in Kashmir', 'start-vfx-with-a-phone.html': 'Article: VFX with a phone', 'vfx-software-fantasy-film.html': 'Article: film software', 'flying-cake-cg-boost.html': 'Article: flying cake' };
const isHtml = f => /^[\w-]+\.html$/.test(f);
const nameOf = f => NAMES[f] || f.replace('.html', '').replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());
export const TEXTS = [...HTML, 'script.js', 'showreel.js', 'styles.css', 'assets/resume.html', 'sitemap.xml'];
export const isText = f => TEXTS.includes(f) || isHtml(f);
const POPUP = /^popup:([\w-]+)$/;

// Things on a page that can be copied, removed or moved on their own.
const BLOCKS = [
  ['work-tile', 'Archive item'], ['about-photo', 'Image'], ['stat', 'Stat'], ['portfolio-card', 'Project'], ['portfolio-tag', 'Tool tag'], ['portfolio-stat', 'Channel stat'],
  ['skill-card', 'Skill'], ['ai-platform-card', 'AI platform'], ['ai-model-card', 'AI model'], ['ai-step', 'Step'], ['timeline-item', 'Job / experience'], ['service-card', 'Service'],
  ['testimonial-card', 'Client feedback'], ['education-card', 'Education'], ['tag', 'Tag'], ['cv-card', 'CV card'], ['contact-item', 'Contact line'], ['social-link', 'Social link'],
  ['story-chapter', 'Story chapter'], ['yt-video-item', 'YouTube video'], ['software-tag', 'Tool tag'], ['project-detail-stat', 'Stat']
];
const blockName = el => {
  if (has(el, 'about-photo')) return 'Image';
  for (const [c, n] of BLOCKS) if (has(el, c)) return n;
  if (closest(el, e => e.tagName === 'nav' || e.tagName === 'form' || e.tagName === 'footer')) return null;
  if (el.tagName === 'li') return 'Line';
  const p = el.parentNode;
  if (p?.tagName && el.tagName === 'span' && has(p, 'ai-platform-models')) return 'Model tag';
  if (el.tagName === 'p' && p && !p.tagName && el.region?.prefix) return 'Paragraph';
  if (el.tagName === 'p' && p?.tagName && (has(p, 'story-body') || has(p, 'about-avatar-text') || has(p, 'project-detail-section')) && !attr(el, 'id')) return 'Paragraph';
  if (el.tagName === 'figure' && p?.tagName && has(p, 'story-body')) return 'Image';
  return null;
};
const kindOf = el => ['work-film', 'work-reel', 'work-visual', 'work-post'].find(k => has(el, k))?.slice(5) || 'post';
const SIZES = { film: [800, 450], reel: [480, 853], visual: [1600, 720], post: [1080, 520], design: [1600, 0] };
const KEEP_EXACT = /^assets\/(profile|hero\/)/;
const SR_CATS = [['Logos & branding', ['logos', 'branding', 'neon']], ['Lettering & type', ['lettering', 'madiotech', 'collections', 'texteffects']], ['Web & print', ['web', 'print']]];
const dur = s => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, '0')}`;
export const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'item';

export class Site {
  // io reads and writes the files: a folder on the computer, or memory in the browser.
  constructor(io) { this.io = io; }
  read(f) { return this.io.read(f); }
  write(f, s) { this.io.write(f, s); }
  exists(f) { return this.io.exists(f); }
  html() { return [...new Set([...HTML, ...(this.io.list?.().filter(isHtml) || [])])].filter(f => this.exists(f)); }
  // Pages that can be opened in the editor, without "Page not found".
  editable() { return this.html().filter(f => f !== '404.html' && !/^google[\da-f]+\.html$/.test(f)); }
  fileOf(key) { return PAGES[key] || this.editable().find(f => f === key + '.html'); }
  splice(f, list) { if (list.length) this.write(f, D.applySplices(this.read(f), list)); }

  // ---------- pages and popups ----------
  popups() {
    const src = this.read('script.js');
    const ast = parseJs(src, { ecmaVersion: 'latest', sourceType: 'script' });
    let obj;
    const visit = n => {
      if (!n || typeof n !== 'object' || obj) return;
      if (Array.isArray(n)) return n.forEach(visit);
      if (n.type === 'VariableDeclarator' && n.id.name === 'projectDetails') { obj = n.init; return; }
      for (const k in n) if (k !== 'type') visit(n[k]);
    };
    visit(ast.body);
    if (!obj) throw new Error('Project popups not found.');
    const key = p => p.key.name ?? p.key.value;
    return { src, obj, list: obj.properties.map(p => ({ key: key(p), node: p.value, props: Object.fromEntries(p.value.properties.map(q => [key(q), q.value])) })) };
  }
  pages() {
    const list = this.editable().map(f => ({ key: Object.keys(PAGES).find(k => PAGES[k] === f) || f.slice(0, -5), name: nameOf(f) }));
    for (const p of this.popups().list) list.push({ key: 'popup:' + p.key, name: 'Project detail: ' + String(p.props.title?.value || p.key).split(' — ')[0] });
    if (this.exists(PAGES.cv)) list.push({ key: 'cv', name: 'CV (HTML)' });
    return list;
  }
  load(page) {
    const m = POPUP.exec(page);
    if (!m) {
      const file = this.fileOf(page);
      if (!file) throw new Error('Page not found');
      const src = this.read(file);
      return { page, file, src, rev: D.hash(src), regions: [D.doc(src)], strings: {} };
    }
    const pop = this.popups(), it = pop.list.find(x => x.key === m[1]);
    if (!it) throw new Error('Popup not found');
    const escape = s => s.replace(/\\/g, '&#92;').replace(/`/g, '&#96;').replace(/\$\{/g, '&#36;{');
    const strings = {}, regions = [];
    const str = (id, label, n) => { if (n?.type === 'Literal') strings[id] = { id, label, value: n.value, s: n.start, e: n.end }; };
    str('s-title', 'Title', it.props.title); str('s-subtitle', 'Subtitle', it.props.subtitle); str('s-category', 'Category', it.props.category);
    str('s-videoId', 'YouTube video', it.props.videoId); str('s-channelName', 'Channel name', it.props.channelName); str('s-channelDesc', 'Channel description', it.props.channelDesc);
    str('s-channelSubs', 'Subscribers', it.props.channelSubs);
    const sections = (it.props.sections?.elements || []).map((el, i) => {
      const props = Object.fromEntries(el.properties.map(q => [q.key.name ?? q.key.value, q.value]));
      str(`s-h${i}`, 'Heading', props.heading);
      const c = props.content;
      if (c?.type !== 'TemplateLiteral' || c.expressions.length) return { node: el, i, icon: props.icon?.value };
      const r = D.region(pop.src, c.start + 1, c.end - 1, { fragment: true, escape, prefix: 'r' + i });
      regions.push(r);
      return { node: el, i, icon: props.icon?.value, region: r };
    });
    return { page, file: 'script.js', src: pop.src, rev: D.hash(pop.src), regions, strings, popup: it, sections };
  }
  el(d, id) { for (const r of d.regions) if (r.byId.has(id)) return r.byId.get(id); throw new Error('This part is no longer on the page. Reload the page.'); }
  check(d, rev) { if (rev && rev !== d.rev) throw new Error('The page has changed. Reopen it and try again.'); }

  render(page, { edit = false, overlay = '' } = {}) {
    const d = this.load(page);
    let html;
    if (d.popup) {
      const val = k => d.popup.props[k]?.value ?? '';
      const e = id => edit ? ` data-e="${id}"` : '';
      const home = this.read('index.html');
      const head = home.slice(0, home.indexOf('</head>')).replace(/<title>[^<]*/, '<title>' + escText(val('title')));
      const top = val('channelHeader')
        ? `<div class="yt-channel-header"><div class="yt-channel-banner" style="background:linear-gradient(135deg,#050505 0%,#141414 40%,#303030 100%)"></div><div class="yt-channel-profile"><img src="${escAttr(val('channelAvatar'))}" alt="" class="yt-channel-avatar"></div><div class="yt-channel-info"><h2 class="yt-channel-name"${e('s-channelName')}>${val('channelName')}</h2><span class="yt-channel-subs"${e('s-channelSubs')}><i class="fas fa-users"></i> ${val('channelSubs')}</span><p class="yt-channel-desc"${e('s-channelDesc')}>${val('channelDesc')}</p></div></div>`
        : `<div class="project-detail-video"${e('s-videoId')}><img src="https://img.youtube.com/vi/${escAttr(val('videoId'))}/hqdefault.jpg" alt="" style="width:100%;height:100%;object-fit:cover"></div>`;
      const body = d.sections.map(s => `<div class="project-detail-section" data-sec="${s.i}"><h3${e('s-h' + s.i)}><i class="${escAttr(s.icon || '')}"></i> ${d.strings['s-h' + s.i]?.value ?? ''}</h3>${s.region ? (edit ? D.annotate(s.region) : s.region.raw) : ''}</div>`).join('\n');
      html = `${head}</head><body><main style="padding:40px 16px"><div class="project-modal-content" style="position:static;transform:none;opacity:1;max-height:none;margin:auto"><div class="project-detail">${top}<span class="project-detail-category"${e('s-category')}>${val('category')}</span><h2 id="projectModalTitle"${e('s-title')}>${val('title')}</h2><p class="project-detail-subtitle"${e('s-subtitle')}>${val('subtitle')}</p>${body}</div></div></main></body></html>`;
    } else html = edit ? D.annotate(d.regions[0]) : d.src;
    const inject = `<script>window.__dash=${JSON.stringify({ page, rev: d.rev, edit })}</script><script src="/__overlay.js"></script>`;
    return html.includes('</body>') ? html.replace(/<\/body>(?![\s\S]*<\/body>)/, inject + '</body>') : html + inject;
  }

  // ---------- click to edit ----------
  inspect(page, ids) {
    const d = this.load(page);
    const sid = ids.find(i => d.strings[i]);
    if (sid && !ids.some(i => /^r\d/.test(i))) {
      const s = d.strings[sid], yt = sid === 's-videoId';
      return { page, rev: d.rev, id: sid, name: s.label, fields: [{ id: sid, type: yt ? 'youtube' : 'text', label: s.label, value: yt ? 'https://www.youtube.com/watch?v=' + s.value : s.value }], ops: {} };
    }
    const target = this.el(d, ids.find(i => /^r\d/.test(i)));
    const tile = closest(target, e => has(e, 'work-tile') && !has(e, 'about-photo'));
    if (tile) return { page, rev: d.rev, tile: attr(tile, 'data-work-video') || attr(tile, 'data-work-image') };
    const chain = [];
    for (let e = target; e?.tagName; e = e.parentNode) if (e.eid && blockName(e)) chain.push(e);
    let el = chain[0], fields = [];
    if (el) fields = this.fields(el);
    if (!fields.length) {
      for (el = target; el?.tagName && !['section', 'main', 'body', 'html'].includes(el.tagName); el = el.parentNode) if (el.eid && (fields = this.fields(el)).length) break;
      if (!fields.length || fields.length > 60) return { page, rev: d.rev, empty: true };
    }
    const name = blockName(el);
    const sib = name ? kids(el.parentNode).filter(x => blockName(x) === name) : [];
    const i = sib.indexOf(el);
    return {
      page, rev: d.rev, id: el.eid, name: name || this.label(el), fields,
      parents: chain.filter(e => e !== el).map(e => ({ id: e.eid, name: blockName(e) + ': ' + this.short(e) })),
      ops: name ? { copy: !has(el, 'portfolio-card'), project: has(el, 'portfolio-card'), remove: true, up: i > 0, down: i < sib.length - 1, last: sib.length === 1 } : {}
    };
  }
  short(el) { const s = clean(text(find(el, e => /^h\d$/.test(e.tagName)) || el)); return s.length > 42 ? s.slice(0, 40) + '…' : s; }
  label(el) { return { h1: 'Main heading', h2: 'Heading', h3: 'Heading', h4: 'Heading', p: 'Paragraph', a: 'Link / button', img: 'Image', picture: 'Image', video: 'Video', figure: 'Image', span: 'Text', label: 'Form label' }[el.tagName] || 'Section'; }
  yt(el) {
    if (!has(el, 'portfolio-card') && !has(el, 'yt-video-item') && !(el.tagName === 'figure')) return null;
    for (const e of [el, ...findAll(el, () => true)]) for (const n of ['onclick', 'href', 'src']) {
      const m = /(?:openYtVideo\('|watch\?v=|\/vi\/|youtu\.be\/)([\w-]{11})/.exec(attr(e, n) || '');
      if (m) return m[1];
    }
    return null;
  }
  fields(root) {
    const out = [], INLINE = /^(a|strong|b|em|small|br|time|code)$/, yt = this.yt(root);
    if (yt) out.push({ id: root.eid, type: 'youtube', label: 'YouTube video link', value: 'https://www.youtube.com/watch?v=' + yt, old: yt });
    if (has(root, 'skill-card')) {
      if (attr(root, 'data-percent')) out.push({ id: root.eid, type: 'percent', label: 'Skill level', value: +attr(root, 'data-percent') || 0 });
      out.push({ id: root.eid, type: 'level', label: 'Level', value: attr(root, 'data-level') || '', options: ['Beginner', 'Intermediate', 'Advanced', 'Expert'] });
    }
    if (has(root, 'ai-model-card')) out.push({ id: root.eid, type: 'cat', label: 'Filter', value: attr(root, 'data-cat'), options: ['video', 'image', 'voice', 'avatar'] });
    const names = { h1: 'Heading', h2: 'Heading', h3: 'Heading', h4: 'Heading', p: 'Text', li: 'Line', figcaption: 'Caption', a: 'Button / link text', label: 'Label', time: 'Date' };
    const cls = { 'skill-proof': 'Where I used it', 'timeline-date': 'From and to', 'timeline-company': 'Company', 'education-date': 'From and to', 'education-school': 'School / university', 'stat-number': 'Number', 'stat-label': 'Label', 'testimonial-quote': 'What the client said', 'contact-label': 'Label', 'contact-value': 'Text', 'section-tag': 'Small label', 'ai-model-name': 'Name', 'ai-model-vendor': 'Company', 'ai-model-desc': 'Description', 'ai-model-use': 'Used for', 'story-year': 'Year', 'yt-video-title': 'Video name', 'yt-video-views': 'Views' };
    const visit = el => {
      if (['script', 'style', 'svg', 'form', 'dialog', 'iframe', 'noscript'].includes(el.tagName) && el !== root) return;
      if (has(el, 'work-tile') && !has(el, 'about-photo')) return;
      if (has(el, 'skill-percent')) return;
      if (el.tagName === 'picture' && attr(el, 'data-profile')) { out.push({ id: el.eid, type: 'note', label: 'Image', value: 'Replace the hero photo in "Photos and files".' }); return; }
      const own = (el.childNodes || []).filter(n => n.nodeName === '#text' && n.value.trim());
      const inside = findAll(el, () => true);
      const label = classes(el).map(c => cls[c]).find(Boolean) || names[el.tagName] || 'Text';
      if (el.tagName === 'a' && attr(el, 'href') && !(yt && attr(el, 'href').includes(yt)) && !attr(el, 'href').startsWith('#')) out.push({ id: el.eid, type: 'link', label: 'Link address', value: attr(el, 'href') });
      if (el.tagName === 'img' && !(yt && (attr(el, 'src') || '').includes(yt))) {
        out.push({ id: el.eid, type: 'image', label: 'Image', value: attr(el, 'src'), variants: this.variants(el) });
        if (attr(el, 'alt') && !closest(el, e => has(e, 'about-photo'))) out.push({ id: el.eid, type: 'alt', label: 'What the image shows (for Google)', value: attr(el, 'alt') });
      }
      if (has(el, 'about-photo')) out.push({ id: el.eid, type: 'caption', label: 'Image title', value: attr(el, 'data-work-caption') || '' });
      if (el.tagName === 'video') { out.push({ id: el.eid, type: 'note', label: 'Video', value: 'Replace this video in "Photos and files".' }); return; }
      const icon = /\bfa-(?!solid|regular|brands|check\b|star\b|play\b|arrow|bolt\b|circle-info)([\w-]+)/.exec(el.tagName === 'i' ? attr(el, 'class') || '' : '');
      if (icon && !/\bfab\b/.test(attr(el, 'class'))) out.push({ id: el.eid, type: 'icon', label: 'Icon', value: icon[1] });
      if (own.length && inside.length && inside.every(e => INLINE.test(e.tagName) && !attr(e, 'class') && !attr(e, 'id'))) {
        out.push({ id: el.eid, type: 'rich', label, value: D.inner(el).replace(/\s+/g, ' ').trim() });
        return;
      }
      for (const n of own) {
        const v = clean(n.value);
        if (v.length < 2 && /^[^\p{L}\p{N}]$/u.test(v)) continue;
        if (attr(el, 'aria-hidden') === 'true' && !has(el, 'ai-platform-mark')) continue;
        out.push({ id: el.eid, type: 'text', n: el.childNodes.indexOf(n), label: has(el, 'gradient-text') ? label + ' (colored)' : label, value: v });
      }
      kids(el).forEach(visit);
    };
    visit(root);
    return out;
  }
  variants(img) {
    const v = [{ role: 'src', w: +attr(img, 'width') || 1280 }];
    for (const s of (attr(img, 'srcset') || '').split(',').map(x => x.trim()).filter(Boolean)) v.push({ role: 'srcset', w: parseInt(s.split(/\s+/)[1]) || 1200 });
    const tile = closest(img, e => attr(e, 'data-work-image'));
    if (tile) v.push({ role: 'full', w: 1600 });
    return v;
  }
  setFields(page, rev, changes) {
    const d = this.load(page); this.check(d, rev);
    const sp = [], gone = [];
    let facts = [];
    for (const c of changes) {
      const val = typeof c.value === 'string' ? c.value.trim() : c.value;
      if (d.strings[c.id]) {
        const s = d.strings[c.id];
        let v = val;
        if (c.id === 's-videoId') v = ytId(val);
        else { if (!v) throw new Error(`"${s.label}" cannot be empty.`); v = clean(v).replace(/</g, '&lt;').replace(/`/g, '’'); }
        sp.push({ s: s.s, e: s.e, t: JSON.stringify(v) });
        continue;
      }
      const el = this.el(d, c.id);
      switch (c.type) {
        case 'text': {
          if (!val) throw new Error('The text cannot be empty. To remove it, press "Delete".');
          const node = el.childNodes[c.n];
          if (node?.nodeName !== '#text') throw new Error('The page has changed. Try again.');
          sp.push(...D.setTextNode(node, clean(val)));
          if (has(el, 'ai-model-name')) sp.push(...D.setAttr(closest(el, e => has(e, 'ai-model-card')), 'data-model', clean(val)));
          break;
        }
        case 'rich': { const h = D.cleanRich(val); if (!h) throw new Error('The text cannot be empty. To remove it, press "Delete".'); sp.push(...D.setInner(el, h)); break; }
        case 'link': sp.push(...D.setAttr(el, 'href', D.safeUrl(val))); break;
        case 'alt': if (!closest(el, e => has(e, 'about-photo'))) sp.push(...D.setAttr(el, 'alt', val)); break;
        case 'caption': { sp.push(...D.setAttr(el, 'data-work-caption', val)); const im = find(el, e => e.tagName === 'img'); if (im) sp.push(...D.setAttr(im, 'alt', val)); break; }
        case 'icon': { if (!/^[a-z0-9-]+$/.test(val)) throw new Error('The icon is not valid'); const old = /\bfa-(?!solid|regular)([\w-]+)/.exec(attr(el, 'class'))[0]; sp.push(...D.setAttr(el, 'class', attr(el, 'class').replace(old, 'fa-' + val))); break; }
        case 'percent': { const n = Math.max(0, Math.min(100, Math.round(+val) || 0)); sp.push(...D.setAttr(el, 'data-percent', n)); const t = find(el, e => has(e, 'skill-percent')); if (t) sp.push(...D.setInner(t, n + '%')); break; }
        case 'level': sp.push(...D.setAttr(el, 'data-level', val)); break;
        case 'cat': { if (!/^(video|image|voice|avatar)$/.test(val)) throw new Error('The filter is not valid'); sp.push(...D.setAttr(el, 'data-cat', val)); const t = find(el, e => has(e, 'ai-model-cat')); if (t) sp.push(...D.setInner(t, val[0].toUpperCase() + val.slice(1))); break; }
        case 'youtube': {
          const id = ytId(val), old = this.yt(el);
          if (!old || id === old) break;
          for (const e of [el, ...findAll(el, () => true)]) for (const a of e.attrs) if (a.value.includes(old)) sp.push(...D.setAttr(e, a.name, a.value.split(old).join(id)));
          break;
        }
        case 'image': {
          const files = c.files; // [{role,w,h,path}]
          const src = files.find(f => f.role === 'src');
          gone.push(attr(el, 'src'));
          sp.push(...D.setAttr(el, 'src', src.path), ...D.setAttr(el, 'width', src.w), ...D.setAttr(el, 'height', src.h));
          const set = files.filter(f => f.role === 'srcset');
          if (attr(el, 'srcset')) {
            gone.push(...attr(el, 'srcset').split(',').map(x => x.trim().split(/\s+/)[0]));
            const seen = new Set();
            sp.push(...D.setAttr(el, 'srcset', set.filter(f => !seen.has(f.w) && seen.add(f.w)).map(f => `${f.path} ${f.w}w`).join(', ')));
          }
          if (attr(el, 'onerror')) sp.push(...D.setAttr(el, 'onerror', null));
          const tile = closest(el, e => attr(e, 'data-work-image'));
          if (tile) { gone.push(attr(tile, 'data-work-image')); sp.push(...D.setAttr(tile, 'data-work-image', files.find(f => f.role === 'full').path)); }
          break;
        }
        default: throw new Error('This kind of change is not possible');
      }
    }
    this.splice(d.file, sp);
    this.sweep(gone);
    this.finish();
  }
  block(page, rev, id, op) {
    const d = this.load(page); this.check(d, rev);
    const el = this.el(d, id), name = blockName(el);
    if (!name) throw new Error('That cannot be done to this part.');
    const sib = kids(el.parentNode).filter(x => blockName(x) === name), i = sib.indexOf(el);
    const label = `${name}: ${has(el, 'about-photo') ? attr(el, 'data-work-caption') : this.short(el)}`;
    if (op === 'copy') {
      if (has(el, 'portfolio-card')) throw new Error('Use the "New project" button to create a project.');
      const ids = new Map();
      const tag = Math.random().toString(36).slice(2, 6);
      let raw = D.outer(el).replace(/\sid="([^"]+)"/g, (m, x) => { ids.set(x, `${x.replace(/-[a-z0-9]{4}$/, '')}-${tag}`); return ` id="${ids.get(x)}"`; });
      for (const [a, b] of ids) raw = raw.replaceAll(`aria-labelledby="${a}"`, `aria-labelledby="${b}"`);
      raw = raw.replace(' yt-video-active', '');
      this.splice(d.file, D.insertAfter(el, raw));
    } else if (op === 'remove') {
      const entry = { type: 'block', label, page, ...this.spot(el), raw: D.outer(el), gap: D.gapBefore(el) };
      const key = attr(el, 'data-project');
      this.splice(d.file, D.removeEl(el));
      if (key) entry.popup = this.dropPopup(key);
      this.sweep([...entry.raw.matchAll(/assets\/[^"', ]+/g)].map(m => m[0]));
      this.finish();
      return { label, trash: entry };
    } else {
      const other = sib[i + (op === 'up' ? -1 : 1)];
      if (!other) return { label };
      this.splice(d.file, D.swap(el, other));
    }
    this.finish();
    return { label };
  }
  // Remember where something was, so it can go back to the same place.
  spot(el) {
    const sig = e => e.tagName + '.' + classes(e).join('.') + '#' + (attr(e, 'id') || '');
    const path = [];
    for (let e = el.parentNode; e?.tagName; e = e.parentNode) path.unshift(e.parentNode ? kids(e.parentNode).indexOf(e) + '|' + sig(e) : sig(e));
    return { path, index: kids(el.parentNode).indexOf(el), region: el.region.prefix };
  }
  findSpot(d, t) {
    const r = d.regions.find(x => x.prefix === t.region) || d.regions[0];
    let set = [r.root];
    for (const step of t.path) {
      const [n, sig] = [step.slice(0, step.indexOf('|')), step.slice(step.indexOf('|') + 1)];
      const next = set.flatMap(e => kids(e).filter(k => k.tagName + '.' + classes(k).join('.') + '#' + (attr(k, 'id') || '') === sig));
      if (!next.length) return null;
      const exact = set.map(e => kids(e)[n]).find(k => next.includes(k));
      set = exact ? [exact] : next;
    }
    return { r, parent: set[0] };
  }
  restore(t) {
    if (t.type === 'design') {
      const data = this.design(); let at = t.index;
      if (data.items.some(x => x.k === t.item.k)) throw new Error('This is already there.');
      data.items.splice(Math.min(at, data.items.length), 0, t.item);
      this.saveDesign(data);
    } else for (const x of [t, ...(t.also || [])]) {
      const d = this.load(x.page), s = this.findSpot(d, x);
      if (!s) { if (x === t) throw new Error('The place this belonged to is no longer on the page.'); continue; }
      if (s.parent.tagName) this.splice(d.file, D.insertInto(s.parent, x.raw, x.index, x.gap));
      else {
        const items = kids(s.parent), i = Math.min(x.index, items.length);
        this.splice(d.file, i < items.length ? D.insertBefore(items[i], x.raw) : D.insertAfter(items[i - 1], x.raw));
      }
    }
    if (t.popup) this.addPopup(t.popup.key, t.popup.raw);
    this.finish();
  }

  // ---------- sections ----------
  sections(page) {
    const d = this.load(page);
    if (d.popup) return { rev: d.rev, popup: true, items: d.sections.map((s, i) => ({ id: 's' + i, name: d.strings['s-h' + i]?.value || 'Section', up: i > 0, down: i < d.sections.length - 1 })) };
    if (page !== 'home') return { rev: d.rev, items: [] };
    const list = this.homeSections(d);
    return { rev: d.rev, items: list.map((s, i) => ({ id: s.eid, anchor: attr(s, 'id'), name: this.secTitle(s), hidden: attr(s, 'hidden') !== undefined, up: i > 1, down: i > 0 && i < list.length - 1, fixed: i === 0 })) };
  }
  secTitle(s) { return attr(s, 'id') === 'hero' ? 'Hero (top of page)' : attr(s, 'id') === 'extras' ? 'Languages & hobbies' : clean(text(find(s, e => /^h[123]$/.test(e.tagName)) || s)).slice(0, 40); }
  homeSections(d) { return kids(find(d.regions[0].root, e => e.tagName === 'main')).filter(e => e.tagName === 'section'); }
  section(page, rev, id, op) {
    const d = this.load(page); this.check(d, rev);
    if (d.popup) return this.popupSection(d, +id.slice(1), op);
    const list = this.homeSections(d), el = this.el(d, id), i = list.indexOf(el);
    if (i < 0) throw new Error('Section not found');
    const name = this.secTitle(el);
    if (op === 'up' || op === 'down') {
      const o = list[i + (op === 'up' ? -1 : 1)];
      if (!o || i === 0 || list.indexOf(o) === 0) throw new Error('The hero always stays at the top.');
      this.splice(d.file, D.swap(el, o));
      return name;
    }
    if (i === 0) throw new Error('The hero cannot be hidden.');
    const hide = op === 'hide', anchor = attr(el, 'id');
    const toggle = e => [...D.setAttr(e, 'hidden', hide ? '' : null), ...D.setAttr(e, 'style', hide ? 'display:none' : null)];
    this.splice(d.file, merge(toggle(el)));
    for (const f of this.html()) {
      const x = D.doc(this.read(f)), sp = [];
      for (const li of findAll(x.root, e => e.tagName === 'li' && closest(e, n => has(n, 'nav-links')))) {
        const a = find(li, e => e.tagName === 'a'), href = a && attr(a, 'href') || '';
        if (anchor && href.endsWith('#' + anchor)) sp.push(...merge(toggle(li)));
      }
      this.splice(f, sp);
    }
    return name;
  }
  popupSection(d, i, op) {
    const nodes = d.sections.map(s => s.node), a = nodes[i];
    if (!a) throw new Error('Section not found');
    const name = d.strings['s-h' + i]?.value || 'Section', raw = n => d.src.slice(n.start, n.end);
    if (op === 'copy') this.splice('script.js', [{ s: a.end, e: a.end, t: ',\n            ' + raw(a) }]);
    else if (op === 'remove') {
      if (nodes.length < 2) throw new Error('At least one section must stay.');
      this.splice('script.js', [i ? { s: nodes[i - 1].end, e: a.end, t: '' } : { s: a.start, e: nodes[1].start, t: '' }]);
    } else {
      const b = nodes[i + (op === 'up' ? -1 : 1)];
      if (b) this.splice('script.js', [{ s: a.start, e: a.end, t: raw(b) }, { s: b.start, e: b.end, t: raw(a) }]);
    }
    this.finish();
    return name;
  }

  // ---------- projects ----------
  addPopup(key, raw) {
    const { obj, list } = this.popups();
    if (list.some(p => p.key === key)) return;
    const last = obj.properties.at(-1);
    this.splice('script.js', [{ s: last.end, e: last.end, t: `,\n    ${JSON.stringify(key)}: ${raw}` }]);
  }
  dropPopup(key) {
    const { src, obj, list } = this.popups(), i = list.findIndex(p => p.key === key);
    if (i < 1) return undefined;
    const raw = src.slice(list[i].node.start, list[i].node.end);
    this.splice('script.js', [{ s: obj.properties[i - 1].end, e: obj.properties[i].end, t: '' }]);
    return { key, raw };
  }
  addProject({ title, desc, video, type }) {
    title = clean(title || ''); desc = clean(desc || '');
    if (!title || !desc) throw new Error('Enter both a title and a description.');
    const id = ytId(video), key = slug(title) + '-' + Math.random().toString(36).slice(2, 5);
    // The page script opens popups by category. Let new cards name their own popup.
    let js = this.read('script.js');
    if (!js.includes('card.dataset.project')) {
      const n = js.split("        if (category === '3d') {").length - 1;
      if (n !== 2) throw new Error('script.js has changed, so the new project could not be added automatically. Tell Claude.');
      js = js.replaceAll("        if (category === '3d') {", "        if (card.dataset.project) {\n            openProjectDetail(card.dataset.project);\n        } else if (category === '3d') {");
      this.write('script.js', js);
    }
    const lit = s => JSON.stringify(escText(s));
    this.addPopup(key, `{\n        videoId: ${JSON.stringify(id)},\n        category: ${lit(clean(type || 'Film & VFX'))},\n        title: ${lit(title)},\n        subtitle: ${lit(desc)},\n        sections: [\n            {\n                icon: 'fas fa-film',\n                heading: 'Project Overview',\n                content: \`\n                    <p>${escText(desc).replace(/\\/g, '&#92;').replace(/`/g, '&#96;').replace(/\$\{/g, '&#36;{')}</p>\n                \`\n            }\n        ]\n    }`);
    const x = D.doc(this.read('index.html')), grid = find(x.root, e => has(e, 'portfolio-grid'));
    const t = escText(title), I = ' '.repeat(16);
    const card = [`<div class="portfolio-item portfolio-card" data-category="project" data-project="${key}">`,
      `    <div class="portfolio-image" role="button" tabindex="0" aria-label="Open ${escAttr(title)} details">`,
      `        <img loading="lazy" decoding="async" src="https://img.youtube.com/vi/${id}/maxresdefault.jpg" alt="${escAttr(title)}" class="portfolio-thumbnail" onerror="this.onerror=null;this.src='https://img.youtube.com/vi/${id}/hqdefault.jpg';">`,
      `        <div class="portfolio-play-btn">`, `            <i class="fas fa-play"></i>`, `        </div>`, `    </div>`,
      `    <div class="portfolio-card-info">`, `        <div class="portfolio-card-header">`, `            <h3>${t}</h3>`,
      `            <a href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener noreferrer" class="portfolio-card-yt">`, `                <i class="fab fa-youtube"></i> YouTube`, `            </a>`, `        </div>`,
      `        <p class="portfolio-card-desc">${escText(desc)}</p>`, `        <div class="portfolio-card-tags">`, `            <span class="portfolio-tag"><i class="fas fa-film"></i> Edit</span>`, `        </div>`,
      `        <button class="portfolio-card-btn">`, `            <span>View Full Details</span>`, `            <i class="fas fa-arrow-right"></i>`, `        </button>`, `    </div>`, `</div>`].join('\n' + I);
    this.splice('index.html', D.insertInto(grid, card, 1e9, '\n' + I));
    this.finish();
    return key;
  }

  // ---------- work archive ----------
  design() {
    const src = this.read('showreel.js'), m = /var DATA=(\[.*?\]);\r?\n/s.exec(src);
    if (!m) throw new Error('The design list was not found.');
    const cats = [...src.matchAll(/\{id:'(\w+)',name:'([^']+)'/g)].map(x => ({ id: x[1], name: x[2] }));
    return { src, s: m.index + 9, e: m.index + 9 + m[1].length, items: JSON.parse(m[1]), cats };
  }
  saveDesign(d) {
    const t = '[' + d.items.map(o => '{' + Object.entries(o).map(([k, v]) => JSON.stringify(k) + ': ' + JSON.stringify(v)).join(', ') + '}').join(', ') + ']';
    this.write('showreel.js', d.src.slice(0, d.s) + t.replace(/<\//g, '<\\/') + d.src.slice(d.e));
  }
  tiles(file) {
    const x = D.doc(this.read(file)), root = find(x.root, e => attr(e, 'id') === 'work');
    return { x, root, list: findAll(root, e => has(e, 'work-tile')) };
  }
  containers() {
    const { x, root } = this.tiles('work.html'), out = [];
    for (const g of findAll(root, e => attr(e, 'data-work-group'))) {
      for (const f of findAll(g, e => has(e, 'work-format'))) {
        for (const c of findAll(f, e => ['work-films', 'work-rail', 'work-visuals', 'work-posts', 'work-bundle-posts', 'work-bundle'].some(k => has(e, k)) || kids(e).some(k => has(k, 'work-tile')))) {
          const tiles = kids(c).filter(k => has(k, 'work-tile'));
          const fixed = has(c, 'work-bundle');
          const kind = has(c, 'work-films') ? 'film' : has(c, 'work-rail') ? (tiles[0] ? kindOf(tiles[0]) : 'reel') : has(c, 'work-visuals') ? 'visual' : tiles[0] ? kindOf(tiles[0]) : 'post';
          const h = clean(text(find(f, e => e.tagName === 'h4')));
          out.push({ key: attr(g, 'data-work-group') + '/' + h + (fixed ? '/main' : has(c, 'work-bundle-posts') ? '/posts' : ''), group: attr(g, 'data-work-group'), groupName: clean(text(find(g, e => e.tagName === 'h3'))), name: h + (fixed ? ' (main image)' : ''), kind, fixed, el: c, tiles });
        }
      }
    }
    return { x, list: out };
  }
  item(t) {
    const im = find(t, e => e.tagName === 'img'), video = attr(t, 'data-work-video');
    return { id: t.eid, media: video || attr(t, 'data-work-image'), video: !!video, kind: kindOf(t), title: attr(t, 'data-work-caption') || '', tools: attr(t, 'data-work-tools') || '', thumb: im ? attr(im, 'src') : '', w: +attr(im, 'width'), h: +attr(im, 'height'), poster: attr(t, 'data-work-poster'), duration: clean(text(find(t, e => has(e, 'work-duration')) || { childNodes: [] })), keywords: attr(t, 'data-keywords') };
  }
  archive() {
    const { x, list } = this.containers();
    const featured = new Set(this.tiles('index.html').list.map(t => this.item(t).media));
    const sections = list.map(s => ({ key: s.key, group: s.group, groupName: s.groupName, name: s.name, kind: s.kind, fixed: s.fixed, items: s.tiles.map(t => ({ ...this.item(t), featured: featured.has(this.item(t).media) })) }));
    const d = this.design();
    const order = SR_CATS.flatMap(([, ids]) => ids);
    for (const id of [...order, ...d.cats.map(c => c.id).filter(c => !order.includes(c))]) {
      const c = d.cats.find(y => y.id === id); if (!c) continue;
      sections.push({ key: 'design:' + id, group: 'design', groupName: 'Graphic design', name: c.name, kind: 'design', fixed: id === 'madiotech', items: d.items.filter(i => i.c === id).map(i => ({ id: 'd:' + i.k, media: i.f, kind: 'design', title: i.t, tools: i.s, thumb: i.f, w: i.w, h: i.h, featured: featured.has(i.f) })) });
    }
    return { rev: x && D.hash(x.src), sections, ...this.counts() };
  }
  tileHtml(kind, i, ind) {
    const a = escAttr, t = escText, extra = i.keywords ? ` data-keywords="${a(i.keywords)}"` : '';
    const words = `<span class="work-tile-text"><span class="work-title">${t(i.title)}</span><span class="work-tools">${t(i.tools)}</span></span>`;
    let L;
    if (i.video) L = [`<button type="button" class="work-tile work-${kind}" data-work-video="${a(i.media)}" data-work-poster="${a(i.poster || i.thumb)}" data-work-caption="${a(i.title)}" data-work-tools="${a(i.tools)}"${extra}${kind === 'reel' ? ' data-work-vertical' : ''}>`,
      `    <img src="${a(i.thumb)}" alt="" width="${i.w}" height="${i.h}" loading="lazy" decoding="async">`, `    <span class="work-play" aria-hidden="true"><i class="fas fa-play"></i></span>`,
      ...(kind === 'film' && i.duration ? [`    <span class="work-duration">${t(i.duration)}</span>`] : []), '    ' + words, '</button>'];
    else L = [`<button type="button" class="work-tile work-${kind}" ${kind === 'visual' ? `data-work-image="${a(i.media)}" data-work-caption="${a(i.title)}" data-work-tools="${a(i.tools)}"` : `data-work-tools="${a(i.tools)}" data-work-image="${a(i.media)}" data-work-caption="${a(i.title)}"`}${extra}>`,
      `    <img src="${a(i.thumb)}" alt="${a(i.title)}" width="${i.w}" height="${i.h}" loading="lazy" decoding="async">`, ...(kind === 'visual' ? ['    ' + words] : []), '</button>'];
    return L.join('\n' + ' '.repeat(ind));
  }
  // items: [{title, tools, media, thumb, poster, video, w, h, duration, bg}] with files already in place
  addItems(key, items, where = 'start') {
    if (key.startsWith('design:')) {
      const c = key.slice(7), d = this.design();
      if (c === 'madiotech') throw new Error('This set always has 4 steps. Add it to another category.');
      const add = items.map(i => { let k = slug(i.title).replace(/-/g, '') || 'design', n = 2; const base = k; while (d.items.some(x => x.k === k)) k = base + n++; const o = { k, f: i.media, t: i.title, s: i.tools || '', c, w: i.w, h: i.h, bg: /^#[0-9a-f]{6}$/i.test(i.bg) ? i.bg : '#16161a' }; d.items.push(o); return d.items.pop(); });
      const first = d.items.findIndex(x => x.c === c), last = d.items.findLastIndex(x => x.c === c);
      d.items.splice(first < 0 ? d.items.length : where === 'start' ? first : last + 1, 0, ...add);
      this.saveDesign(d);
    } else {
      const s = this.section_(key);
      if (s.fixed) throw new Error('Only the image can be replaced here.');
      const ind = s.tiles[0] ? D.gapBefore(s.tiles[0]).split('\n').pop().length : D.gapBefore(s.el).split('\n').pop().length;
      const html = items.map(i => this.tileHtml(s.kind, i, ind)).join('\n' + ' '.repeat(ind));
      this.splice('work.html', D.insertInto(s.el, html, where === 'start' ? 0 : 1e9, '\n' + ' '.repeat(ind)));
    }
    this.finish();
  }
  section_(key) { const s = this.containers().list.find(c => c.key === key); if (!s) throw new Error('Section not found'); return s; }
  byMedia(media) {
    for (const s of this.containers().list) for (const t of s.tiles) if ((attr(t, 'data-work-video') || attr(t, 'data-work-image')) === media) return { s, t, i: this.item(t) };
    const d = this.design(), n = d.items.findIndex(i => i.f === media);
    if (n >= 0) return { d, n, design: d.items[n] };
    throw new Error('This item was not found in the archive. Reload the page.');
  }
  homeTiles(media) { return this.tiles('index.html').list.filter(t => this.item(t).media === media); }
  editItem(media, { title, tools, files }) {
    const f = this.byMedia(media), gone = [];
    title = clean(title); tools = clean(tools || '');
    if (!title) throw new Error('Enter a title.');
    if (f.design) {
      const o = f.d.items[f.n];
      if (o.c === 'madiotech' && !/: \S/.test(title)) throw new Error('Titles in this set must look like "Madiotech: Something".');
      o.t = title; o.s = tools;
      if (files) { gone.push(o.f); o.f = files.media; o.w = files.w; o.h = files.h; o.bg = files.bg || o.bg; }
      this.saveDesign(f.d);
    }
    for (const page of ['work.html', 'index.html']) {
      const sp = [];
      for (const t of this.tiles(page).list) {
        const i = this.item(t);
        if (i.media !== media) continue;
        const im = find(t, e => e.tagName === 'img');
        sp.push(...D.setAttr(t, 'data-work-caption', title), ...(f.design ? [] : D.setAttr(t, 'data-work-tools', tools)));
        for (const [c, v] of [['work-title', title], ['work-tools', tools]]) { const e = find(t, y => has(y, c)); if (e && clean(text(e)) !== v && !(c === 'work-tools' && tools === i.tools)) sp.push(...D.setInner(e, escText(v))); }
        if (attr(im, 'alt') && title !== i.title) sp.push(...D.setAttr(im, 'alt', title));
        if (files) {
          const home = f.design || page === 'index.html';
          gone.push(i.media, i.thumb, i.poster);
          if (i.video) {
            if (files.media) sp.push(...D.setAttr(t, 'data-work-video', files.media));
            if (files.poster) sp.push(...D.setAttr(t, 'data-work-poster', files.poster));
            const du = find(t, y => has(y, 'work-duration')); if (du && files.duration) sp.push(...D.setInner(du, files.duration));
          } else sp.push(...D.setAttr(t, 'data-work-image', files.media));
          const thumb = files.thumb || files.poster || (home && files.media);
          if (thumb) sp.push(...D.setAttr(im, 'src', thumb), ...D.setAttr(im, 'width', files.tw || files.w), ...D.setAttr(im, 'height', files.th || files.h));
        }
      }
      this.splice(page, sp);
    }
    this.sweep(gone);
    this.finish();
  }
  removeItem(media) {
    const f = this.byMedia(media);
    let trash;
    if (f.design) {
      if (f.design.c === 'madiotech') throw new Error('This belongs to the 4-step set. Removing it would break the slider.');
      f.d.items.splice(f.n, 1); this.saveDesign(f.d);
      trash = { type: 'design', label: f.design.t, item: f.design, index: f.n, thumb: f.design.f };
    } else {
      if (f.s.fixed) throw new Error('This image can be replaced but not removed.');
      trash = { type: 'block', label: f.i.title, page: 'work', ...this.spot(f.t), raw: D.outer(f.t), gap: D.gapBefore(f.t), thumb: f.i.thumb };
      this.splice('work.html', D.removeEl(f.t));
    }
    const home = this.homeTiles(media);
    if (home.length) {
      if (trash.type === 'block') trash.also = home.map(t => ({ page: 'home', ...this.spot(t), raw: D.outer(t), gap: D.gapBefore(t) }));
      this.splice('index.html', home.flatMap(t => D.removeEl(t)));
    }
    this.sweep(f.design ? [f.design.f] : [f.i.media, f.i.thumb, f.i.poster]);
    this.finish();
    return trash;
  }
  moveItem(media, key, index) {
    const f = this.byMedia(media);
    if (f.design) {
      if (!key.startsWith('design:')) throw new Error('Showreel designs can only move between showreel categories.');
      const c = key.slice(7);
      if ((c === 'madiotech') !== (f.design.c === 'madiotech') || (c === 'madiotech')) throw new Error('The 4-step set is fixed.');
      const [o] = f.d.items.splice(f.n, 1); o.c = c;
      const peers = f.d.items.filter(x => x.c === c), at = index < peers.length ? f.d.items.indexOf(peers[index]) : peers.length ? f.d.items.indexOf(peers.at(-1)) + 1 : f.d.items.length;
      f.d.items.splice(at, 0, o); this.saveDesign(f.d);
    } else {
      if (key.startsWith('design:')) throw new Error('This item cannot move to the showreel. Add it there as a new item.');
      const s = this.section_(key);
      if (s.fixed || f.s.fixed) throw new Error('This position is fixed.');
      if (['film', 'reel'].includes(s.kind) !== f.i.video) throw new Error(f.i.video ? 'Videos can only go in video sections.' : 'Images can only go in image sections.');
      const same = s.key === f.s.key, ind = D.gapBefore(s.tiles[0] || s.el).split('\n').pop().length;
      const raw = s.kind === f.i.kind ? D.outer(f.t) : this.tileHtml(s.kind, f.i, ind);
      this.splice('work.html', D.removeEl(f.t));
      const to = this.section_(key);
      this.splice('work.html', D.insertInto(to.el, raw, index ?? 1e9, '\n' + ' '.repeat(ind)));
      void same;
    }
    this.finish();
  }
  feature(media, on) {
    const f = this.byMedia(media), have = this.homeTiles(media);
    if (!on) { this.splice('index.html', have.flatMap(t => D.removeEl(t))); return; }
    if (have.length) return;
    const i = f.design ? { media, thumb: media, title: f.design.t, tools: 'Design', w: f.design.w, h: f.design.h } : f.i;
    const cls = i.video ? (i.kind === 'film' ? 'work-featured-films' : 'work-featured-reels') : 'work-featured-design';
    const { root } = this.tiles('index.html'), box = find(root, e => has(e, cls));
    if (!box) throw new Error('No place for this was found on the home page.');
    this.splice('index.html', D.insertInto(box, this.tileHtml(i.video ? i.kind : 'post', i, 24), 0, '\n' + ' '.repeat(24)));
  }

  // ---------- keeping the rest of the site in step ----------
  counts() {
    const by = {};
    for (const s of this.containers().list) by[s.group] = (by[s.group] || 0) + s.tiles.length;
    by.design = (by.design || 0) + this.design().items.length;
    return { total: Object.values(by).reduce((a, b) => a + b, 0), by };
  }
  finish() {
    const c = this.counts();
    const w = this.read('work.html'), w2 = w.replace(/\b\d+ pieces\b/g, c.total + ' pieces');
    if (w !== w2) this.write('work.html', w2);
    const { root } = this.tiles('index.html');
    const s = root.region.start + loc(root).startOffset, e = root.region.start + loc(root).endOffset, src = root.region.src;
    let part = src.slice(s, e).replace(/\b\d+ pieces\b/g, c.total + ' pieces');
    for (const g in c.by) part = part.replace(new RegExp(`(href="work\\.html#work-${g}">[^<]*<span>)\\d+`), '$1' + c.by[g]);
    if (part !== src.slice(s, e)) this.write('index.html', src.slice(0, s) + part + src.slice(e));
    // Links such as "See 41 AI pieces" on the other pages.
    for (const f of this.html()) {
      const a = this.read(f); let b = a;
      for (const g in c.by) b = b.replace(new RegExp(`(href="work\\.html#work-${g}">See )\\d+`, 'g'), '$1' + c.by[g]);
      if (a !== b) this.write(f, b);
    }
  }
  // Browsers keep old copies of the scripts, so a changed script needs a new address.
  bump(changed) {
    for (const js of ['script.js', 'showreel.js']) if (changed.includes(js)) {
      const v = 'd' + D.hash(this.read(js)).slice(0, 8);
      for (const f of this.html()) { const a = this.read(f), b = a.replace(new RegExp(`(src="/?${js.replace('.', '\\.')}\\?v=)[\\w-]+`), '$1' + v); if (a !== b) this.write(f, b); }
    }
  }
  sitemap(changed) {
    if (!this.exists('sitemap.xml')) return;
    const day = new Date().toISOString().slice(0, 10), src = this.read('sitemap.xml');
    let out = src;
    for (const f of this.html()) if (changed.includes(f)) { const u = f === 'index.html' ? '' : f; out = out.replace(new RegExp(`(<loc>https://[^<]*?/${u.replace('.', '\\.')}</loc>\\s*<lastmod>)[^<]*`), '$1' + day); }
    if (out !== src) this.write('sitemap.xml', out);
  }
  // Delete media that nothing on the site uses any more. Git still has it for Restore.
  sweep(files) {
    const all = [...new Set([...this.html(), ...TEXTS])].filter(f => this.exists(f)).map(f => this.read(f)).join('\n');
    for (const f of new Set(files.filter(Boolean))) if (/^assets\/(work|My Designs|uploads|about)\//.test(f) && !all.includes(f) && this.exists(f)) this.io.remove(f);
  }
  place(tmp, dir, name, ext) {
    let f = `${dir}/${name}.${ext}`, n = 2;
    while (this.exists(f)) f = `${dir}/${name}-${n++}.${ext}`;
    this.io.put(tmp, f);
    return f;
  }

  // ---------- details used in many places ----------
  details() {
    const x = D.doc(this.read('index.html'));
    const href = re => findAll(x.root, e => e.tagName === 'a' && re.test(attr(e, 'href') || '')).map(e => attr(e, 'href'))[0] || '';
    const seo = {};
    for (const f of this.editable()) { const r = D.doc(this.read(f)).root; seo[f] = { name: nameOf(f), title: clean(text(find(r, e => e.tagName === 'title'))), description: attr(find(r, e => attr(e, 'name') === 'description'), 'content') }; }
    const wa = href(/wa\.me/).replace(/\D/g, '');
    const shown = findAll(x.root, e => has(e, 'contact-value')).map(e => clean(text(e))).find(t => t.replace(/\D/g, '') === wa) || '+' + wa;
    return { email: href(/^mailto:/).slice(7), phone: shown, instagram: href(/instagram\.com/), youtube: findAll(x.root, e => has(e, 'social-link')).map(e => attr(e, 'href')).find(h => /youtube/.test(h)) || '', seo };
  }
  setDetails(n) {
    const o = this.details(), files = [...this.html(), 'script.js', 'showreel.js', 'assets/resume.html'].filter(f => this.exists(f)), swaps = [];
    const email = String(n.email || '').trim(), phone = clean(n.phone || '');
    if (!/^[^\s@<>"'`\\]+@[^\s@<>"'`\\]+\.[a-z]{2,}$/i.test(email)) throw new Error('The email address is not valid.');
    if (!/^\+[\d ()-]{8,22}$/.test(phone)) throw new Error('Start the phone number with + and the country code, like +92 300 1234567.');
    for (const k of ['instagram', 'youtube']) if ((n[k] || o[k]) && !/^https:\/\/[^\s"'<>`\\]+$/.test(n[k] || '')) throw new Error(k + ' link must start with https://.');
    if (email !== o.email) swaps.push([o.email, email]);
    const od = o.phone.replace(/\D/g, ''), nd = phone.replace(/\D/g, '');
    if (phone !== o.phone) swaps.push([o.phone, phone], [o.phone.replace(/\s+/g, '-'), phone.replace(/[\s()]+/g, '-')], ['wa.me/' + od, 'wa.me/' + nd], ['tel:+' + od, 'tel:+' + nd]);
    for (const k of ['instagram', 'youtube']) if (n[k] !== o[k] && o[k]) swaps.push([o[k], n[k]]);
    for (const f of files) { let s = this.read(f); const a = s; for (const [x, y] of swaps) if (x) s = s.split(x).join(y); if (s !== a) this.write(f, s); }
    for (const f of this.html()) {
      const a = o.seo[f], b = n.seo?.[f]; if (!b) continue;
      const title = clean(b.title), description = clean(b.description);
      if (!title || !description) throw new Error('The Google title and description cannot be empty.');
      const x = D.doc(this.read(f)), sp = [];
      if (title !== a.title) sp.push(...D.setInner(find(x.root, e => e.tagName === 'title'), escText(title)));
      if (description !== a.description) for (const m of findAll(x.root, e => e.tagName === 'meta' && attr(e, 'content') === a.description)) sp.push(...D.setAttr(m, 'content', description));
      this.splice(f, sp);
      if (description !== a.description) { const s = this.read(f); this.write(f, s.split(JSON.stringify(a.description)).join(JSON.stringify(description).replace(/</g, '\\u003c'))); }
    }
    this.finish();
  }

  // ---------- fixed photos and files ----------
  files() {
    const L = [
      ['hero', 'Hero photo (cut out on a clear background)', 'image', ['assets/hero/cutout.webp']],
      ['reel', 'Intro reel (video)', 'video', ['assets/m-anas-intro-reel.mp4']],
      ['reel-poster', 'Intro reel thumbnail', 'image', ['assets/intro-post.webp', 'assets/intro-post-1000.webp']],
      ['ai-intro', 'AI intro (video)', 'video', ['assets/ai-intro.mp4']],
      ['ai-intro-poster', 'AI intro thumbnail', 'image', ['assets/ai-intro.webp']],
      ['avatar', 'About section AI avatar (video)', 'video', ['assets/about/avatar-clip.mp4']],
      ['avatar-poster', 'AI avatar thumbnail', 'image', ['assets/about/avatar-clip.webp']],
      ['og', 'Image shown when the link is shared', 'image', ['assets/og-image.jpg']],
      ['cv-pdf', 'CV (PDF)', 'pdf', ['assets/resume.pdf']]
    ];
    return L.filter(l => l[3].every(f => this.exists(f))).map(([id, name, type, files]) => ({ id, name, type, files, size: this.io.size(files[0]) }));
  }
  reelTime(sec) {
    const x = D.doc(this.read('index.html')), v = find(x.root, e => attr(e, 'id') === 'introPlayBtn');
    const old = clean(text(find(v, e => has(e, 'intro-time')))), n = Math.round(sec), oldS = old.split(':').reduce((a, b) => a * 60 + +b, 0);
    let src = x.src;
    src = src.replace(`<span class="intro-time">${old}</span>`, `<span class="intro-time">${dur(n)}</span>`).replace(/(Watch intro reel<small>)[\d:]+/, '$1' + dur(n).padStart(5, '0'));
    src = src.replace(/((?:Watch|Play) intro reel, )\d+ seconds/g, `$1${n} seconds`);
    void oldS; this.write('index.html', src);
  }
}
export function ytId(u) {
  u = String(u || '').trim();
  const m = /(?:v=|youtu\.be\/|shorts\/|embed\/|\/vi\/|live\/)([\w-]{11})/.exec(u) || /^([\w-]{11})$/.exec(u);
  if (!m) throw new Error('Enter the full YouTube link, like https://www.youtube.com/watch?v=...');
  return m[1];
}
// Adding two attributes to one tag lands on the same spot, so join them into one edit.
function merge(list) {
  const m = new Map();
  for (const x of list) { const k = x.s + ':' + x.e; if (m.has(k) && x.s === x.e) m.get(k).t += x.t; else m.set(k + (m.has(k) ? 'x' : ''), { ...x }); }
  return [...m.values()];
}
export { SIZES, KEEP_EXACT, dur };
