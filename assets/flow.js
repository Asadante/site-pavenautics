/* ---------------------------------------------------------------
   Home hero: air over a wing, across the whole hero.
   The same language as the careers page (streamlines of potential flow
   round a Joukowski wing section, green time lines released together
   upstream), with a different wing: more camber, a higher angle of
   attack, and set large in the right of the screen, so the lines part
   round it and the upper flow visibly arrives first. The wing itself is
   never drawn; the air shows its shape.
   The time lines run at the real speed of the flow over this section
   (the circle-plane speed corrected by the mapping), so the pulses
   stretch over the top surface and lag underneath.
   Pauses with its button, off screen and in a background tab; a still
   frame under reduced motion. No libraries.
   --------------------------------------------------------------- */
(() => {
  'use strict';
  const canvas = document.getElementById('flow');
  const toggle = document.getElementById('flow-toggle');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  const box = canvas.parentElement;
  const hero = canvas.closest('.hero') || box;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------------- the wing section ---------------- */
  const AOA = 8 * Math.PI / 180;              // angle of attack
  const X0 = -0.07, Y0 = 0.15;                 // circle centre: thickness and camber
  const R = Math.hypot(1 - X0, Y0);            // the circle passes through z = 1, the trailing edge
  const GAMMA = 4 * Math.PI * R * Math.sin(AOA + Math.asin(Y0 / R));   // Kutta condition, U = 1
  const ca = Math.cos(AOA), sa = Math.sin(AOA);
  const G = GAMMA / (2 * Math.PI);

  // complex velocity in the circle plane: dw/dz = e^{-ia} - R^2 e^{ia}/(z-z0)^2 + i G/(2 pi (z-z0)),
  // returned as the flow direction (u, v) and its speed there
  function vel(x, y) {
    const dx = x - X0, dy = y - Y0;
    const d2r = dx * dx - dy * dy, d2i = 2 * dx * dy, m2 = d2r * d2r + d2i * d2i;
    const t2r = R * R * (ca * d2r + sa * d2i) / m2, t2i = R * R * (sa * d2r - ca * d2i) / m2;
    const m1 = dx * dx + dy * dy;
    const wr = ca - t2r + G * dy / m1, wi = -sa - t2i + G * dx / m1;
    return [wr, -wi];
  }
  // |dz/dzeta|^2 of the Joukowski map z = zeta + 1/zeta: turns circle-plane speed into real speed
  function stretch2(x, y) {
    const m = x * x + y * y, ir = (x * x - y * y) / (m * m), ii = -2 * x * y / (m * m);
    const r = 1 - ir, i = -ii;
    return r * r + i * i;
  }
  // circle plane to wing plane, then turned so the free stream runs level
  function toWing(x, y) {
    const m = x * x + y * y, zr = x + x / m, zi = y - y / m;
    return [zr * ca + zi * sa, -zr * sa + zi * ca];
  }

  /* ---------------- streamlines, laid out for the screen ---------------- */
  let W = 0, H = 0, dpr = 1, lines = [], scale = 1, cx = 0, cy = 0;
  const wide = () => matchMedia('(min-width: 1024px)').matches;

  function place() {
    if (!wide()) {
      // narrow screens: the canvas is its own block under the text; the wing in its middle
      scale = 0.66 * W / 4.05;
      cx = W * 0.5; cy = H * 0.5;
      return;
    }
    // wide screens: the canvas lies under the whole hero and the air shows below the text.
    // The wing sits in the middle of that space, as large as it allows.
    const r = box.getBoundingClientRect();
    const text = hero.querySelector('.hero__text');
    const top = text ? text.getBoundingClientRect().bottom - r.top + 12 : H * 0.42;
    canvas.style.setProperty('--flow-top', Math.round(top) + 'px');
    const room = H - top;
    const chord = Math.min(W * 0.46, room * 1.5, 820);
    scale = chord / 4.05;
    cx = W * 0.52; cy = top + room * 0.5;
  }

  function build() {
    const rect = box.getBoundingClientRect();
    W = Math.max(1, Math.round(rect.width)); H = Math.max(1, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    place();
    const narrow = W < 700;
    // the lines start upstream of the left edge and run past the right edge, top to bottom of the canvas
    const up = Math.max(5, cx / scale + 1.2), down = Math.max(5, (W - cx) / scale + 1.2);
    const above = cy / scale + 1, below = (H - cy) / scale + 1;
    const gap = narrow ? 11 : 14;                // px between lines upstream
    const n = Math.max(18, Math.round((above + below) * scale / gap));
    const ds = 0.016;
    lines = [];
    for (let i = 0; i < n; i++) {
      const s = below - (above + below) * (i + 0.5) / n;   // offset across the stream, in wing units
      // start far upstream, along the free-stream direction, so the line arrives level
      let x = X0 - up * ca + s * sa, y = Y0 - up * sa - s * ca;
      const px = [], py = [], tt = [];
      let t = 0, lx = -1e9, ly = -1e9;
      for (let k = 0; k < 6000; k++) {
        const [wx, wy] = toWing(x, y);
        const sx = cx + wx * scale, sy = cy - wy * scale;
        if (k === 0 || (sx - lx) ** 2 + (sy - ly) ** 2 > 9) { px.push(sx); py.push(sy); tt.push(t); lx = sx; ly = sy; }
        if ((x - X0) * ca + (y - Y0) * sa > down) break;
        const [u, v] = vel(x, y), sp = Math.hypot(u, v) || 1e-6;
        const mx = x + 0.5 * ds * u / sp, my = y + 0.5 * ds * v / sp;
        const [u2, v2] = vel(mx, my), sp2 = Math.hypot(u2, v2) || 1e-6;
        // real time for this step: distance in the wing plane over the real speed there
        const k2 = stretch2(mx, my);
        t += ds * k2 / Math.max(sp2, 0.05 * Math.sqrt(k2));
        x += ds * u2 / sp2; y += ds * v2 / sp2;
        if ((x - X0) ** 2 + (y - Y0) ** 2 < R * R * 1.0004) break;   // never enter the body
      }
      if (px.length > 2) lines.push({ px: Float32Array.from(px), py: Float32Array.from(py), t: Float32Array.from(tt), near: Math.abs(s) });
    }
  }

  /* ---------------- the pointer: a hand in the tunnel, the lines bend round it ---------------- */
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, a: 0, ta: 0 };
  hero.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || reduced.matches) return;
    const r = canvas.getBoundingClientRect();
    ptr.tx = e.clientX - r.left; ptr.ty = e.clientY - r.top; ptr.ta = 1;
    if (ptr.a < 0.01) { ptr.x = ptr.tx; ptr.y = ptr.ty; }
    kick();
  });
  hero.addEventListener('pointerleave', () => { ptr.ta = 0; kick(); });
  let bx = 0, by = 0;
  function bend(x, y) {
    bx = x; by = y;
    if (ptr.a < 0.002) return;
    const dx = x - ptr.x, dy = y - ptr.y, d2 = dx * dx + dy * dy;
    if (d2 > 90000) return;
    const d = Math.sqrt(d2) || 1, f = ptr.a * 30 * Math.exp(-d2 / 12168);
    bx = x + dx / d * f * 0.45; by = y + dy / d * f;
  }

  /* ---------------- drawing ---------------- */
  let clock = 0, revealT = reduced.matches ? 1 : 0, reveal = revealT, playing = !reduced.matches, visible = true, raf = 0, last = 0;
  const PERIOD = 2.4, PULSE = 0.2, SPEED = 0.9;   // pulse spacing and length in flow time; flow time per second

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W * reveal, H); ctx.clip();
    ctx.lineWidth = 1; ctx.lineJoin = 'round';
    // lines close to the wing are a little stronger, so its shape reads from a distance
    for (const L of lines) {
      const near = Math.max(0, 1 - L.near / 2.4);
      ctx.strokeStyle = `rgba(56,73,139,${(0.16 + 0.26 * near).toFixed(3)})`;
      ctx.beginPath();
      for (let i = 0; i < L.px.length; i++) { bend(L.px[i], L.py[i]); i ? ctx.lineTo(bx, by) : ctx.moveTo(bx, by); }
      ctx.stroke();
    }
    // the wing section itself, faint, so the shape the air describes is there to be seen
    ctx.beginPath();
    for (let k = 0; k <= 160; k++) {
      const a = k / 160 * 2 * Math.PI, [wx, wy] = toWing(X0 + R * Math.cos(a), Y0 + R * Math.sin(a));
      k ? ctx.lineTo(cx + wx * scale, cy - wy * scale) : ctx.moveTo(cx + wx * scale, cy - wy * scale);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(56,73,139,.07)'; ctx.fill();
    ctx.strokeStyle = 'rgba(56,73,139,.55)'; ctx.lineWidth = 1.25; ctx.stroke();
    ctx.lineWidth = 1;
    // pulses released together upstream: time lines that stretch over the wing and lag beneath it
    ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(0,126,75,.9)';
    let end = 0; for (const L of lines) end = Math.max(end, L.t[L.t.length - 1]);
    const fronts = Math.ceil(end / PERIOD) + 1;
    ctx.beginPath();
    for (const L of lines) {
      const T = L.t, last = T[T.length - 1];
      for (let k = 0; k < fronts; k++) {
        const head = (clock % PERIOD) + k * PERIOD;
        if (head - PULSE > last) break;
        const tail = head - PULSE;
        let lo = 0, hi = T.length - 1;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (T[mid] < tail) lo = mid + 1; else hi = mid; }
        let started = false;
        for (let i = lo; i < T.length && T[i] <= head; i++) {
          bend(L.px[i], L.py[i]);
          if (started) ctx.lineTo(bx, by); else { ctx.moveTo(bx, by); started = true; }
        }
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (revealT < 1) { revealT = Math.min(1, revealT + dt / 1.8); reveal = revealT >= 1 ? 1 : 1 - Math.pow(2, -10 * revealT); }
    ptr.a += (ptr.ta - ptr.a) * Math.min(1, dt * 6);
    ptr.x += (ptr.tx - ptr.x) * Math.min(1, dt * 10);
    ptr.y += (ptr.ty - ptr.y) * Math.min(1, dt * 10);
    if (playing) clock += dt * SPEED;
    draw();
    const settling = revealT < 1 || Math.abs(ptr.ta - ptr.a) > 0.002;
    if (visible && (playing || settling)) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && visible) { last = 0; raf = requestAnimationFrame(frame); } }
  function rebuild() { build(); draw(); kick(); }

  if (reduced.matches) clock = 2.1;   // a still frame: time lines already bent by the wing
  rebuild();
  if (document.fonts) document.fonts.ready.then(rebuild);   // the headline's final size moves the wing
  let rz = 0;
  new ResizeObserver(() => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { cancelAnimationFrame(raf); raf = 0; rebuild(); }); }).observe(box);
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); else { cancelAnimationFrame(raf); raf = 0; } }).observe(canvas);
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) kick(); });
  reduced.addEventListener('change', () => { playing = !reduced.matches; revealT = reveal = 1; if (!playing) clock = clock || 2.1; rebuild(); });

  if (toggle) toggle.addEventListener('click', () => {
    playing = !playing;
    toggle.setAttribute('aria-pressed', String(!playing));
    toggle.setAttribute('aria-label', playing ? 'Pause the animation' : 'Play the animation');
    toggle.querySelector('.stage__ctrl-label').textContent = playing ? 'Pause' : 'Play';
    kick();
  });
})();
