/* ================= CUELEAGUE: the moment a ranked opponent is found =================
   As a league's broadcast opens (owner 11-09: "분데스리가처럼"): a wall of the league's mark - columns of it, blue and pale
   in turn - comes over the screen, each column from above or below, and runs on. (Ranked and invited games, and - owner
   11-21 - 컴퓨터 대전 and 친구와 플레이 here: local().) Owner 11-21: it no longer draws in to one
   mark - the columns go on and off the screen as they came, uncovering the game behind them, set up while the screen was
   covered: the table alone (no score bar, no keys - 50-outro.js tableAlone), softly blurred. Over it the two players' cards
   (선수증, 37-desk-menu.js playerCard - their faces and titles, what they have on) slide in from the sides face to face, VS
   between them; the blur lifts, slowly at first and then faster, the cards slide away, and the controls come up. Until
   then nobody plays and no clock runs (hold - 90-loop.js). About four seconds; taps wait under it. */
const vsIntro = {
  on: false, hold: false, box: null, raf: 0, timers: [],
  // r: the room the lobby found (ranked.found); play(): the game set up and shown (ranked.play)
  start(r, play) { vsIntro.run(() => vsIntro.cards(ranked.on), r.mode, play); },
  // a game here (owner 11-21: 컴퓨터 대전 and 친구와 플레이 open the same way - and so it can be tried without the lobby):
  // this player and the computer as picked, or the friend at the same device
  local(play) {
    const mode = prefs.mode, mine = vsIntro.me(famDama(mode));
    let theirs;
    if (prefs.vsAI) {
      const b = botNow(), pick = (list, plain, k) => { let h = 2166136261; for (const ch of b.id + k) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; const q = list.filter(x => x.id !== plain && !x.need); return q[h % q.length].id; };
      theirs = { name: b.name, dama: b.rating, bg: pick(CARD_BGS, 'tier', 'bg'), title: pick(TITLES, 'none', 't'), ...vsIntro.gearOf(null) };
    } else theirs = { name: oppName(), dama: ECONOMY.DAMA_START, rate: '-', bg: 'tier', title: 'none', ...vsIntro.gearOf(null) };
    vsIntro.run(() => vsIntro.layer([mine, theirs], mode), mode, play);
  },
  run(cards, mode, play) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return play();
    vsIntro.stop(); vsIntro.on = true;
    const W = innerWidth, H = innerHeight, n = W > H ? 5 : 3, cw = W / n;
    const wall = el('div', { class: 'wall' }, Array.from({ length: n }, (_, i) => el('div', { class: 'col ' + (i % 2 ? 'pale' : 'blue'), style: `left:${(i * cw).toFixed(1)}px;width:${Math.ceil(cw) + 1}px;--d:${i * 45}ms;--from:${i % 2 ? '100%' : '-100%'};--to:${i % 2 ? '-100%' : '100%'}` },
      el('i', { class: 'strip', style: `--w:${(cw * 0.66).toFixed(1)}px` }))));
    const box = vsIntro.box = el('div', { id: 'league', 'aria-hidden': 'true' }, [wall]);
    document.body.appendChild(box);
    const later = (ms, fn) => vsIntro.timers.push(setTimeout(fn, ms));
    // covered (the last column in): the game set up underneath, the table alone and blurred
    later(560 + n * 45, () => {
      vsIntro.hold = true; tableAlone(true); app.classList.add('vsblur'); vsIntro.blur(1);
      play();
      const layer = cards(); if (layer) { box.appendChild(layer); if (layer.classList.contains('glass')) glass3d.opening(layer, box); }
      // (it opens only after the game's first frames have been drawn under the wall - the table's pictures and shaders made
      // then, the slowest frames of all (owner 11-21: the cards stuttered as they came in) - so nothing in the open waits)
      let k = 0; const open = () => {
        if (!vsIntro.on) return; if (++k < 3) { vsIntro.raf = requestAnimationFrame(open); return; }
        SND.good(); box.classList.add('open');
        // the blur: lifting over 2.6 s, slowly and then faster (1 - p²). Laid on as a blurred picture of the table over it,
        // faded out by the compositor (owner 11-21, the opening stuttered: the full-screen blur filter, its radius changed
        // every frame, was blurred again every frame); where the table can't be read, the filter as before
        const T = 2600, hz = vsIntro.haze();
        if (hz) { vsIntro.blur(0); hz.animate(Array.from({ length: 11 }, (_, i) => ({ opacity: 1 - (i / 10) ** 2 })), { duration: T, fill: 'forwards' }); }
        else { const t0 = performance.now(), tick = () => { const p = Math.min(1, (performance.now() - t0) / T); vsIntro.blur(1 - p * p); if (p < 1 && vsIntro.on) vsIntro.raf = requestAnimationFrame(tick); };
          vsIntro.raf = requestAnimationFrame(tick); }
        // (a player on a ranked run of wins: as the cards come to rest, the case goes up in the run's flame - '몇 연승 중'
        // under it - and the cards wait a little longer for it to be read: owner 12-05)
        const fire = [...box.querySelectorAll('.vs-card[data-fire]')], more = fire.length ? 700 : 0;
        if (fire.length) later(1250, () => vsIntro.flare(box, fire));
        later(2350 + more, () => box.classList.add('away'));
        later(2750 + more, () => vsIntro.stop(true));
      };
      vsIntro.raf = requestAnimationFrame(open);
    });
  },
  /* the run's flame round each such card (owner 12-05: '애니메이션처럼, 모션그래픽처럼'): flat cartoon flames - each tongue
     three solid layers (the run's colour, a lighter one, a pale heart), hard-edged, no blur - standing all round the case
     behind the card, leaping up taller than they stay ('화르륵'), licking and swaying, a few flat sparks flying off, then
     sinking back into the rim and gone; 'n연승 중' under it */
  flare(box, cards) {
    const COL = { 2: ['#ff3b2f', '#ff8a2a', '#ffe08a'], 3: ['#ff9d00', '#ffc93c', '#fff6c8'], 4: ['#12b89a', '#4fe3c4', '#d8fff4'], 5: ['#7c3aed', '#b07bff', '#f0e2ff'] };
    SND.fx('fx-fire', 0.55); buzz(25, 140);
    for (const vc of cards) {
      const n = +vc.dataset.fire, [c0, c1, c2] = COL[Math.min(5, n)], r = (vc.querySelector('.g3') || vc).getBoundingClientRect(), pad = 110;
      const W = Math.round(r.width + pad * 2), H = Math.round(r.height + pad * 2), dpr = Math.min(2, devicePixelRatio || 1);
      // (behind the cards - the flames burn round the case, never over the card itself)
      const cv = el('canvas', { class: 'vs-flame', 'aria-hidden': 'true', style: `left:${(r.left - pad).toFixed(1)}px;top:${(r.top - pad).toFixed(1)}px;width:${W}px;height:${H}px` });
      cv.width = W * dpr; cv.height = H * dpr; const lay = box.querySelector('.vs'); if (lay) box.insertBefore(cv, lay); else box.appendChild(cv);
      const g = cv.getContext('2d'); g.scale(dpr, dpr);
      const x0 = pad, y0 = pad, x1 = pad + r.width, y1 = pad + r.height, t0 = performance.now();
      // the tongues, set round the rim: where, which way they lean (out, and up - fire rises), how big, their own beat
      const T = [], put = (x, y, ox, oy, k) => { const ux = ox * 0.55, uy = oy * 0.55 - 1, L = Math.hypot(ux, uy); T.push({ x, y, dx: ux / L, dy: uy / L, w: 24 + Math.random() * 12, h: k * (0.7 + Math.random() * 0.5), ph: Math.random() * 6.3, f: 7 + Math.random() * 5 }); };
      const gap = 26;
      for (let x = x0 + 8; x <= x1 - 8; x += gap) { put(x, y0 + 4, 0, -1, 74); put(x, y1 - 4, 0, 1, 26); }
      for (let y = y0 + 10; y <= y1 - 10; y += gap) { const up = 1 - (y - y0) / (y1 - y0); put(x0 + 4, y, -1, 0, 30 + 34 * up); put(x1 - 4, y, 1, 0, 30 + 34 * up); }
      T.sort((a, b) => b.y - a.y);   // (the lower ones drawn first: the upper ones lap over them)
      const sparks = [];
      // the swell: up past full in a rush, settled, held, sunk back (0..1.2)
      const swell = t => t < 0.06 ? 0 : t < 0.3 ? easeOut((t - 0.06) / 0.24, 3) * 1.25 : t < 0.5 ? 1.25 - 0.25 * easeOut((t - 0.3) / 0.2, 2) : t < 1.05 ? 1 : t < 1.55 ? 1 - Math.pow((t - 1.05) / 0.5, 1.6) : 0;
      const tongue = (q, s, t, col, k) => {
        // a teardrop leaning along (dx, dy): wide at the base, its tip swaying side to side
        const h = q.h * s * k * (0.86 + 0.14 * Math.sin(t * q.f + q.ph)), w = q.w * k * (0.55 + 0.45 * Math.min(1, s)), px = -q.dy, py = q.dx;
        if (h < 2) return;
        const sw = Math.sin(t * q.f * 0.7 + q.ph * 2) * h * 0.22, tx = q.x + q.dx * h + px * sw, ty = q.y + q.dy * h + py * sw;
        const bl = [q.x - px * w / 2, q.y - py * w / 2], br = [q.x + px * w / 2, q.y + py * w / 2];
        g.fillStyle = col; g.beginPath(); g.moveTo(bl[0], bl[1]);
        g.bezierCurveTo(bl[0] + q.dx * h * 0.45 - px * w * 0.25, bl[1] + q.dy * h * 0.45 - py * w * 0.25, tx - px * w * 0.12 - q.dx * h * 0.25, ty - py * w * 0.12 - q.dy * h * 0.25, tx, ty);
        g.bezierCurveTo(tx + px * w * 0.12 - q.dx * h * 0.25, ty + py * w * 0.12 - q.dy * h * 0.25, br[0] + q.dx * h * 0.45 + px * w * 0.25, br[1] + q.dy * h * 0.45 + py * w * 0.25, br[0], br[1]);
        g.arc(q.x, q.y, w / 2, Math.atan2(br[1] - q.y, br[0] - q.x), Math.atan2(bl[1] - q.y, bl[0] - q.x)); g.fill();
      };
      const tick = () => {
        if (!cv.isConnected) return;
        const t = (performance.now() - t0) / 1000, s = swell(t);
        g.clearRect(0, 0, W, H);
        if (s > 0) {
          // the rim itself burning: a band of the colour round the case, then the three layers of tongues
          g.lineJoin = 'round'; g.strokeStyle = c0; g.lineWidth = 16 * Math.min(1, s); g.strokeRect(x0, y0, x1 - x0, y1 - y0);
          for (const [col, k] of [[c0, 1], [c1, 0.68], [c2, 0.38]]) for (const q of T) tongue(q, s, t, col, k);
          g.strokeStyle = c1; g.lineWidth = 6 * Math.min(1, s); g.strokeRect(x0, y0, x1 - x0, y1 - y0);
        }
        // flat sparks: small diamonds flung up off the top in the rush, spinning, shrinking
        if (t > 0.1 && t < 1.1 && Math.random() < 0.55) sparks.push({ x: x0 + Math.random() * (x1 - x0), y: y0 - 20, vx: (Math.random() - 0.5) * 80, vy: -(160 + Math.random() * 220), a: 0, l: 0.5 + Math.random() * 0.4, sz: 4 + Math.random() * 5, rot: Math.random() * 3 });
        for (let i = sparks.length - 1; i >= 0; i--) {
          const p = sparks[i]; p.a += 1 / 60; if (p.a > p.l) { sparks.splice(i, 1); continue; }
          p.x += p.vx / 60; p.y += p.vy / 60; p.vy += 140 / 60; const z = p.sz * (1 - p.a / p.l);
          g.save(); g.translate(p.x, p.y); g.rotate(p.rot + p.a * 8); g.fillStyle = p.a < p.l * 0.4 ? c2 : c1; g.fillRect(-z / 2, -z / 2, z, z); g.restore();
        }
        if (t < 2.2) requestAnimationFrame(tick); else cv.remove();
      };
      requestAnimationFrame(tick);
      const tag = el('div', { class: 'vs-run', style: `left:${(r.left + r.width / 2).toFixed(1)}px;top:${(r.bottom + 14).toFixed(1)}px;--fc:${c0}` }, [fireTag(n), el('b', { text: `${n}연승 중` })]);
      box.appendChild(tag);
      tag.animate([{ opacity: 0, transform: 'translate(-50%,10px) scale(.8)' }, { opacity: 1, transform: 'translate(-50%,0) scale(1.08)', offset: 0.6 }, { opacity: 1, transform: 'translate(-50%,0) scale(1)' }], { duration: 420, delay: 380, easing: 'cubic-bezier(.2,1.4,.4,1)', fill: 'backwards' });
    }
  },
  // the table under the opening, blurred and dimmed as the filter makes it, as a small picture over the live one (null: the
  // 3D's picture could not be read - it is read in the frame it was drawn in, after the game's own frame)
  haze() {
    const gl = $('#gl'), r = gl.getBoundingClientRect(); if (!r.width || !gl.width) return null;
    const c = el('canvas', { id: 'vsHaze', 'aria-hidden': 'true' }); c.width = Math.max(2, Math.round(r.width / 8)); c.height = Math.max(2, Math.round(r.height / 8));
    const x = c.getContext('2d', { willReadFrequently: false }); x.filter = 'blur(1.75px) brightness(0.82)'; x.drawImage(gl, 0, 0, c.width, c.height);
    const d = x.getImageData(c.width >> 1, c.height >> 1, 1, 1).data; if (d[0] + d[1] + d[2] === 0) return null;
    Object.assign(c.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    gl.after(c); return c;
  },
  blur(k) { $('#gl').style.filter = k > 0.01 ? `blur(${(14 * k).toFixed(2)}px) brightness(${(1 - 0.18 * k).toFixed(3)})` : ''; },
  // what a card shows of the gear: the cue's and the ball set's names (none: the plain ones)
  gearOf(g) { return { cue: (CUES.find(c => c.id === (g && g.cue)) || CUES[0]).name, ball: (BALLSKINS.find(b => b.id === (g && g.ball)) || BALLSKINS[0]).name }; },
  me(dama) { return { name: prefs.names[0], dama, bg: prefs.card.bg, title: prefs.card.title, ...vsIntro.gearOf(ranked.gear()) }; },
  // a ranked (or invited) game's two cards: this player's on the left, the other's on the right, as their places at the score bar
  cards(o) {
    if (!o) return null;
    // (12-04: each card shows the family its player chose to show - gear.shown, the server's - and the ranked streak's flame;
    // the rating beside it is the game's own)
    const g = o.opp.gear || {}, theirs = { name: o.opp.name, dama: typeof g.shown === 'number' ? g.shown : typeof o.opp.dama === 'number' ? o.opp.dama : ECONOMY.DAMA_START, rate: o.opp.dama, fire: g.fire | 0, bg: g.card, title: g.title, ...vsIntro.gearOf(g) };
    const mine = Object.assign(vsIntro.me(myFam() ? myTier().dama : o.dama), { rate: o.dama, fire: net.me ? net.me.streak || 0 : 0 });
    return vsIntro.layer(o.seat === 1 ? [theirs, mine] : [mine, theirs], o.mode);
  },
  // the cards face to face, VS and the game between them; p: { name, dama, rate? (shown for the rating), bg, title, cue, ball }
  layer(seats, mode) {
    // (each card in its glass case, swinging in about its slot - 37-desk-menu.js glassCase, 38-glass3d.js, 79-league.css)
    const card = (p, side) => { const c = playerCard({ dama: p.dama, fire: p.fire, name: p.name, sub: '', bg: p.bg, title: p.title, bar: false, stats: [['레이팅', p.rate || p.dama], ['큐', p.cue], ['공', p.ball]] });
      c.classList.add('mn-live'); return el('div', { class: 'vs-card ' + side, 'data-fire': p.fire >= 2 ? String(p.fire) : null }, glassCase(c, 266, side === 'r' ? 'l' : 'r')); };
    const k = Math.max(0.42, Math.min(1, innerHeight * 0.78 / 560, innerWidth * 0.3 / 244));
    const layer = el('div', { class: 'vs glass', style: `--u:${(k * 0.86).toFixed(3)}` }, [card(seats[0], 'l'), el('div', { class: 'vs-mid' }, [el('b', { text: 'VS' }), el('small', { text: MODE_KO[mode] || '' })]), card(seats[1], 'r')]);
    requestAnimationFrame(() => fxBake(layer));
    return layer;
  },
  // done (or left for home): the blur, the hold and the cover gone, the controls back; the game's own first word
  stop(done) {
    for (const t of vsIntro.timers) clearTimeout(t); vsIntro.timers = []; cancelAnimationFrame(vsIntro.raf);
    const was = vsIntro.on; vsIntro.on = false; vsIntro.hold = false;
    if (vsIntro.box) { const b = vsIntro.box; vsIntro.box = null; b.classList.add('out'); setTimeout(() => b.remove(), 400); }
    app.classList.remove('vsblur'); vsIntro.blur(0); const hz = $('#vsHaze'); if (hz) hz.remove();
    if (was) tableAlone(false);
    // (the rule's reminder the game said at its start was under the cover: said again - 4구 says its own after rolling out)
    if (done && flow === match && st.screen === 'play' && game.modeId !== 'four' && !game.over) { const t = game.mode.intro(game); if (t) toast(t, '', 2600); }
    // (and the bot's hello, if it came under the cover - 50-match.js hello)
    if (match.helloLate) { match.helloLate = false; if (done && flow === match && st.screen === 'play' && !game.over) match.hello(0.5); }
  },
};
