/* One player's vault: coins, diamonds, what they own, rating, the puzzles they were paid for. Each account is one Durable
   Object, and a Durable Object handles one request at a time - so a balance is read, checked and changed with nothing in
   between (no paying twice by sending two requests at once). Every change also carries the app's own request number:
   the same number again gets the first answer back and changes nothing (no paying twice by sending one request twice).
   The app never says how much it has; it says what it did, and this decides what that is worth.
   `sql` is the Durable Object's SQLite (ctx.storage.sql) - or, in the tests, node's. */
import { E, playPuzzle, playMatch, playLesson, Replay, DRILLS } from './check.js';
import { logError, matchKey } from './match-log.js';
import { FriendsCore } from './friends-core.js';

const KINDS = { cue: E.CUES, ball: E.BALLSKINS, table: E.CLOTHS, trail: E.TRAILS, card: E.CARD_BGS, title: E.TITLES };   // (card, title: the player card's look - content/50-cards.js)
const day = () => new Date().toISOString().slice(0, 10);
export const MAX_DEVICES = 8;
export const PZHELP_DAY = 20;                // puzzles not yet over an account may ask help with in a day (puzzleHelp)

export const RGAME_KEEP = 90 * 86400000;     // ms a ranked game's record is kept (owner 11-25: 90 days)
export class VaultCore {
  // tx(fn): runs fn as one transaction - all of it happens or none (ctx.storage.transactionSync in the Durable Object)
  constructor(sql, env, tx) {
    this.sql = sql; this.env = env || {}; this.tx = tx || (fn => fn());
    sql.exec(`CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT)`);
    sql.exec(`CREATE TABLE IF NOT EXISTS owned (kind TEXT, id TEXT, at INTEGER, PRIMARY KEY (kind, id))`);
    sql.exec(`CREATE TABLE IF NOT EXISTS solved (id INTEGER PRIMARY KEY, at INTEGER)`);
    sql.exec(`CREATE TABLE IF NOT EXISTS pztry (id INTEGER PRIMARY KEY, res TEXT, r INTEGER, at INTEGER)`);   // (each puzzle's counted attempt: puzzleTry)
    sql.exec(`CREATE TABLE IF NOT EXISTS pzhelp (id INTEGER, level INTEGER, after INTEGER, at INTEGER)`);   // (each hint or answer asked for: puzzleHelp)
    sql.exec(`CREATE TABLE IF NOT EXISTS reqs (req TEXT PRIMARY KEY, res TEXT, at INTEGER)`);
    sql.exec(`CREATE TABLE IF NOT EXISTS match_claims (digest TEXT PRIMARY KEY, at INTEGER)`);
    sql.exec(`CREATE TABLE IF NOT EXISTS daily (day TEXT PRIMARY KEY, coins INTEGER)`);
    sql.exec(`CREATE TABLE IF NOT EXISTS matches (n INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, kind TEXT, mode TEXT, log TEXT, paid INTEGER, checked INTEGER, status TEXT, cp TEXT, why TEXT)`);
    sql.exec(`CREATE TABLE IF NOT EXISTS ledger (n INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER, what TEXT, coin INTEGER, dia INTEGER)`);
    // (the ranked games' shots, kept with the account 90 days for fair play - ranked.js recordOf, owner 11-25)
    sql.exec(`CREATE TABLE IF NOT EXISTS rgames (room TEXT PRIMARY KEY, at INTEGER, mode TEXT, won INTEGER, coins INTEGER, rec TEXT)`);
    // (친구: friends-core.js - the friends, requests, invitations; the handle's tag is kv 'tag')
    this.fr = new FriendsCore(sql);
  }
  get(k, d) { const r = this.sql.exec(`SELECT v FROM kv WHERE k = ?`, k).toArray(); return r.length ? JSON.parse(r[0].v) : d; }
  set(k, v) { this.sql.exec(`INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v`, k, JSON.stringify(v)); }
  // money moves only through here, and every move is written down
  pay(what, coin, dia) {
    const c = this.get('coin', 0) + (coin || 0), d = this.get('dia', 0) + (dia || 0);
    if (c < 0 || d < 0) throw new Error('not enough');
    this.set('coin', c); this.set('dia', d);
    this.sql.exec(`INSERT INTO ledger (at, what, coin, dia) VALUES (?, ?, ?, ?)`, Date.now(), what, coin || 0, dia || 0);
  }

  init(secretHash) { if (this.get('secret')) return false; this.set('secret', secretHash); this.set('since', Date.now()); this.set('dama', E.ECONOMY.DAMA_START); this.set('rd', E.ECONOMY.RD_START); this.set('r5', 1); this.set('econ', E.ECONOMY.ECON_V); return true; }
  // (any of the account's keys opens it: the first device's, and each device linked since - link.js, devices)
  authed(secretHash) { const s = this.get('secret'); return !!s && (s === secretHash || this.get('devices', []).some(d => d.h === secretHash)); }
  // another device linked to this account: its key's hash (from the front door, never from a device). At most MAX_DEVICES
  // besides the first; the longest unused goes when there would be more.
  addDevice(secretHash) {
    if (!this.get('secret') || typeof secretHash !== 'string' || !/^[0-9a-f]{64}$/.test(secretHash)) return { ok: false, why: 'bad device' };
    const d = this.get('devices', []).filter(x => x.h !== secretHash); d.push({ h: secretHash, at: Date.now() });
    while (d.length > MAX_DEVICES) d.shift();
    this.set('devices', d); return { ok: true, devices: 1 + d.length };
  }
  known(kind, id) { return (KINDS[kind] || []).some(q => q.id === id); }
  // (everyone's: a 일반 thing - but not a title or a card face a 도전과제 opens: content/50-cards.js, 60-goals.js)
  everyones(kind, it) { return !(it.rarity > 0) && !(kind === 'title' && it.id !== 'none') && !it.ach; }
  owns(kind, id) { const it = (KINDS[kind] || []).find(q => q.id === id); return !!it && (this.everyones(kind, it) || this.sql.exec(`SELECT 1 FROM owned WHERE kind = ? AND id = ?`, kind, id).toArray().length > 0); }
  give(kind, id) { if (!this.owns(kind, id)) this.sql.exec(`INSERT INTO owned (kind, id, at) VALUES (?, ?, ?)`, kind, id, Date.now()); }
  me() {
    this.econ5();                                                       // (경제 v5's one change for an account from before)
    if (this.get('secret')) this.upFix();                               // (12-05: 강화 on its set path)
    // (one read for everything owned; the 일반 things are everyone's)
    const bought = new Set(this.sql.exec(`SELECT kind, id FROM owned`).toArray().map(r => r.kind + ':' + r.id)), owned = {};
    for (const k in KINDS) owned[k] = KINDS[k].filter(q => this.everyones(k, q) || bought.has(k + ':' + q.id)).map(q => q.id);
    /* 5.0: the rating went from the old 다마's small scale (started at 30, an even game moving 3) to chess.com's (500, Glicko -
       economy.js); an account from before is moved over once, its distance from the start kept at four times the size,
       and a little surer than a new one (it has played). (An account from the very first days, at 1000, starts again.) */
    if (!this.get('r5')) { const old = this.get('dama', null);
      if (old != null) { this.set('dama', old >= 1000 ? E.ECONOMY.DAMA_START : Math.max(E.ECONOMY.DAMA_FLOOR, Math.round(E.ECONOMY.DAMA_START + (old - 30) * 4))); this.set('rd', old >= 1000 ? E.ECONOMY.RD_START : 250); }
      this.set('r5', 1); }
    // (dama: the highest of the three - what the screens show; damas: each family's; rd: how sure, the highest's)
    const damas = this.damas(), top = E.FAMILIES.reduce((a, f) => damas[f] > damas[a] ? f : a, 'carom');
    // (승급전 under way and the shields, by family: economy.js PROMO_*)
    const promo = {}, shield = {}; for (const f of E.FAMILIES) { const p = this.promoOf(f); if (p) promo[f] = p; const s = this.get('shield:' + f, 0); if (s) shield[f] = s; }
    return { coin: this.get('coin', 0), dia: this.get('dia', 0), dama: damas[top], damas, promo, shield, promoLast: this.get('promoLast', null), rd: Math.round(this.rd(top)), rds: Object.fromEntries(E.FAMILIES.map(f => [f, Math.round(this.rd(f))])), owned, devices: 1 + this.get('devices', []).length,
      prizes: Object.keys(E.ECONOMY.LESSON_PRIZE).filter(v => this.get('prize:' + v)),
      // a member (signed up with Google: link.js) and their nickname; the tutorial's prize taken; the progress kept here
      // for the account's other devices (the app's own: lessons, puzzles - save())
      joined: !!this.get('joined'), nick: this.get('nick', null), tag: this.get('tag', null), tut: !!this.get('tut'), save: this.get('save', null),
      // debug mode, turned on for this account in the admin console (adminGrant debug): the app's 디버그 settings
      debug: !!this.get('debug'),
      checking: this.sql.exec(`SELECT COUNT(*) AS c FROM matches WHERE status = 'checking'`).toArray()[0].c,
      // (경제 v5: the ranked streak; 큐 강화 by cue; the family the card shows (null: the highest); the counters 도전과제 and
      // 퀘스트 read, the quests now and the 도전과제 met lately - goals())
      streak: this.get('streak', 0), ups: this.ups(), bks: this.bks(), fav: this.favs(), cases: this.casesOut(), show: this.get('show', null), econ: this.get('econ', 0), unit: this.get('unit', null), ...this.goals(),
      solved: this.sql.exec(`SELECT id FROM solved`).toArray().map(r => r.id), pzr: this.pzr() };
  }

  // a change the app asked for: once per request number
  // (a request number already answered - the vault passes a match on to the dataset only the first time: vault.js)
  seen(req) { return typeof req === 'string' && this.sql.exec(`SELECT 1 FROM reqs WHERE req = ?`, req).toArray().length > 0; }
  once(req, fn) {
    if (typeof req !== 'string' || !/^[A-Za-z0-9_-]{8,64}$/.test(req)) return { ok: false, why: 'no request number' };
    return this.tx(() => {
      const had = this.sql.exec(`SELECT res FROM reqs WHERE req = ?`, req).toArray();
      if (had.length) return JSON.parse(had[0].res);
      const res = fn(), keep = Object.assign({}, res); delete keep.me;
      // A failed receipt write must roll back the payment too. Operational errors propagate so the client can retry.
      this.sql.exec(`INSERT INTO reqs (req, res, at) VALUES (?, ?, ?)`, req, JSON.stringify(keep), Date.now());
      if (Math.random() < 0.02) this.sql.exec(`DELETE FROM reqs WHERE at < ?`, Date.now() - 14 * 864e5);
      return res;
    });
  }

  buy({ req, kind, id }) {
    return this.once(req, () => {
      const it = (KINDS[kind] || []).find(q => q.id === id);
      if (!it) return { ok: false, why: 'no such item' };
      if (it.reward) return { ok: false, why: 'a lesson reward, not for sale' };
      if (it.debug) return { ok: false, why: 'a debug item, not for sale' };
      if (it.ach || (kind === 'title') || (kind === 'card' && !it.shop)) return { ok: false, why: 'opened by a 도전과제, not for sale' };
      if (this.owns(kind, id)) return { ok: false, why: 'already owned' };
      const price = E.priceOf(it);
      if (this.get('coin', 0) < (price.coin || 0) || this.get('dia', 0) < (price.dia || 0)) return { ok: false, why: 'not enough' };
      this.pay(`buy ${kind}:${id}`, -(price.coin || 0), -(price.dia || 0));
      this.sql.exec(`INSERT INTO owned (kind, id, at) VALUES (?, ?, ?)`, kind, id, Date.now());
      return { ok: true, me: this.me() };
    });
  }

  // a puzzle solved (perhaps offline, days ago): checked by playing the shot again, paid the first time only
  puzzle({ req, id, shot, shots }) {
    return this.once(req, () => {
      if (this.sql.exec(`SELECT 1 FROM solved WHERE id = ?`, id).toArray().length) return { ok: true, paid: 0, me: this.me() };
      const r = playPuzzle(id, shot, shots); if (!r.ok) return { ok: false, why: r.why };
      this.sql.exec(`INSERT INTO solved (id, at) VALUES (?, ?)`, id, Date.now());
      // (a stage's 챌린지 - its tenth: puzzles.js challenge - pays diamonds as well)
      const Z = E.createPuzzles(), dia = Z.challenge(Z.byId(id)) ? E.ECONOMY.PUZZLE_CHALLENGE_DIA : 0;
      // (fair play's sanction ②: no puzzle coins while it lasts - solved all the same)
      if (this.sanctioned('pzBlock')) { this.bump({ puzzles: 1 }); return { ok: true, paid: 0, dia: 0, blocked: true, me: this.me() }; }
      this.pay(`puzzle ${id}`, E.ECONOMY.PUZZLE, dia);
      this.bump({ puzzles: 1 });
      return { ok: true, paid: E.ECONOMY.PUZZLE, dia, me: this.me() };
    });
  }

  /* A puzzle's answer, asked for (owner 11-25: the answers are not in the app - web/puzzles.js): level 1 a hint, 2 the
     answer; after: asked once the puzzle was over (not while it counted). Each is kept - a hint asked while the puzzle
     counted makes its attempt one star at most (puzzleTry); the rest is for fair play (planned: claude/cue-ai-upgrade-plan.md 4절). */
  puzzleHelp({ id, level }) {
    const Z = E.createPuzzles(), z = Z.byId(id | 0); if (!z || !z.sol) return { ok: false, why: 'no such puzzle' };
    /* (12-29) whether the puzzle was over is what the account has on record, not what the app says; and at most PZHELP_DAY
       puzzles not yet over are helped with in a day (one already helped with may be asked again) */
    const has = q => this.sql.exec(q, z.id).toArray().length > 0, lv = level === 2 ? 2 : 1;
    const over = has(`SELECT 1 FROM pztry WHERE id = ?`) || has(`SELECT 1 FROM solved WHERE id = ?`);
    if (!over && !has(`SELECT 1 FROM pzhelp WHERE id = ? AND after = 0`)) {
      const k = 'pzhelpDay', d = E.questDay(), q = this.get(k, null), c = q && q.d === d ? q.c : 0;
      if (c >= PZHELP_DAY) return { ok: false, why: 'too many today' };
      this.set(k, { d, c: c + 1 });
    }
    if (!this.sql.exec(`SELECT 1 FROM pzhelp WHERE id = ? AND level = ? AND after = ?`, z.id, lv, over ? 1 : 0).toArray().length)
      this.sql.exec(`INSERT INTO pzhelp (id, level, after, at) VALUES (?, ?, ?, ?)`, z.id, lv, over ? 1 : 0, Date.now());
    return { ok: true, id: z.id, sol: z.sol };
  }
  /* 퍼즐 레이팅 (owner 11-23/24; out of the player's sight since 11-24 밤): a puzzle over (52-puzzle.js pzr) - res its
     score, 1 solved at the first try, 0.75 the second, 0.5 the third (or after a hint), 0 missed three times (its shots
     played again: ones that do not solve it count as missed); the first set's 'o' (1), 'x' (0), 'h' (nothing) still taken. The game's
     rating moves as puzzles.js tryAfter says (Glicko - the device moved it the same way at once), only the first time a
     puzzle is tried; the attempt is passed on to the puzzles' book (puzzlebook-core.js: the puzzle rated back, and kept
     for the puzzle AI to learn from) - book: what to pass on, read by vault.js. */
  /* (st: the stars the app gave it, 0 .. 3 - the score of each is a knob the admin may turn (puzzlebook-core.js CFG), so any
     score from 0 to 1 is taken; start: the rating a first attempt starts from, the book's knob - handed in by vault.js, never
     the app's) */
  puzzleTry({ req, id, res, shots, st, start }) {
    return this.once(req, () => {
      const Z = E.createPuzzles(), z = Z.byId(id), sc = res === 'o' ? 1 : res === 'x' ? 0 : res === 'h' ? 'h' : typeof res === 'number' && res >= 0 && res <= 1 ? res : null;
      if (!z || sc == null) return { ok: false, why: 'no such puzzle' };
      const k = Z.gameOf(z), key = 'pz:' + k, s0 = Number.isFinite(start) && start >= 100 && start <= 3000 ? { r: start, rd: Z.RATE.RD0, n: 0 } : null, before = this.get(key, null) || s0;
      if (this.sql.exec(`SELECT 1 FROM pztry WHERE id = ?`, id).toArray().length) return { ok: true, again: true, pzr: this.pzr() };
      let got = sc; if (got !== 'h' && got > 0 && !playPuzzle(id, null, shots).ok) got = 0;
      // (fair play: a solve with the stored answer itself - aim to a ten-thousandth of a radian, pace and tip as written:
      // the answer read off somewhere, not found - counted, never acted on here)
      if (got !== 'h' && got > 0 && Array.isArray(shots) && z.sol) { const sol = Z.turnsOf(z) > 1 ? z.sol : [z.sol];
        if (shots.length && sol.every((q, t) => { const x = shots[t]; return x && Math.abs(Math.atan2(Math.sin(x.aim - q[0]), Math.cos(x.aim - q[0]))) < 1e-4 && Math.abs(x.V / q[1] - 1) < 2e-3 && Math.abs((x.a || 0) - q[2]) < 0.01 && Math.abs((x.b || 0) - q[3]) < 0.01; })) this.set('pzExact', this.get('pzExact', 0) + 1); }
      // (a hint taken from the server while it counted: one star at most, whatever the app says - puzzleHelp)
      if (got !== 'h' && got > 0.5 && this.sql.exec(`SELECT 1 FROM pzhelp WHERE id = ? AND after = 0`, id).toArray().length) { got = 0.5; st = 1; }
      const after = Z.tryAfter(before, z, got === 'h' ? 'h' : got);
      // (what the player is shown in its place, 11-24 밤: the puzzles solved and the stars won - w, st; a score's stars:
      // 1 three, 0.75 two, 0.5 one)
      after.w = ((before && before.w) || 0) + (got !== 'h' && got > 0 ? 1 : 0);
      after.st = ((before && before.st) || 0) + (got === 'h' || !(got > 0) ? 0 : Number.isInteger(st) && st >= 1 && st <= 3 ? st : got >= 1 ? 3 : got >= 0.75 ? 2 : 1);
      this.sql.exec(`INSERT INTO pztry (id, res, r, at) VALUES (?, ?, ?, ?)`, id, String(got), after.r, Date.now());
      this.set(key, after);
      return { ok: true, res: got, pzr: this.pzr(), book: got === 'h' ? null : { id, res: got, pr: before ? before.r : Z.RATE.START, prd: before ? before.rd : Z.RATE.RD0 } };
    });
  }
  // the account's puzzle ratings, by game ({ four: { r, rd, n, w, st }, pocket: ... } - the games tried)
  // whether the account has a puzzle rating for puzzle id's game yet (vault.js: if not, the book's starting rating is asked)
  pzNew(id) { const Z = E.createPuzzles(), z = Z.byId(id); return !!z && !this.get('pz:' + Z.gameOf(z), null); }
  pzr() { const o = {}; for (const k of ['four', 'pocket']) { const v = this.get('pz:' + k, null); if (v) o[k] = v; } return o; }

  // how sure this account's rating is now: as last set, less sure for every day since its last ranked game (economy.js)
  rd(f) { return E.rdNow(this.get('rd:' + f, this.get('rd', E.ECONOMY.RD_START)), (Date.now() - this.get('rdAt:' + f, this.get('rdAt', Date.now()))) / 86400000); }
  // a family's rating (economy.js familyOf): its own once it has one, else the one rating there was before the split
  damaOf(f) { return this.get('dama:' + f, this.get('dama', E.ECONOMY.DAMA_START)); }
  damas() { const o = {}; for (const f of E.FAMILIES) o[f] = this.damaOf(f); return o; }
  // a family's 승급전 under way ({ to: the tier, w, l }) or null; its demotion shield (games left)
  promoOf(f) { return this.get('promo:' + f, null); }
  /* A ranked game's change to its family's rating, through 승급전 and the shield (economy.js PROMO_*): returns the rating
     to keep and what happened ('promo' opened, 'up' reached, 'failed', 'shield' used, or null) */
  promoStep(f, won, draw, d) {
    const X = E.ECONOMY, T = X.TIER_AT, before = this.damaOf(f), next = Math.max(X.DAMA_FLOOR, before + d), p = this.promoOf(f);
    if (p) {
      if (!draw) won ? p.w++ : p.l++;
      if (p.w >= X.PROMO_WINS) {
        this.set('promo:' + f, null); this.set('shield:' + f, X.PROMO_SHIELD);
        // (a tier's prize, the first time any family reaches it - v5's big lumps, economy.js PROMO_PRIZE)
        if (!this.get(`promoPrize:${p.to}`)) { this.set(`promoPrize:${p.to}`, Date.now()); this.set(`promoPrize:${f}:${p.to}`, Date.now()); const z = X.PROMO_PRIZE[p.to]; if (z && (z.coin || z.dia)) { this.pay(`promo ${f} ${p.to}`, z.coin || 0, z.dia || 0); this.set('lump', { what: 'tier', t: p.to, coin: z.coin || 0, dia: z.dia || 0, at: Date.now() }); } }
        return [Math.max(T[p.to], next), 'up'];
      }
      if (p.l >= X.PROMO_WINS) { this.set('promo:' + f, null); return [Math.min(next, T[p.to] - 1), 'failed']; }
      this.set('promo:' + f, p); return [Math.min(next, T[p.to] - 1), null];
    }
    const tb = E.tierOf(before), tn = E.tierOf(next);
    if (won && tn > tb && T[tb + 1] != null) { this.set('promo:' + f, { to: tb + 1, w: 0, l: 0 }); return [T[tb + 1] - 1, 'promo']; }
    if (tn < tb) { const sh = this.get('shield:' + f, 0); if (sh > 0) { this.set('shield:' + f, sh - 1); return [T[tb], 'shield']; } }
    return [next, null];
  }
  // a game's result from its room (room.js), once per room: coins, the change in rating and how sure it is now - a ranked
  // game, or one with an invited friend (kind 'invite': no rating).
  /* a ranked game's record (ranked.js recordOf) kept 90 days, the oldest let go as a new one comes - its shots, how each
     was aimed, the coins it paid (what fair play would take back) */
  keepGame(room, mode, won, coins, rec) {
    const t = Date.now(); this.sql.exec(`DELETE FROM rgames WHERE at < ?`, t - RGAME_KEEP);
    const body = rec && typeof rec === 'object' && Array.isArray(rec.shots) ? JSON.stringify(rec) : null;
    if (body && body.length > 400000) return;
    this.sql.exec(`INSERT OR IGNORE INTO rgames (room, at, mode, won, coins, rec) VALUES (?, ?, ?, ?, ?, ?)`, room, t, mode, won ? 1 : 0, coins | 0, body);
  }
  // the admin's look at them: { list } newest first (no shots), or { room } one whole
  adminGames({ room, before, limit }) {
    this.sql.exec(`DELETE FROM rgames WHERE at < ?`, Date.now() - RGAME_KEEP);
    if (typeof room === 'string') { const r = this.sql.exec(`SELECT room, at, mode, won, coins, rec FROM rgames WHERE room = ?`, room).toArray()[0]; return r ? { ok: true, game: Object.assign({}, r, { rec: r.rec ? JSON.parse(r.rec) : null }) } : { ok: false, why: 'no such game' }; }
    const n = Math.max(1, Math.min(500, limit | 0 || 200)), rows = this.sql.exec(`SELECT room, at, mode, won, coins, rec FROM rgames WHERE at < ? ORDER BY at DESC LIMIT ?`, +before || 9e15, n).toArray();
    return { ok: true, games: rows.map(r => { const x = r.rec ? JSON.parse(r.rec) : null; return { room: r.room, at: r.at, mode: r.mode, won: !!r.won, coins: r.coins, me: x && x.me, opp: x && x.opp, oppPerson: x && x.oppPerson, shots: x ? x.shots.length : 0, rec: undefined }; }) };
  }
  /* ---- 페어플레이 (owner 11-25; plan claude/cue-ai-upgrade-plan.md 4절, 8절): what the account's ranked games and puzzle
     tries say, for the admin console to look over - never acted on here. The thresholds and weights that would make a
     number a flag are the server's (the directory's fp config, set from the console), not the code's: the code is public. */
  sanctioned(k) { const v = this.get(k, null); return !!v && v.until > Date.now(); }
  fpSummary() {
    const t = Date.now(), rows = this.sql.exec(`SELECT at, mode, won, coins, rec FROM rgames WHERE at >= ? ORDER BY at`, t - RGAME_KEEP).toArray();
    let shots = 0, won = 0, dd = 0, opp = 0, wk = 0; const think = [], settle = [], one = [], hid = [];
    for (const r of rows) {
      const x = r.rec ? JSON.parse(r.rec) : null; won += r.won ? 1 : 0; if (r.at > t - 7 * 86400000) wk++;
      if (!x) continue; shots += x.shots.length; if (x.dd) dd += x.dd[0] || 0; if (x.opp != null) opp += x.opp;
      for (const b of x.bh || []) { if (!b) continue; if (Number.isFinite(b.think)) think.push(b.think); if (Number.isFinite(b.settle)) settle.push(b.settle); one.push(b.big ? 0 : 1); hid.push(b.hid > 0 ? 1 : 0); }
    }
    const med = a => { if (!a.length) return null; const q = a.slice().sort((x, y) => x - y); return q[q.length >> 1]; };
    const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
    const cv = a => { const m = mean(a); if (!m || a.length < 5) return null; return Math.sqrt(mean(a.map(v => (v - m) ** 2))) / m; };
    const pz = this.sql.exec(`SELECT res FROM pztry`).toArray(), pf = pz.filter(r => r.res !== 'h'), r3 = v => Math.round(v * 1000) / 1000;
    const me = this.me();
    return { games: rows.length, week: wk, shots, won, dd, oppAvg: rows.length ? Math.round(opp / rows.length) : null, dama: me.dama, since: this.get('since', 0),
      think: med(think), thinkCv: cv(think) != null ? r3(cv(think)) : null, settle: med(settle), oneAim: one.length ? r3(mean(one)) : null, hid: hid.length ? r3(mean(hid)) : null,
      pzN: pf.length, pzFirst: pf.length ? r3(pf.filter(r => +r.res >= 1).length / pf.length) : null, pzExact: this.get('pzExact', 0),
      ban: this.sanctioned('ban') ? this.get('ban').until : null, pzBlock: this.sanctioned('pzBlock') ? this.get('pzBlock').until : null };
  }
  /* The admin's sanction (owner 11-25 19:03): ① no ranked matchmaking for `days` (ban), ② no puzzle coins for as long
     (pzBlock), ③ the rating back to the start (reset), ④ the coins the listed games (rooms) paid taken back (confiscate -
     each once, never below nothing), ⑤ the rating the beaten opponents of the listed games lost given back (refund - returned for
     the front door to pay, each room once: refundOf). lift: ① and ② ended now. */
  adminSanction({ by, why, days, ban, pzBlock, reset, rooms, confiscate, refund, lift }) {
    const note = `${String(by || 'admin').slice(0, 40)}${why ? ' · ' + String(why).slice(0, 80) : ''}`, did = [], back = [], t = Date.now();
    const d = Math.max(0, Math.min(3650, +days || 0)), list = Array.isArray(rooms) ? rooms.filter(r => typeof r === 'string' && /^[0-9a-f]{32}$/.test(r)).slice(0, 500) : [];
    if ((ban || pzBlock) && !d) return { ok: false, why: 'days' };
    return this.tx(() => {
      if (lift) { for (const k of ['ban', 'pzBlock']) if (this.get(k, null)) { this.set(k, null); did.push(`lifted ${k}`); } }
      if (ban) { this.set('ban', { until: t + d * 86400000, at: t, by: note }); did.push(`ranked ban ${d}d`); }
      if (pzBlock) { this.set('pzBlock', { until: t + d * 86400000, at: t, by: note }); did.push(`puzzle coins off ${d}d`); }
      if (reset) { did.push(`dama ${JSON.stringify(this.damas())} -> ${E.ECONOMY.DAMA_START}`); this.set('dama', E.ECONOMY.DAMA_START); for (const f of E.FAMILIES) { this.set('dama:' + f, E.ECONOMY.DAMA_START); this.set('rd:' + f, E.ECONOMY.RD_START); this.set('promo:' + f, null); } }
      let take = 0;
      for (const room of list) {
        const r = this.sql.exec(`SELECT coins, rec FROM rgames WHERE room = ?`, room).toArray()[0]; if (!r) continue;
        if (confiscate && !this.get('taken:' + room) && r.coins > 0) { take += r.coins; this.set('taken:' + room, t); }
        const x = r.rec ? JSON.parse(r.rec) : null;
        if (refund && x && x.oppAcct && x.dd && x.dd[1] < 0 && !this.get('refunded:' + room)) { this.set('refunded:' + room, t); back.push({ acct: x.oppAcct, room, mode: x.mode, dama: -x.dd[1] }); }
      }
      if (take) { const c = Math.min(take, this.get('coin', 0)); if (c > 0) this.pay(note + ' · fair play', -c, 0); did.push(`took ${c} of ${take} coins (${list.length} games)`); }
      if (back.length) did.push(`refund ${back.length} opponents`);
      if (!did.length) return { ok: false, why: 'nothing to do' };
      const log = this.get('adminLog', []); log.unshift({ at: t, by: String(by || ''), why: String(why || ''), did: did.join(', ') }); this.set('adminLog', log.slice(0, 50));
      return { ok: true, did, refund: back, fp: this.fpSummary() };
    });
  }
  // ⑤ on the beaten side: the rating lost in that game given back to its family, once a room
  refundOf({ room, mode, dama, by }) {
    if (typeof room !== 'string' || !/^[0-9a-f]{32}$/.test(room) || !(dama > 0) || this.get('refund:' + room)) return { ok: false };
    const f = E.familyOf(mode), v = Math.max(E.ECONOMY.DAMA_FLOOR, this.damaOf(f) + Math.min(E.ECONOMY.DAMA_STEP_MAX, Math.round(dama)));
    this.set('refund:' + room, Date.now()); this.set('dama:' + f, v);
    const log = this.get('adminLog', []); log.unshift({ at: Date.now(), by: String(by || ''), why: 'fair play refund', did: `${f} +${Math.round(dama)} (room ${room.slice(0, 8)})` }); this.set('adminLog', log.slice(0, 50));
    return { ok: true, dama: v };
  }
  ranked({ room, mode, won, draw, coins, dama, kind, rd, rec, opp, points, kinds, behind, jm, bonus, idle }) {
    if (typeof room !== 'string' || !/^[0-9a-f]{32}$/.test(room)) return { ok: false, why: 'no room' };
    return this.once('room-' + room, () => {
      // (증강 당구 - kind 'arcade' - moves no rating either, and is kept as its own kind)
      const inv = kind === 'invite' || kind === 'arcade', c = Math.max(0, Math.min(20000, coins | 0)), d = inv ? 0 : Math.max(-E.ECONOMY.DAMA_STEP_MAX, Math.min(E.ECONOMY.DAMA_STEP_MAX, dama | 0));
      // (its own family's rating only - economy.js familyOf)
      const f = E.familyOf(mode);
      const was = this.damaOf(f);
      if (!inv) { const [v, what] = this.promoStep(f, !!won, !!draw, d); this.set('dama:' + f, v); if (what) this.set('promoLast', { f, what, at: Date.now() }); }
      if (!inv) {
        // (경제 v5: the ranked streak - the room paid this game's from the one before it; a division reached the first time
        // pays DIV_PRIZE - economy.js divisionOf)
        if (!draw && !(won && idle)) this.set('streak', won ? this.get('streak', 0) + 1 : 0);
        const a = E.divisionOf(was), b = E.divisionOf(this.damaOf(f));
        if (b.d != null && (b.t > a.t || (b.t === a.t && b.d > a.d)) && !this.get(`div:${b.t}:${b.d}`)) { this.set(`div:${b.t}:${b.d}`, Date.now()); this.pay(`division ${f} ${b.t}:${b.d}`, E.ECONOMY.DIV_PRIZE, 0); this.set('lump', { what: 'div', t: b.t, d: b.d, coin: E.ECONOMY.DIV_PRIZE, dia: 0, at: Date.now() }); }
      }
      if (!inv && Number.isFinite(rd)) { this.set('rd:' + f, Math.max(E.ECONOMY.RD_MIN, Math.min(E.ECONOMY.RD_MAX, rd))); this.set('rdAt:' + f, Date.now()); }
      this.sql.exec(`INSERT INTO matches (at, kind, mode, log, paid, checked, status) VALUES (?, ?, ?, NULL, ?, 1, ?)`, Date.now(), kind === 'arcade' ? 'arcade' : inv ? 'invite' : 'ranked', mode, c, draw ? 'draw' : won ? 'won' : 'lost');
      if (c) this.pay(`${kind === 'arcade' ? 'arcade' : inv ? 'invite' : 'ranked'} ${mode}`, c, 0);
      if (!inv) this.keepGame(room, mode, !!won, c, rec);
      // (a game with a friend: the two's record - friends-core.js; ranked.js payouts gives the other side)
      if (kind === 'invite' && Array.isArray(opp)) this.fr.record(opp, !!won, !!draw);
      // (idle: given up with nothing played - ranked.js result - counts for no quest, 도전과제 or 케이스)
      if (kind !== 'arcade' && !idle) this.bumpGame({ mode, won: !!won, draw: !!draw, ranked: !inv, friend: kind === 'invite', points, kinds, behind, jm, bonus });
      return { ok: true };
    });
  }
  /* A game's volume of lessons, every one done at its top level: each checked by playing its shot again (check.js
     playLesson), then the prize (economy.js LESSON_PRIZE), once. proofs: { [lesson id]: { table, seed, shot } } */
  // signing up: once per account, its prize (from the front door only, when a Google account is tied to this one the
  // first time - index.js linkRoute)
  joinPrize() {
    if (this.get('joined')) return { ok: true, paid: null };
    const p = E.ECONOMY.SIGNUP_PRIZE; this.set('joined', Date.now()); this.pay('signup', p.coin || 0, p.dia || 0);
    return { ok: true, paid: { coin: p.coin || 0, dia: p.dia || 0 } };
  }
  /* The admin console (index.js /v1/admin, web/admin.html, /admin on the site): everything about this account at a look, and what an admin
     gives or sets - coins and diamonds (either way, never below nothing), an item, the rating - each written in the ledger
     with who did it and why. And the account's debug mode (debug: true | false) - the app shows its debug settings. */
  adminView() {
    const me = this.me(), led = this.sql.exec(`SELECT at, what, coin, dia FROM ledger ORDER BY n DESC LIMIT 30`).toArray();
    const games = this.sql.exec(`SELECT at, kind, mode, paid, status FROM matches ORDER BY n DESC LIMIT 20`).toArray();
    const bought = this.sql.exec(`SELECT kind, id, at FROM owned ORDER BY at DESC`).toArray();
    // (the puzzles: the ratings are in me.pzr; the last counted attempts - id, score, the rating after)
    const pztries = this.sql.exec(`SELECT id, res, r, at FROM pztry ORDER BY at DESC LIMIT 30`).toArray();
    return { ok: true, me: Object.assign({}, me, { save: undefined }), since: this.get('since', 0), ledger: led, games, bought, pztries, admin: this.get('adminLog', []), fp: this.fpSummary() };
  }
  adminGrant({ by, why, coin, dia, kind, id, dama, take, debug, pzr, reup, refund }) {
    const note = `${String(by || 'admin').slice(0, 40)}${why ? ' · ' + String(why).slice(0, 80) : ''}`, did = [];
    // (all of it checked before any of it is done: a refusal leaves the account as it was)
    const v = dama != null && dama !== '' ? Math.round(+dama) : null;
    if (v != null && (!Number.isFinite(v) || v < E.ECONOMY.DAMA_FLOOR || v > 5000)) return { ok: false, why: 'bad rating' };
    if (kind && !this.known(kind, id)) return { ok: false, why: 'no such item' };
    // (a puzzle rating set by hand: { k: 'four' | 'pocket', r, rd } - the attempts and the stars stay as they are)
    const pk = pzr && ['four', 'pocket'].includes(pzr.k) ? pzr.k : null, pv = pk ? Math.round(+pzr.r) : null;
    if (pzr && (!pk || !Number.isFinite(pv) || pv < 100 || pv > 3500)) return { ok: false, why: 'bad puzzle rating' };
    // (큐 강화 초기화 - owner 12-06: one cue's steps and 돌파, or every cue's ('*'); refund: what they cost given back)
    const reCues = reup === '*' ? E.CUES.filter(c => this.upOf(c.id).some(Boolean) || this.bkOf(c.id)) : reup ? E.CUES.filter(c => c.id === reup) : [];
    if (reup && reup !== '*' && !reCues.length) return { ok: false, why: 'no such item' };
    return this.tx(() => {
      const c = coin | 0, d = dia | 0;
      if (c || d) {
        if (Math.abs(c) > 10000000 || Math.abs(d) > 1000000) return { ok: false, why: 'too much' };
        if (this.get('coin', 0) + c < 0 || this.get('dia', 0) + d < 0) return { ok: false, why: 'not enough' };
        this.pay(note, c, d); did.push(`coin ${c} dia ${d}`);
      }
      if (kind) {
        const it = (KINDS[kind] || []).find(q => q.id === id);
        if (take) { this.sql.exec(`DELETE FROM owned WHERE kind = ? AND id = ?`, kind, id); did.push(`took ${kind} ${id}`); }
        else if (it.rarity > 0 && !this.owns(kind, id)) { this.sql.exec(`INSERT INTO owned (kind, id, at) VALUES (?, ?, ?)`, kind, id, Date.now()); did.push(`gave ${kind} ${id}`); }
      }
      if (v != null) {
        did.push(`dama ${JSON.stringify(this.damas())} -> ${v}`); this.set('dama', v); for (const f of E.FAMILIES) this.set('dama:' + f, v);
      }
      if (pk) {
        const was = this.get('pz:' + pk, null), rd = Number.isFinite(+pzr.rd) && +pzr.rd >= 30 && +pzr.rd <= 350 ? +pzr.rd : was ? was.rd : E.createPuzzles().RATE.RD0;
        this.set('pz:' + pk, Object.assign({ n: 0 }, was || {}, { r: pv, rd })); did.push(`puzzle ${pk} ${was ? was.r : '-'} -> ${pv}`);
      }
      if (reup) {
        let rc = 0, rd = 0; const names = [];
        for (const c of reCues) {
          const u = this.upOf(c.id), lv = u[0] + u[1] + u[2], bk = this.bkOf(c.id); if (!lv && !bk) continue;
          for (let k = 0; k < lv; k++) rc += E.upCost(c.rarity || 0, k);
          if (bk) rd += E.ECONOMY.BREAK_DIA[c.rarity || 0];
          this.set('up:' + c.id, [0, 0, 0]); this.set('bk:' + c.id, 0); names.push(`${c.id} +${lv}${bk ? ' 돌파' : ''}`);
        }
        if (names.length) { did.push(`reup ${names.join(' ')}`); if (refund && (rc || rd)) { this.pay(note + ' · 강화 초기화 환불', rc, rd); did.push(`refund coin ${rc} dia ${rd}`); } }
      }
      if (typeof debug === 'boolean' && debug !== !!this.get('debug')) { this.set('debug', debug); did.push(`debug ${debug ? 'on' : 'off'}`); }
      if (!did.length) return { ok: false, why: 'nothing to do' };
      const log = this.get('adminLog', []); log.unshift({ at: Date.now(), by: String(by || ''), why: String(why || ''), did: did.join(', ') }); this.set('adminLog', log.slice(0, 50));
      return { ok: true, did, me: this.me() };
    });
  }
  // the name the others see: 2 to 10 characters, no control characters, spaces closed up
  nick({ nick }) {
    const n = String(nick || '').replace(/[\u0000-\u001f\u007f#]/g, '').replace(/\s+/g, ' ').trim(), len = [...n].length;
    if (len < 2 || len > 10) return { ok: false, why: 'nick length' };
    this.set('nick', n); return { ok: true, me: this.me() };
  }
  // the tutorial done: its prize, once per account
  tutorial({ req }) {
    return this.once(req, () => {
      if (this.get('tut')) return { ok: true, paid: 0, me: this.me() };
      const p = E.ECONOMY.TUTORIAL_PRIZE; this.set('tut', Date.now());
      if (p.coin) this.pay('tutorial', p.coin, 0);
      if (p.id && !this.owns(p.kind, p.id)) this.sql.exec(`INSERT INTO owned (kind, id, at) VALUES (?, ?, ?)`, p.kind, p.id, Date.now());
      return { ok: true, paid: p.coin || 0, item: p.id ? { kind: p.kind, id: p.id } : null, me: this.me() };
    });
  }
  /* The account deleted (owner 11-16; Google Play asks for it): everything it had - coins, diamonds, items, rating, the
     games and the ledger, its keys - is gone at once and cannot come back; the vault is as one never opened (its keys no
     longer open it). The Google account tied to it and its line in the admin's directory are let go by the Durable Object
     (vault.js). What the app asks to be sure: { sure: '삭제' }. */
  erase(body) {
    if (!body || body.sure !== '삭제') return { ok: false, why: 'not sure' };
    this.tx(() => { for (const t of ['kv', 'owned', 'solved', 'reqs', 'match_claims', 'daily', 'matches', 'ledger', 'rgames']) this.sql.exec(`DELETE FROM ${t}`); this.fr.erase(); });
    return { ok: true };
  }
  // the app's progress, kept for the account's other devices: a small object, as the app gives it
  save({ data }) {
    const s = JSON.stringify(data == null ? null : data); if (s.length > 16000) return { ok: false, why: 'too big' };
    this.set('save', data == null ? null : JSON.parse(s)); return { ok: true };
  }
  lessons({ req, vol, proofs }) {
    return this.once(req, () => {
      const prize = E.ECONOMY.LESSON_PRIZE[vol]; if (!prize) return { ok: false, why: 'no prize for that' };
      if (this.get('prize:' + vol)) return { ok: true, paid: 0, me: this.me() };
      const ids = DRILLS.list.filter(d => d.make && d.vol === vol).map(d => d.id);
      if (!ids.length) return { ok: false, why: 'no lessons yet' };
      for (const id of ids) { const r = playLesson(id, proofs && proofs[id]); if (!r.ok) return { ok: false, why: `${id}: ${r.why}` }; }
      this.set('prize:' + vol, Date.now());
      if (prize.coin) this.pay(`lessons ${vol}`, prize.coin, 0);
      this.bump({ lessons: 1 });
      if (prize.id && !this.owns(prize.kind, prize.id)) this.sql.exec(`INSERT INTO owned (kind, id, at) VALUES (?, ?, ?)`, prize.kind, prize.id, Date.now());
      return { ok: true, paid: prize.coin || 0, item: prize.id ? { kind: prize.kind, id: prize.id } : null, me: this.me() };
    });
  }

  /* A match played on the device - with a friend on it, or against the computer. CHECK_MATCHES says how it is checked:
       "slices": it is queued, played again a few hundred physics steps per request (work(), driven by the
                 Durable Object's alarm), and paid when the replay reaches the end - seconds to a minute later;
       "true":   played again at once and paid in the answer;
       "false":  paid by what the app says, kept within sense and a daily allowance, and stored. */
  match({ req, kind, log }) {
    return this.once(req, () => {
      if (kind !== 'friend' && kind !== 'cpu') return { ok: false, why: 'not a match played on the device' };
      const why = logError(log); if (why) return { ok: false, why };
      const digest = matchKey(log);
      if (this.sql.exec(`SELECT 1 FROM match_claims WHERE digest = ?`, digest).toArray().length) return { ok: false, why: 'match already submitted', me: this.me() };
      this.sql.exec(`INSERT INTO match_claims (digest, at) VALUES (?, ?)`, digest, Date.now());
      if (this.env.CHECK_MATCHES === 'slices') {
        // which to play again (economy.js): a share chosen at random, every big one, a new account's first, all of a caught one
        const X = E.ECONOMY, said = E.matchCoins(kind, log.mode, Array.isArray(log.points) ? log.points : [0, 0], log.winner === 0);
        const done = this.sql.exec(`SELECT COUNT(*) AS c FROM matches`).toArray()[0].c;
        if (this.get('caught') || said > X.CHECK_OVER || done < X.CHECK_FIRST || Math.random() < X.CHECK_SHARE) {
          this.sql.exec(`INSERT INTO matches (at, kind, mode, log, paid, checked, status) VALUES (?, ?, ?, ?, 0, 0, 'checking')`, Date.now(), kind, log.mode, JSON.stringify(log));
          return { ok: true, pending: true, me: this.me() };
        }
      }
      const check = this.env.CHECK_MATCHES === 'true';
      let points, won;
      this.lastKinds = null; if (check) { const r = playMatch(log); if (!r.ok) return { ok: false, why: r.why }; points = r.points; won = r.winner === 0; this.lastKinds = r.kinds || null; this.lastBehind = r.behind || [0, 0]; }
      else {
        points = Array.isArray(log.points) ? log.points.map(p => Math.max(0, Math.min(60, p | 0))) : [0, 0]; won = log.winner === 0;
        // A legal pool shot can pot several balls. Carom still allows only one point per non-timeout shot.
        const perShot = log.mode === 'eight' ? 15 : log.mode === 'nine' ? 9 : 1;
        if (log.shots.filter(s => s.timeout !== true).length * perShot < points[0] + points[1]) points = [0, 0];
      }
      let coins = this.capped(kind, E.matchCoins(kind, log.mode, points, won, { bot: log.bot }));
      if (!check) {
        const d = day(), had = (this.sql.exec(`SELECT coins FROM daily WHERE day = ?`, d).toArray()[0] || {}).coins || 0;
        coins = Math.max(0, Math.min(coins, E.ECONOMY.UNCHECKED_DAILY - had));
        this.sql.exec(`INSERT INTO daily (day, coins) VALUES (?, ?) ON CONFLICT(day) DO UPDATE SET coins = coins + excluded.coins`, d, coins);
      }
      this.sql.exec(`INSERT INTO matches (at, kind, mode, log, paid, checked, status) VALUES (?, ?, ?, ?, ?, ?, 'paid')`, Date.now(), kind, log.mode, null, coins, check ? 1 : 0);   // (the result is kept, not the log)
      if (coins) this.pay(`match ${kind} ${log.mode}`, coins, 0);
      this.bumpGame({ mode: log.mode, won, draw: log.winner == null, cpu: kind === 'cpu', friend: kind === 'friend', points, kinds: check && this.lastKinds ? this.lastKinds[0] : null, behind: check && this.lastKinds ? this.lastBehind[0] : null });
      return { ok: true, paid: coins, checked: check, me: this.me() };
    });
  }

  // ---- 경제 v5 (owner 12-04 - claude/cue-economy-v5-update-plan.md) ----
  // what a kind of game may still pay today (economy.js DAILY), and that much taken from it
  capped(kind, coins) {
    const cap = E.ECONOMY.DAILY[kind]; if (!cap || !(coins > 0)) return Math.max(0, coins | 0);
    const k = `cap:${kind}:${E.questDay()}`, had = this.get(k, 0), c = Math.max(0, Math.min(coins, cap - had));
    this.set(k, had + c); return c;
  }
  /* The coins' new unit and the counters, once, for an account from before 경제 v5: its coins × CONVERT (rounded up), written
     down as '단위 변경'; the counters 도전과제 and 퀘스트 read, taken from what is kept of its past (its games, its puzzles,
     its lessons, its tiers) - so what it has done already opens what it should. */
  econ5() {
    if (this.get('econ', 0) >= E.ECONOMY.ECON_V || !this.get('secret')) return;
    this.set('econ', E.ECONOMY.ECON_V);
    const c = this.get('coin', 0), to = Math.ceil(c * E.ECONOMY.CONVERT); if (c !== to) { this.pay('단위 변경', to - c, 0); this.set('unit', { from: c, to, at: Date.now() }); }
    const rows = this.sql.exec(`SELECT kind, mode, status FROM matches WHERE status IN ('won', 'lost', 'draw', 'paid')`).toArray();
    const n = { games: rows.length, wins: rows.filter(r => r.status === 'won').length, rgames: rows.filter(r => r.kind === 'ranked').length, rwins: rows.filter(r => r.kind === 'ranked' && r.status === 'won').length,
      friend: rows.filter(r => r.kind === 'invite' || r.kind === 'friend').length, cpu: rows.filter(r => r.kind === 'cpu').length,
      puzzles: this.sql.exec(`SELECT COUNT(*) AS c FROM solved`).toArray()[0].c, lessons: Object.keys(E.ECONOMY.LESSON_PRIZE).filter(v => this.get('prize:' + v)).length };
    for (const r of rows) if (r.kind === 'ranked' && r.status === 'won') { const k = 'rw:' + (r.mode === 'four' || r.mode === 'three' ? r.mode : r.mode === 'snooker' ? 'snooker' : 'pocket'); n[k] = (n[k] || 0) + 1; }
    for (const r of rows) n['g:' + r.mode] = (n['g:' + r.mode] || 0) + 1;
    n.tier = Math.max(0, ...E.FAMILIES.map(f => E.tierOf(this.damaOf(f))));
    this.set('n', Object.assign({}, this.get('n', {}), n));
    // (a tier reached before: its lump is not paid again - promoPrize)
    for (let t = 1; t <= n.tier; t++) if (!this.get(`promoPrize:${t}`)) this.set(`promoPrize:${t}`, Date.now());
    this.goalsCheck(true);
  }
  // 큐 강화: the points put in a cue ([power, spin, guide]); all of them
  upOf(id) { const u = this.get('up:' + id, null); return Array.isArray(u) && u.length === 3 ? u.map(x => x | 0) : [0, 0, 0]; }
  ups() { const o = {}; for (const c of E.CUES) { const u = this.upOf(c.id); if (u.some(Boolean)) o[c.id] = u; } return o; }
  // one step more - its stat set by the cue (economy.js upAt, owner 12-05: no choosing): never past UP_MAX, paid by rarity
  upgrade({ req, id }) {
    return this.once(req, () => {
      const c = E.CUES.find(q => q.id === id);
      if (!c || !this.owns('cue', id)) return { ok: false, why: 'not your cue' };
      const u0 = this.upOf(id), lv = u0[0] + u0[1] + u0[2], cost = E.upCost(c.rarity || 0, lv);
      if (cost == null || E.upNext(c, lv) == null) return { ok: false, why: 'at its top' };
      if (this.get('coin', 0) < cost) return { ok: false, why: 'not enough' };
      const u = E.upAt(c, lv + 1);
      this.pay(`upgrade ${id} +${lv + 1}`, -cost, 0); this.set('up:' + id, u);
      return { ok: true, up: u, cost, me: this.me() };
    });
  }
  // 큐 돌파 (owner 12-05): after +5, once, for diamonds (economy.js breakCost) - the cue a rarity up, two points more, no
  // more steps. bks: the cues broken through.
  bkOf(id) { return !!this.get('bk:' + id, 0); }
  bks() { return E.CUES.filter(c => this.bkOf(c.id)).map(c => c.id); }
  breakthrough({ req, id }) {
    return this.once(req, () => {
      const c = E.CUES.find(q => q.id === id);
      if (!c || !this.owns('cue', id)) return { ok: false, why: 'not your cue' };
      if (this.bkOf(id)) return { ok: false, why: 'done' };
      const u = this.upOf(id), cost = E.breakCost(c, u[0] + u[1] + u[2]);
      if (cost == null) return { ok: false, why: 'not yet' };
      if (this.get('dia', 0) < cost) return { ok: false, why: 'not enough' };
      this.pay(`break ${id}`, 0, -cost); this.set('bk:' + id, Date.now());
      return { ok: true, cost, me: this.me() };
    });
  }
  /* (12-05, once per account) the points a player had picked put on the set path, the steps kept; what '다시 나누기' cost
     paid back - it is gone */
  upFix() {
    if (this.get('upv', 1) >= E.ECONOMY.UP_V) return;
    this.set('upv', E.ECONOMY.UP_V);
    for (const c of E.CUES) { const u = this.upOf(c.id), lv = u[0] + u[1] + u[2]; if (!lv) continue; const v = E.upAt(c, lv); if (v.some((x, j) => x !== u[j])) this.set('up:' + c.id, v); }
    const n = this.sql.exec(`SELECT COUNT(*) AS c FROM ledger WHERE what LIKE 'regroup %'`).toArray()[0].c;
    if (n) this.pay('다시 나누기 환불', n * E.ECONOMY.UP_REDO, 0);
  }
  // 즐겨찾기 (owner 12-05): the cards a player starred, by kind - first in 내 장비
  favs() { const f = this.get('fav', null); return f && typeof f === 'object' ? f : {}; }
  fav({ kind, id, on }) {
    if (!KINDS[kind] || !KINDS[kind].some(q => q.id === id)) return { ok: false, why: 'no such thing' };
    const f = this.favs(), l = (Array.isArray(f[kind]) ? f[kind] : []).filter(x => x !== id);
    if (on) l.push(id); f[kind] = l.slice(-40); this.set('fav', f);
    return { ok: true, me: this.me() };
  }
  // the family the card shows (선수증 공 고르기): carom, pocket, snooker - or null, the highest
  show({ fam }) { if (fam != null && !E.FAMILIES.includes(fam)) return { ok: false, why: 'no such family' }; this.set('show', fam || null); return { ok: true, me: this.me() }; }
  // a title worn before 12-04, when the first seven were everyone's: kept (asked once, by the app, for the one it wears)
  legacy({ id }) {
    const LEGACY = ['rookie', 'four', 'three', 'pocket', 'night', 'calm', 'spin'];
    if (this.get('legacy') || !LEGACY.includes(id) || this.get('since', Date.now()) > (+this.env.ECON5_AT || 1797000000000)) return { ok: false };
    this.set('legacy', id); this.give('title', id); return { ok: true, me: this.me() };
  }
  /* A game ended (ranked, with a friend, the computer, one device): what it adds to the counters (content/60-goals.js). g:
     { mode, won, draw, ranked, friend, cpu, points: [mine, theirs], kinds: this side's shot kinds, behind, jm, bonus: the
     경기 보너스 had (a ranked game's - economy.js bonusOf; counted as b:<id>, and b:show for 쇼타임 or 아티스트) } */
  bumpGame(g) {
    const n = { games: 1, ['g:' + g.mode]: 1 }, k = g.kinds && typeof g.kinds === 'object' ? g.kinds : {};
    if (g.won) n.wins = 1;
    if (g.ranked) { n.rgames = 1; if (g.won) { n.rwins = 1; n['rw:' + (g.mode === 'four' || g.mode === 'three' ? g.mode : g.mode === 'snooker' ? 'snooker' : 'pocket')] = 1; } }
    if (g.friend) n.friend = 1; if (g.cpu) n.cpu = 1;
    for (const q of ['bank', 'combo', 'three', 'long', 'draw']) if (k[q] > 0) n[q] = Math.min(60, k[q] | 0);
    const h = new Date(Date.now() + 9 * 3600000).getUTCHours(); if (h >= 22 || h < 4) n.night = 1;
    const b = Array.isArray(g.bonus) ? g.bonus.filter(x => typeof x === 'string' && E.ECONOMY.BONUS[x]) : null;
    if (b) { for (const x of b) n['b:' + x] = 1; if (b.includes('flash2') || b.includes('flash3')) n['b:show'] = 1; }
    // (역전승 and 셧아웃: a ranked game's as its bonus says - the same rule; other games as before)
    if (g.won && (b ? b.includes('comeback') : (g.behind | 0) >= 3)) n.comeback = 1;
    if (g.won && (b ? b.includes('shutout') || b.includes('strike') : Array.isArray(g.points) && (g.points[0] | 0) > 0 && (g.points[1] | 0) === 0)) n.shutout = 1;
    if (g.ranked && g.jm === 10) n.jack10 = 1;
    this.bump(n, { rbest: g.ranked && g.won ? this.get('streak', 0) : null });
    if (g.won && (g.ranked && !g.friend || g.cpu)) this.caseTick(!!g.cpu);
  }
  /* 케이스 (economy.js CASE_*): the day's wins counted (a computer game's only as the first), a case at 1, 3, 6 - its rarity
     rolled now (the pity carried), what is in it only when opened (no item already owned). */
  caseDay() { const key = E.questDay(), d = this.get('cs', null); return d && d.key === key ? d : { key, wins: 0 }; }
  caseTick(cpu) {
    const d = this.caseDay(); if (cpu && d.wins >= 1) return; d.wins++; this.set('cs', d);
    if (!E.ECONOMY.CASE_AT.includes(d.wins)) return;
    const u = crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296, since = this.get('cpity', 0), r = E.caseRoll(u, since);
    this.set('cpity', r >= 3 ? 0 : since + 1);
    const list = this.get('cases', []); list.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), r, at: Date.now(), big: d.wins === 6 }); this.set('cases', list.slice(-12));
  }
  casesOut() { const d = this.caseDay(); return { list: this.get('cases', []).map(c => ({ id: c.id, big: !!c.big })), wins: d.wins, at: E.ECONOMY.CASE_AT }; }
  caseOpen({ req, id }) {
    return this.once(req, () => {
      const list = this.get('cases', []), i = list.findIndex(c => c.id === id); if (i < 0) return { ok: false, why: 'no such case' };
      const c = list[i], L = E.ECONOMY.CASE_LOOT[c.r] || {}, rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;
      let item = null;
      if (rnd() * 100 < (L.item || 0)) {
        const pool = []; for (const k of ['cue', 'ball', 'table', 'trail']) for (const it of KINDS[k] || []) if ((it.rarity || 0) === c.r && !it.debug && !this.owns(k, it.id)) pool.push([k, it.id]);
        if (pool.length) { item = pool[Math.floor(rnd() * pool.length)]; this.give(item[0], item[1]); }
      }
      const coin = item ? 0 : L.coin || 0, dia = item ? 0 : L.dia || 0;
      if (coin || dia) this.pay(`case ${c.id} r${c.r}`, coin, dia);
      list.splice(i, 1); this.set('cases', list);
      return { ok: true, r: c.r, big: !!c.big, coin, dia, item: item ? { kind: item[0], id: item[1] } : null, me: this.me() };
    });
  }
  /* Counters added to (n: { name: how many }); set: ones that hold a best (rbest) - then the 도전과제 met and the quests moved */
  bump(n, set) {
    const c = this.get('n', {});
    for (const k in n) c[k] = (c[k] || 0) + n[k];
    if (set && set.rbest != null) c.rbest = Math.max(c.rbest || 0, set.rbest);
    c.tier = Math.max(c.tier || 0, ...E.FAMILIES.map(f => E.tierOf(this.damaOf(f))));
    this.set('n', c);
    // (the quests now: each a counter's rise since it was given)
    for (const per of ['day', 'week']) { const q = this.questsOf(per); let ch = false; for (const x of q.list) { const d = n[x.n] || 0; if (d && x.have < x.need) { x.have = Math.min(x.need, x.have + d); ch = true; } } if (ch) this.set('q:' + per, q); }
    this.goalsCheck();
  }
  // 도전과제 met (and not yet had): the title, its card face, ACH_PAY coins - told (achNew) unless quiet (the first look after
  // 경제 v5, for what was done before: opened, paid, not shouted)
  goalsCheck(quiet) {
    const c = this.get('n', {}), had = this.get('ach', {}), news = this.get('achNew', []);
    for (const a of E.ACHIEVEMENTS) {
      if (had[a.title] || (c[a.n] || 0) < a.need) continue;
      const t = E.TITLES.find(q => q.id === a.title), coin = E.ACH_PAY[(t && t.rarity) || 0] || 0;
      had[a.title] = Date.now(); this.give('title', a.title); if (a.card) this.give('card', a.card);
      if (coin) this.pay(`도전과제 ${a.title}`, coin, 0);
      if (!quiet) news.unshift({ id: a.title, coin, card: a.card || null, at: Date.now() });
    }
    this.set('ach', had); this.set('achNew', news.slice(0, 8));
  }
  // a period's quests (per: 'day' | 'week'): made on the first look in it - this account's own picks (content/60-goals.js)
  questsOf(per) {
    const key = per === 'week' ? E.questWeek() : E.questDay(), q = this.get('q:' + per, null);
    if (q && q.key === key) return q;
    const seed = (this.get('since', 1) % 2147483647) | 0, list = E.questsFor(seed, key, per).map(x => ({ id: x.id, n: x.n, need: x.need, have: 0, took: false }));
    const nq = { key, list, swap: false, all: false }; this.set('q:' + per, nq); return nq;
  }
  goals() {
    const c = this.get('n', {}), ach = this.get('ach', {});
    const show = per => { const q = this.questsOf(per); return { key: q.key, swap: q.swap, all: q.all, list: q.list.map(x => { const d = E.questById(x.id) || {}; return { id: x.id, n: x.n, need: x.need, have: x.have, took: x.took, coin: d.coin || 0, dia: d.dia || 0, say: d.say || '' }; }) }; };
    return { counts: c, ach, achNew: this.get('achNew', []), quests: { day: show('day'), week: show('week'), next: E.questNext() } };
  }
  // a quest's reward taken (once it is done); and all three's, the last one taken
  claim({ req, per, id }) {
    return this.once(req, () => {
      if (per !== 'day' && per !== 'week') return { ok: false, why: 'no such quest' };
      const q = this.questsOf(per), x = q.list.find(y => y.id === id), d = E.questById(id);
      if (!x || !d) return { ok: false, why: 'no such quest' };
      if (x.have < x.need) return { ok: false, why: 'not done yet' };
      if (x.took) return { ok: true, paid: 0, me: this.me() };
      x.took = true; this.pay(`퀘스트 ${per} ${id}`, d.coin || 0, d.dia || 0);
      let all = null; if (!q.all && q.list.every(y => y.took)) { q.all = true; all = E.QUEST_ALL[per]; this.pay(`퀘스트 ${per} 셋 다`, all.coin || 0, all.dia || 0); }
      this.set('q:' + per, q);
      return { ok: true, paid: d.coin || 0, dia: d.dia || 0, all, me: this.me() };
    });
  }
  // one of today's quests not begun swapped for another, once a day
  swap({ req, id }) {
    return this.once(req, () => {
      const q = this.questsOf('day'), i = q.list.findIndex(y => y.id === id);
      if (i < 0 || q.swap || q.list[i].have > 0) return { ok: false, why: 'cannot swap' };
      const pool = q.list[i] && E.QUESTS.shot.some(y => y.id === id) ? E.QUESTS.shot : E.QUESTS.easy;
      const left = pool.filter(y => !q.list.some(z => z.id === y.id));
      if (!left.length) return { ok: false, why: 'cannot swap' };
      const seed = ((this.get('since', 1) % 2147483647) | 0) ^ 0x5bd1e995, pick = left[(seed >>> 0) % left.length];
      q.list[i] = { id: pick.id, n: pick.n, need: pick.need, have: 0, took: false }; q.swap = true; this.set('q:' + 'day', q);
      return { ok: true, me: this.me() };
    });
  }

  /* One slice of checking the queued matches: at most `steps` physics steps. The replay in hand stays in memory between
     slices; at every shot it finishes, where it got to is written down, so a fresh start carries on from there. A match
     that plays out as the app said is paid; one that does not is turned down (and kept, with why). Says whether there is
     more to do. */
  work(steps) {
    const row = this.sql.exec(`SELECT n, kind, log, cp FROM matches WHERE status = 'checking' ORDER BY n LIMIT 1`).toArray()[0];
    if (!row) return false;
    let log, out;
    try {
      log = JSON.parse(row.log);
      if (!this.job || this.job.n !== row.n) this.job = { n: row.n, saved: row.cp ? JSON.parse(row.cp).i : 0, rp: new Replay(log, row.cp ? JSON.parse(row.cp) : null) };
      out = this.job.rp.advance(steps);
    } catch (e) { out = { ok: false, why: 'invalid replay data' }; }                // old/corrupt queue entries must not block the next match
    const job = this.job;
    if (!out) {
      // where it got to, written down every few shots (a restart replays at most those few)
      const c = job.rp.lastCp; if (c && c.i - job.saved >= 4) { this.sql.exec(`UPDATE matches SET cp = ? WHERE n = ?`, JSON.stringify(c), row.n); job.saved = c.i; }
      return true;
    }
    this.tx(() => {
      // one that does not play out as the app said: turned down, and from now on every match of this account is checked
      if (!out.ok) { this.sql.exec(`UPDATE matches SET status = 'rejected', why = ?, cp = NULL, log = NULL WHERE n = ?`, out.why, row.n); this.set('caught', Date.now()); return; }
      const coins = this.capped(row.kind, E.matchCoins(row.kind, log.mode, out.points, out.winner === 0, { bot: log.bot }));
      this.sql.exec(`UPDATE matches SET status = 'paid', paid = ?, checked = 1, cp = NULL, log = NULL WHERE n = ?`, coins, row.n);
      if (coins) this.pay(`match ${row.kind} ${log.mode}`, coins, 0);
      this.bumpGame({ mode: log.mode, won: out.winner === 0, draw: out.winner == null, cpu: row.kind === 'cpu', friend: row.kind === 'friend', points: out.points, kinds: out.kinds ? out.kinds[0] : null, behind: out.behind ? out.behind[0] : 0 });
    });
    this.job = null;                                                          // retain the finished replay if the transaction fails
    return this.sql.exec(`SELECT 1 FROM matches WHERE status = 'checking' LIMIT 1`).toArray().length > 0;
  }
}
