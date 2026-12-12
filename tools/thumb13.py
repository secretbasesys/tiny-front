#!/usr/bin/env python3
"""Hub thumbnail: 1280x800 battle shot with the new special sites visible."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw, bot
from playwright.sync_api import sync_playwright
from PIL import Image

OUT = os.path.join(pw.ROOT, "shots")
with sync_playwright() as p:
    b, pg = pw.launch(p, 1280, 800, 2, mobile=False)
    pw.open_game(pg)
    pg.evaluate("localStorage.clear()")
    pg.reload(); pg.wait_for_function("typeof TFDBG!=='undefined'")
    pg.wait_for_timeout(600)
    pg.evaluate(bot.BOT + bot.RUN + "; 0")
    pg.evaluate("TFUI.startCampaign(6)")
    pg.wait_for_timeout(500)
    pg.evaluate("""() => { const G=TF.raw(); let acc=0, guard=0;
      while(!G.over && G.t<40 && guard<4000){ guard++;
        TF.update(0.05); acc+=0.05; if(acc>=0.5){acc=0;__bot();}
        if (G.t > 12 && G.groups.filter(g => g.owner === 1).length >= 2) break; }
      G.paused = true;
      document.getElementById('toast').classList.remove('on');
      document.getElementById('coach').classList.add('hidden'); }""")
    pg.wait_for_timeout(500)
    path = f"{OUT}/thumb_src.png"
    pg.screenshot(path=path)
    print("errs", pw.errs(pg)[:3])
    b.close()

im = Image.open(path).convert("RGB")
w, h = im.size
target = int(w * 9 / 16)
top = int((h - target) * 0.5)
im = im.crop((0, top, w, top + target)).resize((960, 540), Image.LANCZOS)
dst = "/workspace/work/arcade-hub/thumbs/tiny-front.webp"
im.save(dst, "WEBP", quality=84, method=6)
print(dst, os.path.getsize(dst) // 1024, "KB")
