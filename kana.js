// Кана: порядок рядов, перевод хираганы в катакану, запись кириллицей (система Поливанова) и ромадзи.
const ROWS = [
  ['a', 'あいうえお'], ['ka', 'かきくけこ'], ['sa', 'さしすせそ'], ['ta', 'たちつてと'], ['na', 'なにぬねの'],
  ['ha', 'はひふへほ'], ['ma', 'まみむめも'], ['ya', 'や ゆ よ'], ['ra', 'らりるれろ'], ['wa', 'わ   を'], ['n', 'ん'],
  ['ga', 'がぎぐげご'], ['za', 'ざじずぜぞ'], ['da', 'だぢづでど'], ['ba', 'ばびぶべぼ'], ['pa', 'ぱぴぷぺぽ'],
].map(([id, s]) => ({ id, cells: [...s].map((c) => (c === ' ' ? '' : c)) }));
const rowKana = (id) => ROWS.find((r) => r.id === id).cells.filter(Boolean);

const TR = {};
const put = (kana, ru, en) => { const r = ru.split(' '), e = en.split(' '); kana.split(' ').forEach((k, i) => { TR[k] = [r[i], e[i]]; }); };
put('あ い う え お か き く け こ', 'а и у э о ка ки ку кэ ко', 'a i u e o ka ki ku ke ko');
put('さ し す せ そ た ち つ て と', 'са си су сэ со та ти цу тэ то', 'sa shi su se so ta chi tsu te to');
put('な に ぬ ね の は ひ ふ へ ほ', 'на ни ну нэ но ха хи фу хэ хо', 'na ni nu ne no ha hi fu he ho');
put('ま み む め も や ゆ よ ら り る れ ろ わ を', 'ма ми му мэ мо я ю ё ра ри ру рэ ро ва о', 'ma mi mu me mo ya yu yo ra ri ru re ro wa o');
put('が ぎ ぐ げ ご ざ じ ず ぜ ぞ だ ぢ づ で ど', 'га ги гу гэ го дза дзи дзу дзэ дзо да дзи дзу дэ до', 'ga gi gu ge go za ji zu ze zo da ji zu de do');
put('ば び ぶ べ ぼ ぱ ぴ ぷ ぺ ぽ', 'ба би бу бэ бо па пи пу пэ по', 'ba bi bu be bo pa pi pu pe po');
for (const [k, ru, en] of [['き', 'к', 'ky'], ['し', 'с', 'sh'], ['ち', 'т', 'ch'], ['に', 'н', 'ny'], ['ひ', 'х', 'hy'], ['み', 'м', 'my'], ['り', 'р', 'ry'], ['ぎ', 'г', 'gy'], ['じ', 'дз', 'j'], ['び', 'б', 'by'], ['ぴ', 'п', 'py']])
  [['ゃ', 'я', 'a'], ['ゅ', 'ю', 'u'], ['ょ', 'ё', 'o']].forEach(([s, v, e]) => { TR[k + s] = [ru + v, en + e]; });

const toHira = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96));
const toKata = (s) => s.replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 96));

function translit(word, lang) {
  const i = lang === 'ru' ? 0 : 1;
  if (word === 'は') return ['ва', 'wa'][i];
  if (word === 'へ') return ['э', 'e'][i];
  if (word === 'いう') return ['ю:', 'yu:'][i];
  if (word === 'そういう') return ['со:ю:', 'so:yu:'][i];
  const s = toHira(word);
  let out = '', double = false;
  for (let p = 0; p < s.length; p++) {
    const c = s[p];
    const last = out.slice(-1);
    if (c === 'っ') { double = true; continue; }
    if (c === 'ー' || (c === 'う' && /[оёуюou]/.test(last)) || (c === 'お' && /[оёo]/.test(last))) { out += ':'; continue; }
    if (c === 'ん') {
      const next = TR[s[p + 1]]?.[i][0] ?? '';
      out += /[пбмpbm]/.test(next) ? ['м', 'm'][i] : /[аиуэояюёaiueoy]/.test(next) ? ['нъ', "n'"][i] : ['н', 'n'][i];
      continue;
    }
    const pair = TR[s.slice(p, p + 2)];
    let syl = (pair ?? TR[c])?.[i];
    if (!syl) continue;
    if (pair) p++;
    if (double) { syl = (syl.startsWith('ch') ? 't' : syl[0]) + syl; double = false; }
    out += syl;
  }
  return out;
}
const KANA_TIP = {
  し: 'Между «си» и «щи». Язык ближе к нёбу, чем в русском «си».', ち: 'Между «ти» и «чи», мягко и без нажима.',
  つ: 'Как «цу», но короткое: губы почти не округляются.', ふ: 'Не русское «ф»: зубы не касаются губы, воздух просто дует между губами.',
  う: 'Губы расслаблены, не вытягивай их трубочкой.', を: 'Сейчас звучит как «о». Стоит после слова, на которое направлено действие.',
  ん: 'Носовой звук, занимает целый такт. Перед «п», «б», «м» похож на «м».', は: 'В слове читается «ха», а как отдельная частица «ва».', へ: 'В слове читается «хэ», а как частица направления «э».',
};
for (const c of 'らりるれろ') KANA_TIP[c] = 'Один лёгкий удар языком, между русскими «р» и «л». Не раскатывай «р».';
