/* The player card's own look (owner 11-21: 선수증 꾸미기) - what goes on it besides the tier, which stays the player's
   (its rim, its header and its ball are the rating's, 84-menu.css .mn-pc.t-<tier>).
   CARD_BGS: the card's face. { id, name, rarity, ach?, shop? } - drawn in the styles (84-menu.css .mn-pc.bg-<id>); 'tier' is
     the tier's own paper. The first seven are everyone's; ach: opened by a 도전과제 (content/60-goals.js ACHIEVEMENTS);
     shop: bought as anything else (by its rarity - economy.js PRICE).
   TITLES (owner 12-04: one 도전과제, one title): the line under the name, seen by the other player on the match's opening
     (56-league.js). { id, name, rarity, kind, hue? } - every title but 'none' is opened by its 도전과제 (60-goals.js), kept
     by the server. Each has its own dressing round the words (75-titles.css .tl): the rarity how rich (일반 an underline ..
     신화 laurels and sparks), kind the marks either side (cue 경기 · flame 연승 · ball 종목 · bank 샷 · gem 티어 · puzzle ·
     book · moon · heart · star), hue its colour where two of one rarity and kind would look alike.
     (Before 12-04 the first seven were everyone's: one worn then is kept - core.js legacy.) */
const CARD_BGS = [
  { id: 'tier', name: '티어 기본', rarity: 0 },
  { id: 'felt', name: '녹색 펠트', rarity: 0 },
  { id: 'walnut', name: '호두나무', rarity: 0 },
  { id: 'chalk', name: '초크 블루', rarity: 0 },
  { id: 'night', name: '밤하늘', rarity: 0 },
  { id: 'racing', name: '레이싱', rarity: 0 },
  { id: 'argyle', name: '아가일', rarity: 0 },
  // (12-04: three a 도전과제 opens, three from the shop)
  { id: 'brass', name: '황동 명판', rarity: 2, ach: true },
  { id: 'goldleaf', name: '금박', rarity: 3, ach: true },
  { id: 'blueprint', name: '설계도', rarity: 2, ach: true },
  { id: 'cherry', name: '벚꽃 당구장', rarity: 1, shop: true },
  { id: 'neon', name: '네온사인', rarity: 2, shop: true },
  { id: 'marble', name: '검은 대리석', rarity: 3, shop: true },
];
const TITLES = [
  { id: 'none', name: '칭호 없음', rarity: 0 },
  { id: 'rookie', name: '신입 큐잡이', rarity: 0, kind: 'cue' },
  { id: 'first-win', name: '첫 승리', rarity: 0, kind: 'star' },
  { id: 'bank-in', name: '뱅크 입문', rarity: 0, kind: 'bank' },
  { id: 'games100', name: '100판 베테랑', rarity: 1, kind: 'cue' },
  { id: 'streak5', name: '5연승 달성', rarity: 1, kind: 'flame' },
  { id: 'gold-cue', name: '골드 큐', rarity: 1, kind: 'gem', hue: '#f2c14e' },
  { id: 'scholar', name: '모범생', rarity: 1, kind: 'book', hue: '#4fb3ff' },
  { id: 'night', name: '야간 당구장 단골', rarity: 1, kind: 'moon', hue: '#7d9bff' },
  { id: 'buddy', name: '단짝', rarity: 1, kind: 'heart', hue: '#5ad1ff' },
  { id: 'four', name: '4구 매니아', rarity: 2, kind: 'ball', hue: '#b77bff' },
  { id: 'three', name: '3쿠션 수행자', rarity: 2, kind: 'ball', hue: '#9f6bff' },
  { id: 'pocket', name: '포켓 사냥꾼', rarity: 2, kind: 'ball', hue: '#c98bff' },
  { id: 'bank-god', name: '뱅크의 신', rarity: 2, kind: 'bank' },
  { id: 'combo', name: '콤비 장인', rarity: 2, kind: 'bank', hue: '#a487ff' },
  { id: 'spin', name: '회전의 마법사', rarity: 2, kind: 'star', hue: '#cf8bff' },
  { id: 'puzzler', name: '퍼즐 탐정', rarity: 2, kind: 'puzzle', hue: '#9d6bff' },
  { id: 'calm', name: '침착한 승부사', rarity: 2, kind: 'heart', hue: '#b98aff' },
  { id: 'unbowed', name: '불굴', rarity: 1, kind: 'heart', hue: '#8fb0c8' },
  { id: 'showman', name: '쇼맨', rarity: 2, kind: 'star', hue: '#ffb347' },
  { id: 'highrun', name: '하이런 머신', rarity: 2, kind: 'flame', hue: '#ff8a3c' },
  { id: 'clutch', name: '강심장', rarity: 2, kind: 'heart', hue: '#ff6b8a' },
  { id: 'dominator', name: '압도자', rarity: 3, kind: 'gem' },
  { id: 'cushion', name: '쿠션 위의 손', rarity: 3, kind: 'bank' },
  { id: 'regular', name: '당구장 터줏대감', rarity: 3, kind: 'cue', hue: '#ff7a5c' },
  { id: 'dia-eye', name: '다이아의 눈', rarity: 3, kind: 'gem', hue: '#ff6f8a' },
  { id: 'shutout', name: '완봉승', rarity: 3, kind: 'star', hue: '#ff4d6d' },
  { id: 'unstoppable', name: '멈추지 않는 큐', rarity: 4, kind: 'flame' },
  { id: 'lucky', name: '스트라이크', rarity: 4, kind: 'star' },   // (12-05: was '대박 손' - its 도전과제 a strike now)
  { id: 'pro', name: '프로', rarity: 4, kind: 'gem' },
];
if (typeof module !== 'undefined') module.exports = { CARD_BGS, TITLES };
