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
  cueBreakFx(q, r0, r0 + 1, ovr0, cueOVR(q));
  paintHome();
}
/* 돌파's own moment (owner 12-06: '돌파는 연출 더 다르게'): not the forge's strike but the card itself breaking open.
   0-1.1 s the cue's card in its old rarity's frame, trembling harder, cracks running across it one after another with the
   new rarity's light leaking through, a breath rising; 1.1 s it shatters - its pieces flung out spinning, a flash, a ring of
   the new colour racing out, a pillar of light behind - and the card is there again in its new frame, bounced in; the
   rarity tag on it flips over to its new name; then 'old → new' and the OVR rolling up under it. 시크릿 (궁극's): the new
   card black and white, glitching. A tap: straight to the end (quiet); again: closed. */
function cueBreakFx(q, from, to, o0, o1) {
  const sec = to >= 6;
  const face = (r, cls) => el('div', { class: 'cb-card ' + rcls(r) + ' ' + cls }, [el('i', { class: 'cb-bg' }), el('img', { class: 'cb-cue', src: `ui/cue-${q.id}.webp`, alt: '' }),
    el('span', { class: 'cb-tag rar ' + rcls(r), text: rarName(r) }), el('b', { class: 'cb-nm', text: q.name })]);
  const old = face(from, 'old'), neu = face(to, 'new' + (sec ? ' sec' : ''));
  // the cracks: jagged lines out from near the middle, drawn in turn
  const W = 240, H = 360, cracks = [];
  for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2 + Math.random() * 0.5; let x = W / 2 + (Math.random() - 0.5) * 30, y = H * 0.45 + (Math.random() - 0.5) * 40, d = `M${x.toFixed(0)},${y.toFixed(0)}`;
    for (let j = 0; j < 5; j++) { const b = a + (Math.random() - 0.5) * 0.9, l = 22 + Math.random() * 30; x += Math.cos(b) * l; y += Math.sin(b) * l; d += ` L${x.toFixed(0)},${y.toFixed(0)}`; } cracks.push(d); }
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'cb-cracks');
  svg.innerHTML = cracks.map((d, k) => `<path d="${d}" pathLength="1" style="animation-delay:${k < 3 ? 0.3 + k * 0.03 : k < 5 ? 0.6 + (k - 3) * 0.03 : 0.85 + (k - 5) * 0.03}s"/>`).join('');
  old.appendChild(svg);
  // the pieces: the old card cut on a jittered 3 x 4 grid, each a copy clipped to its piece
  const P = [], gx = 3, gy = 4, pt = (i, j) => [i === 0 || i === gx ? i / gx * 100 : (i + (Math.random() - 0.5) * 0.5) / gx * 100, j === 0 || j === gy ? j / gy * 100 : (j + (Math.random() - 0.5) * 0.5) / gy * 100];
  const G = []; for (let j = 0; j <= gy; j++) { G.push([]); for (let i = 0; i <= gx; i++) G[j].push(pt(i, j)); }
  const shards = el('div', { class: 'cb-shards' });
  for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) { const c = [G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i]], cx = c.reduce((a, p) => a + p[0], 0) / 4, cy = c.reduce((a, p) => a + p[1], 0) / 4;
    const sh = face(from, 'shard'); sh.style.clipPath = `polygon(${c.map(p => p[0].toFixed(1) + '% ' + p[1].toFixed(1) + '%').join(',')})`; sh.dataset.dx = (cx - 50) * (5 + Math.random() * 4); sh.dataset.dy = (cy - 50) * (4 + Math.random() * 4) - 60; shards.appendChild(sh); P.push(sh); }
  const ov = el('b', { text: String(o0) });
  const box = el('div', { id: 'cueBreak', class: 'charge ' + rcls(to), role: 'dialog', 'aria-label': '돌파' }, [el('i', { class: 'cb-rays' }), el('i', { class: 'cb-pillar' }), el('i', { class: 'cb-ring' }),
    el('div', { class: 'cb-stage' }, [neu, old, shards]), el('i', { class: 'cb-flash' }),
    el('div', { class: 'cb-chg' }, [el('span', { class: 'rar ' + rcls(from), text: rarName(from) }), el('i', { text: '→' }), el('span', { class: 'rar big ' + rcls(to), text: rarName(to) }), el('span', { class: 'cb-sep' }), el('span', { class: 'cb-k', text: 'OVR' }), el('s', { text: String(o0) }), el('i', { text: '→' }), ov]),
    el('div', { class: 'cb-eng', text: sec ? '시크릿 — 이 큐의 강화는 여기까지' : `${rarName(to)} 등급이 되었어요 — 이 큐의 강화는 여기까지` }), el('small', { class: 'cb-tap', text: '탭하면 닫혀요' })]);
  const timers = [], later = (ms, f) => timers.push(setTimeout(f, ms));
  let hit = false;
  const roll = quiet => { if (quiet) { ov.textContent = o1; return; } const t0 = performance.now(); let last = o0;
    const f = () => { if (!box.isConnected) return; const p = Math.min(1, (performance.now() - t0) / 500), v = Math.round(o0 + (o1 - o0) * (1 - Math.pow(1 - p, 3))); if (v !== last) { last = v; ov.textContent = v; SND.count(p); }
      if (p < 1) requestAnimationFrame(f); else ov.animate([{ transform: 'scale(1.6)', color: '#fff' }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,1.5,.4,1)' }); }; requestAnimationFrame(f); };
  const shatter = quiet => {
    if (hit) return; hit = true; timers.forEach(clearTimeout); timers.length = 0;
    box.classList.remove('charge'); box.classList.add('hit', ...(quiet ? ['quiet'] : []));
    if (!quiet) {
      SND.shatter(); buzz(60, 255);
      P.forEach(sh => sh.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${sh.dataset.dx}px,${sh.dataset.dy}px) rotate(${(Math.random() - 0.5) * 220}deg) scale(.7)`, opacity: 0 }], { duration: 700 + Math.random() * 300, easing: 'cubic-bezier(.15,.7,.3,1)', fill: 'forwards' }));
      neu.animate([{ transform: 'scale(1.3)', filter: 'brightness(3)' }, { transform: 'scale(.95)', filter: 'brightness(1.2)', offset: 0.55 }, { transform: 'none', filter: 'none' }], { duration: 620, easing: 'cubic-bezier(.2,1.3,.4,1)' });
      box.animate([{ transform: 'none' }, { transform: 'translate(14px,-8px)' }, { transform: 'translate(-10px,7px)' }, { transform: 'translate(5px,-3px)' }, { transform: 'none' }], { duration: 400, easing: 'ease-out' });
      later(380, () => SND.line(4)); later(700, () => roll(false));
    } else roll(true);
    timers.push(setTimeout(end, quiet ? 2600 : 4400));
  };
  const end = () => { if (!box.isConnected) return; timers.forEach(clearTimeout); box.classList.add('out'); setTimeout(() => box.remove(), 300); };
  box.addEventListener('pointerdown', e => { e.preventDefault(); if (!hit) shatter(true); else end(); });
  document.body.appendChild(box);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return shatter(true);
  SND.rise(1.1); [300, 600, 850].forEach((ms, k) => later(ms, () => { SND.crack(k); buzz(8 + k * 6, 80 + k * 50); }));
  later(1100, () => shatter(false));
}
/* the moment it is done (12-05 - owner: '강화 연출도 이참에 고치고'): a charge, the strike, then what it gave.
   0-.9 s the cue slides in dim, trembling harder, light running along the whole of it faster and faster, a breath rising
   (SND.rise) - no one point lit (owner 12-05: '큐대 끝에 포인트 주는 게 별로'); .9 s the strike - the whole cue flashes,
   a burst behind its middle, sparks out along it, metal rung (SND.ring), a buzz, the slate shaken, '+n' slammed on; then the stat's number
   rolling from the old to the new and the OVR after it, each bounced as it lands. A tap in the charge goes straight to
   the strike's end (quiet); a tap after it closes. */
function cueForge(q, lv, chg, o0, o1, brk) {
  const [k, a, b] = chg || ['', 0, 0];
  const sparks = el('div', { class: 'cf-sparks' }); for (let i = 0; i < 40; i++) { const s = el('i'), ang = Math.random() * Math.PI * 2, d = 80 + Math.random() * 320; s.style.cssText = `--x:${Math.cos(ang) * d}px;--y:${Math.sin(ang) * d * 0.5}px;--r:${(ang * 180 / Math.PI + 90).toFixed(0)}deg;--d:${(Math.random() * 0.08).toFixed(2)}s;height:${8 + Math.random() * 16}px`; sparks.appendChild(s); }
  const sv = el('b', { text: a + '%' }), ov = el('b', { text: String(o0) });
  const box = el('div', { id: 'cueForge', class: 'charge' + (brk ? ' brk r' + brk.to : ''), role: 'dialog', 'aria-label': brk ? '돌파' : `강화 +${lv}` }, [el('i', { class: 'cf-rays' }),
    el('i', { class: 'cf-burst' }),
    el('div', { class: 'cf-cue' }, [el('img', { src: `ui/cue-${q.id}.webp`, alt: '' }), el('i', { class: 'cf-shine', style: `--m:url(ui/cue-${q.id}.webp)` })]), el('div', { class: 'cf-core' }, sparks),
    el('i', { class: 'cf-flash' }), el('div', { class: 'cf-st', text: brk ? '돌파' : '+' + lv }), el('div', { class: 'cf-nm', text: q.name }),
    brk ? el('div', { class: 'cf-chg' }, [el('s', { class: 'rar r' + brk.from, text: rarName(brk.from) }), el('i', { text: '→' }), el('b', { class: 'rar r' + brk.to, text: rarName(brk.to) }), el('span', { class: 'cf-sep' }), el('span', { class: 'cf-k', text: 'OVR' }), ov]) :
    el('div', { class: 'cf-chg' }, [el('span', { class: 'cf-k', text: k }), el('s', { text: a + '%' }), el('i', { text: '→' }), sv, el('span', { class: 'cf-sep' }), el('span', { class: 'cf-k', text: 'OVR' }), ov]),
    brk ? el('div', { class: 'cf-eng', text: `${rarName(brk.to)} 등급이 되었어요 — 이 큐의 강화는 여기까지` }) : lv === 3 || lv === 5 ? el('div', { class: 'cf-eng', text: lv === 5 ? '+5 — 은은한 빛이 깃들었어요' : '+3 각인이 새겨졌어요 — 상대 소개에도 보여요' }) : null, el('small', { class: 'cf-tap', text: '탭하면 닫혀요' })]);
  const timers = [], later = (ms, f) => timers.push(setTimeout(f, ms));
  const roll = (node, from, to, ms, fmt, quiet) => {
    if (from === to || quiet) { node.textContent = fmt(to); return node.animate([{ transform: 'scale(1.5)' }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,1.5,.4,1)' }); }
    const t0 = performance.now(); let last = from;
    const f = () => { if (!box.isConnected) return; const p = Math.min(1, (performance.now() - t0) / ms), v = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
      if (v !== last) { last = v; node.textContent = fmt(v); SND.count(p); }
      if (p < 1) requestAnimationFrame(f); else node.animate([{ transform: 'scale(1.5)', color: '#fff' }, { transform: 'scale(.95)', offset: 0.6 }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,1.5,.4,1)' }); };
    requestAnimationFrame(f);
  };
  let hit = false;
  const strike = quiet => {
    if (hit) return; hit = true; timers.forEach(clearTimeout); timers.length = 0;
    box.classList.remove('charge'); box.classList.add('hit', ...(quiet ? ['quiet'] : []));
    if (!quiet) { SND.ring(); buzz(40, 255); box.animate([{ transform: 'none' }, { transform: 'translate(10px,-6px)' }, { transform: 'translate(-8px,5px)' }, { transform: 'translate(4px,-2px)' }, { transform: 'none' }], { duration: 340, easing: 'ease-out' }); }
    const go = () => { if (!brk) roll(sv, a, b, 520, v => v + '%', quiet); setTimeout(() => roll(ov, o0, o1, 420, String, quiet), quiet || brk ? 0 : 420); };
    if (quiet) go(); else later(520, go);
    timers.push(setTimeout(end, quiet ? 2600 : 3800));
  };
  const end = () => { if (!box.isConnected) return; timers.forEach(clearTimeout); box.classList.add('out'); setTimeout(() => box.remove(), 300); };
  box.addEventListener('pointerdown', e => { e.preventDefault(); if (!hit) strike(true); else end(); });
  document.body.appendChild(box);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return strike(true);
  SND.rise(0.9); later(900, () => strike(false));
}
