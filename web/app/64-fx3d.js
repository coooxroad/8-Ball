/* ================= 3D moments: 케이스 (랙 브레이크) and 돌파 (owner 12-06: '그래픽 훨씬 높이고, AI 티 안 나게') =================
   What made the 2D ones read as generic (owner: '등급 써져 있는 거랑 연출에서 AI 티'): glowing gradient words on glowing
   plates, everything lit at once, sparks flung evenly round a point. These are made instead the way the references do it
   (Overwatch's boxes: light leaking first, the show held back so the wait builds; Marvel Snap: one black-and-white impact
   frame and square debris at the hit, after the anime 'impact frames' and Yutaka Nakamura's cubes; Brawl Stars' drops: the
   rarity climbing step by step):
     - a real small 3D scene of its own (three.js, its own canvas): a lamp over a felt box with wooden rails, light that
       comes from somewhere, soft shadows, glossy balls with the room in their highlights;
     - the game's own physics for the break (physics.js on a small table: every ball where it really goes, its clack its own);
     - the hit: two impact frames (inverted, then hard black and white), the camera kicked, square debris, a ring on the cloth;
     - the words: a set title (rarity name in a heavy slanted face with a hard two-step extrusion, its English small and
       spaced above, a rule drawn under it), wiped in from the left - no glow, no plate (fx3d.title). */
const fx3d = {
  RAR_EN: ['COMMON', 'RARE', 'EPIC', 'LEGENDARY', 'MYTHIC', 'ULTIMATE', 'SECRET'],
  // the stage: an overlay with a WebGL canvas and a layer for words; update(dt, t) each frame until close()
  open(label, update) {
    const box = el('div', { id: 'fx3d', role: 'dialog', 'aria-label': label }), cv = el('canvas'), ui = el('div', { class: 'ui' });
    box.append(cv, ui); document.body.appendChild(box);
    const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.setClearColor(0x000000, 0);
    const S = new THREE.Scene(), C = new THREE.PerspectiveCamera(38, 1, 0.02, 20); C.up.set(0, 0, 1);
    // the room in the highlights: a dark dome with a few soft boxes (a lamp, two windows), blurred into an environment
    { const es = new THREE.Scene(), dome = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 12), new THREE.MeshBasicMaterial({ color: 0x0c0d10, side: THREE.BackSide })); es.add(dome);
      const panel = (w, h, x, y, z, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
      panel(2.2, 2.2, 0, 0, 4.2, 0xfff0d8); panel(1.4, 3, -3.8, 1.5, 1.6, 0x6a7a90); panel(1, 2.4, 3.6, -2, 1.2, 0x3a3020);
      const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(es, 0.04).texture; pm.dispose(); }
    let raf = 0, gone = false, t0 = performance.now(), last = t0, W = 1, H = 1;
    const size = () => { const r = box.getBoundingClientRect(); W = r.width; H = r.height; R.setSize(W, H, false); C.aspect = W / H; C.updateProjectionMatrix(); }; size();
    const onR = () => size(); addEventListener('resize', onR);
    const st = { box, ui, cv, R, S, C, get W() { return W; }, get H() { return H; }, t: 0, impact: 0,
      close() { if (gone) return; gone = true; cancelAnimationFrame(raf); removeEventListener('resize', onR); box.classList.add('out'); setTimeout(() => { box.remove(); R.dispose(); S.traverse(o => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => { for (const k of ['map', 'emissiveMap', 'roughnessMap']) if (x[k]) x[k].dispose(); x.dispose(); }); }); }, 320); },
      get gone() { return gone; },
      // two impact frames: inverted, then hard black and white (each one frame)
      hit() { st.impact = 2; },
      // straight on to time t (a tap that skips)
      skip(t) { t0 = last - t * 1000; },
    };
    const frame = now => {
      if (gone) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; st.t = (now - t0) / 1000;
      cv.style.filter = st.impact === 2 ? 'invert(1) grayscale(1) contrast(4)' : st.impact === 1 ? 'grayscale(1) contrast(5) brightness(1.25)' : ''; if (st.impact > 0) st.impact--;
      update(dt, st.t); if (gone) return;
      R.render(S, C); raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return st;
  },
  // a canvas texture (sRGB)
  tex(c, rep) { const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); } return t; },
  canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; },
  // the felt: a colour with fine fibres
  felt(col) { const c = fx3d.canvas(256, 256), g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, 256, 256); const id = g.getImageData(0, 0, 256, 256), d = id.data;
    for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 18; d[i] += n; d[i + 1] += n; d[i + 2] += n; } g.putImageData(id, 0, 0); return fx3d.tex(c, 6); },
  // dark wood with its grain
  wood() { const c = fx3d.canvas(512, 64), g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 64); q.addColorStop(0, '#3a1c0c'); q.addColorStop(0.5, '#5a2e14'); q.addColorStop(1, '#2e1608'); g.fillStyle = q; g.fillRect(0, 0, 512, 64);
    for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${20 + Math.random() * 40},${8 + Math.random() * 14},0,${0.25 + Math.random() * 0.35})`; g.lineWidth = 0.5 + Math.random() * 1.5; g.beginPath(); const y = Math.random() * 64; g.moveTo(0, y); for (let x = 0; x <= 512; x += 32) g.lineTo(x, y + Math.sin(x / 60 + i) * 3); g.stroke(); }
    return fx3d.tex(c); },
  // a pool ball's skin (as the game's classic set: scene/30-balls.js)
  ballTex(n) {
    const W = 512, H = 256, c = fx3d.canvas(W, H), g = c.getContext('2d'), ivory = '#f4efe2', col = ballCss(n);
    if (n === 0) { g.fillStyle = ivory; g.fillRect(0, 0, W, H); g.fillStyle = '#c8201b'; for (const u of [0.25, 0.75]) { g.beginPath(); g.arc(u * W, H / 2, 9, 0, 7); g.fill(); } return fx3d.tex(c); }
    const stripe = n > 8; g.fillStyle = stripe ? ivory : col; g.fillRect(0, 0, W, H); if (stripe) { g.fillStyle = col; g.fillRect(0, H * 0.25, W, H * 0.5); }
    for (const u of [0.25, 0.75]) { g.fillStyle = ivory; g.beginPath(); g.arc(u * W, H / 2, 0.5 / Math.PI * H, 0, 7); g.fill(); g.fillStyle = '#111'; g.font = `bold ${n > 9 ? 42 : 52}px "Helvetica Neue",Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), u * W, H / 2 + 3); }
    return fx3d.tex(c);
  },
  stick() {
    const c = fx3d.canvas(32, 1024), g = c.getContext('2d'), band = (a, b, col) => { g.fillStyle = col; g.fillRect(0, a * 1024, 32, (b - a) * 1024); };
    // (v runs butt (0) to tip (1) on the canvas's height, top = tip)
    const sh = g.createLinearGradient(0, 0, 32, 0); sh.addColorStop(0, '#e9d3a6'); sh.addColorStop(0.5, '#f6e6c4'); sh.addColorStop(1, '#d9bf8c');
    band(0, 0.012, '#2f6fd0'); band(0.012, 0.03, '#f4f1ea'); g.fillStyle = sh; g.fillRect(0, 0.03 * 1024, 32, 0.47 * 1024); band(0.5, 0.512, '#c8ccd2');
    band(0.512, 0.72, '#2a1208'); g.fillStyle = '#e9d3a6'; for (let i = 0; i < 4; i++) { const x = i * 8 + 2; g.beginPath(); g.moveTo(x, 0.52 * 1024); g.lineTo(x + 3, 0.66 * 1024); g.lineTo(x + 6, 0.52 * 1024); g.fill(); }
    band(0.72, 0.725, '#c8ccd2'); band(0.725, 0.88, '#141416'); for (let y = 0.725; y < 0.88; y += 0.004) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, y * 1024, 32, 1); }
    band(0.88, 0.885, '#c8ccd2'); band(0.885, 0.985, '#3a1a0a'); band(0.985, 1, '#0a0a0a');
    const t = fx3d.tex(c); t.flipY = false;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0145, 1.45, 24, 1), new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.15 }));
    m.castShadow = true; m.rotation.z = Math.PI / 2; const o = new THREE.Group(); m.position.x = -0.725; o.add(m); return o;   // o's origin at the tip, the stick behind it along -x
  },
  ballMat(map, col) { return new THREE.MeshPhysicalMaterial({ map: map || null, color: col == null ? 0xffffff : col, roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.1 }); },
  // square debris (Nakamura's cubes): n boxes flung from p, tumbling, falling to z = floor and lying there
  cubes(S, n, cols, size) {
    const geo = new THREE.BoxGeometry(1, 1, 1), mat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.1, emissive: 0x000000 }), m = new THREE.InstancedMesh(geo, mat, n);
    const P = [], col = new THREE.Color(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), Sc = new THREE.Vector3();
    for (let i = 0; i < n; i++) { col.set(cols[i % cols.length]); m.setColorAt(i, col); P.push({ x: 0, y: 0, z: -1, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, s: size * (0.35 + Math.random() * 0.9), on: false }); }
    m.instanceColor.needsUpdate = true; S.add(m);
    const api = {
      burst(p, sp, up) { for (const q of P) { const a = Math.random() * Math.PI * 2, e = Math.random() * 0.9 + 0.15, v = sp * (0.4 + Math.random() * 0.8); q.x = p.x; q.y = p.y; q.z = p.z; q.vx = Math.cos(a) * Math.cos(e) * v; q.vy = Math.sin(a) * Math.cos(e) * v; q.vz = Math.sin(e) * v * (up || 1); q.wx = (Math.random() - 0.5) * 30; q.wy = (Math.random() - 0.5) * 30; q.wz = (Math.random() - 0.5) * 30; q.on = true; } },
      step(dt, floor) {
        for (let i = 0; i < P.length; i++) { const q = P[i];
          if (q.on) { q.vz -= 9.8 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.rx += q.wx * dt; q.ry += q.wy * dt; q.rz += q.wz * dt;
            if (q.z < floor + q.s / 2) { q.z = floor + q.s / 2; q.vz *= -0.3; q.vx *= 0.6; q.vy *= 0.6; q.wx *= 0.5; q.wy *= 0.5; q.wz *= 0.5; } }
          E.set(q.rx, q.ry, q.rz); Q.setFromEuler(E); V.set(q.x, q.y, q.on ? q.z : -5); Sc.setScalar(q.s); M.compose(V, Q, Sc); m.setMatrixAt(i, M); }
        m.instanceMatrix.needsUpdate = true;
      },
    };
    api.step(0, 0); return api;
  },
  // a ring on the cloth racing out from p (a thin flat torus, additive), and streaks thrown up and out (thin boxes along their way)
  ring(S, col) { const m = new THREE.Mesh(new THREE.RingGeometry(0.965, 1, 128), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; S.add(m);
    let t0 = -1; return { go(p, t) { m.position.set(p.x, p.y, p.z); t0 = t; m.visible = true; }, step(t, r1 = 1.2, dur = 0.55) { if (t0 < 0) return; const k = (t - t0) / dur; if (k >= 1) { m.visible = false; t0 = -1; return; } const e = 1 - Math.pow(1 - k, 3); m.scale.setScalar(0.02 + r1 * e); m.material.opacity = Math.pow(1 - k, 1.5); } }; },
  streaks(S, n, col, len = 1) {
    const geo = new THREE.BoxGeometry(1, 1, 1), mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), m = new THREE.InstancedMesh(geo, mat, n);
    const P = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), Sc = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), D = new THREE.Vector3(); S.add(m); let t0 = -1;
    for (let i = 0; i < n; i++) P.push({ dx: 0, dy: 0, dz: 0, sp: 0, l: 0 });
    return { go(p, t, sp) { t0 = t; this.p = Object.assign({}, p); for (const q of P) { const a = Math.random() * Math.PI * 2, e = Math.random() * 1.1; q.dx = Math.cos(a) * Math.cos(e); q.dy = Math.sin(a) * Math.cos(e); q.dz = Math.sin(e); q.sp = sp * (0.5 + Math.random()); q.l = 0.3 + Math.random() * 0.5; } },
      step(t) { const dt = t - t0; for (let i = 0; i < n; i++) { const q = P[i], live = t0 >= 0 && dt < q.l; if (!live) { M.makeScale(0, 0, 0); m.setMatrixAt(i, M); continue; }
          const k = dt / q.l, d = q.sp * (1 - Math.exp(-4 * dt)) / 4; D.set(q.dx, q.dy, q.dz); V.set(this.p.x + q.dx * d, this.p.y + q.dy * d, this.p.z + q.dz * d - 0.5 * dt * dt); Q.setFromUnitVectors(X, D); Sc.set((0.05 * (1 - k) + 0.01) * len, 0.003, 0.003); M.compose(V, Q, Sc); m.setMatrixAt(i, M); }
        m.instanceMatrix.needsUpdate = true; } };
  },
  // the set title: '전설' heavy and slanted, LEGENDARY small and spaced above, a rule drawn under; wiped in from the left
  title(ui, r, o = {}) {
    const t = el('div', { class: 'fx-title ' + rcls(r) + (o.cls ? ' ' + o.cls : '') }, [el('small', { text: o.en || fx3d.RAR_EN[r] || '' }), el('b', { text: o.ko || rarName(r) }), el('i', { class: 'rule' }), o.sub ? el('span', { class: 'sub', text: o.sub }) : null]);
    ui.appendChild(t); return t;
  },
};

// ===== 케이스: 랙 브레이크 in 3D (63-case.js caseFx.play) =====
// res: the server's { r, coin, dia, item }
fx3d.rack = function (res) {
  const Rr = res.r, colR = r => cueFx.colour(r), P = createPhysics({ R: 0.028575, HL: 0.52, HW: 0.34, pockets: false }), w = P.makeWorld(16), BR = P.R;
  w.snd = []; w.track = false;
  // the rack: its point toward the cue ball, the balls just apart; the cue ball at the other end
  const apex = 0.1, order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15]; let k = 0;
  const jit = () => (Math.random() - 0.5) * BR * 0.06;
  for (let row = 0; row < 5; row++) for (let i = 0; i <= row; i++, k++) { const b = w.balls[order[k]]; b.x = b.px = apex + row * BR * 1.7325 * 1.012 + jit(); b.y = b.py = (i - row / 2) * BR * 2.012 + jit(); }
  const cueB = w.balls[0]; cueB.x = cueB.px = -0.3; cueB.y = cueB.py = (Math.random() - 0.5) * 0.006; const cueB0x = cueB.x, cueB0y = cueB.y;
  let phase = 'wait', tShot = 0, tBreak = 0, tRest = 0, win = null, tWin = 0, burstAt = 0, simAcc = 0, slow = 1, simT = 0;
  const st = fx3d.open('케이스 열기', update), { S, C, ui } = st;
  // the lamp over the box, and a little fill
  const lamp = new THREE.SpotLight(0xffeccc, 0, 4, 0.55, 0.7, 1.4); lamp.position.set(0, 0, 1.6); lamp.target.position.set(0, 0, 0); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -0.0004; lamp.shadow.radius = 3; S.add(lamp, lamp.target);
  const fill = new THREE.HemisphereLight(0x8090a8, 0x101010, 0.1); S.add(fill);
  const winLight = new THREE.PointLight(0xffffff, 0, 0.5, 2); S.add(winLight);
  // the box: felt, wooden rails, brass corners
  const felt = new THREE.Mesh(new THREE.PlaneGeometry(P.HL * 2 + 0.06, P.HW * 2 + 0.06), new THREE.MeshStandardMaterial({ map: fx3d.felt('#0a3f33'), roughness: 0.95, metalness: 0 })); felt.receiveShadow = true; S.add(felt);
  const woodM = new THREE.MeshStandardMaterial({ map: fx3d.wood(), roughness: 0.45, metalness: 0.05 }), brass = new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.3, metalness: 1 });
  const rail = (x, y, lx, ly) => { const m = new THREE.Mesh(new THREE.BoxGeometry(lx, ly, 0.06), woodM); m.position.set(x, y, 0.03); m.castShadow = m.receiveShadow = true; S.add(m); };
  const rw = 0.07; rail(0, P.HW + rw / 2, P.HL * 2 + rw * 2, rw); rail(0, -P.HW - rw / 2, P.HL * 2 + rw * 2, rw); rail(P.HL + rw / 2, 0, rw, P.HW * 2); rail(-P.HL - rw / 2, 0, rw, P.HW * 2);
  for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.004, rw + 0.004, 0.064), brass); m.position.set(x * (P.HL + rw / 2), y * (P.HW + rw / 2), 0.032); S.add(m); }
  // the balls: the cue ball as it is; the rack sealed - glossy black, numbers unseen
  const geo = new THREE.SphereGeometry(BR, 48, 32), blackM = () => new THREE.MeshPhysicalMaterial({ color: 0x0b0c0f, roughness: 0.12, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04, emissive: 0x000000 });
  const meshes = w.balls.map(b => { const m = new THREE.Mesh(geo, b.id === 0 ? fx3d.ballMat(fx3d.ballTex(0)) : blackM()); m.castShadow = true; S.add(m); return m; });
  const stick = fx3d.stick(); stick.rotation.y = 0.09; S.add(stick); let stickX = 0;
  const cubes = fx3d.cubes(S, 70, [colR(Rr), '#ffffff', colR(Rr), '#20232a'], 0.012), ring = fx3d.ring(S, colR(Rr)), ring2 = fx3d.ring(S, 0xffffff), streaks = fx3d.streaks(S, 40, colR(Rr), 0.6);
  // the camera: from the cue ball's end, high, drawn in at the start
  const camAt = new THREE.Vector3(-0.8, 0, 0.5), look = new THREE.Vector3(0.05, 0, 0), camGo = new THREE.Vector3(), lookGo = new THREE.Vector3(); let kick = 0;
  const hint = el('div', { class: 'fx-hint', text: '탭해서 브레이크' }); ui.appendChild(hint);
  // the rarity's steps (Brawl Stars' drops): a ladder at the side, each rung lit as the ball climbs to it
  const ladder = el('div', { class: 'fx-ladder' }, [1, 2, 3, 4, 5].map(r => el('i', { class: rcls(r), text: rarName(r) }))); ui.appendChild(ladder);
  let level = 0;
  const climbTo = (l, quiet) => { level = l; [...ladder.children].forEach((c, i) => c.classList.toggle('on', i + 1 <= l)); ladder.children[l - 1].classList.add('now'); if (!quiet) { SND.bonus(l - 1, l >= 3); buzz(10 + 6 * l, 80 + 30 * l); } };
  st.box.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (phase === 'wait' && st.t > 0.7) { phase = 'shot'; tShot = st.t; hint.remove(); }
    else if (phase === 'done') st.close();
  });
  function update(dt, t) {
    // the lamp coming on, the camera drawn in
    lamp.intensity = Math.min(1, t / 0.5) * 2.6 + (burstAt && t - burstAt < 0.25 ? 10 * (1 - (t - burstAt) / 0.25) : 0);
    // the stick: a waggle while waiting; on the tap drawn back, then through the cue ball (the strike at the touch), then away
    if (phase === 'wait') stickX = -0.03 - 0.012 * (1 + Math.sin(t * 3.2));
    else if (phase === 'shot') { const s = t - tShot; if (s < 0.16) stickX = -0.03 - 0.1 * (1 - Math.pow(1 - s / 0.16, 2)); else { stickX = -0.13 + 0.13 * Math.pow((s - 0.16) / 0.06, 2); if (s >= 0.22) { stickX = 0; phase = 'break'; tBreak = t; P.strike(w, 0, 6.2, 0, -0.1, 0); } } }
    else if (phase === 'break' || phase === 'roll') { const s = t - tBreak; stickX = s < 0.08 ? 0.025 * s / 0.08 : 0.025 - (s - 0.08) * 0.5; }
    stick.visible = phase === 'wait' || phase === 'shot' || (t - tBreak < 1.2);
    stick.position.set(cueB0x - BR - 0.004 + stickX, cueB0y, BR + 0.004 + (stickX < 0 ? -stickX * Math.sin(0.09) : 0));
    // the physics: in steps of the game's own tick (slowed a moment at the break)
    if (phase === 'break' || phase === 'roll') {
      // (the times here are the table's own - a slow device plays the same break, only slower)
      const since = simT; slow = since < 0.045 ? 1 : since < 0.11 ? 0.2 : 1;
      if (since > 0.045 && !st.hitDone) { st.hitDone = true; st.hit(); kick = 1; SND.ball(5, 0); buzz(40, 255); }
      simAcc += dt * slow; let n = 0; while (simAcc >= TICK && n < 14) { P.step(w, TICK); simAcc -= TICK; simT += TICK; n++; }
      for (const e of w.snd.splice(0)) { if (e.t === 'ball' && e.v > 0.15 && Math.random() < 0.7) SND.ball(Math.min(4, e.v), Math.max(-1, Math.min(1, e.y / 0.4))); else if (e.t === 'rail' && e.v > 0.3) SND.rail(Math.min(3, e.v), 0); }
      phase = 'roll';
      // (no more than 2.6 s of rolling: then let it calm)
      if (since > 2.6) for (const b of w.balls) { b.vx *= 0.88; b.vy *= 0.88; b.wx *= 0.88; b.wy *= 0.88; b.wz *= 0.88; }
      if (P.rest(w) || since > 3.4) {
        phase = 'pick'; tRest = t;
        // the one: the object ball nearest the middle of the box
        win = w.balls.filter(b => b.id && b.on).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0];
      }
    }
    // the chosen one: the others go dark, the lamp narrows onto it, it rises and turns, its colour climbing, then it bursts
    if (phase === 'pick' || phase === 'climb' || phase === 'reveal' || phase === 'done') {
      const s = t - tRest, wm = meshes[win.id];
      for (const b of w.balls) if (b !== win) { const m = meshes[b.id].material; m.color.setScalar(b.id ? 0.04 * Math.max(0.3, 1 - s * 2) : Math.max(0.12, 1 - s * 2)); }
      lamp.angle = 0.55 - 0.36 * Math.min(1, s / 0.6); lamp.target.position.lerp(new THREE.Vector3(win.x, win.y, 0), Math.min(1, dt * 4)); lamp.position.lerp(new THREE.Vector3(win.x * 0.6, win.y * 0.6, 1.3), Math.min(1, dt * 3));
      if (phase === 'pick' && s > 0.45) { phase = 'climb'; tWin = t; }
      if (phase === 'climb' || phase === 'reveal' || phase === 'done') {
        const c = t - tWin, steps = Rr, gap = 0.36, rise = Math.min(1, c / 0.5), up = 1 - Math.pow(1 - rise, 3);
        if (!burstAt) { wm.position.z = BR + 0.09 * up; wm.rotation.z += dt * (2 + 10 * up); wm.rotation.x += dt * 3 * up; }
        const want = Math.min(steps, 1 + Math.floor(Math.max(0, c - 0.45) / gap));
        if (c > 0.45 && want > level) climbTo(want);
        if (level) { const cc = new THREE.Color(colR(level)); wm.material.emissive.copy(cc); wm.material.color.copy(cc).multiplyScalar(0.5); const pulse = 1 - Math.min(1, ((c - 0.45) % gap) / gap); wm.material.emissiveIntensity = 0.03 + 0.16 * pulse; winLight.color.copy(cc); winLight.intensity = 0.6 + 1.6 * pulse; winLight.position.set(win.x, win.y, 0.012); }
        // (a shake as it fills, harder at the top)
        if (!burstAt && level) { const sh = 0.0015 * level * (c - 0.45) / (steps * gap); wm.position.x = win.x + (Math.random() - 0.5) * sh; wm.position.y = win.y + (Math.random() - 0.5) * sh; }
        if (!burstAt && c > 0.45 + steps * gap + 0.2) {
          burstAt = t; phase = 'reveal'; st.hit(); kick = 1.6; SND.blast(); buzz(70, 255); winLight.color.set(colR(Rr));
          const p = { x: win.x, y: win.y, z: wm.position.z }; wm.visible = false; winLight.intensity = 6;
          cubes.burst(p, 1.6, 1.2); ring.go({ x: win.x, y: win.y, z: 0.001 }, t); ring2.go({ x: win.x, y: win.y, z: 0.002 }, t + 0.06); streaks.go(p, t, 1.1);
          setTimeout(() => reveal(), 260);
        }
      }
    }
    cubes.step(dt, 0); ring.step(t, 0.9, 0.6); ring2.step(t, 0.6, 0.45); streaks.step(t);
    if (burstAt) winLight.intensity = 0.9 + 5 * Math.exp(-(t - burstAt) * 3);
    // the balls where the physics has them (the chosen one where its moment has it)
    for (const b of w.balls) { const m = meshes[b.id]; if (!b.on) { m.visible = false; continue; } if (b === win && phase !== 'roll' && phase !== 'break') continue; m.position.set(b.x, b.y, BR + (b.z || 0)); m.quaternion.set(b.q[0], b.q[1], b.q[2], b.q[3]); }
    // the camera: in from above at the start; a kick at each hit; drawn toward the chosen one after
    const ease = Math.min(1, t / 0.9), e2 = 1 - Math.pow(1 - ease, 3);
    if (win && phase !== 'roll') { const b = burstAt ? Math.min(1, (t - burstAt) / 2.5) : 0; camGo.set(win.x - 0.36 - 0.12 * b, win.y * 0.6, 0.24 + 0.16 * b); lookGo.set(win.x + 0.08 * b, win.y, 0.06); } else { camGo.set(-0.8 + 0.1 * (1 - e2), 0, 0.5 + 0.45 * (1 - e2)); lookGo.set(-0.02, 0, 0); }
    // (the frame fitted to the screen: further back on a narrow one)
    const asp = st.W / st.H, tall = Math.max(0, Math.min(1, (1.2 - asp) / 0.6)), fitK = Math.max(1, (1.25 - 0.35 * tall) / asp);
    camGo.z += 0.35 * tall * (win ? 0.4 : 1); camGo.x += 0.12 * tall * (win ? 0 : 1);
    camAt.lerp(camGo, Math.min(1, dt * (win ? 2.2 : 6))); look.lerp(lookGo, Math.min(1, dt * (win ? 2.5 : 6)));
    kick *= Math.pow(0.002, dt);
    C.position.set(look.x + (camAt.x - look.x) * fitK + (Math.random() - 0.5) * 0.03 * kick, look.y + (camAt.y - look.y) * fitK + (Math.random() - 0.5) * 0.03 * kick, look.z + (camAt.z - look.z) * fitK + (Math.random() - 0.5) * 0.02 * kick);
    C.lookAt(look);
  }
  // what was in it, set out over the scene
  function reveal() {
    if (st.gone) return;
    ui.appendChild(el('div', { class: 'fx-scrim' })); const panel = el('div', { class: 'fx-reveal' }); ui.appendChild(panel);
    fx3d.title(panel, Rr, { sub: res.item ? '새 아이템' : '케이스 보상' });
    if (res.item) { const sh = SHELVES[res.item.kind], q = sh && sh.list().find(x => x.id === res.item.id);
      if (q) panel.appendChild(el('div', { class: 'fx-item ' + rcls(q.rarity || 0) }, [el('div', { class: 'pic' }, res.item.kind === 'cue' ? el('img', { class: 'cue', src: `ui/cue-${q.id}.webp`, alt: '' }) : sh.pic(q)), el('b', { text: q.name }), el('small', { text: sh.name })])); }
    else {
      const row = (img, n, cls) => { const b = el('b', { text: '+0' }), e = el('div', { class: 'fx-amt ' + cls }, [el('img', { src: `ui/${img}.webp`, alt: '' }), b]); const t0 = performance.now();
        const f = () => { const p = Math.min(1, (performance.now() - t0) / 700), v = Math.round(n * (1 - Math.pow(1 - p, 3))); b.textContent = '+' + v.toLocaleString('ko-KR'); if (p < 1) { if (Math.random() < 0.5) SND.count(p); requestAnimationFrame(f); } }; setTimeout(() => requestAnimationFrame(f), 250); return e; };
      if (res.coin) panel.appendChild(row('coin', res.coin, 'coin')); if (res.dia) panel.appendChild(row('dia', res.dia, 'dia'));
    }
    setTimeout(() => { if (!st.gone) { SND.reveal(); SND.thud(); } }, 220);
    setTimeout(() => { if (!st.gone) { phase = 'done'; ui.appendChild(el('div', { class: 'fx-hint', text: '탭하면 닫혀요' })); } }, 1300);
  }
  return st;
};

// ===== 돌파 in 3D (60-cue-up.js cueBreakGo): the card under a lamp, cracks with the new colour's light through them; a stop;
// it breaks into lit pieces flung at you; the new card spun in from deep. A tap before it settles: straight there (quiet);
// after: gone. Every motion here a function of the time, so the skip lands where the moment would have.
fx3d.breakthrough = async function (q, from, to, o0, o1) {
  const sec = to >= 6, cf = cueFx.colour(from), ct = sec ? '#ffffff' : cueFx.colour(to), HIT = 1.0, SETTLE = 2.05;
  const img = new Image(); img.src = `ui/cue-${q.id}.webp`; try { await img.decode(); } catch (e) { /* drawn without */ }
  const CW = 1, CH = 1.48, PW = 512, PH = Math.round(512 * CH);
  // the card's face: its frame, its rarity's chip (flat, slanted), the cue across it, its name; black and white for 시크릿
  const face = (r, col, bw) => {
    const c = fx3d.canvas(PW, PH), g = c.getContext('2d'), dark = bw ? '#050505' : '#0b0e14';
    const q1 = g.createLinearGradient(0, 0, PW * 0.4, PH); q1.addColorStop(0, bw ? '#3a3a3a' : `color-mix(in srgb, ${col} 55%, #0b0e14)`); q1.addColorStop(0.55, dark); q1.addColorStop(1, dark);
    g.fillStyle = dark; g.fillRect(0, 0, PW, PH); g.fillStyle = q1; g.fillRect(0, 0, PW, PH);
    // (a fine print of diagonal lines, as on a real card)
    g.strokeStyle = 'rgba(255,255,255,.035)'; g.lineWidth = 2; for (let x = -PH; x < PW; x += 9) { g.beginPath(); g.moveTo(x, PH); g.lineTo(x + PH, 0); g.stroke(); }
    { const lq = g.createRadialGradient(PW * 0.5, PH * 0.45, 10, PW * 0.5, PH * 0.45, PW * 0.62); lq.addColorStop(0, bw ? 'rgba(255,255,255,.22)' : `color-mix(in srgb, ${col} 38%, transparent)`); lq.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = lq; g.fillRect(0, 0, PW, PH); }
    if (img.naturalWidth) { g.save(); g.translate(PW / 2, PH * 0.47); g.rotate(-1.18); if (bw) g.filter = 'grayscale(1) contrast(1.25)'; const L = PH * 1.06, h = L * img.naturalHeight / img.naturalWidth * 1.25;
      g.shadowColor = 'rgba(255,255,255,.55)'; g.shadowBlur = 3; g.drawImage(img, -L / 2, -h / 2, L, h); g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 20; g.shadowOffsetY = 12; g.drawImage(img, -L / 2, -h / 2, L, h); g.restore(); }
    // the frame: a band of its colour, a hairline inside
    g.lineWidth = 22; g.strokeStyle = col; g.strokeRect(11, 11, PW - 22, PH - 22); g.lineWidth = 2; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeRect(25, 25, PW - 50, PH - 50);
    // the chip: a slanted block of the colour, the rarity in the card's dark ink; its English above in small spaced caps
    g.font = `800 46px 'Gothic A1', sans-serif`; const nm = rarName(r), tw = g.measureText(nm).width;
    g.fillStyle = col; g.beginPath(); g.moveTo(22, 62); g.lineTo(60 + tw + 34, 62); g.lineTo(40 + tw + 34, 128); g.lineTo(22, 128); g.closePath(); g.fill();
    g.fillStyle = bw ? '#000' : '#120c04'; g.textBaseline = 'middle'; g.fillText(nm, 40, 97);
    g.font = `600 17px 'Outfit', sans-serif`; g.fillStyle = 'rgba(255,255,255,.75)'; g.letterSpacing = '6px'; g.fillText(fx3d.RAR_EN[r], 42, 44); g.letterSpacing = '0px';
    // the name and the OVR along the foot
    const fq = g.createLinearGradient(0, PH - 190, 0, PH); fq.addColorStop(0, 'rgba(0,0,0,0)'); fq.addColorStop(1, 'rgba(0,0,0,.85)'); g.fillStyle = fq; g.fillRect(22, PH - 190, PW - 44, 168);
    g.fillStyle = '#fff'; g.font = `800 40px 'Gothic A1', sans-serif`; g.textBaseline = 'alphabetic'; g.fillText(q.name, 44, PH - 62);
    g.fillStyle = col; g.fillRect(44, PH - 48, 60, 4);
    return fx3d.tex(c);
  };
  const backFace = () => { const c = fx3d.canvas(PW, PH), g = c.getContext('2d'); g.fillStyle = '#0b0e14'; g.fillRect(0, 0, PW, PH); g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = 2;
    for (let y = 0; y < PH; y += 40) for (let x = (y / 40) % 2 * 20; x < PW; x += 40) { g.beginPath(); g.moveTo(x, y - 14); g.lineTo(x + 14, y); g.lineTo(x, y + 14); g.lineTo(x - 14, y); g.closePath(); g.stroke(); }
    g.lineWidth = 22; g.strokeStyle = ct; g.strokeRect(11, 11, PW - 22, PH - 22); g.fillStyle = ct; g.font = `700 120px 'Outfit', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CUE', PW / 2, PH / 2); return fx3d.tex(c); };
  // the cracks: drawn on a black sheet that lights the face (its emissive map), grown in three goes
  const crackC = fx3d.canvas(PW, PH), cg = crackC.getContext('2d'), crackT = fx3d.tex(crackC), R = (s => () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; })(7);
  const IMP = [PW * 0.52, PH * 0.44], cracks = [];
  for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2 + R() * 0.5; let x = IMP[0], y = IMP[1]; const p = [[x, y]]; for (let j = 0; j < 7; j++) { const b = a + (R() - 0.5) * 0.9, l = 26 + R() * 46; x += Math.cos(b) * l; y += Math.sin(b) * l; p.push([x, y]); } cracks.push({ p, t0: 0.22 + Math.floor(k / 3) * 0.22 + (k % 3) * 0.03 }); }
  let crackDrawn = -1;
  const drawCracks = t => {
    const key = Math.round(Math.min(t, HIT) * 60); if (key === crackDrawn) return; crackDrawn = key;
    cg.fillStyle = '#000'; cg.fillRect(0, 0, PW, PH); cg.lineJoin = cg.lineCap = 'round';
    for (const c of cracks) { const k = Math.max(0, Math.min(1, (t - c.t0) / 0.14)); if (!k) continue; const n = k * (c.p.length - 1);
      const path = () => { cg.beginPath(); cg.moveTo(c.p[0][0], c.p[0][1]); for (let i = 1; i <= Math.ceil(n); i++) { const f = Math.min(1, n - (i - 1)), a = c.p[i - 1], b = c.p[i]; cg.lineTo(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); } };
      cg.strokeStyle = ct; cg.lineWidth = 16; cg.globalAlpha = 0.35; path(); cg.stroke(); cg.globalAlpha = 1; cg.lineWidth = 6; path(); cg.stroke(); cg.strokeStyle = '#fff'; cg.lineWidth = 2.2; path(); cg.stroke(); }
    crackT.needsUpdate = true;
  };
  const fOld = face(from, cf, false), fNew = face(to, ct, sec), fBack = backFace();
  const st = fx3d.open('돌파', update), { S, C, ui, box } = st; C.up.set(0, 1, 0); C.fov = 34; C.updateProjectionMatrix();
  // the light: a key from above left, two rims behind, the crack's light in front
  const key = new THREE.SpotLight(0xfff2e0, 0, 14, 0.42, 0.75, 1.1); key.position.set(-2.2, 3, 4); key.castShadow = false; S.add(key, key.target);
  const rimL = new THREE.DirectionalLight(0xbfd4ff, 0), rimR = new THREE.DirectionalLight(0xffffff, 0); rimL.position.set(-3, 1, -2); rimR.position.set(3, 2, -2); S.add(rimL, rimR);
  const leak = new THREE.PointLight(new THREE.Color(ct), 0, 3, 2); leak.position.set(0.05, 0.1, 0.5); S.add(leak);
  S.add(new THREE.HemisphereLight(0x6a7890, 0x080808, 0.12));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), new THREE.MeshStandardMaterial({ color: 0x08090b, roughness: 0.5, metalness: 0.3, envMapIntensity: 0.06 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.98; S.add(floor);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(16, 9), new THREE.MeshStandardMaterial({ color: 0x0a0b0e, roughness: 0.95, envMapIntensity: 0.03 })); wall.position.set(0, 2, -2.6); S.add(wall);
  key.target.position.set(0.3, -0.2, -1);
  const edgeM = c => new THREE.MeshStandardMaterial({ color: c, metalness: 0.85, roughness: 0.32 });
  const faceM = (map, cracked) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.38, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08, emissive: cracked ? 0xffffff : 0x000000, emissiveMap: cracked ? crackT : null, emissiveIntensity: 0 });
  const oldFaceM = faceM(fOld, true), backM = faceM(fBack, false);
  const card = new THREE.Mesh(new THREE.BoxGeometry(CW, CH, 0.03), [edgeM(cf), edgeM(cf), edgeM(cf), edgeM(cf), oldFaceM, backM]); S.add(card);
  const newCard = new THREE.Mesh(new THREE.BoxGeometry(CW, CH, 0.03), [edgeM(ct), edgeM(ct), edgeM(ct), edgeM(ct), faceM(fNew, false), backM]); newCard.visible = false; S.add(newCard);
  // the pieces: the card cut into slivers along a shaken grid, each its own small slab, mapped to where it was on the face
  const shards = [], GX = 5, GY = 7, pts = [];
  for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) { const edge = i === 0 || j === 0 || i === GX || j === GY; pts.push([(i / GX - 0.5) * CW + (edge ? 0 : (R() - 0.5) * CW / GX * 0.7), (j / GY - 0.5) * CH + (edge ? 0 : (R() - 0.5) * CH / GY * 0.7)]); }
  const P2 = (i, j) => pts[j * (GX + 1) + i], sideM = edgeM(cf);
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
    const a = P2(i, j), b = P2(i + 1, j), c = P2(i + 1, j + 1), d = P2(i, j + 1), tris = R() < 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
    for (const tri of tris) {
      const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3, sh = new THREE.Shape(tri.map(p => new THREE.Vector2(p[0] - cx, p[1] - cy)));
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }); geo.translate(0, 0, -0.015);
      const pos = geo.attributes.position, uv = geo.attributes.uv; for (let k = 0; k < pos.count; k++) uv.setXY(k, (pos.getX(k) + cx) / CW + 0.5, (pos.getY(k) + cy) / CH + 0.5); uv.needsUpdate = true;
      const m = new THREE.Mesh(geo, [oldFaceM, sideM]); m.visible = false; S.add(m);
      const ix = (IMP[0] / PW - 0.5) * CW, iy = (0.5 - IMP[1] / PH) * CH, dx = cx - ix, dy = cy - iy, dl = Math.hypot(dx, dy) || 1, sp = 1.4 + R() * 2.4 + 1.2 / (0.3 + dl);
      shards.push({ m, cx, cy, vx: dx / dl * sp, vy: dy / dl * sp + 0.6, vz: 1.5 + R() * 4.5, ax: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), w: 3 + R() * 10 });
    }
  }
  // (the debris falls along z: here, a group turned so its z is the scene's up)
  const fall = new THREE.Group(); fall.rotation.x = -Math.PI / 2; S.add(fall);
  const cubes = fx3d.cubes(fall, 60, [ct, '#ffffff', ct, sec ? '#111111' : cf], 0.035), ring = fx3d.ring(S, ct), ring2 = fx3d.ring(S, 0xffffff), streaks = fx3d.streaks(fall, 70, ct);
  // where the new card rests: to the right of the words on a wide screen, above them on a tall one
  const rest = () => st.W / st.H > 1.05 ? { x: 0.62, y: 0.02, s: 0.92 } : { x: 0, y: 0.34, s: 0.78 };
  const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), eo = (x, p = 3) => 1 - Math.pow(1 - cl(x), p), ei = (x, p = 3) => Math.pow(cl(x), p);
  const backE = x => { x = cl(x); const c1 = 1.7, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
  // the sounds and buzzes, each once as the time passes it (none once skipped)
  let quiet = matchMedia('(prefers-reduced-motion: reduce)').matches; const fired = new Set();
  const cues = [[0.02, () => SND.rise(HIT)], ...[0.22, 0.44, 0.66].map((at, k) => [at, () => { SND.crack(k); buzz(8 + k * 6, 80 + k * 50); }]), [HIT, () => { st.hit(); SND.shatter(); buzz(60, 255); }], [HIT + 0.85, () => { SND.reveal(); buzz(30, 200); }], [HIT + 0.9, () => SND.thud()]];
  let shown = false;
  const words = () => {
    if (shown) return; shown = true;
    const wrap = el('div', { class: 'fx-reveal brk' }); ui.appendChild(wrap);
    fx3d.title(wrap, to, { sub: `${rarName(from)} → ${rarName(to)} · 돌파` });
    const b = el('b', { text: String(o0) }), ovr = el('div', { class: 'fx-ovr' }, [el('small', { text: 'OVR' }), el('s', { text: String(o0) }), el('i', { text: '→' }), b]); wrap.appendChild(ovr);
    const t1 = performance.now(), f = () => { const p = Math.min(1, (performance.now() - t1) / 600); b.textContent = String(Math.round(o0 + (o1 - o0) * eo(p))); if (p < 1) requestAnimationFrame(f); else ovr.classList.add('pop'); }; setTimeout(() => requestAnimationFrame(f), 350);
    wrap.appendChild(el('p', { class: 'fx-note', text: sec ? '시크릿 — 이 큐의 강화는 여기까지' : '이 큐의 강화는 여기까지' }));
    setTimeout(() => { if (!st.gone) ui.appendChild(el('div', { class: 'fx-hint', text: '탭하면 닫혀요' })); }, 900);
  };
  if (quiet) st.skip(SETTLE);
  box.addEventListener('pointerdown', e => { e.preventDefault(); if (st.t < SETTLE) { quiet = true; st.skip(SETTLE); } else st.close(); });
  function update(dt, t) {
    for (const [at, f] of cues) if (t >= at && !fired.has(at)) { fired.add(at); if (!quiet) f(); }
    // the lamp up, the camera drawn in as it cracks
    const on = eo(t / 0.35), lr = rest(), fit = Math.max(1, 0.95 / (st.W / st.H));
    key.intensity = 3.2 * on + (t > HIT && t < HIT + 0.3 ? 8 * (1 - (t - HIT) / 0.3) : 0); rimL.intensity = 1.2 * on; rimR.intensity = 0.9 * on;
    const dolly = t < HIT ? 3.3 - 0.55 * ei((t - 0.1) / (HIT - 0.1), 2) : 2.75 + 0.55 * eo((t - HIT) / 1.2);
    C.position.set(0, 0, dolly * fit); C.lookAt(0, 0, 0);
    if (t < HIT) {
      // the old card: up from below, turning a little to the light, shaking harder as it cracks; the light leaking through
      drawCracks(t); const rise = eo(t / 0.4), shake = ei((t - 0.2) / (HIT - 0.2), 2) * 0.012, stop = t > HIT - 0.06;
      card.position.set(Math.sin(t * 83) * shake, -0.25 * (1 - rise) + Math.cos(t * 71) * shake, 0); card.rotation.set(-0.08 * (1 - rise), 0.22 * Math.sin(t * 0.9) * (1 - ei(t / HIT)), 0);
      oldFaceM.emissiveIntensity = 0.4 + 2.6 * ei((t - 0.2) / (HIT - 0.2), 1.5) + (stop ? 2 : 0); leak.intensity = 1.5 * ei((t - 0.2) / (HIT - 0.2)) + (stop ? 3 : 0);
    } else if (card.visible) { card.visible = false; drawCracks(HIT); for (const s of shards) s.m.visible = true; const p = { x: 0.05, y: -0.05, z: 0.1 }; cubes.burst(p, 3.2, 1); streaks.go(p, HIT, 3.4); }
    // the pieces: flung (a moment slowed at the start), turning, gone once past the camera or after a while
    if (t >= HIT) {
      const d = t - HIT, de = d < 0.12 ? d * 0.25 : 0.03 + (d - 0.12);
      for (const s of shards) { const z = s.vz * de; s.m.visible = d < 1.3 && z < C.position.z - 0.3; s.m.position.set(s.cx + s.vx * de, s.cy + s.vy * de - 1.6 * de * de, z); s.m.quaternion.setFromAxisAngle(s.ax, s.w * de); }
      oldFaceM.emissiveIntensity = 3 * Math.max(0, 1 - d / 0.5); leak.intensity = 4 * Math.max(0, 1 - d / 0.6);
      if (!ring.on) { ring.on = 1; ring.go({ x: 0, y: 0, z: -0.05 }, HIT); ring2.go({ x: 0, y: 0, z: -0.04 }, HIT + 0.06); }
      // the new card: spun in from deep, set down where it rests
      const s0 = HIT + 0.25, k = cl((t - s0) / 0.65);
      newCard.visible = t > s0;
      if (newCard.visible) { const e = backE(k); newCard.position.set(lr.x * eo(k, 2), lr.y * eo(k, 2), -7 * (1 - eo(k, 2.2))); newCard.rotation.set(0, (1 - eo(k, 2.6)) * Math.PI * 5 + 0.18 * Math.sin((t - s0) * 0.8) * cl((t - s0 - 0.7) / 0.6) - 0.14 * eo(k), 0); newCard.scale.setScalar(lr.s * (0.6 + 0.4 * e));
        key.position.set(-2.2 + Math.sin(t * 0.7) * 1.4, 3, 4); }
      if (t > SETTLE - 0.15) words();
    }
    cubes.step(Math.min(dt, 0.033), -0.95); ring.step(t, 2.6, 0.42); ring2.step(t, 1.7, 0.34); streaks.step(t);
  }
  return st;
};
