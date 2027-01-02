// Two people adding work both change the piece counts. Those clashes are safe to settle
// because the counts are worked out again right after. New items added in the same
// spot are both kept. Anything else is left alone (returns null).
const norm = s => s.replace(/\?v=[\w-]+/g, '?v=').replace(/\d+ pieces/g, 'N pieces').replace(/<span>\d+<\/span>/g, '<span>N</span>').replace(/>See \d+ /g, '>See N ').replace(/<lastmod>[^<]*/g, '<lastmod>');
export function settle(a, base, b, file) {
  if (norm(a) === norm(b) || norm(b) === norm(base)) return a; // only counts differ, so keep the real edit
  if (norm(a) === norm(base)) return b;
  if (!base.trim() && file.endsWith('.html')) return a + b; // both sides only added items
  return null;
}
export const CLASH = 'The live site has a different change in the same place, so the two cannot be combined automatically. Your work is safe. Ask Claude to "merge my dashboard changes with the live site".';
