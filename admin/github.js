// Talks to GitHub with the owner's own access key. The key stays in this browser.
import { OWNER, REPO, BRANCH, API, RAW } from './config.js';
const NAME = 'portfolio-admin-key', repo = `/repos/${OWNER}/${REPO}`;
let key = null; try { key = sessionStorage.getItem(NAME) || localStorage.getItem(NAME); } catch { /* storage is off */ }
export const signedIn = () => !!key;
export function signOut() { key = null; for (const s of [localStorage, sessionStorage]) s.removeItem(NAME); }
export class SignedOut extends Error {}

async function api(method, path, body) {
  let r;
  try { r = await fetch(API + path, { method, cache: 'no-store', headers: { Authorization: 'Bearer ' + key, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }); }
  catch { throw Object.assign(new Error('Could not reach GitHub. Check your internet connection. Your work is safe.'), { offline: true }); }
  if (r.ok) return r.json();
  if (r.status === 401) throw new SignedOut('Your sign-in has expired or was removed. Sign in again. Your work is safe.');
  const j = await r.json().catch(() => ({}));
  const e = new Error(r.status === 403 && /rate limit/i.test(j.message) ? 'GitHub is asking for a short break. Try again in a few minutes.' : r.status === 403 || r.status === 404 ? 'GitHub did not allow this. Sign out, then sign in with a new access key.' : 'GitHub had a problem. Try again in a minute. Your work is safe.');
  e.status = r.status; console.warn(method, path, r.status, j.message); throw e;
}
export async function signIn(k, keep) {
  key = k.trim();
  try {
    if (!/^(github_pat_|gh[a-z]_)\w+$/.test(key)) throw new Error('That does not look like an access key. It starts with github_pat_');
    // Saving an empty, unused piece of text is the one sure way to learn if the key may write to the site.
    try { await api('POST', repo + '/git/blobs', { content: '', encoding: 'utf-8' }); }
    catch (e) { throw e instanceof SignedOut ? new Error('GitHub did not accept this key. Copy the whole key and try again.') : e.status ? new Error(`This key cannot change the site. Make a new one, choose the repository ${REPO}, and keep Contents set to "Read and write".`) : e; }
    (keep ? localStorage : sessionStorage).setItem(NAME, key);
  } catch (e) { key = null; throw e; }
}
export const head = async () => (await api('GET', `${repo}/git/ref/heads/${BRANCH}`)).object.sha;
export async function tree(sha) {
  const t = await api('GET', `${repo}/git/trees/${sha}?recursive=1`);
  if (t.truncated) throw new Error('The site has too many files for the online dashboard. Tell Claude.');
  return new Map(t.tree.filter(x => x.type === 'blob').map(x => [x.path, { sha: x.sha, size: x.size }]));
}
export const rawUrl = (sha, path) => `${RAW}/${OWNER}/${REPO}/${sha}/${path.split('/').map(encodeURIComponent).join('/')}`;
export async function text(sha, path) {
  const r = await fetch(rawUrl(sha, path)).catch(() => null);
  if (!r?.ok) throw Object.assign(new Error('Could not load the site from GitHub. Check your internet connection and try again.'), { offline: true });
  return r.text();
}
// Newest first. Follows the main line only, like the History list on the computer.
export async function log(sha, pages = 3) {
  const all = new Map(), out = [];
  for (let p = 1; p <= pages; p++) { const l = await api('GET', `${repo}/commits?sha=${sha}&per_page=100&page=${p}`); for (const c of l) all.set(c.sha, c); if (l.length < 100) break; }
  for (let c = all.get(sha); c; c = all.get(c.parents[0]?.sha)) { const [subject, ...rest] = c.commit.message.split('\n'); out.push({ sha: c.sha, parent: c.parents[0]?.sha, subject, body: rest.join('\n'), time: Date.parse(c.commit.committer.date) }); }
  return out;
}
const b64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => rej(new Error('A file could not be read. Add it again.')); r.readAsDataURL(blob); });
export const putBlob = async blob => (await api('POST', repo + '/git/blobs', { content: await b64(blob), encoding: 'base64' })).sha;
export async function commit(parent, message, entries) {
  const base = (await api('GET', `${repo}/git/commits/${parent}`)).tree.sha;
  const t = await api('POST', repo + '/git/trees', { base_tree: base, tree: entries.map(e => ({ mode: '100644', type: 'blob', ...e })) });
  return (await api('POST', repo + '/git/commits', { message, tree: t.sha, parents: [parent] })).sha;
}
// Never forced: if someone else published first, GitHub refuses and nothing of theirs is lost.
export const moveMain = sha => api('PATCH', `${repo}/git/refs/heads/${BRANCH}`, { sha, force: false });
