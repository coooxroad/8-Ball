/* ---- the desk as a leaning plane: layout() in 10-ui.js calls these two on the desk's home ---- */
// How far the desk leans, and how much bigger than the screen the plane must be: a point h up the plane from its bottom
// edge shows Y = h cos(t) P / (P + h sin(t)) up the screen, so the plane is made tall enough that its far edge reaches the
// top bar, its sides wide enough that the far corners still reach the screen's edges, and the desk on it starts just
// under the bar.
function deskLean(W, H, portrait) {
  const t = (wide ? 15 : portrait ? 12 : 10) * Math.PI / 180, P = 2.8 * Math.max(H, 600), c = Math.cos(t), sn = Math.sin(t);
  const bar = wide ? 62 : portrait ? 56 : 48, up = Y => Y * P / (c * P - Y * sn), hb = up(H - bar), k = P / (P + hb * sn);
  // Low-DPI text needs more samples before the desk is tilted. Only the HTML contents are enlarged, then scaled back;
  // the wood and WebGL stay at their own resolution. Native HiDPI needs no extra layer; cap the extra work at 8M pixels.
  const dpr = window.devicePixelRatio || 1;
  // (aimed a little under 8M: the desk itself measures some pixels taller than hb - 1920×1080 came to 8.06M, desk-text.js)
  const density = wide && CSS.supports('zoom', '2') ? Math.max(1, Math.min(2 / dpr, Math.sqrt(7.8e6 / (W * hb)) / dpr)) : 1;
  app.style.setProperty('--desk-density', (Math.floor(density * 1000) / 1000).toFixed(3));
  app.style.setProperty('--tilt', t + 'rad');
  app.style.setProperty('--pp', P + 'px');
  app.style.setProperty('--ovh', (hb - (H - bar)).toFixed(1) + 'px');
  app.style.setProperty('--ovw', Math.ceil(W / 2 * (1 / k - 1) + 2) + 'px');
}
// The desk is a plane seen from above and a little behind: it is laid out flat and then leans away from the eye (CSS
// 3D, about its bottom edge), and the canvas with the live table under it leans exactly the same way, so the table
// sits in the tray as one picture. A window is cut in the desk where the table is, worked out in the desk's own flat
// coordinates (the transform carries it along); a shade under the window edge lays the table's shadow on the felt,
// and a strip below it is the near rail's front.
function deskWindow(W, H, portrait) {
  const pl = $('#deskPlane'), dk = $('#desk'), sg = $('#dkStage'), win = sg.dataset.win === '1';
  // CSS zoom changes the desk's own offset units; its children still use the original desk coordinates.
  const density = parseFloat(app.style.getPropertyValue('--desk-density')) || 1;
  let x = dk.offsetLeft * density, y = dk.offsetTop * density; for (let n = sg; n && n !== dk; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
  const dx = pl.offsetLeft, dy = pl.offsetTop, sw = sg.offsetWidth, sh0 = sg.offsetHeight;   // (x, y: the stage in the plane; dx, dy: the plane in the app)
  const ins = { t: dy + y + 4, l: dx + x + 4, r: W - (dx + x + sw) + 4, b: H - (dy + y + sh0) + 4 };
  ins.lie = portrait && sw > sh0; scene.setInsets(ins);              // a phone held upright: the tray is wider than tall, so the table lies down in it
  // (cut to the rails' own outline at their height, rounded corners and all, so nothing of the table is cut off and no gap shows)
  const tr = scene.tableOutline(ins), pts = tr.pts.map(([px, py]) => `${(px - dx).toFixed(1)}px ${(py - dy).toFixed(1)}px`);
  pl.style.clipPath = win ? `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${pts.join(', ')}, ${pts[0]})` : 'none';
  let sh = $('#dkShade'); if (!sh) { sh = el('div', { id: 'dkShade' }, el('i')); sg.appendChild(sh); } else if (sh.parentNode !== sg) sg.appendChild(sh);
  boardSides();
  sh.hidden = !win; Object.assign(sh.style, { left: (tr.x - dx - x) + 'px', top: (tr.y - dy - y) + 'px', width: tr.w + 'px', height: tr.h + 'px' }); sh.style.setProperty('--tl', Math.max(5, Math.round(tr.h * 0.045)) + 'px'); sh.style.setProperty('--tr', tr.r.toFixed(1) + 'px');
}
/* The 플레이 boards stand on the desk as blocks, seen as from the eye above it: every upright edge of a block runs towards
   the point on the desk right below the eye (the nadir), as the walls of buildings do in a picture taken looking down.
   The desk leans by CSS (deskLean: perspective P about the middle of its bottom edge, tilted t), so in the desk's own flat
   coordinates that point is P·sin t below the middle of the bottom edge, and the eye P·cos t above the desk. A block's
   foot, h below its face, is then its face drawn smaller about that point (by H / (H + h)); the side between them is
   drawn as SIDE_STEPS such outlines, the face's edge lightest, down to the darkest at the desk. So a board left of the
   middle shows its right side, one right of it its left, and all their near sides - and their far corners, joined, make
   the desk's trapezoid. Pressed, the face goes down part of the way (--kp). */
const SIDE_STEPS = 9;
function boardSides() {
  const pl = $('#deskPlane'), bs = document.querySelectorAll('#dkBoards .bd'); if (!bs.length || !pl.offsetWidth) return;
  const dk = $('#desk'), density = parseFloat(app.style.getPropertyValue('--desk-density')) || 1;
  const t = parseFloat(app.style.getPropertyValue('--tilt')) || 0.26, P = parseFloat(app.style.getPropertyValue('--pp')) || 2300;
  const H = P * Math.cos(t), fx = pl.offsetWidth / 2, fy = pl.offsetHeight + P * Math.sin(t);
  const h = wide ? 36 : 24, k = H / (H + h), kp = H / (H + h * 0.6);
  for (const b of bs) {
    let x = 0, y = 0; for (let n = b; n && n !== pl; n = n.offsetParent) { const scale = n === dk ? density : 1; x += n.offsetLeft * scale; y += n.offsetTop * scale; }
    b.style.setProperty('--fx', (fx - x).toFixed(1) + 'px'); b.style.setProperty('--fy', (fy - y).toFixed(1) + 'px'); b.style.setProperty('--kp', kp.toFixed(5));
    let ly = b.querySelectorAll(':scope > .ly');
    if (ly.length !== SIDE_STEPS) {
      for (const o of ly) o.remove();
      for (let i = SIDE_STEPS; i >= 1; i--) b.insertBefore(el('i', { class: 'ly' + (i === SIDE_STEPS ? ' foot' : i === 1 ? ' rim' : ''),
        style: `--m:${Math.round(100 * (i - 1) / (SIDE_STEPS - 1))}%` }), b.firstChild);
      ly = b.querySelectorAll(':scope > .ly');
    }
    ly.forEach((o, j) => o.style.setProperty('--k', (1 - (1 - k) * (SIDE_STEPS - j) / SIDE_STEPS).toFixed(5)));   // (j 0: the foot)
  }
}
const DESK_PLACES = { play: deskPlay, train: deskTrain, gear: deskGear, shop: deskShop, friends: deskFriends, card: deskCard };   // (friends: 58-friends.js, from the top bar; card: 선수증 꾸미기, 60-card-edit.js, from the menu's 선수증)
// is the live table showing through the desk now? (when it is not, the table behind plays nothing - 90-loop.js)
const deskTableShown = () => $('#dkStage').dataset.win === '1';
/* the window's light over the desk: four soft beams from the upper right falling to the lower left (each: from the right
   edge, its width, its strength), drawn once into a canvas at half size, blurred and faded along their length */
const BEAMS = [[0, 190, .20], [.16, 90, .16], [.25, 240, .12], [.45, 110, .09]];
let beamsAt = '', beamsFrame = 0;
function deskBeams() {
  // Keep the existing canvas stretched over the desk for the first resized frame.
  // Four blurred draws for the new size can follow once the menu is presented.
  if (!beamsAt || !app.classList.contains('settle')) return paintDeskBeams();
  if (!beamsFrame) beamsFrame = requestAnimationFrame(() => {
    beamsFrame = 0; paintDeskBeams();
  });
}
function paintDeskBeams() {
  const c = $('#dkBeams canvas'), box = $('#dkBeams'); if (!c) return;
  const W = box.clientWidth, H = box.clientHeight, k = 0.5, key = W + 'x' + H; if (!W || !H || key === beamsAt) return; beamsAt = key;
  c.width = Math.round(W * k); c.height = Math.round(H * k);
  const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
  const one = mkBeam(c.width, c.height);
  for (const [r, w, a] of BEAMS) {
    const b = one.getContext('2d'); b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, one.width, one.height);
    // (as the CSS had it: right r of the width, w wide, from 30% above the top, 170% long, turned 36° about its top middle)
    const bw = w * k, bh = H * 1.7 * k, cx = c.width - r * c.width - bw / 2, top = -0.3 * H * k;
    b.translate(cx, top); b.rotate(36 * Math.PI / 180);
    const across = b.createLinearGradient(-bw / 2, 0, bw / 2, 0);
    across.addColorStop(0, 'rgba(255,232,188,0)'); across.addColorStop(.3, `rgba(255,232,188,${a})`); across.addColorStop(.7, `rgba(255,232,188,${a})`); across.addColorStop(1, 'rgba(255,232,188,0)');
    b.fillStyle = across; b.fillRect(-bw / 2, 0, bw, bh);
    b.globalCompositeOperation = 'destination-in';
    const along = b.createLinearGradient(0, 0, 0, bh); along.addColorStop(.1, '#000'); along.addColorStop(.9, 'rgba(0,0,0,0)');
    b.fillStyle = along; b.fillRect(-bw / 2, 0, bw, bh); b.globalCompositeOperation = 'source-over';
    g.filter = 'blur(6px)'; g.drawImage(one, 0, 0); g.filter = 'none';
  }
}
const mkBeam = (w, h) => { const o = document.createElement('canvas'); o.width = w; o.height = h; return o; };
/* The wallet: a number that changes rolls to its new value (a clink when it grows), and its chip lights a moment - green
   up, red down. The first paint just shows it. */
const walletShown = { coin: null, dia: null };
function walletPaint() {
  const w = prefs.wallet || {}, n = v => Math.round(v || 0).toLocaleString('ko-KR'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const k of ['coin', 'dia']) {
    const chip = $('#dkWallet .' + k), b = chip.querySelector('b'), to = w[k] || 0, from = walletShown[k]; walletShown[k] = to;
    if (from == null || from === to || still) { if (!b._roll) b.textContent = n(to); continue; }
    if (to > from) SND.clink();
    chip.classList.remove('up', 'down'); void chip.offsetWidth; chip.classList.add(to > from ? 'up' : 'down'); setTimeout(() => chip.classList.remove('up', 'down'), 900);
    const t0 = performance.now(), dur = 700, roll = b._roll = {};
    const step = () => { if (b._roll !== roll) return; const p = Math.min(1, (performance.now() - t0) / dur), e = easeOut(p);
      b.textContent = n(from + (to - from) * e); if (p < 1) requestAnimationFrame(step); else { b._roll = null; if (to > from) SND.clink(); } };
    requestAnimationFrame(step);
  }
}
// not enough to buy it: the wallet's chip flashes red and shakes
function walletShort(k) { const chip = $('#dkWallet .' + k); if (!chip) return; chip.classList.remove('short'); void chip.offsetWidth; chip.classList.add('short'); setTimeout(() => chip.classList.remove('short'), 700); }
/* The desk's pictures fetched and decoded ahead, once, a moment after the desk first shows (owner 11-20: on the web the
   screen broke for an instant going between 홈, 내 장비 and 상점 - each place's pictures were fetched, the first time, only
   when it was painted, and on the web each is a trip to the server, where the app reads them from the device): every
   picture the styles name under ui/ (not the bots' portraits), the cues' and tables' cards, and the worn ball set's balls -
   a few at a time, when the page is idle. */
let picsWarmed = false;
function warmPics() {
  if (picsWarmed) return; picsWarmed = true;
  const urls = new Set(), keep = [];
  const walk = (rules, base) => { for (const r of rules || []) { if (r.cssRules) walk(r.cssRules, base);
    for (const m of (r.cssText || '').matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) if (/(^|\/)ui\//.test(m[1]) && !/ui\/(bot-|emoji\/)/.test(m[1])) { try { urls.add(new URL(m[1], base).href); } catch (e) {} } } };
  for (const sh of document.styleSheets) { try { walk(sh.cssRules, sh.href || location.href); } catch (e) {} }
  for (const c of CUES) urls.add(new URL(`ui/cue-${c.id}.webp`, location.href).href);
  for (const c of CLOTHS) urls.add(new URL(`ui/cloth-${c.id}.webp`, location.href).href);
  if (typeof BALL_PICS !== 'undefined' && BALL_PICS.includes(prefs.ballSkin)) for (const [k, n] of [['pool', 16], ['carom', 4]]) for (let i = 0; i < n; i++) urls.add(new URL(`ui/balls/${prefs.ballSkin}-${k}-${i}.webp`, location.href).href);
  const list = [...urls], idle = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 2000 }) : setTimeout(f, 50));
  const next = () => { const u = list.shift(); if (!u) return; const im = new Image(); im.decoding = 'async'; im.src = u; keep.push(im);
    (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => idle(next)); };
  idle(() => { for (let k = 0; k < 4; k++) next(); });
  warmPics.kept = keep;
}
function deskPaint() {
  if (!picsWarmed) setTimeout(warmPics, 1500);
  requestAnimationFrame(() => requestAnimationFrame(() => fxBake()));   // (the cards' moving parts given their pictures once laid out: 32-desk.js)
  if (!deskTab) deskTab = trainOf() ? 'train' : 'play';
  const cardMenu = menuOn();
  app.classList.toggle('oldmenu', !cardMenu);                         // (the 훈련 tab only with the old menu: 37-desk-menu.js)
  const tabOf = cardMenu && deskTab === 'train' ? 'play' : deskTab;   // (훈련 opens from 플레이's cards)
  for (const b of document.querySelectorAll('#dkTabs .dk-tab')) b.setAttribute('aria-selected', String(st.screen === 'home' && b.dataset.t === tabOf));
  walletPaint();
  // (the name, and under it whether this is a member or a guest - a guest is asked to sign up: 57-account.js)
  streakPaint(); $('#dkMe .nm').textContent = prefs.names[0]; $('#dkMe .rc').textContent = net.on ? (net.me && net.me.joined ? '회원' : '게스트 · 가입하기') : recText(prefs.names[0]);
  /* 플레이's menu is a row of cards on a cloth across the desk (37-desk-menu.js): the rail, the tray and the slate are put
     away (and kept as they were - the next place fills them again), no table in the tray */
  const menu = menuNow();
  $('#desk').classList.toggle('menu', menu); app.classList.toggle('mnon', menu);   // (mnon: the card layer over the desk shows - 37-desk-menu.js)
  $('#desk').classList.toggle('pl-card', !menu && deskTab === 'card');            // (선수증 꾸미기: the big card where the rail is - 89-v5.css)
  // (경제 v5's news: a 도전과제 met told; a title worn before kept - 60-card-edit.js; the quests' strip - 61-quests.js)
  if (st.screen === 'home') { achNews.tell(); legacyTitle(); unitNews(); }
  questStrip.paint(menu); caseFx.paint(menu);
  const d = { rail: $('#dkRail'), head: $('#dkHead'), stage: $('#dkStage'), foot: $('#dkFoot'), slate: $('#dkSlate') };
  const top = (d.slate.querySelector('.dk-body') || d.slate).scrollTop;
  // (every place starts from a clean desk - the card menu too: 랭킹전's or 친구와 플레이's boards stayed over the cards, owner 11-15;
  // what was there is kept aside, and put back where it is painted the same: deskReuse)
  const was = [d.rail, d.head, d.foot, d.slate].map(n => [n, n.className, [...n.childNodes]]);
  for (const n of [d.rail, d.head, d.foot, d.slate]) n.textContent = '';
  for (const k of [...d.stage.children]) if (k.id !== 'dkShade') k.remove();
  d.head.className = 'dk-head'; d.foot.className = 'dk-foot';
  $('#desk').classList.remove('boards', 'felt'); { const b = $('#dkBoards'); if (b) b.remove(); } app.classList.remove('rkcard', 'hall');
  if (menu) { invite.leave(); d.stage.dataset.win = '0'; menuPaint(); if (st.screen === 'home') requestAnimationFrame(layout); return; }
  try { deskPaintPlace(d, top); } finally { for (const [n, cls, olds] of was) if (n.className === cls) deskReuse(n, olds); }
}
function deskPaintPlace(d, top) {
  d.stage.dataset.win = '1';                                         // the live table shows through, unless something else is laid in the tray
  invite.shown = false;
  DESK_PLACES[deskTab](d);
  if (!invite.shown) invite.leave();                                  // (the invite's code is open only while it shows)
  // the slate: its options scroll if they must, its buttons stay put at the foot
  const acts = d.slate.querySelector('.dk-acts'), body = el('div', { class: 'dk-body' });
  while (d.slate.firstChild && d.slate.firstChild !== acts) body.appendChild(d.slate.firstChild);
  d.slate.insertBefore(body, acts); body.scrollTop = top;
  // (more below than shows: the options fade out at the foot, so it is seen that they scroll - owner 11-10, keys seemed gone)
  const more = () => body.classList.toggle('more', body.scrollHeight - body.clientHeight - body.scrollTop > 4);
  body.addEventListener('scroll', more, { passive: true }); requestAnimationFrame(more); setTimeout(more, 400);
  if (st.screen === 'home') requestAnimationFrame(layout);          // the table sits in the tray, whose size the content just set
}
/* The desk is painted again whole for any change - a tap, the wallet, a message from the server - and a node made anew is
   drawn anew: on a phone the leaning desk's layer was drawn again over most of its area each time, which showed as parts of it
   stuttering (owner 11-16). So a part painted exactly as before keeps the node it had (nothing to draw), given the new
   node's handlers (el() keeps them in _on); the slate's scrolling body is kept as it is and its rows are matched the same
   way. A part with a canvas is always the new one (what is drawn in it is not in its markup). */
function deskReuse(box, olds) {
  const news = [...box.childNodes];
  news.forEach((nw, i) => {
    const od = olds[i]; if (!od || od.nodeType !== nw.nodeType) return;
    if (od.nodeType !== 1 ? od.isEqualNode(nw) : bare(od).isEqualNode(bare(nw))) { if (nw.nodeType === 1 && nw.querySelector('canvas')) return; relisten(od, nw); box.replaceChild(od, nw); return; }
    if (nw.nodeType === 1 && nw.classList.contains('dk-body') && od.nodeType === 1 && od.classList.contains('dk-body')) {
      const kids = [...od.childNodes]; od.replaceChildren(...nw.childNodes); box.replaceChild(od, nw); deskReuse(od, kids);
      requestAnimationFrame(() => od.classList.toggle('more', od.scrollHeight - od.clientHeight - od.scrollTop > 4));   // (its fade, for what it holds now)
    }
  });
}
// a node as painted, without what 12-press.js adds after (its fx- classes, shine and ripples, the entrance's --fx-i, the
// position it makes relative to hold them): an old node has them, a node just made not yet
function bare(n) {
  const c = n.cloneNode(true);
  for (const x of c.querySelectorAll('[class^="fx-"]')) x.remove();
  for (const x of [c, ...c.querySelectorAll('[class*="fx-"], [style]')]) {
    for (const k of [...x.classList]) if (k.slice(0, 3) === 'fx-') x.classList.remove(k);
    if (x.getAttribute('class') === '') x.removeAttribute('class');
    if (x.style.getPropertyValue('--fx-i')) x.style.removeProperty('--fx-i');
    if (x.style.position === 'relative') x.style.removeProperty('position');
    if (x.getAttribute('style') === '') x.removeAttribute('style');
  }
  return c;
}
// the new node's handlers onto the old one, all the way down (the two are the same shape: isEqualNode)
function relisten(od, nw) {
  if (od.nodeType !== 1) return;
  for (const [t, f] of od._on || []) od.removeEventListener(t, f);
  for (const [t, f] of nw._on || []) od.addEventListener(t, f);
  od._on = nw._on;
  const kids = n => [...n.children].filter(k => !(k.className && String(k.className).slice(0, 3) === 'fx-'));   // (12-press.js's own, as bare)
  const A = kids(od), B = kids(nw); A.forEach((a, i) => B[i] && relisten(a, B[i]));
}
$('#dkTabs').addEventListener('click', e => { const b = e.target.closest('.dk-tab'); if (!b) return; SND.init(); SND.tap(); deskGo(b.dataset.t); });
press('#dkSet', sheetSettings);
press('#dkMe', () => account.sheet());
press('#dkFull', fullToggle); paintFull();
