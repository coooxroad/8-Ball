  /* The cushion a ball meets glows a moment (owner 12-05, B: '쿠션에 공이 부딪히면 부딪힌 쿠션 쪽이 은은하게 잠시 발광' -
     in the game, never in its way): a soft warm light laid on the cushion's top where it was struck, as long as a hand,
     brighter the harder it was hit, gone in under half a second. From the app's sound events (90-loop.js: e.t 'rail'),
     on a table's own cushions only (a shaped puzzle table's outline: none). */
  const glows = [];
  let glowTex = null;
  function glowMake() {
    const c = mkCanvas(256, 64), g = c.getContext('2d'), gr = g.createRadialGradient(128, 32, 0, 128, 32, 128);
    gr.addColorStop(0, 'rgba(255,250,230,1)'); gr.addColorStop(0.25, 'rgba(255,226,160,.75)'); gr.addColorStop(0.6, 'rgba(255,190,90,.22)'); gr.addColorStop(1, 'rgba(255,170,60,0)');
    g.setTransform(1, 0, 0, 0.25, 0, 24); g.fillStyle = gr; g.fillRect(0, -96, 256, 256);
    glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace;
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      m.visible = false; m.renderOrder = 5; scene.add(m); glows.push({ m, age: 0, life: 0, a: 0 });
    }
  }
  function railGlow(e, P, shaped) {
    if (!P || !P.CUSHIONS || shaped) return;
    if (!glowTex) glowMake();
    // the cushion struck: the nearest nose line to where the ball touched, the point on it
    let best = null, bd = Infinity, px = 0, py = 0;
    for (const c of P.CUSHIONS) {
      const ax = c.a[0], ay = c.a[1], dx = c.b[0] - ax, dy = c.b[1] - ay, L2 = dx * dx + dy * dy, u = Math.max(0, Math.min(1, ((e.x - ax) * dx + (e.y - ay) * dy) / L2));
      const qx = ax + dx * u, qy = ay + dy * u, d = Math.hypot(e.x - qx, e.y - qy);
      if (d < bd) { bd = d; best = c; px = qx; py = qy; }
    }
    if (!best || bd > P.R * 3) return;
    const k = Math.min(1, e.v / 2.2);
    let q = glows.find(g => !g.m.visible); if (!q) q = glows.reduce((o, g) => g.age / g.life > o.age / o.life ? g : o);
    const ang = Math.atan2(best.b[1] - best.a[1], best.b[0] - best.a[0]), len = 0.16 + 0.12 * k, wid = CW * 1.6;
    q.m.position.set(px + best.o[0] * CW * 0.45, py + best.o[1] * CW * 0.45, 0.0385); q.m.rotation.set(0, 0, ang); q.m.scale.set(len, wid, 1);
    q.a = 0.28 + 0.5 * k; q.age = 0; q.life = 0.3 + 0.25 * k; q.m.material.opacity = q.a; q.m.visible = true; dirty = 3;
  }
  function glowTick(dt) {
    let live = false;
    for (const g of glows) {
      if (!g.m.visible) continue;
      g.age += dt; const u = g.age / g.life;
      if (u >= 1) { g.m.visible = false; continue; }
      // (up fast, then away slowly)
      g.m.material.opacity = g.a * (u < 0.12 ? u / 0.12 : Math.pow(1 - (u - 0.12) / 0.88, 1.6)); live = true;
    }
    return live;
  }
