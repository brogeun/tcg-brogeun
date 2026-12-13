import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createJohtoPack, checkPackManifest, packLocations} from '../src/johto-pack.mjs';

const root = new URL('https://example.test/games/kanto/');
const sha = data => createHash('sha256').update(data).digest('hex');
function list(documents) {
  const files = Object.keys(documents).sort().map(path => ({path, bytes:Buffer.byteLength(documents[path]), sha256:sha(documents[path])}));
  const version = sha(files.map(f=>f.sha256+' '+f.bytes+' '+f.path+'\n').join(''));
  return {files, version};
}
function cachesFixture() {
  const stores = new Map();
  return {async open(name) {
    if (!stores.has(name)) {
      const entries = new Map();
      stores.set(name, {
        async match(key) { return entries.get(key)?.clone(); },
        async put(key, response) { entries.set(key, response.clone()); },
        async keys() { return [...entries.keys()].map(url => ({url})); },
        async delete(key) { return entries.delete(key); },
      });
    }
    return stores.get(name);
  }};
}
function fixture() {
  const docs = {'johto/index.html':'<html lang="ko">','johto/map.json':'{"map":1}','johto/sound.bin':'audio'};
  const state = {offline:false, bad:null, missing:null, requested:[], pinned:[]};
  const storage = cachesFixture(), locations = packLocations(root);
  const request = async url => {
    if (state.offline) throw TypeError('offline');
    const path = url.pathname.slice(root.pathname.length);
    if (path === 'johto/pack-manifest.json') return Response.json(list(docs));
    state.requested.push(path);
    if (state.missing === path) return new Response(null,{status:404});
    return new Response(state.bad===path?'corrupt':docs[path]);
  };
  const app = () => createJohtoPack({root,request,storage,locks:null,activate:async()=>{},
    pin: async (_root,version) => { state.pinned.push(version); }});
  return {docs,state,storage,locations,app};
}

test('network interruption never creates a ready record; next app only fetches missing files', async () => {
  const {docs,state,storage,locations,app} = fixture();
  const {manifest,downloadBytes}=await app().plan();
  assert.equal(downloadBytes,Object.values(docs).reduce((n,s)=>n+Buffer.byteLength(s),0));
  const last=manifest.files.at(-1);
  const content=await storage.open(locations.content), receipts=await storage.open(locations.state);
  // Simulate termination after two assets reached durable storage.
  for(const f of manifest.files.slice(0,-1)) await content.put(locations.blob(f.sha256),new Response(docs[f.path]));
  state.missing=last.path;
  await assert.rejects(app().install({manifest}), {code:'JOHTO_PACK_SOURCE_CHANGED'});
  assert.equal(await receipts.match(locations.ready(manifest.version)),undefined);
  assert.deepEqual(state.pinned,[]);
  assert.equal((await app().plan()).downloadBytes,last.bytes);
  state.missing=null;state.requested=[];
  await app().install({manifest});
  assert.deepEqual(state.requested,[last.path]);
  assert.deepEqual(state.pinned,[manifest.version]);
  assert.ok(await receipts.match(locations.ready(manifest.version)));
  state.offline=true;
  const resume=await app().plan({version:manifest.version,verify:true});
  assert.equal(resume.downloadBytes,0);
  await app().install({manifest:resume.manifest,allowDownload:false});
});

test('a checksum mismatch is retried, and a corrupt local blob cannot pass automatic title verification', async () => {
  const {docs,state,storage,locations,app}=fixture();
  const {manifest}=await app().plan();
  state.bad='johto/map.json';
  await assert.rejects(app().install({manifest}), {code:'JOHTO_PACK_SOURCE_CHANGED', message:/map\.json/});
  state.bad=null;
  await app().install({manifest});
  const file=manifest.files.find(f=>f.path==='johto/map.json'),content=await storage.open(locations.content);
  await content.put(locations.blob(file.sha256),new Response('{"map":0}'));
  state.requested=[];
  await assert.rejects(app().install({manifest,allowDownload:false}),{code:'JOHTO_PACK_REPAIR_REQUIRED'});
  assert.deepEqual(state.requested,[]);
  assert.equal((await app().plan()).downloadBytes,Buffer.byteLength(docs[file.path]));
  await app().install({manifest});
  assert.deepEqual(state.requested,[file.path]);
  assert.equal(await (await content.match(locations.blob(file.sha256))).text(),docs[file.path]);
});

test('a partial update or quota failure cannot remove or repoint the old ready release',async()=>{
  const {docs,state,storage,locations,app}=fixture();
  const first=await app().plan();
  await app().install(first);
  docs['johto/index.html']='<html lang="ko">new';
  const next=await app().plan(), content=await storage.open(locations.content), receipts=await storage.open(locations.state);
  const original=content.put;
  content.put=async()=>{throw new DOMException('full','QuotaExceededError');};
  await assert.rejects(app().install(next),/공간/);
  content.put=original;
  assert.ok(await receipts.match(locations.ready(first.version)));
  assert.equal(await receipts.match(locations.ready(next.version)),undefined);
  state.offline=true;
  assert.equal((await app().plan({version:first.version})).version,first.version);
  await app().install({manifest:first.manifest,allowDownload:false});
});

test('invalid paths, version mismatch and cancellation are rejected before readiness',async()=>{
  const {docs,state,storage,locations,app}=fixture();
  await assert.rejects(checkPackManifest(list({...docs,'../outside':'bad'})));
  const {manifest}=await app().plan();
  await assert.rejects(checkPackManifest({...manifest,version:'0'.repeat(64)}));
  const controller=new AbortController();
  controller.abort();
  await assert.rejects(app().install({manifest,signal:controller.signal}),{name:'AbortError'});
  assert.deepEqual(state.pinned,[]);
  assert.equal(await (await storage.open(locations.state)).match(locations.ready(manifest.version)),undefined);
});

test('an asset evicted before the ready write prevents departure and is the only file requested again', async()=>{
  const {app,locations,storage,state}=fixture(),{manifest}=await app().plan();
  const content=await storage.open(locations.content), receipts=await storage.open(locations.state);
  const lost=manifest.files[0];
  const original=content.keys;
  let enumerations=0;
  content.keys=async()=>{
    if(++enumerations===2) await content.delete(locations.blob(lost.sha256));
    return original();
  };
  await assert.rejects(app().install({manifest}),{code:'JOHTO_PACK_REPAIR_REQUIRED'});
  assert.deepEqual(state.pinned,[]);
  assert.equal(await receipts.match(locations.ready(manifest.version)),undefined);
  state.requested=[];
  await app().install({manifest});
  assert.deepEqual(state.requested,[lost.path]);
});
