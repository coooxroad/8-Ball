/* ================= 퀘스트: the strip on the menu and the clipboard (owner 11-29 · 12-04 - claude/cue-economy-v5-update-plan.md G) =================
   The day's three and the week's three are the server's (server/src/core.js questsOf - each account its own picks from
   content/60-goals.js QUESTS), sent with the account (net.me.quests). On the menu, at the top right under the bar, a round
   button (owner 12-05) - the clipboard in a brass ring, '퀘스트' under it, the day's count, a red count of rewards waiting;
   tapped, the clipboard (the 11-29 pictures: ui/quest-board, quest-clip, quest-paper) with the day's
   and the week's on its paper: each with how far along, its reward, '받기' when done (net.questClaim), and one of the day's
   swapped once a day (net.questSwap). All three of a period: a reward of its own (QUEST_ALL). */
const questDone = x => x.have >= x.need;
// (still called questStrip by its callers: it was a strip of rings until 12-05)
const questStrip = {
  box: null,
  paint(menu) {
    const q = net.on && net.me && net.me.quests;
    if (!menu || !q || st.screen !== 'home') { if (questStrip.box) { questStrip.box.remove(); questStrip.box = null; } return; }
    const done = q.day.list.filter(questDone).length, wait = [...q.day.list, ...q.week.list].filter(x => questDone(x) && !x.took).length;
    const md = el('span', { class: 'md' }, [el('span', { class: 'ct' + (done === 3 ? ' ok' : ''), text: `${done}/3` }), wait ? el('i', { class: 'dot', text: String(wait) }) : null]);
    const box = el('button', { id: 'qBtn', 'aria-label': `퀘스트, 오늘 ${done}개 완료` + (wait ? `, 받을 보상 ${wait}개` : ''), onclick: onTap(() => questSheet.open()) }, [md, el('b', { text: '퀘스트' })]);
    const key = box.outerHTML;
    if (questStrip.box && questStrip.box._key === key && questStrip.box.isConnected) return;
    box._key = key; if (questStrip.box) questStrip.box.replaceWith(box); else app.appendChild(box); questStrip.box = box;
  },
};
const questSheet = {
  box: null,
  open() { questSheet.close(); questSheet.paint(); },
  close() { if (questSheet.box) { questSheet.box.remove(); questSheet.box = null; } },
  paint() {
    const q = net.me && net.me.quests; if (!q) return;
    const coinImg = () => el('img', { src: 'ui/coin.webp', alt: '' });
    const chk = '<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M5 18c4 2 7 6 9 10 5-11 10-18 18-25" fill="none" stroke="#c0392b" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const row = (per, x, swapOk) => {
      const d = questDone(x), bx = el('i', { class: 'bx' }); if (d) bx.innerHTML = chk;
      const rw = x.took ? el('span', { class: 'rw got', text: '받음' }) : d ? el('button', { class: 'take', text: `받기 ${x.coin.toLocaleString()}`, onclick: onTap(() => questSheet.claim(per, x.id)) })
        : el('span', { class: 'rw' }, [coinImg(), document.createTextNode(x.coin.toLocaleString()), x.dia ? el('small', { class: 'dia' }, [document.createTextNode(' +'), el('img', { src: 'ui/dia.webp', alt: '다이아' }), document.createTextNode(String(x.dia))]) : null]);
      const sw = swapOk && !x.have ? el('button', { class: 'swap', 'aria-label': '다른 퀘스트로 바꾸기', onclick: onTap(() => questSheet.swap(x.id)) }) : null;
      if (sw) sw.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M4 9h13l-3-3M20 15H7l3 3"/></svg>';
      return el('div', { class: 'row' + (d ? ' done' : '') }, [bx, el('div', { class: 'tx' }, [el('b', { text: x.say }), d ? null : el('i', { class: 'pb' }, el('i', { style: `width:${(100 * x.have / x.need).toFixed(0)}%` })), d ? null : el('small', { text: `${x.have} / ${x.need}` })]), rw, sw]);
    };
    const all = (per, list, got) => { const a = QUEST_ALL[per], n = list.filter(x => x.took).length;
      return el('div', { class: 'all' + (got ? ' got' : '') }, [el('span', { text: got ? '셋 다 받음' : '셋 다 하면' }), el('span', { class: 'd' }, list.map(x => el('i', { class: x.took ? 'f' : '' }))),
        el('span', { class: 'rw' }, [coinImg(), document.createTextNode('+' + a.coin.toLocaleString()), a.dia ? el('small', { class: 'dia' }, [document.createTextNode(' +'), el('img', { src: 'ui/dia.webp', alt: '다이아' }), document.createTextNode(String(a.dia))]) : null])]); };
    const left = Math.max(0, q.next - Date.now()), hh = Math.floor(left / 3600000), mm = Math.floor(left / 60000) % 60;
    const paper = el('div', { class: 'paper' }, [
      el('span', { class: 'stamp', text: `${q.day.list.filter(questDone).length}/3` }),
      el('h3', null, [document.createTextNode('오늘'), el('small', { text: `${hh}시간 ${mm}분 뒤 바뀜` })]),
      ...q.day.list.map(x => row('day', x, !q.day.swap)), all('day', q.day.list, q.day.all),
      el('div', { class: 'wk' }, [el('h3', null, [document.createTextNode('이번 주'), el('small', { text: '월요일에 바뀜' })]), ...q.week.list.map(x => row('week', x, false)), all('week', q.week.list, q.week.all)]),
      // (what raises a ranked game's pay, said where it is looked for: 경기 보너스 - no chance in it, 12-05 - and the streak)
      el('p', { class: 'odds', text: `랭킹전 경기 보너스: 스트라이크 · 셧아웃 · 압도 · 역전승 · 하이런 · 클러치 · 화려한 샷(나이스 샷 · 쇼타임 · 아티스트), 진 판엔 불운 위로금 · 석패 (이긴 판 최대 +${ECONOMY.BONUS_CAP}%) · 연승 불꽃 ${ECONOMY.STREAK_FROM}연승부터 +${Math.round(ECONOMY.STREAK_STEP * 100)}%씩 최대 +${Math.round(ECONOMY.STREAK_MAX * 100)}%` })]);
    const board = el('div', { class: 'board' }, [el('img', { class: 'clip', src: 'ui/quest-clip.webp', alt: '' }), paper]);
    const box = el('div', { id: 'questSheet', role: 'dialog', 'aria-label': '퀘스트' }, [el('button', { class: 'qx', 'aria-label': '닫기', onclick: onTap(() => questSheet.close()) }), board]);
    box.addEventListener('pointerdown', e => { if (e.target === box) { questSheet.close(); } });
    if (questSheet.box) questSheet.box.replaceWith(box); else document.body.appendChild(box); questSheet.box = box;
  },
  async claim(per, id) {
    const r = await net.questClaim(per, id); if (!r.ok) return toast(r.why);
    SND.good(); coinBurst(r.paid + ((r.all && r.all.coin) || 0)); if (r.all) toast(`셋 다 완료 · +${r.all.coin.toLocaleString()}`, '', 2400);
    questSheet.paint(); if (st.screen === 'home') paintHome();
  },
  async swap(id) { const r = await net.questSwap(id); if (!r.ok) return toast(r.why); questSheet.paint(); if (st.screen === 'home') paintHome(); },
};
// coins flying from where the finger was up to the purse on the top bar (the reward taken)
function coinBurst(n) {
  const to = $('#dkWallet .coin'), r = to ? to.getBoundingClientRect() : { left: innerWidth - 80, top: 20, width: 40, height: 20 };
  for (let i = 0; i < Math.min(14, 4 + Math.round(n / 100)); i++) {
    const c = el('img', { class: 'coin-fly', src: 'ui/coin.webp', alt: '', style: `left:${innerWidth / 2 + (Math.random() - 0.5) * 160}px;top:${innerHeight / 2 + (Math.random() - 0.5) * 120}px` });
    document.body.appendChild(c);
    const dx = r.left + r.width / 2 - parseFloat(c.style.left), dy = r.top + r.height / 2 - parseFloat(c.style.top);
    c.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 60}px) scale(1.1)`, opacity: 1, offset: 0.5 }, { transform: `translate(${dx}px,${dy}px) scale(.5)`, opacity: 0.4 }],
      { duration: 700 + i * 40, delay: i * 35, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }).onfinish = () => c.remove();
  }
}
