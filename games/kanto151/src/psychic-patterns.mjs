// A cast owns an immutable floor snapshot. Only the encounter actor remembers
// the previous mark. No save fields, scene-wide timers or new texture requests.
const deck = {
  1: ['ray', 'pulse'],
  2: ['echo', 'mirage', 'ray'],
  3: ['eye', 'mirage', 'echo'],
  4: ['rest']
};
const moves = {
  ray:     [1.35, 1.25, '예지선 · 옆으로 이동', 'Foresight · sidestep'],
  pulse:   [1.45, 1.35, '파동 · 원 밖으로', 'Pulse · leave the circle'],
  echo:    [1.7, 1.5, '기억 폭발 · 두 원 밖으로', 'Echo · leave both circles'],
  mirage:  [1.85, 1.65, '잔상 · 점선 쪽으로', 'Mirage · move to the dashed line'],
  eye:     [2.4, 4, '고요의 눈 · 이중 원 안으로', 'Still eye · enter the double ring'],
  rest:    [1.8, 3.5, '약화 · 원 밖에서 포획', 'Weakened · catch outside the circle']
};
export function psychicPlan(actor, base, cycle) {
  const hp = actor.hp / actor.maxHp;
  const phase = actor.weakened || hp < .2 ? 4 : hp <= .4 ? 3 : hp <= .7 ? 2 : 1;
  // Reach checks are speculative. Advance only once an actual cast starts.
  const start = actor.mindPhase === phase ? actor.mindStart : cycle;
  const index = (cycle - start) % deck[phase].length;
  const kind = deck[phase][index];
  const [castTime, recovery, hint, hintEnglish] = moves[kind];
  const engine = {...base.engine, template:'ground-aoe', castTime, range:20,
    status:'none', statusChance:0, statChanges:[], knockback:0, recoilFraction:0,
    psychic:{kind,phase,start,cycle,recovery}};
  return {move:{...base,engine,feedback:{...base.feedback,tier:'signature'}},
    recovery,interval:castTime+recovery+.3,hint,hintEnglish};
}

const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const point = ({x,z}) => ({x,z});
const offset = (p,u,d) => ({x:p.x+u.x*d,z:p.z+u.z*d});
function clearPath(game, p, u, length) {
  let last=p;
  for(let i=1;i<=12;i++){
    const q=offset(p,u,length*i/12);
    if(game.canStandAt?.(q.x,q.z)===false || game.canStepTo?.(q.x,q.z,last)===false) return false;
    last=q;
  }
  return true;
}
function safeEye(game,p,forward) {
  // Prefer advancing towards the caster. If blocked, rotate in 45° increments.
  for(const step of [0,1,-1,2,-2,3,-3,4]){
    const angle=Math.atan2(-forward.z,-forward.x)+step*Math.PI/4;
    const u={x:Math.cos(angle),z:Math.sin(angle)};
    if(clearPath(game,p,u,4.8))return offset(p,u,4.8);
  }
  return p;
}
export function snapshot(game,actor,target,{kind,cycle}) {
  const a=point(actor.model.position),p=point(target.model.position);
  const d=dist(p,a),u=d>.001?{x:(p.x-a.x)/d,z:(p.z-a.z)/d}:{x:1,z:0};
  const side={x:-u.z,z:u.x};
  if(kind==='eye')return {kind,center:safeEye(game,p,u),inner:2.55,outer:11};
  if(kind==='ray'||kind==='mirage'){
    let sign=cycle%2?1:-1;
    for(const s of [sign,-sign]){
      if(!clearPath(game,p,side,3.4*s))continue;
      const lanes=[{at:0,live:true}];
      if(kind==='mirage')lanes.push({at:-s*3.4,live:true},{at:s*3.4,live:false});
      return {kind,a,u,side,lanes,width:1.58,length:d+6};
    }
    // A narrow corridor must never demand a blocked sidestep.
    return {kind:'eye',center:p,inner:2.55,outer:9,hold:true};
  }
  const radius=kind==='rest'?1.8:kind==='pulse'?3.1:2.6;
  const centers=[p];
  if(kind==='echo'){
    const memory=actor.mindMark;
    centers.push(memory && dist(memory,p)>2 && dist(memory,p)<9 ? point(memory) : offset(p,u,-4));
  }
  for(let i=0;i<12;i++){
    const dir={x:Math.cos(i*Math.PI/6),z:Math.sin(i*Math.PI/6)};
    if(clearPath(game,p,dir,radius+.7)&&centers.every(c=>dist(c,offset(p,dir,radius+.7))>radius+.35))
      return {kind,centers,radius};
  }
  return {kind:'eye',center:p,inner:2.55,outer:9,hold:true};
}
export function inDanger(zone,p) {
  if(zone.lanes){
    const x=p.x-zone.a.x,z=p.z-zone.a.z;
    const forward=x*zone.u.x+z*zone.u.z,across=x*zone.side.x+z*zone.side.z;
    return forward>=0 && forward<=zone.length &&
      zone.lanes.some(l=>l.live && Math.abs(across-l.at)<=zone.width);
  }
  if(zone.center){
    const r=dist(zone.center,p);
    return r>zone.inner && r<=zone.outer;
  }
  return zone.centers.some(c=>dist(c,p)<=zone.radius);
}

// Static boundaries are the hitboxes. Only the edge brightness changes with time.
// Dashes and paired circles remain readable without colour or motion.
function paint(game,T,zone) {
  const world=game.world;
  if(!world.effects)return {tick(){},dispose(){}};
  const root=new T.Group(),edges=[];
  root.name='psychic-warning';
  const red=0xff5263,white=0xffedba,safe=0x4fffe4;
  function mesh(geo,c,alpha,edge=false){
    const m=new T.Mesh(geo,new T.MeshBasicMaterial({color:c,transparent:true,
      opacity:alpha,side:T.DoubleSide,depthWrite:false,depthTest:true,toneMapped:false}));
    m.renderOrder=edge?8:7;
    root.add(m);
    if(edge)edges.push(m);
    return m;
  }
  // Project vertices onto sloped ground, keeping the XZ hitbox unchanged.
  function place(m,p,angle=0){
    const pos=m.geometry.attributes.position,cos=Math.cos(angle),sin=Math.sin(angle);
    for(let i=0;i<pos.count;i++){
      const x=p.x+cos*pos.getX(i)-sin*pos.getY(i);
      const z=p.z+sin*pos.getX(i)+cos*pos.getY(i);
      pos.setXYZ(i,x,world.height(x,z)+.12,z);
    }
    pos.needsUpdate=true;
  }
  const ring=(p,lo,hi,c,alpha,edge=false)=>place(mesh(new T.RingGeometry(lo,hi,64,edge?1:4),c,alpha,edge),p);
  if(zone.lanes){
    const {a,u,side,width,length}=zone;
    const rect=(x,z,w,h,c,opacity,edge)=>place(mesh(new T.PlaneGeometry(w,h,Math.max(1,Math.ceil(w/2)),1),c,opacity,edge),
      offset(offset(a,u,x),side,z),Math.atan2(u.z,u.x));
    for(const l of zone.lanes){
      if(l.live){
        rect(length/2,l.at,length,2*width,red,.29,false);
        for(const s of [-1,1])rect(length/2,l.at+s*(width-.07),length,.14,white,.93,true);
      }else{
        // Keep the direction marker at the validated escape point visible
        // behind a foreground wall. Other lane marks still respect occlusion.
        const escape=length-6;
        for(let k=.55;k<length;k+=1.45){
          rect(k,l.at,.86,.30,safe,1,true);
          if(Math.abs(k-escape)<2.25)edges.at(-1).material.depthTest=false;
        }
      }
    }
  }else if(zone.center){
    const {center,inner,outer}=zone;
    ring(center,inner,outer,red,.23);
    ring(center,outer-.14,outer,white,.95,true);
    ring(center,0,inner,safe,.24);
    ring(center,inner-.18,inner,safe,1,true);
    ring(center,inner-.5,inner-.38,white,1,true);
  }else for(const center of zone.centers){
    ring(center,0,zone.radius,red,.29);
    ring(center,zone.radius-.17,zone.radius,white,.94,true);
  }
  world.effects.add(root);
  return {
    tick(t){for(const m of edges)m.material.opacity=.65+.35*Math.min(1,t);},
    dispose(){
      root.removeFromParent();
      for(const m of root.children){m.geometry.dispose();m.material.dispose();}
    }
  };
}

function tell(game,actor,ko,en,seconds) {
  actor.tacticalTell=ko;
  actor.tacticalTellEnglish=en;
  actor.tacticalTellUntil=game.save.playTime+seconds;
}
export function beginPsychic(game,T,actor,target,move,canAct) {
  actor.mindCast?.cancel();
  const spec=move.engine.psychic,serial=actor.castSerial,epoch=game.regionEpoch;
  const zone=snapshot(game,actor,target,spec),duration=move.engine.castTime;
  const mark=paint(game,T,zone),started=game.save.playTime;
  actor.mindBreakUntil=0;
  actor.mindPhase=spec.phase;
  actor.mindStart=spec.start;
  actor.mindMark=point(target.model.position);
  const [,,ko,en]=moves[spec.kind];
  tell(game,actor,zone.hold?'이중 원 안에서 대기':ko,zone.hold?'Hold inside the double ring':en,duration);
  const valid=()=>actor.castSerial===serial && game.regionEpoch===epoch &&
    game.player===target && target.hp>0 && canAct(actor) && !actor.capturing &&
    (!actor.weakened||spec.phase===4) && game.wild.includes(actor);
  const projections=[];
  if(zone.kind==='mirage'){
    for(const lane of zone.lanes.slice(1)){
      const source=offset(zone.a,zone.side,lane.at);
      const spot=new T.Vector3(source.x,actor.model.position.y,source.z);
      const ghost=game.feedback?.afterimage?.(actor,spot,duration,{color:lane.live?0xff91aa:0x75ffef,opacity:.48});
      if(ghost)projections.push(ghost);
    }
  }
  const current=actor.mindCast={
    zone,
    cancel(){
      if(actor.mindCast!==current)return;
      actor.mindCast=null;
      actor.tacticalTellUntil=0;
      for(const ghost of projections)ghost.removeFromParent();
      mark.dispose();
    },
    tick(){
      if(!valid())return current.cancel();
      mark.tick((game.save.playTime-started)/duration);
    }
  };
  game.schedule(duration,()=>{
    if(actor.mindCast!==current)return;
    current.cancel();
    if(!valid())return;
    const hit=inDanger(zone,target.model.position);
    const v=p=>new T.Vector3(p.x,game.world.height(p.x,p.z)+.2,p.z);
    if(zone.lanes){
      for(const l of zone.lanes.filter(l=>l.live)){
        const start=offset(zone.a,zone.side,l.at);
        game.world.beam?.(v(start),v(offset(start,zone.u,zone.length)),0xf1b4ff,.36,.32);
      }
    }else if(zone.center){
      game.world.ring(v(zone.center),0x8fffea,zone.inner,.35);
    }else for(const c of zone.centers)game.world.burst(v(c),0xe593ff,12);
    game.audio?.combat?.('travel','psychic','signature',0);
    if(hit)game.hit(actor,target,move,1,{knockbackScale:0});
    if(spec.kind==='eye'){
      actor.mindBreakUntil=game.save.playTime+spec.recovery;
      tell(game,actor,'집중이 풀렸다 · 지금 공격','Focus broken · strike now',spec.recovery);
    }
  });
}
export function weakenPsychic(game,actor) {
  if(!actor.boss||actor.id!==150||actor.mindExhausted||actor.hp>=actor.maxHp*.2)return;
  actor.weakened=true;
  actor.mindExhausted=true;
  actor.mindBreakUntil=0;
  actor.mindCast?.cancel();
  actor.castSerial=(actor.castSerial||0)+1;
  actor.actionTime=5;
  actor.attackTimer=5;
  tell(game,actor,'방어막 해제 · 볼을 던지세요','Barrier down · throw a ball',5);
}
