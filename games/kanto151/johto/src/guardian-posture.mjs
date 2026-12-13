// The native animator rewrites bone TRS every frame. A pivot layer above each participating
// bone permits a second, removable rotation without touching its native channels or actors.
const DEG=Math.PI/180;
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const kinds={243:'thunder',244:'ember',245:'spring',249:'abyss',250:'rainbow',251:'time'};
const quadruped=['body','head','leg_fl','leg_fr','leg_bl','leg_br','tail'];
const flyer=['torso','neck','neck2','head','jaw','tail','wing_folded_left','wing_folded_right'];
const rig={
 thunder:quadruped,ember:quadruped,spring:quadruped,
 abyss:[...flyer,'wing_left','wing_right','hand_left','hand_right','fingers_left','fingers_right'],
 rainbow:[...flyer,'wing_open_left','wing_open_right','wing_open_left2','wing_open_right2','tail_feathers'],
 time:['body','head','arm_l','arm_r','leg_fl','leg_fr','wing_l','wing_r','antenna_l','antenna_r']
};
function restoreIndex(parent,node,index){
 const siblings=parent.children,actual=siblings.indexOf(node);
 if(actual>=0 && actual!==index){siblings.splice(actual,1);siblings.splice(index,0,node);}
}
function layerFor(bone){
 const parent=bone.parent,slot=parent.children.indexOf(bone);
 const pivot=new bone.constructor();pivot.name='guardian-posture:'+bone.name;
 parent.add(pivot);pivot.add(bone);restoreIndex(parent,pivot,slot);
 let lastX=0,lastY=0,lastZ=0,releaseX=0,releaseY=0,releaseZ=0;
 function rotate(x,y,z,scale){
   lastX=x;lastY=y;lastZ=z;
   pivot.rotation.set(x*scale,y*scale,z*scale,'ZYX');
   // T(p) R T(-p) preserves the freshly animated native joint position.
   pivot.position.copy(bone.position).applyQuaternion(pivot.quaternion).multiplyScalar(-1).add(bone.position);
 }
 return {rotate,
  capture(){releaseX=lastX;releaseY=lastY;releaseZ=lastZ;},
  blend(x,y,z,progress,scale){
   const from=1-progress;
   rotate(releaseX*from+x*progress,releaseY*from+y*progress,releaseZ*from+z*progress,scale);
  },
  relax(weight,scale){rotate(releaseX*weight,releaseY*weight,releaseZ*weight,scale);},
  reset(){lastX=lastY=lastZ=0;pivot.rotation.set(0,0,0);pivot.position.set(0,0,0);},
  remove(){
   if(bone.parent===pivot){const index=parent.children.indexOf(pivot);parent.add(bone);restoreIndex(parent,bone,index);}
   pivot.removeFromParent();
  }};
}
function thunderShape(set,id,w,r,f,side,kick,trail){
 const pounce=id===98;
 set('body',w*(pounce?-9:-5)+r*(pounce?12:5)+f*3+kick*(pounce?6:-4),0,w*side*2-r*side*3);
 set('head',w*(pounce?-8:11)+r*(pounce?8:-14)+f*3-6*trail,w*side*5,0);
 set('leg_fl',-w*(pounce?18:10)+r*(pounce?28:11)+trail*(pounce?12:-4),0,-w*6);
 set('leg_fr',-w*(pounce?11:15)+r*(pounce?20:12)+trail*(pounce?7:-4),0,w*6);
 set('leg_bl',w*17-r*(pounce?27:10)-kick*10,0,0);set('leg_br',w*11-r*(pounce?21:9)-kick*9,0,0);
 set('tail',-w*(pounce?5:15)+r*12,side*(w*24-r*18+trail*20),0);
}
function emberShape(set,id,w,r,f,side,kick,trail){
 const stomp=id===52,breath=id===53;
 if(id===126){
  // Rear legs brace the weight, the forepaws lift unevenly, then both plant on ignition.
  set('body',-15*w+19*r-5*f+11*kick,0,3*w-3*r);
  set('head',-14*w+20*r-9*f+7*trail,2*w-3*r,0);
  set('leg_fl',39*w-23*r-14*kick,0,-8*w+3*r);
  set('leg_fr',25*w-27*r-11*kick,0,7*w-3*r);
  set('leg_bl',-19*w+16*r,0,-4*w);set('leg_br',-16*w+14*r,0,3*w);
  set('tail',23*w-13*r+13*trail,-12*w+9*r,3*r);
  return;
 }
 set('body',(stomp?9:-6)*w+(stomp?-12:8)*r-3*f+(stomp?-7:6)*kick,0,stomp?-4*w:0);
 set('head',(breath?15:10)*w+(breath?-15:-9)*r-3*f-9*trail,0,stomp?-4*w:0);
 set('leg_fl',(stomp?32:10)*w-18*r-kick*(stomp?13:7),0,stomp?-8*w:-4*w);
 set('leg_fr',(stomp?9:11)*w-13*r-7*kick,0,5*w);
 set('leg_bl',-12*w+10*r,0,0);set('leg_br',-11*w+12*r,0,0);
 set('tail',w*18-r*9+9*trail,w*9-r*4,0);
}
function springShape(set,id,w,r,f,side,kick,trail){
 const ice=id===58,storm=id===59;
 set('body',6*w-6*r,ice?5*w-7*r:0,(storm?5*w-4*r:2*w)+kick*(ice?2:5));
 set('head',(ice?-9:10)*w+(ice?12:-8)*r+f*3+kick*(ice?7:-6),ice?9*w-8*r:-7*w+6*r,0);
 set('leg_fl',(storm?20:13)*w-5*r,0,-5*w);
 set('leg_fr',(storm?-7:3)*w+12*r,0,4*w);
 set('leg_bl',-7*w+8*r,0,0);set('leg_br',2*w-6*r,0,0);
 set('tail',w*9-r*5,15*w-21*r-18*trail,5*r+7*trail);
}
function abyssShape(set,id,w,r,f,side,kick,trail){
 const dash=id===211,blast=id===177||id===59;
 set('torso',(dash?-5:4)*w+(dash?12:-7)*r+4*f+kick*(dash?5:-4),0,dash?5*r:0);
 set('neck',6*w-9*r,0,0);set('neck2',w*(blast?5:2)-6*r,0,0);
 set('head',(blast?11:4)*w-8*r-3*trail,0,0);set('jaw',w-(blast?24:11)*r-4*f-8*kick,0,0);
 for(const [suffix,sgn] of [['left',1],['right',-1]]){
  const lift=(dash?16:13)*w-(dash?26:18)*r-9*kick;
  const sweep=-(dash?20:9)*w+(dash?30:11)*r;
  set('wing_'+suffix,-3*w,sgn*sweep,sgn*lift);
  set('wing_folded_'+suffix,-2*w,sgn*sweep*.55,sgn*lift*.68);
  set('hand_'+suffix,5*w-9*r-7*trail,sgn*(7*w-10*r+7*trail),0);
  set('fingers_'+suffix,0,sgn*(11*w-5*r-8*trail),0);
 }
 set('tail',-7*w+6*r,3*w-4*r,0);
}
function rainbowShape(set,id,w,r,f,side,kick,trail){
 const dive=id===19||id===143,slash=id===211;
 set('torso',(dive?9:3)*w+(dive?-13:-6)*r+5*f-5*kick,0,slash?10*r+4*kick:0);
 set('neck',5*w-7*r,0,0);set('neck2',3*w-5*r,0,0);
 set('head',(dive?-3:9)*w-(dive?3:11)*r,slash?5*r:0,0);
 set('jaw',-2*w-(dive?6:19)*r-3*f,0,0);
 for(const [suffix,sgn] of [['left',1],['right',-1]]){
  const sweep=-14*w+(dive?29:-10)*r;
  const bank=slash?(sgn===1?8:-5)*r:0;
  const wing=(dive?16:18)*w+(dive?-21:-24)*r+bank-8*kick;
  set('wing_open_'+suffix,-3*w,sgn*sweep,sgn*wing);
  set('wing_open_'+suffix+'2',2*w,sgn*(6*w+(dive?10:-7)*r),sgn*(5*w-5*r+12*trail));
  set('wing_folded_'+suffix,-2*w,sgn*sweep*.64,sgn*wing*.7);
 }
 set('tail',-7*w+8*r,0,0);set('tail_feathers',-4*w+6*r+8*trail,0,slash?4*trail:0);
}
function timeShape(set,id,w,r,f,side,kick,trail){
 const heal=id===105,slice=id===345,drain=id===202,charge=heal?42:32;
 set('body',-6*w+9*r+3*f,slice?14*side*(w-r):0,slice?7*side*r:0);
 set('head',w*(heal?-9:8)-r*(heal?-4:8),w*side*6-r*side*4,0);
 for(const [suffix,sgn] of [['l',-1],['r',1]]){
  const primary=slice && sgn===side;
  const wrist=kick*(slice?(primary?18:3):12);
  set('arm_'+suffix,(heal?22:13)*w-(primary?46:31)*r-8*f-wrist,sgn*(heal?-12*w:5*w),sgn*(-charge*w+(drain?-14:heal?-16:25)*r+wrist));
  set('wing_'+suffix,3*w-4*r,sgn*(w*13-r*17),sgn*(9*w-13*r));
 }
 set('antenna_l',-8*w+11*r+8*trail,0,-7*w+5*r);
 set('antenna_r',-8*w+11*r+8*trail,0,7*w-5*r);
 set('leg_fl',10*w-6*r,0,-3*w);set('leg_fr',7*w-7*r,0,3*w);
}
const shapes={thunder:thunderShape,ember:emberShape,spring:springShape,abyss:abyssShape,rainbow:rainbowShape,time:timeShape};

const wingFoldAt=.30;
export function foldedAfterCrash(g){
 return g?.phase==='recovery' && g.kind==='rainbow' && g.rainbow?.outcome==='grounded' &&
   g.elapsed>=wingFoldAt && g.elapsed<(g.spec?.recover??2.9)+1.10;
}
function crashShape(set,g,reduced){
 const time=g.elapsed,side=g.cycle%2?1:-1;
 const strength=1-smooth((time-((g.spec?.recover??2.9)+.50))/1.0);
 const compression=reduced?0:stroke(time,.48);
 const wingDrag=g.rainbow.landing==='heat'?.45:1;
 const bank=side*wingDrag*(12+13*compression)*strength;
 set('torso',(15+9*compression)*strength,0,bank);
 set('neck',12*strength,0,-bank*.30);set('neck2',5*strength,0,0);
 set('head',(7-4*compression)*strength,0,-bank*.45);set('jaw',-9*strength,0,0);
 set('tail',-14*strength,0,-bank*.44);set('tail_feathers',-8*strength,0,bank*.5);
 for(const [name,sign] of [['left',1],['right',-1]]){
  const down=(sign===side?28:16)*strength;
  set('wing_open_'+name,8*strength,sign*30*strength,-sign*down);
  set('wing_open_'+name+'2',-5*strength,sign*16*strength,-sign*down*.65);
  set('wing_folded_'+name,7*strength,sign*8*strength,-sign*down*.60);
 }
}

// Durations are in seconds. A forepaw planting and a wing braking have different
// mechanical timing, even when two moves have the same damage-window length.
const flick={snap:.085,lag:.047,settle:.38};
const bound={snap:.12,lag:.075,settle:.50};
const sweep={snap:.19,lag:.105,settle:.70};
const weight={snap:.23,lag:.13,settle:.82};
const techniques={
 thunder:{85:flick,87:flick,98:bound},ember:{52:weight,53:sweep,126:weight},
 spring:{57:sweep,58:flick,59:sweep},abyss:{57:weight,59:sweep,177:bound,211:bound},
 rainbow:{19:bound,126:sweep,143:bound,211:sweep,221:flick,257:weight},
 time:{105:sweep,202:sweep,246:bound,248:flick,345:flick}
};
function stroke(time,length){
 if(time<=0 || time>=length)return 0;
 const t=time/length;
 return t<.29?smooth(t/.29):1-smooth((t-.29)/.71);
}
function recoil(time,snap){
 return stroke(time,snap*1.85)-.32*stroke(time-snap*1.20,snap*2.25);
}
function impact(g,id,time,snap){
 // Echoes originate from their existing combat clocks, including cancelled second hits.
 const strike=at=>recoil(time-at,snap);
 if(g.kind==='time' && id===248)return strike(.95)+strike(2.15);
 if(g.kind==='time' && id===202)return g.openingArt?.broken?0:strike(g.active*.55);
 if(g.kind==='time' && id===246)return strike(0)+.80*strike(.55)+.70*strike(1.10);
 if(g.kind==='ember' && id===126 && !g.beast?.vented)return strike(0)+strike(2.25);
 if(g.kind==='thunder' && id===87 && g.beast?.echo)return strike(0)+.82*strike(.78);
 return strike(0);
}

export function createGuardianPosture(model){
 const kind=kinds[model?.userData?.id],bones=model?.userData?.bones;
 const layers=new Map();
 if(kind&&bones?.get)for(const name of rig[kind]){
  const bone=bones.get(name);
  if(bone?.parent)layers.set(name,layerFor(bone));
 }
 let applied=false,disposed=false,recovering=false,moveId=0,scale=DEG;
 let lastPhase='',lastElapsed=0,blendDuration=0,blendWeight=1;
 const set=(name,x,y,z)=>{
   const layer=layers.get(name);
   if(blendWeight<1)layer?.blend(x,y,z,blendWeight,scale);
   else layer?.rotate(x,y,z,scale);
 };
 function reset(){if(applied){for(const l of layers.values())l.reset();applied=false;}}
 return {update(g,reduced=false){
   if(disposed || !layers.size)return;
   if(g?.kind!==kind || !['warning','active','recovery'].includes(g.phase) || g.concealed){reset();recovering=false;lastPhase='';blendDuration=0;return;}
   const incoming=g.castMoveId||moveId;
   const changedMove=incoming!==moveId;
   const newPhase=g.phase!==lastPhase || g.elapsed+.001<lastElapsed;
   if(newPhase || changedMove){
    blendDuration=0;
    // Aerial combos and Future Sight can begin another cast without going through idle.
    if(applied && g.phase!=='recovery' && (changedMove || g.phase==='warning')){
     for(const layer of layers.values())layer.capture();
     blendDuration=Math.min(.22,(g.phase==='warning'?g.warn:g.active)*.25);
    }
   }
   lastPhase=g.phase;lastElapsed=g.elapsed;moveId=incoming;
   scale=DEG*(reduced?.50:1);
   const {snap,lag,settle}=techniques[kind][moveId]||sweep;
   if(g.phase==='recovery'){
    const grounded=kind==='rainbow' && g.rainbow?.outcome==='grounded';
    if(!applied && !grounded)return;
    // A counter can interrupt a lifted paw or a channel before it fires.
    if(!recovering){for(const layer of layers.values())layer.capture();recovering=true;}
    if(grounded){
     blendWeight=smooth(g.elapsed/.14);
     crashShape(set,g,reduced);applied=true;
     return;
    }
    const remaining=1-smooth(g.elapsed/settle);
    if(remaining<=0){reset();return;}
    for(const layer of layers.values())layer.relax(remaining,scale);
    return;
   }
   recovering=false;
   blendWeight=blendDuration>0?smooth(g.elapsed/blendDuration):1;
   let wind=0,release=0,follow=0,kick=0,trail=0;
   if(g.phase==='warning'){
    const t=g.elapsed/Math.max(.05,g.warn);
    wind=.42*smooth(t/.36)+.35*smooth((t-.17)/.54)+.23*smooth((t-.62)/.38);
    // Weight transfers through the main support first. The outermost parts catch up.
    kick=-stroke(t-.10,.78);trail=-stroke(t-.18,.79);
   }
   if(g.phase==='active'){
    const t=g.elapsed/Math.max(.05,g.active),drive=smooth(g.elapsed/snap);
    wind=1-drive;release=drive*(1-.61*smooth((t-.28)/.72));follow=drive*smooth((t-.34)/.66);
    kick=impact(g,moveId,g.elapsed,snap);trail=impact(g,moveId,g.elapsed-lag,snap);
   }
   if(wind+release+follow<.00001 && blendWeight===1){reset();return;}
   shapes[kind](set,moveId,wind,release,follow,g.cycle%2?-1:1,reduced?0:kick,reduced?0:trail);
   applied=true;
  },
  dispose(){
   if(disposed)return;
   reset();for(const layer of layers.values())layer.remove();layers.clear();disposed=true;
  }};
}
