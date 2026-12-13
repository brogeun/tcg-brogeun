// Presentation-only shore distances from the approved natural water shapes.
// Bridges stay over water: they must not become islands/foam outlines in this field.
import * as coast from './coastal-layout.mjs';
import * as violet from './violet-layout.mjs';
import * as forest from './azalea-layout.mjs';
import * as park from './goldenrod-layout.mjs';
import * as autumn from './ecruteak-layout.mjs';
import * as islands from './olivine-layout.mjs';
import * as lake from './mahogany-layout.mjs';
import * as mountain from './blackthorn-layout.mjs';

const ellipse=(x,z,p)=>(Math.hypot((x-p.x)/p.rx,(z-p.z)/p.rz)-1)*Math.min(p.rx,p.rz);
function boxDistance(x,z,cx,cz,hx,hz){const dx=Math.abs(x-cx)-hx,dz=Math.abs(z-cz)-hz;return Math.hypot(Math.max(0,dx),Math.max(0,dz))+Math.min(0,Math.max(dx,dz));}
const areas={wakaba:coast,violet,ilex:forest,goldenrod:park,ecruteak:autumn,whirl:islands,mahogany:lake,blackthorn:mountain};
export const SHORE_DISTANCE_RANGE=16;
export function waterDistanceAt(region,x,z){
 switch(region){
  case 'wakaba':{const slope=(coast.coastAt(x+.25)-coast.coastAt(x-.25))/.5;return Math.min((coast.coastAt(x)-z)/Math.hypot(1,slope),ellipse(x,z,coast.water[0]));}
  case 'violet':return Math.min(Math.max(ellipse(x,z,violet.lake),-boxDistance(x,z,6,-42,10,9)),ellipse(x,z,violet.pond));
  case 'ilex':return Math.min(Math.abs(x-forest.streamAt(z))-forest.streamWidth(z)/2,ellipse(x,z,forest.mirror));
  case 'goldenrod':return ellipse(x,z,park.pond);
  case 'ecruteak':return ellipse(x,z,autumn.pond);
  case 'whirl':return islands.landDistance(x,z);
  case 'mahogany':return lake.landDistance(x,z);
  case 'blackthorn':return Math.min(mountain.pondDistance(x,z),mountain.streamDistance(x,z));
  default:return SHORE_DISTANCE_RANGE;
 }
}

const fields=new Map();
export function shoreFieldData(region){
 if(fields.has(region))return fields.get(region);
 const area=areas[region];if(!area)return null;
 const b=area.bounds,margin=region==='whirl'?65:24;
 const bounds={minX:b.minX-margin,minZ:b.minZ-margin,maxX:b.maxX+margin,maxZ:b.maxZ+margin};
 const width=384,height=320,data=new Uint8Array(width*height*4);
 for(let iz=0;iz<height;iz++)for(let ix=0;ix<width;ix++){
  const x=bounds.minX+ix/(width-1)*(bounds.maxX-bounds.minX),z=bounds.minZ+iz/(height-1)*(bounds.maxZ-bounds.minZ);
  const signed=Math.max(-1,Math.min(1,waterDistanceAt(region,x,z)/SHORE_DISTANCE_RANGE)),value=Math.round((signed*.5+.5)*65535),n=(iz*width+ix)*4;
  data[n]=value>>>8;data[n+1]=value&255;data[n+2]=signed<0?255:0;data[n+3]=255;
 }
 const field=Object.freeze({region,width,height,bounds:Object.freeze(bounds),data});fields.set(region,field);return field;
}

export function createShoreField(THREE,region){
 const field=shoreFieldData(region);if(!field)return null;
 const texture=new THREE.DataTexture(field.data,field.width,field.height,THREE.RGBAFormat,THREE.UnsignedByteType);
 texture.minFilter=texture.magFilter=THREE.LinearFilter;texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;
 texture.generateMipmaps=false;texture.needsUpdate=true;texture.name=`johto-natural-shore-${region}`;
 const b=field.bounds;
 return{texture,bounds:new THREE.Vector4(b.minX,b.minZ,b.maxX-b.minX,b.maxZ-b.minZ),size:new THREE.Vector2(field.width,field.height),range:SHORE_DISTANCE_RANGE};
}
