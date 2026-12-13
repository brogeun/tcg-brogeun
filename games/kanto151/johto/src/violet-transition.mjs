import {VIOLET_FOLDED_REGIONS} from './world-map.mjs';
import {safeVioletPosition} from './violet-layout.mjs';
import {safeAlphPosition} from './alph-layout.mjs';

export const VIOLET_MAP_LAYOUT='johto-violet-1';
const anchors=Object.freeze({route32:[18,36],union_cave:[-59,36],route33:[-63,38],dark_cave:[-43,20]});
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};

export function violetDestination(region,position){
  if(VIOLET_FOLDED_REGIONS.includes(region))return {region:'violet',position:[...anchors[region]]};
  return {region,position};
}

/** Migrate map coordinates on a clone; historical research and owned data stay intact. */
export function prepareVioletExpedition(expedition){
  const next=structuredClone(expedition),oldRegion=next.region,current=next.violetLayout===VIOLET_MAP_LAYOUT;
  if(VIOLET_FOLDED_REGIONS.includes(oldRegion)){
    const p=safeVioletPosition(...anchors[oldRegion]);next.region='violet';next.position=[p.x,p.z];
  }else if(oldRegion==='violet'&&!current){
    const [x,z]=next.position,anchor=x<-20?[-62,-40]:x>20?[61,43]:z>18?[-62,37]:z<-10?[6,-8]:[40,12];
    const p=safeVioletPosition(...anchor);next.position=[p.x,p.z];
  }else if(oldRegion==='ruins_alph'&&!current){
    const p=safeAlphPosition(0,24);next.position=[p.x,p.z];
  }
  next.violetLayout=VIOLET_MAP_LAYOUT;freeze(next.kantoSnapshot);return next;
}
