import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {withHarbor} from '../src/harbor-runtime.mjs';
import {REGION_IDS,FIVE_WORLD} from '../src/five-regions.mjs';
import * as core from '../src/core.mjs';
import * as i18n from '../src/i18n.mjs';
import {migrateFiveSave} from '../src/save-migration.mjs';
import {recommendObjective} from '../src/objectives.mjs';
import {baseComposition} from '../src/base-layout.mjs';

const read=name=>JSON.parse(readFileSync(new URL(`../data/${name}.json`,import.meta.url),'utf8'));
const canonical=read('five-world'),species=read('species');
const input={biomes:read('biomes'),compositions:read('region-compositions'),regionsLocalized:read('regions-localized')};
const milestones=[5,10,20,30,50,75,100,125,150,151];
const idsThrough=n=>Array.from({length:n},(_,i)=>i+1);
i18n.configureLocale({messages:read('locale-messages'),entities:read('locale-entities'),literals:read('locale-literals')},'ko-KR');

// Evaluate the actual Expedition body with the browser/GPU imports replaced.
// Travel, objective selection and unlock/reward methods remain the production code.
const expeditionSource=readFileSync(new URL('../src/expedition.mjs',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,'');
const dependencies={...core,...i18n,recommendObjective};
const {Expedition}=new Function(...Object.keys(dependencies),expeditionSource+'\nreturn {Expedition};')(...Object.values(dependencies));

function freezeDeep(value){if(value&&typeof value==='object'&&!Object.isFrozen(value)){for(const child of Object.values(value))freezeDeep(child);Object.freeze(value);}return value;}
function gameFixture(world=input,{ids=idsThrough(25),bosses=[],discovered=['verdant','waterside'],region='waterside',mewPuzzle=false}={}){
 const save=migrateFiveSave(core.newSave(),input.compositions);save.starter=1;save.discovered=[...discovered];save.region=region;save.bosses=[...bosses];
 for(const id of ids)core.registerCaught(save,core.makePokemon(species[id-1],20));
 save.flags['mew-puzzle']=mewPuzzle;save.expedition.claimedMilestones=milestones.filter(n=>n<=core.caughtCount(save));
 const g={save,species,byId:new Map(species.map(s=>[s.id,s])),biomes:world.biomes,biomeById:new Map(world.biomes.map(b=>[b.id,b])),compositions:world.compositions,
  world:{interactions:[],orbit:{yaw:0}},notifications:[],events:[],audio:{play(){}},notify(...args){g.notifications.push(args);},emit(...args){g.events.push(args);}};
 g.expedition=new Expedition(g,world.compositions);
 void g.expedition.state;
 g.canTravel=id=>{const b=g.biomeById.get(id);return !!b&&g.expedition.permit(id)&&(save.discovered.includes(id)||b.connections.some(id=>save.discovered.includes(id)));};
 return g;
}

test('runtime overlay leaves frozen canonical five-map inputs and all 151 species unchanged',()=>{
 const before=structuredClone(input),speciesBefore=structuredClone(species),frozen=freezeDeep(structuredClone(input));
 const out=withHarbor(frozen);
 assert.deepEqual(input,before);assert.deepEqual(frozen,before);assert.deepEqual(species,speciesBefore);
 assert.deepEqual(input.biomes.map(b=>b.id),REGION_IDS);assert.deepEqual(Object.keys(input.compositions.regions),REGION_IDS);
 assert.deepEqual(input.biomes,canonical.biomes);assert.deepEqual(input.compositions,canonical.compositions);assert.deepEqual(species,canonical.species);
 assert.equal(species.length,151);assert.deepEqual(species.map(s=>s.id),idsThrough(151));
 assert.equal(out.biomes.length,6);assert.deepEqual(out.biomes.map(b=>b.id),[...REGION_IDS,'harbor']);assert.equal(FIVE_WORLD,'kanto-five-v1');
});

test('approved coastal trail reaches the separate entrance at the exact preview coordinates',()=>{
 const out=withHarbor(input),coast=out.compositions.regions.waterside,trail=coast.paths.find(p=>p.id==='waterside-harbor-trail'),entrance=coast.entrances.find(e=>e.to==='harbor');
 assert.deepEqual(trail.points,[[33,25],[35,28],[37,31],[37,39]]);assert.equal(trail.width,2.2);assert.equal(trail.surface,'soil');
 assert.deepEqual(entrance.position,{x:37,z:39});assert.deepEqual(trail.points.at(-1),[entrance.position.x,entrance.position.z]);
 for(const [x,z] of trail.points){assert.ok(x>=coast.playableBounds.min[0]&&x<=coast.playableBounds.max[0]);assert.ok(z>=coast.playableBounds.min[1]&&z<=coast.playableBounds.max[1]);}
});

test('preparing coastal facilities before harbor creation keeps rest and saving on the harbor map',()=>{
 const regions=Object.fromEntries(Object.entries(input.compositions.regions).map(([id,c])=>[id,baseComposition(c)]));
 const runtime=withHarbor({...input,compositions:{...input.compositions,regions}});
 const {harbor,waterside}=runtime.compositions.regions;
 assert.ok(waterside.baseLayout.points.save[1]>harbor.playableBounds.max[1]);
 assert.equal(harbor.baseLayout,undefined);
 assert.deepEqual(harbor.safePoint.position,{x:-18,z:12});
});

test('travel connections and arrival metadata return visitors to the coastal trail',()=>{
 const out=withHarbor(input),byId=new Map(out.biomes.map(b=>[b.id,b]));
 assert.ok(byId.get('waterside').connections.includes('harbor'));assert.deepEqual(byId.get('harbor').connections,['waterside']);
 const forward=out.compositions.regions.waterside.entrances.find(e=>e.to==='harbor'),back=out.compositions.regions.harbor.entrances.find(e=>e.to==='waterside');
 assert.deepEqual(forward.arrivalPosition,[-24,14]);assert.deepEqual(back.arrivalPosition,[37,35]);assert.deepEqual(back.position,{x:-26,z:16});
 for(const [destination,entrance] of [['harbor',forward],['waterside',back]]){
  const bounds=out.compositions.regions[destination].playableBounds,[x,z]=entrance.arrivalPosition;
  assert.ok(Number.isFinite(x)&&Number.isFinite(z));assert.ok(x>=bounds.min[0]&&x<=bounds.max[0]&&z>=bounds.min[1]&&z<=bounds.max[1]);
 }
 assert.equal(byId.has('johto'),false);assert.equal(out.compositions.regions.harbor.entrances.some(e=>e.to!=='waterside'),false);
});

test('harbor has bounded common wildlife without special encounters or discovery rewards',()=>{
 const out=withHarbor(input),biome=out.biomes.find(b=>b.id==='harbor'),region=out.compositions.regions.harbor;
 assert.equal(biome.sideArea,true);assert.equal(region.sideArea,true);assert.deepEqual(biome.spawnTable.map(e=>e.speciesId),[16,19,54,79]);assert.deepEqual(biome.specialEncounters,[]);
 for(const key of ['landmarks','specialBindings','digSites'])assert.deepEqual(region[key],[],key);
 assert.equal(region.budget.maxActiveWild,6);assert.equal(region.ecologyPockets.length,6);assert.equal(new Set(region.ecologyPockets.map(p=>p.habitatGroup)).size,3);assert.ok(!region.services);assert.ok(!region.labDoor);assert.ok(!region.fishingPoint);
 assert.equal(out.compositions.shortcuts.some(s=>s.regionId==='harbor'),false);
 assert.equal(region.safePoint.id,'harbor-rest');assert.ok(Number.isFinite(region.safePoint.position.x)&&Number.isFinite(region.safePoint.position.z));
});

test('all original biome and composition content is preserved apart from the single coastal link',()=>{
 const out=withHarbor(input);
 for(const id of REGION_IDS){
  const originalBiome=input.biomes.find(b=>b.id===id),actualBiome=out.biomes.find(b=>b.id===id);
  if(id!=='waterside'){assert.deepEqual(actualBiome,originalBiome);assert.deepEqual(out.compositions.regions[id],input.compositions.regions[id]);continue;}
  assert.deepEqual({...actualBiome,connections:actualBiome.connections.filter(id=>id!=='harbor')},originalBiome);
  const region=out.compositions.regions[id];assert.deepEqual({...region,paths:region.paths.filter(p=>p.id!=='waterside-harbor-trail'),entrances:region.entrances.filter(e=>e.to!=='harbor')},input.compositions.regions[id]);
 }
 for(const key of Object.keys(input.compositions).filter(k=>k!=='regions'))assert.deepEqual(out.compositions[key],input.compositions[key],key);
 for(const [id,text] of Object.entries(input.regionsLocalized))assert.deepEqual(out.regionsLocalized[id],text);
});

test('reapplying the runtime overlay does not duplicate trails, entrances, regions or localization',()=>{
 const once=withHarbor(input),before=structuredClone(once),twice=withHarbor(once),threeTimes=withHarbor(twice);
 assert.deepEqual(once,before);assert.deepEqual(twice,once);assert.deepEqual(threeTimes,once);
 assert.equal(twice.biomes.filter(b=>b.id==='harbor').length,1);
 assert.equal(twice.biomes.find(b=>b.id==='waterside').connections.filter(id=>id==='harbor').length,1);
 assert.equal(twice.compositions.regions.waterside.paths.filter(p=>p.id==='waterside-harbor-trail').length,1);
 assert.equal(twice.compositions.regions.waterside.entrances.filter(e=>e.to==='harbor').length,1);
});

for(const [name,options] of [
 ['coast exploration before Kanto completion',{}],
 ['an uncaught legendary after its victory',{ids:idsThrough(150).filter(id=>id!==144),bosses:[144,145,146,150],discovered:REGION_IDS}],
 ['a completed Kanto journal',{ids:idsThrough(151),bosses:[144,145,146,150,151],discovered:REGION_IDS,mewPuzzle:true}]
])test(`the unvisited harbor cannot replace the existing main-adventure objective: ${name}`,()=>{
 const normal=gameFixture(input,options),expanded=gameFixture(withHarbor(input),options),before=structuredClone(expanded.save);
 assert.deepEqual(recommendObjective(expanded),recommendObjective(normal));assert.notEqual(recommendObjective(expanded).region,'harbor');
 assert.deepEqual(expanded.save,before,'objective selection does not change saved progress or award rewards');
});

test('automatic route unlocks and rewards remain identical to the five-map game',()=>{
 const normal=gameFixture(),expanded=gameFixture(withHarbor(input));
 normal.expedition.refreshUnlocks();expanded.expedition.refreshUnlocks();
 for(const key of ['inventory','coins','dex','bosses','flags','quests','expedition'])assert.deepEqual(expanded.save[key],normal.save[key],key);
 assert.equal(expanded.save.expedition.openedRoutes.includes('harbor'),false);
 assert.deepEqual(expanded.notifications,normal.notifications);assert.deepEqual(expanded.events,normal.events);
 assert.ok(expanded.canTravel('harbor'),'the harbor still allows sightseeing once Waterside is discovered');
});

test('harbor sightseeing guidance preserves the selected Kanto activity and habitat tracking',()=>{
 const g=gameFixture(withHarbor(input),{region:'harbor',discovered:['verdant','waterside','harbor']});
 g.save.expedition.habitatTarget=144;g.save.expedition.journey={selected:'story:coast-rescue:0'};g.expedition.selectedLandmark='waterside-beach';
 const before=structuredClone(g.save),goal=g.expedition.currentActivity();
 assert.equal(goal.id,'harbor-explore');assert.match(goal.description,/승선 조건|boarding gate/);assert.deepEqual(g.expedition.choices(),[]);
 assert.deepEqual(g.save,before);assert.equal(g.expedition.selectedLandmark,'waterside-beach');
});
