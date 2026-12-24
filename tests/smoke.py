"""Run with Python and Playwright Chromium. No server or external images required."""
import base64
import os
import struct
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def fixture(page, width, height):
    png = page.evaluate("""([w,h]) => {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      const gradient = ctx.createLinearGradient(0,0,w,h);
      gradient.addColorStop(0,'#102320');
      gradient.addColorStop(1,'#ec883a');
      ctx.fillStyle = gradient;
      ctx.fillRect(0,0,w,h);
      ctx.fillStyle = '#fff';
      ctx.fillRect(w/3,h/3,w/8,h/5);
      return canvas.toDataURL().split(',')[1];
    }""", [width, height])
    page.set_input_files('#file', dict(name='test.png', mimeType='image/png',
                                       buffer=base64.b64decode(png)))
    page.wait_for_function("!document.querySelector('#save').disabled")


def preview(page):
    page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))")
    return page.evaluate("document.querySelector('canvas').toDataURL()")


def check(page):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('http://localhost/*', lambda r: r.fulfill(
        path=ROOT / (r.request.url.split('/')[-1] or 'index.html')))
    page.goto('http://localhost/')
    assert not page.is_visible('canvas')
    fixture(page, 320, 240)
    assert page.input_value('#preset') == 'Density'
    page.fill('#development', '78')
    page.tap('#deconstruct')
    page.fill('#zoom', '37')
    page.tap('#latent')
    page.tap('#undo')
    assert page.input_value('#zoom') == '37'
    assert page.input_value('#development') == '64'
    before = preview(page)
    page.tap('#expand')
    assert page.locator('#stage').bounding_box() == dict(x=0, y=0, width=375, height=812)
    page.touchscreen.tap(180, 400)
    page.touchscreen.tap(180, 400)
    page.wait_for_selector('#viewer.magnified')
    page.set_viewport_size(dict(width=812, height=375))
    page.wait_for_selector('#viewer.magnified', state='detached')
    assert page.locator('#stage').bounding_box()['width'] == 812
    page.tap('#closePreview')
    page.set_viewport_size(dict(width=375, height=812))
    assert page.input_value('#zoom') == '37'
    assert preview(page) == before
    page.tap('#random')
    page.tap('#undo')
    assert preview(page) == before
    page.set_input_files('#file', dict(name='bad.png', mimeType='image/png', buffer=b'bad'))
    page.wait_for_function("document.querySelector('#status').textContent.startsWith('Cannot')")
    assert preview(page) == before
    fixture(page, 6100, 500)
    page.tap('#compare')
    assert page.locator('.stage canvas').last.is_visible()
    page.tap('#expand')
    page.keyboard.press('Escape')
    assert not page.is_visible('#viewer')
    assert page.locator('.stage canvas').last.is_visible()
    page.tap('#compare')
    page.tap('#save')
    page.select_option('#size', index=2)
    page.tap('#prepare')
    with page.expect_download() as download:
        page.tap('#download')
    data = download.value.path().read_bytes()
    assert struct.unpack('>II', data[16:24]) == (1440, 118)
    page.tap('form button')
    fixture(page, 240, 320)
    page.tap('#compare')
    assert page.is_visible('img')
    assert not errors, errors


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),
                                     args=['--enable-unsafe-swiftshader'])
        check(browser.new_page(viewport={'width': 375, 'height': 812},
                               is_mobile=True, has_touch=True))
        browser.close()
        print('Surface Processor smoke test passed')
