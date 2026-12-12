import sys
sys.path.insert(0, '/workspace/work/tiny-front/tools')
import pw, bot
from playwright.sync_api import sync_playwright
MEAS = """() => new Promise(res => {
  const t0 = performance.now(); let frames = 0, gaps = [], last = t0;
  function tick(t) { frames++; gaps.push(t-last); last = t;
    if (t - t0 < 1000) requestAnimationFrame(tick);
    else { gaps.sort((a,b)=>a-b); res({fps: +(frames*1000/(t-t0)).toFixed(1), p95: +gaps[Math.floor(gaps.length*0.95)].toFixed(1)}); } }
  requestAnimationFrame(tick);
})"""
res = [(360, 640), (390, 844), (1280, 800), (844, 390)]
with sync_playwright() as p:
    for (W, H) in res:
        b, pg = pw.launch(p, W, H, 2)
        pw.open_game(pg)
        pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_function("typeof TFDBG!=='undefined'")
        pg.evaluate(bot.BOT + "; 0"); pg.wait_for_timeout(500)
        pg.evaluate("TFUI.startCampaign(6)"); pg.wait_for_timeout(600)
        pg.evaluate("""() => { const G=TF.raw(); let acc=0; while(!G.over && G.t<10){ TF.update(0.05); acc+=0.05; if(acc>=0.5){acc=0; __bot();} } }""")
        pg.wait_for_timeout(900)
        s = [pg.evaluate(MEAS) for _ in range(3)]
        st = pg.evaluate("() => ({groups: TF.raw().groups.length, nodes: TF.raw().nodes.length, over: !!TF.raw().over})")
        print(f"{W}x{H}", s, st, flush=True)
        b.close()
