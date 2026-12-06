// Hero banner: robot-arm CAD viewport (forward kinematics), status bar, CTA buttons, profile text.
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

  // Robot arm — planar 3-link forward kinematics in SVG units (1 unit = 2.5 mm)
  const SHOULDER = { x: 170, y: 200 }, GROUND_Y = 262, MM = 2.5;
  const L1 = 110, L2 = 92, L3 = 30;
  const j1 = $('#arm-j1'), j2 = $('#arm-j2'), j3 = $('#arm-j3');
  const arc = $('#arc-j1'), arcLabel = $('#arc-j1-label'), trail = $('#arm-trail');
  if (!j1 || !j2 || !j3) return;
  const rad = (d) => d * Math.PI / 180;
  const points = [];

  function pose(t) {
    const a1 = -62 + 16 * Math.sin(0.55 * t);
    const a2 = 58 + 22 * Math.sin(0.8 * t + 1.2);
    const a3 = 20 + 25 * Math.sin(1.1 * t + 0.4);
    j1.setAttribute('transform', `translate(${SHOULDER.x} ${SHOULDER.y}) rotate(${a1.toFixed(2)})`);
    j2.setAttribute('transform', `translate(${L1} 0) rotate(${a2.toFixed(2)})`);
    j3.setAttribute('transform', `translate(${L2} 0) rotate(${a3.toFixed(2)})`);

    const s1 = rad(a1), s2 = rad(a1 + a2), s3 = rad(a1 + a2 + a3);
    const x = SHOULDER.x + L1 * Math.cos(s1) + L2 * Math.cos(s2) + L3 * Math.cos(s3);
    const y = SHOULDER.y + L1 * Math.sin(s1) + L2 * Math.sin(s2) + L3 * Math.sin(s3);

    // joint-angle arc at J1 (reference: horizontal)
    const r = 42, ex = SHOULDER.x + r * Math.cos(s1), ey = SHOULDER.y + r * Math.sin(s1);
    arc?.setAttribute('d', `M${SHOULDER.x + r} ${SHOULDER.y} A${r} ${r} 0 0 0 ${ex.toFixed(1)} ${ey.toFixed(1)}`);
    if (arcLabel) {
      const mid = s1 / 2, lr = 56;
      arcLabel.setAttribute('x', (SHOULDER.x + lr * Math.cos(mid) + 4).toFixed(1));
      arcLabel.setAttribute('y', (SHOULDER.y + lr * Math.sin(mid) + 3).toFixed(1));
      arcLabel.textContent = `${(-a1).toFixed(1)}°`;
    }

    // status bar readout (joint angles in robot convention: positive = lift)
    setText('#sb-x', `X ${((x - SHOULDER.x) * MM).toFixed(1)}`);
    setText('#sb-z', `Z ${((GROUND_Y - y) * MM).toFixed(1)}`);
    setText('#sb-j1', `${(-a1).toFixed(1)}°`);
    setText('#sb-j2', `${(-a2).toFixed(1)}°`);
    setText('#sb-j3', `${(-a3).toFixed(1)}°`);
    return { x, y };
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0, lastTrail = 0;
  const start = performance.now() - 4000;
  function frame(now) {
    const p = pose((now - start) / 1000);
    if (now - lastTrail > 60) {
      lastTrail = now;
      points.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
      if (points.length > 70) points.shift();
      trail?.setAttribute('points', points.join(' '));
    }
    raf = requestAnimationFrame(frame);
  }
  function run() {
    cancelAnimationFrame(raf);
    const visible = !hero.hidden && document.visibilityState === 'visible';
    if (reduce.matches || !visible) { pose(4); return; }
    raf = requestAnimationFrame(frame);
  }
  // Pause when the banner is off-screen or the tab is hidden
  new IntersectionObserver(([e]) => { if (e.isIntersecting) run(); else cancelAnimationFrame(raf); }).observe(hero);
  document.addEventListener('visibilitychange', run);
  reduce.addEventListener?.('change', run);
  run();
})();
