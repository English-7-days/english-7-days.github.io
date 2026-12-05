(() => {
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

function parse(raw) {
  const seen = new Set(); let group = ''; const out = [];
  String(raw || '').split('\n').forEach(l => {
    l = l.trim(); if (!l) return;
    if (l.startsWith('## ')) { group = l.slice(3).replace(/^Група:\s*/, ''); return; }
    const a = l.split('|').map(s => s.trim());
    const k = a[0].toLowerCase();
    if (a.length < 3 || !a[0] || !a[1] || seen.has(k)) return;
    seen.add(k); out.push({ id: k, en: a[0], uk: a[1], pr: a[2], g: group, ex: a[3] || '', exu: a[4] || '' });
  });
  return out;
}
const ALL = parse(window.RAW_SENT);

function parseDlg(raw) {
  const out = []; let cur = null;
  String(raw || '').split('\n').forEach(l => {
    l = l.trim(); if (!l) return;
    if (l.startsWith('## ')) { const m = l.slice(3).split('|'); cur = { day: parseInt(String(m[0]).replace(/\D/g, ''), 10) || 0, topic: (m[1] || '').trim(), title: (m[2] || '').trim(), lines: [] }; cur.n = out.length; out.push(cur); return; }
    const m = /^([AB]):\s*(.*)$/.exec(l); if (!m || !cur) return;
    const a = m[2].split('|').map(s => s.trim());
    if (a.length >= 3 && a[0] && a[1]) cur.lines.push({ sp: m[1], en: a[0], uk: a[1], pr: a[2] });
  });
  return out.filter(d => d.lines.length && d.day);
}
const DLG = parseDlg(window.RAW_DLG);
const DAYS = [...new Set(DLG.map(d => d.day))].sort((a, b) => a - b);
const dayTopic = n => (DLG.find(d => d.day === n) || {}).topic || '';
const dayStart = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function todayNo() {
  if (!S.start) { S.start = ymd(new Date()); save(); }
  const p = S.start.split('-'), s = new Date(+p[0], +p[1] - 1, +p[2]);
  const cal = Math.round((dayStart(new Date()) - s) / 864e5) + 1, nxt = Math.max(0, ...Object.keys(S.les).map(Number)) + 1;
  return Math.min(DAYS.length, Math.max(1, cal, nxt));
}

const KEY = 'english7days.sentences.v1';
let S = { known: {}, les: {}, start: null, theme: null, lk: {}, cp: {}, sec: 'L' };
function topScroll() { window.scrollTo(0, 0); const a = $('#secL'); if (a) a.scrollTop = 0; }
try { Object.assign(S, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Не вдалося зберегти прогрес'); } };

const unknown = () => ALL.filter(i => !S.known[i.id]);
const known = () => ALL.filter(i => S.known[i.id]);
const byId = id => ALL.find(i => i.id === id);
const pickRandom = (l, not) => { const c = l.length > 1 ? l.filter(i => i.id !== not) : l; return c[Math.floor(Math.random() * c.length)]; };

let tab = 'study', shown = 20, learnedShown = 20;

function toast(t) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2200); }

let voice = null;
const FEMALE = /Sonia|Libby|Maisie|Hazel|Susan|Serena|Kate|Martha|Stephanie|Fiona|Female|Amy|Emma|Jenny|Aria|Samantha|Karen|Moira|Tessa|Victoria/i;
const MALE = /Ryan|Thomas|George|Daniel|Arthur|Oliver|James|Male|Alfie|Brian|Guy|Mark/i;
function voiceScore(x) {
  const n = x.name || '', l = (x.lang || '').replace('_', '-');
  if (!/^en/i.test(l) || /dutch|nederland|\bnl\b/i.test(n)) return -1;
  let s = /^en-GB$/i.test(l) ? 100 : /^en-(IE|AU)/i.test(l) ? 30 : 10;
  if (/natural|neural|online/i.test(n)) s += 60;
  if (/Sonia|Libby/i.test(n)) s += 25;
  if (/Google/i.test(n)) s += 25;
  if (/Liam/i.test(n)) s += 200;
  if (MALE.test(n) && !FEMALE.test(n)) s += 45;
  if (FEMALE.test(n)) s -= 45;
  if (/^en-CA$/i.test(l)) s += 60;
  if (/GB|UK|British/i.test(n)) s += 15;
  if (/eSpeak|compact/i.test(n)) s -= 50;
  return s;
}
function pickVoice() { if (!('speechSynthesis' in window)) return; let best = null, bs = 0; for (const x of speechSynthesis.getVoices()) { const s = voiceScore(x); if (s > bs) { bs = s; best = x; } } voice = best; }
if ('speechSynthesis' in window) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
function speak(text) {
  const idx = ALL.findIndex(s => s.en === text);
  if (idx >= 0) {
    if (speak.a) { speak.a.pause(); speak.a = null; }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    const a = new Audio('audio/' + String(idx).padStart(4, '0') + '.mp3?v=6');
    speak.a = a;
    a.onerror = () => { if (speak.a === a) { speak.a = null; speakTts(text); } };
    a.play().catch(() => { if (speak.a === a) { speak.a = null; speakTts(text); } });
    return;
  }
  speakTts(text);
}
function speakTts(text) {
  if (!('speechSynthesis' in window)) return toast('Ваш браузер не підтримує озвучування');
  speechSynthesis.cancel();
  pickVoice();
  const u = new SpeechSynthesisUtterance(text); u.lang = 'en-GB';
  if (voice) { u.voice = voice; u.lang = voice.lang; }
  u.rate = 0.85; u.pitch = 1.0; u.volume = 1;
  speechSynthesis.speak(u);
}

function markKnown(id) { S.known[id] = Date.now(); save(); }
function unmark(id) { delete S.known[id]; save(); }

const LVL = ['A0', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'Native'];
const LVN = { A0: 'з нуля', A1: 'початковий', A2: 'базовий', B1: 'середній', B2: 'вище середнього', C1: 'просунутий', C2: 'майстерність', Native: 'як носії' };
const LC = {};
function parseLv(raw, code) {
  const out = []; let cur = null;
  String(raw || '').split('\n').forEach(l => {
    l = l.trim(); if (!l) return;
    if (l.startsWith('## ')) { const m = l.slice(3).split('|'); const n = parseInt(m[0], 10); cur = { n, key: code + '-' + String(n).padStart(2, '0'), title: (m[1] || '').trim(), items: [] }; out.push(cur); return; }
    const a = l.split('|').map(s => s.trim());
    if (!cur || a.length < 3 || !a[0] || !a[1]) return;
    const j = cur.items.length;
    cur.items.push({ id: cur.key + '-' + String(j + 1).padStart(2, '0'), en: a[0], uk: a[1], pr: a[2], audio: 'audio/l/' + code + '/' + String(cur.n).padStart(2, '0') + '_' + String(j + 1).padStart(2, '0') + '.mp3?v=2' });
  });
  return out;
}
const LP = {};
function getLevel(code, cb) {
  if (LC[code]) return cb(LC[code]);
  if (LP[code]) return LP[code].push(cb);
  LP[code] = [cb];
  window.LV = window.LV || {};
  const fin = v => { LC[code] = v; LP[code].splice(0).forEach(f => f(v)); };
  const done = () => fin(parseLv(window.LV[code], code));
  if (window.LV[code]) return done();
  const s = document.createElement('script'); s.src = 'data/lv/' + code + '.js?v=1'; s.onload = done;
  s.onerror = () => fin(null);
  document.head.appendChild(s);
}
function playUrl(url, text) {
  stopAudio();
  const a = new Audio(url); speak.a = a;
  const fb = () => { if (speak.a === a) { speak.a = null; speakTts(text); } };
  a.onerror = fb; a.play().catch(fb);
}
let ALLL = null, allBusy = false, lvOpen = 0, lvShowKnown = false;
function getAll(cb) {
  if (ALLL) return cb(ALLL);
  let left = LVL.length, fail = false;
  LVL.forEach(c => getLevel(c, ls => {
    if (!ls) fail = true;
    if (--left) return;
    if (fail) return cb(null);
    ALLL = [];
    LVL.forEach((cc, ci) => LC[cc].forEach(l => { l.g = ci * 50 + l.n; ALLL.push(l); }));
    cb(ALLL);
  }));
}
const lvKnownCount = ls => ls.reduce((s, l) => s + l.items.filter(i => S.lk[i.id]).length, 0);
function lvCard(i, learned) {
  return `<div class="row sent" data-id="${esc(i.id)}"><button class="sq" data-act="lvSay" aria-label="Озвучити">🔊</button>
  <div class="info"><div class="en big-en">${esc(i.en)}</div><div class="pr">[${esc(i.pr)}]</div><div class="uk">${esc(i.uk)}</div></div>
  ${learned ? '<button class="btn alt" data-act="lvBack">Вчити знову</button>' : '<button class="sq ok" data-act="lvKnow" aria-label="Вже знаю" title="Вже знаю">✓</button>'}</div>`;
}
function lvItem(id) { for (const l of ALLL || []) for (const i of l.items) if (i.id === id) return i; return null; }
function vLv() {
  if (!ALLL) { $('#view').innerHTML = empty(ALLL === null && !allBusy ? 'Не вдалося завантажити уроки. Перевір інтернет.' : 'Завантаження…'); return; }
  if (lvOpen) {
    const l = ALLL.find(x => x.g === lvOpen); if (!l) { lvOpen = 0; return vLv(); }
    const rest = l.items.filter(i => !S.lk[i.id]), kn = l.items.filter(i => S.lk[i.id]);
    const nxt = ALLL.find(x => x.g === l.g + 1);
    let h = `<button class="btn alt" data-act="lvList">← Усі уроки</button><h2 class="grp">Урок ${l.g}: ${esc(l.title)}</h2>`;
    h += rest.length ? rest.map(i => lvCard(i)).join('') : empty('🎉 Урок вивчено!') + (nxt ? `<button class="btn ok more" data-act="lvOpen" data-n="${nxt.g}">Наступний урок →</button>` : '');
    if (kn.length) h += `<button class="btn alt more" data-act="lvToggle">${lvShowKnown ? 'Сховати' : 'Показати'} вивчені (${kn.length})</button>` + (lvShowKnown ? kn.map(i => lvCard(i, true)).join('') : '');
    $('#view').innerHTML = h; return;
  }
  $('#view').innerHTML = ALLL.map(l => {
    const k = l.items.filter(i => S.lk[i.id]).length, fin = k === l.items.length;
    return `<div class="row lesson"><div class="info"><div class="en big-en">Урок ${l.g}</div><div class="uk">${esc(l.title)}</div><div class="pr">${k} / ${l.items.length}</div></div>
    <button class="btn ${fin ? 'alt' : 'ok'}" data-act="lvOpen" data-n="${l.g}">${fin ? '✅ Повторити' : '▶ Вчити'}</button></div>`;
  }).join('');
}
function lvStats() {
  const ls = ALLL || [], t = ls.reduce((s, l) => s + l.items.length, 0), k = lvKnownCount(ls);
  $('#stats').innerHTML = `<span>✅ Вивчено: <b>${k}</b></span><span>📚 Залишилось: <b>${t - k}</b></span><span>Всього: <b>${t}</b></span><span><b>${t ? Math.round(k / t * 100) : 0}%</b></span><div class="bar"><i style="width:${t ? k / t * 100 : 0}%"></i></div>`;
}
window.E7 = { S: () => S, save: () => save(), toast: t => toast(t), esc, getAll, playUrl, stopAudio: () => stopAudio() };

function stats() {
  if (tab === 'lv') return lvStats();
  if (tab === 'dlg') {
    const t = DAYS.length, k = DAYS.filter(n => S.les[n]).length;
    $('#stats').innerHTML = `<span>✅ Уроків пройдено: <b>${k}</b></span><span>📅 Відкрито до дня <b>${todayNo()}</b></span><span>Всього: <b>${t}</b></span><div class="bar"><i style="width:${t ? k / t * 100 : 0}%"></i></div>`;
    return;
  }
  const t = ALL.length, k = known().length;
  $('#stats').innerHTML = `<span>✅ Вивчено: <b>${k}</b></span><span>📚 Залишилось: <b>${t - k}</b></span><span>Всього: <b>${t}</b></span><span><b>${t ? Math.round(k / t * 100) : 0}%</b></span><div class="bar"><i style="width:${t ? k / t * 100 : 0}%"></i></div>`;
}

const empty = t => `<div class="empty">${t}</div>`;
const done = () => empty('🎉 Усі речення вивчено! Повертай забуті у вкладці «Вивчені».');

function cardHtml(i, learned) {
  return `<div class="row sent" data-id="${esc(i.id)}"><button class="sq" data-act="say" aria-label="Озвучити">🔊</button>
  <div class="info"><div class="en big-en">${esc(i.en)}</div><div class="pr">[${esc(i.pr)}]</div><div class="uk">${esc(i.uk)}</div>${i.ex ? `<div class="pr">${esc(i.ex)} — ${esc(i.exu)}</div>` : ''}</div>
  ${learned ? '<button class="btn alt" data-act="back">Вчити знову</button>' : '<button class="sq ok" data-act="know" aria-label="Вже знаю" title="Вже знаю">✓</button>'}</div>`;
}

function render() {
  document.querySelectorAll('#tabs button').forEach(b =>   b.classList.toggle('on', b.dataset.tab === tab || (b.dataset.tab === 'lv' && tab === 'dlg')));
    $('#wrap').dataset.page = tab === 'lv' || tab === 'dlg' ? 'u' : 'o';
  stats();
  if (tab === 'lv' && !ALLL && !allBusy) { lvShowKnown = false; allBusy = true; getAll(() => { allBusy = false; if (tab === 'lv') render(); }); }
  ({ study: vStudy, learned: vLearned, tr: vTr, listen: vListen, rep: vRep, dlg: vDlg, lv: vLv })[tab]();
}

let openDay = 0;
function dlgAudio(d, j) { return 'audio/d/' + String(d.n).padStart(3, '0') + '_' + j + '.mp3?v=5'; }
function stopAudio() { if (speak.a) { speak.a.onended = speak.a.onerror = null; speak.a.pause(); speak.a = null; } if ('speechSynthesis' in window) speechSynthesis.cancel(); }
function playLines(d, j, one) {
  stopAudio();
  if (j >= d.lines.length) return;
  const a = new Audio(dlgAudio(d, j)); speak.a = a;
  const next = () => { if (speak.a === a) { speak.a = null; if (!one) setTimeout(() => playLines(d, j + 1), 350); } };
  a.onended = next;
  a.onerror = () => { if (speak.a === a) { speak.a = null; speakTts(d.lines[j].en); } };
  a.play().catch(() => { if (speak.a === a) { speak.a = null; speakTts(d.lines[j].en); } });
}
function dlgHtml(d) {
  const lines = d.lines.map((l, j) => `<div class="dl ${l.sp === 'B' ? 'b' : 'a'}"><button class="sq" data-act="dSay" data-d="${d.n}" data-l="${j}" aria-label="Озвучити">🔊</button>
  <div class="info"><div class="en big-en">${esc(l.en)}</div><div class="pr">[${esc(l.pr)}]</div><div class="uk">${esc(l.uk)}</div></div></div>`).join('');
  return `<div class="card dlg"><div class="dh"><h2 class="grp">${esc(d.title)}</h2></div>${lines}
  <div class="actions"><button class="btn alt" data-act="dPlay" data-d="${d.n}">▶ Весь діалог</button></div></div>`;
}
function vDlg() {
  const today = todayNo();
  if (openDay) {
    const ds = DLG.filter(d => d.day === openDay), fin = !!S.les[openDay];
    $('#view').innerHTML = `<button class="btn alt" data-act="dBackList">← Усі уроки</button><h2 class="grp">День ${openDay}: ${esc(dayTopic(openDay))}</h2>${ds.map(dlgHtml).join('')}
    <div class="actions">${fin ? `<button class="btn alt" data-act="dUndo" data-day="${openDay}">Повторити урок знову</button>` : `<button class="btn ok" data-act="dFinish" data-day="${openDay}">✓ Урок пройдено</button>`}</div>`;
    return;
  }
  $('#view').innerHTML = `<div class="hint">Після пройденого уроку одразу відкривається наступний. Доступно до дня ${today}.</div>` + DAYS.map(n => {
    const lock = n > today, fin = !!S.les[n];
    return `<div class="row lesson${lock ? ' lock' : ''}"><div class="info"><div class="en big-en">День ${n}${n === today && !fin ? ' · сьогодні' : ''}</div><div class="uk">${esc(dayTopic(n))}</div></div>
    ${lock ? '<span class="lk" title="Відкриється пізніше">🔒</span>' : `<button class="btn ${fin ? 'alt' : 'ok'}" data-act="dOpen" data-day="${n}">${fin ? '✅ Повторити' : '▶ Почати'}</button>`}</div>`;
  }).join('');
}

function vStudy() {
  const l = unknown();
  if (!l.length) return $('#view').innerHTML = done();
  let g = null, h = '';
  l.slice(0, shown).forEach(i => { if (i.g !== g) { g = i.g; h += `<h2 class="grp">${esc(g)}</h2>`; } h += cardHtml(i); });
  $('#view').innerHTML = h + (l.length > shown ? `<button class="btn alt more" data-act="more">Показати ще (${l.length - shown})</button>` : '');
}
function vLearned() {
  const l = known().sort((a, b) => S.known[b.id] - S.known[a.id]);
  if (!l.length) return $('#view').innerHTML = empty('Поки немає вивчених. Натискай ✓ у вкладці «Вчити».');
  $('#view').innerHTML = l.slice(0, learnedShown).map(i => cardHtml(i, true)).join('') + (l.length > learnedShown ? `<button class="btn alt more" data-act="moreL">Показати ще (${l.length - learnedShown})</button>` : '');
}

// practice modes share one current card
const P = { tr: { cur: null, rev: false }, listen: { cur: null, rev: false }, rep: { cur: null, rev: false } };
function cur(mode) {
  const p = P[mode], l = unknown();
  if (!l.length) { p.cur = null; return null; }
  if (!p.cur || S.known[p.cur.id]) { p.cur = pickRandom(l, p.cur && p.cur.id); p.rev = false; if (mode === 'listen') setTimeout(() => tab === 'listen' && speak(p.cur.en), 150); }
  return p.cur;
}
const revBlock = i => `<div class="big-en">${esc(i.en)}</div><div class="pr">[${esc(i.pr)}]</div><div class="uk">${esc(i.uk)}</div>`;
const ctrl = (mode, showLabel) => P[mode].rev
  ? `<div class="actions"><button class="btn ok" data-act="pKnow">✓ Вже знаю</button><button class="btn alt" data-act="pNext">Ще раз → далі</button></div>`
  : `<div class="actions"><button class="btn" data-act="pShow">${showLabel}</button></div>`;

function vTr() {
  const i = cur('tr'); if (!i) return $('#view').innerHTML = done();
  $('#view').innerHTML = `<div class="card"><div class="hint">Скажи це англійською вголос</div><div class="big">${esc(i.uk)}</div>
  <div class="rev">${P.tr.rev ? revBlock(i) : ''}</div>
  ${P.tr.rev ? '<div class="actions" style="justify-content:center"><button class="btn alt" data-act="sayCur">🔊 Прослухати</button></div>' : ''}</div>${ctrl('tr', 'Показати відповідь')}`;
}
function vListen() {
  const i = cur('listen'); if (!i) return $('#view').innerHTML = done();
  $('#view').innerHTML = `<div class="card"><div class="hint">Послухай і повтори вголос</div>
  <div class="actions" style="justify-content:center"><button class="btn big-btn" data-act="sayCur">🔊 Прослухати</button></div>
  <div class="rev">${P.listen.rev ? revBlock(i) : ''}</div></div>${ctrl('listen', 'Показати текст')}`;
}
function vRep() {
  const i = cur('rep'); if (!i) return $('#view').innerHTML = done();
  $('#view').innerHTML = `<div class="card"><div class="hint">Випадкове невивчене речення</div><div class="big-en">${esc(i.en)}</div><div class="pr">[${esc(i.pr)}]</div>
  <div class="actions" style="justify-content:center"><button class="btn alt" data-act="sayCur">🔊 Прослухати</button></div>
  <div class="rev">${P.rep.rev ? `<div class="uk">${esc(i.uk)}</div>` : ''}</div></div>${ctrl('rep', 'Показати переклад')}`;
}

$('#view').addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, row = el.closest('.row'), id = row && row.dataset.id, p = P[tab];
  const dd = el.dataset.d !== undefined ? DLG.find(x => x.n === +el.dataset.d) : null;
  switch (a) {
    case 'dOpen': if (+el.dataset.day > todayNo()) return; openDay = +el.dataset.day; topScroll(); break;
    case 'dBackList': openDay = 0; stopAudio(); topScroll(); break;
    case 'dSay': playLines(dd, +el.dataset.l, true); return;
    case 'dPlay': playLines(dd, 0, false); return;
    case 'dFinish': S.les[+el.dataset.day] = Date.now(); save(); stopAudio(); openDay = 0; topScroll(); toast('Урок пройдено! Наступний відкрито'); break;
    case 'dUndo': delete S.les[+el.dataset.day]; save(); break;
        case 'lvOpen': lvOpen = +el.dataset.n; lvShowKnown = false; topScroll(); break;
    case 'lvList': lvOpen = 0; stopAudio(); topScroll(); break;
    case 'lvToggle': lvShowKnown = !lvShowKnown; break;
    case 'lvSay': { const i = lvItem(id); if (i) playUrl(i.audio, i.en); return; }
    case 'lvKnow': S.lk[id] = Date.now(); save(); row.remove(); if (document.querySelectorAll('.row.sent').length) { lvStats(); return; } break;
    case 'lvBack': delete S.lk[id]; save(); break;
    case 'say': speak(byId(id).en); return;
    case 'know': markKnown(id); row.remove(); if (document.querySelectorAll('.row').length < Math.min(shown, unknown().length)) render(); else { stats(); document.querySelectorAll('.grp').forEach(h => { if (!h.nextElementSibling || h.nextElementSibling.classList.contains('grp')) h.remove(); }); } return;
    case 'back': unmark(id); row.remove(); stats(); if (!document.querySelector('.row')) render(); return;
    case 'more': shown += 20; break;
    case 'moreL': learnedShown += 20; break;
    case 'sayCur': speak(p.cur.en); return;
    case 'pShow': p.rev = true; if (tab !== 'listen') speak(p.cur.en); break;
    case 'pNext': p.cur = null; break;
    case 'pKnow': markKnown(p.cur.id); p.cur = null; break;
  }
  render();
});
$('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; tab = b.dataset.tab; lvOpen = 0; shown = learnedShown = 20; P.tr.rev = P.listen.rev = P.rep.rev = false; if (speak.a) { speak.a.pause(); speak.a = null; } if ('speechSynthesis' in window) speechSynthesis.cancel(); topScroll(); render(); });
function applyTheme() { document.documentElement.dataset.theme = S.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); }
$('#themeBtn').onclick = () => { S.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; save(); applyTheme(); };
applyTheme();

const ICONS = {
  '🌓': '<circle cx="12" cy="12" r="9"/><path d="M12 3v18" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
  '🔊': '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  '📖': '<path d="M3 5.5C5 4.5 8.5 4.5 12 6.5c3.500-2 7-2 9-1V19c-2-1-5.500-1-9 1-3.500-2-7-2-9-1z"/><path d="M12 6.500V20"/>',
  '✅': '<circle cx="12" cy="12" r="9"/><path d="M8 12.500l3 3 5-6"/>',
  '🔤': '<path d="M3 18l5-12 5 12M5 14h6"/><path d="M15 18v-6a3 3 0 0 1 6 0v6M15 15h6"/>',
  '🎧': '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.500"/><rect x="17" y="14" width="4" height="7" rx="1.500"/>',
  '🔁': '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
  '📅': '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  '📚': '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  '🎉': '<circle cx="12" cy="12" r="9"/><path d="M8 12.500l3 3 5-6"/>',
  '🔒': '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  '▶': '<path d="M7 4l13 8-13 8z" fill="currentColor"/>'
};
const EMO = new RegExp('(' + Object.keys(ICONS).join('|') + ')\\uFE0F?', 'g');
function iconize(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), hit = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) { EMO.lastIndex = 0; if (EMO.test(n.nodeValue)) hit.push(n); }
  hit.forEach(n => {
    const frag = document.createDocumentFragment(); let last = 0; const s = n.nodeValue; EMO.lastIndex = 0;
    for (let m; (m = EMO.exec(s));) {
      frag.append(s.slice(last, m.index));
      const sp = document.createElement('span'); sp.innerHTML = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[m[1]]}</svg>`; frag.append(sp.firstChild);
      last = m.index + m[0].length;
    }
    frag.append(s.slice(last)); n.replaceWith(frag);
  });
}
new MutationObserver(() => iconize(document.body)).observe(document.body, { childList: true, subtree: true });
iconize(document.body);
render();
})();