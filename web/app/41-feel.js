/* 아슬아슬 (owner 12-05, B: '아슬아슬하면 약간 줌도'): while the balls run, a moment that could go either way - a ball
   crawling up to a pocket's mouth, or (carom) the cue ball, one ball met, slowing as it nears the one it still needs -
   draws the view in a little toward it (at most +6%, the table's canvas scaled from that point: no camera moved, nothing
   drawn again), and lets it go as the moment passes. Only in a game being played (not a replay, a review or the quick
   play-out), and off with prefs.feel false. The cushion's glow is scene/58-glow.js (railGlow, from 90-loop.js drain). */
const feel = {
  z: 0, x: 0, y: 0, on: false,
  // how near a moment is to going either way, 0..1, and where on the table
  tension() {
    const g = game, w = g && g.world, P = g && g.P; if (!w || !P) return null;
    const R = P.R; let best = 0, bx = 0, by = 0;
    if (P.POCKETED) {
      const reach = R * 4.5;
      for (const b of w.balls) {
        if (!b.on || b.id === w.cue) continue;
        const s = Math.hypot(b.vx, b.vy); if (s < 0.02 || s > 1.1) continue;
        for (const p of P.POCKETS) {
          const dx = p.x - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy); if (d > reach || (b.vx * dx + b.vy * dy) <= 0) continue;
          const k = (1 - d / reach) * Math.min(1, (1.1 - s) / 0.6);
          if (k > best) { best = k; bx = (b.x + p.x) / 2; by = (b.y + p.y) / 2; }
        }
      }
    } else {
      const ev = w.ev, c = w.balls[w.cue]; if (!ev || !c) return null;
      const need = g.mode.n === 4 ? [2, 3] : w.balls.map(b => b.id).filter(i => i !== w.cue);
      const met = need.filter(i => ev.hits.indexOf(i) >= 0); if (met.length !== 1) return null;
      if (g.cushions >= 3 && ev.cushions < 2) return null;   // (3구: the cushions must be nearly there for it to be close)
      const o = w.balls[need.find(i => i !== met[0])], s = Math.hypot(c.vx, c.vy); if (!o || s < 0.02 || s > 1.4) return null;
      const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy), reach = R * 8; if (d > reach) return null;
      best = (1 - d / reach) * Math.min(1, (1.4 - s) / 0.8); bx = (c.x + o.x) / 2; by = (c.y + o.y) / 2;
    }
    return best > 0.05 ? { k: Math.min(1, best * 1.4), x: bx, y: by } : null;
  },
  tick(dt) {
    const live = prefs.feel !== false && st.screen === 'play' && st.phase === 'sim' && !flow.quiet && flow === match && !(typeof review !== 'undefined' && review.on);
    const T = live ? feel.tension() : null, to = T ? T.k : 0;
    if (T) { feel.x += (T.x - feel.x) * Math.min(1, dt * 6); feel.y += (T.y - feel.y) * Math.min(1, dt * 6); if (!feel.on) { feel.x = T.x; feel.y = T.y; } }
    feel.z += (to - feel.z) * Math.min(1, dt * (to > feel.z ? 5 : 2.5));
    if (feel.z < 0.004 && !T) { if (feel.on) { feel.on = false; canvas.style.scale = ''; canvas.style.transformOrigin = ''; } feel.z = 0; return; }
    const o = [0, 0]; scene.proj.begin(); scene.proj.at(feel.x, feel.y, 0, o);
    feel.on = true; canvas.style.transformOrigin = `${o[0].toFixed(1)}px ${o[1].toFixed(1)}px`; canvas.style.scale = String(1 + 0.06 * feel.z);
  },
};
