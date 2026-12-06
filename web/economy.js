/* The money and the ranking: one set of rules, read by the app (to show what a match will pay) and by the server (which
   is the only one that pays). Change a number here and both follow. No DOM in here.

   Coins for a match come from the points a player scored in it ("points": a score on a carom table, a ball potted on a
   legal shot on a pool table), at a price per point that depends on the game:
     ranked (랭킹전)        my points x price x (2 if I won, 1/2 if I lost)
     friend (한 기기 둘이서) both players' points x price x 1/4, to the device's account
     cpu (컴퓨터 대전)       my points x price x 1/4
     invite (초대한 친구와)   my points x price x 1/4 (two devices, the room checks it as a ranked game; no rating)
     tour (투어)            both put up the same stake; the winner takes the pot less the house's cut
   A puzzle pays once, the first time it is solved. Anything bought is priced by its rarity (content/00-rarity.js).
   The ranked score is the rating (레이팅 - called 다마, billiard-hall slang, until 5.0: the code's dama and DAMA_* keep that old name), kept the way chess.com keeps its
   ratings (owner, 11-08) - Glicko: each player has a rating and how sure it is (RD, its deviation). Everyone starts at
   DAMA_START (500) and RD_START (350: not known yet), so a new player's rating moves a lot - over a hundred a game - and
   settles as games are played (RD shrinks, to RD_MIN); a long time away makes it less sure again (RD grows by RD_GROW
   a day, to RD_MAX). 400 apart, the stronger is expected to win ten times out of eleven; beating someone higher earns
   more, and a result against someone whose own rating is unsure counts for less. Nobody goes below DAMA_FLOOR.

   Checking (server, free plan): a match played on the device is played again on the server before it pays - but only a
   share of them (CHECK_SHARE), and always the big ones (over CHECK_OVER coins), a new account's first CHECK_FIRST, and
   every one from an account caught once. The rest pay at once by what the app says (within sense, at most
   UNCHECKED_DAILY a day). */
const ECONOMY = {
  PER_POINT: { four: 100, eight: 60, three: 150, nine: 60, snooker: 8 },
  RANKED_WIN: 2, RANKED_LOSS: 0.5, FRIEND: 0.25, CPU: 0.25,
  TOUR_CUT: 0.1,
  PUZZLE: 50,
  PUZZLE_CHALLENGE_DIA: 10,   // a puzzle stage's 챌린지 (every tenth: puzzles.js challenge), solved the first time - diamonds besides PUZZLE's coins (owner 11-16; the amount mine: as signing up's)
  // until the server plays every match again to check it (paid plan), matches it cannot check pay at most this a day
  UNCHECKED_DAILY: 3000, CHECK_SHARE: 1, CHECK_OVER: 600, CHECK_FIRST: 3,   // (CHECK_SHARE 1: every match - the paid plan, owner 11-16; it was 0.25 on the free one)
  // price by rarity: coins for 일반..신화 (일반 is everyone's from the start), diamonds for 궁극
  // (경제 v5, owner 12-04 - claude/cue-economy-v5-update-plan.md: 희귀 1,000 · 에픽 7,500 · 전설 25,000 · 신화 60,000 · 궁극 다이아 600 - the names swapped 12-05;
  // till then 3,000 · 8,000 · 20,000 · 50,000 · 300)
  PRICE: [{ coin: 0 }, { coin: 1000 }, { coin: 7500 }, { coin: 25000 }, { coin: 60000 }, { dia: 600 }],
  /* RD_MIN (owner 12-04): 90, was 50 - a settled player's even game moved +7, and a tier of 300 took 43 wins; now about
     +21, a division (100) about five wins net - a game is seen to count */
  DAMA_START: 500, DAMA_FLOOR: 100, RD_START: 350, RD_MIN: 90, RD_MAX: 350, RD_GROW: 15,
  DAMA_STEP_MAX: 600,
  /* 승급전 (owner 11-16): a ranked win that would carry a family's rating into the next tier stops just under it and opens a
     series - the best of three, played under the next tier's rules; two wins and the tier is reached, two losses and it is
     closed with nothing kept (the next crossing opens a new one). A tier reached is shielded: the next PROMO_SHIELD losses
     that would take the rating under it leave it at the tier's floor instead. PROMO_PRIZE: paid once for each tier of each
     family the first time it is reached, never taken back (what it is: later - nothing yet). */
  // (PROMO_PRIZE by the tier reached, 실버 .. 프로 - v5's big lumps, 12-04)
  PROMO_WINS: 2, PROMO_SHIELD: 3, PROMO_PRIZE: [null, { coin: 2000, dia: 10 }, { coin: 5000, dia: 20 }, { coin: 10000, dia: 30 }, { coin: 20000, dia: 50 }, { coin: 40000, dia: 100 }],   // (the most one game can move a rating: a vault refuses more from a room)
  // the tiers by rating, each from its number up: 브론즈 실버 골드 플래티넘 다이아몬드 프로 (owner: 프로 from 2000; the
  // others a first cut between the start, 500, and that)
  TIER_AT: [0, 800, 1100, 1400, 1700, 2000],
  // every lesson of a game's volume done at its top level: coins and a thing found nowhere else
  LESSON_PRIZE: { eight: { coin: 1000, kind: 'cue', id: 'breaker' } },
  // signing up (a Google account tied to this one for the first time) and the tutorial done: each once per account (owner 11-09)
  SIGNUP_PRIZE: { coin: 300, dia: 10 },
  TUTORIAL_PRIZE: { coin: 150, kind: 'cue', id: 'maple' },
  /* 경제 v5 (owner 12-04 - claude/cue-economy-v5-update-plan.md). A ranked game pays from the share of the points this player
     made (몫: mine / (mine + theirs)), not their count - so a 4구 to 3 and a 9볼 pay alike:
       won   (WIN + SHARE × 몫) × the tier's TIER_MULT × the streak's × the jackpot's
       lost  (LOSS + SHARE × 몫) × TIER_MULT
     the streak (연승 불꽃): from STREAK_FROM ranked wins in a row, +STREAK_STEP each, at most +STREAK_MAX - a loss puts it
     out (the pay itself is never less); the jackpot (대박): a won ranked game's pay now and then times JACKPOT's (its chance
     shown in the app - 확률 보기). ECON_V: the coins' unit - an account from before has its coins × CONVERT once (vault). */
  ECON_V: 5, CONVERT: 0.3,
  WIN: 150, LOSS: 25, SHARE: 150, TIER_MULT: [1, 1.1, 1.2, 1.3, 1.4, 1.5],
  STREAK_FROM: 2, STREAK_STEP: 0.1, STREAK_MAX: 0.5,
  JACKPOT: [[10, 0.003], [5, 0.02], [2, 0.1]],   // (until 12-05 - its place taken by 경기 보너스, BONUS: jackpotOf is kept for old rooms' tests)
  /* 경기 보너스 (owner 12-05: '대박이 운이 아니라 경기 내용에 관련됐으면' - claude/cue-highlights-and-gear-plan.md 1): a
     ranked game's pay raised by what happened in it, all read by the server from the game's replay (server/src/check.js
     Replay: storyShot) - never chance. Each a percent of the pay before it; a won game's added up to BONUS_CAP; a lost
     game's (위로금, 석패) of the loss's pay. Set by web/tools/bonus-sim.js so that on average they pay what the jackpot
     paid (a won game +20.7%). bonusOf says which a game has. */
  /* (bonus-sim 12-05, people of one rating, 500..2000, the four games: a won game had - strike 7% · shutout 9% · dom 13% ·
     comeback 22% · run 22% · clutch 16% · flash1 33% · flash2 26% · flash3 4%; a lost one unlucky 8% · close 13%. These
     make a won game +18% and a lost one about +2.5% of a won game's pay: the jackpot's +20.7%.) */
  BONUS: { strike: 50, shutout: 20, dom: 10, comeback: 15, run: 10, clutch: 5, flash1: 5, flash2: 10, flash3: 20, unlucky: 50, close: 30, revenge: 15 }, BONUS_CAP: 100,
  // (재대결 - owner 12-06: a ranked game may be played again with the same player, both asking, at most REMATCH_MAX more in a
  // row - a pair cannot farm each other; the one who lost and then wins gets 'revenge' (복수 성공))
  REMATCH_MAX: 2,
  /* 케이스 (경제 v5 G, owner 12-06): one at the day's 1st, 3rd and 6th win (ranked; a game against the computer counts only as
     the day's first), its rarity rolled as it is given (CASE_ODDS, % by rarity index 1 희귀 .. 5 궁극), at least 전설 (3) by
     the CASE_PITY-th without one; opened when the player likes - then what is in it: an item of that rarity not yet owned
     (CASE_LOOT[r].item %), else its coins / diamonds. Never sold (owner: '돈으로만 열리는 확률 상자' is out). */
  CASE_AT: [1, 3, 6], CASE_ODDS: [[1, 60], [2, 27], [3, 9], [4, 3.5], [5, 0.5]], CASE_PITY: 20,
  CASE_LOOT: { 1: { coin: 75, item: 6 }, 2: { coin: 210, item: 10 }, 3: { coin: 540, dia: 3, item: 15 }, 4: { dia: 20, item: 20 }, 5: { dia: 60, item: 100 } },
  // a game with an invited friend: the ranked sum × INVITE (no streak, no jackpot); one device two players: FRIEND_GAME a game;
  // the computer: CPU_WIN by the bot's tier when won, CPU_LOSS when lost - each at most its DAILY a day
  INVITE: 0.25, FRIEND_GAME: 50, CPU_WIN: [50, 64, 78, 92, 106, 120], CPU_LOSS: 15,
  DAILY: { invite: 1000, friend: 500, cpu: 1000 },
  // 티어 단계 (owner 11-29, 12-04): III · II · I in each tier, DIV apart (브론즈: from DIV_BRONZE), 프로 not divided; a division
  // reached the first time pays DIV_PRIZE
  DIV: 100, DIV_BRONZE: [0, 600, 700], DIV_PRIZE: 500,
  /* 큐 강화 (owner 12-04; 12-05: no choosing - each step's stat is set, upPath): +1 .. +UP_MAX, each a point more in a
     stat (never past STAT_MAX, content/00-rarity.js); never fails. Its price: UP_COST[the step] × UP_MULT[the cue's rarity].
     (UP_REDO: what '다시 나누기' cost until 12-05 - paid back once: server/src/core.js upFix) */
  UP_MAX: 5, UP_COST: [300, 700, 1500, 3000, 6000], UP_MULT: [0.5, 1, 1.5, 2, 2.5, 3], UP_REDO: 500, UP_V: 2,
  /* 큐 돌파 (owner 12-05): after +5, once - the cue a rarity up (its look: frame, colour), BREAK_PTS points more on its
     stats (its main, then its second: OVR a little up), and no more steps. Paid in diamonds by the cue's own rarity; 궁극
     broken through is 시크릿 (owner 12-06). Traits come with a later update. */
  BREAK_DIA: [30, 60, 100, 160, 240, 400], BREAK_PTS: 2,
};
// a ranked game's rules, the same for everyone (the app plays them; the server's room plays them again)
/* games not open yet (owner 11-20: 스누커 - debug accounts only, a lock and '곧 출시' for the rest): the app locks their
   cards, the server refuses their queue and rooms to an account not in debug mode. Open one by taking it out of here. */
const SOON_MODES = ['snooker'];
const soonFor = (mode, debug) => !debug && SOON_MODES.includes(mode);
const RANKED_RULES = { eight: {}, nine: {}, four: { target: 5 }, three: { target: 5, cushions: 3 }, snooker: {}, arcade: {} };   // (snooker: one frame - owner 11-16)   // (arcade: 증강 당구's room - game.js ARCADE)
/* Ranked by tier (owner 11-15: a bronze player could hardly make 5, and at the top 5 went in one visit). The higher
   tier of the two decides (owner). 4구: 브론즈 3 · 실버 4 · 골드 5 · 플래티넘 7 · 다이아 7 and 프로 10, the two of them
   finished with a 쓰리쿠션 (owner); 후구, and when the second player catches up 연장 - a visit each, more points wins
   (game.js ot). 3구 by tier as well (owner); its numbers Claude's first cut. */
/* (owner 11-16) a rating for each family of games - 캐롬 (4구, 3구), 포켓 (8볼, 9볼, 증강 당구), 스누커 - each moved only by its
   own games, matched and tiered by its own; what the screens show (선수증, 랭킹전's head) is the highest of the three */
const FAMILIES = ['carom', 'pocket', 'snooker'];
const familyOf = mode => mode === 'four' || mode === 'three' ? 'carom' : mode === 'snooker' ? 'snooker' : 'pocket';
const tierOf = rating => Math.max(0, ECONOMY.TIER_AT.filter(x => (rating || 0) >= x).length - 1);
const RANKED_TIERS = {
  four: [{ target: 3 }, { target: 4 }, { target: 5 }, { target: 7 }, { target: 7, finish: 'three' }, { target: 10, finish: 'three' }],
  three: [{ target: 2 }, { target: 3 }, { target: 3 }, { target: 4 }, { target: 5 }, { target: 7 }],
};
const rankedRules = (mode, ratings) => {
  const base = RANKED_RULES[mode]; if (!base) return null;
  const t = Math.max(0, ...(ratings || []).filter(x => typeof x === 'number').map(tierOf)), by = RANKED_TIERS[mode];
  const o = Object.assign({}, base, by ? by[Math.min(by.length - 1, t)] : {});
  if (mode === 'four') { o.hugu = true; o.ot = true; }
  return o;
};
// a game with an invited friend: the host's choices, only those the game offers (anything else: the ranked rules)
const inviteRules = (mode, r) => {
  const o = Object.assign({}, RANKED_RULES[mode] || {}); r = r || {};
  if (mode === 'three') { if ([3, 5, 10].includes(r.target)) o.target = r.target; if ([0, 1, 3].includes(r.cushions)) o.cushions = r.cushions; }
  if (mode === 'four' && [5, 10, 15, 20, 30].includes(r.target)) o.target = r.target;
  if (mode === 'four' && ['cushion', 'three'].includes(r.finish)) o.finish = r.finish;   // (the finish - game.js MODES.four)
  if (mode === 'four' && r.minus === false) o.minus = false;                               // (마이너스 점수 없음)
  if (mode === 'four' && r.hugu === true) o.hugu = true;                                   // (후구)
  if (r.fast === true) o.fast = true;                                                       // (빠른 진행: how it is shown, not played)
  // add-ons (friend rooms only): 현실 당구's parts
  const q = r.real; if (q && typeof q === 'object' && (q.throw === true || q.squirt === true || q.cue === true)) o.real = { throw: q.throw === true, squirt: q.squirt === true, cue: q.cue === true };
  return o;
};
/* What a game pays (경제 v5, ECONOMY above). points: [mine, theirs]; won; o: { dama (mine - the tier's multiplier), streak (ranked
   wins in a row before this one), jack (the jackpot's multiplier, rolled by the server: jackpotOf), bot (the computer's tier,
   0 .. 5) }. ranked: { base, tier, streak, jack, total } - each step of the sum, as the result counts them up (50-rise.js);
   the others a number. */
const shareOf = points => { const a = Math.max(0, (points && points[0]) || 0), b = Math.max(0, (points && points[1]) || 0); return a + b > 0 ? a / (a + b) : 0.5; };
const streakBonus = n => (n | 0) + 1 >= ECONOMY.STREAK_FROM ? Math.min(ECONOMY.STREAK_MAX, ((n | 0) + 2 - ECONOMY.STREAK_FROM) * ECONOMY.STREAK_STEP) : 0;
const rankedCoins = (points, won, o) => {
  const X = ECONOMY, q = o || {}, base = Math.round((won ? X.WIN : X.LOSS) + X.SHARE * shareOf(points));
  const tier = Math.round(base * (X.TIER_MULT[tierOf(q.dama == null ? X.DAMA_START : q.dama)] || 1)) - base;
  const sb = won ? streakBonus(q.streak) : 0, streak = Math.round((base + tier) * sb);
  const jm = won && q.jack > 1 ? q.jack : 1, jack = Math.round((base + tier + streak) * (jm - 1));
  // (경기 보너스: q.bonus - bonusOf's ids; each line its percent of the pay so far, a won game's lines cut to BONUS_CAP in all)
  const pre = base + tier + streak + jack, bonus = []; let left = won ? X.BONUS_CAP : Infinity, bt = 0;
  for (const id of Array.isArray(q.bonus) ? q.bonus : []) { const pct = Math.min(left, X.BONUS[id] || 0); if (pct <= 0) continue; left -= pct; const c = Math.round(pre * pct / 100); bonus.push({ id, pct, coins: c }); bt += c; }
  return { base, tier, streak, sb, jm, jack, bonus, bt, total: pre + bt };
};
/* The kinds of a shot that 도전과제 and 퀘스트 count (web/content/60-goals.js): from what the physics saw (ev) and how the game
   took it (r), for the seat that played it. Pool (and 스누커): on a fair shot, each ball potted off a cushion (bank - physics
   bankOf), each potted by a ball other than the one first struck (combo); carom: a point after three cushions or more
   (three). Either: a pot or point with the object ball struck first more than 60% of the table's length from the cue ball
   (long), or with draw on it (draw: struck well below the centre). Returns the counts ({ bank: 1, ... }). */
function shotKinds(g, sh, ev, r) {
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
/* 경기 보너스's names, as the result shows them (50-rise.js) */
const BONUS_NAMES = { strike: '스트라이크', shutout: '셧아웃', dom: '압도', comeback: '역전승', run: '하이런', clutch: '클러치', flash1: '나이스 샷', flash2: '쇼타임', flash3: '아티스트', unlucky: '불운 위로금', close: '석패', revenge: '복수 성공' };
/* The story of a game, kept shot by shot (server/src/check.js Replay, and web/tools/bonus-sim.js): each seat's shots, its
   runs (points in one visit to the table), its 화려한 샷 (a point or pot off three cushions or more, a bank, a combination,
   a long one, or the cue raised - and not made by a kiss before it was decided: physics ev.kissPre), the points it made by
   such a kiss (요행 - the other side's bad luck), and whether the shot that won came with the other side one point (one
   ball) from winning (clutch). x: { me, got (points this shot), kinds (check.js shotKinds), el, cush (ev.cushions), rule3
   (every point needs three cushions: g.cushions >= 3), kiss (ev.kissPre > 0), pts
   (both seats' points after it), oppLeft (what the other side still needed before it), won (this shot won the game) }. */
const storyNew = () => ({ last: null, endOdd: false, s: [0, 1].map(() => ({ n: 0, run: 0, runMax: 0, flash: 0, odd: 0, behind: 0, clutch: false })) });
function storyShot(S, x) {
  const s = S.s[x.me]; if (!s) return;
  if (S.last !== x.me) s.run = 0; S.last = x.me; s.n++;
  if (x.got > 0) {
    s.run += x.got; s.runMax = Math.max(s.runMax, s.run);
    // (in a game where every point needs three cushions - 3구 here, g.cushions: five or more is the flashy one)
    const k = x.kinds || {}, flashy = !!((x.rule3 ? (x.cush || 0) >= 5 : k.three) || k.bank || k.combo || k.long) || (x.el || 0) >= 0.3;
    if (x.kiss) s.odd++; else if (flashy) s.flash++;
  }
  if (Array.isArray(x.pts)) for (const j of [0, 1]) S.s[j].behind = Math.max(S.s[j].behind, (x.pts[1 - j] || 0) - (x.pts[j] || 0));
  if (x.won) { s.clutch = x.oppLeft <= 1; S.endOdd = !!x.kiss; }
}
/* What a seat's game earns (ids of ECONOMY.BONUS, in the order shown): S the story, side the seat, mode, won, pts [mine,
   theirs], T what a seat needs to win (carom: its target; 8볼: 8 balls; 9볼: none). */
function bonusOf(S, side, mode, won, pts, T) {
  const me = S && S.s[side], op = S && S.s[1 - side]; if (!me || !op) return [];
  const carom = mode === 'four' || mode === 'three', mine = (pts && pts[0]) || 0, theirs = (pts && pts[1]) || 0, o = [];
  if (won) {
    if (op.n === 0) o.push('strike');
    else if (theirs === 0) o.push('shutout');
    else if (carom ? theirs <= Math.floor(T / 3) : theirs <= (mode === 'nine' ? 1 : 2)) o.push('dom');
    if (me.behind >= (carom ? Math.ceil(T * 0.6) : 3)) o.push('comeback');
    if (me.runMax >= (carom ? Math.ceil(T * 0.8) : 6)) o.push('run');
    if (me.clutch && mode !== 'nine') o.push('clutch');
    if (me.flash >= 4) o.push('flash3'); else if (me.flash >= 2) o.push('flash2'); else if (me.flash >= 1) o.push('flash1');
  } else {
    if (op.odd >= 2 || S.endOdd) o.push('unlucky');
    if (carom ? theirs - mine <= 1 : mode === 'eight' && (T || 8) - mine <= 1) o.push('close');
  }
  return o;
}
// the jackpot's multiplier for a won ranked game: r, a number in [0, 1)
const jackpotOf = r => { let acc = 0; for (const [m, p] of ECONOMY.JACKPOT) { acc += p; if (r < acc) return m; } return 1; };
// 케이스: a rarity from a number in [0, 1) (and how many since one of 전설 or better - the pity)
const caseRoll = (u, since) => { let acc = 0, r = 1; for (const [k, p] of ECONOMY.CASE_ODDS) { acc += p / 100; if (u < acc) { r = k; break; } r = k; } return since + 1 >= ECONOMY.CASE_PITY ? Math.max(r, 3) : r; };
const matchCoins = (kind, mode, points, won, o) => {
  const X = ECONOMY, q = o || {};
  if (kind === 'ranked') return rankedCoins(points, won, q).total;
  if (kind === 'invite') return Math.round(rankedCoins(points, won, { dama: q.dama }).total * X.INVITE);
  if (kind === 'friend') return X.FRIEND_GAME;
  if (kind === 'cpu') return won ? X.CPU_WIN[Math.max(0, Math.min(X.CPU_WIN.length - 1, q.bot | 0))] : X.CPU_LOSS;
  return 0;
};
/* A rating's division (티어 단계): { t: the tier, d: 0 III, 1 II, 2 I (null: 프로), lo, hi: its span, name: '골드 II' }. */
const DIV_NAMES = ['III', 'II', 'I'];
const divisionOf = rating => {
  const X = ECONOMY, r = rating || 0, t = tierOf(r), T = X.TIER_AT, top = T[t + 1];
  if (top == null) return { t, d: null, lo: T[t], hi: null };
  const starts = t === 0 ? X.DIV_BRONZE : [T[t], T[t] + X.DIV, T[t] + 2 * X.DIV];
  const d = starts.filter(x => r >= x).length - 1;
  return { t, d, lo: starts[d], hi: d < 2 ? starts[d + 1] : top };
};
// 큐 강화: the price of the next step (lv: the steps done) for a cue of rarity r; a cue's stat with the points put in it
// (up: [power, spin, guide] steps) - each never past its cap (STAT_MAX, a reward cue's power POWER_MAX)
const upCost = (rarity, lv) => lv >= ECONOMY.UP_MAX ? null : Math.round(ECONOMY.UP_COST[lv] * (ECONOMY.UP_MULT[rarity] || 1));
const UP_STATS = ['power', 'spin', 'guide'];
// (bk: the cue broken through - 큐 돌파: its BREAK_PTS more, on its main stat then its second, by upOrder - breakAdd below)
const upStat = (cue, up, bk) => {
  const s = Object.assign({ power: 0, spin: 0, guide: 0 }, (cue && cue.stat) || {}), u = bk ? breakAdd(cue, up) : Array.isArray(up) ? up : [0, 0, 0];
  const cap = k => k === 'power' && cue && cue.reward ? (typeof POWER_MAX !== 'undefined' ? POWER_MAX : 30) : (typeof STAT_MAX !== 'undefined' ? STAT_MAX : 12);
  UP_STATS.forEach((k, i) => { s[k] = Math.min(cap(k), s[k] + Math.max(0, u[i] | 0)); });
  return s;
};
// may a cue's stat k (0 power, 1 spin, 2 guide) take one more point?
const upRoom = (cue, up, k) => { const u = (Array.isArray(up) ? up : [0, 0, 0]).slice(); const before = upStat(cue, u)[UP_STATS[k]]; u[k] = (u[k] | 0) + 1; return upStat(cue, u)[UP_STATS[k]] > before; };
/* Each step's stat is set (owner 12-05: 'no choosing; show the OVR and each stat's change beside it, as Brawl Stars'): the
   cue's own order of its stats, highest first (its character; ties: power, spin, guide), and the steps go main, second,
   main, third, main - +3 and +5 on its main. A stat at its cap passes the point to the next in that order. upAt: the points
   ([power, spin, guide]) after lv steps; upNext: the stat the next step raises (null at the top, or nowhere to go). */
const upOrder = cue => { const s = (cue && cue.stat) || {}; return [0, 1, 2].sort((a, b) => (s[UP_STATS[b]] || 0) - (s[UP_STATS[a]] || 0) || a - b); };
const UP_PATH = [0, 1, 0, 2, 0];
const upStep = (cue, u, n) => { const o = upOrder(cue), want = o[UP_PATH[n]]; for (const k of [want, ...o.filter(x => x !== want)]) if (upRoom(cue, u, k)) return k; return null; };
const upAt = (cue, lv) => { const u = [0, 0, 0]; for (let n = 0; n < Math.min(lv | 0, ECONOMY.UP_MAX); n++) { const k = upStep(cue, u, n); if (k == null) break; u[k]++; } return u; };
const upNext = (cue, lv) => lv >= ECONOMY.UP_MAX ? null : upStep(cue, upAt(cue, lv), lv | 0);
// 큐 돌파: its price (null: 궁극, or not at +5 yet), and the points it adds on top of the steps (each where there is room)
const breakCost = (cue, lv) => !cue || (lv | 0) < ECONOMY.UP_MAX ? null : ECONOMY.BREAK_DIA[cue.rarity || 0];
function breakAdd(cue, up) {
  const u = (Array.isArray(up) ? up : [0, 0, 0]).slice(), o = upOrder(cue); let n = 0;
  for (const k of [o[0], o[1], o[2], o[0], o[1], o[2]]) { if (n >= ECONOMY.BREAK_PTS) break; if (upRoom(cue, u, k)) { u[k]++; n++; } }
  return u;
}
const tourPayout = stake => Math.floor(stake * 2 * (1 - ECONOMY.TOUR_CUT));
const priceOf = item => ECONOMY.PRICE[Math.max(0, Math.min(ECONOMY.PRICE.length - 1, item.rarity || 0))];
// how sure a rating is after `days` without a ranked game: it grows less sure with time (Glicko's c)
const rdNow = (rd, days) => Math.min(ECONOMY.RD_MAX, Math.max(ECONOMY.RD_MIN, Math.sqrt(Math.pow(rd == null ? ECONOMY.RD_START : rd, 2) + Math.pow(ECONOMY.RD_GROW, 2) * Math.max(0, days || 0))));
/* After a ranked game between a and b (aWon: 1 won, 0 lost), with how sure each rating is (rdA, rdB): Glicko-1, the game
   as its own rating period. Returns [a', b', rdA', rdB'], ratings rounded. */
const damaAfter = (a, b, aWon, rdA, rdB) => {
  const q = Math.LN10 / 400, gOf = rd => 1 / Math.sqrt(1 + 3 * q * q * rd * rd / (Math.PI * Math.PI));
  const one = (r, rd, ro, rdo, s) => {
    const gg = gOf(rdo), e = 1 / (1 + Math.pow(10, -gg * (r - ro) / 400)), d2 = 1 / (q * q * gg * gg * e * (1 - e)), k = 1 / (1 / (rd * rd) + 1 / d2);
    return [Math.max(ECONOMY.DAMA_FLOOR, Math.round(r + q * k * gg * (s - e))), Math.max(ECONOMY.RD_MIN, Math.sqrt(k))];
  };
  const ra = rdA == null ? ECONOMY.RD_START : rdA, rb = rdB == null ? ECONOMY.RD_START : rdB, s = aWon ? 1 : 0;
  const A = one(a, ra, b, rb, s), B = one(b, rb, a, ra, 1 - s);
  return [A[0], B[0], A[1], B[1]];
};
if (typeof module !== 'undefined') module.exports = { caseRoll, breakCost, breakAdd, ECONOMY, SOON_MODES, soonFor, RANKED_RULES, RANKED_TIERS, FAMILIES, familyOf, rankedRules, tierOf, inviteRules, matchCoins, rankedCoins, shotKinds, BONUS_NAMES, storyNew, storyShot, bonusOf, shareOf, streakBonus, jackpotOf, divisionOf, DIV_NAMES, upCost, upStat, upRoom, UP_STATS, upOrder, upAt, upNext, tourPayout, priceOf, damaAfter, rdNow };
