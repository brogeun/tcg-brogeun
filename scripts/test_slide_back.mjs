import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
assert.ok(html.indexOf('id="slideWatchBtn"')<html.indexOf('id="slideBackBtn"'));
assert.ok(html.indexOf('id="slideBackBtn"')<html.indexOf('id="slideShareBtn"'));
assert.match(html,/id="slideBackBtn"[^>]*aria-label="이전 목록으로 돌아가기"/);
const nodes=new Map();
function node(id){
  if(!nodes.has(id))nodes.set(id,{dataset:{},innerHTML:'',textContent:'',classList:{add(){},remove(){}},setAttribute(){}});
  return nodes.get(id);
}
const reopened=[];
const ctx={document:{getElementById:node,body:{style:{}}},location:{hash:'#cardinfo'},
  CardFavorites:{sync(){}},renderSlidePanel:async()=>{},console,
  _LAST_OPENED_SET:{setCode:'OP17',setName:'World Strongest',externalUrl:'https://example.com/set',page:10,scrollTop:246,expanded:true},
  closeAnyModal(){},openSetGrid:(...args)=>reopened.push(args)};
ctx.window=ctx;
vm.createContext(ctx);
vm.runInContext(html.slice(html.indexOf('let CURRENT_SLIDE_ID = null;'),html.indexOf('async function renderSlidePanel(')),ctx);
const restore=html.slice(html.indexOf('window.reopenLastSet = function('));
vm.runInContext(restore.slice(0,restore.indexOf('\n};')+3),ctx);
await ctx.openSlidePanel('871034');
ctx._LAST_OPENED_SET={setCode:'M6a',page:1};
ctx.backFromSlidePanel();
assert.equal(reopened.length,1);
assert.equal(reopened[0][0],'OP17','Return to the entry set, never a later unrelated set');
assert.equal(reopened[0][3].page,10);
assert.equal(reopened[0][3].scrollTop,246);
assert.equal(reopened[0][3].expanded,true);
assert.equal(ctx.document.body.style.overflow,'');
ctx.backFromSlidePanel();assert.equal(reopened.length,1,'No stale repeat navigation');
for(const hash of ['#home','#price']){
  ctx.location.hash=hash;await ctx.openSlidePanel('871034');ctx.backFromSlidePanel();
  assert.equal(reopened.length,1,'Home/price must not jump to an old box');
}
ctx.location.hash='#cardinfo';await ctx.openSlidePanel('871034');ctx.closeSlidePanel();ctx.backFromSlidePanel();
assert.equal(reopened.length,1,'Close clears the return context');
assert.match(html,/let page = Math.max\(1, Math.min\(pageCount, Number\(viewState.page\) \|\| 1\)\)/);
assert.match(html,/viewState.page = page/);
assert.match(html,/viewState.scrollTop = scrollArea.scrollTop/);
assert.match(html,/scrollArea.scrollTop = Math.max\(0, Number\(viewState.scrollTop\) \|\| 0\)/);
console.log('PASS: button order/label, original set/page/scroll/fullscreen restoration, home/price fallback, no stale navigation');
const stateEntries = [{page:'cardinfo'}];
let cursor = 0, pendingBack = 0, gridOpen = false, slideOpen = false;
const restored = [];
const history = {
  get state(){ return stateEntries[cursor]; },
  pushState(state){ stateEntries.splice(++cursor, Infinity, structuredClone(state)); },
  replaceState(state){ stateEntries[cursor] = structuredClone(state); },
  back(){ pendingBack++; }
};
const set = {setCode:'SM3+',setName:'Shining Legends',page:3,expanded:true,rarities:['C'],scrollTop:4};
const modal = {matches:()=>gridOpen,querySelector:()=>null};
const ui = {
  window:{},history,location:{hash:'#cardinfo',href:'https://example.test/?set=SM3%2B#cardinfo'},
  document:{body:{dataset:{page:'cardinfo'}},querySelector(selector){
    if (selector==='#anyModal.open') return gridOpen ? modal : null;
    if (selector==='#slidePanel.show') return slideOpen ? {} : null;
    return null;
  }},
  closeSlidePanel(){slideOpen=false;},closeAnyModal(){gridOpen=false;},
  openSetGrid(code,name,url,state){restored.push({...state});gridOpen=true;}
};
vm.createContext(ui);
vm.runInContext(html.slice(html.indexOf('let _LAST_OPENED_SET = null;'),html.indexOf('const _origOpenSetGrid')),ui);
ui.setFixture=set;
vm.runInContext('_LAST_OPENED_SET = setFixture; writeSetHistory({set:setFixture});',ui);
ui.recordSetCard({dataset:{cardIndex:'41'},closest:()=>({scrollTop:537})});
assert.equal(history.state.tcgSetView.cardIndex,41);
slideOpen=true;
assert.ok(ui.window.backFromSetView());
assert.ok(ui.window.backFromSetView());
assert.equal(pendingBack,1,'Repeated native callbacks must not skip the grid');
assert.ok(ui.restoreSetHistory(stateEntries[--cursor]));
assert.equal(restored.length,1);
assert.deepEqual(restored[0],{...set,scrollTop:537,focusIndex:41,fromHistory:true});
assert.equal(slideOpen,false);
assert.ok(gridOpen);
assert.ok(ui.window.backFromSetView());
assert.ok(ui.restoreSetHistory(stateEntries[--cursor]));
assert.equal(gridOpen,false);
assert.equal(cursor,0);
assert.equal(ui.window.backFromSetView(),false);
console.log('PASS: Android and browser Back restore the tapped card, filters, page and current scroll before closing the grid');

// Exercise the real English catalog with its own search input and detail buttons.
const cards = Array.from({length:48}, (_, i) => ({sourceId:String(i), name:'Card '+i, number:i+'/83'}));
const en = {code:'EN-TCG1169', language:'en', name:'Generations', cardCount:cards.length, cards};
const listeners = {}, scroll = {scrollTop:0, style:{}};
const elements = {anyModal:modal, encPanelTitle:{}, encCardGrid:{}, encCardPages:{}, encCardCount:{}};
const query = ui.document.querySelector;
let panelHTML, focused;
Object.assign(modal, {
  classList:{add(){}, toggle(){}, contains:key=>key==='open' && gridOpen},
  querySelector:selector=>selector==='.enc-scroll' ? scroll : {setAttribute(){}, focus(){}}
});
Object.assign(ui.document, {
  addEventListener(type,fn){listeners[type]=fn;},
  getElementById:id=>elements[id],
  querySelector:selector=>selector.endsWith('.enc-scroll') ? scroll : query(selector),
  querySelectorAll:selector=>selector==='[data-enc-card]' ?
    cards.map(c=>({dataset:{encCard:c.sourceId}, focus(){focused=c.sourceId;}})) : []
});
Object.assign(ui, {
  window:ui, backFromSetView:ui.window.backFromSetView, URLSearchParams,
  CI_TAB:'pokemon', CI_QUERY:'', renderCardInfo(){},
  openAnyModal(markup){gridOpen=true;panelHTML=markup;scroll.scrollTop=0;},
  fetch:async url=>({ok:true,json:async()=>url.includes('english-sets/') ? en :
    {schemaVersion:1,sets:[en],names:{}}})
});
vm.runInContext(readFileSync(new URL('../assets/english-catalog.js',import.meta.url),'utf8'),ui);
const tap = dataset=>listeners.click({target:{closest:()=>({dataset,hasAttribute:()=>false})}, preventDefault(){},stopPropagation(){}});
const input = value=>listeners.input({target:{id:'encCardSearch',value}});
await ui.EnglishCatalog.open(en.code);
assert.equal(cursor,1);
tap({encCardPage:'3'});
scroll.scrollTop=100;
for (const text of ['/','/8','/83']) input(text);
assert.equal(cursor,2,'Typing a search adds only one step');
tap({encCardPage:'2'});
scroll.scrollTop=1478;
tap({encCard:'26'});
assert.equal(history.state.tcgSetView.english.cardId,'26');
assert.ok(ui.backFromSetView());
assert.ok(ui.restoreSetHistory(stateEntries[--cursor]));
assert.match(panelHTML,/value="\/83"/);
assert.match(elements.encCardPages.innerHTML,/aria-current="page">2</);
assert.equal(scroll.scrollTop,1478);
assert.equal(focused,'26');
assert.ok(ui.restoreSetHistory(stateEntries[--cursor]));
assert.match(panelHTML,/value=""/);
assert.match(elements.encCardPages.innerHTML,/aria-current="page">3</);
assert.equal(scroll.scrollTop,100);
assert.ok(ui.restoreSetHistory(stateEntries[--cursor]));
assert.equal(cursor,0);
assert.equal(gridOpen,false);
console.log('PASS: English card detail → search results → original set page → box list');

// Shared card links must not survive a return to the bare catalogue. Exercise
// the same close handler used for Back and for dismissal during a slow fetch.
const sharedCard='https://example.test/?ref=mobile&set=EN-TCG1169&card=26#cardinfo';
Object.assign(ui, {URL, location:new URL(sharedCard), CI_PANEL_REQUEST:0});
ui.document.body.style={};
modal.classList={contains:key=>key==='ci-panel'||(key==='open'&&gridOpen),remove(){gridOpen=false;},add(){},toggle(){}};
vm.runInContext(html.slice(html.indexOf('function closeAnyModal() {'),html.indexOf("document.addEventListener('keydown'",html.indexOf('function closeAnyModal() {'))),ui);
const savedUrls=[sharedCard];
for(const method of ['replaceState','pushState']){
  const save=history[method];
  history[method]=(state,title,href)=>{
    save(state);
    savedUrls[cursor]=ui.location.href=href;
  };
}
await ui.EnglishCatalog.open(en.code,false,'26');
assert.equal(cursor,2);
assert.equal(savedUrls[2],sharedCard);
assert.equal(savedUrls[1],'https://example.test/?ref=mobile&set=EN-TCG1169#cardinfo');
for(const i of [1,0]){
  ui.location.href=savedUrls[--cursor];
  assert.ok(ui.restoreSetHistory(history.state));
  assert.equal(cursor,i,'URL cleanup must not push a second entry');
}
assert.equal(gridOpen,false);
assert.equal(savedUrls[0],'https://example.test/?ref=mobile#cardinfo');
assert.equal(history.state.page,'cardinfo');
assert.equal(savedUrls[2],sharedCard,'The forward card entry remains shareable');
ui.location.href='https://example.test/?set=SM3%2B#cardinfo';
assert.equal(ui.englishSetUrl(null),ui.location.href,'Non-English links are untouched');
console.log('PASS: shared English card and grid URLs, close without reopening on refresh');
