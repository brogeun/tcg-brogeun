import {decideMove} from '../../src/core.mjs';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function createMovePrompts(api){
 let current=null;const deferred=new Set();
 function deferCurrent(){if(current){deferred.add(current.uid+':'+current.id);current=null;}}
 function reset(){current=null;deferred.clear();}
 function offer(){
  if(current||api.blocked())return false;const e=api.getState();
  for(const p of e.collection){const id=p.pendingMoveIds?.find(id=>api.movesById.has(id)&&!deferred.has(p.uid+':'+id));if(id===undefined)continue;const move=api.movesById.get(id);
   api.drawer(`${api.byId.get(p.id).name} · 새로운 기술`, `<p><strong>${esc(move.name)}</strong> · 위력 ${move.engine.power} · 재사용 ${move.engine.cooldown}초</p><p>${esc(move.description||'어떤 기술과 바꿀지 선택해 주세요.')}</p><div class="move-choice-grid">${Array.from({length:4},(_,slot)=>{const old=api.movesById.get(p.moveIds?.[slot]);return `<button data-learn-slot="${slot}"${slot>(p.moveIds?.length||0)?' disabled':''}>${slot+1}번 · ${esc(old?.name||'빈 기술 칸')}<small>${esc(move.name)} 배우기</small></button>`;}).join('')}</div><div class="service-actions"><button id="move-decline">지금은 배우지 않기</button><button id="move-later">나중에 선택</button></div><p class="notice">익힌 기술은 동료 메뉴에서 다시 선택할 수 있어요.</p>`);
   current={uid:p.uid,id};for(const button of document.querySelectorAll('[data-learn-slot]'))button.onclick=()=>choose(Number(button.dataset.learnSlot));document.querySelector('#move-decline').onclick=()=>choose(null);document.querySelector('#move-later').onclick=()=>{deferCurrent();api.close();};return true;
  }return false;
 }
 function choose(slot){
  if(!current)return false;const choice=current,p=api.getState().collection.find(p=>p.uid===choice.uid);if(!p)return false;const before=structuredClone(p);
  if(!decideMove(p,choice.id,slot))return false;
  if(!api.persist()){for(const key of Object.keys(p))delete p[key];Object.assign(p,before);api.notify('기술 선택을 보관하지 못해 이전 기술을 유지했어요.');return false;}
  deferred.delete(choice.uid+':'+choice.id);current=null;api.refreshMoves?.(p);api.close();api.refresh();return true;
 }
 return{offer,deferCurrent,reset,choose};
}
