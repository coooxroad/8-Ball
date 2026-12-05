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
/* 디버그 · 100% 대신 치기 (owner 12-05): the shot found by playing them - every way round the cue ball, a few paces, the
   tip moved or not, the cue raised or not - on the game's own physics and rules, and the one kept that comes off with the
   most of its neighbours coming off too (it holds if the aim is a hair out). o: { masse, spin, cush } - cush: carom, the
   cue ball's cushions (ev.cushions, as 3구's rule counts them); pool, the cue ball's before it meets a ball (ev.pre) and
   the potted ball's before the pocket (its rail mark). None found: the conditions let go one at a time - the tip, then
   the raised cue, then a cushion fewer - and failing all, null (the turn's own plan then). */
function perfectShot(G, d, o) {
  const t0 = Date.now(), LIMIT = 9000, w0 = G.world, carom = G.mode.table === 'carom', V1 = G.vOf(1), cue = w0.cue;
  const cushOf = (ev, w) => carom ? ev.cushions || 0 : (ev.pre || 0) + (ev.pocketed.some(q => q.id !== w.cue && q.rail) ? 1 : 0);
  const tryOne = (pos, ang, V, a, b, el, need) => {
    if (!G.restore(d)) return null; const w = G.world, me = G.turn;
    if (pos) { if (!G.P.isFree(w, pos[0], pos[1], w.cue)) return null; G.P.place(w, w.cue, pos[0], pos[1]); G.placing = null; }
    G.beginShot(); G.P.strike(w, ang, V, a, b, el); const ev = G.P.run(w, 40), r = G.resolve().r;
    return !r.foul && (r.keep || r.win === me) && r.win !== 1 - me && cushOf(ev, w) >= need;
  };
  // where the cue ball may stand: where it is, or (ball in hand) behind each ball a legal one, on its line to a pocket
  const spots = () => { if (!G.placing) return [null]; const c = w0.balls[cue], out = [[c.x, c.y]];
    for (const id of G.legal()) { const b = w0.balls[id]; for (const p of G.P.POCKETS || []) { const dx = b.x - p.x, dy = b.y - p.y, L = Math.hypot(dx, dy) || 1; out.push([b.x + dx / L * 0.35, b.y + dy / L * 0.35]); } }
    return out.filter(q => G.placing !== 'kitchen' || q[0] <= -G.P.HL / 2).slice(0, 8); };
  const search = (spin, masse, need) => {
    const tips = spin ? [[0, 0], [0, 0.35], [0, -0.35], [0.35, 0], [-0.35, 0]] : [[0, 0]], els = masse ? [0, 0.7] : [0];
    const paces = carom ? [0.45, 0.65, 0.85] : [0.3, 0.5, 0.75], step = carom ? Math.PI / 180 : Math.PI / 360;
    for (const pos of spots()) for (const el of els) for (const [a, b] of tips) for (const k of paces) {
      const hits = [];
      for (let ang = -Math.PI; ang < Math.PI; ang += step) {
        if (Date.now() - t0 > LIMIT) return null;
        if (tryOne(pos, ang, V1 * k, a, b, el, need)) hits.push(ang); else if (hits.length && hits[hits.length - 1] > ang - 3 * step) { /* (a run of them: kept) */ }
      }
      if (hits.length) {
        // the middle of the longest run of aims that come off
        let best = [hits[0], hits[0]], cur = [hits[0], hits[0]];
        for (let i = 1; i < hits.length; i++) { if (hits[i] - hits[i - 1] < step * 1.5) cur[1] = hits[i]; else cur = [hits[i], hits[i]]; if (cur[1] - cur[0] > best[1] - best[0]) best = cur.slice(); }
        return { angle: (best[0] + best[1]) / 2, V: V1 * k, a, b, el, pos };
      }
    }
    return null;
  };
  let spin = !!o.spin, masse = !!o.masse, need = Math.max(0, o.cush | 0), p = null;
  for (;;) {
    p = search(spin, masse, need); if (p || Date.now() - t0 > LIMIT) break;
    if (!spin) spin = true; else if (!masse) masse = true; else if (need > 0) need--; else break;
  }
  G.restore(d);
  return p ? Object.assign(p, { perfect: { spin, masse, need } }) : null;
}
if (typeof document === 'undefined' && typeof self !== 'undefined' && typeof postMessage === 'function') self.onmessage = e => postMessage(aiServe(e.data));
if (typeof module !== 'undefined') module.exports = aiServe;
