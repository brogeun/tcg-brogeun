import {MAHOGANY_FOLDED_REGIONS} from './world-map.mjs';
import {safeMahoganyPosition} from './mahogany-layout.mjs';
import {safeIcePosition} from './ice-layout.mjs';

export const MAHOGANY_MAP_LAYOUT='johto-lake-1';
export const ICE_MAP_LAYOUT='johto-ice-1';
const anchors=Object.freeze({route42:[-68,38],route43:[-47,4],lake_rage:[4,3],route44:[63,-19],mt_mortar:[-51,-16]});
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};

export function mahoganyDestination(region,position){
 return MAHOGANY_FOLDED_REGIONS.includes(region)?{region:'mahogany',position:[...anchors[region]]}:{region,position};
}

/** Migrate geography on a copy; historical records and every owned field remain intact. */
export function prepareMahoganyExpedition(expedition){
 const next=structuredClone(expedition),old=next.region;
 if(MAHOGANY_FOLDED_REGIONS.includes(old)){
  const p=safeMahoganyPosition(...anchors[old]);next.region='mahogany';next.position=[p.x,p.z];
 }else if(old==='mahogany'&&next.lakeLayout!==MAHOGANY_MAP_LAYOUT){
  const p=safeMahoganyPosition(-47,39);next.position=[p.x,p.z];
 }else if(old==='ice_path'&&next.iceLayout!==ICE_MAP_LAYOUT){
  const p=safeIcePosition(0,24);next.position=[p.x,p.z];
 }
 next.lakeLayout=MAHOGANY_MAP_LAYOUT;next.iceLayout=ICE_MAP_LAYOUT;freeze(next.kantoSnapshot);return next;
}
