/* ================= 선수증 꾸미기 · titles · the 경제 v5 news (owner 12-04 - claude/cue-economy-v5-update-plan.md) =================
   - titleTag: a title in its own dressing round the words (content/50-cards.js TITLES; style/89-v5.css .tl) - the rarity
     says how rich (일반 an underline .. 전설 laurels and sparks), its kind the marks either side, its hue the colour.
   - fireTag: the ranked streak's flame (연승 불꽃) beside a name, from two wins in a row.
   - the place 'card' on the desk (36-desk-paint.js DESK_PLACES), opened by tapping one's 선수증 on the menu: its own place
     in 내 장비's way (owner 12-04: "따로 화면") - the big card on the left where the rail is, the tray for what to choose
     (티어 공 · 칭호 · 배경 - the chips at its head), the slate for the one chosen: the card wearing it, how it is had, and
     the key. Titles and the faces a 도전과제 opens are all shown, the ones not had locked with their way there (60-goals'
     counters, from the server: net.me.counts).
   - the news after a game: a 도전과제 met (net.me.achNew) told once each; a title worn from before 12-04 kept (net.legacy). */
const TITLE_ICO = {
  flame: '<path d="M12 1c2 5 8 8 8 16a8 8 0 0 1-16 0c0-4 2-6 4-8 0 3 1 4 3 5-1-5 0-9 1-13z"/>',
  ball: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3.6" fill="rgba(0,0,0,.4)"/>',
  cue: '<path d="M3 21L19 5l2 2L5 23z"/><circle cx="20.5" cy="3.5" r="2"/>',
  bank: '<path d="M2 20L8 6l6 14 6-14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 3l2 6-6-1z"/>',
  gem: '<path d="M12 2l9 7-9 13L3 9z"/>',
  puzzle: '<path d="M4 4h5a3 3 0 1 1 6 0h5v5a3 3 0 1 1 0 6v5H4z"/>',
  book: '<path d="M4 3h13a3 3 0 0 1 3 3v15H7a3 3 0 0 1-3-3z"/>',
  moon: '<path d="M14 2a10 10 0 1 0 8 15A8 8 0 0 1 14 2z"/>',
  star: '<path d="M12 2l3 7 7 .6-5.4 4.7L18 22l-6-3.8L6 22l1.4-7.7L2 9.6 9 9z"/>',
  heart: '<path d="M12 21C5 15 2 12 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 4-3 7-10 13z"/>',
};
const LAUREL = '<svg class="lau" viewBox="0 0 30 40" aria-hidden="true"><path d="M26 38C10 34 4 22 6 4" fill="none" stroke="currentColor" stroke-width="1.8"/>' +
  [8, 15, 22, 29].map((y, i) => `<ellipse cx="${9 + i * 2.5}" cy="${y}" rx="6" ry="2.6" transform="rotate(${-40 + i * 8} ${9 + i * 2.5} ${y})"/><ellipse cx="${3 + i * 1.8}" cy="${y + 3}" rx="5" ry="2.2" transform="rotate(${50 - i * 6} ${3 + i * 1.8} ${y + 3})"/>`).join('') + '</svg>';
// a title (an entry of TITLES, or its id) in its dressing
function titleTag(t) {
  const q = typeof t === 'string' ? TITLES.find(x => x.id === t) : t; if (!q) return el('span');
  const r = q.rarity || 0, c = q.hue || RARITY[r][1], ico = q.kind && TITLE_ICO[q.kind] ? `<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${TITLE_ICO[q.kind]}</svg>` : '';
  const sp = r >= 4 ? '<i class="sp s1"></i><i class="sp s2"></i><i class="sp s3"></i>' : '';
  const html = (r === 4 ? LAUREL : '') + (r === 1 ? '<i class="dm"></i>' : '') + (r === 2 ? '<i class="wg l"></i>' : '') + (r >= 1 ? ico : '') + '<b></b>' +
    (r >= 2 ? `<i class="mir">${ico}</i>` : '') + (r === 2 ? '<i class="wg r"></i>' : '') + (r === 1 ? '<i class="dm"></i>' : '') + (r === 4 ? LAUREL.replace('class="lau"', 'class="lau r"') : '') + sp;
  const s = el('span', { class: `tl r${r}`, style: `--tc:${c}` }); s.innerHTML = html; s.querySelector('b').textContent = q.name; return s;
}
// the ranked streak's flame (2빨강 · 3노랑 · 4민트 · 5보라, as the friends' records burn - 86-streak.css), with the count
function fireTag(n) {
  const s = el('span', { class: 'fire f' + Math.min(5, n), 'aria-label': `${n}연승` });
  s.innerHTML = `<svg viewBox="0 0 24 30" aria-hidden="true"><path d="M12 1c2 5 8 8 8 16a8 8 0 0 1-16 0c0-4 2-6 4-8 0 3 1 4 3 5-1-5 0-9 1-13z"/><path class="in" d="M12 13c1 3 4 4 4 8a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 2 2 2 0-2 0-4 0-6z"/></svg><b>${n}</b>`;
  return s;
}
// what this account has of a kind (the server's word; offline, the 일반 ones and what this device remembers)
const ownsLook = (kind, id) => net.me && net.me.owned && Array.isArray(net.me.owned[kind]) ? net.me.owned[kind].includes(id) : kind === 'card' ? !(CARD_BGS.find(q => q.id === id) || {}).rarity : id === 'none';
const achOf = id => ACHIEVEMENTS.find(a => a.title === id) || null;
const achCardOf = id => ACHIEVEMENTS.find(a => a.card === id) || null;
const countOf = n => (net.me && net.me.counts && net.me.counts[n]) || 0;

/* ---- the place ---- */
const cardEd = { tab: 'title', sel: null };
function deskCard(d) {
  d.stage.dataset.win = '0';
  const t = myTier(), r = rec[prefs.names[0]] || {}, games = (r.w || 0) + (r.l || 0);
  // the big card, where the rail is: as it looks now, or wearing the one chosen (a preview)
  const look = { bg: prefs.card.bg, title: prefs.card.title, fam: myFam() };
  const sel = cardEd.sel;
  if (sel && cardEd.tab === 'title') look.title = sel; if (sel && cardEd.tab === 'bg') look.bg = sel; if (sel && cardEd.tab === 'tier') look.fam = sel;
  const dama = look.fam && net.me && net.me.damas ? net.me.damas[look.fam] : look.fam === null && net.me ? net.me.dama : t.dama;
  const card = playerCard({ dama, fire: net.me ? net.me.streak || 0 : 0, name: prefs.names[0], sub: '칭호를 골라 보세요', av: $('#dkMe .av').textContent || '1', bg: look.bg, title: look.title,
    stats: [['판', games], ['승률', games ? `${Math.round(100 * (r.w || 0) / games)}%` : '-'], ['연승', r.streak || 0]] });
  card.classList.add('mn-live');
  const box = el('div', { class: 'cd-big' }, card); dkPut(d.rail, box); cdFit(box);
  if (sel) box.appendChild(el('span', { class: 'cd-prev', text: '미리보기' }));
  // the tray's head: back to the menu, the title, the three chips
  d.head.className = 'dk-head open cd-head';
  const chip = (k, txt) => el('button', { class: 'cd-chip' + (cardEd.tab === k ? ' on' : ''), text: txt, onclick: onTap(() => { cardEd.tab = k; cardEd.sel = null; paintHome(); }) });
  const counts = cardEd.tab === 'title' ? `칭호 ${TITLES.filter(q => q.id !== 'none' && ownsLook('title', q.id)).length} / ${TITLES.length - 1}` : cardEd.tab === 'bg' ? `배경 ${CARD_BGS.filter(q => ownsLook('card', q.id)).length} / ${CARD_BGS.length}` : '보여줄 티어';
  dkPut(d.head, [el('button', { class: 'dk-x', 'aria-label': '메뉴로', onclick: () => { SND.tap(); deskGo('play'); } }, el('i')), dkTitle('선수증', counts),
    el('div', { class: 'cd-chips' }, [chip('tier', '티어 공'), chip('title', '칭호'), chip('bg', '배경')])]);
  ({ tier: cdTiers, title: cdTitles, bg: cdBgs })[cardEd.tab](d);
}
// the card as large as the rail lets it be (84-menu.css .mn-pc, 244 × 560 by --u)
function cdFit(box) {
  const go = () => { if (!box.isConnected) return; const W = box.clientWidth, H = box.clientHeight; if (!W || !H) return requestAnimationFrame(go);
    box.style.setProperty('--u', Math.min(H * 0.92 / 560, W * 0.9 / 244).toFixed(3)); };
  requestAnimationFrame(go);
}
// rarity's sections, as the shop lists them: '일반 (3/4)' and the items
function cdSections(list, has, tile) {
  const out = [];
  for (let r = 0; r < RARITY.length; r++) {
    const q = list.filter(x => (x.rarity || 0) === r); if (!q.length) continue;
    out.push(el('div', { class: 'cd-sec' }, el('span', { text: `${RARITY[r][0]} (${q.filter(has).length}/${q.length})` })), ...q.map(tile));
  }
  return el('div', { class: 'cd-grid' }, out);
}
function cdTitles(d) {
  const list = TITLES.filter(q => q.id !== 'none'), has = q => ownsLook('title', q.id);
  const tile = q => {
    const a = achOf(q.id), got = has(q), have = a ? Math.min(a.need, countOf(a.n)) : 0, on = prefs.card.title === q.id;
    return el('button', { class: 'cd-t' + (got ? '' : ' lock') + (cardEd.sel === q.id ? ' sel' : ''), style: `--rc:${RARITY[q.rarity || 0][1]}`, onclick: onTap(() => { cardEd.sel = q.id; paintHome(); }) }, [
      on ? el('span', { class: 'on', text: '장착 중' }) : null, titleTag(q),
      el('small', null, got ? [document.createTextNode(a ? a.say : '')] : [el('i', { class: 'pb' }, el('i', { style: `width:${a ? (100 * have / a.need).toFixed(0) : 0}%` })), document.createTextNode(a ? `${have} / ${a.need}` : '')])]);
  };
  dkPut(d.stage, el('div', { class: 'cd-list' }, [el('button', { class: 'cd-none' + (prefs.card.title === 'none' ? ' on' : ''), text: '칭호 없이', onclick: onTap(() => { prefs.card.title = 'none'; cardEd.sel = null; savePrefs(); paintHome(); }) }), cdSections(list, has, tile)]));
  const q = cardEd.sel && TITLES.find(x => x.id === cardEd.sel);
  if (!q) { dkPut(d.slate, [...dkH1('칭호'), dkHr(), dkTxt('도전과제 하나를 이루면 칭호 하나가 열려요. 칭호마다 글씨 둘레 장식이 달라요. 고르면 상대에게도 다음 경기부터 보여요.')]); return; }
  const a = achOf(q.id), got = has(q), have = a ? Math.min(a.need, countOf(a.n)) : 0;
  const KIND = { cue: '경기', flame: '연승', ball: '종목', bank: '샷', gem: '티어', puzzle: '퍼즐', book: '레슨', moon: '기타', heart: '기타', star: '기타' };
  dkPut(d.slate, [...dkH1(q.name, `${RARITY[q.rarity || 0][0]} · ${KIND[q.kind] || ''} 칭호`), dkHr(), cdCond(a, have, got, q.rarity)]);
  const worn = prefs.card.title === q.id;
  dkPut(d.slate, dkActs(dkMain(worn ? '장착 중' : got ? '장착' : `${have} / ${a ? a.need : 0}`, null, () => { prefs.card.title = q.id; savePrefs(); SND.good(); cdStamp(); paintHome(); }, worn || !got)));
}
// how a 도전과제 is had: its words, how far along, what it gives
function cdCond(a, have, got, rarity, card) {
  if (!a) return dkTxt('');
  const coin = ACH_PAY[rarity || 0] || 0;
  return el('div', { class: 'cd-cond' }, [el('span', { class: 'k', text: got ? '이룬 도전과제' : '얻는 법' }), el('b', { class: 'v', text: a.say }),
    el('i', { class: 'big' }, el('i', { style: `width:${(100 * (got ? 1 : have / a.need)).toFixed(0)}%` })),
    el('span', { class: 'rw' }, [el('span', { text: got ? '완료' : `${have} / ${a.need}` }), el('span', null, [document.createTextNode(`보상 ${card ? '배경' : '칭호'}${a.card && !card ? ' · 배경' : ''} + `), el('b', { text: coin.toLocaleString() })])])]);
}
function cdBgs(d) {
  const has = q => ownsLook('card', q.id), t = myTier();
  const tile = q => {
    const a = achCardOf(q.id), got = has(q), on = prefs.card.bg === q.id;
    return el('button', { class: 'cd-bg' + (got ? '' : ' lock') + (cardEd.sel === q.id ? ' sel' : ''), onclick: onTap(() => { cardEd.sel = q.id; paintHome(); }) }, [
      el('span', { class: `cd-face mn-pc t-${t.id}` + (q.id === 'tier' ? '' : ` bg-${q.id}`) }), el('b', { text: q.name }), on ? el('span', { class: 'on', text: '장착 중' }) : null,
      !got ? el('small', { text: a ? `${Math.min(a.need, countOf(a.n))} / ${a.need}` : priceText(q) }) : null]);
  };
  dkPut(d.stage, el('div', { class: 'cd-list' }, cdSections(CARD_BGS, has, tile)));
  const q = cardEd.sel && CARD_BGS.find(x => x.id === cardEd.sel);
  if (!q) { dkPut(d.slate, [...dkH1('배경'), dkHr(), dkTxt('선수증의 바탕이에요. 일부는 도전과제로 열리고, 일부는 상점처럼 코인으로 사요.')]); return; }
  const a = achCardOf(q.id), got = has(q), worn = prefs.card.bg === q.id;
  dkPut(d.slate, [...dkH1(q.name, `${RARITY[q.rarity || 0][0]} · 배경`), dkHr(), a ? cdCond(achOf(a.title) || a, Math.min(a.need, countOf(a.n)), got, (TITLES.find(x => x.id === a.title) || {}).rarity, true) : q.shop && !got ? dkTxt(`코인으로 살 수 있어요 · ${priceText(q)}`) : dkTxt('모두의 배경이에요.')]);
  if (!got && q.shop) dkPut(d.slate, dkActs(dkMain(`사기 · ${priceText(q)}`, null, async () => { const r = await net.buy('card', q.id); if (!r.ok) return toast(r.why); SND.good(); paintHome(); })));
  else dkPut(d.slate, dkActs(dkMain(worn ? '장착 중' : got ? '장착' : '잠김', null, () => { prefs.card.bg = q.id; savePrefs(); SND.good(); cdStamp(); paintHome(); }, worn || !got)));
}
// 티어 공 (선수증 공 고르기): the three families, each its ball, division and way to the next - the one chosen shown on the card
const FAM_NAMES = { carom: ['캐롬', '4구 · 3구'], pocket: ['포켓', '8볼 · 9볼'], snooker: ['스누커', '스누커'] };
function cdTiers(d) {
  const damas = (net.me && net.me.damas) || {}, cur = myFam() || FAMILIES.reduce((a, f) => (damas[f] || 0) > (damas[a] || 0) ? f : a, 'carom');
  const soon = f => f === 'snooker' && soonFor('snooker', !!(net.me && net.me.debug));
  const tile = f => {
    const t = tierAt(damas[f] != null ? damas[f] : ECONOMY.DAMA_START), shown = cur === f, s = soon(f);
    const pips = t.d == null ? [] : [0, 1, 2].map(k => el('i', { class: k < t.d ? 'f' : k === t.d ? 'p' : '', style: k === t.d ? `--p:${(t.dpart * 100).toFixed(0)}%` : null }));
    return el('button', { class: 'cd-fam' + (shown ? ' on' : '') + (cardEd.sel === f ? ' sel' : '') + (s ? ' soon' : ''), style: `--tc:${TIER_TONE[t.id].flat}`, disabled: s ? '' : null, onclick: s ? null : onTap(() => { cardEd.sel = f; paintHome(); }) }, [
      shown ? el('span', { class: 'ck', text: '선수증에 표시 중' }) : null, el('b', { class: 'fn', text: FAM_NAMES[f][0] }), el('small', { class: 'fg', text: FAM_NAMES[f][1] }),
      el('img', { src: `ui/tier-ball-${t.id}.webp`, alt: '' }), el('b', { class: 'tn', text: s ? '곧 출시' : t.dname }), el('span', { class: 'rt', text: s ? '—' : String(t.dama) }),
      el('span', { class: 'db' }, pips), el('small', { class: 'nx', text: s ? '잠겨 있어요' : t.dnext ? `${t.dnext}까지 ${t.dneed}` : '최고 등급' })]);
  };
  dkPut(d.stage, el('div', { class: 'cd-list' }, [el('div', { class: 'cd-fams' }, FAMILIES.map(tile)), el('p', { class: 'cd-note', text: '고른 공이 선수증·친구 목록·경기 시작 소개에 보여요. 매칭과 목표 점수는 늘 그 종목의 레이팅으로 정해요.' })]));
  const f = cardEd.sel; if (!f) { dkPut(d.slate, [...dkH1('티어 공'), dkHr(), dkTxt('캐롬 · 포켓 · 스누커는 레이팅이 따로예요. 선수증에 어느 쪽을 보여줄지 골라요.')]); return; }
  const t = tierAt(damas[f] != null ? damas[f] : ECONOMY.DAMA_START), shown = cur === f;
  dkPut(d.slate, [...dkH1(FAM_NAMES[f][0], `${t.dname} · 레이팅 ${t.dama}`), dkHr(), el('div', { class: 'dk-spec' }, [el('span', { text: '종목' }), el('b', { text: FAM_NAMES[f][1] })]),
    el('div', { class: 'dk-spec' }, [el('span', { text: '다음' }), el('b', { text: t.dnext ? `${t.dnext}까지 ${t.dneed}` : '최고 등급' })])]);
  dkPut(d.slate, dkActs(dkMain(shown ? '표시 중' : '선수증에 표시', null, async () => { const r = await net.show(f); if (!r.ok) return toast(r.why); SND.good(); cdStamp(); paintHome(); }, shown)));
}
// worn: the big card stamped, briefly (style: .cd-big.stamp)
function cdStamp() { requestAnimationFrame(() => { const b = $('.cd-big'); if (!b) return; b.classList.remove('stamp'); void b.offsetWidth; b.classList.add('stamp'); }); }

/* ---- the news after a game: a 도전과제 met, told once each (the newest first, a toast each a little apart) ---- */
const achNews = {
  seen() { try { return JSON.parse(localStorage.getItem('dp8.achSeen') || '0') || 0; } catch (e) { return 0; } },
  tell() {
    const list = (net.me && net.me.achNew) || [], since = achNews.seen(), fresh = list.filter(x => x.at > since).reverse();
    if (!fresh.length) return;
    try { localStorage.setItem('dp8.achSeen', JSON.stringify(Math.max(...fresh.map(x => x.at)))); } catch (e) { }
    fresh.slice(0, 3).forEach((x, i) => setTimeout(() => {
      const q = TITLES.find(t => t.id === x.id); if (!q) return;
      const box = el('div', { class: 'ach-news' }, [el('small', { text: '도전과제 달성' }), titleTag(q), el('span', { text: `칭호${x.card ? ' · 배경' : ''} + ${x.coin.toLocaleString()} 코인` })]);
      document.body.appendChild(box); SND.good(); setTimeout(() => box.classList.add('out'), 3200); setTimeout(() => box.remove(), 3800);
    }, 600 + i * 1400));
  },
};
/* the coins' new unit (경제 v5): said once, with what they were and are - prices changed with them (core.js econ5) */
function unitNews() {
  const u = net.me && net.me.unit; if (!u || prefs.unitSeen) return;
  prefs.unitSeen = true; savePrefs();
  const n = v => v.toLocaleString('ko-KR');
  openSheet('코인 단위가 바뀌었어요', [el('p', { class: 'note', text: `한 판 보상과 가격을 새 단위로 맞추면서, 가진 코인도 같은 비율로 바꿨어요.` }),
    el('div', { class: 'unit-news' }, [el('s', { text: n(u.from) }), el('b', { text: '→ ' + n(u.to) })]),
    el('p', { class: 'note', text: '산 아이템은 그대로예요. 이제 이기면 연승 불꽃과 대박이 붙고, 퀘스트와 도전과제로도 코인을 받아요.' }),
    el('button', { class: 'btn cta', text: '확인', onclick: onTap(() => closeSheet()) })]);
}
/* a title worn before 12-04, when the first seven were everyone's: asked once to be kept (core.js legacy) */
function legacyTitle() {
  if (!net.on || !net.me || prefs.legacyAsked) return;
  const id = prefs.card.title; prefs.legacyAsked = true; savePrefs();
  if (['rookie', 'four', 'three', 'pocket', 'night', 'calm', 'spin'].includes(id) && !ownsLook('title', id)) net.legacy(id);
}
