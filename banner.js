// Hero banner: status bar clock/counter, CTA buttons, profile text. The CAD drawing itself is static SVG.
(() => {
  // ── Edit your profile here ───────────────────────────────────────────────
  const PROFILE = { initial: 'H', name: 'HSH', role: 'Robotics · 기구설계' };
  // ─────────────────────────────────────────────────────────────────────────

  const $ = (s) => document.querySelector(s);
  const setText = (sel, text) => { const el = $(sel); if (el) el.textContent = text; };
  setText('#profile-initial', PROFILE.initial);
  setText('#profile-name', PROFILE.name);
  setText('#profile-role', PROFILE.role);
  setText('#tb-drawn', PROFILE.name);
  setText('#footer-name', PROFILE.name);
  setText('#footer-year', String(new Date().getFullYear()));

  const hero = $('.hero');
  if (!hero) return;

  // CTA buttons
  $('#hero-search')?.addEventListener('click', () => {
    const input = $('#site-search');
    input.scrollIntoView({ block: 'center', behavior: 'smooth' });
    input.focus({ preventScroll: true });
    input.select();
  });
  $('#hero-add')?.addEventListener('click', () => $('#add-site-global')?.click());

  // Status bar: clock + mirrored link/project counter
  const tick = () => setText('#sb-time', new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()) + ' KST');
  tick(); setInterval(tick, 30_000);
  const counter = $('#link-counter');
  const mirror = () => setText('#sb-count', (counter?.textContent || '').trim() || '— LINKS');
  if (counter) { mirror(); new MutationObserver(mirror).observe(counter, { childList: true, characterData: true, subtree: true }); }

  // The CAD drawing (AMR + arm) is static; its readouts are written directly in index.html.
})();
