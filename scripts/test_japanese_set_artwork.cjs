const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const artwork = require('../assets/japanese-set-artwork.js');

test('the exact Scarlet and Violet sets use their real existing product images', () => {
  assert.equal(artwork.image({code:'SV1S'}), '/images/box/SV1S.webp');
  assert.equal(artwork.image({code:'SV1V'}), '/images/box/SV1V.webp');
  assert.equal(artwork.image({code:'SV1S',image:'/images/sets/SV1S.jpg'}), '/images/box/SV1S.webp');
  assert.equal(artwork.image({code:'SV1V',image:'images/sets/SV1V.jpg'}), '/images/box/SV1V.webp');
});

test('missing special product covers resolve without inventing a price or selecting a foreign edition', () => {
  for(const code of ['SMP2','EBB','SC','DS','SD']) {
    const entry={code,image:'/images/sets/'+code+'.jpg'};
    assert.match(artwork.originalImage(entry),/^https:\/\/(?:cdn\.snkrdunk\.com|www\.pokemon-card\.com)\//);
    assert.equal(entry.image,'/images/sets/'+code+'.jpg');
    assert.equal(entry.boxId,undefined);
    assert.equal(artwork.image({code:code+'-EN'}),'');
    assert.equal(artwork.image({...entry,image:'https://example.test/other-reviewed-edition.webp'}),'https://example.test/other-reviewed-edition.webp');
  }
  assert.equal(artwork.kind({code:'SD'}),'deck-group');
  for(const code of ['EBB','SC','DS'])assert.equal(artwork.recovered[code].edition,'1ED');
});
test('Sword and Shield asset case matches deployed filenames exactly', () => {
  assert.equal(artwork.image({code:'S12a'}), '/images/box/s12a.webp');
  assert.equal(artwork.image({code:'S7R'}), '/images/box/s7R.webp');
  assert.equal(artwork.image({code:'S7D'}), '/images/box/s7D.webp');
});
test('unrelated products and explicit verified photos cannot be replaced', () => {
  const photo = 'https://cdn.snkrdunk.com/upload_bg_removed/verified-edition.webp';
  const set = {code:'S12a',image:photo,id:'101885',lastPrice:191,currency:'USD'};
  const before = JSON.stringify(set);
  assert.equal(artwork.image(set),photo);
  assert.equal(JSON.stringify(set),before);
  assert.equal(artwork.image({code:'S12a',image:'/images/sets/s12a.jpg'}), '/images/sets/s12a.jpg');
  assert.equal(artwork.image({code:'Neo1'},'/images/box2/Neo1.webp'), '/images/box2/Neo1.webp');
  assert.equal(artwork.image({code:'SV1S-EN'}),'');
  assert.equal(artwork.image({code:'WEB-EN'}),'');
});
test('verified official packaging is explicitly identified as a pack photo', () => {
  assert.equal(artwork.originalImage({code:'BSTXY'}), 'https://www.pokemon-card.com/products/xy/best_of_xy/images/20170330/SM_XY_pillow_1221.jpg');
  assert.equal(artwork.kind({code:'BSTXY'}), 'pack');
  assert.equal(artwork.kind({code:'CP3'}), 'pack');
  assert.equal(artwork.kind({code:'S10P'}), 'pack');
  assert.equal(artwork.kind({code:'S10D'}), 'pack');
  for(const code of ['CP1','CP2','CP4','CP5','CP6','S8a']) assert.equal(artwork.kind({code}), 'pack');
  assert.equal(artwork.kind({code:'BSTXY',image:'https://cdn.snkrdunk.com/correct-box.webp'}), '');
});

test('every shared legacy box source is a real, nonempty existing asset', () => {
  assert.equal(Object.keys(artwork.legacy).length, 121);
  for (const [code, source] of Object.entries(artwork.legacy)) {
    assert.equal(source, '/images/box2/' + code + '.webp');
    const file = path.join(__dirname, '..', source.slice(1));
    assert(fs.statSync(file).isFile(), code + ' points outside the supplied box files');
    assert(fs.statSync(file).size > 0, code + ' has an empty source image');
    assert.equal(artwork.image({code}), source);
    assert.equal(artwork.image({code, image:'/images/sets/' + encodeURIComponent(code) + '.jpg'}), source);
  }
  assert.equal(artwork.image({code:'Neo1-EN'}), '', 'A foreign or unknown edition cannot borrow a Japanese box');
  assert.equal(artwork.image({code:'SM4S',image:'/images/box2/SM4A.webp'}), '/images/box2/SM4A.webp');
  assert.equal(artwork.image({code:'SM4A',image:'/images/box2/SM4S.webp'}), '/images/box2/SM4S.webp');
});

test('Neo catalogue search boxes use the same existing image and contained-card route as the set list', () => {
  const catalogue = require('../assets/japanese-catalog.js');
  const sets = ['Neo1','Neo2','Neo3','Neo4','e1','ADV1','PCG1','DP1','Pt1','L1-Bhg','BW1-Bb']
    .map(code=>({code,name:code,language:'ja',brand:'pokemon',image:''}));
  catalogue.configure({schemaVersion:1,sets,cards:[]});
  catalogue.setProducts([]);
  for (const set of sets) {
    const row = catalogue.find('JPSET:' + set.code);
    assert(row, set.code + ' is missing from the searchable box catalogue');
    assert.equal(row.thumbnailUrl, artwork.image(set));
    assert.equal(row.thumbnailUrl, '/images/box2/' + set.code + '.webp');
    assert.equal(catalogue.href(row), '/?set=' + encodeURIComponent(set.code) + '#cardinfo');
    assert.equal(row.kind, 'box');
    assert.equal(row.minPrice, undefined, 'Artwork repair must not infer a market price');
  }
});


test('reviewed vintage product covers retain their exact packaging kinds and originals', () => {
  const fs=require('node:fs'),path=require('node:path'),root=path.resolve(__dirname,'..');
  const review=JSON.parse(fs.readFileSync(path.join(root,'data/pokemon-contained-supplements.json'),'utf8'));
  assert.equal(review.covers.length,8);
  assert.equal(review.covers.filter(c=>c.kind==='box').length,4);
  for(const cover of review.covers){
    assert.equal(artwork.image({code:cover.code}),cover.localImage);
    assert.equal(artwork.kind({code:cover.code}),cover.kind);
    assert(fs.statSync(path.join(root,cover.localImage.slice(1))).size>0);
    assert.equal(artwork.image({code:cover.code,image:'https://example.test/new-reviewed-photo.webp'}),'https://example.test/new-reviewed-photo.webp');
  }
});

test('first-page and older Japanese box photos use the exact reviewed image bytes without an external request', () => {
  const {createHash} = require('node:crypto');
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const sets = require('node:vm').runInNewContext(
    html.slice(html.indexOf('const CARDINFO = {'), html.indexOf('CARDINFO.pokemon.sort(')) + '[...CARDINFO.pokemon, ...CARDINFO.onepiece]'
  );
  const digests = {
    'EB05.webp': '72ba5e871cf3099bd0b38d4a73429de0abc9e13840b39c14f5ee167618a685a3',
    'ST37.webp': '825a480539f65b57d071b4b9e5ed7817c545ed48e6bde0182fd25a640f644b66',
    'ST38.webp': 'd7031ceede1bc34ee3f8ec2dc6a37c2196419662b600ef138b370e9f17baafae',
    'BSTXY.jpg': 'e7a4d9c7e7663c9d8bc28dcad4c01027d093d54a0565039cc2ac460b89c838d2',
    'CP1.jpg': 'e43350633003c3f5d389b6cd1a73da1147f5775ae8e5fb687bf9dc73ad09fa28',
    'CP2.jpg': '775f2e4e6a2f761f796d5702676982e1e07638cf051842a59b73db9e06297734',
    'CP3.jpg': 'be217443ab9df76f542127fc6786fabb54886b44e86b69985e4a94a46f1f0737',
    'CP4.jpg': '0e2de2a51be50b1f1194369e34e63dcd8afb723f798a9af55a5e347123d99ab3',
    'CP5.jpg': '5b491d8e5402e360d104ac965497fc4453d161ed1b42424e9c7968167e427565',
    'CP6.png': '8e623ee7a8b406f9c18f299aa18c097880ae6499e20d5020c40a0b9b67942363',
    'DS.webp': '9fa4c948129411c46f3b6908f0c4cfdc5540b81127bbe039ce6c28bcd064250f',
    'EBB.webp': '3d462b61b4c4172e2361ffa438707360fd737d103f240ecb7abf8c0b106ea820',
    'M7.webp': 'ec9fb9f05dc38b7e7b6ad8e2397e2ddb215192f92a6ae5b098bcee373ba313f1',
    'FURBOX.webp': '98db15fd9da2d325305dd7ba0ca2c5f47ed4f46d3725f125e0dc625aa48bfac8',
    'M6a.webp': '8e6b75c493f5836955e22d9169f9ec8f991cbf92585e7a855e40090a9fd219b9',
    'MF.webp': '3dbc7709064454241de4b157b400d2c3783489a03367f1a7ed3a21bbdb436762',
    'S10D.png': '12cf23e78583298dee5ce0e970335c24a63e3ad8eb15a747abc215c4bee0b224',
    'S10P.png': '699aedbbdffc1ff42b8ea78755a6e0f0b1c1b3389dccc3ce41f387c5a62411dc',
    'S8a.png': 'db3d7a812d927e9cb9d1323a7de5a393bbec2e6971e7f337c5b8763cd8c924f0',
    'SC.webp': '10e161033d3cda8d746e9486ce2d55b44a3d72b780651288e6980b6dd05348c4',
    'SD.png': 'd0c2aae1ed12532415ce95c793cb30515bcfbd09b4fb1c4f4189253685b1a4a2',
    'SMP2.webp': 'caa9fb5c2465d9aafed99d815ba60e3df077eff7e369dea81b82027a5dbc12f6',
  };
  for (const [file, expected] of Object.entries(digests)) {
    const code = file.split('.')[0];
    const set = sets.find(row => row.code === code);
    assert.ok(set, code);
    const url = artwork.image(set);
    assert.match(artwork.originalImage(set), /^https:\/\//);
    assert.equal(url, '/images/japanese-products/' + file);
    const data = fs.readFileSync(path.join(__dirname, '..', url));
    assert.equal(createHash('sha256').update(data).digest('hex'), expected);
    const override = 'https://example.test/new-edition.webp';
    assert.equal(artwork.image({code, image: override}), override);
  }
});
