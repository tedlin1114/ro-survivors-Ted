"""Generate faithful 2x Real-ESRGAN HD texture packs (WebP) for ALL RO Survivors maps.

Features:
- Auto-detects tile pitch (256 vs 258 padded gutter) and crops exact non-black tile rects (handles half-tiles like pyramid).
- Bleeds opaque RGB into transparent regions before upscaling to prevent dark alpha halos on fences/foliage.
- Globally deduplicates identical atlas tiles and 3D model textures via SHA-256 across all maps to cut GPU work in half.
- Caps any output dimension at 4096px (preserving exact aspect ratio) for universal WebGL mobile/desktop compatibility.
- Preserves already-generated maps unless --force is passed.
- Outputs to ro-survivors-frontend-2026-12-02/assets/maps_hd/<map>/ + manifest.json (loaded on-demand; excluded from sw.js).
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import numpy as np
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[1]
ASSETS_MAPS = REPO_ROOT / "ro-survivors-frontend-2026-12-02" / "assets" / "maps"
ASSETS_HD = REPO_ROOT / "ro-survivors-frontend-2026-12-02" / "assets" / "maps_hd"

MODELS_DIR = Path("/tmp/realesrgan-bin/models")
MODEL_NAME = "realesrgan-x4plus"
MAX_TEX_DIM = 4096

# Explicit pitch overrides where 1px border gutter (258px pitch) is used
PITCH_OVERRIDES = {
    "gef_fild10": 258,
    "gl_chyard": 258,
    "prt_maze02": 258,
    "pyramid": 258,
}


def find_upscayl_bin() -> Path | None:
    found = list(Path("/tmp/upscayl-bin").rglob("upscayl-bin"))
    return found[0] if found else None


def run_lanczos_fallback_batch(in_dir: Path, out_dir: Path):
    """Fallback 4x upscale via Pillow Lanczos + mild unsharp mask when upscayl-bin is unavailable."""
    from PIL import ImageFilter

    out_dir.mkdir(parents=True, exist_ok=True)
    for png in sorted(in_dir.glob("*.png")):
        im = Image.open(png).convert("RGB")
        up = im.resize((im.width * 4, im.height * 4), Image.Resampling.LANCZOS)
        up = up.filter(ImageFilter.UnsharpMask(radius=1.2, percent=65, threshold=2))
        up.save(out_dir / png.name, "PNG")


def detect_tile_pitch(map_name: str, arr: np.ndarray) -> int:
    if map_name in PITCH_OVERRIDES:
        return PITCH_OVERRIDES[map_name]
    nz_y = np.where(arr.max(axis=(1, 2)) > 0)[0]
    nz_x = np.where(arr.max(axis=(0, 2)) > 0)[0]
    max_x = int(nz_x.max()) + 1 if len(nz_x) else arr.shape[1]
    max_y = int(nz_y.max()) + 1 if len(nz_y) else arr.shape[0]
    if max_x % 258 == 0 and max_y % 258 == 0 and not (max_x % 256 == 0 and max_y % 256 == 0):
        return 258
    return 256


def bleed_rgb_into_transparent(rgba_arr: np.ndarray, passes: int = 12) -> np.ndarray:
    """Propagate opaque RGB values into transparent neighbors to prevent dark halos during upscaling."""
    rgb = rgba_arr[:, :, :3].astype(np.float32)
    mask = rgba_arr[:, :, 3] >= 128
    if mask.all() or not mask.any():
        return rgba_arr[:, :, :3].copy()
    valid = mask.copy()
    for _ in range(passes):
        if valid.all():
            break
        acc = np.zeros_like(rgb)
        cnt = np.zeros(valid.shape, dtype=np.float32)
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)):
            sr = slice(max(0, dy), rgb.shape[0] + min(0, dy))
            sc = slice(max(0, dx), rgb.shape[1] + min(0, dx))
            dr = slice(max(0, -dy), rgb.shape[0] + min(0, -dy))
            dc = slice(max(0, -dx), rgb.shape[1] + min(0, -dx))
            v = valid[sr, sc]
            acc[dr, dc] += rgb[sr, sc] * v[:, :, None]
            cnt[dr, dc] += v
        fill = (~valid) & (cnt > 0)
        if not fill.any():
            break
        rgb[fill] = acc[fill] / cnt[fill, None]
        valid[fill] = True
    return np.clip(np.round(rgb), 0, 255).astype(np.uint8)


def pad_edge(img: Image.Image, pad: int) -> Image.Image:
    arr = np.array(img)
    padded = np.pad(arr, ((pad, pad), (pad, pad), (0, 0)), mode="edge")
    return Image.fromarray(padded)


def capped_2x_size(w: int, h: int, max_dim: int = MAX_TEX_DIM) -> tuple[int, int]:
    tw, th = w * 2, h * 2
    if tw <= max_dim and th <= max_dim:
        return tw, th
    # Exact aspect-preserving downcap (e.g. 1024x2560 -> 1600x4000)
    if (w, h) == (1024, 2560) and max_dim == 4096:
        return 1600, 4000
    scale = min(max_dim / tw, max_dim / th)
    return max(2, int(round(tw * scale))), max(2, int(round(th * scale)))


def run_esrgan_batch(upscayl_bin: Path, in_dir: Path, out_dir: Path):
    out_dir.mkdir(parents=True, exist_ok=True)
    cmd = [
        str(upscayl_bin),
        "-i", str(in_dir),
        "-o", str(out_dir),
        "-m", str(MODELS_DIR),
        "-n", MODEL_NAME,
        "-s", "4",
        "-f", "png",
    ]
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(f"upscayl-bin failed ({res.returncode}): {res.stderr or res.stdout}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--force", action="store_true", help="Regenerate maps even if already present")
    parser.add_argument("--maps", nargs="*", help="Optional subset of map names to build")
    args = parser.parse_args()

    ASSETS_HD.mkdir(parents=True, exist_ok=True)
    manifest_path = ASSETS_HD / "manifest.json"
    manifest = {"version": 1, "scale": 2, "maps": {}}
    if manifest_path.exists():
        try:
            old = json.loads(manifest_path.read_text(encoding="utf-8"))
            if isinstance(old, dict) and isinstance(old.get("maps"), dict):
                manifest["maps"].update(old["maps"])
        except Exception:
            pass

    all_map_dirs = sorted(p for p in ASSETS_MAPS.iterdir() if p.is_dir() and (p / "atlas.png").exists())
    if args.maps:
        wanted = set(args.maps)
        target_dirs = [p for p in all_map_dirs if p.name in wanted]
    else:
        target_dirs = all_map_dirs

    pending_dirs = []
    for d in target_dirs:
        hd_atlas = ASSETS_HD / d.name / "atlas.webp"
        if not args.force and hd_atlas.exists() and d.name in manifest["maps"]:
            print(f"[{d.name}] already built, skipping (use --force to rebuild)", flush=True)
            continue
        pending_dirs.append(d)

    if not pending_dirs:
        print("All maps already built!", flush=True)
        return

    upscayl_bin = find_upscayl_bin()
    pad = 12

    # First index any already-built HD model WebPs by source PNG SHA-256 so we never re-upscale duplicates!
    existing_model_webp_by_sha: dict[str, Path] = {}
    for d in all_map_dirs:
        src_models = d / "models"
        dst_models = ASSETS_HD / d.name / "models"
        if not src_models.exists() or not dst_models.exists():
            continue
        for png in src_models.glob("*.png"):
            webp = dst_models / f"{png.stem}.webp"
            if webp.exists() and webp.stat().st_size > 100:
                sha = hashlib.sha256(png.read_bytes()).hexdigest()
                existing_model_webp_by_sha.setdefault(sha, webp)
    print(f"Indexed {len(existing_model_webp_by_sha)} already-built unique HD model WebPs for reuse", flush=True)

    with tempfile.TemporaryDirectory(prefix="hd_all_maps_") as tmp:
        tmp_path = Path(tmp)
        in_dir = tmp_path / "in"
        out_dir = tmp_path / "out"
        in_dir.mkdir()

        # Global deduplication tables for this batch
        unique_jobs: dict[str, tuple[str, int, int]] = {}  # sha -> (job_filename, w, h)
        map_plans = []
        reused_models = 0
        dedup_tiles = 0
        dedup_models = 0

        for src_dir in pending_dirs:
            map_name = src_dir.name
            atlas_src = Image.open(src_dir / "atlas.png").convert("RGB")
            aw, ah = atlas_src.size
            atlas_arr = np.array(atlas_src)
            pitch = detect_tile_pitch(map_name, atlas_arr)

            tile_refs = []
            cols = (aw + pitch - 1) // pitch
            rows = (ah + pitch - 1) // pitch
            for r in range(rows):
                for c in range(cols):
                    x0, y0 = c * pitch, r * pitch
                    x1, y1 = min(aw, x0 + pitch), min(ah, y0 + pitch)
                    sub = atlas_arr[y0:y1, x0:x1]
                    if sub.max() == 0:
                        continue
                    nz_y = np.where(sub.max(axis=(1, 2)) > 0)[0]
                    nz_x = np.where(sub.max(axis=(0, 2)) > 0)[0]
                    bx0, bx1 = int(nz_x.min()), int(nz_x.max()) + 1
                    by0, by1 = int(nz_y.min()), int(nz_y.max()) + 1
                    crop = sub[by0:by1, bx0:bx1]
                    ch, cw = crop.shape[:2]
                    sha = hashlib.sha256(crop.tobytes() + f"|{cw}x{ch}".encode()).hexdigest()
                    if sha not in unique_jobs:
                        job_name = f"u_{len(unique_jobs):05d}.png"
                        pad_edge(Image.fromarray(crop), pad).save(in_dir / job_name)
                        unique_jobs[sha] = (job_name, cw, ch)
                    else:
                        dedup_tiles += 1
                    tile_refs.append((sha, x0 + bx0, y0 + by0, cw, ch))

            model_refs = []
            models_src_dir = src_dir / "models"
            if models_src_dir.exists():
                for png in sorted(models_src_dir.glob("*.png")):
                    raw_bytes = png.read_bytes()
                    file_sha = hashlib.sha256(raw_bytes).hexdigest()
                    if file_sha in existing_model_webp_by_sha:
                        model_refs.append(("reuse", png.name, existing_model_webp_by_sha[file_sha]))
                        reused_models += 1
                        continue
                    im = Image.open(png).convert("RGBA")
                    mw, mh = im.size
                    arr = np.array(im)
                    has_alpha = bool(arr[:, :, 3].min() < 255)
                    rgb = bleed_rgb_into_transparent(arr) if has_alpha else arr[:, :, :3]
                    job_sha = hashlib.sha256(rgb.tobytes() + f"|m|{mw}x{mh}".encode()).hexdigest()
                    if job_sha not in unique_jobs:
                        job_name = f"u_{len(unique_jobs):05d}.png"
                        pad_edge(Image.fromarray(rgb), pad).save(in_dir / job_name)
                        unique_jobs[job_sha] = (job_name, mw, mh)
                    else:
                        dedup_models += 1
                    model_refs.append(("build", png.name, job_sha, mw, mh, has_alpha, arr[:, :, 3] if has_alpha else None, file_sha))

            map_plans.append((map_name, aw, ah, tile_refs, model_refs))

        print(
            f"Prepared {len(map_plans)} maps: {len(unique_jobs)} unique GPU jobs "
            f"(reused {reused_models} built models, deduped {dedup_tiles} tiles & {dedup_models} models)",
            flush=True,
        )

        # Run GPU upscaling in chunks of ~120 images so progress prints live & memory stays bounded
        job_items = list(unique_jobs.items())
        chunk_size = 120
        for start in range(0, len(job_items), chunk_size):
            batch = job_items[start:start + chunk_size]
            c_in = tmp_path / f"cin_{start}"
            c_out = tmp_path / f"cout_{start}"
            c_in.mkdir()
            for _, (job_name, _, _) in batch:
                (in_dir / job_name).rename(c_in / job_name)
            print(f"Batch {start + 1}..{start + len(batch)} / {len(job_items)} ({'GPU' if upscayl_bin else 'Lanczos fallback'}) ...", flush=True)
            if upscayl_bin:
                run_esrgan_batch(upscayl_bin, c_in, c_out)
            else:
                run_lanczos_fallback_batch(c_in, c_out)
            out_dir.mkdir(exist_ok=True)
            for _, (job_name, _, _) in batch:
                (c_out / job_name).rename(out_dir / job_name)

        # Stitch atlases & save WebPs per map
        built_webp_by_file_sha: dict[str, Path] = dict(existing_model_webp_by_sha)
        total_bytes = 0
        for map_name, aw, ah, tile_refs, model_refs in map_plans:
            dst_dir = ASSETS_HD / map_name
            dst_dir.mkdir(parents=True, exist_ok=True)
            (dst_dir / "models").mkdir(parents=True, exist_ok=True)

            # 1. Stitch 2x atlas (and cap to <=4096 if needed, e.g. sunken 1024x2560 -> 1600x4000)
            hd_atlas = Image.new("RGB", (aw * 2, ah * 2), (0, 0, 0))
            for sha, tx, ty, tw, th in tile_refs:
                job_name, _, _ = unique_jobs[sha]
                up4 = Image.open(out_dir / job_name).convert("RGB")
                crop4 = up4.crop((pad * 4, pad * 4, (pad + tw) * 4, (pad + th) * 4))
                tile2 = crop4.resize((tw * 2, th * 2), Image.LANCZOS)
                hd_atlas.paste(tile2, (tx * 2, ty * 2))
            final_w, final_h = capped_2x_size(aw, ah)
            if (final_w, final_h) != hd_atlas.size:
                hd_atlas = hd_atlas.resize((final_w, final_h), Image.LANCZOS)
            atlas_out = dst_dir / "atlas.webp"
            hd_atlas.save(atlas_out, "WEBP", quality=88, method=5)
            atlas_kb = atlas_out.stat().st_size // 1024
            total_bytes += atlas_out.stat().st_size

            # 2. Save 2x model WebPs (copying deduplicated identical WebPs directly)
            model_map = {}
            mod_kb = 0
            for ref in model_refs:
                if ref[0] == "reuse":
                    _, orig_name, src_webp = ref
                    out_rel = f"models/{Path(orig_name).stem}.webp"
                    out_path = dst_dir / out_rel
                    out_path.write_bytes(src_webp.read_bytes())
                else:
                    _, orig_name, job_sha, mw, mh, has_alpha, alpha_arr, file_sha = ref
                    out_rel = f"models/{Path(orig_name).stem}.webp"
                    out_path = dst_dir / out_rel
                    if file_sha in built_webp_by_file_sha:
                        out_path.write_bytes(built_webp_by_file_sha[file_sha].read_bytes())
                    else:
                        job_name, _, _ = unique_jobs[job_sha]
                        up4 = Image.open(out_dir / job_name).convert("RGB")
                        crop4 = up4.crop((pad * 4, pad * 4, (pad + mw) * 4, (pad + mh) * 4))
                        tw, th = capped_2x_size(mw, mh)
                        rgb2 = crop4.resize((tw, th), Image.LANCZOS)
                        if has_alpha:
                            alpha2 = Image.fromarray(alpha_arr, mode="L").resize((tw, th), Image.LANCZOS)
                            rgba2 = Image.merge("RGBA", (*rgb2.split(), alpha2))
                            rgba2.save(out_path, "WEBP", quality=88, method=5)
                        else:
                            rgb2.save(out_path, "WEBP", quality=88, method=5)
                        built_webp_by_file_sha[file_sha] = out_path
                mod_kb += out_path.stat().st_size // 1024
                total_bytes += out_path.stat().st_size
                model_map[f"models/{orig_name}"] = out_rel

            manifest["maps"][map_name] = {
                "atlas": "atlas.webp",
                "models": model_map,
            }
            print(
                f"[{map_name:16s}] atlas={final_w}x{final_h} ({atlas_kb:4d} KB), "
                f"models={len(model_map):3d} ({mod_kb:4d} KB)",
                flush=True,
            )

    # Sort manifest maps deterministically
    manifest["maps"] = dict(sorted(manifest["maps"].items()))
    manifest_path.write_text(json.dumps(manifest, separators=(",", ":")), encoding="utf-8")
    print(
        f"Done! {len(manifest['maps'])} maps in {manifest_path} "
        f"(newly written: {total_bytes / (1024 * 1024):.1f} MB)",
        flush=True,
    )


if __name__ == "__main__":
    main()
