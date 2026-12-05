/* The admin console's script (web/admin.html - kept out of the page: the site's guard (CSP, site/split.cjs) refuses a
   script written in a page). Accounts: find, give or take, set the rating, debug mode, the puzzle ratings (the puzzle tab
   itself: admin-puzzles.js). */
const SERVER = 'https://api.danguuu.com';
const KIND_KO = { cue: '큐', ball: '공', table: '테이블', trail: '궤적' };
const RARITY_KO = ['일반', '고급', '희귀', '영웅', '전설', '시크릿'];
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = n => (n | 0).toLocaleString('ko-KR');
const when = t => t ? new Date(t).toLocaleString('ko-KR', { year: '2-digit', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';
let token = null, pass = null, who = '', catalog = null, cur = null, toastT;

function toast(msg, kind) { const t = $('#toast'); t.textContent = msg; t.className = 'show ' + (kind || ''); clearTimeout(toastT); toastT = setTimeout(() => t.className = '', 2600); }

/* Signed in through Google's account chooser every time (prompt=select_account: '다른 계정 사용' is always on it - Google's
   own button kept to the account it last used, owner 11-10). An access token for 'openid email', an hour long: kept for
   this tab only, and asked for again when it runs out or the server says it is no good. */
try { const s = JSON.parse(sessionStorage.getItem('cueAdmin') || 'null'); if (s && s.exp > Date.now() / 1000 + 60) { token = s.t; who = s.email || ''; } } catch (e) {}

async function api(what, body) {
  const r = await fetch(SERVER + '/v1/admin/' + what, { method: body ? 'POST' : 'GET', headers: Object.assign(pass ? { 'X-Admin-Pass': pass } : { 'X-Admin': token }, { 'Content-Type': 'application/json' }), body: body ? JSON.stringify(body) : undefined }).catch(() => null);
  if (!r) return { ok: false, why: '서버에 연결할 수 없습니다' };
  const j = await r.json().catch(() => ({ ok: false, why: 'bad reply' }));
  const PW = { 'wrong password': '비밀번호가 틀렸습니다', 'locked': '틀린 비밀번호가 많아 15분 동안 막혔습니다', 'no password set': '서버에 관리자 비밀번호가 아직 없습니다 (Cloudflare의 ADMIN_PASSWORD)' };
  if (r.status === 403) { signOut(PW[j.why] || (j.why !== 'not an admin' ? '관리자 기능이 꺼져 있습니다' : j.seen ? `${j.seen} 은(는) 관리자가 아닙니다. 다른 계정을 고르세요.` : `구글이 이 계정의 이메일을 알려주지 않았습니다${j.google ? ` (${j.google})` : ''}`)); }
  return j;
}

async function enter() {
  catalog = await api('catalog'); if (!catalog.ok) return;
  who = catalog.me || who; try { const s = JSON.parse(sessionStorage.getItem('cueAdmin') || 'null'); if (s) { s.email = who; sessionStorage.setItem('cueAdmin', JSON.stringify(s)); } } catch (e) {}
  $('#gate').hidden = true; $('#tabs').hidden = false; tab(currentTab); $('#out').hidden = false; $('#who').textContent = who;
  fillItems(); find('');
}
function signOut(msg) {
  token = null; pass = null; try { sessionStorage.removeItem('cueAdmin'); } catch (e) {}
  $('#app').hidden = true; $('#pzTab').hidden = true; $('#fpTab').hidden = true; $('#tabs').hidden = true; $('#out').hidden = true; $('#who').textContent = ''; $('#gate').hidden = false; $('#gateMsg').textContent = msg || '';
  drawButton();
}
function drawButton() {
  const draw = async () => {
    const cfg = await fetch(SERVER + '/v1/link/google-config').then(r => r.json()).catch(() => null);
    if (!cfg || !cfg.clientId) { $('#gateMsg').textContent = '구글 로그인이 설정되지 않았습니다'; return; }
    const client = google.accounts.oauth2.initTokenClient({ client_id: cfg.clientId, scope: 'openid email https://www.googleapis.com/auth/userinfo.email', prompt: 'select_account',
      error_callback: e => { $('#gateMsg').textContent = e && e.type === 'popup_failed_to_open' ? '팝업이 막혔습니다. 팝업을 허용해 주세요' : e && e.type === 'popup_closed' ? '' : '구글 창을 열 수 없습니다'; },
      callback: async r => {
      if (!r || !r.access_token) { $('#gateMsg').textContent = r && r.error ? '구글: ' + r.error : ''; return; }
      token = r.access_token;
      who = '';   // (whose it is: the server says, with the catalog - it is the one that checks)
      try { sessionStorage.setItem('cueAdmin', JSON.stringify({ t: token, email: who, exp: Date.now() / 1000 + (+r.expires_in || 3600) })); } catch (e) {}
      $('#gateMsg').textContent = ''; enter();
    } });
    $('#gbtn').textContent = '';
    const b = document.createElement('button'); b.className = 'go'; b.textContent = 'Google 계정 선택'; b.style.cssText = 'padding:10px 22px;border-radius:99px';
    b.onclick = () => client.requestAccessToken(); $('#gbtn').appendChild(b);
  };
  if (window.google && google.accounts && google.accounts.oauth2) return draw();
  const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = draw;
  s.onerror = () => { $('#gateMsg').textContent = '구글에 연결할 수 없습니다'; }; document.head.appendChild(s);
}
$('#out').onclick = () => signOut('로그아웃했습니다');
// the tabs: 계정 (this file), 퍼즐 (admin-puzzles.js pzOpen), 페어플레이 (admin-fairplay.js fpOpen)
let currentTab = 'acct';
function tab(t) {
  currentTab = t; $('#app').hidden = t !== 'acct'; $('#pzTab').hidden = t !== 'pz'; $('#fpTab').hidden = t !== 'fp';
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  if (t === 'pz' && typeof pzOpen === 'function') pzOpen();
  if (t === 'fp' && typeof fpOpen === 'function') fpOpen();
}
document.querySelectorAll('#tabs button').forEach(b => { b.onclick = () => tab(b.dataset.tab); });
// (the password is kept in this page only, not stored: a reload asks again)
$('#passForm').onsubmit = e => { e.preventDefault(); const v = $('#pass').value; if (!v) return; pass = v; token = null; $('#pass').value = ''; $('#gateMsg').textContent = ''; enter(); };

async function find(q) {
  const r = await api('find', { q }); const ul = $('#people'); ul.textContent = '';
  if (!r.ok) return toast(r.why || '검색 실패', 'bad');
  if (!r.people.length) { ul.innerHTML = '<li class="muted">찾은 계정이 없습니다</li>'; return; }
  for (const p of r.people) {
    const li = document.createElement('li'); li.dataset.acct = p.acct;
    li.innerHTML = `<div><b>${esc(p.nick || '(이름 없음)')}</b>${p.joined ? '' : ' <span class="muted" style="font-size:12px">게스트</span>'}<div class="id">${p.acct.slice(0, 4).toUpperCase()}·${p.acct.slice(4, 8).toUpperCase()}…</div></div><div style="text-align:right;font-size:13px">${num(p.dama)}<div class="muted" style="font-size:11px">${when(p.seen)}</div></div>`;
    li.onclick = () => open(p.acct); ul.appendChild(li);
  }
}
$('#findForm').onsubmit = e => { e.preventDefault(); find($('#q').value); };
// the shot dataset (server/src/dataset.js): a month's counts, or all its rows as one .jsonl file, read a page at a time
const GAME_KO = { eight: '8볼', nine: '9볼', four: '4구', three: '3구', snooker: '스누커', arcade: '증강' }, KIND_DS = { cpu: '봇', friend: '친구', ranked: '랭크', invite: '초대', standin: '대리' };
$('#dsForm').onsubmit = async e => {
  e.preventDefault(); const month = $('#dsMonth').value.trim() || undefined, out = $('#dsOut'), act = e.submitter && e.submitter.dataset.act;
  if (act !== 'get') {
    const r = await api('dataset', { month, stats: true }); if (!r.ok) return toast(r.why || '실패', 'bad');
    out.innerHTML = `<b>${esc(r.month)}</b> · ` + (r.by.length ? r.by.map(b => `${KIND_DS[b.kind] || b.kind} ${GAME_KO[b.mode] || b.mode} ${num(b.matches)}판 ${num(b.shots)}샷`).join(' · ') + ` · ${(r.by.reduce((t, b) => t + b.bytes, 0) / 1e6).toFixed(1)}MB` : '아직 없음');
    return;
  }
  const lines = []; let after = 0, m = month, more = true;
  while (more) { const r = await api('dataset', { month, after, limit: 200 }); if (!r.ok) return toast(r.why || '실패', 'bad'); m = r.month; for (const row of r.rows) lines.push(JSON.stringify(row)); after = r.next; more = r.more; out.textContent = `${num(lines.length)}판 받는 중…`; }
  const url = URL.createObjectURL(new Blob([lines.join('\n') + '\n'], { type: 'application/x-ndjson' })), a = document.createElement('a');
  a.href = url; a.download = `${m}.jsonl`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); out.textContent = `${num(lines.length)}판 내려받음`;
};

// the puzzles' book (server/src/puzzlebook-core.js): its counts, or every attempt as one .json file for fit.js
$('#pbForm').onsubmit = async e => {
  e.preventDefault(); const out = $('#pbOut'), act = e.submitter && e.submitter.dataset.act;
  if (act !== 'get') { const r = await api('puzzles', { stats: true }); if (!r.ok) return toast(r.why || '실패', 'bad'); out.textContent = `시도 ${num(r.tries)} · 성공 ${num(r.solved)} · 퍼즐 ${num(r.puzzles)}개`; return; }
  const rows = []; let after = 0;
  for (;;) { const r = await api('puzzles', { after, limit: 1000 }); if (!r.ok) return toast(r.why || '실패', 'bad'); rows.push(...r.rows); out.textContent = `${num(rows.length)}개 받는 중…`; if (r.rows.length < 1000) break; after = r.next; }
  const url = URL.createObjectURL(new Blob([JSON.stringify({ rows })], { type: 'application/json' })), a = document.createElement('a');
  a.href = url; a.download = 'puzzle-tries.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); out.textContent = `${num(rows.length)}개 내려받음`;
};

async function open(acct) {
  cur = acct; document.querySelectorAll('#people li').forEach(li => li.classList.toggle('on', li.dataset.acct === acct));
  const r = await api('view', { acct }); if (!r.ok) return toast(r.why === 'no such account' ? '없는 계정입니다' : (r.why || '불러오지 못했습니다'), 'bad');
  show(r);
}
$('#reload').onclick = () => cur && open(cur);

function itemName(kind, id) { const it = (catalog.items[kind] || []).find(q => q.id === id); return it ? it.name : id; }
function show(v) {
  const m = v.me; $('#detail').hidden = false;
  $('#dNick').textContent = m.nick || '(이름 없음)'; $('#dJoined').textContent = m.joined ? '구글 가입' : '게스트';
  $('#dAcct').textContent = cur; $('#sCoin').textContent = num(m.coin); $('#sDia').textContent = num(m.dia); $('#sDama').textContent = num(m.dama);
  $('#sSince').textContent = v.since ? new Date(v.since).toLocaleDateString('ko-KR') : '-'; $('#fDama').value = m.dama;
  $('#fDebug').checked = !!m.debug;
  const rar = (k, id) => ((catalog.items[k] || []).find(q => q.id === id) || {}).rarity || 0;
  // 큐 강화 초기화: the cues with steps or 돌파 on them, and 'all'
  { const ups = v.me.ups || {}, bks = v.me.bks || [], ids = Object.keys(ups).filter(id => (ups[id] || []).some(Boolean)).concat(bks).filter((x, i, a) => a.indexOf(x) === i);
    $('#fReup').innerHTML = ids.length ? `<option value="*">모든 큐 (${ids.length})</option>` + ids.map(id => `<option value="${esc(id)}">${esc(itemName('cue', id))} · +${(ups[id] || [0, 0, 0]).reduce((a, b) => a + b, 0)}${bks.includes(id) ? ' · 돌파' : ''}</option>`).join('') : '<option value="">강화한 큐 없음</option>'; }
  $('#owned').innerHTML = v.bought.length ? v.bought.map(b => `<span class="tag r${rar(b.kind, b.id)}" title="${when(b.at)}">${KIND_KO[b.kind] || b.kind} · ${esc(itemName(b.kind, b.id))}</span>`).join('') : '<span class="muted">없음 (기본 아이템만)</span>';
  const sign = n => n ? `<span class="${n > 0 ? 'plus' : 'minus'}">${n > 0 ? '+' : ''}${num(n)}</span>` : '';
  $('#ledger').innerHTML = '<tr><th>때</th><th>내용</th><th>코인</th><th>다이아</th></tr>' + v.ledger.map(l => `<tr><td>${when(l.at)}</td><td>${esc(l.what)}</td><td>${sign(l.coin)}</td><td>${sign(l.dia)}</td></tr>`).join('');
  $('#adminLog').innerHTML = v.admin.length ? '<tr><th>때</th><th>한 일</th><th>사유</th></tr>' + v.admin.map(a => `<tr><td>${when(a.at)}</td><td>${esc(a.did)}<div class="muted" style="font-size:11px">${esc(a.by)}</div></td><td>${esc(a.why)}</td></tr>`).join('') : '<tr><td class="muted">기록 없음</td></tr>';
  // the puzzle ratings (core.js puzzleTry: r, rd, n tries, w solved, st stars) and the last attempts (a score's stars)
  const P = m.pzr || {}, stars = s => { const v = s === 'o' ? 1 : s === 'x' ? 0 : +s; return v >= 1 ? '★★★' : v >= 0.75 ? '★★' : v > 0 ? '★' : s === 'h' ? '힌트' : '놓침'; };
  $('#pzrOf').innerHTML = '<tr><th></th><th>레이팅</th><th>RD</th><th>시도</th><th>푼 수</th><th>별</th></tr>' + [['four', '4구'], ['pocket', '포켓']].map(([k, n]) => { const q = P[k]; return `<tr><td>${n}</td><td><b>${q ? num(q.r) : '-'}</b></td><td>${q ? Math.round(q.rd) : '-'}</td><td>${q ? num(q.n) : 0}</td><td>${q && q.w != null ? num(q.w) : '-'}</td><td>${q && q.st != null ? num(q.st) : '-'}</td></tr>`; }).join('');
  $('#pzTries').innerHTML = (v.pztries || []).length ? '<tr><th>때</th><th>퍼즐</th><th>결과</th><th>그 뒤 레이팅</th></tr>' + v.pztries.map(t => `<tr><td>${when(t.at)}</td><td>${t.id}</td><td>${stars(t.res)}</td><td>${num(t.r)}</td></tr>`).join('') : '<tr><td class="muted">시도 없음</td></tr>';
  $('#games').innerHTML = v.games.length ? '<tr><th>때</th><th>종류</th><th>모드</th><th>지급</th><th>상태</th></tr>' + v.games.map(g => `<tr><td>${when(g.at)}</td><td>${esc(g.kind)}</td><td>${esc(g.mode)}</td><td>${num(g.paid)}</td><td>${esc(g.status)}</td></tr>`).join('') : '<tr><td class="muted">경기 기록 없음</td></tr>';
}

function fillItems() {
  const k = $('#fKind').value, sel = $('#fItem');
  sel.innerHTML = (catalog.items[k] || []).filter(q => q.rarity > 0).sort((a, b) => a.rarity - b.rarity).map(q => `<option value="${esc(q.id)}">[${RARITY_KO[q.rarity] || q.rarity}] ${esc(q.name)}</option>`).join('');
}
$('#fKind').onchange = fillItems;

const WHY = { 'too much': '한 번에 너무 많습니다', 'not enough': '잔액보다 많이 뺄 수 없습니다', 'no such item': '없는 아이템입니다', 'bad rating': '레이팅 범위를 벗어났습니다', 'bad puzzle rating': '퍼즐 레이팅 범위(100~3500)를 벗어났습니다', 'nothing to do': '바뀐 것이 없습니다 (이미 가지고 있거나 없음)', 'no such account': '없는 계정입니다' };
async function grant(body, what) {
  if (!cur) return;
  if (!confirm(`${$('#dNick').textContent}에게: ${what}\n적용할까요?`)) return open(cur);
  const r = await api('grant', Object.assign({ acct: cur }, body));
  if (!r.ok) return toast(WHY[r.why] || r.why || '실패', 'bad');
  toast('적용했습니다', 'good'); open(cur);
}
$('#payForm').onsubmit = e => {
  e.preventDefault(); const coin = Math.trunc(+$('#fCoin').value || 0), dia = Math.trunc(+$('#fDia').value || 0);
  if (!coin && !dia) return toast('코인이나 다이아를 입력하세요', 'bad');
  grant({ coin, dia, why: $('#fWhy1').value }, `코인 ${coin >= 0 ? '+' : ''}${num(coin)}, 다이아 ${dia >= 0 ? '+' : ''}${num(dia)}`).then(() => { $('#fCoin').value = $('#fDia').value = ''; });
};
$('#itemForm').onsubmit = e => {
  e.preventDefault(); const take = e.submitter && e.submitter.dataset.act === 'take', kind = $('#fKind').value, id = $('#fItem').value;
  if (!id) return;
  grant({ kind, id, take, why: $('#fWhy2').value }, `${KIND_KO[kind]} '${itemName(kind, id)}' ${take ? '회수' : '지급'}`);
};
// debug mode for this account (core.js adminGrant debug): the box shows what the server has; a cancelled change puts it back
$('#fDebug').onchange = e => grant({ debug: e.target.checked, why: '디버그 모드' }, `디버그 모드 ${e.target.checked ? '켜기' : '끄기'}`);
$('#pzrForm').onsubmit = e => {
  e.preventDefault(); const k = $('#fPzK').value, r = Math.round(+$('#fPzR').value);
  if (!Number.isFinite(r) || !$('#fPzR').value) return toast('레이팅을 입력하세요', 'bad');
  grant({ pzr: { k, r }, why: '퍼즐 레이팅' }, `${k === 'four' ? '4구' : '포켓'} 퍼즐 레이팅 ${num(r)}로 설정`).then(() => { $('#fPzR').value = ''; });
};
$('#reupForm').onsubmit = e => {
  e.preventDefault(); const reup = $('#fReup').value, refund = $('#fRefund').checked; if (!reup) return;
  grant({ reup, refund, why: $('#fWhy4').value || '큐 강화 초기화' }, `${reup === '*' ? '모든 큐' : `큐 '${itemName('cue', reup)}'`} 강화·돌파 초기화${refund ? ' (환불)' : ''}`);
};
$('#damaForm').onsubmit = e => {
  e.preventDefault(); const dama = Math.round(+$('#fDama').value);
  if (!Number.isFinite(dama)) return;
  grant({ dama, why: $('#fWhy3').value }, `레이팅 ${num(dama)}로 설정`);
};

if (token) enter(); else drawButton();
