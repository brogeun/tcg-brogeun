// The same horizontal snapshot drives the floor warning and the impact. No
// elevation, target tracking, or second body-radius expansion at impact.
const point = ({x,z})=>({x,z});
export function warningZone(actor,target,move,targetRadius=.48){
  const {template,range,radius}=move.engine;
  const start=point(actor.model.position),end=point(target.model.position);
  const dx=end.x-start.x,dz=end.z-start.z,length=Math.hypot(dx,dz);
  const direction=length>1e-6 ? {x:dx/length,z:dz/length} : {x:0,z:1};
  if(template==='beam')return {kind:1,origin:start,direction,length,radius:2+targetRadius};
  if(template==='cone')return {kind:2,origin:start,direction,length:range,radius:range,cosine:.55};
  return {kind:0,origin:template==='radial-aoe'?start:end,direction,length:0,radius};
}
export function warningHits(zone,p){
  const {origin,direction,length,radius}=zone;
  const x=p.x-origin.x,z=p.z-origin.z,along=x*direction.x+z*direction.z;
  if(zone.kind===1){
    const d=Math.max(0,Math.min(length,along));
    return Math.hypot(x-d*direction.x,z-d*direction.z)<radius;
  }
  const r=Math.hypot(x,z);
  return r<radius&&(zone.kind!==2||along>r*zone.cosine);
}

// One flat draw call, restricted to the attack's bounds. Its stationary
// light/dark border and inner hatching work on both snow and lava in grayscale.
const vertexShader=`
  varying vec2 floorPoint;
  void main(){
    floorPoint=position.xz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const fragmentShader=`
  varying vec2 floorPoint;
  uniform vec2 origin,heading;
  uniform float kind,reach,radius,cosHalf,sinHalf,progress;
  void main(){
    if(dot(floorPoint,floorPoint)>169.)discard;
    vec2 delta=floorPoint-origin;
    float along=dot(delta,heading);
    float margin=radius-length(delta);
    if(kind==1.){
      margin=radius-length(delta-heading*clamp(along,0.,reach));
    }else if(kind==2.){
      float side=abs(delta.x*heading.y-delta.y*heading.x);
      margin=min(margin,along*sinHalf-side*cosHalf);
    }
    if(margin<=0.)discard;
    float hatch=step(.77,fract((floorPoint.x+floorPoint.y)*.78));
    vec4 ink=vec4(1.,.042,.064,.28+.12*progress+.13*hatch);
    if(margin<.42)ink=vec4(.045,.01,.026,.91);
    if(margin<.28)ink=vec4(1.,.965,.62,.99);
    if(margin<.085)ink=vec4(.08,.018,.022,.97);
    gl_FragColor=ink;
    #include <colorspace_fragment>
  }`;
function showWarning(world,T,z){
  const cos=z.cosine??0;
  const uniforms={
    origin:{value:new T.Vector2(z.origin.x,z.origin.z)},
    heading:{value:new T.Vector2(z.direction.x,z.direction.z)},
    kind:{value:z.kind},reach:{value:z.length},radius:{value:z.radius},
    cosHalf:{value:cos},sinHalf:{value:Math.sqrt(1-cos*cos)},progress:{value:0}
  };
  const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,
    transparent:true,depthWrite:false,toneMapped:false,side:T.FrontSide});
  const dx=z.kind===1?z.direction.x*z.length:0,dz=z.kind===1?z.direction.z*z.length:0;
  const geometry=new T.PlaneGeometry(2*z.radius+Math.abs(dx),2*z.radius+Math.abs(dz));
  geometry.rotateX(-Math.PI/2).translate(z.origin.x+dx/2,.105,z.origin.z+dz/2);
  const mesh=new T.Mesh(geometry,mat);
  mesh.name='arena-attack-warning';
  mesh.renderOrder=8;
  world.effects.add(mesh);
  return {
    progress(t){uniforms.progress.value=Math.min(1,Math.max(0,t));},
    dispose(){mesh.removeFromParent();geometry.dispose();mat.dispose();}
  };
}
function impact(game,T,move,z){
  const {origin:o,direction:d,length}=z;
  const color={ice:0x8cdfff,electric:0xffda55,fire:0xff733a,psychic:0xe8a6ff}[move.type];
  const start=new T.Vector3(o.x,.32,o.z);
  if(z.kind===1){
    const end=new T.Vector3(o.x+length*d.x,.32,o.z+length*d.z);
    game.world.beam?.(start,end,color,.34,.23);
    game.world.burst?.(end,color,8);
  }else if(z.kind===2){
    const angle=Math.atan2(d.z,d.x),half=Math.acos(z.cosine);
    for(let i=-2;i<=2;i++){
      const a=angle+i*half/2;
      game.world.beam?.(start,new T.Vector3(o.x+length*Math.cos(a),.25,o.z+length*Math.sin(a)),color,.19,.23);
    }
  }else{
    game.world.burst?.(start,color,16);
  }
  game.audio?.combat?.('travel',move.type,'signature',0);
}
export function beginArenaWarning(game,T,actor,target,move,canAct,targetRadius){
  actor.arenaCast?.cancel();
  const arena=game.world.bossArena,serial=actor.castSerial,epoch=game.regionEpoch;
  const zone=warningZone(actor,target,move,targetRadius),duration=move.engine.castTime;
  const mark=showWarning(game.world,T,zone),started=game.save.playTime;
  const valid=()=>game.world.bossArena===arena&&game.regionEpoch===epoch&&
    actor.castSerial===serial&&canAct(actor)&&!actor.capturing&&game.wild.includes(actor)&&
    game.player===target&&target.hp>0;
  const current=actor.arenaCast={
    zone,
    cancel(){
      if(actor.arenaCast!==current)return;
      actor.arenaCast=null;
      if(actor.castSerial===serial)actor.tacticalTellUntil=0;
      mark.dispose();
    },
    tick(){
      if(!valid())return current.cancel();
      mark.progress((game.save.playTime-started)/duration);
    }
  };
  game.audio?.combat?.('launch',move.type,'signature',0);
  game.schedule(duration,()=>{
    if(actor.arenaCast!==current)return;
    current.cancel();
    if(!valid())return;
    impact(game,T,move,zone);
    if(warningHits(zone,target.model.position))game.hit(actor,target,move);
  });
}
