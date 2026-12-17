"""画面の中国語を繁體字にする対応表（js/zh_tw.js）を作る。
使い方：python3 tools/make_zh_tw.py   （pip install opencc-python-reimplemented）
index.html・js/ui.js・js/namae.js と data/chars.json の中国語の注意書きから、漢字と全角記号の続き（連なり）を取り出し、
OpenCC（s2twp）で変換して、変わるものだけを書く。手引きの繁体字版（tools/family_guide/build.py）と同じ直しをする。
"""
import json, os, re
from opencc import OpenCC

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# js/ui.js の RUN と同じにする
RUN = re.compile('[　-〿㐀-鿿！-／：-＠［-｀｛-･“”‘’…—・]+')
KANA = re.compile('[\u3041-\u3096\u30a1-\u30fa\u30fc]')  # ・（中点）は中国語にも使うので除く
KEEP = re.compile(r'“[^”]{1,2}”|窗口|“打印姓名卡”|中国語音節表記|漢字辞典')  # 例の字・窓口・ボタン名・日本の書名
AFTER = [('臺灣', '台灣'), ('二維碼', 'QR碼'), ('繼承語', '傳承語'), ('專案', '項目'), ('檔案', '文件')]
cc = OpenCC('s2twp')


def to_tw(s):
    keep = []
    def hold(m):
        keep.append(m.group(0)); return f'{len(keep) - 1}'
    t = cc.convert(KEEP.sub(hold, s))
    t = re.sub('應用(?!程式)', '應用程式', t)
    for a, b in AFTER:
        t = t.replace(a, b)
    return re.sub('(\\d+)', lambda m: keep[int(m.group(1))], t)


def sources():
    for p in ('index.html', 'js/ui.js', 'js/namae.js'):
        yield open(os.path.join(ROOT, p), encoding='utf-8').read()
    chars = json.load(open(os.path.join(ROOT, 'data', 'chars.json'), encoding='utf-8'))['chars']
    for v in chars.values():
        yield v.get('note_zh') or ''
        yield ((v.get('surname') or {}).get('why_zh')) or ''


def build():
    table = {}
    for text in sources():
        for run in RUN.findall(text):
            if KANA.search(run) or len(re.sub('[^\u3400-\u9fff]', '', run)) < 2:
                continue  # 日本語と、1字だけの連なり（例の字・部首など）は変えない
            # 画面では “字” の例をはさんで連なりがつながるので、引用符で切った部分も入れておく
            for piece in {run, *re.split('“[^”]{1,2}”|[“”]', run)}:
                if len(re.sub('[^\u3400-\u9fff]', '', piece)) < 2:
                    continue
                tw = to_tw(piece)
                if tw != piece:
                    table[piece] = tw
    body = json.dumps(dict(sorted(table.items())), ensure_ascii=False, indent=0)
    with open(os.path.join(ROOT, 'js', 'zh_tw.js'), 'w', encoding='utf-8') as f:
        f.write('// tools/make_zh_tw.py が作る（手で直さない）。簡体字の連なり → 繁體字（OpenCC s2twp ＋手引きと同じ直し）\n')
        f.write('export const ZH_TW = ' + body + ';\n')
    return len(table)


if __name__ == '__main__':
    print(build(), 'entries')
