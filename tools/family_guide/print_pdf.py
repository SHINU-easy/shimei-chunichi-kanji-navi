import sys, pathlib
from playwright.sync_api import sync_playwright
HERE = pathlib.Path(__file__).parent
FOOT = '<div style="width:100%;font-size:8pt;color:#777;text-align:center;font-family:sans-serif"><span class="pageNumber"></span> / <span class="totalPages"></span></div>'
with sync_playwright() as p:
    b = p.chromium.launch()
    for name in sys.argv[1:]:
        pg = b.new_page()
        pg.goto((HERE / 'out' / f'{name}.html').resolve().as_uri())
        pg.wait_for_load_state('networkidle')
        pg.pdf(path=str(HERE / 'out' / f'{name}.pdf'), format='A4', print_background=True,
               display_header_footer=True, header_template='<div></div>', footer_template=FOOT,
               margin={'top': '18mm', 'bottom': '20mm', 'left': '17mm', 'right': '17mm'}, prefer_css_page_size=False)
    b.close()
print('printed')
