import * as THREE from '../../vendor/three.module.js';
import {COASTAL_LAYOUT} from './coastal-layout.mjs';
import {VIOLET_LAYOUT} from './violet-layout.mjs';
import {ALPH_LAYOUT} from './alph-layout.mjs';
import {AZALEA_LAYOUT} from './azalea-layout.mjs';
import {GOLDENROD_LAYOUT} from './goldenrod-layout.mjs';
import {ECRUTEAK_LAYOUT} from './ecruteak-layout.mjs';
import {OLIVINE_LAYOUT} from './olivine-layout.mjs';
import {MAHOGANY_LAYOUT} from './mahogany-layout.mjs';
import {BLACKTHORN_LAYOUT} from './blackthorn-layout.mjs';
import {ICE_LAYOUT} from './ice-layout.mjs';
import {DRAGON_DEN_LAYOUT} from './dragon-den-layout.mjs';
import {INTERIORS} from './ecruteak-interiors.mjs';
import {WHIRL_INTERIORS} from './whirl-interiors.mjs';
import {DAWN_LAND} from './arrival-scene.mjs';

const layouts={wakaba:COASTAL_LAYOUT,violet:VIOLET_LAYOUT,ruins_alph:ALPH_LAYOUT,ilex:AZALEA_LAYOUT,goldenrod:GOLDENROD_LAYOUT,ecruteak:ECRUTEAK_LAYOUT,whirl:OLIVINE_LAYOUT,mahogany:MAHOGANY_LAYOUT,blackthorn:BLACKTHORN_LAYOUT,ice_path:ICE_LAYOUT,dragon_den:DRAGON_DEN_LAYOUT};
const validBounds=b=>b&&[b.minX,b.maxX,b.minZ,b.maxZ].every(Number.isFinite)&&b.maxX>b.minX&&b.maxZ>b.minZ;

// A square, north-up projection preserves exactly the same scale on both axes.
export function minimapProjection(bounds){
 if(!validBounds(bounds))throw Error('현재 지역의 지도 범위를 확인할 수 없어요.');
 const span=Math.max(bounds.maxX-bounds.minX,bounds.maxZ-bounds.minZ)*1.08,cx=(bounds.minX+bounds.maxX)/2,cz=(bounds.minZ+bounds.maxZ)/2;
 return{span,cx,cz,point:(x,z)=>({x:.5+(x-cx)/span,y:.5+(z-cz)/span})};
}
export function minimapBounds(scene,region=scene.region){
  if(scene.legendRealm)return {...scene.legendRealm.bounds};
 const room=scene.towerSpace&&scene.towerSpace!=='field'?INTERIORS[scene.towerSpace]:scene.caveSpace&&scene.caveSpace!=='field'?WHIRL_INTERIORS[scene.caveSpace]:null;
 if(room)return {...room.bounds};
 const bounds=layouts[region]?.bounds||scene.journeyProps?.layout?.bounds||scene.nativeWorld?.layout?.bounds;
 if(validBounds(bounds))return {...bounds};
 if(region==='dawn'){
  // Harbor terrain comes from its real shoreline polygon and visible ferry,
  // rather than a new hand-drawn outline or an assumed outdoor map rectangle.
  const box=new THREE.Box3();for(const[x,z]of DAWN_LAND)box.expandByPoint(new THREE.Vector3(x,0,z));
  if(scene.dawnProps?.ferry)box.union(new THREE.Box3().setFromObject(scene.dawnProps.ferry));
  return{minX:box.min.x,maxX:box.max.x,minZ:box.min.z,maxZ:box.max.z};
 }
 const box=new THREE.Box3();scene.level?.updateWorldMatrix?.(true,true);
 scene.level?.traverseVisible?.(o=>{if(o.isMesh)box.union(new THREE.Box3().setFromObject(o));});
 if(box.isEmpty())return null;
 return{minX:box.min.x,maxX:box.max.x,minZ:box.min.z,maxZ:box.max.z};
}

/** No new WebGL context, models or storage. A terrain-only snapshot is cached;
 * the live player marker is drawn over it without rendering the world again. */
export class JohtoMiniMap{
 constructor(scene){this.scene=scene;this.size=160;this.interval=1000;this.lastSnapshot=-Infinity;this.key=null;this.image=null;this.frame=null;this.target=null;this.disposed=false;this.lastError=null;}
 draw(canvas,{region=this.scene.region,expanded=false}={}){
  if(this.disposed||!expanded||!canvas||region!==this.scene.region||this.scene.disposed)return false;
  const context=canvas.getContext?.('2d');if(!context)return false;
   const now=globalThis.performance?.now?.()??Date.now(),key=[region,this.scene.epoch,this.scene.legendRealm?.id,this.scene.towerSpace,this.scene.caveSpace,this.scene.timeOfDay].join(':');
  try{
   if(key!==this.key||!this.image||now-this.lastSnapshot>=this.interval){const bounds=minimapBounds(this.scene,region);if(!bounds)return false;const frame=minimapProjection(bounds);this.snapshot(canvas,frame);this.frame=frame;this.key=key;this.lastSnapshot=now;}
   const w=canvas.width||this.size,h=canvas.height||this.size,side=Math.min(w,h),ox=(w-side)/2,oy=(h-side)/2;
   context.clearRect(0,0,w,h);context.fillStyle='#123139';context.fillRect(0,0,w,h);context.drawImage(this.image,ox,oy,side,side);
   const waypoint=this.scene.objective;
   if(waypoint?.approachOnly&&!this.scene.encounter){
    const point=this.frame.point(...waypoint.point),x=ox+point.x*side,y=oy+point.y*side;
    context.beginPath();context.moveTo(x,y-4);context.lineTo(x+4,y);
    context.lineTo(x,y+4);context.lineTo(x-4,y);context.closePath();
    context.fillStyle='#ffcf76';context.fill();context.strokeStyle='#43352a';context.lineWidth=1;context.stroke();
   }
   const p=this.scene.playerPosition||this.scene.player?.position;
   if(p&&[p.x,p.z].every(Number.isFinite)){
    const pt=this.frame.point(p.x,p.z),x=ox+pt.x*side,y=oy+pt.y*side;
    context.beginPath();context.arc(x,y,4.5,0,Math.PI*2);context.fillStyle='#102d34';context.fill();
    context.beginPath();context.arc(x,y,3,0,Math.PI*2);context.fillStyle='#eafaac';context.fill();
   }
   context.fillStyle='#102d34dd';context.fillRect(ox+side-22,oy+3,19,31);context.fillStyle='#eef5df';context.font='600 10px sans-serif';context.textAlign='center';context.textBaseline='middle';context.fillText('N',ox+side-12.5,oy+26);
   context.beginPath();context.moveTo(ox+side-12.5,oy+6);context.lineTo(ox+side-17,oy+16);context.lineTo(ox+side-8,oy+16);context.closePath();context.fill();
   this.lastError=null;return true;
  }catch(error){this.lastError=error;return false;}
 }
 snapshot(canvas,frame){
  const host=this.scene,renderer=host.renderer,world=host.scene;
  if(!renderer||!world||!host.level)throw Error('현재 지형을 불러오는 중입니다.');
  const doc=canvas.ownerDocument||globalThis.document;if(!doc?.createElement)throw Error('지도 화면을 준비하지 못했어요.');
  this.target??=new THREE.WebGLRenderTarget(this.size,this.size);this.target.texture.colorSpace=THREE.SRGBColorSpace;
  const image=doc.createElement('canvas');image.width=image.height=this.size;const context=image.getContext('2d');if(!context)throw Error('지도 화면을 준비하지 못했어요.');
  const bounds=new THREE.Box3().setFromObject(host.level),height=Math.max(160,(Number.isFinite(bounds.max.y)?bounds.max.y:0)+100),bottom=Number.isFinite(bounds.min.y)?bounds.min.y:0;
  const camera=new THREE.OrthographicCamera(-frame.span/2,frame.span/2,frame.span/2,-frame.span/2,.1,height-bottom+50);
  camera.position.set(frame.cx,height,frame.cz);camera.up.set(0,0,-1);camera.lookAt(frame.cx,0,frame.cz);camera.updateMatrixWorld();
  const previous={target:renderer.getRenderTarget(),face:renderer.getActiveCubeFace(),mip:renderer.getActiveMipmapLevel(),viewport:renderer.getViewport(new THREE.Vector4()),scissor:renderer.getScissor(new THREE.Vector4()),scissorTest:renderer.getScissorTest(),clear:renderer.getClearColor(new THREE.Color()),alpha:renderer.getClearAlpha(),exposure:renderer.toneMappingExposure,fog:world.fog,shadowAuto:renderer.shadowMap?.autoUpdate,shadowNeeds:renderer.shadowMap?.needsUpdate,info:renderer.info?.render?{...renderer.info.render}:null};
  const hidden=world.children.filter(o=>o!==host.level&&!o.isLight).map(o=>({object:o,visible:o.visible}));
  const pixels=new Uint8Array(this.size*this.size*4);
  try{
   for(const{object}of hidden)object.visible=false;world.fog=null;
   if(renderer.shadowMap){renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;}
   renderer.setRenderTarget(this.target);renderer.setViewport(0,0,this.size,this.size);renderer.setScissorTest(false);renderer.setClearColor(world.background?.isColor?world.background:0x123139,1);renderer.clear();renderer.render(world,camera);renderer.readRenderTargetPixels(this.target,0,0,this.size,this.size,pixels);
  }finally{
   for(const{object,visible}of hidden)object.visible=visible;world.fog=previous.fog;
   if(renderer.shadowMap){renderer.shadowMap.autoUpdate=previous.shadowAuto;renderer.shadowMap.needsUpdate=previous.shadowNeeds;}
   renderer.setRenderTarget(previous.target,previous.face,previous.mip);renderer.setViewport(previous.viewport);renderer.setScissor(previous.scissor);renderer.setScissorTest(previous.scissorTest);renderer.setClearColor(previous.clear,previous.alpha);renderer.toneMappingExposure=previous.exposure;
   if(previous.info)Object.assign(renderer.info.render,previous.info);
  }
  const data=context.createImageData(this.size,this.size),stride=this.size*4;
  for(let y=0;y<this.size;y++)data.data.set(pixels.subarray(y*stride,(y+1)*stride),(this.size-y-1)*stride);
  context.putImageData(data,0,0);this.image=image;
 }
 dispose(){if(this.disposed)return;this.disposed=true;this.target?.dispose();this.target=null;this.image=null;this.frame=null;this.key=null;}
}
