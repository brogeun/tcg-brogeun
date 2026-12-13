import {GOLDENROD_FOLDED_REGIONS} from './world-map.mjs';
import {safeGoldenrodPosition} from './goldenrod-layout.mjs';

export const GOLDENROD_MAP_LAYOUT='johto-park-1';
const anchors=Object.freeze({route34:[-49,51],route35:[-20,11],national_park:[14,-14.7]});
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};

export function goldenrodDestination(region,position){
 return GOLDENROD_FOLDED_REGIONS.includes(region)?{region:'goldenrod',position:[...anchors[region]]}:{region,position};
}

/** Migrate obsolete coordinates on a copy, preserving all owned and historic progress. */
export function prepareGoldenrodExpedition(expedition){
 const next=structuredClone(expedition),old=next.region,current=next.parkLayout===GOLDENROD_MAP_LAYOUT;
 if(GOLDENROD_FOLDED_REGIONS.includes(old)){
  const p=safeGoldenrodPosition(...anchors[old]);next.region='goldenrod';next.position=[p.x,p.z];
 }else if(old==='goldenrod'&&!current){
  const [x,z]=next.position,anchor=x<-12?[-59,29.3]:z>8?[-49,51]:[-45,32];
  const p=safeGoldenrodPosition(...anchor);next.position=[p.x,p.z];
 }
 next.parkLayout=GOLDENROD_MAP_LAYOUT;freeze(next.kantoSnapshot);return next;
}
