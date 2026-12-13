import * as T from '../../vendor/three.module.js';
import {JohtoModels} from './johto-models.mjs';
import {buildLegendWorld,LEGEND_WORLDS} from './legend-worlds.mjs';

const localAtlas=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
if(localAtlas)await startLegendAtlas();
else{document.querySelector('p').textContent='성도 전설의 공간은 준비 중입니다. Coming Soon';document.querySelector('canvas').hidden=true;}
async function startLegendAtlas(){
const canvas=document.querySelector('canvas'),nav=document.querySelector('nav'),label=document.querySelector('p');
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.outputColorSpace=T.SRGBColorSpace;
const camera=new T.PerspectiveCamera(45,1,.1,240);
const manifest=await fetch('./data/pokemon-manifest.json').then(response=>response.json());
const resources=new JohtoModels(T,manifest,new URL('../assets/cobblemon/',import.meta.url).href,{maxSpecies:2});
let world,model,revision=0,yaw=.1,pitch=.16,distance=19,time=0,last=0,drag=null;
const size={243:7.1,244:7.4,245:7.5,249:11.5,250:11.6,251:4.4};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
async function select(id){
 const token=++revision;
 document.body.removeAttribute('data-ready');const next=buildLegendWorld(id);
 model?.userData.release?.();model=null;world?.dispose();world=next;
 distance=id===251?13.2:15.8;yaw=.12;pitch=.19;
 document.querySelector('h1').textContent=world.spec.name+' · '+world.spec.place;label.textContent='모습을 불러오는 중…';
 for(const b of nav.children)b.setAttribute('aria-pressed',String(Number(b.value)===id));
 try{
  const [created,landscape]=await Promise.allSettled([resources.create(id,{scale:1,maxDimension:size[id]}),next.ready]);
  if(created.status==='rejected'||landscape.status==='rejected'){
   if(created.status==='fulfilled')created.value.userData.release?.();
   throw created.status==='rejected'?created.reason:landscape.reason;
  }
  const actor=created.value;
  if(token!==revision){actor.userData.release();return;}
  model=actor;world.scene.add(actor);
  const air=([249,250].includes(id)?actor.userData.animationNames?.find(n=>n.endsWith('.air_idle')):null)||'';
  actor.userData.update?.(0,{action:air});if(id===249)actor.userData.bones?.get('wings_open')?.scale.setScalar(1);
  const box=new T.Box3().setFromObject(actor),v=box.getSize(new T.Vector3());
  actor.scale.multiplyScalar(size[id]/Math.max(v.x,v.y,v.z,.001));
  actor.rotation.y=id===251?.38:id===250?-.42:id===249?.58:.77;actor.position.set(0,id===249?1.05:id===250?1.35:id===251?.9:.025,0);
  next.bindActors(actor);actor.userData.atlasAction=air;label.textContent=world.spec.detail;
  document.body.dataset.ready=String(id);
 }catch(error){if(token===revision)label.textContent='모델을 불러오지 못했습니다. 이름을 눌러 다시 시도해 주세요.';console.error(error);}
}
for(const [id,v] of Object.entries(LEGEND_WORLDS)){
 const b=document.createElement('button');b.type='button';b.value=id;b.textContent=v.name;b.onclick=()=>select(Number(id));nav.append(b);
}
canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);};
canvas.onpointermove=e=>{if(drag){yaw-=(e.clientX-drag[0])*.008;pitch=Math.max(.05,Math.min(.85,pitch+(e.clientY-drag[1])*.005));drag=[e.clientX,e.clientY];}};
canvas.onpointerup=canvas.onpointercancel=()=>{drag=null;};
canvas.addEventListener('wheel',e=>{e.preventDefault();distance=Math.max(9,Math.min(31,distance+Math.sign(e.deltaY)));},{passive:false});
canvas.onkeydown=e=>{if(!e.key.startsWith('Arrow'))return;e.preventDefault();if(e.key==='ArrowLeft')yaw-=.14;if(e.key==='ArrowRight')yaw+=.14;if(e.key==='ArrowUp')distance=Math.max(9,distance-1);if(e.key==='ArrowDown')distance=Math.min(31,distance+1);};
new ResizeObserver(()=>{const {clientWidth:w,clientHeight:h}=canvas;if(w&&h){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}}).observe(canvas);
function draw(now){
 const dt=Math.min(.05,(now-last)/1000);last=now;requestAnimationFrame(draw);if(!world)return;
 if(!reduced.matches){time+=dt;model?.userData.update?.(dt,{moving:false,action:model.userData.atlasAction});world.tick(time);}
 if(world.id===249)model?.userData.bones?.get('wings_open')?.scale.setScalar(1);
 const d=distance*Math.max(1,1.05/camera.aspect),y=world.id===249||world.id===250?3.7:2.3;
 camera.position.set(Math.sin(yaw)*d,y+d*Math.sin(pitch),Math.cos(yaw)*d);camera.lookAt(0,y,-.5);renderer.render(world.scene,camera);
}
requestAnimationFrame(draw);
const requested=Number(new URLSearchParams(location.search).get('id'));
select(Object.hasOwn(LEGEND_WORLDS,requested)?requested:243);

}
