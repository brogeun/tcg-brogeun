import {BALLS,ITEMS,maxHP,decideMove,unlockMoveChoices} from '../../src/core.mjs';
import {useSupply,claimRations,refillCanteen} from '../../src/supplies.mjs';
import {drinkWater} from '../../src/core.mjs';
import {expeditionEvolutionOptions,evolveExpedition,upgradeExpedition} from './campaign.mjs';
import {purchaseExpeditionItem,useExpeditionItem,supportedExpeditionMoves,EXPEDITION_ITEMS,claimExpeditionRations,drinkExpeditionWater,refillExpeditionCanteen} from './kanto-services.mjs';
import {expeditionEvolutionProgress} from './acquisition.mjs';
import {JOHTO_LEVEL_CAP,johtoExpNeeded} from './progression.mjs';

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const ITEM_NAMES=Object.freeze({'poke-ball':'몬스터볼','great-ball':'슈퍼볼','ultra-ball':'하이퍼볼',potion:'상처약',revive:'기력의조각','rare-candy':'이상한사탕','fire-stone':'불꽃의돌','water-stone':'물의돌','thunder-stone':'천둥의돌','leaf-stone':'리프의돌','moon-stone':'달의돌','sun-stone':'태양의돌','link-cable':'통신케이블',apple:'사과',ration:'기본 식량',canteen:'물통'});
const itemName=id=>ITEM_NAMES[id]||ITEMS[id]?.name||BALLS[id]?.name||id;
const statusName=s=>({sleep:'잠듦',freeze:'얼음',stun:'기절 상태',paralysis:'마비',poison:'독',burn:'화상',trap:'속박'}[s]||s||'정상');
const evolutionCondition=condition=>condition.kind==='level'?`Lv.${condition.required}에 진화`:condition.kind==='friendship'?`친밀도 ${condition.current}/${condition.required}`:condition.kind==='item'?`${itemName(condition.item)} 필요`:condition.time==='day'?'낮에 진화':'밤에 진화';
function growthMarkup(e,p,s,byId){
 const maximum=p.level>=JOHTO_LEVEL_CAP,needed=maximum?0:johtoExpNeeded(p.level),held=e.legacyExperience?.balances?.[p.uid]?.remaining||0;
 const waiting=expeditionEvolutionProgress(e,p.uid,byId).filter(option=>!option.ready&&option.missing.length);
 return `<div class="companion-growth"><span>${maximum?'최고 레벨':`다음 레벨까지 ${Math.max(0,needed-p.exp).toLocaleString('ko-KR')} EXP`}${!maximum&&e.party.includes(p.uid)?' · 파티 성장':''}</span>${maximum?'':`<progress max="${needed}" value="${Math.min(needed,p.exp)}" aria-label="${esc(s?.name)}의 다음 레벨 경험치"></progress>`}${held&&!maximum?`<small>이전 탐험에서 쌓은 ${held.toLocaleString('ko-KR')} EXP는 전투하며 조금씩 이어받아요.</small>`:''}${waiting.map(option=>`<small>${esc(byId.get(option.to)?.name)} · ${option.missing.map(evolutionCondition).map(esc).join(' · ')}</small>`).join('')}</div>`;
}

export function createCompanionPanels(api){
 const $=s=>document.querySelector(s),state=()=>api.getState(),scene=()=>api.getScene();
 const commit=()=>{if(!api.persist())throw Error('성도 개발 기록을 보관하지 못했습니다.');};
 function party(){
  const e=state();
   api.drawer('함께하는 친구들','<p class="notice">파티 동료도 경험치를 함께 받아요. 레벨 차이가 큰 동료는 조금 더 빠르게 자랍니다.</p>'+e.collection.map(p=>{const s=api.byId.get(p.id),options=expeditionEvolutionOptions(e,p.uid,api.byId);return `<section><div class="party-detail"><h3>${esc(s?.name)} ${p.shiny?'✦':''} <small>Lv.${p.level}</small></h3><span>${Math.ceil(p.hp)}/${maxHP(s,p.level)} HP</span></div><small>${esc(statusName(p.status))} · 친밀도 ${p.friendship??20}${e.party[0]===p.uid?' · 함께 걷는 중':''}</small>${growthMarkup(e,p,s,api.byId)}<div class="party-actions"><button data-partner="${esc(p.uid)}">함께 걷기</button><button data-moves="${esc(p.uid)}">기술 관리</button>${options.map(x=>`<button data-evolve-uid="${esc(p.uid)}" data-evolve-to="${x.to}">${esc(api.byId.get(x.to)?.name)}로 진화${x.item?' · '+esc(itemName(x.item)):''}</button>`).join('')}</div></section>`;}).join(''));
  for(const b of document.querySelectorAll('[data-partner]'))b.onclick=()=>choosePartner(b.dataset.partner);
  for(const b of document.querySelectorAll('[data-moves]'))b.onclick=()=>moves(b.dataset.moves);
  for(const b of document.querySelectorAll('[data-evolve-uid]'))b.onclick=()=>evolve(b.dataset.evolveUid,Number(b.dataset.evolveTo));
 }
 async function choosePartner(uid){
  if(api.getBusy()){api.notify('포획이나 이동 중인 동작을 마친 뒤 동료를 바꿔 주세요.');return false;}
  const e=state(),p=e.collection.find(p=>p.uid===uid);if(!p)return false;if(p.hp<=0){api.notify('쓰러진 동료를 먼저 회복해 주세요.');return false;}
  const old=[...e.party];let committed=false;api.setBusy(true);
  try{await scene().setPartner(p.id,{kanto:p.id<=151,shiny:p.shiny});const index=e.party.indexOf(uid);if(index>=0)[e.party[0],e.party[index]]=[uid,e.party[0]];else{if(e.party.length<6)e.party.push(uid);else e.party[5]=uid;[e.party[0],e.party[e.party.length-1]]=[uid,e.party[0]];}commit();committed=true;api.close();api.refresh();return true;}
  catch(error){if(committed){api.notify('동료 선택은 보관됐어요. 화면을 다시 확인해 주세요. '+error.message);return true;}e.party=old;const previous=e.collection.find(p=>p.uid===old[0]);if(previous)await scene().setPartner(previous.id,{kanto:previous.id<=151,shiny:previous.shiny}).catch(()=>{});api.notify(error.message);return false;}
  finally{api.setBusy(false);}
 }
 function moves(uid){
  if(api.getCapture?.()||api.getBusy()){api.notify('진행 중인 동작을 마친 뒤 기술을 선택해 주세요.');return;}
  const e=state(),p=e.collection.find(p=>p.uid===uid);if(!p)return;
  const supported=supportedExpeditionMoves(p,api.byId.get(p.id),api.movesById),known=[...new Set([...(p.knownMoveIds||[]),...supported.map(m=>m.id)])];
  api.drawer(`${api.byId.get(p.id).name} · 기술 관리`,`<p>1~4번 기술을 선택합니다. 관동에서 익힌 기술과 선택 기록은 유지됩니다.</p><div class="move-editor">${Array.from({length:4},(_,slot)=>{const active=p.moveIds?.[slot]??supported[slot]?.id;return `<label for="move-slot-${slot}">${slot+1}번 기술<select id="move-slot-${slot}" data-move-slot="${slot}"><option value="">선택할 기술</option>${known.map(id=>`<option value="${id}"${active===id?' selected':''}${!api.movesById.has(id)?' disabled':''}>${esc(api.movesById.get(id)?.name||'#'+id+' · 기록 보존 중')}</option>`).join('')}</select></label>`;}).join('')}</div><p id="move-description" class="notice">기술마다 타입·위력·사거리·준비 시간·재사용 시간이 다릅니다.</p><button id="moves-back">동료 목록으로</button>`);
  for(const select of document.querySelectorAll('[data-move-slot]'))select.onchange=()=>{
   const id=Number(select.value),slot=Number(select.dataset.moveSlot);if(!id)return;const before=structuredClone(p);
   if(!decideMove(p,id,slot)){api.notify('이미 사용 중이거나 아직 익히지 않은 기술이에요.');moves(uid);return;}
   try{commit();}catch(error){for(const key of Object.keys(p))delete p[key];Object.assign(p,before);api.notify(error.message);moves(uid);return;}
   try{api.refreshMoves?.(p);const description=$('#move-description');if(description)description.textContent=api.movesById.get(id)?.description||api.movesById.get(id)?.name;api.refresh();}catch(error){api.notify('기술 선택은 보관됐어요. 화면을 다시 확인해 주세요. '+error.message);}
  };
  $('#moves-back').onclick=party;
 }
 async function evolve(uid,to){
  if(api.getBusy()){api.notify('포획이나 이동 중인 동작을 마친 뒤 진화할 수 있어요.');return {ok:false};}
  const e=state(),p=e.collection.find(p=>p.uid===uid);if(!p)return {ok:false};const before=structuredClone(e),from=api.byId.get(p.id);let committed=false;api.setBusy(true);
  try{
   const model=await (to<=151?api.kantoResources:api.resources).create(to,{maxDimension:3.4});model.userData.release?.();
   const result=evolveExpedition(e,uid,to,api.byId);if(!result.ok){api.notify(result.reason);return result;}
   const display=structuredClone(p);supportedExpeditionMoves(display,api.byId.get(p.id),api.movesById);unlockMoveChoices(display,api.byId.get(p.id),api.movesById);
   for(const key of ['knownMoveIds','pendingMoveIds']){p[key]??=[];for(const id of display[key])if(!p[key].includes(id))p[key].push(id);}
   if(e.party[0]===uid)await scene().setPartner(p.id,{kanto:p.id<=151,shiny:p.shiny});
   commit();committed=true;await api.rememberAcquisitions().catch(error=>api.notify('진화는 보관됐지만 특별한 만남 기록의 추가 보관을 확인해 주세요. '+error.message));api.close();api.refresh();api.cinematic('새로운 모습',`${from.name} → ${api.byId.get(to).name}`,'함께한 개체 번호·이로치·익힌 기술은 그대로 이어집니다.');return result;
  }catch(error){if(committed){api.notify('진화는 보관됐어요. 화면을 다시 확인해 주세요. '+error.message);return {ok:true,pokemon:p,from:from.id,to:p.id};}api.replaceMemory(upgradeExpedition(before));const restored=state().collection.find(p=>p.uid===state().party[0]);await scene().setPartner(restored.id,{kanto:restored.id<=151,shiny:restored.shiny}).catch(()=>{});api.notify(error.message);return {ok:false,reason:error.message};}
  finally{api.setBusy(false);api.refresh();}
 }
 function bag(){
  const e=state(),ids=[...new Set([...Object.keys(BALLS),'potion','revive','rare-candy','apple','ration','canteen',...Object.keys(e.inventory).filter(k=>!BALLS[k]&&!['potion','revive','rare-candy','apple','ration','canteen'].includes(k))])];
  api.drawer('가방',`<p>소지금 ${Math.floor(e.coins).toLocaleString('ko-KR')}원 · 관동과 같은 도구 효과와 볼 배율</p><div class="item-list">${ids.filter(id=>(e.inventory[id]||0)>0||BALLS[id]).map(id=>`<div class="item-row"><div><b>${esc(itemName(id))} ×${e.inventory[id]||0}</b><small>${BALLS[id]?'포획 배율 '+BALLS[id].multiplier+'배':id==='potion'?'HP 60 회복 · 상태 해제':id==='revive'?'파티 HP 절반 이상으로 회복':id==='rare-candy'?'레벨 한 단계 상승':ITEMS[id]?.description||'진화할 때 동료 메뉴에서 사용합니다.'}</small></div>${BALLS[id]||['potion','revive','rare-candy','apple','ration','canteen'].includes(id)?`<button data-use-item="${esc(id)}"${(e.inventory[id]||0)<=0?' disabled':''}>${BALLS[id]?'볼 선택':'사용'}</button>`:''}</div>`).join('')}</div><button id="bag-party">동료와 진화 확인</button>`);
  for(const button of document.querySelectorAll('[data-use-item]'))button.onclick=()=>{const id=button.dataset.useItem;if(BALLS[id]){api.selectBall(id);api.notify(`${itemName(id)}을 선택했어요.`);api.close();return;}
   const actor=api.getActor?.()||api.getBattle()?.hero,p=state().party[0];
   const result=useExpeditionItem(state(),id,p,api.byId,api.movesById,{persist:api.persist,notify:api.notify,actor,capture:api.getCapture?.()});if(result){api.refresh();bag();}
  };$('#bag-party').onclick=party;
 }
 function shop(){
  if(api.getBusy()){api.notify('진행 중인 동작을 마친 뒤 상점을 이용해 주세요.');return;}
  const catalog=EXPEDITION_ITEMS;
  const ids=[...Object.keys(BALLS),'potion','revive','rare-candy','link-cable','fire-stone','water-stone','thunder-stone','leaf-stone','moon-stone','sun-stone'];
  api.drawer('탐험 상점',`<p>소지금 ${Math.floor(state().coins).toLocaleString('ko-KR')}원 · 진화 도구와 볼은 관동 기준 가격입니다.</p><div class="item-list">${ids.map(id=>`<div class="item-row"><div><b>${itemName(id)}</b><small>${catalog[id].price}원 · 보유 ${state().inventory[id]||0}개</small></div><button data-buy-item="${id}"${state().coins<catalog[id].price?' disabled':''}>구입</button></div>`).join('')}</div>`);
  for(const button of document.querySelectorAll('[data-buy-item]'))button.onclick=()=>{if(purchaseExpeditionItem(state(),button.dataset.buyItem,{persist:api.persist,notify:api.notify})){shop();api.refresh();}};
 }
 function supplies(){
  if(api.getBusy())return;
  api.drawer('식량과 식수',`<p>허기 ${Math.ceil(state().survival.hunger)} · 갈증 ${Math.ceil(state().survival.thirst)}</p><div class="service-actions"><button id="take-ration">기본 식량 보급<small>관동과 같은 제한 보급</small></button><button id="drink-water">물 마시기</button><button id="fill-canteen">물통 채우기</button><button id="supply-bag">가방 열기</button></div>`);
  const supplyAction=action=>{const result=action(state(),api.byId,api.movesById,{persist:api.persist,notify:api.notify,actor:api.getActor?.()||api.getBattle()?.hero,capture:api.getCapture?.()});api.refresh();return result;};
  $('#take-ration').onclick=()=>{const n=supplyAction(claimExpeditionRations);api.notify(n?`기본 식량 ${n}개를 받았어요.`:'보유 식량이나 다음 보급까지의 대기 시간을 확인해 주세요.');};
  $('#drink-water').onclick=()=>{supplyAction(drinkExpeditionWater);supplies();};$('#fill-canteen').onclick=()=>{supplyAction(refillExpeditionCanteen);supplies();};$('#supply-bag').onclick=bag;
 }
 return {party,moves,evolve,bag,shop,supplies,choosePartner};
}
