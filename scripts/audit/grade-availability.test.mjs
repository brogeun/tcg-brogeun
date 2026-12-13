import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';
const root = new URL('../../',import.meta.url);
const apiSource=readFileSync(new URL('functions/api/card-grades.js',root),'utf8');
const api=await import('data:text/javascript;base64,'+Buffer.from(apiSource).toString('base64'));
const original=readFileSync(new URL('index.html',root),'utf8').replace(/\r\n/g,'\n');
const start=original.indexOf('async function renderGradesPanel(');
const panelSource=original.slice(start,original.indexOf('\n}\n',start)+3);
globalThis.caches={default:{match:async()=>null,put:async()=>{}}};
async function upstream(html, fallbackStatus = 200){
 globalThis.fetch=async url=>String(url).includes('/apparels/')?new Response(html,{status:200}):new Response('{"usedListings":[]}',{status:fallbackStatus,headers:{'Content-Type':'application/json'}});
 return (await api.onRequestGet({request:new Request('https://tcghub.kr/api/card-grades?id=12345')})).json();
}
function panel(live,{failure=false,history=[],source,lastError,onFetch=()=>{}}={}){
 const elements=new Map();
 for(const key of ['gradesGrid','gradesPanelHeader','detailMainPrice','detailOrigPrice','detailAddPortfolio','histTitle'])
  elements.set(key+'-12345',{innerHTML:'',textContent:'',style:{},dataset:{},querySelectorAll:()=>[]});
 const context=vm.createContext({console,Date,Number,Math,document:{getElementById:id=>elements.get(id)},
  fmtKrw:(v,c)=>c+':'+v,fmtOrig:(v,c)=>c+':'+v,
  loadCardsDetail:async()=>({cards:{'12345':{priceSource:source,gradeLastError:lastError,fetchedAt:'2026-11-07T01:01:59Z',grades:{psa10:{lowest_ask:123456,currency:'JPY',active_count:3},raw:{lowest_ask:4000,currency:'JPY',active_count:4}}}}}),
  fetch:async url=>{
   onFetch(url);
   if(url.startsWith('/api/card-grades')){if(failure)throw new Error('offline');return {ok:true,json:async()=>live};}
   if(url.startsWith('/data/history/'))return {ok:true,json:async()=>({history})};
   return {ok:false};
  }});
 vm.runInContext(panelSource,context);
 return context.renderGradesPanel('12345').then(()=>elements);
}
function gradePage(chips, id = 12345) {
 const model = ['$', '$L7b', null, {apparelId: id, chipsData: {chips}}];
 const row = '5f:' + JSON.stringify(model) + '\n';
 const mid = Math.floor(row.length / 2);
 return [row.slice(0, mid), row.slice(mid)].map(chunk =>
  '<script>self.__next_f.push(' + JSON.stringify([1, chunk]) + ')</script>').join('');
}
const listed = (conditionId, usedMinPrice) => ({conditionId, usedMinPrice, hasListing:true});
const absent = conditionId => ({conditionId, hasListing:false});
test('explicit no-listing conditions are retained alongside the available raw quote',async()=>{
 const live=await upstream(gradePage([listed(18, 5000), absent(22), absent(23)]));
 assert.equal(live.grades.raw.lowest_ask,5000);assert.deepEqual(live.noListingGrades,['psa10','psa9']);
});
test('all explicitly unavailable grades return availability evidence without extra listings requests',async()=>{
 const live=await upstream(gradePage([absent(18), absent(22), absent(23)]));
 assert.deepEqual(live.grades,{});assert.deepEqual(live.noListingGrades,['raw','psa10','psa9']);
});
test('a missing or partially parsed condition is never declared unavailable',async()=>{
 const live=await upstream(gradePage([listed(18, 5000), {conditionId:22}]));
 assert.deepEqual(live.noListingGrades,[]);
});
test('contradictory page availability requires independent listing API evidence',async()=>{
 const live=await upstream(gradePage([listed(18, 5000), {...absent(22), usedMinPrice:7000}]));
 assert.deepEqual(live.grades,{});assert.deepEqual(live.noListingGrades,['raw','psa10','psa9']);
});
test('contradictory or unknown evidence never clears old quotes when the listings API is unavailable',async()=>{
 for(const chip of [
  {hasListing:true,usedMinPrice:0}, {usedMinPrice:0,listingCount:0},
  {hasListing:false,listingCount:1}, {hasListing:false,usedMinPrice:0,listingCount:1},
  {hasListing:true,usedMinPrice:10,listingCount:0}, {hasListing:false,listingCount:'0'},
  {hasListing:true}, {hasListing:null},
 ]){
  const live=await upstream(gradePage([{conditionId:18,...chip},absent(22),absent(23)]),503);
  assert.equal(live.ok,false,JSON.stringify(chip));
  assert.equal(live.noListingGrades,undefined);
 }
});
test('legacy product-bound quotes can omit the flag for a positive ask; explicit zero absence remains valid',async()=>{
 const chips=[{conditionId:18,usedMinPrice:900}, {...absent(22),usedMinPrice:0,listingCount:0}, absent(23)];
 const query={queryKey:['/v2/products/12345/size-chips'],state:{status:'success',data:{status:200,data:{chips}}}};
 const live=await upstream('<script>window["__RQ"].push('+JSON.stringify({queries:[query]})+');</script>',503);
 assert.equal(live.grades.raw.lowest_ask,900);assert.deepEqual(live.noListingGrades,['psa10','psa9']);
});
test('only chips bound to the requested product may set its price',async()=>{
 const page=gradePage([listed(18, 99999)], 666) + gradePage([listed(18, 8000)]);
 const live=await upstream(page);
 assert.equal(live.grades.raw.lowest_ask,8000);
 const other=await upstream(gradePage([listed(18, 99999)], 666));
 assert.equal(other.grades.raw,undefined);
});
test('confirmed absent PSA10 clears the old quote, resists history refill, and selects current raw price',async()=>{
 const live={ok:true,grades:{raw:{lowest_ask:5000,currency:'JPY'}},noListingGrades:['psa10']};
 const elements=await panel(live,{history:[{date:'2026-10-25',psa10_price:88888,psa9_price:1234}]});
 assert.equal(elements.get('detailMainPrice-12345').textContent,'JPY:5000');
 assert.equal(elements.get('detailAddPortfolio-12345').dataset.grade,'raw');
 const html=elements.get('gradesGrid-12345').innerHTML;
 assert.ok(html.includes('현재 출품 없음'));assert.ok(!html.includes('123456'));assert.ok(!html.includes('88888'));
});
test('a failed live request preserves the saved quote instead of declaring no listings',async()=>{
 const elements=await panel(null,{failure:true});
 assert.equal(elements.get('detailMainPrice-12345').textContent,'JPY:123456');
 assert.ok(!elements.get('gradesGrid-12345').innerHTML.includes('현재 출품 없음'));
});

test('retired product retains its own history chart without promoting former asks or loading live grades',async()=>{
 const requests=[];
 const elements=await panel(null,{source:{status:'superseded',currentProductId:'915627'},onFetch:url=>requests.push(url),
  history:[{date:'2026-09-25',psa10_price:88888}]});
 assert.equal(elements.get('detailMainPrice-12345').textContent,'시세 조회 종료');
 assert.equal(elements.get('histTitle-12345').textContent,'이전 상품의 거래 이력');
 assert.match(elements.get('gradesGrid-12345').innerHTML,/snkrdunk\.com\/apparels\/915627/);
 assert.deepEqual(requests,[]);
});

test('a 404 with older quotes displays the last check separately from current pricing',async()=>{
 const requests=[];
 const elements=await panel(null,{lastError:'Source HTTP 404',onFetch:url=>requests.push(url),
  history:[{date:'2026-11-01',psa10_price:77777}]});
 assert.equal(elements.get('detailMainPrice-12345').textContent,'현재 등급가 확인 보류');
 assert.match(elements.get('gradesGrid-12345').textContent,/마지막 등급 확인/);
 assert.equal(elements.get('histTitle-12345').textContent,'원래 상품의 거래 이력');
 assert.deepEqual(requests,[]);
});
