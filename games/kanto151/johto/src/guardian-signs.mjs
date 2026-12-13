import {createGuardianEffects} from './guardian-effects.mjs';
import {createGuardianPosture} from './guardian-posture.mjs';
import {drawBeastEffects} from './beast-effects.mjs';
import {drawAbyssEffects} from './abyss-effects.mjs';
import {drawRainbowEffects} from './rainbow-effects.mjs';
import {drawTimeEffects} from './time-effects.mjs';
import {createTimeImprints} from './time-imprints.mjs';
import {guardianTimeLeft,guardianArt} from './guardian-patterns.mjs';

// Bake one still pose using the encounter's real geometry and texture. All three
// afterimages share the resulting buffer; their placement is never a target.
function makeAfterimages(T,root,model){
 if(!model)return null;
 model.updateWorldMatrix(true,true);
 const pos=[],uv=[],indices=[],point=new T.Vector3();
 const origin=model.getWorldPosition(new T.Vector3());let map,lowest=Infinity;
 model.traverse(node=>{
  const geo=node.geometry,mat=node.material;
  if(!node.isMesh||!geo?.attributes.uv||!mat?.map||mat.polygonOffset)return;
  for(let o=node;o!==model;o=o.parent)if(!o.visible)return;
  if(map&&map!==mat.map)return;
  map=mat.map;const start=pos.length/3,vertices=geo.attributes.position,coords=geo.attributes.uv;
  for(let i=0;i<vertices.count;i++){
   point.fromBufferAttribute(vertices,i).applyMatrix4(node.matrixWorld).sub(origin);
   pos.push(point.x,point.y,point.z);lowest=Math.min(lowest,point.y);uv.push(coords.getX(i),coords.getY(i));
  }
  const n=geo.index?.count??vertices.count;
  for(let k=0;k<n;k++)indices.push(start+(geo.index?geo.index.getX(k):k));
 });
 if(!pos.length)return null;
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);
 geo.translate(0,-lowest,0);
 const mat=new T.MeshBasicMaterial({map,color:0xa8e6dc,transparent:true,opacity:.79,alphaTest:.2,side:T.DoubleSide});
 const mesh=new T.InstancedMesh(geo,mat,3);mesh.name='celebi-afterimages';mesh.frustumCulled=false;mesh.visible=false;root.add(mesh);
 const matrix=new T.Matrix4();
 return {show(sites,y){mesh.visible=!!sites;if(sites){sites.forEach((p,i)=>mesh.setMatrixAt(i,matrix.makeTranslation(p.x,y,p.z)));mesh.instanceMatrix.needsUpdate=true;}},
  dispose(){mesh.removeFromParent();mesh.dispose();geo.dispose();mat.dispose();}};
}
// All points share the arena coordinates used by hit tests.
const painters={thunder:drawBeastEffects,ember:drawBeastEffects,spring:drawBeastEffects,
 abyss:drawAbyssEffects,rainbow:drawRainbowEffects,time:drawTimeEffects};
const TAU=Math.PI*2;
const spectrum=[0xd66428,0xe99935,0xffce71,0x8cc99b,0x6fcdc9,0x7aa7d1,0xafa1d4];

function showTransition(g,fx){
 const t=fx.reduced?.55:1-guardianTimeLeft(g),p=g.pose||g.center;
 const ease=n=>{n=Math.max(0,Math.min(1,n));return n*n*(3-2*n);};
 const alpha=fx.reduced?1:.36+.64*Math.sin(t*Math.PI);
 const body=fx.anchor(g.kind==='time'?'body':'torso')??{x:p.x,z:p.z,y:1.72};
 const sidePoint=(point,dx,dz,along,across,y)=>({x:point.x+dx*along-dz*across,z:point.z+dz*along+dx*across,y});
 if(g.kind==='abyss'){
  // Two low sheets of sea peel off the floor, breaking against the upturned palms.
  for(const sign of [-1,1]){
   const hand=fx.anchor(sign<0?'hand_left':'hand_right')??{x:body.x+sign*1.6,z:body.z,y:body.y+.45};
   const dist=Math.hypot(hand.x-body.x,hand.z-body.z),dx=dist>.22?(hand.x-body.x)/dist:sign,dz=dist>.22?(hand.z-body.z)/dist:0;
   const crest=[],toe=[],lift=ease((t-.1)/.64),fall=ease((t-.7)/.30);
   for(let j=0;j<=16;j++){
    const u=j/16,arc=Math.sin(u*Math.PI),curl=Math.sin(u*Math.PI*.88);
    const span=.13+u*(2.8+1.2*fall);
    const top=sidePoint(hand,dx,dz,span,sign*(u*u*1.9-arc*.52),
      .22+(1-u)*Math.max(.50,hand.y-.12)+arc*(.45+2.0*lift+.18*Math.sin(4*Math.PI*u-2*t))*(1-.64*fall));
    crest.push(top);
    toe.push(sidePoint(top,dx,dz,.06,-sign*(.12+.60*curl),.18+(top.y-.18)*(.40-.20*lift)));
   }
   fx.sheet(toe,crest,0x174765,0x73d8da,.80*alpha);
   fx.ribbon(crest,.12,0xd9fff0,.88*alpha,{taper:.64});
   fx.trail('water',crest,.76,0xe2ffef,alpha,{taper:.45,seed:sign*.4});
   for(const j of [4,8,12]){
    const spill=sidePoint(crest[j],dx,dz,.19,sign*.16,crest[j].y*.75);
    fx.ribbon([crest[j],spill,toe[j+1]],.09,0xc9f7ea,.70*alpha,{taper:.85});
   }
   const breaker=crest[9];
   fx.stamp('water',breaker,1.65,1.43,0xbdf6ef,alpha,{angle:sign*.36,seed:sign*.6});
  }
 }else if(g.kind==='rainbow'){
  // The six outer quills unfurl in pairs. The seventh rises from the tail last.
  for(const sign of [-1,1]){
   const wrist=fx.anchor(sign<0?'wing_open_left2':'wing_open_right2')??{x:body.x+sign*1.4,z:body.z,y:body.y+.30};
   const dist=Math.hypot(wrist.x-body.x,wrist.z-body.z),dx=dist>.22?(wrist.x-body.x)/dist:sign,dz=dist>.22?(wrist.z-body.z)/dist:0;
   for(let k=0;k<3;k++){
    const open=ease((t-.085*k)/.54),reach=(.30+.70*open)*(1.1+k*.90);
    const tip=sidePoint(wrist,dx,dz,reach,sign*(k-1)*.38,wrist.y+.5+(2-k*.57)*open+.4*t);
    const spine=sidePoint(wrist,dx,dz,reach*.50,sign*(k-1)*.18,(wrist.y+tip.y)*.5);
    const tint=spectrum[3+sign*(k+1)];
    fx.trail('flame',[wrist,spine,tip],.75,tint,.70*alpha,{taper:.60,seed:k*.3});
    fx.ribbon([wrist,spine,tip],.20,tint,alpha,{taper:.70});
    fx.stamp('feather',tip,1.05+.5*open,1.65+.85*open,tint,alpha,{angle:-sign*(.26+k*.28)*open,seed:.25*k});
   }
  }
  const tail=fx.anchor('tail_feathers')??body,crown=ease((t-.32)/.49);
  fx.stamp('feather',{x:tail.x,z:tail.z,y:tail.y+.6+2.0*crown},1.5,1.9+1.3*crown,spectrum[3],(.30+.70*crown)*alpha);
 }else{
  // Sand runs upward through a four-sided hourglass. Its bright corners carry the eye
  // to the narrow waist while the two open faces leave Celebi visible in the middle.
  const span=1.70+.65*ease(t/.52),lo=.24,hi=Math.max(4.15,body.y+2.15),mid=(lo+hi)*.5;
  const point=(i,r,y)=>({x:body.x+Math.cos(i*Math.PI*.5+.36)*r,z:body.z+Math.sin(i*Math.PI*.5+.36)*r,y});
  for(let i=0;i<4;i++){
   const low=point(i,span,lo),high=point(i,span,hi),waist=point(i,.31,mid);
   fx.stroke(low,point(i+1,span,lo),.10,0x7997ac,alpha);
   fx.stroke(high,point(i+1,span,hi),.12,0xf3d38d,alpha);
   fx.ribbon([low,waist,high],.14,i%2?0xa2dec4:0xb8a8ee,alpha);
   if(i%2===0){
    fx.facet(low,point(i+1,span,lo),waist,0x489280,alpha*.22);
    fx.facet(high,point(i+1,span,hi),waist,0x8b74ad,alpha*.22);
   }
  }
  for(let i=0;i<5;i++){
   const u=(t+i/5)%1,offset=Math.abs(2*u-1);
   const grain=point(i,.16+.75*offset*offset,lo+.2+(hi-lo-.4)*u);
   fx.shard(grain,.115,.29,0xffda87,alpha,{yaw:i*.84});
   fx.stamp('echo',grain,.66,.88,0xffdb8a,alpha,{angle:(i-2)*.21,seed:i*.21});
  }
 }
}
export function createGuardianSigns(T,root,ground,model=null,camera=null,getPartner=null){
 const group=new T.Group();group.name='guardian-pattern-signs';root.add(group);
 const fx=createGuardianEffects(T,group,ground,camera,model);
 const posture=model?createGuardianPosture(model):null;
 const imprints=getPartner?createTimeImprints(T,group,ground,getPartner):null;
 let images=null;
 function update(g,reduced=false,bossHints=false){
  fx.begin(reduced,g?.elapsed??0,bossHints);group.visible=!!g;
  const split=g?.kind==='time'&&g.stage===1&&!guardianArt(g)&&g.phase==='warning';
  if(split&&!images)images=makeAfterimages(T,group,model);
  posture?.update(g,reduced);
  imprints?.update(g);
  images?.show(split?g.sites:null,ground+1.05);
  if(g?.phase==='transition')showTransition(g,fx);
  else if(g){
   painters[g.kind]?.(g,fx);
   if(fx.bossHints&&g.phase==='recovery'&&g.pose){
    const p=g.pose,left=guardianTimeLeft(g);
    fx.ring(p,3.05,.12,0x243e3d,.8,{y:.18});
    fx.ring(p,3.05,.18,g.bonus?0xffdd91:0xa4dcbb,.93,{y:.19,start:-Math.PI/2,end:-Math.PI/2+TAU*left});
   }
  }
  fx.finish();
 }
 return {update,dispose(){posture?.dispose();images?.dispose();imprints?.dispose();fx.dispose();group.removeFromParent();}};
}
