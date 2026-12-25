"""Omit internal index sources from the generated static deployment copy."""
from __future__ import annotations
import argparse
import base64
import hashlib
import json
import os
import re
import shutil
import tempfile
from pathlib import Path

MAX_ASSET_BYTES = 25 * 1024 * 1024
MAX_ASSET_FILES = 19_900  # Leave room below Pages' 20,000 asset limit.
MAX_VINTAGE_PACK_BYTES = 8 * 1024 * 1024
VINTAGE_BUCKET_SIZE = 64
SEARCH_INTERNAL_FIELDS = ('priceSource', 'priceCheckedAt', 'priceStatus')


def check_limits(bundle):
    """Check the fully copied deployment without repacking any existing output."""
    files = []
    for path in bundle.rglob('*'):
        if path.is_symlink():
            raise ValueError('Deployment assets must not contain symlinks')
        if path.is_file():
            files.append(path)
    if len(files) > MAX_ASSET_FILES:
        raise ValueError(f'Pages deployment has {len(files)} files; maximum {MAX_ASSET_FILES}')
    oversized = [path.relative_to(bundle).as_posix() for path in files if path.stat().st_size > MAX_ASSET_BYTES]
    if oversized:
        raise ValueError('Pages asset size exceeded: ' + ', '.join(oversized))
    return {'filesIncludingFunctions': len(files), 'maximumFiles': MAX_ASSET_FILES,
            'largestAssetBytes': max((path.stat().st_size for path in files), default=0)}


def pack_card_info(target):
    """Pack the disposable set files while retaining their exact public bodies."""
    source = target / 'tcg-card-info'
    if not source.exists():
        return None
    if source.is_symlink() or not source.is_dir() or source.resolve().parent != target:
        raise ValueError('Refuse card-info sources outside the generated deploy copy')
    packs = {}
    count = 0
    for game in sorted(source.iterdir()):
        if game.is_symlink() or not game.is_dir() or not re.fullmatch(r'[a-z_]+', game.name):
            raise ValueError('Invalid card-info game directory')
        for file in sorted(game.iterdir()):
            if file.is_symlink() or not file.is_file() or not re.fullmatch(r'[0-9a-f]{16}(?:-part[0-9]{2,6})?\.json', file.name):
                raise ValueError('Invalid card-info set file')
            body = file.read_bytes().decode('utf-8')
            data = json.loads(body)
            if data.get('schemaVersion') != 1 or data.get('game') != game.name or data.get('set', {}).get('id') != file.name[:16]:
                raise ValueError('Card-info set identity mismatch')
            packs.setdefault((game.name, file.name[:1]), {})[file.name] = body
            count += 1
    destination = target / 'tcg-card-info-packs'
    if destination.exists():
        raise ValueError('Unexpected preexisting generated card-info packs')
    # Finish and validate every pack before removing any generated set copy.
    with tempfile.TemporaryDirectory(dir=target, prefix='.card-info-packs-') as folder:
        stage = Path(folder)
        for (game, bucket), files in packs.items():
            body = json.dumps({'schemaVersion': 1, 'game': game, 'files': files},
                              ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode('utf-8')
            if len(body) > MAX_ASSET_BYTES:
                raise ValueError('Card-info pack exceeds the public asset size limit')
            output = stage / game / (bucket + '.json')
            output.parent.mkdir(exist_ok=True)
            output.write_bytes(body)
        shutil.copytree(stage, destination)
    shutil.rmtree(source)
    return {'setFiles': count, 'packFiles': len(packs), 'fileCountSaved': count - len(packs),
            'originalUrlsPreserved': True, 'originalSourcesModified': False}


def pack_vintage_images(target, *, serve_static=False):
    """Pack only reviewed artwork in the disposable deployment, preserving URLs."""
    manifest = target / 'pokemon-vintage-image-repairs.json'
    source = target.parent / 'images/pokemon-vintage'
    if not manifest.exists() and not source.exists():
        return None
    if not manifest.exists():
        # Exact, reviewed raw files can be seeded ahead of a complete backfill.
        # They are inputs, not a published generation. Omit only the disposable
        # deploy copies after checking both their hashes and absent public refs.
        import materialize_vintage_pokemon_release as vintage
        review = vintage.load_review(target.parent.parent)
        vintage.validate_published_references(target.parent, set())
        count = vintage.validate_seeded_artwork(target.parent, review)
        shutil.rmtree(source)
        return {'status': 'deferred-local-backfill', 'verifiedSeedsOmitted': count,
                'originalSourcesModified': False}
    if (manifest.is_symlink() or not manifest.is_file() or source.is_symlink()
            or (target.parent / 'images').is_symlink() or not source.is_dir()
            or not source.resolve().is_relative_to(target.parent)
            or source.resolve().parent != (target.parent / 'images').resolve()):
        raise ValueError('Vintage artwork requires its exact generated manifest and directory')
    review = json.loads(manifest.read_text(encoding='utf-8'))
    if review.get('schemaVersion') != 1 or not isinstance(review.get('images'), list) or not review['images'] or review.get('errors', []):
        raise ValueError('Vintage artwork review is incomplete')
    actual = set()
    for file in source.rglob('*'):
        if file.is_symlink():
            raise ValueError('Vintage artwork cannot contain symlinks')
        if file.is_file():
            actual.add(file.relative_to(target.parent).as_posix())
    packs, declared = {}, set()
    types = {'webp': 'image/webp', 'jpg': 'image/jpeg', 'png': 'image/png'}
    for row in review['images']:
        local = row.get('localImage')
        match = re.fullmatch(r'/images/pokemon-vintage/([A-Za-z0-9+_-]+)/(tcg-([0-9]+)|pooka-(ja-[a-z0-9-]+))\.(webp|jpg|png)', str(local))
        if not match or match[1] != row.get('setCode') or (match[3] or match[4]) != row.get('sourceId'):
            raise ValueError('Vintage artwork path does not match its reviewed source identity')
        name = local[1:]
        if name in declared:
            raise ValueError('Duplicate reviewed vintage artwork path')
        declared.add(name)
        path = target.parent / name
        if not path.resolve().is_relative_to(source.resolve()) or not path.is_file() or path.is_symlink():
            raise ValueError('Missing or unsafe reviewed vintage artwork')
        body = path.read_bytes()
        if not 0 < len(body) <= 3_000_000 or len(body) != row.get('bytes') or hashlib.sha256(body).hexdigest() != row.get('sha256'):
            raise ValueError('Vintage artwork bytes differ from the verified source review')
        if serve_static:
            continue
        bucket = str(int(match[3]) // VINTAGE_BUCKET_SIZE) if match[3] else 'pooka'
        encoded = base64.b64encode(body).decode('ascii')
        if base64.b64decode(encoded, validate=True) != body:
            raise ValueError('Vintage artwork base64 round-trip failed')
        packs.setdefault((match[1], bucket), {})[path.name] = {
            'contentType': types[match[5]], 'sha256': row['sha256'],
            'bytes': len(body), 'data': encoded,
        }
    if actual != declared:
        raise ValueError('Unreviewed or missing files in the vintage artwork deployment copy')
    destination = target / 'pokemon-vintage-packs-v2'
    if destination.exists():
        raise ValueError('Unexpected preexisting vintage artwork packs')
    if serve_static:
        return {'artworkFiles': len(declared), 'packFiles': 0, 'fileCountSaved': 0,
                'originalUrlsPreserved': True, 'originalSourcesModified': False}
    largest = 0
    with tempfile.TemporaryDirectory(dir=target, prefix='.vintage-image-packs-') as folder:
        stage = Path(folder)
        for (code, bucket), files in sorted(packs.items()):
            body = json.dumps({'schemaVersion': 2, 'bucketSize': VINTAGE_BUCKET_SIZE, 'setCode': code, 'bucket': bucket, 'files': files},
                              ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode('utf-8')
            if len(body) > min(MAX_ASSET_BYTES, MAX_VINTAGE_PACK_BYTES):
                raise ValueError('Vintage artwork pack exceeds the public runtime asset budget')
            largest = max(largest, len(body))
            output = stage / code / (bucket + '.json')
            output.parent.mkdir(exist_ok=True)
            output.write_bytes(body)
        # Source images are removed only after every complete pack was written.
        shutil.copytree(stage, destination)
    shutil.rmtree(source)
    return {'artworkFiles': len(declared), 'packFiles': len(packs),
            'fileCountSaved': len(declared) - len(packs), 'largestPackBytes': largest,
            'originalUrlsPreserved': True, 'originalSourcesModified': False}



def pack_reviewed_pokemon_images(target, *, serve_static=False):
    """Pack the reviewed additions without changing their original image URLs."""
    manifest = target / 'pokemon-contained-supplements.json'
    source = target.parent / 'images/pokemon-contained'
    if not manifest.exists() and not source.exists():
        return None
    if (manifest.is_symlink() or not manifest.is_file() or source.is_symlink()
            or (target.parent / 'images').is_symlink() or not source.is_dir()
            or source.resolve().parent != (target.parent / 'images').resolve()):
        raise ValueError('Reviewed contents require their generated manifest and exact image directory')
    review = json.loads(manifest.read_text(encoding='utf-8'))
    if review.get('schemaVersion') != 1 or not review.get('reviewId') or not isinstance(review.get('assets'), list) or not review['assets']:
        raise ValueError('Reviewed contents artwork is incomplete')
    actual = set()
    for path in source.rglob('*'):
        if path.is_symlink():
            raise ValueError('Reviewed contents artwork cannot contain symlinks')
        if path.is_file():
            actual.add(path.relative_to(target.parent).as_posix())
    declared, files = set(), {}
    types = {'webp':'image/webp','jpg':'image/jpeg','png':'image/png'}
    for row in review['assets']:
        local = row.get('localImage')
        match = re.fullmatch(r'/images/pokemon-contained/([a-z0-9-]+\.(webp|jpg|png))', str(local))
        if not match:
            raise ValueError('Invalid reviewed contents artwork path')
        name = local[1:]
        if name in declared:
            raise ValueError('Duplicate reviewed contents artwork path')
        declared.add(name)
        path = target.parent / name
        if path.is_symlink() or not path.is_file() or path.resolve().parent != source.resolve():
            raise ValueError('Missing or unsafe reviewed contents artwork')
        body = path.read_bytes()
        digest = hashlib.sha256(body).hexdigest()
        if not 0 < len(body) <= 3_000_000 or row.get('bytes') != len(body) or row.get('sha256') != digest:
            raise ValueError('Reviewed contents artwork bytes differ from the verified original')
        if serve_static:
            continue
        encoded = base64.b64encode(body).decode('ascii')
        if base64.b64decode(encoded, validate=True) != body:
            raise ValueError('Reviewed contents artwork base64 round-trip failed')
        files[match[1]] = {'contentType':types[match[2]],'sha256':digest,'bytes':len(body),'data':encoded}
    if actual != declared:
        raise ValueError('Unreviewed or missing files in the reviewed contents deployment copy')
    destination = target / 'pokemon-vintage-packs-v2/reviewed-contents'
    if destination.exists():
        raise ValueError('Unexpected preexisting reviewed contents artwork pack')
    if serve_static:
        return {'artworkFiles': len(declared), 'packFiles': 0, 'fileCountSaved': 0,
                'originalUrlsPreserved': True, 'originalSourcesModified': False}
    body = json.dumps({'schemaVersion':2,'bucketSize':VINTAGE_BUCKET_SIZE,
                       'setCode':'reviewed-contents','bucket':'originals','files':files},
                      ensure_ascii=False,separators=(',',':'),allow_nan=False).encode('utf-8')
    if len(body) > min(MAX_ASSET_BYTES, MAX_VINTAGE_PACK_BYTES):
        raise ValueError('Reviewed contents artwork pack exceeds the public runtime asset budget')
    with tempfile.TemporaryDirectory(dir=target, prefix='.reviewed-contents-pack-') as folder:
        stage = Path(folder)
        (stage / 'originals.json').write_bytes(body)
        destination.parent.mkdir(exist_ok=True)
        shutil.copytree(stage, destination)
    # This directory belongs only to the checked, disposable _deploy copy.
    shutil.rmtree(source)
    return {'artworkFiles':len(files),'packFiles':1,'fileCountSaved':len(files)-1,
            'largestPackBytes':len(body),'originalUrlsPreserved':True,'originalSourcesModified':False}


def static_artwork_fits(target):
    """Bound the final file count before the next step packs price histories."""
    if __package__:
        from .pack_card_history import BUCKET_SIZE, MAX_PACK_BYTES, NAME
    else:
        from pack_card_history import BUCKET_SIZE, MAX_PACK_BYTES, NAME

    # Count the complete staged tree, including the function files and images.
    # Only credit history buckets guaranteed to fit whole, allowing for the
    # manifest, JSON escaping (at most six bytes per input byte) and metadata.
    history = target / 'history'
    projected = 0
    buckets = {}
    for path in target.parent.rglob('*'):
        if path.is_symlink():
            raise ValueError('Deployment assets must not contain symlinks')
        if not path.is_file():
            continue
        projected += 1
        if path.parent == history and NAME.fullmatch(path.name):
            bucket = int(path.stem) // BUCKET_SIZE
            buckets.setdefault(bucket, []).append(path.stat().st_size)
    if buckets:
        projected += 1
    for sizes in buckets.values():
        if 6 * sum(sizes) + 256 * (len(sizes) + 1) <= MAX_PACK_BYTES:
            projected -= len(sizes) - 1
    return projected <= MAX_ASSET_FILES


def publish_pokemon_artwork(target):
    """Serve verified originals directly when the deployment fits Pages."""
    repairs = target / 'card-catalog-repairs.json'
    if repairs.is_file():
        for row in json.loads(repairs.read_bytes()).get('pokemonPlaceholderPhotos', []):
            image = row['localImage']
            if not re.fullmatch(r'/images/pokemon/[a-z0-9-]+\.(jpg|webp)', image):
                raise ValueError('Invalid Pokémon replacement photo path')
            photo = target.parent / image.lstrip('/')
            if not photo.is_file() or hashlib.sha256(photo.read_bytes()).hexdigest() != row['sha256']:
                raise ValueError('Missing or mismatched Pokémon printing photo: ' + image)
    routing = target.parent / '_routes.json'
    direct = routing.is_file() and static_artwork_fits(target)
    vintage = pack_vintage_images(target, serve_static=direct)
    contents = pack_reviewed_pokemon_images(target, serve_static=direct)
    if direct:
        # Change only the disposable publication. Existing packed releases
        # still need both routes in the repository's original configuration.
        routes = json.loads(routing.read_bytes())
        image_routes = {'/images/pokemon-vintage/*', '/images/pokemon-contained/*'}
        routes['include'] = [r for r in routes['include'] if r not in image_routes]
        temporary = routing.with_suffix('.json.tmp')
        temporary.write_text(json.dumps(routes, indent=2) + '\n', encoding='utf-8')
        temporary.replace(routing)
    return {'publicVintageImagePacks': vintage, 'publicReviewedPokemonImagePacks': contents,
            'staticArtwork': direct, 'originalSourcesModified': False}


def prepare_search_catalogue(target):
    """Compact only the disposable public copy; retain complete repo evidence."""
    path = target / 'all-cards.json'
    if not path.exists():
        return None
    if path.is_symlink() or path.resolve().parent != target:
        raise ValueError('Refuse a search catalogue outside the generated deploy copy')
    original = path.read_bytes()
    payload = json.loads(original)
    if not isinstance(payload, dict) or not isinstance(payload.get('details'), list):
        raise ValueError('Public all-cards.json must contain a details array')
    removed = 0
    for row in payload['details']:
        if not isinstance(row, dict):
            raise ValueError('Invalid public search catalogue row')
        for field in SEARCH_INTERNAL_FIELDS:
            if field in row:
                del row[field]
                removed += 1
    body = (json.dumps(payload, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n').encode('utf-8')
    if len(body) > MAX_ASSET_BYTES:
        raise ValueError('Public all-cards.json remains too large for Cloudflare Pages: '
                         + str(len(body)) + ' bytes; maximum ' + str(MAX_ASSET_BYTES)
                         + '. Catalogue was not truncated; deployment must stop.')
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=target, prefix='.all-cards-public-', suffix='.tmp', delete=False) as handle:
            temporary = Path(handle.name)
            handle.write(body)
        os.replace(temporary, path)
    finally:
        if temporary is not None and temporary.exists():
            temporary.unlink()
    return {'rows': len(payload['details']), 'bytesBefore': len(original), 'bytesAfter': len(body),
            'rowDiagnosticFieldsOmitted': removed, 'maximumBytes': MAX_ASSET_BYTES,
            'perProductChecksPreservedIn': 'cards-prices.json'}


CARD_DETAIL_PART_BYTES = 4 * 1024 * 1024


def pack_card_details(target, path, body):
    """Split UTF-8 bytes only in the disposable deploy copy. Serve them in order."""
    routing = target.parent / '_routes.json'
    if (target.name != 'data' or target.parent.name != '_deploy' or
            not routing.is_file() or routing.is_symlink()):
        raise ValueError('No safe deploy route for oversized detail data; rows were not removed')
    routes = json.loads(routing.read_bytes())
    route = '/data/cards-detail.json'
    if route not in routes['include']:
        routes['include'].append(route)
    if CARD_DETAIL_PART_BYTES > MAX_ASSET_BYTES or len(body) > 32 * CARD_DETAIL_PART_BYTES:
        raise ValueError('Card detail pack exceeds safe limits; rows were not removed')
    folder = target / 'cards-detail-parts-v1'
    folder.mkdir()
    digest = hashlib.sha256(body).hexdigest()
    parts = []
    for offset in range(0, len(body), CARD_DETAIL_PART_BYTES):
        data = body[offset:offset + CARD_DETAIL_PART_BYTES]
        checksum = hashlib.sha256(data).hexdigest()
        dest = folder / (checksum + '.bin')
        dest.write_bytes(data)
        parts.append({'sha256': checksum, 'bytes': len(data)})
    manifest = {'sha256': digest, 'bytes': len(body), 'parts': parts}
    (folder / 'manifest.json').write_bytes(json.dumps(manifest).encode('utf-8'))
    reconstructed = hashlib.sha256()
    for part in parts:
        reconstructed.update((folder / (part['sha256'] + '.bin')).read_bytes())
    if reconstructed.hexdigest() != digest:
        raise ValueError('Card detail reconstruction failed; rows were not removed')
    with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as handle:
        handle.write(json.dumps(routes, indent=2).encode('utf-8'))
    os.replace(handle.name, routing)
    path.unlink()
    return len(parts)


def compact_card_details(target):
    """Compact only the disposable public detail snapshot without changing its JSON values."""
    path = target / 'cards-detail.json'
    if not path.exists():
        return None
    if path.is_symlink() or path.resolve().parent != target:
        raise ValueError('Refuse card details outside the generated deploy copy')
    original = path.read_bytes()
    payload = json.loads(original)
    if not isinstance(payload, dict) or not isinstance(payload.get('cards'), dict):
        raise ValueError('Public cards-detail.json must contain a cards object')
    body = (json.dumps(payload, ensure_ascii=False, separators=(',', ':'), allow_nan=False) + '\n').encode('utf-8')
    if len(body) > MAX_ASSET_BYTES:
        parts = pack_card_details(target, path, body)
        return {'cards': len(payload['cards']), 'bytesBefore': len(original),
                'bytesAfter': len(body), 'parts': parts, 'maximumBytes': MAX_ASSET_BYTES,
                'valuesPreserved': True, 'originalSourcesModified': False}
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=target, prefix='.cards-detail-public-', suffix='.tmp', delete=False) as handle:
            temporary = Path(handle.name)
            handle.write(body)
        os.replace(temporary, path)
    finally:
        if temporary is not None and temporary.exists():
            temporary.unlink()
    return {'cards': len(payload['cards']), 'bytesBefore': len(original), 'bytesAfter': len(body),
            'maximumBytes': MAX_ASSET_BYTES, 'valuesPreserved': True,
            'originalSourcesModified': False}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--data-dir', type=Path, default=Path('_deploy/data'))
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--check-limits', action='store_true', help='Validate the complete deployment without changing files')
    mode.add_argument('--pack-vintage-images', action='store_true', help='Verify reviewed images and pack them only when the file budget requires it')
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[1]
    target = args.data_dir.resolve()
    if (target != (root / '_deploy/data').resolve() or not target.is_dir()
            or target == (root / 'data').resolve()):
        parser.error('Only the generated _deploy/data copy may be pruned')
    if args.check_limits:
        print(json.dumps(check_limits(target.parent)))
        return
    if args.pack_vintage_images:
        print(json.dumps(publish_pokemon_artwork(target)))
        return
    removed = []
    for pattern in ('card-index-platform-universe*', 'card-index-platform-history*',
                    'market-price-index-live-history*', 'market-price-index-model-state.json'):
        for candidate in target.glob(pattern):
            if candidate.is_file() and not candidate.is_symlink() and candidate.parent == target:
                candidate.unlink()
                removed.append(candidate.name)
    # Only disposable copies inside the explicitly checked deploy output.
    cache = target / '_card-index-source-cache'
    if cache.exists():
        if cache.is_symlink() or cache.resolve().parent != target:
            parser.error('Refuse a source cache outside the generated deploy copy')
        shutil.rmtree(cache)
        removed.append(cache.name + '/')
    if (root / "data/official-card-contents/digimon.json.gz").is_file():
        from build_digimon_printings import build as build_digimon_printings
        build_digimon_printings(target)
    catalogue = prepare_search_catalogue(target)
    card_details = compact_card_details(target)
    card_info = pack_card_info(target)
    # Images are copied later in the workflow. Their reviewed packs are prepared
    # by the final post-copy pass before checking the complete asset budget.
    # Collector-only history is consumed during builds, never by the browser or
    # runtime handlers. Keep repository evidence; omit only this deployment copy.
    for folder in ('snkrdunk-history', 'official-card-contents'):
        history = target / folder
        if history.exists():
            if history.is_symlink() or not history.is_dir() or history.resolve().parent != target:
                parser.error('Refuse an unsafe collector source cache')
            if any(path.is_symlink() for path in history.rglob('*')):
                parser.error('Collector source cache must not contain symlinks')
            shutil.rmtree(history)
            removed.append(folder + '/')
    print(json.dumps({'publicIndexSourcesOmitted': removed, 'publicSearchCatalogue': catalogue,
                      'publicCardDetails': card_details, 'publicCardInfoPacks': card_info,
                      'originalSourcesModified': False}))


if __name__ == '__main__':
    main()
