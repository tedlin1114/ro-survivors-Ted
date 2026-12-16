"""Pack sprite and STR JSON metadata into single gzip-friendly startup bundles.

Eliminates 315 individual small HTTP requests during cold boot:
- assets/bundles/sprites-meta.json (272 sprite JSONs -> 1 file, ~229 KB gzip)
- assets/bundles/str-meta.json     (43 STR JSONs     -> 1 file, ~241 KB gzip)
"""
import json
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
ASSETS = REPO_ROOT / "ro-survivors-frontend-2026-12-02" / "assets"
BUNDLES = ASSETS / "bundles"


def main():
    manifest = json.loads((ASSETS / "manifest.json").read_text(encoding="utf-8"))
    BUNDLES.mkdir(parents=True, exist_ok=True)

    sprites_out = {}
    for key, rel in sorted((manifest.get("sprites") or {}).items()):
        p = ASSETS / rel
        if p.exists():
            sprites_out[key] = json.loads(p.read_text(encoding="utf-8"))
    sp_path = BUNDLES / "sprites-meta.json"
    sp_path.write_text(json.dumps(sprites_out, separators=(",", ":")), encoding="utf-8")

    str_out = {}
    for key, rel in sorted((manifest.get("str") or {}).items()):
        p = ASSETS / rel
        if p.exists():
            str_out[key] = json.loads(p.read_text(encoding="utf-8"))
    st_path = BUNDLES / "str-meta.json"
    st_path.write_text(json.dumps(str_out, separators=(",", ":")), encoding="utf-8")

    print(
        f"Wrote {sp_path.name} ({len(sprites_out)} sprites, {sp_path.stat().st_size // 1024} KB) "
        f"and {st_path.name} ({len(str_out)} strs, {st_path.stat().st_size // 1024} KB)"
    )


if __name__ == "__main__":
    main()
