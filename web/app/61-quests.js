/* ================= 퀘스트: the strip on the menu and the clipboard (owner 11-29 · 12-04 - claude/cue-economy-v5-update-plan.md G) =================
   The day's three and the week's three are the server's (server/src/core.js questsOf - each account its own picks from
   content/60-goals.js QUESTS), sent with the account (net.me.quests). On the menu, under the top bar, a strip says what
   is left - the day's three as rings, the week's count, the 도전과제 nearest done, the time till new ones - with a red dot
   when a reward waits; tapped, the clipboard (the 11-29 pictures: ui/quest-board, quest-clip, quest-paper) with the day's
   and the week's on its paper: each with how far along, its reward, '받기' when done (net.questClaim), and one of the day's
   swapped once a day (net.questSwap). All three of a period: a reward of its own (QUEST_ALL). */
const RING = (p, c) => `<svg class="rg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="3.5"/><circle cx="12" cy="12" r="9" fill="none" stroke="${c}" stroke-width="3.5" stroke-linecap="round" pathLength="100" stroke-dasharray="${Math.max(0.01, p * 100).toFixed(1)} 100" transform="rotate(-90 12 12)"/></svg>`;
const questDone = x => x.have >= x.need;
const questWaits = q => !!q && [...q.day.list, ...q.week.list].some(x => questDone(x) && !x.took);
const questStrip = {
  box: null,
  paint(menu) {
    const q = net.on && net.me && net.me.quests;
    if (!menu || !q || st.screen !== 'home') { if (questStrip.box) { questStrip.box.remove(); questStrip.box = null; } return; }
    const day = q.day.list, done = day.filter(questDone).length, wk = q.week.list.filter(questDone).length;
    // the 도전과제 nearest done, not yet had
    const near = ACHIEVEMENTS.filter(a => !(net.me.ach || {})[a.title]).map(a => ({ a, p: Math.min(1, ((net.me.counts || {})[a.n] || 0) / a.need) })).sort((x, y) => y.p - x.p)[0];
    const left = Math.max(0, q.next - Date.now()), hh = Math.floor(left / 3600000), mm = Math.floor(left / 60000) % 60;
    const it = (kids, cls) => el('div', { class: 'qs-it' + (cls ? ' ' + cls : '') }, kids);
    const rings = el('span', { class: 'qs-rings' }); rings.innerHTML = day.map(x => RING(x.have / x.need, questDone(x) ? '#3fbf74' : '#f2a433')).join('');
    const kids = [it([rings, el('span', { text: `오늘 ${done}/3` }), questWaits(q) ? el('i', { class: 'dot' }) : null]), it([el('span', { text: '주간' }), el('small', { text: `${wk}/3` })], 'wk')];
    if (near && near.p > 0) kids.push(it([titleTag(near.a.title), el('i', { class: 'pbar' }, el('i', { style: `width:${(near.p * 100).toFixed(0)}%` })), el('small', { text: `${Math.min(near.a.need, (net.me.counts || {})[near.a.n] || 0)}/${near.a.need}` })], 'near'));
    kids.push(it([el('small', { text: `새 퀘스트 ${hh}:${String(mm).padStart(2, '0')}` })], 'tm'));
    const box = el('button', { id: 'qStrip', 'aria-label': `퀘스트, 오늘 ${done}개 완료`, onclick: onTap(() => questSheet.open()) }, kids);
    const key = box.outerHTML;
    if (questStrip.box && questStrip.box._key === key + (app.classList.contains('portrait') || !$('#deskBar .sp')) && questStrip.box.isConnected) return;
    // (lying down it sits in the top bar's gap, between the tabs and the account - owner 12-05; upright under the bar)
    const host = app.classList.contains('portrait') ? app : ($('#deskBar .sp') || app);
    box._key = key + (host === app); if (questStrip.box && questStrip.box.parentNode === host) questStrip.box.replaceWith(box); else { if (questStrip.box) questStrip.box.remove(); host.appendChild(box); } questStrip.box = box;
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
      // (경제 v5's chances, said where they are looked for: the jackpot's - 확률 공개 - and the streak's)
      el('p', { class: 'odds', text: `랭킹전에서 이기면 대박 ${ECONOMY.JACKPOT.map(([m, p]) => `×${m} ${+(p * 100).toFixed(1)}%`).join(' · ')} · 연승 불꽃 ${ECONOMY.STREAK_FROM}연승부터 +${ECONOMY.STREAK_STEP * 100}%씩 최대 +${ECONOMY.STREAK_MAX * 100}%` })]);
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
