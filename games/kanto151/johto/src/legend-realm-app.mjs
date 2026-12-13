import {LEGEND_REALMS} from './legend-realms.mjs';
import {prepareLegendEncounter} from './legend-encounters.mjs';
import {canEncounterLegend,interactEvent} from './campaign.mjs';
import {encounterLevel} from './progression.mjs';
import {canMove} from '../../src/status-rules.mjs';

export function createLegendRealmActions(api){
 const blocked=()=>api.getBusy()||api.getBattles().length>0||api.getActor()?.hp<=0;
 let lastExit=null;
 async function enter(id,{previewOnly=false}={}){
  const realm=LEGEND_REALMS[id],e=api.getState(),scene=api.getScene();if(!realm||blocked()||scene.legendRealm)return false;
  if(scene.encounter||!canMove(api.getActor())){api.notify('지금 행동을 마친 뒤 숨은 길로 들어갈 수 있어요.');return false;}
  if(!previewOnly){
   const gate=scene.legendSpaces.fieldGates().find(g=>g.realmId===id);
   if(!gate||scene.distanceTo(gate)>gate.radius){api.notify(gate?'숨은 길의 표식 가까이 다가가 주세요.':realm.locked);return false;}
   if(canEncounterLegend(e,realm.speciesId)&&!e.legendEncounters?.[realm.speciesId]){
    const had=Object.hasOwn(e,'legendEncounters'),before=structuredClone(e.legendEncounters);
    prepareLegendEncounter(e,realm.speciesId,{level:encounterLevel(e,{legendary:true,speciesId:realm.speciesId}),shiny:!realm.eventId&&Math.random()<1/512});
    if(!api.persist()){if(had)e.legendEncounters=before;else delete e.legendEncounters;api.notify('만날 개체를 보관하지 못했어요. 저장 공간을 확인한 뒤 다시 시도해 주세요.');return false;}
   }
  }
  api.setBusy(true);
  try{
   api.close();api.clearInput();scene.movementLocked=false;const result=scene.enterLegendRealm(id,{previewOnly});
   if(!result.ok){api.notify(result.reason||'숨은 길을 열지 못했어요.');return false;}
   api.onEnter?.();if(!previewOnly&&realm.eventId)api.setEventId(realm.eventId);api.refresh();api.persist();api.notify(previewOnly?realm.name+' · 관찰만 하는 개발용 미리보기입니다.':'새로운 길 · '+realm.name);return true;
  }catch(error){api.notify(error.message);return false;}finally{api.setBusy(false);api.refresh();}
 }
 function leave(){
  const scene=api.getScene(),id=scene.legendRealm?.id;if(blocked()||!id)return false;
  api.clearInput();const result=scene.leaveLegendRealm();if(!result.ok)return false;
  lastExit={id,at:performance.now()};api.refresh();api.persist();return true;
 }
 async function use(field){
  if(!field||blocked())return false;
  if(field.kind==='legend-gate'){
   if(lastExit?.id===field.realmId&&performance.now()-lastExit.at<300)return false;
   return enter(field.realmId);
  }
  const scene=api.getScene(),realm=scene.legendRealm;
  if(!realm||field.realmId!==realm.id)return false;
  const current=scene.legendSpaces.interactions().find(p=>p.id===field.id&&p.kind===field.kind);
  if(!current||scene.distanceTo(current)>current.radius)return false;
  if(field.kind==='legend-exit')return leave();
  if(field.kind==='legend-lore'){api.showLore(current.title,current.body);return true;}
  if(field.kind!=='legend-encounter'||realm.previewOnly||!canEncounterLegend(api.getState(),realm.speciesId))return false;
  if(realm.loading){api.notify('기척이 모습을 드러내고 있어요. 잠시 기다려 주세요.');return false;}
  if(!realm.ready)return scene.legendSpaces.retryModel();
  if(!scene.legendSpaces.revealDone){api.notify('전설이 모습을 드러내고 있어요. 조사 버튼으로 등장 연출을 건너뛸 수 있어요.');return false;}
  if(realm.eventId){const e=api.getState(),result=interactEvent(e,realm.eventId,e.events[realm.eventId].phase==='appeared'?'encounter':'capture');if(!result.ok){api.notify(result.reason);return false;}}
  return api.beginBattle(realm.speciesId,realm.eventId,'realm-'+realm.id);
 }
 async function preview(id){
  const realm=LEGEND_REALMS[id];if(!realm||blocked())return false;
  if(api.getScene().legendRealm&&!leave())return false;
  api.close();
  return enter(id,{previewOnly:true});
 }
 return {enter,leave,use,preview};
}
