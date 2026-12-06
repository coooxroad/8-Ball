/* ================= sheets ================= */
function openSheet(title, kids) { $('#sheet').classList.remove('see'); $('#sheetTitle').textContent = title; const b = $('#sheetBody'); b.textContent = ''; for (const k of [].concat(kids)) if (k) b.appendChild(k); $('#sheet').hidden = false; }
function closeSheet() { $('#sheet').hidden = true; }
$('#sheetX').addEventListener('click', () => { SND.tap(); closeSheet(); });
$('#sheet').addEventListener('click', e => { if (e.target === $('#sheet')) closeSheet(); });
const optText = (t, d) => el('span', null, [el('span', { class: 't', text: t }), d ? el('span', { class: 'd', text: d }) : null]);
const flatBtn = (text, fn) => el('button', { class: 'btn flat', text, onclick: () => { SND.tap(); fn(); } });
// a row of choices; when the choices are just on and off, a switch
/* a row of choices; when the choices are just on and off, a switch. A choice marks itself where it is (QA 11-20: every tap
   built the whole sheet again - it blinked empty and its scroll jumped to the top): fn only does what the choice does. */
const segRow = (label, opts, cur, fn) => {
  let now = cur;
  if (opts.length === 2 && opts.every(([v]) => typeof v === 'boolean')) {
    const b = el('button', { class: 'tgl', role: 'switch', 'aria-checked': String(!!now), 'aria-label': label, onclick: () => { SND.tap(); now = !now; b.setAttribute('aria-checked', String(!!now)); fn(now); } }, el('i'));
    return el('div', { class: 'field tglrow' }, [el('div', { class: 'lab', text: label }), b]);
  }
  const bs = opts.map(([v, t]) => el('button', { 'aria-pressed': String(v === now), text: t, onclick: () => { SND.tap(); now = v; bs.forEach((x, i) => x.setAttribute('aria-pressed', String(opts[i][0] === v))); fn(v); } }));
  return el('div', { class: 'field' }, [el('div', { class: 'lab', text: label }), el('div', { class: 'seg' }, bs)]);
};
const note = text => el('p', { class: 'note', text });

function sheetSettings() {
  openSheet('설정', [
    segRow('화면 모드', [['dark', '다크'], ['light', '라이트']], themeNow(), v => { prefs.theme = v; savePrefs(); applyBackdrop(); if (st.screen === 'home') paintHome(); }),
    segRow('소리', [[true, '켬'], [false, '끔']], prefs.sound, v => { prefs.sound = v; savePrefs(); if (v) SND.init(); }),
    segRow('음악', [[true, '켬'], [false, '끔']], prefs.music !== false, v => { prefs.music = v; savePrefs(); MUSIC.setOn(v); }),
    flatBtn('하이라이트 · ' + (reel.STYLES.find(x => x[0] === prefs.edit) || [0, '편집 랜덤'])[1] + ' · 노래 ' + SND.song.list.length + '곡', sheetSong),
    // (경기 효과: the cushion's glow and the close call's zoom - scene/58-glow.js, 41-feel.js; 진동: a reward's buzz - 50-rise.js buzz)
    segRow('경기 효과', [[true, '켬'], [false, '끔']], prefs.feel !== false, v => { prefs.feel = v; savePrefs(); }),
    window.CueAndroid || navigator.vibrate ? segRow('진동', [[true, '켬'], [false, '끔']], prefs.vib !== false, v => { prefs.vib = v; savePrefs(); if (v) buzz(20); }) : null,
    segRow('샷 시간', [[0, '끔'], [30, '30초'], [40, '40초'], [60, '60초']], prefs.shotClock || 0, v => { prefs.shotClock = v; savePrefs(); }),
    // (오발 방지: 80-input.js dialGuard - the bar let go while the dial turns holds the shot for a tap)
    segRow('오발 방지', [[true, '켬'], [false, '끔']], prefs.safeShot !== false, v => { prefs.safeShot = v; savePrefs(); }),
    // (세기를 큐 옆 테이블 위에도: scene/40-cue.js - off unless turned on, owner 11-22)
    segRow('세기 테이블 표시', [[false, '끔'], [true, '켬']], !!prefs.powerTag, v => { prefs.powerTag = v; savePrefs(); scene.invalidate(); }),
    segRow('화질', [['auto', '자동'], ['high', '높음'], ['low', '낮음']], prefs.quality, v => { prefs.quality = v; savePrefs(); scene.setQuality(v); }),
    segRow('초당 프레임 표시', [[false, '끔'], [true, '켬']], prefs.fps, v => { prefs.fps = v; savePrefs(); $('#fps').hidden = !v; }),
    net.on ? el('div', { class: 'field' }, [el('div', { class: 'lab', text: '계정' }), el('div', { class: 'acct-id', text: acctLine() })]) : null,
    // (signing up or in with Google: 57-account.js - also from the name on the top bar, where it is shown)
    net.on ? flatBtn(net.me && net.me.joined ? `회원 · ${net.me.nick || prefs.names[0]}` : '게스트 · 구글로 가입하기', () => account.sheet()) : null,
    net.debug ? flatBtn('디버그', sheetDebug) : null,
    el('div', { class: 'row' }, [flatBtn('크레딧', sheetCredits), flatBtn('약관 · 개인정보', () => window.open('https://danguuu.com/privacy', '_blank', 'noopener'))]),
    note('CUE 4.0'),
  ]);
}
/* 디버그 (owner 11-11): shown only on an account the admin console has put in debug mode (net.debug). Owner 11-21: the
   menu's tryouts (the desk's wood and tray, the old menu, the cards' pictures, the menu's diagnosis, the glass case and
   its dressings) are settled and gone; what is left is what is still being tried - the top rarity's look, the tables of
   other shapes, 아케이드's gauge (아케이드 itself is open to a debug account on the menu). */
function sheetDebug() {
  openSheet('디버그', [
    // (the top rarity's look: 궁극, or 시크릿 to compare - owner 11-21: 35-desk-shelves.js secretLook)
    el('div', { class: 'lab', text: '최고 등급' }),
    el('div', { class: 'seg' }, [[false, '궁극 (스크류바)'], [true, '시크릿 (흑백 글리치)']].map(([v, t]) =>
      el('button', { 'aria-pressed': String(!!prefs.dbgSecret === v), text: t, onclick: () => { prefs.dbgSecret = v; savePrefs(); if (st.screen === 'home') deskPaint(); sheetDebug(); } }))),
    // (a ranked game's rating stage, to see without one - owner 11-22: 50-rise.js)
    el('div', { class: 'lab', text: '레이팅 진척도 미리보기' }),
    el('div', { class: 'seg' }, [['오름', 1494, 1512, 40], ['승급 직전', 1640, 1668, 40], ['거의 승급', 1672, 1694, 40], ['내림', 1512, 1496, 0]].map(([t, a, b, c]) =>
      el('button', { text: t, onclick: () => { closeSheet(); rise.run({ from: a, to: b, coins: c }, () => {}); } }))),
    // (a table of another shape, to see: free practice is played on it - physics.js shape, tables.js TABLE_SHAPES)
    el('div', { class: 'lab', text: '테이블 모양 (자유 연습)' }),
    el('div', { class: 'seg' }, [['', '기본'], ['circle', '원'], ['oval', '타원'], ['penta', '오각'], ['hexa', '육각'], ['bumpy', '울퉁불퉁']].map(([k, t]) =>
      el('button', { 'aria-pressed': String((prefs.shapeTry || '') === k), text: t, onclick: () => { prefs.shapeTry = k || null; savePrefs(); sheetDebug(); } }))),
    // (the puzzles' tables, each built round its outline: tables.js TABLE_OUTLINES - played on in free practice too)
    el('div', { class: 'lab', text: '퍼즐 테이블 (자유 연습)' }),
    el('div', { class: 'seg wrap' }, TABLE_OUTLINES.list.map(t => el('button', { 'aria-pressed': String(prefs.shapeTry === 'outline:' + t.id), text: t.name, onclick: () => { prefs.shapeTry = 'outline:' + t.id; savePrefs(); sheetDebug(); } }))),
    // (대신 치기: this device's own turns played by the computer - a person of a rating, or 100%: a shot found that comes
    // off, with or without 맛세이 and spin, past so many cushions - 50-match.js dbgAuto, ai-worker.js perfectShot)
    el('div', { class: 'lab', text: '대신 치기' }),
    el('div', { class: 'seg' }, [[false, '끄기'], ['rating', '레이팅 봇'], ['perfect', '100%']].map(([v, t]) => el('button', { 'aria-pressed': String((prefs.dbgAuto === true ? 'rating' : prefs.dbgAuto || false) === v), text: t, onclick: () => { prefs.dbgAuto = v; savePrefs(); sheetDebug(); } }))),
    ...(prefs.dbgAuto === 'perfect' ? [
      el('div', { class: 'lab', text: '100% · 맛세이' }), el('div', { class: 'seg' }, [[false, '안 씀'], [true, '꼭 씀']].map(([v, t]) => el('button', { 'aria-pressed': String(!!prefs.dbgMasse === v), text: t, onclick: () => { prefs.dbgMasse = v; savePrefs(); sheetDebug(); } }))),
      el('div', { class: 'lab', text: '100% · 당점' }), el('div', { class: 'seg' }, [[false, '가운데'], [true, '꼭 바꿈']].map(([v, t]) => el('button', { 'aria-pressed': String((prefs.dbgSpin !== false) === v), text: t, onclick: () => { prefs.dbgSpin = v; savePrefs(); sheetDebug(); } }))),
      el('div', { class: 'lab', text: '100% · 최소 쿠션 (캐롬: 수구 · 포켓: 수구가 목적구 전 + 목적구가 포켓 전)' }), el('div', { class: 'seg' }, [0, 1, 2, 3, 4, 5].map(n => el('button', { 'aria-pressed': String((+prefs.dbgCush || 0) === n), text: String(n), onclick: () => { prefs.dbgCush = n; savePrefs(); sheetDebug(); } }))),
    ] : prefs.dbgAuto ? [
      el('div', { class: 'lab', text: `레이팅 봇 · ${+prefs.dbgAutoR || 1100}` }),
      el('div', { class: 'seg wrap' }, [300, 600, 900, 1100, 1300, 1500, 1700, 2000, 2300].map(r => el('button', { 'aria-pressed': String((+prefs.dbgAutoR || 1100) === r), text: String(r), onclick: () => { prefs.dbgAutoR = r; savePrefs(); sheetDebug(); } }))),
      el('input', { type: 'range', min: '100', max: '2600', step: '50', value: String(+prefs.dbgAutoR || 1100), 'aria-label': '대신 치기 레이팅', style: 'width:100%',
        onchange: e => { prefs.dbgAutoR = +e.target.value; savePrefs(); sheetDebug(); } }),
    ] : []),
    // (케이스 연출 - owner 12-06: which one plays, and a try of either with a made-up case of any rarity: nothing given)
    el('div', { class: 'lab', text: '케이스 연출' }), el('div', { class: 'seg' }, [['', '자동 (6승만 랙)'], ['chalk', '초크'], ['rack', '랙']].map(([v, t]) => el('button', { 'aria-pressed': String((prefs.caseFx || '') === v), text: t, onclick: () => { prefs.caseFx = v; savePrefs(); sheetDebug(); } }))),
    el('div', { class: 'lab', text: '케이스 시험 열기 (받는 것 없음)' }), el('div', { class: 'seg wrap' }, [1, 2, 3, 4, 5].map(r => el('button', { text: rarName(r), onclick: () => { closeSheet(); caseFx.play(prefs.caseFx === 'rack' ? 'rack' : 'chalk', { r, coin: [0, 75, 210, 540, 0, 0][r], dia: [0, 0, 0, 3, 20, 60][r], item: null }); } }))),
    // (아케이드's ultimate gauge on the game screen, in any game: 50-match.js paintUlt)
    flatBtn(`궁극기 게이지 미리보기: ${prefs.ultTry ? '켜짐' : '꺼짐'}`, () => { prefs.ultTry = !prefs.ultTry; savePrefs(); paintUlt(); sheetDebug(); }),
    flatBtn('뒤로', sheetSettings),
  ]);
  $('#sheet').classList.add('see');                                   // (docked to one side: the desk shows through)
}
/* 크레딧: what the game uses that others made, with their licenses (owner 11-09) */
function sheetCredits() {
  const item = (what, who, lic, href) => el('div', { class: 'credit' }, [el('b', { text: what }), el('small', { text: `${who} · ${lic}` }),
    href ? el('a', { href, target: '_blank', rel: 'noopener', text: href.replace(/^https:\/\//, '') }) : null]);
  openSheet('크레딧', [
    item('이모티콘 · Fluent Emoji', 'Microsoft Corporation', 'MIT License', 'https://github.com/microsoft/fluentui-emoji'),
    item('3D · three.js', 'three.js authors', 'MIT License', 'https://threejs.org'),
    item('글꼴 · Gothic A1, Outfit', 'HanYang I&C, Rodrigo Fuenzalida', 'SIL Open Font License 1.1', 'https://fonts.google.com'),
    item('글꼴 · Outfit', 'Outfit Project Authors', 'SIL Open Font License 1.1', 'https://fonts.google.com/specimen/Outfit'),
    flatBtn('뒤로', sheetSettings),
  ]);
}
/* The account (07-net.js): which it is, in short, and on how many devices (another device is the same account by signing
   in with the same Google account - 57-account.js; the device codes are gone, owner 11-16). */
const acctLine = () => { const id = net.accountId, n = net.me && net.me.devices; return id ? `${id.slice(0, 4).toUpperCase()}·${id.slice(4, 8).toUpperCase()}${n ? ` · 기기 ${n}대` : ''}` : '아직 없음 (처음 서버에 연결할 때 만들어집니다)'; };
// shown once, to someone new: how to play a shot
function sheetHow() {
  prefs.how = true; savePrefs();
  openSheet('치는 법', [
    // (copy audit 05-02: what to do, not where it is - that differs upright and sideways)
    optText('조준', '테이블을 끌어 조준'),
    optText('치기', '세기 막대를 당겼다 놓아 치기'),
    optText('당점', '흰 공을 눌러 당점 조절'),
    el('button', { class: 'btn cta', text: '시작', onclick: () => { SND.tap(); closeSheet(); } }),
  ].map(k => k.tagName === 'BUTTON' ? k : el('div', { class: 'opt' }, k)));
}
// the best-shot reel: which edit it gets, and the songs it may use (picked from this device and kept on it)
const mmss = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
function sheetSong(busy) {
  const songs = SND.song.list, again = () => sheetSong();
  const listen = async m => { SND.init(); await SND.song.prepare(m.id); SND.song.play(2); setTimeout(() => SND.boom(), 2000); setTimeout(() => SND.song.stop(), 6000); };
  const act = (text, fn) => el('button', { text, onclick: async e => { e.stopPropagation(); SND.tap(); await fn(); } });
  openSheet('하이라이트', [
    el('div', { class: 'lab', text: '편집' }),
    el('div', { class: 'pickrow' }, [['random', '랜덤']].concat(reel.STYLES).map(([id, name]) => el('button', { text: name, 'aria-pressed': String(prefs.edit === id), onclick: () => { SND.tap(); prefs.edit = id; savePrefs(); again(); } }))),
    el('div', { class: 'lab', text: `노래 ${songs.length}/${SND.song.MAX}` }),
    songs.length ? el('div', null, songs.map(m => el('div', { class: 'song' + (m.on ? ' on' : ''), onclick: async () => { SND.tap(); await SND.song.toggle(m.id); again(); } }, [
      el('span', { class: 'chk', text: '✓' }),
      el('div', { style: 'min-width:0' }, [el('div', { class: 'nm', text: m.name }), el('div', { class: 'meta', text: `드롭 ${mmss(m.drop)} · ${Math.round(m.bpm)} BPM` })]),
      el('div', { class: 'acts' }, [act('듣기', () => listen(m)), act('−0.1', async () => { await SND.song.nudge(m.id, -0.1); again(); }), act('+0.1', async () => { await SND.song.nudge(m.id, 0.1); again(); }), act('삭제', async () => { await SND.song.remove(m.id); again(); })]),
    ]))) : note('하이라이트에 깔 노래를 고르세요. 노래는 이 기기에만 저장됩니다.'),
    busy ? note('노래를 읽는 중입니다…') : songs.length < SND.song.MAX ? flatBtn('노래 추가', () => $('#songFile').click()) : null,
    songs.length ? note('체크한 노래 중 하나가 무작위로 나옵니다. 박자가 어긋나면 −0.1 / +0.1초로 맞추세요.') : null,
  ]);
}
$('#songFile').addEventListener('change', async e => {
  const files = Array.from(e.target.files || []); e.target.value = ''; if (!files.length) return;
  sheetSong(true);
  for (const f of files) { try { await SND.song.take(f); } catch (err) { toast(err && err.message === 'full' ? `노래는 ${SND.song.MAX}곡까지 넣을 수 있습니다.` : '이 파일은 읽을 수 없습니다. mp3나 m4a, wav 파일로 해 보세요.', 'foul', 3200); } }
  sheetSong();
});
function sheetName(i, keep) {
  const ai = i === 1 && prefs.vsAI, four = prefs.mode === 'four';
  if (ai && !four) return;
  const input = ai ? null : el('input', { class: 'txt', id: 'nameInput', maxlength: '10', value: keep == null ? prefs.names[i] : keep, 'aria-label': '이름', autocomplete: 'off' });
  let suji = sujiOf(i);
  const save = () => {
    if (input) { const v = input.value.trim().slice(0, 10); if (v && v !== prefs.names[1 - i]) prefs.names[i] = v; }
    if (four) { if (ai) prefs.sujiAI = suji; else prefs.suji[prefs.names[i]] = suji; }
    savePrefs(); closeSheet(); net.renamed(); paintHome();
  };
  if (input) input.addEventListener('keydown', e => { if (e.key === 'Enter') save(); });
  const sj = four ? el('div', { class: 'field' }, [el('div', { class: 'lab', text: '수지 (몇 쳐?)' }), el('div', { class: 'seg' }, SUJI.map(v => el('button', { 'aria-pressed': String(v === suji), text: String(v * 10), onclick: e => { SND.tap(); suji = v; for (const b of e.target.parentNode.children) b.setAttribute('aria-pressed', String(b === e.target)); } }))),
    note('한 번 득점이 10점, 자기 수지만큼 먼저 치면 이깁니다.')]) : null;
  openSheet(ai ? '컴퓨터 수지' : `${i + 1}번 선수`, [input, input ? note('열 글자까지') : null, sj, el('button', { class: 'btn cta', text: '저장', onclick: save })]);
  if (input && !four) setTimeout(() => { try { input.focus(); input.select(); } catch (e) {} }, 60);
}
function sheetPause() {
  openSheet('잠깐 멈춤', [
    el('button', { class: 'btn cta', text: '이어서 하기', onclick: closeSheet }),
    el('div', { class: 'row' }, [flatBtn('설정', sheetSettings)]),
    fullCan() ? el('div', { class: 'row' }, [flatBtn(fullOn() ? '창 모드' : '전체 화면', () => { fullToggle(); closeSheet(); })]) : null,
    // (a ranked game cannot be started again: leaving it gives it up)
    flow === match && match.ctx && match.ctx.online && match.ctx.online.watch ? el('div', { class: 'row' }, [flatBtn('관전 그만', () => { closeSheet(); goHome(true); })])
      : flow === match && match.ctx && match.ctx.online ? el('div', { class: 'row' }, [flatBtn('기권', () => { closeSheet(); ranked.resign(); })])
      : el('div', { class: 'row' }, [flatBtn('다시 시작', () => { closeSheet(); flow.restart(); }), flatBtn('처음으로', () => goHome(true))]),
  ]);
}
