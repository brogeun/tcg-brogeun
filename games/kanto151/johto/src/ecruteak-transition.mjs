import {ECRUTEAK_FOLDED_REGIONS} from './world-map.mjs';
import {safeEcruteakPosition,storySites} from './ecruteak-layout.mjs';
import {BELL_SKY_GATE} from './ecruteak-interiors.mjs';

export const ECRUTEAK_MAP_LAYOUT='johto-maple-1';
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
const oldSites=[{old:[-15,-12],site:'ash'},{old:[-17,6],site:'thunder'},{old:[16,7],site:'fire'},{old:[0,18],site:'purify'},{old:[0,-5],site:'beacon'},{old:[0,-19],site:'tower'}];

export function ecruteakDestination(region,position){
 return ECRUTEAK_FOLDED_REGIONS.includes(region)?{region:'ecruteak',position:[-30,51]}:{region,position};
}

/** Keep every owned/history field; migrate only coordinates from the old map. */
export function prepareEcruteakExpedition(expedition){
 const next=structuredClone(expedition),current=next.ecruteakLayout===ECRUTEAK_MAP_LAYOUT;
 if(ECRUTEAK_FOLDED_REGIONS.includes(next.region)){
  const p=safeEcruteakPosition(-30,51);next.region='ecruteak';next.position=[p.x,p.z];
 }else if(next.region==='ecruteak'&&!current){
  const [x,z]=next.position,nearest=oldSites.slice().sort((a,b)=>Math.hypot(x-a.old[0],z-a.old[1])-Math.hypot(x-b.old[0],z-b.old[1]))[0];
  const p=safeEcruteakPosition(...storySites[nearest.site]);next.position=[p.x,p.z];
 }
 next.ecruteakLayout=ECRUTEAK_MAP_LAYOUT;freeze(next.kantoSnapshot);return next;
}

/** The serialized legendary action IDs, regions and research stay untouched. */
export function projectEcruteakObjective(objective){
 if(objective?.region!=='ecruteak'||objective.eventId!=='hooh')return objective;
 if(objective.phase==='appeared'||objective.phase==='weakened')return {...objective,space:'bell-upper',point:[...BELL_SKY_GATE]};
 const sites={'hooh-ashes':'ash','hooh-thunder-trace':'thunder','hooh-fire-trace':'fire','hooh-rain-trace':'purify','hooh-beacon':'beacon'};
 return {...objective,point:[...storySites[sites[objective.actionId]||'tower']]};
}
