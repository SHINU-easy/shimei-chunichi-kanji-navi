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
    assert "表にない字\n表中没有此字" in page.inner_text("#chars")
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
    # 日中併記は上下に（2026-12-17）：｜で区切らず、中国語は日本語の下の行
    for sel, zh in [("h1", "姓名中日汉字导航"), ("label[for=sur]", "姓"), ("label[for=giv]", "名字")]:
        t = page.inner_text(sel)
        assert "｜" not in t and "\n" in t and zh in t.split("\n", 1)[1], (sel, t)
    assert "保存も送信もしません" in page.inner_text("header") and "不会被保存" in page.inner_text("header")


def test_surname_fan(page, base_url):
    open_app(page, base_url)
    fill(page, "范", "冰")
    lane = page.inner_text("#lane-jp")
    assert "範" not in lane and "范" in lane


def test_shan_surname_note(page, base_url):
    open_app(page, base_url)
    fill(page, "单", "")
    assert "Shàn" in page.inner_text("#result")
    assert "多くの場合 Shàn" in page.inner_text("#chars")
    page.select_option("select.py-pick", "dān")
    assert "Dān" in page.inner_text("#result")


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


# 全体レビューの指摘（2026-12-15）
def test_focus_kept_on_select(page, base_url):
    open_app(page, base_url)
    fill(page, "单", "")
    page.focus("select.py-pick")
    page.select_option("select.py-pick", "chán")
    assert page.evaluate("document.activeElement.className") == "py-pick"


def test_missing_part_keeps_slot(page, base_url):
    open_app(page, base_url)
    fill(page, "𠀋", "玉")
    assert page.inner_text("#lane-cn").count("? YU") == 1
    assert page.input_value("#kana-cn").startswith("?")
    fill(page, "范", "范")
    assert "　" in page.input_value("#kana-jp")


def test_fan_preferred_and_alt(page, base_url):
    open_app(page, base_url)
    fill(page, "赵", "孟頫")
    assert "𫖯" in page.inner_text("#lane-cn")
    assert "俯" in page.inner_text("#chars")


def test_typed_form_kept_for_zairyu(page, base_url):
    open_app(page, base_url)
    fill(page, "", "發")
    assert "發" in page.inner_text("#lane-cn")


def test_surname_reading_warning_in_lane(page, base_url):
    open_app(page, base_url)
    fill(page, "曾", "")
    assert "姓の読みを本人に確かめてください" in page.inner_text("#lane-cn")


def test_zairyu_reason_shown(page, base_url):
    open_app(page, base_url, "?k=婷")
    assert "JIS X 0213" in page.inner_text("#chars")


def test_footer_bilingual(page, base_url):
    open_app(page, base_url)
    n = page.evaluate("[...document.querySelectorAll('footer p')].filter(p => !p.querySelector('[lang=zh-CN]')).length")
    assert n == 0


def test_notes_bilingual(page, base_url):
    open_app(page, base_url)
    fill(page, "范", "")
    t = page.inner_text("#chars")
    assert "範にしない" in t and "不要写成“範”" in t


def test_radical_input(page, base_url):
    open_app(page, base_url)
    fill(page, "⾦", "")
    assert "Jīn" in page.inner_text("#result")


def test_merged_jp_marked(page, base_url):
    # 合流した日本の字（面→麺など）は注記を付ける（2026-12-15 上野先生「推奨どおり」）
    open_app(page, base_url)
    fill(page, "", "面")
    page.select_option("select.jp-pick", "1")
    t = page.inner_text("#chars")
    assert "簡体字では同じ字になる別の字" in t and "简化后合并为同一个字的另一个字" in t


def test_bing_has_japanese(page, base_url):
    open_app(page, base_url)
    fill(page, "范", "冰冰")
    assert "氷氷" in page.inner_text("#lane-jp")


# 2026-12-16：複姓・繁体字・音声・選び方の説明
def mock_voices(page, voices):
    import json as _j
    page.add_init_script("""
      window.__spoken = [];
      const V = %s;
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: {
        getVoices: () => V, speak: u => window.__spoken.push({ text: u.text, lang: u.lang, voice: u.voice && u.voice.name }),
        cancel() {}, addEventListener() {}, onvoiceschanged: null } });
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
    """ % _j.dumps(voices))


LOCAL = [{"lang": "zh-CN", "localService": True, "name": "Ting-Ting"}, {"lang": "ja-JP", "localService": True, "name": "Kyoko"}]


def test_compound_surname(page, base_url):
    open_app(page, base_url)
    fill(page, "万俟", "卨")
    assert "Mòqí" in page.inner_text("#result") and "複姓" in page.inner_text("#lane-cn")


def test_fan_row(page, base_url):
    open_app(page, base_url)
    fill(page, "张", "玉莲")
    assert "張玉蓮" in page.inner_text("#lane-cn").replace("　", "")
    fill(page, "", "发")
    page.select_option("select.fan-pick", "髮")
    assert "髮" in page.inner_text("#lane-cn")


def test_audio_local(page, base_url):
    mock_voices(page, LOCAL)
    open_app(page, base_url)
    fill(page, "单", "玉莲")
    page.click("#say-zh"); page.click("#say-kana-cn"); page.click("#say-jp")
    s = page.evaluate("window.__spoken")
    assert [x["lang"] for x in s] == ["zh-CN", "ja-JP", "ja-JP"]
    assert not s[0]["text"].startswith("单")  # 单（Shàn）は同じ音の字に置きかえて読む
    assert s[1]["text"] == page.input_value("#kana-cn") and s[2]["text"] == page.input_value("#kana-jp")


def test_audio_online_warns(page, base_url):
    mock_voices(page, [{"lang": "zh-CN", "localService": False, "name": "Google"}])
    open_app(page, base_url)
    fill(page, "张", "玉莲")
    page.click("#say-zh")
    assert page.evaluate("window.__spoken.length") == 0
    assert "送られます" in page.inner_text("#lane-cn") and "发送" in page.inner_text("#lane-cn")
    page.click(".say-anyway")
    assert page.evaluate("window.__spoken.length") == 1


def test_audio_none(page, base_url):
    mock_voices(page, [])
    open_app(page, base_url)
    fill(page, "张", "玉莲")
    page.click("#say-zh")
    page.wait_for_function("document.querySelector('#lane-cn').innerText.includes('読み上げの声がありません')", timeout=3000)  # 声の一覧を少し待つため


def test_eikyo_section(page, base_url):
    open_app(page, base_url)
    t = page.text_content("#eikyo")
    assert "在留カード" in t and "在留卡" in t and "窓口で確かめて" in t


def test_eikyo_japanese_view(page, base_url):
    # 2026-12-16 追加：中国語を学んだことがない日本人から見ると
    open_app(page, base_url)
    t = page.text_content("#eikyo")
    assert "JIS X 0208" in t and "受取人名" in t and "4-7" in t and "5-3" in t
    assert page.locator("#eikyo li.pred").count() == 4  # 予想｜预计 の印（CSS で表示）


def test_name_card(page, base_url):
    # 名前カード（2026-12-16 上野先生「足す」）：印刷するだけで保存しない
    page.add_init_script("window.__printed = 0; window.print = () => { window.__printed++; };")
    open_app(page, base_url)
    fill(page, "张", "玉莲")
    page.fill("#kana-cn", "チャン　ユーリエン")  # 書き直した片仮名がカードに入る
    page.dispatch_event("#kana-cn", "input")
    page.click("#print-card")
    assert page.evaluate("window.__printed") == 1
    t = page.inner_text("#card")
    t2 = t.replace("　", "")
    for s in ["张玉莲", "張玉蓮"]:
        assert s in t2, s
    assert "CHO GYOKUREN" in t  # 日本の読みのローマ字（2026-12-16）
    for s in [ "Zhāng Yùlián", "ZHANG YULIAN", "チャン　ユーリエン", "チョウ"]:
        assert s in t, s
    assert page.evaluate("localStorage.length") == 0


def test_identity_and_motivation(page, base_url):
    # 2026-12-16：中国語のままにすることを肯定する節と、アプリを作った理由
    open_app(page, base_url)
    t = page.text_content("#eikyo")
    assert "アイデンティティ" in t and "身份认同" in t and "第8条" in t and "6-3" in t
    r = page.text_content("#riyuu")
    assert "危機感" in r and "上野振宇" in r and "开发本应用的原因" in r
    assert "中国残留婦人" in r and "SHINU" in r and "どれを選んでもよい" in r and "振宇先生" in r and "振宇老师" in r and "作者的话" in r
    assert page.locator("a[href='#riyuu']").count() == 1


def test_compound_taiwan(page, base_url):
    open_app(page, base_url)
    fill(page, "诸葛", "亮")
    t = page.inner_text("#lane-cn")
    assert "Zhūgě" in t and "台湾の辞書では" in t and "台湾的辞典读 Zhūgé" in t
    fill(page, "夏侯", "惇")
    assert "Xiàhóu" in page.inner_text("#lane-cn")


def test_app_name(page, base_url):
    open_app(page, base_url)
    assert page.title() == "氏名の中日漢字ナビ｜姓名中日汉字导航"
    assert "氏名の中日漢字ナビ" in page.inner_text("h1") and "姓名中日汉字导航" in page.inner_text("h1")


def test_japanese_romaji(page, base_url):
    open_app(page, base_url)
    fill(page, "张", "玉莲")
    lane = page.inner_text("#lane-jp")
    assert "ローマ字" in lane and "CHO GYOKUREN" in lane
    page.fill("#kana-jp", "チョウ　タマコ")
    page.dispatch_event("#kana-jp", "input")
    assert "CHO TAMAKO" in page.inner_text("#romaji-jp")


def test_zukan_link(page, base_url):
    # 字ごとに「漢字の日中ちがい図鑑」へリンク（1字だけ渡す。2026-12-16）
    open_app(page, base_url)
    fill(page, "张", "玉莲")
    hrefs = page.eval_on_selector_all("#chars a", "as => as.map(a => decodeURIComponent(a.href))")
    assert "https://shinu-easy.github.io/nicchu-kanji-zukan/?k=张" in hrefs
    assert "https://shinu-easy.github.io/nicchu-kanji-zukan/?k=莲" in hrefs


def test_guide_pdf_link(page, base_url):
    # 教員向けの手引き（PDF）へのリンク（2026-12-16）
    import os
    open_app(page, base_url)
    href = page.get_attribute("a#guide-pdf", "href")
    rel = "docs/氏名の中日漢字ナビ_活用の手引き_教員向け.pdf"
    assert href == "https://shinu-easy.github.io/shimei-chunichi-kanji-navi/" + rel  # 1ファイル版からも開けるように
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    assert os.path.getsize(os.path.join(root, rel)) > 100000


def _read_download(dl):
    with open(dl.path(), "rb") as f:
        b = f.read()
    assert b[:2] == b"\xff\xfe"
    return b[2:].decode("utf-16-le")


def test_ime_file_one(page, base_url):
    # IME 登録用ファイル（2026-12-16 上野先生「1」）：1名分を端末に保存するだけ
    open_app(page, base_url)
    fill(page, "张", "玉莲")
    assert "ちょう" in page.inner_text("#ime-preview")
    with page.expect_download() as d:
        page.click("#ime-save")
    assert d.value.suggested_filename == "IME登録用.txt"
    assert _read_download(d.value) == "ちょう\t张\t姓\r\nぎょくれん\t玉莲\t名\r\nちょうぎょくれん\t张玉莲\t人名\r\n"
    assert page.evaluate("localStorage.length") == 0


def test_ime_file_modes_and_batch(page, base_url):
    open_app(page, base_url)
    fill(page, "张", "玉莲")
    page.check("#ime-mode-cn")
    assert "じゃん" in page.inner_text("#ime-preview")
    page.click("#ime-add")
    fill(page, "刘", "晓燕")
    page.check("#ime-mode-id")
    page.fill("#ime-id", "2402")
    page.dispatch_event("#ime-id", "input")
    assert "２４０２" in page.inner_text("#ime-preview")
    page.click("#ime-add")
    assert "2" in page.inner_text("#ime-save-all")
    with page.expect_download() as d:
        page.click("#ime-save-all")
    t = _read_download(d.value)
    assert "じゃん\t张\t姓\r\n" in t and "じゃんゆーりえん\t张玉莲\t人名\r\n" in t
    assert t.endswith("２４０２\t刘晓燕\t人名\r\n")
    page.click("#ime-clear")
    assert page.is_disabled("#ime-save-all")


def test_ime_copy_word(browser, base_url):
    # ②の字だけをコピーする（ふりがなのピンインが混ざらないように）
    ctx = browser.new_context(viewport={"width": 1200, "height": 900})
    ctx.grant_permissions(["clipboard-read", "clipboard-write"], origin=base_url.rstrip("/"))
    page = ctx.new_page()
    open_app(page, base_url)
    fill(page, "张", "玉莲")
    page.click("#ime-copy")
    assert page.evaluate("navigator.clipboard.readText()") == "张玉莲"
    assert "コピーしました" in page.inner_text("#ime-msg")
    ctx.close()


def test_family_guide_pdf_link(page, base_url):
    # 児童・生徒と保護者向けの手引き（PDF、2026-12-16）
    import os
    open_app(page, base_url)
    href = page.get_attribute("a#guide-pdf-family", "href")
    rel = "docs/氏名の中日漢字ナビ_使い方の手引き_児童生徒と保護者向け.pdf"
    assert href == "https://shinu-easy.github.io/shimei-chunichi-kanji-navi/" + rel
    assert "学生和家长用指南" in page.inner_text("a#guide-pdf-family")
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    assert os.path.getsize(os.path.join(root, rel)) > 100000


def test_family_guide_pdf_link_traditional(page, base_url):
    # 児童・生徒と保護者向けの手引き 繁体字版（PDF、2026-12-16）
    import os
    open_app(page, base_url)
    href = page.get_attribute("a#guide-pdf-family-tw", "href")
    rel = "docs/氏名の中日漢字ナビ_使い方の手引き_児童生徒と保護者向け_繁体字.pdf"
    assert href == "https://shinu-easy.github.io/shimei-chunichi-kanji-navi/" + rel
    assert "學生和家長用指南（繁體字）" in page.inner_text("a#guide-pdf-family-tw")
    assert page.get_attribute("a#guide-pdf-family-tw span[lang]", "lang") == "zh-TW"
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    assert os.path.getsize(os.path.join(root, rel)) > 100000


# 中国語の表示の切り替え（简体｜繁體、2026-12-16）
def _zh_tw_table():
    s = open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "js", "zh_tw.js"), encoding="utf-8").read()
    import json
    return json.loads(s[s.index("{"):s.rindex("}") + 1])


def test_zh_tw_toggle(page, base_url):
    open_app(page, base_url)
    page.click("#zh-tw")
    assert "姓名中日漢字導航" in page.inner_text("h1") and "氏名の中日漢字ナビ" in page.inner_text("h1")
    assert "zh=tw" in page.evaluate("location.search")
    assert page.get_attribute("#zh-tw", "aria-pressed") == "true"
    assert "姓名中日漢字導航" in page.title()
    page.click("#zh-cn")
    assert "姓名中日汉字导航" in page.inner_text("h1")
    assert "zh=tw" not in page.evaluate("location.search")
    assert "姓名中日汉字导航" in page.title()


def test_zh_tw_param_name(page, base_url):
    open_app(page, base_url, "?zh=tw")
    fill(page, "张", "玉莲")
    plate = page.inner_text("#lane-cn .plate")
    assert "張" in plate and "蓮" in plate and "张" not in plate
    lane = page.inner_text("#lane-cn")
    assert "簡体字では" in lane and "张　玉莲" in lane
    assert "保留中文寫法" in lane
    assert "張玉蓮" in page.inner_text("#ime-preview")


def test_zh_tw_no_simplified_left(page, base_url):
    import re
    table = _zh_tw_table()
    open_app(page, base_url, "?zh=tw")
    texts = []
    for sur, giv in [("张", "玉莲"), ("余", "松"), ("欧阳", "晓"), ("万", "云")]:
        fill(page, sur, giv)
        page.wait_for_timeout(200)
        texts += page.evaluate("""() => { const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          for (let n = w.nextNode(); n; n = w.nextNode()) { const p = n.parentElement, l = p.closest('[lang]');
            if (l && /^zh-(CN|TW)$/.test(l.lang) && !p.closest('.plate, .c-name, .nm, input, select, option, textarea, .big, script, style')) out.push(n.data); }
          return out; }""")
    # 表のどの語も、画面の中国語の中に簡体字のまま残っていない（語の一部として残るものも数える）
    keys = [k for k in table if len(re.sub("[\u0000-\u33ff\ua000-\uffff]", "", k)) >= 2]
    texts = [re.sub("“[^”]{1,2}”", "", t.replace("中国語音節表記", "")) for t in texts]  # 日本の書名と“字”の例は変えない
    left = sorted({k for t in texts for k in keys if k in t})
    assert left == [], left[:10]


def test_zh_tw_no_storage(page, base_url):
    open_app(page, base_url)
    page.click("#zh-tw")
    fill(page, "张", "玉莲")
    assert page.evaluate("localStorage.length + sessionStorage.length") == 0
    assert page.evaluate("document.cookie") == ""
    assert "张" not in page.evaluate("decodeURIComponent(location.href)")
    assert "張" not in page.evaluate("decodeURIComponent(location.href)")


def test_kana_hint_voicing_and_mixing(page, base_url):
    # 片仮名の清音・濁音と、①②を混ぜた読みの注意（2026-12-16）
    open_app(page, base_url)
    fill(page, "阳", "岱钢")
    t = page.inner_text("#lane-cn")
    assert "ガン／カン" in t and "不送气音" in t
    assert "仕組みを分かって" in t and "了解" in t and "本人が選べる呼び方の一つ" not in t
    page.click("#zh-tw")
    assert "不送氣音" in page.inner_text("#lane-cn")


def test_mixed_reading_warning(page, base_url):
    # ①と②が混ざった読み（例：毛泽东をマオ・タク・ドン）を知らせる（2026-12-16）
    open_app(page, base_url)
    fill(page, "毛", "泽东")
    assert page.inner_text("#mix-cn").strip() == "" and page.inner_text("#mix-jp").strip() == ""
    page.fill("#kana-cn", "マオ　タクドン")
    t = page.inner_text("#mix-cn")
    assert "混ざっています" in t and "沢＝タク（①日本の読み）" in t and "混合" in t
    page.fill("#kana-cn", "マオ　ゾードン")
    assert page.inner_text("#mix-cn").strip() == ""
    page.fill("#kana-jp", "マオ　タクトウ")
    assert "毛＝マオ（②中国語の音）" in page.inner_text("#mix-jp")
    page.click("#zh-tw")
    page.fill("#kana-jp", "マオ　タクトウ")
    assert "澤＝タク" in page.inner_text("#mix-jp") and "混合了" in page.inner_text("#mix-jp")


def test_romaji_n_note(page, base_url):
    # ①のローマ字：「ん」のあとに母音・ヤ行が続くと区切りがなく別の読みにもなる（例：シンウ→SHINU、2026-12-16）
    open_app(page, base_url)
    fill(page, "张", "玉莲")
    assert page.inner_text("#romaji-note").strip() == ""
    page.fill("#kana-jp", "ウエノ　シンウ")
    t = page.inner_text("#romaji-note")
    assert "SHINU" in t and "区切り" in t and "隔音" in t
    page.fill("#kana-jp", "チョウ　ギョクレン")
    assert page.inner_text("#romaji-note").strip() == ""


def test_eikyo_author_and_compare(page, base_url):
    # 2026-12-16：作者の考え（①を条件付きで勧める）と3つの書き方の比較表、ローマ字の「ん」
    open_app(page, base_url)
    t = page.text_content("#eikyo")
    assert "7-1" in t and "最もよいと考えます" in t and "作者认为" in t and "2-5" in t and "SHINU" in t
    assert page.locator("#eikyo li.own").count() == 5
    assert page.locator("#eikyo table.cmp tbody tr").count() == 6
    assert "混ぜた読み" in page.text_content("#eikyo table.cmp thead") and "混合读法" in page.text_content("#eikyo table.cmp thead")
    assert "分かったうえで決める" in t
    assert "どれを選んでもよい" in t and "振宇先生" in t and "おすすめしません" not in t


def test_sections_fold(page, base_url):
    # 2026-12-16：「書き方の選び方で…」以降の各セクションは開閉でき、最初は閉じている
    open_app(page, base_url)
    folds = page.locator("#eikyo details.fold, #riyuu details.fold")
    n = folds.count()
    assert n == 14, n  # 説明9＋よくある誤解＋窓口（2026-12-17）＋出典＋理由＋作者のことば
    assert page.locator("details.fold[open]").count() == 0
    assert page.is_visible("#eikyo-h")                       # 見出しの h2 は見えたまま
    assert not page.is_visible("#eikyo li.own >> nth=0")    # 中身は隠れている
    page.click("#eikyo details.fold >> nth=9 >> summary")   # 作者の考えを開く
    assert page.is_visible("#eikyo li.own >> nth=0")
    page.click("#fold-all-open")
    assert page.locator("details.fold[open]").count() == n + 2  # 足もとの出典・作者について（2026-12-17）も開く
    page.click("#fold-all-close")
    assert page.locator("details.fold[open]").count() == 0
    page.click("a[href='#riyuu']")                           # 「作った理由」へのリンクで開く
    assert page.is_visible("#riyuu p >> nth=0")


def test_sanko_yomi(page, base_url):
    # 戸籍に使えない字の読みは、2026-12-17 に全字を確かめ終わった（sanko_yomi.json は空）。
    # “圾”は「ふだんの読みなし」で採用し、Unihan の読みは「（参考）」として選べる
    open_app(page, base_url)
    fill(page, "邓", "圾")
    assert page.input_value("#kana-jp") == "トウ　？"
    lane = page.locator("#lane-jp")
    assert "鄧" in lane.inner_text()
    html = page.content()  # 読みを選ぶ欄（select）の中身
    assert "ギュウ（参考）" in html and "ふだんの読みなし" in html
    assert page.locator("#lane-jp .nojp-c").count() == 2
    # 日本での字形と違う字で読みを引いた字は、その字を出す（2026-12-17）
    fill(page, "王", "巅")
    assert page.input_value("#kana-jp") == "オウ　テン"
    assert "“巓”の読み" in page.content()
    # Unihan にも読みのない字（“垮”）は「？」
    fill(page, "王", "垮")
    assert "？" in page.inner_text("#lane-jp")
    assert "赤い字と？の字" not in page.inner_text("#lane-jp")  # 王は戸籍に使える字なので赤い字はない


def test_yomi_adopted(page, base_url):
    # 先生が採用した読み（2026-12-16 第1回）：ふだんの読みを先に、ほかは「（参考）」。「まだ確かめていない」は出さない
    open_app(page, base_url)
    fill(page, "王", "沐")
    assert page.input_value("#kana-jp") == "オウ　モク"
    t = page.inner_text("#lane-jp")
    assert "まだ確かめていない" not in t and "赤い字" in t
    fill(page, "王", "你")
    opts = page.locator("#chars select.rd-pick").last.inner_text()
    assert "ニ" in opts and "ジ（参考）" in opts
    fill(page, "王", "甩")  # ふだんの読みなし
    assert page.input_value("#kana-jp") == "オウ　？"
    assert "ふだんの読みなし" in page.locator("#chars select.rd-pick").last.inner_text()
    assert page.inner_text("#romaji-jp") == "" and "日本でふつうに使う読みがない字" in page.inner_text("#romaji-note")
    page.fill("#kana-jp", "オウ　シュツ")
    page.dispatch_event("#kana-jp", "input")
    assert page.inner_text("#romaji-jp") == "O SHUTSU"


def test_kawari_ji(page, base_url):
    # 代わりの字（同じ字の別の形）：睿→叡、雕→彫（2026-12-17 上野先生「1A」）
    open_app(page, base_url)
    fill(page, "王", "睿")
    assert "王\u3000叡" in page.inner_text("#lane-jp") and "すべて戸籍に使える字" in page.inner_text("#lane-jp")
    t = page.inner_text("#chars")
    assert "同じ字の別の形“叡”（人名用漢字）を使えます" in t and "代わりの字" in t and "戸籍に使える（人名用漢字）" in t
    fill(page, "雕", "")
    assert "彫" in page.inner_text("#lane-jp")


def test_hiragana(page, base_url):
    # 読みは片仮名だけを書き直し、平仮名はそれを写すだけ（2026-12-17）
    open_app(page, base_url)
    fill(page, "张", "玉莲")
    assert page.inner_text("#hira-jp").strip() == page.input_value("#kana-jp").translate(
        {c: c - 0x60 for c in range(0x30A1, 0x30F7)})
    assert page.inner_text("#hira-cn").startswith("じゃん")
    page.fill("#kana-jp", "チョウ　ギョクレン")
    assert page.inner_text("#hira-jp") == "ちょう　ぎょくれん"
    assert page.eval_on_selector("#hira-jp", "e => e.tagName") == "DD"


def test_surname_seishiki_moji(page, base_url):
    # 帰化後の氏には「正しい日本文字」も使える（法務省「帰化許可申請のてびき」。2026-12-17）
    open_app(page, base_url)
    fill(page, "邓", "玉莲")
    lane = page.inner_text("#lane-jp")
    assert "名の字はすべて戸籍に使えます" in lane and "戸籍に使えない字があります" not in lane
    assert "このままでは日本のパスポートの名前になりません" not in lane
    assert "姓（氏）には「正しい日本文字」も使える" in page.inner_text("#chars")
    fill(page, "王", "垮")
    lane = page.inner_text("#lane-jp")
    assert "戸籍に使えない字があります" in lane and "名の字は、この字のままでは" in lane


def test_tsusho_henko(page, base_url):
    # 通称の変更は原則として認められない（総務省 平成25年11月15日総行外第18号。2026-12-17）
    open_app(page, base_url)
    page.click("#fold-all-open")
    t = page.inner_text("#eikyo")
    assert "いわゆる変更）は、原則として認められません" in t and "原则上不被认可" in t


def test_chars_first(page, base_url):
    # 「字ごとに確かめる」を名前全体の①②より先に出す（2026-12-17 上野先生指示）
    open_app(page, base_url)
    fill(page, "张", "玉莲")
    assert page.evaluate("document.getElementById('chars').compareDocumentPosition(document.getElementById('result')) & Node.DOCUMENT_POSITION_FOLLOWING") > 0
    assert page.inner_text("#chars").startswith("字ごとに確かめる")
    assert page.inner_text("#result").startswith("名前全体で\n整个名字")


def test_form_side_by_side_on_phone(page, base_url):
    # スマホの幅でも姓と名の欄は左右に並べる（2026-12-17 上野先生指示）
    page.set_viewport_size({"width": 390, "height": 844})
    open_app(page, base_url)
    a = page.locator("#sur").bounding_box()
    b = page.locator("#giv").bounding_box()
    assert abs(a["y"] - b["y"]) < 2 and b["x"] > a["x"] + a["width"]


def test_footer_credit_only(page, base_url):
    # 足もとはクレジットだけを見せ、出典などは開閉できる（2026-12-17 上野先生指示）
    open_app(page, base_url)
    assert page.is_visible("footer >> text=© 上野振宇")
    assert not page.is_visible("#kana-source")
    page.click("footer details.foot summary")
    assert page.is_visible("#kana-source")


def test_kana_note_list(page, base_url):
    # 片仮名の注意は箇条書き（2026-12-17 上野先生指示）
    open_app(page, base_url)
    fill(page, "欧阳", "")
    assert page.locator("#lane-cn ul.kana-note > li").count() == 5


def test_guides_download_items(page, base_url):
    # 手引きはダウンロードのアイコンつきの項目（2026-12-17 上野先生指示）
    open_app(page, base_url)
    a = page.locator(".guide-list a.dl")
    assert a.count() == 3
    for k in range(3):
        assert a.nth(k).get_attribute("download") is not None
        assert a.nth(k).locator("svg.dl-ic").count() == 1


def test_jitenon_link(page, base_url):
    # 日本の字に漢字辞典オンラインへのリンク（字の符号で「と一致する」検索。2026-12-17）
    open_app(page, base_url)
    fill(page, "张", "玉莲")
    hrefs = page.eval_on_selector_all("#chars a.jitenon", "as => as.map(a => decodeURIComponent(a.href))")
    assert "https://kanji.jitenon.jp/cat/search?getdata=5F35&search=match&how=漢字" in hrefs   # 張
    assert "https://kanji.jitenon.jp/cat/search?getdata=7389&search=match&how=漢字" in hrefs   # 玉
    assert "https://kanji.jitenon.jp/cat/search?getdata=84EE&search=match&how=漢字" in hrefs   # 蓮


def test_print_modes(page, base_url):
    """印刷：ふつうは画面のすべて、ボタンで結果だけ・選んだ部分・名前カード（2026-12-21）"""
    open_app(page, base_url)
    fill(page, "张", "玉莲")
    page.evaluate("window.print=()=>{}")

    def as_print(check):
        page.emulate_media(media="print"); check(); page.emulate_media(media="screen")
        page.evaluate("document.body.classList.remove('print-result','print-sel','print-card')")

    as_print(lambda: page.is_visible("header") or (_ for _ in ()).throw(AssertionError("全体")))
    page.click("#print-result")
    as_print(lambda: None if (page.is_visible("#result") and not page.is_visible("header")) else (_ for _ in ()).throw(AssertionError("結果")))
    page.evaluate("""()=>{const r=document.createRange();r.selectNodeContents(document.querySelector('#chars'));
      const s=getSelection();s.removeAllRanges();s.addRange(r)}""")
    page.click("#print-sel")
    assert "张" in page.inner_text("#psel")
    as_print(lambda: None if (page.is_visible("#psel") and not page.is_visible("#result")) else (_ for _ in ()).throw(AssertionError("選択")))
    page.click("#print-card")
    as_print(lambda: None if (page.is_visible("#card") and not page.is_visible("#result")) else (_ for _ in ()).throw(AssertionError("カード")))
