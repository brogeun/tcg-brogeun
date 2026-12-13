import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as core from '../src/core.mjs';
import * as checkpoints from '../src/checkpoints.mjs';
import {migrateFiveSave} from '../src/save-migration.mjs';
import {applyImportedSave} from '../src/save-import.mjs';
import {REGION_IDS,REGION_GROUPS,FIVE_WORLD} from '../src/five-regions.mjs';
import {SIDE_REGION_IDS,RUNTIME_REGION_IDS,isRuntimeRegion} from '../src/side-regions.mjs';

const data=JSON.parse(readFileSync(new URL('../data/five-world.json',import.meta.url),'utf8'));
const byId=new Map(data.species.map(s=>[s.id,s]));
// Runtime composition is intentionally separate from the canonical five-map data.
const compositions={...data.compositions,regions:{...data.compositions.regions,harbor:{safePoint:{position:{x:-19,z:14}}}}};
const biomes=[...data.biomes,{id:'harbor',name:'성도행 선착장',spawnTable:[],connections:['waterside']}];
const biomeById=new Map(biomes.map(b=>[b.id,b]));
const preserved=['checkpointId','collection','party','dex','inventory','coins','quests','bosses','flags','playTime','worldTime','weather','settings','expedition','journey','survival','migration'];

function saveFixture(region='harbor'){
 const save=migrateFiveSave(core.newSave(),data.compositions);save.starter=25;
 const partner=core.makePokemon(byId.get(25),47,true);Object.assign(partner,{uid:'harbor-owner',exp:153,friendship:150,moveIds:[84,98],knownMoveIds:[84,98,85],pendingMoveIds:[85],cooldowns:{84:1.5},basicCooldown:.2});
 const mewtwo=core.makePokemon(byId.get(150),73,false);Object.assign(mewtwo,{uid:'harbor-mewtwo',exp:482,friendship:95});
 core.registerCaught(save,partner);core.registerCaught(save,mewtwo);
 save.checkpointId='original-import-identity';save.region=region;save.position=[-19,14];save.discovered=['verdant','waterside',region];save.bosses=[144,145,146,150];
 save.inventory['ultra-ball']=23;save.inventory['rare-candy']=4;save.coins=2931;save.quests={'eevee-survey':true,'harbor-local':{stage:2}};save.flags={'mew-puzzle':true,'local-fixture':true};
 save.playTime=8921;save.worldTime=21.4;save.weather='rain';save.expedition.tokens=13;save.expedition.landmarks=['waterside-beach'];save.expedition.openedRoutes=['waterside'];
 save.survival.drops=[{id:'harbor-berry-1',region:'harbor',x:-13,z:11,createdAt:8810},{id:'coast-berry-1',region:'waterside',x:22,z:25,createdAt:8820}];
 return save;
}
function memoryStorage(){const values=new Map(),writes=[];return {values,writes,getItem:key=>values.get(key)??null,setItem(key,value){values.set(key,String(value));writes.push(key);},removeItem:key=>values.delete(key)};}
function assertProgress(actual,expected){for(const key of preserved)assert.deepEqual(actual[key],expected[key],key);}
function gameFixture(save=saveFixture(),storage=memoryStorage()){
 const g={save,storage,compositions,byId,biomeById,biomes,phase:'playing',homeRegion:'verdant',keys:new Set(),tasks:[],projectiles:[],wild:[],regionEpoch:0,
  activeMoves:[],cooldowns:[0,0,0,0],basicCooldown:0,spawnIndex:0,autosave:0,notifications:[],entered:[],notify(...args){g.notifications.push(args);},closePanel(){},emit(){},world:{clearEffects(){}},resources:{preload:async()=>{}},clearActors(){g.player=null;}};
 g.expedition={get state(){return g.save.expedition;},timer:0,previousWeather:save.weather,selectedLandmark:null};
 function player(){const p=g.save.collection.find(p=>p.uid===g.save.party[0]);return {pokemon:p,species:byId.get(p.id),level:p.level,hp:p.hp,maxHp:core.maxHP(byId.get(p.id),p.level),status:p.status,model:{position:{x:g.save.position[0],z:g.save.position[1]}}};}
 g.player=player();g.syncPlayer=()=>{if(g.player){g.player.pokemon.hp=g.player.hp;g.player.pokemon.status=g.player.status;}};
 g.persist=()=>{if(g.importApplying||g.restoring||g.survivalDying)return false;g.syncPlayer();core.storeSave(g.save,storage);return true;};
 g.enterRegion=async(region,position)=>{assert.ok(biomeById.has(region));g.save.region=region;g.save.position=[...position];g.player=player();g.phase='playing';g.entered.push(region);g.persist();};
 return g;
}

test('harbor extends runtime region validation without changing the canonical world vocabulary',()=>{
 assert.deepEqual(REGION_IDS,['verdant','waterside','highlands','caldera','complex']);assert.deepEqual(SIDE_REGION_IDS,['harbor']);
 assert.deepEqual(RUNTIME_REGION_IDS,[...REGION_IDS,'harbor']);assert.equal(FIVE_WORLD,'kanto-five-v1');
 assert.deepEqual(data.biomes.map(b=>b.id),REGION_IDS);assert.deepEqual(Object.keys(data.compositions.regions),REGION_IDS);
 assert.equal(core.SAVE_VERSION,3);assert.equal(core.SAVE_KEY,'tcghub:kanto151:v3');assert.equal(data.species.length,151);
 for(const id of ['harbor','verdant','waterside'])assert.equal(isRuntimeRegion(id),true);
 for(const id of ['johto','harbor-2','missing','camp',null,undefined])assert.equal(isRuntimeRegion(id),false);
});

test('harbor parsing and repeated world migration preserve every owned Pokemon and progress record',()=>{
 const save=saveFixture(),before=structuredClone(save),raw=JSON.stringify(save),parsed=core.parseSave(raw);
 assert.equal(parsed.region,'harbor');assert.deepEqual(parsed.position,save.position);assertProgress(parsed,before);
 let migrated=parsed;for(let i=0;i<4;i++)migrated=migrateFiveSave(migrated,compositions);
 assert.deepEqual(migrated,parsed);assert.deepEqual(save,before);assert.deepEqual(migrated.discovered,['verdant','waterside','harbor']);
 assert.equal(migrated.survival.drops[0].region,'harbor');
});

test('harbor primary and backup saves continue without reading or writing real browser storage',()=>{
 const storage=memoryStorage(),save=saveFixture(),old=JSON.stringify(save);storage.values.set(core.SAVE_KEY,old);
 core.storeSave(save,storage);assert.equal(storage.getItem(core.SAVE_KEY+':backup'),old);
 const before=[...storage.values],writes=[...storage.writes],continued=core.loadSave(storage,raw=>migrateFiveSave(raw,compositions));
 assert.equal(continued.region,'harbor');assertProgress(continued,save);assert.deepEqual(continued.position,save.position);
 assert.deepEqual([...storage.values],before);assert.deepEqual(storage.writes,writes);
 storage.values.set(core.SAVE_KEY,'broken');const recovered=core.loadSave(storage,raw=>migrateFiveSave(raw,compositions));
 assert.equal(recovered.region,'harbor');assertProgress(recovered,save);
});

test('unknown active regions and food-drop regions remain invalid',()=>{
 for(const region of ['missing','harbor-2','johto','',null]){
  const save=saveFixture();save.region=region;const raw=JSON.stringify(save);assert.throws(()=>core.parseSave(raw),/saved region/);assert.throws(()=>migrateFiveSave(raw,compositions),/saved region/);assert.equal(JSON.stringify(save),raw);
 }
 for(const region of ['missing','harbor-2','camp']){const save=saveFixture();save.survival.drops[0].region=region;assert.throws(()=>core.parseSave(JSON.stringify(save)),/food drop/);}
});

test('harbor import preserves party identities and progress while giving recovery its own checkpoint identity',async()=>{
 const current=saveFixture('waterside');current.survival.drops=[];const g=gameFixture(current),oldCheckpoint=checkpoints.makeInitialCheckpoint(g);g.checkpoint=oldCheckpoint;
 const oldKey=checkpoints.checkpointKey(current),oldRaw=JSON.stringify(oldCheckpoint);g.storage.values.set(oldKey,oldRaw);g.storage.values.set(core.SAVE_KEY,JSON.stringify(current));
 const incoming=saveFixture(),before=structuredClone(incoming),result=await applyImportedSave(g,incoming);
 assert.equal(result.ok,true);assert.equal(g.save.region,'harbor');assert.deepEqual(g.entered,['harbor']);assert.notEqual(g.save.checkpointId,incoming.checkpointId);
 assertProgress({...g.save,checkpointId:incoming.checkpointId},incoming);assert.deepEqual(incoming,before);assert.equal(g.storage.getItem(oldKey),oldRaw);
 const continued=core.loadSave(g.storage,raw=>migrateFiveSave(raw,compositions));assert.equal(continued.region,'harbor');assertProgress(continued,g.save);
 assert.ok(checkpoints.validateRecord(JSON.stringify(g.checkpoint),g));
});

test('safe harbor checkpoint validation and recovery preserve saved identities and progress',async()=>{
 const g=gameFixture(),before=structuredClone(g.save);g.checkpoint=checkpoints.makeInitialCheckpoint(g);
 const validated=checkpoints.validateRecord(JSON.stringify(g.checkpoint),g);assert.equal(validated.save.region,'harbor');assertProgress(validated.save,before);
 g.save.coins+=800;g.save.inventory['ultra-ball']--;g.save.collection[0].exp+=50;g.save.region='waterside';g.save.position=[22,25];
 assert.equal(await checkpoints.restoreCheckpoint(g),true);assert.equal(g.save.region,'harbor');assert.deepEqual(g.save.position,[-19,14]);assertProgress(g.save,before);assert.deepEqual(g.entered,['harbor']);
 const stored=core.parseSave(g.storage.getItem(core.SAVE_KEY));assertProgress(stored,before);
});

test('all fourteen legacy maps keep their original five-region conversion and do not accept unmarked side maps',()=>{
 for(const [target,legacy] of Object.entries(REGION_GROUPS))for(const region of legacy){
  const save=saveFixture();delete save.worldId;save.version=2;save.region=region;save.discovered=['camp',region];save.survival.drops=[];
  const before=structuredClone(save),out=migrateFiveSave(save,data.compositions),point=data.compositions.regions[target].safePoint.position;
  assert.equal(out.region,target);assert.deepEqual(out.position,[point.x,point.z]);assert.equal(out.worldId,FIVE_WORLD);assert.deepEqual(save,before);
  for(const key of ['checkpointId','collection','party','dex','inventory','coins','quests','bosses','flags','playTime','worldTime','weather','settings'])assert.deepEqual(out[key],before[key],region+' '+key);
 }
 const unmarked=saveFixture();delete unmarked.worldId;assert.throws(()=>migrateFiveSave(unmarked,compositions),/Unmapped saved region/);
});
