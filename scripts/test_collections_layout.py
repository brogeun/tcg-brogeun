"""Run with Python Playwright and Chromium, or pass --webkit. No external requests."""
import argparse
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'http://127.0.0.1'


def local_file(route):
    url = urlsplit(route.request.url)
    name = unquote(url.path).lstrip('/') or 'index.html'
    path = (ROOT / name).resolve()
    if (url.netloc != '127.0.0.1' or route.request.method != 'GET' or
            not name.startswith(('index.html', 'assets/', 'data/', 'images/')) or
            not path.is_relative_to(ROOT) or not path.is_file()):
        return route.abort()
    route.fulfill(path=path)


def check_directory(page, tab):
    page.locator(f'[data-tcc-tab="{tab}"]').click()
    tiles = page.locator('.tcc-entity')
    tiles.first.wait_for()
    count = tiles.count()
    tiles.evaluate_all("""els => Promise.all(els.map(async tile => {
        const img = tile.querySelector('img');
        img.loading = 'eager';
        await img.decode();
    }))""")
    for width in (320, 360, 375, 390, 430, 700, 701, 768, 1366):
        page.set_viewport_size({'width': width, 'height': 844})
        failures = tiles.evaluate_all("""tiles => {
            const failures = [], rows = new Map();
            for (const tile of tiles) {
                const rect = sel => tile.querySelector(sel).getBoundingClientRect();
                const box = tile.getBoundingClientRect(), art = rect('.tcc-cover > :last-child');
                const label = rect('.tcc-cover-label'), name = rect('.tcc-entity-copy strong');
                const row = rows.get(box.top) || {art, name};
                rows.set(box.top, row);
                if (label.bottom > art.top || art.bottom > name.top || !art.height ||
                    Math.abs(art.top - row.art.top) > 1 || Math.abs(name.top - row.name.top) > 1 ||
                    tile.scrollWidth > tile.clientWidth + 1 || tile.scrollHeight > tile.clientHeight + 1)
                    failures.push(tile.dataset.tccEntity);
            }
            return failures;
        }""")
        assert not failures, (tab, width, failures)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (tab, width)
        if width <= 700:
            top = page.locator('#cardInfoScrollTop')
            assert top.evaluate("e => getComputedStyle(e).position !== 'fixed'"), (tab, width)
    print(f'{tab}: {count} covers and captions fit at all 9 viewport widths')


def check_search(page):
    page.set_viewport_size({'width': 320, 'height': 700})
    page.locator('[data-tcc-tab="artists"]').tap()
    page.evaluate('window.scrollTo(0, document.documentElement.scrollHeight)')
    page.locator('#cardInfoScrollTop').tap()
    page.wait_for_function('window.scrollY === 0')
    query = page.locator('#tccEntityQuery')
    assert query.evaluate("""input => {
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.font = getComputedStyle(input, '::placeholder').font;
        const style = getComputedStyle(input);
        return ctx.measureText(input.placeholder).width <= input.clientWidth
            - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    }""")
    for term in ('신지 칸다', 'Peach Momoko', 'Shinji Higuchi'):
        query.fill(term)
        rows = page.locator('.tcc-entity-row')
        rows.first.wait_for()
        assert rows.evaluate_all('els => els.every(e => e.scrollWidth <= e.clientWidth + 1)'), term
        name = rows.first.locator('strong').inner_text()
        rows.first.tap()
        page.locator('.tcc-card').first.wait_for()
        assert page.locator('.tcc-detail-copy h3').inner_text() == name
        assert page.locator('.tcc-detail-head').evaluate('e => e.scrollWidth <= e.clientWidth + 1')
        page.locator('.tcc-back').tap()
        assert query.input_value() == term
        page.locator('[data-tcc-action="clear-query"]').tap()
        assert not query.input_value()
    print('Artist search, detail, back and clear passed at 320px')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--webkit', action='store_true')
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = (pw.webkit if args.webkit else pw.chromium).launch()
        page = browser.new_page(is_mobile=True, has_touch=True, service_workers='block')
        page.set_default_timeout(10000)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.route('**/*', local_file)
        page.goto(ORIGIN + '/?collection=artists#cardinfo', wait_until='domcontentloaded')
        page.locator('.tcc-entity').first.wait_for()
        check_directory(page, 'artists')
        check_directory(page, 'characters')
        check_search(page)
        browser.close()
        assert not errors, errors


if __name__ == '__main__':
    main()
