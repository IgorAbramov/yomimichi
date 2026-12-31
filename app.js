const $ = (s, el = document) => el.querySelector(s);
const view = $('#view'), sheet = $('#sheet'), toastBox = $('#toast');
const { stories, kana } = window.LIBRARY;
const LEVELS = ['С нуля', 'Первые истории', 'Простые сказки', 'Длиннее и сложнее', 'Оригиналы'];
const STAMP = { first: '犬', amaterasu: '空', 'moon-rabbit': '森', inaba: '島', momotaro: '桃', urashima: '亀', kaguya: '竹', 'moon-cat': '月', haiku: '蛙' };
const DAY = 864e5, BOXES = [0, 1, 3, 7, 16, 35];

// Состояние хранится только на телефоне
const defaults = { hint: 'ru', text: 'orig', trans: 'tap', speed: 1, minutes: 20, done: {}, words: {}, script: 'hira' };
let state = { ...defaults };
try { state = { ...defaults, ...JSON.parse(localStorage.getItem('yomimichi') ?? '{}') }; } catch {}
const save = () => { try { localStorage.setItem('yomimichi', JSON.stringify(state)); } catch {} };
const finish = (id) => { if (!state.done[id]) { state.done[id] = Date.now(); save(); } };

let toastTimer;
function toast(text) { toastBox.textContent = text; clearTimeout(toastTimer); toastTimer = setTimeout(() => { toastBox.textContent = ''; }, 3500); }

// Один плеер на всё приложение: iOS разрешает звук тому элементу, который запустили нажатием
const player = new Audio();
player.preservesPitch = true;
let token = 0;
function play(src, rate = 1) {
  const mine = ++token;
  player.pause();
  player.src = src;
  player.defaultPlaybackRate = player.playbackRate = rate;
  return new Promise((resolve) => {
    player.onended = () => resolve(mine === token);
    player.onerror = () => { if (mine === token) toast('Звук не загрузился. Проверь интернет и нажми ещё раз.'); resolve(false); };
    player.play().catch((e) => { if (mine === token && e.name === 'NotAllowedError') toast('Нажми ещё раз, чтобы включить звук.'); resolve(false); });
  });
}
const stop = () => { token++; player.pause(); };
const clip = (id) => `audio/${id}.m4a`;
const say = (id, rate = state.speed) => play(clip(id), rate);
const sayKana = (c) => say(kana[toHira(c)], 1);

const hintFor = (t) => {
  const k = t.k ?? t.s;
  if (state.hint === 'kana') return t.k && state.text === 'orig' ? t.k : '';
  return state.hint === 'none' ? '' : translit(k, state.hint);
};
function wordHTML(t, i, j) {
  const shown = state.text === 'kana' ? t.k ?? t.s : t.s;
  const cells = `<span class="cells" lang="ja">${[...shown].map((c) => `<i>${c}</i>`).join('')}</span>`;
  if (!t.g) return `<span class="w p"><span class="yomi"></span>${cells}</span>`;
  return `<button class="w" data-w="${i},${j}"><span class="yomi"${state.hint === 'kana' ? ' lang="ja"' : ''}>${hintFor(t)}</span>${cells}</button>`;
}

// Знаки препинания не отрываются от слова: 「 держится за следующее, остальные за предыдущее
function lineHTML(tokens, i) {
  const groups = [];
  let open = false;
  tokens.forEach((t, j) => {
    const html = wordHTML(t, i, j);
    if (groups.length && (open || (!t.g && t.s !== '「'))) groups[groups.length - 1] += html; else groups.push(html);
    open = t.s === '「';
  });
  return groups.map((g) => `<span class="g">${g}</span>`).join('');
}

function openSheet(html) { sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); }
sheet.addEventListener('click', (e) => { if (e.target === sheet || e.target.closest('[data-close]')) sheet.close(); });
sheet.addEventListener('close', () => { stopRecording(); stop(); });

function openWord(t) {
  const k = t.k ?? t.s;
  const id = `${t.s}|${k}`;
  const draw = () => {
    openSheet(`<h2 id="sheet-title" class="big word" lang="ja" style="margin:0">${t.s}</h2>
      <p style="text-align:center"><span lang="ja">${k}</span>, ${translit(k, 'ru')}, ${translit(k, 'en')}</p>
      <p style="text-align:center;font-size:1.15rem">${t.g}</p>
      <div class="row end"><button class="btn main" data-say>Слушать</button><button class="btn" data-slow>Медленно</button>
      <button class="btn" data-add>${state.words[id] ? 'Убрать из слов' : 'Добавить в слова'}</button><button class="btn" data-close>Закрыть</button></div>`);
    $('[data-say]', sheet).onclick = () => say(t.a, 1);
    $('[data-slow]', sheet).onclick = () => say(t.a, 0.6);
    $('[data-add]', sheet).onclick = () => {
      if (state.words[id]) delete state.words[id]; else state.words[id] = { s: t.s, k, g: t.g, a: t.a, box: 0, due: Date.now() };
      save(); draw();
    };
  };
  draw(); say(t.a, 1);
}

// Произношение: образец, запись своего голоса, сравнение подряд
let recorder = null;
function stopRecording() { if (recorder?.state === 'recording') recorder.stop(); }
function openSpeak(line) {
  let mine = null;
  const reading = line.t.map((t) => (t.g ? translit(t.k ?? t.s, 'ru') : '')).filter(Boolean).join(' ');
  openSheet(`<h2 id="sheet-title" style="margin-top:0">Повтори за диктором</h2>
    <p lang="ja" style="font-size:1.4rem">${line.t.map((t) => t.s).join('')}</p><p>${reading}</p>
    <p class="soft">Двоеточие значит долгий звук: тяни его вдвое дольше. Все слоги одинаковой длины, без сильного ударения. В «сита» почти не слышно «и», а в «дэсу» и «масу» не слышно последнего «у».</p>
    <div class="row"><button class="btn main" data-sample>Образец</button><button class="btn" data-slow>Медленно</button></div>
    <div class="row end"><button class="btn" data-rec>Записать себя</button><button class="btn" data-cmp hidden>Сравнить</button><button class="btn" data-close>Закрыть</button></div>`);
  const rec = $('[data-rec]', sheet), cmp = $('[data-cmp]', sheet);
  $('[data-sample]', sheet).onclick = () => say(line.a, 1);
  $('[data-slow]', sheet).onclick = () => say(line.a, 0.6);
  cmp.onclick = async () => { if (await say(line.a, 1)) play(mine); };
  rec.onclick = async () => {
    if (recorder?.state === 'recording') return stopRecording();
    stop();
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return toast('Здесь запись недоступна. Открой приложение в Safari.');
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return toast('Нет доступа к микрофону. Разреши его в настройках Safari.'); }
    const parts = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (e) => parts.push(e.data);
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      if (mine) URL.revokeObjectURL(mine);
      mine = URL.createObjectURL(new Blob(parts, { type: recorder.mimeType }));
      rec.textContent = 'Записать ещё раз'; cmp.hidden = false;
    };
    recorder.start(); rec.textContent = 'Остановить запись';
  };
}

function choice(name, legend, options) {
  return `<fieldset><legend>${legend}</legend><div class="row">${options.map(([v, label]) => `<button class="btn" data-set="${name}" data-v="${v}" aria-pressed="${String(state[name]) === String(v)}">${label}</button>`).join('')}</div></fieldset>`;
}
function openSettings(redraw) {
  openSheet(`<h2 id="sheet-title" style="margin-top:0">Как показывать текст</h2>
    ${choice('hint', 'Подсказка над словом', [['ru', 'Кириллица'], ['kana', 'Кана'], ['en', 'Ромадзи'], ['none', 'Без подсказки']])}
    ${choice('text', 'Сам текст', [['orig', 'С кандзи'], ['kana', 'Только кана']])}
    ${choice('trans', 'Перевод фразы', [['tap', 'По нажатию'], ['always', 'Всегда']])}
    <button class="btn main" data-close>Готово</button>`);
  sheet.querySelectorAll('[data-set]').forEach((b) => { b.onclick = () => { state[b.dataset.set] = b.dataset.v; save(); redraw(); openSettings(redraw); }; });
}

function reader(id) {
  const story = stories.find((s) => s.id === id);
  if (!story) return books();
  let playing = false;
  const draw = () => {
    view.innerHTML = `<div class="top"><a class="btn" href="#books">Назад</a><button class="btn" data-settings>Вид текста</button></div>
      <h1 lang="ja">${story.ja}</h1><p>${story.ru}</p><p class="soft">${story.about}</p>
      ${story.lines.map((l, i) => `<section class="line" data-i="${i}">${story.panels ? COMIC[i] : ''}<div class="words">${lineHTML(l.t, i)}</div>
        ${l.by ? `<p class="soft">${l.by}</p>` : ''}<p class="ru"${state.trans === 'always' ? '' : ' hidden'}>${l.ru}</p>
        <div class="tools"><button data-play="${i}">Слушать</button><button data-speak="${i}">Повторить</button>${state.trans === 'always' ? '' : `<button data-ru="${i}" aria-expanded="false">Перевод</button>`}</div></section>`).join('')}
      <button class="btn main" data-done>${state.done[id] ? 'Прочитано' : 'Отметить прочитанной'}</button>
      <div class="player"><button class="btn main" data-all>Слушать всё</button><button class="btn" data-speed>Скорость ${state.speed}×</button></div>`;
    $('[data-settings]').onclick = () => { halt(); openSettings(draw); };
    $('[data-all]').onclick = () => (playing ? halt() : playAll());
    $('[data-speed]').onclick = (e) => { const s = [1, 0.75, 0.5]; state.speed = s[(s.indexOf(state.speed) + 1) % 3]; save(); player.playbackRate = state.speed; e.target.textContent = `Скорость ${state.speed}×`; };
    $('[data-done]').onclick = (e) => { finish(id); e.target.textContent = 'Прочитано'; toast('Отмечено в плане'); };
  };
  const mark = (i) => view.querySelectorAll('.line').forEach((el) => el.classList.toggle('now', Number(el.dataset.i) === i));
  const halt = () => { playing = false; stop(); mark(-1); const b = $('[data-all]'); if (b) b.textContent = 'Слушать всё'; };
  async function playAll() {
    playing = true; $('[data-all]').textContent = 'Остановить';
    const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    for (let i = 0; i < story.lines.length; i++) {
      mark(i); view.querySelector(`[data-i="${i}"]`).scrollIntoView({ block: 'center', behavior: smooth });
      if (!(await say(story.lines[i].a))) return;
    }
    halt();
  }
  view.onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.w) { halt(); const [i, j] = b.dataset.w.split(','); openWord(story.lines[i].t[j]); }
    if (b.dataset.play) { halt(); const i = Number(b.dataset.play); mark(i); if (await say(story.lines[i].a)) mark(-1); }
    if (b.dataset.speak) { halt(); openSpeak(story.lines[b.dataset.speak]); }
    if (b.dataset.ru) { const p = $('.ru', b.closest('.line')); p.hidden = !p.hidden; b.setAttribute('aria-expanded', String(!p.hidden)); }
  };
  draw();
}

const storyItem = (s) => `<a class="item" href="#read/${s.id}"><span class="stamp${state.done[s.id] ? ' done' : ''}" lang="ja" aria-hidden="true">${STAMP[s.id]}</span><div><strong>${s.ru}</strong><span class="soft">${s.kind}, фраз: ${s.lines.length}${state.done[s.id] ? ', прочитано' : ''}</span></div></a>`;
function books() {
  view.innerHTML = `<h1>Книги</h1><p class="soft">Любую можно открыть сразу: подсказки есть над каждым словом.</p>${LEVELS.map((name, n) => {
    const list = stories.filter((s) => s.level === n);
    return list.length ? `<h2>${name}</h2><ul class="list">${list.map((s) => `<li>${storyItem(s)}</li>`).join('')}</ul>` : '';
  }).join('')}`;
}

function kanaView() {
  const conv = state.script === 'kata' ? toKata : (c) => c;
  view.innerHTML = `<h1>Кана</h1><p class="soft">Нажми на знак, чтобы услышать его.</p>
    <div class="row" style="margin:1rem 0"><button class="btn" data-script="hira" aria-pressed="${state.script === 'hira'}">Хирагана</button><button class="btn" data-script="kata" aria-pressed="${state.script === 'kata'}">Катакана</button><a class="btn main" href="#quiz/all">Угадать на слух</a></div>
    <table class="kana"><tbody>${ROWS.map((r) => `<tr>${[0, 1, 2, 3, 4].map((i) => (r.cells[i] ? `<td><button data-k="${r.cells[i]}"><span lang="ja">${conv(r.cells[i])}</span><small>${TR[r.cells[i]]?.[0] ?? 'н'}</small></button></td>` : '<td></td>')).join('')}</tr>`).join('')}</tbody></table>`;
  view.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.script) { state.script = b.dataset.script; save(); kanaView(); }
    if (b.dataset.k) {
      const c = b.dataset.k; sayKana(c);
      openSheet(`<h2 id="sheet-title" class="big" lang="ja">${c} ${toKata(c)}</h2><p style="text-align:center">Хирагана и катакана, звук «${TR[c]?.[0] ?? 'н'}»</p>${KANA_TIP[c] ? `<p>${KANA_TIP[c]}</p>` : ''}<div class="row end"><button class="btn main" data-say>Слушать</button><button class="btn" data-close>Закрыть</button></div>`);
      $('[data-say]', sheet).onclick = () => sayKana(c);
    }
  };
}

const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Знаки с одинаковым звучанием нельзя различить на слух, поэтому вместе в вариантах их не показываем
const sound = (c) => TR[c]?.[0] ?? 'н';
function quiz(arg) {
  const step = PLAN.find((p) => p.id === arg);
  const conv = (step ? step.script : state.script) === 'kata' ? toKata : (c) => c;
  const pool = step ? step.rows.flatMap(rowKana) : ROWS.flatMap((r) => r.cells.filter(Boolean));
  const others = ROWS.flatMap((r) => r.cells.filter(Boolean));
  const deck = shuffle(pool).slice(0, 12);
  let n = 0, right = 0;
  const next = () => {
    if (n === deck.length) {
      const pass = right >= Math.ceil(deck.length * 0.8);
      if (step && pass) finish(step.id);
      view.innerHTML = `<h1>Верно ${right} из ${deck.length}</h1><p>${pass ? 'Эти знаки ты уже узнаёшь на слух.' : 'Послушай знаки ещё раз и повтори проверку.'}</p><div class="row end"><button class="btn main" data-again>Ещё раз</button><a class="btn" href="#${step ? 'plan' : 'kana'}">${step ? 'К плану' : 'К таблице'}</a></div>`;
      $('[data-again]').onclick = () => quiz(arg);
      return;
    }
    const c = deck[n];
    const wrong = [];
    for (const o of shuffle([...new Set([...shuffle(pool), ...shuffle(others)])])) if (wrong.length < 3 && ![c, ...wrong].some((x) => sound(x) === sound(o))) wrong.push(o);
    let missed = false;
    view.innerHTML = `<div class="top"><a class="btn" href="#${step ? 'plan' : 'kana'}">Назад</a><span>${n + 1} из ${deck.length}</span></div><h1>Какой это знак?</h1><div class="row end"><button class="btn main" data-say>Слушать</button></div>
      <div class="choices">${shuffle([c, ...wrong]).map((o) => `<button class="btn" lang="ja" data-o="${o}">${conv(o)}</button>`).join('')}</div>`;
    $('[data-say]').onclick = () => sayKana(c);
    view.querySelectorAll('[data-o]').forEach((b) => { b.onclick = () => {
      if (b.dataset.o !== c) { b.classList.add('no'); b.disabled = true; missed = true; toast(`Это «${sound(b.dataset.o)}»`); return; }
      b.classList.add('ok'); view.querySelectorAll('[data-o]').forEach((x) => { x.disabled = true; });
      if (!missed) right++;
      n++; setTimeout(() => { if (b.isConnected) next(); }, 650);
    }; });
    sayKana(c);
  };
  if (!step) return next();
  view.innerHTML = `<div class="top"><a class="btn" href="#plan">Назад</a></div><h1>${step.title}</h1><p class="soft">Послушай каждый знак несколько раз, потом проверь себя.</p>
    <div class="choices">${pool.map((c) => `<button class="btn" data-k="${c}"><span lang="ja">${conv(c)}</span><small style="font:500 1rem ui-rounded,sans-serif">${sound(c)}</small></button>`).join('')}</div>${pool.filter((c) => KANA_TIP[c]).map((c) => `<p><b lang="ja">${conv(c)}</b> ${KANA_TIP[c]}</p>`).filter((x, i, a) => a.findIndex((y) => y.split('</b>')[1] === x.split('</b>')[1]) === i).join('')}
    <div class="row end"><button class="btn main" data-go>Проверить себя</button></div>`;
  view.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => sayKana(b.dataset.k); });
  $('[data-go]').onclick = next;
}

const K = (id, title, rows, script = 'hira') => ({ id: `${script}-${id}`, title, rows, script });
const R = (id) => ({ id, story: stories.find((s) => s.id === id) });
const PLAN = [
  K('a', 'Хирагана: гласные', ['a']), R('first'), K('ka', 'Хирагана: ряд «ка»', ['ka']), K('sa', 'Хирагана: ряд «са»', ['sa']), R('moon-cat'),
  K('ta', 'Хирагана: ряд «та»', ['ta']), K('na', 'Хирагана: ряд «на»', ['na']), R('moon-rabbit'), K('ha', 'Хирагана: ряд «ха»', ['ha']), K('ma', 'Хирагана: ряд «ма»', ['ma']), R('amaterasu'),
  K('ya', 'Хирагана: «я», «ва», «н»', ['ya', 'wa', 'n']), K('ra', 'Хирагана: ряд «ра»', ['ra']), R('inaba'), K('ga', 'Звонкие «га» и «дза»', ['ga', 'za']), K('da', 'Звонкие «да», «ба» и «па»', ['da', 'ba', 'pa']), R('momotaro'),
  K('1', 'Катакана: от «а» до «са»', ['a', 'ka', 'sa'], 'kata'), K('2', 'Катакана: от «та» до «ха»', ['ta', 'na', 'ha'], 'kata'), R('urashima'), K('3', 'Катакана: от «ма» до «н»', ['ma', 'ya', 'ra', 'wa', 'n'], 'kata'), R('kaguya'), R('haiku'),
];
const stepItem = (p) => (p.story ? storyItem(p.story) : `<a class="item" href="#quiz/${p.id}"><span class="stamp${state.done[p.id] ? ' done' : ''}" lang="ja" aria-hidden="true">${(p.script === 'kata' ? toKata : (c) => c)(rowKana(p.rows[0])[0])}</span><div><strong>${p.title}</strong><span class="soft">Послушать и узнать на слух${state.done[p.id] ? ', пройдено' : ''}</span></div></a>`);
const dueWords = () => Object.entries(state.words).filter(([, w]) => w.due <= Date.now());
function plan() {
  const left = PLAN.filter((p) => !state.done[p.id]);
  const due = dueWords().length;
  const size = { 10: 1, 20: 2, 30: 3 }[state.minutes];
  view.innerHTML = `<h1>${left.length ? 'Твой следующий шаг' : 'План пройден'}</h1>
    ${left.length ? '' : '<p>Все книги прочитаны. Перечитай их без подсказок: «Вид текста», потом «Без подсказки».</p>'}
    <ul class="list today" style="margin-top:1rem">${left.slice(0, size).map((p) => `<li>${stepItem(p)}</li>`).join('')}${due ? `<li><a class="item" href="#words"><span class="stamp" lang="ja" aria-hidden="true">語</span><div><strong>Повторить слова</strong><span class="soft">Ждут повторения: ${due}</span></div></a></li>` : ''}</ul>
    <h2>Сколько минут в день?</h2><div class="row">${[10, 20, 30].map((m) => `<button class="btn" data-min="${m}" aria-pressed="${state.minutes === m}">${m}</button>`).join('')}</div>
    <h2>Весь путь: ${PLAN.length - left.length} из ${PLAN.length}</h2><ul class="list">${PLAN.map((p) => `<li>${stepItem(p)}</li>`).join('')}</ul>`;
  view.querySelectorAll('[data-min]').forEach((b) => { b.onclick = () => { state.minutes = Number(b.dataset.min); save(); plan(); }; });
}

function words() {
  const all = Object.entries(state.words), due = dueWords();
  if (!all.length) { view.innerHTML = '<h1>Слова</h1><p>Открой книгу, нажми на слово и выбери «Добавить в слова». Оно появится здесь для повторения.</p><div class="row end"><a class="btn main" href="#books">Открыть книги</a></div>'; return; }
  const list = `<h2>Все слова: ${all.length}</h2><ul class="list">${all.map(([id, w]) => `<li><button class="item" style="width:100%;border:0;background:none;text-align:left" data-id="${id}"><div><strong lang="ja">${w.s}</strong><span class="soft">${translit(w.k, 'ru')}, ${w.g}</span></div></button></li>`).join('')}</ul>`;
  if (!due.length) view.innerHTML = `<h1>На сегодня всё</h1><p>Слова вернутся, когда придёт время их вспомнить.</p>${list}`;
  else {
    const [id, w] = due[0];
    view.innerHTML = `<h1>Повторить: ${due.length}</h1><p class="big word" lang="ja">${w.s}</p><div data-back hidden style="text-align:center"><p><span lang="ja">${w.k}</span>, ${translit(w.k, 'ru')}</p><p style="font-size:1.15rem">${w.g}</p></div>
      <div class="row end" style="justify-content:center" data-act><button class="btn main" data-show>Показать ответ</button></div>${list}`;
    $('[data-show]').onclick = () => {
      say(w.a, 1); $('[data-back]').hidden = false;
      $('[data-act]').innerHTML = '<button class="btn" data-no>Забыл</button><button class="btn main" data-yes>Помню</button>';
      const grade = (box) => { state.words[id].box = box; state.words[id].due = box ? Date.now() + BOXES[box] * DAY : Date.now() + 6e5; save(); words(); };
      $('[data-no]').onclick = () => grade(0); $('[data-yes]').onclick = () => grade(Math.min(w.box + 1, BOXES.length - 1));
    };
  }
  view.querySelectorAll('[data-id]').forEach((b) => { b.onclick = () => { const w = state.words[b.dataset.id]; openWord(w); }; });
  sheet.addEventListener('close', () => { if (location.hash === '#words') words(); }, { once: true });
}

function route() {
  stop(); if (sheet.open) sheet.close();
  view.onclick = null;
  const [page, arg] = (location.hash.slice(1) || 'plan').split('/');
  document.body.classList.toggle('in-reader', page === 'read');
  view.classList.toggle('reading', page === 'read');
  const tab = { read: 'books', quiz: 'kana' }[page] ?? page;
  document.querySelectorAll('#tabs a').forEach((a) => { if (a.hash === `#${tab}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  ({ plan, books, kana: kanaView, words, read: () => reader(arg), quiz: () => quiz(arg) }[page] ?? plan)();
  scrollTo(0, 0);
}
addEventListener('hashchange', route);
route();
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
