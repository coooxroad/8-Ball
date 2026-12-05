/* 내 장비 and 상점: shelves of cards. The rail picks the kind (큐 · 공 · 테이블 · 트레일 · 장갑); the felt tray shows its
   cards, each with the thing in it; tapping a card opens it in the tray - large, or tried on the live table - with an X
   at the top left back to the cards, and the slate says what it is and wears it (상점: buys it, once the shop opens).
   Opening a card only tries it on (the scene shows it); X or another place puts back what is worn. */
let shelfOpen = null;                                                 // the card opened in the tray, or null for all the cards
const hx6 = h => '#' + h.toString(16).padStart(6, '0');
// a set of balls in its case, a ball in each cup (cup centres 23.6, 50 and 76.4% down): carom white, yellow, red; else
// the cue ball, the 1 and the 3
function ballCase(k) {
  const c = isCarom(), ids = c ? [0, 1, 2] : [0, 1, 11], kind = c ? 'carom' : 'pool';
  return el('i', { class: 'bcase' }, [el('img', { class: 'box', src: 'ui/ball-case.webp', alt: '' }),
    ...ids.map((n, j) => ballPic(k.id, kind, n, { class: 'b', style: `top:${[23.6, 50, 76.4][j]}%` }))]);
}
/* A trail's card: the way a ball went up the card, drawn as that trail draws it (a trail with a kind; scene/56-fx.js) - or, for a plain one, a streak of its colour. Each drawn once. */
const trailPics = {};
function trailPic(kind, wide) {
  const key = kind + (wide ? ':w' : ''); if (trailPics[key]) return trailPics[key];
  // drawn upright, the ball coming down to the bottom; wide: the same turned so it comes in from the left to the right
  const W = 160, H = 260, c = document.createElement('canvas'); c.width = wide ? H : W; c.height = wide ? W : H; const g = c.getContext('2d');
  if (wide) g.setTransform(0, -1, 1, 0, 0, W);
  let sd = 5; const r = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  const P = [[60, 4], [128, 96], [34, 186], [80, 256]];                         // down the card, off a cushion and back
  const along = (f, step) => { for (let i = 0; i < P.length - 1; i++) { const [x0, y0] = P[i], [x1, y1] = P[i + 1], L = Math.hypot(x1 - x0, y1 - y0); for (let d = 0; d < L; d += step) f(x0 + (x1 - x0) * d / L, y0 + (y1 - y0) * d / L, d / L, i); } };
  const path = () => { g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
  g.lineCap = g.lineJoin = 'round';
  if (kind === 'stars') {
    g.strokeStyle = 'rgba(200,225,255,.7)'; g.lineWidth = 1.2; path(); g.stroke();
    along((x, y) => { if (r() < 0.5) return; g.fillStyle = ['#fff', '#bfe3ff', '#ffe7a3'][(r() * 3) | 0]; g.globalAlpha = 0.5 + r() * 0.5; g.beginPath(); g.arc(x + r() * 10 - 5, y + r() * 10 - 5, 1 + r() * 1.6, 0, 7); g.fill(); g.globalAlpha = 1; }, 6);
    for (const [x, y] of P) { const s = 13; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x, y - s); g.quadraticCurveTo(x, y, x + s, y); g.quadraticCurveTo(x, y, x, y + s); g.quadraticCurveTo(x, y, x - s, y); g.quadraticCurveTo(x, y, x, y - s); g.fill(); }
  } else if (kind === 'puff') {
    along((x, y, t, i) => { const k = 9 + ((i + t) / 3) * 14; g.fillStyle = ['#d9d39c', '#c9d79a', '#e6dcb9'][(r() * 3) | 0]; g.strokeStyle = 'rgba(90,100,50,.45)'; g.lineWidth = 2;
      for (let j = 0; j < 3; j++) { g.beginPath(); g.arc(x + (r() - 0.5) * k, y + (r() - 0.5) * k * 0.6, k * (0.5 + r() * 0.3), 0, 7); g.fill(); g.stroke(); } }, 34);
  } else if (kind === 'fire') {
    along((x, y, t, i) => { const k = 10 + r() * 8; const gr = g.createRadialGradient(x, y, 0, x, y - k * 0.4, k);
      gr.addColorStop(0, 'rgba(255,245,200,.95)'); gr.addColorStop(0.35, 'rgba(255,170,40,.8)'); gr.addColorStop(1, 'rgba(220,40,10,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y - k * 0.3, k * 0.45, k, 0, 0, 7); g.fill(); }, 9);
  } else if (kind === 'ghost') {
    let k = 0; along((x, y) => { const a = 0.15 + 0.6 * (k / 14); g.fillStyle = `hsla(${(k * 40) % 360},100%,60%,${Math.min(0.75, a)})`; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); k++; }, 18);
  } else if (kind === 'grass') {
    g.strokeStyle = 'rgba(150,215,120,.5)'; g.lineWidth = 16; path(); g.stroke();
    along((x, y) => { g.fillStyle = r() < 0.55 ? '#6b4a2a' : '#4f9a3a'; for (const sd2 of [-1, 1]) { g.beginPath(); g.ellipse(x + sd2 * (10 + r() * 12), y + (r() - 0.5) * 8, 2 + r() * 2, 1.5 + r(), r() * 3, 0, 7); g.fill(); } }, 14);
  } else if (kind === 'splash') {
    along((x, y) => { g.fillStyle = r() < 0.5 ? '#fff' : '#cfefff'; for (const sd2 of [-1, 1]) { g.beginPath(); g.arc(x + sd2 * (8 + r() * 14), y + (r() - 0.5) * 8, 1.6 + r() * 2.4, 0, 7); g.fill(); } }, 12);
    g.strokeStyle = 'rgba(230,250,255,.85)'; g.lineWidth = 2; for (const [x, y] of P.slice(1, 3)) for (const k of [10, 20]) { g.beginPath(); g.ellipse(x, y, k * 1.3, k * 0.8, 0, 0, 7); g.stroke(); }
  }
  return (trailPics[key] = c.toDataURL());
}
const streak = (q, big) => q.kind ? el('i', { class: 'trl pic' + (big ? ' big' : ''), style: `--pic:url(${trailPic(q.kind, big)})` })
  : el('i', { class: 'trl' + (big ? ' big' : '') + (q.color === 'rainbow' ? ' rb' : q.color ? '' : ' none'), style: q.color && q.color !== 'rainbow' ? `--c:${hx6(q.color)}` : '' });
/* A cue opened in the tray lies on the tray itself (no table under it, so nothing but the cue to look at): photographed
   whole once (and kept: 32-desk.js lazyPic), laid along the tray's diagonal from the lower left up to the right, the tip
   at the top, as large as fits. The angle and size follow the tray's shape (a phone's or a tablet's), worked out again
   when it changes. In the picture the tip is at the left (scene cueShot), so it is turned half round and up. */
function cueShow(i) {
  const c = CUES[i], img = lazyPic(el('img', { class: 'all', alt: c.name, draggable: 'false' }), `c/${c.id}/all`, () => { const k = scene.cueShot(i, 2000, null, 'auto'); return { c: k, done: k.done }; });   // (lazyPic wants { c, done })
  const box = el('div', { class: 'cuelay' }, img);
  const fit = () => {
    const W = box.clientWidth, H = box.clientHeight, nw = img.naturalWidth, nh = img.naturalHeight; if (!W || !H || nw < 8) return;
    const a = Math.atan2(H, W), r = nh / nw, ca = Math.cos(a), sa = Math.sin(a);
    const w = Math.min(W / (ca + r * sa), H / (sa + r * ca));                 // (the turned picture's box within the tray's)
    img.style.width = w + 'px'; img.style.transform = `translate(-50%,-50%) rotate(${180 - a * 180 / Math.PI}deg)`;
  };
  img.addEventListener('load', fit);
  if (typeof ResizeObserver === 'function') new ResizeObserver(fit).observe(box); else requestAnimationFrame(fit);
  return box;
}
// (a table with a look has the whole of it on its card, not a swatch tiled)
const clothPic = q => el('i', { class: 'clothcard', style: `--w:${hx6(q.wood)};background-color:${hx6(q.felt)};background-image:url(ui/cloth-${q.id}.webp)` + (q.look ? ';background-size:cover;background-position:center' : '') });
/* How a cue plays, as numbers and bars (content/00-rarity.js), set against what is worn now: the bar is blue up to
   what the worn one gives, green where this one gives more, red where it gives less, and the change beside the number.
   OVR is the one number for the whole: a cue's from its three (70 with nothing either way, up to 95). Each row: { k: label, v, w (worn), lo, hi (the bar's ends), t: text,
   d: the change as text, up: whether more is better }. */
const cueOVR = c => { const s = c ? cueStat(c) : {}; return Math.round(70 + 1.25 * ((s.power || 0) + (s.spin || 0) + (s.guide || 0))); };
const sgn = (n, unit) => n > 0 ? `+${n}${unit}` : n < 0 ? `${n}${unit}` : '';
function cueStats(c, worn) {
  const s = cueStat(c), w = worn ? cueStat(worn) : {}, base = c.stat || {};
  const rows = [['최대 파워', 'power'], ['회전', 'spin'], ['조준선', 'guide']].map(([k, f]) => ({ k, f, v: 100 + (s[f] || 0), w: 100 + (w[f] || 0), b: 100 + (base[f] || 0), lo: 100 - STAT_MAX, hi: 100 + STAT_MAX, up: true }));
  for (const r of rows) { r.t = r.v + '%'; r.d = sgn(r.v - r.w, ''); }
  const o = cueOVR(c), ow = cueOVR(worn);
  return { ovr: o, ovrD: sgn(o - ow, ''), rows };
}
// one row: the bar's blue (what the worn one gives), then green (more) or red (less), and the number with its change
function statRow(r) {
  const at = v => Math.max(0, Math.min(1, (v - r.lo) / (r.hi - r.lo))), a = at(r.v), b = at(r.w), better = a > b, pct = x => (x * 100).toFixed(1) + '%';
  const good = r.d && better, bad = r.d && !better && a !== b;
  return el('div', { class: 'dk-stat' }, [el('span', { class: 'k', text: r.k }),
    el('i', { class: 'bar' }, [el('i', { class: 'cur', style: `width:${pct(Math.min(a, b))}` }), a !== b ? el('i', { class: better ? 'up' : 'down', style: `left:${pct(Math.min(a, b))};width:${pct(Math.abs(a - b))}` }) : null]),
    el('b', { text: r.t }), el('em', { class: good ? 'up' : bad ? 'down' : '', text: r.d })]);
}
const SHELVES = {
  cue: { name: '큐', list: () => CUES, worn: () => prefs.cues[0], pic: c => el('i', { class: 'cuecard' }, cueImg(c)),
    show: (c, stage, i) => { stage.dataset.win = '0'; dkPut(stage, cueShow(i)); },
    about: c => [c.note, ...(c.spec || [])], stats: c => cueStats(c, CUES[prefs.cues[0]]), wear: (c, i) => { prefs.cues[0] = i; prefs.cue = i; if (!prefs.vsAI && prefs.cues[1] === undefined) prefs.cues[1] = i; useCue(i); return `${c.name}를 들었습니다.`; } },
  ball: { name: '공', list: () => BALLSKINS, worn: () => Math.max(0, BALLSKINS.findIndex(b => b.id === prefs.ballSkin)), pic: ballCase,
    show: k => useBalls(k.id), about: k => [k.note, ['소재', '페놀 수지'], ['지름', isCarom() ? (prefs.mode === 'three' ? '61.5mm' : '65.5mm') : '57.2mm']],
    wear: k => { prefs.ballSkin = k.id; return `${k.name} 공을 꺼냈습니다.`; }, undo: () => useBalls(prefs.ballSkin) },
  table: { name: '테이블', list: () => CLOTHS, worn: () => prefs.cloth, pic: clothPic, show: (c, stage, i) => scene.setCloth(i),
    about: c => [c.ice ? '빙판: 공이 미끄러져 오래 구르고 회전이 잘 먹지 않습니다. 대결에만 적용됩니다.' : null, ['천', c.ice ? '얼음' : '워스티드 울'], ['나무', c.grain === 'walnut' ? '월넛' : c.grain === 'mahogany' ? '마호가니' : '도장 마감']],
    wear: (c, i) => { prefs.cloth = i; homePreview(); return `${c.name} 테이블로 바꿨습니다.`; }, undo: () => dress(iceOn()) },
  trail: { name: '트레일', list: () => TRAILS, worn: () => Math.max(0, TRAILS.findIndex(t => t.id === prefs.trail)), pic: q => streak(q),
    show: (q, stage) => { scene.setTrail(q.id); stage.dataset.win = '0'; dkPut(stage, el('div', { class: 'bigpic' }, streak(q, true))); },
    about: q => [q.note],
    wear: q => { prefs.trail = q.id; return `트레일: ${q.name}`; }, undo: () => scene.setTrail(prefs.trail) },
};
const SHELF_KEYS = ['cue', 'ball', 'table', 'trail'];
/* The cards' auroras move only while the card is on the screen (PC menus stuttering, owner 11-13: a long shelf kept dozens
   of them drifting out of sight): a card gets 'aur-on' while any of it shows (74-shop-cards.css runs the curtains then). */
const aurIO = typeof IntersectionObserver === 'function' ? new IntersectionObserver(es => { for (const e of es) e.target.classList.toggle('aur-on', e.isIntersecting); }, { rootMargin: '40px' }) : null;
const aurSeen = c => { if (aurIO) aurIO.observe(c); else c.classList.add('aur-on'); };
// the opened card put back (its look tried on the live table undone) - also on leaving the place (32-desk.js deskGo)
function shelfClose() { const k = SHELVES[deskTab === 'shop' ? shopSel : gearSel]; if (shelfOpen != null && k && k.undo) k.undo(); shelfOpen = null; }
/* The top rarity's look and name (owner 11-21): 궁극 - a 스크류바's pink and white - or, in debug mode to compare
   (디버그 → 최고 등급), 시크릿 - black and white, glitching, as Steal a Brainrot's Secret. #app.r5-secret: 74-shop-cards.css. */
const secretLook = () => { let d = false; try { d = net.debug; } catch (e) {} return !!(d && prefs.dbgSecret); };
const rarName = r => r === 5 && secretLook() ? '시크릿' : RARITY[r][0];
function shelfPage(d, shop) {
  app.classList.toggle('r5-secret', secretLook());
  const kind = shop ? shopSel : gearSel, K = SHELVES[kind], list = K.list(), worn = K.worn();
  dkPut(d.rail, SHELF_KEYS.map(k => railBtn(kind === k, SHELVES[k].name, null, () => { shelfClose(); if (shop) shopSel = k; else gearSel = k; paintHome(); })));
  const close = () => { SND.tap(); shelfClose(); paintHome(); };
  const has = i => net.owns(kind, list[i].id);
  if (shelfOpen == null || !list[shelfOpen]) shelfCards(d, shop, kind, K, list, worn, has);
  else shelfCard(d, shop, kind, K, list, worn, has, close);
}
// the shelf's cards, all of them (shelfPage)
function shelfCards(d, shop, kind, K, list, worn, has) {
  shelfOpen = null; d.stage.dataset.win = '0';
  // (debug items: never in the shop; in 내 장비 only in debug mode - has() - ringed in 적갈색 with a black aurora)
  const sold = list.filter(q => !q.debug);
  /* 내 장비: '미보유 보기' (owner 12-05 - a box at the top, off at first, kept on the device): what is not owned shows too,
     dark with a lock, and opens to say where it comes from (shelfCard). 즐겨찾기 first, under a line of their own. */
  const all = !shop && !!prefs.gearAll, mine = list.filter((x, i) => has(i)).length, of = list.filter((q, k) => !q.debug || has(k)).length;
  dkPut(d.head, shop ? dkTitle(K.name, `${sold.length}개`) : [dkTitle(K.name, `${mine} / ${of}`),
    el('button', { class: 'dk-chk' + (all ? ' on' : ''), role: 'checkbox', 'aria-checked': String(all), onclick: onTap(() => { prefs.gearAll = !prefs.gearAll; savePrefs(); paintHome(); }) }, [el('i'), document.createTextNode('미보유 보기')])]);
  // the cards from the commonest to the rarest, an ivory rule where the rarity changes saying what it is and how many
  // of it are owned; 내 장비 shows what is owned (all with the box ticked), the shop everything with its price
  const order = list.map((q, i) => [q, i]).filter(([q, i]) => shop ? !q.debug : has(i) || (all && !q.debug)).sort((p, q) => (p[0].rarity || 0) - (q[0].rarity || 0) || (has(p[1]) ? 0 : 1) - (has(q[1]) ? 0 : 1) || p[1] - q[1]), cards = [];   // (in a rarity, what is owned first: the locked ones to its right - owner 12-05)
  // (a cue broken through - 큐 돌파 - dressed a rarity up in 내 장비; it stays under its own rarity's line)
  const rOf = q => !shop && kind === 'cue' ? rarOf(q) : q.rarity || 0;
  const favs = shop ? [] : favOf(kind).map(id => list.findIndex(q => q.id === id)).filter(i => i >= 0 && has(i));
  const card = (q, i, r) => el('button', { class: 'dk-card r' + r + (q.debug ? ' dbg' : '') + (i === worn ? ' worn' : '') + (!shop && !has(i) ? ' lock' : ''), 'aria-label': q.name + (!shop && !has(i) ? ' (미보유)' : ''), onclick: onTap(() => { shelfOpen = i; shelfFlash = i; paintHome(); }) },
      [el('span', { class: 'aur', 'aria-hidden': 'true' }, [el('span'), el('span')]), el('i', { class: 'face', 'aria-hidden': 'true' }), r >= 3 ? el('i', { class: 'rglow' }) : null, r === 5 ? el('i', { class: 'gli', 'aria-hidden': 'true' }) : null, i === worn ? el('span', { class: 'wtag', text: '장착' }) : null, K.stats ? el('span', { class: 'ovr', text: K.stats(q).ovr }) : null, traitMarks(q, true), fxBadges(q, true), K.pic(q), el('span', { class: 'nm', text: q.name }), kind === 'cue' && !shop && cueUp(q).some(Boolean) ? el('span', { class: 'upb' + (cueBk(q) ? ' bk' : ''), text: cueBk(q) ? '돌파' : '+' + cueUp(q).reduce((a, b) => a + b, 0) }) : null, shop ? el('span', { class: 'price', text: has(i) ? '보유' : priceText(q) }) : null,
        !shop && favs.includes(i) ? el('i', { class: 'fav-rb', 'aria-hidden': 'true' }) : null, !shop && !has(i) ? el('i', { class: 'lk', 'aria-hidden': 'true' }) : null]);
  if (favs.length) { cards.push(el('div', { class: 'dk-tier fav' }, [el('span', { text: `즐겨찾기 (${favs.length})` })])); for (const i of favs) cards.push(card(list[i], i, rOf(list[i]))); }
  for (let n = 0; n < order.length; n++) {
    const [q, i] = order[n], r = q.rarity || 0;
    if (!n || (order[n - 1][0].rarity || 0) !== r) { const of = list.map((x, k) => k).filter(k => (list[k].rarity || 0) === r && (!list[k].debug || has(k)));
      cards.push(el('div', { class: 'dk-tier r' + r }, [el('span', { text: `${rarName(r)} (${of.filter(has).length}/${of.length})` })])); }
    cards.push(card(q, i, rOf(q)));
  }
  const box = el('div', { class: 'dk-cards pc k-' + kind + (shop ? ' shop' : '') }, cards); listBounce(box);   // (printed cards, shop and gear alike: 74-shop-cards.css)
  if (aurIO) aurIO.disconnect();                                       // (the last shelf's cards: let go)
  for (const c of cards) if (c.classList.contains('dk-card')) aurSeen(c);
  dkPut(d.stage, box);
  dkPut(d.slate, dkH1(shop ? '상점' : '내 장비', shop ? `${K.name} · ${sold.length}개` : `${K.name} · ${mine} / ${of}`));   // (내 장비: what is owned of all there are)
  // (no explaining what explains itself - owner 11-10: it read as made by an AI; only that buying waits for the server)
  if (shop && !net.on) dkPut(d.slate, [dkHr(), dkTxt('서버가 열리면 살 수 있습니다.')]);
  dkPut(d.slate, dkActs(shop ? dkSec('내 장비로', () => deskGo('gear')) : null));
}
// one card, opened (shelfPage): it shown in the tray, what it is and how it plays on the slate, the key to buy or wear it
// 즐겨찾기 (owner 12-05): the ids starred for a kind, the account's (net.me.fav - server/src/core.js fav)
const favOf = kind => { const f = net.me && net.me.fav; return f && Array.isArray(f[kind]) ? f[kind] : []; };
async function favSet(kind, id, on) { const r = await net.fav(kind, id, on); if (!r.ok) toast(r.why, 'foul', 1600); else SND.tap(); paintHome(); }
// Where a thing not owned comes from (내 장비's '미보유 보기'): the shop and its price, a lesson's reward, (cases: next)
function gotFrom(kind, q) {
  const w = prefs.wallet || {}, row = (ic, t, s, dim) => el('div', { class: 'got-r' + (dim ? ' dim' : '') }, [ic, el('div', null, [el('b', { text: t }), el('small', { text: s })])]);
  const img = src => el('img', { src, alt: '' });
  if (q.reward) return [row(el('i', { class: 'got-book' }), '레슨 보상', `${MODE_KO[q.reward]} 레슨을 모두 끝내면 받아요`)];
  const p = priceOf(q);
  return [row(img(p.dia ? 'ui/dia.webp' : 'ui/coin.webp'), '상점', p.dia ? `다이아 ${p.dia.toLocaleString('ko-KR')} · 지금 ${(w.dia || 0).toLocaleString('ko-KR')}` : `${p.coin.toLocaleString('ko-KR')} 코인 · 지금 ${(w.coin || 0).toLocaleString('ko-KR')}`),
    row(el('i', { class: 'got-case' }), '케이스', '다음 업데이트', true)];
}
function shelfCard(d, shop, kind, K, list, worn, has, close) {
  const i = shelfOpen, q = list[i], own = i === worn, lock = !shop && !has(i), fav = favOf(kind).includes(q.id);
  d.head.className = 'dk-head open';
  dkPut(d.head, [el('button', { class: 'dk-x', 'aria-label': '돌아가기', onclick: close }, el('i')), dkTitle(q.name),
    lock ? el('span', { class: 'dk-lockt', text: '미보유' }) : !shop && net.on ? el('button', { class: 'dk-fav' + (fav ? ' on' : ''), 'aria-pressed': String(fav), 'aria-label': '즐겨찾기', onclick: onTap(() => favSet(kind, q.id, !fav)) }, [el('i'), document.createTextNode('즐겨찾기')]) : null]);
  K.show(q, d.stage, i);
  // opened: a flash of its rarity's colour from the middle of the tray (once, as it opens - not on a repaint)
  const rr = !shop && kind === 'cue' ? rarOf(q) : q.rarity || 0, bk = rr !== (q.rarity || 0);
  if (shelfFlash === i) { shelfFlash = null; dkPut(d.stage, el('i', { class: 'dk-flash r' + rr, 'aria-hidden': 'true' })); if (rr >= 3) SND.burst(); }
  dkPut(d.slate, dkH1(q.name, K.name));
  const about = K.about(q);
  dkPut(d.slate, [dkHr(), el('div', { class: 'dk-spec' }, [el('span', { text: '희귀도' }), bk ? el('b', { class: 'rar r' + rr }, [el('s', { class: 'r' + (q.rarity || 0), text: rarName(q.rarity || 0) }), document.createTextNode(' → ' + rarName(rr) + ' · 돌파')]) : el('b', { class: 'rar r' + rr, text: rarName(rr) })]), fxMarks(q).length ? el('div', { class: 'dk-spec fx' }, [el('span', { text: '효과' }), fxBadges(q)]) : null, dkHr()]);
  if (lock) dkPut(d.slate, [el('div', { class: 'got' }, [el('span', { class: 'got-h', text: '얻는 곳' }), ...gotFrom(kind, q)]), dkHr()]);   // (미보유: where it comes from, first)
  // how it plays, first (it is what is looked for): OVR, then each number as a bar set against what is worn now
  if (K.stats) {
    const S = K.stats(q), upHere = kind === 'cue' && !shop && has(i) && net.on;   // (an owned cue: its 강화 on this slate - 60-cue-up.js)
    if (!upHere) dkPut(d.slate, [el('div', { class: 'dk-ovr' }, [el('span', { text: 'OVR' }), el('b', { text: S.ovr }), el('em', { class: S.ovrD ? (S.ovrD[0] === '+' ? 'up' : 'down') : '', text: S.ovrD }),
      el('small', { text: i === worn ? '장착 중' : '장착한 것과 비교' })])]);
    dkPut(d.slate, traitMarks(q));
    if (upHere) dkPut(d.slate, cueUpBlock(q, S));
    else for (const r of S.rows) dkPut(d.slate, statRow(r));
    dkPut(d.slate, dkHr());
  }
  for (const a of about.filter(Boolean)) dkPut(d.slate, typeof a === 'string' ? [dkTxt(a), dkHr()] : el('div', { class: 'dk-spec' }, [el('span', { text: a[0] }), el('b', { text: a[1] })]));
  if (kind === 'table' && !isCarom()) dkPut(d.slate, [dkHr(), dkLab('포켓볼 테이블 크기'), dkSeg(TABLES.map(t => [t.id, t.short]), prefs.table, v => { prefs.table = v; repaintLive(); })]);
  if (shop) {
    const buy = () => shelfBuy(kind, q);
    dkPut(d.slate, dkActs(has(i) ? dkMain('보유 중', null, () => {}, true) : q.reward ? dkMain('레슨 보상', `${MODE_KO[q.reward]} 레슨을 모두 끝내면`, () => {}, true) : net.on ? dkMain('구매', priceText(q), buy) : dkMain('구매', '서버가 열리면', () => {}, true)));
  }
  else if (lock) {
    // not owned: the key to the shop's card for it (a lesson's reward: none; where it comes from is said above)
    if (!q.reward) dkPut(d.slate, dkActs(dkMain('상점에서 보기', priceText(q), () => { shelfClose(); shopSel = kind; deskGo('shop'); shelfOpen = i; shelfFlash = i; paintHome(); })));
  }
  else {
    const wear = dkMain(own ? '장착 중' : '장착', null, () => { K.wear(q, i); savePrefs(); shelfOpen = null; paintHome(); toast('장착 완료', 'good', 1200); }, own);
    dkPut(d.slate, (kind === 'cue' && has(i) && cueUpActs(q, wear)) || dkActs(wear));   // (an owned cue: '강화' over 장착 - 60-cue-up.js)
  }
}
// the shop's 구매 key (shelfCard)
async function shelfBuy(kind, q) {
  // (not enough in the wallet: said here at once - the key shakes, the wallet's chip flashes red - not asked of the server)
  const p = priceOf(q), w = prefs.wallet || {}, short = p.dia ? (w.dia || 0) < p.dia ? 'dia' : null : p.coin && (w.coin || 0) < p.coin ? 'coin' : null;
  if (short) { const k = document.querySelector('#dkSlate .dk-main'); if (k) { k.classList.remove('fx-no'); void k.offsetWidth; k.classList.add('fx-no'); setTimeout(() => k.classList.remove('fx-no'), 400); }
    SND.nope(); walletShort(short); return toast(short === 'dia' ? '다이아 부족' : '코인 부족', 'foul', 1800); }
  const r = await net.buy(kind, q.id); if (r.ok) { const k = document.querySelector('#dkSlate .dk-main'); if (k) fxBurst(k); } toast(r.ok ? '구매 완료' : r.why, r.ok ? 'good' : 'foul', 1800); paintHome();
}
// a card just opened, for its flash (shelfPage)
let shelfFlash = null;
// the list's ends: scrolled on past the top or the bottom, it gives a little and springs back
function listBounce(box) {
  let y0 = null;
  const bump = dir => { if (box.classList.contains('bump')) return; box.style.setProperty('--bump', dir * 14 + 'px'); box.classList.add('bump'); setTimeout(() => box.classList.remove('bump'), 380); };
  const atTop = () => box.scrollTop <= 0, atEnd = () => box.scrollTop + box.clientHeight >= box.scrollHeight - 1;
  box.addEventListener('wheel', e => { if (e.deltaY > 0 && atEnd()) bump(-1); else if (e.deltaY < 0 && atTop()) bump(1); }, { passive: true });
  box.addEventListener('touchstart', e => { y0 = e.touches[0].clientY; }, { passive: true });
  box.addEventListener('touchmove', e => { if (y0 == null) return; const dy = e.touches[0].clientY - y0; if (dy < -24 && atEnd()) { bump(-1); y0 = null; } else if (dy > 24 && atTop()) { bump(1); y0 = null; } }, { passive: true });
}
// SFX (its own sound) and VFX (effects of light beyond its look) under the rarity (content/00-rarity.js)
const fxMarks = q => [q.sound ? ['sfx', 'SFX'] : null, q.vfx ? ['vfx', 'VFX'] : null].filter(Boolean);
// (the shimmer runs only while a badge is on screen: each moving frame repaints it, and a long list has many - fxSeen)
const fxSeen = typeof IntersectionObserver === 'function' ? new IntersectionObserver(es => { for (const e of es) { e.target.classList.toggle('live', e.isIntersecting); if (!e.target.isConnected) fxSeen.unobserve(e.target); } }) : null;
const fxBadge = (k, t) => { const b = el('span', { class: 'fxb ' + k + (fxSeen ? '' : ' live') }, [el('i'), el('b', { text: t })]); if (fxSeen) fxSeen.observe(b); return b; };
const fxBadges = (q, small) => { const m = fxMarks(q); return m.length ? el('span', { class: 'fxbs' + (small ? ' sm' : '') }, m.map(([k, t]) => fxBadge(k, t))) : null; };
// a cue's traits (content/20-cues.js TRAITS) under its OVR: on the card the mark alone, opened the mark, its name and
// what it does
const traitMarks = (q, small) => {
  const ts = (q.traits || []).filter(t => TRAITS[t]);
  if (!ts.length) return null;
  // (its rim's light runs only while it is on screen, like the SFX and VFX marks: fxSeen)
  const mark = (t, title) => { const m = el('i', { class: 'trt t-' + t + (fxSeen ? '' : ' live'), title }); if (fxSeen) fxSeen.observe(m); return m; };
  if (small) return el('span', { class: 'trts' }, ts.map(t => mark(t, TRAITS[t].name)));
  return el('div', { class: 'dk-traits' }, ts.map(t => el('div', { class: 'dk-trait' }, [mark(t), el('b', { text: TRAITS[t].name }), el('small', { text: TRAITS[t].say })])));
};
// what a thing costs (economy.js: by its rarity)
const priceText = q => { if (q.reward) return '레슨 보상'; const p = priceOf(q); return p.dia ? `${p.dia.toLocaleString('ko-KR')} 다이아` : p.coin ? `${p.coin.toLocaleString('ko-KR')} 코인` : '기본'; };
const deskGear = d => shelfPage(d, false);
const deskShop = d => shelfPage(d, true);
