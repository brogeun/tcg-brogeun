import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync,gzipSync} from 'node:zlib';
import * as THREE from '../games/kanto151/vendor/three.module.js';
import {fieldImages,installFieldLoader} from '../games/kanto151/src/verdant.mjs';
import {version,preview} from '../games/kanto151/src/verdant-mips.mjs';
import {sources,digest,models} from './build_kanto_field.mjs';

const root=new URL('../games/kanto151/assets/environment/',import.meta.url);
const uri=path=>new URL(path,root).href;
const meshes=await readFile(new URL('verdant-meshes.bin',root));
const materials=await readFile(new URL('verdant-textures.json',root));
const detail=JSON.parse(materials);
const bark='quaternius/textures/Bark_NormalTree.png';

test('the compact field preserves every authored mesh and covers all referenced textures',async()=>{
  const source=await sources();
  assert.equal(digest(meshes),version.meshes);
  assert.equal(digest(materials),version.textures);
  assert.deepEqual(version.models,models);
  assert.deepEqual(JSON.parse(gunzipSync(meshes)),source.meshes);
  assert.deepEqual(Object.keys(detail).sort(),[...source.images.keys()].sort());
  for(const [key,image] of source.images){
    assert.equal(version.sources[key],digest(image),key);
    for(const record of [detail,preview]){
      const bytes=Buffer.from(record[key].split(',')[1],'base64');
      assert.ok(bytes.toString('ascii',8,12)==='WEBP'||bytes.toString('ascii',1,4)==='PNG',key);
    }
  }
  assert.ok(meshes.length+gzipSync(materials).length<1150000);
  assert.ok(meshes.length+materials.length<1250000);
  assert.ok(JSON.stringify(preview).length<32000);
});

function load(loader,key=bark){
  return new Promise((resolve,reject)=>loader.load(uri(key),resolve,null,reject));
}

test('a stalled transfer does not gate entry and the original sampler upgrades in place',async()=>{
  let complete,reads=0;
  const pending=new Promise(resolve=>{complete=resolve;});
  const handler=fieldImages(THREE,pending,{grace:2,read:async src=>({src,id:++reads})});
  const [a,b]=await Promise.all([load(handler),load(handler)]);
  assert.notEqual(a,b);
  assert.equal(a.image.src,preview[bark]);
  assert.equal(a.image,b.image);
  a.flipY=false;
  let released=false;
  a.addEventListener('dispose',()=>{released=true;});
  complete(detail);
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(released);
  assert.equal(a.image,b.image);
  assert.equal(a.image.src,detail[bark]);
  assert.equal(a.flipY,false);
  assert.equal(reads,2);
});

test('a decode failure uses the bundled mip, with no additional download',async()=>{
  const handler=fieldImages(THREE,Promise.resolve(detail),{read:async src=>{
    if(src===detail[bark])throw Error('decode');
    return {src};
  }});
  const texture=await load(handler);
  assert.equal(texture.image.src,preview[bark]);
});

function fixture(t,fetch){
  t.mock.method(globalThis,'fetch',fetch);
  const world={region:'harbor',loader:{loadAsync:async url=>'normal:'+url}};
  class Parser{
    parseAsync(bytes,path){
      assert.ok(path.startsWith(root.href));
      return Buffer.from(bytes).toString('base64');
    }
  }
  installFieldLoader(world,THREE,Parser);
  return world;
}

test('title, unrelated maps and other assets never trigger this pack, first field uses two requests',async t=>{
  const calls=[];
  const w=fixture(t,async url=>{
    calls.push(url);
    return new Response(url.includes('meshes.bin')?meshes:materials);
  });
  const url=uri(models[0]);
  assert.equal(await w.loader.loadAsync(url),'normal:'+url);
  w.region='verdant';
  assert.equal(await w.loader.loadAsync(uri('other.glb')),'normal:'+uri('other.glb'));
  assert.equal(calls.length,0);
  const result=await Promise.all(models.map(name=>w.loader.loadAsync(uri(name))));
  assert.deepEqual(result,Object.values(JSON.parse(gunzipSync(meshes))));
  assert.equal(calls.length,2);
  assert.ok(calls.every(item=>item.startsWith(root.href+'verdant-')));
});

test('damaged pack falls back to individual original geometry, failed fallback can retry',async t=>{
  const key=models[0];
  const original=await readFile(new URL(key,root));
  let online=false;
  const w=fixture(t,async url=>{
    if(url.includes('meshes.bin'))return new Response('invalid');
    if(url.includes('textures.json'))return new Response('',{status:503});
    assert.equal(url,uri(key));
    return online?new Response(original):new Response('',{status:503});
  });
  w.region='verdant';
  await assert.rejects(w.loader.loadAsync(uri(key)),/지형/);
  online=true;
  assert.equal(await w.loader.loadAsync(uri(key)),original.toString('base64'));
});
