/* The result's newer parts (11-22), by their numbers: the rating gauge before the receipt (app/50-rise.js rise.at - where
   the ring and the count are at each moment) and the receipt's money lines (app/50-receipt.js money - copied from the
   slate's lines that the room's word writes, app/54-ranked.js paint, and kept in step as they change). No game is played:
   the room's result is put in as it would come. */
'use strict';
const assert = require('assert/strict'), { open } = require('./harness');
(async () => {
  const { browser, page, errors } = await open(1280, 800, 1, { init: () => {
    localStorage.setItem('dp8.prefs', JSON.stringify({ v: 2, how: true, sound: false, music: false }));
  } });
  try {
    await page.waitForFunction(() => !!window.__dp8);
    // ---- the gauge: the ring is a division (12-04 시안 A - economy.js divisionOf: 골드 1100 III · 1200 II · 1300 I · 1400 플래티넘)
    const at = (from, to, t) => page.evaluate(([from, to, t]) => { const z = __dp8.rise.at({ from, to }, t); return Object.assign({}, z, { div: z.div.dname }); }, [from, to, t]);
    const near = (a, b, m) => assert(Math.abs(a - b) < 1e-9, `${m}: ${a} != ${b}`);
    // a gain within 골드 III: nothing moves before .55 s; the pale gain shows from .3 s; all counted by 1.55 s
    let g = await at(1130, 1150, 0);
    near(g.p0, 0.3, 'gain p0'); near(g.p1, 0.5, 'gain p1'); assert(g.gain && !g.up && !g.ghost && g.shown === 1130 && g.fill === g.p0 && g.div === '골드 III', 'gain at 0 ' + JSON.stringify(g));
    assert.equal(g.left, '골드 II까지 70');
    g = await at(1130, 1150, 0.4); assert(g.ghost && g.shown === 1130 && g.trail === g.p1, 'gain at .4');
    g = await at(1130, 1150, 1.0); assert(g.shown > 1130 && g.shown < 1150 && g.fill > g.p0 && g.fill < g.p1, 'gain halfway ' + JSON.stringify(g));
    g = await at(1130, 1150, 1.6); assert(g.shown === 1150 && g.fill === g.p1 && g.left === '골드 II까지 50', 'gain done ' + JSON.stringify(g));
    // a gain into the next division: this one fills, bursts at 1.15 s, and the next fills from nothing
    g = await at(1190, 1214, 1.0); assert(g.up && g.div === '골드 III' && g.p1 === 1 && g.fill > 0.9 && g.burst === 0, 'up, filling ' + JSON.stringify(g));
    g = await at(1190, 1214, 1.3); assert(g.up && g.div === '골드 II' && g.burst > 0 && g.fill === 0, 'up, burst ' + JSON.stringify(g));
    g = await at(1190, 1214, 2.4); near(g.fill, 0.14, 'up, the new one filled'); assert(g.shown === 1214 && g.left === '골드 I까지 86', 'up done ' + JSON.stringify(g));
    // a loss: the fill drops at once to the new place; the number with the red shown at .3 s; the red drains .95-1.75 s
    g = await at(1150, 1130, 0.1); assert(!g.gain && g.fill === g.p1 && g.shown === 1150 && g.trail === g.p0, 'loss at .1 ' + JSON.stringify(g));
    g = await at(1150, 1130, 0.5); assert(g.shown === 1130 && g.trail === g.p0, 'loss counted at .5');
    g = await at(1150, 1130, 1.8); assert(g.trail === g.p1, 'loss drained');
    // out of a division by a loss: the one below, the red from the top
    g = await at(1205, 1188, 0.1); assert(g.down && g.div === '골드 III' && g.p0 === 1 && g.trail === 1, 'down ' + JSON.stringify(g));
    // near the next tier (70% of division I, 1370): its colour and its ball come in, the ball rising with the fill
    g = await at(1350, 1380, 0); assert(!g.near && g.paint === 0, 'not near yet ' + JSON.stringify(g));
    g = await at(1350, 1380, 1.6); assert(g.near && g.paint > 0.3 && g.paint < 0.4, 'near ' + JSON.stringify(g));
    // the top tier: one undivided ring, always full, nothing next
    g = await at(2100, 2130, 2); assert(g.p0 === 1 && g.p1 === 1 && !g.near && g.left === '최고 등급' && g.div === '프로', 'top tier ' + JSON.stringify(g));

    // ---- the receipt's money lines: the slate's, copied, and copied again when the vault's word changes them
    const money = () => page.evaluate(() => [...document.querySelectorAll('#rcMoney .r')].map(r => r.textContent));
    await page.evaluate(() => {
      const d = __dp8, o = d.ranked.on = { seat: 0, kind: 'ranked', mode: 'four', dama: 1100, t0: Date.now(), opp: { name: 'B' }, flushing: true,
        result: { winner: 0, coins: [240, 0], dama: [1112, 1088] } };
      d.st.screen = 'result'; d.ranked.paint();
      d.receipt.paint({ me: 0, kind: 'win', stamp: '승리', sub: 'A', mode: '4구 · 랭킹전', opp: 'B (골드)', innings: 12, time: '8:05', table: 3, stats: [['득점', 5]], score: '5 : 3', name: 'A' });
    });
    assert.deepEqual(await money(), ['코인+240', '레이팅1100 → 1112 (+12)']);
    assert.equal(await page.evaluate(() => document.querySelector('#rcpt .tot').textContent), '합계5 : 3');
    // (the vault's own word a moment later: the rating as the vault keeps it, and the 승급전 the game began)
    await page.evaluate(() => {
      const d = __dp8, o = d.ranked.on; o.vaultSeen = true;
      Object.defineProperty(d.net, 'me', { configurable: true, get: () => ({ damas: { carom: 1099 }, promo: { carom: { to: 3, w: 0, l: 0 } }, promoLast: { f: 'carom', what: 'promo', at: o.t0 + 1 } }) });
      d.ranked.paint();
    });
    await page.waitForTimeout(50);   // (the receipt follows the slate by its MutationObserver)
    assert.deepEqual(await money(), ['코인+240', '레이팅1100 → 1099 (-1)', '승급전플래티넘 승급전 시작 · 3판 2선승']);
    // a friend's game: only the coins
    await page.evaluate(() => { const o = __dp8.ranked.on; o.kind = 'invite'; __dp8.ranked.paint(); });
    await page.waitForTimeout(50);
    assert.deepEqual(await money(), ['코인+240']);
    assert.deepEqual(errors, []);
    console.log('result: the rating gauge by division (gain, a division reached, loss, a division lost, near the next tier, the top) and the receipt\'s money lines passed');
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
