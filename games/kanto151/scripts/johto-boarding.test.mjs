import test from 'node:test';
import assert from 'node:assert/strict';
import {atJohtoGangway,johtoTravelStatus,renderJohtoGate} from '../src/johto-gate.mjs';
import {StartScreen} from '../src/start-screen.mjs';

test('a saved voyage resumes normally, while an explicit Kanto return opens the existing Kanto save',async()=>{
 const calls=[];
 const game={phase:'title',save:{starter:25},continueGame:async()=>calls.push('kanto'),openPanel:id=>calls.push(id),fail:e=>{throw e;}};
 const screen={game,ui:{expansionGate:{canResumeJohto:async()=>true}},setBusy(){}};
 const savedLocation=globalThis.location,savedHistory=globalThis.history;
 const restore=(key,value)=>{if(value===undefined)delete globalThis[key];else globalThis[key]=value;};
 try {
  globalThis.location=new URL('https://game.invalid/play/?lang=ko');
  globalThis.history={state:null,replaceState:(_state,_title,url)=>{globalThis.location=new URL(url);}};
  await StartScreen.prototype.continue.call(screen);
  await StartScreen.prototype.continue.call(screen,'kanto');
  await StartScreen.prototype.continue.call(screen);
  assert.deepEqual(calls,['johtoResume','kanto','kanto']);
  assert.equal(location.searchParams.get('lang'),'ko');
  game.accountStartupBlocked=true;
  await StartScreen.prototype.continue.call(screen,'kanto');
  assert.equal(calls.length,3);
 } finally { restore('location',savedLocation);restore('history',savedHistory); }
});

function harbor() {
 const dex = Object.fromEntries(Array.from({length:151},(_,index)=>[index+1,{caught:true}]));
 return {
  game: {
   phase:'playing',save:{region:'harbor',dex,bosses:[150]},
   world:{interactions:[{kind:'johto-gate',x:16.45,z:-1.1}]},
   player:{model:{position:{x:16.45,z:-1.1}}},
  },
 };
}

test('boarding requires every Kanto species and a recorded Mewtwo capture',()=>{
 const {game} = harbor();
 assert.equal(johtoTravelStatus(game.save).open,true);
 game.save.bosses = [];
 assert.equal(johtoTravelStatus(game.save).open,false);
 game.save.bosses.push(150);
 game.save.dex[23].caught = false;
 game.save.dex[152] = {caught:true};
 assert.equal(johtoTravelStatus(game.save).open,false);
});

test('the map, the coast and a remote harbor position can never start a download',()=>{
 const nodes = [];
 const original = globalThis.document;
 globalThis.document = {
  createElement(tag){const node={tag,dataset:{},append(){}};nodes.push(node);return node;},
  querySelector(){return {append(){}};},
 };
 try {
  const ui = harbor();
  assert.equal(atJohtoGangway(ui.game),true);
  assert.equal(renderJohtoGate(ui,{compact:true}).dataset.johtoGate,'info');
  ui.game.player.model.position.x = -20;
  assert.equal(atJohtoGangway(ui.game),false);
  assert.equal(renderJohtoGate(ui).dataset.johtoGate,'info');
  ui.game.player.model.position.x = 16.45;
  ui.game.save.region = 'waterside';
  assert.equal(atJohtoGangway(ui.game),false);
  assert.equal(renderJohtoGate(ui).dataset.johtoGate,'info');
  assert.equal(nodes.some(node=>node.tag==='button'),false);
 } finally {
  if(original) globalThis.document = original; else delete globalThis.document;
 }
});
