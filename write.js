// Кандзи: показ порядка черт, обводка пальцем и письмо по памяти. Знак нарисован в квадрате 109 на 109.
const KANJI = window.KANJI ?? {};
const kanjiIn = (s) => [...new Set(s)].filter((c) => KANJI[c]);
const shortMean = (c) => KANJI[c].m.split(/[,;(]/)[0].trim();
const plural = (n, one, few, many) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? few : many}`;
const kanjiChips = (s) => kanjiIn(s).map((c) => `<a href="#kanji/${c}"><b lang="ja">${c}</b>${shortMean(c)}</a>`).join('');

const POINTS = 24;
const along = (len, at) => ({ len, pts: Array.from({ length: POINTS }, (_, i) => at(len * i / (POINTS - 1))) });
const samplePath = (path) => { const len = path.getTotalLength(); return along(len, (d) => { const p = path.getPointAtLength(d); return [p.x, p.y]; }); };
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function sampleDrawn(pts) {
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + gap(pts[i - 1], pts[i]));
  let i = 1;
  return along(at.at(-1), (d) => {
    while (i < pts.length - 1 && at[i] < d) i++;
    const k = (d - at[i - 1]) / (at[i] - at[i - 1] || 1);
    return [0, 1].map((x) => pts[i - 1][x] + (pts[i][x] - pts[i - 1][x]) * k);
  });
}
// Отдельно сравниваем место черты и её форму: по памяти место можно держать не так точно, форму и направление нужно
function compare(drawn, goal, loose) {
  const mid = (pts) => [0, 1].map((x) => pts.reduce((n, p) => n + p[x], 0) / POINTS);
  const a = mid(drawn.pts), b = mid(goal.pts);
  const shift = gap(a, b);
  const shape = drawn.pts.reduce((n, p, i) => n + gap([p[0] - a[0], p[1] - a[1]], [goal.pts[i][0] - b[0], goal.pts[i][1] - b[1]]), 0) / POINTS;
  const way = (s) => [s.pts.at(-1)[0] - s.pts[0][0], s.pts.at(-1)[1] - s.pts[0][1]];
  const u = way(drawn), v = way(goal), turn = (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1);
  const ok = shift < (loose ? 22 : 15) && shape < Math.max(6, Math.min(loose ? 13 : 11, goal.len * 0.24)) && drawn.len > goal.len * 0.4 && drawn.len < goal.len * 2 + 12
    && (Math.hypot(...v) < goal.len * 0.3 || turn > (goal.len < 22 ? 0.35 : 0.6));
  return { ok, score: shift + shape * 2 };
}
// Что нарисовано: нужная черта, более поздняя, нужная наоборот или совсем другая
function judge(drawn, goals, cur, loose) {
  const now = compare(drawn, goals[cur], loose);
  const later = goals.slice(cur + 1).map((g) => compare(drawn, g, loose)).filter((r) => r.ok).sort((a, b) => a.score - b.score)[0];
  if (later && (!now.ok || later.score < now.score * 0.5)) return 'later';
  if (now.ok) return 'ok';
  return compare({ len: drawn.len, pts: [...drawn.pts].reverse() }, goals[cur], loose).ok ? 'back' : 'no';
}

const dueKanji = () => Object.keys(state.kanji).filter((c) => KANJI[c] && state.kanji[c].due <= Date.now());
const kunHTML = (r) => `<span lang="ja">${r.split('.')[0]}${r.includes('.') ? `<span class="soft">${r.split('.')[1]}</span>` : ''}</span> ${translit(r.replace('.', ''), 'ru')}`;
const readingsHTML = (k) => [[k.kun, 'Отдельно'], [k.on, 'В составных словах']].filter(([list]) => list.length).map(([list, name], i) => `<p><span class="soft">${name}:</span> ${list.map(i || !k.kun.length ? (r) => `<span lang="ja">${r}</span> ${translit(r, 'ru')}` : kunHTML).join(', ')}</p>`).join('');
function wordsWith(c) {
  const seen = new Map();
  for (const s of stories) for (const l of s.lines) for (const t of l.t) if (t.g && t.s.includes(c) && !seen.has(wordId(t))) seen.set(wordId(t), t);
  return [...seen.values()].sort((a, b) => a.s.length - b.s.length).slice(0, 8);
}

function kanjiView(c, first = 'look') {
  const k = KANJI[c];
  if (!k) { state.script = 'kanji'; return kanaView(); }
  const total = k.s.length, count = plural(total, 'черта', 'черты', 'черт'), list = wordsWith(c);
  let mode = first === 'memory' ? 'memory' : 'look', cur = 0, misses = 0, hints = 0, helped = false;
  view.innerHTML = `<header class="bar"><a class="ico" href="${kanjiBack}" aria-label="Закрыть">${icon.close}</a><strong>Кандзи</strong></header>
    <div class="sign"><h1 lang="ja">${c}</h1><div><strong>${k.m}</strong><span class="soft">${count}</span></div></div>
    <div class="seg" role="group" aria-label="Как учить">${[['look', 'Смотреть'], ['trace', 'Обводить'], ['memory', 'По памяти']].map(([m, name]) => `<button data-mode="${m}">${name}</button>`).join('')}</div>
    <svg class="pad" viewBox="0 0 109 109" role="img"><path class="axis" d="M54.5 4v101M4 54.5h101"/><g class="ghost">${k.s.map((d) => `<path d="${d}"/>`).join('')}</g><g class="done"></g><g class="guide"></g><path class="ink"/></svg>
    <p class="center tip" role="status"></p>
    <div class="row mid"><button class="btn" data-again>${icon.again}Заново</button><button class="btn" data-show>Показать черту</button><button class="btn main" data-next></button></div>
    <div class="about">${readingsHTML(k) ? `<h2>Как читается</h2>${readingsHTML(k)}` : ''}${k.p.length ? `<h2>Из чего состоит</h2><div class="kjs">${kanjiChips(k.p.join(''))}</div>` : ''}
      <h2>Слова из книг</h2><ul class="list">${list.map((t, i) => `<li><button class="item" data-i="${i}"><div><strong lang="ja">${t.s}</strong><span class="soft">${translit(t.k ?? t.s, 'ru')}, ${t.g}</span></div><span class="tick">${icon.sound}</span></button></li>`).join('')}</ul></div>`;
  const pad = $('.pad'), done = $('.done', pad), guide = $('.guide', pad), ink = $('.ink', pad), tip = $('.tip'), nextBtn = $('[data-next]');
  const goals = [...pad.querySelectorAll('.ghost path')].map(samplePath);
  const tell = (text) => { tip.textContent = text; };

  const guideHTML = (i) => {
    const { pts, len } = goals[i], [x, y] = pts[0], [ex, ey] = pts.at(-1), [bx, by] = pts.at(len < 30 ? -6 : -3);
    const turn = Math.atan2(ey - by, ex - bx) * 180 / Math.PI;
    return `<path d="${k.s[i]}"/><path class="arrow" d="M-5-4.500L0 0l-5 4.500" transform="translate(${ex} ${ey}) rotate(${turn})"/><circle cx="${x}" cy="${y}" r="4.600"/><text x="${x}" y="${y + 2.1}">${i + 1}</text>`;
  };
  const ask = () => {
    const hint = mode === 'trace' || helped;
    guide.innerHTML = hint ? guideHTML(cur) : '';
    tell(`Черта ${cur + 1} из ${total}: ${hint ? 'веди от кружка по стрелке' : 'пиши по памяти'}`);
  };
  const look = () => {
    let at = 0.2;
    done.innerHTML = k.s.map((d, i) => {
      // Номер стоит перед началом черты, с обратной стороны от её направления
      const dur = 0.25 + goals[i].len / 160, [[x0, y0], , , [x3, y3]] = goals[i].pts, far = gap([x0, y0], [x3, y3]) || 1;
      const x = x0 - (x3 - x0) / far * 6.5, y = y0 - (y3 - y0) / far * 6.5 + 2, html = `<path class="run" pathLength="1" style="--at:${at.toFixed(2)}s;--dur:${dur.toFixed(2)}s" d="${d}"/><text style="--at:${at.toFixed(2)}s" x="${x.toFixed(1)}" y="${y.toFixed(1)}">${i + 1}</text>`;
      at += dur + 0.14;
      return html;
    }).join('');
    tell(`${count}. Смотри, в каком порядке их пишут`);
  };
  const buttons = () => {
    const ready = mode !== 'look' && cur === total;
    $('[data-show]').hidden = mode === 'look' || ready;
    nextBtn.hidden = mode !== 'look' && !ready;
    nextBtn.textContent = mode === 'look' ? 'Обводить' : mode === 'trace' ? 'По памяти' : dueKanji().some((x) => x !== c) ? 'Следующий знак' : 'Готово';
  };
  const start = (m) => {
    mode = m; cur = misses = hints = 0; helped = false;
    done.innerHTML = guide.innerHTML = ''; ink.removeAttribute('d'); pad.classList.remove('ready');
    pad.dataset.mode = mode;
    pad.setAttribute('aria-label', mode === 'look' ? `Знак ${c}, показ порядка черт` : `Поле для письма, знак ${c}`);
    // По памяти ни сам знак, ни слова с ним на экране не видны
    $('.sign h1').textContent = mode === 'memory' ? '？' : c; $('.about').hidden = mode === 'memory';
    view.querySelectorAll('[data-mode]').forEach((b) => { if (b !== pad) b.setAttribute('aria-pressed', String(b.dataset.mode === mode)); });
    if (mode === 'look') look(); else ask();
    buttons();
  };
  const end = () => {
    guide.innerHTML = ''; pad.classList.add('ready');
    if (mode === 'trace') { state.kanji[c] ??= { box: 0, due: Date.now() + 6e5 }; tell('Все черты на месте. Теперь попробуй по памяти'); }
    else {
      const box = hints ? 0 : Math.min((state.kanji[c]?.box ?? 0) + 1, BOXES.length - 1);
      state.kanji[c] = { box, due: Date.now() + (box ? BOXES[box] * DAY : 6e5) };
      tell(hints ? `Получилось с подсказками: ${hints}. Напиши ещё раз` : `Верно, без подсказок! Повторим через ${plural(BOXES[box], 'день', 'дня', 'дней')}`);
      $('.sign h1').textContent = c; $('.about').hidden = false;
    }
    save(); buttons();
  };
  const accept = () => {
    ink.removeAttribute('d');
    done.insertAdjacentHTML('beforeend', `<path d="${k.s[cur]}"/>`);
    cur++; misses = 0; helped = false;
    if (cur === total) end(); else ask();
  };

  // Иначе iPhone принимает быстрые черты за свои жесты и теряет следующее нажатие на кнопку
  for (const type of ['touchstart', 'touchmove', 'touchend']) pad.addEventListener(type, (e) => e.preventDefault(), { passive: false });
  let drawn = null;
  const spot = (e) => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 109, (e.clientY - r.top) / r.height * 109]; };
  pad.onpointerdown = (e) => {
    if (mode === 'look' || cur === total || drawn || e.button) return;
    drawn = [spot(e)]; pad.setPointerCapture(e.pointerId);
    ink.classList.remove('bad');
  };
  pad.onpointermove = (e) => {
    if (!drawn) return;
    const all = e.getCoalescedEvents?.() ?? [];
    for (const x of all.length ? all : [e]) drawn.push(spot(x));
    ink.setAttribute('d', `M${drawn.map((p) => p.map((n) => n.toFixed(1)).join(' ')).join('L')}`);
  };
  pad.onpointercancel = () => { drawn = null; ink.removeAttribute('d'); };
  pad.onpointerup = () => {
    if (!drawn) return;
    const line = sampleDrawn(drawn); drawn = null;
    if (line.len < 3) { ink.removeAttribute('d'); return; }
    const answer = judge(line, goals, cur, mode === 'memory');
    if (answer === 'ok') { accept(); return; }
    ink.classList.add('bad'); misses++;
    if (mode === 'memory' && misses === 2 && !helped) { helped = true; hints++; ask(); }
    tell({ later: `Эта черта будет позже. Сейчас нужна ${cur + 1}-я`, back: 'Черта та, но вести её нужно в другую сторону', no: mode === 'trace' || helped ? 'Начни от кружка и веди по стрелке' : 'Не похоже на эту черту. Попробуй ещё раз' }[answer]);
  };

  view.onclick = (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mode) start(b.dataset.mode);
    if ('again' in b.dataset) start(mode);
    if ('show' in b.dataset) { if (!helped) hints++; accept(); }
    if ('i' in b.dataset) say(clips.get(wordId(list[b.dataset.i])), 1);
    if ('next' in b.dataset) {
      if (mode === 'look') start('trace');
      else if (mode === 'trace') start('memory');
      else { const more = dueKanji().find((x) => x !== c); location.hash = more ? `#kanji/${more}/memory` : kanjiBack; }
    }
  };
  start(mode);
}

const GRADES = [[[1], '1-й класс японской школы'], [[2], '2-й класс'], [[3], '3-й класс'], [[4], '4-й класс'], [[5], '5-й класс'], [[6], '6-й класс'], [[8], 'Средняя школа'], [[0, 9, 10], 'Редкие и старые знаки']];
function kanjiListHTML() {
  const due = dueKanji(), known = Object.keys(state.kanji).filter((c) => KANJI[c]);
  const cells = (list) => `<ul class="signs">${list.map((c) => `<li><a href="#kanji/${c}"${state.kanji[c]?.box ? ' class="known"' : ''}><b lang="ja">${c}</b><small>${shortMean(c)}</small></a></li>`).join('')}</ul>`;
  return `<p class="soft">Выбери знак: посмотри порядок черт, обведи его пальцем и напиши по памяти. Здесь все кандзи из книг.</p>
    ${due.length ? `<div class="row end"><a class="btn main" href="#kanji/${due[0]}/memory">Повторить: ${due.length}</a></div>` : ''}
    ${known.length ? `<h2>Уже начаты</h2>${cells(known)}` : ''}
    ${GRADES.map(([grades, name]) => `<h2>${name}</h2>${cells(Object.keys(KANJI).filter((c) => grades.includes(KANJI[c].g)).sort((a, b) => KANJI[a].s.length - KANJI[b].s.length))}`).join('')}
    <p class="foot">Порядок черт: <a href="https://kanjivg.tagaini.net" target="_blank" rel="noopener">KanjiVG</a>, Ulrich Apel, CC BY-SA 3.0. Чтения: <a href="https://www.edrdg.org/wiki/index.php/KANJIDIC_Project" target="_blank" rel="noopener">KANJIDIC2</a>, EDRDG, CC BY-SA 4.0.</p>`;
}
