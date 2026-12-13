import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import * as core from '../src/core.mjs';
import * as i18n from '../src/i18n.mjs';
import * as escapeActions from '../src/escape-action.mjs';

// Exercise the actual release methods without a GPU or persistent browser state.
function runtime(file,name,dependencies={}){
 const source=readFileSync(new URL('../src/'+file,import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace(/^export\s*\{[^}]*\};?\r?\n/gm,'').replace(/^export /gm,'').replaceAll('import.meta.url','__moduleUrl');
 return new Function(...Object.keys(dependencies),'__moduleUrl',source+'\nreturn '+name+';')(...Object.values(dependencies),new URL('../src/'+file,import.meta.url).href);
}
const World=runtime('world.mjs','World',{THREE});
const cancelFieldAction=runtime('field-actions.mjs','cancelFieldAction',{THREE,...i18n});
const Game=runtime('game.mjs','Game',{THREE,...core,...i18n,escapeActions,cancelFieldAction});
const noop=()=>{};
const home={id:'verdant',name:'Home',theme:'grass',description:'Home'},away={id:'waterside',name:'Coast',theme:'water',description:'Coast'};
function environment(){
 const w=Object.create(World.prototype),source={safePoint:{position:{x:2,z:4}}};
 Object.assign(w,{biome:home,region:home.id,compositions:{regions:{verdant:source,waterside:{safePoint:{position:{x:8,z:10}}}}},composition:structuredClone(source),level:new THREE.Group(),actors:new THREE.Group(),effects:new THREE.Group(),colliders:[{x:1,z:2,r:1}],interactions:[{kind:'pickup',key:'cache'}],cameraTarget:new THREE.Vector3(),particles:[],rings:[],beams:[],orbit:{},height:()=>0});
 w.ground=new THREE.Mesh(new THREE.PlaneGeometry(),new THREE.MeshBasicMaterial());w.ground.userData.owned=true;w.level.add(w.ground);return w;
}
function model(){const m=new THREE.Group();m.userData.releases=0;m.userData.release=()=>{m.userData.releases++;m.removeFromParent();};return m;}
function game(w=environment()){
 const g=Object.create(Game.prototype);
 Object.assign(g,{world:w,biomes:[home,away],biomeById:new Map([[home.id,home],[away.id,away]]),byId:new Map([1,4,7,25].map(id=>[id,{id,name:'Partner '+id}])),resources:{create:async()=>model()},save:{region:'verdant',discovered:['verdant'],expedition:{pickupClaims:{cache:123}},playTime:50,worldTime:9,settings:{motion:true}},regionEpoch:3,showcase:[],wild:[],tasks:[],projectiles:[],keys:new Set(),phase:'title',feedback:{clear:noop},emit:noop,notify:noop,compositions:w.compositions,safeSpawnPosition:p=>p,persist:()=>true,restoreFoodDrops:noop,updateSupplies:noop});
 g.createPlayer=async position=>{const m=model();m.position.set(position[0],0,position[1]);w.actors.add(m);g.player={model:m};};
 g.populate=async()=>{const m=model();w.actors.add(m);g.wild.push({model:m,label:{remove:noop}});};
 return g;
}

test('a completed title environment is consumed once without recreating scenery, collisions or interactions',()=>{
 const w=environment(),level=w.level,ground=w.ground,colliders=w.colliders,interactions=w.interactions;w.dayBlend=0;w.interiorBlend=.8;
 assert.equal(w.markTitlePreview(home),true);
 const effect=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshBasicMaterial());w.effects.add(effect);w.particles.push({mesh:effect});
 assert.equal(w.consumeTitlePreview(home),true);
 assert.equal(w.level,level);assert.equal(w.ground,ground);assert.equal(w.colliders,colliders);assert.equal(w.interactions,interactions);
 assert.equal(w.effects.children.length,0);assert.deepEqual(w.particles,[]);assert.equal(w.previewMarkersHidden,undefined);
 assert.equal(w.dayBlend,undefined,'night title lighting cannot leak into the new daytime expedition');assert.equal(w.interiorBlend,undefined,'entry starts from the same lighting state as a rebuilt environment');
 assert.deepEqual(w.cameraTarget.toArray(),[2,1,4]);assert.equal(w.consumeTitlePreview(home),false);
 w.clearLevel();
});

for(const changed of ['region','biome','source','composition','level','ground'])test('title environment reuse refuses a changed '+changed,()=>{
 const w=environment();w.markTitlePreview(home);
 if(changed==='source')w.compositions.regions.verdant=structuredClone(w.compositions.regions.verdant);
 else if(changed==='region')w.region=away.id;
 else if(changed==='biome')w.biome={...home};
 else if(changed==='composition')w.composition=structuredClone(w.composition);
 else if(changed==='level')w.level=new THREE.Group();
 else w.ground=new THREE.Mesh();
 assert.equal(w.consumeTitlePreview(home),false);assert.equal(w.titlePreview,null);
});

test('clearing a level or preparing an incomplete preview cannot leave a reusable title environment',()=>{
 const w=environment();w.markTitlePreview(home);w.clearLevel();assert.equal(w.consumeTitlePreview(home),false);
 assert.equal(w.markTitlePreview(home),false);
});

test('same-home field entry replaces title actors and tasks but keeps the prepared scenery and normal entry setup',async()=>{
 const w=environment(),g=game(w),level=w.level,colliders=w.colliders,interactions=w.interactions;let builds=0,entered=0,gates=0;
 w.build=async()=>{builds++;};w.updateGates=()=>{gates++;};g.expedition={entered:()=>entered++,state:{shortcuts:[]}};
 await g.loadShowcase();const previews=[...g.showcase];g.tasks=[{delay:1,epoch:g.regionEpoch,fn:noop}];
 await g.enterRegion(home.id,[2,4]);
 assert.equal(builds,0);assert.equal(g.regionEpoch,4);assert.deepEqual(g.tasks,[]);assert.equal(entered,1);assert.equal(gates,1);
 assert.equal(w.level,level);assert.equal(w.colliders,colliders);assert.equal(w.interactions,interactions);assert.equal(w.interactions[0].usedUntil,123);
 assert.equal(g.showcase.length,0);assert.ok(previews.every(m=>m.userData.releases===1));assert.equal(w.actors.children.length,2);assert.equal(g.wild.length,1);assert.equal(g.phase,'playing');
 await g.enterRegion(home.id,[2,4]);assert.equal(builds,1,'a played map must use the ordinary rebuild path');assert.equal(g.regionEpoch,5);
 g.clearActors();w.clearLevel();
});

test('continuing a different saved region always consumes the preview and builds the destination',async()=>{
 const w=environment(),g=game(w);let built=null;
 w.build=async biome=>{built=biome;};await g.loadShowcase();g.save.region=away.id;
 await g.enterRegion(away.id,[8,10]);assert.equal(built,away);assert.equal(w.titlePreview,null);assert.equal(g.save.region,away.id);assert.deepEqual(g.save.position,[8,10]);
 g.clearActors();w.clearLevel();
});

test('a late preview model is released after a transition instead of attaching to the new region',async()=>{
 const w=environment(),g=game(w);let resolve;
 g.resources.create=()=>new Promise(yes=>{resolve=yes;});const pending=g.loadShowcase();
 g.regionEpoch++;g.clearActors();const late=model();resolve(late);assert.equal(await pending,false);
 assert.equal(late.userData.releases,1);assert.equal(w.actors.children.length,0);assert.equal(w.titlePreview,null);
 w.clearLevel();
});

test('a failed preview model load never marks a partially prepared title as reusable',async()=>{
 const w=environment(),g=game(w);let requests=0;
 g.resources.create=async()=>{if(++requests===2)throw Error('model unavailable');return model();};
 await assert.rejects(g.loadShowcase(),/model unavailable/);assert.equal(w.titlePreview,null);assert.equal(g.showcase.length,1);
 g.clearActors();w.clearLevel();
});

test('intro sets its camera and schedules rendering without building a field or compiling unused shaders',async()=>{
 const w=environment(),g=game(w),originalRaf=globalThis.requestAnimationFrame,calls=[];
 w.build=()=>assert.fail('a title must not build a field');
 g.loadShowcase=()=>assert.fail('a title must not request models');
 w.prepareFirstFrame=()=>assert.fail('a title must not compile field shaders');
 g.emit=(type,value)=>{if(type==='progress'&&value===1)calls.push('ready');};
 globalThis.requestAnimationFrame=()=>{assert.deepEqual(w.orbit,{distance:23,pitch:.47,yaw:.48});calls.push('schedule');};
 try{await g.intro();assert.deepEqual(calls,['ready','schedule']);}
 finally{if(originalRaf===undefined)delete globalThis.requestAnimationFrame;else globalThis.requestAnimationFrame=originalRaf;w.clearLevel();}
});

test('only the selected visible starter animates and selecting another resumes its next frame',()=>{
 const w=environment(),g=game(w),originalDocument=globalThis.document,originalRaf=globalThis.requestAnimationFrame;
 const counts=[0,0,0,0];g.showcase=counts.map((_,i)=>{const m=model();m.userData.update=()=>counts[i]++;return m;});
 Object.assign(g,{phase:'starter',lastFrame:0,player:null,target:null,feedback:{pause:0,slow:0,update:noop},offerPendingMove:noop,audio:{update:noop},fail:error=>{throw error;}});w.update=noop;w.render=noop;
 globalThis.document={hidden:false};globalThis.requestAnimationFrame=noop;
 try{
  g.focusStarter(1);g.tick(16);g.tick(32);assert.deepEqual(counts,[2,0,0,0]);
  g.focusStarter(7);g.tick(48);assert.deepEqual(counts,[2,0,1,0]);
  g.phase='title';g.showcase.forEach(m=>m.visible=true);g.tick(64);assert.deepEqual(counts,[3,1,2,1]);
 }finally{if(originalDocument===undefined)delete globalThis.document;else globalThis.document=originalDocument;if(originalRaf===undefined)delete globalThis.requestAnimationFrame;else globalThis.requestAnimationFrame=originalRaf;w.clearLevel();}
});
