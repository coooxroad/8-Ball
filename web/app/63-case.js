/* ================= 케이스 (owner 12-06: 시안 1 '초크 세 번', 시안 2 '랙 브레이크' - both) =================
   One at the day's 1st, 3rd and 6th win (server core.js caseTick; economy.js CASE_*). Shown on the menu as a round button
   beside the quests' (how many wait, or how many wins to the next) and on the result above the quests (three slots, the
   next one's distance, '케이스 열기'). Opened: the server says what is in it first (net.caseOpen), then the moment plays it
   out on one canvas (as the step's and 돌파's - 62-cue-fx.js):
     초크 세 번 (the 1st and 3rd): the chalk dropped in; the player taps it three times - a puff and a shake each, and the colour
       round it may climb (희귀 → … → what it is), 'UP!' each time, bigger; the third bursts it - then what was in it.
     랙 브레이크 (the 6th, the day's big one): a rack of dark balls; a tap breaks it - they scatter flashing colours; all go dark
       but one, its colour stepping up to what it is, rolling to the middle; it bursts - then what was in it.
   What was in it: an item (its card spun in from deep - the shelf's own picture) or coins / diamonds counted up, coins
   raining; its rarity's name slammed on. A tap then closes. prefs.caseFx ('chalk' | 'rack') forces one (디버그). */
const caseFx = {
  img: {},
  pic(name) { if (!caseFx.img[name]) { const i = new Image(); i.src = `ui/${name}.webp`; caseFx.img[name] = i; } return caseFx.img[name]; },
  cases() { return (net.on && net.me && net.me.cases) || null; },
  // the next case's distance in wins (null: no more today)
  toNext(c) { const n = c.at.find(k => k > c.wins); return n == null ? null : n - c.wins; },
  odds() {
    openSheet('케이스 확률', [el('p', { class: 'note', text: '오늘 1승 · 3승 · 6승마다 하나 (컴퓨터 대전은 그날 첫 승만). 돈으로는 살 수 없어요.' }),
      el('div', { class: 'odds' }, ECONOMY.CASE_ODDS.map(([r, p]) => { const L = ECONOMY.CASE_LOOT[r] || {};
        return el('div', { class: 'dk-spec' }, [el('span', { class: 'rar ' + rcls(r), text: rarName(r) }), el('b', { text: `${p}% · ` + (r === 5 ? '아이템' : `아이템 ${L.item}% / 아니면 ` + [L.coin ? `코인 ${L.coin}` : '', L.dia ? `다이아 ${L.dia}` : ''].filter(Boolean).join(' + ')) })]); })),
      el('p', { class: 'note', text: `${ECONOMY.CASE_PITY}개 안에 전설 이상이 한 번은 나와요. 이미 가진 아이템은 나오지 않아요.` })]);
  },
  // the menu's round button (beside the quests')
  btn: null,
  paint(menu) {
    const c = caseFx.cases();
    if (!menu || !c || st.screen !== 'home') { if (caseFx.btn) { caseFx.btn.remove(); caseFx.btn = null; } return; }
    const n = c.list.length, nx = caseFx.toNext(c);
    const md = el('span', { class: 'md' }, [el('span', { class: 'ct' + (n ? ' ok' : ''), text: n ? '열기' : nx == null ? '내일' : `${nx}승` }), n ? el('i', { class: 'dot', text: String(n) }) : null]);
    const box = el('button', { id: 'cBtn', class: n ? 'has' : '', 'aria-label': n ? `케이스 ${n}개 열기` : nx == null ? '오늘 케이스 다 받음' : `${nx}승 더 하면 케이스`, onclick: onTap(() => n ? caseFx.open(c.list[0]) : caseFx.odds()) }, [md, el('b', { text: '케이스' })]);
    const key = box.outerHTML; if (caseFx.btn && caseFx.btn._key === key && caseFx.btn.isConnected) return;
    box._key = key; if (caseFx.btn) caseFx.btn.replaceWith(box); else app.appendChild(box); caseFx.btn = box;
  },
  // the result's row: the day's three slots, the distance to the next, the key to open
  row() {
    const c = caseFx.cases(), side = $('.r-side'), keys = side && side.querySelector('.r-btns'); let box = $('#rCase');
    if (!c || !keys) { if (box) box.hidden = true; return; }
    if (!box) { box = el('div', { id: 'rCase' }); (side.querySelector('#rQuest') || keys).before(box); }
    const nx = caseFx.toNext(c), key = c.wins + ':' + c.list.length; if (box._key === key && !box.hidden) return; const fresh = box._key && box._key !== key; box._key = key; box.hidden = false; box.textContent = '';
    box.append(el('div', { class: 'ch' }, [el('b', { text: '케이스' }), el('small', { text: nx == null ? '오늘 셋 다 받음' : `${nx}승 더 → 케이스` }), el('button', { class: 'odd', text: '확률', onclick: onTap(() => caseFx.odds()) })]),
      el('div', { class: 'slots' }, c.at.map(k => el('i', { class: c.wins >= k ? 'f' : '', text: k + '승' }))),
      c.list.length ? el('button', { class: 'go', text: `케이스 열기${c.list.length > 1 ? ' · ' + c.list.length : ''}`, onclick: onTap(() => caseFx.open(c.list[0])) }) : null);
    if (fresh && c.list.length) { box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop'); SND.bonus(3, true); buzz(25, 160); }
  },
  async open(c) {
    if (caseFx.busy) return; caseFx.busy = true;
    const r = await net.caseOpen(c.id).catch(() => null); caseFx.busy = false;
    if (!r || !r.ok) return toast('케이스를 열지 못했어요. 잠시 뒤에 다시 눌러 주세요.', 'foul', 2200);
    const kind = prefs.caseFx === 'chalk' || prefs.caseFx === 'rack' ? prefs.caseFx : c.big ? 'rack' : 'chalk';
    caseFx.play(kind, r);
  },
  // the moment: kind 'chalk' | 'rack'; r: the server's { r, coin, dia, item }
  play(kind, res) {
    const R = res.r, col = R => cueFx.colour(R), font = getComputedStyle(document.body).fontFamily, chalkImg = caseFx.pic('chalk'), coinImg = caseFx.pic('coin'), diaImg = caseFx.pic('dia');
    const cv = el('canvas', { id: 'caseFx', role: 'dialog', 'aria-label': '케이스 열기' }), hint = el('small', { class: 'tap', text: kind === 'chalk' ? '초크를 세 번 탭!' : '탭해서 브레이크!' });
    const box = el('div', { id: 'cueFxBox', class: 'case' }, [cv, hint]); document.body.appendChild(box);
    const dpr = Math.min(2, devicePixelRatio || 1), g = cv.getContext('2d');
    let Rc = box.getBoundingClientRect(); const size = () => { Rc = box.getBoundingClientRect(); cv.width = Math.round(Rc.width * dpr); cv.height = Math.round(Rc.height * dpr); }; size(); addEventListener('resize', size, { once: true });
    const t0 = performance.now(), now = () => (performance.now() - t0) / 1000, taps = [];
    let burst = null, gone = false, raf = 0, K = null, cardEl = null, fired = new Set();
    // the rarity's climb: the ups carried by the events in this order (the 2nd tap, the 3rd, the burst, the 1st)
    const ups = R - 1, upAt = [1, 2, 3, 0].slice(0, Math.max(0, ups)), events = () => kind === 'chalk' ? [taps[0], taps[1], taps[2], burst] : [burst - 0.62, burst - 0.44, burst - 0.26, burst - 0.08];
    const levelAt = t => { const ev = events(); let l = 1; for (const i of upAt) if (ev[i] != null && t >= ev[i]) l++; return l; };
    const close = () => { if (gone) return; gone = true; cancelAnimationFrame(raf); box.classList.add('out'); setTimeout(() => box.remove(), 300); caseFx.paint(st.screen === 'home'); caseFx.row(); paintHome(); };
    const once = (k, f) => { if (!fired.has(k)) { fired.add(k); f(); } };
    box.addEventListener('pointerdown', e => {
      e.preventDefault(); const t = now();
      if (burst == null) {
        if (kind === 'chalk') { if (t < 0.5) return; taps.push(t); const i = taps.length - 1; SND.chalk(); SND.thud(); buzz(10 + 8 * i, 90 + 50 * i); if (upAt.includes(i)) SND.bonus(levelAt(t) - 1, levelAt(t) >= 3);
          if (taps.length === 3) { burst = t + 0.4 + (R >= 4 ? 0.25 : 0); hint.hidden = true; } }
        else { if (t < 0.4) return; burst = t + 1.9; taps.push(t); hint.hidden = true; }
      } else if (t > burst + 1.6) close();
    });
    const frame = () => {
      if (gone) return; const t = now();
      if (!K || K.W !== Rc.width) { const s0 = Math.min(Rc.width / 560, Rc.height / 800, 1.35); K = Object.assign(cueFx.kit(g, Rc.width / s0, Rc.height / s0, font), { W: Rc.width, s: s0 }); }
      const s = K.s, W = Rc.width / s, H = Rc.height / s, { eo, ei, seg, lerp, glow, sparks, diamonds, ring, kick, stamp, text, hex, rng, back } = K, cx = W / 2, cy = H * 0.44;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, Rc.width, Rc.height); g.scale(s, s);
      g.fillStyle = `rgba(4,5,10,${lerp(0.5, 0.92, eo(seg(t, 0, 0.2)))})`; g.fillRect(0, 0, W, H);
      const lv = levelAt(t), lc = col(lv), B = burst == null ? Infinity : burst;
      const hits = kind === 'chalk' ? taps.map((x, i) => [x, 8 + 6 * i]) : taps.map(x => [x + 0.35, 20]);
      const [kx, ky] = kick(t, hits.concat([[B, 26]]));
      g.save(); g.translate(kx, ky);
      if (kind === 'chalk' && t < B) {
        const fall = seg(t, 0, 0.35), y = fall < 1 ? lerp(-200, cy, ei(fall, 2)) : cy - Math.abs(Math.sin(seg(t, 0.35, 0.75) * Math.PI * 2)) * 40 * (1 - seg(t, 0.35, 0.75)) + Math.sin(t * 3) * 4;
        let sq = 1; for (const tp of taps) { const d = t - tp; if (d >= 0 && d < 0.3) sq = 1 - 0.22 * Math.sin(d / 0.3 * Math.PI) * Math.exp(-d * 6); }
        glow(cx, y, 260 + 40 * lv, lc, 0.3 + 0.08 * lv + 0.12 * Math.sin(t * 10));
        g.save(); g.globalCompositeOperation = 'lighter'; g.strokeStyle = hex(lc, 0.85); g.lineWidth = 8 + 4 * lv; g.shadowColor = lc; g.shadowBlur = 40; g.beginPath(); g.arc(cx, y, 150 + 6 * Math.sin(t * 8), 0, 7); g.stroke(); g.restore();
        if (chalkImg.complete && chalkImg.naturalWidth) { const w = 250 * (2 - sq), h = 218 * sq; g.drawImage(chalkImg, cx - w / 2, y - h / 2 + (1 - sq) * 40, w, h); }
        if (burst != null) glow(cx, y, 300, '#ffffff', ei(seg(t, B - 0.3, B), 2));
        text(rarName(lv), cx, cy + 190, 30, lc, { glow: lc, gb: 18, stroke: 6 });
        taps.forEach((tp, i) => { sparks(t, tp, cx, cy, 30 + i * 20, 50 + i, { sp: 600 + i * 300, life: 0.5, col: i ? lc : '#cfe3ff', w: 3 }); ring(t, tp, cx, cy, i ? lc : '#cfe3ff', { r1: 300 + i * 200, dur: 0.45, w0: 18 + i * 10 }); });
        // (the next tap's ring closing in, as a hint)
        if (taps.length < 3 && t > 0.6) { const p = (t * 1.3) % 1; g.save(); g.strokeStyle = `rgba(255,255,255,${0.5 * (1 - p)})`; g.lineWidth = 3; g.beginPath(); g.arc(cx + 40, cy + 40, lerp(60, 24, p), 0, 7); g.stroke(); g.restore(); }
      }
      if (kind === 'rack' && t < B + 0.05) {
        const R0 = 24, brk = taps[0] != null ? taps[0] + 0.35 : Infinity, settle = B - 0.7, fk = eo(seg(t, 0, 0.3));
        g.save(); g.globalAlpha = fk; K.rr(cx - 260, cy - 190, 520, 380, 28); g.fillStyle = '#0f5a4a'; g.fill(); g.lineWidth = 16; g.strokeStyle = '#5a3418'; g.stroke(); g.restore();
        const Rr = rng(33), win = 6; let n = 0;
        for (let row = 0; row < 4; row++) for (let i = 0; i <= row; i++, n++) {
          const x0 = cx + (i - row / 2) * R0 * 2.05, y0 = cy - 40 - row * R0 * 1.8, a = Math.atan2(y0 - (cy + 40), x0 - cx) + (Rr() - 0.5) * 0.8, sp = 500 + Rr() * 500, dt = Math.max(0, t - brk), k = 3.2;
          let x = x0 + Math.cos(a) * sp * (1 - Math.exp(-k * dt)) / k, y = y0 + Math.sin(a) * sp * (1 - Math.exp(-k * dt)) / k;
          const fold = (v, c, lim) => { let d = v - c; const p = 4 * lim; d = ((d + lim) % p + p) % p - lim; return c + (d > lim ? 2 * lim - d : d); };
          x = fold(x, cx, 230); y = fold(y, cy, 160);
          if (n === win && t > settle - 0.3) { const kk = eo(seg(t, settle - 0.3, settle + 0.3)); x = lerp(x, cx, kk); y = lerp(y, cy, kk); }
          const moving = t > brk && t < settle, c2 = moving ? col(1 + Math.floor(t * 14 + n * 1.7) % 4) : n === win && t >= settle ? lc : '#3a3f48';
          g.save(); g.globalAlpha = fk * (t > settle && n !== win ? 0.25 : 1); caseFx.ball(g, K, x, y, R0 * (n === win && t > settle ? 1 + 0.6 * eo(seg(t, settle, B)) : 1), c2, { dark: t < brk, glow: n === win && t > settle ? 0.6 : moving ? 0.25 : 0, lit: n === win ? seg(t, B - 0.2, B) : 0 }); g.restore();
        }
        if (t < brk + 0.05 && taps[0] != null) { const k = ei(seg(t, taps[0], brk), 2), y = lerp(cy + 200, cy - 36, k); caseFx.ball(g, K, cx, y + R0 * 2, R0, '#ffffff', { cue: true }); }
        if (t < brk) caseFx.ball(g, K, cx, cy + 150 + Math.sin(t * 4) * 3, R0, '#ffffff', { cue: true });
        sparks(t, brk, cx, cy - 40, 60, 12, { sp: 900, life: 0.5, col: '#ffffff' }); ring(t, brk, cx, cy - 40, '#ffffff', { r1: 400, dur: 0.4, w0: 20 });
        if (t > settle) text(rarName(lv), cx, cy + 90, 30, lc, { glow: lc, stroke: 6 });
        if (t > brk) once('brk', () => { SND.ball(4, 0); buzz(30, 200); [0.08, 0.15, 0.24, 0.33].forEach(d => setTimeout(() => SND.ball(1.5, (Math.random() - 0.5)), d * 1000)); });
        events().forEach((at, i) => { if (upAt.includes(i) && t > at) once('up' + i, () => SND.bonus(levelAt(at + 0.01) - 1, levelAt(at + 0.01) >= 3)); });
      }
      // 'UP!' as the colour climbs, a step bigger each time, left and right in turn
      { const ev = events(); upAt.forEach((i, j) => { const at = ev[i]; if (at == null || t < at || t > at + 0.75 || at >= B) return; const l = levelAt(at + 0.001);
        stamp(t, at, `${rarName(l)} UP${'!'.repeat(Math.min(3, l - 1))}`, cx + (j % 2 ? -150 : 150), cy - 160 - 10 * j, 40 + 6 * l, col(l), { rot: j % 2 ? -0.12 : 0.12 }); }); }
      // the burst, and what was in it
      if (t >= B) {
        once('burst', () => { SND.blast(); buzz(60, 255); if (res.item) caseFx.card(box, res); });
        sparks(t, B, cx, cy, 140, 9, { sp: 1600, life: 0.9, col: col(R), w: 4 }); diamonds(t, B, cx, cy, 60, 3, [col(R), '#fff3c8', '#ffffff']);
        ring(t, B, cx, cy, '#ffffff', { r1: 1000, dur: 0.6, w0: 60 });
        const t1 = B + 0.15; glow(cx, cy, 520, col(R), 0.55 * (1 - 0.5 * seg(t, t1, t1 + 1.5)));
        if (!res.item) {
          // coins / diamonds: the pile's picture swelling in, the number counted up
          const k = back(seg(t, t1, t1 + 0.45)), dia = !res.coin && res.dia, img = dia ? diaImg : coinImg, n = dia ? res.dia : res.coin;
          if (img.complete && img.naturalWidth) { const z = 150 * k; g.drawImage(img, cx - z / 2, cy - z / 2 - 10, z, z); }
          text('+' + K.count(t, t1 + 0.2, 0.6, 0, n).toLocaleString('ko-KR'), cx, cy + 120, 56, dia ? '#bfe6ff' : '#ffd56a', { glow: dia ? '#6cc7ff' : '#ffb52e', gb: 20, stroke: 8 });
          if (res.coin && res.dia) text(`+ 다이아 ${res.dia}`, cx, cy + 175, 24, '#bfe6ff', { glow: '#6cc7ff', stroke: 5 });
          if (!dia) caseFx.rain(g, K, t, t1 + 0.2, coinImg, W, H);
        }
        stamp(t, t1 + 0.35, rarName(R), cx, cy - 230, 76, col(R), { plate: true });
        once('reveal', () => setTimeout(() => { if (!gone) { SND.reveal(); SND.thud(); } }, 500));
        if (t > B + 1.6) { hint.hidden = false; hint.textContent = '탭하면 닫혀요'; }
      }
      g.restore();
      if (t >= B && t < B + 0.16) { g.fillStyle = `rgba(255,255,255,${0.8 * (1 - (t - B) / 0.16) ** 2})`; g.fillRect(0, 0, W, H); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
  },
  // an item's card: the shelf's own picture, in its rarity's frame, spun in from deep
  card(box, res) {
    const sh = SHELVES[res.item.kind], q = sh && sh.list().find(x => x.id === res.item.id); if (!q) return;
    const pic = res.item.kind === 'cue' ? el('img', { class: 'cue', src: `ui/cue-${q.id}.webp`, alt: '' }) : sh.pic(q);
    const c = el('div', { class: 'cx-card ' + rcls(q.rarity || 0) }, [el('div', { class: 'pic' }, pic), el('b', { text: q.name }), el('small', { text: sh.name + ' · 새로 얻음' })]);
    box.appendChild(c);
    c.animate([{ transform: 'translate(-50%,-50%) scale(.15) rotateY(900deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.12) rotateY(0)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: 700, delay: 150, easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'backwards' });
  },
  ball(g, K, x, y, r, col, o = {}) {
    g.save(); g.translate(x, y); if (o.glow) K.glow(0, 0, r * 3, col, o.glow);
    const q = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    if (o.dark) { q.addColorStop(0, '#5a5f6a'); q.addColorStop(0.5, '#2a2e36'); q.addColorStop(1, '#0d0f13'); } else { q.addColorStop(0, K.mix(col, '#ffffff', 0.55)); q.addColorStop(0.5, col); q.addColorStop(1, K.mix(col, '#000000', 0.45)); }
    g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    if (!o.dark && !o.cue) { g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, r * 0.42, 0, 7); g.fill(); K.text('★', 0, 1, r * 0.45, K.mix(col, '#000', 0.2)); }
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(-r * 0.35, -r * 0.45, r * 0.25, r * 0.15, -0.5, 0, 7); g.fill();
    if (o.lit) { g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(255,255,255,${o.lit})`; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); }
    g.restore();
  },
  rain(g, K, t, t0, img, W, H) {
    const dt = t - t0; if (dt < 0 || !img.complete || !img.naturalWidth) return; const R = K.rng(71);
    for (let i = 0; i < 36; i++) { const x = R() * W, d0 = R() * 0.6, sp = 500 + R() * 400, sz = 22 + R() * 18, s2 = (R() - 0.5) * 8, d = dt - d0; if (d < 0) continue; const y = -40 + sp * d + 300 * d * d; if (y > H + 40) continue; g.save(); g.translate(x, y); g.scale(Math.cos(d * s2), 1); g.drawImage(img, -sz / 2, -sz / 2, sz, sz); g.restore(); }
  },
};
