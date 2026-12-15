/* ---------------------------------------------------------------
   Home hero: one wing seen from above, coming in from the right edge
   of the screen, with the air flowing down over it.
   The aircraft flies up the screen; this is its left wing, tapered and
   swept back a little, drawn in fine lines. Streamlines bend over the
   wing, green time lines (parcels of air released together upstream)
   move down at the local speed, so they run ahead over the top of the
   wing, and a vortex trails from the tip.
   The flaps run out and back and the aileron works up and down. The air
   answers: more lift where a surface goes down, so the time lines run
   further ahead there, the out-running flap sheds a vortex of its own
   from its outer end, and the tip vortex grows and shrinks with the
   aileron. A mouse moving over the hero pushes the air aside.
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

  // the moving surfaces: a flap inboard, the aileron outboard with a tab in it
  const FLAP = [-0.12, 0.52], AIL = [0.545, 0.93], TAB = [0.60, 0.70];
  const HF = 0.70, HA = 0.73, HT = 0.90;         // their hinge lines, as a share of the chord
  const cHF = s => at(s, HF), cfl = s => cTE(s) - cHF(s);
  const cHA = s => at(s, HA), cai = s => cTE(s) - cHA(s);
  // the flap slides back on its tracks and turns down as it goes (a Fowler flap); from above
  // it shows a slot opening in front of it and its trailing edge moving back
  const SLIDE = 0.55, NOSE = 0.2, FDEF = 28 * Math.PI / 180;
  const flapLE = (s, e) => cHF(s) + cfl(s) * Math.max(0, SLIDE * e - NOSE);
  const flapTE = (s, e) => cHF(s) + cfl(s) * (SLIDE * e - NOSE + (1 + NOSE) * Math.cos(FDEF * e));
  // the aileron turns about its hinge; seen from above it shortens a little either way
  const ADEF = 30 * Math.PI / 180;
  const ailTE = (s, a) => cHA(s) + cai(s) * Math.cos(ADEF * a);

  // how they move: each a loop of eased moves and holds, in seconds
  const ease = t => t * t * (3 - 2 * t);
  function track(keys, t) {
    const per = keys[keys.length - 1][0];
    t = ((t % per) + per) % per;
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) {
      const [t0, v0] = keys[i - 1], [t1, v1] = keys[i];
      return v0 + (v1 - v0) * ease((t - t0) / (t1 - t0));
    }
    return keys[keys.length - 1][1];
  }
  const FLAP_KEYS = [[0, 0], [2.2, 0], [4.2, 1], [7.8, 1], [9.8, 0], [11, 0]];                          // run out, back in
  const AIL_KEYS = [[0, 0], [0.7, 0], [1.6, -1], [2.5, -1], [3.9, 1], [4.8, 1], [5.7, 0], [6.5, 0]];  // up, then down
  let fe = 0, ad = 0;                            // flap out (0 to 1), aileron down (-1 up to 1 down)
  const setControls = t => { fe = track(FLAP_KEYS, t); ad = track(AIL_KEYS, t); };

  let W = 0, H = 0, dpr = 1, L = 1, O = [0, 0], wide = true, navH = 88;
  // screen point of (s, c): span runs left, the chord runs down the screen
  const S = (s, c) => [O[0] - L * s, O[1] + L * c];

  /* ---------------- the air ---------------- */
  const liftAt = s => (s <= 0 ? 1 : s >= 1 ? 0 : Math.sqrt(1 - s * s));
  const g = (x, m, w) => Math.exp(-(((x - m) / w) ** 2));
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const win = (s, a, b, w) => smooth(a - w, a + w, s) * (1 - smooth(b - w, b + w, s));
  const local = (s0, c) => { const sw = Math.min(Math.max(s0, 0), 1), ch = chord(sw); return [sw, ch, (c - cLE(sw)) / ch]; };
  // the pattern of sideways drift over the top of a lifting wing (+ toward the tip): a little
  // outward ahead of the swept edge, inward over the front of the wing, outward over the back
  const pattern = t => 0.25 * g(t, -0.15, 0.3) - 0.9 * g(t, 0.32, 0.26) + 0.55 * g(t, 0.95, 0.4);
  const SV = 0.528;                              // where the flap's outer end sheds its vortex
  function drift(s0, c) {
    let d = 0;
    if (s0 > -0.2) {
      const [sw, ch, t] = local(s0, c);
      const A = 0.05 * ch * (0.3 + 0.7 * Math.sqrt(liftAt(sw))) * (s0 > 1 ? Math.exp(-(s0 - 1) / 0.05) : 1);
      d = A * pattern(t);
    }
    // drawn in behind the tip
    if (s0 > 0.9) d -= 0.022 * Math.exp(-Math.abs(s0 - 1) / 0.08) * smooth(cTE(1) - 0.25, cTE(1) + 0.5, c);
    return d;
  }
  // the extra drift with the flap fully out: more over the flap, and the air either side of the
  // flap's outer end drawn in toward the vortex it sheds
  function driftFlap(s0, c) {
    const [, ch, t] = local(s0, c), ds = s0 - SV;
    return 0.035 * ch * win(s0, FLAP[0], FLAP[1], 0.05) * pattern(t)
      - 0.6 * ds * Math.exp(-((ds / 0.075) ** 2)) * smooth(cTE(SV) - 0.02, cTE(SV) + 0.45, c);
  }
  // the extra drift with the aileron fully down: more over the aileron, more drawn in at the tip
  function driftAil(s0, c) {
    const [, ch, t] = local(s0, c);
    let d = 0.025 * ch * win(s0, AIL[0], AIL[1], 0.04) * pattern(t);
    if (s0 > 0.9) d -= 0.012 * Math.exp(-Math.abs(s0 - 1) / 0.08) * smooth(cTE(1) - 0.25, cTE(1) + 0.5, c);
    return d;
  }
  // speed along a streamline: slowed just ahead of the wing, fast over the top
  const over = t => (t > 0 && t < 1 ? Math.pow(Math.sin(Math.PI * Math.pow(t, 0.65)), 0.8) : 0);
  function speed(s0, c) {
    if (s0 >= 1.02) return 1;
    const [sw, , t] = local(s0, c), lf = 0.3 + 0.7 * liftAt(sw);
    return 1 - 0.22 * lf * g(t, -0.06, 0.10) + 0.70 * lf * over(t);
  }
  // and the extra speed over the top with the flap out, or the aileron down
  function speedFlap(s0, c) { const [, , t] = local(s0, c); return 0.55 * win(s0, FLAP[0], FLAP[1], 0.05) * (over(t) + 0.4 * g(t, 1.08, 0.14)); }
  function speedAil(s0, c) { const [, , t] = local(s0, c); return 0.34 * win(s0, AIL[0], AIL[1], 0.04) * over(t); }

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
      // it for the vortex and the flap when it runs out; on wider tablets it stops short of the
      // left edge rather than crowd the text
      const p = rectsOf(hero.querySelector('.hero__side p'), false)[0];
      const room = p ? p.top - bottom : W;
      const depth = Math.max(cTE(RC), cTE(1)) - cLE(RC);
      L = Math.min((W - W * 0.06) / (1 - RC), (room - 18 - 56) / depth);
      O = [W + RC * L, bottom + 18 - L * cLE(RC)];
    }
  }

  /* ---------------- layers built once per size ---------------- */
  let base = null, amask = null, adyn = null, slc = null, slKey = '', box2 = [0, 0, 1, 1];
  let lines = [], Y = null, n = 0, cA = 0, cB = 0, dcg = 1, per = 1;
  const layer = () => { const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); return [c, x]; };
  const pathOn = (cx, pts, close) => { cx.beginPath(); cx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) cx.lineTo(pts[i][0], pts[i][1]); if (close) cx.closePath(); };
  const bez = (p0, p1, p2, p3, k, out) => { for (let i = 1; i <= k; i++) { const t = i / k, u = 1 - t;
    out.push(S(u*u*u*p0[0] + 3*u*u*t*p1[0] + 3*u*t*t*p2[0] + t*t*t*p3[0], u*u*u*p0[1] + 3*u*u*t*p1[1] + 3*u*t*t*p2[1] + t*t*t*p3[1])); } };
  // points along the span where the chord position is given by fn(s)
  const run = (fn, s1, s2, k = 30) => Array.from({ length: k + 1 }, (_, i) => { const s = s1 + (s2 - s1) * i / k; return S(s, fn(s)); });

  const S0 = -0.12, ST = 0.975;
  // the leading edge and the rounded, slightly raked tip, ending on the trailing edge at s = 0.985
  function frontAndTip() {
    const pts = [S(S0, cLE(S0))], cT1 = cTE(1);
    for (let i = 1; i <= 40; i++) { const s = S0 + (ST - S0) * i / 40; pts.push(S(s, cLE(s))); }
    bez([ST, cLE(ST)], [1.006, cLE(1.006) + 0.002], [1.022, cT1 - 0.045], [1.012, cT1 - 0.002], 18, pts);
    bez([1.012, cT1 - 0.002], [1.006, cT1 + 0.004], [0.995, cTE(0.995)], [0.985, cTE(0.985)], 6, pts);
    return pts;
  }
  // the fixed part of the wing: everything but the flap and the aileron
  function fixedOutline() {
    const pts = frontAndTip();
    pts.push(...run(cTE, 0.985, AIL[1], 4).slice(1));
    pts.push(...run(cHA, AIL[1], AIL[0], 24));
    pts.push(...run(cTE, AIL[0], FLAP[1], 2));
    pts.push(...run(cHF, FLAP[1], S0, 40));
    return pts;
  }

  function drawFixedWing(cx) {
    const o = fixedOutline(), lw = Math.max(0.85, L / 1000);
    cx.save();
    pathOn(cx, o, true); cx.fillStyle = 'rgba(241,243,249,0.92)'; cx.fill(); cx.clip();
    // front and rear spars, as their rivet rows show on the skin
    cx.strokeStyle = 'rgba(56,73,139,0.42)'; cx.lineWidth = lw; cx.lineCap = 'round';
    cx.setLineDash([1.5, 5]); cx.globalAlpha = 0.75;
    for (const f of [0.16, 0.62]) { pathOn(cx, run(s => at(s, f), S0, 0.96), false); cx.stroke(); }
    cx.setLineDash([]); cx.globalAlpha = 1;
    cx.restore();
    // the outer edge: leading edge, tip, and the short fixed stretches of trailing edge
    cx.strokeStyle = 'rgba(21,28,58,0.80)'; cx.lineWidth = Math.max(1.1, L / 760); cx.lineJoin = 'round'; cx.lineCap = 'round';
    pathOn(cx, frontAndTip().concat(run(cTE, 0.985, AIL[1], 4).slice(1)), false); cx.stroke();
    pathOn(cx, run(cTE, FLAP[1], AIL[0], 2), false); cx.stroke();
    // the navigation light at the tip
    const p = S(0.988, cLE(0.988) + 0.034 * KC);
    cx.fillStyle = '#007e4b'; cx.beginPath(); cx.arc(p[0], p[1], Math.max(2, L / 300), 0, Math.PI * 2); cx.fill();
  }

  // the flap and the aileron where they are now, over the fixed wing
  const mix = (a, b, t) => a + (b - a) * t;
  const ink = (r, g2, b, a) => `rgba(${r},${g2},${b},${a.toFixed(3)})`;
  function drawSurfaces(cx) {
    const lw = Math.max(0.85, L / 1000), lwE = Math.max(1.1, L / 760);
    const FILL = 'rgb(242,244,250)', DET = 'rgba(56,73,139,0.42)', EDGE = 'rgba(21,28,58,0.80)';
    cx.lineCap = 'round'; cx.lineJoin = 'round';
    const stroke = (pts, style, w) => { pathOn(cx, pts, false); cx.strokeStyle = style; cx.lineWidth = w; cx.stroke(); };
    const seg = (s, c1, c2, style, w) => stroke([S(s, c1), S(s, c2)], style, w);

    // flap track fairings, under the wing: they show past the trailing edge, and in the slot
    // when the flap runs out along them
    const pods = [0.08, 0.27, 0.45];
    for (const s of pods) {
      const w = 0.011 * KC, c1 = cHF(s) + cfl(s) * 0.35, c2 = cTE(s) + cfl(s) * 0.62, k = 14, side = [];
      for (let i = 0; i <= k; i++) { const u = i / k; side.push([u, w * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)) * (u < 0.5 ? 1 : 1.55 - 1.1 * u)]); }
      const pts = side.map(([u, r]) => S(s - r, mix(c1, c2, u))).concat(side.slice().reverse().map(([u, r]) => S(s + r, mix(c1, c2, u))));
      pathOn(cx, pts, true); cx.fillStyle = FILL; cx.fill(); cx.strokeStyle = DET; cx.lineWidth = lw; cx.stroke();
    }

    // the flap
    const open = Math.max(0, SLIDE * fe - NOSE);
    const fTop = run(s => flapLE(s, fe), S0, FLAP[1]), fBot = run(s => flapTE(s, fe), FLAP[1], S0);
    pathOn(cx, fTop.concat(fBot), true);
    cx.fillStyle = FILL; cx.fill();
    // turned down, away from the light: a little darker toward its trailing edge
    if (fe > 0.01) {
      const y1 = S(0.2, flapLE(0.2, fe))[1], y2 = S(0.2, flapTE(0.2, fe))[1];
      const gr = cx.createLinearGradient(0, y1, 0, y2 + 20);
      gr.addColorStop(0, ink(56, 73, 139, 0.05 * fe)); gr.addColorStop(1, ink(56, 73, 139, 0.16 * fe));
      cx.fillStyle = gr; cx.fill();
    }
    stroke(fBot, EDGE, lwE);
    seg(FLAP[1], flapLE(FLAP[1], fe), flapTE(FLAP[1], fe), ink(mix(56, 21, fe), mix(73, 28, fe), mix(139, 58, fe), mix(0.42, 0.8, fe)), mix(lw, lwE, fe));
    if (open > 0) stroke(fTop, DET, lw);
    // the fixed wing's edge in front of it: a hinge line while the flap is in, an edge once it is out
    stroke(run(cHF, S0, FLAP[1]), ink(mix(56, 21, smooth(0.2, 0.6, fe)), mix(73, 28, smooth(0.2, 0.6, fe)), mix(139, 58, smooth(0.2, 0.6, fe)), mix(0.42, 0.8, smooth(0.2, 0.6, fe))), mix(lw, lwE, smooth(0.2, 0.6, fe)));
    seg(FLAP[1], cHF(FLAP[1]), cTE(FLAP[1]), DET, lw);

    // the aileron, and its tab, which moves the other way
    const aTop = run(cHA, AIL[0], AIL[1], 24), aBot = run(s => ailTE(s, ad), AIL[1], AIL[0], 24);
    pathOn(cx, aTop.concat(aBot), true);
    cx.fillStyle = FILL; cx.fill();
    const y1 = S(0.74, cHA(0.74))[1], y2 = S(0.74, ailTE(0.74, ad))[1];
    if (ad > 0.01) {
      // down: turned away from the light
      const gr = cx.createLinearGradient(0, y1, 0, y2);
      gr.addColorStop(0, ink(56, 73, 139, 0.04 * ad)); gr.addColorStop(1, ink(56, 73, 139, 0.22 * ad));
      cx.fillStyle = gr; cx.fill();
    } else if (ad < -0.01) {
      // up: turned toward the light, and standing proud of the skin in front of it
      const gr = cx.createLinearGradient(0, y1, 0, y2);
      gr.addColorStop(0, ink(255, 255, 255, -0.95 * ad)); gr.addColorStop(1, ink(255, 255, 255, -0.5 * ad));
      cx.fillStyle = gr; cx.fill();
    }
    const tTop = run(s => mix(cHA(s), ailTE(s, ad), (HT - HA) / (1 - HA)), TAB[0], TAB[1], 6), tBot = run(s => ailTE(s, ad), TAB[1], TAB[0], 6);
    pathOn(cx, tTop.concat(tBot), true);
    if (Math.abs(ad) > 0.01) { cx.fillStyle = ad > 0 ? ink(255, 255, 255, 0.8 * ad) : ink(56, 73, 139, -0.2 * ad); cx.fill(); }
    stroke(tTop, DET, lw); for (const s of TAB) seg(s, mix(cHA(s), ailTE(s, ad), (HT - HA) / (1 - HA)), ailTE(s, ad), DET, lw);
    stroke(aBot, EDGE, lwE);
    for (const s of AIL) seg(s, cHA(s), ailTE(s, ad), DET, lw);
    // the hinge line, its gap darker the further the aileron is over
    stroke(aTop, ink(mix(56, 21, Math.abs(ad)), mix(73, 28, Math.abs(ad)), mix(139, 58, Math.abs(ad)), 0.42 + 0.3 * Math.abs(ad)), lw * (1 + 0.5 * Math.abs(ad)));
    // the bare strip of trailing edge left behind the aileron's ends
    for (const s of AIL) seg(s, ailTE(s, ad), cTE(s), DET, lw);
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

  /* ---------------- running ---------------- */
  const PX_PER_S = 92;                            // speed of the free stream on screen
  const SPACING = () => (wide ? 104 : 84);        // px between time lines in the free stream
  const STILL = 0.3;                              // the moment shown when motion is reduced: all surfaces home
  let ts = STILL, clock = 0, nextK = 0;

  function build() {
    const r = box.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    place();

    // streamlines across the screen, each sampled every 3 px down the screen, with its drift and
    // speed at rest and their extra share per unit of flap and of aileron
    const gap = (wide ? 15 : 12) / L;
    const sMax = (O[0] + 20) / L, sMin = (O[0] - W - 20) / L;
    cA = (-O[1] - 20) / L; cB = (H - O[1] + 20) / L;
    dcg = 3 / L; n = Math.ceil((cB - cA) / dcg);
    Y = new Float32Array(n + 1);
    for (let i = 0; i <= n; i++) Y[i] = O[1] + L * (cA + i * dcg);
    const stations = [];
    for (let s0 = 0.5 * gap; s0 <= sMax; s0 += gap) stations.push(s0);
    for (let s0 = -0.5 * gap; s0 >= sMin; s0 -= gap) stations.push(s0);
    stations.sort((a, b) => a - b);
    lines = stations.map(s0 => {
      const l = { s0, P: [] };
      for (const k of ['X0', 'XF', 'XA', 'U0', 'UF', 'UA']) l[k] = new Float32Array(n + 1);
      for (let i = 0; i <= n; i++) {
        const c = cA + i * dcg;
        l.X0[i] = O[0] - L * (s0 + drift(s0, c)); l.XF[i] = -L * driftFlap(s0, c); l.XA[i] = -L * driftAil(s0, c);
        l.U0[i] = speed(s0, c); l.UF[i] = speedFlap(s0, c); l.UA[i] = speedAil(s0, c);
      }
      return l;
    });
    per = SPACING() / L;

    // the still part: the fixed wing
    const [bc, bx] = layer();
    drawFixedWing(bx);
    fieldMask(bx, bc, wide ? 60 : 24, wide ? 40 : 30);
    clearText(bx);
    base = bc;

    // the mask the air is drawn through, and the box (device px) outside which it is clear
    const [ac, ax] = layer();
    ax.setTransform(1, 0, 0, 1, 0, 0); ax.fillStyle = '#000'; ax.fillRect(0, 0, ac.width, ac.height);
    fieldMask(ax, ac, wide ? 120 : 60, wide ? 140 : 90); airField(ax, ac); clearText(ax);
    amask = ac;
    adyn = layer(); slc = layer(); slKey = '';
    let x0 = 0, y0 = navH, x1 = W, y1 = H;
    if (wide) x0 = Math.max(0, S(1, cLE(1))[0] - 300);
    else { const p = rectsOf(hero.querySelector('.hero__side p'), false)[0]; y0 = Math.max(y0, S(0, -0.08)[1] - 40); y1 = Math.min(H, p.top + 40); }
    box2 = [Math.floor(x0 * dpr), Math.floor(y0 * dpr), Math.ceil((x1 - x0) * dpr), Math.ceil((y1 - y0) * dpr)];
  }

  // the air moves on: time lines carried at the local speed, a new one released upstream each spacing
  function advance(dt) {
    ts += dt; setControls(ts);
    const dcl = dt * PX_PER_S / L;
    clock += dcl;
    for (const l of lines) {
      const P = l.P;
      for (let j = 0; j < P.length; j++) {
        const i = Math.min(n, Math.max(0, Math.round((P[j] - cA) / dcg)));
        P[j] += dcl * (l.U0[i] + fe * l.UF[i] + ad * l.UA[i]);
      }
      while (P.length && P[0] > cB + 0.05) P.shift();
    }
    while (nextK * per <= clock) {
      const c = cA - 0.03 + (clock - nextK * per);
      for (const l of lines) l.P.push(c);
      nextK++;
    }
  }
  // fill the screen with air that has already been flowing, up to the moment shown
  function preroll() {
    for (const l of lines) l.P.length = 0;
    const T = (cB - cA + 0.1) / 0.7 * L / PX_PER_S, end = ts;
    ts = end - T; setControls(ts);
    clock -= T * PX_PER_S / L;                    // so the air ends where it was, if the size has not changed
    nextK = Math.ceil(clock / per);
    const k = Math.ceil(T * 30);
    for (let i = 0; i < k; i++) advance(T / k);
    ts = end; setControls(ts);
  }

  // the pointer: a hand held in the airstream. The air parts round it as it would round a
  // round post: the streamline that was |dx| to the side upstream passes at the X outside the
  // post where X (1 - R²/(X² + dy²)) = |dx| (potential flow past a cylinder), found by halving
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, a: 0, ta: 0 };
  let bx = 0, by = 0;
  function bend(x, y) {
    bx = x; by = y;
    if (ptr.a < 0.002) return;
    const R = (wide ? 40 : 30) * Math.sqrt(ptr.a), far = 8 * R, dx = x - ptr.x, dy = y - ptr.y;
    if (dx > far || dx < -far || dy > far || dy < -far) return;
    const ax = Math.abs(dx), R2 = R * R, dy2 = dy * dy;
    let lo = Math.sqrt(Math.max(0, R2 - dy2)), hi = ax + R;
    for (let k = 0; k < 11; k++) { const m = (lo + hi) / 2; if (m * (1 - R2 / (m * m + dy2)) < ax) lo = m; else hi = m; }
    const w = 1 - smooth(4 * R, far, Math.sqrt(dx * dx + dy2));   // and let it fade out well away from the hand
    bx = x + (dx < 0 ? -1 : 1) * ((lo + hi) / 2 - ax) * w;
  }
  const xAt = (l, i) => l.X0[i] + fe * l.XF[i] + ad * l.XA[i];

  function drawLines(cx) {
    cx.lineWidth = 1; cx.lineCap = 'round'; cx.lineJoin = 'round'; cx.strokeStyle = 'rgba(56,73,139,0.22)';
    cx.beginPath();
    for (const l of lines) {
      for (let i = 0; i <= n; i += 2) { bend(xAt(l, i), Y[i]); i ? cx.lineTo(bx, by) : cx.moveTo(bx, by); }
      if (n % 2) { bend(xAt(l, n), Y[n]); cx.lineTo(bx, by); }
    }
    cx.stroke();
  }
  function drawPulses(cx) {
    const DASH = wide ? 0.026 : 0.034;
    cx.lineWidth = wide ? 1.8 : 1.6; cx.lineCap = 'round'; cx.strokeStyle = '#007e4b';
    cx.beginPath();
    for (const l of lines) {
      for (const m of l.P) {
        if (m < cA || m > cB) continue;
        const f = (m - cA) / dcg, i = Math.min(n, Math.round(f));
        const half = DASH * (l.U0[i] + fe * l.UF[i] + ad * l.UA[i]) * 0.5 / dcg;
        for (let k = 0; k <= 4; k++) {
          const q = Math.min(n - 1e-3, Math.max(0, f - half + half * k / 2)), i0 = Math.floor(q), u = q - i0, i1 = Math.min(n, i0 + 1);
          bend(xAt(l, i0) + (xAt(l, i1) - xAt(l, i0)) * u, Y[i0] + (Y[i1] - Y[i0]) * u);
          k ? cx.lineTo(bx, by) : cx.moveTo(bx, by);
        }
      }
    }
    cx.stroke();
  }
  // a trailing vortex: two strands twisting round an axis that trails from where it is shed and
  // travels with the air; the near side of each turn darker than the far side
  function drawVortex(cx, o) {
    const BUCKETS = 8, paths = Array.from({ length: BUCKETS }, () => new Path2D());
    const widths = Array.from({ length: BUCKETS }, (_, i) => o.w * (0.8 + 0.5 * (i / (BUCKETS - 1))));
    for (const ph of [0, Math.PI]) {
      let prev = null;
      for (let i = 0; i <= o.n; i++) {
        const u = i / o.n, d = o.len * u, c = o.c0 + d;
        const axs = o.s - o.inward * (1 - Math.exp(-d / 0.3));
        const rad = o.r0 + o.r1 * (1 - Math.exp(-d / 0.2));
        const th = ph + 2 * Math.PI * (d / o.pitch - 0.9 * d * d - 0.5 * clock / o.pitch);
        const p = S(axs + rad * Math.cos(th), c + rad * 0.5 * Math.sin(th));
        bend(p[0], p[1]);
        if (prev) {
          const front = 0.5 + 0.5 * Math.sin(th), fade = Math.min(1, u / 0.04) * Math.pow(1 - u, 1.2);
          const a = (0.10 + 0.60 * front) * fade * o.k, b = Math.min(BUCKETS - 1, Math.round(a / 0.7 * (BUCKETS - 1)));
          if (b > 0) { paths[b].moveTo(prev[0], prev[1]); paths[b].lineTo(bx, by); }
        }
        prev = [bx, by];
      }
    }
    for (let b = 1; b < BUCKETS; b++) { cx.strokeStyle = `rgba(56,73,139,${(0.7 * b / (BUCKETS - 1)).toFixed(3)})`; cx.lineWidth = widths[b]; cx.stroke(paths[b]); }
  }

  function draw() {
    if (!base) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(base, 0, 0);
    // the flap and aileron sit clear of the text and the fades, so they go straight on
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); drawSurfaces(ctx);
    // the air, drawn inside its box and then through its mask; the streamlines only again when
    // the surfaces or the pointer have moved them
    const [rx, ry, rw, rh] = box2;
    const masked = ([c, x], paint) => {
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(rx, ry, rw, rh);
      x.save(); x.beginPath(); x.rect(rx, ry, rw, rh); x.clip();
      x.setTransform(dpr, 0, 0, dpr, 0, 0); paint(x);
      x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'destination-in'; x.drawImage(amask, rx, ry, rw, rh, rx, ry, rw, rh);
      x.restore();
    };
    const key = ptr.a > 0.002 ? `${ptr.a},${ptr.x},${ptr.y},${fe},${ad}` : `${Math.round(fe * 50)},${Math.round(ad * 50)}`;
    if (key !== slKey) { slKey = key; masked(slc, drawLines); }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(slc[0], rx, ry, rw, rh, rx, ry, rw, rh);
    masked(adyn, ax => { drawPulses(ax); drawMoving(ax); });
    ctx.drawImage(adyn[0], rx, ry, rw, rh, rx, ry, rw, rh);
  }
  function drawMoving(ax) {
    const cT1 = cTE(1);
    drawVortex(ax, { s: 1.012, inward: 0.03, c0: cT1 + 0.02, len: 1.6, n: 520, r0: 0.006, r1: 0.020 * (1 + 0.3 * ad), pitch: 0.07, k: 0.88 + 0.2 * ad, w: 1 });
    if (fe > 0.02) drawVortex(ax, { s: SV, inward: 0.012, c0: flapTE(FLAP[1], fe) + 0.01, len: 1.1, n: 360, r0: 0.004, r1: 0.013 * fe, pitch: 0.055, k: 0.8 * smooth(0, 0.6, fe), w: 0.9 });
  }

  let raf = 0, last = 0, visible = true;
  const playing = () => !reduced.matches && visible && !document.hidden;
  function frame(t) {
    raf = 0;
    const dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
    ptr.a += (ptr.ta - ptr.a) * Math.min(1, dt * 6);
    ptr.x += (ptr.tx - ptr.x) * Math.min(1, dt * 10);
    ptr.y += (ptr.ty - ptr.y) * Math.min(1, dt * 10);
    if (dt > 0) advance(dt);
    draw();
    if (playing()) raf = requestAnimationFrame(frame);
  }
  function kick() { if (!raf && playing()) { last = 0; raf = requestAnimationFrame(frame); } }
  function rebuild() {
    build();
    if (reduced.matches) { ts = STILL; ptr.a = ptr.ta = 0; }
    preroll();
    draw();
    canvas.classList.add('is-drawn');
    kick();
  }

  hero.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || reduced.matches) return;
    const r = canvas.getBoundingClientRect();
    ptr.tx = e.clientX - r.left + 6; ptr.ty = e.clientY - r.top + 7; ptr.ta = 1;   // round the body of the paper-plane cursor, not just its tip
    if (ptr.a < 0.01) { ptr.x = ptr.tx; ptr.y = ptr.ty; }
  });
  hero.addEventListener('pointerleave', () => { ptr.ta = 0; });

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
