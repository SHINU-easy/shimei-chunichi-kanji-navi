import os, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "dist", "shimei-chunichi-kanji-navi_1ファイル版.html")


def build():
    subprocess.run([sys.executable, os.path.join(ROOT, "tools", "build_single.py")], check=True, cwd=ROOT)
    return open(OUT, encoding="utf-8").read()


def test_no_external_loads():
    html = build()
    assert "fetch(" not in html and "<script src=" not in html and 'src="js/' not in html
    assert "window.__NAMAE_DATA__" in html


def test_works_from_file(browser):
    build()
    pg = browser.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto("file://" + OUT)
    pg.wait_for_selector("body[data-ready='1']", timeout=15000)
    pg.fill("#sur", "张"); pg.fill("#giv", "玉莲")
    t = pg.inner_text("#result")
    assert "Zhāng Yùlián" in t and "ZHANG YULIAN" in t and "蓮" in t
    assert pg.input_value("#kana-cn") == "ジャン　ユーリエン"
    assert not errors, errors
    pg.close()


def test_dist_has_current_data():
    html = build()
    cur = open(os.path.join(ROOT, "data", "chars.json"), encoding="utf-8").read().strip().replace("</", "<\\/")
    assert cur in html


def test_zh_tw_from_file(browser):
    # 1ファイル版でも中国語を繁體にできる（2026-12-16）
    build()
    pg = browser.new_page()
    errors = []
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.goto("file://" + OUT + "?zh=tw")
    pg.wait_for_selector("body[data-ready='1']", timeout=15000)
    assert "姓名中日漢字導航" in pg.inner_text("h1")
    pg.click("#zh-cn")
    assert "姓名中日汉字导航" in pg.inner_text("h1")
    assert not errors, errors
    pg.close()
