import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gunzipSync,gzipSync} from 'node:zlib';
import {buildJohtoBundles} from './build-johto-bundles.mjs';
import {createJohtoPack,packLocations} from '../src/johto-pack.mjs';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const root = new URL('https://game.test/mounted/game/');
async function fixture() {
  const docs = new Map(), compressed = new Map(), calls = [], stores = new Map(), pins = [];
  docs.set('johto/index.html',Buffer.from('<html>'));
  for(let i=0;i<80;i++) docs.set('johto/maps/'+i+'.json',Buffer.alloc(26000,i));
  docs.set('johto/maps/z.json',docs.get('johto/maps/7.json'));
  const files = [...docs.keys()].sort().map(path=>({path,sha256:hash(docs.get(path)),bytes:docs.get(path).length}));
  const version = hash(files.map(file=>file.sha256+' '+file.bytes+' '+file.path+'\n').join(''));
  const manifest = {files,version};
  const summary = await buildJohtoBundles(manifest,path=>docs.get(path),(key,data)=>compressed.set(key,data));
  const storage = {async open(name){
    if(!stores.has(name)){
      const cache = new Map();
      stores.set(name,{
        put:async (key,value)=>cache.set(key,value.clone()),
        match:async key=>cache.get(key)?.clone(),
        keys:async ()=>[...cache.keys()].map(url=>({url})),
        delete:async key=>cache.delete(key)
      });
    }
    return stores.get(name);
  }};
  const request = async (url,options)=>{
    assert.ok(url.href.startsWith(root.href));
    const path=url.href.slice(root.href.length);
    calls.push(path);
    if (path==='johto/pack-manifest.json') return Response.json(manifest);
    assert.equal(options.headers['X-Johto-Pack-Source'],'origin');
    const data = compressed.get(path) || docs.get(path);
    return data ? new Response(data) : new Response(null,{status:404});
  };
  const app=createJohtoPack({root,storage,request,activate:async()=>{},pin:async (_,v)=>pins.push(v),locks:null});
  const locations=packLocations(root);
  return {app,manifest,summary,docs,calls,compressed,pins,locations,content:await storage.open(locations.content),state:await storage.open(locations.state)};
}

test('only a consented first voyage downloads bundles, reboarding uses verified local bytes',async()=>{
  const {app,summary,calls,manifest,pins,compressed,docs,content,locations}=await fixture();
  assert.equal(summary.files,81);
  assert.equal(summary.requests,3);
  assert.ok(summary.bytes<summary.rawBytes);
  const plan=await app.plan();
  assert.equal(plan.downloadBytes,summary.rawBytes);
  await assert.rejects(app.install({...plan,allowDownload:false}),{code:'JOHTO_PACK_REPAIR_REQUIRED'});
  assert.deepEqual(calls,['johto/pack-manifest.json']);
  calls.length=0;
  let last=0;
  await app.install({...plan,onProgress:({completedBytes})=>{assert.ok(completedBytes>=last);last=completedBytes;}});
  assert.equal(last,summary.rawBytes);
  assert.deepEqual(calls,[...compressed.keys()]);
  for (const file of manifest.files) {
    const response=await content.match(locations.blob(file.sha256));
    assert.deepEqual(Buffer.from(await response.arrayBuffer()),docs.get(file.path));
  }
  calls.length=0;
  await app.install({manifest,allowDownload:false});
  assert.deepEqual(calls,[]);
  assert.deepEqual(pins,[manifest.version,manifest.version]);
});

test('a mismatched slice gets repaired individually with the original hash and MIME',async()=>{
  const {app,manifest,compressed,calls,content,locations}=await fixture();
  const [path,body]=compressed.entries().next().value;
  const wrong=gunzipSync(body);
  wrong[0] ^= 1;
  compressed.set(path,gzipSync(wrong));
  await app.install({manifest});
  assert.deepEqual(calls.filter(file=>!compressed.has(file)),['johto/index.html']);
  const key=locations.blob(manifest.files[0].sha256);
  const stored=await content.match(key);
  assert.match(stored.headers.get('Content-Type'),/^text\/html/);
  assert.equal(await stored.text(),'<html>');
  calls.length=0;
  await content.delete(key);
  await app.install({manifest});
  assert.deepEqual(calls,['johto/index.html']);
});

test('cancelled groups do not commit and previously verified slices are not downloaded again',async()=>{
  const {app,manifest,calls,content,locations,state,pins}=await fixture();
  const controller=new AbortController();
  await assert.rejects(app.install({manifest,signal:controller.signal,onProgress:({completedFiles})=>{
    if(completedFiles===1) controller.abort();
  }}),{name:'AbortError'});
  assert.deepEqual(pins,[]);
  assert.equal(await state.match(locations.ready(manifest.version)),undefined);
  const partial=await content.keys();
  assert.ok(partial.length>0 && partial.length<manifest.files.length);
  const attempted=calls.splice(0);
  await app.install({manifest});
  for(const item of partial) {
    const file=manifest.files.find(row=>locations.blob(row.sha256)===item.url);
    assert.ok(!calls.includes(file.path));
  }
  assert.ok(attempted.some(path=>!calls.includes(path)));
  assert.deepEqual(pins,[manifest.version]);
});

test('unstaged, broken gzip and oversize responses use the ordinary asset path',async()=>{
  for(const bad of [undefined,Buffer.from('bad'),gzipSync(Buffer.alloc(1100000))]){
    const {app,manifest,calls,compressed,pins}=await fixture();
    for(const key of compressed.keys())compressed.set(key,bad);
    await app.install({manifest});
    assert.equal(calls.filter(path=>!compressed.has(path)).length,81);
    assert.deepEqual(pins,[manifest.version]);
  }
});

test('quota errors remain fatal and never publish a partial voyage',async()=>{
  const {app,manifest,content,locations,state,pins}=await fixture();
  content.put=async()=>{throw new DOMException('full','QuotaExceededError');};
  await assert.rejects(app.install({manifest}),/공간/);
  assert.deepEqual(pins,[]);
  assert.equal(await state.match(locations.ready(manifest.version)),undefined);
});

