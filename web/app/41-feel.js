/* 아슬아슬 (owner 12-05, B; 12-05 밤: '너무 시원찮다 - 4구에서 상대 공 맞을 뻔한 것, 수구가 공이든 쿠션이든 한 번 튀긴
   다음 맞히는 공에 아주 얇게 닿거나 안 닿게 될 때, 줌 더 크게'). The shot is played out ahead on a copy as it is struck
   (the physics gives the same answer every time - as 90-loop.js aheadStart), a slice a frame, and its close calls marked
   by the step they come at:
     carom - the cue ball missing the other player's cue ball by a hair (4구: touching it is a foul), or, once it has met a
       ball or a cushion, a ball it still needs met very thinly or missed by a hair;
     pool - a ball crawling up to a pocket's mouth (read live, as before).
   As the real shot reaches each one the view is drawn in toward it - up to +16%, the table's canvas scaled from that point
   (no camera moved, nothing drawn again) - held a moment, and let go. Only in a game being played (not a replay, a
   review or the quick play-out); off with prefs.feel false (설정 · 경기 효과). The cushion's glow: scene/58-glow.js. */
const feel = {
  z: 0, x: 0, y: 0, on: false, ahead: null, MAX: 0.16,
  live() { return prefs.feel !== false && st.screen === 'play' && !flow.quiet && flow === match && !(typeof review !== 'undefined' && review.on); },
  // the shot struck (90-loop.js strikeTick): its copy, to be played ahead
  start(ca) {
    feel.ahead = null; const g = game, P = g && g.P;
    if (!feel.live() || !P || P.POCKETED) return;
    const w = P.clone(g.world); w.snd = []; w.ev = P.newEv(); P.strike(w, st.aim, ca.V, ca.a, ca.b, ca.el);
    const cue = w.cue, four = g.mode.n === 4, opp = four && cue < 2 ? 1 - cue : -1;
    const need = four ? [2, 3] : w.balls.map(b => b.id).filter(i => i !== cue);
    feel.ahead = { w, t: 0, done: false, cue, opp, need, moments: [], near: {}, vPrev: 0 };
  },
  step() {
    const a = feel.ahead; if (!a || a.done) return;
    const P = game.P, w = a.w, R = P.R, until = performance.now() + 2;
    for (let k = 0; k < 600 && !a.done && (k < 8 || performance.now() < until); k++) {
      const c = w.balls[a.cue], bounced = w.ev.hits.length + w.ev.cushions > 0, hitsBefore = w.ev.hits.slice();
      a.vPrev = Math.hypot(c.vx, c.vy);
      P.step(w, TICK); a.t++;
      // contacts this step: a needed ball met thinly, after a bounce
      for (const e of w.snd) if (e.t === 'ball' && (e.ia === a.cue || e.ib === a.cue)) {
        const o = e.ia === a.cue ? e.ib : e.ia, st0 = a.near[o];
        if (st0) st0.touched = true;
        if (bounced && a.need.includes(o) && !hitsBefore.includes(o) && a.vPrev > 0.15) {
          const thin = e.v / a.vPrev; if (thin < 0.22) a.moments.push({ t: a.t, x: e.x, y: e.y, k: 0.75 + 0.25 * (1 - thin / 0.22) });
        }
      }
      w.snd.length = 0;
      // passing close: each ball that matters, its nearest gap on this pass
      for (const id of a.opp >= 0 ? [a.opp, ...a.need] : a.need) {
        const b = w.balls[id]; if (!b || !b.on) continue;
        const gap = Math.hypot(b.x - c.x, b.y - c.y) - 2 * R, s = a.near[id];
        if (gap < 1.5 * R) {
          if (!s) a.near[id] = { min: gap, t: a.t, x: (b.x + c.x) / 2, y: (b.y + c.y) / 2, touched: false, ok: id === a.opp || (bounced && !w.ev.hits.includes(id)) };
          else if (gap < s.min) { s.min = gap; s.t = a.t; s.x = (b.x + c.x) / 2; s.y = (b.y + c.y) / 2; }
        } else if (s) {
          if (!s.touched && s.ok && s.min < 0.7 * R) a.moments.push({ t: s.t, x: s.x, y: s.y, k: 0.7 + 0.3 * (1 - Math.max(0, s.min) / (0.7 * R)) });
          delete a.near[id];
        }
      }
      if (P.rest(w) || a.t >= 30 * 120) a.done = true;
    }
  },
  // pool: a ball crawling up to a pocket's mouth, read live
  pocketNow() {
    const w = game.world, P = game.P, R = P.R, reach = R * 4.5; let best = 0, bx = 0, by = 0;
    for (const b of w.balls) {
      if (!b.on || b.id === w.cue) continue;
      const s = Math.hypot(b.vx, b.vy); if (s < 0.02 || s > 1.1) continue;
      for (const p of P.POCKETS) {
        const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy); if (d > reach || (b.vx * dx + b.vy * dy) <= 0) continue;
        const k = (1 - d / reach) * Math.min(1, (1.1 - s) / 0.6); if (k > best) { best = k; bx = (b.x + p.x) / 2; by = (b.y + p.y) / 2; }
      }
    }
    return best > 0.05 ? { k: Math.min(1, best * 1.5), x: bx, y: by } : null;
  },
  // how far drawn in now, at step n of the real shot: in over the .4 s before a close call, held .3 s, let go over .6 s
  at(n) {
    const a = feel.ahead; if (!a) return null; let best = null;
    for (const m of a.moments) {
      const d = (n - m.t) / 120, u = d < -0.4 ? 0 : d < 0 ? 1 - (d / -0.4) ** 2 : d < 0.3 ? 1 : d < 0.9 ? 1 - ((d - 0.3) / 0.6) ** 2 : 0;
      if (u > 0 && (!best || u * m.k > best.k)) best = { k: u * m.k, x: m.x, y: m.y };
    }
    return best;
  },
  tick(dt) {
    const live = feel.live() && st.phase === 'sim';
    if (live) feel.step(); else if (st.phase !== 'strike') feel.ahead = null;
    const T = !live ? null : game.P.POCKETED ? feel.pocketNow() : feel.at(st.simTick), to = T ? T.k : 0;
    if (T) { if (!feel.on || feel.z < 0.02) { feel.x = T.x; feel.y = T.y; } else { feel.x += (T.x - feel.x) * Math.min(1, dt * 8); feel.y += (T.y - feel.y) * Math.min(1, dt * 8); } }
    feel.z += (to - feel.z) * Math.min(1, dt * (to > feel.z ? 9 : 4));
    if (feel.z < 0.004 && !T) { if (feel.on) { feel.on = false; canvas.style.scale = ''; canvas.style.transformOrigin = ''; } feel.z = 0; return; }
    const o = [0, 0]; scene.proj.begin(); scene.proj.at(feel.x, feel.y, 0, o);
    feel.on = true; canvas.style.transformOrigin = `${o[0].toFixed(1)}px ${o[1].toFixed(1)}px`; canvas.style.scale = String(1 + feel.MAX * feel.z);
  },
};
