/* 큐 강화 · 돌파의 순간 (owner 12-06: 시안 중 '에너지 흡수', '산산조각' - mock: tasks/../ 시안 영상). One canvas over
   everything, every frame a pure function of the time since it began (as the mock was made), so a tap can jump to the
   end and draw that instead.
     강화 (cueForge): gold motes pulled in from every side into the cue, the view drawn in, the cue white-hot; a stop;
       then it bursts - flash, two rings, streaking sparks, flat diamonds, the colours split a moment, the screen kicked -
       '+n' set on (fx3d.title), the stat and the OVR rolling up under it.
     (돌파: in 3D since 12-06's second look - 64-fx3d.js fx3d.breakthrough.)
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
    // the panel under it: the stat (or the rarity) and the OVR, rolling up
    const panel = (t, t0, x, y, o) => {
      const k = eo(seg(t, t0, t0 + 0.3)); if (k <= 0) return; g.save(); g.globalAlpha = k; g.translate(x, y + (1 - k) * 24);
      rr(-260, -38, 520, 76, 16); g.fillStyle = 'rgba(0,0,0,.62)'; g.fill(); g.strokeStyle = hex(o.col, 0.7); g.lineWidth = 2; g.stroke();
      if (o.stat) { text(o.stat[0], -195, 0, 18, 'rgba(255,255,255,.8)', { w: 700 }); text(o.stat[1] + '%', -118, 0, 20, 'rgba(255,255,255,.45)', { w: 700 }); text('→', -72, 0, 18, 'rgba(255,255,255,.5)');
        const pop = t > t0 + 0.7 ? 1 - seg(t, t0 + 0.7, t0 + 0.95) : 0; text(count(t, t0 + 0.2, 0.5, o.stat[1], o.stat[2]) + '%', -10, 0, 30 + 10 * pop, '#ffd56a'); }
      if (o.rar) { const [a, ca, b, cb] = o.rar; const pill = (s, px, c, big) => { g.font = `900 ${big ? 18 : 15}px ${font}`; const w = g.measureText(s).width + 22, h = big ? 30 : 24; rr(px - w / 2, -h / 2, w, h, h / 2); g.fillStyle = c; if (big) { g.shadowColor = c; g.shadowBlur = 16; } g.fill(); g.shadowBlur = 0; text(s, px, 1, big ? 18 : 15, '#160d03', { w: 900 }); };
        pill(a, -170, ca, false); text('→', -112, 0, 18, 'rgba(255,255,255,.5)'); pill(b, -50, cb, true); }
      const ox = 20, ta = t0 + (o.stat ? 0.5 : 0.25), pop2 = t > ta + 0.45 ? 1 - seg(t, ta + 0.45, ta + 0.7) : 0;
      text('OVR', ox + 52, 0, 16, 'rgba(255,255,255,.75)', { w: 700 }); text(String(o.ovr[0]), ox + 100, 0, 20, 'rgba(255,255,255,.45)', { w: 700 }); text('→', ox + 138, 0, 18, 'rgba(255,255,255,.5)');
      text(String(count(t, ta, 0.45, o.ovr[0], o.ovr[1])), ox + 188, 0, 32 + 14 * pop2, pop2 > 0 ? '#fff' : '#7fe39a');
      g.restore();
    };
    const words = (t, t0, s, y) => { const k = eo(seg(t, t0, t0 + 0.3)); if (k > 0) { g.save(); g.globalAlpha = k; text(s, W / 2, y + (1 - k) * 10, 17, 'rgba(255,255,255,.82)', { w: 600 }); g.restore(); } };
    return { cl, lerp, eo, ei, back, seg, rng, hex, mix, glow, rr, text, sparks, diamonds, ring, kick, count, panel, words };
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
  let K = null, titled = false;
  cueFx.play((g, t, W, H, quiet) => {
    if (!K || K.W !== W || K.H !== H) K = Object.assign(cueFx.kit(g, W, H, font), { W, H });
    const { eo, ei, seg, rng, glow, sparks, diamonds, ring, kick, panel, words, lerp, back } = K, cx = W / 2, cy = H * 0.41;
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
    // '+n': the set title (64-fx3d.js), not a glowing word
    if (t > hit + 0.05 && !titled) { titled = true; const b = document.getElementById('cueFxBox'); if (b) fx3d.title(b, 3, { en: 'UPGRADE', ko: '+' + lv, cls: 'forge' }); }
    panel(t, hit + 0.35, cx, cy + 230, { col: GOLD, stat: [k, a, b], ovr: [o0, o1] });
    if (lv === 3 || lv === 5) words(t, hit + 0.95, lv === 5 ? '+5 — 은은한 빛이 깃들었어요' : '+3 각인이 새겨졌어요 — 상대 소개에도 보여요', cy + 310);
    void back;
  }, hit + 1.4, hit + 3.4, { label: `강화 +${lv}`, at: [[0.02, () => SND.rise(hit)], [0.3, () => SND.count(0.2)], [0.5, () => SND.count(0.6)], [0.65, () => SND.count(1)], [hit, () => { SND.blast(); buzz(55, 255); }], [hit + 0.05, () => SND.thud()], [hit + 0.4, () => SND.line(2)]] });
}
