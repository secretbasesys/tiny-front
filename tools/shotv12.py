import sys, os
sys.path.insert(0, '/workspace/work/tiny-front/tools')
import pw
from playwright.sync_api import sync_playwright
OUT = os.path.join(pw.ROOT, 'shots')
W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (390, 844)
TAG = f'{W}x{H}'
with sync_playwright() as p:
    b, pg = pw.launch(p, W, H, 2)
    pw.open_game(pg)
    pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_function("typeof TFDBG!=='undefined'")
    pg.wait_for_timeout(700)
    pg.screenshot(path=f'{OUT}/v12_{TAG}_title.png')
    pg.click('#goCmdr'); pg.wait_for_timeout(400)
    pg.screenshot(path=f'{OUT}/v12_{TAG}_cmdr.png')
    pg.click('#scr-cmdr .back'); pg.wait_for_timeout(250)
    pg.click('#goEndless'); pg.wait_for_timeout(400)
    pg.screenshot(path=f'{OUT}/v12_{TAG}_endless.png')
    pg.click('#scr-endless .back'); pg.wait_for_timeout(250)
    # snow board (stage 5) with a march
    pg.evaluate("TFUI.startCampaign(5)"); pg.wait_for_timeout(900)
    a = pg.evaluate("TFDBG.nodePos(0)"); t = pg.evaluate("TFDBG.nodePos(3)")
    pg.mouse.move(a['x'], a['y']); pg.mouse.down()
    for k in range(1, 12):
        pg.mouse.move(a['x'] + (t['x']-a['x'])*k/12, a['y'] + (t['y']-a['y'])*k/12); pg.wait_for_timeout(16)
    pg.mouse.up(); pg.wait_for_timeout(700)
    pg.screenshot(path=f'{OUT}/v12_{TAG}_snow.png')
    # meadow radial menu
    pg.evaluate("TFUI.startCampaign(1)"); pg.wait_for_timeout(700)
    n = pg.evaluate("TFDBG.nodePos(0)")
    pg.mouse.click(n['x'], n['y']); pg.wait_for_timeout(350)
    pg.screenshot(path=f'{OUT}/v12_{TAG}_menu.png')
    b.close()
print('shots', TAG)
