"""Build the family guide PDFs (simplified / traditional) from the Docs export.

Input : fam_raw.html (pandoc of the Docs docx export), media/, w1-w4.svg
Output: out/family_sc.html, out/family_tc.html (then print.py makes the PDFs)
"""
import re, sys, copy, pathlib
from bs4 import BeautifulSoup, NavigableString, Tag
from opencc import OpenCC

HERE = pathlib.Path(__file__).parent
HIRA = re.compile(r'[ぁ-ゟ]')
QUOTE = re.compile('“[^”]*”')


def has_ja(t):
    """ひらがながあれば日本語。中国語の文の中で“しんう”のように引いた日本語は数えない（2026-12-16）"""
    return bool(HIRA.search(QUOTE.sub('', t)))

# 図と写真は、ファイル名（Doc の並びで変わる）ではなく alt の書き出しで見分ける（2026-12-17）
WIDGETS = {'两种写法': 'w1.svg', '不能注假名': 'w2.svg', '对方的负担': 'w3.svg', '说出自己的名字': 'w4.svg'}
SHOTS = {'输入姓和名': 'form.png', '逐字确认': 'char.png', '①改用日本汉字': 'lanes.png', '选择不同写法': 'eikyo.png',
         '姓名卡': 'card.png', '应用的二维码': 'qr_app.png'}   # 繁體字版の写真とQRコード（media_tw/ のファイル名）
def role(alt, table):
    return next((v for k, v in table.items() if alt.startswith(k)), None)

# --- traditional conversion -------------------------------------------------
cc = OpenCC('s2twp')
KEEP = ['漢字辞典オンライン', '张玉莲', '刘晓燕', '“张”', '“刘”', '“丽”', '窗口',
        '高晓芬（2025）「家庭语言政策之情感定位与社会投资研究——以五组欧洲汉语继承语学习者家庭为例」']
AFTER = [('應用程式程式', '應用程式'), ('專案', '項目'), ('檔案', '文件'), ('二維碼', 'QR碼'), ('繼承語', '傳承語')]

def to_tc(s):
    keep = {}
    for i, k in enumerate(sorted(KEEP, key=len, reverse=True)):
        if k in s:
            tok = f'{i}'
            keep[tok] = k
            s = s.replace(k, tok)
    s = cc.convert(s)
    s = re.sub(r'應用(?!程式)', '應用程式', s)
    for a, b in AFTER:
        s = s.replace(a, b)
    for tok, k in keep.items():
        s = s.replace(tok, k)
    return s

# --- language tagging -------------------------------------------------------
BOOK = re.compile(r'(『(?:[^『』]|『[^』]*』)*』[^｜（]*(?:（[^）]*(?:編|著|監修|編著)）)?)')

def segments(text, line_ja):
    """Split one text node into (lang, text) pieces; 日本の書名『…』（…著）は日本語のまま（2026-12-17）."""
    out = []
    for lang, piece in _segments(text, line_ja):
        if lang == 'zh' and '『' in piece:
            for i, part in enumerate(BOOK.split(piece)):
                if part:
                    out.append(('ja' if i % 2 else 'zh', part))
        else:
            out.append((lang, piece))
    return out

def _segments(text, line_ja):
    if '｜' not in text:
        return [('ja' if (has_ja(text) or line_ja) else 'zh', text)]
    parts = text.split('｜')
    out = [('ja' if has_ja(parts[0]) else 'zh', parts[0])]
    for p in parts[1:]:
        out.append(('ja', '｜' + p))
    return out

def lines_of(block):
    """Group the descendant text nodes of a block into lines split at <br>."""
    lines, cur = [], []
    for node in block.descendants:
        if isinstance(node, Tag) and node.name == 'br':
            lines.append(cur); cur = []
        elif isinstance(node, NavigableString) and node.parent.name not in ('svg', 'text', 'tspan', 'style'):
            cur.append(node)
    lines.append(cur)
    return lines

def tag_block(soup, block, tc):
    lines = lines_of(block)
    for li, line in enumerate(lines):
        full = ''.join(str(n) for n in line)
        # a line is Japanese when it has hiragana outside of a "zh｜ja" pair,
        # or when it is the 2nd line of a "中文<br>日本語" block（かなのない日本語の行。2026-12-17）
        line_ja = has_ja(re.sub(r'｜[^）)]*', '', full)) or full.lstrip().startswith('『') or (  # 日本の書名で始まる欄（書名にリンクあり。2026-12-17）
            len(lines) == 2 and li == 1 and '｜' not in full and not has_ja(''.join(str(n) for n in lines[0])))
        for node in line:
            text = str(node)
            if not text.strip():
                continue
            in_link = node.find_parent('a') is not None and re.fullmatch(r'[\x20-\x7e]+', text.strip())
            if in_link:
                continue
            frag = []
            for lang, piece in segments(text, line_ja):
                if lang == 'zh':
                    frag.append(NavigableString(to_tc(piece) if tc else piece))
                else:
                    sp = soup.new_tag('span', lang='ja'); sp.string = piece; frag.append(sp)
            node.replace_with(*frag)

def tag_svg(svg_text, tc):
    """Language-tag (and convert) the <text> elements of a widget SVG."""
    s = BeautifulSoup(svg_text, 'html.parser')
    for t in s.find_all('text'):
        text = t.get_text()
        t.clear()
        line_ja = has_ja(text) and '｜' not in text
        for lang, piece in segments(text, line_ja):
            ts = s.new_tag('tspan')
            if lang == 'ja':
                ts['font-family'] = "'Noto Sans CJK JP'"
            else:
                piece = to_tc(piece) if tc else piece
            ts.string = piece
            t.append(ts)
    return str(s)

# --- page -------------------------------------------------------------------
CSS = """
@page { size: A4; margin: 18mm 17mm 20mm 17mm; }
html { font-family: '%(zh)s', 'Noto Sans CJK JP', sans-serif; font-size: 10.5pt; line-height: 1.65; color: #1f2328; }
:lang(ja) { font-family: 'Noto Sans CJK JP', sans-serif; }
body { margin: 0; }
h1 { font-size: 18pt; line-height: 1.35; margin: 0 0 6pt; }
h2 { font-size: 14pt; margin: 20pt 0 6pt; padding-bottom: 3pt; border-bottom: 1.5px solid #2f6db5; break-after: avoid; }
h3 { font-size: 12pt; margin: 14pt 0 4pt; break-after: avoid; }
p { margin: 0 0 7pt; }
.byline { color: #59606a; margin-bottom: 10pt; }
.note { border-left: 3px solid #c98500; background: #fff8e8; padding: 6pt 9pt; }
nav.toc { border: 1px solid #d5d9de; border-radius: 6px; padding: 8pt 12pt; margin: 6pt 0 14pt; }
nav.toc p.toc-title { font-weight: 700; margin-bottom: 4pt; }
nav.toc ol { margin: 0; padding-left: 1.6em; }
nav.toc li { margin: 1pt 0; }
nav.toc ul { list-style: none; padding-left: 1em; margin: 0; }
nav.toc a { color: inherit; text-decoration: none; }
a { color: #2f6db5; word-break: break-all; }
ul, ol { padding-left: 1.4em; margin: 0 0 8pt; }
li { margin-bottom: 5pt; }
li > p { margin: 0; }
img { max-width: 100%%; height: auto; display: block; margin: 4pt auto; border: 1px solid #e3e6ea; }
img.qr { width: 30mm; border: none; margin: 2pt 0 8pt; }
img.card { width: 62%%; margin-left: 0; }
figure.widget { margin: 6pt 0 10pt; break-inside: avoid; }
figure.widget svg { width: 100%%; height: auto; display: block; }
p.caption, figure figcaption { font-size: 9pt; color: #59606a; text-align: center; margin-top: 2pt; }
table { border-collapse: collapse; width: 100%%; margin: 4pt 0 10pt; font-size: 9.5pt; }
th, td { border: 1px solid #b8bec6; padding: 4pt 6pt; vertical-align: top; }
th { background: #f2f4f6; text-align: left; }
table.fill td { height: 2.1em; }
table.fill td:first-child { width: 45%%; }
.shot { break-inside: avoid; }
h2#kid, h2#appx { break-before: page; }
table.src td:nth-child(1){width:34%%} table.src td:nth-child(2){width:30%%} table.src td:nth-child(3){width:36%%}
"""

def build(tc):
    soup = BeautifulSoup((HERE / 'fam_raw.html').read_text(encoding='utf-8'), 'html.parser')
    zh_font = 'Noto Sans CJK TC' if tc else 'Noto Sans CJK SC'

    # byline and old TOC paragraphs
    h1 = soup.find('h1')
    p = h1.find_next_sibling('p')                      # "Dec 16, 2026 · @…"
    p.clear(); p['class'] = 'byline'
    p.append("2026年12月17日　上野振宇（Shin'u UENO）")  # 2026-12-17 今のアプリに合わせて改訂
    toc_title = p.find_next_sibling('p')               # 目录｜目次
    nxt = toc_title.find_next_sibling()
    while nxt is not None and nxt.name == 'p' and nxt.find('a', href=re.compile('^#')) and len(nxt.get_text()) == len(nxt.find('a').get_text()):
        n2 = nxt.find_next_sibling(); nxt.decompose(); nxt = n2
    nav = soup.new_tag('nav', attrs={'class': 'toc'})
    tp = soup.new_tag('p', attrs={'class': 'toc-title'}); tp.string = '目錄｜目次' if tc else '目录｜目次'   # 繁體字版は「目錄」（2026-12-16）
    nav.append(tp)
    ol = soup.new_tag('ol'); nav.append(ol)
    for i, h in enumerate(soup.find_all(['h2', 'h3'])):
        hid = f's{i}'
        if h.get_text().startswith('给孩子的一页'):
            hid = 'kid'
        if h.get_text().startswith('附录'):
            hid = 'appx'
        h['id'] = hid
        li = soup.new_tag('li')
        a = soup.new_tag('a', href='#' + hid); a.string = h.get_text(); li.append(a)
        if h.name == 'h3':
            last = ol.find_all('li', recursive=False)[-1]
            sub = last.find('ul') or soup.new_tag('ul')
            sub.append(li); last.append(sub)
        else:
            ol.append(li)
    toc_title.replace_with(nav)

    if tc:
        note = soup.new_tag('p', attrs={'class': 'note'})
        note.append('本繁體字版由簡體字版轉換而成。應用程式的畫面按「繁體」或在網址後加上 ?zh=tw，就會以繁體字顯示（本指南的QR碼和連結已加上）。')
        note.append(soup.new_tag('br'))
        note.append('この繁体字版は、簡体字版から変換したものです。アプリの画面は「繁體」を押すか、アドレスに ?zh=tw を付けると繁体字になります（この手引きのQRコードとリンクは付けてあります）。')
        p.insert_after(note)

    # images: widgets -> inline SVG, captions, QR codes
    for img in soup.find_all('img'):
        alt = img.get('alt', '').strip()
        img.attrs.pop('style', None)
        holder = img.parent
        w = role(alt, WIDGETS)
        if w:
            svg = tag_svg((HERE / w).read_text(encoding='utf-8'), tc)
            fig = soup.new_tag('figure', attrs={'class': 'widget'})
            fig.append(BeautifulSoup(svg, 'html.parser'))
            cap = holder.find_next_sibling('p')
            if cap is not None and cap.get_text().strip() == img.get('alt', '').strip():
                fc = soup.new_tag('figcaption'); fc.string = cap.get_text().strip(); fig.append(fc); cap.decompose()
            holder.replace_with(fig)
        else:
            src = HERE / img['src']
            shot = role(alt, SHOTS)
            if tc and shot and (HERE / 'media_tw' / shot).exists():   # 繁體字版は、繁體で表示した画面の見本とQRコード
                src = HERE / 'media_tw' / shot
            img['src'] = str(src.resolve())
            if '二维码' in alt:
                img['class'] = 'qr'
                prev = holder.find_previous_sibling()
                if prev is not None and prev.name == 'p' and not prev.find('img'):   # 説明の文とQRコードを同じページに（2026-12-17）
                    box = soup.new_tag('div', attrs={'style': 'break-inside:avoid'})
                    prev.insert_before(box); box.append(prev.extract()); box.append(holder.extract())
            elif shot == 'card.png':   # 名前カードは実物に近い大きさで
                img['class'] = 'card'
                holder['class'] = 'shot'
            else:
                holder['class'] = 'shot'

    if tc:   # 繁體字版のアプリへのリンクは ?zh=tw 付き
        app = 'https://shinu-easy.github.io/shimei-chunichi-kanji-navi/'
        for a in soup.find_all('a', href=app):
            a['href'] = app + '?zh=tw'
            if a.string == app:
                a.string = app + '?zh=tw'

    # fill-in table (the one with an empty second column)
    for t in soup.find_all('table'):
        cells = [td.get_text().strip() for td in t.select('tbody td:nth-of-type(2)')]
        if cells and all(c == '' for c in cells):
            t['class'] = 'fill'
        elif t.find('th', string=re.compile('URL')):
            t['class'] = 'src'
        t.attrs.pop('style', None)
        for col in t.find_all(['colgroup']):
            col.decompose()

    # language tags and (for tc) conversion
    for block in soup.find_all(['h1', 'h2', 'h3', 'p', 'th', 'td', 'figcaption', 'li']):
        if block.find(['p', 'figure', 'nav']):           # only innermost blocks
            continue
        if block.find_parent('nav') or block.name == 'p' and 'byline' in block.get('class', []):
            continue
        tag_block(soup, block, tc)
    for a in nav.find_all('a'):                          # TOC entries
        tag_block(soup, a, tc)

    lang = 'zh-Hant' if tc else 'zh-Hans'
    title = h1.get_text()
    html = (f'<!DOCTYPE html><html lang="{lang}"><head><meta charset="utf-8"><title>{title}</title>'
            f'<style>{CSS % {"zh": zh_font}}</style></head><body>{soup}</body></html>')
    out = HERE / 'out'; out.mkdir(exist_ok=True)
    (out / ('family_tc.html' if tc else 'family_sc.html')).write_text(html, encoding='utf-8')

if __name__ == '__main__':
    build(False); build(True); print('built')
