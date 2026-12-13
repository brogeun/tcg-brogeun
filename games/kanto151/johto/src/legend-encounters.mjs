import {realmForSpecies} from './legend-realms.mjs';

const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export function validateLegendEncounters(e,invalid){
 if(e.legendEncounters===undefined)return;
 if(!object(e.legendEncounters))invalid('전설 성역 기록');
 for(const [key,row]of Object.entries(e.legendEncounters)){
  const realm=realmForSpecies(key),expected=Math.min(200,e.progression.entryLevel+(Number(key)===251?90:78));
  if(!realm||key!==String(realm.speciesId)||!object(row)||Object.keys(row).some(k=>!['level','shiny','rewardClaimed','defeated'].includes(k))||row.level!==expected||typeof row.shiny!=='boolean'||realm.eventId&&row.shiny||typeof row.rewardClaimed!=='boolean'||typeof row.defeated!=='boolean')invalid('전설 성역 개체');
 }
}
export function prepareLegendEncounter(e,id,{level,shiny=false}={}){
 const realm=realmForSpecies(id);if(!realm||e.region!==realm.region||e.dex?.[id]?.caught)return null;
 const expected=Math.min(200,e.progression.entryLevel+(Number(id)===251?90:78));
 if(level!==expected||typeof shiny!=='boolean'||realm.eventId&&shiny)throw Error('전설 성역의 개체 정보가 올바르지 않습니다.');
 if(e.legendEncounters?.[id])return e.legendEncounters[id];
 const event=realm.eventId&&e.events?.[realm.eventId],claimed=Boolean(event&&(event.battleRewardClaimed===true||event.phase==='weakened'&&event.battleRewardClaimed===undefined));
 e.legendEncounters??={};return e.legendEncounters[id]={level,shiny,rewardClaimed:claimed,defeated:!!event&&event.phase==='weakened'};
}
export const legendRewardClaimed=(e,id)=>e.legendEncounters?.[id]?.rewardClaimed===true;
export function claimLegendReward(e,id){const row=e.legendEncounters?.[id];if(row)row.rewardClaimed=true;}
export function recordRealmDefeat(e,id){const row=e.legendEncounters?.[id];if(row)row.defeated=true;}
