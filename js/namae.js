// 氏名の中日漢字ナビ｜姓名中日汉字导航 — 変換と整形の関数（DOM に触れない）
// © 上野振宇

const TONE_MARKS = /[̀́̄̌]/g;

/** 声調を外して小文字にする（ǖ→ü、v→ü、数字の声調も外す） */
export function stripTone(syl) {
  return String(syl).trim().toLowerCase().replace(/[0-5]/g, '').replace(/v/g, 'ü')
    .normalize('NFD').replace(TONE_MARKS, '').normalize('NFC');
}

/** 1音節を片仮名に。表にない音節はピンインのまま ok:false */
export function toKatakana(syl, kana) {
  const s = stripTone(syl);
  const k = kana.map[s];
  return k ? { kana: k, ok: true } : { kana: s, ok: false };
}

function partKatakana(syls, kana) {
  return syls.map(s => toKatakana(s, kana).kana).join('');
}

/** 姓と名の片仮名（全角空白で区切る） */
export function nameKatakana(sur, giv, kana) {
  return [partKatakana(sur, kana), partKatakana(giv, kana)].filter(Boolean).join('　');
}

function cap(s) {
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/** 音節を続けて書く。2音節目以降が a・o・e で始まるときは隔音符号 ' */
function joinSyllables(syls) {
  return syls.map((s, i) => {
    const t = String(s).trim();
    return i > 0 && /^[aoe]/.test(stripTone(t)) ? "'" + t : t;
  }).join('');
}

/** GB/T 28039-2011 の書き方：姓・名を空白で分け、それぞれ頭を大文字。双姓はハイフン */
export function pinyinStandard(sur, giv, opt = {}) {
  const s = opt.double && sur.length === 2
    ? cap(String(sur[0]).trim()) + '-' + cap(String(sur[1]).trim())
    : cap(joinSyllables(sur));
  return [s, cap(joinSyllables(giv))].filter(Boolean).join(' ');
}

function passportSyl(s) {
  return stripTone(s).replace(/^([ln])ü/, '$1yu').replace(/ü/g, 'u');
}

/** パスポート形：全部大文字・声調と隔音符号なし・双姓のハイフンなし・lü/nü は LYU/NYU */
export function pinyinPassport(sur, giv, opt = {}) {
  const part = syls => syls.map(passportSyl).join('').toUpperCase();
  return [part(sur), part(giv)].filter(Boolean).join(' ');
}

// @radicals-start（tools/make_radicals.py が作る。Unicode EquivalentUnifiedIdeograph 18.0、348字）
const RADICALS = new Map(Array.from('⺁厂⺂乛⺃乚⺄乙⺅亻⺆冂⺇𠘨⺈刀⺉刂⺊卜⺋㔾⺌小⺍小⺎兀⺏尣⺐尢⺑𡯂⺒巳⺓幺⺔彑⺕𫜹⺖忄⺗心⺘扌⺙攵⺛旡⺜日⺝月⺞歺⺟母⺠民⺡氵⺢氺⺣灬⺤爫⺥爫⺦丬⺧牛⺨犭⺩王⺪𤴔⺫目⺬示⺭礻⺮𥫗⺯糹⺰纟⺱罓⺲罒⺳㓁⺴冗⺵𦉫⺶羊⺷𦍌⺸𦍋⺹耂⺺肀⺻聿⺼肉⺽𦥑⺾艹⺿艹⻀艹⻁虎⻂衤⻃覀⻄西⻅见⻆角⻇𧢲⻈讠⻉贝⻊𧾷⻋车⻌辶⻍辶⻎辶⻏邑⻐钅⻑長⻒镸⻓长⻔门⻕𨸏⻖阝⻗雨⻘青⻙韦⻚页⻛风⻜飞⻝食⻞𩙿⻟飠⻠饣⻡𩠐⻢马⻣骨⻤鬼⻥鱼⻦鸟⻧卤⻨麦⻩黄⻪黾⻫斉⻬齐⻭歯⻮齿⻯竜⻰龙⻱龜⻲亀⻳龟⼀一⼁丨⼂丶⼃丿⼄乙⼅亅⼆二⼇亠⼈人⼉儿⼊入⼋八⼌冂⼍冖⼎冫⼏几⼐凵⼑刀⼒力⼓勹⼔匕⼕匚⼖匸⼗十⼘卜⼙卩⼚厂⼛厶⼜又⼝口⼞囗⼟土⼠士⼡夂⼢夊⼣夕⼤大⼥女⼦子⼧宀⼨寸⼩小⼪尢⼫尸⼬屮⼭山⼮巛⼯工⼰己⼱巾⼲干⼳幺⼴广⼵廴⼶廾⼷弋⼸弓⼹彐⼺彡⼻彳⼼心⼽戈⼾戶⼿手⽀支⽁攴⽂文⽃斗⽄斤⽅方⽆无⽇日⽈曰⽉月⽊木⽋欠⽌止⽍歹⽎殳⽏毋⽐比⽑毛⽒氏⽓气⽔水⽕火⽖爪⽗父⽘爻⽙爿⽚片⽛牙⽜牛⽝犬⽞玄⽟玉⽠瓜⽡瓦⽢甘⽣生⽤用⽥田⽦疋⽧疒⽨癶⽩白⽪皮⽫皿⽬目⽭矛⽮矢⽯石⽰示⽱禸⽲禾⽳穴⽴立⽵竹⽶米⽷糸⽸缶⽹网⽺羊⽻羽⽼老⽽而⽾耒⽿耳⾀聿⾁肉⾂臣⾃自⾄至⾅臼⾆舌⾇舛⾈舟⾉艮⾊色⾋艸⾌虍⾍虫⾎血⾏行⾐衣⾑襾⾒見⾓角⾔言⾕谷⾖豆⾗豕⾘豸⾙貝⾚赤⾛走⾜足⾝身⾞車⾟辛⾠辰⾡辵⾢邑⾣酉⾤釆⾥里⾦金⾧長⾨門⾩阜⾪隶⾫隹⾬雨⾭靑⾮非⾯面⾰革⾱韋⾲韭⾳音⾴頁⾵風⾶飛⾷食⾸首⾹香⾺馬⾻骨⾼高⾽髟⾾鬥⾿鬯⿀鬲⿁鬼⿂魚⿃鳥⿄鹵⿅鹿⿆麥⿇麻⿈黃⿉黍⿊黑⿋黹⿌黽⿍鼎⿎鼓⿏鼠⿐鼻⿑齊⿒齒⿓龍⿔龜⿕龠㇆𠃌㇏乀㇐一㇑丨㇒丿㇓丿㇔丶㇕𠃍㇖乛㇗𠃊㇘𠃎㇙𠄌㇚亅㇛𡿨㇜𠃋㇝乀㇞𠃑㇟乚㇠乙㇡𠄎').reduce((a, c, i, arr) => (i % 2 ? a : a.concat([[c, arr[i + 1]]])), []));
// @radicals-end

const VS_RE = /[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]/gu;

/** 1字を簡体字に直す。表にない字は simp:null。
 *  部首の記号（⾦など）は統合漢字に、異体字セレクターは外してから引く。from は入力したままの字 */
export function normalizeInput(ch, data) {
  const typed = String(ch).normalize('NFC').replace(/[\s\u3000]/g, '');
  if (!typed) return { simp: null, from: null };
  if (data.chars[typed]) return { simp: typed, from: null };
  if (data.from[typed]) return { simp: data.from[typed], from: typed };
  const base = Array.from(typed.replace(VS_RE, '')).map(x => RADICALS.get(x) || x).join('');
  if (base !== typed && data.chars[base]) return { simp: base, from: typed };
  if (base !== typed && data.from[base]) return { simp: data.from[base], from: typed };
  return { simp: null, from: typed };
}

export const SURNAME_READING_NOTE = { ja: '姓の読みは本人に確かめる', zh: '请向本人确认姓的读音' };

/** 字の情報を画面用にまとめる。role は "surname"（姓）か "given"（名）。notes は {ja, zh} の配列 */
export function charView(simp, data, role) {
  const r = data.chars[simp];
  if (!r) return null;
  let jp = r.jp;
  let koseki = r.koseki;
  const notes = [];
  if (role === 'surname' && r.surname) {
    // 姓の字形補正（採用済み）：姓・名としての日本の字形だけを候補にする
    const kinds = {};
    for (const m of r.surname.koseki.matchAll(/([^、（]+)（(常用|人名用|不可)）/g)) kinds[m[1]] = m[2];
    jp = r.surname.jp.split('／').map(c => {
      const base = r.jp.find(j => j.c === c);
      const k = kinds[c] === '常用' || kinds[c] === '人名用' ? kinds[c] : null;
      return { c, k, on: base ? base.on : [], kun: base ? base.kun : [] };
    });
    koseki = jp.some(j => j.k);
    if (r.surname.why) notes.push({ ja: r.surname.why, zh: r.surname.why_zh || '' });
  }
  if (!jp.length && r.kw && r.kw.length && !(role === 'surname' && r.surname)) {
    // 代わりの字（同じ字の別の形。2026-12-17 上野先生「1A」）：日本の戸籍に使えない簡体字（睿など）に、使える字（叡）を出す
    jp = r.kw.map(j => ({ ...j, a: true }));
    koseki = true;
    const L = jp.map(j => `“${j.c}”（${j.k === '常用' ? '常用漢字' : '人名用漢字'}）`);
    const Z = jp.map(j => `“${j.c}”（${j.k === '常用' ? '常用汉字' : '人名用汉字'}）`);
    notes.push({ ja: `“${simp}”は日本の戸籍に使えませんが、同じ字の別の形${L.join('・')}を使えます`,
                 zh: `“${simp}”不能用于日本户籍，但可以用同一个字的另一种字形${Z.join('、')}` });
  }
  // 姓の字形補正の説明は姓だけの注意なので、名のときは出さない
  if (r.note && !notes.some(n => n.ja === r.note) && !(role !== 'surname' && r.surname && r.note === r.surname.why))
    notes.push({ ja: r.note, zh: r.note_zh || '' });
  let readings = r.py;
  const sp = r.sur_py || [];
  if (role === 'surname' && sp.length === 1) {
    // 姓の読みが1つに決まる字（2026-12-15 採用）：初めの読みにし、注意は弱めて残す
    readings = [sp[0], ...r.py.filter(p => p !== sp[0])];
    const P = sp[0].charAt(0).toUpperCase() + sp[0].slice(1);
    notes.push({ ja: `姓では多くの場合 ${P} と読みます（本人の家の読みと違うこともあります）`,
                 zh: `作姓时一般读 ${P}（也可能与本人家里的读法不同）` });
  } else if (role === 'surname' && sp.length > 1) {
    // 姓の読みが2つ以上の字：初めの読みは決めず、姓の読みも選べるようにして注意を出す
    readings = [...r.py, ...sp.filter(p => !r.py.includes(p))];
    notes.push({ ja: `${SURNAME_READING_NOTE.ja}（姓では ${sp.join('・')} のどれもある）`,
                 zh: `${SURNAME_READING_NOTE.zh}（作姓时 ${sp.join('、')} 都有）` });
  } else if (role === 'surname' && r.py.length > 1) notes.push(SURNAME_READING_NOTE);
  const alt = role === 'surname' ? (r.sur_alt || []) : [];
  if (alt.length) {
    // 姓ではほかの読みの家もある（《现代汉语词典》、2026-12-16 採用）：読みの候補にも入れる
    readings = [...readings, ...alt.filter(p => !readings.includes(p))];
    const A = alt.map(p => p.charAt(0).toUpperCase() + p.slice(1)).join('・');
    notes.push({ ja: `姓では ${A} と読む家もあります（《现代汉语词典》）`, zh: `作姓时也有读 ${A} 的（《现代汉语词典》）` });
  }
  const tw = role === 'surname' ? (r.sur_tw || []) : [];
  if (tw.length) {
    // 台湾の辞書（國語辭典）の姓の読み（2026-12-16 採用）：読みの候補にも入れる
    readings = [...readings, ...tw.filter(p => !readings.includes(p))];
    const T = tw.map(p => p.charAt(0).toUpperCase() + p.slice(1)).join('・');
    notes.push({ ja: `台湾の辞書（教育部《重編國語辭典修訂本》）では ${T} と読みます`,
                 zh: `台湾的辞典（教育部《重编国语辞典修订本》）读 ${T}` });
  }
  if (r.name_ok) notes.push({ ja: '《通用规范汉字表》附件1の注（姓名に使える字）', zh: r.name_ok });
  return { simp, readings, surFixed: role === 'surname' && sp.length === 1, jp, koseki, zairyu: r.zairyu, zairyuWhy: r.zairyu_why,
           fan: r.fan, tilde: r.tilde, yi: r.yi, notes };
}

/** 入力を1字ずつに分ける（空白は捨てる。異体字セレクターは前の字に付ける） */
export function splitChars(str) {
  const out = [];
  for (const ch of Array.from(String(str).normalize('NFC'))) {
    if (/[\s　]/.test(ch)) continue;
    if (/[︀-️\u{E0100}-\u{E01EF}]/u.test(ch) && out.length) out[out.length - 1] += ch;
    else out.push(ch);
  }
  return out;
}

/** 音訓を片仮名に（訓のひらがなを片仮名にし、送り仮名の区切り「-」を外す） */
export function readingToKatakana(r) {
  return String(r).replace(/[-（）()]/g, '').replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
}

/** 複姓の台湾の辞書の読み（2026-12-16 採用、data.fx_tw）。なければ null */
export function compoundTaiwan(surChars, data) {
  if (!data.fx_tw || surChars.length !== 2) return null;
  return data.fx_tw[surChars.join('')] || null;
}

/** 複姓（2026-12-16 案、data.fx）：姓が2字で表にあれば、その読み（音節の配列）。なければ null */
export function compoundSurname(surChars, data) {
  if (!data.fx || surChars.length !== 2) return null;
  return data.fx[surChars.join('')] || null;
}

/** 繁体字の候補（附件1）。～の字は簡体字そのものを先に。入力した繁体字があればそれを先頭に */
export function fanOptions(simp, data, typed) {
  const r = data.chars[simp];
  if (!r) return [simp];
  let list = r.tilde ? [simp, ...r.fan.filter(f => f !== simp)] : (r.fan.length ? [...r.fan] : [simp]);
  if (typed && list.includes(typed)) list = [typed, ...list.filter(f => f !== typed)];
  return list;
}

/** 読み上げの声を選ぶ。端末内の声（localService）を優先。{voice, local} か null */
export function pickVoice(voices, lang) {
  const norm = l => String(l || '').replace('_', '-').toLowerCase();
  const want = norm(lang), primary = want.split('-')[0];
  const exact = voices.filter(v => norm(v.lang) === want);
  const same = voices.filter(v => norm(v.lang).split('-')[0] === primary);
  for (const group of [exact, same]) {
    const local = group.find(v => v.localService);
    if (local) return { voice: local, local: true };
  }
  const any = exact[0] || same[0];
  return any ? { voice: any, local: false } : null;
}

let SYL_CHAR = null;
/** 中国語の読み上げ用の文字列。選んだ読みと同じ音しか持たない字に置きかえて、多音字の読み違いを防ぐ */
export function ttsChineseText(pairs, data) {
  if (!SYL_CHAR) {
    SYL_CHAR = new Map();
    for (const [c, r] of Object.entries(data.chars)) {
      if (r.py.length === 1 && !SYL_CHAR.has(r.py[0])) SYL_CHAR.set(r.py[0], c);
    }
  }
  return pairs.map(([c, syl]) => {
    const r = data.chars[c];
    if (r && r.py.length === 1 && r.py[0] === syl) return c;
    return SYL_CHAR.get(syl) || c;
  }).join('');
}

// 日本の読み（片仮名・ひらがな）→ ローマ字。日本の旅券と同じヘボン式（2026-12-16）：
// 大文字、長音は書かない（オウ・オオ→O、ウウ→U、ー は書かない）、ン は B・M・P の前で M、ッ は子音を重ねる（CH の前は T）
const KANA_ROMA = (() => {
  const m = {};
  const rows = 'ア:A イ:I ウ:U エ:E オ:O カ:KA キ:KI ク:KU ケ:KE コ:KO サ:SA シ:SHI ス:SU セ:SE ソ:SO タ:TA チ:CHI ツ:TSU テ:TE ト:TO ' +
    'ナ:NA ニ:NI ヌ:NU ネ:NE ノ:NO ハ:HA ヒ:HI フ:FU ヘ:HE ホ:HO マ:MA ミ:MI ム:MU メ:ME モ:MO ヤ:YA ユ:YU ヨ:YO ' +
    'ラ:RA リ:RI ル:RU レ:RE ロ:RO ワ:WA ヰ:I ヱ:E ヲ:O ガ:GA ギ:GI グ:GU ゲ:GE ゴ:GO ザ:ZA ジ:JI ズ:ZU ゼ:ZE ゾ:ZO ' +
    'ダ:DA ヂ:JI ヅ:ZU デ:DE ド:DO バ:BA ビ:BI ブ:BU ベ:BE ボ:BO パ:PA ピ:PI プ:PU ペ:PE ポ:PO ヴ:VU ' +
    'キャ:KYA キュ:KYU キョ:KYO シャ:SHA シュ:SHU ショ:SHO チャ:CHA チュ:CHU チョ:CHO ニャ:NYA ニュ:NYU ニョ:NYO ' +
    'ヒャ:HYA ヒュ:HYU ヒョ:HYO ミャ:MYA ミュ:MYU ミョ:MYO リャ:RYA リュ:RYU リョ:RYO ギャ:GYA ギュ:GYU ギョ:GYO ' +
    'ジャ:JA ジュ:JU ジョ:JO ヂャ:JA ヂュ:JU ヂョ:JO ビャ:BYA ビュ:BYU ビョ:BYO ピャ:PYA ピュ:PYU ピョ:PYO ' +
    'シェ:SHE チェ:CHE ジェ:JE ティ:TI ディ:DI デュ:DYU ファ:FA フィ:FI フェ:FE フォ:FO ウィ:WI ウェ:WE ウォ:WO ' +
    'ァ:A ィ:I ゥ:U ェ:E ォ:O ャ:YA ュ:YU ョ:YO';
  for (const p of rows.split(' ')) { const [k, v] = p.split(':'); m[k] = v; }
  return m;
})();

export function kanaToRomaji(kana) {
  const s = String(kana).replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
  const syl = [];  // [ローマ字, もとの仮名]
  for (let i = 0; i < s.length;) {
    const two = s.slice(i, i + 2);
    if (KANA_ROMA[two] && two.length === 2) { syl.push([KANA_ROMA[two], two]); i += 2; continue; }
    const c = s[i];
    if (/[\s　]/.test(c)) syl.push([' ', c]);
    else if (c === 'ー') { /* 長音は書かない */ }
    else syl.push([KANA_ROMA[c] ?? c, c]);
    i += 1;
  }
  let out = '';
  for (let i = 0; i < syl.length; i++) {
    const [r, k] = syl[i];
    const prev = out.slice(-1);
    // 長音：O のあとの ウ・オ、U のあとの ウ は書かない
    if ((k === 'ウ' && (prev === 'O' || prev === 'U')) || (k === 'オ' && prev === 'O')) continue;
    if (k === 'ン') {
      const next = (syl[i + 1] || [''])[0];
      out += /^[BMP]/.test(next) ? 'M' : 'N';
    } else if (k === 'ッ') {
      const next = (syl[i + 1] || [''])[0];
      out += next.startsWith('CH') ? 'T' : (/^[A-Z]/.test(next) && !/^[AIUEO]/.test(next) ? next[0] : '');
    } else out += r;
  }
  return out.replace(/ +/g, ' ').trim();
}

// Windows の日本語入力（Microsoft IME）に名前を登録するファイル（2026-12-16）。
// よみはひらがな・全角の英数字（半角は全角に直す）。ファイルは「よみ<Tab>単語<Tab>品詞」、UTF-16LE（BOM 付き）・CRLF。
// 一括登録で読める文字コードは Shift-JIS か UTF-16LE で、簡体字は Shift-JIS で書けないため UTF-16LE にする。
const IME_YOMI_OK = /^[ぁ-ゖゔー０-９Ａ-Ｚａ-ｚ]+$/u;
export function toImeYomi(s) {
  const t = String(s ?? '').normalize('NFKC').replace(/[\s　]+/g, '')
    .replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[!-~]/g, c => String.fromCharCode(c.charCodeAt(0) + 0xFEE0));
  return { yomi: t, ok: IME_YOMI_OK.test(t) };
}

export function imeRows(sur, giv, text, opt = {}) {
  const rows = [], bad = [];
  const add = (raw, word, pos) => {
    if (!word) return;
    const y = toImeYomi(raw);
    if (y.ok) rows.push([y.yomi, word, pos]); else bad.push(y.yomi);
  };
  const parts = String(text ?? '').trim().split(/[\s　]+/).filter(Boolean);
  if (!opt.id && parts.length === 2 && sur && giv) {
    add(parts[0], sur, '姓');
    add(parts[1], giv, '名');
  }
  add(parts.join(''), `${sur || ''}${giv || ''}`, '人名');
  return { rows, bad };
}

export function imeFileBytes(rows) {
  const text = rows.map(r => r.join('\t')).join('\r\n') + '\r\n';
  const out = new Uint8Array(2 + text.length * 2);
  out[0] = 0xFF; out[1] = 0xFE;
  for (let i = 0; i < text.length; i++) {
    const u = text.charCodeAt(i);
    out[2 + i * 2] = u & 0xFF; out[3 + i * 2] = u >> 8;
  }
  return out;
}

/** ①日本の読みと②中国語の音が字ごとに混ざった読みか（2026-12-16）。
 *  items：字ごとに { c, cn: [②の片仮名], jp: [①の読み（片仮名）] }。
 *  ①だけ・②だけで読める、またはどちらでも分けられないときは null。混ざっているときは [{ c, kana, src: 'cn'|'jp' }] */
export function mixedReading(text, items) {
  const norm = s => String(s ?? '').normalize('NFKC').replace(/[\s　・]/g, '')
    .replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
  const devoice = s => (s.normalize('NFD').charAt(1) === '゙' ? s.normalize('NFD').charAt(0) + s.normalize('NFD').slice(2) : s.normalize('NFD')).normalize('NFC');
  const t = norm(text);
  if (!t || !items.length) return null;
  const opts = items.map(it => {
    const cn = new Set(), jp = new Set();
    for (const k of it.cn || []) { const n = norm(k); if (!n) continue; for (const v of [n, n.replace(/ー/g, '')]) { cn.add(v); cn.add(devoice(v)); } }
    for (const k of it.jp || []) { const n = norm(k); if (n) jp.add(n); }
    return [...[...cn].map(k => [k, 'cn']), ...[...jp].map(k => [k, 'jp'])];
  });
  const found = [];
  (function walk(i, pos, path) {
    if (found.length > 200) return;
    if (i === items.length) { if (pos === t.length) found.push(path); return; }
    for (const [k, src] of opts[i]) if (t.startsWith(k, pos)) walk(i + 1, pos + k.length, [...path, { c: items[i].c, kana: k, src }]);
  })(0, 0, []);
  if (!found.length) return null;
  if (found.some(p => p.every(x => x.src === 'cn') || p.every(x => x.src === 'jp'))) return null;
  return found[0];
}

/** ヘボン式（パスポート）では「ん」を N と書き、あとに母音やヤ行が続いても区切りを入れないので、
 *  別の読み方もできてしまう（例：シンウ→SHINU、ケンイチ→KENICHI）。そうなる読みなら true（2026-12-16） */
export function romajiNAmbiguous(kana) {
  const k = String(kana ?? '').normalize('NFKC').replace(/[\s　]/g, '')
    .replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
  return /ン[アイウエオヤユヨ]/.test(k);
}
