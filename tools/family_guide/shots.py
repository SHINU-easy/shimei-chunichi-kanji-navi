"""手引き用の画面の写真を撮る（2026-12-17）。出力：/home/claude/work/shots/{sc,tc}/*.png"""
import subprocess, time, sys, os
from playwright.sync_api import sync_playwright
ROOT = '/home/claude/shimei-chunichi-kanji-navi'
OUT = '/home/claude/work/shots'
p = subprocess.Popen([sys.executable, '-m', 'http.server', '8790'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for tag, q in (('sc', ''), ('tc', '?zh=tw')):
            os.makedirs(f'{OUT}/{tag}', exist_ok=True)
            pg = b.new_page(viewport={'width': 1080, 'height': 1000}, device_scale_factor=2)
            pg.add_init_script('window.print = () => {};')
            pg.goto(f'http://127.0.0.1:8790/{q}'); time.sleep(1.5)
            pg.fill('#sur', '张'); pg.fill('#giv', '玉莲'); time.sleep(1)
            pg.locator('#form').screenshot(path=f'{OUT}/{tag}/form.png')
            pg.locator('#result .res-h').scroll_into_view_if_needed()
            # ①②（名前全体で）
            box = pg.evaluate("(() => { const r = document.getElementById('result'); const a = r.querySelector('.res-h').getBoundingClientRect(); const l = r.querySelector('#lane-cn').getBoundingClientRect(); const j = r.querySelector('#lane-jp').getBoundingClientRect(); return {x: r.getBoundingClientRect().left, y: a.top + scrollY, w: r.getBoundingClientRect().width, h: Math.max(l.bottom, j.bottom) - a.top}; })()")
            pg.screenshot(path=f'{OUT}/{tag}/lanes.png', full_page=True, clip={'x': box['x'], 'y': box['y'], 'width': box['w'], 'height': box['h']})
            pg.locator('#chars .char').first.screenshot(path=f'{OUT}/{tag}/char.png')
            # 書き方の選び方の説明（はじめの部分：見出しと、開いた「前提」）
            pg.locator('#eikyo details.fold').first.locator('summary').click(); time.sleep(0.3)
            e = pg.evaluate("(() => { const r = document.getElementById('eikyo').getBoundingClientRect(); const li = document.querySelector('#eikyo details.fold li').getBoundingClientRect(); return {x: r.left, y: r.top + scrollY, w: r.width, h: li.bottom - r.top + 12}; })()")
            pg.screenshot(path=f'{OUT}/{tag}/eikyo.png', full_page=True, clip={'x': e['x'], 'y': e['y'], 'width': e['w'], 'height': e['h']})
            pg.locator('#eikyo details.fold').first.locator('summary').click()
            # 先生用の欄
            pg.locator('#ime').screenshot(path=f'{OUT}/{tag}/ime_jp.png')
            pg.check('#ime-mode-id'); pg.fill('#ime-id', '2401'); pg.dispatch_event('#ime-id', 'input'); time.sleep(0.3)
            pg.locator('#ime').screenshot(path=f'{OUT}/{tag}/ime_id.png')
            pg.check('#ime-mode-jp'); time.sleep(0.2)
            # 名前カード（印刷される内容）
            pg.click('#print-card'); time.sleep(0.3)
            pg.emulate_media(media='print'); time.sleep(0.3)
            pg.locator('#card').screenshot(path=f'{OUT}/{tag}/card.png')
            pg.close()
            # スマホの幅：姓と名の入力
            m = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
            m.goto(f'http://127.0.0.1:8790/{q}'); time.sleep(1.2)
            m.fill('#sur', '张'); m.fill('#giv', '玉莲'); time.sleep(0.6)
            m.locator('#form').screenshot(path=f'{OUT}/{tag}/form_m.png')
            m.close()
        b.close()
finally:
    p.terminate()
