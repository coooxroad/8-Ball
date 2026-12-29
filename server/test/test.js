/* Server checks, without Cloudflare: the vault's rules on node's own SQLite, and matches played again.
   npm test   (or: node tools/pack.cjs && node --no-warnings test/test.js) */
import { DatabaseSync } from 'node:sqlite';
import { VaultCore } from '../src/core.js';
import { playMatch, playPuzzle, Replay, startGame, E } from '../src/check.js';
import { logError, matchKey } from '../src/match-log.js';
import { LinkCore } from '../src/link.js';
import { originOk } from '../src/origins.js';
import { PHYS_V } from '../src/version.js';
import { datasetRow, DatasetCore, monthOf, dayOf, partsOf } from '../src/dataset-core.js';
import { PuzzleBookCore } from '../src/puzzlebook-core.js';
import { googleWho, forgetGoogleKeys, googleWhoAccess, googleWhoAny } from '../src/google.js';
import { MAX_DEVICES, PZHELP_DAY } from '../src/core.js';
import { HandleBook, FriendsCore, friendsRoute, parseHandle, FR_KEEP, FR_DAY, FR_SENT_MAX, INVITE_KEEP } from '../src/friends-core.js';
import { LobbyCore, RoomCore, InviteCore, STAND_IN_AFTER, RETURN_WITHIN, RANKED_RULES, standInGear, standInMayResign, standInDelay, ROOM_TABLE, JOIN_WITHIN, IDLE_AFTER } from '../src/ranked.js';

let failed = 0; const fail = m => { failed++; console.log('FAIL', m); }, ok = (c, m) => { if (!c) fail(m); };
const sqlOf = () => {
  const db = new DatabaseSync(':memory:');
  const sql = { exec(q, ...a) { if (/^\s*(CREATE|BEGIN|COMMIT|ROLLBACK)/i.test(q)) { db.exec(q); return { toArray: () => [] }; } const st = db.prepare(q); if (/^\s*SELECT/i.test(q)) { const rows = st.all(...a); return { toArray: () => rows }; } st.run(...a); return { toArray: () => [] }; } };
  const tx = fn => { db.exec('BEGIN'); try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  return { sql, tx };
};
const vault = env => { const { sql, tx } = sqlOf(); return new VaultCore(sql, env || {}, tx); };
let n = 0; const req = () => 'test-req-' + (++n).toString().padStart(4, '0');
// coins an account was paid by its games and prizes, without what 도전과제 and 퀘스트 paid besides (경제 v5 - core.js goalsCheck)
const mc = v => v.me().coin - v.sql.exec(`SELECT COALESCE(SUM(coin), 0) AS c FROM ledger WHERE what LIKE '도전과제%' OR what LIKE '퀘스트%' OR what LIKE 'division%'`).toArray()[0].c;

// accounts
{ const v = vault(); ok(v.init('h1'), 'init'); ok(!v.init('h2'), 'init twice'); ok(v.authed('h1') && !v.authed('h2'), 'auth'); ok(v.me().dama === E.ECONOMY.DAMA_START, 'dama start'); }
{ const v = vault(); v.init('h'); v.set('r5', 0); v.set('dama', 19); const m = v.me(); ok(m.dama === 456 && m.rd === 250 && v.me().dama === 456, `rating: an account from before 5.0 is moved to the new scale once (${m.dama})`);
  const w = vault(); w.init('h'); w.set('r5', 0); w.set('dama', 1000); ok(w.me().dama === E.ECONOMY.DAMA_START, 'rating: one from the first days starts again'); }

// the shop: price by rarity, only with the money, once per request, nothing changed when short
{
  const v = vault(); v.init('h');
  const it = E.CUES.find(c => c.rarity === 1), price = E.priceOf(it).coin;
  ok(v.owns('cue', E.CUES.find(c => c.rarity === 0).id), 'a common item is owned from the start');
  const r0 = v.buy({ req: req(), kind: 'cue', id: it.id }); ok(!r0.ok && v.me().coin === 0 && !v.owns('cue', it.id), 'cannot buy without the coins');
  v.pay('test', price + 5, 0);
  const q = req(), r1 = v.buy({ req: q, kind: 'cue', id: it.id }), r2 = v.buy({ req: q, kind: 'cue', id: it.id });
  ok(r1.ok && v.me().coin === 5 && v.owns('cue', it.id), 'bought'); ok(r1.ok && r2.ok && v.me().coin === 5, 'the same request twice pays once');
  ok(!v.buy({ req: req(), kind: 'cue', id: it.id }).ok && v.me().coin === 5, 'cannot buy twice');
  ok(!v.buy({ req: req(), kind: 'cue', id: 'nope' }).ok, 'no such item');
  ok(!v.buy({ req: 'short', kind: 'cue', id: it.id }).ok, 'a request needs its number');
  console.log('shop: checked');
}

// puzzles: an unknown one, or a nonsense shot, pays nothing
{ const v = vault(); v.init('h'); ok(!v.puzzle({ req: req(), id: 99999, shot: { aim: 0, V: 2, a: 0, b: 0 } }).ok && v.me().coin === 0, 'unknown puzzle'); ok(!playPuzzle(1, { aim: 0, V: 999, a: 0, b: 0 }).ok, 'nonsense shot'); console.log('puzzles: checked (none to solve yet)'); }
// a puzzle solved with its answer pays once (a two-turn one with both its shots); one shot of two pays nothing
{ const Z = E.createPuzzles(), shot = s => ({ aim: s[0], V: s[1], a: s[2], b: s[3], el: s[4] });
  const one = Z.list.find(z => Z.turnsOf(z) === 1 && z.game), two = Z.list.find(z => Z.turnsOf(z) === 2);
  if (one) { const v = vault(); v.init('h'); const c0 = v.me().coin, r = v.puzzle({ req: req(), id: one.id, shot: shot(one.sol) });
    ok(r.ok && v.me().coin === c0 + E.ECONOMY.PUZZLE, 'a puzzle pays'); ok(v.puzzle({ req: req(), id: one.id, shot: shot(one.sol) }).paid === 0, 'a puzzle pays once'); }
  if (two) { const v = vault(); v.init('h');
    ok(!v.puzzle({ req: req(), id: two.id, shot: shot(two.sol[0]) }).ok, 'one shot of a two-turn puzzle pays nothing');
    ok(v.puzzle({ req: req(), id: two.id, shot: shot(two.sol[0]), shots: two.sol.map(shot) }).ok, 'a two-turn puzzle with both shots pays'); }
  console.log(`puzzles: paid when solved${two ? ', a two-turn one with both shots' : ''}`); }
// 퍼즐 레이팅 (core.js puzzleTry): solved with its shots up, missed down, a hint nothing; a solve whose shots do not solve
// it counts as missed; a puzzle counts once; the rating is in me()
{ const Z = E.createPuzzles(), shot = s => ({ aim: s[0], V: s[1], a: s[2], b: s[3], el: s[4] }), L = Z.list.filter(z => Z.turnsOf(z) === 1 && Number.isFinite(z.rating) && z.game);
  if (L.length >= 3) {
    const v = vault(), k = Z.gameOf(L[0]); v.init('h');
    const a = v.puzzleTry({ req: req(), id: L[0].id, res: 'o', shots: [shot(L[0].sol)] });
    ok(a.ok && a.res === 1 && a.pzr[k].r > Z.RATE.START && a.book && a.book.pr === Z.RATE.START, 'a solve raises the puzzle rating');
    ok(v.puzzleTry({ req: req(), id: L[0].id, res: 'x' }).again && v.me().pzr[k].r === a.pzr[k].r, 'a puzzle counts once');
    const L1 = L.find(z => Z.gameOf(z) === k && z.id !== L[0].id), b = v.puzzleTry({ req: req(), id: L1.id, res: 'o', shots: [{ aim: 0, V: 1, a: 0, b: 0, el: 0 }] });
    ok(b.ok && b.res === 0 && b.pzr[k].r < a.pzr[k].r, 'a solve without its shots counts as missed');
    const L2 = L.find(z => Z.gameOf(z) === k && z.id !== L[0].id && z.id !== L1.id), h = v.puzzleTry({ req: req(), id: L2.id, res: 'h' });
    ok(h.ok && !h.book && h.pzr[k].r === b.pzr[k].r, 'a hint counts for nothing');
    const L3 = L.find(z => Z.gameOf(z) === k && ![L[0].id, L1.id, L2.id].includes(z.id)), t = L3 && v.puzzleTry({ req: req(), id: L3.id, res: 0.75, shots: [shot(L3.sol)] });
    if (L3) ok(t.ok && t.res === 0.75 && t.pzr[k].w === 2 && t.pzr[k].st === 5 && t.book && t.book.res === 0.75 , 'a puzzle scored by its stars (0.75: the second try)');
    if (L3) { const L4 = L.find(z => Z.gameOf(z) === k && ![L[0].id, L1.id, L2.id, L3.id].includes(z.id)), u = v.puzzleTry({ req: req(), id: L4.id, res: 0.6, st: 2, shots: [shot(L4.sol)] });
      ok(u.ok && u.res === 0.6 && u.pzr[k].st === 7 && !v.puzzleTry({ req: req(), id: L4.id + 0.5, res: 1.5 }).ok, 'a score from a turned knob taken (0 .. 1), its stars as the app gave them'); }
    { const w = vault(); w.init('s'); const t0 = w.puzzleTry({ req: req(), id: L[0].id, res: 0, start: 1200 }); ok(t0.ok && t0.pzr[k].r < 1200 && t0.pzr[k].r > 1000, 'a first attempt starts from the book\'s starting rating'); }
    // (the answers are the server's - owner 11-25: a hint or the answer asked for; a hint asked while it counted is one star)
    { const w = vault(); w.init('hh'); const z5 = L[1], hlp = w.puzzleHelp({ id: z5.id, level: 1 });
      ok(hlp.ok && JSON.stringify(hlp.sol) === JSON.stringify(z5.sol) && !w.puzzleHelp({ id: 999999, level: 1 }).ok, 'a hint\'s answer comes from the server');
      const t5 = w.puzzleTry({ req: req(), id: z5.id, res: 1, st: 3, shots: [shot(z5.sol)] });
      ok(t5.ok && t5.res === 0.5 && t5.pzr[k].st === 1, `a hint asked while it counted: one star at most (${t5.res})`);
      const z6 = L[2], t6 = w.puzzleTry({ req: req(), id: z6.id, res: 1, st: 3, shots: [shot(z6.sol)] }); w.puzzleHelp({ id: z6.id, level: 2, after: true });
      ok(t6.ok && t6.res === 1, 'the answer asked once it was over does not take a star');
      // (12-29) an app saying a puzzle is over when it is not is not believed; so many puzzles a day, those over free
      const u = vault(); u.init('hd'); u.puzzleHelp({ id: z6.id, level: 2, after: true }); const t7 = u.puzzleTry({ req: req(), id: z6.id, res: 1, st: 3, shots: [shot(z6.sol)] });
      ok(t7.ok && t7.res === 0.5, `an answer asked before the puzzle was over takes stars, whatever the app says (${t7.res})`);
      const many = Z.list.filter(q => q.sol && q.id !== z6.id), got = many.filter(q => u.puzzleHelp({ id: q.id, level: 2, after: true }).ok).length;
      ok(many.length > PZHELP_DAY && got === PZHELP_DAY - 1 && u.puzzleHelp({ id: many[0].id, level: 1 }).ok && u.puzzleHelp({ id: z6.id, level: 2 }).ok, `help with ${PZHELP_DAY} puzzles a day, one helped with asked again (${got + 1})`); }
    console.log('puzzle rating: kept on the account, checked solves, scored by stars, hints from the server'); } }
// the puzzles' book (puzzlebook-core.js): an attempt rates the puzzle back - a miss gives it points; tried enough it is live
{ const Z = E.createPuzzles(), z = Z.list.find(q => Number.isFinite(q.rating));
  if (z) { const B = new PuzzleBookCore(sqlOf().sql, E), r0 = B.get(z.id).r;
    ok(B.try({ id: z.id, res: 'x', pr: z.rating, prd: 100 }).r > r0, 'a miss gives the puzzle points');
    { const B2 = new PuzzleBookCore(sqlOf().sql, E); ok(B2.try({ id: z.id, res: 0.5, pr: z.rating, prd: 100 }).r === B2.get(z.id).r && Math.abs(B2.get(z.id).r - r0) < 2, 'an even score (0.5) leaves an even puzzle where it was'); }
    for (let i = 0; i < 5; i++) B.try({ id: z.id, res: 'o', pr: z.rating + 200, prd: 80 });
    ok(B.live().live.some(q => q[0] === z.id) && B.stats().tries === 6 && B.export(0, 10).rows.length === 6 && !B.try({ id: 999999, res: 'o', pr: 1000 }).ok, 'the book: live, counted, read out');
    console.log('puzzle book: rated back, kept');
    // the admin's hand (owner 11-24 밤): set, held, off, back to the AI's, a group moved, the knobs, the log
    const A = new PuzzleBookCore(sqlOf().sql, E), L = A.admin({ op: 'list' }).rows, y = L[0], y2 = L.find(q => q.game === y.game && q.id !== y.id);
    ok(L.length === Z.list.filter(q => Number.isFinite(q.rating)).length && L.every(q => q.r === q.ai && !q.live && q.n === 0), 'puzzle admin: the list, each at the AI\'s rating');
    ok(A.admin({ op: 'set', id: y.id, r: 1234, by: 't' }).row.r === 1234 && A.live().live.some(q => q[0] === y.id && q[1] === 1234), 'puzzle admin: a rating set is served at once');
    A.try({ id: y.id, res: 'x', pr: 1500, prd: 80 });
    const moved = A.admin({ op: 'get', id: y.id }).row;
    ok(moved.r > 1234 && moved.n === 1 && moved.score === 0, 'puzzle admin: not held, the players move it on from there');
    A.admin({ op: 'set', id: y.id, r: 1300, fix: true, note: '손으로', by: 't' }); A.try({ id: y.id, res: 1, pr: 900, prd: 80 });
    const held = A.admin({ op: 'get', id: y.id });
    ok(held.row.r === 1300 && held.row.fix && held.row.n === 2 && held.row.note === '손으로' && A.live().live.find(q => q[0] === y.id)[1] === 1300, 'puzzle admin: held, a try counted but the rating stays');
    ok(A.admin({ op: 'off', id: y2.id, off: true }).row.off && A.live().ov.some(o => o[0] === y2.id && o[3] === 1), 'puzzle admin: a puzzle turned off is said so to the app');
    const back = A.admin({ op: 'reset', id: y.id, by: 't' }).row;
    ok(back.r === y.ai && !back.fix && !back.live && back.note === '손으로', 'puzzle admin: back to the AI\'s rating, the note kept');
    const grp = L.filter(q => q.game === 'four' && !q.plain && q.r >= 1000 && q.r <= 1400), b = A.admin({ op: 'batch', game: 'four', kind: 'cond', lo: 1000, hi: 1400, d: 50, by: 't' });
    ok(grp.length ? b.ok && b.n === grp.length && grp.every(q => A.admin({ op: 'get', id: q.id }).row.r === q.r + 50) : !b.ok, 'puzzle admin: a group moved together');
    ok(!A.admin({ op: 'cfg', set: { aim: 9999 } }).ok && A.admin({ op: 'cfg', set: { aim: -150, stars: [0, 0.4, 0.7, 1] }, by: 't' }).cfg.aim === -150 && A.live().cfg.stars[1] === 0.4 && A.live().cfg.start === 600, 'puzzle admin: the knobs, checked, handed to the app');
    const lg = A.admin({ op: 'log', limit: 200 }).rows;
    ok(lg[0].what === 'cfg' && lg.some(q => q.what === 'reset' && q.id === y.id) && lg.some(q => q.what === 'batch') && lg.every(q => q.by === 't' || q.by === 'admin') && A.admin({ op: 'get', id: y.id }).log.length === 3, 'puzzle admin: every change in the log');
    console.log('puzzle admin: set, held, off, reset, batch, knobs, log'); } }

// a match recorded the way the app records it, by two computers playing it out
let s = 99; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const H = E.createHighlights();
function record(mode, opts) {
  const g = E.createGame(E.physicsFor(E.createPhysics, 'bar'), E.createAI); const o = Object.assign({ level: 3 }, opts);
  g.start(mode, ['A', 'B'], false, Object.assign({ rnd }, o)); g.players[0].ai = g.players[1].ai = true; g.level = 3;
  const log = { v: 1, mode, table: 'bar', opts: o, shots: [] }, pts = [0, 0];
  while (!g.over && log.shots.length < 200) {
    const p = g.aiPlan(), w = g.world, inHand = !!g.placing;
    if (p.pos && g.placing) { const c = g.cueBall(); g.P.place(w, c.id, p.pos[0], p.pos[1]); }
    log.shots.push({ s: JSON.parse(JSON.stringify(H.snapshot(w))), aim: p.angle, V: p.V, a: p.a || 0, b: p.b || 0, el: p.el || 0, inHand });
    const me = g.turn; g.beginShot(); g.P.strike(w, p.angle, p.V, p.a || 0, p.b || 0, p.el || 0); g.P.run(w, 40);
    const potted = w.ev.pocketed.filter(q => q.id !== 0).length, r = g.resolve().r;
    if (g.mode.table === 'carom') { if (r.pts > 0) pts[me] += r.pts; } else if (!r.foul) pts[me] += potted;
  }
  log.winner = g.over ? g.over.winner : null; log.points = pts; return log;
}
// Structurally complete logs for paths that intentionally do not replay physics. Distinct inputs model distinct games.
function uncheckedLog(i, points = [5, 4]) {
  const g = E.createGame(E.physicsFor(E.createPhysics, 'bar'), E.createAI); g.start('four', ['A', 'B'], false, { rnd });
  const sh = { s: H.snapshot(g.world), aim: i / 1000, V: 2, a: 0, b: 0, el: 0 };
  return { mode: 'four', winner: 0, points, shots: Array.from({ length: 30 }, () => structuredClone(sh)) };
}
for (const [mode, opts] of [['four', { target: 3, targets: [3, 3], tens: true }], ['eight', {}], ['three', { target: 2, cushions: 3 }], ['nine', {}]]) {
  const log = record(mode, opts); if (log.winner == null) { console.log(`${mode}: the computers did not finish in 200 shots (skipped)`); continue; }
  const t0 = Date.now(), r = playMatch(JSON.parse(JSON.stringify(log))), ms = Date.now() - t0;
  ok(r.ok && r.winner === log.winner && r.points.join() === log.points.join(), `${mode}: played again, same result (${r.why || ''})`);
  // a shot struck differently from what was sent leaves the balls elsewhere, and the next shot's start gives it away
  // (a shot well under the strongest: a break at full power is held at the physics' top speed, and 3% more is the same shot)
  const k = log.shots.findIndex((q, i) => i < log.shots.length - 1 && q.V < 5);
  if (k >= 0) { const bad = JSON.parse(JSON.stringify(log)); bad.shots[k].V *= 1.03; ok(!playMatch(bad).ok, `${mode}: a changed shot is caught`); }
  // played in slices of a few steps, carrying on from checkpoints between shots, it comes out the same
  { let rp = null, cp = null, out = null, slices = 0; while (!out && slices < 100000) { rp = rp || new Replay(JSON.parse(JSON.stringify(log)), cp); out = rp.advance(37); slices++; const c = rp.checkpoint(); if (c && slices % 3 === 0) { cp = JSON.parse(JSON.stringify(c)); rp = null; } }
    ok(out && out.ok && out.points.join() === log.points.join() && out.winner === log.winner, `${mode}: sliced replay agrees (${out && out.why})`); }
  const moved = JSON.parse(JSON.stringify(log)); if (moved.shots.length > 1) { const j = moved.shots.length - 1, b = moved.shots[j].s.balls.findIndex((x, i) => x[2] && i !== moved.shots[j].s.cue); moved.shots[j].s.balls[b][0] += 0.01; ok(!playMatch(moved).ok, `${mode}: a moved ball is caught`); }
  // paid by the rules: checked, and unchecked within the daily allowance
  const v = vault({ CHECK_MATCHES: 'true' }); v.init('h');
  const pr = v.match({ req: req(), kind: 'cpu', log }); ok(pr.ok && pr.paid === E.matchCoins('cpu', mode, log.points, log.winner === 0), `${mode}: paid what the rules say`);
  const balance = v.me().coin;
  ok(!v.match({ req: req(), kind: 'cpu', log: structuredClone(log) }).ok && v.me().coin === balance, `${mode}: a new request cannot claim the same match again`);
  // A final shot can land exactly on a slice boundary, just before begin() reports the result.
  const end = new Replay(log); while (!end.out && !end.g.over) end.advance(1);
  const cp = structuredClone(end.lastCp), restored = new Replay(log, cp).advance(150);
  ok(restored?.ok && restored.winner === log.winner, `${mode}: terminal checkpoint retains the winner`);
  delete cp.over;
  ok(new Replay(log, cp).advance(Infinity)?.ok, `${mode}: legacy terminal checkpoints recover`);
  // Multiple pots in one pool shot still pay on the unsampled path.
  const u = vault({ CHECK_MATCHES: 'false' }); u.init('h');
  ok(u.match({ req: req(), kind: 'cpu', log }).paid === E.matchCoins('cpu', mode, log.points, log.winner === 0), `${mode}: unchecked legal match pays`);
  console.log(`${mode}: ${log.shots.length} shots, points ${log.points.join(':')}, played again in ${ms} ms, cpu pays ${pr.paid}`);
}
{
  const v = vault({ CHECK_MATCHES: 'false' }); v.init('h'); let total = 0;
  for (let i = 0; i < 20; i++) total += v.match({ req: req(), kind: 'friend', log: uncheckedLog(i) }).paid || 0;
  ok(total === E.ECONOMY.DAILY.friend, `one device's games stop at their daily allowance (${total})`);
  // (경제 v5: the computer pays by won or lost, at most its own allowance a day)
  const w = vault({ CHECK_MATCHES: 'false' }); w.init('h'); let t2 = 0;
  for (let i = 0; i < 30; i++) t2 += w.match({ req: req(), kind: 'cpu', log: uncheckedLog(300 + i) }).paid || 0;
  ok(t2 === E.ECONOMY.DAILY.cpu, `the computer's games stop at their daily allowance (${t2})`);
  ok(!v.match({ req: req(), kind: 'ranked', log: { mode: 'four' } }).ok, 'ranked is not paid from the device');
  console.log('unchecked matches: checked');
}
// rating and the tour
{ const [a, b, ra] = E.damaAfter(500, 500, true); ok(a - 500 === 500 - b && a - 500 > 100 && ra < 350, `rating: two new players move a lot, evenly, and are surer after (${a}, ${b}, ${Math.round(ra)})`);
  const [c, d] = E.damaAfter(1500, 1500, true, 50, 50); ok(c - 1500 >= 5 && c - 1500 <= 9 && c - 1500 === 1500 - d, `rating: two settled players move a few points (${c - 1500})`);
  const [e] = E.damaAfter(1500, 1800, true, 50, 50); ok(e - 1500 > c - 1500, 'rating: beating someone higher earns more');
  const [f] = E.damaAfter(1500, 1500, true, 50, 350); ok(f - 1500 < c - 1500, 'rating: a win over someone unknown counts for less');
  const [, g] = E.damaAfter(500, 110, false); ok(g >= E.ECONOMY.DAMA_FLOOR, 'rating: nobody below the floor');
  ok(E.rdNow(E.ECONOMY.RD_MIN, 365) > 200 && E.rdNow(E.ECONOMY.RD_MIN, 0) === E.ECONOMY.RD_MIN && E.rdNow(340, 9999) === E.ECONOMY.RD_MAX, 'rating: less sure after a long time away'); ok(E.tourPayout(1000) === 1800, 'tour: the pot less 10%'); }
// the free plan's way: a new account's first matches are queued, checked a slice at a time and paid at the end; a doctored
// one is turned down, and after that every match of the account is checked
{
  const v = vault({ CHECK_MATCHES: 'slices' }); v.init('h');
  const good = record('eight', {}), bad = JSON.parse(JSON.stringify(good));
  if (good.winner != null && good.shots.length > 1) {
    // (every shot made 5% harder - one alone sometimes ends the same, and the check passed it: a flaky test, 11-11)
    for (const s of bad.shots) if (s.V) s.V *= 1.05;
    const r1 = v.match({ req: req(), kind: 'cpu', log: good }), r2 = v.match({ req: req(), kind: 'cpu', log: bad });
    ok(r1.pending && r2.pending && v.me().coin === 0 && v.me().checking === 2, 'queued, nothing paid yet');
    let n = 0; while (v.work(150) && n < 100000) { n++; if (n % 40 === 0) v.job = null; }      // (now and then forgetting the replay in hand, as a restart would)
    const want = E.matchCoins('cpu', 'eight', good.points, good.winner === 0);
    ok(mc(v) === want && v.me().checking === 0, `paid after checking in ${n} slices: ${mc(v)} (want ${want})`);
    ok(!!v.get('caught'), 'the doctored match marks the account');
    for (let k = 0; k < 6; k++) v.match({ req: req(), kind: 'cpu', log: uncheckedLog(k) });
    ok(v.me().checking === 6, 'a caught account has every match checked');
    const u = vault({ CHECK_MATCHES: 'slices' }); u.init('h'); let queued = 0;
    const random = Math.random;
    try { for (let k = 0; k < 40; k++) { Math.random = () => k % 4 === 0 ? 0.1 : 0.99; if (u.match({ req: req(), kind: 'cpu', log: uncheckedLog(k, [3, 1]) }).pending) queued++; } } finally { Math.random = random; }
    // (CHECK_SHARE: a share on the free plan, every match on the paid one - owner 11-16)
    ok(E.ECONOMY.CHECK_SHARE >= 1 ? queued === 40 : queued >= 3 && queued < 30, `checked as CHECK_SHARE says (${queued} of 40, share ${E.ECONOMY.CHECK_SHARE})`);
    console.log(`sliced checking: ${n} slices for two matches, paid ${v.me().coin}; ${queued} of 40 ordinary matches picked for checking`);
  }
}
// A missing receipt, ownership write or payout must roll back the entire operation and remain retryable.
{
  const v = vault({ CHECK_MATCHES: 'false' }); v.init('h');
  const original = v.sql.exec.bind(v.sql), q = req(), log = uncheckedLog(100);
  v.sql.exec = (sql, ...args) => { if (sql.startsWith('INSERT INTO reqs')) throw new Error('receipt failed'); return original(sql, ...args); };
  let threw = false; try { v.match({ req: q, kind: 'cpu', log }); } catch (e) { threw = true; }
  v.sql.exec = original;
  ok(threw && v.me().coin === 0 && !v.sql.exec('SELECT * FROM match_claims').toArray().length, 'receipt failure rolls back payment and match identity');
  ok(v.match({ req: q, kind: 'cpu', log }).paid > 0, 'retry after receipt failure pays once');
  const balance = v.me().coin; v.match({ req: q, kind: 'cpu', log }); ok(v.me().coin === balance, 'same request remains idempotent');
  const it = E.CUES.find(c => c.rarity === 1), price = E.priceOf(it).coin; v.pay('test', price, 0);
  const before = v.me().coin, purchase = req();
  v.sql.exec = (sql, ...args) => { if (sql.startsWith('INSERT INTO owned')) throw new Error('ownership failed'); return original(sql, ...args); };
  threw = false; try { v.buy({ req: purchase, kind: 'cue', id: it.id }); } catch (e) { threw = true; }
  v.sql.exec = original;
  ok(threw && v.me().coin === before && !v.owns('cue', it.id), 'ownership failure rolls back coin debit');
  ok(v.buy({ req: purchase, kind: 'cue', id: it.id }).ok && v.me().coin === before - price, 'purchase retry succeeds once');
}
// Malformed new logs are rejected; corrupt rows from the old server cannot strand valid work behind them.
{
  const v = vault({ CHECK_MATCHES: 'slices' }); v.init('h');
  const malformed = uncheckedLog(200); malformed.shots[0] = null;
  ok(!v.match({ req: req(), kind: 'cpu', log: malformed }).ok && !v.me().checking, 'malformed log never enters queue');
  for (const log of ['{broken', JSON.stringify(malformed)]) v.sql.exec("INSERT INTO matches (at, kind, mode, log, status) VALUES (?, 'cpu', 'four', ?, 'checking')", Date.now(), log);
  const good = record('four', { target: 3, targets: [3, 3], tens: true });
  v.set('caught', 1); v.match({ req: req(), kind: 'cpu', log: good });
  let steps = 0; while (v.work(150) && steps++ < 100000) {}
  ok(!v.me().checking && mc(v) === E.matchCoins('cpu', 'four', good.points, good.winner === 0), 'corrupt rows rejected, next valid match paid');
  ok(v.sql.exec("SELECT * FROM matches WHERE status = 'rejected'").toArray().length === 2, 'corrupt rows retired');
  const retry = vault({ CHECK_MATCHES: 'slices' }); retry.init('h');
  retry.match({ req: req(), kind: 'friend', log: good });
  const pay = retry.pay.bind(retry); retry.pay = () => { throw new Error('temporary payout failure'); };
  let threw = false; try { retry.work(Infinity); } catch (e) { threw = true; }
  ok(threw && retry.me().coin === 0 && retry.me().checking === 1, 'alarm payout failure leaves match queued and wallet unchanged');
  retry.pay = pay; retry.work(Infinity); retry.work(Infinity);
  ok(retry.me().checking === 0 && mc(retry) === E.matchCoins('friend', 'four', good.points, good.winner === 0), 'alarm retry pays once');
  const clone = structuredClone(good); clone.points = [99, 99]; clone.winner = 1 - good.winner; clone.extra = 'ignored';
  clone.shots[0].s.balls[0][5] = [0, 0, 1, 0];
  ok(matchKey(clone) === matchKey(good), 'presentation fields and claimed outcome cannot change match identity');
  ok(logError({ ...good, mode: 'toString' }) && logError({ ...good, shots: [null] }), 'unknown mode and null shots rejected');
  // 4구 with a friend: 마이너스 점수 off and 후구 are rules of their own; only 후구 can end in a draw (no winner)
  const hugu = { ...good, opts: { ...good.opts, hugu: true } }, noMinus = { ...good, opts: { ...good.opts, minus: false } };
  ok(!logError(hugu) && !logError(noMinus) && logError({ ...good, opts: { ...good.opts, hugu: 'yes' } }), '4구 rule switches checked');
  ok(new Set([matchKey(good), matchKey(hugu), matchKey(noMinus)]).size === 3, '4구 rule switches make games of their own');
  ok(!logError({ ...hugu, winner: null }) && logError({ ...good, winner: null }), 'a draw only with 후구');
  // 스누커: its 22 balls are a shot's right shape (a ranked room took its first shot for a forged one - QA 11-20 R01)
  { const snap = { cue: 0, balls: Array.from({ length: 22 }, () => [0, 0, 1, 0, 0, [0, 0, 0, 1]]) };
    ok(!logError({ ...good, mode: 'snooker', opts: {}, shots: [{ aim: 0.1, V: 2, a: 0, b: 0, el: 0, s: snap }] }) && logError({ ...good, mode: 'snooker', opts: {}, shots: [{ aim: 0.1, V: 2, a: 0, b: 0, el: 0, s: { cue: 0, balls: snap.balls.slice(0, 16) } }] }), '스누커 shots: 22 balls'); }
  console.log('reward regressions: receipts, duplicate matches, corrupt queue and terminal checkpoints checked');
}
// ranked: the lobby pairs by rating (the range widening with the wait), and after a while seats a stand-in
{
  let t = 0; const L = new LobbyCore('eight', () => t, () => 20000);
  ok(L.ask({ acct: 'a', dama: 30, name: 'A', icon: 1 }).waiting, 'lobby: one alone waits');
  const b = L.ask({ acct: 'b', dama: 32, name: 'B', icon: 2 }); ok(b.room && b.seat === 0 && b.opp.name === 'A', 'lobby: two close in rating are paired at once');
  const a = L.ask({ acct: 'a', dama: 30, name: 'A', icon: 1 }); ok(a.room === b.room && a.seat === 1 && a.token !== b.token && a.seed === b.seed, 'lobby: the other hears the same room, its own seat');
  ok(L.ask({ acct: 'c', dama: 460, name: 'C' }).waiting && L.ask({ acct: 'd', dama: 760, name: 'D' }).waiting, 'lobby: far apart, they wait');
  // (11-16: the devices played the base rules while the room replayed the tier's - every ranked game ended 무효)
  { const T = E.ECONOMY.TIER_AT, F = new LobbyCore('four', () => 0, () => 20000); F.ask({ acct: 'p', dama: T[4] + 1, name: 'P' }); const y = F.ask({ acct: 'q', dama: T[4] + 3, name: 'Q' });
    const { sql, tx } = sqlOf(), R = new RoomCore(sql, () => {}, tx); R.init(F.lastInit);
    ok(y.rules && y.rules.target === 7 && y.rules.finish === 'three' && y.rules.ot && JSON.stringify(y.rules) === JSON.stringify(R.get('room').rules), `lobby: the devices are told the room's own rules (${JSON.stringify(y.rules)})`); }
  t = 5000; L.ask({ acct: 'c', dama: 460 }); t = 10000; L.ask({ acct: 'c', dama: 460 }); L.ask({ acct: 'd', dama: 760 }); t = 14000; L.ask({ acct: 'c', dama: 460 });
  t = 16000; ok(L.ask({ acct: 'd', dama: 760 }).waiting, 'lobby: 300 apart is still too far after 16 s');
  L.ask({ acct: 'c', dama: 460 }); t = 20000; L.ask({ acct: 'd', dama: 760 });
  t = 20500; const c = L.ask({ acct: 'c', dama: 460 }); ok(c.room && c.standIn && c.standIn.name && c.opp.name === c.standIn.name, 'lobby: a stand-in after waiting long');
  ok(c.standIn.version === 3 && c.standIn.dama === c.opp.dama && c.standIn.skill > 0.1 && c.standIn.skill < 0.25, 'lobby: the stand-in carries the displayed rating and its v3 ability');
  t = 40000; ok(L.ask({ acct: 'e', dama: 30 }).waiting && !L.wait.has('d'), 'lobby: one not heard from has left');
  // (an account in debug mode: the game at once - owner 12-05)
  { let u = 0; const D = new LobbyCore('nine', () => u, () => 20000); const g = D.ask({ acct: 'z', dama: 900, name: 'Z', debug: 1 });
    ok(g.room && g.standIn, 'lobby: debug mode, a stand-in at once'); }
  // each player's own wait before a stand-in (standInDelay - owner 12-05: within 30 s, mostly within 20): 80% 6-20 s, 20% 20-30 s
  { const n = 20000, ds = []; let s = 7; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let i = 0; i < n; i++) ds.push(standInDelay(rnd));
    const share = (a, b) => ds.filter(d => d >= a && d < b).length / n;
    ok(ds.every(d => d >= 6000 && d <= 30000) && STAND_IN_AFTER === 30000, 'stand-in wait: always 6-30 s');
    ok(Math.abs(share(6000, 20000) - 0.8) < 0.02 && Math.abs(share(20000, 30001) - 0.2) < 0.02,
      `stand-in wait: 80 / 20% (${[share(6000, 20000), share(20000, 30001)].map(x => (x * 100).toFixed(1)).join(' / ')})`);
    // a player asking every two seconds gets theirs at their own time, and one answer late by 10 s does not start it again
    let u = 0; const M = new LobbyCore('nine', () => u, () => 13000);
    for (; u < 13000; u += 2000) ok(M.ask({ acct: 'q', dama: 30, name: 'Q' }).waiting, 'stand-in wait: waits its own time');
    u = 23000; const got = M.ask({ acct: 'q', dama: 30, name: 'Q' });
    ok(got.room && got.standIn, 'stand-in wait: there at its time, a slow answer between'); }
  // what each has on reaches the other; a stand-in dresses too
  { const G = new LobbyCore('nine', () => 0); G.ask({ acct: 'g', dama: 30, name: 'G', gear: { cue: 'rose', ball: null, table: 'pool', trail: 'fire' } });
    const h = G.ask({ acct: 'h', dama: 30, name: 'H', gear: { cue: null, ball: 'disco', table: null, trail: null } });
    ok(h.opp.gear && h.opp.gear.cue === 'rose' && h.opp.gear.table === 'pool', 'lobby: the other player\'s gear comes with the room');
    ok(G.lastInit.seats.every(q => q.gear), 'lobby: the room is told both players\' gear'); }
  ok(c.opp.gear && ['cue', 'ball', 'table', 'trail'].every(k => k in c.opp.gear), 'lobby: a stand-in has gear on');
  // (11-21: the player card's face and title come with the gear - a stand-in wears known ones, or none)
  ok(['card', 'title'].every(k => k in c.opp.gear && (c.opp.gear[k] === null || (k === 'card' ? E.CARD_BGS : E.TITLES).some(q => q.id === c.opp.gear[k]))), 'lobby: a stand-in has a card face and title (known ones, or none)');
  console.log('ranked lobby: checked');
}
// ranked: a room - shots passed on and kept, the game played again, and the replay (not the devices) decides
{
  const H2 = E.createHighlights();
  // a ranked game the way two devices play it: the room's seed for the rack (and the 4구 roll-out), each shot by its seat
  function rankedGame(mode, seed, first) {
    const g = E.createGame(E.physicsFor(E.createPhysics, 'bar'), E.createAI);
    g.start(mode, ['A', 'B'], false, Object.assign({ rnd: E.seededRandom(seed), first, level: 2 }, E.rankedRules(mode, [30, 40]))   /* (the room's seats: 30 and 40 - roomOf) */); g.players[0].ai = g.players[1].ai = true; g.level = 2;
    if (mode === 'four') { g.rollOut(E.seededRandom((seed ^ 0x5bd1e995) >>> 0)); g.P.run(g.world, 40); g.world.ev = g.P.newEv(); }
    const msgs = [];
    while (!g.over && msgs.length < 300) {
      const p = g.aiPlan(), w = g.world;
      if (p.pos && g.placing) { const c = g.cueBall(); g.P.place(w, c.id, p.pos[0], p.pos[1]); }
      msgs.push({ seat: g.turn, m: { t: 'shot', n: msgs.length, shot: { s: JSON.parse(JSON.stringify(H2.snapshot(w))), aim: p.angle, V: p.V, a: p.a || 0, b: p.b || 0, el: p.el || 0, inHand: !!g.placing } } });
      g.beginShot(); g.P.strike(w, p.angle, p.V, p.a || 0, p.b || 0, p.el || 0); g.P.run(w, 40); g.resolve();
    }
    return { msgs, winner: g.over ? g.over.winner : null };
  }
  const roomOf = (mode, seed, first, standIn) => {
    const { sql, tx } = sqlOf(), sent = [[], []], R = new RoomCore(sql, (s, m) => (sent[s] || (sent[s] = [])).push(m), tx);
    R.init({ room: 'f'.repeat(32), mode, seed, first, standIn: standIn || null, seats: [{ acct: 'a'.repeat(32), token: 't0', name: 'A', icon: 0, dama: 30 }, { acct: standIn ? null : 'b'.repeat(32), token: 't1', name: 'B', icon: 1, dama: 40 }] });
    return { R, sent };
  };
  const finish = R => { let k = 0; while (R.work(500) && k < 100000) k++; return R.get('result'); };
  // quick emotes: a known one passes to the other seat, an unknown one and one too soon after the last do not
  { const { R, sent } = roomOf('four', 7, 0);
    R.message(0, { t: 'emote', id: 'poop' }); R.message(0, { t: 'emote', id: 'joy' }); R.message(1, { t: 'emote', id: '<b>hi</b>' });
    const got = sent[1].filter(m => m.t === 'emote');
    ok(got.length === 1 && got[0].id === 'poop' && got[0].seat === 0 && !sent[0].some(m => m.t === 'emote'), 'emote: one known, passed on once'); }
  // Only a real stand-in room accepts a resignation for its synthetic seat. A human cannot resign the opponent.
  // (a stand-in's resignation, sent by the human's device, is held to the game: at the start it is nowhere near behind,
  // so the device that sent it loses - see the farBehind checks below for one that holds)
  for (const [standIn, sender, as, loser, why] of [[null, 0, 1, 0], [null, 1, 0, 1], [{ name: 'S' }, 0, 1, 0, 'a resign that does not fit'], [{ name: 'S' }, 0, undefined, 0], [{ name: 'S' }, 1, 0, 1]]) {
    const { R } = roomOf('four', 7, 0, standIn);
    ok(R.message(sender, { t: 'resign', as }) === 'check', 'resign: server starts replay');
    const result = finish(R);
    ok(result.winner === 1 - loser && result.why === (why || 'resigned'), `resign: correct seat loses, including a stand-in (${result.why})`);
    ok(R.payouts().length === (standIn ? 1 : 2), 'resign: only real accounts are paid');
    // (12-29) nothing was played: no coins on either side, the game not counted - the rating moves all the same
    ok(result.coins.every(c => c === 0) && R.payouts().every(p => p.body.idle && p.body.coins === 0) && result.dama[loser] < result.dama[1 - loser] + 1e-9, `resign: a game given up with nothing played pays nothing (${JSON.stringify(result.coins)})`);
  }
  // when a stand-in may give up: its turn, far behind, late enough (game.js farBehind - the rule its own play follows)
  { const G = E.createGame(E.physicsFor(E.createPhysics, 'bar'), E.createAI); G.start('four', ['A', 'B'], false, { target: 5, first: 1, rnd: E.seededRandom(3) });
    G.turn = 1; Object.assign(G.players[0], { score: 4, shots: 6 }); Object.assign(G.players[1], { score: 0, shots: 5 });
    ok(standInMayResign(G), 'stand-in resign: allowed 0:4 of 5, late, on its turn');
    G.turn = 0; ok(!standInMayResign(G), 'stand-in resign: not on the other player\'s turn'); G.turn = 1;
    G.players[1].score = 2; ok(!standInMayResign(G), 'stand-in resign: not when it is close');
    G.players[1].score = 0; G.players[1].shots = 2; ok(!standInMayResign(G), 'stand-in resign: not this early'); }
  // New stroke families go through the same room log/replay as real ranked shots, including rotation and raised cues.
  for (const mode of ['eight', 'nine', 'four', 'three']) {
    const seed = 511, person = E.createAI(null).rankedPersonaFor(2000, E.seededRandom(41), { style: 'spinner' }), rules = E.rankedRules(mode, [30, 40]);
    const G = E.createGame(E.physicsFor(E.createPhysics, 'bar'), E.createAI), { R } = roomOf(mode, seed, 1, person);
    G.start(mode, ['A', 'B'], true, { ...rules, first: 1, rnd: E.seededRandom(seed), personas: [person, person] });
    G.aiRnd = E.seededRandom(seed ^ 0x2545f491);
    if (mode === 'four') { G.rollOut(E.seededRandom((seed ^ 0x5bd1e995) >>> 0)); G.P.run(G.world, 40); G.world.ev = G.P.newEv(); }
    let spun = false;
    for (let n = 0; n < 8 && !G.over; n++) {
      const who = G.turn, shot = G.aiPlan(), hand = !!G.placing;
      if (shot.pos) G.P.place(G.world, G.world.cue, ...shot.pos);
      if (shot.humanState) { if (!G.humanStates) G.humanStates = [null, null]; G.humanStates[who] = shot.humanState; }
      spun = spun || Math.hypot(shot.a, shot.b) > 0.1;
      R.message(0, { t: 'shot', n, as: who, shot: { s: JSON.parse(JSON.stringify(H2.snapshot(G.world))), aim: shot.angle, V: shot.V, a: shot.a, b: shot.b, el: shot.el, inHand: hand } });
      G.beginShot(); G.P.strike(G.world, shot.angle, shot.V, shot.a, shot.b, shot.el); G.P.run(G.world, 40); G.resolve();
    }
    R.message(0, { t: 'resign', as: 1 }); const res = finish(R);
    ok(spun, `human ${mode}: actual nonzero spin was recorded`);
    ok(res && res.why !== 'a shot that does not fit', `human ${mode}: new plans pass ranked replay`);
  }
  // 2:2 through the room: seats 0-3 shoot the sides' visits in turn (A1 B1 A2 B2), the host's device sends the computer's
  // shots 'as' its seat, the replay checks who shot and names the winning side; a shot from the wrong seat loses its side
  for (const mode of ['four', 'eight']) {
    const seed = 99, G = E.createGame(E.physicsFor(E.createPhysics, 'bar'), E.createAI), rules = E.inviteRules(mode, {});
    G.start(mode, ['A', 'B'], true, Object.assign({ rnd: E.seededRandom(seed), first: 0, team: true, level: 2 }, rules));
    if (mode === 'four') { G.rollOut(E.seededRandom((seed ^ 0x5bd1e995) >>> 0)); G.P.run(G.world, 40); G.world.ev = G.P.newEv(); }
    const { sql, tx } = sqlOf(), sent = {}, R = new RoomCore(sql, (s2, m) => (sent[s2] || (sent[s2] = [])).push(m), tx);
    R.init({ room: 'd'.repeat(32), mode, seed, first: 0, kind: 'invite', rules: {}, seats: [{ acct: 'a'.repeat(32), token: 't0', name: 'A1', dama: 1 }, { acct: 'b'.repeat(32), token: 't1', name: 'B1', dama: 1 },
      { acct: 'c'.repeat(32), token: 't2', name: 'A2', dama: 1 }, { acct: null, bot: true, level: 2, token: 't3', name: '컴퓨터' }] });
    const who = [];
    for (let n = 0; n < 150 && !G.over; n++) {
      const seat = G.shooter(), p = G.aiPlan(), w = G.world; who.push(seat);
      if (p.pos && G.placing) G.P.place(w, w.cue, p.pos[0], p.pos[1]);
      const msg = { t: 'shot', n, shot: { s: JSON.parse(JSON.stringify(H2.snapshot(w))), aim: p.angle, V: p.V, a: p.a || 0, b: p.b || 0, el: p.el || 0, inHand: !!G.placing } };
      if (seat === 3) R.message(0, Object.assign(msg, { as: 3 })); else R.message(seat, msg);
      G.beginShot(); G.P.strike(w, p.angle, p.V, p.a || 0, p.b || 0, p.el || 0); G.P.run(w, 40); G.resolve();
    }
    if (!G.over) { console.log(`2:2 ${mode}: did not finish (skipped)`); continue; }
    ok((who.every(x => x === 2) || (sent[2] || []).some(m => m.t === 'shot')) && (sent.w || []).some(m => m.t === 'shot'), `2:2 ${mode}: the seats take their turns, and every other seat hears each shot (${who.join('')} ${(sent[2] || []).length} ${(sent.w || []).length})`);
    [0, 1, 2].forEach(s2 => R.message(s2, { t: 'end' })); const res = finish(R);
    ok(res && res.winner === G.over.winner && res.why === 'ended' && res.coins.length === 4 && res.coins[3] === 0, `2:2 ${mode}: the replay names the winning side (${res && res.why} ${res && res.winner} vs ${G.over.winner} ${JSON.stringify(res && res.coins)})`);
    ok(R.payouts().length === 3 && R.payouts().every(q => q.body.won === (q.seat % 2 === G.over.winner)), `2:2 ${mode}: the three people are paid by their side`);
  }
  { const { sql, tx } = sqlOf(), R = new RoomCore(sql, () => {}, tx);
    R.init({ room: 'c'.repeat(32), mode: 'four', seed: 7, first: 0, kind: 'invite', rules: { target: 3 }, seats: [0, 1, 2, 3].map(i => ({ acct: String(i).repeat(32), token: 't' + i, name: 'P' + i, dama: 1 })) });
    const G = E.createGame(E.physicsFor(E.createPhysics, 'bar')); G.start('four', ['A', 'B'], false, { rnd: E.seededRandom(7), first: 0, team: true, target: 3 });
    G.rollOut(E.seededRandom((7 ^ 0x5bd1e995) >>> 0)); G.P.run(G.world, 40);
    // (seat 2 shooting the first visit, which is seat 0's)
    R.message(2, { t: 'shot', n: 0, shot: { s: JSON.parse(JSON.stringify(H2.snapshot(G.world))), aim: 0.3, V: 2, a: 0, b: 0, el: 0, inHand: false } });
    R.message(1, { t: 'resign' }); const res = finish(R);
    ok(res.winner === 1 && res.why === 'a shot that does not fit', `2:2: a shot from a seat whose turn it is not loses that side (${res.why})`); }
  for (const mode of ['eight', 'four']) {
    const seed = 4242, first = 1, G = rankedGame(mode, seed, first);
    if (G.winner == null) { console.log(`ranked ${mode}: the computers did not finish (skipped)`); continue; }
    const { R, sent } = roomOf(mode, seed, first);
    for (const x of G.msgs) R.message(x.seat, x.m);
    ok(sent[1 - G.msgs[0].seat].some(m => m.t === 'shot' && m.n === 0), `ranked ${mode}: a shot is passed to the other seat`);
    ok(R.message(0, { t: 'end' }) === null && R.message(1, { t: 'end' }) === 'check', `ranked ${mode}: both saying it ended starts the check`);
    const res = finish(R);
    ok(res && res.winner === G.winner && res.why === 'ended', `ranked ${mode}: the replay names the winner (${res && res.why})`);
    ok(res.coins[G.winner] > 0 && res.dama[G.winner] > [30, 40][G.winner], `ranked ${mode}: the winner is paid and gains rating`);
    const pay = R.payouts(); ok(pay.length === 2 && pay[G.winner].body.won && pay[G.winner].body.coins === res.coins[G.winner], `ranked ${mode}: both vaults are told`);
    const v = vault(); v.init('h'); const before = v.me().dama;
    v.ranked(pay[0].body); v.ranked(pay[0].body);
    ok(v.me().dama === before + pay[0].body.dama && mc(v) === pay[0].body.coins, `ranked ${mode}: a vault takes a room's result once (${mc(v)} ${pay[0].body.coins})`);
    // (owner 11-25, fair play: each person's ranked game kept with their account - their shots, how each was aimed)
    { const rec = pay[0].body.rec, mine = G.msgs.filter(x => x.m.t === 'shot' && x.seat === 0).length, g0 = v.adminGames({}), one = v.adminGames({ room: pay[0].body.room });
      ok(rec && rec.seat === 0 && rec.shots.length === mine && rec.bh.length === mine && rec.dd && rec.dd[0] === pay[0].body.dama && rec.oppPerson === true, `ranked ${mode}: the record has the seat's own shots (${rec && rec.shots.length}/${mine}) and both rating changes`);
      ok(g0.games.length === 1 && g0.games[0].shots === mine && one.ok && one.game.rec.shots.length === mine, `ranked ${mode}: the vault keeps the game once, and gives it to the admin`); }
    // a seat that moves a ball before its shot is caught by the replay, and loses
    if (G.msgs.length > 2) {
      const { R: R2 } = roomOf(mode, seed, first), j = G.msgs.findIndex((x, i) => i > 0 && x.seat === 1);
      if (j > 0) {
        G.msgs.forEach((x, i) => { const m = JSON.parse(JSON.stringify(x.m)); if (i === j) { const bs = m.shot.s.balls, b = bs.findIndex((q, k) => q[2] && k !== m.shot.s.cue); bs[b][0] += 0.02; } R2.message(x.seat, m); });
        R2.message(0, { t: 'end' }); R2.message(1, { t: 'end' }); const r2 = finish(R2);
        ok(r2.winner === 0 && r2.why === 'a shot that does not fit', `ranked ${mode}: a moved ball loses the game for the seat that sent it`);
      }
    }
  }
  // how a turn was aimed (RoomCore.aimSeen / aimTook): nudges, big swings, the device's own word held in bounds
  { const { sql, tx } = sqlOf(), R = new RoomCore(sql, () => {}, tx);
    R.aimSeen(0, 0); R.aimSeen(0, 0.001); R.aimSeen(0, 0.002); R.aimSeen(0, 0.3); R.aimSeen(0, 0.301);
    const bh = R.aimTook(0, 0.301, { think: 9e9, hid: 2 }), none = R.aimTook(0, 0, null);
    ok(bh.n === 5 && bh.fine === 3 && bh.big === 1 && bh.think === 600000 && bh.hid === 2 && none.n === 0, `the aim summary: ${JSON.stringify(bh)}`);
    const v = vault(); v.init('k'); v.keepGame('d'.repeat(32), 'four', true, 10, { shots: [] }); v.sql.exec(`UPDATE rgames SET at = ?`, Date.now() - 91 * 86400000); v.keepGame('e'.repeat(32), 'four', false, 0, { shots: [] });
    ok(v.adminGames({}).games.length === 1, 'a ranked record older than 90 days is let go'); }
  // the room replaying as the game is played (RoomCore.ahead, owner 11-22: results came late): the same result as the
  // check from the start, and at the end little is left to play; a moved ball is still caught; a resignation mid-game
  // still decided from the replay; no endless work on a log that ends in a timeout
  for (const mode of ['eight', 'four']) {
    const seed = 4242, first = 1, G = rankedGame(mode, seed, first); if (G.winner == null) continue;
    const keep = (R, k = 0) => { while (R.ahead(150) && k < 100000) k++; return k; };
    const { R } = roomOf(mode, seed, first); let during = 0;
    for (const x of G.msgs) { R.message(x.seat, x.m); during += keep(R); }
    R.message(0, { t: 'end' }); R.message(1, { t: 'end' });
    let left = 0; while (R.work(150) && left < 100000) left++;
    const res = R.get('result'), { R: R0 } = roomOf(mode, seed, first); for (const x of G.msgs) R0.message(x.seat, x.m); R0.message(0, { t: 'end' }); R0.message(1, { t: 'end' });
    let all = 0; while (R0.work(150) && all < 100000) all++; const res0 = R0.get('result');
    // (the jackpot is rolled at the end, by chance - economy.js jackpotOf: compared without it)
    const nojack = r => JSON.stringify(Object.assign({}, r, { coins: null, pay: (r.pay || []).map(p => p && { base: p.base, tier: p.tier, streak: p.streak }) }));
    ok(res && res.winner === G.winner && nojack(res) === nojack(res0), `ranked ${mode}, replayed during play: the same result as replayed at the end (${res && res.why})`);
    ok(left <= 2 && all > left && during > 0, `ranked ${mode}, replayed during play: little left at the end (${left} slices, against ${all})`);
    if (G.msgs.length > 2) {
      const { R: R2 } = roomOf(mode, seed, first), j = G.msgs.findIndex((x, i) => i > 0 && x.seat === 1);
      if (j > 0) {
        G.msgs.forEach((x, i) => { const m = JSON.parse(JSON.stringify(x.m)); if (i === j) { const bs = m.shot.s.balls, b = bs.findIndex((q, k) => q[2] && k !== m.shot.s.cue); bs[b][0] += 0.02; } R2.message(x.seat, m); keep(R2); });
        ok(R2.get('aheadBad', false) && R2.ahead(150) === false, `ranked ${mode}, replayed during play: stops at a shot that does not fit`);
        R2.message(0, { t: 'end' }); R2.message(1, { t: 'end' }); const r2 = finish(R2);
        ok(r2.winner === 0 && r2.why === 'a shot that does not fit', `ranked ${mode}, replayed during play: a moved ball still loses the game for the seat that sent it`);
      }
      const { R: R3 } = roomOf(mode, seed, first), half = G.msgs.slice(0, Math.max(1, G.msgs.length >> 1));
      for (const x of half) { R3.message(x.seat, x.m); keep(R3); }
      R3.message(0, { t: 'timeout', n: half.length }); ok(keep(R3) < 3 && R3.ahead(150) === false, `ranked ${mode}, replayed during play: a timeout at the end does not keep it busy`);
    }
  }
  // a seat that shoots out of turn loses; one that leaves and does not come back loses
  { const G = rankedGame('eight', 7, 0), { R } = roomOf('eight', 7, 0); R.message(G.msgs[0].seat, G.msgs[0].m); const m = JSON.parse(JSON.stringify(G.msgs[1] || G.msgs[0])); m.m.n = 1; R.message(G.msgs[0].seat, m.m); R.message(0, { t: 'resign' });
    const r = finish(R); ok(r.winner === 1 - G.msgs[0].seat, 'ranked: a shot out of turn loses'); }
  { const { R, sent } = roomOf('nine', 9, 0); ok(R.disconnected(1) && sent[0].some(m => m.t === 'away'), 'ranked: the other seat hears one has gone');
    const gone = R.get('gone'); gone[1] = Date.now() - RETURN_WITHIN - 1; R.set('gone', gone); ok(R.timers() === 'check', 'ranked: gone too long ends it');
    const r = finish(R); ok(r.winner === 0 && r.why === 'left', 'ranked: one who left loses'); }
  // a stand-in: its shots come from seat 0's device; rating moves as in any game; only the player's vault is told
  { const G = rankedGame('eight', 11, 0), { R } = roomOf('eight', 11, 0, { name: 'S', icon: 0, dama: 40, level: 2 });
    for (const x of G.msgs) R.message(0, Object.assign({}, x.m, { as: x.seat }));
    R.message(0, { t: 'end' }); const r = finish(R);
    if (G.winner != null) { const full = E.damaAfter(30, 40, G.winner === 0)[0] - 30;
      ok(r.winner === G.winner && r.dama[0] - 30 === full && R.payouts().length === 1, `ranked: a stand-in game counts like any (${r.why})`); } }
  // a stand-in the room plays (owner 11-25, RoomCore.standInPlan): the device sends its player's shots only; once the replay
  // has caught up the room plans the stand-in's and passes them on with how it lines up; a stand-in shot from the device
  // counts for nothing; the game ends with the replay's winner
  for (const mode of ['eight', 'four']) {
    const { sql, tx } = sqlOf(), sent = [[], []], R = new RoomCore(sql, (s, m) => (sent[s] || (sent[s] = [])).push(m), tx);
    const persona = Object.assign(E.createAI(null).rankedPersonaFor(35, E.seededRandom(5)), { rd: 150 });
    R.init({ room: 'e'.repeat(32), mode, seed: 99, first: 1, standIn: persona, siServer: true, seats: [{ acct: 'a'.repeat(32), token: 't0', name: 'A', icon: 0, dama: 30 }, { acct: null, token: 't1', name: persona.name, icon: 0, dama: 35 }] });
    R.connected(0);
    const g = E.createGame(E.physicsFor(E.createPhysics, 'bar'), E.createAI);
    g.start(mode, ['A', 'B'], false, Object.assign({ rnd: E.seededRandom(99), first: 1, level: 2 }, R.get('room').rules)); g.players[0].ai = true;
    if (mode === 'four') { g.rollOut(E.seededRandom((99 ^ 0x5bd1e995) >>> 0)); g.P.run(g.world, 40); g.world.ev = g.P.newEv(); }
    const drive = () => { for (let k = 0; k < 200000; k++) { if (R.ahead(500)) continue; return R.standInPlan(); } return false; };
    let n = 0, theirs = 0, lined = 0, ignored = true, said = null;
    while (!g.over && n < 300 && R.get('status') === 'playing') {
      const w = g.world;
      if (g.turn === 1) {
        said = drive(); const m = said === true ? sent[0].filter(q => q.t === 'shot' && q.n === n).pop() : null; if (!m) break;
        theirs++; if (m.plan && m.plan.preShot) lined++;
        H2.restore(w, m.shot.s); g.placing = null; g.beginShot(); g.P.strike(w, m.shot.aim, m.shot.V, m.shot.a, m.shot.b, m.shot.el); g.P.run(w, 40); g.resolve(); n++;
        continue;
      }
      const p = g.aiPlan(); if (p.pos && g.placing) g.P.place(w, g.cueBall().id, p.pos[0], p.pos[1]);
      const shot = { s: JSON.parse(JSON.stringify(H2.snapshot(w))), aim: p.angle, V: p.V, a: p.a || 0, b: p.b || 0, el: p.el || 0, inHand: !!g.placing };
      // (the device trying to play the stand-in's next turn for it: dropped)
      if (n === 2) { R.message(0, { t: 'shot', n: n + 1, shot, as: 1 }); R.message(0, { t: 'resign', as: 1 }); ignored = ignored && R.count() === n && R.get('status') === 'playing'; }
      R.message(0, { t: 'shot', n, shot }); g.beginShot(); g.P.strike(w, p.angle, p.V, p.a || 0, p.b || 0, p.el || 0); g.P.run(w, 40); g.resolve(); n++;
    }
    if (R.get('status') === 'playing') R.message(0, { t: 'end' });
    const res = finish(R);
    if (process.env.SI_LOG) console.log(`stand-in by the room, ${mode}: ${n} shots, ${theirs} by the room, ${res && res.why} ${res && res.winner}`);
    ok(theirs > 0 && lined === theirs, `stand-in by the room, ${mode}: the room plays the stand-in's turns and says how it lines up (${theirs} shots)`);
    ok(ignored, `stand-in by the room, ${mode}: a stand-in shot or resignation from the device counts for nothing`);
    ok(res && (g.over ? res.winner === g.over.winner && res.why === 'ended' : said === 'check' && res.why === 'resigned' && res.winner === 0), `stand-in by the room, ${mode}: the device's game and the room's agree (${res && res.why}, ${n} shots)`);
  }
  // Codex B11-B15: what a seat sends is held to the game
  { const G = rankedGame('eight', 7, 0), s0 = G.msgs[0].seat, play = (R, msgs) => { for (const x of msgs) R.message(x.seat, x.m); };
    const sendWith = (change, by) => { const { R, sent } = roomOf('eight', 7, 0); const m = JSON.parse(JSON.stringify(G.msgs[0].m)); change(m.shot); R.message(by == null ? s0 : by, m); return { R, sent }; };
    // B11: a seat cannot run out the other's clock
    { const { R } = roomOf('eight', 7, 0); R.message(1 - s0, { t: 'timeout', n: 0 }); R.message(s0, { t: 'resign' });
      const r = finish(R); ok(r.winner === s0 && r.why === 'a shot that does not fit', `B11: a timeout sent on the other's turn loses (${r.why})`); }
    { const { R } = roomOf('eight', 7, 0); R.message(s0, { t: 'timeout', n: 0 }); R.message(s0, { t: 'resign' });
      const r = finish(R); ok(r.winner === 1 - s0 && r.why === 'resigned', `B11: a seat's own timeout stands (${r.why})`); }
    // B12: the cue ball is the game's; one in hand goes on the cloth, clear, behind the head string on a break
    { const { R } = sendWith(sh => { sh.s.cue = 1; }); R.message(1 - s0, { t: 'resign' }); const r = finish(R);
      ok(r.winner === 1 - s0 && r.why === 'a shot that does not fit', `B12: another ball as the cue ball loses (${r.why})`); }
    for (const [x, y, what] of [[100, 0, 'off the table'], [0.2, 0, 'past the head string'], [null, null, 'on a ball']]) {
      const { R } = sendWith(sh => { const c = sh.s.balls[0]; if (x == null) { const o = sh.s.balls.find((b, k) => k && b[2]); c[0] = o[0]; c[1] = o[1]; } else { c[0] = x; c[1] = y; } });
      R.message(1 - s0, { t: 'resign' }); const r = finish(R);
      ok(r.winner === 1 - s0 && r.why === 'a shot that does not fit', `B12: a break's cue ball ${what} loses (${r.why})`);
    }
    { const { R } = sendWith(sh => { sh.s.balls[0][0] = -0.7; sh.s.balls[0][1] = 0.2; }); R.message(1 - s0, { t: 'resign' }); const r = finish(R);
      ok(r.why === 'resigned', `B12: a break's cue ball anywhere fair behind the string stands (${r.why})`); }
    // B13: a shot not of the right shape is not passed on, and the seat that sent it loses
    { const { R, sent } = roomOf('eight', 7, 0); ok(R.message(s0, { t: 'shot', n: 0, shot: { aim: 0, V: 2 } }) === 'check', 'B13: a bad shot ends the game at once');
      ok(!sent[1 - s0].some(m => m.t === 'shot'), 'B13: a bad shot is not passed on'); const r = finish(R);
      ok(r.winner === 1 - s0 && r.why === 'a shot that does not fit', `B13: the seat that sent a bad shot loses (${r.why})`); }
    { const { R, sent } = roomOf('eight', 7, 0); const m = JSON.parse(JSON.stringify(G.msgs[0].m)); m.shot.junk = 'x'.repeat(100); R.message(s0, m);
      const got = sent[1 - s0].find(q => q.t === 'shot'); ok(got && !('junk' in got.shot) && got.shot.by === s0, 'B13: only a shot\'s own fields are passed on, with who sent it'); }
    { const { R } = roomOf('eight', 11, 0, { name: 'S' }); const m = JSON.parse(JSON.stringify(G.msgs[0].m)); m.shot.s.cue = 1; R.message(0, Object.assign(m, { as: 0 }));
      R.message(0, { t: 'resign', as: 1 }); const r = finish(R); ok(r.winner === 1, `B13: a stand-in game's bad shot is its player's device's (${r.why})`); }
    // B14: no harder than the seat's cue at full gauge (a break: the break's own extra counts)
    const vTop = (cue, brk) => { const g = E.createGame(E.physicsFor(E.createPhysics, 'bar')); g.start('eight', ['A', 'B'], false, { rnd: E.seededRandom(7) }); g.isBreak = brk; const c = E.CUES.find(q => q.id === cue); return g.vOf(1) * (1 + ((c && c.stat.power) || 0) / 100); };
    const gearRoom = cue => { const { sql, tx } = sqlOf(), R = new RoomCore(sql, () => {}, tx);
      R.init({ room: 'f'.repeat(32), mode: 'eight', seed: 7, first: 0, seats: [0, 1].map(s => ({ acct: String(s).repeat(32), token: 't' + s, name: 'P' + s, icon: 0, dama: 30, gear: { cue } })) }); return R; };
    for (const [cue, V, fits] of [[null, vTop(null, true), true], ['breaker', vTop('breaker', true), true], [null, vTop('breaker', true), false], ['saber', vTop('saber', true) * 1.001, false]]) {
      const R = gearRoom(cue), m = JSON.parse(JSON.stringify(G.msgs[0].m)); m.shot.V = V; R.message(s0, m); R.message(1 - s0, { t: 'resign' }); const r = finish(R);
      ok((r.why === 'resigned') === fits, `B14: a break at ${V.toFixed(3)} m/s with ${cue || 'the usual cue'} ${fits ? 'stands' : 'loses'} (${r.why})`);
    }
    // (12-29) a cue the account does not own is only a look: it strikes no harder than the usual one
    { const { sql, tx } = sqlOf(), R = new RoomCore(sql, () => {}, tx);
      R.init({ room: 'f'.repeat(32), mode: 'eight', seed: 7, first: 0, seats: [0, 1].map(s => ({ acct: String(s).repeat(32), token: 't' + s, name: 'P' + s, icon: 0, dama: 30, gear: { cue: 'breaker', look: 1 } })) });
      const m = JSON.parse(JSON.stringify(G.msgs[0].m)); m.shot.V = vTop('breaker', true); R.message(s0, m); R.message(1 - s0, { t: 'resign' }); const r = finish(R);
      ok(r.why === 'a shot that does not fit' && r.winner === 1 - s0, `a cue not owned gives no power (${r.why})`);
      const { R: Q } = roomOf('eight', 7, 0); Q.message(s0, JSON.parse(JSON.stringify(G.msgs[0].m))); Q.message(1 - s0, { t: 'resign' }); const q = finish(Q);
      ok(q.coins[s0] > 0 && q.coins[1 - s0] === 0, `given up: who played is paid, who made no point is not (${JSON.stringify(q.coins)})`); }
    // B16 (5.0): no further from the cue ball's centre than any cue strikes (a cue with no strike limit, or the computer)
    for (const [a, fits] of [[0.78, true], [0.9, false]]) {
      const R = gearRoom(null), m = JSON.parse(JSON.stringify(G.msgs[0].m)); m.shot.a = a; m.shot.b = 0; R.message(s0, m); R.message(1 - s0, { t: 'resign' }); const r = finish(R);
      ok((r.why === 'resigned') === fits, `B16: a strike ${a} of the radius out ${fits ? 'stands' : 'loses'} (${r.why})`);
    }
    // B15: nothing from either for IDLE_AFTER while both are there - the seat whose turn it was loses
    { const { R } = roomOf('eight', 7, 0); R.connected(0); R.connected(1); play(R, G.msgs.slice(0, 1)); ok(R.timers() === null && R.idleIn() > IDLE_AFTER - 1000, 'B15: a turn just begun is not quiet');
      R.set('turnAt', Date.now() - IDLE_AFTER - 1); ok(R.timers() === 'check', 'B15: a turn gone quiet ends the game');
      const turn = (() => { const g = E.createGame(E.physicsFor(E.createPhysics, 'bar')); const rp = new Replay(R.log(), null, true); rp.advance(Infinity); return rp.g.turn; })();
      const r = finish(R); ok(r.winner === 1 - turn && r.why === 'idle', `B15: whose turn went quiet loses (${r.why})`); }
    { const { R } = roomOf('eight', 7, 0); R.connected(0); R.connected(1); R.disconnected(1); R.set('turnAt', Date.now() - IDLE_AFTER - 1);
      ok(R.idleIn() === null && R.timers() === null, 'B15: a seat away is the away rule\'s (RETURN_WITHIN), not the quiet turn\'s'); }
  }
  console.log('ranked rooms: checked');
  // 증강 당구's room: the table's vote, the steps after it, the game played again for the winner, no rating
  {
    const A = E.ARCADE, initArc = standIn => { const { sql, tx } = sqlOf(), sent = [[], []], R = new RoomCore(sql, (s, m) => (sent[s] || (sent[s] = [])).push(m), tx);
      R.init({ room: 'e'.repeat(32), mode: 'arcade', kind: 'arcade', seed: 77, first: 0, standIn: standIn || null, seats: [{ acct: 'a'.repeat(32), token: 't0', name: 'A', icon: 0, dama: 30 }, { acct: standIn ? null : 'b'.repeat(32), token: 't1', name: 'B', icon: 1, dama: 40 }] });
      return { R, sent }; };
    { const { R, sent } = initArc(); R.connected(0); R.connected(1);
      ok(R.arcIn() > A.VOTE_MS, 'arcade: the vote\'s clock runs once both are in');
      const G = rankedGame('arcade', 77, 0);
      R.message(G.msgs[0].seat, G.msgs[0].m); ok(R.count() === 0, 'arcade: no shot before the table is chosen');
      R.message(0, { t: 'card', step: 0, id: 'circle' }); R.message(0, { t: 'card', step: 0, id: 'penta' });
      ok(sent[1].some(m => m.t === 'carded' && m.seat === 0) && !sent[1].some(m => m.t === 'step'), 'arcade: a vote is heard as made, not what');
      R.message(1, { t: 'card', step: 0, id: 'penta' }); const sh = sent[0].find(m => m.t === 'step');
      ok(sh && ['circle', 'penta'].includes(sh.id) && sh.ids.join() === 'circle,penta' && sent[1].some(m => m.t === 'step' && m.id === sh.id), `arcade: two different votes, one of the two (${sh && sh.id})`);
      const d0 = A.cards(77, 1, 0), d1 = A.cards(77, 1, 1);
      R.message(0, { t: 'card', step: 2, id: A.cards(77, 2, 0)[0] }); ok(!R.get('arc').open, 'arcade: step 2 cannot come before step 1');
      const other = A.buffs.map(c => c.id).find(x => !d0.includes(x));
      R.message(0, { t: 'card', step: 1, id: other }); ok(!R.get('arc').open, 'arcade: a card not dealt to the seat is not taken');
      R.message(0, { t: 'card', step: 1, id: d0[1] }); ok(R.get('arc').open && sent[1].some(m => m.t === 'carded' && m.step === 1), 'arcade: the first card opens the step');
      R.message(1, { t: 'card', step: 1, id: d1[2] }); const pk = sent[0].find(m => m.t === 'step' && m.step === 1);
      ok(pk && pk.ids.join() === [d0[1], d1[2]].join() && pk.id == null && !R.get('arc').open, 'arcade: a pick - both hear the two');
      // a harder vote with one card missing closes on its clock: any of the three, and one card for both
      R.message(1, { t: 'card', step: 2, id: A.cards(77, 2, 1)[0] }); const a = R.get('arc'); a.open.by = Date.now() - 1; R.set('arc', a); R.timers();
      const p2 = sent[1].find(m => m.t === 'step' && m.step === 2); ok(p2 && A.cards(77, 2, 0).includes(p2.ids[0]) && p2.ids.includes(p2.id), 'arcade: a card not given in time is one of the three');
      for (const x of G.msgs) R.message(x.seat, x.m); R.message(0, { t: 'end' }); R.message(1, { t: 'end' });
      const r = finish(R); ok(G.winner != null && r.winner === G.winner && r.dama.join() === '30,40' && R.payouts().every(p => p.body.kind === 'arcade' && p.body.dama === 0), `arcade: the replay names the winner, no rating (${r.why})`); }
    { const { R, sent } = initArc({ name: 'S', icon: 0, dama: 40, level: 2 }); R.connected(0);
      ok(R.arcIn() != null, 'arcade: with a stand-in the vote starts when the player comes in');
      R.message(0, { t: 'card', step: 0, id: 'bumpy' }); ok(sent[0].some(m => m.t === 'step'), 'arcade: a stand-in\'s vote is the room\'s, there already');
      R.message(0, { t: 'card', step: 1, id: A.cards(77, 1, 0)[0] }); const pk = sent[0].find(m => m.t === 'step' && m.step === 1);
      ok(pk && A.cards(77, 1, 1).includes(pk.ids[1]), 'arcade: a stand-in picks one of its own three'); }
    { const { R } = initArc(); R.connected(0); R.connected(1); const a = R.get('arc'); a.open.by = Date.now() - 1; R.set('arc', a); R.timers();
      ok(A.shapes.some(c => c.id === R.get('arc').done[0].id), 'arcade: nobody voted in time - any of the three'); }
    console.log('arcade rooms: checked');
  }
  // the server's physics version is the engine's: a change to web/physics.js that moves PHYS_V there must move it here too
  ok(Number.isInteger(E.PHYS_V) && E.PHYS_V === PHYS_V, `physics version: engine ${E.PHYS_V}, server ${PHYS_V}`);
}

// a ranked game moves rating, an invite game does not; the break cue is not for sale
{
  const v = vault(); v.init('h');
  v.ranked({ room: '1'.repeat(32), mode: 'eight', won: true, coins: 10, dama: 3 }); v.ranked({ room: '3'.repeat(32), mode: 'eight', won: true, coins: 10, dama: 3, kind: 'invite' });
  ok(v.me().dama === E.ECONOMY.DAMA_START + 3 && v.me().drops === undefined, 'ranked: a win moves rating, an invite game none; no drops any more');
  // (owner 11-16: a rating for each family - 캐롬, 포켓, 스누커; a game moves its own; me().dama is the highest, the ticket the family's)
  { const w = vault(); w.init('h'); const S = E.ECONOMY.DAMA_START;
    w.ranked({ room: '5'.repeat(32), mode: 'four', won: true, coins: 0, dama: 40, rd: 200 }); w.ranked({ room: '6'.repeat(32), mode: 'snooker', won: false, coins: 0, dama: -20 });
    const d = w.me().damas;
    ok(d.carom === S + 40 && d.pocket === S && d.snooker === S - 20 && w.me().dama === S + 40 && w.me().rds.carom === 200, 'ranked: each family its own rating, the highest shown'); }
  // 승급전 (economy.js PROMO_*): crossing into 실버 stops just under it and opens the best of three; two wins reach it and shield it;
  // a series lost closes with nothing kept; a shielded loss keeps the floor
  { const w = vault(); w.init('h'); const T = E.ECONOMY.TIER_AT; let n = 10; const room = () => (n++).toString(16).padStart(32, '0');
    w.ranked({ room: room(), mode: 'eight', won: true, coins: 0, dama: T[1] - E.ECONOMY.DAMA_START + 30 });
    let m = w.me(); ok(m.damas.pocket === T[1] - 1 && m.promo.pocket && m.promo.pocket.to === 1, 'promo: opened just under the tier');
    w.ranked({ room: room(), mode: 'nine', won: false, coins: 0, dama: -10 }); w.ranked({ room: room(), mode: 'eight', won: true, coins: 0, dama: 10 });
    ok(w.me().promo.pocket.w === 1 && w.me().promo.pocket.l === 1 && w.me().damas.pocket <= T[1] - 1, 'promo: one each, still under');
    w.ranked({ room: room(), mode: 'eight', won: true, coins: 0, dama: 10 }); m = w.me();
    ok(!m.promo.pocket && m.damas.pocket >= T[1] && m.shield.pocket === E.ECONOMY.PROMO_SHIELD, 'promo: two wins - the tier, shielded');
    w.ranked({ room: room(), mode: 'eight', won: false, coins: 0, dama: -200 }); m = w.me();
    ok(m.damas.pocket === T[1] && m.shield.pocket === E.ECONOMY.PROMO_SHIELD - 1, 'shield: a loss under the floor keeps the floor');
    const v2 = vault(); v2.init('h'); v2.ranked({ room: room(), mode: 'four', won: true, coins: 0, dama: 400 }); v2.ranked({ room: room(), mode: 'four', won: false, coins: 0, dama: -5 }); v2.ranked({ room: room(), mode: 'three', won: false, coins: 0, dama: -5 });
    ok(!v2.me().promo.carom && v2.me().damas.carom < T[1] && v2.me().promoLast.what === 'failed', 'promo: two losses close it, nothing kept'); }
  ok(!v.buy({ req: req(), kind: 'cue', id: 'breaker' }).ok, 'the break cue is not for sale');
  console.log('ranked wins: checked');
}
// lessons: every 8볼 lesson done at its top level - each proof (seed, table, shot) played again - pays the coins and the
// break cue, once; a missing or doctored proof pays nothing
// signing up, the nickname, the tutorial's prize, the progress kept for other devices
{ const v = vault(); v.init('h'); const c0 = v.me().coin, d0 = v.me().dia;
  const j1 = v.joinPrize(), j2 = v.joinPrize();
  const P = E.ECONOMY.SIGNUP_PRIZE; ok(j1.paid && j1.paid.coin === P.coin && j1.paid.dia === P.dia && j2.paid === null && v.me().coin === c0 + P.coin && v.me().dia === d0 + P.dia && v.me().joined, 'signup: its prize once');
  ok(!v.nick({ nick: 'a' }).ok && !v.nick({ nick: '열한글자넘는긴닉네임이다' }).ok && v.nick({ nick: '  당구   왕 ' }).ok && v.me().nick === '당구 왕', 'signup: a nickname of 2 to 10 characters, spaces closed up');
  const t1 = v.tutorial({ req: req() }), t2 = v.tutorial({ req: req() });
  ok(t1.paid === E.ECONOMY.TUTORIAL_PRIZE.coin && t1.item.id === 'maple' && v.owns('cue', 'maple') && t2.paid === 0 && v.me().tut, 'tutorial: its prize once (the maple cue)');
  ok(v.save({ data: { a: 1 } }).ok && v.me().save.a === 1 && !v.save({ data: { x: 'y'.repeat(17000) } }).ok, 'save: kept, not too big'); }
{ const v = vault(); v.init('h'); const r = v.lessons({ req: req(), vol: 'eight', proofs: {} });
  ok(!r.ok && v.me().coin === 0 && !v.owns('cue', 'breaker'), `lessons: nothing without every lesson done (${r.why})`);
  const D = E.createDrills(), ids = D.list.filter(d => d.make && d.vol === 'eight').map(d => d.id), proofs = {};
  for (const id of ids) {
    // as the app does it: a seed, the layout made from it at the top level, its reference shot struck
    const seed = 1234567 + id.length, g = E.createGame(E.physicsFor(E.createPhysics, 'club')); g.start('practice', ['A', ''], false, {});
    const L = D.make(id, g.P, D.LEVELS, E.seededRandom(seed), g.vOf);
    proofs[id] = { table: 'club', seed, shot: { aim: L.demo.angle, V: g.vOf(L.demo.power), a: L.demo.a, b: L.demo.b, el: 0 } };
  }
  const bad = JSON.parse(JSON.stringify(proofs)); bad[ids[0]].shot.aim += 0.3;
  ok(!v.lessons({ req: req(), vol: 'eight', proofs: bad }).ok && !v.owns('cue', 'breaker'), 'lessons: a shot that does not do it pays nothing');
  const q = req(), r1 = v.lessons({ req: q, vol: 'eight', proofs }), r2 = v.lessons({ req: req(), vol: 'eight', proofs });
  ok(r1.ok && r1.paid === E.ECONOMY.LESSON_PRIZE.eight.coin && v.owns('cue', 'breaker') && v.me().prizes.includes('eight') && r2.ok && r2.paid === 0 && mc(v) === E.ECONOMY.LESSON_PRIZE.eight.coin,
    `lessons: every lesson done pays once, with the break cue (${r1.why || ''})`);
  console.log(`lessons: checked (${ids.length} for 8볼)`); }
// invites: a code, the friend joins, both get the same room; a stranger cannot take a taken code
{
  const I = new InviteCore(), host = { acct: 'h'.repeat(32), dama: 30, name: 'H', icon: 0, mode: 'three', rules: { target: 3, cushions: 1, junk: 9 } };
  const o = I.open(host); ok(o.ok && /^[A-Z2-9]{6}$/.test(o.code) && o.rules.target === 3 && o.rules.cushions === 1 && !('junk' in o.rules), 'invite: a code, with the host\'s rules kept to what the game offers');
  ok(I.ask(host.acct, o.code).waiting, 'invite: the host waits');
  ok(!I.join(host, o.code).ok, 'invite: not one\'s own code'); ok(!I.join({ acct: 'x'.repeat(32) }, 'ZZZZZZ').ok, 'invite: no such code');
  ok(I.peek(o.code).mode === 'three', 'invite: the code says its game');
  const G = { acct: 'g'.repeat(32), dama: 50, name: 'G', icon: 1 }, g0 = I.join(G, o.code), w0 = I.ask(host.acct, o.code);
  ok(g0.waiting && g0.seat === 1 && w0.waiting && w0.seats[1].name === 'G' && w0.seats[1].ready === false, 'invite: a friend takes the seat and waits - not started as they come (owner 11-10)');
  ok(I.start(host.acct, o.code).why === 'not ready' && !I.start(G.acct, o.code).ok, 'invite: only the host starts, and not before the friend is ready');
  ok(I.ready1(G.acct, o.code, true).seats[1].ready && I.ask(host.acct, o.code).seats[1].ready, 'invite: the host sees the friend ready');
  const h = I.start(host.acct, o.code), g = I.ask(G.acct, o.code);
  ok(h.ok && h.init && g.seat === 1 && h.seat === 0 && h.room === g.room && h.token !== g.token && g.opp.name === 'H' && h.opp.name === 'G', 'invite: the host starts; both in the same room');
  ok(!I.join({ acct: 'z'.repeat(32) }, o.code).ok, 'invite: a taken code');
  // the host sends a friend away: the seat is free again and they cannot take it back
  { const K = new InviteCore(), o4 = K.open(host), f = { acct: 'f'.repeat(32), dama: 1, name: 'F' };
    K.join(f, o4.code); ok(!K.kick(f.acct, o4.code, 1).ok && K.kick(host.acct, o4.code, 1).ok && !K.ask(host.acct, o4.code).seats[1], 'invite: the host sends a friend away');
    ok(K.join(f, o4.code).why === 'kicked' && K.ask(f.acct, o4.code).why === 'kicked' && K.join({ acct: 'e'.repeat(32), name: 'E' }, o4.code).waiting, 'invite: sent away, they cannot come back; another can'); }
  const { sql, tx } = sqlOf(), R = new RoomCore(sql, () => {}, tx); R.init(h.init);
  ok(R.state(0).kind === 'invite' && R.state(0).rules.target === 3 && R.log().opts.cushions === 1, 'invite: the room plays the host\'s rules');
  R.message(1, { t: 'resign' }); let k = 0; while (R.work(500) && k < 1000) k++;
  const res = R.get('result'), pay = R.payouts();
  ok(res.winner === 0 && res.dama[0] === 30 && res.dama[1] === 50 && pay.every(p => p.body.kind === 'invite' && p.body.dama === 0), 'invite: no rating moves');
  const o2 = I.open(host), o3 = I.open(Object.assign({}, host, { mode: 'eight' })); ok(o2.code === o3.code && I.peek(o3.code).mode === 'eight', 'invite: a host keeps one code, opened again with new rules');
  // the list of open rooms: only listed ones, never their codes; a password guards taking one from the list
  { const L = new InviteCore(), a = L.open({ acct: 'a'.repeat(32), dama: 500, name: 'A', mode: 'eight', listed: true }), b = L.open({ acct: 'b'.repeat(32), dama: 600, name: 'B', mode: 'four', listed: true, pw: '1234' });
    L.open({ acct: 'c'.repeat(32), dama: 700, name: 'C', mode: 'nine' });
    const ls = L.list().rooms; ok(ls.length === 2 && ls.every(r => /^[0-9a-f]{12}$/.test(r.id) && !('code' in r)) && ls.find(r => r.host.name === 'B').lock && !ls.find(r => r.host.name === 'A').lock, 'invite: the list has the listed rooms, by id, locked or not');
    const rb = ls.find(r => r.host.name === 'B'), ra = ls.find(r => r.host.name === 'A');
    ok(!L.byId(rb.id, '0000').ok && L.byId(rb.id, '0000').why === 'wrong password' && L.byId(rb.id, '1234').code === b.code && L.byId(ra.id).code === a.code, 'invite: a password guards a room taken from the list');
    for (let i = 0; i < 12; i++) L.byId(rb.id, 'x'); ok(L.byId(rb.id, '1234').why === 'locked', 'invite: too many wrong passwords close it to the list');
    L.join({ acct: 'g'.repeat(32), dama: 500, name: 'G' }, a.code); L.ready1('g'.repeat(32), a.code, true);
    const jr = L.start('a'.repeat(32), a.code), l2 = L.list().rooms, pa = l2.find(r => r.id === ra.id);
    ok(l2.length === 2 && pa.playing && pa.guest.name === 'G' && l2[l2.length - 1] === pa && L.byId(ra.id).why === 'playing', 'invite: a game being played stays in the list, last, as playing, not to be joined');
    // watching it: the room and the watchers' key, with the password where there is one; never while waiting
    const wa = L.watch(ra.id); ok(wa.ok && wa.room === jr.room && /^[0-9a-f]{32}$/.test(wa.watch) && L.watch(rb.id, '1234').why === 'not playing', 'invite: a game being played can be watched, a waiting room not');
    ok(L.ended(jr.room).ok && !L.list().rooms.some(r => r.id === ra.id) && L.watch(ra.id).why === 'no such room', 'invite: a game ended leaves the list');
    ok(ls.find(r => r.host.name === 'A').title === 'A의 방', 'invite: a room is named after its host unless named'); }
  // a host away (a hidden page cannot ask): off the list and not to be joined, but back within ten minutes, the same code
  { let t = 0; const L = new InviteCore(() => t), h = { acct: 'h'.repeat(32), dama: 500, name: 'H', mode: 'four', listed: true, title: '  한판 붙자 ' };
    const o = L.open(h); ok(L.list().rooms[0].title === '한판 붙자', 'invite: a room keeps the name given');
    t = 31000; ok(!L.list().rooms.length && L.join({ acct: 'g'.repeat(32), name: 'G' }, o.code).why === 'away', 'invite: a host away is off the list and cannot be joined');
    t = 5 * 60000; ok(L.ask(h.acct, o.code).waiting && L.list().rooms.length === 1 && L.open(h).code === o.code, 'invite: back within ten minutes, the same code');
    t = 20 * 60000; ok(!L.peek(o.code).ok, 'invite: away too long, the code is gone'); }
  // a locked game being watched asks its password; a player starting another game takes the old one off the list; a room
  // that never says it ended leaves the list in WATCH_KEEP
  { let t = 0; const L = new InviteCore(() => t), h = { acct: 'h'.repeat(32), dama: 500, name: 'H', mode: 'eight', listed: true, pw: '77' };
    const o = L.open(h), id = L.list().rooms[0].id; L.join({ acct: 'g'.repeat(32), dama: 400, name: 'G' }, o.code); L.ready1('g'.repeat(32), o.code, true); L.start(h.acct, o.code);
    ok(L.watch(id, '1').why === 'wrong password' && L.watch(id, '77').ok, 'invite: watching a locked game takes its password');
    L.open(Object.assign({}, h, { pw: '' })); ok(L.list().rooms.length === 1 && !L.list().rooms[0].playing, 'invite: the host opening again takes the old game off the list');
    const o2 = L.list().rooms[0], c2 = L.byId(o2.id).code; L.join({ acct: 'k'.repeat(32), dama: 400, name: 'K' }, c2); L.ready1('k'.repeat(32), c2, true); L.start(h.acct, c2);
    t = 44 * 60000; ok(L.list().rooms.length === 1, 'invite: a game being played stays a while'); t = 46 * 60000; ok(!L.list().rooms.length, 'invite: and not for ever'); }
  // the room: a watcher's key lets in to watch (not to play); watchers hear the shots, aims, emotes and the result
  { const { sql, tx } = sqlOf(), sent = { 0: [], 1: [], w: [] }, R = new RoomCore(sql, (s, m) => (sent[s] || (sent[s] = [])).push(m), tx);
    R.init({ room: 'e'.repeat(32), watch: 'w'.repeat(32), mode: 'four', seed: 5, first: 0, kind: 'invite', rules: { target: 3 }, seats: [{ acct: 'a'.repeat(32), token: 't0', name: 'A', icon: 0, dama: 30 }, { acct: 'b'.repeat(32), token: 't1', name: 'B', icon: 1, dama: 40 }] });
    ok(R.watches('w'.repeat(32)) && !R.watches('t0') && !R.watches('') && R.seatOf('w'.repeat(32)) < 0, 'room: the watch key watches and is no seat');
    R.message(0, { t: 'aim', aim: 1, power: 0.5 }); R.message(1, { t: 'emote', id: 'fire' }); R.message(0, { t: 'timeout', n: 0 });
    const ws = R.watchState(); ok(ws.watch && ws.seat === -1 && ws.seats.length === 2 && ws.seats[1].name === 'B' && !('token' in ws.seats[0]) && !('acct' in ws.seats[0]) && ws.shots.length === 1, 'room: a watcher hears both players and every shot');
    ok(['aim', 'emote', 'timeout'].every(t => sent.w.some(m => m.t === t)), 'room: watchers hear the aims, emotes and shots');
    R.message(0, { t: 'resign' }); let k = 0; while (R.work(500) && k++ < 1e5); ok(sent.w.some(m => m.t === 'result' && m.seat === -1), 'room: watchers hear the result'); }
  // which pages may call (owner 11-16: a copy of the site elsewhere may not): ours, the app's file page, a developer's machine
  ok(originOk('https://danguuu.com') && originOk('null') && originOk(null) && originOk('http://localhost:8787') && !originOk('https://danguuu.co') && !originOk('https://evil.example')
    && !originOk('http://localhost.evil.example') && originOk('http://x.test', { ORIGINS_EXTRA: 'http://x.test' }), 'origins: ours and the app answered, other pages not');
  // 다시 하기 (owner 11-15): after a friend's game, every player asking opens the next room - the loser begins; one leaving tells the other
  { const { sql, tx } = sqlOf(), sent = { 0: [], 1: [], w: [] }, R = new RoomCore(sql, (s, m) => (sent[s] || (sent[s] = [])).push(m), tx);
    R.init({ room: 'f'.repeat(32), mode: 'four', seed: 5, first: 0, kind: 'invite', rules: { target: 10, hugu: true }, seats: [{ acct: 'a'.repeat(32), token: 't0', name: 'A', dama: 30 }, { acct: 'b'.repeat(32), token: 't1', name: 'B', dama: 40 }] });
    ok(R.message(0, { t: 'again' }) == null && !R.get('again'), 'again: not while the game is played');
    R.message(1, { t: 'resign' }); let k = 0; while (R.work(500) && k++ < 1e5);
    ok(R.message(0, { t: 'again' }) == null && sent[1].some(m => m.t === 'again' && m.want[0] && !m.want[1]), 'again: one asking is told to the other');
    ok(R.state(1).again[0] === true, 'again: a device coming back hears who has asked');
    ok(R.message(1, { t: 'again' }) === 'again' && R.message(1, { t: 'again' }) == null, 'again: both asking opens the next room, once');
    const x = R.nextInit(); ok(/^[0-9a-f]{32}$/.test(x.room) && x.room !== 'f'.repeat(32) && x.first === 1 && x.kind === 'invite' && x.seats[0].token === 't0' && x.rules.target === 10, `again: the next room - new, the same seats and rules, the loser begins (${x.first})`);
    R.nextGo(x); ok(sent[0].some(m => m.t === 'next' && m.room === x.room) && sent[1].some(m => m.t === 'next' && m.seed === x.seed), 'again: both told where');
    const { sql: q2, tx: t2 } = sqlOf(), R2 = new RoomCore(q2, () => {}, t2); ok(R2.init(x) && R2.seatOf('t1') === 1 && R2.get('status') === 'playing', 'again: the next room opens with the same tokens');
    const { sql: q3, tx: t3 } = sqlOf(), s3 = { 0: [], 1: [], w: [] }, R3 = new RoomCore(q3, (s, m) => s3[s].push(m), t3);
    R3.init({ room: '9'.repeat(32), mode: 'eight', seed: 5, first: 0, kind: 'ranked', seats: [{ acct: 'a'.repeat(32), token: 't0', name: 'A', dama: 30 }, { acct: 'b'.repeat(32), token: 't1', name: 'B', dama: 40 }] });
    R3.message(1, { t: 'resign' }); k = 0; while (R3.work(500) && k++ < 1e5);
    // (재대결 - owner 12-06: a ranked game too; both asking opens the next ranked room, the loser marked for 복수 성공)
    ok(R3.message(0, { t: 'again' }) == null && s3[1].some(m => m.t === 'again' && m.want[0]), 'rematch: a ranked game may be played again - one asking told to the other');
    ok(R3.message(1, { t: 'again' }) === 'again', 'rematch: both asking opens the next');
    const x3 = R3.nextInit(); ok(x3.kind === 'ranked' && x3.chain === 1 && x3.rev === 1 && x3.first === 1, `rematch: ranked again, chained, the loser marked (${x3.kind} ${x3.chain} ${x3.rev})`);
    { const { sql: q5, tx: t5 } = sqlOf(), s5 = { 0: [], 1: [], w: [] }, R5 = new RoomCore(q5, (s, m) => s5[s].push(m), t5); R5.init(Object.assign({}, x3, { chain: E.ECONOMY.REMATCH_MAX }));
      // (who wins here has to have played: seat 1's break, then seat 0 gives up - 12-29)
      { const g = startGame(R5.log(), true), b = E.createHighlights().snapshot(g.world); R5.message(1, { t: 'shot', n: 0, shot: { s: JSON.parse(JSON.stringify(b)), aim: 0, V: 5, a: 0, b: 0, el: 0, inHand: true } }); ok(R5.count() === 1, 'rematch: the break taken'); }
      R5.message(0, { t: 'resign' }); let j = 0; while (R5.work(500) && j++ < 1e5);
      ok(R5.message(0, { t: 'again' }) == null && s5[0].some(m => m.t === 'again' && m.cap), `rematch: at most ${E.ECONOMY.REMATCH_MAX} more in a row`);
      ok(R5.get('result').pay[1].bonus.some(b => b.id === 'revenge') && R5.get('result').pay[0] === null, 'rematch: who lost and then won gets 복수 성공'); }
    { const { sql: q6, tx: t6 } = sqlOf(), s6 = { 0: [], 1: [], w: [] }, R6 = new RoomCore(q6, (s, m) => s6[s].push(m), t6);
      R6.init({ room: '6'.repeat(32), mode: 'eight', seed: 5, first: 0, kind: 'ranked', standIn: { name: 'S', dama: 40 }, seats: [{ acct: 'a'.repeat(32), token: 't0', name: 'A', dama: 30 }, { token: 't1', name: 'S', dama: 40 }] });
      R6.message(0, { t: 'resign' }); let j = 0; while (R6.work(500) && j++ < 1e5);
      ok(R6.message(0, { t: 'again' }) === 'again' && R6.nextInit().standIn, 'rematch: a stand-in always asks - the same stand-in again'); }
    const { sql: q4, tx: t4 } = sqlOf(), s4 = { 0: [], 1: [], w: [] }, R4 = new RoomCore(q4, (s, m) => s4[s].push(m), t4);
    R4.init({ room: '8'.repeat(32), mode: 'eight', seed: 5, first: 0, kind: 'invite', rules: {}, seats: [{ acct: 'a'.repeat(32), token: 't0', name: 'A', dama: 30 }, { acct: 'b'.repeat(32), token: 't1', name: 'B', dama: 40 }] });
    R4.message(1, { t: 'resign' }); k = 0; while (R4.work(500) && k++ < 1e5); R4.disconnected(1); ok(s4[0].some(m => m.t === 'again' && m.left === 1), 'again: leaving the result is told to the other'); }
  // ranked by tier (owner 11-15): the room's rules are the higher tier's
  { const T = E.ECONOMY.TIER_AT, { sql, tx } = sqlOf(), R = new RoomCore(sql, () => {}, tx);
    R.init({ room: '7'.repeat(32), mode: 'four', seed: 5, first: 0, seats: [{ acct: 'a'.repeat(32), token: 't0', name: 'A', dama: 500 }, { acct: 'b'.repeat(32), token: 't1', name: 'B', dama: T[4] + 5 }] });
    const ru = R.get('room').rules; ok(ru.target === 7 && ru.finish === 'three' && ru.hugu && ru.ot, `ranked rules: a bronze against a diamond plays the diamond's (${JSON.stringify(ru)})`); }
  // 2:2: friends take seats as they come, the host gives the computer a seat and starts; everyone seated hears the room
  { const L = new InviteCore(), host = { acct: 'h'.repeat(32), dama: 500, name: 'H', mode: 'four', listed: true, size: 4 };
    const o = L.open(host); ok(o.size === 4 && o.seats.length === 4 && o.seats[0].name === 'H' && !o.seats[1], 'invite 2:2: a room for four, the host in seat 0');
    const j1 = L.join({ acct: 'a'.repeat(32), dama: 400, name: 'A' }, o.code), j2 = L.join({ acct: 'b'.repeat(32), dama: 410, name: 'B' }, o.code);
    ok(j1.waiting && j1.seat === 1 && j2.seat === 2 && L.ask('a'.repeat(32), o.code).seats[2].name === 'B', 'invite 2:2: friends take seats in turn and see the others');
    ok(!L.start(host.acct, o.code).ok && L.start(host.acct, o.code).why === 'not full', 'invite 2:2: not started with an empty seat');
    ok(!L.bot('a'.repeat(32), o.code, 3, 2).ok && L.bot(host.acct, o.code, 1, 2).why === 'taken' && L.bot(host.acct, o.code, 3, 2).seats[3].bot === 2, 'invite 2:2: only the host puts the computer in an empty seat');
    ok(L.list().rooms.length === 0, 'invite 2:2: a full room waiting to start is not offered to others');
    ok(L.join({ acct: 'c'.repeat(32), dama: 410, name: 'C' }, o.code).why === 'full', 'invite 2:2: a full room takes nobody else');
    ok(L.start(host.acct, o.code).why === 'not ready', 'invite 2:2: not started before the friends are ready');
    L.ready1('a'.repeat(32), o.code, true); L.ready1('b'.repeat(32), o.code, true);
    const st = L.start(host.acct, o.code);
    ok(st.ok && st.init.seats.length === 4 && st.init.seats[3].bot && st.seat === 0 && st.team.length === 4, 'invite 2:2: the host starts; the room has four seats, one the computer\'s');
    const ga = L.ask('a'.repeat(32), o.code), gb = L.join({ acct: 'b'.repeat(32), dama: 410, name: 'B' }, o.code);
    ok(ga.room === st.room && ga.seat === 1 && gb.seat === 2 && ga.token !== gb.token, 'invite 2:2: each friend hears the room and their own seat');
    const ls = L.list().rooms; ok(ls.length === 1 && ls[0].playing && ls[0].names.join() === 'H,A,B,컴퓨터', 'invite 2:2: the game being played is in the list with all four'); }
  console.log('invites: checked');
}
// online games (Codex B04-B07): the room's table; a room heard of only once open, and a failed one undone; a new search
// never lands in an old room; a seat that never comes in loses in its time
{
  let t = 0; const L = Object.assign(new LobbyCore('eight', () => t, () => 20000), { deferReady: true });
  L.ask({ acct: 'a', dama: 30, name: 'A', seek: 's1' }); const b = L.ask({ acct: 'b', dama: 31, name: 'B', seek: 's2' });
  ok(b.room && b.table === ROOM_TABLE && L.lastInit.room === b.room, 'online: the pair hears the room\'s table');
  ok(L.ask({ acct: 'a', dama: 30, name: 'A', seek: 's1' }).waiting, 'online: the other hears "waiting" while the room is being opened');
  L.unpair(b.room); const re = L.ask({ acct: 'a', dama: 30, name: 'A', seek: 's1' });
  ok(re.room && re.room !== b.room && L.lastInit.room === re.room, 'online: a room that could not open is undone - the two are paired again into a new one');
  const c = L.lastInit.room; L.ready(c); const a2 = L.ask({ acct: 'a', dama: 30, name: 'A', seek: 's1' });
  ok(a2.room === c, 'online: once open, the same search hears it (again, if its answer was lost)');
  const a3 = L.ask({ acct: 'a', dama: 30, name: 'A', seek: 's9' }); ok(a3.waiting && !a3.room, 'online: a new search does not land in the old room');
  const I = Object.assign(new InviteCore(), { deferReady: true }), op = I.open({ acct: 'h', dama: 30, name: 'H', mode: 'nine' });
  I.join({ acct: 'g', dama: 30, name: 'G' }, op.code); I.ready1('g', op.code, true);
  const j = I.start('h', op.code); ok(j.ok && j.init && I.ask('h', op.code).waiting, 'invite: the host hears "waiting" while the room opens');
  I.unjoin(op.code); ok(I.start('h', op.code).init, 'invite: a room that could not open may be started again');
  I.ready(op.code); ok(I.ask('h', op.code).room && I.ask('h', op.code).table === ROOM_TABLE, 'invite: then the host hears the room');
  const { sql, tx } = sqlOf(), R = new RoomCore(sql, () => {}, tx), seats = [{ acct: 'a'.repeat(32), token: 't0', name: 'A', dama: 30 }, { acct: 'b'.repeat(32), token: 't1', name: 'B', dama: 30 }];
  R.init({ room: 'e'.repeat(32), mode: 'eight', seed: 1, first: 0, standIn: null, seats });
  const t0 = Date.now(), real = Date.now; R.connected(0);
  ok(R.log().table === ROOM_TABLE, 'online: the room plays it again on its own table');
  Date.now = () => t0 + JOIN_WITHIN - 1000; ok(R.timers() === null && R.waitingJoin() > 0, 'online: a seat not yet in has its time');
  Date.now = () => t0 + JOIN_WITHIN + 10; ok(R.timers() === 'check' && R.get('end').loser === 1, 'online: a seat that never came in loses');
  Date.now = real;
  const S = new RoomCore(sqlOf().sql, () => {}, fn => fn()); S.init({ room: 'f'.repeat(32), mode: 'nine', seed: 1, first: 0, standIn: { name: 'S' }, seats: [seats[0], { acct: null, token: 't1', name: 'S', dama: 30 }] });
  S.connected(0); Date.now = () => t0 + JOIN_WITHIN + 10; ok(S.timers() === null, 'online: a stand-in\'s seat is always there'); Date.now = real;
  console.log('online rooms (B04-B07): checked');
}
// linking devices (link.js, core.js devices): a code works once, within its time, and only the last one made; wrong tries
// are capped a minute; any of an account's keys opens it, at most MAX_DEVICES besides the first
{
  let t = 1000, n = 0; const { sql } = sqlOf(), K = new LinkCore(sql, () => t, k => Uint8Array.from({ length: k }, () => (n = (n * 7 + 3) % 251)));
  // (the device codes are gone, owner 11-16: Google is the one way)
  ok(!K.make && !K.use, 'link: no device codes');
  ok(K.google('g1', null).why === 'not tied', 'link: a Google account tied to nothing, signed in with no account: nothing');
  ok(K.google('g1', 'e'.repeat(32)).tied && K.google('g1', 'f'.repeat(32)).acct === 'e'.repeat(32), 'link: a Google account is tied once, to the first account');
  K.forget('e'.repeat(32)); ok(K.google('g1', 'f'.repeat(32)).tied, 'link: an account deleted lets its Google account go - signing in again ties it anew');
  { const w = vault(); w.init('9'.repeat(64)); w.buy && 0; ok(!w.erase({}).ok && w.authed('9'.repeat(64)), 'erase: not without being sure');
    ok(w.erase({ sure: '삭제' }).ok && !w.authed('9'.repeat(64)) && w.me().coin === 0, 'erase: everything gone, the key opens nothing');
    ok(w.init('8'.repeat(64)), 'erase: the vault is as one never opened'); }
  const v = vault(); v.init('1'.repeat(64)); ok(v.authed('1'.repeat(64)) && !v.authed('2'.repeat(64)), 'devices: the first key opens it');
  ok(v.addDevice('2'.repeat(64)).ok && v.authed('2'.repeat(64)) && v.authed('1'.repeat(64)) && v.me().devices === 2, 'devices: a linked key opens it too');
  for (let i = 3; i < 3 + MAX_DEVICES + 2; i++) v.addDevice(i.toString(16).padStart(64, '0'));
  ok(v.me().devices === 1 + MAX_DEVICES && v.authed('1'.repeat(64)) && !v.authed('2'.repeat(64)), 'devices: at most MAX_DEVICES linked, the oldest goes, the first stays');
  ok(!v.addDevice('not a hash').ok && !vault().addDevice('3'.repeat(64)).ok, 'devices: only a real hash, only to an opened account');
  console.log('linking: checked');
}
// Google sign-in (google.js): a token signed with the published key, for this app, in date - and nothing else
{
  const pair = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = Object.assign(await crypto.subtle.exportKey('jwk', pair.publicKey), { kid: 'k1' });
  const get = async () => ({ ok: true, json: async () => ({ keys: [jwk] }) }), now = 1.8e12;
  const b64 = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
  const tok = async (body, kid = 'k1', key = pair.privateKey) => { const h = b64({ alg: 'RS256', kid, typ: 'JWT' }), p = b64(body);
    const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(h + '.' + p)); return h + '.' + p + '.' + Buffer.from(sig).toString('base64url'); };
  const good = { iss: 'https://accounts.google.com', aud: 'app.apps.googleusercontent.com', sub: '1234', email: 'x@y.z', exp: now / 1000 + 600 };
  forgetGoogleKeys();
  ok((await googleWho(await tok(good), 'app.apps.googleusercontent.com', get, now)).sub === '1234', 'google: a good token says who it is');
  ok((await googleWho(await tok(good), null, get, now)).why === 'google not set up', 'google: nothing without a client id');
  ok((await googleWho(await tok({ ...good, aud: 'other' }), 'app.apps.googleusercontent.com', get, now)).why === 'not for this app', 'google: another app\'s token is refused');
  ok((await googleWho(await tok({ ...good, exp: now / 1000 - 1 }), 'app.apps.googleusercontent.com', get, now)).why === 'not for this app', 'google: an expired token is refused');
  const other = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  ok((await googleWho(await tok(good, 'k1', other.privateKey), 'app.apps.googleusercontent.com', get, now)).why === 'bad signature', 'google: a token not signed by Google is refused');
  ok((await googleWho('a.b', 'app.apps.googleusercontent.com', get, now)).why === 'bad token', 'google: not a token');
  // an access token from the account chooser: Google's tokeninfo says whose and for which app
  let asked = 0; const info = body => async () => { asked++; return { ok: true, json: async () => body }; };
  const at = 'ya29.' + 'a'.repeat(40), CID = 'app.apps.googleusercontent.com', mine = { aud: CID, azp: CID, sub: '77', email: 'o@x.y', email_verified: 'true', exp: String(now / 1000 + 3000) };
  forgetGoogleKeys();
  ok((await googleWhoAccess(at, CID, info(mine), now)).email === 'o@x.y' && (await googleWhoAccess(at, CID, info(mine), now)).sub === '77' && asked === 1, 'google: an access token says who it is (asked once)');
  forgetGoogleKeys();
  ok((await googleWhoAccess(at, CID, info({ ...mine, aud: 'x', azp: 'x' }), now)).why === 'not for this app', 'google: another app\'s access token is refused');
  forgetGoogleKeys();
  ok((await googleWhoAccess(at, CID, info({ ...mine, exp: String(now / 1000 - 5) }), now)).why === 'not for this app', 'google: an expired access token is refused');
  forgetGoogleKeys();
  ok((await googleWhoAccess(at, CID, info({ ...mine, email_verified: 'false' }), now)).email === null, 'google: an unchecked address is no address');
  forgetGoogleKeys();
  { const both = async (u, o) => ({ ok: true, json: async () => u.includes('userinfo') ? { sub: '77', email: 'u@x.y', email_verified: true } : { ...mine, email: undefined } });
    ok((await googleWhoAccess(at, CID, both, now)).email === 'u@x.y', 'google: no address in tokeninfo - userinfo gives it'); }
  forgetGoogleKeys();
  ok((await googleWhoAccess(at, CID, async () => ({ ok: false }), now)).why === 'bad token', 'google: a token Google does not know is refused');
  forgetGoogleKeys();
  { const dotted = 'ya29.c.' + 'b'.repeat(30) + '.x9'; forgetGoogleKeys(); ok((await googleWhoAny(dotted, CID, info(mine), now)).sub === '77', 'google: an access token with two dots is still an access token'); }
  forgetGoogleKeys();
  ok((await googleWhoAny(await tok(good), CID, get, now)).sub === '1234' && (await googleWhoAny(at, CID, info(mine), now)).sub === '77', 'google: either kind of token');
  console.log('google sign-in: checked');
}
// the admin console: giving, taking, setting the rating, each in the ledger and the log; and finding an account
{
  const v = vault(), rare = E.CUES.find(q => q.rarity > 0), common = E.CUES.find(q => !q.rarity);
  let r = v.adminGrant({ by: 'admin', why: '보상', coin: 5000, dia: 30 });
  ok(r.ok && r.me.coin === 5000 && r.me.dia === 30, 'admin: coins and diamonds given');
  ok(!v.adminGrant({ by: 'admin', coin: -6000 }).ok && v.me().coin === 5000, 'admin: never below nothing');
  ok(v.adminGrant({ by: 'admin', coin: -1000 }).ok && v.me().coin === 4000, 'admin: coins taken');
  ok(v.adminGrant({ by: 'admin', kind: 'cue', id: rare.id }).ok && v.owns('cue', rare.id), 'admin: an item given');
  ok(v.adminGrant({ by: 'admin', kind: 'cue', id: rare.id, take: true }).ok && !v.owns('cue', rare.id), 'admin: an item taken back');
  ok(!v.adminGrant({ by: 'admin', kind: 'cue', id: 'nope' }).ok, 'admin: no made-up items');
  ok(!v.adminGrant({ by: 'admin', kind: 'cue', id: common.id }).ok, 'admin: an item everyone has is nothing to give');
  ok(v.adminGrant({ by: 'admin', dama: 1500 }).ok && v.me().dama === 1500, 'admin: the rating set');
  ok(!v.adminGrant({ by: 'admin', dama: 99999 }).ok && v.me().dama === 1500, 'admin: a rating out of bounds refused');
  ok(!v.adminGrant({ by: 'admin', coin: 50, dama: 99999 }).ok && v.me().coin === 4000, 'admin: one bad part, none of it done');
  const w = v.adminView();
  ok(w.ok && w.admin.length === 5 && w.admin[0].did.startsWith('dama') && w.ledger.some(l => /^admin · 보상/.test(l.what)) && w.me.save === undefined, 'admin: the view has the log and the ledger');
  ok(v.me().debug === false, 'admin: debug mode off to begin with');
  ok(v.adminGrant({ by: 'admin', debug: true }).ok && v.me().debug === true && v.me().coin === 4000, 'admin: debug mode turned on, nothing else changed');
  ok(!v.adminGrant({ by: 'admin', debug: true }).ok, 'admin: debug already on is nothing to do');
  ok(v.adminGrant({ by: 'admin', debug: false }).ok && v.me().debug === false, 'admin: debug mode turned off');
  ok(v.adminGrant({ by: 'admin', pzr: { k: 'four', r: 1450 } }).ok && v.me().pzr.four.r === 1450 && !v.adminGrant({ by: 'admin', pzr: { k: 'snooker', r: 1450 } }).ok && !v.adminGrant({ by: 'admin', pzr: { k: 'four', r: 9 } }).ok, 'admin: a puzzle rating set, bad ones refused');
  ok(Array.isArray(v.adminView().pztries), 'admin: the view has the puzzle attempts');
  const { Directory } = await import('../src/directory.js');
  const D = new Directory(sqlOf().sql), A = 'ab'.repeat(16), B = 'cd'.repeat(16);
  D.put({ acct: A, nick: '큐대장', joined: true, dama: 1200, coin: 10, dia: 1 }); D.put({ acct: B, nick: '초보', dama: 1000 });
  D.put({ acct: A, nick: '큐대장2', joined: true, dama: 1300, coin: 10, dia: 1 }); D.put({ acct: 'nope', nick: 'x' });
  ok(D.find('큐대').people.length === 1 && D.find('큐대').people[0].dama === 1300, 'directory: found by name, the latest');
  ok(D.find('CDCD·CDCD').people[0].acct === B && D.find('').people.length === 2, 'directory: found by the id as the settings show it; all of them');
  ok(D.find('%').people.length === 0, 'directory: no wildcards from outside');
  ok(D.fails(false, 1000).n === 0 && D.fails(true, 1000).n === 1 && D.fails(true, 2000).n === 2 && D.fails(false, 1000 + 15 * 60000 + 1).n === 1, 'directory: wrong admin passwords counted for 15 minutes');
  // 페어플레이 (owner 11-25): an account's numbers from its ranked games and puzzles; the flags only by the server's config;
  // a sanction ①~⑤ - matchmaking and puzzle coins off for its days, the rating back to the start, the listed games'
  // coins taken back once, the beaten opponents' rating given back once
  {
    const f = vault(); f.init('fp'); f.pay('test', 1000, 0);
    const rec = (dd, opp, bh) => ({ v: 1, mode: 'four', shots: [[0, 0.1, 2, 0, 0, 0, 0, 0]], bh, dd, opp: 1000, oppAcct: opp, me: 1000 });
    f.keepGame('1'.repeat(32), 'four', true, 300, rec([12, -12], B, [{ n: 3, fine: 2, big: 0, think: 4000, settle: 900, hid: 0 }]));
    f.keepGame('2'.repeat(32), 'four', true, 200, rec([10, -10], B, [{ n: 9, fine: 3, big: 2, think: 9000, settle: 3000, hid: 1 }]));
    f.keepGame('3'.repeat(32), 'four', false, 0, rec([-11, 11], B, [null]));
    const s0 = f.fpSummary();
    ok(s0.games === 3 && s0.won === 2 && s0.dd === 11 && s0.shots === 3 && s0.oneAim === 0.5 && s0.hid === 0.5 && s0.think === 9000 && s0.ban == null, `fair play: the account's numbers ${JSON.stringify(s0)}`);
    D.fpPut(Object.assign({ acct: A, nick: '큐대장' }, s0)); D.fpPut(Object.assign({ acct: B }, s0, { games: 40, oneAim: 0.9 }));
    ok(D.fpList({}).rows.every(r => !r.flags.length), 'fair play: no flags without the server\'s config');
    D.fpCfg({ oneAim: { min: 0.8, n: 20 } });
    const L = D.fpList({}).rows; ok(L[0].acct === B && L[0].flags.includes('oneAim') && !L[1].flags.length, `fair play: a flag by the config, only with games enough ${JSON.stringify(L.map(r => r.flags))}`);
    ok(!f.adminSanction({ by: 'admin', ban: true }).ok, 'fair play: a ban needs its days');
    const c0 = f.me().coin, r = f.adminSanction({ by: 'admin', why: 't', days: 7, ban: true, pzBlock: true, reset: true, rooms: ['1'.repeat(32), '2'.repeat(32), '3'.repeat(32)], confiscate: true, refund: true });
    ok(r.ok && f.sanctioned('ban') && f.sanctioned('pzBlock') && f.me().coin === c0 - 500 && f.me().dama === E.ECONOMY.DAMA_START, `fair play: banned, puzzle coins off, coins taken back, the rating reset ${JSON.stringify(r.did)}`);
    ok(r.refund.length === 2 && r.refund.every(q => q.acct === B && q.dama > 0), `fair play: the beaten opponent's lost rating to give back, the games won only ${JSON.stringify(r.refund)}`);
    const again = f.adminSanction({ by: 'admin', rooms: ['1'.repeat(32)], confiscate: true, refund: true });
    ok(!again.ok && f.me().coin === c0 - 500, 'fair play: a game\'s coins taken back and its opponent refunded once');
    const o = vault(); o.init('opp'); const d0 = o.me().damas.carom || o.damaOf(E.familyOf('four'));
    ok(o.refundOf(r.refund[0]).ok && !o.refundOf(r.refund[0]).ok && o.damaOf(E.familyOf('four')) === d0 + 12, 'fair play: the refund paid once a room');
    const Z = E.createPuzzles(), one = Z.list.find(z => Z.turnsOf(z) === 1 && z.game && z.sol);
    if (one) { const pr = f.puzzle({ req: req(), id: one.id, shot: { aim: one.sol[0], V: one.sol[1], a: one.sol[2], b: one.sol[3], el: one.sol[4] } }); ok(pr.ok && pr.paid === 0 && pr.blocked, 'fair play: no puzzle coins while sanctioned'); }
    ok(f.adminSanction({ by: 'admin', lift: true }).ok && !f.sanctioned('ban') && !f.sanctioned('pzBlock'), 'fair play: a sanction lifted');
    // (a puzzle solved with the stored answer itself is counted)
    const two = Z.list.filter(z => Z.turnsOf(z) === 1 && z.game && z.sol)[1];
    if (two) { const g2 = vault(); g2.init('pz'); g2.puzzleTry({ req: req(), id: two.id, res: 1, st: 3, shots: [{ aim: two.sol[0], V: two.sol[1], a: two.sol[2], b: two.sol[3], el: two.sol[4] }] }); ok(g2.fpSummary().pzExact === 1 && g2.fpSummary().pzFirst === 1, `fair play: a puzzle solved with the answer itself counted ${JSON.stringify(g2.fpSummary())}`); }
  }
  console.log('admin: checked');
{ // (owner 11-21) a stand-in never wears a debug item (a debug account's own things - content/: debug: true)
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, debugIds = new Set();
  for (const k of ['CUES', 'BALLSKINS', 'CLOTHS', 'TRAILS']) for (const q of E[k] || []) if (q.debug) debugIds.add(q.id);
  let worn = 0; for (let i = 0; i < 4000; i++) { const g = standInGear(rnd); for (const v of Object.values(g)) if (debugIds.has(v)) worn++; }
  ok(debugIds.size > 0 && worn === 0, 'stand-ins: no debug item in 4000 dressings');
}
}
// the shot dataset (dataset-core.js): a match cut down to its shots and the seats' ratings, kept once, read out in order
{
  const shot = (x, t) => ({ s: { cue: 0, balls: [[x, 0.1234567, 1, 0, 0, [1, 0, 0, 0]], [0.5, -0.2, 0, 0, 0, [1, 0, 0, 0]], [0.3, 0.3, 1, 0, 0, [1, 0, 0, 0]]] }, aim: 1.23456789, V: 2.5, a: 0.1, b: -0.2, el: 0, inHand: false, t });
  const log = { v: 1, mode: 'three', table: 'bar', opts: { cushions: 3 }, shots: [shot(-0.5, 0), { timeout: true }, shot(-0.4, 1)], winner: 0, points: [3, 1], bot: { id: 'sua', rating: 300 } };
  const row = datasetRow('cpu', log, [{ rating: 1210.4, human: true }, { rating: 300, human: false, bot: 'sua' }], 1763400000000);
  ok(row && row.shots.length === 3 && row.shots[1][0] === -2 && row.shots[0].length === 8 + 9 && row.shots[0][1] === 1.23457 && row.shots[0][9] === 0.12346 && row.shots[2][0] === 1, 'dataset: a shot as [seat, aim, V, a, b, el, in hand, cue, x, y, on...], to 1/100 mm');
  ok(row.seats[0].rating === 1210 && row.seats[0].human && !row.seats[1].human && row.seats[1].bot === 'sua' && !('acct' in row) && !JSON.stringify(row).includes('name'), 'dataset: the seats\' ratings, no one named');
  ok(datasetRow('cpu', { mode: 'golf', shots: [shot(0, 0)] }, []) === null && datasetRow('nope', log, []) === null, 'dataset: no unknown game or kind');
  ok(monthOf(Date.UTC(2026, 10, 18)) === 'shots-2026-11', 'dataset: a month an object');
  ok(dayOf(Date.UTC(2026, 10, 18, 23)) === 'shots-2026-11-18' && partsOf('shots-2026-02').length === 29 && partsOf('shots-2026-11')[0] === 'shots-2026-11' && partsOf('shots-2026-11')[30] === 'shots-2026-11-30', 'dataset: a day an object, a month read as its own object then its days');
  const D = new DatasetCore(sqlOf().sql);
  ok(D.put(Object.assign({ key: 'k1' }, row)).kept && !D.put(Object.assign({ key: 'k1' }, row)).kept && D.put(Object.assign({ key: 'k2' }, row)).kept, 'dataset: a match kept once by its key');
  const st = D.stats(); ok(st.by.length === 1 && st.by[0].matches === 2 && st.by[0].shots === 6, 'dataset: counted by kind and game');
  const ex = D.export(0, 1); ok(ex.rows.length === 1 && ex.more && D.export(ex.next, 5).rows.length === 1 && !D.export(ex.next, 5).more, 'dataset: read out after n, a page at a time');
  ok(!D.put({ v: 1, mode: 'three', kind: 'cpu' }).ok, 'dataset: a row with no shots refused');
  console.log('dataset: checked');
}

// 친구 (friends-core.js, owner 11-27): 닉네임#태그, requests both ways, 7 days, the blocked never heard, invitations, a
// stand-in asked like anyone and gone in its 7 days, the two's record, a gone account off the list
{
  const H = new HandleBook(sqlOf().sql), V = {}, rooms = {};
  let seq = 0; const id = () => (++seq).toString(16).padStart(32, '0');
  const dir = async (p, b) => { const w = p.slice(5); return w === 'handle' ? H.claim(b) : w === 'handle-find' ? H.find(b) : w === 'face' ? H.put(b) : w === 'faces' ? H.faces(b) : null; };
  const vaultOf = async (a, p, b) => (V[a] && V[a].get('secret') ? V[a].fr.hear(b) : { st: 'quiet' });
  const room = async (rid, p, b) => { const r = rooms[rid]; return r ? r.who(b.acct) : { ok: false }; };
  const caches = {}, mk = (name, joined) => { const a = id(), v = vault(); v.init('k' + a); if (joined) { v.set('joined', 1); v.set('nick', name); } V[a] = v; return a; };
  const go = (a, what, body) => friendsRoute(V[a], what, Object.assign({ name: undefined }, body), { acct: a, dir, vault: vaultOf, room, cache: caches[a] || (caches[a] = {}) });
  const A = mk('철수', true), B = mk(null), C = mk(null), D = mk(null);
  const la = await go(A, 'friends', {}), lb = await go(B, 'friends', { name: '영희' }), lc = await go(C, 'friends', { name: '영희' });
  ok(la.ok && la.me.nick === '철수' && /^\d{4}$/.test(la.me.tag), `friends: a member's handle is its nickname and a tag (${JSON.stringify(la.me)})`);
  ok(lb.me.nick === '영희' && lc.me.nick === '영희' && lb.me.tag !== lc.me.tag, 'friends: a guest takes the name it plays under; two of one name get two tags');
  ok(parseHandle('영희 # 12').tag === '0012' && parseHandle('nope') === null, 'friends: 닉네임#태그 read');
  ok(!(await go(A, 'friend/add', { handle: '영희#' + (lb.me.tag === '9999' ? '0001' : String(+lb.me.tag + 1).padStart(4, '0')) })).ok || lc.me.tag === String(+lb.me.tag + 1).padStart(4, '0'), 'friends: no one under a wrong tag');
  const r1 = await go(A, 'friend/add', { handle: '영희#' + lb.me.tag });
  ok(r1.ok && r1.st === 'sent', 'friends: a request sent');
  let b1 = await go(B, 'friends', { name: '영희' });
  ok(b1.recv.length === 1 && b1.recv[0].acct === A && b1.recv[0].nick === '철수', 'friends: the request arrives with the sender\'s name');
  ok((await go(A, 'friend/add', { handle: '철수#' + la.me.tag })).why === 'self', 'friends: not oneself');
  ok((await go(B, 'friend/accept', { acct: A })).st === 'friend', 'friends: taken');
  const a2 = await go(A, 'friends', { look: { streak: 4, card: 'nope' }, doing: 'four' });
  ok(a2.friends.length === 1 && a2.friends[0].acct === B && a2.sent.length === 0, 'friends: friends on both lists');
  const b2 = await go(B, 'friends', { name: '영희' });
  ok(b2.friends[0].face.streak === 4 && b2.friends[0].face.card === null && b2.friends[0].doing === 'four' && b2.friends[0].seen > 0, 'friends: the face seen by friends (an unknown card left out), what one is playing');
  // both asking at once is a friendship
  await go(C, 'friend/add', { handle: '철수#' + la.me.tag }); const r3 = await go(A, 'friend/add', { handle: '영희#' + lc.me.tag });
  ok(r3.st === 'friend' && (await go(C, 'friends', { name: '영희' })).friends.length === 1, 'friends: asking one who asked is taking it');
  // turned down: gone from the one asked, kept on the sender's till its 7 days
  const dn = mk(null); await go(dn, 'friends', { name: '민수' });
  await go(D, 'friends', { name: '지수' }); await go(D, 'friend/add', { handle: '민수#' + (await go(dn, 'friends', { name: '민수' })).me.tag });
  await go(dn, 'friend/decline', { acct: D });
  ok((await go(dn, 'friends', { name: '민수' })).recv.length === 0 && (await go(D, 'friends', { name: '지수' })).sent.length === 1, 'friends: turned down - gone there, still waiting here');
  V[D].fr.now = () => Date.now() + FR_KEEP + 1000; ok((await go(D, 'friends', { name: '지수' })).sent.length === 0, 'friends: a request not taken is gone in 7 days'); V[D].fr.now = Date.now;
  // the blocked: their request never arrives, and they are not told
  const E1 = mk(null), E2 = mk(null); await go(E1, 'friends', { name: '가나' }); const t2 = (await go(E2, 'friends', { name: '다라' })).me.tag;
  await go(E1, 'friend/add', { handle: '다라#' + t2 }); await go(E2, 'friend/block', { acct: E1 });
  ok((await go(E2, 'friends', { name: '다라' })).blocked.length === 1 && (await go(E1, 'friends', { name: '가나' })).sent.length === 1, 'friends: blocked - the sender still sees it waiting');
  await go(E1, 'friend/remove', { acct: E2 }); const again = await go(E1, 'friend/add', { handle: '다라#' + t2 });
  ok(again.st === 'sent' && (await go(E2, 'friends', { name: '다라' })).recv.length === 0, 'friends: a blocked one\'s request never arrives');
  // invitations: only between friends, two minutes
  ok((await go(A, 'friend/invite', { acct: B, code: 'AB12CD', mode: 'four', rules: { target: 5 } })).ok, 'friends: an invitation sent');
  let bi = await go(B, 'friends', { name: '영희' }); ok(bi.inbox.length === 1 && bi.inbox[0].code === 'AB12CD' && bi.inbox[0].rules.target === 5, 'friends: the invitation on the friend\'s list');
  ok(!(await go(E1, 'friend/invite', { acct: B, code: 'AB12CD', mode: 'four' })).ok, 'friends: no invitation from one who is not a friend');
  V[B].fr.now = () => Date.now() + INVITE_KEEP + 1000; ok((await go(B, 'friends', { name: '영희' })).inbox.length === 0, 'friends: an invitation gone in two minutes'); V[B].fr.now = Date.now;
  // a game's opponent: a person is asked; a stand-in is asked like anyone and its request goes in 7 days
  const rp = new RoomCore(sqlOf().sql, () => {}, fn => fn()), rg = new RoomCore(sqlOf().sql, () => {}, fn => fn());
  rp.set('room', { room: 'r1', kind: 'ranked' }); rp.set('seats', [{ acct: D, name: '지수' }, { acct: E1, name: '가나' }]);
  rg.set('room', { room: 'r2', kind: 'ranked', standIn: true }); rg.set('seats', [{ acct: D, name: '지수' }, { acct: null, name: '도윤' }]);
  rooms['a'.repeat(32)] = rp; rooms['b'.repeat(32)] = rg;
  const pr = await go(D, 'friend/add', { room: 'a'.repeat(32) }), gr = await go(D, 'friend/add', { room: 'b'.repeat(32) });
  ok(pr.st === 'sent' && (await go(E1, 'friends', { name: '가나' })).recv.some(x => x.acct === D), 'friends: the opponent of a game asked');
  ok(gr.ok && gr.st === 'sent' && gr.nick === '도윤' && /^\d{4}$/.test(gr.tag), 'friends: a stand-in asked as anyone (a name and a tag)');
  ok((await go(D, 'friend/add', { room: 'c'.repeat(32) })).why === 'no room' && (await go(B, 'friend/add', { room: 'a'.repeat(32) })).why === 'no room', 'friends: only one who sat in the game');
  V[D].fr.now = () => Date.now() + FR_KEEP + 1000; ok(!(await go(D, 'friends', { name: '지수' })).sent.some(x => x.nick === '도윤'), 'friends: the stand-in\'s request gone in 7 days, as one not taken'); V[D].fr.now = Date.now;
  // the record of games between two friends (core.js ranked, kind 'invite')
  V[A].ranked({ room: 'c'.repeat(32), mode: 'four', kind: 'invite', won: true, coins: 0, opp: [B] });
  V[A].ranked({ room: 'c'.repeat(32), mode: 'four', kind: 'invite', won: true, coins: 0, opp: [B] });
  V[A].ranked({ room: 'd'.repeat(32), mode: 'four', kind: 'invite', won: false, coins: 0, opp: [B] });
  const rec = (await go(A, 'friends', {})).friends.find(x => x.acct === B); ok(rec.w === 1 && rec.l === 1, 'friends: the two\'s record, once a game');
  // a day's requests at most; removed both ways; a gone account leaves the list
  const S = mk(null); await go(S, 'friends', { name: '스팸' }); const many = []; for (let i = 0; i < FR_DAY + 2; i++) { const t = mk(null); many.push((await go(t, 'friends', { name: '받는이' + i })).me); }
  let sent = 0, why = null; for (const m of many) { const r = await go(S, 'friend/add', { handle: m.nick + '#' + m.tag }); if (r.ok) sent++; else why = r.why; }
  ok(sent === Math.min(FR_DAY, FR_SENT_MAX) && /too many/.test(why), `friends: requests a day / waiting at most (${sent}, ${why})`);
  await go(B, 'friend/remove', { acct: A }); ok(!(await go(A, 'friends', {})).friends.some(x => x.acct === B), 'friends: removed from both lists');
  H.forget(C); ok(!(await go(A, 'friends', {})).friends.some(x => x.acct === C), 'friends: a deleted account leaves its friends\' lists');
  // a new nickname keeps its tag when it can
  const k1 = H.claim({ acct: A, nick: '철수', tag: la.me.tag }), k2 = H.claim({ acct: A, nick: '철수2', tag: la.me.tag }); ok(k1.tag === la.me.tag && k2.tag === la.me.tag && !H.find({ nick: '철수', tag: la.me.tag }).ok && H.find({ nick: '철수2', tag: la.me.tag }).acct === A, 'friends: a new nickname keeps the tag');
  console.log('friends: checked');
}
// 경제 v5 (owner 12-04): the ranked pay's steps, divisions, the streak, 큐 강화, 도전과제 and 퀘스트, the new unit
{
  const X = E.ECONOMY;
  const p = E.rankedCoins([5, 0], true, { dama: 1150, streak: 0, jack: 1 }), q = E.rankedCoins([0, 5], false, { dama: 1150 });
  ok(p.base === 300 && p.tier === 60 && p.total === 360 && q.base === 25 && q.total === 30, `v5: a ranked game's pay by the share of the points and the tier (${p.total}, ${q.total})`);
  const s5 = E.rankedCoins([5, 5], true, { dama: 500, streak: 5, jack: 5 });
  ok(s5.sb === X.STREAK_MAX && s5.jm === 5 && s5.total === (s5.base + s5.tier + s5.streak) * 5, `v5: the streak at most +50% and the jackpot times all of it (${JSON.stringify(s5)})`);
  ok(E.rankedCoins([3, 3], true, { streak: 0 }).streak === 0 && E.rankedCoins([3, 3], true, { streak: 1 }).sb === 0.1, 'v5: the streak from the second win in a row');
  let jk = 0; const rnd = E.seededRandom(7); for (let i = 0; i < 20000; i++) if (E.jackpotOf(rnd()) > 1) jk++;
  ok(Math.abs(jk / 20000 - 0.123) < 0.01, `v5: the jackpot's chances as shown (${(jk / 200).toFixed(1)}%)`);
  // 경기 보너스 (12-05): the story of a game, read shot by shot, and what it earns - never chance
  {
    const S = E.storyNew(), sh = (me, got, x = {}) => E.storyShot(S, Object.assign({ me, got, kinds: {}, el: 0, kiss: false, oppLeft: 9, won: false }, x));
    sh(1, 1, { pts: [0, 1] }); sh(1, 1, { pts: [0, 2], kinds: { bank: 1 } }); sh(1, 1, { pts: [0, 3] }); sh(1, 0, { pts: [0, 3] });
    sh(0, 1, { pts: [1, 3], kinds: { three: 1 } }); sh(0, 1, { pts: [2, 3], kiss: true }); sh(0, 1, { pts: [3, 3], kinds: { long: 1 } }); sh(0, 1, { pts: [4, 3] }); sh(0, 1, { pts: [5, 3], oppLeft: 2, won: true });
    const b0 = E.bonusOf(S, 0, 'four', true, [5, 3], 5), b1 = E.bonusOf(S, 1, 'four', false, [3, 5], 5);
    ok(b0.join() === 'comeback,run,flash2' && S.s[0].odd === 1 && S.s[1].flash === 1, `v5: 경기 보너스 read from the story - a comeback, a run of 5, two flashy points (a kiss's not) (${b0} | ${b1})`);
    const S2 = E.storyNew(); E.storyShot(S2, { me: 0, got: 5, pts: [5, 0], oppLeft: 5, won: true, kinds: {} });
    ok(E.bonusOf(S2, 0, 'four', true, [5, 0], 5).includes('strike') && !E.bonusOf(S2, 0, 'four', true, [5, 0], 5).includes('shutout'), 'v5: a strike - the other never at the table');
    const c = E.rankedCoins([5, 3], true, { dama: 1150, bonus: ['strike', 'comeback', 'run'] }), pre = c.base + c.tier + c.streak;
    ok(c.bonus.reduce((a, x) => a + x.pct, 0) === Math.min(X.BONUS_CAP, X.BONUS.strike + X.BONUS.comeback + X.BONUS.run) && c.total === pre + c.bt && c.jm === 1, `v5: a won game's bonuses added up, to the cap at most (${JSON.stringify(c.bonus)})`);
    const cc = E.rankedCoins([5, 0], true, { dama: 1150, bonus: Object.keys(X.BONUS) });
    ok(cc.bonus.reduce((a, x) => a + x.pct, 0) === X.BONUS_CAP, 'v5: never past the cap');
    const l = E.rankedCoins([3, 5], false, { dama: 1150, bonus: ['unlucky', 'close'] });
    ok(l.bt === Math.round((l.base + l.tier) * X.BONUS.unlucky / 100) + Math.round((l.base + l.tier) * X.BONUS.close / 100), `v5: a lost game's 위로금 and 석패 on the loss's pay (${l.bt})`);
  }
  ok(E.divisionOf(599).d === 0 && E.divisionOf(600).d === 1 && E.divisionOf(799).d === 2 && E.divisionOf(1100).d === 0 && E.divisionOf(1399).d === 2 && E.divisionOf(2400).d === null, 'v5: divisions III · II · I, 브론즈 from 600 and 700, 프로 not divided');
  // a vault: the streak, a division's first prize, the counters and the titles they open
  const v = vault(); v.init('h');
  const room = i => (i.toString(16).padStart(2, '0')).repeat(16);
  // (the account's day of quests: two at least that the games below do not move - else, some days, none is left to swap)
  { const moved = new Set(['games', 'g:four', 'wins', 'rgames', 'rwins', 'rw:four', 'three', 'comeback', 'shutout', 'night']);
    for (let s = 1; s < 5000; s++) { const q = E.questsFor(s, E.questDay(), 'day'); if (q.slice(1).every(x => !moved.has(x.n) && x.n !== q[0].n) && q[1].n !== q[2].n) { v.set('since', s); break; } } }
  v.ranked({ room: room(1), mode: 'four', won: true, coins: 300, dama: 110, points: [5, 0], kinds: { three: 2 }, behind: 4 });
  const m1 = v.me();
  ok(m1.streak === 1 && m1.counts.rwins === 1 && m1.counts.shutout === 1 && m1.counts.three === 2 && m1.counts.comeback === 1 && m1.counts['rw:four'] === 1, `v5: a ranked win counted ${JSON.stringify(m1.counts)}`);
  ok(m1.owned.title.includes('rookie') && m1.owned.title.includes('first-win') && m1.achNew.length === 2 && v.get('div:0:1'), 'v5: the first game and win open their titles; 브론즈 II reached pays once');
  const divs = () => v.sql.exec(`SELECT COALESCE(SUM(coin), 0) AS c FROM ledger WHERE what LIKE 'division%'`).toArray()[0].c;
  ok(mc(v) === 300 && divs() === X.DIV_PRIZE, `v5: the division's first prize (${divs()})`);
  v.ranked({ room: room(2), mode: 'four', won: false, coins: 30, dama: -30 }); v.ranked({ room: room(3), mode: 'four', won: true, coins: 300, dama: 25 });
  ok(v.me().streak === 1 && !v.get('div:0:2') && mc(v) === 630 && divs() === X.DIV_PRIZE, 'v5: a loss puts the streak out; II again pays nothing more');
  // the quests: done by the counters since they were given, taken once, all three's more
  const qd = v.me().quests.day; ok(qd.list.length === 3 && v.me().quests.week.list.length === 3, 'v5: three quests a day and a week');
  const x0 = qd.list[0]; v.bump({ [x0.n]: x0.need });
  const c1 = v.me().coin, k1 = v.claim({ req: req(), per: 'day', id: x0.id }), k2 = v.claim({ req: req(), per: 'day', id: x0.id });
  ok(k1.ok && k1.paid > 0 && v.me().coin === c1 + k1.paid && k2.ok && k2.paid === 0, 'v5: a quest done pays once');
  const x1 = v.me().quests.day.list[1]; ok(!v.claim({ req: req(), per: 'day', id: x1.id }).ok || x1.have >= x1.need, 'v5: a quest not done pays nothing');
  const sw = v.swap({ req: req(), id: v.me().quests.day.list.find(x => !x.have).id }); ok(sw.ok && v.me().quests.day.swap && !v.swap({ req: req(), id: v.me().quests.day.list.find(x => !x.have).id }).ok, 'v5: one swap a day');
  for (const x of v.me().quests.day.list) { v.bump({ [x.n]: x.need }); v.claim({ req: req(), per: 'day', id: x.id }); }
  ok(v.me().quests.day.all, 'v5: all three of the day give their own reward');
  // 케이스 (owner 12-06): the day's 1st, 3rd and 6th win; a computer win only as the first; opened once - an item not owned, else coins
  { const w = (o = {}) => v.bumpGame(Object.assign({ mode: 'eight', won: true, ranked: true, points: [8, 3] }, o));
    v.set('cs', null); v.set('cases', []);
    w(); ok(v.me().cases.list.length === 1 && v.me().cases.wins === 1, 'case: the first win of the day gives one');
    w({ ranked: false, cpu: true }); ok(v.me().cases.wins === 1, 'case: a computer win after the first does not count');
    w(); w(); ok(v.me().cases.list.length === 2, 'case: the third win gives another');
    w(); w(); w(); ok(v.me().cases.list.length === 3 && v.me().cases.list[2].big, 'case: the sixth, the day\'s big one');
    w(); ok(v.me().cases.list.length === 3, 'case: no more that day');
    ok(!('r' in v.me().cases.list[0]), 'case: its rarity not told before it is opened');
    const c0 = v.me().coin, d0 = v.me().dia, id = v.me().cases.list[0].id, o1 = v.caseOpen({ req: req(), id }), o2 = v.caseOpen({ req: req(), id });
    ok(o1.ok && o1.r >= 1 && o1.r <= 5 && !o2.ok && v.me().cases.list.length === 2, `case: opened once (r${o1.r})`);
    ok(o1.item ? v.owns(o1.item.kind, o1.item.id) : v.me().coin === c0 + o1.coin && v.me().dia === d0 + o1.dia, `case: what was in it given (${JSON.stringify(o1.item || [o1.coin, o1.dia])})`);
    ok(E.caseRoll(0.999, E.ECONOMY.CASE_PITY - 1) >= 3 && E.caseRoll(0.1, 0) === 1 && E.caseRoll(0.9999, 0) === 5, 'case: the odds and the pity'); }
  // 큐 강화
  const cue = E.CUES.find(c => c.rarity === 2); v.give('cue', cue.id); v.pay('test', 100000, 0);
  const c2 = v.me().coin, u1 = v.upgrade({ req: req(), id: cue.id, k: 2 }), o = E.upOrder(cue);
  ok(u1.ok && u1.up[o[0]] === 1 && v.me().coin === c2 - E.upCost(2, 0) && v.me().ups[cue.id][o[0]] === 1, `v5: one step of 큐 강화 at its price, on the cue's own main stat whatever is asked (${u1.cost})`);
  ok(!v.upgrade({ req: req(), id: E.CUES.find(c => c.rarity === 4 && !v.owns('cue', c.id)).id }).ok, 'v5: only a cue the account owns');
  for (let i = 0; i < 4; i++) v.upgrade({ req: req(), id: cue.id });
  const u5 = v.upOf(cue.id);
  ok(!v.upgrade({ req: req(), id: cue.id }).ok && u5.reduce((a, b) => a + b) === X.UP_MAX && u5.join() === E.upAt(cue, 5).join(), `v5: at most +5, on the set path (${u5})`);
  ok(E.upAt(cue, 5)[o[0]] >= 2 && E.upAt(cue, 2)[o[1]] === 1, 'v5: the path - main, second, main, third, main');
  const full = E.CUES.find(c => c.stat && c.rarity > 0 && Math.max(c.stat.power || 0, c.stat.spin || 0, c.stat.guide || 0) >= E.STAT_MAX);
  if (full) { const st = E.upStat(full, E.upAt(full, 5)); ok(E.UP_STATS.every(k => st[k] <= (k === 'power' && full.reward ? E.POWER_MAX : E.STAT_MAX)) && E.upAt(full, 5).reduce((a, b) => a + b) === 5, 'v5: a stat at its cap passes the point on'); }
  ok(!v.regroup, 'v5: 다시 나누기 is gone');
  // 큐 돌파 (12-05): only at +5, once, for diamonds by rarity; two points more; then no more
  { const other = E.CUES.find(c => c.rarity === 1); v.give('cue', other.id);
    ok(!v.breakthrough({ req: req(), id: other.id }).ok, '돌파: not before +5');
    v.pay('test', 0, 1000); const d0 = v.me().dia, b1 = v.breakthrough({ req: req(), id: cue.id });
    ok(b1.ok && v.me().dia === d0 - X.BREAK_DIA[2] && v.me().bks.includes(cue.id), `돌파: paid in diamonds by rarity (${b1.cost})`);
    ok(!v.breakthrough({ req: req(), id: cue.id }).ok && !v.upgrade({ req: req(), id: cue.id }).ok, '돌파: once, and no step after');
    const s0 = E.upStat(cue, u5), s1 = E.upStat(cue, u5, true), add = E.UP_STATS.reduce((a, k) => a + s1[k] - s0[k], 0);
    ok(add === X.BREAK_PTS && E.breakCost({ rarity: 5 }, 5) === X.BREAK_DIA[5] && E.breakCost({ rarity: 5 }, 4) == null, `돌파: ${X.BREAK_PTS} points more; 궁극 too (시크릿)`); }
  // (admin 큐 강화 초기화, owner 12-06: steps and 돌파 off, what they cost given back)
  { const c0 = v.me().coin, d0 = v.me().dia, r = v.adminGrant({ by: 't', reup: cue.id, refund: true }), paid = [0, 1, 2, 3, 4].reduce((a, k) => a + E.upCost(2, k), 0);
    ok(r.ok && !v.upOf(cue.id).some(Boolean) && !v.bkOf(cue.id) && v.me().coin === c0 + paid && v.me().dia === d0 + X.BREAK_DIA[2], `admin: 강화 초기화 with refund (${paid})`);
    ok(!v.adminGrant({ by: 't', reup: '*' }).ok, 'admin: nothing to reset, nothing done'); }
  // (12-05) an account from before: its picked points put on the path, 다시 나누기 paid back
  const fx = vault(); fx.init('fx'); fx.give('cue', cue.id); fx.set('up:' + cue.id, [0, 0, 0].map((x, j) => j === o[2] ? 2 : 0)); fx.set('upv', 1);
  fx.sql.exec(`INSERT INTO ledger (at, what, coin, dia) VALUES (?, ?, ?, 0)`, Date.now(), 'regroup ' + cue.id, -X.UP_REDO);
  const fc = fx.get('coin', 0), fm = fx.me();
  ok(fm.ups[cue.id].join() === E.upAt(cue, 2).join() && fm.coin === fc + X.UP_REDO && fx.me().coin === fc + X.UP_REDO, 'v5: old upgrades on the path, 다시 나누기 paid back once');
  // 즐겨찾기
  ok(v.fav({ kind: 'cue', id: cue.id, on: true }).ok && v.me().fav.cue.includes(cue.id) && v.fav({ kind: 'cue', id: cue.id, on: false }).ok && !v.me().fav.cue.includes(cue.id) && !v.fav({ kind: 'cue', id: 'nope', on: true }).ok, 'v5: a card starred and not');
  // the family the card shows; a title worn before; titles and achievement faces are not sold
  ok(v.show({ fam: 'pocket' }).ok && v.me().show === 'pocket' && !v.show({ fam: 'x' }).ok, 'v5: the family the card shows');
  ok(!v.buy({ req: req(), kind: 'title', id: 'pro' }).ok && !v.buy({ req: req(), kind: 'card', id: 'goldleaf' }).ok && v.buy({ req: req(), kind: 'card', id: 'cherry' }).ok, 'v5: titles and faces a 도전과제 opens are not sold, the shop\'s are');
  const old = vault(); old.init('o'); old.set('econ', 0); old.pay('test', 1001, 0); old.set('since', 1700000000000);
  old.sql.exec(`INSERT INTO matches (at, kind, mode, log, paid, checked, status) VALUES (?, 'ranked', 'eight', NULL, 100, 1, 'won')`, Date.now());
  const om = old.me(); ok(om.coin === 301 + 200 && old.get('econ') === X.ECON_V && om.counts.rwins === 1 && om.owned.title.includes('first-win') && !om.achNew.length, `v5: an old account's coins in the new unit, its past counted, quietly (${om.coin})`);
  ok(old.legacy({ id: 'calm' }).ok && old.owns('title', 'calm') && !old.legacy({ id: 'spin' }).ok, 'v5: one title worn before is kept');
  // the replay counts the shots' kinds
  const lg = record('eight', {}); const out = playMatch(lg);
  ok(out.ok && Array.isArray(out.kinds) && Array.isArray(out.behind), `v5: the replay's shot kinds ${JSON.stringify(out.kinds)}`);
  console.log('경제 v5: checked');
}
console.log(failed ? `${failed} server check(s) failed` : 'server checks passed');
process.exit(failed ? 1 : 0);
