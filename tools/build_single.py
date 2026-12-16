"""1ファイル版（dist/shimei-chunichi-kanji-navi_1ファイル版.html）を作る。JS と JSON を埋め込み、file:// でも動く。
使い方：python3 tools/build_single.py
"""
import os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def read(*p):
    return open(os.path.join(ROOT, *p), encoding="utf-8").read()


def build_single(src_dir: str, out_path: str) -> int:
    global ROOT
    ROOT = src_dir
    html = read("index.html")
    namae = re.sub(r"^export ", "", read("js", "namae.js"), flags=re.M)
    ui = read("js", "ui.js")
    ui, n1 = re.subn(r"^import [^;]+;\n", "", ui, flags=re.M | re.S)
    ui, n2 = re.subn(r"\n\s*// @fetch-start.*?// @fetch-end", "\n  throw new Error('data missing');", ui, flags=re.S)
    assert n1 == 2 and n2 == 1, (n1, n2)  # 書き方が変わったら止める（namae.js と zh_tw.js の2つ）
    zh_tw = re.sub(r"^export ", "", read("js", "zh_tw.js"), flags=re.M)
    assert "</script" not in namae + ui + zh_tw
    data = '{"chars":%s,"kana":%s,"sanko":%s}' % (read("data", "chars.json").strip(), read("data", "kana.json").strip(),
                                               read("data", "sanko_yomi.json").strip())
    data = data.replace("</", "<\\/")
    tag = '<script type="module" src="js/ui.js"></script>'
    assert html.count(tag) == 1
    code = ("<script>window.__NAMAE_DATA__=" + data + ";</script>\n<script type=\"module\">\n"
            + namae + "\n" + zh_tw + "\n" + ui + "\n</script>")
    html = html.replace(tag, code)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(html)
    return len(html.encode("utf-8"))




if __name__ == "__main__":
    out = os.path.join(ROOT, "dist", "shimei-chunichi-kanji-navi_1ファイル版.html")
    print(out, build_single(ROOT, out), "bytes")
