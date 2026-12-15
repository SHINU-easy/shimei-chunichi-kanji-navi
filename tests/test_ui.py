import os, re


def open_app(page, url, q=""):
    page.goto(url + q)
    page.wait_for_selector("body[data-ready='1']", timeout=15000)


def fill(page, sur, giv):
    page.fill("#sur", sur)
    page.fill("#giv", giv)


def test_zhang_yulian(page, base_url):
    open_app(page, base_url)
    fill(page, "张", "玉莲")
    t = page.inner_text("#result")
    for s in ["Zhāng Yùlián", "ZHANG YULIAN", "張", "蓮"]:
        assert s in t, s
    assert page.input_value("#kana-cn") == "ジャン　ユーリエン"


def test_traditional_input(page, base_url):
    open_app(page, base_url)
    fill(page, "張", "")
    assert "Zhāng" in page.inner_text("#result")
    assert "张" in page.inner_text("#lane-cn")


def test_not_in_table(page, base_url):
    open_app(page, base_url)
    fill(page, "王", "𠀋")
    assert "表にない字｜表中没有此字" in page.inner_text("#chars")
    page.fill("input.py-manual", "ding")
    assert "ディン" in page.input_value("#kana-cn")


def test_no_storage(page, base_url):
    open_app(page, base_url)
    fill(page, "张", "玉莲")
    assert page.evaluate("localStorage.length + sessionStorage.length") == 0
    assert page.evaluate("document.cookie") == ""
    assert "张" not in page.evaluate("decodeURIComponent(location.href)")
    page.reload()
    page.wait_for_selector("body[data-ready='1']")
    assert page.input_value("#sur") == "" and page.input_value("#giv") == ""


def test_k_param(page, base_url):
    open_app(page, base_url, "?k=范")
    t = page.inner_text("#chars")
    assert "範にしない" in t and "帰化" in t


def test_hash_param(page, base_url):
    open_app(page, base_url, "#%E9%BE%99")  # 龙
    assert "龍" in page.inner_text("#chars")


def test_bilingual(page, base_url):
    open_app(page, base_url)
    for sel in ["h1", "label[for=sur]", "label[for=giv]"]:
        t = page.inner_text(sel)
        assert "｜" in t, (sel, t)
    assert "保存も送信もしません" in page.inner_text("header") and "不会被保存" in page.inner_text("header")


def test_surname_fan(page, base_url):
    open_app(page, base_url)
    fill(page, "范", "冰")
    lane = page.inner_text("#lane-jp")
    assert "範" not in lane and "范" in lane


def test_shan_surname_note(page, base_url):
    open_app(page, base_url)
    fill(page, "单", "")
    assert "姓の読みは本人に確かめる" in page.inner_text("#chars")
    page.select_option("select.py-pick", "shàn")
    assert "Shàn" in page.inner_text("#result")


def test_mobile_screenshot(browser, base_url):
    ctx = browser.new_context(viewport={"width": 390, "height": 844})
    pg = ctx.new_page()
    open_app(pg, base_url)
    fill(pg, "欧阳", "文")
    os.makedirs("/tmp/shots", exist_ok=True)
    pg.screenshot(path="/tmp/shots/mobile.png", full_page=True)
    assert "Ōuyáng Wén" in pg.inner_text("#result")
    ctx.close()


def test_tilde_shows_self(page, base_url):
    open_app(page, base_url, "?k=范")
    t = page.inner_text("#chars")
    assert "范、範" in t and "繁体字でも同じ形" in t
