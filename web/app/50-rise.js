/* ================= a ranked game's rating, before the receipt (owner 11-22 원형 게이지; 12-04 시안 A: the ring is a division) =================
   After 승리 / 패배 and before the receipt (50-receipt.js): the tier's ball in the middle of a ring that is the way through
   this division (티어 단계 III · II · I - economy.js divisionOf; owner 12-04: on a ring the whole tier long, +7 was 2% of it
   and nothing was seen), the division's name over it ('골드 II'), the three divisions as pips under it, the change big
   beside the rating counted from what it was to what it is.
   The ring as a game's health bar shows a change (owner 11-22): a gain is shown first as a pale segment from the old place
   to the new, then the gold fill runs up into it; a loss drops the fill at once and leaves the lost part in red, which
   drains away. A gain into the next division fills this one, bursts - light, paper bits, the name stamped anew ('골드 III
   → 골드 II'), the first time '+500 단계 첫 도달' (economy.js DIV_PRIZE; this device's record of divisions seen, prefs.divSeen)
   - and runs on in the new one; a loss out of one shows the one below, the red coming down from the top. Near the next
   tier (division I, from 70% of it) the ball is painted over in the next tier's ball from below. Then the coins (경제 v5:
   o.pay - the room's steps, economy.js rankedCoins): 승리 기본 → 티어 → 연승 불꽃 → 경기 보너스 (12-05, the jackpot's place), counted up line by line, a bonus
   raining coins, all of it flying into the purse. A tap skips to the end and goes on. rise.run(o, done): o = { from, to,
   coins, pay? }; done() shows the receipt. */
/* 경기 보너스 on the receipt (owner 12-05: light, as the jackpot's line was - each its name, its small mark and colour,
   style/51-outro.css .bn): the 도전과제 it leads to, as far as this game takes it ('도전과제 7/10'; none once met) */
function bonusGoal(id) {
  const n = id === 'flash2' || id === 'flash3' ? 'b:show' : id === 'comeback' ? 'comeback' : id === 'strike' || id === 'shutout' ? (id === 'strike' ? 'b:strike' : 'shutout') : 'b:' + id;
  const a = ACHIEVEMENTS.find(q => q.n === n), c = net.me && net.me.counts ? net.me.counts[n] || 0 : null;
  if (!a || c == null || c >= a.need) return null;
  return `도전과제 ${Math.min(a.need, c + 1)}/${a.need}`;
}
// a short buzz on a phone (APK: android.permission.VIBRATE) at a reward's moments - off with prefs.vib false
const buzz = (ms, amp = 160) => { try { if (prefs.vib === false) return; const A = window.CueAndroid; if (A && A.buzz) A.buzz(ms, amp); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* (none here) */ } };
const rise = {
  box: null, raf: 0, t: 0, done: null, end: 3.4,
  run(o, done) {
    rise.stop(); rise.done = done;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || o.from == null || o.to == null) return done();
    const A = tierAt(o.from), B = tierAt(o.to), gain = o.to >= o.from, u = receipt.scale();
    const ring = el('canvas', { class: 'rs-ring' }), num = el('b', { class: 'rs-num' }), dv = el('span', { class: 'rs-dv' + (gain ? ' up' : ' down'), text: `${gain ? '+' : '−'}${Math.abs(o.to - o.from)}` });
    const name = el('div', { class: 'rs-tier' }), pips = el('div', { class: 'rs-pips' }, [0, 1, 2].map(k => el('i', { text: DIV_NAMES[k] })));
    const left = el('div', { class: 'rs-next' }), purse = el('div', { class: 'rs-purse' }, [el('i'), el('b', { text: '+0' })]);
    const pay = o.pay && o.pay.total ? o.pay : null, lines = el('div', { class: 'rs-pay' });
    const box = rise.box = el('div', { id: 'rise', style: `--u:${u.toFixed(3)}` }, [el('i', { class: 'shade' }), el('i', { class: 'rs-rays' }), el('div', { class: 'rs-bits' }),
      el('div', { class: 'rs-mid' }, [name, el('div', { class: 'rs-ringbox' }, [ring, dv]), el('div', { class: 'rs-val' }, num), pips, left]),
      pay ? lines : null, o.coins ? purse : null, el('small', { class: 'rs-tap', text: '탭하면 넘어가요' })]);
    // (a tap anywhere: the first straight to where it all ends up - every line down, the sum - quietly; the next goes on.
    // owner 12-05)
    box.addEventListener('pointerdown', e => { e.preventDefault(); if (!rise.skipped && rise.t < rise.settle) { rise.skipped = true; rise.t = rise.settle; } else rise.t = Math.max(rise.t, rise.end - 0.1); });
    document.body.appendChild(box);
    const S = Math.round(250 * u), dpr = Math.min(2, devicePixelRatio || 1); ring.width = ring.height = Math.round(S * dpr); ring.style.width = ring.style.height = S + 'px';
    const g = ring.getContext('2d'); g.scale(dpr, dpr);
    const img = id => { const i = new Image(); i.src = `ui/tier-ball-${id}.webp`; return i; };
    const balls = { [A.id]: img(A.id), [B.id]: img(B.id) }; for (const T of [A, B]) if (T.i < TIERS.length - 1) balls[TIERS[T.i + 1][0]] = img(TIERS[T.i + 1][0]);
    // (the first time this division is reached: told - this device's record of the divisions seen, begun from where it is now)
    if (!Array.isArray(prefs.divSeen)) { prefs.divSeen = []; for (const T of [A]) for (let d = 0; d <= (T.d == null ? 2 : T.d); d++) for (let t = 0; t <= T.i; t++) prefs.divSeen.push(`${t}:${d}`); }
    const first = gain && B.d != null && (B.i > A.i || B.d !== A.d) && !prefs.divSeen.includes(`${B.i}:${B.d}`);
    if (first) { prefs.divSeen.push(`${B.i}:${B.d}`); savePrefs(); }
    // the coins' lines (경제 v5), each in turn after the ring
    const steps = !pay ? [] : [['승리 기본', pay.base], [`${A.name} ×${(ECONOMY.TIER_MULT[A.i] || 1).toFixed(1)}`, pay.tier], pay.streak ? [`${Math.round(pay.sb * 100)}% 연승`, pay.streak, 'fire'] : null, pay.jm > 1 ? [`대박 ×${pay.jm}!`, pay.jack, 'jack'] : null, ...(pay.bonus || []).map(x => [`${BONUS_NAMES[x.id] || x.id} +${x.pct}%`, x.coins, 'bn b-' + x.id, bonusGoal(x.id)])].filter(q => q && (q[1] || q[2]));
    if (!pay && !gain) steps.length = 0;
    /* (12-05 - owner: '연출이 아쉽다, 쾌감이 없어'; Balatro's way, in our tone: each line set down a step up the scale; the
       sum under them rolling up as they come; a bonus slammed down - the bigger, the harder the shake (it says how big
       before the number does), the big ones (+20% and more) a stop, a flash and the rain; then the sum boomed down and
       into the purse) */
    const ringEnd = rise.at(o, 0).up ? 2.5 : 1.9, payAt = ringEnd + 0.2, bigOf = q => q && q[2] && q[2].startsWith('bn') && (pay.bonus.find(x => 'bn b-' + x.id === q[2]) || {}).pct >= 20;
    const at = []; { let x = payAt; for (const q of steps) { at.push(x); x += q[2] && q[2].startsWith('bn') ? (bigOf(q) ? 0.85 : 0.55) : 0.32; } at.push(x); }
    const totAt = at[steps.length] + 0.1, flyAt0 = totAt + 0.55;
    rise.settle = pay ? flyAt0 : ringEnd; rise.skipped = false;
    rise.end = (pay ? flyAt0 + 1.3 : ringEnd + 1.5);
    // (12-05 - owner: '레이팅 올라가는 것도 연출 강화': the +n stamped with a knock; the count ticking up a glide under it,
    // sparks off the ring's head as it runs; the number popped as it lands; a division reached - the ring held full a
    // moment, then the flash, the shake, the buzz, a fanfare; a loss - the number shaken no, two notes falling)
    const sp = []; let held = 0, dvAt = 0, fillAt = 0, landAt = 0, lastShown = o.from, tickT = 0;
    let t0 = performance.now(), coinsAt = 0, burstAt = 0, shownLines = 0, lastName = '', sum = null, target = 0, shownSum = 0, lastN = -1, tickAt = 0, nBonus = 0, summed = 0, lastF = t0;
    rise.t = 0;
    const frame = () => {
      if (!rise.box) return;
      const now = performance.now(), dtr = (now - t0) / 1000; t0 = now;
      // (the hit-stop: a division's ring held full for .14 s before it bursts)
      if (gain && rise.at(o, rise.t).up && !held && rise.t + dtr > 1.15 && !rise.skipped) { held = now + 140; rise.t = 1.149; }
      if (held && now < held) { /* (held) */ } else rise.t += dtr;
      const t = rise.t, z = rise.at(o, t), T = z.div;
      const quiet = rise.skipped;
      if (!dvAt && t > 0.42) { dvAt = 1; if (!quiet) { (gain ? SND.line : SND.count)(gain ? 2 : 0); } }
      if (gain && !fillAt && t > 0.55 && o.to > o.from) { fillAt = 1; if (!quiet) SND.fill(z.up ? 1.6 : 1.0); }
      if (z.shown !== lastShown) { lastShown = z.shown; if (!quiet && gain && now - tickT > 60) { tickT = now; SND.count(clamp01((z.shown - o.from) / Math.max(1, o.to - o.from))); } }
      if (!landAt && ((gain && z.shown === o.to && t > 0.6) || (!gain && t > 0.5))) { landAt = 1;
        if (!quiet) { if (gain) { num.animate([{ transform: 'scale(1.32)', color: '#fff6d0', textShadow: '0 0 24px rgba(255,210,90,.9)' }, { transform: 'scale(.96)', offset: 0.6 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,1.5,.4,1)' }); buzz(10, 70); }
          else { num.animate([{ transform: 'none' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(2px)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); SND.down(); } } }
      num.textContent = z.shown.toLocaleString('ko-KR'); left.textContent = z.left;
      if (lastName !== T.dname) { lastName = T.dname; name.textContent = T.dname; pips.querySelectorAll('i').forEach((p, k) => { p.className = T.d == null ? 'f' : k < T.d ? 'f' : k === T.d ? 'on' : ''; }); }
      name.style.color = TIER_TONE[T.id].flat;
      // the division reached: once, the burst - the light, the paper bits, the name stamped, the prize
      if (z.up && z.burst > 0 && !burstAt) {
        burstAt = 1; box.classList.add('burst'); rise.bits(box, TIER_TONE[B.id].flat);
        if (!rise.skipped) { SND.promote(); buzz(45, 255); const fl = box.appendChild(el('i', { class: 'rs-flash' })); fl.animate([{ opacity: 0.7 }, { opacity: 0 }], { duration: 500, fill: 'forwards' }).finished.then(() => fl.remove());
          box.animate([{ transform: 'none' }, { transform: 'translate(12px,-8px)' }, { transform: 'translate(-10px,6px)' }, { transform: 'translate(5px,-3px)' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' }); }
        name.replaceChildren(el('s', { text: A.dname + ' → ' }), el('b', { text: B.dname })); lastName = '';
        name.animate([{ transform: 'scale(1.6) rotate(-6deg)', opacity: 0 }, { transform: 'scale(.92) rotate(-3deg)', opacity: 1, offset: 0.6 }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,1.4,.4,1)' });
        if (first) { const ch = el('div', { class: 'rs-chunk' }, [el('i'), el('b', { text: '+' + ECONOMY.DIV_PRIZE }), el('small', { text: '단계 첫 도달' })]); box.appendChild(ch); }
      }
      if (z.up && z.burst > 0.6 && name.firstChild && name.firstChild.tagName === 'S') { name.textContent = B.dname; lastName = B.dname; }
      // the ring
      const c0 = TIER_TONE[T.id].flat, nx = T.i < TIERS.length - 1 ? TIER_TONE[TIERS[T.i + 1][0]].flat : c0;
      const R = S / 2, w = Math.max(8, S * 0.055), r = R - w / 2 - 2, a0 = -Math.PI / 2, arc = (f0, f1, style) => { if (f1 - f0 < 1e-4) return; g.strokeStyle = style; g.beginPath(); g.arc(R, R, r, a0 + f0 * Math.PI * 2, a0 + f1 * Math.PI * 2); g.stroke(); };
      g.clearRect(0, 0, S, S); g.lineWidth = w; g.lineCap = 'round';
      arc(0, 1, 'rgba(255,255,255,.13)');
      let fillStyle = c0;
      if (z.near) { const gr = g.createConicGradient ? g.createConicGradient(a0, R, R) : null; if (gr) { gr.addColorStop(0, c0); gr.addColorStop(0.6, c0); gr.addColorStop(1, nx); fillStyle = gr; } }
      if (z.ghost && z.gain) arc(z.fill, z.trail, `rgba(255,248,220,${0.55 + 0.25 * Math.sin(t * 9)})`);   // (the gain to come, pale and pulsing)
      if (z.ghost && !z.gain) arc(z.fill, z.trail, '#e5584f');                                            // (the loss, red, draining)
      arc(0, z.fill, fillStyle);
      if (z.fill > 0.01) { const a = a0 + z.fill * Math.PI * 2, hx = R + r * Math.cos(a), hy = R + r * Math.sin(a), moving = gain && t > 0.55 && z.fill < z.p1 - 1e-3;
        // (sparks thrown off the head while it runs, falling away behind it)
        if (moving && !rise.skipped) for (let k = 0; k < 4; k++) { const q = a + Math.PI / 2 + (Math.random() - 0.5) * 1.6, v = 40 + Math.random() * 90; sp.push({ x: hx, y: hy, vx: -Math.cos(q) * v, vy: -Math.sin(q) * v, l: 0.5 + Math.random() * 0.3, t: 0 }); }
        g.fillStyle = '#fff'; g.shadowColor = nx; g.shadowBlur = moving ? 24 : 14; g.beginPath(); g.arc(hx, hy, w * (moving ? 0.55 : 0.42), 0, 7); g.fill(); g.shadowBlur = 0; }
      for (let k = sp.length - 1; k >= 0; k--) { const q = sp[k]; q.t += dtr; if (q.t > q.l) { sp.splice(k, 1); continue; } q.x += q.vx * dtr; q.y += q.vy * dtr; q.vy += 60 * dtr;
        const f = 1 - q.t / q.l; g.globalAlpha = f; g.fillStyle = f > 0.5 ? '#fff6d0' : '#ffc84a'; g.shadowColor = '#ffb52e'; g.shadowBlur = 6; g.beginPath(); g.arc(q.x, q.y, 1.2 + 2.6 * f, 0, 7); g.fill(); g.shadowBlur = 0; }
      g.globalAlpha = 1;
      // the ball, and near the next tier its next ball rising over it from below, the edge rippling
      const ball = balls[T.id], nextBall = T.i < TIERS.length - 1 ? balls[TIERS[T.i + 1][0]] : null;
      const Bz = S * 0.66, bx = R - Bz / 2, by = R - Bz / 2, pop = z.up ? 1 + 0.12 * Math.sin(Math.PI * clamp01(z.burst * 2)) : 1;
      if (ball && ball.complete && ball.naturalWidth) g.drawImage(ball, R - Bz * pop / 2, R - Bz * pop / 2, Bz * pop, Bz * pop);
      if (z.paint > 0 && nextBall && nextBall.complete && nextBall.naturalWidth) {
        const level = by + Bz * (1 - (0.06 + 0.9 * z.paint)), amp = Bz * 0.035 * (1 - z.paint * 0.5);
        g.save(); g.beginPath(); g.moveTo(bx, by + Bz + 2);
        for (let x = 0; x <= Bz; x += 3) g.lineTo(bx + x, level + Math.sin(x / Bz * 9 + t * 3.1) * amp + Math.sin(x / Bz * 4 - t * 1.7) * amp * 0.6);
        g.lineTo(bx + Bz, by + Bz + 2); g.closePath(); g.clip(); g.drawImage(nextBall, bx, by, Bz, Bz); g.restore();
      }
      // the coins: their lines one by one (경제 v5), the sum under them, then all of it up into the purse
      if (pay) {
        if (t > payAt && !sum) { sum = el('div', { class: 'rs-line tot' }, [el('i'), el('b', { text: '0' })]); lines.appendChild(sum); }
        while (shownLines < steps.length && t > at[shownLines]) {
          const [k, v, cls, goal] = steps[shownLines++], row = el('div', { class: 'rs-line' + (cls ? ' ' + cls : '') }, [cls === 'fire' ? fireTag(Math.round(pay.sb / ECONOMY.STREAK_STEP) + ECONOMY.STREAK_FROM - 1) : null, cls && cls.startsWith('bn') ? el('i', { class: 'bi' }) : null, el('span', { text: k }), goal ? el('small', { class: 'bg', text: goal }) : null, el('b', { text: (v >= 0 ? '+' : '') + v.toLocaleString('ko-KR') })]);
          lines.insertBefore(row, sum); target += v || 0;
          const bn = cls && cls.startsWith('bn'), big = bn && bigOf(steps[shownLines - 1]), quiet = rise.skipped;
          if (!quiet) {
            if (bn) {
              // slammed down: in big, the shake as big as the bonus, the bell a step higher each time
              const pct = (pay.bonus.find(x => 'bn b-' + x.id === cls) || {}).pct || 10, m = Math.min(12, 2 + pct / 5);
              row.animate([{ transform: 'scale(1.45)', opacity: 0, filter: 'brightness(2)' }, { transform: 'scale(.94)', opacity: 1, offset: 0.55 }, { transform: 'none', filter: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,1.3,.4,1)' });
              box.animate([{ transform: 'none' }, { transform: `translate(${m}px,${-m * 0.6}px)` }, { transform: `translate(${-m * 0.8}px,${m * 0.5}px)` }, { transform: `translate(${m * 0.4}px,${-m * 0.2}px)` }, { transform: 'none' }], { duration: 260 + m * 12, easing: 'ease-out' });
              SND.bonus(nBonus++, big); buzz(big ? 40 : 14, big ? 255 : 90);
              if (big) { const fl = box.appendChild(el('i', { class: 'rs-flash' })); fl.animate([{ opacity: 0.55 }, { opacity: 0 }], { duration: 380, fill: 'forwards' }).finished.then(() => fl.remove()); }
              if (!box.classList.contains('jack')) { box.classList.add('jack'); rise.rain(box, big ? 26 : 12); }
              else if (big) rise.rain(box, 14);
            } else { row.animate([{ transform: 'translateX(24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,1,.4,1)' }); SND.line(shownLines - 1); }
            if (cls === 'jack') { box.classList.add('jack'); rise.rain(box); SND.good(); }
            sum.animate([{ transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 200 });
          }
        }
        // the sum rolling up to what the lines say so far (a light tick now and then), set down with a boom at the end
        if (sum) {
          if (rise.skipped) shownSum = target; else shownSum += (target - shownSum) * Math.min(1, 9 * (now - lastF) / 1000) + Math.sign(target - shownSum) * 0.5;
          if (Math.abs(target - shownSum) < 1) shownSum = target;
          const n = Math.round(shownSum); if (n !== lastN) { if (!rise.skipped && now - tickAt > 55) { tickAt = now; SND.count(n / Math.max(1, pay.total)); } lastN = n; sum.querySelector('b').textContent = n.toLocaleString('ko-KR'); }
          if (t > totAt && !summed) { summed = 1; shownSum = target = pay.total; sum.querySelector('b').textContent = pay.total.toLocaleString('ko-KR'); sum.classList.add('set');
            if (!rise.skipped) { SND.total(); buzz(28, 200); sum.animate([{ transform: 'scale(1.5)', filter: 'brightness(1.8)' }, { transform: 'scale(.96)', offset: 0.6 }, { transform: 'none', filter: 'none' }], { duration: 460, easing: 'cubic-bezier(.2,1.4,.4,1)' }); } }
        }
      }
      lastF = now;
      const flyAt = pay ? flyAt0 : ringEnd;
      if (o.coins && t > flyAt && !coinsAt) { coinsAt = 1; purse.classList.add('on'); rise.coins(box, pay ? lines : ring, purse, o.coins); }
      if (t > rise.end) return rise.finish();
      rise.raf = requestAnimationFrame(frame);
    };
    rise.raf = requestAnimationFrame(frame);

  },
  // paper bits bursting from the ring (a division reached)
  bits(box, c) {
    const host = box.querySelector('.rs-bits'), cs = [c, '#fff3c4', '#ffd25e', '#ffffff', '#e8a93a'];
    for (let i = 0; i < 46; i++) {
      const b = el('i', { style: `background:${cs[i % cs.length]}` }); host.appendChild(b);
      const a = Math.random() * Math.PI * 2, d = 140 + Math.random() * 320;
      b.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d * 0.7 + 120}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }],
        { duration: 1300 + Math.random() * 700, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'forwards' });
    }
  },
  // coins raining (a bonus; n: how many)
  rain(box, n = 34) {
    for (let i = 0; i < n; i++) {
      const c = el('i', { class: 'rs-coin rain', style: `left:${(Math.random() * 100).toFixed(1)}vw` }); box.appendChild(c);
      c.animate([{ transform: `translateY(-10vh) rotate(${Math.random() * 90}deg)` }, { transform: `translateY(110vh) rotate(${360 + Math.random() * 360}deg)` }], { duration: 1200 + Math.random() * 900, delay: Math.random() * 500, easing: 'cubic-bezier(.4,0,1,1)', fill: 'both' });
    }
  },
  /* Where the gauge is at t seconds in, for o = { from, to } (numbers only - checked in test/browser/result.js): div - the
     division the ring is (tierAt's); p0, p1 - the old and new rating as parts of it; ghost - the change shown (from .3 s);
     fill - the gold, trail - the far end of the pale gain to come or of the red loss draining; shown - the number counted
     so far; up - a gain into the next division (or tier): the ring fills .55-1.15 s, bursts from 1.15 s (burst 0..1), and
     the new one fills 1.6-2.3 s; down - a loss out of it: the one below, the red from the top; near - 70% of the way
     through division I, paint - how far the next tier's ball has risen (0..1); left - the words under it. */
  at(o, t) {
    const A = tierAt(o.from), B = tierAt(o.to), gain = o.to >= o.from, same = A.i === B.i && A.d === B.d;
    const part = (T, v) => T.dhi == null ? 1 : clamp01((v - T.dlo) / (T.dhi - T.dlo));
    const up = gain && !same, down = !gain && !same, ghost = t > 0.3;
    let div = A, p0 = part(A, o.from), p1 = part(A, o.to), fill, trail, burst = 0, shown;
    if (up) {
      burst = clamp01((t - 1.15) / 0.9);
      if (t < 1.15) { p1 = 1; const r1 = easeOut((t - 0.55) / 0.6); fill = p0 + (1 - p0) * r1; trail = 1; }
      else { div = B; p0 = 0; p1 = part(B, o.to); fill = p1 * easeOut((t - 1.6) / 0.7); trail = p1; }
      shown = Math.round(o.from + (o.to - o.from) * easeOut((t - 0.55) / 1.75));
    } else if (gain) { const run = easeOut((t - 0.55) / 1.0); fill = p0 + (p1 - p0) * run; trail = p1; shown = Math.round(o.from + (o.to - o.from) * run); }
    else {
      const run = easeOut((t - 0.95) / 0.8);
      if (down) { div = B; p0 = 1; p1 = part(B, o.to); }
      fill = p1; trail = p0 + (p1 - p0) * run; shown = ghost ? o.to : o.from;
    }
    const near = div.d === 2 && div.hi != null && Math.max(fill, up && div === A ? p0 : 0) >= 0.7, paint = near ? clamp01((fill - 0.7) / 0.3) : 0;
    const left = div.dnext ? `${div.dnext}까지 ${Math.max(0, div.dhi - Math.max(shown, div.dlo))}` : '최고 등급';
    return { div, p0, p1, gain, ghost, fill, trail, shown, up, down, burst, near, paint, left };
  },
  // the coins flying (B, owner 11-21): a few coin pictures from the ball up to the purse, its number counting up
  coins(box, from, purse, n) {
    const a = from.getBoundingClientRect(), b = purse.getBoundingClientRect(), k = Math.min(10, Math.max(4, Math.round(n / 10))), out = purse.querySelector('b');
    for (let i = 0; i < k; i++) {
      const c = el('i', { class: 'rs-coin' }); box.appendChild(c);
      const sx = a.left + a.width / 2 + (Math.random() - 0.5) * a.width * 0.4, sy = a.top + a.height / 2 + (Math.random() - 0.5) * a.height * 0.3;
      const ex = b.left + 14, ey = b.top + b.height / 2, mx = (sx + ex) / 2 + (Math.random() - 0.5) * 160, my = Math.min(sy, ey) - 80 - Math.random() * 80;
      const kf = Array.from({ length: 9 }, (_, j) => { const q = j / 8, x = (1 - q) * (1 - q) * sx + 2 * (1 - q) * q * mx + q * q * ex, y = (1 - q) * (1 - q) * sy + 2 * (1 - q) * q * my + q * q * ey;
        return { transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(1.1 - 0.4 * q).toFixed(2)})`, opacity: q > 0.92 ? 0 : 1 }; });
      c.animate(kf, { duration: 700, delay: i * 70, easing: 'cubic-bezier(.45,0,.55,1)', fill: 'both' }).finished.then(() => {
        c.remove(); out.textContent = '+' + Math.round(n * (i + 1) / k).toLocaleString('ko-KR'); purse.animate([{ transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 160 }); SND.tap(); });
    }
  },
  // a ranked game (50-match.js): its rating comes from the room a moment after the end - waited for a little, or the
  // receipt straight away
  wait(done) {
    const t0 = performance.now(), go = () => {
      const o = ranked.on, r = o && o.result;
      if (r && r.dama) { const me = o.seat; return rise.run({ from: o.dama, to: r.dama[me], coins: (r.coins && r.coins[me]) || 0, pay: r.pay ? r.pay[me] : null }, done); }
      if (!o || performance.now() - t0 > 4000 || st.screen !== 'play') return done();   // (the room's word: usually there already - 11-22)
      setTimeout(go, 120);
    };
    go();
  },
  finish() { const d = rise.done; rise.done = null; rise.stop(); if (d) d(); },
  stop() { cancelAnimationFrame(rise.raf); if (rise.box) { const b = rise.box; rise.box = null; b.classList.add('out'); setTimeout(() => b.remove(), 300); } },
};
