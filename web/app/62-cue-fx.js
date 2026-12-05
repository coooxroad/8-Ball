/* 큐 강화 · 돌파의 순간 (owner 12-06: 시안 중 '에너지 흡수', '산산조각' - mock: tasks/../ 시안 영상). One canvas over
   everything, every frame a pure function of the time since it began (as the mock was made), so a tap can jump to the
   end and draw that instead.
     강화 (cueForge): gold motes pulled in from every side into the cue, the view drawn in, the cue white-hot; a stop;
       then it bursts - flash, two rings, streaking sparks, flat diamonds, the colours split a moment, the screen kicked -
       '+n' slammed on, the stat and the OVR rolling up under it.
     돌파 (cueBreakFx): the card in its old frame, cracks running across it with the new colour's light through them, the
       view drawn in; a stop; it blows out toward you in pieces, a white-out washing into the new colour, rings, sparks;
       the new card spun in from deep and set down - the new rarity's name slammed on, 'old → new' and the OVR under it.
       시크릿: the new card black and white.
   A tap: straight to where it settles (no flash, no sound); again (or after a while): gone. */
const cueFx = {
  // the drawing kit, over a 2D context g in design units (the mock's 1280 x 800 frame, scaled to fit)
  kit(g, W, H, font) {
    const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k;
    const eo = (x, p = 3) => 1 - Math.pow(1 - cl(x), p), ei = (x, p = 3) => Math.pow(cl(x), p);
    const back = x => { x = cl(x); const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
    const seg = (t, a, b) => cl((t - a) / (b - a));
    const rng = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const rgb = c => { const m = /^#([0-9a-f]{6})$/i.exec(c); if (m) { const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; } const q = /(\d+)\D+(\d+)\D+(\d+)/.exec(c) || [0, 255, 255, 255]; return [+q[1], +q[2], +q[3]]; };
    const hex = (c, a) => { const [r, gg, b] = rgb(c); return `rgba(${r},${gg},${b},${a})`; };
    const mix = (c1, c2, k) => { const a = rgb(c1), b = rgb(c2); return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], k))).join(',')})`; };
    const glow = (x, y, r, col, a) => { if (a <= 0 || r <= 0) return; const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, hex(col, a)); q.addColorStop(0.4, hex(col, a * 0.35)); q.addColorStop(1, hex(col, 0)); g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); };
    const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    const text = (s, x, y, size, col, o = {}) => {
      g.save(); g.font = `${o.w || 900} ${size}px ${font}`; g.textAlign = o.align || 'center'; g.textBaseline = 'middle';
      if (o.stroke) { g.lineWidth = o.stroke; g.strokeStyle = o.sc || 'rgba(0,0,0,.7)'; g.lineJoin = 'round'; g.strokeText(s, x, y); }
      if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = o.gb || 24; }
      g.fillStyle = col; g.fillText(s, x, y); g.restore();
    };
    const sparks = (t, t0, x, y, n, seed, o = {}) => {
      const dt = t - t0; if (dt < 0) return; const R = rng(seed);
      g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const a = o.a0 == null ? R() * Math.PI * 2 : o.a0 + (R() - 0.5) * o.spread, sp = (o.sp || 900) * (0.35 + R() * 0.9), life = (o.life || 0.7) * (0.5 + R() * 0.7), k = 3.2, grav = o.grav || 0;
        if (dt > life) continue;
        const d = sp * (1 - Math.exp(-k * dt)) / k, vx = Math.cos(a) * sp * Math.exp(-k * dt), vy = Math.sin(a) * sp * Math.exp(-k * dt) + grav * dt;
        const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d + 0.5 * grav * dt * dt, f = 1 - dt / life;
        g.strokeStyle = f > 0.55 ? `rgba(255,252,235,${f})` : hex(o.col || '#ffb52e', f); g.lineWidth = (o.w || 3.2) * (0.5 + f * 0.8);
        g.beginPath(); g.moveTo(px, py); g.lineTo(px - vx * 0.045, py - vy * 0.045); g.stroke();
      }
      g.restore();
    };
    const diamonds = (t, t0, x, y, n, seed, cols) => {
      const dt = t - t0; if (dt < 0) return; const R = rng(seed);
      for (let i = 0; i < n; i++) {
        const a = R() * Math.PI * 2, sp = 300 + R() * 700, life = 0.9 + R() * 0.8, sz = 6 + R() * 10, spin = (R() - 0.5) * 14, col = cols[i % cols.length];
        if (dt > life) continue; const d = sp * (1 - Math.exp(-2.6 * dt)) / 2.6, f = 1 - dt / life;
        g.save(); g.translate(x + Math.cos(a) * d, y + Math.sin(a) * d + 260 * dt * dt); g.rotate(spin * dt); g.scale(1, Math.cos(dt * spin * 0.7)); g.globalAlpha = cl(f * 1.5); g.fillStyle = col;
        g.beginPath(); g.moveTo(0, -sz); g.lineTo(sz * 0.6, 0); g.lineTo(0, sz); g.lineTo(-sz * 0.6, 0); g.fill(); g.restore();
      }
    };
    const ring = (t, t0, x, y, col, o = {}) => {
      const dt = t - t0, dur = o.dur || 0.6; if (dt < 0 || dt > dur) return; const k = eo(dt / dur, 3), r = lerp(o.r0 || 20, o.r1 || 700, k);
      g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = hex(col, (1 - dt / dur) * (o.a || 1)); g.lineWidth = lerp(o.w0 || 40, 2, k); g.shadowColor = col; g.shadowBlur = 30;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.restore();
    };
    const kick = (t, hits) => { let x = 0, y = 0; for (const [t0, s] of hits) { const d = t - t0; if (d < 0 || d > 0.45) continue; const e = s * Math.exp(-d * 11); x += Math.sin(d * 70) * e; y += Math.cos(d * 55) * e * 0.7; } return [x, y]; };
    const count = (t, t0, dur, a, b) => Math.round(lerp(a, b, eo(seg(t, t0, t0 + dur), 3)));
    // a big word slammed on: from huge to its size with an overshoot, glowing
    const stamp = (t, t0, s, x, y, size, col, o = {}) => {
      if (t < t0) return; const k = seg(t, t0, t0 + 0.28), sc = k < 1 ? lerp(3.2, 1, back(k)) : 1;
      g.save(); g.translate(x, y); g.rotate(o.rot || 0); g.scale(sc, sc); g.globalAlpha = cl(k * 3);
      if (o.plate) { g.font = `900 ${size}px ${font}`; const w = g.measureText(s).width + size * 0.9, h = size * 1.3; rr(-w / 2, -h / 2, w, h, 16); g.fillStyle = 'rgba(30,18,4,.75)'; g.fill(); g.lineWidth = 6; g.strokeStyle = col; g.shadowColor = col; g.shadowBlur = 30; g.stroke(); g.shadowBlur = 0; }
      const q = g.createLinearGradient(0, -size / 2, 0, size / 2); q.addColorStop(0, '#ffffff'); q.addColorStop(0.5, mix(col, '#ffffff', 0.5)); q.addColorStop(1, col);
      text(s, 0, 0, size, q, { stroke: size * 0.12, sc: 'rgba(20,10,0,.85)', glow: col, gb: 30 });
      g.restore();
    };
    // the panel under it: the stat (or the rarity) and the OVR, rolling up
    const panel = (t, t0, x, y, o) => {
      const k = eo(seg(t, t0, t0 + 0.3)); if (k <= 0) return; g.save(); g.globalAlpha = k; g.translate(x, y + (1 - k) * 24);
      rr(-260, -38, 520, 76, 16); g.fillStyle = 'rgba(0,0,0,.62)'; g.fill(); g.strokeStyle = hex(o.col, 0.7); g.lineWidth = 2; g.stroke();
      if (o.stat) { text(o.stat[0], -195, 0, 18, 'rgba(255,255,255,.8)', { w: 700 }); text(o.stat[1] + '%', -118, 0, 20, 'rgba(255,255,255,.45)', { w: 700 }); text('→', -72, 0, 18, 'rgba(255,255,255,.5)');
        const pop = t > t0 + 0.7 ? 1 - seg(t, t0 + 0.7, t0 + 0.95) : 0; text(count(t, t0 + 0.2, 0.5, o.stat[1], o.stat[2]) + '%', -10, 0, 30 + 10 * pop, '#ffd56a', { glow: '#ffb52e', gb: 14 }); }
      if (o.rar) { const [a, ca, b, cb] = o.rar; const pill = (s, px, c, big) => { g.font = `900 ${big ? 18 : 15}px ${font}`; const w = g.measureText(s).width + 22, h = big ? 30 : 24; rr(px - w / 2, -h / 2, w, h, h / 2); g.fillStyle = c; if (big) { g.shadowColor = c; g.shadowBlur = 16; } g.fill(); g.shadowBlur = 0; text(s, px, 1, big ? 18 : 15, '#160d03', { w: 900 }); };
        pill(a, -170, ca, false); text('→', -112, 0, 18, 'rgba(255,255,255,.5)'); pill(b, -50, cb, true); }
      const ox = 20, ta = t0 + (o.stat ? 0.5 : 0.25), pop2 = t > ta + 0.45 ? 1 - seg(t, ta + 0.45, ta + 0.7) : 0;
      text('OVR', ox + 52, 0, 16, 'rgba(255,255,255,.75)', { w: 700 }); text(String(o.ovr[0]), ox + 100, 0, 20, 'rgba(255,255,255,.45)', { w: 700 }); text('→', ox + 138, 0, 18, 'rgba(255,255,255,.5)');
      text(String(count(t, ta, 0.45, o.ovr[0], o.ovr[1])), ox + 188, 0, 32 + 14 * pop2, pop2 > 0 ? '#fff' : '#7fe39a', { glow: '#7fe39a', gb: 12 });
      g.restore();
    };
    const words = (t, t0, s, y) => { const k = eo(seg(t, t0, t0 + 0.3)); if (k > 0) { g.save(); g.globalAlpha = k; text(s, W / 2, y + (1 - k) * 10, 17, 'rgba(255,255,255,.82)', { w: 600 }); g.restore(); } };
    return { cl, lerp, eo, ei, back, seg, rng, hex, mix, glow, rr, text, sparks, diamonds, ring, kick, count, stamp, panel, words };
  },
  // the colour a rarity is shown in (its --rc), read off a throwaway element
  colour(r) { const e = el('i', { class: rcls(r), style: 'position:absolute;visibility:hidden' }); document.body.appendChild(e); const c = getComputedStyle(e).getPropertyValue('--rc').trim() || '#ffb52e'; e.remove(); return c; },
  // the layer: a canvas over everything; draw(t, quiet) each frame; settle: where a tap goes; end: when it goes by itself
  play(draw, settle, end, cues) {
    const cv = el('canvas', { id: 'cueFx', role: 'dialog', 'aria-label': cues.label }), dpr = Math.min(2, devicePixelRatio || 1);
    const box = el('div', { id: 'cueFxBox' }, [cv, el('small', { class: 'tap', text: '탭하면 닫혀요' })]);
    document.body.appendChild(box);
    const size = () => { const r = box.getBoundingClientRect(); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); return r; };
    let R = size(), t0 = performance.now(), jump = 0, quiet = false, fired = new Set(), raf = 0, gone = false;
    const g = cv.getContext('2d');
    const close = () => { if (gone) return; gone = true; cancelAnimationFrame(raf); box.classList.add('out'); setTimeout(() => box.remove(), 300); };
    box.addEventListener('pointerdown', e => { e.preventDefault(); const t = (performance.now() - t0) / 1000 + jump; if (t < settle) { jump += settle - t; quiet = true; } else close(); });
    const onR = () => { R = size(); }; addEventListener('resize', onR, { once: true });
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches; if (reduce) { jump = settle; quiet = true; }
    const frame = () => {
      if (gone) return; const t = (performance.now() - t0) / 1000 + jump;
      // its moments' sounds and buzzes, each once, as the time passes them (none once skipped)
      for (const [at, f] of cues.at) if (t >= at && !fired.has(at)) { fired.add(at); if (!quiet) f(); }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, R.width, R.height);
      const s = Math.min(R.width / 560, R.height / 800, 1.35), W = R.width / s, H = R.height / s;   // (the panel's 520 across always fits)
      g.scale(s, s); draw(g, t, W, H, quiet);
      if (t > settle) box.classList.add('done');
      if (t > end) return close();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  },
};

// 강화: '에너지 흡수' (owner 12-06)
function cueForge(q, lv, chg, o0, o1) {
  const [k, a, b] = chg || ['', 0, 0], img = new Image(); img.src = `ui/cue-${q.id}.webp`;
  const font = getComputedStyle(document.body).fontFamily, GOLD = '#ffb52e', hit = 0.8;
  let K = null;
  cueFx.play((g, t, W, H, quiet) => {
    if (!K || K.W !== W || K.H !== H) K = Object.assign(cueFx.kit(g, W, H, font), { W, H });
    const { eo, ei, seg, rng, glow, sparks, diamonds, ring, kick, stamp, panel, words, lerp, back } = K, cx = W / 2, cy = H * 0.41;
    g.fillStyle = `rgba(4,5,10,${lerp(0.5, 0.88, eo(seg(t, 0, 0.2)))})`; g.fillRect(0, 0, W, H);
    const z = t < hit ? 1 + 0.07 * ei(seg(t, 0.08, hit), 2) : 1 + 0.07 * (1 - eo(seg(t, hit, hit + 0.45)));
    const [kx, ky] = quiet ? [0, 0] : kick(t, [[hit, 26], [hit + 1.05, 6]]);
    g.save(); g.translate(cx + kx, cy + ky); g.scale(z, z); g.translate(-cx, -cy);
    const charge = ei(seg(t, 0.12, hit - 0.04), 1.6), stop = t > hit - 0.06 && t < hit;
    glow(cx, cy, 260 + 200 * charge, GOLD, (0.25 + 0.5 * charge) * (t < hit ? 1 : 1 - 0.6 * seg(t, hit, hit + 0.8)));
    // the motes, from every side along curves into the cue
    const R = rng(7);
    for (let i = 0; i < 70; i++) {
      const t0 = 0.05 + R() * 0.4, dur = 0.26 + R() * 0.1, side = R() * Math.PI * 2, sx = cx + Math.cos(side) * W * 0.62, sy = cy + Math.sin(side) * H * 0.62, bend = (R() - 0.5) * 500, ox = (R() - 0.5) * 400;
      for (let j = 0; j < 5; j++) {
        const kk = ei(seg(t - j * 0.016, t0, t0 + dur), 2.2); if (kk <= 0 || kk >= 1) continue;
        const mx = (sx + cx + ox) / 2 - Math.sin(side) * bend, my = (sy + cy) / 2 + Math.cos(side) * bend;
        g.fillStyle = j ? `rgba(255,200,90,${0.5 - j * 0.09})` : '#fff6d8'; g.beginPath(); g.arc((1 - kk) ** 2 * sx + 2 * (1 - kk) * kk * mx + kk * kk * (cx + ox), (1 - kk) ** 2 * sy + 2 * (1 - kk) * kk * my + kk * kk * cy, 5 - j * 0.7, 0, 7); g.fill();
      }
      if (t > t0 + dur && t < t0 + dur + 0.12) glow(cx + ox, cy, 40, '#fff1c0', 0.9 * (1 - (t - t0 - dur) / 0.12));
    }
    // the cue: white-hot as it fills, cooling after the burst
    if (img.complete && img.naturalWidth) {
      const len = Math.min(760, W - 40), h = len * img.naturalHeight / img.naturalWidth, br = stop ? 2.5 : t >= hit ? 1.6 * (1 - eo(seg(t, hit, hit + 0.6))) : charge * 1.3, sh = t < hit ? charge * 4 * Math.sin(t * 90) : 0;
      g.save(); g.globalAlpha = eo(seg(t, 0, 0.18)); g.translate(cx + sh, cy + (1 - eo(seg(t, 0, 0.22))) * 40); g.rotate(-0.09);
      g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 24; g.shadowOffsetY = 14; g.drawImage(img, -len / 2, -h / 2, len, h); g.shadowColor = 'transparent';
      if (br > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha *= Math.min(1, br); g.filter = `brightness(${1 + br * 2})`; g.drawImage(img, -len / 2, -h / 2, len, h); g.filter = 'none'; }
      g.restore();
    }
    if (t >= hit) glow(cx, cy, 480 * eo(seg(t, hit, hit + 0.25)), '#fff3d0', 0.7 * (1 - seg(t, hit, hit + 0.7)));
    ring(t, hit, cx, cy, '#ffd56a', { r1: 900, dur: 0.6, w0: 50 }); ring(t, hit + 0.08, cx, cy, '#ffffff', { r1: 700, dur: 0.5, w0: 18 });
    sparks(t, hit, cx, cy, 110, 11, { sp: 1500, life: 0.85, w: 4 });
    diamonds(t, hit + 0.02, cx, cy, 40, 5, ['#ffd56a', '#fff3c8', GOLD]);
    g.restore();
    if (!quiet && t > hit && t < hit + 0.13) { g.fillStyle = `rgba(255,255,255,${0.7 * (1 - (t - hit) / 0.13) ** 2})`; g.fillRect(0, 0, W, H); }
    stamp(t, hit + 0.05, '+' + lv, cx, cy - 150, 120, GOLD, { rot: -0.08 });
    panel(t, hit + 0.35, cx, cy + 230, { col: GOLD, stat: [k, a, b], ovr: [o0, o1] });
    if (lv === 3 || lv === 5) words(t, hit + 0.95, lv === 5 ? '+5 — 은은한 빛이 깃들었어요' : '+3 각인이 새겨졌어요 — 상대 소개에도 보여요', cy + 310);
    void back;
  }, hit + 1.4, hit + 3.4, { label: `강화 +${lv}`, at: [[0.02, () => SND.rise(hit)], [0.3, () => SND.count(0.2)], [0.5, () => SND.count(0.6)], [0.65, () => SND.count(1)], [hit, () => { SND.blast(); buzz(55, 255); }], [hit + 0.05, () => SND.thud()], [hit + 0.4, () => SND.line(2)]] });
}

// 돌파: '산산조각' (owner 12-06)
function cueBreakFx(q, from, to, o0, o1) {
  const img = new Image(); img.src = `ui/cue-${q.id}.webp`;
  const font = getComputedStyle(document.body).fontFamily, sec = to >= 6, cf = cueFx.colour(from), ct = sec ? '#ffffff' : cueFx.colour(to), hit = 1.0;
  let K = null, cracks = null;
  // the card, drawn: its frame colour, its back (spinning), a light sweeping across, white over it (lit)
  const card = (g, x, y, o) => {
    const { rr, glow, text, mix, hex } = K, sc = o.s || 1, w = 250 * sc, h = 370 * sc, col = o.col;
    g.save(); g.translate(x, y); g.scale(o.sx == null ? 1 : o.sx, 1); g.globalAlpha = o.a == null ? 1 : o.a;
    g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 30; g.shadowOffsetY = 18; rr(-w / 2, -h / 2, w, h, 18 * sc); g.fillStyle = '#10141d'; g.fill(); g.shadowColor = 'transparent';
    rr(-w / 2, -h / 2, w, h, 18 * sc); g.save(); g.clip();
    if (o.back) { const q2 = g.createLinearGradient(0, -h / 2, 0, h / 2); q2.addColorStop(0, '#1c2233'); q2.addColorStop(1, '#0b0e16'); g.fillStyle = q2; g.fillRect(-w / 2, -h / 2, w, h); text('CUE', 0, 0, 54 * sc, hex(col, 0.9), { glow: col }); }
    else {
      const black = o.sec, q2 = g.createLinearGradient(0, -h / 2, 0, h / 2); q2.addColorStop(0, black ? '#202020' : mix(col, '#10141d', 0.45)); q2.addColorStop(1, black ? '#000' : '#0c0f17'); g.fillStyle = q2; g.fillRect(-w / 2, -h / 2, w, h);
      glow(0, -h * 0.15, w * 0.9, col, black ? 0.25 : 0.45);
      if (img.complete && img.naturalWidth) { g.save(); g.rotate(-1.25); if (black) g.filter = 'grayscale(1) contrast(1.2)'; const L = h * 1.05, ch = L * img.naturalHeight / img.naturalWidth; g.drawImage(img, -L / 2, -ch / 2 - 4, L, ch); g.filter = 'none'; g.restore(); }
      text(q.name, 0, h / 2 - 34 * sc, 22 * sc, '#fff', { stroke: 5 });
      if (o.tag) { g.font = `900 ${14 * sc}px ${font}`; const tw = g.measureText(o.tag).width + 24 * sc, th = 24 * sc; rr(-tw / 2, -h / 2 + 10 * sc, tw, th, th / 2); g.fillStyle = col; g.fill(); text(o.tag, 0, -h / 2 + 23 * sc, 14 * sc, '#140b02', { w: 900 }); }
    }
    if (o.sweep > 0 && o.sweep < 1) { const sx2 = K.lerp(-w * 1.2, w * 1.2, o.sweep), q3 = g.createLinearGradient(sx2 - 70, 0, sx2 + 70, 0); q3.addColorStop(0, 'rgba(255,255,255,0)'); q3.addColorStop(0.5, 'rgba(255,255,255,.55)'); q3.addColorStop(1, 'rgba(255,255,255,0)'); g.save(); g.rotate(0.35); g.fillStyle = q3; g.fillRect(-w * 1.5, -h, w * 3, h * 2); g.restore(); }
    if (o.lit) { g.fillStyle = `rgba(255,255,255,${o.lit})`; g.fillRect(-w / 2, -h / 2, w, h); }
    g.restore();
    rr(-w / 2, -h / 2, w, h, 18 * sc); g.lineWidth = 7 * sc; g.strokeStyle = col; g.stroke();
    if (o.edge) { g.save(); g.globalCompositeOperation = 'lighter'; g.shadowColor = col; g.shadowBlur = 30 * o.edge; g.strokeStyle = hex(col, o.edge); g.lineWidth = 4; g.stroke(); g.restore(); }
    g.restore();
  };
  cueFx.play((g, t, W, H, quiet) => {
    if (!K || K.W !== W || K.H !== H) K = Object.assign(cueFx.kit(g, W, H, font), { W, H });
    const { eo, ei, seg, rng, glow, sparks, diamonds, ring, kick, stamp, panel, back, mix, lerp } = K, cx = W / 2, cy = H * 0.44;
    g.fillStyle = `rgba(4,5,10,${lerp(0.5, 0.9, eo(seg(t, 0, 0.2)))})`; g.fillRect(0, 0, W, H);
    if (!cracks) { const R = rng(21); cracks = []; for (let k = 0; k < 9; k++) { const a = k / 9 * 6.28 + R() * 0.5; let x = 0, y = -20 + (R() - 0.5) * 40; const p = [[x, y]]; for (let j = 0; j < 6; j++) { const b = a + (R() - 0.5) * 0.9, l = 20 + R() * 30; x += Math.cos(b) * l; y += Math.sin(b) * l; p.push([x, y]); } cracks.push([p, 0.22 + Math.floor(k / 3) * 0.22 + (k % 3) * 0.03]); } }
    const z = t < hit ? 1 + 0.08 * ei(seg(t, 0.15, hit), 2) : 1, [kx, ky] = quiet ? [0, 0] : kick(t, [[hit, 32], [hit + 0.9, 12]]);
    g.save(); g.translate(cx + kx, cy + ky); g.scale(z, z); g.translate(-cx, -cy);
    if (t < hit) {
      const sh = ei(seg(t, 0.15, hit), 2) * 6, ox = Math.sin(t * 80) * sh, oy = Math.cos(t * 67) * sh;
      glow(cx, cy, 300, ct, 0.6 * ei(seg(t, 0.25, hit), 1.5));
      card(g, cx + ox, cy + oy, { col: cf, tag: rarName(from), lit: t > hit - 0.07 ? 0.5 : 0, a: eo(seg(t, 0, 0.2)) });
      g.save(); g.translate(cx + ox, cy + oy); g.globalCompositeOperation = 'lighter'; g.lineJoin = 'round';
      for (const [p, t0] of cracks) { const k = seg(t, t0, t0 + 0.14); if (k <= 0) continue; const n = Math.max(1, Math.floor(k * (p.length - 1)));
        g.shadowColor = ct; g.shadowBlur = 18; g.strokeStyle = '#fffbe8'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i <= n; i++) g.lineTo(p[i][0], p[i][1]); g.stroke();
        if (k >= 1) { const e = p[p.length - 1]; glow(e[0], e[1], 30, ct, 0.6); } }
      g.restore();
    } else {
      // the pieces flung toward you
      const k = seg(t, hit, hit + 0.7), R3 = rng(99);
      if (k < 1) for (let i = 0; i < 26; i++) { const a = R3() * 6.28, d = 200 + R3() * 600, sz = 30 + R3() * 50, sp = (R3() - 0.5) * 12, sc = 1 + 2.2 * ei(k, 1.5);
        g.save(); g.translate(cx + Math.cos(a) * d * eo(k, 2), cy + Math.sin(a) * d * eo(k, 2)); g.rotate(sp * k); g.scale(sc, sc); g.globalAlpha = 1 - k; g.fillStyle = i % 3 ? mix(cf, '#10141d', 0.3) : cf; g.strokeStyle = '#fff'; g.lineWidth = 1.5;
          g.beginPath(); g.moveTo(-sz / 2, -sz * 0.3); g.lineTo(sz * 0.4, -sz / 2); g.lineTo(sz / 2, sz * 0.4); g.lineTo(-sz * 0.2, sz / 2); g.closePath(); g.fill(); g.stroke(); g.restore(); }
      glow(cx, cy, 800 * eo(seg(t, hit, hit + 0.3)), ct, 0.75 * (1 - seg(t, hit, hit + 0.8)));
      // the new card spun in from deep
      const s0 = hit + 0.3, k2 = seg(t, s0, s0 + 0.6);
      if (t > s0) { const sc = k2 < 1 ? lerp(0.15, 1, back(k2)) : 1, ang = (1 - eo(k2, 3)) * Math.PI * 5, sx = Math.cos(ang);
        sparks(t, s0 + 0.6, cx, cy, 60, 3, { sp: 900, life: 0.6, col: ct });
        card(g, cx, cy, { col: ct, sec, tag: rarName(to), s: sc, sx: Math.abs(sx) * sc / sc, back: sx < 0, edge: k2 >= 1 ? 1 - seg(t, s0 + 0.6, s0 + 1.6) : 0.8, sweep: seg(t, s0 + 0.65, s0 + 1.1), lit: k2 < 1 ? 0.35 * (1 - k2) : 0 }); }
      ring(t, hit, cx, cy, '#ffffff', { r1: 1000, dur: 0.6, w0: 60 }); ring(t, hit + 0.08, cx, cy, ct, { r1: 800, dur: 0.6, w0: 34 });
      sparks(t, hit, cx, cy, 140, 61, { sp: 1700, life: 0.9, col: ct, w: 4 });
      diamonds(t, hit + 0.9, cx, cy, 50, 17, [ct, '#fff3c8', '#ffffff']);
    }
    g.restore();
    if (!quiet && t > hit && t < hit + 0.16) { g.fillStyle = `rgba(255,255,255,${0.75 * (1 - (t - hit) / 0.16) ** 2})`; g.fillRect(0, 0, W, H); }
    if (!quiet && t > hit + 0.04 && t < hit + 0.45) { g.fillStyle = K.hex(ct, 0.4 * (1 - (t - hit - 0.04) / 0.41) ** 2); g.fillRect(0, 0, W, H); }
    stamp(t, hit + 0.9, rarName(to), cx, cy - 250, 84, ct, { plate: true });
    panel(t, hit + 1.1, cx, cy + 260, { col: ct, rar: [rarName(from), cf, rarName(to), ct], ovr: [o0, o1] });
    K.words(t, hit + 1.5, sec ? '시크릿 — 이 큐의 강화는 여기까지' : `${rarName(to)} 등급이 되었어요 — 이 큐의 강화는 여기까지`, cy + 330);
  }, hit + 1.7, hit + 4.2, { label: '돌파', at: [[0.02, () => SND.rise(hit)], ...[0.22, 0.44, 0.66].map((at, k) => [at, () => { SND.crack(k); buzz(8 + k * 6, 80 + k * 50); }]), [hit, () => { SND.shatter(); buzz(60, 255); }], [hit + 0.9, () => { SND.reveal(); buzz(30, 200); }], [hit + 0.95, () => SND.thud()]] });
}
