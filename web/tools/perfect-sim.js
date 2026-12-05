/* 디버그 · 100% 대신 치기 check (12-05): plays a game in node with every shot from ai-worker.js perfectShot and says how
   many came off, how long each search took and whether the tip and the raised cue were used.
     node web/tools/perfect-sim.js [mode: four|three|eight|nine] ['{"spin":true,"masse":false,"cush":0}'] [shots] */
'use strict';
const fs = require('node:fs'), path = require('node:path'), W = path.join(__dirname, '..');
const createPhysics = require(path.join(W, 'physics')), createGame = require(path.join(W, 'game')), { physicsFor } = require(path.join(W, 'tables'));
const E = require(path.join(W, 'economy'));
global.createPhysics = createPhysics; global.createGame = createGame; global.physicsFor = physicsFor; global.seededRandom = createGame.seededRandom;
global.createAI = new Function('g', fs.readdirSync(path.join(W, 'ai')).sort().map(f => fs.readFileSync(path.join(W, 'ai', f), 'utf8')).join('\n'));
const aiServe = require(path.join(W, 'ai-worker'));
const mode = process.argv[2] || 'four', o = JSON.parse(process.argv[3] || '{"spin":true,"masse":false,"cush":0}'), N = +process.argv[4] || 12;
const g = createGame(physicsFor(createPhysics, 'bar'), createAI), rules = E.RANKED_RULES[mode] || {};
g.start(mode, ['A', 'B'], false, Object.assign({}, rules, { first: 0, rnd: seededRandom(7) }));
if (mode === 'four') { g.rollOut(seededRandom(9)); g.P.run(g.world, 40); g.world.ev = g.P.newEv(); }
let ok = 0, n = 0, tsum = 0; const used = { spin: 0, masse: 0 };
for (let i = 0; i < N && !g.over; i++) {
  const t0 = Date.now(), r = aiServe({ id: i, tbl: 'bar', d: g.serialize(), perfect: o }), dt = Date.now() - t0; tsum += dt;
  const p = r.plan; n++;
  if (!p) { console.log(i, 'none', dt, r.err || ''); g.beginShot(); g.P.strike(g.world, 0, 2, 0, 0, 0); g.P.run(g.world, 40); g.resolve(); continue; }
  if (p.pos) g.P.place(g.world, g.world.cue, ...p.pos), g.placing = null;
  const me = g.turn; g.beginShot(); g.P.strike(g.world, p.angle, p.V, p.a, p.b, p.el); const ev = g.P.run(g.world, 40), res = g.resolve().r;
  const good = !res.foul && (res.keep || res.win === me); ok += good;
  if (p.a || p.b) used.spin++; if (p.el > 0.3) used.masse++;
  console.log(i, good ? 'OK ' : 'MISS', dt + 'ms', 'tip', p.a, p.b, 'el', p.el, 'cush', ev.cushions, JSON.stringify(p.perfect));
}
console.log(mode, 'ok', ok + '/' + n, 'avg', Math.round(tsum / n) + 'ms', used);
