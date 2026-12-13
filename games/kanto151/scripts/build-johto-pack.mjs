import {createHash} from 'node:crypto';
import {copyFile, readdir, readFile, writeFile} from 'node:fs/promises';
import {posix, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = new URL('../', import.meta.url);
const manifestPath = new URL('johto/pack-manifest.json', root);
const hash = data => createHash('sha256').update(data).digest('hex');

// Resolve specifiers from the document or module that owns them. The emitted
// paths stay relative to the deployment, including on a nested hosting path.
function localPath(owner, relative) {
  if (!relative || relative.startsWith('/') || /[:?#\\]/.test(relative)) {
    throw new Error(`Expected a local pack resource: ${owner} -> ${relative}`);
  }
  const path = posix.join(posix.dirname(owner), relative);
  if (path === '..' || path.startsWith('../')) throw new Error(`Outside game root: ${path}`);
  return path;
}

function moduleFiles(path, source) {
  // The game uses ESM declarations (including multiline vendor imports) and
  // literal import() calls. "three" is mapped by the HTML import map.
  const files = [];
  const declarations = /^[ \t]*(?:import|export)\s*(?:[\w\s{},*$]+?\s*from\s*)?['"]([^'"\r\n]+)['"]/gm;
  const dynamicImports = /\bimport\s*\(\s*['"]([^'"\r\n]+)['"]\s*\)/g;
  for (const pattern of [declarations, dynamicImports]) {
    for (const [, reference] of source.matchAll(pattern)) {
      if (reference === 'three') files.push('vendor/three.module.js');
      else files.push(localPath(path, reference));
    }
  }
  return files;
}

function presentationFiles(path, source) {
  const files = [];
  if (path.endsWith('.html')) {
    for (const [tag] of source.matchAll(/<(?:script|link)\b[^>]*>/gi)) {
      const ref = /\b(?:href|src)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
      if (ref && !ref.startsWith('data:')) files.push(localPath(path, ref));
    }
  }
  for (const [, ref] of source.matchAll(/url\(\s*["']?([^)'"]+?)["']?\s*\)/g)) {
    if (!ref.startsWith('data:')) files.push(localPath(path, ref));
  }
  for (const [, ref] of source.matchAll(/@import\s*["']([^"']+)["']/g)) {
    files.push(localPath(path, ref));
  }
  return files;
}

function addModelAssets(value, directory, files) {
  if (typeof value === 'string') {
    // The two model manifests also enumerate complete variants, all shiny and
    // animated texture frames, repaired animations and required attributions.
    if (/^(?:bedrock|textures|runtime|licenses)\//.test(value)) {
      files.add(localPath(directory + '/index', value));
    }
  } else if (value && typeof value === 'object') {
    for (const child of Object.values(value)) addModelAssets(child, directory, files);
  }
}

export async function buildJohtoPack() {
  const files = new Set(['johto/index.html', 'johto/legend-atlas.html']);
  for (const name of await readdir(new URL('licenses/', root))) files.add('licenses/' + name);
  for (const prefix of ['', 'johto/']) {
    const file = prefix + 'data/pokemon-manifest.json';
    files.add(file);
    const records = JSON.parse(await readFile(new URL(file, root), 'utf8'));
    addModelAssets(records, prefix + 'assets/cobblemon', files);
  }
  const entries = [];
  // Iterating a Set visits newly added dependencies, but reads each file once.
  for (const path of files) {
    const bytes = await readFile(new URL(path, root));
    entries.push({path, bytes: bytes.length, sha256: hash(bytes)});
    if (path.endsWith('.mjs') || path.endsWith('.js')) {
      const source = bytes.toString('utf8');
      for (const dependency of moduleFiles(path, source)) files.add(dependency);
      if (path.startsWith('johto/src/')) {
        // read() in the scene entry wraps fetch(new URL(path, import.meta.url)).
        for (const [, ref] of source.matchAll(/\bread\(\s*['"]([^'"]+\.json)['"]\s*\)/g)) {
          files.add(localPath(path, ref));
        }
        for (const [, ref] of source.matchAll(/\bnew URL\(\s*['"](\.{1,2}\/[^'"]+\.[a-z\d]+)['"]\s*,\s*import\.meta\.url/g)) {
          files.add(localPath(path, ref));
        }
        // Literal fetch('./data/...') uses the current Johto document as base.
        for (const [, ref] of source.matchAll(/\bfetch\(\s*['"](\.{1,2}\/[^'"]+\.(?:json|png|webp|glb|ogg|mp3))['"]/g)) {
          if (!ref.endsWith('pack-manifest.json')) files.add(localPath('johto/index.html', ref));
        }
      }
    } else if (path.endsWith('.html') || path.endsWith('.css')) {
      for (const dependency of presentationFiles(path, bytes.toString('utf8'))) files.add(dependency);
    }
  }
  entries.sort((a,b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
  const version = hash(entries.map(row => `${row.sha256} ${row.bytes} ${row.path}\n`).join(''));
  return {version, files: entries};
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const manifest = await buildJohtoPack();
  const content = JSON.stringify(manifest) + '\n';
  if (process.argv.includes('--check')) {
    if (await readFile(manifestPath, 'utf8') !== content) throw new Error('Regenerate johto/pack-manifest.json');
  } else {
    await writeFile(manifestPath, content);
  }
  if (process.argv.includes('--stage-html-sources')) {
    for (const file of manifest.files.filter(file => file.path.endsWith('.html'))) {
      await copyFile(new URL(file.path, root), new URL(file.path + '.bin', root));
    }
  }
  const size = manifest.files.reduce((sum, row) => sum + row.bytes, 0);
  console.log(`${manifest.version}  ${manifest.files.length} files, ${size} bytes  ${fileURLToPath(manifestPath)}`);
}
