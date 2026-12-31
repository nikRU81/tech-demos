"""Procedural pixel art for the spaceport map. No image model is used."""

from __future__ import annotations

import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

MAP_W = 1280
MAP_H = 720

PADS = (
    {"id": "pad-a", "x": 340, "y": 430, "r": 78},
    {"id": "pad-b", "x": 700, "y": 470, "r": 86},
    {"id": "pad-c", "x": 1020, "y": 410, "r": 74},
)

APRON_TOP = 268
SHORE = 552
WATER_TOP = 568


def _rgba(rgb: np.ndarray, alpha: np.ndarray) -> Image.Image:
    out = np.zeros((*alpha.shape, 4), np.uint8)
    out[..., :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    out[..., 3] = np.clip(alpha, 0, 255).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def _px(draw: ImageDraw.ImageDraw, x: int, y: int, color: tuple[int, int, int, int], s: int = 1) -> None:
    draw.rectangle((x, y, x + s - 1, y + s - 1), fill=color)


def draw_sky() -> Image.Image:
    h, w = MAP_H, MAP_W
    rgb = np.zeros((h, w, 3), np.float32)
    bands = (
        (0, 70, (62, 108, 168)),
        (70, 130, (92, 138, 186)),
        (130, 180, (132, 164, 196)),
        (180, 230, (168, 184, 196)),
        (230, h, (150, 158, 150)),
    )
    for y0, y1, color in bands:
        rgb[y0:y1] = color
    img = _rgba(rgb, np.full((h, w), 255, np.uint8))
    draw = ImageDraw.Draw(img)
    hills = (
        ((0, 214), (90, 188), (160, 176), (240, 190), (310, 198), (390, 172), (470, 168), (560, 186), (640, 192), (730, 166), (820, 160), (910, 180), (980, 188), (1060, 168), (1140, 170), (1220, 186), (1280, 196), (1280, 250), (0, 250)),
        ((0, 232), (80, 214), (140, 206), (210, 220), (280, 224), (370, 204), (450, 198), (540, 216), (620, 220), (710, 202), (790, 200), (880, 218), (960, 222), (1040, 206), (1120, 204), (1200, 220), (1280, 226), (1280, 262), (0, 262)),
        ((0, 248), (100, 234), (180, 228), (270, 242), (360, 246), (450, 230), (540, 226), (640, 240), (740, 244), (830, 230), (920, 228), (1010, 242), (1100, 246), (1190, 234), (1280, 232), (1280, 274), (0, 274)),
    )
    colors = ((132, 146, 152, 255), (104, 120, 116, 255), (78, 92, 84, 255))
    ridges = ((156, 168, 172, 255), (128, 142, 132, 255), (98, 112, 100, 255))
    for poly, color, ridge in zip(hills, colors, ridges):
        draw.polygon(poly, fill=color)
        draw.line(poly[: len(poly) - 2], fill=ridge, width=2)
    for x, y in ((120, 214), (300, 206), (520, 210), (760, 204), (990, 214), (1180, 208)):
        draw.polygon([(x, y), (x + 6, y - 14), (x + 12, y)], fill=(62, 78, 68, 255))
    draw.ellipse((1048, 42, 1124, 118), fill=(236, 214, 150, 255))
    draw.ellipse((1060, 54, 1112, 106), fill=(248, 232, 176, 255))
    for x, y, ww in ((180, 48, 70), (420, 36, 90), (760, 58, 64)):
        draw.rectangle((x, y, x + ww, y + 8), fill=(214, 222, 228, 255))
        draw.rectangle((x + 12, y - 6, x + ww - 10, y + 2), fill=(226, 232, 236, 255))
    return img


def _slab_grid(draw: ImageDraw.ImageDraw) -> None:
    for y in range(APRON_TOP, SHORE, 16):
        draw.line((0, y, MAP_W, y), fill=(118, 116, 108, 255), width=1)
    for x in range(0, MAP_W, 24):
        draw.line((x, APRON_TOP, x, SHORE), fill=(124, 122, 114, 255), width=1)
    for y in range(APRON_TOP + 8, SHORE, 32):
        for x in range(8, MAP_W, 48):
            draw.point((x, y), fill=(146, 142, 132, 255))


def _hazard(draw: ImageDraw.ImageDraw, box: tuple[int, int, int, int]) -> None:
    x0, y0, x1, y1 = box
    draw.rectangle(box, fill=(42, 42, 40, 255))
    stripe = 10
    x = x0 - (y1 - y0)
    while x < x1:
        draw.polygon([(x, y1), (x + stripe, y1), (x + stripe + (y1 - y0), y0), (x + (y1 - y0), y0)], fill=(214, 168, 42, 255))
        x += stripe * 2


def draw_terrain() -> Image.Image:
    h, w = MAP_H, MAP_W
    rgb = np.zeros((h, w, 3), np.float32)
    rgb[:] = (132, 130, 122)
    alpha = np.zeros((h, w), np.uint8)
    alpha[APRON_TOP:SHORE, :] = 255
    img = _rgba(rgb, alpha)
    draw = ImageDraw.Draw(img)
    _slab_grid(draw)
    draw.rectangle((0, 292, w, 318), fill=(108, 106, 100, 255))
    draw.rectangle((0, 300, w, 304), fill=(214, 196, 72, 255))
    draw.rectangle((48, 500, 1232, 528), fill=(96, 98, 94, 255))
    draw.line((48, 500, 1232, 500), fill=(214, 196, 72, 255), width=2)
    draw.line((48, 528, 1232, 528), fill=(214, 196, 72, 255), width=2)
    for x in range(70, 1220, 36):
        draw.rectangle((x, 510, x + 16, 518), fill=(220, 220, 210, 255))
    draw.rectangle((612, 318, 652, 500), fill=(100, 102, 98, 255))
    draw.line((632, 318, 632, 500), fill=(220, 220, 210, 255), width=2)
    for pad in PADS:
        x, y, r = pad["x"], pad["y"], pad["r"]
        draw.polygon(
            [(x - 18, y + int(r * 0.42)), (x + 18, y + int(r * 0.42)), (x + 28, y + int(r * 0.42) + 36), (x - 28, y + int(r * 0.42) + 36)],
            fill=(72, 70, 66, 255),
        )
        _hazard(draw, (x - 34, y + int(r * 0.42) + 8, x + 34, y + int(r * 0.42) + 20))
    _bunker(draw, 150, 330)
    _tank_farm(draw, 860, 318)
    _radar(draw, 1120, 300)
    return img


def _bunker(draw: ImageDraw.ImageDraw, x: int, y: int) -> None:
    draw.rectangle((x, y, x + 118, y + 62), fill=(78, 82, 76, 255))
    draw.rectangle((x + 2, y + 2, x + 116, y + 60), outline=(96, 100, 94, 255))
    draw.polygon([(x - 8, y), (x + 59, y - 22), (x + 126, y)], fill=(62, 66, 62, 255))
    draw.line((x - 8, y, x + 59, y - 22), fill=(110, 114, 108, 255), width=2)
    draw.rectangle((x + 8, y + 10, x + 110, y + 18), fill=(54, 58, 54, 255))
    draw.rectangle((x + 12, y + 12, x + 28, y + 16), fill=(196, 72, 48, 255))
    for i, wx in enumerate((x + 14, x + 40, x + 66, x + 92)):
        draw.rectangle((wx, y + 28, wx + 16, y + 46), fill=(36, 48, 52, 255))
        draw.rectangle((wx + 2, y + 30, wx + 14, y + 44), fill=(168, 196, 150, 255) if i % 2 == 0 else (120, 150, 118, 255))
        draw.line((wx + 8, y + 30, wx + 8, y + 44), fill=(36, 48, 52, 255))
    draw.rectangle((x + 48, y + 40, x + 70, y + 62), fill=(42, 44, 42, 255))
    draw.rectangle((x + 52, y + 44, x + 66, y + 58), fill=(58, 62, 58, 255))
    draw.rectangle((x + 86, y - 16, x + 92, y), fill=(70, 74, 72, 255))


def _tank_farm(draw: ImageDraw.ImageDraw, x: int, y: int) -> None:
    for i, tx in enumerate((x, x + 46, x + 92)):
        draw.ellipse((tx, y + 8, tx + 36, y + 22), fill=(176, 174, 166, 255))
        draw.rectangle((tx, y + 14, tx + 36, y + 52), fill=(168, 166, 158, 255))
        draw.ellipse((tx, y + 44, tx + 36, y + 58), fill=(150, 148, 140, 255))
        draw.rectangle((tx + 4, y + 24, tx + 32, y + 30), fill=(164, 72, 48, 255))
        draw.rectangle((tx + 16, y - 6, tx + 20, y + 10), fill=(90, 92, 88, 255))
        draw.line((tx + 6, y + 16, tx + 6, y + 50), fill=(196, 194, 186, 255))
        draw.rectangle((tx + 28, y + 18, tx + 34, y + 22), fill=(70, 74, 72, 255))
    draw.rectangle((x - 8, y + 58, x + 140, y + 64), fill=(70, 72, 68, 255))
    draw.line((x + 18, y + 52, x + 120, y + 52), fill=(88, 96, 92, 255), width=3)
    draw.line((x + 18, y + 36, x + 18, y + 52), fill=(88, 96, 92, 255), width=2)
    draw.line((x + 110, y + 36, x + 110, y + 52), fill=(88, 96, 92, 255), width=2)
    draw.rectangle((x - 4, y + 64, x + 136, y + 70), fill=(58, 60, 56, 255))
    for px in range(x, x + 130, 16):
        draw.rectangle((px, y + 64, px + 2, y + 74), fill=(80, 82, 78, 255))
    draw.line((x - 4, y + 62, x + 136, y + 62), fill=(150, 154, 148, 255))


def _radar(draw: ImageDraw.ImageDraw, x: int, y: int) -> None:
    draw.rectangle((x + 16, y + 28, x + 24, y + 70), fill=(70, 74, 72, 255))
    draw.ellipse((x, y, x + 42, y + 28), outline=(190, 194, 188, 255), width=3)
    draw.pieslice((x + 4, y + 4, x + 38, y + 24), 200, 340, fill=(150, 158, 154, 255))
    draw.line((x + 21, y + 14, x + 40, y + 4), fill=(220, 220, 210, 255), width=2)


def draw_water() -> Image.Image:
    h, w = MAP_H, MAP_W
    rgb = np.zeros((h, w, 3), np.float32)
    alpha = np.zeros((h, w), np.uint8)
    for y in range(WATER_TOP, h):
        t = (y - WATER_TOP) / max(1, h - WATER_TOP)
        rgb[y, :] = (22 + 10 * t, 78 + 16 * (1 - t), 102 + 10 * (1 - t))
        alpha[y, :] = 255
        if y % 7 == 0:
            rgb[y, :] = (rgb[y, :] + np.array([18, 22, 16])).clip(0, 255)
    img = _rgba(rgb, alpha)
    draw = ImageDraw.Draw(img)
    draw.rectangle((0, SHORE, w, WATER_TOP), fill=(92, 86, 74, 255))
    draw.line((0, WATER_TOP, w, WATER_TOP), fill=(186, 206, 196, 255), width=2)
    rng = np.random.default_rng(7)
    for _ in range(46):
        x = int(rng.integers(8, w - 20))
        y = int(rng.integers(SHORE - 2, WATER_TOP + 6))
        rw = int(rng.integers(8, 22))
        rh = int(rng.integers(5, 12))
        shade = int(rng.integers(70, 110))
        draw.ellipse((x, y, x + rw, y + rh), fill=(shade, shade - 6, shade - 14, 255))
        draw.ellipse((x + 2, y + 1, x + rw - 4, y + rh - 4), fill=(shade + 24, shade + 16, shade + 6, 255))
    for y in range(WATER_TOP + 8, h - 8, 11):
        shade = 150 + (y % 22)
        for x in range(12, w - 20, 36):
            draw.arc((x + (y % 18), y, x + 26 + (y % 18), y + 7), 200, 340, fill=(shade, 196, 206, 200), width=1)
            draw.arc((x + 10, y + 4, x + 30, y + 10), 20, 160, fill=(40, 96, 118, 160), width=1)
    return img


def _tower(draw: ImageDraw.ImageDraw, x: int, base: int, height: int) -> None:
    top = base - height
    draw.rectangle((x, top, x + 8, base), fill=(78, 82, 88, 255))
    draw.rectangle((x + 24, top, x + 32, base), fill=(78, 82, 88, 255))
    draw.rectangle((x + 2, top, x + 4, base), fill=(150, 154, 160, 255))
    draw.rectangle((x + 26, top, x + 28, base), fill=(150, 154, 160, 255))
    for y in range(top + 6, base - 4, 12):
        draw.line((x + 4, y, x + 28, y + 10), fill=(132, 138, 144, 255), width=2)
        draw.line((x + 28, y, x + 4, y + 10), fill=(108, 114, 120, 255), width=2)
        draw.line((x, y, x + 32, y), fill=(168, 172, 178, 255), width=1)
        draw.rectangle((x - 2, y - 1, x + 2, y + 2), fill=(90, 94, 98, 255))
    draw.rectangle((x - 6, top - 6, x + 38, top + 6), fill=(58, 62, 68, 255))
    draw.rectangle((x - 4, top - 4, x + 36, top), fill=(120, 124, 130, 255))
    draw.rectangle((x + 12, top - 30, x + 18, top - 6), fill=(70, 74, 78, 255))
    draw.ellipse((x + 9, top - 38, x + 21, top - 26), fill=(196, 48, 42, 255))
    draw.rectangle((x + 32, base - 42, x + 62, base - 34), fill=(110, 114, 118, 255))
    draw.rectangle((x + 32, base - 40, x + 62, base - 38), fill=(168, 172, 176, 255))
    draw.rectangle((x + 56, base - 54, x + 62, base - 28), fill=(96, 100, 104, 255))
    draw.line((x + 16, top + 8, x - 18, base - 8), fill=(86, 90, 96, 255), width=2)


def draw_pads() -> Image.Image:
    img = Image.new("RGBA", (MAP_W, MAP_H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    for pad in PADS:
        x, y, r = pad["x"], pad["y"], int(pad["r"])
        draw.ellipse((x - r - 4, y - int(r * 0.46), x + r + 4, y + int(r * 0.46)), fill=(48, 50, 54, 255))
        draw.ellipse((x - r, y - int(r * 0.42), x + r, y + int(r * 0.42)), fill=(68, 70, 74, 255))
        draw.ellipse((x - r + 6, y - int(r * 0.42) + 4, x + r - 6, y + int(r * 0.42) - 4), outline=(206, 176, 64, 255), width=3)
        draw.ellipse((x - r + 16, y - int(r * 0.28), x + r - 16, y + int(r * 0.28)), outline=(110, 114, 118, 255), width=2)
        draw.ellipse((x - r + 26, y - int(r * 0.18), x + r - 26, y + int(r * 0.18)), outline=(86, 90, 94, 255), width=1)
        draw.ellipse((x - 18, y - 8, x + 18, y + 8), fill=(34, 36, 40, 255))
        draw.ellipse((x - 10, y - 4, x + 10, y + 4), fill=(22, 22, 24, 255))
        draw.arc((x - 22, y - 10, x + 22, y + 10), 200, 340, fill=(160, 120, 48, 255), width=2)
        for ang in range(0, 360, 45):
            rad = math.radians(ang)
            lx = int(x + math.cos(rad) * (r - 10))
            ly = int(y + math.sin(rad) * (r * 0.34))
            draw.rectangle((lx - 2, ly - 2, lx + 2, ly + 2), fill=(236, 206, 96, 255))
        _tower(draw, x + r - 8, y - 4, 78)
        mast_x = x - r + 6
        draw.rectangle((mast_x, y - 96, mast_x + 4, y - 8), fill=(78, 82, 86, 255))
        draw.polygon([(mast_x - 6, y - 96), (mast_x + 2, y - 112), (mast_x + 10, y - 96)], fill=(168, 172, 176, 255))
        draw.ellipse((mast_x - 2, y - 118, mast_x + 6, y - 110), fill=(210, 54, 46, 255))
    return img


def draw_foreground() -> Image.Image:
    img = Image.new("RGBA", (MAP_W, MAP_H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.rectangle((0, 676, MAP_W, MAP_H), fill=(36, 40, 38, 230))
    draw.rectangle((0, 668, MAP_W, 676), fill=(58, 62, 58, 255))
    for x in (70, 1190):
        draw.rectangle((x, 430, x + 8, 668), fill=(54, 58, 60, 255))
        draw.polygon([(x + 8, 438), (x + 46, 430), (x + 40, 448), (x + 8, 452)], fill=(188, 62, 46, 255))
        draw.polygon([(x + 8, 452), (x + 38, 448), (x + 34, 462), (x + 8, 464)], fill=(220, 220, 210, 255))
    draw.rectangle((560, 648, 760, 668), fill=(48, 52, 50, 240))
    for x in range(24, 1260, 70):
        draw.rectangle((x, 656, x + 3, 676), fill=(70, 74, 70, 255))
    return img


def draw_glow() -> Image.Image:
    img = Image.new("RGBA", (MAP_W, MAP_H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    for wx in (164, 190, 216, 242):
        draw.rectangle((wx, 358, wx + 16, 376), fill=(255, 214, 120, 220))
    for pad in PADS:
        x, y, r = pad["x"], pad["y"], int(pad["r"])
        draw.ellipse((x + r + 2, y - 122, x + r + 14, y - 110), fill=(255, 64, 48, 230))
        draw.ellipse((x - r + 2, y - 120, x - r + 12, y - 110), fill=(255, 72, 52, 230))
        for ang in range(0, 360, 45):
            rad = math.radians(ang)
            lx = int(x + math.cos(rad) * (r - 10))
            ly = int(y + math.sin(rad) * (r * 0.34))
            draw.ellipse((lx - 5, ly - 5, lx + 5, ly + 5), fill=(255, 196, 80, 160))
    return img


def draw_launch_frames() -> list[Image.Image]:
    frames: list[Image.Image] = []
    for i in range(16):
        img = Image.new("RGBA", (128, 256), (0, 0, 0, 0))
        draw = ImageDraw.Draw(img)
        lift = 0 if i < 4 else int((i - 3) * 10)
        top = 78 - lift
        cx = 64
        draw.polygon([(cx, top - 36), (cx - 16, top), (cx + 16, top)], fill=(206, 72, 48, 255))
        draw.polygon([(cx, top - 28), (cx - 8, top - 4), (cx + 8, top - 4)], fill=(232, 120, 78, 255))
        draw.rectangle((cx - 16, top, cx + 16, top + 36), fill=(228, 230, 232, 255))
        draw.rectangle((cx - 16, top + 36, cx + 16, top + 44), fill=(52, 58, 66, 255))
        draw.rectangle((cx - 16, top + 44, cx + 16, top + 108), fill=(236, 236, 232, 255))
        draw.rectangle((cx - 16, top + 62, cx + 16, top + 74), fill=(46, 86, 128, 255))
        draw.rectangle((cx - 16, top + 108, cx + 16, top + 118), fill=(58, 62, 68, 255))
        draw.rectangle((cx - 14, top + 118, cx + 14, top + 132), fill=(210, 212, 214, 255))
        draw.rectangle((cx - 22, top + 96, cx - 16, top + 112), fill=(70, 74, 78, 255))
        draw.rectangle((cx + 16, top + 96, cx + 22, top + 112), fill=(70, 74, 78, 255))
        draw.line((cx - 22, top + 100, cx - 16, top + 100), fill=(180, 184, 188, 255))
        draw.line((cx + 16, top + 100, cx + 22, top + 100), fill=(180, 184, 188, 255))
        if i < 6:
            draw.polygon([(cx - 16, top + 118), (cx - 34, top + 148), (cx - 16, top + 132)], fill=(176, 64, 46, 255))
            draw.polygon([(cx + 16, top + 118), (cx + 34, top + 148), (cx + 16, top + 132)], fill=(176, 64, 46, 255))
            draw.rectangle((cx - 30, top + 144, cx - 22, top + 150), fill=(48, 50, 54, 255))
            draw.rectangle((cx + 22, top + 144, cx + 30, top + 150), fill=(48, 50, 54, 255))
        flame = 0 if i < 2 else 12 + i * 8
        if flame:
            base = top + 132
            draw.polygon([(cx - 12, base), (cx, base + flame), (cx + 12, base)], fill=(255, 146, 36, 235))
            draw.polygon([(cx - 7, base), (cx, base + int(flame * 0.7)), (cx + 7, base)], fill=(255, 214, 92, 245))
            draw.polygon([(cx - 3, base), (cx, base + int(flame * 0.4)), (cx + 3, base)], fill=(255, 246, 210, 255))
        if i >= 3:
            smoke = 8 + (i - 3) * 3
            draw.ellipse((cx - 22, top + 136, cx + 22, top + 136 + smoke), fill=(176, 180, 184, 80))
        frames.append(img)
    return frames


def draw_sheet(frames: list[Image.Image], cols: int) -> Image.Image:
    w, h = frames[0].size
    rows = math.ceil(len(frames) / cols)
    sheet = Image.new("RGBA", (cols * w, rows * h), (0, 0, 0, 0))
    for i, frame in enumerate(frames):
        sheet.paste(frame, ((i % cols) * w, (i // cols) * h), frame)
    return sheet


def write_base(out: Path) -> dict:
    out.mkdir(parents=True, exist_ok=True)
    layers = {
        "sky": draw_sky(),
        "terrain": draw_terrain(),
        "water": draw_water(),
        "pads": draw_pads(),
        "foreground": draw_foreground(),
        "glow": draw_glow(),
    }
    for name, image in layers.items():
        image.save(out / f"{name}.png")
    launch = draw_launch_frames()
    launch_dir = out / "launch"
    launch_dir.mkdir(exist_ok=True)
    for i, frame in enumerate(launch):
        frame.save(launch_dir / f"launch_{i:02d}.png")
    draw_sheet(launch, 4).save(out / "launch-sheet.png")
    preview = Image.new("RGBA", (MAP_W, MAP_H), (0, 0, 0, 0))
    for name in ("sky", "terrain", "water", "pads", "foreground"):
        preview = Image.alpha_composite(preview, layers[name])
    preview.convert("RGB").save(out / "preview.png")
    return {"pads": list(PADS), "size": [MAP_W, MAP_H], "apron": [36, 268, 1244, 542]}
