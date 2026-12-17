import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTone, toKatakana, nameKatakana, pinyinStandard, pinyinPassport, normalizeInput, charView } from '../js/namae.js';

const data = JSON.parse(readFileSync(new URL('../data/chars.json', import.meta.url), 'utf8'));
const kana = JSON.parse(readFileSync(new URL('../data/kana.json', import.meta.url), 'utf8'));

test('stripTone', () => { assert.equal(stripTone('lǚ'), 'lü'); assert.equal(stripTone('Zhāng'), 'zhang'); assert.equal(stripTone('lv3'), 'lü'); });
test('张玉莲', () => { const s=['zhāng'], g=['yù','lián'];
  assert.equal(pinyinStandard(s,g,{double:false}), 'Zhāng Yùlián');
  assert.equal(pinyinPassport(s,g,{double:false}), 'ZHANG YULIAN');
  assert.equal(nameKatakana(s,g,kana), 'ジャン　ユーリエン'); });
test('复姓 欧阳文', () => assert.equal(pinyinStandard(['ōu','yáng'],['wén'],{double:false}), 'Ōuyáng Wén'));
test('隔音 赵平安', () => { assert.equal(pinyinStandard(['zhào'],['píng','ān'],{double:false}), "Zhào Píng'ān");
  assert.equal(pinyinPassport(['zhào'],['píng','ān'],{double:false}), 'ZHAO PINGAN'); });
test('ü→YU 吕和平', () => assert.equal(pinyinPassport(['lǚ'],['hé','píng'],{double:false}), 'LYU HEPING'));
test('ü→YU は l・n だけ（ju・xu はそのまま）', () => assert.equal(pinyinPassport(['xú'],['jū'],{double:false}), 'XU JU'));
test('双姓 刘杨帆', () => { assert.equal(pinyinStandard(['liú','yáng'],['fān'],{double:true}), 'Liú-Yáng Fān');
  assert.equal(pinyinPassport(['liú','yáng'],['fān'],{double:true}), 'LIUYANG FAN'); });
test('表にない音節', () => assert.deepEqual(toKatakana('ng', kana), {kana:'ng', ok:false}));
test('表にある音節', () => assert.deepEqual(toKatakana('lǘ', kana), {kana:'リュー', ok:true}));
test('繁体字の入力', () => assert.deepEqual(normalizeInput('張', data), {simp:'张', from:'張'}));
test('日本の字の入力', () => assert.deepEqual(normalizeInput('竜', data), {simp:'龙', from:'竜'}));
test('簡体字の入力', () => assert.deepEqual(normalizeInput('张', data), {simp:'张', from:null}));
test('全角空白・ローマ字', () => { assert.equal(normalizeInput('　', data).simp, null); assert.equal(normalizeInput('a', data).simp, null); });
test('表にない字', () => assert.deepEqual(normalizeInput('𠀋', data), {simp:null, from:'𠀋'}));
test('姓の多音字（姓の読みのデータがない字）', () => assert.ok(charView('曾', data, 'surname').notes.some(n => n.ja.includes('姓の読みは本人に確かめる'))));
test('名の多音字には姓の注意を出さない', () => assert.ok(!charView('单', data, 'given').notes.some(n => n.ja.includes('姓の読み'))));
test('姓の范は範にしない', () => { const v = charView('范', data, 'surname');
  assert.deepEqual(v.jp.map(j => j.c), ['范']); assert.equal(v.koseki, false); assert.ok(v.notes.some(n => n.ja.includes('帰化'))); });
test('名の范は範も候補', () => assert.deepEqual(charView('范', data, 'given').jp.map(j => j.c), ['範']));
test('姓の万は万と萬', () => assert.deepEqual(charView('万', data, 'surname').jp.map(j => [j.c, j.k]), [['万','常用'],['萬','人名用']]));
test('附件1の注（姓名に使える）', () => assert.ok(charView('巨', data, 'given').notes.some(n => n.zh.includes('可用于姓氏人名'))));

import { splitChars, readingToKatakana } from '../js/namae.js';
test('splitChars（サロゲート・異体字セレクター・空白）', () => {
  assert.deepEqual(splitChars('张 玉莲'), ['张','玉','莲']);
  assert.deepEqual(splitChars('𬞟'), ['𬞟']);
  assert.deepEqual(splitChars('葛\u{E0100}'), ['葛\u{E0100}']); });
test('readingToKatakana（訓の送り仮名の区切りを外す）', () => {
  assert.equal(readingToKatakana('は-る'), 'ハル'); assert.equal(readingToKatakana('リュウ'), 'リュウ'); });

// 全体レビューの指摘（2026-12-15）
test('名のときは姓だけの注意を出さない', () => {
  assert.ok(!charView('范', data, 'given').notes.some(n => n.ja.includes('帰化')));
  assert.ok(charView('范', data, 'surname').notes.some(n => n.ja.includes('帰化'))); });
test('括弧付きの読み', () => assert.equal(readingToKatakana('（ゾ）'), 'ゾ'));
test('異体字セレクター付きの入力', () => assert.deepEqual(normalizeInput('葛\u{E0100}', data), {simp:'葛', from:'葛\u{E0100}'}));
test('姓の曾は曽と曾（2026-12-15 上野先生選択）', () => assert.deepEqual(charView('曾', data, 'surname').jp.map(j => [j.c, j.k]), [['曽','常用'],['曾','人名用']]));
test('部首の記号（康熙部首・CJK部首補助）を統合漢字に直す', () => {
  assert.deepEqual(normalizeInput('⾦', data), {simp:'金', from:'⾦'});   // ⾦→金
  assert.deepEqual(normalizeInput('⼈', data), {simp:'人', from:'⼈'});   // ⼈→人
  assert.equal(splitChars('⾦⽟').length, 2); });

test('注意は日中の両方（2026-12-15 上野先生「採用」）', () => {
  const v = charView('范', data, 'surname');
  assert.ok(v.notes.some(n => n.ja.includes('帰化') && n.zh.includes('归化')));
  assert.ok(charView('曾', data, 'surname').notes.some(n => n.zh === '请向本人确认姓的读音'));
  assert.ok(charView('巨', data, 'given').notes.some(n => n.zh.includes('可用于姓氏人名'))); });

test('姓の読み（2026-12-15 採用）：1つに決まる字は初めの読みにし、注意を弱める', () => {
  const v = charView('单', data, 'surname');
  assert.equal(v.readings[0], 'shàn');
  assert.ok(v.notes.some(n => n.ja.includes('多くの場合 Shàn') && n.zh.includes('Shàn')));
  assert.ok(!v.notes.some(n => n.ja === '姓の読みは本人に確かめる'));
  assert.equal(charView('单', data, 'given').readings[0], 'dān'); });
test('姓の読み：2つ以上の字は決めずに注意（読みの候補に姓の読みも入れる）', () => {
  const v = charView('那', data, 'surname');
  assert.equal(v.readings[0], 'nà'); assert.ok(v.readings.includes('nuó'));
  assert.ok(v.notes.some(n => n.ja.startsWith('姓の読みは本人に確かめる') && n.ja.includes('nā・nuó'))); });

// 2026-12-16：複姓・繁体字・音声
import { compoundSurname, fanOptions, pickVoice, ttsChineseText } from '../js/namae.js';
test('複姓：表にある2字の姓は複姓の読み', () => {
  assert.deepEqual(compoundSurname(['万', '俟'], data), ['mò', 'qí']);
  assert.deepEqual(compoundSurname(['欧', '阳'], data), ['ōu', 'yáng']);
  assert.equal(compoundSurname(['刘', '杨'], data), null);
  assert.equal(compoundSurname(['张'], data), null); });
test('繁体字の候補：～の字は簡体字が先、入力した繁体字を先に', () => {
  assert.deepEqual(fanOptions('范', data, null), ['范', '範']);
  assert.deepEqual(fanOptions('发', data, '髮'), ['髮', '發']);
  assert.deepEqual(fanOptions('玉', data, null), ['玉']); });
test('声の選び方：端末内の声を優先、なければオンライン、なければ null', () => {
  const on = { lang: 'zh-CN', localService: false, name: 'Google 普通话' };
  const loc = { lang: 'zh-CN', localService: true, name: 'Ting-Ting' };
  const tw = { lang: 'zh-TW', localService: true, name: 'Mei-Jia' };
  assert.deepEqual(pickVoice([on, loc], 'zh-CN'), { voice: loc, local: true });
  assert.deepEqual(pickVoice([on], 'zh-CN'), { voice: on, local: false });
  assert.deepEqual(pickVoice([tw], 'zh-CN'), { voice: tw, local: true });
  assert.equal(pickVoice([{ lang: 'ja-JP', localService: true }], 'zh-CN'), null);
  assert.deepEqual(pickVoice([{ lang: 'ja_JP', localService: true, name: 'Kyoko' }], 'ja-JP').local, true); });
test('中国語の読み上げ用の文字：選んだ読みの音になる字にする', () => {
  const t = ttsChineseText([['单', 'shàn'], ['张', 'zhāng']], data);
  const [a, b] = Array.from(t);
  assert.notEqual(a, '单'); assert.deepEqual(data.chars[a].py, ['shàn']);
  assert.equal(b, '张');
  assert.equal(ttsChineseText([['𠀋', 'ding']], data), '𠀋'); });
import { compoundTaiwan } from '../js/namae.js';
test('姓の読みの見直し（2026-12-16）', () => {
  assert.equal(charView('扁', data, 'surname').readings[0], 'biǎn');
  assert.ok(charView('济', data, 'surname').notes.some(n => n.ja.includes('姓の読みは本人に確かめる')));
  assert.ok(!charView('冠', data, 'surname').surFixed); });
test('台湾の辞書の姓の読み', () => {
  const v = charView('应', data, 'surname');
  assert.ok(v.notes.some(n => n.ja.includes('台湾の辞書') && n.ja.includes('Yìng') && n.zh.includes('台湾')));
  assert.ok(charView('番', data, 'surname').readings.includes('pó'));
  assert.ok(!charView('应', data, 'given').notes.some(n => n.ja.includes('台湾'))); });
test('複姓の台湾の読み', () => {
  assert.deepEqual(compoundTaiwan(['诸', '葛'], data), ['zhū', 'gé']);
  assert.equal(compoundTaiwan(['万', '俟'], data), null);
  assert.deepEqual(compoundSurname(['夏', '侯'], data), ['xià', 'hóu']); });
import { kanaToRomaji } from '../js/namae.js';
test('日本の読みのローマ字（旅券のヘボン式）', () => {
  const t = { 'ウエノ　シンウ': 'UENO SHINU', 'サトウ': 'SATO', 'オオノ': 'ONO', 'トオル': 'TORU', 'ナンバ': 'NAMBA',
    'ホンマ': 'HOMMA', 'ハットリ': 'HATTORI', 'ホッチ': 'HOTCHI', 'キョウコ': 'KYOKO', 'ユウコ': 'YUKO', 'シュウ': 'SHU',
    'ジュンイチ': 'JUNICHI', 'イイダ': 'IIDA', 'セイコ': 'SEIKO', 'さとう': 'SATO', 'チヅル': 'CHIZURU', 'フジ': 'FUJI',
    'ケイ': 'KEI', 'ヨーコ': 'YOKO', 'ツ': 'TSU', 'ティ': 'TI', '？': '？' };
  for (const [k, v] of Object.entries(t)) assert.equal(kanaToRomaji(k), v, k); });
test('段干は Duàngān（《现代汉语词典》、上野先生確認 2026-12-16）', () => assert.deepEqual(compoundSurname(['段', '干'], data), ['duàn', 'gān']));
test('姓の読み（ほか）：牟は Móu、Mù の家もある（现汉、2026-12-16）', () => {
  const v = charView('牟', data, 'surname');
  assert.equal(v.readings[0], 'móu');
  assert.ok(v.notes.some(n => n.ja.includes('Mù と読む家もあります') && n.zh.includes('Mù')));
  assert.equal(charView('钭', data, 'surname').readings[0], 'tǒu'); });

// IME（Microsoft IME）の登録用ファイル（2026-12-16）
import { toImeYomi, imeRows, imeFileBytes } from '../js/namae.js';
test('toImeYomi：片仮名→ひらがな、空白を除く、半角英数→全角', () => {
  assert.deepEqual(toImeYomi('チョウ　ギョクレン'), { yomi: 'ちょうぎょくれん', ok: true });
  assert.deepEqual(toImeYomi('ユーリエン'), { yomi: 'ゆーりえん', ok: true });
  assert.deepEqual(toImeYomi('2401'), { yomi: '２４０１', ok: true });
  assert.deepEqual(toImeYomi('ｼﾞｬﾝ'), { yomi: 'じゃん', ok: true });
  assert.equal(toImeYomi('？').ok, false);
  assert.equal(toImeYomi('').ok, false);
  assert.equal(toImeYomi('张').ok, false); });
test('imeRows：姓・名・フルネーム', () => {
  assert.deepEqual(imeRows('张', '玉莲', 'チョウ　ギョクレン').rows,
    [['ちょう', '张', '姓'], ['ぎょくれん', '玉莲', '名'], ['ちょうぎょくれん', '张玉莲', '人名']]); });
test('imeRows：空白で分けられないときはフルネームだけ', () => {
  assert.deepEqual(imeRows('张', '玉莲', 'チョウギョクレン').rows, [['ちょうぎょくれん', '张玉莲', '人名']]); });
test('imeRows：学籍番号は全角にしてフルネームだけ', () => {
  assert.deepEqual(imeRows('张', '玉莲', '2401', { id: true }).rows, [['２４０１', '张玉莲', '人名']]); });
test('imeRows：使えない読みは bad に入れて行にしない', () => {
  const r = imeRows('张', '玉莲', 'チョウ　？');
  assert.deepEqual(r.rows, [['ちょう', '张', '姓']]);
  assert.deepEqual(r.bad, ['？', 'ちょう？']); });
test('imeFileBytes：UTF-16LE・BOM・タブ・CRLF', () => {
  const b = imeFileBytes([['ちょう', '张', '姓']]);
  assert.deepEqual([...b.slice(0, 2)], [0xFF, 0xFE]);
  const text = new TextDecoder('utf-16le').decode(b.slice(2));
  assert.equal(text, 'ちょう\t张\t姓\r\n'); });

// ①日本の読みと②中国語の音が字ごとに混ざっているか（2026-12-16）
import { mixedReading } from '../js/namae.js';
const mz = [{ c: '毛', cn: ['マオ'], jp: ['モウ'] }, { c: '沢', cn: ['ゾー'], jp: ['タク', 'サワ'] }, { c: '東', cn: ['ドン'], jp: ['トウ', 'ヒガシ'] }];
test('混ざった読み：マオタクドン', () => assert.deepEqual(mixedReading('マオ　たく　ドン', mz).map(p => [p.c, p.kana, p.src]),
  [['毛', 'マオ', 'cn'], ['沢', 'タク', 'jp'], ['東', 'ドン', 'cn']]));
test('混ざっていない：①だけ・②だけ', () => { assert.equal(mixedReading('マオゾードン', mz), null); assert.equal(mixedReading('モウ タクトウ', mz), null); });
test('②の清音・長音なしも②と見る', () => assert.equal(mixedReading('マオゾトン', mz), null));
test('どちらでも分けられない読みは知らせない', () => assert.equal(mixedReading('ジョージ', mz), null));
test('①と②で同じ音の字は、どちらにも数える', () =>
  assert.equal(mixedReading('アンタク', [{ c: '安', cn: ['アン'], jp: ['アン'] }, { c: '沢', cn: ['ゾー'], jp: ['タク'] }]), null));

// ヘボン式で「ん」のあとに母音・ヤ行が続くと区切りがなく別の読みにもなる（2026-12-16）
import { romajiNAmbiguous } from '../js/namae.js';
test('ん＋母音・ヤ行', () => {
  for (const k of ['シンウ', 'うえの　しんう', 'ケンイチ', 'シンヤ', 'ジュンオ']) assert.equal(romajiNAmbiguous(k), true, k);
  for (const k of ['ホンダ', 'チョウ', 'ウエノ', 'カンノ', '']) assert.equal(romajiNAmbiguous(k), false, k);
});
