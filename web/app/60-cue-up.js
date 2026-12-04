/* ================= 큐 강화 (owner 12-04 - claude/cue-economy-v5-update-plan.md E; 시안 2) =================
   An owned cue opened in 내 장비 (35-desk-shelves.js shelfCard): under OVR the steps done (◆◆◇◇◇, +n / +5) and its three
   stats, each with a '+' to pick where the next point goes (a stat at its cap: none); the key '강화 +n · price' (economy.js
   upCost - the server takes it: net.upgrade) and '다시 나누기' (the points put elsewhere: net.regroup). Done: the cue comes
   up big over the desk, sparks from its tip, '+n' stamped, the stat's change - and at +3 its name is engraved, at +5 it
   glows (the tray's card wears '+n'). Never fails (owner 12-04). */
const cueUpSel = { id: null, k: null };
function cueUpBlock(q, S) {
  const up = cueUp(q), lv = up[0] + up[1] + up[2], cost = upCost(q.rarity || 0, lv), pick = cueUpSel.id === q.id ? cueUpSel.k : null;
  const pips = el('div', { class: 'up-pips' }, [el('span', { text: '강화' }), ...Array.from({ length: ECONOMY.UP_MAX }, (_, j) => el('i', { class: j < lv ? 'f' : j === lv && cost != null ? 'n' : '' })), el('small', { text: `+${lv} / +${ECONOMY.UP_MAX}` })]);
  const rows = S.rows.map((r, k) => {
    const room = cost != null && upRoom(q, up, k), on = pick === k;
    const at = v => clamp01((v - r.lo) / (r.hi - r.lo)), pct = x => (x * 100).toFixed(1) + '%';
    const bar = el('i', { class: 'bar' }, [el('i', { class: 'cur', style: `width:${pct(at(r.b))}` }), up[k] ? el('i', { class: 'lv', style: `left:${pct(at(r.b))};width:${pct(at(r.v) - at(r.b))}` }) : null,
      on ? el('i', { class: 'gh', style: `left:${pct(at(r.v))};width:${pct(at(r.v + 1) - at(r.v))}` }) : null]);
    return el('div', { class: 'dk-stat up-row' + (on ? ' pick' : '') }, [el('span', { class: 'k', text: r.k }), bar, el('b', { text: r.t }), el('em', { class: up[k] ? 'up' : '', text: up[k] ? `+${up[k]}` : '' }),
      el('button', { class: 'up-plus', disabled: room ? null : '', 'aria-label': `${r.k}에 강화`, text: '+', onclick: onTap(() => { cueUpSel.id = q.id; cueUpSel.k = k; paintHome(); }) })]);
  });
  // (the key itself takes the slate's foot while a stat is picked - cueUpActs; here the top step, and 다시 나누기)
  return el('div', { class: 'up-box' }, [pips, ...rows, el('div', { class: 'up-keys' }, [cost == null ? el('div', { class: 'up-max', text: '최고 단계 +5' }) : null,
    lv ? el('button', { class: 'up-redo', text: `다시 나누기 · ${ECONOMY.UP_REDO}`, onclick: onTap(() => cueRegroup(q)) }) : null]),
    el('small', { class: 'up-note', text: pick == null && cost != null ? '+ 를 눌러 오를 칸을 골라요. 실패는 없어요.' : cost == null ? '' : `한 칸 최대 ${100 + STAT_MAX}%` })]);
}
// the slate's foot while a stat is picked: '강화 +n · price' and 취소 (null: no stat picked - 장착 as ever)
function cueUpActs(q) {
  if (cueUpSel.id !== q.id || cueUpSel.k == null) return null;
  const up = cueUp(q), lv = up[0] + up[1] + up[2], cost = upCost(q.rarity || 0, lv); if (cost == null) return null;
  const k = cueUpSel.k, go = el('button', { class: 'up-go' + ((prefs.wallet && prefs.wallet.coin || 0) < cost ? ' short' : ''), onclick: onTap(() => cueUpGo(q, k, cost)) }, [el('b', { text: `강화 +${lv + 1}` }), el('span', { class: 'up-cost' }, [el('i'), document.createTextNode(cost.toLocaleString('ko-KR'))])]);
  return dkActs(go, dkSec('취소', () => { cueUpSel.k = null; paintHome(); }));
}
async function cueUpGo(q, k, cost) {
  if ((prefs.wallet && prefs.wallet.coin || 0) < cost) { SND.nope(); walletShort('coin'); return toast('코인 부족', 'foul', 1600); }
  const before = cueStat(q), ovr0 = cueOVR(q), r = await net.upgrade(q.id, k);
  if (!r.ok) return toast(r.why, 'foul', 1800);
  cueUpSel.k = null; const after = cueStat(q), f = UP_STATS[k], lv = r.up.reduce((a, b) => a + b, 0);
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
// the points put elsewhere: three steppers that add up to what there is, then the price
function cueRegroup(q) {
  const up = cueUp(q).slice(), n = up[0] + up[1] + up[2], names = ['최대 파워', '회전', '조준선'];
  const paint = () => {
    const ok = up[0] + up[1] + up[2] === n && UP_STATS.every((s, j) => upStat(q, up)[s] - upStat(q, [0, 0, 0])[s] === up[j]);
    openSheet('다시 나누기', [el('p', { class: 'note', text: `강화 ${n}칸을 다시 나눠요 · ${ECONOMY.UP_REDO.toLocaleString('ko-KR')} 코인` }),
      ...names.map((t, j) => el('div', { class: 'up-step' }, [el('span', { text: t }), el('button', { class: 'btn', text: '−', disabled: up[j] ? null : '', onclick: onTap(() => { up[j]--; paint(); }) }), el('b', { text: String(up[j]) }),
        el('button', { class: 'btn', text: '+', disabled: up[0] + up[1] + up[2] < n ? null : '', onclick: onTap(() => { up[j]++; paint(); }) })])),
      el('button', { class: 'btn cta', text: '바꾸기', disabled: ok ? null : '', onclick: onTap(async () => { const r = await net.regroup(q.id, up); closeSheet(); toast(r.ok ? '다시 나눴어요' : r.why, r.ok ? 'good' : 'foul', 1600); paintHome(); }) }),
      el('button', { class: 'btn', text: '취소', onclick: onTap(() => closeSheet()) })]);
  };
  paint();
}
