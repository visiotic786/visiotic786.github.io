// Runs inside the preview of the site only. It is never published.
(() => {
  const { page, rev, edit } = window.__dash;
  addEventListener('submit', e => { e.preventDefault(); e.stopImmediatePropagation(); alert('This is a preview, so the form does not send messages from here.'); }, true);
  if (!edit && window.__inApp) addEventListener('click', e => {
    const a = e.target.closest?.('a[href]'); if (!a) return; const h = a.getAttribute('href');
    if (h.startsWith('#')) { e.preventDefault(); (h === '#' ? document.documentElement : document.getElementById(h.slice(1)))?.scrollIntoView({ behavior: 'smooth' }); return; }
    e.preventDefault(); const f = h.split('#')[0].replace(/^\//, ''), go = { '': 'home', 'index.html': 'home' }[f] || /^([\w-]+)\.html$/.exec(f)?.[1]; if (go) parent.postMessage({ go }, '*');
  });
  if (!edit || parent === window) return;
  const say = m => parent.postMessage({ dash: 1, page, rev, ...m }, '*');
  const css = document.createElement('style');
  css.textContent = '.__o{position:fixed;pointer-events:none;z-index:2147483646;border:2px solid #22c55e;border-radius:6px;box-sizing:border-box;display:none}.__s{border-color:#f59e0b;box-shadow:0 0 0 4000px rgba(0,0,0,.18)}*{cursor:pointer!important}iframe{pointer-events:none!important}';
  document.head.append(css);
  const box = c => { const b = document.createElement('div'); b.className = '__o ' + c; document.documentElement.append(b); return b; };
  const hov = box(''), sel = box('__s');
  let picked = null, over = null;
  const put = (b, el) => { if (!el?.isConnected) { b.style.display = 'none'; return; } const r = el.getBoundingClientRect(); Object.assign(b.style, { display: r.width ? 'block' : 'none', left: r.left - 4 + 'px', top: r.top - 4 + 'px', width: r.width + 8 + 'px', height: r.height + 8 + 'px' }); };
  const tick = () => { put(hov, over); put(sel, picked); requestAnimationFrame(tick); }; tick();
  const editable = t => t.closest('.design-tile') || t.closest('.work-tile') || t.closest('[data-e]');
  addEventListener('mousemove', e => { over = e.target.closest ? editable(e.target) : null; }, true);
  document.addEventListener('mouseleave', () => over = null);
  for (const n of ['pointerdown', 'mousedown', 'mouseup', 'pointerup', 'touchstart']) addEventListener(n, e => e.stopImmediatePropagation(), true);
  addEventListener('click', e => {
    e.preventDefault(); e.stopImmediatePropagation();
    const d = e.target.closest('.design-tile'); if (d) return say({ tile: d.dataset.workImage });
    const ids = []; for (let x = e.target; x; x = x.parentElement) if (x.dataset?.e) ids.push(x.dataset.e);
    if (ids.length) say({ ids }); else say({ none: 1 });
  }, true);
  const KEY = '__y' + page;
  addEventListener('scroll', () => sessionStorage.setItem(KEY, scrollY), { passive: true });
  const y = +sessionStorage.getItem(KEY); if (y) { const go = () => scrollTo({ top: y, behavior: 'instant' }); go(); addEventListener('load', go); setTimeout(go, 300); }
  addEventListener('message', e => {
    if (e.source !== parent || !e.data?.dash) return;
    const m = e.data;
    if ('select' in m) { picked = m.select ? document.querySelector(`[data-e="${CSS.escape(m.select)}"]`) : null; if (picked && m.scroll) picked.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    if (m.anchor) document.getElementById(m.anchor)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    if (m.sec !== undefined) document.querySelector(`[data-sec="${m.sec}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
  say({ ready: 1 });
})();
