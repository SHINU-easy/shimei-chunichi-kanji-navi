// 氏名の中日漢字ナビ｜姓名中日汉字导航 — 画面（入力した名前はどこにも保存・送信しない）
// © 上野振宇
import { toKatakana, nameKatakana, pinyinStandard, pinyinPassport, normalizeInput, charView,
         splitChars, readingToKatakana, compoundSurname, compoundTaiwan, kanaToRomaji, fanOptions, pickVoice, ttsChineseText,
         imeRows, imeFileBytes, mixedReading, romajiNAmbiguous } from './namae.js';
import { ZH_TW } from './zh_tw.js';

const DRILL_URL = 'https://shinu-easy.github.io/kanji-hanzi-drill/?k=';
// 漢字辞典オンライン（日本の漢字の読み・意味・筆順など）。漢字1字の「と一致する」検索で、その字のページに移る（2026-12-17 上野先生指示）
const JITENON_URL = c => `https://kanji.jitenon.jp/cat/search?getdata=${c.codePointAt(0).toString(16).toUpperCase()}&search=match&how=%E6%BC%A2%E5%AD%97`;
// 字ごとのリンクのアイコン（筆：筆順、本：漢字辞典、2つの枠：日中ちがい図鑑）と、外のページへの印
const IC = {
  drill: '<path d="M4 20l4.5-1L19 8.5 15.5 5 5 15.5 4 20zM13.5 7l3.5 3.5"/>',
  jitenon: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19M9 7.5h6M9 11h6"/>',
  zukan: '<path d="M3 5h7.5v14H3zM13.5 5H21v14h-7.5zM5.5 9h2.5M16 9h2.5"/>',
};
const svgIc = (d, cls) => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const EXT = '<path d="M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>';
const icLink = (kind, href, ja, cn) => `<a class="ic-link ${kind}" href="${href}" target="_blank" rel="noopener">${svgIc(IC[kind], 'ic')}<span class="t">${bi(ja, cn)}</span>${svgIc(EXT, 'ext')}</a>`;
const ZUKAN_URL = 'https://shinu-easy.github.io/nicchu-kanji-zukan/?k='; // 漢字の日中ちがい図鑑（2026-12-16 公開）
const HAN = /\p{Script=Han}/u;

let data, kana, sanko = {}; // sanko：戸籍に使えない字の参考の読み（Unihan。確認前。2026-12-16）
const sel = new Map();           // 字ごとの選択（読み・日本の字・日本の読み）。メモリの中だけ
const edited = { cn: false, jp: false };
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const zh = s => `<span lang="zh-CN">${s}</span>`;
// 日中併記は ｜ で横に並べず、日本語の下に中国語を置く（2026-12-17 上野先生指示）
const bi = (ja, cn) => ja === cn ? ja : `<span class="bi">${ja}<span class="zl" lang="zh-CN">${cn}</span></span>`;
// 日中併記の箇条書き（各項目の日本語の下に中国語。2026-12-17 上野先生指示）
const biList = rows => `<ul class="blist">${rows.filter(Boolean).map(([ja, cn]) => `<li>${ja}<span class="zl" lang="zh-CN">${cn}</span></li>`).join('')}</ul>`;
// 片仮名→平仮名（読みの欄は片仮名だけを書き直し、平仮名はそれを写すだけ。2026-12-17）
const toHira = s => String(s ?? '').replace(/[\u30A1-\u30F6]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));

// 中国語の表示の切り替え（简体｜繁體、2026-12-16）。選んだ表示は保存しない（アドレスの ?zh=tw だけ）
let tw = false;
try { tw = new URLSearchParams(location.search).get('zh') === 'tw'; } catch { tw = false; }
const RUN = /[\u3000-\u303f\u3400-\u9fff\uff01-\uff0f\uff1a-\uff20\uff3b-\uff40\uff5b-\uff65“”‘’…—・]+/g; // tools/make_zh_tw.py と同じ
const TW_SKIP = '.plate, .c-name, .nm, input, select, option, textarea, .big';
// 表にない連なり（文の中に名前や読みが入って長くなったもの）は、“字”の例を残して、表の語をいちばん長いものから当てる
const TW_MAX = Math.max(...Object.keys(ZH_TW).map(k => k.length));
function twLongest(t) {
  let out = '';
  for (let i = 0; i < t.length;) {
    let hit = 0;
    for (let L = Math.min(TW_MAX, t.length - i); L >= 2; L--) if (ZH_TW[t.slice(i, i + L)] !== undefined) { hit = L; break; }
    if (hit) { out += ZH_TW[t.slice(i, i + hit)]; i += hit; } else { out += t[i]; i++; }
  }
  return out;
}
const twRun = r => ZH_TW[r] ?? r.replace(/(“[^”]{1,2}”)|[^“”]+/g, (m, q) => q || (ZH_TW[m] ?? twLongest(m)));
let twTitle = '';                  // 繁體にする前のタブの名前
const twDone = [];                 // [文字のノード, もとの文] 簡体に戻すため
function twApply(root) {
  if (!twTitle) { twTitle = document.title; document.title = twTitle.replace(RUN, twRun); } // タブの名前も
  for (let i = twDone.length - 1; i >= 0; i--) if (!twDone[i][0].isConnected) twDone.splice(i, 1); // 消えた文は忘れる
  const els = [...(root.matches && root.matches('[lang="zh-CN"]') ? [root] : []), ...root.querySelectorAll('[lang="zh-CN"]')];
  for (const el of els) {
    if (el.closest(TW_SKIP)) continue;
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const host = n.parentElement;
      if (host.closest(TW_SKIP)) continue;
      const near = host.closest('[lang]');
      if (near !== el && near.lang !== 'zh-CN') continue;   // 日本語や名前の部分は変えない
      const t = n.data.replace(RUN, twRun);
      if (t !== n.data) { twDone.push([n, n.data]); n.data = t; }
    }
    el.lang = 'zh-TW'; el.dataset.zhcn = '1';
  }
}
function twRevert() {
  if (twTitle) { document.title = twTitle; twTitle = ''; }
  for (const [n, t] of twDone) if (n.isConnected) n.data = t;
  twDone.length = 0;
  document.querySelectorAll('[data-zhcn]').forEach(el => { el.lang = 'zh-CN'; delete el.dataset.zhcn; });
}
function twButtons() {
  $('zh-cn').setAttribute('aria-pressed', String(!tw));
  $('zh-tw').setAttribute('aria-pressed', String(tw));
}
function setTw(on) {
  if (on === tw) return;
  tw = on;
  try {
    const u = new URL(location.href);
    if (tw) u.searchParams.set('zh', 'tw'); else u.searchParams.delete('zh');
    history.replaceState(null, '', u);
  } catch { /* アドレスを変えられないときも表示は切り替える */ }
  twButtons();
  if (!tw) twRevert();
  renderAll();
  if (tw) twApply(document.body);
}

async function load() {
  if (window.__NAMAE_DATA__) return window.__NAMAE_DATA__;
  // @fetch-start（1ファイル版では tools/build_single.py がこの部分を外す）
  const [c, k, s] = await Promise.all(['data/chars.json', 'data/kana.json', 'data/sanko_yomi.json'].map(u => fetch(u).then(r => r.json())));
  return { chars: c, kana: k, sanko: s };
  // @fetch-end
}

const capSyl = p => p.charAt(0).toUpperCase() + p.slice(1);
const uniq = l => l.filter((x, j, a) => a.indexOf(x) === j);
// 戸籍に使えない字の日本語の読み（2026-12-16）
// - 先生が採用した字（chars.json の yomi）：ふだんの読みを先に、Unihan のそれ以外の読みを「（参考）」として後ろに。ふだんの読みがない字は空（？）から
// - まだ確認していない字（sanko_yomi.json）：Unihan の読みをすべて「参考」として出す（2026-12-16 上野先生選択）
function sankoOf(simp) {
  const y = simp && data.chars[simp] && data.chars[simp].yomi;
  if (y) {
    const usual = uniq([...y.on, ...y.kun].map(readingToKatakana));
    const ref = uniq(y.ref.map(readingToKatakana)).filter(r => !usual.includes(r));
    const rds = usual.length ? [...usual, ...ref] : ['', ...ref];
    return { ok: true, rds, refStart: usual.length || 1, c: y.c };  // c：日本での字形と違う字で読みを引いた字（2026-12-17）
  }
  const r = simp && sanko[simp];
  return r ? { ok: false, c: r.c, rds: uniq([...r.on, ...r.kun].map(readingToKatakana)), refStart: 0 } : null;
}
const rdLabel = (e, r, i) => r === '' ? '—（ふだんの読みなし｜无常用读音）'
  : e.sk && e.sk.ok && i >= e.sk.refStart ? `${r}（参考）` : r;

function readEntries(role, text) {
  const all = splitChars(text);
  const chars = all.filter(c => HAN.test(c));
  const dropped = all.length - chars.length;
  const norm = chars.map(raw => normalizeInput(raw, data));
  // 複姓（2026-12-16 案）：姓が表の複姓なら、その読みを初めの読みにし、1字ずつの姓の注意は使わない
  const cpd = role === 'surname' ? compoundSurname(norm.map(n => n.simp || ''), data) : null;
  const cpdTw = cpd ? compoundTaiwan(norm.map(n => n.simp || ''), data) : null;
  return {
    dropped, compound: cpd, compoundTw: cpdTw,
    list: chars.map((raw, i) => {
      const key = `${role}:${i}:${raw}`;
      const n = norm[i];
      const view = n.simp ? charView(n.simp, data, cpd ? 'given' : role) : null;
      if (view && cpd && !view.readings.includes(cpd[i])) view.readings = [cpd[i], ...view.readings];
      if (view && cpdTw && !view.readings.includes(cpdTw[i])) view.readings = [...view.readings, cpdTw[i]];
      const s = sel.get(key) || {};
      const first = view ? (cpd ? cpd[i] : view.readings[0]) : '';
      const py = view ? (s.py && view.readings.includes(s.py) ? s.py : first) : (s.manual || '');
      const fans = n.simp ? fanOptions(n.simp, data, n.from) : [raw];
      const fan = fans[Math.min(s.fan || 0, fans.length - 1)];
      const typedJp = view && n.from ? view.jp.findIndex(j => j.c === n.from) : -1; // 入力した字が日本の字ならそれを先に
      const jpIdx = s.jp ?? (typedJp >= 0 ? typedJp : 0);
      const jp = view && view.jp.length ? view.jp[Math.min(jpIdx, view.jp.length - 1)] : null;
      const zr = view ? (n.from && view.zairyu.includes(n.from) ? n.from : (view.zairyu[0] || n.simp)) : raw;
      const sk = !jp ? sankoOf(n.simp) : null; // 戸籍に使えない字：Unihan の参考の読み（確認前）
      const rds = jp ? uniq([...jp.on, ...jp.kun].map(readingToKatakana)) : sk ? sk.rds : [];
      const rd = rds.length ? rds[Math.min(s.rd || 0, rds.length - 1)] : '';
      return { key, role, raw, simp: n.simp, from: n.from, view, py, jp, sk, rds, rd, zr, fans, fan, compound: !!cpd };
    }),
  };
}

function state() {
  const sur = readEntries('surname', $('sur').value);
  const giv = readEntries('given', $('giv').value);
  const dbl = $('double');
  dbl.disabled = sur.list.length !== 2;
  if (dbl.disabled) dbl.checked = false;
  $('hint').innerHTML = sur.dropped + giv.dropped
    ? bi('漢字で入れてください。漢字でない文字は使っていません。', '请输入汉字。非汉字的字符没有使用。') : '';
  if (sur.compound) dbl.checked = false;
  return { sur: sur.list, giv: giv.list, double: dbl.checked, compound: sur.compound, compoundTw: sur.compoundTw };
}

function plate(list, pick) {
  return `<span class="part">${list.map(e => {
    const [c, rt, cls] = pick(e);
    return `<ruby class="${cls || ''}">${esc(c)}<rt>${esc(rt || '　')}</rt></ruby>`;
  }).join('')}</span>`;
}

// 読み上げ（2026-12-16）：端末内の声を優先。オンラインの声しかないときは、名前が外に送られることを示してから読む
const allowOnline = {};
const LANG_NAME = { 'zh-CN': ['中国語', '中文'], 'ja-JP': ['日本語', '日语'] };
async function voicesReady() {
  const ss = window.speechSynthesis;
  let v = ss.getVoices();
  if (v.length) return v;
  await new Promise(r => { ss.addEventListener && ss.addEventListener('voiceschanged', r, { once: true }); setTimeout(r, 800); });
  return ss.getVoices();
}
async function say(lang, text, laneId) {
  const msg = document.querySelector(`#${laneId} .say-msg`);
  msg.innerHTML = '';
  const [ja, zhn] = LANG_NAME[lang];
  if (!('speechSynthesis' in window) || !text) {
    msg.innerHTML = bi(`この端末には${ja}の読み上げの声がありません。`, `此设备没有${zhn}朗读语音。`);
    return;
  }
  const pv = pickVoice(await voicesReady(), lang);
  if (!pv) {
    msg.innerHTML = bi(`この端末には${ja}の読み上げの声がありません。`, `此设备没有${zhn}朗读语音。`);
    return;
  }
  const go = () => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang; u.voice = pv.voice; u.rate = 0.85;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  };
  if (pv.local || allowOnline[lang]) return go();
  msg.innerHTML = `${bi(`この端末には${ja}の内蔵の声がなく、オンラインの声で読みます。名前がブラウザの会社（Google など）に送られます。`,
    `此设备没有内置的${zhn}语音，将使用在线语音朗读。姓名会被发送给浏览器公司（如 Google）。`)}
    <button type="button" class="say-anyway">${bi('送って読む', '发送并朗读')}</button>`;
  msg.querySelector('.say-anyway').addEventListener('click', () => { allowOnline[lang] = true; msg.innerHTML = ''; go(); });
}

// 名前カード（2026-12-16）：今の画面の書き方をカードにして印刷する。印刷が終わったら消す（保存しない）
function printCard(st, fanName, sS, gS) {
  const card = $('card');
  const simp = l => l.map(e => e.simp || e.raw).join('');
  const jpOk = [...st.sur, ...st.giv].every(e => e.jp);
  const row = (ja, zh, v, cls = '') => `<div class="c-row ${cls}"><span class="c-k">${ja}<br><span lang="zh-CN">${zh}</span></span><span class="c-v">${v}</span></div>`;
  card.innerHTML = (tw
    ? `<div class="c-name" lang="zh-TW">${esc(fanName(st.sur))}　${esc(fanName(st.giv))}</div>
    ${row('簡体字', '简体字', `<span lang="zh-CN" class="nm">${esc(simp(st.sur))}　${esc(simp(st.giv))}</span>`)}`
    : `<div class="c-name" lang="zh-CN">${esc(simp(st.sur))}　${esc(simp(st.giv))}</div>
    ${row('繁体字', '繁体字', `<span lang="zh-TW">${esc(fanName(st.sur))}　${esc(fanName(st.giv))}</span>`)}`) + `
    ${row('ピンイン', '拼音', esc(pinyinStandard(sS, gS, { double: st.double })), 'roman')}
    ${row('ローマ字（旅券）', '护照', esc(pinyinPassport(sS, gS, { double: st.double })), 'roman')}
    ${row('片仮名', '片假名', esc($('kana-cn').value), 'kana')}
    ${row('ひらがな', '平假名', esc(toHira($('kana-cn').value)), 'kana')}
    ${jpOk ? row('日本の字・読み', '日本字形・读音', `${esc(st.sur.map(e => e.jp.c).join(''))}　${esc(st.giv.map(e => e.jp.c).join(''))}（${esc($('kana-jp').value)}）`) : ''}
    ${jpOk ? row('ひらがな（日本の読み）', '平假名（日语读音）', esc(toHira($('kana-jp').value)), 'kana') : ''}
    ${jpOk ? row('ローマ字（日本の読み）', '罗马字（日语读音）', esc(kanaToRomaji($('kana-jp').value)), 'roman') : ''}`;
  printAs('print-card', () => { card.innerHTML = ''; });
}

// 印刷のしかたを選ぶ（2026-12-21）：body に印刷用の印を付けて印刷し、終わったら外す
function printAs(cls, after) {
  document.body.classList.add(cls);
  window.addEventListener('afterprint', () => { document.body.classList.remove(cls); if (after) after(); }, { once: true });
  window.print();
}
// 選んだ部分（ドラッグして選んだ範囲）だけを印刷する
function printSelection() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) { alert('印刷したい部分を、先にドラッグして選んでください。\n请先拖动鼠标选中要打印的部分。'); return; }
  let box = document.getElementById('psel');
  if (!box) { box = document.createElement('div'); box.id = 'psel'; document.querySelector('.wrap').appendChild(box); }
  box.innerHTML = '';
  for (let i = 0; i < sel.rangeCount; i++) box.appendChild(sel.getRangeAt(i).cloneContents());
  box.querySelectorAll('details').forEach(d => d.setAttribute('open', ''));
  printAs('print-sel', () => { box.innerHTML = ''; });
}

// IME の登録用ファイル（2026-12-16）：端末に保存するだけ。一覧はメモリの中だけで、閉じると消える
const ime = { mode: 'jp', id: '', batch: [] };
function imeCurrent(st) {
  const word = l => l.map(e => (tw ? e.fan : e.simp) || e.raw).join(''); // ②の字（繁體のときは繁体字）
  const text = ime.mode === 'id' ? ime.id : ($(ime.mode === 'cn' ? 'kana-cn' : 'kana-jp') || {}).value;
  return imeRows(word(st.sur), word(st.giv), text, { id: ime.mode === 'id' });
}
function imeSave(rows, name) {
  const url = URL.createObjectURL(new Blob([imeFileBytes(rows)], { type: 'text/plain' }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const POS = { '姓': ['姓', '姓'], '名': ['名', '名'], '人名': ['フルネーム', '全名'] };
function imeRefresh(st) {
  const cur = imeCurrent(st);
  $('ime-preview').innerHTML = cur.rows.map(([y, w, p]) =>
    `<li><span class="y">${esc(y)}</span> → <span lang="zh-CN">${esc(w)}</span>${bi(`（${POS[p][0]}）`, `（${POS[p][1]}）`)}</li>`).join('')
    + (cur.bad.length ? `<li class="bad">${bi(`使えないよみ：${esc(cur.bad.join('、'))}（ひらがな・全角の英数字にしてください）`, `不能使用的读音：${esc(cur.bad.join('、'))}（请改为平假名或全角字母数字）`)}</li>` : '');
  $('ime-save').disabled = $('ime-add').disabled = !cur.rows.length;
  $('ime-save-all').disabled = $('ime-clear').disabled = !ime.batch.length;
  $('ime-save-all').innerHTML = bi(`一覧を保存する（${ime.batch.length}名）`, `保存列表（${ime.batch.length}人）`);
  $('ime-id').disabled = ime.mode !== 'id';
}
function imePanel() {
  const r = (v, ja, cn) => `<label><input type="radio" name="ime-mode" id="ime-mode-${v}" value="${v}"${ime.mode === v ? ' checked' : ''}> ${bi(ja, cn)}</label>`;
  return `<section class="ime" id="ime" lang="ja">
    <h3>${bi('先生用：Windows の日本語入力（IME）に名前を登録するファイル', '教师用：在 Windows 日语输入法（IME）中登记姓名的文件')}</h3>
    <p class="note">${bi('②の字を、決めた「よみ」で変換できるようにするファイルです。Microsoft IME のユーザー辞書ツールの「ツール」→「テキスト ファイルからの登録」で読み込みます。', '这是让②的汉字可以用设定的“读音”输入的文件。在 Microsoft IME 用户词典工具中选择“工具”→“从文本文件登记”导入。')}</p>
    <div class="ime-modes">${r('jp', 'よみ：① 日本の読み', '读音：① 日语读音')}${r('cn', 'よみ：② 片仮名（中国語の音）', '读音：② 片假名（中文发音）')}${r('id', 'よみ：学籍番号など', '读音：学号等')}
      <input id="ime-id" type="text" inputmode="numeric" autocomplete="off" aria-label="学籍番号など｜学号等" value="${esc(ime.id)}"></div>
    <p class="card-row"><button type="button" id="ime-copy">${bi('②の字をコピーする', '复制②的汉字')}</button>
      <span class="note" id="ime-msg" role="status"></span></p>
    <ul id="ime-preview"></ul>
    <p class="card-row"><button type="button" id="ime-save">${bi('この名前のファイルを保存する', '保存这个姓名的文件')}</button>
      <button type="button" id="ime-add">${bi('一覧に足す', '加入列表')}</button>
      <button type="button" id="ime-save-all"></button>
      <button type="button" id="ime-clear">${bi('一覧を空にする', '清空列表')}</button></p>
    <p class="note">${bi('ファイルはこの端末に保存されるだけで、どこにも送りません。一覧は画面を閉じると消えます。中身は生徒の名前なので、登録が終わったらファイルを消してください。手順は教員向けの手引きの付録にあります。', '文件只保存在本设备上，不会发送到任何地方。关闭页面后列表会消失。文件内容是学生的姓名，登记完成后请删除文件。操作步骤见教师指南的附录。')}</p>
  </section>`;
}
function imeWire(st) {
  document.querySelectorAll('input[name="ime-mode"]').forEach(x => x.addEventListener('change', () => { ime.mode = x.value; imeRefresh(st); }));
  $('ime-id').addEventListener('input', () => { ime.id = $('ime-id').value; imeRefresh(st); });
  $('ime-copy').addEventListener('click', async () => {
    const w = l => l.map(e => (tw ? e.fan : e.simp) || e.raw).join('');
    const text = w(st.sur) + w(st.giv);
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch {
      const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; } t.remove();
    }
    $('ime-msg').innerHTML = ok ? bi(`コピーしました：${esc(text)}`, `已复制：${esc(text)}`) : bi('コピーできませんでした。下の字を選んでコピーしてください。', '无法复制。请选中下面的字复制。');
  });
  $('ime-save').addEventListener('click', () => imeSave(imeCurrent(st).rows, 'IME登録用.txt'));
  $('ime-add').addEventListener('click', () => {
    const rows = imeCurrent(st).rows, key = JSON.stringify(rows);
    if (rows.length && !ime.batch.some(b => JSON.stringify(b) === key)) ime.batch.push(rows);
    imeRefresh(st);
  });
  $('ime-save-all').addEventListener('click', () => imeSave(ime.batch.flat(), 'IME登録用_一覧.txt'));
  $('ime-clear').addEventListener('click', () => { ime.batch = []; imeRefresh(st); });
  $('kana-cn').addEventListener('input', () => imeRefresh(st));
  $('kana-jp').addEventListener('input', () => imeRefresh(st));
  imeRefresh(st);
}

// ①と②が字ごとに混ざった読みの知らせ（2026-12-16）。中国語にも日本語にもない読みになるので、本人が分かって選んだか確かめてもらう
function mixNote(parts, items) {
  if (!parts) return '';
  const ja = parts.map(p => `${esc(p.c)}＝${esc(p.kana)}${p.src === 'cn' ? '（②中国語の音）' : '（①日本の読み）'}`).join('、');
  const cn = parts.map((p, i) => `<span class="nm">${esc(items[i].zc)}</span>＝${esc(p.kana)}${p.src === 'cn' ? '<span>（②中文发音）</span>' : '<span>（①日语读音）</span>'}`).join('、');
  return `<b>${bi('この読みは、①日本の読みと②中国語の音が混ざっています', '这个读法混合了①日语读音和②中文发音')}</b>`
    + biList([[ja, cn],
      ['中国語の話者にも日本語の話者にも、自然な読みになりません。', '对说中文的人和说日语的人来说，都不是自然的读法。'],
      ['どの字がどちらの読みかを本人に説明し、分かったうえでこの読みを選ぶのか、確かめてください。', '请向本人说明每个字用的是哪种读音，确认本人在了解之后仍然选择这个读法。']]);
}

function renderResult() {
  const st = state();
  const box = $('result');
  if (!st.sur.length && !st.giv.length) {
    box.innerHTML = `<p class="empty-state">${bi('姓と名を入れると、ここに2つの書き方が並びます。', '输入姓和名后，这里会并排显示两种写法。')}</p>`;
    return;
  }
  const syl = l => l.map(e => e.py || '?'); // 読みのない字は ? で場所を残す
  const sS = syl(st.sur), gS = syl(st.giv);
  const kanaCn = nameKatakana(sS, gS, kana.map ? kana : { map: {} });
  const missing = [...sS, ...gS].filter(p => p !== '?' && !toKatakana(p, kana).ok);
  const jpPart = l => l.map(e => e.rd || '？').join('');
  const multi = st.sur.filter(e => e.view && e.view.readings.length > 1 && !e.view.surFixed && !e.compound); // 姓の読みが決まる字・複姓は除く
  const fanName = l => l.map(e => e.fan).join('');
  const simpName = l => l.map(e => e.simp || e.raw).join('');
  const kanaJp = [jpPart(st.sur), jpPart(st.giv)].filter(Boolean).join('　');
  const zairyu = l => l.map(e => e.zr).join('');
  const allKoseki = [...st.sur, ...st.giv].every(e => e.jp && e.jp.k);
  const bad = e => !(e.jp && e.jp.k);
  const badGiv = st.giv.some(bad), badSur = st.sur.some(bad); // 名の字と姓の字を分ける（帰化後の氏は「正しい日本文字」も使える。2026-12-17）
  const cnPlate = l => plate(l, e => [(tw ? e.fan : e.simp) || e.raw, e.py]);
  const jpPlate = l => plate(l, e => e.jp ? [e.jp.c, e.rd] : [e.zr, e.rd, 'nojp']);
  const anySk = [...st.sur, ...st.giv].some(e => e.sk);
  const anyUnchecked = [...st.sur, ...st.giv].some(e => e.sk && !e.sk.ok);
  const anyQ = [...st.sur, ...st.giv].some(e => !e.jp && !e.sk);
  const jpChars = l => l.map(e => e.jp ? esc(e.jp.c) : e.sk ? `<span class="nojp-c">${esc(e.zr)}</span>` : '？').join('');

  box.innerHTML = `
  <h2 class="res-h">${bi('名前全体で', '整个名字')}</h2>
  <div class="lane" id="lane-jp" lang="ja">
    <h2>① 日本の漢字で<small lang="zh-CN">改用日本汉字：日本字形＋日语读音</small></h2>
    <div class="plate">${jpPlate(st.sur)}${jpPlate(st.giv)}</div>
    <dl class="rows">
      <dt>日本の字<span class="zh" lang="zh-CN">日本字形</span></dt><dd>${jpChars(st.sur)}　${jpChars(st.giv)}</dd>
      <dt><label for="kana-jp">読み（書き直せます）<span class="zh" lang="zh-CN">日语读音（可修改）</span></label></dt><dd><input id="kana-jp" type="text"><button type="button" class="say" id="say-jp">${bi('日本語で聞く', '听日语')}</button></dd>
      <dt>ひらがな<span class="zh" lang="zh-CN">平假名</span></dt><dd class="hira" id="hira-jp"></dd>
      <dt>ローマ字（パスポートの書き方）<span class="zh" lang="zh-CN">罗马字（日本护照的写法）</span></dt><dd class="roman" id="romaji-jp"></dd>
      <dt>戸籍<span class="zh" lang="zh-CN">日本户籍</span></dt><dd><ul class="marks">${allKoseki
        ? `<li class="ok">${bi('すべて戸籍に使える字', '全部可用于户籍')}</li>`
        : !badGiv ? `<li class="est">${bi('名の字はすべて戸籍に使えます。姓（氏）に常用漢字・人名用漢字にない字があります。帰化後の氏には「正しい日本文字」も使えるので、法務局で確かめてください', '名字的字全部可用于户籍。姓（氏）中有不在常用汉字、人名用汉字中的字。归化后的姓还可以使用“正确的日本文字”，请向法务局确认')}</li>`
        : `<li class="no">${anyQ && anySk ? bi('戸籍に使えない字があります（赤い字と？の字）', '有不可用于户籍的字（红色的字和标“？”的字）')
          : anySk ? bi('戸籍に使えない字があります（赤い字）', '有不可用于户籍的字（红色的字）')
          : bi('戸籍に使えない字があります（？の字）', '有不可用于户籍的字（标“？”的字）')}</li>${badSur ? `<li class="est">${bi('姓（氏）の字は、帰化後の氏に「正しい日本文字」も使えるので、法務局で確かめてください', '姓（氏）的字，归化后的姓还可以使用“正确的日本文字”，请向法务局确认')}</li>` : ''}`}</ul></dd>
    </dl>
    ${anySk ? `<div class="hint sanko-note">${biList([
        ['赤い字は、日本の常用漢字・人名用漢字にない字です。', '红色的字不在日本常用汉字、人名用汉字中。'],
        anyUnchecked && ['その読みは参考です（Unicode の漢字データ Unihan にある音読み・訓読み。まだ確かめていない読みです）。', '其读音仅供参考（来自 Unicode 汉字数据库 Unihan 的音读、训读，尚未核实）。'],
        badGiv && ['名の字は、この字のままでは戸籍に使えないので、帰化するときは別の字を選ぶ必要があります。', '名字的字不能直接用于户籍，归化时需要另选一个字。'],
        badGiv && ['読みは残して、同じ読みの常用漢字・人名用漢字に代える方法もあります。', '也可以保留读音，换成读音相同的常用汉字或人名用汉字。'],
        badSur && ['姓（氏）の字は、帰化後の氏に「正しい日本文字」も使えるので（法務省「帰化許可申請のてびき」）、日本の正字などが使えるかどうか法務局で確かめてください。', '姓（氏）的字，归化后的姓还可以使用“正确的日本文字”（法务省《归化许可申请指南》），能否使用日本的“正字”等，请向法务局确认。']])}</div>` : ''}
    <div class="hint" style="color:var(--sub)">${biList([['名前の読みは自由に決められます。', '名字的读法可以自由决定。'], ['ここに出るのは漢字の音読み・訓読みです。', '这里显示的是汉字的音读和训读。']])}</div>
    <div class="mix-note" id="romaji-note" role="status"></div>
    <div class="mix-note" id="mix-jp" role="status"></div>
    <p class="say-msg" role="status"></p>
  </div>
  <div class="lane" id="lane-cn" lang="zh-CN">
    <h2 lang="ja">② 中国語のまま<small lang="zh-CN">保留中文写法：简体字・繁体字＋片假名</small></h2>
    ${st.compound ? `<p class="hint" lang="ja" style="color:var(--ai)">${bi(`複姓（百家姓）として読みます：${esc(st.sur.map(e => e.simp).join(''))}${st.compoundTw ? `（台湾の辞書では ${esc(capSyl(st.compoundTw.join('')))}）` : ''}`, `按复姓（《百家姓》）读：${esc(st.sur.map(e => e.simp).join(''))}${st.compoundTw ? `（台湾的辞典读 ${esc(capSyl(st.compoundTw.join('')))}）` : ''}`)}</p>` : ''}
    <div class="plate">${cnPlate(st.sur)}${cnPlate(st.giv)}</div>
    <dl class="rows" lang="ja">
      ${tw ? `<dt>簡体字では<span class="zh" lang="zh-CN">简体字写法</span></dt><dd lang="zh-CN" class="nm">${esc(simpName(st.sur))}　${esc(simpName(st.giv))}</dd>`
        : `<dt>繁体字では<span class="zh" lang="zh-CN">繁体字写法</span></dt><dd lang="zh-TW">${esc(fanName(st.sur))}　${esc(fanName(st.giv))}</dd>`}
      <dt>ピンイン<span class="zh" lang="zh-CN">汉语拼音</span></dt><dd class="roman">${esc(pinyinStandard(sS, gS, { double: st.double }))}
        <button type="button" class="say" id="say-zh">${bi('中国語で聞く', '听中文')}</button></dd>
      <dt>パスポート<span class="zh" lang="zh-CN">护照写法</span></dt><dd class="roman">${esc(pinyinPassport(sS, gS, { double: st.double }))}</dd>
      <dt><label for="kana-cn">片仮名（書き直せます）<span class="zh" lang="zh-CN">片假名（可修改）</span></label></dt><dd><input id="kana-cn" type="text"><button type="button" class="say" id="say-kana-cn">${bi('片仮名を聞く', '听片假名')}</button></dd>
      <dt>ひらがな<span class="zh" lang="zh-CN">平假名</span></dt><dd class="hira" id="hira-cn"></dd>
      <dt>在留カードの字（推定）<span class="zh" lang="zh-CN">在留卡上的字（推测）</span></dt><dd lang="ja">${esc(zairyu(st.sur))}　${esc(zairyu(st.giv))}</dd>
    </dl>
    ${multi.length ? `<p class="hint" lang="ja">${(l => bi(`姓の読みを本人に確かめてください：${l}`, `请向本人确认姓的读音：${l}`))(multi.map(e => `${esc(e.simp)}（${esc(e.view.readings.join('／'))}）`).join('、'))}</p>` : ''}
    ${missing.length ? `<p class="hint" lang="ja">${bi('片仮名の表にない音節はピンインのままです：', '片假名对照表中没有的音节保留拼音：')}${esc(missing.join(', '))}</p>` : ''}
    <ul class="hint kana-note" lang="ja" style="color:var(--sub)"><li>片仮名は本人の聞こえ方に合わせて書き直せます。<span class="zh" lang="zh-CN">片假名可以按本人听到的感觉修改。</span></li><li>ピンインの b・d・g・j・zh・z は息を強く出さない音で、日本語の濁音にも清音にも聞こえます（例：gāng はガン／カン）。<span class="zh" lang="zh-CN">拼音的 b、d、g、j、zh、z 是不送气音，日本人听来既像浊音也像清音（例：gāng 可写作“ガン”或“カン”）。</span></li><li>①の日本の読みと②の中国語の音を字ごとに混ぜると、中国語にも日本語にもない読みになります（例：毛泽东をマオ・タク・ドン）。<span class="zh" lang="zh-CN">如果把①的日语读音和②的中文发音一个字一个字地混合，就会变成既不是中文也不是日语的读法（例：把毛泽东读成“マオ・タク・ドン”）。</span></li><li>混ぜる場合は、本人が仕組みを分かって選んでいるか確かめてください。<span class="zh" lang="zh-CN">如果要混合，请确认本人是在了解其中道理之后作出的选择。</span></li><li>決めた読みは、どこでも同じ片仮名にそろえます。<span class="zh" lang="zh-CN">决定以后，在所有场合都使用同一种片假名。</span></li></ul>  <!-- 箇条書きに（2026-12-17 上野先生指示） -->
    <div class="mix-note" id="mix-cn" lang="ja" role="status"></div>
    <p class="say-msg" lang="ja" role="status"></p>
  </div>
  <p class="card-row print-acts"><button type="button" id="print-result">${bi('結果を印刷する（字ごとと名前）', '打印结果（逐字、整个名字）')}</button>
    <button type="button" id="print-sel" class="selbtn">${bi('選んだ部分だけ印刷する', '只打印选中的部分')}</button></p>
  <p class="card-row"><button type="button" id="print-card">${bi('名前カードを印刷する', '打印姓名卡')}</button>
    <span class="hint" style="color:var(--sub)">${bi('今の書き方を、窓口や銀行で見せるカードにします（保存はしません）。', '把当前的写法做成可在窗口、银行出示的卡片（不保存）。')}</span></p>
  ${imePanel()}`;
  $('print-card').addEventListener('click', () => printCard(st, fanName, sS, gS));
  $('print-result').addEventListener('click', () => printAs('print-result'));
  const ps = $('print-sel');
  ps.addEventListener('mousedown', e => e.preventDefault());   // 押しても選んだ範囲が消えないように
  ps.addEventListener('click', printSelection);
  $('say-zh').addEventListener('click', () => say('zh-CN', ttsChineseText([...st.sur, ...st.giv].map(e => [e.simp || e.raw, e.py]), data), 'lane-cn'));
  $('say-kana-cn').addEventListener('click', () => say('ja-JP', $('kana-cn').value, 'lane-cn'));
  $('say-jp').addEventListener('click', () => say('ja-JP', $('kana-jp').value, 'lane-jp'));
  const kc = $('kana-cn'), kj = $('kana-jp');
  kc.value = edited.cn ? (renderResult.lastCn ?? kanaCn) : kanaCn;
  kj.value = edited.jp ? (renderResult.lastJp ?? kanaJp) : kanaJp;
  const mixItems = [...st.sur, ...st.giv].map(e => ({
    c: (e.jp && e.jp.c) || e.simp || e.raw, zc: (tw ? e.fan : e.simp) || e.raw,
    cn: e.py ? [toKatakana(e.py, kana).kana] : [],
    jp: e.view ? [...e.view.jp.flatMap(j => [...j.on, ...j.kun, ...j.kun.map(k => k.split('-')[0])]).map(readingToKatakana), ...(e.sk ? e.sk.rds : [])] : [],
  }));
  const mix = (inp, out) => { $(out).innerHTML = mixNote(mixedReading(inp.value, mixItems), mixItems); };
  const hira = () => { $('hira-jp').textContent = toHira(kj.value); $('hira-cn').textContent = toHira(kc.value); }; // 平仮名は片仮名を写すだけ
  kc.addEventListener('input', () => { edited.cn = true; renderResult.lastCn = kc.value; mix(kc, 'mix-cn'); hira(); });
  const rj = () => {
    // 読みが決まっていない字（？）があるときは、ローマ字を出さずに読みを決めるよう促す（2026-12-16 上野先生選択。2026-12-17 文を「日本でふつうに使う読みがない字」に変えた）
    if (/[?？]/.test(kj.value)) {
      $('romaji-jp').textContent = '';
      $('romaji-note').innerHTML = `<span class="sanko-note">${bi('日本でふつうに使う読みがない字（？）があります。上の読みの欄に書くと、ローマ字になります。', '有在日本没有常用读音的字（？）。在上面的读音栏中填写后，会显示罗马字。')}</span>`;
      return;
    }
    const r = kanaToRomaji(kj.value);
    $('romaji-jp').textContent = r;
    const notKoseki = r && badGiv
      ? biList([['戸籍に使えない字があるので、このままでは日本のパスポートの名前になりません（日本のパスポートは日本国籍の人のものです）。', '因为有不可用于户籍的字，这个名字不能直接成为日本护照上的姓名（日本护照是日本国籍的人才有的）。'],
                ['帰化して、同じ読みの別の字にしたときの参考です。', '这是归化后改用读音相同的其他字时的参考。']])
      : '';
    $('romaji-note').innerHTML = (notKoseki ? `<div class="sanko-note">${notKoseki}</div>` : '') + (romajiNAmbiguous(kj.value)
      ? `<b>${bi('ローマ字の読まれ方に気をつけてください', '请注意罗马字的读法')}</b>` + biList([
        [`「ん」のあとに母音や「や・ゆ・よ」が続く読みは、パスポートのヘボン式では区切りなしで <span class="roman">${esc(r)}</span> と書きます。`, `“ん”后面接元音或“や、ゆ、よ”时，日本护照的黑本式罗马字不加隔音符号，直接写成 <span class="roman">${esc(r)}</span>。`],
        ['そのため、別の読み方もできてしまいます（例：シンウ→SHINU は「シヌ（死ぬ）」とも読める）。', '因此可能被读成别的音（例：シンウ写作 SHINU，也可以读成“死ぬ”〔死〕）。'],
        ['ローマ字にしたとき、どう読まれるかも確かめてください。', '请确认写成罗马字后会被怎样读。']])
      : '');
  };
  kj.addEventListener('input', () => { edited.jp = true; renderResult.lastJp = kj.value; rj(); mix(kj, 'mix-jp'); hira(); });
  rj(); mix(kc, 'mix-cn'); mix(kj, 'mix-jp'); hira();
  imeWire(st);
  return st;
}

function charBlock(e, heading) {
  const v = e.view;
  const roleLabel = e.role === 'surname' ? bi('姓', '姓') : bi('名', '名');
  if (!v) {
    return `<article class="char">
      <div><div class="big" lang="zh-CN">${esc(e.raw)}</div><span class="role">${heading || roleLabel}</span></div>
      <div class="col"><ul class="marks"><li class="no">${bi('表にない字', '表中没有此字')}</li></ul>
        <div class="field"><label>${bi('ピンインを入れてください（例：ding）', '请输入拼音（如：ding）')}</label>
        <input class="py-manual" aria-label="ピンイン｜拼音" data-key="${esc(e.key)}" value="${esc(e.py)}" lang="zh-CN"></div></div>
      <div class="col"><p class="notes">${bi('《通用规范汉字表》の8105字にない字です。日本の字は窓口で確かめてください。', '此字不在《通用规范汉字表》8105字中。日本字形请向窗口确认。')}</p></div>
    </article>`;
  }
  const pyField = v.readings.length > 1
    ? `<select class="py-pick" data-key="${esc(e.key)}" lang="zh-CN" aria-label="読み｜读音">${v.readings.map(p => `<option${p === e.py ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select>`
    : `<span lang="zh-CN">${esc(e.py)}</span>`;
  const fan = v.tilde ? [e.simp, ...v.fan.filter(f => f !== e.simp)] : v.fan;
  const jpField = v.jp.length > 1
    ? `<select class="jp-pick" data-key="${esc(e.key)}" aria-label="日本の字｜日本字形">${v.jp.map((j, i) => `<option value="${i}"${j === e.jp ? ' selected' : ''}>${esc(j.c)}（${esc(j.k || '戸籍に使えない')}${j.m ? '・別の字' : ''}${j.a ? '・代わりの字' : ''}）</option>`).join('')}</select>`
    : (v.jp[0] ? `<span>${esc(v.jp[0].c)}</span>` : '');
  const rdField = e.rds.length > 1
    ? `<select class="rd-pick" data-key="${esc(e.key)}" aria-label="日本の読み｜日语读音">${e.rds.map((r, i) => `<option value="${i}"${r === e.rd ? ' selected' : ''}>${esc(rdLabel(e, r, i))}</option>`).join('')}</select>`
    : `<span>${esc(e.rd)}</span>`;
  const mergedMark = e.jp && e.jp.m
    ? `<li class="info">${bi('簡体字では同じ字になる別の字', '简化后合并为同一个字的另一个字')}</li>` : '';
  const kwMark = e.jp && e.jp.a
    ? `<li class="info">${bi('代わりの字（同じ字の別の形）', '替代字（同一个字的另一种字形）')}</li>` : '';
  // 帰化後の氏には「その他の正しい日本文字」も使える（法務省「帰化許可申請のてびき」。2026-12-17）ので、姓の字は「名には使えない」と書く
  const surOk = e.role === 'surname'
    ? `<li class="est">${bi('姓（氏）には「正しい日本文字」も使えるので、使えるかどうか法務局で確かめてください', '姓（氏）还可以使用“正确的日本文字”，能否使用请向法务局确认')}</li>` : '';
  const jpMark = !e.jp
    ? `<li class="no">${bi('日本の常用漢字・人名用漢字にない字', '不在日本常用汉字、人名用汉字中')}</li>${surOk}`
    : e.jp.k ? `<li class="ok">${bi(`戸籍に使える（${e.jp.k === '常用' ? '常用漢字' : '人名用漢字'}）`, `可用于户籍（${e.jp.k === '常用' ? '常用汉字' : '人名用汉字'}）`)}</li>`
             : e.role === 'surname' ? `<li class="no">${bi('名には使えない字', '不可用于名字')}</li>${surOk}`
             : `<li class="no">${bi('戸籍に使えない字', '不可用于户籍')}</li>`;
  // 字ごとのリンクはアイコン付きのボタン（2026-12-17 上野先生指示）
  const links = [];
  if (e.jp && e.jp.k === '常用') links.push(icLink('drill', `${DRILL_URL}${encodeURIComponent(e.jp.c)}`, `「${esc(e.jp.c)}」の筆順を見る`, '看笔顺'));
  const jpC = e.jp ? e.jp.c : e.zr;   // 日本の字（日本の字がないときは日本での字形）
  if (jpC) links.push(icLink('jitenon', JITENON_URL(jpC), `「${esc(jpC)}」を漢字辞典オンラインで見る`, `在“漢字辞典オンライン”查看“${esc(jpC)}”`));
  if (ZUKAN_URL && e.simp) links.push(icLink('zukan', `${ZUKAN_URL}${encodeURIComponent(e.simp)}`, '日本と中国の字のちがい（漢字の日中ちがい図鑑）', '中日字形异同（中日汉字异同图鉴）'));
  return `<article class="char">
    <div><div class="big" lang="zh-CN">${esc(e.simp)}</div><span class="role">${heading || roleLabel}</span>
      ${e.from ? `<span class="from">${bi(`入力：${esc(e.from)}`, `输入：${esc(e.from)}`)}</span>` : ''}</div>
    <div class="col">
      <h3>${bi('① 日本の漢字で', '改用日本汉字')}</h3>
      ${e.jp ? `<div class="field"><label>${bi('日本の字', '日本字形')}</label>${jpField}</div>
      <div class="field"><label>${bi('日本の読み（音・訓）', '日语读音（音读・训读）')}</label>${rdField || '—'}</div>`
      : e.sk ? `<div class="field"><label>${bi('日本での字形', '日本的字形')}</label><span class="nojp-c">${esc(e.zr)}</span></div>
      <div class="field"><label>${e.sk.ok ? bi('日本の読み（音・訓）', '日语读音（音读・训读）') : bi('日本の読み（参考）', '日语读音（参考）')}</label>${rdField}</div>
      <p class="forms"><small>${e.sk.ok
        ? (e.sk.rds[0] === '' ? (e.sk.rds.length > 1 ? bi('日本でふつうに使う読みはありません。「（参考）」は Unihan（Unicode の漢字データ）にある読みです。', '在日本没有常用的读音。标“（参考）”的是 Unihan（Unicode 汉字数据库）中的读音。') : bi('日本でふつうに使う読みはありません。', '在日本没有常用的读音。'))
          : e.sk.rds.length > e.sk.refStart ? bi('「（参考）」は、ふだんは使わない読みです（Unihan にある読み）。', '标“（参考）”的是平时不用的读音（Unihan 中的读音）。') : '')
          + (e.sk.c && e.sk.c !== e.zr ? bi(`（“${esc(e.sk.c)}”の読み）`, `（“${esc(e.sk.c)}”的读音）`) : '')
        : bi('読みは Unihan（Unicode の漢字データ）の音読み・訓読みで、まだ確かめていません。', '读音来自 Unihan（Unicode 汉字数据库）的音读、训读，尚未核实。') + (e.sk.c !== e.zr ? bi(`（“${esc(e.sk.c)}”の読み）`, `（“${esc(e.sk.c)}”的读音）`) : '')}</small></p>` : ''}
      <ul class="marks">${jpMark}${mergedMark}${kwMark}</ul>
      ${links.length ? `<ul class="links">${links.map(l => `<li>${l}</li>`).join('')}</ul>` : ''}
    </div>
    <div class="col">
      <h3>${bi('② 中国語のまま', '保留中文')}</h3>
      <div class="field"><label>${bi('読み', '读音')}</label>${pyField}</div>
      ${fan.length ? `<p class="forms">${bi('繁体字', '繁体字')}：<span class="f nm" lang="zh-CN">${esc(fan.join('、'))}</span>${v.tilde ? `<br><small>${bi(`“${esc(e.simp)}”は繁体字でも同じ形`, `“${esc(e.simp)}”在繁体字中也是同一字形`)}</small>` : ''}</p>` : ''}
      ${e.fans && e.fans.length > 1 ? `<div class="field"><label>${bi('繁体字で書くとき', '写成繁体字时')}</label><select class="fan-pick" data-key="${esc(e.key)}" lang="zh-TW" aria-label="繁体字｜繁体字">${e.fans.map((f, i) => `<option value="${i}"${f === e.fan ? ' selected' : ''}>${esc(f)}</option>`).join('')}</select></div>` : ''}
      ${v.yi.length ? `<p class="forms">${(l => bi(`異体字：${l}`, `异体字：${l}`))(`<span class="f" lang="zh-CN">${esc(v.yi.join('、'))}</span>`)}</p>` : ''}
      <ul class="marks"><li class="est">${(l => bi(`在留カード（推定）：${l}`, `在留卡（推测）：${l}`))(esc(v.zairyu.join('、') || e.simp))}</li></ul>
      ${v.zairyuWhy ? `<p class="forms"><small>${esc(v.zairyuWhy)}</small></p>` : ''}
      ${e.from && data.alt && data.alt[e.from] ? `<p class="forms"><small>${bi(`入力の「${esc(e.from)}」は “${esc(data.alt[e.from].join('”“'))}” のこともあります`, `输入的“${esc(e.from)}”也可能是“${esc(data.alt[e.from].join('”“'))}”`)}</small></p>` : ''}
    </div>
    ${v.notes.length ? `<ul class="notes" style="grid-column:1/-1">${v.notes.map(n => `<li>${esc(n.ja)}${n.zh ? `<span class="zh" lang="zh-CN">${esc(n.zh)}</span>` : ''}</li>`).join('')}</ul>` : ''}
  </article>`;
}

function renderAll() {
  const st = renderResult();
  const all = st ? [...st.sur, ...st.giv] : [];
  $('chars').innerHTML = all.length
    ? `<h2>${bi('字ごとに確かめる', '逐字确认')}</h2>${all.map(e => charBlock(e)).join('')}`
    : (renderAll.single || '');
}

function onPick(ev) {
  const t = ev.target, key = t.dataset.key;
  if (!key) return;
  const s = sel.get(key) || {};
  if (t.classList.contains('py-pick')) s.py = t.value;
  else if (t.classList.contains('jp-pick')) { s.jp = +t.value; s.rd = 0; edited.jp = false; }
  else if (t.classList.contains('rd-pick')) { s.rd = +t.value; edited.jp = false; }
  else if (t.classList.contains('fan-pick')) s.fan = +t.value;
  else if (t.classList.contains('py-manual')) { s.manual = t.value.trim(); sel.set(key, s); edited.cn = false; renderResult(); return; }
  else return;
  if (t.classList.contains('py-pick')) edited.cn = false;
  sel.set(key, s);
  const cls = [...t.classList].find(c => c.endsWith('-pick'));
  renderAll();
  // 作り直したあとも同じ選択欄にフォーカスを戻す（キーボードで続けて選べるように）
  const again = [...document.querySelectorAll(`#chars .${cls}`)].find(x => x.dataset.key === key);
  if (again) again.focus();
}

function singleFromUrl() {
  // ?k=字 または #字（1字だけ受ける。名前は受けない）
  let k = '';
  try { k = new URLSearchParams(location.search).get('k') || decodeURIComponent(location.hash.slice(1)); } catch { k = ''; }
  const c = splitChars(k || '').find(x => HAN.test(x));
  if (!c) return '';
  const n = normalizeInput(c, data);
  const e = { key: `k:${c}`, role: 'given', raw: c, simp: n.simp, from: n.from, view: n.simp ? charView(n.simp, data, 'given') : null };
  e.py = e.view ? e.view.readings[0] : '';
  e.jp = e.view && e.view.jp[0] || null;
  e.zr = e.view ? (n.from && e.view.zairyu.includes(n.from) ? n.from : (e.view.zairyu[0] || n.simp)) : c;
  e.sk = !e.jp ? sankoOf(n.simp) : null;
  e.rds = e.jp ? [...e.jp.on, ...e.jp.kun].map(readingToKatakana) : e.sk ? e.sk.rds : [];
  e.rd = e.rds[0] || '';
  const sv = n.simp && charView(n.simp, data, 'surname');
  const extra = sv && data.chars[n.simp].surname ? charBlock({ ...e, key: `ks:${c}`, role: 'surname', view: sv,
    jp: sv.jp[0] || null, rds: [], rd: sv.jp[0] ? readingToKatakana([...sv.jp[0].on, ...sv.jp[0].kun][0] || '') : '' }, bi('姓のとき', '用作姓时')) : '';
  return `<h2>${bi('字の情報', '汉字信息')}</h2>${charBlock(e, bi('名のとき', '用作名字时'))}${extra}`;
}

// 「書き方の選び方で…」以降の各セクションの開閉（最初は閉じている。2026-12-16）
function setupFolds() {
  const folds = () => document.querySelectorAll('details.fold');
  $('fold-all-open')?.addEventListener('click', () => folds().forEach(d => { d.open = true; }));
  $('fold-all-close')?.addEventListener('click', () => folds().forEach(d => { d.open = false; }));
  // ページ内のリンク（#riyuu など）で飛んだときは、行き先のセクションを開く
  const openTo = id => {
    const el = id && document.getElementById(id);
    if (!el) return;
    for (let d = el.closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
    if (!el.closest('details.fold')) { const f = el.querySelector('details.fold'); if (f) f.open = true; }
  };
  document.addEventListener('click', ev => {
    const a = ev.target.closest('a[href^="#"]');
    if (a) openTo(decodeURIComponent(a.getAttribute('href').slice(1)));
  });
  window.addEventListener('hashchange', () => openTo(decodeURIComponent(location.hash.slice(1))));
  openTo(decodeURIComponent(location.hash.slice(1)));
}

(async function main() {
  const d = await load();
  data = d.chars; kana = d.kana; sanko = (d.sanko && d.sanko.chars) || {};
  $('kana-source').innerHTML = `${esc(kana.source)}<span lang="zh-CN">片假名写法依据《中国語音節表記ガイドライン［平凡社版］》（α）媒体用写法。</span>`;
  renderAll.single = singleFromUrl();
  const onName = ev => { if (ev.isComposing) return; edited.cn = edited.jp = false; renderAll(); };
  $('sur').addEventListener('input', onName);
  $('giv').addEventListener('input', onName);
  $('sur').addEventListener('compositionend', onName);
  $('giv').addEventListener('compositionend', onName);
  $('double').addEventListener('change', renderAll);
  $('chars').addEventListener('change', onPick);
  $('chars').addEventListener('input', ev => { if (ev.target.classList.contains('py-manual')) onPick(ev); });
  $('zh-cn').addEventListener('click', () => setTw(false));
  $('zh-tw').addEventListener('click', () => setTw(true));
  twButtons();
  new MutationObserver(() => { if (tw) twApply(document.body); }).observe(document.body, { childList: true, subtree: true });
  setupFolds();
  renderAll();
  if (tw) twApply(document.body);
  document.body.dataset.ready = '1';
})();
