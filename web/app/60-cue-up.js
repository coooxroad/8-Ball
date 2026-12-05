/* ================= 큐 강화 (owner 12-04; 12-05 - claude/cue-highlights-and-gear-plan.md 2-1) =================
   An owned cue opened in 내 장비 (35-desk-shelves.js shelfCard), all on its slate - no place of its own, nothing to pick
   (owner 12-05: 'the stats are set; beside it, as Brawl Stars, the OVR and each stat's change'): the OVR now → after the
   next step, its three stats as bars on one grid (the bars start and end together - owner 12-05: 'align the graphs'), the
   one the step raises lit with its → value; the steps done (◆◆◇◇◇) and what the next brings (+3 an engraved name, +5 a
   glow). The key '강화 +n · price' over 장착 (cueUpActs; the server takes it: net.upgrade - its stat economy.js upAt).
   Done: the cue comes up big, sparks, '+n' stamped, the stat's change. Never fails. */
function cueUpBlock(q, S) {
  const up = cueUp(q), lv = up[0] + up[1] + up[2], k = upNext(q, lv), cost = k == null ? null : upCost(q.rarity || 0, lv);
  const after = k == null ? null : upStat(q, upAt(q, lv + 1)), now = cueStat(q), base = upStat(q, [0, 0, 0]);
  const ovrOf = s => Math.round(70 + 1.25 * ((s.power || 0) + (s.spin || 0) + (s.guide || 0))), o0 = ovrOf(now), o1 = after ? ovrOf(after) : o0;
  const ovr = el('div', { class: 'up-ovr' }, [el('span', { text: 'OVR' }), ...(after ? [el('s', { text: String(o0) }), el('i', { text: '→' }), el('b', { text: String(o1) }), el('em', { text: `+${o1 - o0}` })] : [el('b', { text: String(o0) }), el('small', { text: '최고 단계' })]),
    el('small', { class: 'vs', text: S.ovrD ? `장착한 것과 ${S.ovrD}` : '' })]);
  // the bars on one scale and one grid: blue the cue's own, gold the steps taken, green (blinking) the next one
  const lo = 100 - STAT_MAX, hi = 100 + STAT_MAX, at = v => Math.max(0, Math.min(1, (v - lo) / (hi - lo))) * 100;
  const rows = UP_STATS.map((f, j) => {
    const b = 100 + (base[f] || 0), v = 100 + (now[f] || 0), w = after ? 100 + (after[f] || 0) : v, on = k === j && w > v;
    return el('div', { class: 'up-r' + (on ? ' on' : '') }, [el('span', { class: 'k', text: ['최대 파워', '회전', '조준선'][j] }),
      el('i', { class: 'bar' }, [el('i', { class: 'cur', style: `width:${at(b).toFixed(1)}%` }), v > b ? el('i', { class: 'lv', style: `left:${at(b).toFixed(1)}%;width:${(at(v) - at(b)).toFixed(1)}%` }) : null,
        on ? el('i', { class: 'nx', style: `left:${at(v).toFixed(1)}%;width:${(at(w) - at(v)).toFixed(1)}%` }) : null]),
      el('b', { text: v + '%' }), el('em', { text: on ? `→ ${w}%` : up[j] ? `+${up[j]}` : '' })]);
  });
  const nextGift = lv + 1 === 3 ? '+3 이름 각인' : lv + 1 === 5 ? '+5 은은한 빛' : lv < 3 ? '+3에 이름 각인' : lv < 5 ? '+5에 은은한 빛' : '';
  const pips = el('div', { class: 'up-pips' }, [el('span', { text: '강화' }), ...Array.from({ length: ECONOMY.UP_MAX }, (_, j) => el('i', { class: j < lv ? 'f' : j === lv && k != null ? 'n' : '' })),
    el('small', { text: k == null ? '+5 완료' : nextGift })]);
  return el('div', { class: 'up-box' }, [ovr, ...rows, pips]);
}
// the slate's foot: '강화 +n · price' over 장착 (null for a cue not owned, nor at its top: 장착 alone as ever)
function cueUpActs(q, wear) {
  const up = cueUp(q), lv = up[0] + up[1] + up[2], cost = upNext(q, lv) == null ? null : upCost(q.rarity || 0, lv);
  if (cost == null || !net.on) return null;
  const go = el('button', { class: 'up-go' + ((prefs.wallet && prefs.wallet.coin || 0) < cost ? ' short' : ''), onclick: onTap(() => cueUpGo(q, cost)) }, [el('b', { text: `강화 +${lv + 1}` }), el('span', { class: 'up-cost' }, [el('i'), document.createTextNode(cost.toLocaleString('ko-KR'))])]);
  return dkActs(go, wear);
}
async function cueUpGo(q, cost) {
  if ((prefs.wallet && prefs.wallet.coin || 0) < cost) { SND.nope(); walletShort('coin'); return toast('코인 부족', 'foul', 1600); }
  const before = cueStat(q), ovr0 = cueOVR(q), r = await net.upgrade(q.id);
  if (!r.ok) return toast(r.why, 'foul', 1800);
  const after = cueStat(q), lv = r.up.reduce((a, b) => a + b, 0), f = UP_STATS.find(x => after[x] !== before[x]) || UP_STATS[0], k = UP_STATS.indexOf(f);
  cueForge(q, lv, [['최대 파워', '회전', '조준선'][k], 100 + before[f], 100 + after[f]], ovr0, cueOVR(q));
  paintHome();
}
// the moment it is done: over everything a moment, a tap ends it
function cueForge(q, lv, [k, a, b], o0, o1) {
  const sparks = el('div', { class: 'cf-sparks' }); for (let i = 0; i < 36; i++) { const s = el('i'), ang = Math.random() * Math.PI * 2, d = 40 + Math.random() * 240; s.style.cssText = `--x:${Math.cos(ang) * d}px;--y:${Math.sin(ang) * d}px;--r:${ang * 57.3 + 90}deg;--d:${(Math.random() * 0.3).toFixed(2)}s;height:${10 + Math.random() * 24}px`; sparks.appendChild(s); }
  const box = el('div', { id: 'cueForge', role: 'dialog', 'aria-label': `강화 +${lv}` }, [el('i', { class: 'cf-rays' }), el('div', { class: 'cf-cue' }, [el('img', { src: `ui/cue-${q.id}.webp`, alt: '' }), el('i', { class: 'cf-tip' }, [el('i', { class: 'cf-burst' }), sparks])]),
    el('div', { class: 'cf-st', text: '+' + lv }), el('div', { class: 'cf-nm', text: q.name }),
    el('div', { class: 'cf-chg' }, [document.createTextNode(k + ' '), el('s', { text: a + '%' }), document.createTextNode(' → '), el('b', { text: b + '%' }), document.createTextNode(' · OVR '), el('b', { text: String(o1) })]),
    lv === 3 || lv === 5 ? el('div', { class: 'cf-eng', text: lv === 5 ? '+5 — 은은한 빛이 깃들었어요' : '+3 각인이 새겨졌어요 — 상대 소개에도 보여요' }) : null, el('small', { class: 'cf-tap', text: '탭하면 넘어가요' })]);
  const end = () => { if (!box.isConnected) return; box.classList.add('out'); setTimeout(() => box.remove(), 300); };
  box.addEventListener('pointerdown', end); document.body.appendChild(box); SND.good(); setTimeout(() => SND.good(), 350); setTimeout(end, 3600);
}
