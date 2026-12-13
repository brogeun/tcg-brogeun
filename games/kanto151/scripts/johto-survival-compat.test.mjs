import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {advanceSurvival, newSave, SURVIVAL_RATES, survivalDamageFraction} from '../src/core.mjs';
import {ensureSupplies} from '../src/supplies.mjs';

const three = new URL('../vendor/three.module.js', import.meta.url).href;
const hook = registerHooks({resolve(specifier, context, next) {
  return next(specifier === 'three' ? three : specifier, context);
}});
const {tickExpeditionClockAndNeeds, drinkExpeditionWater, refillExpeditionCanteen} =
  await import('../johto/src/kanto-services.mjs');
hook.deregister();

for (const [startTime, drainScale, damageScale] of [
  [0, .5, .25],
  [599.75, .5, .25],
  [599.875, 1, 1],
  [600, 1, 1],
]) {
  test('Johto and Kanto apply the same survival rates to a tick starting at ' + startTime, () => {
    const dt = .125;
    const save = newSave();
    save.playTime = startTime;
    save.survival.hunger = 100;
    save.survival.thirst = 0;
    const kanto = structuredClone(save);
    const actor = {pokemon: {hp: 100}, hp: 100, maxHp: 100};

    const result = tickExpeditionClockAndNeeds(save, dt, {moving: true, actor});
    kanto.playTime += dt;
    advanceSurvival(kanto, dt, true);

    const expectedHunger = 100 - dt * SURVIVAL_RATES.hunger.moving * SURVIVAL_RATES.multiplier * drainScale;
    const expectedDamage = dt * actor.maxHp * SURVIVAL_RATES.depletionDamageFraction * damageScale;
    assert.equal(save.playTime, startTime + dt);
    assert.equal(kanto.survival.hunger, expectedHunger);
    assert.equal(result.hunger, expectedHunger);
    assert.equal(dt * actor.maxHp * survivalDamageFraction(kanto), expectedDamage);
    assert.equal(result.damage, expectedDamage);
    assert.equal(actor.hp, 100 - expectedDamage);
    assert.equal(actor.pokemon.hp, actor.hp);
  });
}

for (const [label, action] of [['drink', drinkExpeditionWater], ['refill', refillExpeditionCanteen]]) {
  for (const hasFlags of [false, true]) {
    test(label + ' restores water and ' + (hasFlags ? 'existing' : 'absent') + ' flags after save failure', () => {
      const save = newSave();
      ensureSupplies(save);
      save.inventory.canteen = 0;
      save.survival.thirst = 10;
      if (hasFlags) save.flags = {'arrived-at-harbor': true, 'water-supply-learned': false};
      else delete save.flags;
      const before = structuredClone(save);
      const writes = [];
      function persist() {
        writes.push(structuredClone(save));
        return false;
      }

      assert.equal(action(save, undefined, undefined, {persist}), null);
      assert.equal(writes.length, 1);
      assert.equal(writes[0].flags['water-supply-learned'], true);
      if (action === drinkExpeditionWater) assert.ok(writes[0].survival.thirst > before.survival.thirst);
      else assert.ok(writes[0].inventory.canteen > before.inventory.canteen);
      assert.deepEqual(save, before);
      assert.equal(action(save, undefined, undefined, {persist: () => true}), true);
      assert.equal(save.flags['water-supply-learned'], true);
      if (hasFlags) assert.equal(save.flags['arrived-at-harbor'], true);
    });
  }
}
