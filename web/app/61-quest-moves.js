/* 퀘스트 on the result (owner 12-06: '퀘스트 진행도를 결과 화면에'): what the game just moved. The quests as they stood when
   the game began (questMoves.take, from match.start) against what the account says once the game is counted (asked again a
   few times - the vault's word comes a moment after the room's); each moved one a row in the panel above the keys, its bar
   filled from where it was to where it is, a tick and a chime when it is done ('받기' waits on the clipboard). */
const questMoves = {
  was: null,
  snap() { const q = net.me && net.me.quests; if (!q) return null; const m = {}; for (const per of ['day', 'week']) for (const x of q[per].list) m[per + ':' + x.id] = x.have; return m; },
  take() { questMoves.was = questMoves.snap(); },
  // the result shown: paint now and again as the account catches up
  watch() { [0, 1500, 4000, 8000].forEach(ms => setTimeout(() => { if (st.screen === 'result') (ms ? net.flush() : Promise.resolve()).then(() => questMoves.paint()); }, ms)); },
  paint() {
    caseFx.row();
    const q = net.me && net.me.quests, was = questMoves.was, side = $('.r-side'), keys = side && side.querySelector('.r-btns');
    let box = $('#rQuest'); if (!q || !was || !keys) { if (box) box.hidden = true; return; }
    const moved = [];
    for (const per of ['day', 'week']) for (const x of q[per].list) { const k = per + ':' + x.id, a = was[k]; if (a != null && x.have > a) moved.push([per, x, a]); }
    if (!moved.length) { if (box) box.hidden = true; return; }
    if (!box) { box = el('div', { id: 'rQuest' }); keys.before(box); }
    box.hidden = false;
    const key = moved.map(([p, x]) => p + x.id + ':' + x.have).join(',');
    if (box._key === key) return; const shown = new Set((box._key || '').split(',')); box._key = key; box.textContent = '';
    box.append(el('div', { class: 'qh' }, [el('b', { text: '퀘스트' }), el('small', { text: '이번 경기로' })]));
    moved.slice(0, 3).forEach(([per, x, a], i) => {
      const done = x.have >= x.need, fresh = !shown.has(per + x.id + ':' + x.have);
      const bar = el('i', { class: 'f', style: `width:${(100 * a / x.need).toFixed(0)}%` });
      const row = el('div', { class: 'qr' + (done ? ' done' : '') }, [el('span', { class: 'tg', text: per === 'day' ? '오늘' : '주간' }), el('b', { text: x.say }),
        el('i', { class: 'pb' }, bar), el('span', { class: 'ct', text: done ? '완료' : `${x.have}/${x.need}` })]);
      box.append(row);
      // (filled from where it was, one after another; a finished one ticked, chimed and lit)
      setTimeout(() => { bar.style.width = `${(100 * Math.min(1, x.have / x.need)).toFixed(0)}%`; if (fresh) { SND.count(x.have / x.need); if (done) setTimeout(() => { row.classList.add('pop'); SND.line(4); buzz(12, 90); }, 450); } }, 250 + i * 380);
    });
    if (moved.some(([, x]) => x.have >= x.need && !x.took)) box.append(el('button', { class: 'qtake', text: '받으러 가기', onclick: onTap(() => questSheet.open()) }));
  },
};
