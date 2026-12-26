"""Create optional high-resolution terrain from the existing HD atlases.
No UV or geometry changes. Each tile is filtered separately to avoid bleeding.
Run after build-hd-maps.py. Maps already at 4096 reuse their HD texture.
"""
from pathlib import Path
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1] / 'ro-survivors-frontend-2026-12-02/assets/maps_hd'
MAPS = sorted(p.parent.name for p in ROOT.glob('*/atlas.webp'))
# Two padded maps use a 258px cell with its border. Sunken was capped at 1.5625x.
PITCH = {'pyramid': 516, 'prt_maze02': 516, 'sunken': 400}


def render(name):
    folder = ROOT / name
    with Image.open(folder / 'atlas.webp') as src:
        w, h = src.size
        if max(w, h) >= 4096:
            print(name, 'reuse', src.size)
            return
        scale = 4096 / max(w, h)
        dst = Image.new('RGB', (round(w * scale), round(h * scale)))
        pitch = PITCH.get(name, 512)
        # Lanczos reconstruction
        # with a restrained local-contrast pass retains small stone/grass details.
        for y in range(0, h, pitch):
            for x in range(0, w, pitch):
                box = (x, y, min(w, x + pitch), min(h, y + pitch))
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
