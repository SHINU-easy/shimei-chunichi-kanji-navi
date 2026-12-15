// 名前の漢字ナビ｜姓名汉字导航 — 変換と整形の関数（DOM に触れない）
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

/** 1字を簡体字に直す。表にない字は simp:null */
export function normalizeInput(ch, data) {
  const c = String(ch).normalize('NFC').replace(/[\s　]/g, '');
  if (!c) return { simp: null, from: null };
  if (data.chars[c]) return { simp: c, from: null };
  if (data.from[c]) return { simp: data.from[c], from: c };
  const base = c.replace(/[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]/gu, ''); // 異体字セレクターを外して引く
  if (base !== c && data.chars[base]) return { simp: base, from: c };
  if (base !== c && data.from[base]) return { simp: data.from[base], from: c };
  return { simp: null, from: c };
}

export const SURNAME_READING_NOTE = '姓の読みは本人に確かめる｜姓的读音请向本人确认';

/** 字の情報を画面用にまとめる。role は "surname"（姓）か "given"（名） */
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
    if (r.surname.why) notes.push(r.surname.why);
  }
  // 姓の字形補正の説明は姓だけの注意なので、名のときは出さない
  if (r.note && !notes.includes(r.note) && !(role !== 'surname' && r.surname && r.note === r.surname.why)) notes.push(r.note);
  if (role === 'surname' && r.py.length > 1) notes.push(SURNAME_READING_NOTE);
  if (r.name_ok) notes.push(r.name_ok);
  return { simp, readings: r.py, jp, koseki, zairyu: r.zairyu, zairyuWhy: r.zairyu_why,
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
