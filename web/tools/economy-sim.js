/* 경제 v5's numbers tried out (owner 12-04 - claude/cue-economy-v5-update-plan.md): players who play a few, some or many
   ranked games a day, winning about half, their rating moving as economy.js moves it - what they are paid (games, the
   streak and the jackpot, divisions and tiers reached the first time, the day's and the week's quests, 도전과제), and the
   days until they could buy their first thing of each rarity (all their coins kept for it) and take a cue to +5.
   node web/tools/economy-sim.js [players=400] */
const E = require('../economy.js');
const { ACH_PAY, ACHIEVEMENTS, QUESTS, QUEST_ALL } = require('../content/60-goals.js');
const { TITLES } = require('../content/50-cards.js');
const X = E.ECONOMY, N = +process.argv[2] || 400;
let s = 12345; const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
const QUEST_DAY = QUESTS.easy.reduce((a, q) => a + q.coin, 0) / QUESTS.easy.length * 2 + QUESTS.shot.reduce((a, q) => a + q.coin, 0) / QUESTS.shot.length;
const QUEST_WEEK = QUESTS.week.reduce((a, q) => a + q.coin, 0) / QUESTS.week.length * 3;
function player(perDay, skill) {
  let dama = X.DAMA_START, rd = X.RD_START, coin = 0, streak = 0, n = { games: 0, wins: 0, rbest: 0 }, got = {}, divs = {}, tiers = {}, ach = {};
  const first = {}, upTo5 = { at: null }, price = X.PRICE.map(p => p.coin || null);
  for (let day = 1; day <= 120; day++) {
    for (let g = 0; g < perDay; g++) {
      // an opponent near this player's rating; this player a little better or worse than the rating says (skill)
      const opp = dama + (rnd() - 0.5) * 120, pWin = 1 / (1 + Math.pow(10, (opp - dama - skill) / 400)), won = rnd() < pWin;
      const mine = won ? 5 : Math.floor(rnd() * 5), theirs = won ? Math.floor(rnd() * 5) : 5;
      const pay = E.rankedCoins([mine, theirs], won, { dama, streak, jack: won ? E.jackpotOf(rnd()) : 1 });
      coin += pay.total; streak = won ? streak + 1 : 0; n.games++; if (won) n.wins++; n.rbest = Math.max(n.rbest, streak);
      const before = E.divisionOf(dama), r = E.damaAfter(dama, opp, won, rd, 120); dama = r[0]; rd = r[2];
      const after = E.divisionOf(dama);
      if (after.d != null && (after.t > before.t || after.d > before.d) && !divs[after.t + ':' + after.d]) { divs[after.t + ':' + after.d] = 1; coin += X.DIV_PRIZE; }
      if (after.t > before.t && !tiers[after.t]) { tiers[after.t] = 1; coin += (X.PROMO_PRIZE[after.t] || {}).coin || 0; }
      for (const a of ACHIEVEMENTS) { const v = a.n === 'games' ? n.games : a.n === 'wins' ? n.wins : a.n === 'rbest' ? n.rbest : a.n === 'tier' ? E.tierOf(dama) : 0;
        if (!ach[a.title] && v >= a.need) { ach[a.title] = 1; coin += ACH_PAY[(TITLES.find(t => t.id === a.title) || {}).rarity || 0]; } }
    }
    // quests: a day's three done by most who play three games or more; the week's by those who play every day
    if (perDay >= 3) coin += QUEST_DAY + (perDay >= 5 ? QUEST_ALL.day.coin : 0);
    if (day % 7 === 0 && perDay >= 5) coin += QUEST_WEEK + QUEST_ALL.week.coin;
    for (let r = 1; r <= 4; r++) if (!first[r] && coin >= price[r]) first[r] = day;
    const up5 = X.UP_COST.reduce((a, c) => a + c, 0) * X.UP_MULT[2];
    if (upTo5.at == null && coin >= up5) upTo5.at = day;
  }
  return { first, up5: upTo5.at, dama };
}
const med = a => { const b = a.filter(x => x != null).sort((p, q) => p - q); return b.length ? b[b.length >> 1] : '-'; };
console.log(`경제 v5 - ${N} players each, half of games won on average; days till the first of each (all coins kept for it)`);
console.log('per day | 희귀 1,000 | 에픽 7,500 | 전설 25,000 | 신화 60,000 | 에픽 큐 +5 | rating after 120 days');
for (const per of [3, 8, 20]) {
  const ps = Array.from({ length: N }, () => player(per, (rnd() - 0.5) * 200));
  console.log(`${String(per).padStart(7)} | ${[1, 2, 3, 4].map(r => String(med(ps.map(p => p.first[r]))).padStart(9)).join(' | ')} | ${String(med(ps.map(p => p.up5))).padStart(9)} | ${med(ps.map(p => p.dama))}`);
}
