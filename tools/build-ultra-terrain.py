"""Create optional high-resolution terrain from the existing HD atlases.
No UV or geometry changes. Each tile is filtered separately to avoid bleeding.
Run after build-hd-maps.py. Maps already at 4096 reuse their HD texture.
"""
from pathlib import Path
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1] / 'ro-survivors-frontend-2026-12-02/assets/maps_hd'
MAPS = ('gl_chyard', 'gl_knt01', 'gl_prison1', 'prontera', 'prontera_plaza',
        'prontera_field', 'prt_fild08', 'byalan_field', 'payon_cave', 'gef_dun01')


def render(name):
    folder = ROOT / name
    with Image.open(folder / 'atlas.webp') as src:
        w, h = src.size
        if max(w, h) >= 4096:
            print(name, 'reuse', src.size)
            return
        scale = 4096 / max(w, h)
        dst = Image.new('RGB', (round(w * scale), round(h * scale)))
        # HD versions of these maps use 512 px tiles. Lanczos reconstruction
        # with a restrained local-contrast pass retains small stone/grass details.
        for y in range(0, h, 512):
            for x in range(0, w, 512):
                box = (x, y, min(w, x + 512), min(h, y + 512))
                left, top, right, bottom = (round(t * scale) for t in box)
                tile = src.crop(box)
                if not tile.getbbox():
                    continue
                up = tile.resize((right-left, bottom-top), Image.Resampling.LANCZOS)
                up = up.filter(ImageFilter.UnsharpMask(radius=1.35, percent=52, threshold=4))
                dst.paste(up, (left, top))
        target = folder / 'atlas-4k.webp'
        dst.save(target, 'WEBP', quality=90, method=5)
        print(name, dst.size, target.stat().st_size)


if __name__ == '__main__':
    for name in MAPS:
        render(name)
