// Страница прежней версии могла получить новые файлы без обложек: один раз загружаем её заново
if (typeof COVERS === 'undefined' && !sessionStorage.getItem('again')) { sessionStorage.setItem('again', '1'); location.reload(); }
const $ = (s, el = document) => el.querySelector(s);
const view = $('#view'), sheet = $('#sheet'), toastBox = $('#toast');
const { stories, kana, voice } = window.LIBRARY;
const SHELVES = [['С чего начать', [0, 1]], ['Сказки и мифы подлиннее', [2, 3]], ['Японский оригинал', [4]]];
// Слово хранится у пользователя, а запись голоса может смениться, поэтому номер записи берём из библиотеки
const clips = new Map(stories.flatMap((s) => s.lines.flatMap((l) => l.t.filter((t) => t.g).map((t) => [`${t.s}|${t.k ?? t.s}`, t.a]))));
const I = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const icon = {
  close: I('<path d="M5 5l14 14M19 5L5 19"/>'), check: I('<path d="M5 12.5l4.5 4.5L19 7.5"/>'), down: I('<path d="M6 9l6 6 6-6"/>'), go: I('<path d="M4 12h15M13 6l6 6-6 6"/>'),
  prev: I('<path d="M6 5v14"/><path d="M19 5.500v13L9.5 12z" fill="currentColor"/>'), next: I('<path d="M18 5v14"/><path d="M5 5.500v13l9.5-6.500z" fill="currentColor"/>'),
  play: I('<path d="M8 5v14l11-7z" fill="currentColor"/>'), pause: I('<path d="M8.5 6v12M15.5 6v12" stroke-width="4"/>'),
  sound: I('<path d="M4 9.500v5h3.500L12.5 19V5l-5 4.500z" fill="currentColor"/><path d="M16 9a4.2 4.2 0 010 6M18.5 6.500a8 8 0 010 11"/>'),
  mic: I('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.500a6.5 6.5 0 0013 0M12 18v3"/>'), save: I('<path d="M7 4h10v16l-5-4-5 4z"/>'),
  again: I('<path d="M5 12a7 7 0 107-7H7"/><path d="M10 2L7 5l3 3"/>'),
  yomi: '<svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true" fill="currentColor"><text x="14" y="9.500" text-anchor="middle" font-size="10.500" font-weight="700" font-family="-apple-system,sans-serif" class="top-text">ка</text><text x="14" y="26" text-anchor="middle" font-size="16" font-weight="600" font-family="Hiragino Sans,sans-serif">字</text></svg>',
  ru: I('<path d="M3.5 6h9M8 3.500V6M5.5 9.500c1 2.5 3.5 4.5 6 5.500M11 6c-.5 4-3.5 7.5-7 9"/><path d="M12.5 20.500l4-10 4 10M14 17h5"/>'),
};
const DAY = 864e5, BOXES = [0, 1, 3, 7, 16, 35];

// Состояние хранится только на телефоне
const defaults = { hint: 'ru', text: 'orig', trans: 'tap', size: 'm', theme: 'light', speed: 1, minutes: 20, done: {}, pos: {}, words: {}, kanji: {}, script: 'hira' };
let state = { ...defaults };
try { state = { ...defaults, ...JSON.parse(localStorage.getItem('yomimichi') ?? '{}') }; } catch {}
const save = () => { try { localStorage.setItem('yomimichi', JSON.stringify(state)); } catch {} };
const finish = (id) => { if (!state.done[id]) { state.done[id] = Date.now(); save(); } };

const night = matchMedia('(prefers-color-scheme: dark)');
function dress() {
  const dark = state.theme === 'dark' || (state.theme === 'auto' && night.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('meta[name="theme-color"]').content = dark ? '#1b1613' : '#fff7ec';
}
night.addEventListener('change', dress);
dress();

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
  return translit(k, state.hint);
};
function wordHTML(t, i, j) {
  const shown = state.text === 'kana' ? t.k ?? t.s : t.s;
  const text = `<span class="sur" lang="ja">${shown}</span>`;
  // Без транслита строки стоят плотнее: место под подсказку не занимаем
  const top = state.hint === 'none' ? '' : `<span class="yomi"${state.hint === 'kana' ? ' lang="ja"' : ''}>${t.g ? hintFor(t) : ''}</span>`;
  return t.g ? `<button class="w" data-w="${i},${j}">${top}${text}</button>` : `<span class="w p">${top}${text}</span>`;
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
  // Кнопка звука держится за последнее слово и не остаётся одна на строке
  groups[groups.length - 1] += `<button class="say" data-play="${i}" aria-label="Слушать фразу ${i + 1}">${icon.sound}</button>`;
  return groups.map((g) => `<span class="g">${g}</span>`).join('');
}

function openSheet(html) { sheet.innerHTML = html; if (!sheet.open) sheet.showModal(); }
sheet.addEventListener('click', (e) => { if (e.target === sheet || e.target.closest('[data-close]')) sheet.close(); });
sheet.addEventListener('close', () => { stopRecording(); stop(); });

const wordId = (t) => `${t.s}|${t.k ?? t.s}`;
const reading = (t) => `<span lang="ja">${t.k ?? t.s}</span>, ${translit(t.k ?? t.s, 'ru')}, ${translit(t.k ?? t.s, 'en')}`;
function keep(t) {
  const id = wordId(t);
  if (state.words[id]) delete state.words[id]; else state.words[id] = { s: t.s, k: t.k ?? t.s, g: t.g, box: 0, due: Date.now() };
  save(); toast(state.words[id] ? 'Слово сохранено' : 'Слово убрано');
}
function openWord(t) {
  const a = clips.get(wordId(t));
  const draw = () => {
    openSheet(`<h2 id="sheet-title" class="big-ja word" lang="ja">${t.s}</h2><p class="center soft">${reading(t)}</p><p class="center">${t.g}</p>${kanjiIn(t.s).length ? `<div class="kjs mid">${kanjiChips(t.s)}</div>` : ''}
      <div class="row end mid"><button class="btn main" data-say>${icon.sound}Слушать</button><button class="btn" data-slow>Медленно</button>
      <button class="btn" data-add>${state.words[wordId(t)] ? 'Убрать' : 'Сохранить'}</button><button class="btn" data-close>Закрыть</button></div>`);
    $('[data-say]', sheet).onclick = () => say(a, 1);
    $('[data-slow]', sheet).onclick = () => say(a, 0.7);
    $('[data-add]', sheet).onclick = () => { keep(t); draw(); };
  };
  draw(); say(a, 1);
}

// Произношение: образец, запись своего голоса, сравнение подряд
let recorder = null;
function stopRecording() { if (recorder?.state === 'recording') recorder.stop(); }
function openSpeak(line) {
  let mine = null;
  const spoken = line.t.map((t) => (t.g ? translit(t.k ?? t.s, 'ru') : '')).filter(Boolean).join(' ');
  openSheet(`<h2 id="sheet-title">Повтори за диктором</h2>
    <p lang="ja" style="font-size:1.5rem">${line.t.map((t) => t.s).join('')}</p><p>${spoken}</p>
    <p class="soft">Двоеточие значит долгий звук: тяни его вдвое дольше. Все слоги одинаковой длины, без сильного ударения. В «сита» почти не слышно «и», а в «дэсу» и «масу» не слышно последнего «у».</p>
    <div class="row end"><button class="btn" data-sample>${icon.sound}Образец</button><button class="btn" data-slow>Медленно</button></div>
    <div class="row end"><button class="btn main" data-rec>${icon.mic}<span>Записать себя</span></button><button class="btn" data-cmp hidden>Сравнить</button><button class="btn" data-close>Закрыть</button></div>`);
  const rec = $('[data-rec]', sheet), cmp = $('[data-cmp]', sheet);
  $('[data-sample]', sheet).onclick = () => say(line.a, 1);
  $('[data-slow]', sheet).onclick = () => say(line.a, 0.7);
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
      $('span', rec).textContent = 'Записать ещё раз'; cmp.hidden = false;
    };
    recorder.start(); $('span', rec).textContent = 'Остановить запись';
  };
}

function choice(name, legend, options) {
  return `<fieldset><legend>${legend}</legend><div class="seg">${options.map(([v, label]) => `<button data-set="${name}" data-v="${v}" aria-pressed="${String(state[name]) === String(v)}">${label}</button>`).join('')}</div></fieldset>`;
}
function openSettings(redraw) {
  openSheet(`<h2 id="sheet-title">Вид текста</h2>
    ${choice('hint', 'Транслит над словами', [['ru', 'Кириллица'], ['kana', 'Кана'], ['en', 'Ромадзи'], ['none', 'Нет']])}
    ${choice('text', 'Японский текст', [['orig', 'С кандзи'], ['kana', 'Только кана']])}
    ${choice('trans', 'Перевод фраз', [['tap', 'По нажатию'], ['always', 'Всегда']])}
    ${choice('size', 'Размер', [['m', 'Обычный'], ['l', 'Крупный']])}
    ${choice('theme', 'Цвет', [['light', 'Светлый'], ['dark', 'Тёмный'], ['auto', 'Как в iPhone']])}
    <button class="btn main" data-close>Готово</button>`);
  sheet.querySelectorAll('[data-set]').forEach((b) => { b.onclick = () => { if (b.dataset.v === 'none' && state.hint !== 'none') state.lastHint = state.hint; state[b.dataset.set] = b.dataset.v; save(); dress(); redraw(); openSettings(redraw); $(`[data-set="${b.dataset.set}"][data-v="${b.dataset.v}"]`, sheet).focus(); }; });
}

const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`;
const minutes = (s) => Math.max(1, Math.round(s.lines.reduce((n, l) => n + l.d, 0) / 60));
let resume = null;
function reader(id) {
  const story = stories.find((s) => s.id === id);
  if (!story) return books();
  const last = story.lines.length - 1;
  let cur = state.done[id] ? 0 : Math.min(state.pos[id] ?? 0, last), playing = false, picked = null;
  // Вернулись из разбора кандзи: та же фраза и то же слово
  if (resume?.id === id) ({ cur, picked } = resume);
  resume = null;
  const shown = new Set();
  const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  const lineEl = (i) => $(`.line[data-i="${i}"]`);
  const draw = () => {
    document.documentElement.style.setProperty('--size', state.size === 'l' ? '2.15rem' : '1.7rem');
    view.innerHTML = `<header class="bar"><a class="ico" href="${back}" aria-label="Закрыть книгу">${icon.close}</a><strong>${story.ru}</strong><button class="ico yomi-key" data-flip aria-label="Транслит над словами" aria-pressed="${state.hint !== 'none'}">${icon.yomi}</button><button class="ico" data-settings aria-label="Вид текста">Aa</button></header>
      <div class="intro"><h1 lang="ja">${story.ja}</h1><p class="soft">${story.about}</p>
        <label class="switch">Транслит над словами<input type="checkbox" switch data-flip${state.hint === 'none' ? '' : ' checked'}></label>${state.hint === 'none' ? '<p class="soft">Не знаешь слово? Нажми на него: покажу чтение, перевод и кандзи.</p>' : ''}</div>
      ${story.lines.map((l, i) => `<section class="line" data-i="${i}" aria-label="Фраза ${i + 1}">${COMIC[story.panels]?.[i] ?? ''}<div class="words">${lineHTML(l.t, i)}</div>
        ${l.by ? `<p class="by soft">${l.by}</p>` : ''}<p class="ru" hidden>${l.ru}</p></section>`).join('')}
      <div class="row end"><button class="btn main" data-done>${state.done[id] ? 'Прочитано' : 'Отметить прочитанной'}</button><a class="btn" href="#plan">К плану</a></div>
      <div class="dock"><div class="pick" aria-live="polite" hidden></div>
        <div class="keys"><button data-step="-1" aria-label="Предыдущая фраза">${icon.prev}</button><button data-tr>${icon.ru}Перевод</button><button class="round big" data-all></button><button data-speak>${icon.mic}Повторить</button><button data-step="1" aria-label="Следующая фраза">${icon.next}</button></div>
        <div class="segs" aria-hidden="true">${story.lines.map(() => '<i></i>').join('')}</div>
        <div class="meta"><span data-n></span><button data-speed></button><span data-left></span></div></div>`;
    $('[data-settings]').onclick = () => { halt(); openSettings(redraw); };
    $('button[data-flip]').onclick = flip; $('input[data-flip]').onchange = flip;
    $('[data-done]').onclick = (e) => { finish(id); e.target.textContent = 'Прочитано'; toast('Отмечено в плане'); };
    $('.dock').onclick = dock;
    paint(); card();
  };
  // Высота строк меняется, поэтому держим на месте ту фразу, которая сейчас на экране
  const redraw = () => {
    const el = [...view.querySelectorAll('.line')].find((x) => x.getBoundingClientRect().bottom > 90), i = el.dataset.i, was = el.getBoundingClientRect().top;
    draw();
    if (scrollY > 0) scrollBy({ top: lineEl(i).getBoundingClientRect().top - was, behavior: 'instant' });
  };
  const flip = (e) => {
    const key = e.currentTarget.tagName;
    if (state.hint === 'none') state.hint = state.lastHint ?? 'ru'; else { state.lastHint = state.hint; state.hint = 'none'; }
    save(); redraw(); $(`${key}[data-flip]`).focus({ preventScroll: true });
  };
  const paint = () => {
    const always = state.trans === 'always';
    view.querySelectorAll('.line').forEach((el, i) => { el.classList.toggle('now', i === cur); $('.ru', el).hidden = !always && !shown.has(i); });
    view.querySelectorAll('.segs i').forEach((el, i) => el.classList.toggle('on', i <= cur));
    $('[data-all]').innerHTML = playing ? icon.pause : icon.play; $('[data-all]').setAttribute('aria-label', playing ? 'Пауза' : 'Слушать с этой фразы');
    const tr = $('[data-tr]'); tr.disabled = always; tr.setAttribute('aria-pressed', String(always || shown.has(cur)));
    $('[data-step="-1"]').disabled = cur === 0; $('[data-step="1"]').disabled = cur === last;
    $('[data-n]').textContent = `${cur + 1} из ${last + 1}`;
    $('[data-left]').textContent = `ещё ${clock(story.lines.slice(cur).reduce((n, l) => n + l.d, 0) / state.speed)}`;
    $('[data-speed]').innerHTML = `<span>${String(state.speed).replace('.', ',')}×</span>`; $('[data-speed]').setAttribute('aria-label', `Скорость ${state.speed}`);
  };
  const card = () => {
    const box = $('.pick');
    view.querySelectorAll('.w.on').forEach((el) => el.classList.remove('on'));
    box.hidden = !picked; if (!picked) return;
    const t = story.lines[picked[0]].t[picked[1]];
    $(`[data-w="${picked}"]`).classList.add('on');
    box.innerHTML = `<div><b lang="ja">${t.s}</b> <span>${reading(t)}</span><p>${t.g}</p></div><button class="round" data-word aria-label="Слушать слово">${icon.sound}</button><button class="round pale" data-keep aria-label="Сохранить слово" aria-pressed="${Boolean(state.words[wordId(t)])}">${icon.save}</button>${kanjiIn(t.s).length ? `<div class="kjs">${kanjiChips(t.s)}</div>` : ''}`;
  };
  // Карточка слова не должна закрывать само слово
  const lift = () => { const over = $('.w.on').getBoundingClientRect().bottom - $('.dock').getBoundingClientRect().top + 14; if (over > 0) scrollBy({ top: over, behavior: smooth }); };
  const halt = () => { playing = false; stop(); };
  const move = (i, scroll) => { cur = i; state.pos[id] = i; save(); paint(); if (scroll) lineEl(i).scrollIntoView({ block: 'center', behavior: smooth }); };
  async function playFrom(i) {
    playing = true;
    for (; i <= last; i++) { move(i, true); if (!(await say(story.lines[i].a))) { if (playing && player.error) { playing = false; paint(); } return; } }
    playing = false; paint();
  }
  const one = (i, scroll) => { halt(); move(i, scroll); say(story.lines[i].a); };
  const dock = (e) => {
    if (e.target.closest('.kjs a')) resume = { id, cur, picked };
    const b = e.target.closest('button'); if (!b) return;
    if ('all' in b.dataset) { if (playing) { halt(); paint(); } else playFrom(cur); }
    if (b.dataset.step) { const i = cur + Number(b.dataset.step); if (playing) playFrom(i); else one(i, true); }
    if ('tr' in b.dataset) { if (shown.has(cur)) shown.delete(cur); else shown.add(cur); paint(); if (shown.has(cur)) lineEl(cur).scrollIntoView({ block: 'nearest', behavior: smooth }); }
    if ('speak' in b.dataset) { halt(); paint(); openSpeak(story.lines[cur]); }
    if ('speed' in b.dataset) { const s = [1, 0.85, 0.7]; state.speed = s[(s.indexOf(state.speed) + 1) % 3]; save(); player.playbackRate = state.speed; paint(); }
    if (picked) { const t = story.lines[picked[0]].t[picked[1]]; if ('word' in b.dataset) { halt(); paint(); say(t.a, 1); } if ('keep' in b.dataset) { keep(t); card(); } }
  };
  view.onclick = (e) => {
    if (e.target.closest('.dock')) return;
    const b = e.target.closest('button');
    if (b?.dataset.w) { halt(); picked = b.dataset.w.split(',').map(Number); move(picked[0]); card(); lift(); say(story.lines[picked[0]].t[picked[1]].a, 1); }
    else if (b?.dataset.play) one(Number(b.dataset.play));
    else if (!b && picked) { picked = null; card(); }
  };
  draw();
  if (cur) requestAnimationFrame(() => { lineEl(cur).scrollIntoView({ block: 'center' }); if (picked) lift(); });
}

const isOpen = (s) => s.id in state.pos && !state.done[s.id];
const share = (s) => Math.round(((state.pos[s.id] ?? 0) + 1) / s.lines.length * 100);
const cover = (id) => `<span class="cover${state.done[id] ? ' read' : ''}">${COVERS[id].svg}</span>`;
const bookItem = (s) => `<li><a class="book" href="#read/${s.id}">${cover(s.id)}${isOpen(s) ? `<span class="meter"><i style="width:${share(s)}%"></i></span>` : ''}<small>${s.kind}, ${minutes(s)} мин${state.done[s.id] ? ', прочитано' : ''}</small><strong>${s.ru}</strong></a></li>`;
let genre = '';
function books() {
  const kinds = [...new Set(stories.map((s) => s.kind))];
  view.innerHTML = `<h1>Книги</h1><p class="soft">Открывай любую: над словами есть транслит, его можно выключить.</p>
    <div class="chips" role="group" aria-label="Жанр">${['', ...kinds].map((k) => `<button data-kind="${k}" aria-pressed="${genre === k}">${k || 'Все'}</button>`).join('')}</div>
    ${genre ? `<ul class="grid">${stories.filter((s) => s.kind === genre).map(bookItem).join('')}</ul>` : SHELVES.map(([name, levels]) => `<section aria-label="${name}"><h2>${name}</h2><ul class="shelf">${stories.filter((s) => levels.includes(s.level)).sort((a, b) => a.level - b.level).map(bookItem).join('')}</ul></section>`).join('')}`;
  view.querySelectorAll('[data-kind]').forEach((b) => { b.onclick = () => { const x = $('.chips').scrollLeft; genre = b.dataset.kind; books(); $('.chips').scrollLeft = x; $(`[data-kind="${genre}"]`).focus({ preventScroll: true }); }; });
}

function kanaView() {
  const conv = state.script === 'kata' ? toKata : (c) => c;
  const tabs = `<h1>Знаки</h1><div class="seg" style="margin:1rem 0"><button data-script="hira" aria-pressed="${state.script === 'hira'}">Хирагана</button><button data-script="kata" aria-pressed="${state.script === 'kata'}">Катакана</button><button data-script="kanji" aria-pressed="${state.script === 'kanji'}">Кандзи</button></div>`;
  view.innerHTML = state.script === 'kanji' ? tabs + kanjiListHTML() : `${tabs}<p class="soft">Нажми на знак, чтобы услышать его.</p>
    <table class="kana"><tbody>${ROWS.map((r) => `<tr>${[0, 1, 2, 3, 4].map((i) => (r.cells[i] ? `<td><button data-k="${r.cells[i]}"><span lang="ja">${conv(r.cells[i])}</span><small>${TR[r.cells[i]]?.[0] ?? 'н'}</small></button></td>` : '<td></td>')).join('')}</tr>`).join('')}</tbody></table>
    <div class="row end mid"><a class="btn main" href="#quiz/all">Угадать на слух</a></div>`;
  view.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.script) { state.script = b.dataset.script; save(); kanaView(); }
    if (b.dataset.k) {
      const c = b.dataset.k; sayKana(c);
      openSheet(`<h2 id="sheet-title" class="big-ja" lang="ja">${c} ${toKata(c)}</h2><p class="center">Хирагана и катакана, звук «${TR[c]?.[0] ?? 'н'}»</p>${KANA_TIP[c] ? `<p>${KANA_TIP[c]}</p>` : ''}<div class="row end mid"><button class="btn main" data-say>${icon.sound}Слушать</button><button class="btn" data-close>Закрыть</button></div>`);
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
    view.innerHTML = `<div class="top"><a class="ico" href="#${step ? 'plan' : 'kana'}" aria-label="Закрыть">${icon.close}</a><span>${n + 1} из ${deck.length}</span></div><h1>Какой это знак?</h1><div class="row end"><button class="btn main" data-say>${icon.sound}Слушать</button></div>
      <div class="choices">${shuffle([c, ...wrong]).map((o) => `<button lang="ja" data-o="${o}">${conv(o)}</button>`).join('')}</div>`;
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
  view.innerHTML = `<div class="top"><a class="ico" href="#plan" aria-label="Закрыть">${icon.close}</a></div><h1>${step.title}</h1><p class="soft">Послушай каждый знак несколько раз, потом проверь себя.</p>
    <div class="choices">${pool.map((c) => `<button data-k="${c}"><span lang="ja">${conv(c)}</span><small>${sound(c)}</small></button>`).join('')}</div>${pool.filter((c) => KANA_TIP[c]).map((c) => `<p><b lang="ja">${conv(c)}</b> ${KANA_TIP[c]}</p>`).filter((x, i, a) => a.findIndex((y) => y.split('</b>')[1] === x.split('</b>')[1]) === i).join('')}
    <div class="row end"><button class="btn main" data-go>Проверить себя</button></div>`;
  view.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => sayKana(b.dataset.k); });
  $('[data-go]').onclick = next;
}

const K = (id, title, rows, script = 'hira') => ({ id: `${script}-${id}`, title, rows, script });
const R = (id) => ({ id, story: stories.find((s) => s.id === id) });
const PLAN = [
  K('a', 'Хирагана: гласные', ['a']), R('first'), K('ka', 'Хирагана: ряд «ка»', ['ka']), R('seasons'), K('sa', 'Хирагана: ряд «са»', ['sa']), R('moon-cat'),
  K('ta', 'Хирагана: ряд «та»', ['ta']), K('na', 'Хирагана: ряд «на»', ['na']), R('moon-rabbit'), K('ha', 'Хирагана: ряд «ха»', ['ha']), R('frog-rain'), K('ma', 'Хирагана: ряд «ма»', ['ma']), R('amaterasu'),
  K('ya', 'Хирагана: «я», «ва», «н»', ['ya', 'wa', 'n']), K('ra', 'Хирагана: ряд «ра»', ['ra']), R('inaba'), K('ga', 'Звонкие «га» и «дза»', ['ga', 'za']), R('kasajizo'), K('da', 'Звонкие «да», «ба» и «па»', ['da', 'ba', 'pa']), R('momotaro'),
  K('1', 'Катакана: от «а» до «са»', ['a', 'ka', 'sa'], 'kata'), R('orochi'), K('2', 'Катакана: от «та» до «ха»', ['ta', 'na', 'ha'], 'kata'), R('urashima'), K('3', 'Катакана: от «ма» до «н»', ['ma', 'ya', 'ra', 'wa', 'n'], 'kata'), R('kaguya'),
  R('haiku'), R('hyakunin'), R('amenimo'), R('tebukuro'), R('tebukuro2'), R('tebukuro3'), R('tebukuro4'), R('neko'), R('kumo'), R('makura'),
];
const tick = (id) => (state.done[id] ? `<span class="tick">${icon.check}</span>` : '');
const stepItem = (p) => (p.story
  ? `<a class="item" href="#read/${p.id}"><span class="thumb">${COVERS[p.id].svg}</span><div><strong>${p.story.ru}</strong><span class="soft">${p.story.kind}, ${minutes(p.story)} мин${state.done[p.id] ? ', прочитано' : ''}</span></div>${tick(p.id)}</a>`
  : `<a class="item" href="#quiz/${p.id}"><span class="thumb kana" lang="ja" aria-hidden="true">${(p.script === 'kata' ? toKata : (c) => c)(rowKana(p.rows[0])[0])}</span><div><strong>${p.title}</strong><span class="soft">Послушать и узнать на слух${state.done[p.id] ? ', пройдено' : ''}</span></div>${tick(p.id)}</a>`);
const dueWords = () => Object.entries(state.words).filter(([, w]) => w.due <= Date.now());
function plan() {
  const left = PLAN.filter((p) => !state.done[p.id]);
  const due = dueWords().length, signs = dueKanji(), passed = PLAN.length - left.length;
  const size = { 10: 1, 20: 2, 30: 3 }[state.minutes];
  const open = stories.filter(isOpen);
  const next = left.find((p) => p.story)?.story ?? stories.find((s) => s.id === 'haiku');
  view.innerHTML = `<div class="head"><h1>Для тебя</h1><img src="icons/icon-180.png" alt=""></div>
    <a class="hero" href="#read/${next.id}" style="--c:${COVERS[next.id].bg}"><div><h2>${next.ru}</h2><p>${left.length ? `Следующая книга, ${minutes(next)} мин` : 'Все книги прочитаны. Попробуй без подсказок.'}</p><span class="go">Читать ${icon.go}</span></div>${cover(next.id)}</a>
    ${open.length ? `<h2>Продолжить чтение</h2><ul class="shelf">${open.map(bookItem).join('')}</ul>` : ''}
    <h2>Мой план</h2><div class="card"><div class="segs" aria-hidden="true">${PLAN.map((_, i) => `<i${i < passed ? ' class="on"' : ''}></i>`).join('')}</div><p class="soft">Пройдено ${passed} из ${PLAN.length}</p>
      <ul class="list">${left.slice(0, size).map((p) => `<li>${stepItem(p)}</li>`).join('')}${due ? `<li><a class="item" href="#words"><span class="thumb kana" lang="ja" aria-hidden="true">語</span><div><strong>Повторить слова</strong><span class="soft">Ждут повторения: ${due}</span></div></a></li>` : ''}${signs.length ? `<li><a class="item" href="#kanji/${signs[0]}/memory"><span class="thumb kana" lang="ja" aria-hidden="true">字</span><div><strong>Повторить кандзи</strong><span class="soft">Ждут повторения: ${signs.length}</span></div></a></li>` : ''}</ul>
      <fieldset style="margin:.8rem 0 0"><legend>Минут в день</legend><div class="seg">${[10, 20, 30].map((m) => `<button data-min="${m}" aria-pressed="${state.minutes === m}">${m}</button>`).join('')}</div></fieldset>
      <details><summary>Весь путь ${icon.down}</summary><ul class="list">${PLAN.map((p) => `<li>${stepItem(p)}</li>`).join('')}</ul></details></div>
    ${voice ? `<p class="foot">Озвучка: ${voice}</p>` : ''}`;
  view.querySelectorAll('[data-min]').forEach((b) => { b.onclick = () => { state.minutes = Number(b.dataset.min); save(); plan(); $(`[data-min="${state.minutes}"]`).focus({ preventScroll: true }); }; });
}

function words() {
  const all = Object.entries(state.words), due = dueWords();
  if (!all.length) { view.innerHTML = '<h1>Слова</h1><p class="soft">Открой книгу, нажми на слово, а потом на закладку. Слово появится здесь для повторения.</p><div class="row end"><a class="btn main" href="#books">Открыть книги</a></div>'; return; }
  const list = `<h2>Все слова: ${all.length}</h2><div class="card"><ul class="list">${all.map(([id, w]) => `<li><button class="item" data-id="${id}"><div><strong lang="ja">${w.s}</strong><span class="soft">${translit(w.k, 'ru')}, ${w.g}</span></div></button></li>`).join('')}</ul></div>`;
  if (!due.length) view.innerHTML = `<h1>На сегодня всё</h1><p class="soft">Слова вернутся, когда придёт время их вспомнить.</p>${list}`;
  else {
    const [id, w] = due[0];
    view.innerHTML = `<h1>Повторить: ${due.length}</h1><div class="card" style="margin-top:1.1rem"><p class="big-ja word" lang="ja">${w.s}</p><div data-back hidden class="center"><p class="soft"><span lang="ja">${w.k}</span>, ${translit(w.k, 'ru')}</p><p>${w.g}</p></div>
      <div class="row end mid" data-act><button class="btn main" data-show>Показать ответ</button></div></div>${list}`;
    $('[data-show]').onclick = () => {
      say(clips.get(id), 1); $('[data-back]').hidden = false;
      $('[data-act]').innerHTML = '<button class="btn" data-no>Забыл</button><button class="btn main" data-yes>Помню</button>';
      const grade = (box) => { state.words[id].box = box; state.words[id].due = box ? Date.now() + BOXES[box] * DAY : Date.now() + 6e5; save(); words(); };
      $('[data-no]').onclick = () => grade(0); $('[data-yes]').onclick = () => grade(Math.min(w.box + 1, BOXES.length - 1));
    };
  }
  view.querySelectorAll('[data-id]').forEach((b) => { b.onclick = () => { const w = state.words[b.dataset.id]; openWord(w); }; });
  sheet.addEventListener('close', () => { if (location.hash === '#words') words(); }, { once: true });
}

let back = '#books', kanjiBack = '#kana', here = '', leftAt = 0;
addEventListener('click', (e) => { if (e.target.closest('a[href^="#kanji/"]')) leftAt = scrollY; }, true);
function route() {
  stop(); if (sheet.open) sheet.close();
  view.onclick = null;
  const [page, arg, stage] = (location.hash.slice(1) || 'plan').split('/');
  const was = here.split('/')[0], sign = page === 'kanji';
  if (sign && was && was !== 'kanji') kanjiBack = `#${here}`;
  if (!sign && page !== 'read') back = `#${page}`;
  here = location.hash.slice(1) || 'plan';
  document.body.classList.toggle('in-reader', page === 'read' || sign);
  view.classList.toggle('reading', page === 'read');
  view.classList.toggle('signing', sign);
  const tab = { read: 'books', quiz: 'kana', kanji: 'kana' }[page] ?? page;
  document.querySelectorAll('#tabs a').forEach((a) => { if (a.hash === `#${tab}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  ({ plan, books, kana: kanaView, words, read: () => reader(arg), quiz: () => quiz(arg), kanji: () => kanjiView(decodeURIComponent(arg ?? ''), stage) }[page] ?? plan)();
  scrollTo(0, was === 'kanji' && !sign && page !== 'read' ? leftAt : 0);
}
addEventListener('hashchange', route);
route();
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
