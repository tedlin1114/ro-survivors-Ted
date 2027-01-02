"""Refresh shell cache version and file sizes after editing the exported frontend."""
from pathlib import Path
import base64
import hashlib
import json
import re
import sys

root = Path(__file__).resolve().parents[1] / 'ro-survivors-frontend-2026-12-02'
if len(sys.argv) > 1:
    root = Path(sys.argv[1])
worker = root / 'sw.js'
source = worker.read_text()
match = re.search(r"JSON.parse\(atob\('([^']+)'\)\)", source)
entries = json.loads(base64.b64decode(match[1]))
names = [name for name, _ in entries if name not in {'custom/dev-autoplay.mjs', 'custom/mage-wardrobe.mjs', 'custom/local-test-events.mjs'}]
for name in [
    'custom/companions-core.mjs', 'custom/companions.mjs', 'custom/companions.css',
    'custom/experience-core.mjs', 'custom/experience.mjs', 'custom/experience.css',
    'custom/adventure-core.mjs', 'custom/adventure.mjs', 'custom/adventure.css',
    'custom/ascension-core.mjs', 'custom/ascension.mjs',
    'custom/field-tools.mjs',
    'custom/farm-qol-core.mjs',
    'custom/gear-sync-core.mjs',
    'custom/terrain-cache.mjs', 'custom/touch-layout.mjs', 'custom/touch-layout.css',
    'custom/build-planner.mjs', 'custom/build-planner.css',
    'custom/journal.mjs', 'custom/journal.css',
    'custom/quality-of-life-core.mjs',
    'custom/quality-of-life.mjs',
    'custom/quality-of-life.css',
    'custom/floating-chat.mjs',
    'custom/progression-core.mjs',
    'custom/progression.mjs',
    'custom/progression.css',
    'custom/sets-ng-core.mjs',
    'custom/sets-ng.mjs',
    'custom/stats-balance-core.mjs',
    'custom/stats-balance.mjs',
    'custom/skill-kit-core.mjs', 'custom/skill-kit.mjs',
    'custom/skill-respec-core.mjs',
    'custom/skill-respec.mjs',
    'custom/cloud-config.mjs',
    'custom/cloud-sync-core.mjs',
    'custom/cloud-sync.mjs',
    'custom/wardrobe.mjs',
    'custom/trial-tower.mjs',
    'custom/advanced-trials.mjs',
    'custom/festival-mail-core.mjs',
    'custom/festival-mail.mjs',
    'custom/online-core.mjs', 'custom/boss-trial.mjs', 'custom/boss-trial.css',
    'custom/online-social.mjs', 'custom/party.mjs', 'custom/campaign.mjs',
    'custom/landscape.mjs', 'custom/battle-art.mjs',
    'custom/hd-graphics.mjs', 'custom/scene-graphics.mjs',
    'custom/step0-fixes.mjs',
    'custom/seed-challenge-core.mjs',
    'custom/seed-challenge.mjs',
    'custom/tablet-responsive.css',
    'extensions/gear.js',
    'standalone-boss-fury.js',
    'standalone-time-stop.js',
    'standalone-card-triggers.js',
    'standalone-mirror-image.js',
    'standalone-geffen-dungeon.js',
    'standalone-clock-tower.js',
    'standalone-sphinx.js',
    'standalone-turtle.js',
    'custom/raid-core.mjs', 'custom/dark-raid.mjs', 'custom/dark-raid.css',
    'standalone-biolab.js',
    'custom/camp-core.mjs',
    'custom/camp.mjs',
    'standalone-town-services.js',
    'custom/camp.css',
    "custom/maya-core.mjs", "custom/maya.mjs", "custom/maya.css",
    'custom/winter-lab.mjs',
    'standalone-winter.js',
    'standalone-abyss.js',
    'standalone-clock-tower-cards.js',
]:
    if name not in names:
        names.append(name)
entries = [[name, (root / name).stat().st_size] for name in names]
encoded = base64.b64encode(json.dumps(entries, separators=(',', ':')).encode()).decode()
source = source[:match.start(1)] + encoded + source[match.end(1):]
digest = hashlib.sha256()
hashes = {}
for name in names:
    content = (root / name).read_bytes()
    digest.update(content)
    hashes[name] = base64.b64encode(hashlib.sha256(content).digest()).decode()
source = re.sub(r"^const SHELL_HASHES = .*;$", "const SHELL_HASHES = " + json.dumps(hashes, separators=(',', ':')) + ";", source, flags=re.M)
source = re.sub(r"const SHELL = '[^']+';", f"const SHELL = 'ro-shell-{digest.hexdigest()[:12]}';", source)
worker.write_text(source)
print(f'Updated shell cache: {digest.hexdigest()[:12]} ({len(names)} files; developer autoplay excluded)')
