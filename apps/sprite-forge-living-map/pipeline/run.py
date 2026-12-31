#!/usr/bin/env python3
"""Rebuild every committed asset from procedural art and Agent Sprite Forge stages."""

from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
APP = HERE.parent
VENDOR = HERE / "vendor" / "agent-sprite-forge" / "skills"
SPRITE = VENDOR / "generate2dsprite" / "scripts"
MAP = VENDOR / "generate2dmap" / "scripts"
VIDEO = VENDOR / "video2dsprite" / "scripts"
WORK = HERE / "work"
PUBLIC = APP / "public" / "assets"
COMMIT = "b04eff2879d7197150dc0cc62ced638d3f0ddeb8"
GROUND = 0.55

sys.path.insert(0, str(HERE))
sys.path.insert(0, str(SPRITE))
sys.path.insert(0, str(MAP))

from draw_base import PADS, write_base  # noqa: E402
import eight_ways as ew  # noqa: E402
import hd2d_pictures as hd  # noqa: E402
import solid_forms as sf  # noqa: E402


def run(args: list[str]) -> dict:
    done = subprocess.run(args, check=False, capture_output=True, text=True)
    if done.returncode != 0:
        raise RuntimeError(f"{' '.join(args)}\n{done.stderr or done.stdout}")
    line = done.stdout.strip().splitlines()[-1]
    return json.loads(line)


def fresh(path: Path) -> Path:
    if path.exists():
        shutil.rmtree(path)
    path.mkdir(parents=True)
    return path


def save_rgba(array: np.ndarray, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(array, "RGBA").save(path)


def encode_normal(normal: np.ndarray, alpha: np.ndarray) -> np.ndarray:
    out = np.zeros((*alpha.shape, 4), np.uint8)
    out[..., :3] = np.clip((normal * 0.5 + 0.5) * 255, 0, 255).astype(np.uint8)
    out[..., 3] = alpha
    return out


def layer_maps(image: Image.Image) -> tuple[Image.Image, Image.Image]:
    rgba = np.array(image.convert("RGBA"))
    rgb = rgba[..., :3].astype(np.float32)
    alpha = rgba[..., 3]
    filled = rgb.copy()
    filled[alpha == 0] = 96
    height = hd.height_map(filled)
    height = np.where(alpha > 0, height, 0)
    normal = hd.normals_of_height(height.astype(np.float32), strength=4.0)
    depth = np.zeros((*height.shape, 4), np.uint8)
    depth[..., :3] = np.round(height[..., None] * 255).astype(np.uint8)
    depth[..., 3] = 255
    nrm = np.zeros((*height.shape, 4), np.uint8)
    nrm[..., :3] = normal
    nrm[..., 3] = 255
    return Image.fromarray(depth, "RGBA"), Image.fromarray(nrm, "RGBA")


def export_actor(body_path: Path, out: Path) -> dict:
    body = ew.Body(body_path)
    _, foot = ew.canvas_of(body, GROUND)
    stand_poses = ew.poses_of(body, "stand")
    walk_poses = ew.poses_of(body, "walk")
    paint = ew.sides_to_paint(body)
    jobs = [(pose, side) for side in paint for pose in stand_poses + walk_poses]
    plans = ew.plans_of(body, jobs, GROUND)
    box = ew.box_round([plan.rgba[..., 3] > 0 for plan in plans], foot)
    width, height = box[2] - box[0], box[3] - box[1]
    anchor = [foot[0] - box[0], foot[1] - box[1]]
    limbs = [limb.joint for limb in body.limbs]
    head = ew.head_limbs(body)
    by_side: dict[str, dict[str, list[ew.Drawn]]] = {}
    index = 0
    for side in paint:
        stand = ew.cut(plans[index], box)
        index += 1
        drawn_stand = ew.Drawn(stand.rgba, stand.limb, stand.normal, (anchor[0], anchor[1]))
        idle = ew.breathing(drawn_stand, limbs, head)
        walk = []
        for _ in walk_poses:
            plan = ew.cut(plans[index], box)
            index += 1
            walk.append(ew.Drawn(plan.rgba, plan.limb, plan.normal, (anchor[0], anchor[1])))
        by_side[side] = {"idle": idle, "walk": walk}
    for side, source in ew.MIRRORED.items():
        by_side[side] = {
            "idle": [ew.in_mirror(item, limbs) for item in by_side[source]["idle"]],
            "walk": [ew.in_mirror(item, limbs) for item in by_side[source]["walk"]],
        }
    cols = 4 + len(walk_poses)
    rows = len(ew.SIDES)
    atlas = np.zeros((rows * height, cols * width, 4), np.uint8)
    normals = np.zeros_like(atlas)
    for row, side in enumerate(ew.SIDES):
        frames = by_side[side]["idle"] + by_side[side]["walk"]
        for col, frame in enumerate(frames):
            y, x = row * height, col * width
            atlas[y : y + height, x : x + width] = frame.rgba
            normals[y : y + height, x : x + width] = encode_normal(frame.normal, frame.rgba[..., 3])
    save_rgba(atlas, out / "atlas.png")
    save_rgba(normals, out / "atlas-n.png")
    south = by_side["s"]["idle"][0]
    save_rgba(south.rgba, out / "stand-s.png")
    meta = {
        "frameWidth": width,
        "frameHeight": height,
        "anchor": anchor,
        "directions": list(ew.SIDES),
        "idle": {"frames": 4, "ticks": list(ew.BREATH), "columns": [0, 1, 2, 3]},
        "walk": {"frames": len(walk_poses), "ticks": [ew.walk_facts(body)["beat"]] * len(walk_poses), "columns": list(range(4, cols))},
        "scale": 3,
        "ground": GROUND,
        "source": "eight_ways.plans_of, breathing, in_mirror",
    }
    (out / "actor.json").write_text(json.dumps(meta, indent=2) + "\n")
    return meta


def pack_idle_sheet(frames: list[Image.Image], path: Path) -> None:
    w, h = frames[0].size
    sheet = Image.new("RGBA", (w * 2, h * 2), (255, 0, 255, 255))
    for i, frame in enumerate(frames):
        cell = Image.new("RGBA", (w, h), (255, 0, 255, 255))
        cell.paste(frame, (0, 0), frame)
        sheet.paste(cell, ((i % 2) * w, (i // 2) * h))
    sheet.save(path)


def build_tank(form_path: Path, work: Path, public: Path) -> dict:
    form = sf.Form(form_path)
    solid = sf.bare(form)
    solid = solid._replace(chunk=sf.chunks_of(solid.v, 8, seed=4), look=form.plan.get("look", ""))
    npz = work / "tank.npz"
    sf.save_solid(solid, npz)
    show = run([sys.executable, str(SPRITE / "solid_forms.py"), "show", "--form", str(form_path), "--ground", "0.55", "--output-dir", str(work / "tank-show")])
    turned = run([
        sys.executable, str(SPRITE / "solid_forms.py"), "turn",
        "--solid", str(npz), "--count", "8", "--light", "flat", "--ground", "0.55",
        "--output-dir", str(work / "tank-turn"),
    ])
    broken = run([
        sys.executable, str(SPRITE / "solid_forms.py"), "break",
        "--solid", str(npz), "--count", "4", "--light", "flat", "--ground", "0.55",
        "--output-dir", str(work / "tank-break"),
    ])
    pieces_dir = public / "pieces"
    fresh(pieces_dir)
    shutil.copytree(work / "tank-break", pieces_dir, dirs_exist_ok=True)
    turn_dir = work / "tank-turn"
    frames = sorted((turn_dir / "frames").glob("*.png")) if (turn_dir / "frames").exists() else sorted(turn_dir.glob("*.png"))
    intact = None
    for candidate in frames:
        if "normal" not in candidate.name:
            intact = candidate
            break
    if intact is None:
        raise RuntimeError(f"turn wrote no frame in {turn_dir}")
    shutil.copy(intact, public / "tank.png")
    return {"show": show, "turn": turned, "break": broken, "intact": intact.name}


def main() -> None:
    if WORK.exists():
        shutil.rmtree(WORK)
    WORK.mkdir()
    if PUBLIC.exists():
        shutil.rmtree(PUBLIC)
    PUBLIC.mkdir(parents=True)

    base = write_base(WORK / "base")
    layers = PUBLIC / "layers"
    layers.mkdir()
    for name in ("sky", "terrain", "water", "pads", "foreground"):
        image = Image.open(WORK / "base" / f"{name}.png")
        image.save(layers / f"{name}.png")
        depth, normal = layer_maps(image)
        depth.save(layers / f"{name}-d.png")
        normal.save(layers / f"{name}-n.png")
    Image.open(WORK / "base" / "glow.png").save(layers / "glow.png")

    ways = run([
        sys.executable, str(SPRITE / "eight_ways.py"), "show",
        "--body", str(HERE / "forms" / "technician.json"),
        "--ground", str(GROUND),
        "--output-dir", str(WORK / "ways"),
    ])
    actor_dir = PUBLIC / "actor"
    actor_dir.mkdir()
    actor = export_actor(HERE / "forms" / "technician.json", actor_dir)
    shutil.copy(WORK / "ways" / "stand.png", actor_dir / "stand-sheet.png")
    shutil.copy(WORK / "ways" / "walk.png", actor_dir / "walk-sheet.png")

    idle_frames = []
    atlas = Image.open(actor_dir / "atlas.png")
    fw, fh = actor["frameWidth"], actor["frameHeight"]
    for col in range(4):
        idle_frames.append(atlas.crop((col * fw, 0, (col + 1) * fw, fh)))
    pack_idle_sheet(idle_frames, WORK / "idle-sheet.png")
    sliced = run([
        sys.executable, str(SPRITE / "generate2dsprite.py"), "process",
        "--input", str(WORK / "idle-sheet.png"),
        "--target", "asset",
        "--mode", "idle",
        "--key", "magenta",
        "--output-dir", str(WORK / "idle-sliced"),
    ])

    breath = run([
        sys.executable, str(VIDEO / "pixel_motion.py"), "breath",
        "--sprite", str(actor_dir / "stand-s.png"),
        "--name", "technician-breath",
        "--output-dir", str(WORK / "breath"),
        "--key", "none",
        "--no-package",
    ])

    launch_inputs = [str(WORK / "base" / "launch" / f"launch_{i:02d}.png") for i in range(16)]
    assembled = run([
        sys.executable, str(SPRITE / "assemble_frames.py"),
        "--input", *launch_inputs,
        "--duration", "80",
        "--key", "none",
        "--pixel-art",
        "--output-dir", str(WORK / "launch"),
    ])
    rocket = PUBLIC / "rocket"
    rocket.mkdir()
    launch_meta_src = json.loads((WORK / "launch" / "animation.json").read_text())
    atlas_name = next((WORK / "launch").glob("*.png"))
    for candidate in ("atlas.png", "sheet.png", "animation.png"):
        if (WORK / "launch" / candidate).exists():
            atlas_name = WORK / "launch" / candidate
            break
    shutil.copy(atlas_name, rocket / "launch.png")
    (rocket / "launch.json").write_text(json.dumps({
        "frames": 16,
        "durationMs": 80,
        "frameWidth": 128,
        "frameHeight": 256,
        "source": launch_meta_src,
    }, indent=2) + "\n")

    tank = build_tank(HERE / "forms" / "tank.json", WORK, PUBLIC)

    thumbs = PUBLIC / "pipeline"
    thumbs.mkdir()
    Image.open(WORK / "base" / "preview.png").save(thumbs / "base.png")
    Image.open(WORK / "idle-sheet.png").save(thumbs / "slice-in.png")
    shutil.copy(actor_dir / "walk-sheet.png", thumbs / "directions.png")
    shutil.copy(actor_dir / "stand-sheet.png", thumbs / "stand.png")
    Image.open(layers / "terrain-n.png").save(thumbs / "normals.png")
    Image.open(layers / "terrain-d.png").save(thumbs / "depth.png")
    look = WORK / "tank-break" / "look.png"
    if look.exists():
        shutil.copy(look, thumbs / "pieces.png")
    breath_preview = next((WORK / "breath").rglob("*.png"), None)
    if breath_preview:
        shutil.copy(breath_preview, thumbs / "breath.png")
    sliced_preview = next((WORK / "idle-sliced").rglob("*.png"), None)
    if sliced_preview:
        shutil.copy(sliced_preview, thumbs / "sliced.png")

    manifest = {
        "asfCommit": COMMIT,
        "artSource": "code",
        "route": "no-route",
        "map": base,
        "actor": actor,
        "stages": [
            {"id": "base", "title": "Базовый кадр", "tool": "pipeline/draw_base.py", "thumb": "pipeline/base.png", "params": {"size": base["size"], "seed": 7}},
            {"id": "slice", "title": "Нарезка", "tool": "generate2dsprite.py process, assemble_frames.py", "thumb": "pipeline/sliced.png", "params": {"mode": "idle", "key": "magenta", "launchFrames": 16}},
            {"id": "directions", "title": "Восемь направлений", "tool": "eight_ways.py show, plans_of, in_mirror", "thumb": "pipeline/directions.png", "params": {"ground": GROUND, "sides": list(ew.SIDES), "paint": ways.get("paint")}},
            {"id": "idle", "title": "Покой", "tool": "eight_ways.breathing, pixel_motion.py breath", "thumb": "pipeline/breath.png", "params": {"ticks": list(ew.BREATH), "breath": breath.get("status")}},
            {"id": "layers", "title": "Слои, глубина, нормали", "tool": "hd2d_pictures.height_map, normals_of_height", "thumb": "pipeline/normals.png", "params": {"strength": 4, "layers": ["sky", "terrain", "water", "pads", "foreground"]}},
            {"id": "pieces", "title": "Обломки", "tool": "solid_forms.bare, chunks_of, solid_forms.py break", "thumb": "pipeline/pieces.png", "params": {"pieces": tank["break"].get("pieces"), "turns": 4}},
        ],
        "commands": {
            "directions": ways,
            "slice": {"status": sliced.get("status", "ok")},
            "breath": breath,
            "launch": assembled,
            "tank": {"pieces": tank["break"].get("pieces"), "turn": tank["turn"].get("status")},
        },
        "pads": list(PADS),
    }
    (HERE / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    (PUBLIC / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    print(json.dumps({"status": "ok", "assets": str(PUBLIC), "actor": [actor["frameWidth"], actor["frameHeight"]]}))


if __name__ == "__main__":
    main()
