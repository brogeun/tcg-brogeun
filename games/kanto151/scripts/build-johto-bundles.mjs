// Run in the deployment copy, after the normal manifest check. Browser code
// derives the same layout from the inventory and verifies every unpacked asset.
import {createHash} from 'node:crypto';
import {readFile, mkdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gzipSync} from 'node:zlib';
import {checkPackManifest, johtoBundleGroups} from '../src/johto-pack.mjs';

const root = new URL('../', import.meta.url);
export async function buildJohtoBundles(manifest, read, store) {
  const {files,version} = await checkPackManifest(manifest);
  const entries = [...new Map(files.map(file=>[file.sha256,file])).values()];
  const groups = johtoBundleGroups(entries,version);
  let requests = entries.length;
  let bytes = entries.reduce((sum,file)=>sum+file.bytes,0);
  const rawBytes = bytes;
  for (const group of groups) {
    const pieces = await Promise.all(group.files.map(async file=>{
      const data = await read(file.path);
      if (data.length !== file.bytes || createHash('sha256').update(data).digest('hex') !== file.sha256) {
        throw Error('Johto source changed before bundling: '+file.path);
      }
      return data;
    }));
    const body = gzipSync(Buffer.concat(pieces),{level:9});
    await store(group.path, body);
    bytes += body.length - group.bytes;
    requests -= group.files.length - 1;
  }
  return {files:entries.length, rawBytes, groups:groups.length, requests, bytes};
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const manifest = JSON.parse(await readFile(new URL('johto/pack-manifest.json',root),'utf8'));
  await mkdir(new URL('johto/bundles/',root),{recursive:true});
  const summary = await buildJohtoBundles(manifest,
    path=>readFile(new URL(path,root)),
    (path,body)=>writeFile(new URL(path,root),body));
  console.log('Johto transfer',JSON.stringify(summary));
}
