import sys, json
sys.path.insert(0, '/workspace/work/tiny-front/tools')
import pw, bot
from playwright.sync_api import sync_playwright
V11 = {"v":1,"stars":4,"spent":2,"up":{"grow":1,"march":0,"start":0,"def":0,"bomb":0},
       "cleared":{"1":3,"2":2},"best":{},"ach":{"first":1},"stats":{},"settings":{"sfx":True,"music":False},
       "daily":{},"tutorial":2,"seen":{}}
with sync_playwright() as p:
    b, pg = pw.launch(p, 390, 844, 2)
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pw.open_game(pg)
    pg.evaluate("localStorage.clear()")
    pg.evaluate("s => localStorage.setItem('tinyfront_save_v1', JSON.stringify(s))", V11)
    pg.reload(); pg.wait_for_function("typeof TFDBG!=='undefined'")
    pg.wait_for_timeout(600)
    s = pg.evaluate("TFDBG.save()")
    print('cmdr', s['cmdr'], 'endlessBest', s['endlessBest'], 'stars', s['stars'],
          'cmdrWins', s['cmdrWins'], 'stage2', s['cleared'].get('2'))
    print('title ok', pg.is_visible('#scr-title'), 'resume hidden', not pg.is_visible('#goResume'))
    pg.evaluate("TFUI.startCampaign(3)"); pg.wait_for_timeout(600)
    print('play', pg.evaluate("TFDBG.state()['running']"), 'hud portrait', pg.evaluate("document.getElementById('cmdrImg').naturalWidth"))
    print('errors', errs[:3])
    b.close()
