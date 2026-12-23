// Reads the site's own HTML and changes only the exact characters that were edited.
// Everything else in the file stays byte for byte the same, so the design cannot drift.
import { parse, parseFragment, serialize } from './parse5.mjs';

// Short fingerprint of a text. Used to notice changes, not for security.
export const hash = s => {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0');
};
export const escText = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const escAttr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
export const attr = (el, n) => el.attrs?.find(a => a.name === n)?.value;
export const classes = el => (attr(el, 'class') || '').split(/\s+/).filter(Boolean);
export const has = (el, c) => classes(el).includes(c);
export const kids = el => (el.childNodes || []).filter(n => n.tagName);
export const loc = el => el.sourceCodeLocation;
export function* walk(el) { for (const c of kids(el)) { yield c; yield* walk(c); } }
export const find = (el, fn) => { for (const e of walk(el)) if (fn(e)) return e; };
export const findAll = (el, fn) => [...walk(el)].filter(fn);
export const closest = (el, fn) => { for (let e = el; e && e.tagName; e = e.parentNode) if (fn(e)) return e; };
export const text = el => el.nodeName === '#text' ? el.value : (el.childNodes || []).map(text).join('');
export const clean = s => s.replace(/\s+/g, ' ').trim();

export function applySplices(src, list) {
  const sorted = [...list].sort((a, b) => b.s - a.s || b.e - a.e);
  let last = Infinity, out = src;
  for (const { s, e, t } of sorted) {
    if (e > last) throw new Error('Two changes affect the same spot. Reopen the page and try again.');
    out = out.slice(0, s) + t + out.slice(e);
    last = s;
  }
  return out;
}

// One HTML region inside a file: a whole page, or a popup's HTML inside script.js.
export function region(src, start, end, { fragment = false, escape = s => s, prefix = 'r0' } = {}) {
  const raw = src.slice(start, end);
  const root = (fragment ? parseFragment : parse)(raw, { sourceCodeLocationInfo: true });
  const byId = new Map();
  let n = 0;
  for (const el of walk(root)) {
    const l = loc(el);
    el.region = null;
    if (!l) continue;
    el.eid = prefix + '-' + n++;
    byId.set(el.eid, el);
  }
  const r = { src, raw, start, root, byId, escape, prefix };
  for (const el of byId.values()) el.region = r;
  return r;
}
export const doc = src => region(src, 0, src.length);
export const outer = el => el.region.raw.slice(loc(el).startOffset, loc(el).endOffset);
const at = (el, s, e, t) => ({ s: el.region.start + s, e: el.region.start + e, t: el.region.escape(t) });

export function setAttr(el, name, value) {
  const l = loc(el), a = (l.attrs || l.startTag?.attrs)?.[name];
  if (value === null) {
    if (!a) return [];
    const before = el.region.raw.slice(0, a.startOffset).match(/\s*$/)[0].length;
    return [at(el, a.startOffset - before, a.endOffset, '')];
  }
  if (a) {
    if (attr(el, name) === String(value)) return [];
    return [at(el, a.startOffset, a.endOffset, `${name}="${escAttr(value)}"`)];
  }
  const p = l.startOffset + 1 + el.tagName.length;
  return [at(el, p, p, ` ${name}="${escAttr(value)}"`)];
}
export function setInner(el, html) {
  const l = loc(el);
  if (!l.startTag || !l.endTag) throw new Error('This part cannot be edited.');
  return [at(el, l.startTag.endOffset, l.endTag.startOffset, html)];
}
export const inner = el => el.region.raw.slice(loc(el).startTag.endOffset, loc(el).endTag.startOffset);
export function setTextNode(node, value) {
  const el = node.parentNode, l = node.sourceCodeLocation, raw = el.region.raw.slice(l.startOffset, l.endOffset);
  return [at(el, l.startOffset, l.endOffset, raw.match(/^\s*/)[0] + escText(value) + raw.match(/\s*$/)[0])];
}
export const gapBefore = el => el.region.raw.slice(0, loc(el).startOffset).match(/\s*$/)[0];
export function removeEl(el) {
  const l = loc(el);
  return [at(el, l.startOffset - gapBefore(el).length, l.endOffset, '')];
}
export const insertAfter = (el, html, gap = gapBefore(el)) => [at(el, loc(el).endOffset, loc(el).endOffset, gap + html)];
export const insertBefore = (el, html) => [at(el, loc(el).startOffset, loc(el).startOffset, html + gapBefore(el))];
export function insertInto(parent, html, index, gap) {
  const items = kids(parent);
  if (index < items.length) return insertBefore(items[index], html);
  if (items.length) return insertAfter(items[items.length - 1], html);
  const p = loc(parent).startTag.endOffset;
  return [at(parent, p, p, (gap ?? '\n' + ' '.repeat(20)) + html)];
}
export function swap(a, b) {
  const x = loc(a), y = loc(b), ra = outer(a), rb = outer(b);
  // Raw text is moved untouched, so it must not be escaped a second time.
  return [{ s: a.region.start + x.startOffset, e: a.region.start + x.endOffset, t: rb }, { s: b.region.start + y.startOffset, e: b.region.start + y.endOffset, t: ra }];
}
export function annotate(r) {
  const list = [];
  for (const el of r.byId.values()) {
    const l = loc(el);
    if (!l.startTag && !l.attrs && l.endOffset === l.startOffset) continue;
    const p = l.startOffset + 1 + el.tagName.length;
    if (r.raw[l.startOffset] === '<') list.push({ s: p, e: p, t: ` data-e="${el.eid}"` });
  }
  return applySplices(r.raw, list);
}

export function safeUrl(u) {
  u = String(u || '').trim();
  if (!u) throw new Error('The link cannot be empty.');
  if (/^[a-z][a-z0-9+.-]*:/i.test(u) && !/^(https?|mailto|tel):/i.test(u)) throw new Error('This link is not valid. Enter a link that starts with https://.');
  if (/^(www\.|[a-z0-9-]+\.(com|net|org|io|pk|ai|be)(\/|$))/i.test(u)) u = 'https://' + u;
  return u;
}
// Text typed in the editor may only carry simple formatting.
export function cleanRich(html) {
  const out = n => {
    if (n.nodeName === '#text') return escText(n.value.replace(/\u00a0/g, ' '));
    const body = (n.childNodes || []).map(out).join('');
    const map = { b: 'strong', strong: 'strong', i: 'em', em: 'em', small: 'small', code: 'code' };
    if (n.tagName === 'br') return '<br>';
    if (n.tagName === 'script' || n.tagName === 'style') return '';
    if (n.tagName === 'a' && attr(n, 'href')) {
      const href = safeUrl(attr(n, 'href'));
      return `<a href="${escAttr(href)}"${/^https?:/.test(href) ? ' target="_blank" rel="noopener noreferrer"' : ''}>${body}</a>`;
    }
    if (n.tagName === 'time') return `<time${attr(n, 'datetime') ? ` datetime="${escAttr(attr(n, 'datetime'))}"` : ''}>${body}</time>`;
    if (/^(div|p)$/.test(n.tagName || '') && body) return ' ' + body;
    return map[n.tagName] && body ? `<${map[n.tagName]}>${body}</${map[n.tagName]}>` : body;
  };
  return out(parseFragment(html)).replace(/[ \t\n]+/g, ' ').replace(/(<br>\s*)+$/, '').trim();
}
export { serialize };
