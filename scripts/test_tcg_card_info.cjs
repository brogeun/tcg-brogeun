'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const SOURCE=fs.readFileSync(path.join(__dirname,'../assets/tcg-card-info.js'),'utf8');
const tick=()=>new Promise(setImmediate);
function fixture(){
  const games=['nikke','weiss_schwarz','union_arena','dragon_ball_fusion_world','yugioh','digimon'];
  const manifest={schemaVersion:1,games:games.map(game=>({id:game,label:game,setCount:2,sets:['a','b'].map(id=>({id:game+'-'+id,code:game.toUpperCase()+'-'+id,name:game+' Set '+id,file:`/data/tcg-card-info/${game}/${id}.json`,cardCount:2,coverType:'card',image:'https://cdn.snkrdunk.com/card.webp'}))}))};
  const files=new Map([['/data/tcg-card-info.json',manifest]]);
  manifest.navigationVersion=1;
  for(const game of manifest.games){for(const set of game.sets)set.sourceGame=game.id==='nikke'?'union_arena':game.id;game.boxes=game.sets.map((set,index)=>({...set,id:'BOX:'+game.id+'-'+index,coverType:'box',series:index?'니케':'블리치',seriesId:index?'nikke':'bleach',setIds:[set.id]}));}
  for(const game of manifest.games)for(const set of game.sets){const underlying=game.id==='nikke'?'union_arena':game.id;const cards=[1,2].map((number)=>{const id=String(games.indexOf(game.id)*100+(set.id.endsWith('-a')?0:10)+number),fullCardNumber=underlying==='weiss_schwarz'?'NIK/S117-001SP':'UA18BT/NIK-1-00'+number;return {id,name:`${game.id} Card ${number}`,fullCardNumber,rarity:number===1?'SR':'SP',game:underlying,language:'ja',variant:'Exact variant '+number,image:'https://cdn.snkrdunk.com/card.webp',snkrProduct:{id,brand:underlying,kind:'card',name:'source',minPrice:100+number,currency:'JPY',url:'https://snkrdunk.com/apparels/'+id}};});files.set(set.file,{schemaVersion:1,game:game.id,set:{...set},cards});}
  return {manifest,files};
}
function runtime(files,options={}){
  const elements=new Map(),listeners=new Map(),requests=[],oldRenders=[],oldOpens=[],quoteTargets=[],tabs=[];
  let context,closed=0,cancelled=0;
  class Element{
    constructor(id=''){this.id=id;this.dataset={};this.attributes={};this._html='';this.textContent='';this.hidden=false;this.isConnected=true;this.value='';this.scrollTop=0;const classes=new Set();this.classList={add:(...v)=>v.forEach(x=>classes.add(x)),remove:(...v)=>v.forEach(x=>classes.delete(x)),contains:x=>classes.has(x),toggle:(x,force)=>{const on=force===undefined?!classes.has(x):force;if(on)classes.add(x);else classes.delete(x);return on;}};}
    set innerHTML(html){this._html=String(html);for(const match of this._html.matchAll(/id="([^"]+)"/g))elements.set(match[1],new Element(match[1]));}
    get innerHTML(){return this._html;}
    setAttribute(key,value){this.attributes[key]=String(value);if(key.startsWith('data-'))this.dataset[key.slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())]=String(value);}
    hasAttribute(key){return Object.hasOwn(this.attributes,key);}
    querySelector(selector){if(selector==='[data-tci-shell]')return this._html.includes('data-tci-shell')?get('shell'):null;if(selector==='.modal-box')return get('box');if(selector==='.tci-scroll')return this._html.includes('tci-scroll')?get('scroll'):null;if(selector==='[data-tci-close]')return this._html.includes('data-tci-close')?get('close'):null;return null;}
    querySelectorAll(){return [];}
    closest(selector){if(selector.startsWith('#ciTabs'))return this.dataset.ci?this:null;return Object.keys(this.dataset).some(key=>key.startsWith('tci'))?this:null;}
    focus(){document.activeElement=this;}
  }
  function get(id){if(!elements.has(id))elements.set(id,new Element(id));return elements.get(id);}
  const document={getElementById:get,activeElement:get('opener'),querySelectorAll:selector=>selector.startsWith('#ciTabs')?tabs:[],addEventListener(type,fn,capture=false){if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push({fn,capture});}};
  for(const game of ['pokemon','onepiece','riftbound','chiikawa','nikke','weiss_schwarz','union_arena','dragon_ball_fusion_world','yugioh','digimon']){const tab=new Element();tab.dataset.ci=game;tabs.push(tab);}
  get('rfLanguages').hidden=true;get('encLanguages').hidden=false;get('ciLanguageTabs').hidden=false;
  context={document,console,URL,URLSearchParams,Intl,Map,Set,Date,Promise,setTimeout,clearTimeout,CI_TAB:options.initialGame||'pokemon',CI_QUERY:'',CI_PANEL_REQUEST:0,
    location:{hash:'#cardinfo',search:options.search||'',origin:'https://tcghub.kr',pathname:'/'},navigator:{clipboard:{writeText:async()=>{}}},addEventListener(){},
    renderCardInfo(...args){oldRenders.push(args);return 'old-render';},openSetGrid(...args){oldOpens.push(args);return 'old-open';},
    openAnyModal(html){get('anyModal').innerHTML=html;get('anyModal').classList.add('open');},closeAnyModal(){closed++;context.CI_PANEL_REQUEST++;get('anyModal').classList.remove('open');get('anyModal').innerHTML='';},
    EnglishCatalog:{cancelPending(){cancelled++;}},ChineseCatalog:{cancelPending(){cancelled++;}},ChiikawaCatalog:{close(){}},
    fetch:async address=>{const key=address.split('?')[0];requests.push(key);return {ok:files.has(key),json:async()=>{const value=files.get(key);return typeof value==='function'?value():value;}};},
    CardPriceFallback:{lookup:async(target,opts)=>{quoteTargets.push(target);return options.lookup?options.lookup(target,opts):{status:'priced',amount:101,currency:'JPY',source:'snkrdunk',sourceUrl:target.snkrProduct?.url};},render(result){return result.status==='priced'?`<strong>JPY ${result.amount}</strong><small>SNKRDUNK · 상품 호가</small>`:'가격 정보 없음';}}
  };
  context.window=context;
  context.CardRarityFilters=require('../assets/card-rarity-filters.js');
  context.TCGSearchAliases=require('../assets/tcg-search-aliases.js');
  document.addEventListener('click',event=>{const tab=event.target.closest('#ciTabs [data-ci]');if(tab){context.CI_TAB=tab.dataset.ci;context.renderCardInfo();}},false);
  vm.runInNewContext(SOURCE,context);
  function dispatch(type,target,extra={}){const event={target,preventDefault(){this.defaultPrevented=true;},stopImmediatePropagation(){this.stopped=true;},...extra};for(const {fn}of [...listeners.get(type)||[]].sort((a,b)=>Number(b.capture)-Number(a.capture))){fn(event);if(event.stopped)break;}return event;}
  function action(attribute,value=''){const element=new Element();element.setAttribute(attribute,value);return dispatch('click',element);}
  return {context,api:context.TCGCardInfo,get,requests,oldRenders,oldOpens,quoteTargets,dispatch,action,tab(game){return dispatch('click',tabs.find(tab=>tab.dataset.ci===game));},closed:()=>closed,cancelled:()=>cancelled};
}

test('existing catalog render/open pass through with zero additional network requests',()=>{
  const {files}=fixture(),r=runtime(files);assert.equal(r.context.renderCardInfo('x'),'old-render');assert.equal(r.context.openSetGrid('EN-X','name'),'old-open');assert.equal(r.oldOpens[0][0],'EN-X');assert.equal(r.requests.length,0);
});
test('new tab capture loads only the manifest and hides old language bars',async()=>{
  const {files}=fixture(),r=runtime(files);const event=r.tab('union_arena');await tick();assert.equal(event.stopped,true);assert.deepEqual(r.requests,['/data/tcg-card-info.json']);assert.equal(r.oldRenders.length,0);assert.match(r.get('cardInfoList').innerHTML,/union_arena Set a/);assert.equal(r.get('encLanguages').hidden,true);assert.equal(r.get('rfLanguages').hidden,true);
});
test('entering a new game closes an inherited old catalog modal',async()=>{
  const {files}=fixture(),r=runtime(files);r.context.openAnyModal('<h3>Old English catalogue</h3>');r.get('anyModal').classList.add('ci-panel');r.tab('union_arena');await tick();assert.equal(r.get('anyModal').classList.contains('open'),false);assert.equal(r.closed(),1);
});
test('opening one set keeps card information without prices or background price lookups',async()=>{
  const {files}=fixture(),r=runtime(files);r.tab('union_arena');await tick();await r.api.open('union_arena','union_arena-a');await tick();assert.deepEqual(r.requests,['/data/tcg-card-info.json','/data/tcg-card-info/union_arena/a.json']);assert.match(r.get('tciCardGrid').innerHTML,/UA18BT\/NIK-1-001/);assert.doesNotMatch(r.get('tciCardGrid').innerHTML,/tci-price|tciPrice|JPY/);assert.equal(r.oldOpens.length,0);assert.equal(r.quoteTargets.length,0);
});
test('card click opens inline detail in the same modal and back preserves the card filter',async()=>{
  const {files}=fixture(),r=runtime(files);await r.api.open('weiss_schwarz','weiss_schwarz-a');const input=r.get('tciCardSearch');input.value='NIK/S117-001SP';r.dispatch('input',input);r.api.detail('101');await tick();assert.equal(r.api.state().selected,'101');assert.match(r.get('anyModal').innerHTML,/NIK\/S117-001SP/);assert.match(r.get('anyModal').innerHTML,/바이스슈발츠/);assert.doesNotMatch(r.get('anyModal').innerHTML,/#price\//);assert.match(r.get('tciDetailPrice').innerHTML,/JPY/);r.action('data-tci-back');assert.equal(r.api.state().selected,null);assert.equal(r.api.state().query,'NIK/S117-001SP');assert.equal(r.oldOpens.length,0);
});
test('all six game detail renderers retain locally cached and selected fallback artwork',async()=>{
 const {files,manifest}=fixture(),r=runtime(files);
 r.context.document.readyState='loading';
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/card-artwork.js'),'utf8'),r.context);
 for(const game of manifest.games){
  const set=game.sets[0],card=files.get(set.file).cards[0];
  card.image='/images/cards/'+game.id+'.webp';
  await r.api.open(game.id,set.id);
  assert.ok(r.get('tciCardGrid').innerHTML.includes('src="'+card.image+'"'),game.id+' grid');
  r.api.detail(card.id);await tick();
  assert.ok(r.get('anyModal').innerHTML.includes('src="'+card.image+'"'),game.id+' local detail');
  const loaded='https://cdn.snkrdunk.com/'+game.id+'-fallback.webp';
  r.context.CardArtwork.remember(card.id,loaded);
  r.api.detail(card.id);await tick();
  assert.ok(r.get('anyModal').innerHTML.includes('src="'+loaded+'"'),game.id+' fallback detail');
 }
});
test('Nikke keeps underlying game for pricing rather than inferring a new card identity',async()=>{
  const {files}=fixture(),r=runtime(files);await r.api.open('nikke','nikke-a');await tick();assert.equal(r.api.state().game,'nikke');r.api.detail('1');await tick();assert.equal(r.quoteTargets[0].game,'union_arena');assert.match(r.get('tciCardGrid').innerHTML,/유니온아레나/);
});
test('new-to-old tab restores language visibility and old render without rewriting old navigation',async()=>{
  const {files}=fixture(),r=runtime(files);await r.api.open('union_arena','union_arena-a');r.tab('pokemon');await tick();assert.equal(r.context.CI_TAB,'pokemon');assert.equal(r.get('encLanguages').hidden,false);assert.equal(r.get('rfLanguages').hidden,true);assert.equal(r.oldRenders.length,1);assert.equal(r.get('anyModal').classList.contains('open'),false);assert.equal(r.context.openSetGrid('SV4a','old'),'old-open');
});
test('late set response cannot replace a newer new-game tab',async()=>{
  const {files}=fixture();let release;const original=files.get('/data/tcg-card-info/union_arena/a.json');files.set('/data/tcg-card-info/union_arena/a.json',()=>new Promise(resolve=>release=()=>resolve(original)));const r=runtime(files),opening=r.api.open('union_arena','union_arena-a');await tick();r.tab('digimon');await tick();release();await opening;assert.equal(r.context.CI_TAB,'digimon');assert.equal(r.api.state().set,null);assert.match(r.get('cardInfoList').innerHTML,/digimon Set a/);assert.equal(r.get('anyModal').classList.contains('open'),false);
});
test('late set response cannot replace an unrelated shared modal',async()=>{
  const {files}=fixture();let release;const original=files.get('/data/tcg-card-info/union_arena/a.json');files.set('/data/tcg-card-info/union_arena/a.json',()=>new Promise(resolve=>release=()=>resolve(original)));const r=runtime(files),opening=r.api.open('union_arena','union_arena-a');await tick();r.context.openAnyModal('<h3>Other modal</h3>');release();await opening;assert.equal(r.get('anyModal').innerHTML,'<h3>Other modal</h3>');
});
test('source records with unknown printed number remain visible without inventing one',async()=>{
  const {files}=fixture();files.get('/data/tcg-card-info/union_arena/a.json').cards[0].fullCardNumber='';const r=runtime(files);await r.api.open('union_arena','union_arena-a');await tick();assert.match(r.get('tciCardGrid').innerHTML,/번호 확인 중/);r.api.detail('201');await tick();assert.equal(r.quoteTargets[0].fullNumber,'');
});
test('additional set parts load only on demand and reject a different set in the same game',async()=>{
  const {files}=fixture(),main=files.get('/data/tcg-card-info/union_arena/a.json'),part='/data/tcg-card-info/union_arena/a-part02.json';main.shards=[part];const r=runtime(files);await r.api.open('union_arena','union_arena-a');assert.ok(!r.requests.includes(part));files.set(part,{...main,set:{...main.set,id:'wrong-set'},cards:[]});assert.equal(await r.api.more(),false);assert.equal(r.api.state().set,'union_arena-a');
});
test('failed part on an unknown-card deep link is attempted once instead of looping',async()=>{
  const {files}=fixture(),part='/data/tcg-card-info/union_arena/a-part02.json';files.get('/data/tcg-card-info/union_arena/a.json').shards=[part];const r=runtime(files);await r.api.open('union_arena','union_arena-a','999999');assert.equal(r.requests.filter(url=>url===part).length,1);assert.equal(r.api.state().selected,null);
});
test('paging and filtering a box never request prices; selecting one card does',async()=>{
  const {files}=fixture(),main=files.get('/data/tcg-card-info/union_arena/a.json'),template=main.cards[0];main.cards=Array.from({length:30},(_,index)=>({...template,id:String(1000+index),snkrProduct:{...template.snkrProduct,id:String(1000+index)}}));const r=runtime(files);await r.api.open('union_arena','union_arena-a');await tick();assert.equal(r.quoteTargets.length,0);r.action('data-tci-page','2');await tick();assert.equal(r.quoteTargets.length,0);r.get('tciCardSearch').value='Card';r.dispatch('input',r.get('tciCardSearch'));await tick();assert.equal(r.quoteTargets.length,0);assert.doesNotMatch(r.get('tciCardGrid').innerHTML,/tci-price|tciPrice|JPY/);r.api.detail('1018');await tick();assert.equal(r.quoteTargets.length,1);assert.match(r.get('tciDetailPrice').innerHTML,/JPY/);
});
test('unsafe files and mismatched card/source identity are rejected',()=>{
  const {files,manifest}=fixture(),r=runtime(files);assert.equal(r.api.dataPath('/data/tcg-card-info/union_arena/a.json'),true);assert.equal(r.api.dataPath('/data/tcg-card-info/../secret.json'),false);assert.equal(r.api.dataPath('https://evil.test/cards.json'),false);const data=structuredClone(files.get('/data/tcg-card-info/union_arena/a.json'));data.cards[0].snkrProduct.id='different';assert.throws(()=>r.api.prepareSet(data,'union_arena',manifest.games.find(game=>game.id==='union_arena').sets[0]),/identity/);
});
test('official cards without market prices remain visible and verified bindings retain the market ID',async()=>{
  const {files,manifest}=fixture(),game=manifest.games.find(g=>g.id==='union_arena'),set=game.sets[0],body=files.get(set.file),old=body.cards[0];
  old.snkrProduct.fullCardNumber=old.fullCardNumber.replace('/','-');
  const official={...old,id:'official:union_arena:native1',catalogSource:'OFFICIAL',officialProductId:'570118',officialCardId:'native1',snkrdunkId:old.id,snkrProduct:{...old.snkrProduct},marketBinding:{verified:true,method:'exact-product-number-rarity-unique-variant',game:'union_arena',fullCardNumber:old.fullCardNumber,officialProductId:'570118',officialCardId:'native1',snkrdunkId:old.id}};
  const unpriced={...official,id:'official:union_arena:native2',officialCardId:'native2',name:'가격 없는 공식 카드',snkrProduct:undefined,snkrdunkId:undefined,marketBinding:undefined};body.cards=[official,unpriced];
  Object.assign(game.boxes[0],{officialMembershipComplete:true,officialCardCount:2,cardCount:2});const r=runtime(files);
  await r.api.open(game.id,game.boxes[0].id);assert.match(r.get('tciCardGrid').innerHTML,/가격 없는 공식 카드/);assert.match(r.get('anyModal').innerHTML,/공식 상품 목록 2종/);assert.equal(r.quoteTargets.length,0);
  r.api.detail(old.id);await tick();assert.equal(r.quoteTargets[0].snkrdunkId,old.id);assert.equal(r.quoteTargets[0].fullNumber,old.snkrProduct.fullCardNumber);assert.equal(official.fullCardNumber,old.fullCardNumber);r.context.CardPriceFallback.resolve=()=>({status:'none'});assert.equal(r.api.target(official).fullNumber,official.fullCardNumber);
  const bad=structuredClone(body);bad.cards[0].marketBinding.officialCardId='wrong';assert.throws(()=>r.api.prepareSet(bad,game.id,set),/identity/);
});
test('official box adds only explicit unmatched market printings and preserves their price identity',async()=>{
  const {files,manifest}=fixture(),game=manifest.games.find(g=>g.id==='union_arena'),box=game.boxes[0],a=game.sets[0],b=game.sets[1],original=files.get(a.file).cards[0];
  files.get(a.file).cards=[{...original,id:'official:union_arena:printing',catalogSource:'OFFICIAL',snkrProduct:undefined,snkrdunkId:undefined}];for(const card of files.get(b.file).cards)card.catalogSource='SNKRDUNK';
  Object.assign(box,{officialMembershipComplete:true,officialCardCount:1,marketSupplementCount:1,marketSetIds:[b.id],marketCardIds:['211'],cardCount:2});const r=runtime(files);
  await r.api.open(game.id,box.id);const html=r.get('tciCardGrid').innerHTML;assert.match(html,/official:union_arena:printing/);assert.match(html,/data-tci-card="211"/);assert.doesNotMatch(html,/data-tci-card="212"/);assert.match(r.get('anyModal').innerHTML,/대조 중인 시장 판본 1종/);
  r.api.detail('211');await tick();assert.equal(r.quoteTargets[0].snkrProduct.id,'211');
});
test('untrusted source titles are escaped and shared links retain game/set/card',async()=>{
  const {files}=fixture();files.get('/data/tcg-card-info/union_arena/a.json').cards[0].name='<script>alert(1)</script>';const r=runtime(files);await r.api.open('union_arena','union_arena-a');assert.match(r.get('tciCardGrid').innerHTML,/&lt;script&gt;/);assert.doesNotMatch(r.get('tciCardGrid').innerHTML,/<script>/);const address=new URL(r.api.href('union_arena','union_arena-a','201'),'https://tcghub.kr');assert.equal(address.hash,'#cardinfo');assert.equal(address.searchParams.get('brand'),'union_arena');assert.equal(address.searchParams.get('card'),'201');
});
test('actual six-game manifest and one real set per game retain valid source identities',()=>{
  const root=path.resolve(__dirname,'..'),manifest=JSON.parse(fs.readFileSync(path.join(root,'data/tcg-card-info.json'),'utf8')),{files}=fixture(),r=runtime(files);r.api.prepareManifest(manifest);assert.equal(manifest.games.length,6);for(const game of manifest.games){assert.ok(game.sets.length>0);const set=game.sets[0],data=JSON.parse(fs.readFileSync(path.join(root,set.file.slice(1)),'utf8')),prepared=r.api.prepareSet(data,game.id,set);assert.equal(prepared.viewGame,game.id);assert.ok(prepared.cards.length>0);for(const card of prepared.cards){const target=r.api.target(card);assert.equal(target.fullNumber,card.fullCardNumber);assert.equal(target.game,card.game);assert.equal(target.snkrdunkId,String(card.snkrProduct.id));}}
});

test('public bundle opens requested member and reuses one cached fetch without mixing another set',async()=>{
  const {files,manifest}=fixture(),game=manifest.games.find(item=>item.id==='union_arena'),a=game.sets[0],b=game.sets[1],bodyA=files.get(a.file),bodyB=files.get(b.file),bundle='/data/tcg-card-info/union_arena/public-0000.json';a.file=b.file=bundle;files.set(bundle,{schemaVersion:1,bundleVersion:1,game:'union_arena',sets:{[a.id]:bodyA,[b.id]:bodyB}});const r=runtime(files);await r.api.open('union_arena',a.id);assert.equal(r.api.state().set,a.id);assert.match(r.get('tciCardGrid').innerHTML,/data-tci-card="201"/);assert.doesNotMatch(r.get('tciCardGrid').innerHTML,/data-tci-card="211"/);await r.api.open('union_arena',b.id);assert.equal(r.api.state().set,b.id);assert.match(r.get('tciCardGrid').innerHTML,/data-tci-card="211"/);assert.doesNotMatch(r.get('tciCardGrid').innerHTML,/data-tci-card="201"/);assert.deepEqual(r.requests,['/data/tcg-card-info.json',bundle]);
});
test('public bundle rejects wrong view game or bundle version',()=>{
  const {files,manifest}=fixture(),r=runtime(files),set=manifest.games.find(item=>item.id==='union_arena').sets[0],flat=files.get(set.file);for(const patch of [{game:'digimon'},{bundleVersion:2},{schemaVersion:2}]){const bundle={schemaVersion:1,bundleVersion:1,game:'union_arena',sets:{[set.id]:flat},...patch};assert.throws(()=>r.api.prepareSet(bundle,'union_arena',set),/bundle/);}
});
test('public bundle requires own set member and rejects prototype keys',()=>{
  const {files,manifest}=fixture(),r=runtime(files),set=manifest.games.find(item=>item.id==='union_arena').sets[0],flat=files.get(set.file);assert.throws(()=>r.api.prepareSet({schemaVersion:1,bundleVersion:1,game:'union_arena',sets:Object.create({[set.id]:flat})},'union_arena',set),/bundle/);for(const key of ['__proto__','constructor','prototype']){const member={...flat,set:{...flat.set,id:key}},members=Object.create(null);members[key]=member;assert.throws(()=>r.api.prepareSet({schemaVersion:1,bundleVersion:1,game:'union_arena',sets:members},'union_arena',{...set,id:key}),/bundle/);}
});
test('public bundle rejects mismatched inner set identity',()=>{
  const {files,manifest}=fixture(),r=runtime(files),set=manifest.games.find(item=>item.id==='union_arena').sets[0],flat=files.get(set.file),bundle={schemaVersion:1,bundleVersion:1,game:'union_arena',sets:{[set.id]:{...flat,set:{...flat.set,id:'other'}}}};assert.throws(()=>r.api.prepareSet(bundle,'union_arena',set),/Set identity/);
});
test('flat additional parts remain lazy and valid after public base bundle',async()=>{
  const {files,manifest}=fixture(),game=manifest.games.find(item=>item.id==='union_arena'),set=game.sets[0],flat=files.get(set.file),part='/data/tcg-card-info/union_arena/a-part02.json',bundle='/data/tcg-card-info/union_arena/public-0000.json';flat.shards=[part];const extra={...flat.cards[0],id:'999',snkrProduct:{...flat.cards[0].snkrProduct,id:'999'}};files.set(part,{schemaVersion:1,game:'union_arena',set:{...flat.set},cards:[extra]});files.set(bundle,{schemaVersion:1,bundleVersion:1,game:'union_arena',sets:{[set.id]:flat}});set.file=bundle;const r=runtime(files);await r.api.open('union_arena',set.id);assert.ok(!r.requests.includes(part));assert.equal(await r.api.more(),true);assert.ok(r.requests.includes(part));assert.match(r.get('tciCardGrid').innerHTML,/data-tci-card="999"/);assert.equal(r.api.state().set,set.id);
});


test('additional game grids contain only sealed boxes; card-cover groups stay out',async()=>{
  const {files,manifest}=fixture(),r=runtime(files);for(const game of manifest.games){r.tab(game.id);await tick();const html=r.get('cardInfoList').innerHTML;assert.match(html,/data-tci-set="BOX:/);assert.doesNotMatch(html,/대표 카드/);assert.match(html,/봉입 카드/);assert.equal(/id="tciSeries"/.test(html),['weiss_schwarz','union_arena'].includes(game.id));}
});
test('work selection filters boxes and survives opening and closing a box',async()=>{
  const {files}=fixture(),r=runtime(files);r.tab('union_arena');await tick();const select=r.get('tciSeries');select.value='bleach';r.dispatch('change',select);await tick();assert.match(r.get('cardInfoList').innerHTML,/BOX:union_arena-0/);assert.doesNotMatch(r.get('cardInfoList').innerHTML,/data-tci-set="BOX:union_arena-1"/);await r.api.open('union_arena','BOX:union_arena-0');assert.match(r.get('tciCardGrid').innerHTML,/201/);r.api.close();await r.api.render();assert.match(r.get('cardInfoList').innerHTML,/<option value="bleach" selected>/);
});
test('box opens all member printings and parts without leaking cards from another box',async()=>{
  const {files,manifest}=fixture(),game=manifest.games.find(x=>x.id==='union_arena'),box=game.boxes[0],a=game.sets[0],b=game.sets[1],first=files.get(a.file),part='/data/tcg-card-info/union_arena/a-part02.json';box.setIds=[a.id,b.id];first.shards=[part];const extra={...first.cards[0],id:'999',snkrProduct:{...first.cards[0].snkrProduct,id:'999'}};files.set(part,{schemaVersion:1,game:game.id,set:first.set,cards:[extra,first.cards[0]]});const r=runtime(files);await r.api.open(game.id,box.id);await tick();assert.equal(r.api.state().set,box.id);assert.match(r.get('tciCardGrid').innerHTML,/data-tci-card="999"/);assert.match(r.get('tciCardGrid').innerHTML,/data-tci-card="211"/);assert.equal((r.get('tciCardGrid').innerHTML.match(/data-tci-card="201"/g)||[]).length,1);assert.equal(r.oldOpens.length,0);
});
test('missing contents show an honest empty state instead of unrelated cards',async()=>{
  const {files,manifest}=fixture();manifest.games.find(x=>x.id==='digimon').boxes[0].setIds=[];const r=runtime(files);await r.api.open('digimon','BOX:digimon-0');assert.match(r.get('tciCardGrid').innerHTML,/등록 준비 중/);assert.doesNotMatch(r.get('tciCardGrid').innerHTML,/data-tci-card=/);
});
test('late box fetch cannot replace another game',async()=>{
  const {files}=fixture(),key='/data/tcg-card-info/union_arena/a.json',original=files.get(key);let release;files.set(key,()=>new Promise(resolve=>release=()=>resolve(original)));const r=runtime(files),opening=r.api.open('union_arena','BOX:union_arena-0');await tick();r.tab('digimon');await tick();release();await opening;assert.equal(r.api.state().game,'digimon');assert.equal(r.api.state().set,null);assert.equal(r.get('anyModal').classList.contains('open'),false);
});
test('box deep links retain the exact box, card and price identity',async()=>{
  const {files}=fixture(),r=runtime(files,{search:'?brand=union_arena&set=BOX%3Aunion_arena-0&card=201'});await tick();await tick();assert.equal(r.api.state().selected,'201');assert.match(r.get('tciDetailPrice').innerHTML,/JPY/);const address=new URL(r.api.href('union_arena','BOX:union_arena-0','201'),'https://tcghub.kr');assert.equal(address.searchParams.get('set'),'BOX:union_arena-0');
});

test('manufacturer-unprinted metadata is shown explicitly and old official links still open',async()=>{
  const {files}=fixture(),body=files.get('/data/tcg-card-info/union_arena/a.json');
  body.cards[0]={...body.cards[0],id:'official:union_arena:token',aliases:['official:union_arena:old-token'],fullCardNumber:'',numberStatus:'unprinted',rarity:'',rarityStatus:'not_applicable',snkrProduct:undefined};
  const r=runtime(files,{lookup:async()=>({status:'none'})});await r.api.open('union_arena','union_arena-a');
  assert.match(r.get('tciCardGrid').innerHTML,/번호 표기 없음/);assert.match(r.get('tciCardGrid').innerHTML,/희귀도 표기 없음/);assert.match(r.get('tciRarityFilters').innerHTML,/해당 없음/);
  r.action('data-tci-rarity','not-applicable');assert.doesNotMatch(r.get('tciCardGrid').innerHTML,/data-tci-card="202"/);
  r.api.detail('official:union_arena:old-token');await tick();assert.equal(r.api.state().selected,'official:union_arena:token');assert.match(r.get('anyModal').innerHTML,/번호 표기 없음/);
});
test('a failed official image falls back once to its matched market image',async()=>{
  const {files}=fixture();files.get('/data/tcg-card-info/union_arena/a.json').cards[0].fallbackImage='https://cdn.snkrdunk.com/exact.webp';
  const r=runtime(files);await r.api.open('union_arena','union_arena-a');assert.match(r.get('tciCardGrid').innerHTML,/data-tci-fallback="https:\/\/cdn.snkrdunk.com\/exact.webp"/);
  const img=r.get('failingImage');img.dataset.tciFallback='https://cdn.snkrdunk.com/exact.webp';r.dispatch('error',img);assert.equal(img.src,'https://cdn.snkrdunk.com/exact.webp');assert.equal(img.dataset.tciFallback,undefined);
  r.dispatch('error',img);assert.equal(img.src,'https://cdn.snkrdunk.com/exact.webp');img.dataset.tciFallback='javascript:alert(1)';r.dispatch('error',img);assert.equal(img.src,'https://cdn.snkrdunk.com/exact.webp');
});
test('native Japanese cards retain the matched English source name as a search alias',async()=>{
  const {files}=fixture();files.get('/data/tcg-card-info/union_arena/a.json').cards[0].name='ネオン';files.get('/data/tcg-card-info/union_arena/a.json').cards[0].snkrProduct.name='Neon SR';
  const r=runtime(files);await r.api.open('union_arena','union_arena-a');r.get('tciCardSearch').value='Neon';r.dispatch('input',r.get('tciCardSearch'));assert.match(r.get('tciCardGrid').innerHTML,/ネオン/);assert.doesNotMatch(r.get('tciCardGrid').innerHTML,/data-tci-card="202"/);assert.equal(r.quoteTargets.length,0);
});

test('related manufacturer promos require their own view and remain shareable',async()=>{
  const {files,manifest}=fixture(),game=manifest.games.find(g=>g.id==='weiss_schwarz'),box=game.boxes[0],a=game.sets[0],b=game.sets[1];
  Object.assign(box,{setIds:[a.id],relatedSetIds:[b.id],officialCatalogueComplete:true,officialMembershipComplete:false,officialCardCount:2,relatedCardCount:2,inventoryAuditStates:['explicit_unrepresented_foil']});
  const r=runtime(files);await r.api.open(game.id,box.id);
  assert.match(r.get('tciCardGrid').innerHTML,/data-tci-card="101"/);
  assert.doesNotMatch(r.get('tciCardGrid').innerHTML,/data-tci-card="111"/);
  assert.match(r.get('anyModal').innerHTML,/관련 프로모 2/);
  assert.match(r.get('anyModal').innerHTML,/일반·포일 판본을 별도 항목으로 구분하지 않는/);
  r.action('data-tci-inclusion','related');
  assert.match(r.get('tciCardGrid').innerHTML,/data-tci-card="111"/);
  assert.doesNotMatch(r.get('tciCardGrid').innerHTML,/data-tci-card="101"/);
  assert.match(r.get('anyModal').innerHTML,/별도 유통판/);
  r.api.detail('111');await tick();assert.equal(r.api.state().selected,'111');
  await r.api.open(game.id,box.id,'111');assert.equal(r.api.state().selected,'111');
  r.action('data-tci-back');assert.match(r.get('tciCardGrid').innerHTML,/data-tci-card="111"/);
  assert.equal(r.quoteTargets.length,2);
});

test('a box deep link leaves the background catalogue ready after closing its modal',async()=>{
  const {files}=fixture(),r=runtime(files,{search:'?brand=weiss_schwarz&set=BOX%3Aweiss_schwarz-0'});
  for(let n=0;n<4;n++)await tick();
  assert.equal(r.api.state().set,'BOX:weiss_schwarz-0');
  r.action('data-tci-close');
  assert.equal(r.closed(),1);
  assert.doesNotMatch(r.get('cardInfoList').innerHTML,/불러오는 중/);
  assert.match(r.get('cardInfoList').innerHTML,/data-tci-set="BOX:weiss_schwarz-0"/);
});

test('Japanese release midnight is rendered on its local date rather than the UTC previous day',async()=>{
  const {files,manifest}=fixture(),game=manifest.games.find(g=>g.id==='weiss_schwarz');
  game.boxes[0].releasedAt='2026-11-26T15:00:00Z';game.boxes[1].releasedAt='2026-11-13';
  const r=runtime(files);r.tab(game.id);await tick();
  assert.match(r.get('cardInfoList').innerHTML,/2026-11-27/);
  assert.match(r.get('cardInfoList').innerHTML,/2026-11-13/);
  assert.doesNotMatch(r.get('cardInfoList').innerHTML,/2026-11-26/);
});

test('a publisher-verified unchanged reprint retains the parent quote and rejects another native family',async()=>{
  const {files,manifest}=fixture(),game=manifest.games.find(g=>g.id==='union_arena'),set=game.sets[0],body=files.get(set.file),source=body.cards[0];
  source.snkrProduct.fullCardNumber=source.fullCardNumber.replace('/','-');
  const card={...source,id:'official:union_arena:reprint',catalogSource:'OFFICIAL',officialProductId:'reviewed-second',officialCardId:'native1',printingFamilyId:'570118',snkrdunkId:source.id,marketBinding:{verified:true,method:'exact-product-number-rarity-unique-variant',derivationMethod:'verified-unchanged-native-reprint',sourceNativeProductId:'570118',sourceOfficialCardId:'native1',game:game.id,fullCardNumber:source.fullCardNumber,officialProductId:'reviewed-second',officialCardId:'native1',snkrdunkId:source.id}};
  body.cards=[card];const r=runtime(files);r.context.CardPriceFallback.resolve=()=>({status:'priced',source:'snkrdunk'});
  r.api.prepareSet(body,game.id,set);await r.api.open(game.id,set.id,card.id);await tick();
  assert.equal(r.quoteTargets[0].snkrProduct.id,source.id);assert.equal(r.quoteTargets[0].fullNumber,source.snkrProduct.fullCardNumber);
  const bad=structuredClone(body);bad.cards[0].marketBinding.sourceNativeProductId='other-family';assert.throws(()=>r.api.prepareSet(bad,game.id,set),/identity/);
});

test('unpublished products show official preview assets with paging and zoom without invented price identities',async()=>{
  const {files,manifest}=fixture(),game=manifest.games.find(g=>g.id==='weiss_schwarz'),box=game.boxes[0];
  Object.assign(box,{setIds:[],cardCount:0,coverage:'official-not-published',officialReleaseDate:'2099-11-13',officialSourceUrl:'https://ws-tcg.com/products/bdy_bp/',previews:{images:Array.from({length:20},(_,i)=>({image:`https://ws-tcg.com/preview${i}.png`,url:'https://ws-tcg.com/products/bdy_bp/',alt:`공개 이미지 ${i}`,group:'선행 공개'})),cardNames:[]}});
  const r=runtime(files);await r.api.open(game.id,box.id);
  assert.match(r.get('anyModal').innerHTML,/2099-11-13 출시 예정/);
  assert.match(r.get('anyModal').innerHTML,/공식 공개 이미지 20개/);
  assert.doesNotMatch(r.get('anyModal').innerHTML,/등록 준비|확인 중|tci-price-host/);
  assert.match(r.get('anyModal').innerHTML,/data-tci-preview="17"/);
  assert.doesNotMatch(r.get('anyModal').innerHTML,/data-tci-preview="18"/);
  r.action('data-tci-page','2');assert.match(r.get('anyModal').innerHTML,/data-tci-preview="18"/);
  r.action('data-tci-preview','18');assert.match(r.get('anyModal').innerHTML,/preview18.png/);
  assert.match(r.get('anyModal').innerHTML,/공식 공개 원문/);assert.equal(r.quoteTargets.length,0);
  r.action('data-tci-back');assert.match(r.get('anyModal').innerHTML,/data-tci-preview="18"/);
});

test('unpublished product names distinguish 48 literal names from 63 announced base kinds',async()=>{
  const {files,manifest}=fixture(),game=manifest.games.find(g=>g.id==='yugioh'),box=game.boxes[0];
  Object.assign(box,{setIds:[],cardCount:0,coverage:'official-not-published',officialReleaseDate:'2026-11-21',previews:{images:[],cardNames:Array.from({length:48},(_,i)=>({name:'公開カード'+i,theme:'方界'})),declaredBaseCount:69,announcedBasePreviewCount:63,unpublishedBaseCount:6}});
  const r=runtime(files);await r.api.open(game.id,box.id);const html=r.get('anyModal').innerHTML;
  assert.match(html,/기본 69종 중 63종 선행 공개 · 6종 미공개/);
  assert.match(html,/문자로 공개된 카드명 48종/);assert.equal(r.quoteTargets.length,0);
});

test('a normal-to-foil navigation opens the existing foil identity and requests its own quote',async()=>{
  const {files,manifest}=fixture(),game=manifest.games.find(g=>g.id==='weiss_schwarz'),set=game.sets[0],body=files.get(set.file);
  body.cards[0].finishVariants=[{id:body.cards[1].id,number:body.cards[1].fullCardNumber,rarity:body.cards[1].rarity}];
  const r=runtime(files);await r.api.open(game.id,set.id,body.cards[0].id);await tick();
  assert.match(r.get('anyModal').innerHTML,/같은 카드의 포일 판본/);
  r.action('data-tci-card',body.cards[1].id);await tick();
  assert.equal(r.api.state().selected,body.cards[1].id);assert.equal(r.quoteTargets[1].snkrProduct.id,body.cards[1].id);
});

test('retailer foil evidence opens separately without borrowing a same-number normal quote',async()=>{
  const {files,manifest}=fixture(),g=manifest.games.find(g=>g.id==='weiss_schwarz'),box=g.boxes[0],base=files.get(g.sets[0].file).cards[0];
  const set={id:'retailer-foil',sourceGame:'weiss_schwarz',file:'/data/tcg-card-info/weiss_schwarz/retailer.json',cardCount:1,coverage:'verified-retailer-printings',inclusionScope:'related-printing'};
  const foil={id:'retailer:c-labo:123',catalogSource:'VERIFIED_RETAILER',game:'weiss_schwarz',language:'ja',name:base.name,fullCardNumber:base.fullCardNumber,rarity:base.rarity,finish:'foil',priceLookupPolicy:'exact-finish-required',sourceUrl:'https://www.c-labo-online.jp/product/123'};
  g.sets.push(set);files.set(set.file,{schemaVersion:1,game:g.id,set,cards:[foil]});box.relatedSetIds=[set.id];box.retailerPrintingCount=1;box.relatedLabel='실물 포일 판본';base.finishVariants=[{id:foil.id,number:foil.fullCardNumber,rarity:foil.rarity,source:'retailer'}];
  const r=runtime(files);await r.api.open(g.id,box.id);assert.doesNotMatch(r.get('tciCardGrid').innerHTML,/판매점 확인 포일/);r.api.detail(base.id);await tick();assert.equal(r.quoteTargets.length,1);r.action('data-tci-card',foil.id);await tick();assert.match(r.get('anyModal').innerHTML,/판매점 확인 포일/);assert.match(r.get('anyModal').innerHTML,/포일 별도 시세 미수집/);assert.equal(r.quoteTargets.length,1);assert.match(r.get('tciDetailPrice').innerHTML,/가격 정보 없음/);
});

test('rarity chips support multiple grades, search, detail back and reset without price requests',async()=>{
  const {files}=fixture(),body=files.get('/data/tcg-card-info/digimon/a.json'),base=body.cards[0];
  body.cards=[['SR','Alpha'],['SP','Beta'],['R','Gamma'],['','Delta']].map(([rarity,name],i)=>({...base,id:String(800+i),name,rarity,snkrProduct:{...base.snkrProduct,id:String(800+i)}}));
  const r=runtime(files);await r.api.open('digimon','digimon-a');assert.doesNotMatch(r.get('anyModal').innerHTML,/<select id="tciRarity"/);
  r.action('data-tci-rarity','known:SR');assert.match(r.get('tciCardGrid').innerHTML,/Alpha/);assert.doesNotMatch(r.get('tciCardGrid').innerHTML,/Beta|Gamma/);
  r.action('data-tci-rarity','known:SP');assert.match(r.get('tciCardGrid').innerHTML,/Alpha/);assert.match(r.get('tciCardGrid').innerHTML,/Beta/);assert.doesNotMatch(r.get('tciCardGrid').innerHTML,/Gamma/);
  assert.match(r.get('tciRarityFilters').innerHTML,/data-tci-rarity="known:SR" aria-pressed="true"/);assert.equal(r.quoteTargets.length,0);
  r.get('tciCardSearch').value='Beta';r.dispatch('input',r.get('tciCardSearch'));assert.doesNotMatch(r.get('tciCardGrid').innerHTML,/Alpha/);
  r.api.detail('801');await tick();r.action('data-tci-back');assert.match(r.get('tciCardGrid').innerHTML,/Beta/);assert.match(r.get('tciRarityFilters').innerHTML,/data-tci-rarity="known:SP" aria-pressed="true"/);
  r.get('tciCardSearch').value='';r.dispatch('input',r.get('tciCardSearch'));r.action('data-tci-rarity','unknown');r.action('data-tci-rarity','known:SR');r.action('data-tci-rarity','known:SP');assert.match(r.get('tciCardGrid').innerHTML,/Delta/);assert.doesNotMatch(r.get('tciCardGrid').innerHTML,/Alpha|Beta|Gamma/);
  r.action('data-tci-rarity','');assert.match(r.get('tciCardGrid').innerHTML,/Gamma/);assert.equal(r.quoteTargets.length,1);
});

test('numbered footer uses five-page window and first/last navigation, then resets after filtering',async()=>{
  const {files}=fixture(),body=files.get('/data/tcg-card-info/digimon/a.json'),base=body.cards[0];body.cards=Array.from({length:180},(_,i)=>({...base,id:String(9000+i),rarity:i<2?'SP':'SR',snkrProduct:{...base.snkrProduct,id:String(9000+i)}}));
  const r=runtime(files);await r.api.open('digimon','digimon-a');let nav=r.get('tciCardPages');assert.match(nav.innerHTML,/aria-label="맨 처음 페이지" disabled/);assert.match(nav.innerHTML,/aria-label="1페이지" aria-current="page"/);assert.match(nav.innerHTML,/aria-label="5페이지"/);assert.doesNotMatch(nav.innerHTML,/aria-label="6페이지"/);
  r.action('data-tci-page','10');assert.equal(r.api.state().page,10);assert.match(nav.innerHTML,/aria-label="6페이지"/);assert.match(nav.innerHTML,/aria-label="맨 마지막 페이지" disabled/);
  r.action('data-tci-rarity','known:SP');assert.equal(r.api.state().page,1);assert.equal(nav.hidden,true);assert.equal(r.quoteTargets.length,0);
  r.action('data-tci-rarity','');assert.equal(nav.hidden,false);r.action('data-tci-page','5');assert.match(nav.innerHTML,/aria-label="3페이지"/);assert.match(nav.innerHTML,/aria-label="7페이지"/);
});

test('Korean character queries combine franchise, spelling and rarity without rewriting price targets',async()=>{
  const {files}=fixture(),body=files.get('/data/tcg-card-info/weiss_schwarz/a.json'),original=body.cards[0];
  body.cards=[{...original,id:'700',name:'未来へ一緒に 戌神ころね',fullCardNumber:'HOL/W91-002SSP',rarity:'SSP',snkrProduct:{...original.snkrProduct,id:'700',name:'Inugami Korone',fullCardNumber:'HOL/W91-002SSP'}},{...original,id:'701',name:'星街すいせい',fullCardNumber:'HOL/W91-100SP',rarity:'SP',snkrProduct:{...original.snkrProduct,id:'701',name:'Hoshimachi Suisei',fullCardNumber:'HOL/W91-100SP'}}];
  const r=runtime(files);await r.api.open('weiss_schwarz','weiss_schwarz-a');r.get('tciCardSearch').value='홀로라이브 코로네';r.dispatch('input',r.get('tciCardSearch'));assert.match(r.get('tciCardGrid').innerHTML,/戌神ころね/);assert.doesNotMatch(r.get('tciCardGrid').innerHTML,/data-tci-card="701"/);
  r.get('tciCardSearch').value='호시마치 스이세이';r.dispatch('input',r.get('tciCardSearch'));assert.match(r.get('tciCardGrid').innerHTML,/data-tci-card="701"/);assert.equal(r.quoteTargets.length,0);r.api.detail('701');await tick();assert.equal(r.quoteTargets[0].id,'701');assert.equal(r.quoteTargets[0].name,'星街すいせい');
  const A=require('../assets/tcg-search-aliases.js');assert(!A.aliases({name:'シンデレラ',fullCardNumber:'NIK/S135-001'}).split(' ').includes('신'));assert.equal(A.scope({name:'Fate/hollow ataraxia',code:'FH/SE03'}),'');assert(!A.aliases({name:'ラプラス',fullCardNumber:'NIK/S135-001'}).includes('다크니스'));assert(A.aliases({name:'ラプラス・ダークネス',fullCardNumber:'HOL/W104-001'}).includes('다크니스'));
  assert(r.api.textMatch(A.text({name:'ラピ：レッドフード',fullCardNumber:'NIK/S135-001'}),'니케 라피:레드 후드'));assert(r.api.textMatch(A.text({name:'紅蓮：ブラックシャドウ',fullCardNumber:'NIK/S135-002'}),'홍련 흑영'));
});

test('real manufacturer Nikke and Hololive names retain working Korean alias queries',()=>{
  const zlib=require('node:zlib'),A=require('../assets/tcg-search-aliases.js'),rows=[];
  for(const game of ['weiss_schwarz','union_arena']){const file=path.join(__dirname,'../data/official-card-contents/',game+(game==='weiss_schwarz'?'.json.gz':'.json')),raw=fs.readFileSync(file),d=JSON.parse(game==='weiss_schwarz'?zlib.gunzipSync(raw):raw);for(const p of d.products)for(const c of p.cards)rows.push({name:c.name,fullCardNumber:c.number});}
  for(const kind of ['nikke','hololive']){const source=rows.filter(c=>A.scope(c)===kind),present=A.entries[kind].filter(e=>source.some(c=>A.normalize(c.name).includes(A.normalize(e.native))));assert(present.length>=(kind==='nikke'?140:58));for(const e of present){const candidates=source.filter(c=>A.normalize(c.name).includes(A.normalize(e.native)));assert(candidates.some(c=>A.normalize(A.text(c)).includes(A.normalize(e.korean.split(' ')[0]))),e.native+' -> '+e.korean);}}
});

test('every resolved legacy ygo code still finds the box by either publisher or market code',async()=>{
  const {files}=fixture(),manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/tcg-card-info.json')));
  files.set('/data/tcg-card-info.json',manifest);
  const game=manifest.games.find(item=>item.id==='yugioh'),boxes=game.boxes.filter(box=>/^ygo-\d+$/.test(box.code)&&box.officialCode);
  assert.ok(boxes.length>=205);
  const r=runtime(files);r.tab(game.id);await tick();
  for(const box of boxes)for(const query of [box.officialCode,box.code]){
    r.context.CI_QUERY=query;await r.api.render();
    const html=r.get('cardInfoList').innerHTML;
    const offset=html.indexOf('data-tci-set="'+box.id+'"');
    assert.ok(offset>=0,query+' '+box.id);
    assert.ok(html.slice(offset,html.indexOf('</button>',offset)).includes('>'+box.officialCode+'</span>'));
  }
});

test('released boxes do not show a future release when older metadata still says pending',async()=>{
  const {files,manifest}=fixture(),game=manifest.games.find(item=>item.id==='union_arena'),box=game.boxes[0];
  Object.assign(box,{coverage:'official-not-published',officialReleaseDate:'2020-12-01'});
  const r=runtime(files);await r.api.open(game.id,box.id);
  assert.match(r.get('anyModal').innerHTML,/발매됨 · 공식 전체 목록 확인 중/);
  assert.doesNotMatch(r.get('anyModal').innerHTML,/출시 예정/);
});

test('reprint references use the publisher main set and never request first-edition prices',async()=>{
  const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/tcg-card-info.json')));
  const game=manifest.games.find(item=>item.id==='weiss_schwarz');
  const expected={'BOX:963188':288,'BOX:963187':392,'BOX:953850':256,'BOX:958686':200};
  for(const [id,count] of Object.entries(expected)){
    const box=game.boxes.find(item=>item.id===id),set=game.sets.find(item=>item.id===box.referenceSetId);
    assert.equal(set.inclusionScope,'product');assert.equal(box.referenceCardCount,count);assert.equal(box.releasedAt,undefined);
    const files=new Map([['/data/tcg-card-info.json',manifest]]);
    const load=file=>JSON.parse(fs.readFileSync(path.join(__dirname,'..',file.slice(1))));
    const body=load(set.file);files.set(set.file,body);
    for(const shard of body.shards||[])files.set(shard,load(shard));
    const r=runtime(files);await r.api.open(game.id,box.id);await tick();
    assert.match(r.get('anyModal').innerHTML,/초판 공식 수록 목록 참고/);
    assert.match(r.get('tciCardCount').textContent,new RegExp(count+'개 초판 공식 참고 카드'));
    r.api.detail(body.cards[0].id);await tick();
    assert.match(r.get('anyModal').innerHTML,/재판 판본과 시세는 확인 중/);
    assert.doesNotMatch(r.get('anyModal').innerHTML,/tciDetailPrice/);assert.equal(r.quoteTargets.length,0);
  }
});

test('prioritizes the opening rows on each box and card page and defers later photos',async()=>{
  const {files,manifest}=fixture();
  const game=manifest.games.find(g=>g.id==='digimon');
  const set=game.sets[0], group=files.get(set.file);
  game.boxes=Array.from({length:30},(_,i)=>({...game.boxes[0],id:'BOX:digimon-'+i}));
  group.cards=Array.from({length:24},(_,i)=>({...group.cards[0],id:String(i+1),snkrProduct:undefined}));
  group.set.cardCount=set.cardCount=group.cards.length;
  const r=runtime(files);
  function verify(id,expected){
    const images=r.get(id).innerHTML.match(/<img [^>]+>/g);
    assert.equal(images.length,expected);
    for(const image of images.slice(0,4))assert.match(image,/loading="eager" fetchpriority="high"/);
    for(const image of images.slice(4)){
      assert.match(image,/loading="lazy"/);
      assert.doesNotMatch(image,/fetchpriority="high"/);
    }
  }
  r.tab('digimon');
  await tick();
  verify('cardInfoList',24);
  r.action('data-tci-set-page','2');
  await tick();
  verify('cardInfoList',6);
  await r.api.open('digimon',set.id);
  verify('tciCardGrid',18);
  r.action('data-tci-page','2');
  verify('tciCardGrid',6);
});

test('Digimon printings open outside boxes, keep both arts and never reuse a sibling quote',async()=>{
  const {files}=fixture(),api=require('../assets/card-price-fallback.js');
  const rows=[
    ['503018','BT13-057','ロゼモン','R','BT13','VSロイヤルナイツ',['bt13','10068','R','ロゼモン','BT13']],
    ['503902','BT13-057_P1','ロゼモン','R','','PREMIUM HEROINES SET ver.2【PB-23】',['promo-bt20','10107','P-R','ロゼモン(パラレル/PB-23)','PROMO-BT20']]
  ];
  files.set('/data/digimon-printings.json',{schema:1,language:'ja',game:'digimon',rows:[...rows,
    ['503125','ST25-01','トコモン','C','ST25','スターターデッキ【ST-25】'],
    ['503209','LM-063','エンデュランス・トレーニング','P','LM09','DISTANCIA CERO【LM-09】'],
    ['503209','ST22-13_P1','グランゲイルモン','SR','LM09','DISTANCIA CERO【LM-09】'],
    ['503905','P-206_P2','デジタルゲートオープン','P','','BANDAI CARD GAMES Fest 25-26 参加賞']
  ]});
  const yuyuRows=rows.map((r,i)=>{
    const [sourceSetCode,sourceProductId,rarity,name,setCode]=r[6];
    return {sourceSetCode,sourceProductId,rarity,name,setCode,cardNumber:'BT13-057',
      id:'yuyutei:digi:'+sourceSetCode+':'+sourceProductId,game:'digimon',language:'ja',grade:'raw',
      currency:'JPY',priceKind:'asking',price:i?780:120,sourceAsOf:'2026-11-09T15:25:34Z'};
  });
  const r=runtime(files,{lookup:t=>api.resolve(t,{yuyuRows})});
  r.tab('digimon');await tick();assert.match(r.get('cardInfoList').innerHTML,/DIGIMON-JP/);
  await r.api.open('digimon','DIGIMON-JP');
  assert.match(r.get('tciCardGrid').innerHTML,/BT13-057_P1/);
  assert.match(r.get('tciCardGrid').innerHTML,/503018:BT13-057"/);
  r.api.detail('503902:BT13-057_P1');await tick();
  assert.match(r.get('anyModal').innerHTML,/PB-23/);assert.match(r.get('tciDetailPrice').innerHTML,/JPY 780/);
  const t=r.quoteTargets.at(-1);
  assert.equal(api.resolve(t,{yuyuRows:yuyuRows.slice(0,1)}).status,'none');
  for(const diff of [{name:'ロゼモン'},{sourceProductId:'10068'},{sourceSetCode:'bt13'},{rarity:'R'},{language:'en'}])
    assert.equal(api.resolve(t,{yuyuRows:[{...yuyuRows[1],...diff}]}).status,'none');
  assert.equal(api.resolve({...t,officialCardId:'BT13-057'},{yuyuRows}).status,'none');
  assert.ok(api.resolve(t,{yuyuRows}).stale);
  const product={id:'123',kind:'card',brand:'digimon',fullCardNumber:'BT13-057',requiresRaw:true,
    grades:{raw:{lowest_ask:998,currency:'JPY',active_count:1}}};
  assert.equal(api.resolve({...t,snkrProduct:product},{yuyuRows}).amount,998);
  r.api.detail('503018:BT13-057');await tick();assert.match(r.get('tciDetailPrice').innerHTML,/JPY 120/);
  await r.api.open('digimon','DIGIMON-JP','503902:BT13-057_P1');await tick();
  assert.equal(r.api.state().selected,'503902:BT13-057_P1');
  r.action('data-tci-back');const input=r.get('tciCardSearch');input.value='PB-23';r.dispatch('input',input);await tick();
  assert.match(r.get('tciCardGrid').innerHTML,/PB-23/);assert.doesNotMatch(r.get('tciCardGrid').innerHTML,/503018:BT13/);
  input.value='ST-25';r.dispatch('input',input);await tick();
  assert.match(r.get('tciCardGrid').innerHTML,/ST25-01/);assert.doesNotMatch(r.get('tciCardGrid').innerHTML,/P-206_P2/);
  input.value='LM-09';r.dispatch('input',input);await tick();
  assert.match(r.get('tciCardGrid').innerHTML,/503209:LM-063/);
  assert.match(r.get('tciCardGrid').innerHTML,/503209:ST22-13_P1/);
  assert.doesNotMatch(r.get('tciCardGrid').innerHTML,/503125:ST25-01/);
});
