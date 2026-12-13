import {AZALEA_FOLDED_REGIONS} from './world-map.mjs';
import {safeAzaleaPosition,storySites} from './azalea-layout.mjs';

export const AZALEA_MAP_LAYOUT='johto-forest-1';
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
const oldSites=[{old:[0,0],site:'shrine'},{old:[-17,-10],site:'past'},{old:[15,9],site:'present'},{old:[-4,19],site:'future'}];

export function azaleaDestination(region,position){
 return AZALEA_FOLDED_REGIONS.includes(region)?{region:'ilex',position:[62,2.8]}:{region,position};
}

/** Only obsolete map coordinates move. The imported records themselves stay intact. */
export function prepareAzaleaExpedition(expedition){
 const next=structuredClone(expedition),current=next.forestLayout===AZALEA_MAP_LAYOUT;
 if(AZALEA_FOLDED_REGIONS.includes(next.region)){
  const p=safeAzaleaPosition(62,2.8);next.region='ilex';next.position=[p.x,p.z];
 }else if(next.region==='ilex'&&!current){
  const [x,z]=next.position,nearest=oldSites.slice().sort((a,b)=>Math.hypot(x-a.old[0],z-a.old[1])-Math.hypot(x-b.old[0],z-b.old[1]))[0];
  const p=safeAzaleaPosition(...storySites[nearest.site]);next.position=[p.x,p.z];
 }
 next.forestLayout=AZALEA_MAP_LAYOUT;freeze(next.kantoSnapshot);return next;
}

/** Original action IDs and serialized story coordinates remain the campaign contract. */
export function projectAzaleaObjective(objective){
 if(objective?.region!=='ilex'||objective.eventId!=='celebi')return objective;
 const site=objective.actionId==='celebi-past'?'past':objective.actionId==='celebi-present'?'present':objective.actionId==='celebi-future'?'future':'shrine';
 return {...objective,point:[...storySites[site]]};
}
