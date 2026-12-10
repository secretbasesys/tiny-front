#!/usr/bin/env python3
"""shared playwright helpers for tiny-front QA"""
import os
os.environ.setdefault("LD_LIBRARY_PATH", "/workspace/.cache/sysroot/usr/lib/x86_64-linux-gnu")
from playwright.sync_api import sync_playwright

CHROME = "/workspace/.cache/chrome/chrome-linux64/chrome"
ROOT = "/workspace/work/tiny-front"
URL = "file://" + ROOT + "/index.html"


def launch(p, width=390, height=844, dsf=2, mobile=True):
    b = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox", "--disable-gpu",
                                                        "--disable-dev-shm-usage", "--mute-audio", "--single-process"])
    ctx = b.new_context(viewport={"width": width, "height": height}, device_scale_factor=dsf,
                        has_touch=mobile, is_mobile=mobile)
    pg = ctx.new_page()
    errs = []
    pg.on("console", lambda m: errs.append(m.type + ": " + m.text) if m.type == "error" else None)
    pg.on("pageerror", lambda e: errs.append("pageerror: " + str(e)))
    pg.__errs = errs
    return b, pg


def open_game(pg, url=None, tries=3):
    url = url or URL
    last = None
    for i in range(tries):
        try:
            pg.goto(url, wait_until="commit", timeout=25000)
            pg.wait_for_function("document.readyState==='complete' && typeof TFDBG!=='undefined'", timeout=20000)
            return True
        except Exception as e:
            last = e
    raise last


def errs(pg):
    return list(getattr(pg, "__errs", []))
