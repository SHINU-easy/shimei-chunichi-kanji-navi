"""Obsidian の表を直したあとの手順を1回で行う（2026-12-16 上野先生選択「2」）。

使い方：
    python3 tools/update_data.py --src <日中漢字データのフォルダー> [--kana <片仮名表.tsv>] [--eikyo <説明の Markdown>] [--push]

行うこと（どこかで失敗したら止まり、コミットしない）：
 1. <src>/スクリプト/build_namae_json.py で chars.json・kana.json を作る（入力：<src>/元データ/nichuu-kanji.xlsx と fuxing.tsv など）
 2. できた2つを data/ に写す
 3. --eikyo があれば tools/build_eikyo.py で画面の説明（index.html の @eikyo の部分）を作り直す
 4. tools/build_single.py で1ファイル版を作り直す
 5. node --test と python3 -m pytest tests を流す
 6. 変わったファイルを表示し、作者「上野振宇」・共同作者 Claude でコミットする（変わっていなければ何もしない）
 7. --push があれば GitHub に送る
"""
import argparse, os, shutil, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUTHOR = ["-c", "user.name=上野振宇", "-c", "user.email=222090213+SHINU-easy@users.noreply.github.com"]
TRAILER = "Co-authored-by: Claude <noreply@anthropic.com>"
DEFAULT_KANA = "/home/claude/chugokugo-nihongo-reference-data/kanji/pinyin-katakana/heibonsha-media-alpha.tsv"


def run(cmd, **kw):
    print("$", " ".join(cmd), flush=True)
    return subprocess.run(cmd, cwd=ROOT, check=True, **kw)


def main(argv=None):
    ap = argparse.ArgumentParser(description="日中漢字データからアプリのデータを作り直し、テストしてコミットする")
    ap.add_argument("--src", required=True, help="日中漢字データのフォルダー（元データ/ と スクリプト/ がある所）")
    ap.add_argument("--kana", default=DEFAULT_KANA, help="平凡社（α）の片仮名表（参照データベースの tsv）")
    ap.add_argument("--eikyo", help="「名前の書き方と日本の生活」の説明の Markdown（直したときだけ）")
    ap.add_argument("--message", default="日中漢字データからデータを作り直す", help="コミットの1行目")
    ap.add_argument("--push", action="store_true", help="コミットしたあと GitHub に送る")
    ap.add_argument("--skip-tests", action="store_true", help=argparse.SUPPRESS)  # このスクリプト自身のテスト用
    a = ap.parse_args(argv)

    script = os.path.join(a.src, "スクリプト", "build_namae_json.py")
    xlsx = os.path.join(a.src, "元データ", "nichuu-kanji.xlsx")
    for p in (script, a.kana):
        if not os.path.exists(p):
            sys.exit(f"見つかりません：{p}")

    with tempfile.TemporaryDirectory() as out:
        run([sys.executable, "-c", "import sys; sys.path.insert(0, sys.argv[1]); import build_namae_json as b; "
             "print(b.build(sys.argv[2], sys.argv[3], sys.argv[4]))",
             os.path.dirname(script), xlsx, a.kana, out])
        for f in ("chars.json", "kana.json"):
            shutil.copyfile(os.path.join(out, f), os.path.join(ROOT, "data", f))
    if a.eikyo:
        run([sys.executable, "tools/build_eikyo.py", a.eikyo])
    run([sys.executable, "tools/build_single.py"])
    if not a.skip_tests:
        run(["node", "--test"])
        run([sys.executable, "-m", "pytest", "tests", "-q"])

    run(["git", "add", "-A"])
    if subprocess.run(["git", "diff", "--cached", "--quiet"], cwd=ROOT).returncode == 0:
        print("変更なし：コミットしません")
        return 0
    run(["git", "diff", "--cached", "--stat"])
    run(["git", *AUTHOR, "commit", "-q", "-m", f"{a.message}\n\n{TRAILER}"])
    if a.push:
        run(["git", "-c", "push.negotiate=true", "push", "origin", "HEAD:main"])
    print("できました")
    return 0


if __name__ == "__main__":
    sys.exit(main())
