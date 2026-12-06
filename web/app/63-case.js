/* ================= 케이스 (owner 12-06: '랙 브레이크' - in 3D since the second look, 64-fx3d.js) =================
   One at the day's 1st, 3rd and 6th win (server core.js caseTick; economy.js CASE_*). Shown on the menu as a round button
   beside the quests' (how many wait, or how many wins to the next) and on the result above the quests (three slots, the
   next one's distance, '케이스 열기'). Opened: the server says what is in it first (net.caseOpen), then the moment plays it
   out (fx3d.rack): a sealed rack of black balls in a felt box under a lamp; a tap breaks it (the game's physics); the one
   left nearest the middle lit, rising, its rarity climbing rung by rung; it bursts - then what was in it. */
const caseFx = {
  cases() { return (net.on && net.me && net.me.cases) || null; },
  // the next case's distance in wins (null: no more today)
  toNext(c) { const n = c.at.find(k => k > c.wins); return n == null ? null : n - c.wins; },
  odds() {
    openSheet('케이스 확률', [el('p', { class: 'note', text: '오늘 1승 · 3승 · 6승마다 하나 (컴퓨터 대전은 그날 첫 승만). 돈으로는 살 수 없어요.' }),
      el('div', { class: 'odds' }, ECONOMY.CASE_ODDS.map(([r, p]) => { const L = ECONOMY.CASE_LOOT[r] || {};
        return el('div', { class: 'dk-spec' }, [el('span', { class: 'rar ' + rcls(r), text: rarName(r) }), el('b', { text: `${p}% · ` + (r === 5 ? '아이템' : `아이템 ${L.item}% / 아니면 ` + [L.coin ? `코인 ${L.coin}` : '', L.dia ? `다이아 ${L.dia}` : ''].filter(Boolean).join(' + ')) })]); })),
      el('p', { class: 'note', text: `${ECONOMY.CASE_PITY}개 안에 전설 이상이 한 번은 나와요. 이미 가진 아이템은 나오지 않아요.` })]);
  },
  // the menu's round button (beside the quests')
  btn: null,
  paint(menu) {
    const c = caseFx.cases();
    if (!menu || !c || st.screen !== 'home') { if (caseFx.btn) { caseFx.btn.remove(); caseFx.btn = null; } return; }
    const n = c.list.length, nx = caseFx.toNext(c);
    const md = el('span', { class: 'md' }, [el('span', { class: 'ct' + (n ? ' ok' : ''), text: n ? '열기' : nx == null ? '내일' : `${nx}승` }), n ? el('i', { class: 'dot', text: String(n) }) : null]);
    const box = el('button', { id: 'cBtn', class: n ? 'has' : '', 'aria-label': n ? `케이스 ${n}개 열기` : nx == null ? '오늘 케이스 다 받음' : `${nx}승 더 하면 케이스`, onclick: onTap(() => n ? caseFx.open(c.list[0]) : caseFx.odds()) }, [md, el('b', { text: '케이스' })]);
    const key = box.outerHTML; if (caseFx.btn && caseFx.btn._key === key && caseFx.btn.isConnected) return;
    box._key = key; if (caseFx.btn) caseFx.btn.replaceWith(box); else app.appendChild(box); caseFx.btn = box;
  },
  // the result's row: the day's three slots, the distance to the next, the key to open
  row() {
    const c = caseFx.cases(), side = $('.r-side'), keys = side && side.querySelector('.r-btns'); let box = $('#rCase');
    if (!c || !keys) { if (box) box.hidden = true; return; }
    if (!box) { box = el('div', { id: 'rCase' }); (side.querySelector('#rQuest') || keys).before(box); }
    const nx = caseFx.toNext(c), key = c.wins + ':' + c.list.length; if (box._key === key && !box.hidden) return; const fresh = box._key && box._key !== key; box._key = key; box.hidden = false; box.textContent = '';
    box.append(el('div', { class: 'ch' }, [el('b', { text: '케이스' }), el('small', { text: nx == null ? '오늘 셋 다 받음' : `${nx}승 더 → 케이스` }), el('button', { class: 'odd', text: '확률', onclick: onTap(() => caseFx.odds()) })]),
      el('div', { class: 'slots' }, c.at.map(k => el('i', { class: c.wins >= k ? 'f' : '', text: k + '승' }))),
      c.list.length ? el('button', { class: 'go', text: `케이스 열기${c.list.length > 1 ? ' · ' + c.list.length : ''}`, onclick: onTap(() => caseFx.open(c.list[0])) }) : null);
    if (fresh && c.list.length) { box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop'); SND.bonus(3, true); buzz(25, 160); }
  },
  async open(c) {
    if (caseFx.busy) return; caseFx.busy = true;
    const r = await net.caseOpen(c.id).catch(() => null); caseFx.busy = false;
    if (!r || !r.ok) return toast('케이스를 열지 못했어요. 잠시 뒤에 다시 눌러 주세요.', 'foul', 2200);
    caseFx.play('rack', r);
  },
  // the moment: 랙 브레이크 in 3D (owner 12-06: '케이스는 랙으로, 그래픽 훨씬 높이고') - 64-fx3d.js fx3d.rack
  play(kind, res) { fx3d.rack(res); },
};
