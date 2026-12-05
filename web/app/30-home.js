/* ================= home: what the desk (32-desk.js) and the flows share ================= */
const isCarom = () => prefs.mode === 'puzzle' || (game.MODES[prefs.mode === 'practice' && !prefs.lessons ? 'free-' + freeGame() : prefs.mode] || {}).table === 'carom';
function recText(n) { const r = rec[n]; if (!r || (!r.w && !r.l)) return '첫 판'; return `${r.w}승 ${r.l}패` + (r.streak >= 2 ? ` · ${r.streak}연승 중` : ''); }
const MODE_KO = { eight: '8볼', nine: '9볼', four: '4구', three: '3구', snooker: '스누커', arcade: '증강 당구' };
// 오늘의 퍼즐: one of the puzzles by the date, the same for everyone (a puzzle on a table of its own shape left out)
const pzDaily = () => { const L = pzPool(); if (!L.length) return null; let h = 2166136261; for (const c of attend.today()) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return L[h % L.length]; };
const levelOf = id => Math.max(1, Math.min(drills.LEVELS, prefs.drillLv[id] || 1));
// (the tutorial's offer waits for the result's rise to go: owner 12-05, it showed through behind it - 50-rise.js)
function paintHome() { deskPaint(); if (!tutorial.asked && st.screen === 'home') tutOffer(0); }
function tutOffer(n) { setTimeout(() => { if (st.screen !== 'home' || tutorial.asked || n > 40) return; if (rise.box || !$('#sheet').hidden) return tutOffer(n + 1); tutorial.offer(); }, n ? 800 : 700); }
// The table behind the home screen: the chosen game racked up, or the chosen drill being played over and over
// (a new layout each time, which is also what the drill itself does).
function homePreview() {
  usePhysics(); scene.clearFalls(); scene.setZone(null);
  st.phase = 'idle'; st.auto = null; st.cueAnim = null; st.power = 0; st.spin = { x: 0, y: 0 }; st.aim = 0;
  const d = drills.byId(prefs.drill);
  if (prefs.mode === 'puzzle' && puzzles.list.length) { const z = puzzles.byId(prefs.pz.cur) || puzzles.list[0]; flow = null; game.start(puzzles.modeOf(z), [prefs.names[0], ''], false, {}); dress(false); useCue(prefs.cues[0]); scene.setTable(game.P); puzzle.put(z); return; }
  if (prefs.mode === 'practice' && d.make) {
    game.start('practice', [prefs.names[0], ''], false, {}); dress(false); scene.setTable(game.P);
    const L = drills.make(d.id, game.P, levelOf(d.id), Math.random, game.vOf);
    if (L) { flow = null; putLayout(L); scene.setZone(L.zone); playDemo(L.demo, { quiet: true, after: homePreview }); return; }
  }
  flow = null; scene.setMarks(null); useCue(prefs.cues[0]);
  const mode = prefs.mode === 'puzzle' ? 'four' : prefs.mode === 'practice' ? (prefs.lessons ? 'eight' : freeGame()) : game.MODES[prefs.mode] ? prefs.mode : 'eight', ice = iceOn();
  game.start(mode, [prefs.names[0], oppName()], false, { ice, levels: [2, 2], target: 99 });
  dress(ice); scene.setTable(game.P); st.rev++; scene.invalidate();
  { game.players[0].ai = game.players[1].ai = true; flow = homeDemo; st.el = 0; hold(1.2, () => { if (flow === homeDemo && st.screen === 'home') beginTurn(true); }); }
}
// The table on the first screen plays itself: two computers at the hard level, one game after another, without a sound
// (and resting while the desk covers it: 90-loop.js).
const homeDemo = {
  quiet: true, save: false, guide: () => 0.5, restart() {}, beforeShot() {}, hud() {},
  auto: () => ({ think: 0.9, showSpin: false, ai: true, plan(a) { const p = aiAsk(a); if (!p) return null; return { angle: p.angle, V: p.V, a: p.a || 0, b: p.b || 0, el: p.el || 0, pos: p.pos }; } }),
  afterShot() { game.resolve(); if (st.screen !== 'home') return; if (game.over) return hold(2.2, () => { if (flow === homeDemo && st.screen === 'home') homePreview(); }); useCue(prefs.cues[prefs.vsAI ? 0 : game.turn]); beginTurn(false); },
};
// leaving a game: `keep` leaves it saved so that it can be picked up again from the first screen
function goHome(keep) {
  if (keep !== true) store.set('save', null);
  ranked.leave();                                                       // (a ranked game left is given up)
  if (lookNow()) flow = null; ownLook();                              // (this player's own things back on)
  show('home'); paintHome(); homePreview();
}
function resume(d) {
  if (TABLES.some(t => t.id === d.tbl)) prefs.table = d.tbl;
  usePhysics();
  st.phase = 'idle'; st.auto = null; st.afterHold = null; scene.clearFalls();
  if (!game.restore(d.game)) { store.set('save', null); return paintHome(); }
  if (d.series) { series.key = d.series.key; series.s = d.series.s; }
  match.ctx = { names: game.players.map(p => p.name), mode: game.modeId, ai: game.players[1].ai, target: game.target,
    targets: game.tens ? game.targets.slice() : null, finish: game.finish, ice: game.ice, real: game.real, minus: game.minus, hugu: game.hugu, fast: !!(match.ctx && match.ctx.fast) };
  // (against a bot: the same bot again, found by its name - 34-desk-bots.js)
  { const b = game.players[1].ai && BOTS.find(x => x.name === game.players[1].name); if (b) { match.ctx.bot = botPersona(b); game.personas = [null, match.ctx.bot]; game.levels = [match.ctx.bot.level, match.ctx.bot.level]; } }
  const h = d.hl || {}; match.shots = h.shots || []; match.best = h.best || null; match.worst = h.worst || null; match.count = h.count || 0;
  match.log = d.log || null; match.innings = d.inn || [1, 1];
  match.t0 = Date.now() - (+d.el > 0 ? +d.el : 0);                        // (the time played before, not the time it lay saved)
  prefs.mode = game.modeId; st.aim = d.aim || 0; match.enter();
}
