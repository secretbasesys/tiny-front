#!/usr/bin/env python3
"""TINY FRONT — art generation + chroma key -> transparent webp.

사용: python3 gen_assets.py [name ...]   (인자 없으면 전부)
각 항목은 assets_raw/{name}.png 로 생성하고 assets/{name}.webp 로 변환한다.
이미 있으면 건너뛴다.
"""
import os, subprocess, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(ROOT, "assets_raw")
OUT = os.path.join(ROOT, "assets")
os.makedirs(RAW, exist_ok=True)
os.makedirs(OUT, exist_ok=True)

MINI = ("Warm handcrafted miniature tabletop diorama piece, painted clay and carved wood toy, "
        "soft warm studio light, tilt-shift shallow depth of field, cozy board game aesthetic, ")

BASE = (" seen from a 3/4 high angle, standing on a small round wooden base, "
        "isolated centered on solid pure magenta #FF00FF background, no shadow, no text, no watermark")

A = {
    # --- board surfaces (top-down, empty center) ---
    "board_meadow": ("Top-down photograph of a miniature diorama board game table surface: "
                     "a warm green felt meadow mat with soft cloth fibers, sparse painted moss tufts, "
                     "tiny pebbles and two small painted pine trees near the border, a wooden table edge at the far side, "
                     "soft warm afternoon light, empty clean center, cozy handcrafted look, no text"),
    "board_snow": ("Top-down photograph of a miniature diorama board game table surface: "
                   "pale snowy ground with soft drifts, tiny frosted pine trees and small ice crystals near the border, "
                   "no table edge, seamless snow ground, soft cool morning light with warm highlights, empty clean center, "
                   "cozy handcrafted look, no text"),
    "board_volcano": ("Top-down photograph of a miniature diorama board game table surface: "
                      "dark charcoal slate rock with thin glowing orange lava cracks and warm ash, "
                      "small black basalt shards and a couple of ember specks near the border, "
                      "soft warm light from below, no table edge, seamless slate, empty clean center, cozy handcrafted look, no text"),
    # --- keep: neutral stone castle, three tiers ---
    "keep1": MINI + "a small stone watch keep with one short tower, cream plaster walls, terracotta shingle roof and a plain wooden banner pole with no cloth" + BASE,
    "keep2": MINI + "a medium stone castle keep with two round towers, cream plaster walls, terracotta shingle roofs, wooden gate and plain banner poles with no cloth" + BASE,
    "keep3": MINI + "a grand stone castle with three tall round towers, cream plaster walls, terracotta shingle roofs, arched wooden gate, tiny windows and plain banner poles with no cloth" + BASE,
    # --- barracks: tent camp, three tiers ---
    "barracks1": MINI + "a small canvas army tent with a wooden weapon rack and a shield leaning outside, cream cloth, brown poles" + BASE,
    "barracks2": MINI + "an army camp with two canvas tents, a short wooden palisade fence, weapon racks and stacked shields, cream cloth, brown poles" + BASE,
    "barracks3": MINI + "a fortified army camp with three large canvas tents, a palisade wall, a training dummy, weapon racks and a small campfire, cream cloth, brown poles" + BASE,
    # --- turret: cannon tower, three tiers ---
    "turret1": MINI + "a short wooden watchtower with a small brass cannon mounted on top, ladder, cream timber" + BASE,
    "turret2": MINI + "a taller timber cannon tower with a brass cannon on top and a wooden roof, sandbags at the base, cream timber" + BASE,
    "turret3": MINI + "a stout round stone cannon bastion with a large brass bombard on top, stone parapet, a stack of round cannonballs beside it" + BASE,
    # --- forge: blacksmith workshop, three tiers ---
    "forge1": MINI + "a small blacksmith hut with an open glowing forge, a tiny anvil outside, chimney with light smoke, cream plaster and dark timber" + BASE,
    "forge2": MINI + "a blacksmith workshop with a stone chimney, glowing forge, anvil on a stump, hanging tools and a barrel of ore" + BASE,
    "forge3": MINI + "a large blacksmith workshop with two stone chimneys, a roaring forge, a big anvil, weapon racks and glowing sparks" + BASE,
    # --- units (neutral, tinted in code) ---
    "unit_inf": MINI + "a tiny painted toy soldier with a spear and a round wooden shield, cream and tan uniform, "
                      "seen from a 3/4 high angle on a tiny round base, isolated centered on solid pure magenta #FF00FF background, no shadow, no text",
    "unit_banner": MINI + "a tiny painted toy standard bearer soldier holding a tall bare pole, cream and tan uniform, "
                          "seen from a 3/4 high angle on a tiny round base, isolated centered on solid pure magenta #FF00FF background, no shadow, no text",
    # --- commanders (portraits) ---
    "cap_blue": MINI + "portrait bust of a calm young miniature commander in a cream and cobalt blue coat, brass buttons, holding a small brass horn, facing the viewer, "
                       "isolated on solid pure magenta #FF00FF background, no text",
    "cap_red": MINI + "portrait bust of a fierce miniature general in a crimson and brass uniform with a plumed hat and a sabre over his shoulder, facing the viewer, "
                      "isolated on solid pure magenta #FF00FF background, no text",
    "cap_purple": MINI + "portrait bust of a sly miniature sorcerer commander in a violet hooded coat with a glowing amber amulet, facing the viewer, "
                         "isolated on solid pure magenta #FF00FF background, no text",
    # --- board props ---
    "prop_tree": MINI + "a tiny painted miniature pine tree on a small round base, three stacked green tiers and a brown trunk" + BASE,
    "prop_rocks": MINI + "a small cluster of painted miniature grey boulders with moss, on a tiny round base" + BASE,
    "prop_bush": MINI + "a tiny painted miniature bush with small orange flowers and a mossy rock, on a tiny round base" + BASE,
    "prop_dice": MINI + "a small carved wooden game die with cream pips lying on a tiny felt patch" + BASE,
    # --- icons ---
    "icon_horn": MINI + "a small polished brass war horn with a red cord, isolated centered on solid pure magenta #FF00FF background, no shadow, no text",
    "icon_bomb": MINI + "a small round black iron mortar bomb with a lit fuse and a brass band, isolated centered on solid pure magenta #FF00FF background, no shadow, no text",
    "icon_star": MINI + "a small carved wooden toy star painted warm gold with a brass pin, isolated centered on solid pure magenta #FF00FF background, no shadow, no text",
    "icon_rune": MINI + "a small flat round stone rune tablet carved with a glowing amber spiral, isolated centered on solid pure magenta #FF00FF background, no shadow, no text",
    "ruin": MINI + "a tiny ruined stone arch with moss and a broken column on a small round wooden base" + BASE,
}


def gen(name):
    raw = os.path.join(RAW, name + ".png")
    if os.path.exists(raw) and os.path.getsize(raw) > 1000:
        return "skip"
    r = subprocess.run(["images", A[name], "--out", os.path.join("work/tiny-front/assets_raw", name + ".png")],
                       cwd="/workspace", capture_output=True, text=True)
    print(name, r.returncode, (r.stdout or r.stderr).strip()[:200])
    return "ok" if r.returncode == 0 else "fail"


if __name__ == "__main__":
    names = sys.argv[1:] or list(A)
    for n in names:
        gen(n)
