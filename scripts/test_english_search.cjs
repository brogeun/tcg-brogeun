const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const ctx={window:{},URLSearchParams,fetch(){throw Error('Unexpected eager fetch')}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(root,'assets/english-search.js'),'utf8'),ctx);
const api=ctx.window.EnglishSearch;
const data=JSON.parse(fs.readFileSync(path.join(root,'data/english-search.json'),'utf8'));
const rows=api.decode(data);
assert.equal(rows.filter(c=>c.kind==='card').length,26171);
assert.equal(rows.filter(c=>c.kind==='box').length,349);
assert.equal(new Set(rows.map(c=>c.id)).size,rows.length,'Reprints in different sets retain distinct identities');
assert(rows.every(c=>c.language==='en'));
const find=q=>api.search(rows,q,'card');
for(const q of ['메가 개굴닌자 116/086','Mega Greninja 116/086','CRI 116/086']){
  const matches=find(q);assert.equal(matches.length,1,q);
  assert.equal(matches[0].sourceId,'66079');
  assert.equal(api.href(matches[0]),'/?set=EN-TCG11803&card=66079#cardinfo');
}
for (const query of ['Delta Reign','DLR','델타 레인']) {
  assert.equal(api.search(rows,query,'box').filter(c=>c.setCode==='EN-DLR').length,1);
  assert.equal(api.search(rows,query,'card').filter(c=>c.setCode==='EN-DLR').length,141);
}
const dlr = find('DLR 헤라크로스 001/103');
assert.equal(dlr.length,1);
assert.equal(api.href(dlr[0]),'/?set=EN-DLR&card=me06-001#cardinfo');
assert.equal(api.search(rows,'Chaos Rising','box').length,1);
assert.equal(api.href(api.search(rows,'Chaos Rising','box')[0]),'/?set=EN-TCG11803#cardinfo');
assert.equal(api.search(rows,'','all').length,0);
assert.equal(api.search(rows,'존재하지않는카드','all').length,0);
// The compact sheet references must still identify the exact card image.
const catalogue=JSON.parse(fs.readFileSync(path.join(root,'data/english-catalog.json'),'utf8'));
for(const set of data.sets){
  const original=JSON.parse(fs.readFileSync(path.join(root,'data/english-sets',set.code+'.json'),'utf8'));
  const example=catalogue.sets.find(row=>row.code===set.code)?.cardExample;
  if(example){
    const card=original.cards.find(item=>item.sourceId===example.sourceId);
    assert(card&&card.language==='en'&&card.setCode===set.code,set.code);
    assert.equal(example.sourceImage,card.sourceImage);
    assert.equal(example.name,card.name);
  }
  const decoded=rows.filter(c=>c.setCode===set.code&&c.kind==='card');
  assert.equal(decoded.length,original.cards.length);
  original.cards.forEach((c,i)=>{
    const row=decoded[i];
    assert.equal(row.sourceId,String(c.sourceId));
    if(c.officialNumber && set.code==='EN-DLR'){
      assert.equal(row.officialNumber,c.officialNumber);
      assert.equal(row.sourceId,'me06-'+row.officialNumber);
    }else{
      assert.equal(row.image,c.image);
      assert.equal(row.sprite.col,c.sprite.col);
      assert.equal(row.sprite.row,c.sprite.row);
    }
  });
}
console.log('PASS: 26,171 cards, 349 sets, Korean/English searches, kind filtering, unique IDs, correct detail routes and all thumbnails');
