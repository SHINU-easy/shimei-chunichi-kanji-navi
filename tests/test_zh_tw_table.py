import os, re, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def table():
    s = open(os.path.join(ROOT, "js", "zh_tw.js"), encoding="utf-8").read()
    return json.loads(s[s.index("{"):s.rindex("}") + 1])


def test_basic():
    t = table()
    assert t["开发本应用的原因"] == "開發本應用程式的原因"


def test_protected():
    t = table()
    vals = "".join(t.values())
    assert "應用程式程式" not in vals
    for k, v in t.items():
        if "窗口" in k:
            assert "窗口" in v and "視窗" not in v, (k, v)
        for q in re.findall(r"“[^”]{1,2}”", k):
            assert q in v, (k, v)
        assert len(re.sub("[^\u3400-\u9fff]", "", k)) >= 2, k
    k = next(k for k in t if "不要写成" in k and "余" in k)
    assert "“余”" in t[k]
    k = next(k for k in t if "重编国语辞典修订本" in k)
    assert "《重編國語辭典修訂本》" in t[k] and "台灣" in t[k]


def test_no_japanese():
    for k in table():
        assert not re.search(r"[\u3041-\u3096\u30a1-\u30fa\u30fc]", k), k
