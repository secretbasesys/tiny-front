#!/usr/bin/env python3
"""Trace one stage's event log with the bot (balance debugging)."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw, bot
from playwright.sync_api import sync_playwright

SID = int(sys.argv[1]) if len(sys.argv) > 1 else 12
UP = json.loads(sys.argv[2]) if len(sys.argv) > 2 else {}
N = int(sys.argv[3]) if len(sys.argv) > 3 else 3

with sync_playwright() as p:
    b, pg = pw.launch(p, 390, 844, 1)
    pw.open_game(pg)
    pg.wait_for_timeout(400)
    pg.evaluate(bot.BOT + bot.RUN + "; 0")
    for k in range(N):
        r = pg.evaluate("""([id,up]) => {
          const log=[]; TFUI.S.up = up;
          TFUI.startCampaign(id);
          const G=TF.raw();
          G.onEvent = (n,d)=>{ if(n==='capture'||n==='lostNode'||n==='aiWave'||n==='press') log.push([Math.round(G.t*10)/10,n,d.node?d.node.id+'/'+d.node.type:'',d.n||'']); };
          let acc=0;
          while(!G.over && G.t<300){ TF.update(0.05); acc+=0.05; if(acc>=0.5){acc=0; window.__bot();} }
          return {win: !!(G.over&&G.over.win), t: Math.round(G.t), log, nodes: G.nodes.map(n=>n.owner+':'+n.type+':'+Math.round(n.units))};
        }""", [SID, UP])
        print(json.dumps(r, ensure_ascii=False))
    b.close()
