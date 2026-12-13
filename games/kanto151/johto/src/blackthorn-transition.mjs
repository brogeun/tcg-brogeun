import {BLACKTHORN_FOLDED_REGIONS} from './world-map.mjs';
import {safeBlackthornPosition} from './blackthorn-layout.mjs';
import {safeDragonPosition} from './dragon-den-layout.mjs';

export const BLACKTHORN_MAP_LAYOUT='johto-mountain-1';
export const DRAGON_MAP_LAYOUT='johto-dragon-den-1';
const anchors=Object.freeze({route45:[9,47],route46:[21,52.5]});
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};

export function blackthornDestination(region,position){
 return BLACKTHORN_FOLDED_REGIONS.includes(region)?{region:'blackthorn',position:[...anchors[region]]}:{region,position};
}

/** Geography changes only on a working copy; owned Pokemon and story history remain intact. */
export function prepareBlackthornExpedition(expedition){
 const next=structuredClone(expedition),old=next.region;
 if(BLACKTHORN_FOLDED_REGIONS.includes(old)){
  const p=safeBlackthornPosition(...anchors[old]);next.region='blackthorn';next.position=[p.x,p.z];
 }else if(old==='blackthorn'&&next.mountainLayout!==BLACKTHORN_MAP_LAYOUT){
  const p=safeBlackthornPosition(-37,28);next.position=[p.x,p.z];
 }else if(old==='dragon_den'&&next.dragonLayout!==DRAGON_MAP_LAYOUT){
  const p=safeDragonPosition(0,27);next.position=[p.x,p.z];
 }
 next.mountainLayout=BLACKTHORN_MAP_LAYOUT;next.dragonLayout=DRAGON_MAP_LAYOUT;freeze(next.kantoSnapshot);return next;
}
