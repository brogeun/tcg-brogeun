import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {signature,rank,distance} from '../assets/digimon-photo.mjs';
const picture=invert=>{
  const data=new Uint8ClampedArray(100*140*4);
  for(let p=0;p<data.length;p+=4){
    const v=(p/4%100<50)!==invert?210:40;
    data.set([v,v,255-v,255],p);
  }
  return {data,width:100,height:140};
};
test('art comparison ranks the matching artwork first and preserves missing alternatives',async()=>{
  const cards=['base','parallel','missing'].map(id=>({id,image:id}));
  const views=[signature(picture(true))];
  const sorted=await rank(views,cards,()=>true,async c=>{
    if(c.id==='missing')throw Error('unavailable');
    return picture(c.id==='parallel');
  });
  assert.deepEqual(sorted.map(r=>r.card.id),['parallel','base','missing']);
  assert.equal(sorted[0].score,0);
  assert.equal(sorted[2].score,Infinity);
  assert.ok(distance(views,signature(picture(false)))>0.5);
  assert.deepEqual(await rank(views,cards,()=>false),[]);
});
test('only manufacturer card paths may be fetched, including after redirects',async t=>{
  const source=readFileSync(new URL('../functions/api/img.js',import.meta.url),'utf8');
  const {onRequest}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  const call=u=>onRequest({request:new Request('https://tcghub.kr/api/img?u='+encodeURIComponent(u))});
  const base='https://digimoncard.com/images/cardlist/card/';
  const fetch=t.mock.method(globalThis,'fetch',async()=>new Response(new Uint8Array([137,80,78,71,13,10,26,10]),{headers:{'Content-Type':'image/png'}}));
  for(const u of [base+'abc.txt',base+'BT13-057.png?target=other','https://digimoncard.com/cards/',base.replace('https','http')+'BT13-057.png'])
    assert.equal((await call(u)).status,403);
  assert.equal(fetch.mock.callCount(),0);
  assert.equal((await call(base+'BT13-057_P1.png?04')).status,200);
  fetch.mock.mockImplementation(async()=>Response.redirect('https://digimoncard.com/account'));
  assert.notEqual((await call(base+'BT13-057.png')).status,200);
  assert.equal(fetch.mock.callCount(),2);
});
