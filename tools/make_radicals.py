"""Unicode の EquivalentUnifiedIdeograph（tools/src/EquivalentUnifiedIdeograph-18.0.0.txt）から、
部首の記号（康熙部首・CJK部首補助）→統合漢字 の対応を js/namae.js の @radicals の部分に書き込む。
使い方：python3 tools/make_radicals.py"""
import os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(ROOT, 'tools', 'src', 'EquivalentUnifiedIdeograph-18.0.0.txt'), encoding='utf-8').read()
pairs = []
for line in src.splitlines():
    m = re.match(r'^([0-9A-F]{4,6})(?:\.\.([0-9A-F]{4,6}))?\s*;\s*([0-9A-F]{4,6})', line)
    if m:
        a, b, u = int(m.group(1), 16), int(m.group(2) or m.group(1), 16), chr(int(m.group(3), 16))
        pairs += [(chr(c), u) for c in range(a, b + 1)]
body = ''.join(k + v for k, v in pairs)
p = os.path.join(ROOT, 'js', 'namae.js')
s = open(p, encoding='utf-8').read()
block = (f"// @radicals-start（tools/make_radicals.py が作る。Unicode EquivalentUnifiedIdeograph 18.0、{len(pairs)}字）\n"
         f"const RADICALS = new Map(Array.from('{body}').reduce((a, c, i, arr) => (i % 2 ? a : a.concat([[c, arr[i + 1]]])), []));\n"
         "// @radicals-end")
s2, n = re.subn(r'// @radicals-start.*?// @radicals-end', block, s, flags=re.S)
assert n == 1
open(p, 'w', encoding='utf-8').write(s2)
print(len(pairs), 'pairs')
