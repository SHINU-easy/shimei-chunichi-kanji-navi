"""「書き方の選び方で、日本の生活で何が変わるか」の説明（index.html の #eikyo）を、説明の案の Markdown から作り直す。
使い方：python3 tools/build_eikyo.py <説明のMarkdown>
  Markdown は上野先生の Obsidian「02_Projects/氏名の中日漢字ナビ/名前の書き方と日本の生活_説明_案_*.md」。
  「## 番号. 日本語｜中文」の見出しと「| 番号 | 日本語 | 中文 |」の表、「## 出典」の「- 名前 URL」を読む。
  【助言】【建议】は「助言｜建议」、【予想】【预计】は「予想｜预计」の印にする。"""
import html, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CLS = {'0': '', '1': '', '2': 'jp', '3': 'mix', '4': 'mix', '5': 'id', '6': ''}


def build(md):
    out = ['<!-- @eikyo-start（tools/build_eikyo.py が作る。手で直さない） -->',
           '<section id="eikyo" aria-labelledby="eikyo-h">',
           '<h2 id="eikyo-h">書き方の選び方で、日本の生活で何が変わるか｜<span lang="zh-CN">选择不同写法，对在日本的生活有什么影响</span></h2>',
           '<p class="hint" style="color:var(--sub)">2026年12月の制度にもとづく説明です。手続きの前に、窓口で確かめてください。'
           '<span class="zh" lang="zh-CN">以下是根据2026年12月的制度所作的说明。办理手续前，请向窗口确认。</span></p>']
    n_items = 0
    for sec in re.split(r'\n## ', md)[1:]:
        head, body = sec.split('\n', 1)
        m = re.match(r'(\d)\. (.+?)｜(.+)$', head)
        if not m:
            continue
        n, ja_h, zh_h = m.groups()
        out.append(f'<h3 class="{CLS.get(n, "")}">{html.escape(ja_h)}｜<span lang="zh-CN">{html.escape(zh_h)}</span></h3><ul>')
        for no, ja, zh in re.findall(r'^\| (\d-\d) \| (.+?) \| (.+?) \|', body, flags=re.M):
            kind = 'adv' if '【助言】' in ja else ('pred' if '【予想】' in ja else '')
            ja = ja.replace('【助言】', '').replace('【予想】', '')
            zh = zh.replace('【建议】', '').replace('【预计】', '')
            out.append(f'<li{f" class={chr(34)}{kind}{chr(34)}" if kind else ""}><b class="no">{no}</b>{html.escape(ja)}'
                       f'<span class="zh" lang="zh-CN">{html.escape(zh)}</span></li>')
            n_items += 1
        out.append('</ul>')
    src = md.split('## 出典')[1].split('\n## ')[0]
    srcs = re.findall(r'^- (.+?)\s*(https?://\S+)$', src, flags=re.M)
    out.append('<p class="src">出典｜<span lang="zh-CN">资料来源</span>（2026-12-16 確認）：' +
               '、'.join(f'<a href="{html.escape(u)}" target="_blank" rel="noopener">{html.escape(t)}</a>' for t, u in srcs) + '</p>')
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
