const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {assetGraph}=require('./helpers/app_asset_graph.cjs');
const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const start = html.indexOf('// Printed Japanese cards keep one current price source');
const handler = html.slice(start, html.indexOf('// 박스로 돌아가기', start));
const defer = () => { let resolve; const promise=new Promise(r=>resolve=r); return {promise,resolve}; };
function harness(prepare, lookup = async () => ({source:'yuyutei',status:'priced',amount:100})) {
  const calls={slide:[],slideImages:[],html:[],lookup:0,closed:0};
  const origin={}, state={open:true}; let click;
  const ctx={CI_PANEL_REQUEST:1,_LAST_OPENED_SET:{setName:'Test'},escapeHtml:s=>String(s||''),
    document:{addEventListener:(_,fn)=>click=fn,getElementById:id=>id==='setGridContent'?origin:{classList:{contains:()=>state.open}}},
    window:{ContainedCardPrices:{prepareTarget:prepare},CardPriceFallback:{
      resolve:t=>t.direct||{status:'none'}, lookup:async(...args)=>{calls.lookup++;return lookup(...args);},
      render:r=>r?.source||'none',
    }},
    closeAnyModal:()=>{calls.closed++;state.open=false;},
    openAnyModal:s=>{calls.html.push(s);state.open=true;},
    openSlidePanel:(id,image)=>{calls.slide.push(id);calls.slideImages.push(image);},
  };
  vm.runInNewContext(handler,ctx);
  const item = (id='1') => ({dataset:{cardName:'Card '+id,cardIdentity:JSON.stringify({brand:'pokemon',language:'ja',id,number:'001/100'})},isConnected:true,querySelector:()=>null});
  const candidate=(id='42',image='/images/reviewed-candidate.webp')=>({dataset:{containedMarketId:id,containedMarketImage:image}});
  const closest=(selector,target)=>{
    if(selector==='[data-contained-market-id]') return Object.hasOwn(target.dataset,'containedMarketId')?target:null;
    if(selector==='.card-price-fallback a') return null;
    if(selector==='.set-card-item[data-card-search]') return target.dataset.cardIdentity?target:null;
    throw new Error('Unsupported click selector: '+selector);
  };
  return {calls,state,item,candidate,click:i=>click({target:{closest:s=>closest(s,i)}})};
}
test('new categories live in Card Info and source page shortcuts are removed',()=>{
  const price=html.slice(html.indexOf('data-page="price"'),html.indexOf('data-page="hub"'));
  assert(!price.includes('mr-game-shortcuts'));
  assert(!price.includes('/market-references'));
  const primary=html.match(/id="ciMainTabs"[\s\S]*?<\/div>/)?.[0];
  const secondary=html.match(/id="ciOtherTabs"[\s\S]*?<\/div>/)?.[0];
  assert(primary && secondary, 'Card Info keeps distinct primary and secondary menus');
  const games=markup=>[...markup.matchAll(/data-ci="([^"]+)"/g)].map(match=>match[1]);
  assert.deepEqual(games(primary), ['pokemon','onepiece','riftbound','korean_promos','collections']);
  assert.match(primary, /id="ciOtherToggle"[^>]*aria-controls="ciOtherTabs"/);
  assert.match(secondary, /id="ciOtherTabs"[^>]*\shidden/);
  assert.deepEqual(games(secondary), ['dragon_ball_fusion_world','yugioh','digimon','nikke','union_arena','weiss_schwarz','chiikawa']);
  assert.equal((primary.match(/<button\b/g)||[]).length, 6, 'Exactly six primary categories');
  assert.match(html, /#ciMainTabs\s*\{[^}]*flex-wrap:nowrap[^}]*overflow-x:auto/);
  const assets=assetGraph(root,{html});
  assets.assertOrder('chiikawa-catalog.js','tcg-card-info.js','cardinfo');
  assets.assertOrder('card-price-fallback.js','tcg-card-info.js','cardinfo');
  assert.doesNotMatch(html,/data-contained-price|ContainedCardPrices\?\.hydrate\(/);
  assert.match(html,/location\.pathname \+ location\.search \+ '#cardinfo'/);
});
test('a current SNKR price keeps the existing detail without querying fallback',async()=>{
  const h=harness(async()=>({snkrdunkId:'42',direct:{status:'priced',source:'snkrdunk'}}));
  await h.click(h.item()); assert.deepEqual(h.calls.slide,['42']); assert.equal(h.calls.lookup,0); assert.equal(h.calls.html.length,0);
});
test('missing SNKR price shows fallback inside Card Info instead of empty market detail',async()=>{
  const h=harness(async()=>({snkrdunkId:'42',fullNumber:'001/100'}));
  await h.click(h.item()); assert.equal(h.calls.lookup,1); assert.equal(h.calls.slide.length,0); assert(h.calls.html[0].includes('yuyutei'));
});
test('a source failure is not treated as missing SNKR price',async()=>{
  const h=harness(async()=>({sourceUnavailable:true})); await h.click(h.item());
  assert.equal(h.calls.lookup,0); assert.equal(h.calls.slide.length,0); assert(h.calls.html[0].includes('가격 확인 지연'));
});
test('a closed set cannot be reopened by delayed price preparation',async()=>{
  const pending=defer(),h=harness(()=>pending.promise);const run=h.click(h.item());h.state.open=false;
  pending.resolve({fullNumber:'001/100'});await run;assert.equal(h.calls.lookup,0);assert.equal(h.calls.closed,0);assert.equal(h.calls.html.length,0);
});
test('a newer card wins while an older card is still preparing',async()=>{
  const pending=defer(),h=harness(t=>t.id==='1'?pending.promise:Promise.resolve({snkrdunkId:'2',direct:{status:'priced',source:'snkrdunk'}}));
  const older=h.click(h.item('1'));await h.click(h.item('2'));pending.resolve({snkrdunkId:'1',direct:{status:'priced',source:'snkrdunk'}});await older;
  assert.deepEqual(h.calls.slide,['2']);assert.equal(h.calls.html.length,0);
});

test('a reviewed market candidate opens its own product and artwork without fallback lookup',async()=>{
  const h=harness(async()=>{throw new Error('Candidate clicks must not prepare the original card');});
  await h.click(h.candidate('871062','/images/reviewed-rocks.webp'));
  assert.deepEqual(h.calls.slide,['871062']);assert.deepEqual(h.calls.slideImages,['/images/reviewed-rocks.webp']);
  assert.equal(h.calls.closed,1);assert.equal(h.calls.lookup,0);assert.equal(h.calls.html.length,0);
});

test('an invalid market candidate cannot open a product or fall through to card pricing',async()=>{
  const h=harness(async()=>{throw new Error('Invalid candidates must be ignored');});
  await h.click(h.candidate('871062-other'));
  assert.equal(h.calls.slide.length,0);assert.equal(h.calls.closed,0);assert.equal(h.calls.lookup,0);assert.equal(h.calls.html.length,0);
});
test('M7 opens the exact live SNKRDUNK single even with a pre-release search cache',async()=>{
  const bridge=require('../assets/contained-card-prices.js');
  const fallback=require('../assets/card-price-fallback.js');
  const inventory=require('../data/cards-by-set/M7.json').cards;
  const listings=new Map(require('../data/cards-meta.json').cards.map(p=>[p.id,p]));
  const seen=new Set();
  assert.equal(inventory.length,114);
  for(const card of inventory){
    const printed={...card,brand:'pokemon',language:'ja',boxCode:'M7'};
    const product=card.marketProduct;
    assert.equal(listings.get(product.id)?.productNumber,'pkmn-tcg-M7-'+card.number.slice(0,3));
    const services={loadProducts:async()=>[],loadLiveQuote:async id=>{
      seen.add(id);return {ok:true,id,fetchedAt:new Date().toISOString(),grades:{raw:{lowest_ask:2900,currency:'JPY'}}};
    }};
    const h=harness(async identity=>{
      const target=await bridge.prepareTarget(identity,{services});
      return {...target,direct:fallback.resolve(target)};
    });
    const item=h.item();item.dataset.cardIdentity=JSON.stringify(printed);
    await h.click(item);
    assert.deepEqual(h.calls.slide,[product.id],card.number);
    assert.equal(h.calls.lookup,0);
    assert.equal(bridge.getPreparedProduct(product.id).grades.raw.lowest_ask,2900);
  }
  assert.equal(seen.size,114);
});
test('M7 keeps the exact SNKRDUNK link when raw offers are absent or unavailable',async()=>{
  const bridge=require('../assets/contained-card-prices.js');
  const card=require('../data/cards-by-set/M7.json').cards.find(c=>c.number==='114/078');
  for(const missing of [true,false]){
    const h=harness(identity=>bridge.prepareTarget(identity,{services:{loadLiveQuote:async id=>({
      ok:true,id:missing?id:'123',fetchedAt:new Date().toISOString(),grades:{},noListingGrades:['raw','psa10','psa9']
    }),loadActivity:async id=>({ok:true,id,lastSaleJpy:null,hasOffer:false})}}));
    const item=h.item();item.dataset.cardIdentity=JSON.stringify({...card,brand:'pokemon',language:'ja',boxCode:'M7'});
    await h.click(item);
    assert.match(h.calls.html[0],/https:\/\/snkrdunk\.com\/en\/trading-cards\/954740/);
    assert.equal(h.calls.lookup,missing?1:0);
    assert.match(h.calls.html[0],missing?/미감정 출품 없음/:/SNKRDUNK 가격 확인 지연/);
    if(missing)assert.match(h.calls.html[0],/외부 참고가/);
  }
});
test('M7 never substitutes a shop for graded offers, sales, saved history or incomplete evidence',async()=>{
  const bridge=require('../assets/contained-card-prices.js');
  const card=require('../data/cards-by-set/M7.json').cards.find(c=>c.number==='060/078');
  for(const mode of ['psa10','psa9','trade','offer','archive','partial','timeout','wrong']){
    const h=harness(identity=>bridge.prepareTarget(identity,{services:{
      loadLiveQuote:async id=>({ok:true,id,fetchedAt:new Date().toISOString(),
        grades:mode.startsWith('psa')?{[mode]:{lowest_ask:5500,currency:'JPY'}}:{},
        noListingGrades:mode==='partial'?['raw']:['raw','psa10','psa9'].filter(g=>g!==mode)}),
      loadHistory:async()=>mode==='archive'?{history:[{volume:2}]}:null,
      loadActivity:async id=>{
        if(mode==='timeout')throw Error('timeout');
        return {ok:true,id:mode==='wrong'?'0':id,lastSaleJpy:mode==='trade'?1290:null,hasOffer:mode==='offer'};
      }
    }}));
    const item=h.item();item.dataset.cardIdentity=JSON.stringify({...card,brand:'pokemon',language:'ja',boxCode:'M7'});
    await h.click(item);
    assert.equal(h.calls.lookup,0,mode);
    if(mode.startsWith('psa')||mode==='archive')assert.deepEqual(h.calls.slide,[card.marketProduct.id]);
    else assert.match(h.calls.html[0],mode==='trade'?/최근 거래가.*1,290/:mode==='offer'?/다른 출품/:/확인 지연/);
  }
});
test('M7 activity distinguishes the last SNKRDUNK trade from no activity or malformed data',async()=>{
  const source=fs.readFileSync(path.join(root,'functions/api/card-grades.js'),'utf8');
  for(const [body,status] of [[{history:[{price:1000,condition:'A'}],minPrice:0},200],
      [{history:[],minPrice:0},200],[{history:[{}],minPrice:0},503],[{},503]]){
    const ctx={URL,Request,Response,AbortSignal,caches:{default:{match:async()=>null,put:async()=>{}}},
      fetch:async url=>{
        assert.equal(url,'https://snkrdunk.com/v1/apparels/949206/sales-history?page=1&per_page=1');
        return Response.json(body);
      }};
    vm.runInNewContext(source.replace('export async function','async function'),ctx);
    const response=await ctx.onRequestGet({request:new Request('https://tcghub.kr/api/card-grades?id=949206&activity=M7')});
    assert.equal(response.status,status);
    const result=await response.json();
    if(status===200){
      assert.equal(result.lastSaleJpy,body.history[0]?.price??null);
      assert.equal(result.saleGrade,body.history.length?'raw':null);
      assert.equal(result.hasOffer,false);
    }else assert.equal(result.ok,false);
  }
});
