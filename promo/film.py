# /// script
# requires-python = ">=3.11"
# dependencies = ["skia-python>=144", "numpy>=1.26", "pillow>=10", "imageio-ffmpeg>=0.6", "scipy>=1.12"]
# ///
"""Render the Figure Studio product film. Run with uv run promo/film.py."""

import argparse
import json
import subprocess
import time
from functools import lru_cache
from itertools import pairwise
from math import cos, exp, pi, radians, sin
from pathlib import Path

import imageio_ffmpeg
import numpy as np
import skia as sk

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
ASSETS = ROOT / "test-results/promo"
LIB = ROOT / "dist/editor/library"
W, H = 1920, 1080
RATE = 60
FF = imageio_ffmpeg.get_ffmpeg_exe()
R = sk.Rect.MakeXYWH
INK, BLUE, SKY = 0xFF111620, 0xFF096FF4, 0xFF3194FF
WHITE = 0xFFFFFFFF
smooth = sk.SamplingOptions(sk.FilterMode.kLinear, sk.MipmapMode.kLinear)
bilinear = sk.SamplingOptions(sk.FilterMode.kLinear)
G = json.loads((ASSETS / "graph/positions.json").read_text())
M = json.loads((ASSETS / "map/map.json").read_text())
C = json.loads((ASSETS / "circuit/positions.json").read_text())["targets"]


def clamp(x):
    return min(1, max(0, x))


def mix(a, b, t):
    return a + (b - a) * t


def u(t, a, b):
    return clamp((t - a) / (b - a))


def ease(t, a, b):
    x = u(t, a, b)
    return x * x * x * (10 + x * (-15 + 6 * x))


def out(t, a, b):
    x = u(t, a, b)
    return 1 - (1 - x) ** 4


def enter(t, a, b):
    x = u(t, a, b)
    return 1 - (1 - x) ** 3


def tween(t, *keys):
    value = keys[0][1]
    for (a, _), (b, n) in pairwise(keys):
        value = mix(value, n, ease(t, a, b))
        if t < b:
            break
    return value


def rgba(color, opacity):
    return (round(255 * clamp(opacity)) << 24) | (color & 0xFFFFFF)


def paint(color, alpha=1, stroke=0, blur=0):
    p = sk.Paint(Color=rgba(color, alpha), AntiAlias=True)
    if stroke:
        p.setStyle(sk.Paint.kStroke_Style)
        p.setStrokeWidth(stroke)
        p.setStrokeJoin(sk.Paint.kRound_Join)
        p.setStrokeCap(sk.Paint.kRound_Cap)
    if blur:
        p.setMaskFilter(sk.MaskFilter.MakeBlur(sk.BlurStyle.kNormal_BlurStyle, blur))
    return p


def box(c, x, y, w, h, r=0, col=WHITE, a=1, s=0, blur=0):
    c.drawRoundRect(R(x, y, w, h), r, r, paint(col, a, s, blur))


def line(c, x, y, xx, yy, col=INK, w=1, a=1):
    c.drawLine(x, y, xx, yy, paint(col, a, w))


def dot(c, x, y, r, col=BLUE, a=1, stroke=0):
    c.drawCircle(x, y, r, paint(col, a, stroke))


def clip(c, x, y, w, h, r=0):
    c.clipRRect(sk.RRect.MakeRectXY(R(x, y, w, h), r, r), True)


def push(c, x, y, scale=1, angle=0):
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.scale(scale, scale)


def project(c, x, y, w, h, rx=0, ry=0, rz=0, depth=2800):
    # Perspective camera. The virtual paper and editor share a focal plane.
    rx, ry, rz = map(radians, (rx, ry, rz))
    src = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    dst = []
    for a, b in src:
        y1, z = b * cos(rx), b * sin(rx)
        x1, z = a * cos(ry) + z * sin(ry), -a * sin(ry) + z * cos(ry)
        d = depth / (depth - z)
        dst.append((x + d * (x1 * cos(rz) - y1 * sin(rz)), y + d * (x1 * sin(rz) + y1 * cos(rz))))
    m = sk.Matrix()
    assert m.setPolyToPoly(src, dst)
    c.save()
    c.concat(m)


def surface(w, h, scale=1):
    s = sk.Surface(int(w * scale), int(h * scale))
    c = s.getCanvas()
    c.scale(scale, scale)
    return s, c


@lru_cache(128)
def load(path):
    return sk.Image.open(str(path)).makeRasterImage().withDefaultMipmaps()


def image(c, im, x, y, w, h, a=1, linear=False):
    if a <= 0:
        return
    c.drawImageRect(im, R(x, y, w, h), bilinear if linear else smooth, paint(WHITE, a))


def still(c, name, a=1):
    im = load(ASSETS / (name + ".png"))
    image(c, im, 0, 0, 1440, 900, a)


def shadow(c, x, y, w, h, r, scale=1, col=0x142646, alpha=1):
    if scale < 0.04:
        return
    box(c, x, y + 35 * scale, w, h, r, col, 0.17 * alpha, blur=38 * scale)
    box(c, x, y + 7 * scale, w, h, r, col, 0.085 * alpha, blur=7 * scale)


@lru_cache(None)
def tf(weight):
    f = sk.FontMgr.RefDefault().matchFamilyStyle(
        "Toss Product Sans", sk.FontStyle(weight, 5, sk.FontStyle.kUpright_Slant)
    )
    if not f or f.getFamilyName() != "Toss Product Sans":
        raise RuntimeError("Install Toss Product Sans before rendering.")
    return f


@lru_cache(512)
def shape(s, size, weight, tracking):
    f = sk.Font(tf(weight), size)
    f.setSubpixel(True)
    f.setLinearMetrics(True)
    f.setHinting(sk.FontHinting.kNone)
    f.setEdging(sk.Font.Edging.kAntiAlias)
    x = 0
    pos = []
    for w in f.getWidths(f.textToGlyphs(s)):
        pos.append((x, 0))
        x += w + tracking * size
    return sk.TextBlob.MakeFromPosText(s, pos, f), x - tracking * size


def text(c, s, x, y, size=80, weight=700, col=INK, track=-0.044, align=0, a=1):
    blob, w = shape(s, size, weight, track)
    if a > 0:
        c.drawTextBlob(blob, x - w * align, y, paint(col, a))
    return w


def reveal(c, s, x, y, size, t, delay, col=INK, weight=700, track=-0.055, align=0, span=0.64):
    p = out(t, delay, delay + span)
    if not p:
        return
    c.save()
    c.clipRect(R(-1000, y - size * 1.1, 4400, size * 1.28))
    text(
        c,
        s,
        x,
        y + (1 - p) * size * 1.19,
        size,
        weight,
        col,
        track,
        align,
        enter(t, delay, delay + span * 0.72),
    )
    c.restore()


def mark(c, x, y, h, col=BLUE, b=1):
    # Brand geometry from editor/index.html, separated into its two animated shapes.
    push(c, x, y, h / 22)
    p = (
        sk.Path()
        .moveTo(0, 3)
        .cubicTo(0, 1.343, 1.343, 0, 3, 0)
        .lineTo(22, 0)
        .lineTo(17.8, 6)
        .lineTo(6, 6)
        .lineTo(6, 17)
        .lineTo(0, 22)
        .close()
    )
    c.drawPath(p, paint(col))
    p = sk.Path().moveTo(8, 8).lineTo(17, 8).lineTo(13, 14).lineTo(8, 14).close()
    c.translate(4 * (1 - b), 0)
    c.drawPath(p, paint(col, b))
    c.restore()


def brand(c, x, y, h, a=1, col=INK):
    if a <= 0:
        return
    push(c, x, y, h / 50)
    mark(c, 0, 0, 50, BLUE, a)
    w = text(c, "Figure Studio", 65, 40, 47, 700, col, -0.038, a=a)
    c.restore()
    return (w + 65) * h / 50


def pointer(c, x, y, t, beats=(), sz=1, a=1, angle=0):
    if a <= 0:
        return
    d = min([abs(t - z) for z in beats] or [1])
    scl = (1 - 0.24 * exp(-((d / 0.065) ** 2))) * sz
    push(c, x, y, scl, angle)
    for z in beats:
        f = u(t, z, z + 0.36)
        if 0 < f < 1:
            dot(c, 0, 0, 10 + 39 * (1 - (1 - f) ** 3), BLUE, a * (1 - f) ** 2 * 0.86, 3 * (1 - f) + 1)
    p = (
        sk.Path()
        .moveTo(-1, 3)
        .quadTo(-2.5, -2, 2, 0)
        .lineTo(40, 24)
        .quadTo(44, 27, 39, 28.5)
        .lineTo(21.5, 31.5)
        .lineTo(12.5, 47)
        .quadTo(10, 51, 8.5, 46.5)
        .close()
    )
    c.save()
    c.translate(1, 4)
    c.drawPath(p, paint(0x001E55, a * 0.30, blur=5))
    c.restore()
    c.drawPath(p, paint(WHITE, a, 6.0))
    c.drawPath(p, paint(0x0879FF, a))
    c.restore()


def select(c, x, y, w, h, alpha=1, stroke=2.6):
    box(c, x, y, w, h, 0, BLUE, alpha, stroke)
    for dx in (x, x + w):
        for dy in (y, y + h):
            box(c, dx - 6, dy - 6, 12, 12, 1, WHITE, alpha)
            box(c, dx - 6, dy - 6, 12, 12, 1, BLUE, alpha, stroke)


def gradient(c, coords, colors, pos=None):
    shader = sk.GradientShader.MakeLinear(coords, colors, pos)
    c.drawPaint(sk.Paint(Shader=shader))


@lru_cache(None)
def background(kind):
    # Broad, dithered pools of light on the cyclorama.
    w, h = 2400, 1350
    x = np.linspace(0, 1, w, dtype="f")[None, :]
    y = np.linspace(0, 1, h, dtype="f")[:, None]
    if kind == "paper":
        base = [240, 244, 250]
        lights = [
            (0.2, 0.32, 0.68, 0.76, (16, 12, 7)),
            (0.87, 0.8, 0.49, 0.7, (-71, -38, 5)),
            (0.94, 0.12, 0.33, 0.52, (-37, -22, -1)),
            (0.52, 0.43, 0.26, 0.67, (23, 14, 0)),
            (0.1, 1.25, 0.9, 0.52, (-22, -16, -6)),
        ]
    elif kind == "sky":
        base = [226, 236, 249]
        lights = [
            (0.52, 0.08, 0.53, 0.6, (34, 23, 9)),
            (0.10, 0.51, 0.23, 0.42, (-55, -39, 3)),
            (0.6, 1.05, 0.55, 0.58, (-114, -68, 3)),
            (1.05, 0.72, 0.4, 0.8, (-56, -37, 4)),
            (0.1, 1.13, 0.3, 0.37, (-124, -69, 7)),
        ]
    elif kind == "ink":
        base = [12, 16, 23]
        lights = [
            (0.7, 1.05, 0.55, 0.5, (14, 39, 88)),
            (0.42, -0.06, 0.55, 0.35, (17, 21, 29)),
            (0.97, 0.25, 0.3, 0.8, (10, 22, 44)),
        ]
    elif kind == "end":
        base = [242, 246, 251]
        lights = [
            (0.5, 0.41, 0.54, 0.45, (19, 17, 9)),
            (0.5, 1.15, 0.83, 0.4, (-48, -24, 6)),
            (-0.08, 0.69, 0.32, 0.74, (-30, -16, 2)),
            (1.04, 0.08, 0.43, 0.5, (-22, -10, 3)),
        ]
    colors = np.broadcast_to(np.array(base, dtype="f"), (h, w, 3)).copy()
    for cx, cy, hw, hh, col in lights:
        colors += np.exp(-(((x - cx) / hw) ** 2) - ((y - cy) / hh) ** 2)[:, :, None] * np.array(
            col, dtype="f"
        )
    colors += np.random.default_rng(545).normal(0, 1.25, (h, w, 1)).astype("f")
    return sk.Image.fromarray(
        np.dstack([np.clip(colors + 0.5, 0, 255).astype(np.uint8), np.full((h, w), 255, "B")]),
        colorType=sk.ColorType.kRGBA_8888_ColorType,
    )


def bg(c, kind="paper", alpha=1):
    image(c, background(kind), 0, 0, W, H, alpha, True)


def art(c, name, x, y, w, h):
    im = load(LIB / (name + ".png"))
    z = min(w / im.width(), h / im.height())
    image(c, im, x - im.width() * z / 2, y - im.height() * z / 2, im.width() * z, im.height() * z)


papers = [
    ("2027-SEP-earth1-Q18-F02", "지구과학Ⅰ", "18"),
    ("2027-JUN-segyeji-Q09-F01", "세계지리", "09"),
    ("2027-JUN-sahoe-Q10-F01", "사회·문화", "10"),
    ("2027-CSAT-physics1-Q15-F01", "물리학Ⅰ", "15"),
    ("2027-JUN-chem1-Q02-F01", "화학Ⅰ", "02"),
    ("2027-CSAT-earth2-Q10-F02", "지구과학Ⅱ", "10"),
    ("2027-JUN-physics2-Q07-F01", "물리학Ⅱ", "07"),
    ("2027-JUN-kyungje-Q09-F01", "경제", "09"),
    ("2027-SEP-segyeji-Q13-F01", "세계지리", "13"),
    ("2027-JUN-physics2-Q11-F01", "물리학Ⅱ", "11"),
]


@lru_cache(None)
def paper(i):
    file, subject, num = papers[i]
    s, c = surface(660, 438, 2)
    c.clear(WHITE)
    text(c, subject, 38, 51, 20, 600, 0x34455B, -0.025)
    text(c, num, 622, 52, 26, 600, 0x34455B, -0.035, 1)
    line(c, 38, 72, 622, 72, 0xC5CEDA, 1.4)
    art(c, file, 330, 251, 557, 295)
    return s.makeImageSnapshot().withDefaultMipmaps()


def opening(c, t):
    bg(c)
    if t > 3.3:
        bg(c, "sky", ease(t, 3.34, 4.16))
    exit = ease(t, 3.35, 4.22)
    drift = enter(t, -0.28, 1.8)
    for col in [1, 0]:
        for row in range(-2, 3):
            i = row + 2 + col * 5
            hero = i == 2
            # Out-of-phase motion in the two receding columns.
            shift = (1 - enter(t, -0.27 + col * 0.12, 1.66 + col * 0.45)) * (655 if not col else -800)
            v = row * 487 + (150 if col else 0) + shift + 51 - 28 * t
            z = 1.05 - 0.045 * drift - 0.028 * t + 0.22 * exit
            z += 0.062 * ease(t, 1.45, 2.05) if hero else 0
            angle = -14 + 1.35 * t - 9 * exit
            x = 1398 + col * 705 + v * 0.202 - 22 * t + 930 * exit
            y = 558 + v - col * 143 - 500 * exit
            if y > 1640 or y < -510:
                continue
            project(c, x, y, 660 * z, 438 * z, 15 - 2 * t, -17 + 1.7 * t, angle, 2750)
            c.scale(z, z)
            shadow(c, -330, -219, 660, 438, 13, 1.25 if hero else 0.86, 0x192F5A, 1.10 if hero else 0.83)
            box(c, -330, -215, 660, 438, 14, 0xC1CDE1)
            c.save()
            clip(c, -330, -219, 660, 438, 14)
            image(c, paper(i), -330, -219, 660, 438)
            gradient(c, [(-340, -198), (310, 185)], [0x06FFFFFF, 0x002263A7, 0x0D285D9B], [0, 0.54, 1])
            c.restore()
            if hero:
                p = out(t, 1.52, 1.98)
                if p > 0:
                    select(c, -288, -119, 576, 308, p)
                px = tween(t, (0.8, 445), (1.54, 279), (2.5, 246), (3.51, 154))
                py = tween(t, (0.8, 268), (1.54, 184), (2.5, 131), (3.51, 83))
                pointer(c, px, py, t, [1.52, 3.46], 1.32, enter(t, 0.96, 1.37) * (1 - exit), 13)
            c.restore()
    push(c, 135 - 1170 * exit, 0)
    b = out(t, -0.13, 0.73)
    brand(c, 4, 312 + 42 * (1 - b), 49, b)
    reveal(c, "수능 기출 도판을", 0, 525, 118, t, 0.17, INK, 700, -0.03, span=0.84)
    reveal(c, "내 문항에 맞게.", 0, 667, 118, t, 0.59, BLUE, 700, -0.03, span=0.86)
    c.restore()


def caption(c, t, start, y, parts, size=74, end=40, dark=False):
    # Typeset each phrase separately, with one shared baseline.
    widths = [shape(s, size, 700, -0.028)[1] for s, b in parts]
    x = (W - sum(widths)) / 2
    for i, ((s, b), w) in enumerate(zip(parts, widths)):
        col = (SKY if dark else BLUE) if b else (WHITE if dark else INK)
        reveal(
            c,
            s,
            x,
            y - 200 * ease(t, end, end + 0.62),
            size,
            t,
            start + i * 0.08,
            col,
            700,
            -0.028,
            span=0.62,
        )
        x += w


def pane(c, x, y, w, h, r=20, sh=1):
    c.save()
    shadow(c, x, y, w, h, r, sh, 0x122B52, 1.5)
    clip(c, x, y, w, h, r)


def aim(c, x, y, z, cx=960, cy=540):
    push(c, cx, cy, z)
    c.translate(-x, -y)


def pathpos(t, keys, bend=0):
    for (t0, x0, y0), (t1, x1, y1) in pairwise(keys):
        if t <= t1:
            p = ease(t, t0, t1)
            return mix(x0, x1, p), mix(y0, y1, p) - 4 * bend * p * (1 - p)
    return keys[-1][1:]


def mid(rect):
    return rect["x"] + rect["width"] / 2, rect["y"] + rect["height"] / 2


KEYS = [5.47, 5.59, 5.72, 5.82, 5.94, 6.12, 6.25, 6.38]


def library(c, t):
    if t < 4.18:
        opening(c, t)
    else:
        bg(c, "sky")
    p = out(t, 3.69, 4.56)
    zoom = ease(t, 5.04, 6.02)
    end = ease(t, 7.35, 7.94)
    n = G["count"].split(" · ")[1]
    caption(c, t, 3.94, 151, [("기출 도판 ", False), (n + "개", True), ("를 한곳에서", False)], 78, 5.15)
    z = mix(1.226 + 0.058 * (t - 4), 2.04 + 0.075 * (t - 5.8), zoom)
    z = mix(z, 4.87, end)
    # Open the library as a floating window, then move the camera to the chosen chart.
    xx, yy = mid(G["thumb"])
    bx = mix(mix(720, 700, zoom), xx, end)
    by = mix(mix(63 + (540 - 245) / z, 307, zoom), yy, end)
    project(c, 960, 540 + 1170 * (1 - p), 1100 * z, 774 * z, 12 * (1 - p), -9 * (1 - p), -4 * (1 - p))
    c.scale(z, z)
    c.translate(-bx, -by)
    pane(c, 170, 63, 1100, 774, 13, 1.0 / z)
    stage = sum(t >= a for a in KEYS)
    shot = "all" if stage == 0 else "search-" + str(stage - 1)
    if t >= 6.92:
        shot = "choose"
    still(c, "graph/" + shot)
    if 5.31 < t < 5.47:
        box(c, 393, 144, 856, 36, 7, SKY, 1, 1.4)
        line(c, 430, 154, 430, 171, WHITE, 1.15)
    c.restore()
    x, y = pathpos(
        t,
        [
            (4.38, 960, 493),
            (5.30, 523, 164),
            (6.28, 531, 164),
            (7.18, xx + 38, yy + 35),
            (7.65, xx + 38, yy + 35),
        ],
        21,
    )
    pointer(c, x, y, t, [5.3, 7.44], 1.22 / z, enter(t, 4.38, 4.68) * (1 - ease(t, 7.5, 7.72)))
    c.restore()


def chart(c, t):
    p = ease(t, 7.74, 8.65)
    q = ease(t, 9.48, 10.56)
    r = ease(t, 12.51, 13.61)
    if t < 8.14:
        library(c, min(t, 7.94))
        bg(c, "sky", ease(t, 7.78, 8.14))
    else:
        bg(c, "sky")
    # At the cut the live graph replaces the library thumbnail in place.
    if t < 8.65:
        s = mix(1.56, 0.951, p)
        x0 = mix(960 - 702 * s, 960 - 720 * s, p)
        y0 = mix(540 - 464 * s, 610 - 450 * s, p)
    else:
        s = 0.951 + (t - 8.65) * 0.024
        x0 = 960 - 720 * s
        y0 = 610 - 450 * s
    # Interpolate camera positions in screen space for straight tracking.
    zoom = 2.15 + 0.018 * (t - 10.5)
    s = mix(mix(s, zoom, q), 2.22, r)
    x0 = mix(mix(x0, 1745 - 1440 * zoom, q), 960 - 702 * 2.22, r)
    y0 = mix(mix(y0, 538 - 417 * zoom, q), 540 - 464 * 2.22, r)
    caption(c, t, 8.06, 123, [("숫자를 바꾸면 ", False), ("그래프도 함께", True)], 68, 9.51)
    push(c, x0, y0, s)
    aperture = ease(t, 7.76, 8.37)
    x = 321.1875 * (1 - aperture)
    y = 269.828 * (1 - aperture)
    pane(c, x, y, mix(761.625, 1440, aperture), mix(388.344, 900, aperture), 16, aperture / s)
    name = "chart"
    for when, which in [
        (9.39, "data"),
        (10.65, "cell"),
        (11.02, "type-1"),
        (11.17, "type-12"),
        (11.32, "type-120"),
        (11.68, "changed"),
    ]:
        if t >= when:
            name = which
    still(c, "graph/" + name)
    # Interpolate only the value edited in the sheet, with the actual 120 label.
    if 11.68 <= t < 12.35:
        dy = 154.67 * (1 - out(t, 11.68, 12.35))
        box(c, 913, 285, 63, 256, 0, 0xFEFEFE)
        c.save()
        clip(c, 913, 285 + dy, 63, 294 - dy)
        c.translate(0, dy)
        still(c, "graph/changed")
        c.restore()
    if 11.65 < t < 12.88:
        # A momentary ink pulse connects the edited cell to its bar.
        p1 = out(t, 11.68, 12.35)
        hh = 77.4 + 154.67 * p1
        a = enter(t, 11.65, 11.98) * (1 - ease(t, 12.12, 12.85))
        box(c, 924.7, 618.1 - hh, 41.5, hh, 0, BLUE, 0.16 * a)
        box(c, 924.7, 618.1 - hh, 41.5, hh, 0, BLUE, a, 1.35)
    c.restore()
    x, y = pathpos(
        t,
        [
            (8.1, 859, 430),
            (8.43, 865, 427),
            (9.37, *mid(G["tab"])),
            (9.66, *mid(G["tab"])),
            (10.62, 1396, 415),
            (10.72, 1396, 415),
            (11.36, 1335, 463),
        ],
        17,
    )
    pointer(c, x, y, t, [9.39, 10.65], 1.18 / s, enter(t, 8.13, 8.48) * (1 - ease(t, 10.93, 11.54)))
    c.restore()


def symbol(c, x, y, t):
    # Draw the same family of symbols as the live preview, directly on the stage.
    col = 0x51A7FF
    p = out(t, 14.04, 14.89)
    push(c, x, y)
    c.clipRect(R(-12, -60, 360 * p, 120))
    dot(c, 0, 0, 6, col)
    dot(c, 330, 0, 6, col)
    line(c, 0, 0, 114, 0, col, 4)
    line(c, 216, 0, 330, 0, col, 4)
    if t < 16.42:
        points = (
            [(114, 0), (122, 0)]
            + [(128 + i * 12, 20 * (-1) ** (i + 1)) for i in range(7)]
            + [(206, 0), (216, 0)]
        )
        c.drawPath(sk.Path.Polygon(points, False), paint(col, 1, 4))
    elif t < 17.06:
        for a, b in [(114, 154), (216, 176)]:
            line(c, a, 0, b, 0, col, 4)
            line(c, b, -30, b, 30, col, 4)
    else:
        box(c, 114, -26, 102, 52, 0, col, 1, 4)
        line(c, 165, -26, 165, 26, col, 4)
    c.restore()


def circuit(c, t):
    bg(c, "ink")
    enter_cam = out(t, 13.78, 14.87)
    glide = ease(t, 14.70, 16.13)
    leave = ease(t, 18.13, 19.57)
    x = 116 - 860 * leave
    symbol(c, x + 4, 362, t)
    reveal(c, "회로 소자를", x, 525, 96, t, 13.93, WHITE, 700, -0.03)
    reveal(c, "원하는 자리에.", x, 646, 96, t, 14.14, 0x59ADFF, 700, -0.03)
    # Orbit the front of the circuit sheet, then ease back to the entire design.
    z = mix(mix(1.61, 1.89, glide) + 0.034 * (t - 15.4), 1.44, leave)
    w = mix(1245, 2040, leave)
    h = mix(902, 1250, leave)
    project(
        c,
        mix(1394 + 245 * (1 - enter_cam), 960, leave),
        540,
        w,
        h,
        3 * (1 - glide),
        -6 * (1 - glide),
        1.3 * (1 - glide),
    )
    pane(
        c,
        -w * 0.5,
        -h * 0.5,
        w,
        h,
        26,
        0.8,
    )
    cx = mix(481, 406, glide)
    cy = mix(370, 361, glide)
    cx = mix(cx, 702, leave)
    cy = mix(cy, 464, leave)
    c.scale(z, z)
    c.translate(-cx, -cy)
    shot = "start"
    for when, name in [
        (15.18, "menu"),
        (15.94, "resistor"),
        (16.42, "capacitor"),
        (17.06, "diode"),
        (17.80, "inserted"),
        (18.65, "clean"),
    ]:
        if t >= when:
            shot = name
    if 15.18 <= t < 15.33:
        still(c, "circuit/start")
        still(c, "circuit/menu", out(t, 15.18, 15.33))
    else:
        still(c, "circuit/" + shot)
    x, y = pathpos(
        t,
        [
            (14.27, 644, 455),
            (15.14, *C["wire"]),
            (15.36, *C["wire"]),
            (16.02, *C["resistor"]),
            (16.19, *C["resistor"]),
            (16.62, *C["capacitor"]),
            (16.86, *C["capacitor"]),
            (17.28, *C["diode"]),
            (17.92, *C["diode"]),
            (18.8, 463, 275),
        ],
        11,
    )
    pointer(c, x, y, t, [15.18, 17.8], 1.14 / z, enter(t, 14.21, 14.53) * (1 - ease(t, 18.10, 18.69)))
    c.restore()
    c.restore()


def world(c, t):
    bg(c, "ink")
    p = out(t, 19.83, 20.88)
    q = ease(t, 22.48, 23.64)
    e = ease(t, 23.51, 24.30)
    caption(c, t, 19.91, 142, [("지도 위의 점은 ", False), ("드래그로 이동", True)], 72, 22.50, True)
    z = mix(mix(2.47, 1.86, p) + 0.052 * (t - 20.2), 1.053, q)
    export_z = 3.28 + 0.12 * (t - 24.3)
    z = mix(z, export_z, e)
    cx = mix(702, 720, q)
    cy = mix(464, 450, q)
    vx = mix(960, 1760 - (1440 - cx) * export_z, e)
    vy = mix(mix(540, 612, p), 549, q)
    vy = mix(vy, 210 + cy * export_z, e)
    aim(c, cx, cy, z, vx, vy)
    # Extend the full screen UI around the zoomed artboard only as the camera retreats.
    xx = mix(316, 0, q)
    yy = mix(258, 0, q)
    width = mix(772, 1440, q)
    height = mix(412, 900, q)
    pane(c, xx, yy, width, height, 4 + 15 * q, 1 / z)
    name = (
        "original"
        if t < 22.33
        else "final"
        if t < 22.77
        else "deselected"
        if t < 24.35
        else "export"
        if t < 24.87
        else "hover"
    )
    still(c, "map/" + name)
    start = M["start"]
    end = M["end"]
    frame = M["frames"][round(60 * ease(t, 21.04, 22.30))]
    if 21.04 <= t < 22.33:
        rect = M["clip"]
        im = load(ASSETS / "map" / frame["file"])
        # Keep the real-time preview in its own image at the editor's subpixel origin.
        image(c, im, rect["x"], rect["y"], rect["width"], rect["height"])
    c.restore()
    if t < 21.04:
        x, y = pathpos(t, [(20.18, 762, 539), (21.02, start["x"], start["y"])], 20)
    elif t < 22.33:
        x, y = frame["x"], frame["y"]
    else:
        x, y = pathpos(
            t,
            [
                (22.33, end["x"], end["y"]),
                (22.81, 842, 490),
                (23.28, 1080, 284),
                (24.29, 1368, 28),
                (24.48, 1368, 28),
                (25.04, 1346, 100),
                (25.43, 1346, 100),
            ],
            14,
        )
    pointer(
        c,
        x,
        y,
        t,
        [21.04, 22.32, 24.35, 25.28],
        1.16 / z,
        enter(t, 20.06, 20.40) * (1 - ease(t, 25.31, 25.58)),
    )
    c.restore()


def output(c, t):
    # A mounted print of the actual exported document. The loupe uses the
    # vector rendered at 9x, independent of the editor chrome and zoom.
    if t < 25.90:
        world(c, min(t, 25.71))
        bg(c, "paper", ease(t, 25.34, 25.90))
    else:
        bg(c, "paper")
    p = out(t, 25.34, 26.33)
    q = ease(t, 27.45, 28.19)
    tx = 118 - q * 995
    reveal(c, "확대해도", tx, 503, 118, t, 25.60, INK, 700, -0.035)
    reveal(c, "선명한 SVG.", tx, 644, 118, t, 25.74, BLUE, 700, -0.035)
    im = load(ASSETS / "map/print.png")
    cx = 1402 + 223 * (1 - p) - 21 * (t - 26.4) + 1200 * q
    cy = 537 - 23 * (t - 26.4) - 38 * (1 - p) - 460 * q
    scale = (0.08 + 1.00 * p + 0.026 * (t - 26.5)) * (1 + 0.5 * q)
    project(
        c, cx, cy, 1170 * scale, 682 * scale, -8 + 5 * p, -20 + 3 * p, 12 * (1 - p) - 7.2 + q * 14, 2600
    )
    c.scale(scale, scale)
    if p < 0.88:
        c.saveLayerAlpha(None, int(255 * clamp(p / 0.88)))
    shadow(c, -585, -341, 1170, 682, 9, 1.5, 0x102351, 1.26)
    box(c, -585, -335, 1170, 682, 9, 0xB7C6D9)
    box(c, -585, -341, 1170, 682, 9, 0xFEFEFE)
    image(c, im, -544, -286.92, 1088, 573.84)
    gradient(c, [(-585, -341), (320, 285)], [0x14FFFFFF, 0x00FFFFFF, 0x081A4D92])
    if p < 0.88:
        c.restore()
    start = out(t, 26.04, 26.66)
    follow = ease(t, 26.07, 27.85)
    radius = (191 + 14 * follow) * start
    mx = mix(-145, -53, follow)
    my = mix(13, -82, follow)
    if radius > 0.1:
        c.drawCircle(mx, my + 12, radius, paint(0x092251, 0.24, blur=19))
        dot(c, mx, my, radius + 6, WHITE)
        c.save()
        c.clipPath(sk.Path().addCircle(mx, my, radius), True)
        magnify = 1 + 2.25 * start + 0.24 * follow
        c.translate(mx, my)
        c.scale(magnify, magnify)
        c.translate(-mx, -my)
        image(c, im, -544, -286.92, 1088, 573.84)
        c.restore()
        dot(c, mx, my, radius, BLUE, 1, 3.5)
    c.restore()


def finish(c, t):
    bg(c, "end")
    a = out(t, 27.80, 28.42)
    move = ease(t, 28.41, 29.45)
    size = mix(228, 144, move)
    wordsize = 140
    word = "Figure Studio"
    ww = shape(word, wordsize, 700, -0.042)[1]
    width = 144 + 42 + ww
    x = mix(960 - size / 2, (W - width) / 2, move)
    y = mix(540 - size / 2, 480 - size / 2, move)
    # Construction guides echo the editor's blue vector handles.
    guide = enter(t, 27.78, 28.18) * (1 - ease(t, 28.5, 29.25))
    if guide > 0:
        dist = 300 + 610 * a
        for off in [0, 6 / 22, 1]:
            line(c, x + size * off, 540 - dist, x + size * off, 540 + dist, BLUE, 1.4, 0.32 * guide)
            line(c, 960 - dist, y + size * off, 960 + dist, y + size * off, BLUE, 1.4, 0.32 * guide)
        select(c, x, y, size, size, guide, 2.7)
    b = out(t, 28.21, 28.68)
    if a > 0.01:
        c.save()
        clip(c, x - 4, y - 4, size + 8, size + 8)
        mark(c, x + (1 - a) * 0.73 * size, y - (1 - a) * size, size, BLUE, b)
        c.restore()
    if move > 0:
        c.save()
        clip(c, x + size + 15, y - 20, move * (ww + 38), 214)
        text(c, word, x + size + 42 - (1 - move) * 24, y + 117, wordsize, 700, INK, -0.042)
        c.restore()
    reveal(c, "수능 탐구 도판 편집기", 960, 667, 48, t, 29.30, 0x414F64, 550, -0.035, 0.5, 0.79)


def wipe(c, t, start, end, left, right):
    # A slash taken from the angle of the F.
    x = mix(2310, -540, ease(t, start, end))
    w = 122 * sin(pi * u(t, start, end))
    edge = sk.Path.Polygon([(x + 375, -1), (3100, -1), (3100, 1081), (x - 375, 1081)], True)
    left(c, t)
    c.save()
    c.clipPath(edge, True)
    right(c, t)
    c.restore()
    c.drawPath(
        sk.Path.Polygon([(x + 375, -1), (x + 375 + w, -1), (x - 375 + w, 1081), (x - 375, 1081)], True),
        paint(BLUE),
    )


def compose(c, t):
    if t < 3.69:
        opening(c, t)
    elif t < 7.76:
        library(c, t)
    elif t < 13.62:
        chart(c, t)
    elif t < 14.26:
        wipe(c, t, 13.62, 14.26, chart, circuit)
    elif t < 19.88:
        circuit(c, t)
    elif t < 25.34:
        world(c, t)
    elif t < 27.72:
        output(c, t)
    elif t < 28.15:
        output(c, t)
        c.saveLayerAlpha(None, round(255 * ease(t, 27.72, 28.15)))
        finish(c, t)
        c.restore()
    else:
        finish(c, t)


# The only shots requiring a longer shutter are rapid camera moves.
FAST = [
    (0, 0.75),
    (3.46, 4.34),
    (5.15, 5.91),
    (7.38, 8.45),
    (9.62, 10.45),
    (12.58, 13.54),
    (13.7, 14.20),
    (18.2, 19.45),
    (22.55, 23.52),
    (23.6, 24.25),
    (25.37, 26.04),
    (27.53, 28.15),
]
CUTS = [0, 240, 480, 812, 1193, 1521, 1680, 1920]


def render_part(idx):
    a, b = CUTS[idx : idx + 2]
    target = ASSETS / f"film-{idx}.mp4"
    start = time.monotonic()
    # Encode the plates independently at lossless-looking quality, then remux.
    cmd = [
        FF,
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgba",
        "-s",
        "3840x2160",
        "-framerate",
        str(RATE),
        "-i",
        "pipe:0",
        "-an",
        "-vf",
        "scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p",
        "-filter_threads",
        "2",
        "-c:v",
        "libx264",
        "-threads",
        "3",
        "-preset",
        "veryfast",
        "-crf",
        "15",
        "-profile:v",
        "high",
        "-colorspace",
        "bt709",
        "-color_primaries",
        "bt709",
        "-color_trc",
        "bt709",
        "-g",
        "120",
        "-video_track_timescale",
        "60000",
        str(target),
    ]
    data = np.empty((2160, 3840, 4), np.uint8)
    s = sk.Surface(
        data, colorType=sk.ColorType.kRGBA_8888_ColorType, alphaType=sk.AlphaType.kPremul_AlphaType
    )
    c = s.getCanvas()
    c.scale(2, 2)
    sub, extra = surface(W, H, 2)
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as proc:
        for f in range(a, b):
            t = f / RATE
            # Integrate the moving camera over a 90 degree shutter. Use more
            # time samples for sweeping diagonal lines and high-contrast type.
            n = 1
            if any(begin < t < end for begin, end in FAST):
                n = 6
                if (
                    3.54 < t < 4.15
                    or 7.46 < t < 7.87
                    or 13.76 < t < 14.12
                    or 23.65 < t < 24.15
                    or 27.62 < t < 27.98
                ):
                    n = 10
            dt = 0.25 / RATE / n
            first = t - dt * (n - 1) * 0.5
            compose(c, first)
            for k in range(1, n):
                compose(extra, first + k * dt)
                c.save()
                c.resetMatrix()
                c.drawImage(
                    sub.makeImageSnapshot(), 0, 0, sk.SamplingOptions(), paint(WHITE, 1 / (k + 1))
                )
                c.restore()
            assert c.getSaveCount() == 1
            proc.stdin.write(memoryview(data))
            if (f - a) % 100 == 99:
                print(f"Part {idx}  {f - a + 1}/{b - a}  {time.monotonic() - start:.1f}s", flush=True)
        proc.stdin.close()
        if proc.wait() != 0:
            raise RuntimeError(f"Encoding part {idx} failed")
    print(f"Part {idx} finished, {b - a} frames in {time.monotonic() - start:.1f}s", flush=True)
    return target


def join():
    source = ASSETS / "clips.txt"
    source.write_text(
        "".join(
            f"file 'film-{idx}.mp4'\nduration {(b - a) / RATE:.6f}\n"
            for idx, (a, b) in enumerate(pairwise(CUTS))
        )
    )
    title = [
        "-metadata",
        "title=Figure Studio | 수능 탐구 도판 편집기",
        "-metadata",
        "comment=Figure Studio. Original soundtrack. World map geometry by Natural Earth, distributed via world-atlas.",
    ]
    master = HERE / "Figure-Studio-4K.mp4"
    subprocess.run(
        [
            FF,
            "-v",
            "error",
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(source),
            "-i",
            str(ASSETS / "mix.wav"),
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-c:v",
            "copy",
            "-c:a",
            "aac",
            "-b:a",
            "256k",
            "-ar",
            "48000",
            "-movflags",
            "+faststart",
            *title,
            str(master),
        ],
        check=True,
    )
    subprocess.run(
        [
            FF,
            "-v",
            "error",
            "-y",
            "-i",
            str(master),
            "-vf",
            "scale=1920:1080:flags=lanczos+accurate_rnd",
            "-c:v",
            "libx264",
            "-profile:v",
            "high",
            "-crf",
            "15",
            "-preset",
            "medium",
            "-pix_fmt",
            "yuv420p",
            "-g",
            "120",
            "-colorspace",
            "bt709",
            "-color_primaries",
            "bt709",
            "-color_trc",
            "bt709",
            "-c:a",
            "copy",
            "-movflags",
            "+faststart",
            *title,
            str(HERE / "Figure-Studio.mp4"),
        ],
        check=True,
    )


def poster():
    s, c = surface(W, H, 2)
    compose(c, 2.42)
    s.makeImageSnapshot().save(str(HERE / "Figure-Studio.png"), sk.kPNG)


if __name__ == "__main__":
    from concurrent.futures import ProcessPoolExecutor

    parser = argparse.ArgumentParser()
    parser.add_argument("--jobs", type=int, default=4)
    parser.add_argument("--parts", nargs="+", type=int, choices=range(7))
    parser.add_argument("--join", action="store_true")
    parser.add_argument("--stills", nargs="+", type=float)
    opts = parser.parse_args()
    if opts.stills:
        for t in opts.stills:
            s, c = surface(W, H)
            compose(c, t)
            s.makeImageSnapshot().save(str(ASSETS / f"{t:g}.jpg"), sk.kJPEG, 96)
    else:
        if not opts.join:
            with ProcessPoolExecutor(max_workers=opts.jobs) as pool:
                list(pool.map(render_part, opts.parts or range(len(CUTS) - 1)))
        poster()
        if opts.join or not opts.parts:
            from sound import mixdown

            mixdown(ASSETS, KEYS)
            join()
