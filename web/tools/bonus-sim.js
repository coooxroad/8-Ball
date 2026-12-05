/* 경기 보너스 simulator (owner 12-05: '평균 지급액은 경제 안 흔들리게'): plays ranked games between two computer players of
   the same rating, person-like as the ranked stand-ins play (ai/51-people.js), reads each game's story exactly as the server
   does (economy.js storyShot / bonusOf - server/src/check.js Replay) and says how often each bonus comes, by mode, and what
   they add to the pay on average - against the jackpot's +20.7% of a won game it replaces.

     node web/tools/bonus-sim.js [games per mode and rating, default 6] [modes, default four,three,eight,nine]

   (slow: each shot is planned by the person-like computer - a few minutes for the default.) */
'use strict';
const fs = require('node:fs'), path = require('node:path');
const W = path.join(__dirname, '..');
const createPhysics = require(path.join(W, 'physics')), createGame = require(path.join(W, 'game')), { physicsFor } = require(path.join(W, 'tables'));
const E = require(path.join(W, 'economy'));
const createAI = new Function('g', fs.readdirSync(path.join(W, 'ai')).sort().map(f => fs.readFileSync(path.join(W, 'ai', f), 'utf8')).join('\n'));
const seeded = createGame.seededRandom, ai = createAI(null);
const person = (rating, seed) => ai.rankedPersonaFor ? ai.rankedPersonaFor(rating, seeded(seed)) : ai.plan.personaFor(rating, seeded(seed), {}, true);

const N = +process.argv[2] || 6, MODES = (process.argv[3] || 'four,three,eight,nine').split(','), RATINGS = [500, 800, 1100, 1400, 1700, 2000];
const snap = w => ({ balls: w.balls.map(b => [b.x, b.y, b.on ? 1 : 0]) });

function play(mode, rating, seed) {
  const g = createGame(physicsFor(createPhysics, 'bar'), createAI), rules = E.RANKED_RULES[mode] || {};
  const pa = person(rating, seed), pb = person(rating, seed ^ 0x9e3779b9);
  g.start(mode, ['A', 'B'], true, Object.assign({}, rules, { first: seed & 1, rnd: seeded(seed), personas: [pa, pb] }));
  g.levels = [pa.level, pb.level]; g.aiRnd = seeded(seed ^ 0x2545f491);
  if (mode === 'four') { g.rollOut(seeded((seed ^ 0x5bd1e995) >>> 0)); g.P.run(g.world, 40); g.world.ev = g.P.newEv(); }
  const S = E.storyNew(), pts = [0, 0], carom = g.mode.table === 'carom';
  const T = s => carom ? (g.targets ? g.targets[s] : g.target) : mode === 'eight' ? 8 : Infinity;
  for (let n = 0; n < 400 && !g.over; n++) {
    const p = g.aiPlan(); if (!p) break;
    if (p.action === 'resign') { g.over = { winner: 1 - g.turn }; break; }
    const me = g.turn, sh = { s: snap(g.world), b: p.b || 0 };
    if (p.pos) g.P.place(g.world, g.world.cue, ...p.pos);
    sh.s.balls = snap(g.world).balls;
    g.beginShot(); g.P.strike(g.world, p.angle, p.V, p.a || 0, p.b || 0, p.el || 0);
    const ev = g.P.run(g.world, 40), oppLeft = T(1 - me) - pts[1 - me];
    const potted = ev.pocketed.filter(q => q.id !== g.world.cue).length, r = g.resolve().r;
    let got = 0;
    if (carom || g.mode.scored) { if (r.pts > 0) got = r.pts; } else if (!r.foul) got = potted;
    pts[me] += got;
    let kinds = {}; try { kinds = E.shotKinds(g, sh, ev, r); } catch (e) { /* (only counted) */ }
    E.storyShot(S, { me, got, kinds, el: p.el || 0, cush: ev.cushions || 0, rule3: (g.cushions || 0) >= 3, kiss: ev.kissPre > 0, pts: pts.slice(), oppLeft, won: !!(g.over && g.over.winner === me) });
  }
  if (!g.over || g.over.winner == null) return null;
  const w = g.over.winner;
  return [0, 1].map(s => ({ won: s === w, ids: E.bonusOf(S, s, mode, s === w, s ? [pts[1], pts[0]] : pts.slice(), T(s)), pts: s ? [pts[1], pts[0]] : pts.slice() }));
}

const t0 = Date.now(), all = {};
for (const mode of MODES) {
  const tally = { games: 0, wins: 0, ids: {}, winPay: 0, winBonus: 0, lossPay: 0, lossBonus: 0 };
  for (const rating of RATINGS) for (let i = 1; i <= N; i++) {
    const out = play(mode, rating, (rating * 131 + i * 7919) >>> 0); if (!out) continue;
    tally.games++;
    for (const o of out) {
      for (const id of o.ids) tally.ids[id] = (tally.ids[id] || 0) + 1;
      const p0 = E.rankedCoins(o.pts, o.won, { dama: rating }), p = E.rankedCoins(o.pts, o.won, { dama: rating, bonus: o.ids });
      if (o.won) { tally.wins++; tally.winPay += p0.total; tally.winBonus += p.bt; } else { tally.lossPay += p0.total; tally.lossBonus += p.bt; }
    }
    process.stderr.write('.');
  }
  all[mode] = tally;
  const w = tally.wins || 1, L = tally.games || 1;   // (one winner and one loser a game)
  console.log(`\n${mode}: ${tally.games} games · per won game: ` + Object.entries(tally.ids).map(([k, v]) => `${E.BONUS_NAMES[k]} ${(100 * v / (['unlucky', 'close'].includes(k) ? L : w)).toFixed(1)}%`).join(' · '));
  console.log(`  won: +${(100 * tally.winBonus / Math.max(1, tally.winPay)).toFixed(1)}% of the pay · lost: +${(100 * tally.lossBonus / Math.max(1, tally.lossPay)).toFixed(1)}% · all of it against a won game's pay: +${(100 * (tally.winBonus + tally.lossBonus) / Math.max(1, tally.winPay)).toFixed(1)}% (the jackpot: +20.7%)`);
}
console.log(`\n${((Date.now() - t0) / 1000).toFixed(0)} s`);
fs.writeFileSync(path.join(require('node:os').tmpdir(), 'bonus-sim.json'), JSON.stringify(all));
