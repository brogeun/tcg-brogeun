// Presentation data only. The approved paths remain owned by the native layouts.
import * as wakaba from './coastal-layout.mjs';
import * as violet from './violet-layout.mjs';
import * as ilex from './azalea-layout.mjs';
import * as goldenrod from './goldenrod-layout.mjs';
import * as ecruteak from './ecruteak-layout.mjs';
import * as whirl from './olivine-layout.mjs';
import * as mahogany from './mahogany-layout.mjs';
import * as blackthorn from './blackthorn-layout.mjs';

const areas={wakaba,violet,ilex,goldenrod,ecruteak,whirl,mahogany,blackthorn};
// Existing courtyard footprints only. Distant park rings do not need fragment
// uniforms when they cannot affect any courtyard pixel (important on phones).
const courtyards={
 wakaba:[[34,-4,69,19],[-65,-2,-42,20]],
 violet:[[21,-5,58,23]],ilex:[[36,-21,70,33]],
 goldenrod:[[-67,12,-24,53]],ecruteak:[[-45,12,0,45]],
};
const cache=new Map();
export function surfaceTrailSegments(region){
 if(cache.has(region))return cache.get(region);
 const segments=[];
 for(const path of areas[region]?.paths||[])for(let i=1;i<path.points.length;i++){
  const a=path.points[i-1],b=path.points[i];
  if(Math.hypot(b[0]-a[0],b[1]-a[1])<.001)continue;
  const pad=path.width/2+2.6;
  if(!(courtyards[region]||[]).some(r=>Math.max(a[0],b[0])+pad>=r[0]&&Math.min(a[0],b[0])-pad<=r[2]&&Math.max(a[1],b[1])+pad>=r[1]&&Math.min(a[1],b[1])-pad<=r[3]))continue;
  segments.push(Object.freeze({line:Object.freeze([...a,...b]),radius:path.width/2}));
 }
 const result=Object.freeze(segments);cache.set(region,result);return result;
}
