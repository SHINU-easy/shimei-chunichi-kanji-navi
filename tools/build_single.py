"""1ファイル版（dist/namae-kanji-navi_1ファイル版.html）を作る。JS と JSON を埋め込み、file:// でも動く。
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
    ui = re.sub(r"^import [^;]+;\n", "", ui, flags=re.M | re.S)
    ui = re.sub(r"\n\s*// @fetch-start.*?// @fetch-end", "\n  throw new Error('data missing');", ui, flags=re.S)
    data = '{"chars":%s,"kana":%s}' % (read("data", "chars.json").strip(), read("data", "kana.json").strip())
    data = data.replace("</", "<\\/")
    tag = '<script type="module" src="js/ui.js"></script>'
    assert html.count(tag) == 1
    code = ("<script>window.__NAMAE_DATA__=" + data + ";</script>\n<script type=\"module\">\n"
            + namae + "\n" + ui + "\n</script>")
    html = html.replace(tag, code)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        f.write(html)
    return len(html.encode("utf-8"))




if __name__ == "__main__":
    out = os.path.join(ROOT, "dist", "namae-kanji-navi_1ファイル版.html")
    print(out, build_single(ROOT, out), "bytes")
