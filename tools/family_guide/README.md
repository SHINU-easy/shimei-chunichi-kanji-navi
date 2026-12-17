# 児童・生徒と保護者向けの手引き（PDF）の作り方｜学生和家长用指南（PDF）的生成方法

簡体字版と繁体字版の PDF を、中国語の部分は中国の字形（Noto Sans CJK SC／TC）、日本語の部分は日本の字形（Noto Sans CJK JP）で作ります。\
简体字版和繁体字版的 PDF，中文部分用中国字形（Noto Sans CJK SC／TC），日语部分用日本字形（Noto Sans CJK JP）。

1. 手引きの Doc を Word（.docx）で書き出し、HTML にする：`pandoc fam.docx -t html5 --wrap=none --extract-media=media -o fam_raw.html`
2. 図（4枚）は `widgets.jsx`（Doc の図と同じもの）から作る：`npm i esbuild && node render_widgets.mjs`（`w1.svg`〜`w4.svg` ができる）
3. PDF を作る：`pip install opencc-python-reimplemented beautifulsoup4 playwright` のあと `python3 build.py && python3 print_pdf.py family_sc family_tc`
4. `out/family_sc.pdf`・`out/family_tc.pdf` を `docs/` の2つの PDF と差し替える。

画面の写真は `python3 shots.py` で撮ります（簡体字表示と繁体字表示。出力先は shots.py の OUT）。保護者向けの Doc に簡体字の写真を、`media_tw/` に繁体字の写真（form＝入力欄、char＝字ごとに確かめる、lanes＝名前全体で、eikyo＝説明、card＝名前カード、qr_app＝アプリのQRコード〔?zh=tw 付き〕）を入れます。build.py は写真を alt の書き出しで見分けるので、Doc の写真の並びが変わってもそのまま作れます（2026-12-17）。\
画面截图用 `python3 shots.py` 拍摄。

繁体字版の画面の見本とアプリの QR コードは `media_tw/`（アプリを `?zh=tw` で開いて撮ったもの）を使い、アプリへのリンクに `?zh=tw` を付けます。\
繁体字版用 `media_tw/` 中繁体显示的截图和带 `?zh=tw` 的二维码。

繁体字版は OpenCC（s2twp）で中国語の部分だけを変換し、例の名前（张玉莲など）、簡体字の例（“张”“刘”“丽”）、簡体字の論文名はそのまま残します。変換のあと「應用→應用程式」「二維碼→QR碼」「繼承語→傳承語」「專案→項目」「檔案→文件」に直します（`build.py` の `KEEP`・`AFTER`）。\
繁体字版用 OpenCC（s2twp）只转换中文部分；示例名字、简体字的例子、简体字的论文题目保持原样。
