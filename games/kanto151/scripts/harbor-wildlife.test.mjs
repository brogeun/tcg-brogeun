import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from '../vendor/three.module.js';
import {createHarborBiome, createHarborComposition, buildHarborScenery} from '../src/harbor-world.mjs';
import {withHarbor} from '../src/harbor-runtime.mjs';
import {ecologyPosition, habitatValid, bodyAt} from '../src/ecology.mjs';
import {newSave, requirementsMet} from '../src/core.mjs';

const read = name => JSON.parse(readFileSync(new URL('../data/' + name + '.json', import.meta.url), 'utf8'));
const source = name => readFileSync(new URL('../src/' + name, import.meta.url), 'utf8');
const biomes = read('biomes'), compositions = read('region-compositions');
const coast = compositions.regions.waterside, biome = createHarborBiome();
const regionSource = source('region-world.mjs');
const heightBody = regionSource.slice(regionSource.indexOf('export function insidePolygon'), regionSource.indexOf('export async function buildRegion')).replace(/^export /gm, '');
const regionHeight = new Function(heightBody + '\nreturn regionHeight;')();
const worldSource = source('world.mjs');
const collisionBody = worldSource.slice(worldSource.indexOf(' collision('), worldSource.indexOf(' burst('));
const collision = new Function('return ({' + collisionBody + '}).collision;')();

function freeze(value) {
 if (value && typeof value === 'object') {for (const child of Object.values(value)) freeze(child); Object.freeze(value);}
 return value;
}
function fixture() {
 const world = {region: 'harbor', composition: createHarborComposition(coast), level: new THREE.Group(), colliders: [], interactions: [], walkSurfaces: [], collision};
 world.height = (x, z) => regionHeight(world, x, z);
 world.owned = object => {object.userData.owned = true; world.level.add(object); return object;};
 // These are the same authored tree/stone bounds used by the region builder.
 for (const prop of world.composition.props) if (prop.collision) world.colliders.push({prop, x: prop.x, z: prop.z, r: prop.collision.radius, h: prop.bounds.height});
 const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
 Object.defineProperty(globalThis, 'document', {configurable: true, value: {createElement(tag) {
  assert.equal(tag, 'canvas'); return {width: 0, height: 0, getContext: () => ({fillRect() {}, fillText() {}})};
 }}});
 try {buildHarborScenery(world);} finally {if (previous) Object.defineProperty(globalThis, 'document', previous); else delete globalThis.document;}
 return {world, wild: [], save: {region: 'harbor'}, dispose() {
  world.level.traverse(object => {object.geometry?.dispose(); if (object.material) for (const material of Array.isArray(object.material) ? object.material : [object.material]) material.dispose();});
  world.level.clear();
 }};
}

test('harbor wildlife contains only four existing common field entries with unchanged source gates and levels', () => {
 assert.deepEqual(biome.spawnTable.map(entry => entry.speciesId), [16, 19, 54, 79]);
 assert.deepEqual(biome.requirements, {caughtCount: 0});
 assert.deepEqual(biome.connections, ['waterside']);
 assert.deepEqual(biome.specialEncounters, []);
 for (const entry of biome.spawnTable) {
  const origin = biomes.find(region => region.id === ([16, 19].includes(entry.speciesId) ? 'verdant' : 'waterside')).spawnTable.find(source => source.speciesId === entry.speciesId && source.method === 'field');
  for (const key of ['method', 'requirements', 'levelRange', 'weight', 'time', 'weather', 'guaranteed']) assert.deepEqual(entry[key], origin[key], entry.speciesId + ' changed ' + key);
  assert.equal(entry.biomeId, 'harbor');
  assert.equal(entry.rarity, undefined);
  assert.equal(entry.encounterChance, undefined);
 }
});

test('coastal amphibians retain the three-record gate while common birds and rodents stay available', () => {
 for (const count of [0, 2, 3]) {
  const save = newSave(); save.dex = Object.fromEntries(Array.from({length: count}, (_, index) => [index + 1, {caught: true, seen: true}]));
  assert.deepEqual(biome.spawnTable.filter(entry => requirementsMet(entry.requirements, save)).map(entry => entry.speciesId), count < 3 ? [16, 19] : [16, 19, 54, 79]);
 }
});

test('runtime harbor habitats preserve canonical maps, travel metadata and the quiet service-free area', () => {
 const input = freeze({biomes: structuredClone(biomes), compositions: structuredClone(compositions)}), before = JSON.stringify(input), out = withHarbor(input), c = out.compositions.regions.harbor;
 assert.equal(JSON.stringify(input), before);
 for (const id of ['verdant', 'highlands', 'caldera', 'complex']) assert.deepEqual(out.compositions.regions[id], input.compositions.regions[id]);
 assert.deepEqual(c.entrances, [{to: 'waterside', position: {x: -26, z: 16}, lookAt: {x: -18, z: 12}, arrivalPosition: [37, 35]}]);
 assert.deepEqual(out.compositions.regions.waterside.entrances.find(entry => entry.to === 'harbor').arrivalPosition, [-24, 14]);
 assert.equal(c.sideArea, true);
 for (const key of ['landmarks', 'specialBindings', 'digSites']) assert.deepEqual(c[key], []);
 for (const key of ['services', 'labDoor', 'fishingPoint']) assert.equal(c[key], undefined);
 assert.ok(c.budget.maxActiveWild > 0 && c.budget.maxActiveWild <= 6);
 assert.ok(c.ecologyPockets.every(pocket => pocket.method === 'field' && pocket.count[1] <= 2));
 assert.equal(c.ecologyPockets.reduce((total, pocket) => total + pocket.count[1], 0), c.budget.maxActiveWild);
});

test('each harbor habitat has actual collision-free, spaced candidates around the complete pier and building scenery', t => {
 const game = fixture(), results = [];
 try {
  assert.ok(game.world.colliders.some(collider => collider.structureId === 'harbor-ticket-hut'));
  assert.ok(game.world.colliders.some(collider => collider.structureId === 'harbor-ferry-hull'));
  assert.ok(game.world.colliders.some(collider => collider.structureId === 'harbor-boarding-barrier'));
  assert.equal(game.world.interactions.filter(interaction => interaction.kind === 'johto-gate').length, 1);
  for (const pocket of game.world.composition.ecologyPockets) {
   const full = game.world.composition;
   game.world.composition = {...full, ecologyPockets: [pocket]};
   game.wild = [];
   for (let index = 0; index < pocket.count[1]; index++) {
    const id = pocket.speciesIds[index % pocket.speciesIds.length], entry = biome.spawnTable.find(entry => entry.speciesId === id), point = ecologyPosition(game, entry, index);
    assert.ok(point, pocket.id + ' lacks space for its authored population');
    assert.equal(point.pocket, pocket);
    assert.ok(habitatValid(game, {id, pocket}, point.x, point.z));
    assert.ok(game.wild.every(actor => Math.hypot(actor.model.position.x - point.x, actor.model.position.z - point.z) >= 2.2));
    const [x, z] = game.world.collision(point.x, point.z, .6);
    assert.ok(Math.hypot(x - point.x, z - point.z) < .05, pocket.id + ' intersects actual scenery');
    assert.ok(point.x < 8, 'A shoreline animal was placed on the ferry or pier');
    const body = bodyAt(game.world, point.x, point.z);
    if ([16, 19].includes(id)) assert.equal(body, undefined, 'Land wildlife entered open sea');
    game.wild.push({hp: 1, model: {position: {x: point.x, z: point.z}}});
    results.push({pocket: pocket.id, id, x: point.x, z: point.z, water: body?.kind === 'water'});
   }
   game.world.composition = full;
  }
  t.diagnostic(JSON.stringify(results));
 } finally {game.dispose();}
});

test('shore habitat offers both legal coastal ground and open-water candidates without crossing the boarding area', () => {
 const game = fixture();
 try {
  const pocket = game.world.composition.ecologyPockets.find(pocket => pocket.speciesIds.includes(54));
  let land = 0, water = 0;
  for (let x = pocket.center[0] - pocket.radius[0]; x <= pocket.center[0] + pocket.radius[0]; x += .25) for (let z = pocket.center[1] - pocket.radius[1]; z <= pocket.center[1] + pocket.radius[1]; z += .25) {
   if (!habitatValid(game, {id: 54, pocket}, x, z)) continue;
   assert.ok(x < 8 && z > 3, 'Shore habitat crossed the pier or gangway');
   if (bodyAt(game.world, x, z)?.kind === 'water') water++; else land++;
  }
  assert.ok(land > 10 && water > 10, 'Amphibians need a usable land and water edge');
 } finally {game.dispose();}
});
