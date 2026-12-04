/* Playing shots again on the game's own physics, to check what the app says happened.
   The physics gives the same result for the same input, so a shot sent with where the balls stood and how it was struck
   ends exactly where the app saw it end - and a made-up result does not. */
import * as E from './gen/engine.js';
// the furthest from the cue ball's centre a shot may be struck, as a share of its radius (see Replay.begin)
// (any cue's spin may be raised to STAT_MAX by 큐 강화 - economy.js upStat)
const STRIKE_MAX = Math.max(0.79, ...E.CUES.map(c => 0.5 * E.spinMaxOf(c) * (1 + Math.max((c.stat && c.stat.spin) || 0, E.STAT_MAX) / 100))) + 1e-9;
import { logError, shotOk, badShotAt } from './match-log.js';

const seeded = s => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const H = E.createHighlights();

/* A puzzle (web/puzzles.js) and the shots the player solved it with (one, or a two-turn puzzle's two): played from the
   start turn by turn and judged exactly as the app judges them (puzzles.js play) - on the puzzle's own table (4구's,
   or the 7-foot pool table for a pocket puzzle: tables.js physicsFor pzpool) */
export function playPuzzle(id, shot, shots) {
  const Z = E.createPuzzles(), z = Z.byId(id);
  if (!z) return { ok: false, why: 'no such puzzle' };
  const list = Array.isArray(shots) && shots.length ? shots.slice(0, 2) : [shot];
  if (!list.every(shotOk)) return { ok: false, why: 'bad shot' };
  const g = E.createGame(E.physicsFor(E.createPhysics, 'bar'));
  return Z.play(g, z, list, seeded(1), 40).ok ? { ok: true } : { ok: false, why: 'the shot does not solve it' };
}

/* A lesson (web/drills.js) done at its top level: the layout is made again from the seed the device made it from (on that
   table size), the balls set out as the app sets them (app/51-practice.js putLayout), and the shot played - does it do
   what the lesson asks? */
export function playLesson(id, proof) {
  const D = E.createDrills(), d = D.byId(id), p = proof || {};
  if (!d || d.id !== id || !d.make) return { ok: false, why: 'no such lesson' };
  if (!shotOk(p.shot) || !Number.isInteger(p.seed)) return { ok: false, why: 'bad shot' };
  const g = E.createGame(E.physicsFor(E.createPhysics, p.table)), rnd = E.seededRandom(p.seed >>> 0);
  g.start('practice', ['A', ''], false, { rnd: seeded(1) });
  const L = D.make(id, g.P, D.LEVELS, rnd, g.vOf); if (!L) return { ok: false, why: 'no layout' };
  const P = g.P, w = g.world;
  g.MODES.practice.setup(g, null);
  if (L.rack) { g.MODES.eight.setup(g, E.seededRandom((p.seed ^ 0x9e3779b9) >>> 0)); g.placing = null; }
  else { P.place(w, 0, L.cue[0], L.cue[1], null); for (const [bid, x, y] of L.balls) P.place(w, bid, x, y, null); }
  g.isBreak = !!L.rack; P.strike(w, p.shot.aim, p.shot.V, p.shot.a, p.shot.b, p.shot.el || 0);
  const ev = P.run(w, 40);
  return D.judge(L, ev, w.balls[0]) === '' ? { ok: true } : { ok: false, why: 'the shot does not do it' };
}

/* A whole match, from its log (app/50-match.js keeps it): { mode, table, opts, shots: [{ s: where the balls stood (the
   highlights snapshot), aim, V, a, b, el, inHand } | { timeout: true }], winner, points }. Every shot is played from where
   the last one left the balls - only a cue ball in hand may have moved - and the rules are applied as in the app.
   Ends with each player's points (a carom score, or a ball potted on a legal pool shot) and who won.

   It can be played a slice at a time: advance(steps) plays at most that many physics steps (1/120 s each) and returns
   null while there is more, or the result. Between shots (when every ball is still) checkpoint() says where it is, and
   a Replay made from that checkpoint carries on from there - so a server that may only think for a few milliseconds per
   request still plays every shot, a few hundred steps per request. */
/* A match's game at its start, before any shot: a ranked game (open) from its room's seed - the rack and the 4구 roll-out
   as both devices made them (room.js); one played on a device from seed 1. makeAI: the computer player too (a stand-in's
   turn planned by the room - ranked.js standInPlan). */
export function startGame(log, open, makeAI) {
  const o = log && log.opts || {}, g = E.createGame(E.physicsFor(E.createPhysics, log.table), makeAI);
  const rnd = open ? E.seededRandom(log.seed >>> 0) : seeded(1);
  g.start(log.mode, ['A', 'B'], false, { rnd, first: o.first ? 1 : 0, target: o.target, cushions: o.cushions, targets: o.targets, tens: !!o.tens, finish: o.finish, ice: !!o.ice, real: o.real, minus: o.minus !== false, hugu: !!o.hugu, ot: !!o.ot, team: !!o.team });
  if (open && log.mode === 'four') { g.rollOut(E.seededRandom((log.seed ^ 0x5bd1e995) >>> 0)); g.P.run(g.world, 40); g.world.ev = g.P.newEv(); }
  return g;
}
/* The kinds of a shot that 도전과제 and 퀘스트 count (web/content/60-goals.js): from what the physics saw (ev) and how the game
   took it (r), for the seat that played it. Pool (and 스누커): on a fair shot, each ball potted off a cushion (bank - physics
   bankOf), each potted by a ball other than the one first struck (combo); carom: a point after three cushions or more
   (three). Either: a pot or point with the object ball struck first more than 60% of the table's length from the cue ball
   (long), or with draw on it (draw: struck well below the centre). Returns the counts ({ bank: 1, ... }). */
export function shotKinds(g, sh, ev, r) {
  const w = g.world, o = {}, add = k => { o[k] = (o[k] || 0) + 1; };
  const carom = g.mode.table === 'carom' && !g.mode.scored, scored = carom ? r.pts > 0 : !r.foul && ev.pocketed.some(p => p.id !== w.cue);
  if (!scored) return o;
  if (carom) { if (ev.cushions >= 3) add('three'); }
  else for (const p of ev.pocketed) { if (p.id === w.cue) continue; if (p.rail) add('bank'); if (ev.firstHit != null && p.id !== ev.firstHit) add('combo'); }
  const c = sh.s.balls[w.cue], f = ev.firstHit != null ? sh.s.balls[ev.firstHit] : null;
  if (c && f && Math.hypot(f[0] - c[0], f[1] - c[1]) > 1.2 * g.P.HL) add('long');
  if ((sh.b || 0) < -0.35) add('draw');
  return o;
}

export class Replay {
  // open: a ranked game's log (room.js) - it may stop before the end (someone left), and who won is what the replay says,
  // not what a player claims. A shot carries the seat that sent it (seat), checked against whose turn it was; a failing
  // shot's index is in the answer (at), so the seat that sent it can be held to it.
  constructor(log, cp, open) {
    this.log = log; this.open = !!open; const o = log && log.opts || {};
    const why = logError(log); if (why) { const at = badShotAt(log); this.out = at == null ? { ok: false, why } : { ok: false, why: `shot ${at}: ${why}`, at }; return; }
    this.g = startGame(log, this.open);
    this.i = 0; this.points = [0, 0]; this.running = false;
    // (for 도전과제 and 퀘스트: each seat's kinds of shot - shotKinds - and the most it was behind)
    this.kinds = [{}, {}]; this.behind = [0, 0];
    // Older checkpoints did not save a win (no 'over' at all). Replaying those terminal checkpoints from the start recovers
    // pending rewards. (One of now has over: null when the game went on - the room's replay kept up with play, RoomCore.ahead.)
    if (cp && cp.i === log.shots.length && cp.over === undefined) cp = null;
    if (cp) { this.i = cp.i; this.points = cp.points.slice(); if (Array.isArray(cp.kinds)) this.kinds = cp.kinds.map(k => Object.assign({}, k)); if (Array.isArray(cp.behind)) this.behind = cp.behind.slice(); if (!this.g.restore(cp.game)) this.out = { ok: false, why: 'bad checkpoint' }; else { this.g.world.ice = !!o.ice; this.g.world.real = this.g.real; this.g.over = cp.over || null; this.fresh = !!cp.fresh; if (cp.rnd != null && this.g.rnd.seek) this.g.rnd.seek(cp.rnd); } }
  }
  // (rnd: where the rack's chances have got to - a break that does not stand is racked again from them, game.js)
  checkpoint() { return this.running || this.out ? null : { i: this.i, points: this.points.slice(), kinds: this.kinds.map(k => Object.assign({}, k)), behind: this.behind.slice(), game: JSON.parse(JSON.stringify(this.g.serialize())), over: this.g.over && { ...this.g.over }, fresh: !!this.fresh, rnd: this.g.rnd && this.g.rnd.state ? this.g.rnd.state() : null }; }
  // the next shot set going, or the end of the match
  begin() {
    const g = this.g, log = this.log, o = log.opts || {};
    // (a timeout is the turn of the seat whose clock ran out: a seat cannot run out another's - Codex B11)
    while (this.i < log.shots.length && !g.over && log.shots[this.i].timeout) {
      const t = log.shots[this.i]; if (t.seat != null && t.seat !== g.shooter()) return this.out = { ok: false, why: `shot ${this.i}: a timeout not on this seat's turn`, at: this.i };
      g.timeout(); this.i++;
    }
    if (this.i >= log.shots.length || g.over) {
      if (this.open) return this.out = { ok: true, points: this.points, winner: g.over ? g.over.winner : null, draw: !!(g.over && g.over.draw), kinds: this.kinds, behind: this.behind };
      if (!g.over) return this.out = { ok: false, why: 'the match does not end' };
      if (log.winner !== g.over.winner) return this.out = { ok: false, why: 'a different winner' };
      return this.out = { ok: true, points: this.points, winner: g.over.winner, kinds: this.kinds, behind: this.behind };
    }
    const sh = log.shots[this.i], w = g.world, i = this.i;
    if (!shotOk(sh) || !sh.s || !Array.isArray(sh.s.balls) || sh.s.balls.length !== w.balls.length) return this.out = { ok: false, why: `shot ${i}: bad`, at: i };
    if (sh.seat != null && sh.seat !== g.shooter()) return this.out = { ok: false, why: `shot ${i}: not this seat's turn`, at: i };
    // (the first shot of a game played on one device may start from any rack; a ranked game's from its seed's)
    // (nor a new rack after a break that did not stand, on a game played on one device: its rack was the device's own)
    if ((i > 0 && !this.fresh) || this.open) for (let j = 0; j < w.balls.length; j++) {
      if (j === w.cue && g.placing) continue;
      const b = w.balls[j], v = sh.s.balls[j];
      if (!!v[2] !== b.on || (b.on && (Math.abs(v[0] - b.x) > 1e-7 || Math.abs(v[1] - b.y) > 1e-7))) return this.out = { ok: false, why: `shot ${i}: ball ${j} is not where the last shot left it`, at: i };
    }
    // the cue ball is the game's, not the shot's to say; one in hand goes on the cloth, clear of the others, behind the head
    // string on a break (as app/80-input.js tryPlace and the computer put it) - Codex B12
    if (sh.s.cue !== w.cue) return this.out = { ok: false, why: `shot ${i}: not the cue ball`, at: i };
    if (g.placing && (i > 0 || this.open)) {
      const v = sh.s.balls[w.cue];
      if (!v[2] || !g.P.isFree(w, v[0], v[1], w.cue) || (g.placing === 'kitchen' && v[0] > -g.P.HL / 2 + 1e-9)) return this.out = { ok: false, why: `shot ${i}: the cue ball cannot go there`, at: i };
    }
    // no harder than the seat's cue strikes at full gauge (Codex B14)
    if (this.open && Array.isArray(log.cues) && sh.V > this.vMax(g.shooter())) return this.out = { ok: false, why: `shot ${i}: harder than the cue can strike`, at: i };
    // no further from the ball's centre than any cue strikes (one with no strike limit, at full pad - content/20-cues.js
    // TRAITS) or the computer does (a stand-in's plan: web/ai/50-human.js, 0.79 of the radius)
    if (this.open && Math.hypot(sh.a || 0, sh.b || 0) > STRIKE_MAX) return this.out = { ok: false, why: `shot ${i}: struck further out than a cue can`, at: i };
    H.restore(w, sh.s); if (!!sh.s.ice !== !!o.ice) return this.out = { ok: false, why: 'ice changed', at: i };
    w.real = g.real;                                                           // (the add-on is the game's rules', not the shot's to say)
    this.me = g.turn; g.beginShot(); g.P.strike(w, sh.aim, sh.V, sh.a, sh.b, sh.el || 0); this.t = 0; this.running = true;
    return null;
  }
  /* The hardest a seat can strike: the full gauge (g.vOf(1), a break's extra included) times its cue's power stat - the
     sum a stroke makes (web/app/80-input.js) - and never less than an ordinary cue's: a stand-in's plan (web/ai) strikes up
     to g.vOf(1) whatever it holds. log.cues: each seat's cue id (the room's, from the players' gear; null: the usual). */
  vMax(seat) {
    // (its 큐 강화 too - log.ups: each seat's points put in [power, spin, guide], the vault's - economy.js upStat)
    const id = this.log.cues[seat], c = E.CUES.find(q => q.id === id), up = Array.isArray(this.log.ups) ? this.log.ups[seat] : null;
    const k = 1 + ((c ? E.upStat(c, up).power : 0) || 0) / 100;
    return this.g.vOf(1) * Math.max(1, k) * (1 + 1e-9);
  }
  advance(steps) {
    while (!this.out && steps > 0) {
      if (!this.running) { if (this.begin()) break; continue; }
      const g = this.g, w = g.world, P = g.P;
      while (steps > 0 && !P.rest(w) && this.t < 40) { P.step(w, 1 / 120); this.t += 1 / 120; steps--; }
      if (!P.rest(w) && this.t < 40) break;                                       // (out of steps for now, mid-shot)
      for (const b of w.balls) b.wz = 0;                                          // (as physics.run ends a shot)
      const potted = w.ev.pocketed.filter(p => p.id !== 0).length, r = g.resolve().r; this.fresh = !!r.rerack;
      // (as the device counts them - app/50-match.js: a carom score; 스누커's own score, a foul's points to the other - QA R04;
      // a pool table's legal pots)
      if (g.mode.table === 'carom' || g.mode.scored) { if (r.pts > 0) this.points[this.me] += r.pts; if (g.mode.scored && r.give) this.points[1 - this.me] += r.give; } else if (!r.foul) this.points[this.me] += potted;
      try { const k = shotKinds(g, this.log.shots[this.i], w.ev, r), m = this.kinds[this.me] || (this.kinds[this.me] = {}); for (const q in k) m[q] = (m[q] || 0) + k[q]; } catch (e) { /* (only counted - never stops a replay) */ }
      for (const s of [0, 1]) this.behind[s] = Math.max(this.behind[s], this.points[1 - s] - this.points[s]);
      this.running = false; this.i++;
      this.lastCp = this.checkpoint();                                          // (including a win at the last step of a slice)
    }
    return this.out || null;
  }
}
// all of it at once (for a server that may think as long as it likes, and for the tests)
export const playMatch = log => new Replay(log).advance(Infinity);
export { E };
export const DRILLS = E.createDrills();
