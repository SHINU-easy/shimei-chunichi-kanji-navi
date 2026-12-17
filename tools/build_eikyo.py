"""「書き方の選び方で、日本の生活で何が変わるか」の説明（index.html の #eikyo）を、説明の案の Markdown から作り直す。
使い方：python3 tools/build_eikyo.py <説明のMarkdown>
  Markdown は上野先生の Obsidian「02_Projects/氏名の中日漢字ナビ/名前の書き方と日本の生活_説明_案_*.md」。
  「## 番号. 日本語｜中文」の見出しと「| 番号 | 日本語 | 中文 |」の表、「## 出典」の「- 名前 URL」を読む。
  【助言】【建议】は「助言｜建议」、【予想】【预计】は「予想｜预计」、【作者】は「作者の考え｜作者的看法」の印にする。
  「| 観点 | … |」の表（各欄は「日本語 // 中文」）は比較の表にする（2026-12-16）。
  各セクション（h3 と出典）は <details class="fold"> にして、最初は閉じておく（2026-12-16 上野先生の指示）。"""
import html, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLS = {'0': '', '1': '', '2': 'jp', '3': 'mix', '4': 'mix', '5': 'id', '6': '', '7': 'own', '8': ''}


def cell(c, tag='td'):
    ja, _, zh = c.partition(' // ')
    z = f'<span class="zh" lang="zh-CN">{html.escape(zh.strip())}</span>' if zh.strip() else ''
    return f'<{tag}>{html.escape(ja.strip())}{z}</{tag}>'


def cmp_table(body):
    rows = [[c.strip() for c in r.strip().strip('|').split(' | ')] for r in body.splitlines() if r.startswith('| ') and not r.startswith('|---')]
    head, rest = rows[0], rows[1:]
    zh_head = {'観点': '方面', '② 中国語のまま': '② 保留中文写法', '① 日本の漢字と日本語の読み': '① 改用日本汉字和日语读音', '混ぜた読み': '混合读法'}
    th = ''.join(cell(f'{h} // {zh_head.get(h, "")}', 'th') for h in head)
    trs = ''.join('<tr>' + cell(r[0], 'th') + ''.join(cell(c) for c in r[1:]) + '</tr>' for r in rest)
    return f'<div class="cmp-wrap"><table class="cmp"><thead><tr>{th}</tr></thead><tbody>{trs}</tbody></table></div>'


def build(md):
    out = ['<!-- @eikyo-start（tools/build_eikyo.py が作る。手で直さない） -->',
           '<section id="eikyo" aria-labelledby="eikyo-h">',
           '<h2 id="eikyo-h">書き方の選び方で、日本の生活で何が変わるか｜<span lang="zh-CN">选择不同写法，对在日本的生活有什么影响</span></h2>',
           '<p class="hint" style="color:var(--sub)">2026年12月の制度にもとづく説明です。手続きの前に、窓口で確かめてください。'
           '<span class="zh" lang="zh-CN">以下是根据2026年12月的制度所作的说明。办理手续前，请向窗口确认。</span></p>',
           '<p class="fold-ctl"><button type="button" id="fold-all-open">すべて開く｜<span lang="zh-CN">全部展开</span></button>'
           '<button type="button" id="fold-all-close">すべて閉じる｜<span lang="zh-CN">全部收起</span></button>'
           '<span class="hint">見出しを押すと開きます。<span class="zh" lang="zh-CN">点击标题即可展开。</span></span></p>']
    n_items = 0
    for sec in re.split(r'\n## ', md)[1:]:
        head, body = sec.split('\n', 1)
        m = re.match(r'(\d)\. (.+?)｜(.+)$', head)
        if not m:
            continue
        n, ja_h, zh_h = m.groups()
        out.append(f'<details class="fold"><summary><h3 class="{CLS.get(n, "")}">{html.escape(ja_h)}｜<span lang="zh-CN">{html.escape(zh_h)}</span></h3></summary>')
        if re.search(r'^\| 観点 \|', body, flags=re.M):
            out.append(cmp_table(body))
            out.append('</details>')
            continue
        out.append('<ul>')
        for no, ja, zh in re.findall(r'^\| (\d-\d) \| (.+?) \| (.+?) \|', body, flags=re.M):
            kind = 'adv' if '【助言】' in ja else ('pred' if '【予想】' in ja else ('own' if '【作者】' in ja else ''))
            ja = ja.replace('【助言】', '').replace('【予想】', '').replace('【作者】', '')
            zh = zh.replace('【建议】', '').replace('【预计】', '').replace('【作者】', '')
            out.append(f'<li{f" class={chr(34)}{kind}{chr(34)}" if kind else ""}><b class="no">{no}</b>{html.escape(ja)}'
                       f'<span class="zh" lang="zh-CN">{html.escape(zh)}</span></li>')
            n_items += 1
        out.append('</ul>')
        out.append('</details>')
    src = md.split('## 出典')[1].split('\n## ')[0]
    srcs = re.findall(r'^- (.+?)\s*(https?://\S+)$', src, flags=re.M)
    out.append('<details class="fold"><summary><h3 class="src-h">出典｜<span lang="zh-CN">资料来源</span></h3></summary>'
               '<p class="src">2026-12-16 確認：' +
               '、'.join(f'<a href="{html.escape(u)}" target="_blank" rel="noopener">{html.escape(t)}</a>' for t, u in srcs) + '</p></details>')
    out += ['</section>', '<!-- @eikyo-end -->']
    return '\n'.join(out), n_items, len(srcs)


if __name__ == '__main__':
    md = open(sys.argv[1], encoding='utf-8').read()
    block, n, k = build(md)
    p = os.path.join(ROOT, 'index.html')
    s = open(p, encoding='utf-8').read()
    if '<!-- @eikyo-start' in s:
        s2, c = re.subn(r'<!-- @eikyo-start.*?<!-- @eikyo-end -->', lambda m: block, s, flags=re.S)
    else:
        s2, c = re.subn(r'<section id="eikyo".*?</section>', lambda m: block, s, flags=re.S)
    assert c == 1, c
    open(p, 'w', encoding='utf-8').write(s2)
    print(n, 'items', k, 'sources')
