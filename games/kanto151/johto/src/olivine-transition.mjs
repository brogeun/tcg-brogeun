import {OLIVINE_FOLDED_REGIONS} from './world-map.mjs';
import {safeOlivinePosition,storySites} from './olivine-layout.mjs';

export const OLIVINE_MAP_LAYOUT='johto-sea-1';
const anchors=Object.freeze({route38:[68,-20],route39:[57,45],olivine:[56,10],route40:[41,31],route41:[-10,31],cianwood:[-55,25]});
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};

export function olivineDestination(region,position){
 return OLIVINE_FOLDED_REGIONS.includes(region)?{region:'whirl',position:[...anchors[region]]}:{region,position};
}

/** Only obsolete field coordinates move; owned Pokémon and all records remain exact. */
export function prepareOlivineExpedition(expedition){
 const next=structuredClone(expedition),old=next.region,current=next.seaLayout===OLIVINE_MAP_LAYOUT;
 if(OLIVINE_FOLDED_REGIONS.includes(old)){
  const p=safeOlivinePosition(...anchors[old]);next.region='whirl';next.position=[p.x,p.z];
 }else if(old==='whirl'&&!current){
  const [x,z]=next.position,p=safeOlivinePosition(...(Math.hypot(x+15,z-12)<7?storySites.current.point:[-12,-8]));next.position=[p.x,p.z];
 }
 next.seaLayout=OLIVINE_MAP_LAYOUT;freeze(next.kantoSnapshot);return next;
}

/** Keep the original Lugia contract; space is a view-only hint for the new cave. */
export function projectOlivineObjective(objective){
 if(objective?.region!=='whirl'||objective.eventId!=='lugia')return objective;
 const sites={'lugia-current':'current','lugia-west-bell':'west-bell','lugia-east-bell':'east-bell','lugia-depth-bell':'depth-bell'};
 const site=storySites[sites[objective.actionId]||'storm'];
 return {...objective,space:site.space,point:[...site.point]};
}
