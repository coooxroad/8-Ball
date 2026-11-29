/* Desktop text at normal and fractional Windows scaling, plus native HiDPI and phone controls.
   Run after sh web/build.sh. The live server is blocked by harness.js. */
const assert = require('assert');
const { open } = require('./harness.js');

(async () => {
  let native;
  for (const [w, h, dpr] of [[1280, 800, 2], [1280, 800, 1], [1280, 800, 1.25], [1920, 1080, 1], [412, 860, 3]]) {
    const { browser, page, errors } = await open(w, h, dpr, {
      init: () => localStorage.setItem('dp8.prefs', JSON.stringify({ v: 2, how: true, names: ['플레이어 1', '플레이어 2'] })),
    });
    try {
      const settle = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      const tap = async locator => { const b = await locator.first().boundingBox(); assert(b); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await settle(); };
      if (w === 1280 && dpr === 2) {
        // Observe the tap itself. Waiting for fullscreenchange alone misses the
        // all-black interval between the request and the browser's acknowledgement.
        await page.locator('#dkFull').evaluate(button => {
          button.addEventListener('click', () => {
            window.menuVisibleAtTap = ['deskPlane', 'dkCards', 'dkProps', 'dkBeams'].every(id => {
              const el = document.getElementById(id);
              return el.offsetWidth > 0 && getComputedStyle(el).visibility === 'visible';
            });
          }, { once: true });
        });
        await page.locator('#dkFull').tap();
        assert(await page.evaluate(() => window.menuVisibleAtTap), 'the menu must remain painted during the fullscreen request');
        await page.waitForFunction(() => document.fullscreenElement && !document.getElementById('app').classList.contains('resizing'));
        const row = page.locator('.mn-row');
        // Compare the stationary wood just under the bar on the side that went
        // black in the tablet recording, while the independently scrolling row moves.
        const bar = await page.locator('#deskBar').boundingBox();
        const wood = { x: 24, y: Math.ceil(bar.y + bar.height) + 2, width: 160, height: 5 };
        const reference = await page.screenshot({ clip: wood });
        for (const end of [true, false, true]) {
          await row.evaluate((r, end) => { r.scrollLeft = end ? r.scrollWidth : 0; }, end);
          await settle();
          const card = page.locator(end ? '.mn-card.k-free' : '.mn-pc');
          assert(await card.evaluate(c => {
            const b = c.getBoundingClientRect();
            return c.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
          }), 'the edge card must remain under the finger');
          assert(reference.equals(await page.screenshot({ clip: wood })), 'scrolling changed the stationary wood');
        }
        const boundedRipple = await page.locator('.mn-card.k-free').evaluate(c => {
          const b = c.getBoundingClientRect();
          c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: b.x + b.width / 2, clientY: b.y + 8, pointerType: 'touch' }));
          const ink = c.querySelector('.fx-rip');
          window.dispatchEvent(new PointerEvent('pointercancel'));
          return ink && ink.offsetWidth === c.clientWidth && ink.offsetHeight === c.clientHeight;
        });
        assert(boundedRipple, 'the swipe ripple raster must fit inside its card');
        await page.locator('#dkSet').tap();
        assert.equal(await page.locator('#sheetTitle').innerText(), '설정');
        await page.locator('#sheetX').click();
        await page.locator('#dkFull').tap();
        await page.waitForFunction(() => !document.fullscreenElement && !document.getElementById('app').classList.contains('resizing'));
      }
      // Compare the table opening with the native-density layout, including the ranked-search strip.
      // (the cards open: the three ways come out of the middle and settle before one is tapped)
      // (플레이's menu: the card row on a wide screen - the card brought into view first; the desk's boards when upright)
      if (await page.evaluate(() => document.getElementById('desk').classList.contains('menu'))) {
        await page.evaluate(() => { const c = document.querySelector('.mn-card[data-k="friend"]'); const r = c.closest('.mn-row'); r.scrollLeft = c.offsetLeft - (r.clientWidth - c.offsetWidth) / 2; }); await page.waitForTimeout(300);
        await tap(page.locator('.mn-card[data-k="friend"]'));
      } else await tap(page.locator('[data-b="friend"]'));
      await page.waitForTimeout(1300);
      // (headless frames are slow: the cards' coming out is finished by hand, else the tap lands on whichever card is passing)
      if (await page.locator('[data-b="way-local"]').count()) { await page.evaluate(() => document.getAnimations().forEach(a => { if (/unfoldIn|flyAway/.test(a.animationName || '')) a.finish(); })); await tap(page.locator('[data-b="way-local"]')); await page.waitForTimeout(800); }
      if (await page.locator('#dkSlate .dk-seg button', { hasText: '한 기기에서' }).count()) await tap(page.locator('#dkSlate .dk-seg button', { hasText: '한 기기에서' }));
      await tap(page.locator('#dkRail .dk-rb', { hasText: '8볼' }));
      const measure = () => page.evaluate(() => {
        const d = document.querySelector('#desk'), p = document.querySelector('#deskPlane'), g = document.querySelector('#gl');
        const s = +document.querySelector('#app').style.getPropertyValue('--desk-density');
        return { density: s, w: d.clientWidth, h: d.clientHeight, pixels: d.clientWidth * d.clientHeight * (s * devicePixelRatio) ** 2,
          hole: p.style.clipPath.match(/-?\d+(?:\.\d+)?px/g).map(Number.parseFloat), canvas: [g.width, g.height] };
      });
      const plain = await measure();
      await page.evaluate(() => { document.querySelector('#app').classList.add('rk'); dispatchEvent(new Event('resize')); });
      await page.waitForTimeout(180); await settle();
      const ranked = await measure();
      await page.evaluate(() => { document.querySelector('#app').classList.remove('rk'); dispatchEvent(new Event('resize')); });
      await page.waitForTimeout(180); await settle();
      if (w === 1280) {
        if (dpr === 2) native = [plain, ranked];
        else for (const [i, current] of [plain, ranked].entries()) {
          assert(Math.abs(current.w - native[i].w) <= 2 && Math.abs(current.h - native[i].h) <= 2, 'desk layout changed with pixel density');
          assert.equal(current.hole.length, native[i].hole.length);
          current.hole.forEach((v, j) => assert(Math.abs(v - native[i].hole[j]) <= 3, 'table opening shifted at a different pixel density'));
        }
      }
      if (w > 900 && dpr < 2) { assert(plain.density > 1, JSON.stringify(plain)); assert(plain.pixels <= 8e6, JSON.stringify(plain)); }
      else assert.equal(plain.density, 1);
      // Compare at the same DPR: WebGL may legitimately have its own per-device pixel budget.
      const independent = await page.evaluate(() => {
        const app = document.querySelector('#app'), cv = document.querySelector('#gl'), before = [cv.width, cv.height];
        const density = app.style.getPropertyValue('--desk-density');
        app.style.setProperty('--desk-density', '1'); __dp8.scene.resize(true);
        const after = [cv.width, cv.height]; app.style.setProperty('--desk-density', density);
        return { before, after };
      });
      assert.deepEqual(independent.after, independent.before, 'HTML density changed the WebGL buffer');
      await tap(page.locator('.dk-tab[data-t="gear"]'));
      await tap(page.locator('#dkRail .dk-rb', { hasText: '테이블' }));
      await page.waitForFunction(() => document.querySelector('#dkHead').textContent.includes('테이블'));
      await page.evaluate(() => document.fonts.ready);
      const name = await page.locator('.dk-card .nm').first().innerText();
      await tap(page.locator('.dk-card').first());
      // (opened, the name is in the tray's head - copy audit 04-05 - and the X there goes back)
      await page.waitForFunction(n => (document.querySelector('#dkHead h2') || {}).textContent === n, name);
      await tap(page.locator('#dkHead .dk-x'));
      await page.locator('.dk-cards').evaluate(n => { n.scrollTop = n.scrollHeight; }); await settle();
      await tap(page.locator('.dk-card').last());
      await page.waitForFunction(() => !!document.querySelector('#dkHead .dk-x'));
      // Resizing across the compact breakpoint must release the extra raster density.
      if (dpr === 1) {
        await page.setViewportSize({ width: 412, height: 860 });
        await page.waitForFunction(() => document.querySelector('#app').classList.contains('compact') && +document.querySelector('#app').style.getPropertyValue('--desk-density') === 1);
      }
      assert.equal(errors.length, 0, errors.join('\n'));
      console.log(`${w}x${h} @${dpr}: table alignment, raster budget, card taps and scrolling passed`);
    } finally { await browser.close(); }
  }
})().catch(e => { console.error(e); process.exit(1); });
