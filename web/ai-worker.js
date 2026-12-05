/* The computer player off the screen's thread. A search can take a few hundred milliseconds (8볼's top level most of all);
   run where the screen runs, every frame waits for it. The page starts a Worker from the same game code (content, tables,
   physics, game, the computer player - the page's first script, or the web's core file) with this file in it, and asks it
   for a plan; the screen keeps moving meanwhile (app/40-shot.js aiAsk).
   aiServe(job) is the whole of it, plain and testable in node:
     job:   { id, tbl, d: game.serialize(), levels, personas, rnd: the seeded chance's state or null }
     reply: { id, plan, rnd: its state after } or { id, err }
   or, with job.review (a shot played: { pos, angle, V, a, b, el }), { id, review: what ai/60-judge.js judgeShot says of it } - the game review
   The game is rebuilt from the saved table - exactly, the numbers go across as they are - and the same code makes the same
   plan: a stand-in's seeded chances come back so the page's own go on from where the plan left them. */
const aiServe = (() => {
  let G = null, PHW = null, tblNow = null;
  return function aiServe(job) {
    try {
      if (!G) { PHW = {}; G = createGame(PHW, createAI); }
      if (tblNow !== job.tbl) { Object.assign(PHW, physicsFor(createPhysics, job.tbl)); tblNow = job.tbl; }
      if (!G.restore(job.d)) return { id: job.id, err: 'bad table' };
      G.levels = job.levels || null; G.personas = job.personas || null;
      G.humanStates = job.humanStates || null; G.humanCanResign = !!job.humanCanResign;
      G.aiRnd = job.rnd == null ? null : seededRandom(job.rnd);
      // (디버그 · 100% 대신 치기: a shot that comes off, found by trying them - perfectShot below)
      if (job.perfect) return { id: job.id, plan: perfectShot(G, job.d, job.perfect) };
      // (a game review: how the shot played on this table measures up - ai/60-judge.js judgeShot)
      if (job.review) { G.personas = null; G.aiRnd = seededRandom(job.id * 7919 + 17); return { id: job.id, review: G.aiReview(job.review) }; }
      const plan = G.aiPlan();
      return { id: job.id, plan, rnd: G.aiRnd ? G.aiRnd.state() : null };
    } catch (e) { return { id: job.id, err: String(e && e.message || e) }; }
  };
})();
/* 디버그 · 100% 대신 치기 (owner 12-05): the shot found by playing them on the game's own physics and rules - every way
   round the cue ball, a few paces, placements in hand - and the one kept that comes off with the widest band of aims
   either side of it coming off too, its exact aim played once more before it is given (12-05 fix: the middle of a band
   of 1° steps can fall between two steps, where it did not come off - owner: '제대로 맞추지도 못함').
   o: { masse, spin, cush } - each a demand, not a leave (owner: '당점·맛세이 하나도 안 씀'): spin, the tip off centre;
   masse, the cue raised; cush, carom: the cue ball's cushions (ev.cushions, as 3구's rule counts them); pool: the cue
   ball's before it meets a ball (ev.pre) and the potted ball's before the pocket (its rail mark). None found: the demands
   let go one at a time - the tip, then the raised cue, then a cushion fewer - and failing all, null (the turn's own plan). */
function perfectShot(G, d, o) {
  const t0 = Date.now(), LIMIT = 8000, w0 = G.world, carom = G.mode.table === 'carom', V1 = G.vOf(1), cue = w0.cue;
  const cushOf = (ev, w) => carom ? ev.cushions || 0 : (ev.pre || 0) + (ev.pocketed.some(q => q.id !== w.cue && q.rail) ? 1 : 0);
  // (each try from its own copy of the table: G.restore keeps d's arrays and objects as they are - the players' scores
  // among them - so a try that scored used to leave d scored, and later tries "won" on it: the 12-05 misses)
  const ds = JSON.stringify(d), fresh = () => G.restore(JSON.parse(ds));
  const tryOne = (pos, ang, V, a, b, el, need) => {
    if (!fresh()) return false; const w = G.world, me = G.turn;
    if (pos) { if (!G.P.isFree(w, pos[0], pos[1], w.cue)) return false; G.P.place(w, w.cue, pos[0], pos[1]); G.placing = null; }
    G.beginShot(); G.P.strike(w, ang, V, a, b, el); const ev = G.P.run(w, 40), r = G.resolve().r;
    return !r.foul && (r.keep || r.win === me) && r.win !== 1 - me && cushOf(ev, w) >= need;
  };
  // where the cue ball may stand: where it is, or (ball in hand) behind each legal ball on its line to a pocket
  const spots = () => { if (!G.placing) return [null]; const c = w0.balls[cue], out = [[c.x, c.y]];
    for (const id of G.legal()) { const b = w0.balls[id]; for (const p of G.P.POCKETS || []) { const dx = b.x - p.x, dy = b.y - p.y, L = Math.hypot(dx, dy) || 1; out.push([b.x + dx / L * 0.35, b.y + dy / L * 0.35]); } }
    return out.filter(q => G.placing !== 'kitchen' || q[0] <= -G.P.HL / 2).slice(0, 8); };
  const search = (spin, masse, need, until) => {
    const tips = spin ? [[0, 0.35], [0, -0.35], [0.35, 0], [-0.35, 0], [0.3, 0.3], [-0.3, 0.3], [0.3, -0.3], [-0.3, -0.3]] : [[0, 0]];
    const els = masse ? [0.75, 1.0] : [0], paces = carom ? [0.5, 0.7, 0.9, 0.35] : [0.35, 0.55, 0.8], step = carom ? Math.PI / 180 : Math.PI / 360;
    let best = null;
    for (const pos of spots()) for (const el of els) for (const [a, b] of tips) for (const k of paces) {
      if (Date.now() > until) return best;
      const V = V1 * k, n = Math.round(2 * Math.PI / step), ok = new Uint8Array(n);
      for (let i = 0; i < n; i++) { if (Date.now() > until) return best; ok[i] = tryOne(pos, -Math.PI + i * step, V, a, b, el, need) ? 1 : 0; }
      // the bands of aims that come off (round the circle): each one's middle step, played exactly, refined to a quarter step
      for (let i = 0; i < n; i++) {
        if (!ok[i] || ok[(i + n - 1) % n]) continue;
        let j = i; while (ok[(j + 1) % n] && j - i < n) j++;
        const width = (j - i + 1) * step;
        if (best && width <= best.width) continue;
        const mid = -Math.PI + ((i + j) >> 1) * step;
        let lo = mid, hi = mid;   // (the band's true edges, to a quarter step, so the aim is its true middle)
        for (let q = 1; q <= 4 * (j - i + 2); q++) if (tryOne(pos, mid - q * step / 4, V, a, b, el, need)) lo = mid - q * step / 4; else break;
        for (let q = 1; q <= 4 * (j - i + 2); q++) if (tryOne(pos, mid + q * step / 4, V, a, b, el, need)) hi = mid + q * step / 4; else break;
        const ang = (lo + hi) / 2;
        if (!tryOne(pos, ang, V, a, b, el, need)) continue;
        best = { angle: Math.atan2(Math.sin(ang), Math.cos(ang)), V, a, b, el, pos, width: hi - lo };
      }
      if (best && best.width >= 2.5 * step) return best;   // (wide enough to hold: no need to look further)
    }
    return best;
  };
  let spin = !!o.spin, masse = !!o.masse, need = Math.max(0, o.cush | 0), p = null;
  for (;;) {
    // (each set of demands its share of what time is left, the last the rest)
    const left = LIMIT - (Date.now() - t0), tries = (spin ? 1 : 0) + (masse ? 1 : 0) + need + 1;
    p = search(spin, masse, need, Date.now() + Math.max(600, left / tries)); if (p || Date.now() - t0 > LIMIT) break;
    if (spin) spin = false; else if (masse) masse = false; else if (need > 0) need--; else break;
  }
  fresh();
  return p ? Object.assign(p, { perfect: { spin, masse, need } }) : null;
}
if (typeof document === 'undefined' && typeof self !== 'undefined' && typeof postMessage === 'function') self.onmessage = e => postMessage(aiServe(e.data));
if (typeof module !== 'undefined') module.exports = aiServe;
