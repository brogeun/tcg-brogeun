import {canonicalRegion,COASTAL_FOLDED_REGIONS} from './world-map.mjs';
import {safeCoastalPosition} from './coastal-layout.mjs';

export const COASTAL_MAP_LAYOUT='johto-coast-1';
const anchors=Object.freeze({route29:[1,1],cherrygrove:[-56,7.3],route30:[-4,-29.5],route31:[-55,-44]});
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};

export function coastalDestination(region,position){
  if(COASTAL_FOLDED_REGIONS.includes(region))return {region:'wakaba',position:[...anchors[region]]};
  return {region:canonicalRegion(region),position};
}

/** Convert a validated import on a clone. Owned Pokémon/research are never rewritten. */
export function prepareCoastalExpedition(expedition){
  const next=structuredClone(expedition),oldRegion=next.region,alreadyCurrent=next.mapLayout===COASTAL_MAP_LAYOUT;
  if(COASTAL_FOLDED_REGIONS.includes(oldRegion)){
    const point=safeCoastalPosition(...anchors[oldRegion]);next.region='wakaba';next.position=[point.x,point.z];
  }else if(oldRegion==='wakaba'&&!alreadyCurrent){
    const [x,z]=next.position;
    const anchor=Math.hypot(x-10,z-4)<5?[47,19]:z>15?[53,42]:Math.hypot(x+6.8,z+3.4)<6?[55,-4.9]:[49,10];
    const point=safeCoastalPosition(...anchor);next.position=[point.x,point.z];
  }
  next.mapLayout=COASTAL_MAP_LAYOUT;freeze(next.kantoSnapshot);return next;
}

// Story definitions and action IDs retain their original serialized contract.
// Only the displayed/interactive world coordinate follows the approved new table.
export function projectCoastalObjective(objective){
  return objective?.region==='wakaba'&&objective.actionId==='lugia-chart'?{...objective,point:[47,19]}:objective;
}
