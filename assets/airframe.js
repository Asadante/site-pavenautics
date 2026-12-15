/* ---------------------------------------------------------------
   Home hero: a twin-engine airframe drawn live as a 3D wireframe.
   The geometry is built here from a few numbers (fuselage profile,
   NACA wing and tail sections, nacelles), projected in perspective
   and drawn on a canvas. It builds itself nose to tail on load, an
   inspection plane sweeps along the fuselage reading out stations,
   the fans turn, and the airframe turns gently toward the pointer.
   No libraries. Rests on a still frame under reduced motion.
   --------------------------------------------------------------- */
(() => {
  'use strict';
  const canvas = document.getElementById('airframe');
  const stage = canvas && canvas.closest('.air');          // the hero: pointer anywhere in it turns the airframe
  const toggle = document.getElementById('air-toggle');
  if (!canvas || !canvas.getContext || !stage) return;
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const NAVY = [56, 73, 139], GREEN = [0, 126, 75];
  const DEG = Math.PI / 180;

  /* ---------------- geometry: stations s run nose (0) to tail (L), y is span, z is up ---------------- */
  const L = 38, R = 1.95;
  const zc = s => s < 6 ? -0.22 * Math.pow(1 - s / 6, 2) : s > 27 ? 1.3 * Math.pow((s - 27) / 11, 1.6) : 0;
  const rad = s => {
    if (s <= 0) return 0;
    if (s < 6) return R * Math.sqrt(1 - Math.pow(1 - s / 6, 2));
    if (s > 27) return R * (1 - 0.8 * Math.pow(Math.min(1, (s - 27) / 11), 1.25));
    return R;
  };
  const V = [];            // vertices: s, y, z
  const S = [];            // segments: vertex index a, b, part (0 body, 1 wing/tail, 2 nacelle)
  const vert = (s, y, z) => (V.push(s, y, z), V.length / 3 - 1);
  const line = (pts, part, closed) => {
    const ids = pts.map(p => vert(p[0], p[1], p[2]));
    for (let i = 0; i < ids.length - 1; i++) S.push(ids[i], ids[i + 1], part);
    if (closed) S.push(ids[ids.length - 1], ids[0], part);
  };

  // fuselage: rings and lengthwise lines
  const ringAt = (s, n) => {
    const r = rad(s), pts = [];
    for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; pts.push([s, r * Math.cos(a), zc(s) + r * 1.04 * Math.sin(a)]); }
    return pts;
  };
  const rings = [0.35, 0.9, 1.7, 2.7, 3.9, 5.3];
  for (let s = 7; s <= 26; s += 1.6) rings.push(s);
  rings.push(27.6, 29.2, 30.8, 32.4, 34, 35.6, 37.2);
  rings.forEach(s => line(ringAt(s, 40), 0, true));
  for (let k = 0; k < 14; k++) {
    const a = k / 14 * 2 * Math.PI, pts = [];
    for (let s = 0; s <= L - 0.4; s += 0.5) { const r = rad(s); pts.push([s, r * Math.cos(a), zc(s) + r * 1.04 * Math.sin(a)]); }
    line(pts, 0);
  }
  // cockpit windows: a short band on the nose
  [[2.2, .38], [2.2, .62]].forEach(([s0, h]) => {
    const pts = [];
    for (let a = -58; a <= 58; a += 6) { const s = s0 + 0.9 + Math.abs(a) / 58 * 0.5, r = rad(s); pts.push([s, r * Math.sin(a * DEG), zc(s) + r * h + 0.12]); }
    line(pts, 0);
  });

  // NACA 4-digit section, closed loop from the trailing edge over the top and back
  const naca = (m, p, t, n = 14) => {
    const up = [], lo = [];
    for (let i = 0; i <= n; i++) {
      const x = (1 - Math.cos(Math.PI * i / n)) / 2;
      const yt = 5 * t * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4);
      const yc = m ? (x < p ? m / (p * p) * (2 * p * x - x * x) : m / ((1 - p) ** 2) * (1 - 2 * p + 2 * p * x - x * x)) : 0;
      up.push([x, yc + yt]); lo.push([x, yc - yt]);
    }
    return { loop: [...up.slice().reverse(), ...lo.slice(1)], up, lo };
  };
  const wingFoil = naca(0.02, 0.4, 0.12), tailFoil = naca(0, 0, 0.1);

  // a lifting surface: sections along the span, then leading edge, trailing edge and spar lines between them
  // place(f) gives the section at span fraction f: { s: leading-edge station, c: chord, y, z, vertical }
  const surface = (foil, place, nSec, chordLines) => {
    const secs = [];
    for (let i = 0; i <= nSec; i++) {
      const q = place(i / nSec);
      const at = (x, t) => q.vertical ? [q.s + x * q.c, q.y + t * q.c, q.z] : [q.s + x * q.c, q.y, q.z + t * q.c];
      line(foil.loop.map(([x, t]) => at(x, t)), 1, true);
      secs.push(at);
    }
    const along = (fn) => line(secs.map(fn), 1);
    along(at => at(0, 0));
    along(at => at(1, 0));
    chordLines.forEach(([x, upper]) => {
      const pts = upper ? foil.up : foil.lo;
      const j = pts.reduce((b, pt, k) => Math.abs(pt[0] - x) < Math.abs(pts[b][0] - x) ? k : b, 0);
      along(at => at(pts[j][0], pts[j][1]));
    });
  };
  for (const sg of [1, -1]) {
    // main wing: low, swept 27 degrees, 5.5 degrees of dihedral
    surface(wingFoil, f => {
      const y = 1.7 + f * (17.6 - 1.7);
      return { s: 14.4 + Math.tan(27 * DEG) * y, c: 6.6 + (1.9 - 6.6) * (y / 17.6), y: sg * y, z: -1.2 + Math.tan(5.5 * DEG) * y };
    }, 7, [[0.3, true], [0.65, true], [0.3, false]]);
    // horizontal tail
    surface(tailFoil, f => {
      const y = 0.5 + f * (6.6 - 0.5);
      return { s: 33.1 + Math.tan(32 * DEG) * y, c: 3.5 + (1.4 - 3.5) * (y / 6.6), y: sg * y, z: zc(34.5) + 0.2 + Math.tan(6 * DEG) * y };
    }, 4, [[0.4, true]]);
    // nacelle under the wing, with its pylon
    const ny = sg * 6.3, nz = -1.2 + Math.tan(5.5 * DEG) * 6.3 - 1.55;
    const nr = s => { const u = (s - 11.4) / 5.2; return u < .3 ? 1.02 + 0.14 * Math.sin(u / .3 * Math.PI / 2) : 1.16 - 0.42 * Math.pow((u - .3) / .7, 1.5); };
    [11.4, 11.9, 12.8, 13.9, 15, 16.1, 16.6].forEach(s => {
      const r = nr(s), pts = [];
      for (let i = 0; i < 28; i++) { const a = i / 28 * 2 * Math.PI; pts.push([s, ny + r * Math.cos(a), nz + r * Math.sin(a)]); }
      line(pts, 2, true);
    });
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * 2 * Math.PI, pts = [];
      for (let s = 11.4; s <= 16.61; s += 0.4) { const r = nr(s); pts.push([s, ny + r * Math.cos(a), nz + r * Math.sin(a)]); }
      line(pts, 2);
    }
    line([[12.6, ny, nz + 1.15], [14.9, ny, nz + 1.62], [17.6, ny, nz + 1.55], [16.4, ny, nz + 0.95]], 2);
  }
  // vertical tail, thickness across the span
  surface(tailFoil, f => {
    const h = f * 6.9, base = zc(31) + rad(31) * 0.92;
    return { s: 30.6 + Math.tan(38 * DEG) * h, c: 5.2 + (1.8 - 5.2) * f, y: 0, z: base + h, vertical: true };
  }, 5, [[0.4, true]]);

  const NV = V.length / 3, NS = S.length / 3;
  const segS = new Float32Array(NS);       // station of each segment, for the build and the sweep
  for (let i = 0; i < NS; i++) segS[i] = (V[S[i * 3] * 3] + V[S[i * 3 + 1] * 3]) / 2;
  const P = new Float32Array(NV * 3);      // projected: x, y, depth
  const FANS = [6.3, -6.3].map(y => ({ y, z: -1.2 + Math.tan(5.5 * DEG) * 6.3 - 1.55, s: 11.75 }));

  /* ---------------- view ---------------- */
  let W = 0, H = 0, dpr = 1, scale = 1, cx = 0, cy = 0;
  const CAM = 70;
  const REST = { yaw: -44, pitch: 22, roll: 0 };
  const view = { ...REST };
  const project = (s, y, z, out, o) => {
    // model to centred axes: x forward (nose positive), y span, z up
    let x = L / 2 - s, zz = z - 0.2;
    const cyw = Math.cos(view.yaw * DEG), syw = Math.sin(view.yaw * DEG);
    const x1 = x * cyw - y * syw, y1 = x * syw + y * cyw;
    const cp = Math.cos(view.pitch * DEG), sp = Math.sin(view.pitch * DEG);
    const d = x1 * cp + zz * sp, up = zz * cp - x1 * sp;
    const cr = Math.cos(view.roll * DEG), sr = Math.sin(view.roll * DEG);
    const sx = y1 * cr - up * sr, sy = y1 * sr + up * cr;
    const k = CAM / (CAM - d);
    out[o] = cx + sx * k * scale; out[o + 1] = cy - sy * k * scale; out[o + 2] = d;
  };
  const projectAll = () => { for (let i = 0; i < NV; i++) project(V[i * 3], V[i * 3 + 1], V[i * 3 + 2], P, i * 3); };

  /* ---------------- fitting it to the page ----------------
     On wide screens the canvas lies under the whole hero, so the airframe has to
     stay clear of the headline, the paragraph, the buttons and the bar. Several
     places are tried, and in each the airframe is made as large as it can be
     without any point of it, at any angle the drift and the pointer can turn it
     to, falling on the text. The largest wins. On narrow screens the canvas has
     a block of its own and the airframe simply fills it. */
  const box = canvas.parentElement;
  // the ink of an element: one rectangle per line of its text, and its buttons whole
  const inkRects = el => {
    const out = [], rg = document.createRange();
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: n => n.data.trim() ? 1 : 3 });
    for (let n; (n = tw.nextNode());) { rg.selectNodeContents(n); out.push(...rg.getClientRects()); }
    el.querySelectorAll('.btn').forEach(b => out.push(b.getBoundingClientRect()));
    return out;
  };
  const POSES = [REST,
    { yaw: REST.yaw - 15, pitch: REST.pitch - 6, roll: -3 }, { yaw: REST.yaw + 15, pitch: REST.pitch + 6, roll: 0 },
    { yaw: REST.yaw - 15, pitch: REST.pitch + 6, roll: 0 }, { yaw: REST.yaw + 15, pitch: REST.pitch - 6, roll: -3 }];
  const STEP = 2;                                           // test every other point; the padding covers the gaps
  const Q = POSES.map(() => new Float32Array(Math.ceil(NV / STEP) * 2));
  function fit() {
    const r = box.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);

    // what to keep clear, measured where the text comes to rest rather than where its entrance starts
    const PAD = Math.max(14, Math.min(28, W * 0.016));
    const clear = [];
    document.documentElement.classList.add('air-measure');
    document.querySelectorAll('[data-air-avoid]').forEach(el => inkRects(el).forEach(q => {
      const c = { x0: q.left - r.left - PAD, x1: q.right - r.left + PAD, y0: q.top - r.top - PAD, y1: q.bottom - r.top + PAD };
      if (q.width && q.height && c.x1 > 0 && c.x0 < W && c.y1 > 0 && c.y0 < H) clear.push(c);
    }));
    document.documentElement.classList.remove('air-measure');
    const nav = document.getElementById('nav');
    const ry0 = Math.max(0, nav ? nav.getBoundingClientRect().bottom - r.top + 8 : 0);
    const mx = Math.max(10, W * 0.025), my = Math.max(10, H * 0.035);
    const X0 = mx, X1 = W - mx, Y0 = ry0, Y1 = H - my;

    // every pose at scale 1, centred on 0, and the box around all of them
    const keep = { ...view };
    scale = 1; cx = 0; cy = 0;
    let bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity;
    POSES.forEach((p, k) => {
      Object.assign(view, p); projectAll();
      const q = Q[k];
      for (let i = 0, j = 0; i < NV; i++) {
        const x = P[i * 3], y = P[i * 3 + 1];
        if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y;
        if (i % STEP === 0) { q[j++] = x; q[j++] = y; }
      }
    });
    Object.assign(view, keep);
    const bw = bx1 - bx0, bh = by1 - by0;
    const sMax = Math.min((X1 - X0) / bw, (Y1 - Y0) / bh);
    const place = (s, fx, fy) => [X0 + fx * (X1 - X0 - s * bw) - s * bx0, Y0 + fy * (Y1 - Y0 - s * bh) - s * by0];
    const fits = (s, ox, oy) => {
      if (!clear.length) return true;
      for (const q of Q) for (let j = 0; j < q.length; j += 2) {
        const x = ox + s * q[j], y = oy + s * q[j + 1];
        for (const c of clear) if (x > c.x0 && x < c.x1 && y > c.y0 && y < c.y1) return false;
      }
      return true;
    };
    let best = { s: 0, ox: W / 2, oy: H / 2 };
    for (const fy of [1, 0.75, 0.5]) for (const fx of [1, 0.8, 0.6, 0.4]) {
      let lo = 0, hi = sMax;
      if (fits(hi, ...place(hi, fx, fy))) lo = hi;
      else for (let n = 0; n < 14; n++) { const m = (lo + hi) / 2; if (fits(m, ...place(m, fx, fy))) lo = m; else hi = m; }
      if (lo > best.s * 1.04) { const [ox, oy] = place(lo, fx, fy); best = { s: lo, ox, oy }; }
    }
    scale = best.s; cx = best.ox; cy = best.oy;
  }

  /* ---------------- drawing ---------------- */
  const BUCKETS = 7;
  const paths = Array.from({ length: BUCKETS }, () => []);
  let t = 0, build = reduced.matches ? 1 : 0, buildT = build, playing = !reduced.matches, visible = true, raf = 0, last = 0;
  const SWEEP = 7.5;                         // seconds for one inspection pass, nose to tail and a rest
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    projectAll();
    let dmin = Infinity, dmax = -Infinity;
    for (let i = 0; i < NV; i++) { const d = P[i * 3 + 2]; if (d < dmin) dmin = d; if (d > dmax) dmax = d; }
    const span = dmax - dmin || 1;
    const reach = build * (L + 2);
    const ph = (t % SWEEP) / SWEEP, sweeping = playing || reduced.matches ? ph < 0.78 : false;
    const scanS = reduced.matches ? 15.5 : Math.min(1, ph / 0.78) * L;
    const showScan = build >= 1 && (reduced.matches || sweeping);
    paths.forEach(p => (p.length = 0));
    const hot = [];
    for (let i = 0; i < NS; i++) {
      const st = segS[i];
      if (st > reach) continue;
      const a = S[i * 3] * 3, b = S[i * 3 + 1] * 3;
      if (showScan && S[i * 3 + 2] === 0 && Math.abs(st - scanS) < 0.55) { hot.push(a, b); continue; }
      const depth = ((P[a + 2] + P[b + 2]) / 2 - dmin) / span;   // 0 far, 1 near
      paths[Math.min(BUCKETS - 1, (depth * BUCKETS) | 0)].push(a, b);
    }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let k = 0; k < BUCKETS; k++) {
      const seg = paths[k]; if (!seg.length) continue;
      const f = k / (BUCKETS - 1);
      ctx.strokeStyle = `rgba(${NAVY},${(0.1 + 0.5 * f * f + 0.12 * f).toFixed(3)})`;
      ctx.lineWidth = 0.75 + 0.45 * f;
      ctx.beginPath();
      for (let j = 0; j < seg.length; j += 2) { ctx.moveTo(P[seg[j]], P[seg[j] + 1]); ctx.lineTo(P[seg[j + 1]], P[seg[j + 1] + 1]); }
      ctx.stroke();
    }
    // the fans, turning
    if (build > 0.35) {
      const out = new Float32Array(3), out2 = new Float32Array(3);
      ctx.strokeStyle = `rgba(${NAVY},.55)`; ctx.lineWidth = 0.9;
      ctx.beginPath();
      FANS.forEach(fan => {
        for (let k = 0; k < 18; k++) {
          const a = k / 18 * 2 * Math.PI + t * 2.6;
          project(fan.s, fan.y + 0.26 * Math.cos(a), fan.z + 0.26 * Math.sin(a), out, 0);
          project(fan.s + 0.05, fan.y + 0.94 * Math.cos(a + 0.32), fan.z + 0.94 * Math.sin(a + 0.32), out2, 0);
          ctx.moveTo(out[0], out[1]); ctx.lineTo(out2[0], out2[1]);
        }
      });
      ctx.stroke();
    }
    // the inspection plane: a green section through the fuselage and its station read-out
    if (showScan && scanS > 0.3 && scanS < L - 0.3) {
      const r = rad(scanS), z0 = zc(scanS), pad = R * 1.55, o = new Float32Array(12);
      ctx.strokeStyle = `rgba(${GREEN},.95)`; ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let j = 0; j < hot.length; j += 2) { ctx.moveTo(P[hot[j]], P[hot[j] + 1]); ctx.lineTo(P[hot[j + 1]], P[hot[j + 1] + 1]); }
      // the section the plane cuts through the skin
      for (let k = 0; k <= 48; k++) {
        const a = k / 48 * 2 * Math.PI;
        project(scanS, r * Math.cos(a), z0 + r * 1.04 * Math.sin(a), o, 0);
        if (k) ctx.lineTo(o[0], o[1]); else ctx.moveTo(o[0], o[1]);
      }
      ctx.stroke();
      project(scanS, -pad, z0 - pad, o, 0); project(scanS, pad, z0 - pad, o, 3); project(scanS, pad, z0 + pad, o, 6); project(scanS, -pad, z0 + pad, o, 9);
      ctx.fillStyle = `rgba(${GREEN},.06)`; ctx.strokeStyle = `rgba(${GREEN},.45)`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(o[0], o[1]); ctx.lineTo(o[3], o[4]); ctx.lineTo(o[6], o[7]); ctx.lineTo(o[9], o[10]); ctx.closePath(); ctx.fill(); ctx.stroke();
      // read-out at the plane's upper corner
      const lx = o[9], ly = o[10];
      ctx.strokeStyle = `rgba(${GREEN},.7)`; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly - 26); ctx.lineTo(lx + 12, ly - 26); ctx.stroke();
      ctx.fillStyle = `rgb(${GREEN})`; ctx.font = '500 12px Chivo, system-ui, sans-serif'; ctx.textBaseline = 'middle';
      ctx.fillText(`STA ${(scanS * 1000).toFixed(0).padStart(5, '0')}`, lx + 18, ly - 26);
      ctx.fillStyle = `rgba(${NAVY},.75)`;
      ctx.fillText(`Ø ${(r * 2000).toFixed(0)}`, lx + 18, ly - 9);
    }
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    if (buildT < 1) { buildT = Math.min(1, buildT + dt / 2.2); build = 1 - Math.pow(1 - buildT, 3); }
    if (playing) t += dt;
    ptr.x += (ptr.tx - ptr.x) * Math.min(1, dt * 3);
    ptr.y += (ptr.ty - ptr.y) * Math.min(1, dt * 3);
    const drift = playing ? 1 : 0;
    view.yaw = REST.yaw + 7 * Math.sin(t * 0.22) * drift + ptr.x * 16;
    view.pitch = REST.pitch + 2.5 * Math.sin(t * 0.17) * drift - ptr.y * 7;
    view.roll = -1.5 + 1.5 * Math.sin(t * 0.13) * drift;
    draw();
    const settling = buildT < 1 || Math.abs(ptr.tx - ptr.x) > 0.002 || Math.abs(ptr.ty - ptr.y) > 0.002;
    if (visible && (playing || settling)) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf && visible) { last = 0; raf = requestAnimationFrame(frame); } };

  stage.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || reduced.matches) return;
    const r = stage.getBoundingClientRect();
    ptr.tx = (e.clientX - r.left) / r.width - 0.5; ptr.ty = (e.clientY - r.top) / r.height - 0.5;
    kick();
  });
  stage.addEventListener('pointerleave', () => { ptr.tx = 0; ptr.ty = 0; kick(); });

  const rebuild = () => { fit(); draw(); kick(); };
  if (reduced.matches) { t = 0; build = buildT = 1; }
  rebuild();
  if (document.fonts) document.fonts.ready.then(() => { fit(); draw(); });
  addEventListener('load', () => { fit(); draw(); });
  let rz = 0;
  new ResizeObserver(() => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { cancelAnimationFrame(raf); raf = 0; rebuild(); }); }).observe(box);
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); else { cancelAnimationFrame(raf); raf = 0; } }).observe(canvas);
  document.addEventListener('visibilitychange', () => { visible = !document.hidden; if (visible) kick(); });
  reduced.addEventListener('change', () => { playing = !reduced.matches; build = buildT = 1; rebuild(); });

  if (toggle) toggle.addEventListener('click', () => {
    playing = !playing;
    toggle.setAttribute('aria-pressed', String(!playing));
    toggle.setAttribute('aria-label', playing ? 'Pause the animation' : 'Play the animation');
    toggle.querySelector('.stage__ctrl-label').textContent = playing ? 'Pause' : 'Play';
    kick(); if (!playing) draw();
  });
})();
