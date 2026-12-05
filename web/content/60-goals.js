/* 도전과제 and 퀘스트 (owner 11-29, 12-04 - claude/cue-economy-v5-update-plan.md G). Both count the same things, kept by the
   server for each account (server/src/core.js bump) - a counter's name, what adds to it:
     games  any game played to its end (ranked, with a friend, the computer, one device)     wins   any of them won
     rgames · rwins  ranked games played · won        rbest  the most ranked wins in a row     rw:four · rw:three · rw:pocket  ranked wins by game
     g:<mode>  games of one game (four, three, eight, nine, snooker)                          friend  games with a friend (invited or one device)
     cpu  games with the computer        puzzles  puzzles solved the first time              lessons  a game's volume of lessons done
     bank · combo · three · long · draw  shots (counted by the server as it plays a game again - check.js shotKinds):
       a pool ball potted off a cushion, potted by another ball, a carom point after three cushions, a point or pot from
       far, one with draw (끌어치기)
     night  games ended 22:00-04:00 (Korea)   comeback  won from three or more behind   shutout  won with the other on nothing
     b:<id>  a ranked game's 경기 보너스 (economy.js BONUS - strike, dom, run, clutch, unlucky...; b:show 쇼타임 or 아티스트)
     jack10  a ×10 대박 (until 12-05)      tier  the highest tier reached in any family (0 브론즈 .. 5 프로)
   ACHIEVEMENTS: { title (content/50-cards.js TITLES - the title it opens, and its rarity), n: counter, need, card?: a
     선수증 face it opens as well (CARD_BGS ach), say: how it is told }. Met: the title (and face) is the account's, and
     ACH_PAY[its rarity] coins. They are never lost.
   QUESTS: a day's three (two easy and a shot - QUEST_DAY) and a week's three (QUEST_WEEK), picked for each account from
     these by its own seed (questsFor). { id, n, need, coin, dia?, say }. All three of a day: QUEST_ALL.day; of a week: .week. */
const ACH_PAY = [100, 300, 1000, 3000, 8000, 8000];
const ACHIEVEMENTS = [
  { title: 'rookie', n: 'games', need: 1, say: '첫 경기' },
  { title: 'first-win', n: 'wins', need: 1, say: '첫 승리' },
  { title: 'games100', n: 'games', need: 100, say: '100판 하기', card: 'brass' },
  { title: 'regular', n: 'games', need: 1000, say: '1,000판 하기' },
  { title: 'streak5', n: 'rbest', need: 5, say: '랭킹전 5연승' },
  { title: 'unstoppable', n: 'rbest', need: 10, say: '랭킹전 10연승' },
  { title: 'four', n: 'rw:four', need: 50, say: '4구 랭킹전 50승' },
  { title: 'three', n: 'rw:three', need: 50, say: '3구 랭킹전 50승' },
  { title: 'pocket', n: 'rw:pocket', need: 50, say: '포켓(8볼·9볼) 랭킹전 50승' },
  { title: 'bank-in', n: 'bank', need: 10, say: '뱅크샷 10번 넣기' },
  { title: 'bank-god', n: 'bank', need: 100, say: '뱅크샷 100번 넣기' },
  { title: 'cushion', n: 'three', need: 100, say: '쓰리쿠션으로 100점' },
  { title: 'combo', n: 'combo', need: 50, say: '콤비샷 50번 넣기' },
  { title: 'spin', n: 'draw', need: 100, say: '끌어치기로 100번 넣거나 득점' },
  { title: 'gold-cue', n: 'tier', need: 2, say: '골드 도달', card: 'goldleaf' },
  { title: 'dia-eye', n: 'tier', need: 4, say: '다이아몬드 도달' },
  { title: 'pro', n: 'tier', need: 5, say: '프로 도달' },
  { title: 'puzzler', n: 'puzzles', need: 50, say: '퍼즐 50개 풀기', card: 'blueprint' },
  { title: 'scholar', n: 'lessons', need: 1, say: '레슨 한 권 끝내기' },
  { title: 'night', n: 'night', need: 30, say: '밤 10시~새벽 4시에 30판' },
  { title: 'calm', n: 'comeback', need: 10, say: '크게 지다가 역전승 10번' },
  { title: 'buddy', n: 'friend', need: 20, say: '친구와 20판' },
  { title: 'lucky', n: 'b:strike', need: 1, say: '스트라이크 한 번 (상대에게 차례를 안 주고 승리)' },   // (12-05: was a ×10 대박)
  { title: 'shutout', n: 'shutout', need: 10, say: '상대가 한 점도 못 낸 채 10번 이기기' },
  // (경기 보너스, owner 12-05: no 도감 - its bonuses lead to these)
  { title: 'unbowed', n: 'b:unlucky', need: 10, say: '불운 위로금 10번' },
  { title: 'showman', n: 'b:show', need: 10, say: '쇼타임 이상 10번' },
  { title: 'highrun', n: 'b:run', need: 20, say: '하이런 20번' },
  { title: 'clutch', n: 'b:clutch', need: 10, say: '클러치 10번' },
  { title: 'dominator', n: 'b:dom', need: 30, say: '압도 30번' },
];
const QUESTS = {
  easy: [
    { id: 'rg2', n: 'rgames', need: 2, coin: 80, say: '랭킹전 2판' },
    { id: 'rw1', n: 'rwins', need: 1, coin: 100, say: '랭킹전 1승' },
    { id: 'g3', n: 'games', need: 3, coin: 60, say: '아무 경기 3판' },
    { id: 'w2', n: 'wins', need: 2, coin: 80, say: '아무 경기 2승' },
    { id: 'pz2', n: 'puzzles', need: 2, coin: 60, say: '퍼즐 2개 풀기' },
    { id: 'four1', n: 'g:four', need: 1, coin: 60, say: '4구 한 판' },
    { id: 'eight1', n: 'g:eight', need: 1, coin: 60, say: '8볼 한 판' },
    { id: 'cpu2', n: 'cpu', need: 2, coin: 60, say: '컴퓨터와 2판' },
  ],
  shot: [
    { id: 'bank3', n: 'bank', need: 3, coin: 120, say: '뱅크샷 3번 넣기' },
    { id: 'combo2', n: 'combo', need: 2, coin: 120, say: '콤비샷 2번 넣기' },
    { id: 'three2', n: 'three', need: 2, coin: 120, say: '쓰리쿠션으로 2점' },
    { id: 'long3', n: 'long', need: 3, coin: 100, say: '멀리서 3번 넣거나 득점' },
    { id: 'draw3', n: 'draw', need: 3, coin: 100, say: '끌어치기로 3번 넣거나 득점' },
  ],
  week: [
    { id: 'rw10', n: 'rwins', need: 10, coin: 600, dia: 5, say: '랭킹전 10승' },
    { id: 'rg20', n: 'rgames', need: 20, coin: 500, dia: 5, say: '랭킹전 20판' },
    { id: 'three5', n: 'three', need: 5, coin: 500, dia: 5, say: '쓰리쿠션으로 5점' },
    { id: 'bank10', n: 'bank', need: 10, coin: 500, dia: 5, say: '뱅크샷 10번 넣기' },
    { id: 'friend3', n: 'friend', need: 3, coin: 400, dia: 5, say: '친구와 3판' },
    { id: 'pz10', n: 'puzzles', need: 10, coin: 400, dia: 5, say: '퍼즐 10개 풀기' },
    { id: 'g15', n: 'games', need: 15, coin: 400, dia: 5, say: '아무 경기 15판' },
  ],
};
const QUEST_ALL = { day: { coin: 150 }, week: { coin: 1000, dia: 10 } };
// the day and the week, in Korea (the day turns at midnight there; the week on Monday): 'YYYY-MM-DD', and the week's Monday
const KST = 9 * 3600000;
const questDay = t => new Date((t == null ? Date.now() : t) + KST).toISOString().slice(0, 10);
const questWeek = t => { const d = new Date((t == null ? Date.now() : t) + KST), back = (d.getUTCDay() + 6) % 7; return new Date(d.getTime() - back * 86400000).toISOString().slice(0, 10); };
// the next turn of the day (ms since 1970), for '새 퀘스트까지'
const questNext = t => { const n = t == null ? Date.now() : t, d = new Date(n + KST); d.setUTCHours(24, 0, 0, 0); return d.getTime() - KST; };
// an account's picks for a period: seed (a number of the account's), key (the day or the week), what (day: two easy and a
// shot; week: three) - the same every time it is asked. skip: ids not to pick (the one swapped away)
const questsFor = (seed, key, what, skip) => {
  let h = 2166136261 ^ (seed >>> 0); for (const ch of key + what) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const rnd = () => (h = (Math.imul(h, 1664525) + 1013904223) >>> 0) / 4294967296;
  const pick = (list, k) => { const q = list.filter(x => !(skip || []).includes(x.id)), out = []; while (out.length < k && q.length) out.push(q.splice(Math.floor(rnd() * q.length), 1)[0]); return out; };
  return what === 'week' ? pick(QUESTS.week, 3) : [...pick(QUESTS.easy, 2), ...pick(QUESTS.shot, 1)];
};
const questById = id => [...QUESTS.easy, ...QUESTS.shot, ...QUESTS.week].find(q => q.id === id) || null;
if (typeof module !== 'undefined') module.exports = { ACH_PAY, ACHIEVEMENTS, QUESTS, QUEST_ALL, questDay, questWeek, questNext, questsFor, questById };
