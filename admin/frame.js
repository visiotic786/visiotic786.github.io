// Shows the edited site inside the dashboard. It only works in a sealed frame, so nothing
// shown here can reach the dashboard or the access key.
(() => {
  if (self.origin !== 'null' || parent === window) return;
  const box = seed => { const m = new Map(Object.entries(seed)); return { getItem: k => m.get(String(k)) ?? null, setItem: (k, v) => { m.set(String(k), String(v)); if (String(k).startsWith('__y')) parent.postMessage({ dash: 1, keep: [String(k), String(v)] }, '*'); }, removeItem: k => m.delete(String(k)), clear: () => m.clear(), key: i => [...m.keys()][i] ?? null, get length() { return m.size; } }; };
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  addEventListener('message', function start(e) {
    const d = e.data; if (e.source !== parent || !d?.html) return;
    removeEventListener('message', start);
    for (const k of ['localStorage', 'sessionStorage']) { const v = box(d.kept); Object.defineProperty(window, k, { configurable: true, get: () => v }); }
    history.pushState = history.replaceState = () => {};
    window.__inApp = true;
    // Files that are not on the live site yet are shown from memory.
    const urls = d.files.map(([p, b]) => [p, URL.createObjectURL(b)]);
    const swap = s => { for (const [p, u] of urls) { s = s.split(p).join(u); const q = p.split('/').map(encodeURIComponent).join('/'); if (q !== p) s = s.split(q).join(u); } return s; };
    let html = swap(d.html);
    for (const [p, t, type] of d.texts) { const u = URL.createObjectURL(new Blob([swap(t)], { type })); html = html.replace(new RegExp(`(["'])${esc(p)}(\\?[^"']*)?\\1`, 'g'), () => `"${u}"`); }
    html = html.replace(/<base [^>]*>/, '').replace(/<head(\s[^>]*)?>/, h => `${h}<base href="${d.base}">`);
    // Files published a moment ago may not have reached the live site, so fall back to GitHub's copy.
    document.open();
    addEventListener('error', x => { const t = x.target; if (t instanceof HTMLImageElement && t.src.startsWith(d.site) && !t.dataset.again) { t.dataset.again = 1; t.removeAttribute('srcset'); t.closest('picture')?.querySelectorAll('source').forEach(s => s.remove()); t.src = d.raw + t.src.slice(d.site.length); } }, true);
    document.write(html); document.close();
  });
  parent.postMessage({ boot: 1 }, '*');
})();
