"""Draws the pictures the particles are sampled from.

Everything the swarm shows is drawn here rather than shot or rendered, so the
shapes can follow the gateway when it changes. Run it from apps/site:

    python scripts/draw.py

It writes public/img/*.webp and src/towers.json (the boxes the tower screen
lights). Needs Pillow and a monospace TTF; set ESSAIM_MONO to pick one.
"""

import json
import math
import os
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent.parent
OUT = HERE / "public" / "img"
OUT.mkdir(parents=True, exist_ok=True)

NAVY = (5, 8, 16)
INK = (8, 11, 20)
ICE = (223, 231, 255)
SKY = (109, 155, 255)
BLUE = (47, 91, 255)
DIM = (70, 82, 110)

CANDIDATES = [
    os.environ.get("ESSAIM_MONO", ""),
    "C:/Windows/Fonts/consola.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf",
    "/System/Library/Fonts/Menlo.ttc",
]


def mono(size, bold=False):
    for path in CANDIDATES:
        if not path:
            continue
        if bold and path.endswith("consola.ttf"):
            path = path.replace("consola.ttf", "consolab.ttf")
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    raise SystemExit("no monospace font found; set ESSAIM_MONO")


def save(img, name, scale=1):
    if scale != 1:
        img = img.resize((img.width // scale, img.height // scale), Image.LANCZOS)
    img.save(OUT / f"{name}.webp", quality=90)


def bezier(p0, p1, p2, p3, n=80):
    pts = []
    for i in range(n + 1):
        t = i / n
        u = 1 - t
        x = u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0]
        y = u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1]
        pts.append((x, y))
    return pts


def hexagon(cx, cy, r, rot=math.pi / 6):
    return [(cx + r * math.cos(rot + k * math.pi / 3), cy + r * math.sin(rot + k * math.pi / 3)) for k in range(6)]


# The hero: every team's traffic falls into one cell and leaves on three lines.
def hero():
    s = 2
    w, h = 736 * s, 920 * s
    img = Image.new("RGB", (w, h), (0, 0, 0))
    d = ImageDraw.Draw(img)
    rnd = random.Random(7)
    cx, cy = w * 0.5, h * 0.47
    for i in range(34):
        x0 = w * (0.04 + 0.92 * i / 33) + rnd.uniform(-12, 12)
        pts = bezier((x0, -10), (x0, h * 0.2), (cx + (x0 - cx) * 0.18, cy - h * 0.2), (cx, cy - 80 * s / 2))
        for k in range(len(pts) - 1):
            t = k / len(pts)
            g = int(40 + 215 * t**1.6)
            d.line([pts[k], pts[k + 1]], fill=(g, g, g), width=max(2, int(2 + 3 * t)))
    d.polygon(hexagon(cx, cy, 96 * s / 2 * 1.4), fill=(60, 60, 60))
    d.line(hexagon(cx, cy, 96 * s / 2 * 1.4) + [hexagon(cx, cy, 96 * s / 2 * 1.4)[0]], fill=(255, 255, 255), width=14)
    d.polygon(hexagon(cx, cy, 30 * s), fill=(255, 255, 255))
    ends = [(w * 0.16, h * 0.97), (w * 0.5, h * 0.99), (w * 0.84, h * 0.97)]
    for ex, ey in ends:
        pts = bezier((cx, cy + 60 * s), (cx, cy + h * 0.2), (ex, ey - h * 0.25), (ex, ey))
        for k in range(len(pts) - 1):
            t = k / len(pts)
            g = int(255 - 110 * t)
            d.line([pts[k], pts[k + 1]], fill=(g, g, g), width=int(16 - 6 * t))
        d.ellipse([ex - 22, ey - 22, ex + 22, ey + 22], fill=(255, 255, 255))
    save(img, "hero", s)


# One picture per step of a request, drawn like a screen of the gateway.
def frame():
    img = Image.new("RGB", (1200, 750), NAVY)
    d = ImageDraw.Draw(img)
    for y in range(0, 750, 50):
        d.line([(0, y), (1200, y)], fill=(12, 17, 32))
    return img, d


def step_key():
    img, d = frame()
    big, mid = mono(54, True), mono(34)
    d.text((90, 150), "Bearer es_demo_support", font=big, fill=ICE)
    d.text((90, 222), "\u2022" * 18, font=big, fill=DIM)
    d.line([(90, 330), (1110, 330)], fill=SKY, width=3)
    hexes = "aa6c c80f 6388 bc95 2195 8ccb 0f32 9e86".split()
    for i, hx in enumerate(hexes):
        d.text((90 + (i % 4) * 250, 380 + (i // 4) * 60), hx, font=mid, fill=SKY if i < 4 else DIM)
    d.text((90, 560), "team", font=mid, fill=DIM)
    d.text((230, 548), "support", font=big, fill=(255, 255, 255))
    save(img, "step-key")


def step_budget():
    img, d = frame()
    big, mid = mono(54, True), mono(32)
    d.text((90, 140), "support / month to date", font=mid, fill=DIM)
    d.rounded_rectangle([90, 230, 1110, 330], 8, outline=DIM, width=3)
    d.rounded_rectangle([96, 236, 96 + int(1008 * 0.62), 324], 6, fill=SKY)
    d.line([(1110, 200), (1110, 360)], fill=ICE, width=4)
    d.text((1030, 380), "402", font=big, fill=ICE)
    d.text((90, 380), "62%", font=big, fill=(255, 255, 255))
    for i, (team, frac) in enumerate([("growth", 0.31), ("legal", 0.08), ("finance", 0.87)]):
        y = 500 + i * 70
        d.text((90, y), team, font=mid, fill=DIM)
        d.rectangle([330, y + 10, 330 + int(780 * frac), y + 30], fill=ICE if frac > 0.8 else BLUE)
    save(img, "step-budget")


def step_redact():
    img, d = frame()
    mid, big = mono(34), mono(40, True)
    lines = [
        ("Refund ", "amelie.roux@laposte.net", "EMAIL_1"),
        ("IBAN ", "FR76 3000 6000 0112 3456", "IBAN_1"),
        ("Call ", "+377 6 12 34 56 78", "PHONE_1"),
    ]
    for i, (lead, raw, tok) in enumerate(lines):
        y = 150 + i * 170
        d.text((90, y), lead + raw, font=mid, fill=DIM)
        lw = d.textlength(lead, font=big)
        d.text((90, y + 56), lead, font=big, fill=ICE)
        # the vault's ⟦ ⟧ brackets, drawn because few monospace fonts carry them
        tw = d.textlength(tok, font=big)
        x0, x1 = 90 + lw + 26, 90 + lw + 26 + tw
        d.rounded_rectangle([x0 - 30, y + 50, x1 + 30, y + 108], 6, fill=SKY)
        for bx, side in ((x0 - 20, 1), (x1 + 20, -1)):
            for off in (0, 7 * side):
                d.line([(bx + off, y + 58), (bx + off, y + 100)], fill=INK, width=3)
            d.line([(bx, y + 58), (bx + 12 * side, y + 58)], fill=INK, width=3)
            d.line([(bx, y + 100), (bx + 12 * side, y + 100)], fill=INK, width=3)
        d.text((x0, y + 56), tok, font=big, fill=INK)
    save(img, "step-redact")


def step_route():
    img, d = frame()
    mid, big = mono(32), mono(54, True)
    signals = [("length", 1), ("reasoning cue", 3), ("code block", 2), ("triage cue", 0)]
    for i, (name, v) in enumerate(signals):
        y = 120 + i * 70
        d.text((90, y), name, font=mid, fill=DIM if v == 0 else ICE)
        d.text((520, y), f"+{v}", font=mid, fill=SKY if v else DIM)
    y = 470
    d.line([(90, y), (1110, y)], fill=DIM, width=3)
    for x, label in [(90, "fast"), (430, "balanced"), (790, "reasoning")]:
        d.line([(x, y - 18), (x, y + 18)], fill=DIM, width=3)
        d.text((x, y + 36), label, font=mid, fill=ICE if label == "reasoning" else DIM)
    nx = 90 + 1020 * 0.82
    d.polygon([(nx, y - 10), (nx - 22, y - 50), (nx + 22, y - 50)], fill=(255, 255, 255))
    d.text((90, 600), "score 6", font=big, fill=(255, 255, 255))
    save(img, "step-route")


def step_dispatch():
    img, d = frame()
    mid, big = mono(30), mono(40, True)
    nodes = [("claude-opus", "open", DIM), ("mistral-large", "200", SKY), ("qwen-local", "idle", DIM)]
    for i, (name, state, col) in enumerate(nodes):
        x = 90 + i * 360
        d.rounded_rectangle([x, 220, x + 300, 460], 10, outline=col, width=4)
        d.text((x + 24, 250), name, font=mid, fill=ICE if col == SKY else DIM)
        d.text((x + 24, 380), state, font=big, fill=(255, 255, 255) if col == SKY else DIM)
        if i < 2:
            d.line([(x + 300, 340), (x + 360, 340)], fill=SKY if i == 0 else DIM, width=4)
    d.line([(130, 330), (350, 330)], fill=DIM, width=6)
    d.line([(150, 300), (190, 360)], fill=ICE, width=6)
    d.line([(190, 300), (150, 360)], fill=ICE, width=6)
    d.text((90, 560), "x-essaim-fallbacks: 1", font=big, fill=ICE)
    save(img, "step-dispatch")


def step_record():
    img, d = frame()
    mid = mono(28)
    head = ["team", "feature", "model", "tier", "pii"]
    xs = [90, 290, 560, 840, 1020]
    for x, h in zip(xs, head):
        d.text((x, 130), h, font=mid, fill=DIM)
    d.line([(90, 180), (1110, 180)], fill=DIM, width=2)
    rows = [
        ("support", "triage", "mistral-small", "fast", "0"),
        ("legal", "contracts", "claude-opus", "reason", "3"),
        ("growth", "copy", "claude-sonnet", "balanced", "0"),
        ("finance", "invoices", "mistral-large", "balanced", "2"),
        ("support", "replies", "qwen-local", "fast", "1"),
        ("legal", "summary", "claude-sonnet", "balanced", "4"),
    ]
    for i, row in enumerate(rows):
        y = 210 + i * 76
        for x, v in zip(xs, row):
            d.text((x, y), v, font=mid, fill=(255, 255, 255) if i == 1 else ICE)
        if i == 1:
            d.rectangle([80, y - 14, 1120, y + 50], outline=SKY, width=3)
    save(img, "step-record")


# The model screen: one tower per model, the tallest serving the heaviest tier.
TOWERS = [
    ("mistral-small", 0.24, "flat"),
    ("claude-sonnet", 0.38, "step"),
    ("claude-opus", 0.52, "step"),
    ("mistral-large", 0.33, "flat"),
    ("claude-haiku", 0.28, "step"),
    ("qwen-local", 0.16, "box"),
]


def towers():
    w, h = 1200, 896
    img = Image.new("RGB", (w, h), (0, 0, 0))
    d = ImageDraw.Draw(img)
    ground = int(h * 0.78)
    boxes = []
    slot = w / (len(TOWERS) + 1)
    for i, (name, height, kind) in enumerate(TOWERS):
        cx = slot * (i + 1)
        tw = 92 if kind != "box" else 150
        top = ground - int(h * height)
        x0, x1 = int(cx - tw / 2), int(cx + tw / 2)
        for y in range(top, ground, 6):
            t = (y - top) / max(1, ground - top)
            g = int(255 - 170 * t)
            inset = 0
            if kind == "step":
                inset = 14 if t < 0.12 else 6 if t < 0.24 else 0
            d.line([(x0 + inset, y), (x1 - inset, y)], fill=(g, g, g), width=3)
        if kind == "flat":
            d.line([(cx, top - 70), (cx, top)], fill=(255, 255, 255), width=4)
            d.ellipse([cx - 7, top - 78, cx + 7, top - 64], fill=(255, 255, 255))
            spire = top - 78
        elif kind == "step":
            d.polygon([(cx - 20, top), (cx, top - 46), (cx + 20, top)], fill=(255, 255, 255))
            spire = top - 46
        else:
            for k in range(5):
                d.ellipse([x0 + 18 + k * 26, top + 18, x0 + 30 + k * 26, top + 30], fill=(255, 255, 255))
            spire = top
        # reflection on the floor below, broken into dashes
        for y in range(ground + 8, min(h, ground + int((ground - top) * 0.45)), 10):
            t = (y - ground) / max(1, ground - top)
            g = int(120 * (1 - t / 0.45))
            for x in range(x0, x1, 18):
                d.line([(x, y), (x + 10, y)], fill=(g, g, g), width=2)
        boxes.append({"id": name, "box": [round(x0 / w, 3), round(spire / h, 3), round(x1 / w, 3), round(ground / h, 3)]})
    for x in range(0, w, 8):
        d.point((x, ground + 2), fill=(150, 150, 150))
    img.save(OUT / "towers.webp", quality=92)
    (HERE / "src" / "towers.json").write_text(json.dumps(boxes, indent=2) + "\n")


# The vault: a honeycomb, one cell locked.
def vault():
    s = 2
    w, h = 800 * s, 1000 * s
    img = Image.new("RGB", (w, h), (0, 0, 0))
    d = ImageDraw.Draw(img)
    r = 120 * s
    dx, dy = r * math.sqrt(3), r * 1.5
    rnd = random.Random(3)
    for row in range(-1, 9):
        for col in range(-1, 6):
            cx = col * dx + (dx / 2 if row % 2 else 0) + w * 0.06
            cy = row * dy + h * 0.06
            centre = abs(cx - w / 2) < dx * 0.6 and abs(cy - h * 0.48) < dy * 0.6
            g = 255 if centre else int(rnd.uniform(60, 170))
            pts = hexagon(cx, cy, r * 0.9)
            d.line(pts + [pts[0]], fill=(g, g, g), width=10 if centre else 6)
            if centre:
                d.polygon(hexagon(cx, cy, r * 0.78), fill=(70, 70, 70))
                d.ellipse([cx - 34 * s, cy - 54 * s, cx + 34 * s, cy + 14 * s], fill=(255, 255, 255))
                d.polygon([(cx - 22 * s, cy), (cx + 22 * s, cy), (cx + 12 * s, cy + 66 * s), (cx - 12 * s, cy + 66 * s)], fill=(255, 255, 255))
            elif rnd.random() < 0.3:
                d.polygon(hexagon(cx, cy, r * 0.5), fill=(g // 2, g // 2, g // 2))
    save(img, "vault", s)


if __name__ == "__main__":
    hero()
    step_key()
    step_budget()
    step_redact()
    step_route()
    step_dispatch()
    step_record()
    towers()
    vault()
