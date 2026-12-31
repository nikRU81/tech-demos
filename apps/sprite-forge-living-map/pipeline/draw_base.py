"""Procedural base art for the spaceport map. No image model is used."""

from __future__ import annotations

import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

MAP_W = 1280
MAP_H = 720

PADS = (
    {"id": "pad-a", "x": 340, "y": 430, "r": 78},
    {"id": "pad-b", "x": 700, "y": 470, "r": 86},
    {"id": "pad-c", "x": 1020, "y": 410, "r": 74},
)


def _noise(rng: np.random.Generator, h: int, w: int, scale: float) -> np.ndarray:
    gh = max(2, int(h / scale) + 2)
    gw = max(2, int(w / scale) + 2)
    grid = rng.random((gh, gw))
    ys = np.linspace(0, gh - 1, h)
    xs = np.linspace(0, gw - 1, w)
    y0 = np.floor(ys).astype(int)
    x0 = np.floor(xs).astype(int)
    y1 = np.clip(y0 + 1, 0, gh - 1)
    x1 = np.clip(x0 + 1, 0, gw - 1)
    fy = (ys - y0)[:, None]
    fx = (xs - x0)[None, :]
    n00 = grid[y0[:, None], x0[None, :]]
    n01 = grid[y0[:, None], x1[None, :]]
    n10 = grid[y1[:, None], x0[None, :]]
    n11 = grid[y1[:, None], x1[None, :]]
    return (n00 * (1 - fx) + n01 * fx) * (1 - fy) + (n10 * (1 - fx) + n11 * fx) * fy


def _rgba(rgb: np.ndarray, alpha: np.ndarray) -> Image.Image:
    out = np.zeros((*alpha.shape, 4), np.uint8)
    out[..., :3] = np.clip(rgb, 0, 255).astype(np.uint8)
    out[..., 3] = np.clip(alpha, 0, 255).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def draw_sky(rng: np.random.Generator) -> Image.Image:
    h, w = MAP_H, MAP_W
    y = np.linspace(0, 1, h)[:, None]
    rgb = np.zeros((h, w, 3), np.float32)
    rgb[..., 0] = 78 + 40 * (1 - y) + 18 * _noise(rng, h, w, 48)
    rgb[..., 1] = 108 + 50 * (1 - y) + 14 * _noise(rng, h, w, 52)
    rgb[..., 2] = 148 + 40 * (1 - y) + 10 * _noise(rng, h, w, 40)
    img = _rgba(rgb, np.full((h, w), 255, np.uint8))
    draw = ImageDraw.Draw(img)
    for i, x in enumerate((90, 210, 980, 1140, 1220)):
        top = 70 + (i % 3) * 18
        draw.rectangle((x, top, x + 28, 250), fill=(62, 70, 82, 255))
        draw.rectangle((x + 6, top - 36, x + 22, top), fill=(78, 86, 96, 255))
        draw.polygon([(x - 8, top), (x + 14, top - 22), (x + 36, top)], fill=(54, 60, 70, 255))
    draw.ellipse((1080, 48, 1168, 136), fill=(214, 206, 176, 255))
    return img


def draw_terrain(rng: np.random.Generator) -> Image.Image:
    h, w = MAP_H, MAP_W
    n = _noise(rng, h, w, 28)
    rgb = np.zeros((h, w, 3), np.float32)
    rgb[..., 0] = 92 + 28 * n
    rgb[..., 1] = 96 + 22 * n
    rgb[..., 2] = 88 + 16 * n
    alpha = np.zeros((h, w), np.uint8)
    alpha[250:, :] = 255
    img = _rgba(rgb, alpha)
    draw = ImageDraw.Draw(img)
    draw.polygon([(0, 250), (180, 236), (420, 258), (700, 242), (980, 260), (1280, 248), (1280, 292), (0, 294)], fill=(70, 78, 64, 255))
    draw.rectangle((40, 500, 1240, 528), fill=(74, 76, 72, 255))
    draw.rectangle((620, 300, 660, 520), fill=(74, 76, 72, 255))
    draw.rectangle((180, 300, 250, 390), fill=(88, 84, 76, 255))
    draw.polygon([(170, 300), (215, 268), (260, 300)], fill=(64, 68, 72, 255))
    draw.rectangle((196, 330, 234, 390), fill=(42, 46, 50, 255))
    return img


def draw_water(rng: np.random.Generator) -> Image.Image:
    h, w = MAP_H, MAP_W
    n = _noise(rng, h, w, 18)
    rgb = np.zeros((h, w, 3), np.float32)
    rgb[..., 0] = 28 + 18 * n
    rgb[..., 1] = 78 + 22 * n
    rgb[..., 2] = 96 + 28 * n
    alpha = np.zeros((h, w), np.float32)
    yy, xx = np.mgrid[0:h, 0:w]
    canal = (yy > 560) & (yy < 690) & (xx > 40) & (xx < 1240)
    edge = np.clip(1 - np.minimum(yy - 560, 690 - yy) / 18, 0, 1)
    alpha[canal] = 230
    alpha *= 1 - 0.15 * edge
    return _rgba(rgb, alpha)


def draw_pads() -> Image.Image:
    img = Image.new("RGBA", (MAP_W, MAP_H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    for pad in PADS:
        x, y, r = pad["x"], pad["y"], pad["r"]
        draw.ellipse((x - r, y - r * 0.42, x + r, y + r * 0.42), fill=(58, 62, 68, 255))
        draw.ellipse((x - r + 8, y - r * 0.42 + 5, x + r - 8, y + r * 0.42 - 5), outline=(196, 168, 72, 255), width=3)
        draw.ellipse((x - 16, y - 8, x + 16, y + 8), fill=(36, 38, 42, 255))
        draw.rectangle((x - 3, y - r * 0.42 - 46, x + 3, y - r * 0.42), fill=(48, 52, 58, 255))
        draw.polygon([(x, y - r * 0.42 - 62), (x - 10, y - r * 0.42 - 46), (x + 10, y - r * 0.42 - 46)], fill=(168, 64, 48, 255))
    return img


def draw_foreground() -> Image.Image:
    img = Image.new("RGBA", (MAP_W, MAP_H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    draw.rectangle((0, 640, MAP_W, MAP_H), fill=(28, 32, 30, 210))
    for x in (80, 1180):
        draw.rectangle((x, 300, x + 18, 660), fill=(42, 46, 50, 255))
        draw.polygon([(x - 30, 310), (x + 9, 250), (x + 48, 310)], fill=(50, 54, 58, 255))
        draw.polygon([(x + 20, 340), (x + 78, 328), (x + 78, 352)], fill=(196, 72, 48, 255))
        draw.line((x + 20, 340, x + 20, 390), fill=(220, 220, 210, 255), width=2)
    draw.rectangle((560, 620, 760, 648), fill=(36, 40, 44, 230))
    return img


def draw_launch_frames() -> list[Image.Image]:
    frames: list[Image.Image] = []
    for i in range(16):
        img = Image.new("RGBA", (96, 220), (0, 0, 0, 0))
        draw = ImageDraw.Draw(img)
        lift = 0 if i < 4 else int((i - 3) * 9)
        body_top = 70 - lift
        draw.polygon([(48, body_top - 28), (36, body_top), (60, body_top)], fill=(214, 78, 52, 255))
        draw.rectangle((36, body_top, 60, body_top + 92), fill=(226, 228, 232, 255))
        draw.rectangle((36, body_top + 28, 60, body_top + 40), fill=(48, 92, 140, 255))
        draw.polygon([(36, body_top + 78), (22, body_top + 104), (36, body_top + 92)], fill=(168, 64, 48, 255))
        draw.polygon([(60, body_top + 78), (74, body_top + 104), (60, body_top + 92)], fill=(168, 64, 48, 255))
        flame = 8 + i * 7
        if i >= 2:
            draw.polygon(
                [(40, body_top + 92), (48, body_top + 92 + flame), (56, body_top + 92)],
                fill=(255, 168, 48, 230),
            )
            draw.polygon(
                [(43, body_top + 92), (48, body_top + 92 + int(flame * 0.62)), (53, body_top + 92)],
                fill=(255, 236, 180, 240),
            )
        if i >= 4:
            smoke = 10 + (i - 4) * 3
            draw.ellipse((30, body_top + 96, 66, body_top + 96 + smoke), fill=(180, 184, 188, 90))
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
    rng = np.random.default_rng(7)
    layers = {
        "sky": draw_sky(rng),
        "terrain": draw_terrain(rng),
        "water": draw_water(rng),
        "pads": draw_pads(),
        "foreground": draw_foreground(),
    }
    for name, image in layers.items():
        image.save(out / f"{name}.png")
    launch = draw_launch_frames()
    launch_dir = out / "launch"
    launch_dir.mkdir(exist_ok=True)
    for i, frame in enumerate(launch):
        frame.save(launch_dir / f"launch_{i:02d}.png")
    draw_sheet(launch, 8).save(out / "launch-sheet.png")
    preview = Image.new("RGBA", (MAP_W, MAP_H), (0, 0, 0, 0))
    for name in ("sky", "terrain", "water", "pads", "foreground"):
        preview = Image.alpha_composite(preview, layers[name])
    preview.convert("RGB").save(out / "preview.png")
    preview.filter(ImageFilter.SMOOTH).convert("RGB").save(out / "preview-soft.png")
    return {"pads": list(PADS), "size": [MAP_W, MAP_H]}
