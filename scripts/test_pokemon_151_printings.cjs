const assert = require('node:assert/strict');
const test = require('node:test');
const catalog = require('../assets/japanese-catalog.js');
const match = require('../assets/contained-card-match.js');
const prices = require('../assets/contained-card-prices.js');
const base = require('../data/cards-by-set/SV2a.json').cards;
const { mirrors } = require('../data/pokemon-151-mirrors.json');
const products = require('../data/cards-meta.json').cards.filter(p => p.brand === 'pokemon' && /\[SV2a \d+\/165\]/i.test(p.name));
const cards = catalog.expand151Mirrors(base, mirrors);
const identity = card => ({...card, brand:'pokemon', language:'ja', setCode:'SV2a', boxCode:'SV2a'});
const resolve = match.createResolver(products);

test('Japanese 151 keeps all 210 card numbers and separates 153 pairs of mirrors', () => {
  assert.equal(new Set(cards.map(c => c.number)).size, 210);
  assert.equal(cards.length, 516);
  assert.equal(new Set(cards.map(c => c.id)).size, 516);
  assert.deepEqual(cards.reduce((result,c) => {
    result[c.finish] = (result[c.finish] || 0) + 1;
    return result;
  }, {}), {standard:210, 'monster-ball':153, 'master-ball':153});
  assert.deepEqual(cards.map(c => c.id).sort(), products.map(p => p.id).sort());
  for (const card of cards) {
    const product = products.find(p => p.id === card.id);
    assert.equal(resolve(identity(card)).id, card.id, card.id);
    if (card.finish !== 'standard') {
      assert.equal(card.image, product.thumbnailUrl);
      assert.equal(card.name, product.name.trim());
      assert.equal(card.minPrice, undefined);
    }
  }
});

test('Japanese 151 cannot substitute another finish, an unverified product ID, or a foreign language', () => {
  const pikachu = cards.find(c => c.id === '128147');
  const target = identity(pikachu);
  const siblings = products.filter(p => p.name.includes('025/165'));
  assert.equal(match.resolve(target, siblings.filter(p => p.id !== target.id)).id, null);
  const exact = siblings.find(p => p.id === target.id);
  for (const product of [
    {...exact, name:siblings.find(p => p.id === '127809').name},
    {...exact, productNumber:'pkmn-tcg-en-SV2a-025'},
    {...exact, language:'en'},
    {...exact, name:exact.name.replace('025/165', '125/165')}
  ]) assert.equal(match.resolve(target, [product]).status, 'conflict');
  assert.equal(catalog.expand151Mirrors([base.find(b=>b.id==='127808')], {
    '025/165':{...mirrors['025/165'], baseId:'123'}
  }).length, 1);
});

test('box card details resolve all three Pikachu printings to their own products', async () => {
  const sample = cards.filter(c => c.number === '025/165');
  assert.deepEqual(sample.map(c => c.id), ['127808','127809','128147']);
  assert.deepEqual(sample.map(c => c.versionLabel), ['일반판','몬스터볼 미러','마스터볼 미러']);
  for (const card of sample) {
    const target = await prices.prepareTarget(identity(card), {services:{
      match, loadProducts:async()=>products, loadDetails:async()=>({cards:{}}),
      loadArtworkBindings:async()=>({schemaVersion:1, links:[], variants:[]})
    }});
    assert.equal(target.snkrProduct.id, card.id);
  }
});
