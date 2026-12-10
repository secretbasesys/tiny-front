import sys, os
sys.path.insert(0, '/workspace/work/tiny-front/tools')
import pw, bot
from playwright.sync_api import sync_playwright
OUT = os.path.join(pw.ROOT, 'shots', 'final')
os.makedirs(OUT, exist_ok=True)
W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (390, 844)
TAG = f'{W}x{H}'
SAVE = {"v": 1, "stars": 7, "spent": 4, "up": {"grow": 1, "march": 1, "start": 0, "def": 0, "bomb": 0},
        "cleared": {"1": 3, "2": 3, "3": 2, "4": 1, "5": 2, "6": 1}, "best": {}, "ach": {"first": 1, "three1": 1},
        "stats": {}, "settings": {"sfx": True, "music": True}, "daily": {}, "tutorial": 2, "seen": {},
        "cmdr": "leo", "endlessBest": 4, "cmdrWins": {"leo": 1}, "tplWins": {}}
with sync_playwright() as p:
    b, pg = pw.launch(p, W, H, 2)
    pw.open_game(pg)
    pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_function("typeof TFDBG!=='undefined'")
    pg.wait_for_timeout(500)
    pg.evaluate("s => { localStorage.setItem('tinyfront_save_v1', JSON.stringify(s)); }", SAVE)
    pg.reload(); pg.wait_for_function("typeof TFDBG!=='undefined'")
    pg.evaluate(bot.BOT + "; 0"); pg.wait_for_timeout(700)
    pg.screenshot(path=f'{OUT}/v12_{TAG}_title.png')
    pg.click('#goCmdr'); pg.wait_for_timeout(400)
    pg.screenshot(path=f'{OUT}/v12_{TAG}_cmdr.png')
    pg.click('#scr-cmdr .back'); pg.wait_for_timeout(250)
    pg.click('#goEndless'); pg.wait_for_timeout(400)
    pg.screenshot(path=f'{OUT}/v12_{TAG}_endless.png')
    pg.click('#scr-endless .back'); pg.wait_for_timeout(250)
    pg.click('#goCampaign'); pg.wait_for_timeout(350)
    pg.screenshot(path=f'{OUT}/v12_{TAG}_campaign.png')
    pg.click('#scr-campaign .back'); pg.wait_for_timeout(200)
    # snow battle with a marched column
    pg.evaluate("TFUI.startCampaign(6)"); pg.wait_for_timeout(900)
    a = pg.evaluate("TFDBG.nodePos(0)"); t = pg.evaluate("TFDBG.nodePos(2)")
    pg.evaluate("() => { const G=TF.raw(); G.nodes[0].units = 40; }")
    pg.mouse.move(a['x'], a['y']); pg.mouse.down()
    for k in range(1, 14):
        pg.mouse.move(a['x'] + (t['x']-a['x'])*k/14, a['y'] + (t['y']-a['y'])*k/14); pg.wait_for_timeout(16)
    pg.mouse.up(); pg.wait_for_timeout(900)
    pg.screenshot(path=f'{OUT}/v12_{TAG}_snow.png')
    # radial menu on a rich node
    pg.evaluate("TFUI.startCampaign(1)"); pg.wait_for_timeout(800)
    n = pg.evaluate("TFDBG.nodePos(0)")
    pg.mouse.click(n['x'], n['y']); pg.wait_for_timeout(400)
    pg.screenshot(path=f'{OUT}/v12_{TAG}_menu.png')
    pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
    if pg.is_visible('#scr-pause'):
        pg.click('#btnQuit'); pg.wait_for_timeout(250)
    # endless result
    pg.evaluate("TFDBG.endless(3, 909090)"); pg.wait_for_timeout(700)
    pg.evaluate("TF.finish(true)"); pg.wait_for_timeout(700)
    pg.screenshot(path=f'{OUT}/v12_{TAG}_endless_result.png')
    b.close()
print('shots', TAG)
