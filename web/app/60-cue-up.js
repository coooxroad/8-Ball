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
  const bk = cueBk(q), bc = breakCost(q, lv);
  const pips = el('div', { class: 'up-pips' + (bk ? ' bk' : '') }, [el('span', { text: bk ? '돌파' : '강화' }), ...Array.from({ length: ECONOMY.UP_MAX }, (_, j) => el('i', { class: j < lv ? 'f' : j === lv && k != null ? 'n' : '' })),
    el('small', { text: bk ? '돌파 완료' : k == null ? (bc != null ? '+5 완료 · 돌파 가능' : '+5 완료') : nextGift })]);
  // 큐 돌파 (owner 12-05): at +5, what it brings - the rarity a step up, the OVR after its two points - and that it ends there
  let brk = null;
  if (!bk && bc != null) {
    const r0 = q.rarity || 0, ob = ovrOf(upStat(q, up, true));
    brk = el('div', { class: 'up-brk' }, [el('b', { text: '돌파' }),
      el('div', { class: 'br-r' }, [el('span', { class: 'rar r' + r0, text: rarName(r0) }), el('i', { text: '→' }), el('span', { class: 'rar ' + rcls(r0 + 1), text: rarName(r0 + 1) })]),
      el('div', { class: 'br-o' }, [el('span', { text: 'OVR' }), el('s', { text: String(o0) }), el('i', { text: '→' }), el('b', { text: String(ob) })]),
      el('small', { text: '돌파하면 더 이상 강화할 수 없어요 · 나중에 특성이 붙어요' })]);
  }
  return el('div', { class: 'up-box' }, [ovr, ...rows, pips, brk]);
}
// the slate's foot: '강화 +n · price' over 장착 (null for a cue not owned, nor at its top: 장착 alone as ever)
function cueUpActs(q, wear) {
  const up = cueUp(q), lv = up[0] + up[1] + up[2], cost = upNext(q, lv) == null ? null : upCost(q.rarity || 0, lv);
  const bc = cost == null && !cueBk(q) ? breakCost(q, lv) : null;
  if (bc != null && net.on) {
    const go = el('button', { class: 'up-go brk ' + rcls((q.rarity || 0) + 1) + ((prefs.wallet && prefs.wallet.dia || 0) < bc ? ' short' : ''), onclick: onTap(() => cueBreakGo(q, bc)) }, [el('b', { text: '돌파' }), el('span', { class: 'up-cost dia' }, [el('i'), document.createTextNode(bc.toLocaleString('ko-KR'))])]);
    return dkActs(go, wear);
  }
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
// 큐 돌파: paid in diamonds, once; the moment as the step's - its stamp '돌파', the rarity turning, the OVR rolling up
async function cueBreakGo(q, cost) {
  if ((prefs.wallet && prefs.wallet.dia || 0) < cost) { SND.nope(); walletShort('dia'); return toast('보석 부족', 'foul', 1600); }
  const ovr0 = cueOVR(q), r = await net.breakthrough(q.id);
  if (!r.ok) return toast(r.why === 'not enough' ? '보석 부족' : r.why, 'foul', 1800);
  const r0 = q.rarity || 0;
  fx3d.breakthrough(q, r0, r0 + 1, ovr0, cueOVR(q));
  paintHome();
}
