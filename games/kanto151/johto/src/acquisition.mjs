import {evolutionOptions,evolve} from '../../src/core.mjs';
import {wildTimeOfDay} from './wild-encounter-rules.mjs';

// Generated from the game's existing Kanto/Johto species and evolution-links.
// The graph validates descendants; actual requirements still use core functions.
const EVOLUTION_EDGES = {"128":[],"149":[],"188":[189],"65":[],"207":[],"141":[],"46":[47],"52":[53],"138":[139],"205":[],"114":[],"199":[],"161":[162],"222":[],"111":[112],"70":[71],"168":[],"224":[],"95":[208],"247":[248],"19":[20],"167":[168],"11":[12],"59":[],"200":[],"215":[],"145":[],"71":[],"12":[],"1":[2],"231":[232],"58":[59],"16":[17],"248":[],"155":[156],"190":[],"108":[],"225":[],"67":[68],"25":[26],"89":[],"152":[153],"104":[105],"39":[40],"233":[],"241":[],"43":[44],"193":[],"210":[],"80":[],"116":[117],"181":[],"123":[212],"227":[],"45":[],"142":[],"37":[38],"88":[89],"217":[],"245":[],"144":[],"51":[],"242":[],"220":[221],"112":[],"174":[39],"135":[],"40":[],"66":[67],"219":[],"211":[],"214":[],"129":[130],"198":[],"230":[],"175":[176],"119":[],"5":[6],"107":[],"191":[192],"228":[229],"14":[15],"85":[],"147":[148],"30":[31],"28":[],"50":[51],"32":[33],"146":[],"157":[],"33":[34],"182":[],"192":[],"151":[],"140":[141],"57":[],"212":[],"122":[],"187":[188],"63":[64],"166":[],"154":[],"153":[154],"208":[],"3":[],"9":[],"244":[],"131":[],"96":[97],"183":[184],"117":[230],"178":[],"42":[169],"62":[],"130":[],"78":[],"10":[11],"79":[80,199],"156":[157],"232":[],"223":[224],"239":[125],"202":[],"120":[121],"75":[76],"170":[171],"102":[103],"74":[75],"206":[],"38":[],"41":[42],"221":[],"26":[],"176":[],"17":[18],"82":[],"186":[],"92":[93],"110":[],"91":[],"49":[],"229":[],"137":[233],"134":[],"124":[],"53":[],"27":[28],"148":[149],"22":[],"86":[87],"118":[119],"121":[],"125":[],"213":[],"195":[],"249":[],"158":[159],"164":[],"18":[],"179":[180],"103":[],"34":[],"93":[94],"97":[],"169":[],"226":[],"109":[110],"55":[],"101":[],"180":[181],"132":[],"127":[],"61":[62,186],"6":[],"150":[],"24":[],"115":[],"240":[126],"84":[85],"76":[],"194":[195],"44":[45,182],"31":[],"106":[],"185":[],"236":[106,107,237],"29":[30],"250":[],"216":[217],"100":[101],"83":[],"4":[5],"177":[178],"21":[22],"163":[164],"36":[],"7":[8],"99":[],"143":[],"133":[134,135,136,196,197],"54":[55],"201":[],"60":[61],"126":[],"184":[],"69":[70],"218":[219],"189":[],"173":[35],"171":[],"251":[],"48":[49],"72":[73],"73":[],"68":[],"243":[],"23":[24],"20":[],"162":[],"204":[205],"94":[],"105":[],"196":[],"165":[166],"197":[],"2":[3],"234":[],"56":[57],"203":[],"8":[9],"87":[],"35":[36],"237":[],"136":[],"172":[25],"113":[242],"246":[247],"139":[],"64":[65],"90":[91],"160":[],"81":[82],"235":[],"209":[210],"238":[124],"98":[99],"47":[],"15":[],"77":[78],"13":[14],"159":[160]};
const CROSS_GENERATION_LINKS = [{"from":42,"to":169,"trigger":"level","sourceTrigger":"level-up","minHappiness":160},{"from":44,"to":182,"trigger":"item","sourceTrigger":"use-item","item":"sun-stone"},{"from":61,"to":186,"trigger":"trade","sourceTrigger":"trade","heldItem":"kings-rock","item":"link-cable"},{"from":79,"to":199,"trigger":"trade","sourceTrigger":"trade","heldItem":"kings-rock","item":"link-cable"},{"from":95,"to":208,"trigger":"trade","sourceTrigger":"trade","heldItem":"metal-coat","item":"link-cable"},{"from":113,"to":242,"trigger":"level","sourceTrigger":"level-up","minHappiness":160},{"from":117,"to":230,"trigger":"trade","sourceTrigger":"trade","heldItem":"dragon-scale","item":"link-cable"},{"from":123,"to":212,"trigger":"trade","sourceTrigger":"trade","heldItem":"metal-coat","item":"link-cable"},{"from":133,"to":196,"trigger":"level","sourceTrigger":"level-up","minHappiness":160,"time":"day"},{"from":133,"to":197,"trigger":"level","sourceTrigger":"level-up","minHappiness":160,"time":"night"},{"from":137,"to":233,"trigger":"trade","sourceTrigger":"trade","heldItem":"up-grade","item":"link-cable"}];
const BASE_HP = {"128":75,"149":91,"188":55,"65":55,"207":65,"141":60,"46":35,"52":40,"138":35,"205":75,"114":65,"199":95,"161":35,"222":65,"111":80,"70":65,"168":70,"224":75,"95":35,"247":70,"19":30,"167":40,"11":50,"59":90,"200":60,"215":55,"145":90,"71":80,"12":60,"1":45,"231":90,"58":55,"16":40,"248":100,"155":39,"190":55,"108":90,"225":45,"67":80,"25":35,"89":105,"152":45,"104":50,"39":115,"233":85,"241":95,"43":45,"193":65,"210":90,"80":95,"116":30,"181":90,"123":70,"227":65,"45":75,"142":80,"37":38,"88":80,"217":90,"245":100,"144":90,"51":35,"242":255,"220":50,"112":105,"174":90,"135":65,"40":140,"66":70,"219":60,"211":65,"214":80,"129":20,"198":60,"230":75,"175":35,"119":80,"5":58,"107":50,"191":30,"228":45,"14":45,"85":60,"147":41,"30":70,"28":75,"50":10,"32":46,"146":90,"157":78,"33":61,"182":75,"192":75,"151":100,"140":30,"57":65,"212":70,"122":40,"187":35,"63":25,"166":55,"154":80,"153":60,"208":75,"3":80,"9":79,"244":115,"131":130,"96":60,"183":70,"117":55,"178":65,"42":75,"62":90,"130":95,"78":65,"10":45,"79":90,"156":58,"232":90,"223":35,"239":45,"202":190,"120":30,"75":55,"170":75,"102":60,"74":40,"206":100,"38":73,"41":40,"221":100,"26":60,"176":55,"17":63,"82":50,"186":90,"92":30,"110":65,"91":50,"49":70,"229":75,"137":65,"134":130,"124":65,"53":65,"27":50,"148":61,"22":65,"86":65,"118":45,"121":60,"125":65,"213":20,"195":95,"249":106,"158":50,"164":100,"18":83,"179":55,"103":95,"34":81,"93":45,"97":85,"169":85,"226":85,"109":40,"55":80,"101":60,"180":70,"132":48,"127":65,"61":65,"6":78,"150":106,"24":60,"115":105,"240":45,"84":35,"76":80,"194":55,"44":60,"31":90,"106":50,"185":70,"236":35,"29":55,"250":106,"216":60,"100":40,"83":52,"4":39,"177":40,"21":40,"163":60,"36":95,"7":44,"99":55,"143":160,"133":55,"54":50,"201":48,"60":40,"126":65,"184":100,"69":50,"218":40,"189":75,"173":50,"171":125,"251":100,"48":60,"72":40,"73":80,"68":90,"243":90,"23":35,"20":55,"162":85,"204":50,"94":60,"105":60,"196":65,"165":40,"197":95,"2":60,"234":73,"56":40,"203":70,"8":59,"87":90,"35":70,"237":50,"136":65,"172":20,"113":250,"246":50,"139":70,"64":40,"90":30,"160":85,"81":25,"235":55,"209":60,"238":45,"98":30,"47":60,"15":65,"77":50,"13":40,"159":65};
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const UID=/^[A-Za-z0-9_.-]{1,80}$/;
export const SUDOWOODO_KEY='goldenrod-sudowoodo';
export const SUDOWOODO_REUNION_POINT=Object.freeze([43,-21]);

export function isLegalEvolution(from,to){
 if(from===to)return true;
 const seen=new Set([from]),queue=[from];
 for(let i=0;i<queue.length;i++)for(const next of EVOLUTION_EDGES[queue[i]]||[]){if(next===to)return true;if(!seen.has(next)){seen.add(next);queue.push(next);}}
 return false;
}
export function captureStatSpecies(id,species){
 if(species!==undefined&&(species?.id!==id||!Number.isFinite(species?.baseStats?.hp)||species.baseStats.hp<=0))throw Error('포켓몬의 종별 체력 자료가 올바르지 않습니다.');
 return species||{id,baseStats:{hp:BASE_HP[id]}};
}
export function normalizeLegacyBalls(e){
 if(e.inventory&&Object.hasOwn(e.inventory,'balls')){
  const old=e.inventory.balls,current=e.inventory['poke-ball']??0;
  if(!Number.isFinite(old)||old<0||!Number.isFinite(current)||current<0)throw Error('성도 개발 기록이 올바르지 않습니다: 이전 볼 보관 기록');
  e.inventory['poke-ball']=current+old;delete e.inventory.balls;
 }
 return e;
}
export function getSpecialAcquisitionState(e){
 const owned=e.collection?.find(p=>p.id===175||p.id===176);
 const sudowoodo=e.uniqueEncounters?.sudowoodo,ownedTree=e.collection?.find(p=>p.id===185);
 return {togepi:owned?{status:'owned',uid:owned.uid}:{status:'unclaimed'},sudowoodo:ownedTree?{status:'captured',uid:ownedTree.uid,shiny:ownedTree.shiny}:sudowoodo?structuredClone(sudowoodo):{status:'available'}};
}
export const sudowoodoAvailable=e=>{const tree=getSpecialAcquisitionState(e).sudowoodo;return tree.status==='available'||tree.status==='defeated'&&tree.reunionReady===true;};
export const sudowoodoRoadBlocked=e=>getSpecialAcquisitionState(e).sudowoodo.status==='available';
export const sudowoodoBattleRewardClaimed=e=>['defeated','captured'].includes(getSpecialAcquisitionState(e).sudowoodo.status);
export const sudowoodoEncounterPoint=e=>getSpecialAcquisitionState(e).sudowoodo.status==='defeated'?SUDOWOODO_REUNION_POINT:[48,-47];
export function prepareSudowoodoReunion(e){
 const tree=e.uniqueEncounters?.sudowoodo;
 if(getSpecialAcquisitionState(e).sudowoodo.status!=='defeated'||!tree||tree.reunionReady===true)return false;
 tree.reunionReady=true;return true;
}
export function validateAcquisitionRecords(e,invalid){
 if(e.acquisitions!==undefined&&!object(e.acquisitions))invalid('특수 획득 기록');
 const gift=e.acquisitions?.togepiGift;
 if(gift!==undefined){
  if(!object(gift)||typeof gift.shiny!=='boolean'||Object.keys(gift).some(k=>!['uid','shiny'].includes(k)))invalid('토게피 동료 기록');
  if(gift.uid!==undefined){
   const p=e.collection.find(p=>p.uid===gift.uid);
   if(typeof gift.uid!=='string'||!UID.test(gift.uid)||!p||![175,176].includes(p.id)||p.shiny!==gift.shiny)invalid('토게피 개체 연결');
  }
 }
 const tree=e.uniqueEncounters?.sudowoodo;
 if(tree!==undefined){
  if(!object(tree)||!['available','captured','defeated'].includes(tree.status)||(tree.status==='captured'?typeof tree.uid!=='string'||!UID.test(tree.uid):tree.uid!==undefined)||(tree.shiny!==undefined&&typeof tree.shiny!=='boolean'))invalid('꼬지모 기록');
  if(tree.reunionReady!==undefined&&(typeof tree.reunionReady!=='boolean'||tree.status!=='defeated'))invalid('꼬지모 재회 기록');
  if(tree.status==='captured'&&!e.collection.some(p=>p.uid===tree.uid&&p.id===185))invalid('꼬지모 개체 연결');
  if(tree.status==='captured'&&tree.shiny!==undefined&&e.collection.find(p=>p.uid===tree.uid).shiny!==tree.shiny)invalid('꼬지모 이로치 연결');
 }
 if(e.acquisitionSources!==undefined){
  if(!object(e.acquisitionSources))invalid('획득 출처');
  for(const[uid,source]of Object.entries(e.acquisitionSources)){
   const p=e.collection.find(p=>p.uid===uid);
   if(!UID.test(uid)||!object(source)||!p||!['wild','evolution'].includes(source.kind)||!Number.isInteger(source.speciesId)||(source.kind==='wild'?source.speciesId!==117:source.speciesId<152||source.speciesId>248||[243,244,245].includes(source.speciesId))||!isLegalEvolution(source.speciesId,p.id))invalid('획득 출처 연결');
  }
 }
}
export function hasAcquisitionProvenance(e,p){
 const source=e.acquisitionSources?.[p.uid];
 return Boolean(source&&isLegalEvolution(source.speciesId,p.id));
}
function evolutionSpecies(species){
 const extras=CROSS_GENERATION_LINKS.filter(e=>e.from===species.id).map(({from,...e})=>e);
 if(!extras.length)return species;
 return {...species,evolutions:[...(species.evolutions||[]),...extras.filter(e=>!(species.evolutions||[]).some(old=>old.to===e.to))]};
}
function availableEvolutions(e,p,species){
 // Older expedition exports inherit their clock from the immutable snapshot
 // when defaults are prepared. Read the same value without changing that save.
 const hour=e.worldTime??e.kantoSnapshot?.worldTime,validHour=Number.isFinite(hour)&&hour>=0&&hour<24;
 return evolutionOptions(p,species,e).filter(option=>!option.time||validHour&&option.time===wildTimeOfDay(hour));
}
export function expeditionEvolutionOptions(e,uid,speciesById){
 const p=e.collection.find(p=>p.uid===uid),species=speciesById.get(p?.id);
 if(!p||!species)return [];
 return availableEvolutions(e,p,evolutionSpecies(species));
}
export function expeditionEvolutionProgress(e,uid,speciesById){
 const p=e.collection.find(p=>p.uid===uid),species=speciesById.get(p?.id);
 if(!p||!species)return [];
 const row=evolutionSpecies(species),ready=new Set(availableEvolutions(e,p,row).map(option=>option.to));
 const hour=e.worldTime??e.kantoSnapshot?.worldTime;
 return (row.evolutions||[]).map(option=>{
  const missing=[],item=option.item||(option.trigger==='trade'?'link-cable':null);
  if(option.minLevel&&p.level<option.minLevel)missing.push({kind:'level',current:p.level,required:option.minLevel});
  if(option.minHappiness&&!(p.friendship>=option.minHappiness))missing.push({kind:'friendship',current:p.friendship??0,required:option.minHappiness});
  if(item&&!(e.inventory[item]>0))missing.push({kind:'item',item});
  if(option.time&&(!Number.isFinite(hour)||wildTimeOfDay(hour)!==option.time))missing.push({kind:'time',time:option.time});
  return {to:option.to,ready:ready.has(option.to),missing};
 });
}
export function performExpeditionEvolution(e,uid,evolution,speciesById){
 const p=e.collection.find(p=>p.uid===uid),species=speciesById.get(p?.id);
 if(!p||!species)return {ok:false,reason:'진화할 동료를 찾을 수 없습니다.'};
 const row=evolutionSpecies(species),target=typeof evolution==='number'?evolution:evolution?.to;
 const option=availableEvolutions(e,p,row).find(option=>option.to===target),next=speciesById.get(target);
 if(!option||!next)return {ok:false,reason:'진화 레벨·친밀도·도구 조건을 먼저 확인해 주세요.'};
 const from=p.id;
 // New Johto babies can evolve back into a Kanto species. Keep their origin so
 // the validator can distinguish that legal descendant from an injected animal.
 if(!e.kantoSnapshot.collection.some(old=>old.uid===uid)&&!e.acquisitionSources?.[uid]){
  e.acquisitionSources??={};e.acquisitionSources[uid]={kind:'evolution',speciesId:from};
 }
 const save={inventory:e.inventory,dex:next.id>=152?e.dex:structuredClone(e.kantoSnapshot.dex)};
 evolve(save,p,row,option,speciesById);
 if(next.id>=152){const research=e.research[e.region]??={caught:[],sites:[]};if(!research.caught.includes(next.id))research.caught.push(next.id);}
 return {ok:true,pokemon:p,species:next,from,to:p.id};
}
