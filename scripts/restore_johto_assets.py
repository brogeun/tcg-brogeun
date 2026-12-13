"""Restore Johto's optional static resources before packaging or local testing.

Run python scripts/restore_johto_assets.py from a clean checkout. The source
archives stay outside the web root. Validate each file against the same
inventory as the game before writing. Never replace modified working files.
"""
from hashlib import sha256
import json
from pathlib import Path, PurePosixPath
from zipfile import ZipFile

scripts = Path(__file__).resolve().parent
game = scripts.parent / 'games' / 'kanto151'
base = 'johto/assets/cobblemon/'
kinds = ('textures/', 'runtime/', 'bedrock/')
target = game / base
manifest = json.loads((game / 'johto/pack-manifest.json').read_bytes())
required = {f['path'][len(base):]: f for f in manifest['files']
            if f['path'].startswith(tuple(base + part for part in kinds))}
def verify(name, data):
    row = required[name]
    if len(data) != row['bytes'] or sha256(data).hexdigest() != row['sha256']:
        raise ValueError('Johto asset differs from release inventory: ' + name)

unpacked = {}
for archive in sorted((scripts / 'johto-source').glob('*.zip')):
    with ZipFile(archive) as bundle:
        for item in bundle.infolist():
            name = item.filename
            if name not in required or name in unpacked or '..' in PurePosixPath(name).parts or '\\' in name or ':' in name:
                raise ValueError('Unexpected or duplicate Johto resource: ' + name)
            if item.file_size != required[name]['bytes'] or item.file_size > 8_000_000:
                raise ValueError('Invalid Johto asset size: ' + name)
            raw = bundle.read(item)
            verify(name, raw)
            unpacked[name] = raw

missing = required.keys() - unpacked.keys()
if missing or not required:
    raise ValueError('Incomplete Johto assets: ' + str(sorted(missing)[:3]))
for name, raw in unpacked.items():
    out = target / name
    if not out.resolve().is_relative_to(target.resolve()) or out.is_symlink():
        raise ValueError('Invalid asset destination')
    if out.exists():
        verify(name, out.read_bytes())
        continue
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open('xb') as handle:
        handle.write(raw)
print(f'Verified {len(unpacked)} optional Johto resources.')

