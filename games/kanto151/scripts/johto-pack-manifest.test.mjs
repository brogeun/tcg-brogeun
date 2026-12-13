import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {buildJohtoPack} from './build-johto-pack.mjs';

const root = new URL('../', import.meta.url);
const release = JSON.parse(await readFile(new URL('johto/pack-manifest.json', root), 'utf8'));
const paths = new Set(release.files.map(row => row.path));

test('every offline resource matches the pinned release on disk', async () => {
  const generated = await buildJohtoPack();
  assert.deepEqual(release, generated, 'Run node scripts/build-johto-pack.mjs after changing gameplay files.');
  assert.equal(paths.size, release.files.length);
  assert.deepEqual([...paths], [...paths].sort());
  const hash = createHash('sha256');
  for (const row of release.files) {
    assert.match(row.sha256, /^[\da-f]{64}$/);
    assert.ok(Number.isSafeInteger(row.bytes) && row.bytes >= 0);
    assert.doesNotMatch(row.path, /(?:^\/|\\|[?#:]|(?:^|\/)\.\.(?:$|\/))/);
    hash.update(`${row.sha256} ${row.bytes} ${row.path}\n`);
  }
  assert.equal(hash.digest('hex'), release.version);
});

test('Johto includes entry screens, shared gameplay and render dependencies, without bundling Kanto terrain or developer files', () => {
  for (const path of [
    'johto/index.html', 'johto/legend-atlas.html', 'johto/src/app.mjs',
    'johto/src/legend-atlas.mjs', 'johto/src/legend-worlds.mjs',
    'vendor/three.module.js', 'vendor/three.core.js', 'src/pokemon.mjs',
    'src/johto-voyage.mjs', 'src/johto-pack.mjs', 'src/account-save.mjs',
    'src/core.mjs', 'johto/src/development-storage.mjs',
    'assets/fonts/PretendardVariable.woff2', 'licenses/Pretendard-OFL.txt',
    'data/pokemon-manifest.json', 'data/species-localized.json',
    'johto/data/pokemon-manifest.json', 'johto/data/combat-moves.json',
    'johto/time-thread.css', 'johto/hud-parity.css',
  ]) assert.ok(paths.has(path), path);
  assert.ok(!paths.has('johto/pack-manifest.json'));
  assert.ok(!paths.has('johto-pack-sw.js'));
  for (const path of paths) {
    assert.doesNotMatch(path, /^(?:assets\/environment\/|(?:johto\/)?(?:scripts|qa|reports)\/)/);
  }
});

test('all 251 species can resolve their models, animations and texture layers offline', async () => {
  const ids = new Set();
  for (const prefix of ['', 'johto/']) {
    const manifest = JSON.parse(await readFile(new URL(prefix + 'data/pokemon-manifest.json', root), 'utf8'));
    for (const row of Array.isArray(manifest) ? manifest : manifest.pokemon) {
      ids.add(row.id);
      const assets = [row.model, row.texture, row.shinyTexture, ...row.animationFiles, ...row.models, ...row.textures];
      for (const layer of [...row.layers || [], ...row.shinyLayers || []]) {
        assets.push(...(typeof layer.texture === 'string' ? [layer.texture] : layer.texture.frames));
      }
      for (const asset of assets) assert.ok(paths.has(prefix + 'assets/cobblemon/' + asset), `${row.id}: ${asset}`);
    }
  }
  assert.deepEqual([...ids].sort((a,b) => a-b), Array.from({length:251}, (_,i) => i+1));
});
