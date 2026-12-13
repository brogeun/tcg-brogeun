import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBattle, dodgeFieldActor, guardBattle, tickBattle} from '../games/kanto151/johto/src/combat.mjs';
import {realmForSpecies} from '../games/kanto151/johto/src/legend-realms.mjs';

const load = path => JSON.parse(readFileSync(new URL('../games/kanto151/' + path, import.meta.url), 'utf8'));
const species = load('johto/data/species.json');
const learnsets = load('johto/data/combat-species.json');
const moves = [...load('data/moves.json'), ...load('johto/data/combat-moves.json')];
const typeChart = load('data/type-chart.json');
const partnerSpecies = load('data/species.json').find(s => s.id === 25);
function encounter(id = 250) {
  const foe = {...species.find(s => s.id === id), ...learnsets.find(s => s.id === id)};
  const partner = {id:25, uid:'test', level:70, hp:999};
  return createBattle(foe, partner, {
    partnerSpecies, moves, typeChart, level:148, legendary:true, guardianRealm:realmForSpecies(id), random:() => .5
  });
}

for (const hz of [30, 40, 60]) {
  test('opening glide contact after a forward dodge at ' + hz + ' Hz', () => {
    const b = encounter();
    // End at the center of the glide lane, 6.3 m forward of the entry point.
    b.hero.model = {position:{x:0, y:1.2, z:-12.3}};
    b.enemy.model = {position:{x:0, y:4, z:-16}};
    const hp = b.hero.hp;
    assert.equal(guardBattle(b), true);
    for (let frame = 0; frame < 4 * hz; frame++) tickBattle(b, 1 / hz);
    assert.ok(b.guardian.spent, 'the glide must touch the player');
    assert.equal(b.hero.hp, hp);
    assert.ok(b.hero.invincible < 1e-8, 'the dodge must not extend the opening window');
  });
}

test('all six guardians preserve remaining protection across a dodge', () => {
  for (const id of [243,244,245,249,250,251]) {
    const b = encounter(id);
    assert.ok(b.guardian);
    tickBattle(b, .25);
    assert.equal(b.hero.invincible, 3.75);
    assert.equal(guardBattle(b), true);
    assert.equal(b.hero.invincible, 3.75);
    assert.equal(b.hero.dodgeCooldown, 1.5);
    assert.equal(guardBattle(b), false);
  }
});

test('ordinary dodges still grant 0.45 s, obey status and preserve longer protection', () => {
  const p = {hp:1, species:{types:['ghost']}, invincible:.1};
  assert.equal(dodgeFieldActor(p), true);
  assert.equal(p.invincible, .45);
  assert.equal(p.phaseDodge, .3);
  assert.equal(dodgeFieldActor({...p, dodgeCooldown:0, status:'trap'}), false);
  p.dodgeCooldown = 0;
  p.invincible = 1.2;
  assert.equal(dodgeFieldActor(p), true);
  assert.equal(p.invincible, 1.2);
});

test('a weakened boss cannot consume a dodge that the movement layer will refuse', () => {
  const b = encounter();
  b.enemy.hp = 0;
  tickBattle(b, .05);
  assert.equal(b.phase, 'weakened');
  assert.equal(guardBattle(b), false);
  assert.equal(b.hero.dodgeCooldown, 0);
});
