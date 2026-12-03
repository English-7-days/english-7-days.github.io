(() => {
const E = window.E7, $ = s => document.querySelector(s), esc = E.esc;
const S = E.S();
if (!S.cp) S.cp = {};
let open = 0, run = null, LS = [];

const setSec = s => {
  S.sec = s; E.save();
  $('#wrap').dataset.sec = s;
  document.querySelectorAll('#sw .seg').forEach(b => b.classList.toggle('on', b.dataset.sec === s));
  E.stopAudio();
  if (s === 'C') render();
};
$('#sw').addEventListener('click', e => { const b = e.target.closest('[data-sec]'); if (b) setSec(b.dataset.sec); });

const norm = s => String(s).toLowerCase().replace(/[’‘`]/g, "'").replace(/[.,!?;:"“”()]/g, ' ').replace(/\s+/g, ' ').trim();
const words = s => String(s).replace(/[’‘`]/g, "'").split(/\s+/).map(w => w.replace(/^["“(]+|[.,!?;:"”)]+$/g, '')).filter(Boolean);
const shuffle = a => {
  const r = a.slice();
  for (let t = 0; t < 8; t++) {
    for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
    if (r.length < 2 || r.join(' ') !== a.join(' ')) break;
  }
  return r;
};
const bar = () => '';

function stats(ls) {
  const t = ls ? ls.length : 0, d = ls ? ls.filter(l => (S.cp[l.key] || {}).done).length : 0;
  $('#cstats').innerHTML = `<span>✅ Пройдено уроків: <b>${d}</b></span><span>Всього: <b>${t}</b></span><div class="bar"><i style="width:${t ? d / t * 100 : 0}%"></i></div>`;
}

function render() {
  if (S.sec !== 'C' && matchMedia('(max-width:899px)').matches) return;
  E.getAll(ls => {
    if (!ls) { stats(null); $('#cview').innerHTML = bar() + '<div class="empty">Не вдалося завантажити уроки. Перевір інтернет.</div>'; return; }
    LS = ls; stats(ls);
    if (run) return task(ls);
    if (open) { const l = ls.find(x => x.g === open); if (l) return start(l); }
    list(ls);
  });
}

function list(ls) {
  $('#cview').innerHTML = bar() + `<div class="hint">Обери будь-який урок: 20 завдань.</div>` + ls.map(l => {
    const p = S.cp[l.key];
    return `<div class="row lesson"><div class="info"><div class="en big-en">Урок ${l.g}</div><div class="uk">${esc(l.title)}</div><div class="pr">${p ? 'Найкращий результат: ' + p.best + ' / ' + l.items.length : 'Ще не пройдено'}</div></div>
    <button class="btn ${p && p.done ? 'alt' : 'ok'}" data-c="open" data-n="${l.g}">${p && p.done ? '✅ Ще раз' : '▶ Почати'}</button></div>`;
  }).join('');
}

function start(l, only) {
  const items = only || l.items;
  run = { l, full: !only, q: items.map(i => ({ i, first: null })), idx: 0, ans: '', state: 'ask', tiles: null };
  open = l.g; render();
}

function usedFlags(tiles, ans) {
  const used = tiles.map(() => false);
  words(ans).forEach(w => {
    const k = tiles.findIndex((t, j) => !used[j] && t.toLowerCase() === w.toLowerCase());
    if (k >= 0) used[k] = true;
  });
  return used;
}

function task(ls) {
  const r = run;
  if (r.idx >= r.q.length) return finish();
  const cur = r.q[r.idx], it = cur.i;
  if (!r.tiles) r.tiles = shuffle(words(it.en));
  const total = r.q.length;
  let h = bar() + `<button class="btn alt" data-c="list">← Усі уроки</button><h2 class="grp">Урок ${r.l.g}: ${esc(r.l.title)}</h2>
  <div class="bar"><i style="width:${r.idx / total * 100}%"></i></div><div class="hint">Завдання ${r.idx + 1} з ${total}</div>
  <div class="card"><div class="task-uk">${esc(it.uk)}</div><div class="hint">Склади англійське речення</div>
  <div class="slot" id="slot"></div>
  <input class="ans-in" id="ain" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Або введи речення з клавіатури" aria-label="Відповідь" value="${esc(r.ans)}">
  <div class="chips" id="tiles"></div>
  <div class="msg" id="cmsg"></div><div id="cfix"></div>
  <div class="actions" id="cact"></div></div>`;
  $('#cview').innerHTML = h;
  paint();
}

function paint() {
  const r = run, cur = r.q[r.idx], it = cur.i, locked = r.state !== 'ask';
  const slot = $('#slot'), ws = words(r.ans);
  slot.className = 'slot' + (r.state === 'ok' ? ' ok' : r.state === 'bad' ? ' bad' : '');
  slot.innerHTML = ws.length ? ws.map((w, k) => `<button class="chip" data-c="rm" data-k="${k}"${locked ? ' disabled' : ''}>${esc(w)}</button>`).join('') : '<span class="hint">Натискай на слова нижче</span>';
  const used = usedFlags(r.tiles, r.ans);
  $('#tiles').innerHTML = r.tiles.map((t, j) => `<button class="chip${used[j] ? ' used' : ''}" data-c="add" data-j="${j}"${locked ? ' disabled' : ''}>${esc(t)}</button>`).join('');
  const inp = $('#ain'); inp.disabled = locked;
  const say = `<div class="sayrow"><button class="sq" data-c="say" aria-label="Озвучити">🔊</button><span class="en big-en">${esc(it.en)}</span></div>`;
  $('#cmsg').className = 'msg' + (r.state === 'ok' ? ' ok' : r.state === 'bad' ? ' bad' : '');
  $('#cmsg').textContent = r.state === 'ok' ? 'Правильно!' : r.state === 'bad' ? 'Неправильно' : (r.empty ? 'Склади речення, щоб перевірити' : '');
  $('#cfix').innerHTML = r.state === 'ok' ? say : r.state === 'bad' ? `<div class="fix">Правильна відповідь:</div>${say}<div class="pr" style="text-align:center">[${esc(it.pr)}]</div>` : '';
  const last = r.idx >= r.q.length - 1;
  $('#cact').innerHTML = r.state === 'ask'
    ? `<button class="btn ok" data-c="check">Перевірити</button><button class="btn alt" data-c="clear">Очистити</button>`
    : r.state === 'ok'
      ? `<button class="btn ok" data-c="next">${last ? 'Завершити' : 'Далі →'}</button>`
      : `<button class="btn alt" data-c="retry">Спробувати ще</button><button class="btn ok" data-c="next">${last ? 'Завершити' : 'Далі →'}</button>`;
}

function finish() {
  const r = run, total = r.q.length, ok = r.q.filter(x => x.first).length, bad = r.q.filter(x => !x.first).map(x => x.i);
  const key_ = r.l.key;
  if (r.full) {
    const p = S.cp[key_] || { best: 0, done: false };
    p.best = Math.max(p.best || 0, ok); p.done = true; p.last = ok; p.at = Date.now();
    S.cp[key_] = p; E.save();
  }
  const nx = LS.find(x => x.g === r.l.g + 1);
  $('#cview').innerHTML = bar() + `<div class="card"><h2 class="grp">Урок ${r.l.g}: ${esc(r.l.title)}</h2><div class="scorebig">${ok} / ${total}</div>
  <div class="msg ${bad.length ? 'bad' : 'ok'}">${bad.length ? 'Є помилки — повтори їх' : 'Правильно! Урок пройдено без помилок'}</div>
  <div class="actions">${bad.length ? '<button class="btn ok" data-c="redoBad">Повторити помилки</button>' : ''}<button class="btn alt" data-c="again">Пройти знову</button>${nx ? `<button class="btn ok" data-c="open" data-n="${nx.g}">Наступний урок →</button>` : ''}<button class="btn alt" data-c="list">До списку</button></div></div>`;
  r.bad = bad; stats(LS);
}

function check() {
  const r = run, cur = r.q[r.idx];
  if (!words(r.ans).length) { r.empty = true; paint(); return; }
  r.empty = false;
  const good = norm(r.ans) === norm(cur.i.en);
  if (cur.first === null) cur.first = good;
  r.state = good ? 'ok' : 'bad';
  paint();
  if (good) E.playUrl(cur.i.audio, cur.i.en);
}

$('#cview').addEventListener('click', e => {
  const b = e.target.closest('[data-c]'); if (!b) return;
  const a = b.dataset.c, r = run;
  switch (a) {
    case 'open': open = +b.dataset.n; run = null; render(); $('#secC').scrollTop = 0; return;
    case 'list': open = 0; run = null; E.stopAudio(); render(); $('#secC').scrollTop = 0; return;
    case 'add': if (r.state !== 'ask') return; r.ans = (r.ans.trim() + ' ' + r.tiles[+b.dataset.j]).trim(); $('#ain').value = r.ans; r.empty = false; paint(); return;
    case 'rm': { if (r.state !== 'ask') return; const w = words(r.ans); w.splice(+b.dataset.k, 1); r.ans = w.join(' '); $('#ain').value = r.ans; paint(); return; }
    case 'clear': r.ans = ''; $('#ain').value = ''; paint(); return;
    case 'check': check(); return;
    case 'retry': r.ans = ''; r.state = 'ask'; E.stopAudio(); r.tiles = shuffle(r.tiles); task(null); return;
    case 'next': r.idx++; r.ans = ''; r.state = 'ask'; r.tiles = null; r.empty = false; E.stopAudio(); render(); $('#secC').scrollTop = 0; return;
    case 'say': E.playUrl(r.q[r.idx].i.audio, r.q[r.idx].i.en); return;
    case 'again': { const l = r.l; run = null; start(l); return; }
    case 'redoBad': { const l = r.l, bad = r.bad; run = null; start(l, bad); return; }
  }
});
$('#cview').addEventListener('input', e => {
  if (e.target.id !== 'ain' || !run) return;
  run.ans = e.target.value; run.empty = false; paint();
});
$('#cview').addEventListener('keydown', e => {
  if (e.target.id === 'ain' && e.key === 'Enter' && run) { e.preventDefault(); if (run.state === 'ask') check(); else if (run.state === 'ok') $('#cact [data-c=next]').click(); }
});

setSec(S.sec === 'C' ? 'C' : 'L');
if (matchMedia('(min-width:900px)').matches) render();
})();
