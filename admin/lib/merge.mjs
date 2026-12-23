// Combines two sets of changes to the same text, line by line.
import { settle } from './settle.mjs';

// Changed line ranges between two lists of lines: [from, to, newFrom, newTo]
export function diff(a, b) {
  let s = 0, ea = a.length, eb = b.length;
  while (s < ea && s < eb && a[s] === b[s]) s++;
  while (ea > s && eb > s && a[ea - 1] === b[eb - 1]) { ea--; eb--; }
  const n = ea - s, m = eb - s;
  if (!n && !m) return [];
  if (!n || !m) return [[s, ea, s, eb]];
  const max = n + m, v = new Map([[1, 0]]), trace = [];
  let found = false;
  for (let d = 0; d <= max && !found; d++) {
    trace.push(new Map(v));
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && (v.get(k - 1) ?? -1) < (v.get(k + 1) ?? -1)) ? v.get(k + 1) ?? 0 : (v.get(k - 1) ?? 0) + 1;
      while (x < n && x - k < m && a[s + x] === b[s + x - k]) x++;
      v.set(k, x);
      if (x >= n && x - k >= m) { found = true; break; }
    }
  }
  const same = []; let x = n, y = m;
  for (let d = trace.length - 1; d >= 0; d--) {
    const t = trace[d], k = x - y, pk = k === -d || (k !== d && (t.get(k - 1) ?? -1) < (t.get(k + 1) ?? -1)) ? k + 1 : k - 1, px = t.get(pk) ?? 0, py = px - pk;
    while (x > px && y > py && x > 0 && y > 0) { x--; y--; same.push([x, y]); }
    if (!d) break;
    x = px; y = py;
  }
  same.reverse().push([n, m]);
  const out = []; let i = 0, j = 0;
  for (const [p, q] of same) { if (p > i || q > j) out.push([s + i, s + p, s + j, s + q]); i = p + 1; j = q + 1; }
  return out;
}

// Returns the combined text, or null when both sides changed the same thing differently.
export function merge3(ours, base, theirs, file) {
  if (ours === base || ours === theirs) return theirs; if (theirs === base) return ours;
  const cut = s => s.split(/(?<=\n)/), A = cut(ours), O = cut(base), B = cut(theirs), da = diff(O, A), db = diff(O, B), out = [];
  let p = 0, i = 0, j = 0, sa = 0, sb = 0; // sa/sb: how far each side is shifted from the base
  while (i < da.length || j < db.length) {
    let lo = Math.min(da[i]?.[0] ?? Infinity, db[j]?.[0] ?? Infinity), hi = lo; const i0 = i, j0 = j, a0 = sa, b0 = sb;
    for (let more = true; more;) {
      more = false;
      if (i < da.length && da[i][0] <= hi) { hi = Math.max(hi, da[i][1]); sa += da[i][3] - da[i][2] - (da[i][1] - da[i][0]); i++; more = true; }
      if (j < db.length && db[j][0] <= hi) { hi = Math.max(hi, db[j][1]); sb += db[j][3] - db[j][2] - (db[j][1] - db[j][0]); j++; more = true; }
    }
    out.push(...O.slice(p, lo)); p = hi;
    const a = A.slice(lo + a0, hi + sa).join(''), b = B.slice(lo + b0, hi + sb).join(''), o = O.slice(lo, hi).join('');
    if (j === j0) out.push(a); else if (i === i0) out.push(b); else if (a === b) out.push(a);
    else { const s = settle(a, o, b, file); if (s === null) return null; out.push(s); }
  }
  out.push(...O.slice(p));
  return out.join('');
}
