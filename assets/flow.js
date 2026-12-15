/* ---------------------------------------------------------------
   Home hero: one wing seen from above, coming in from the right edge
   of the screen, with the air flowing down over it.
   The aircraft flies up the screen; this is its left wing, tapered and
   swept back a little, drawn in fine lines. Streamlines bend over the
   wing, green time lines (parcels of air released together upstream)
   move down at the local speed, so they run ahead over the top of the
   wing, and a vortex trails from the tip.
   The drawing lies under the whole hero and clears softly round every
   line of text, so the text sits in it. It holds still under reduced
   motion, off screen and in a background tab. No libraries.
   --------------------------------------------------------------- */
(() => {
  'use strict';
  const canvas = document.getElementById('flow');
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext('2d');
  const box = canvas.parentElement;
  const hero = canvas.closest('.hero') || box;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const wideQ = matchMedia('(min-width: 1024px)');

  /* ---------------- the wing, in semispans ----------------
     s runs from the root (0) to the tip (1), c along the chord, downstream positive */
  const TLE = 0.25;                              // leading edge swept back about 14 degrees
  let KC = 1, C0 = 0.34, CT = 0.13;              // root and tip chord, taper 0.38
  const cLE = s => TLE * s;
  const cTE = s => C0 + (TLE + CT - C0) * s;
  const chord = s => cTE(s) - cLE(s);
  const at = (s, f) => cLE(s) + f * chord(s);
  const RC = 0.07;                               // share of the span past the right edge

  let W = 0, H = 0, dpr = 1, L = 1, O = [0, 0], wide = true, navH = 88;
  // screen point of (s, c): span runs left, the chord runs down the screen
  const S = (s, c) => [O[0] - L * s, O[1] + L * c];

  /* ---------------- the air ---------------- */
  const liftAt = s => (s <= 0 ? 1 : s >= 1 ? 0 : Math.sqrt(1 - s * s));
  const g = (x, m, w) => Math.exp(-(((x - m) / w) ** 2));
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // sideways drift over the top of the wing (+ toward the tip): a little outward ahead of the swept
  // edge, inward over the front of the wing, outward over the back; drawn in behind the tip
  function drift(s0, c) {
    let d = 0;
    if (s0 > -0.2) {
      const sw = Math.min(Math.max(s0, 0), 1), ch = chord(sw), t = (c - cLE(sw)) / ch;
      const A = 0.05 * ch * (0.3 + 0.7 * Math.sqrt(liftAt(sw))) * (s0 > 1 ? Math.exp(-(s0 - 1) / 0.05) : 1);
      d = A * (0.25 * g(t, -0.15, 0.3) - 0.9 * g(t, 0.32, 0.26) + 0.55 * g(t, 0.95, 0.4));
    }
    if (s0 > 0.9) d -= 0.022 * Math.exp(-Math.abs(s0 - 1) / 0.08) * smooth(cTE(1) - 0.25, cTE(1) + 0.5, c);
    return d;
  }
  // speed along a streamline: slowed just ahead of the wing, fast over the top
  function speed(s0, c) {
    if (s0 >= 1.02) return 1;
    const sw = Math.min(Math.max(s0, 0), 1), ch = chord(sw), t = (c - cLE(sw)) / ch, lf = 0.3 + 0.7 * liftAt(sw);
    let u = 1 - 0.22 * lf * g(t, -0.06, 0.10);
    if (t > 0 && t < 1) u += 0.70 * lf * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.65)), 0.8);
    return u;
  }

  /* ---------------- text: where it is, without its entrance offset ---------------- */
  const shiftOf = el => { const m = getComputedStyle(el).transform; if (!m || m === 'none') return 0; const v = m.match(/-?[\d.]+/g); return v ? parseFloat(v[5] || 0) : 0; };
  function rectsOf(el, lines) {
    const b = box.getBoundingClientRect(), dy = shiftOf(el.closest('.rise') || el);
    let rs;
    if (lines) { const r = document.createRange(); r.selectNodeContents(el); rs = Array.from(r.getClientRects()); }
    else rs = [el.getBoundingClientRect()];
    return rs.filter(r => r.width > 2).map(r => ({ left: r.left - b.left, right: r.right - b.left, top: r.top - b.top - dy, bottom: r.bottom - b.top - dy }));
  }

  function place() {
    wide = wideQ.matches;
    KC = wide ? 1 : 1.22;                          // a deeper chord on phones, so the wing reads at that size
    C0 = 0.34 * KC; CT = 0.13 * KC;
    navH = parseFloat(getComputedStyle(hero).paddingTop) || 88;
    const h1 = hero.querySelector('h1');
    const lines = rectsOf(h1, true);
    const top = Math.min(...lines.map(r => r.top)), bottom = Math.max(...lines.map(r => r.bottom)), right = Math.max(...lines.map(r => r.right));
    if (wide) {
      // the tip points into the headline, level with its lower half
      const tipX = right + 40;
      L = (W - tipX) / (1 - RC);
      const tipMid = (top + bottom) / 2 + 0.25 * (bottom - top);
      O = [W + RC * L, tipMid - L * (cLE(1) + (cTE(1) - cLE(1)) / 2)];
    } else {
      // the whole wing in the room between the headline and the description, with space under
      // it for the vortex; on wider tablets it stops short of the left edge rather than crowd the text
      const p = rectsOf(hero.querySelector('.hero__side p'), false)[0];
      const room = p ? p.top - bottom : W;
      const depth = Math.max(cTE(RC), cTE(1)) - cLE(RC);
      L = Math.min((W - W * 0.06) / (1 - RC), (room - 18 - 56) / depth);
      O = [W + RC * L, bottom + 18 - L * cLE(RC)];
    }
  }

  /* ---------------- layers built once per size ---------------- */
  let base = null, mask = null, dyn = null, lines = [];
  const layer = () => { const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); return [c, x]; };
  const pathOn = (cx, pts, close) => { cx.beginPath(); cx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) cx.lineTo(pts[i][0], pts[i][1]); if (close) cx.closePath(); };
  const bez = (p0, p1, p2, p3, n, out) => { for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t;
    out.push(S(u*u*u*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t*t*t*p3[0], u*u*u*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t*t*t*p3[1])); } };
  const along = (f, s1, s2, n = 30) => Array.from({ length: n + 1 }, (_, i) => { const s = s1 + (s2 - s1) * i / n; return S(s, at(s, f)); });

  function outline() {
    const pts = [], s0 = -0.12, sT = 0.975, cT1 = cTE(1);
    pts.push(S(s0, cLE(s0)));
    for (let i = 1; i <= 40; i++) { const s = s0 + (sT - s0) * i / 40; pts.push(S(s, cLE(s))); }
    // a rounded tip, raked back a little
    bez([sT, cLE(sT)], [1.006, cLE(1.006) + 0.002], [1.022, cT1 - 0.045], [1.012, cT1 - 0.002], 18, pts);
    bez([1.012, cT1 - 0.002], [1.006, cT1 + 0.004], [0.995, cTE(0.995)], [0.985, cTE(0.985)], 6, pts);
    for (let i = 0; i <= 40; i++) { const s = 0.985 + (s0 - 0.985) * i / 40; pts.push(S(s, cTE(s))); }
    return pts;
  }

  function drawWing(cx) {
    const o = outline(), lw = Math.max(0.85, L / 1000);
    cx.save();
    pathOn(cx, o, true); cx.fillStyle = 'rgba(241,243,249,0.92)'; cx.fill(); cx.clip();
    cx.strokeStyle = 'rgba(56,73,139,0.42)'; cx.lineWidth = lw; cx.lineCap = 'round';
    const line = p => { pathOn(cx, p, false); cx.stroke(); };
    const seg = (a, b) => { cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke(); };
    // flap inboard, aileron outboard with its trim tab
    line(along(0.70, -0.12, 0.52)); seg(S(0.52, at(0.52, 0.70)), S(0.52, cTE(0.52)));
    line(along(0.73, 0.545, 0.93)); for (const s of [0.545, 0.93]) seg(S(s, at(s, 0.73)), S(s, cTE(s)));
    line(along(0.90, 0.60, 0.70)); for (const s of [0.60, 0.70]) seg(S(s, at(s, 0.90)), S(s, cTE(s)));
    // front and rear spars, as their rivet rows show on the skin
    cx.setLineDash([1.5, 5]); cx.globalAlpha = 0.75;
    line(along(0.16, -0.12, 0.96)); line(along(0.62, -0.12, 0.96));
    cx.setLineDash([]); cx.globalAlpha = 1;
    cx.restore();
    cx.strokeStyle = 'rgba(21,28,58,0.80)'; cx.lineWidth = Math.max(1.1, L / 760); cx.lineJoin = 'round';
    pathOn(cx, o, false); cx.stroke();
    // the navigation light at the tip
    const p = S(0.988, cLE(0.988) + 0.034 * KC);
    cx.fillStyle = '#007e4b'; cx.beginPath(); cx.arc(p[0], p[1], Math.max(2, L / 300), 0, Math.PI * 2); cx.fill();
  }

  // the air shows round the wing and its wake and thins out toward the text
  function fieldMask(cx, c, topFade, bottomFade) {
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.globalCompositeOperation = 'destination-in';
    // into the bar at the top and into the page at the foot of the hero
    const gr = cx.createLinearGradient(0, 0, 0, H * dpr);
    const a = navH / H, b = Math.min(1, (navH + topFade) / H), d = Math.max(b, 1 - bottomFade / H);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(a, 'rgba(0,0,0,0)'); gr.addColorStop(b, '#000'); gr.addColorStop(d, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = gr; cx.fillRect(0, 0, c.width, c.height);
    cx.globalCompositeOperation = 'source-over';
  }
  function airField(cx, c) {
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.globalCompositeOperation = 'destination-in';
    let gr;
    if (wide) {
      const tip = S(1, cLE(1))[0];
      gr = cx.createLinearGradient((tip - 300) * dpr, 0, (tip + 30) * dpr, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, '#000');
    } else {
      const p = rectsOf(hero.querySelector('.hero__side p'), false)[0];
      const top = S(0, -0.08)[1] - 40, bot = p.top + 40;
      gr = cx.createLinearGradient(0, top * dpr, 0, bot * dpr);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.22, '#000'); gr.addColorStop(0.6, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    }
    cx.fillStyle = gr; cx.fillRect(0, 0, c.width, c.height);
    cx.globalCompositeOperation = 'source-over';
  }
  // soft clearings round each line of text, the buttons too
  function clearText(cx) {
    const pad = wide ? 26 : 14, out = [];
    for (const r of rectsOf(hero.querySelector('h1'), true)) out.push([r.left - pad, r.top - pad * 0.2, r.right - r.left + pad * 2, r.bottom - r.top + pad * 0.4]);
    for (const r of rectsOf(hero.querySelector('.hero__side p'), true)) out.push([r.left - pad, r.top - pad * 0.3, r.right - r.left + pad * 2, r.bottom - r.top + pad * 0.6]);
    for (const b of hero.querySelectorAll('.hero__actions .btn')) { const r = rectsOf(b, false)[0]; if (r) out.push([r.left - pad * 0.7, r.top - pad * 0.7, r.right - r.left + pad * 1.4, r.bottom - r.top + pad * 1.4]); }
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.globalCompositeOperation = 'destination-out';
    cx.filter = `blur(${(wide ? 22 : 12) * dpr}px)`;
    cx.fillStyle = '#000';
    for (const [x, y, w, h] of out) cx.fillRect(x * dpr, y * dpr, w * dpr, h * dpr);
    cx.filter = 'none';
    cx.globalCompositeOperation = 'source-over';
  }

  function build() {
    const r = box.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    place();

    // streamlines across the screen, and the time each one takes to reach each point
    const gap = (wide ? 15 : 12) / L;
    const sMax = (O[0] + 20) / L, sMin = (O[0] - W - 20) / L;
    const cA = (-O[1] - 20) / L, cB = (H - O[1] + 20) / L;
    const stations = [];
    for (let s0 = 0.5 * gap; s0 <= sMax; s0 += gap) stations.push(s0);
    for (let s0 = -0.5 * gap; s0 >= sMin; s0 -= gap) stations.push(s0);
    const n = Math.max(160, Math.round((cB - cA) * L / 3)), dc = 3 / L;
    lines = stations.map(s0 => {
      const pts = [];
      for (let i = 0; i <= n; i++) { const c = cA + (cB - cA) * i / n; pts.push(S(s0 + drift(s0, c), c)); }
      const c0 = cA - 1.2, m = Math.ceil((cB + 0.1 - c0) / dc), T = new Float32Array(m + 1);
      for (let i = 1; i <= m; i++) T[i] = T[i - 1] + dc / speed(s0, c0 + (i - 0.5) * dc);
      return { s0, pts, c0, dc, T };
    });

    // the still part: the wing, and the streamlines over it
    const [wc, wx] = layer();
    drawWing(wx);
    fieldMask(wx, wc, wide ? 60 : 24, wide ? 40 : 30);
    const [ac, ax] = layer();
    ax.lineWidth = 1; ax.lineCap = 'round'; ax.lineJoin = 'round'; ax.strokeStyle = 'rgba(56,73,139,0.22)';
    ax.beginPath();
    for (const l of lines) { ax.moveTo(l.pts[0][0], l.pts[0][1]); for (let i = 1; i < l.pts.length; i++) ax.lineTo(l.pts[i][0], l.pts[i][1]); }
    ax.stroke();
    fieldMask(ax, ac, wide ? 120 : 60, wide ? 140 : 90); airField(ax, ac);
    const [bc, bx] = layer();
    bx.setTransform(1, 0, 0, 1, 0, 0); bx.drawImage(wc, 0, 0); bx.drawImage(ac, 0, 0);
    clearText(bx);
    base = bc;

    // the mask the moving parts are drawn through
    const [mc, mx] = layer();
    mx.setTransform(1, 0, 0, 1, 0, 0); mx.fillStyle = '#000'; mx.fillRect(0, 0, mc.width, mc.height);
    fieldMask(mx, mc, wide ? 120 : 60, wide ? 140 : 90); airField(mx, mc); clearText(mx);
    mask = mc;
    dyn = layer();
  }

  /* ---------------- the moving parts ---------------- */
  const PERIOD = () => (wide ? 0.52 : 0.62);
  function drawPulses(cx, clock) {
    const per = PERIOD(), DASH = wide ? 0.026 : 0.034;
    cx.lineWidth = wide ? 1.8 : 1.6; cx.lineCap = 'round'; cx.strokeStyle = '#007e4b';
    cx.beginPath();
    const cTop = (-O[1] - 20) / L, cBot = (H - O[1] + 20) / L;
    for (const l of lines) {
      const { T, c0, dc, s0 } = l, Tend = T[T.length - 1];
      // parcels released every period; the one released k periods ago has travelled for clock - k*per
      const kMin = Math.max(0, Math.ceil((clock - Tend) / per)), kMax = Math.floor(clock / per);
      for (let k = kMin; k <= kMax; k++) {
        const tt = clock - k * per;
        let lo = 0, hi = T.length - 1;
        while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (T[mid] < tt) lo = mid; else hi = mid; }
        const m = c0 + dc * (lo + (tt - T[lo]) / Math.max(1e-6, T[hi] - T[lo]));
        if (m < cTop || m > cBot) continue;
        const half = DASH * speed(s0, m) * 0.5;
        for (let i = 0; i <= 4; i++) { const c = m - half + half * i / 2, p = S(s0 + drift(s0, c), c); i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1]); }
      }
    }
    cx.stroke();
  }
  // the tip vortex: two strands twisting round an axis that trails from the tip and travels with
  // the air; the near side of each turn darker than the far side
  function drawVortex(cx, clock) {
    const len = 1.6, n = 520, cT1 = cTE(1), BUCKETS = 8;
    const paths = Array.from({ length: BUCKETS }, () => new Path2D());
    const widths = Array.from({ length: BUCKETS }, (_, i) => 0.8 + 0.5 * (i / (BUCKETS - 1)));
    for (const ph of [0, Math.PI]) {
      let prev = null;
      for (let i = 0; i <= n; i++) {
        const u = i / n, d = len * u, c = cT1 + 0.02 + d;
        const ax = 1.012 - 0.03 * (1 - Math.exp(-d / 0.3));
        const rad = 0.006 + 0.020 * (1 - Math.exp(-d / 0.2));
        const th = ph + 2 * Math.PI * (d / 0.07 - 0.9 * d * d - 0.5 * clock / 0.07);
        const p = S(ax + rad * Math.cos(th), c + rad * 0.5 * Math.sin(th));
        if (prev) {
          const front = 0.5 + 0.5 * Math.sin(th), fade = Math.min(1, u / 0.04) * Math.pow(1 - u, 1.2);
          const a = (0.10 + 0.60 * front) * fade, b = Math.min(BUCKETS - 1, Math.round(a / 0.7 * (BUCKETS - 1)));
          paths[b].moveTo(prev[0], prev[1]); paths[b].lineTo(p[0], p[1]);
        }
        prev = p;
      }
    }
    for (let b = 1; b < BUCKETS; b++) { cx.strokeStyle = `rgba(56,73,139,${(0.7 * b / (BUCKETS - 1)).toFixed(3)})`; cx.lineWidth = widths[b]; cx.stroke(paths[b]); }
  }

  function draw(clock) {
    if (!base) return;
    const [dc, dx] = dyn;
    dx.setTransform(1, 0, 0, 1, 0, 0); dx.globalCompositeOperation = 'source-over'; dx.clearRect(0, 0, dc.width, dc.height);
    dx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawPulses(dx, clock); drawVortex(dx, clock);
    dx.setTransform(1, 0, 0, 1, 0, 0); dx.globalCompositeOperation = 'destination-in'; dx.drawImage(mask, 0, 0); dx.globalCompositeOperation = 'source-over';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(base, 0, 0);
    ctx.drawImage(dc, 0, 0);
  }

  /* ---------------- running ---------------- */
  const STILL = 1.2;                              // the frame shown when motion is reduced
  const PX_PER_S = 80;                            // speed of the free stream on screen
  let clock = STILL, raf = 0, last = 0, visible = true;
  const playing = () => !reduced.matches && visible && !document.hidden;
  function frame(t) {
    raf = 0;
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
    clock += dt * PX_PER_S / L;
    draw(clock);
    if (playing()) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && playing()) { last = 0; raf = requestAnimationFrame(frame); } }
  function rebuild() {
    build();
    if (reduced.matches) clock = STILL;
    draw(clock);
    canvas.classList.add('is-drawn');
    kick();
  }

  let pending = 0;
  const schedule = () => { if (pending) return; pending = requestAnimationFrame(() => { pending = 0; rebuild(); }); };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
    rebuild();
    // measure the text again once its entrance has finished
    setTimeout(schedule, 1700);
    new ResizeObserver(schedule).observe(box);
  });
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); else { cancelAnimationFrame(raf); raf = 0; } }).observe(canvas);
  document.addEventListener('visibilitychange', kick);
  reduced.addEventListener('change', () => { cancelAnimationFrame(raf); raf = 0; rebuild(); });
})();
