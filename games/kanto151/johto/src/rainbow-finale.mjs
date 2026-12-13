const TAU = Math.PI * 2;
const fireRadius = 2.0;
const reach = 2.65;
const diveWidth = 1.45;
const heatWidth = .63;
const colors = {fire:0xf97945, gold:0xffcf75, tip:0xfff4c5, wing:0xb99ae8, ash:0x766679};
const featherColors = [0xfc7764,0xffab5c,0xffdb71,0xa7d586,0x81ced1,0x8eace4,0xba94d6];
const moveIds = {sacred:221,dive:143,heat:257};

const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const clamp = x => Math.max(0,Math.min(1,x));
const flat = p => ({x:p.x,z:p.z});
const mix = (a,b,t) => a+(b-a)*t;
function glide(a,b,t) {
  const u=clamp(t), s=u*u*(3-2*u);
  return {x:mix(a.x,b.x,s),y:mix(a.y,b.y,s),z:mix(a.z,b.z,s)};
}
function pointOn(p,v,d) {return {x:p.x+v.x*d,z:p.z+v.z*d};}
function unit(a,b,fallback={x:1,z:0}) {
  const d=dist(a,b);
  return d>.001 ? {x:(b.x-a.x)/d,z:(b.z-a.z)/d} : fallback;
}
function inArena(g,p,fraction) {
  const d=dist(p,g.center);
  return pointOn(g.center,unit(g.center,p),Math.min(d,g.radius*fraction));
}
function segmentDistance(p,a,b) {
  const dx=b.x-a.x,dz=b.z-a.z;
  const t=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1));
  return Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t);
}

function start(g,beat,phase,duration) {
  const f=g.rainbow;
  f.beat=beat;f.hit=false;g.elapsed=0;g.phase=phase;
  g.castMoveId=moveIds[beat]??null;
  if(phase==='warning')g.warn=duration;
  if(phase==='active')g.active=duration;
}
function begin(g,hero,foe) {
  g.baseY??=foe.y;g.concealed=false;g.bonus='';g.pose={...foe};g.strikeMoveId=null;
  const angle=(g.cycle||1)*1.25;
  const radial=unit(g.center,hero,{x:Math.cos(angle),z:Math.sin(angle)});
  const tangent={x:-radial.z,z:radial.x};
  const nest=inArena(g,hero,.32);
  const spread=Math.min(2.8,g.radius*.23);
  const drops=[pointOn(nest,tangent,-spread),pointOn(nest,tangent,spread)];
  const cinders=Math.min(2,g.rainbowHeat||0);
  if(cinders>0)drops.push(pointOn(nest,radial,-spread*1.28));
  if(cinders>1)drops.push(pointOn(nest,radial,spread*1.28));
  const embers=drops.map(p=>({...inArena(g,p,.76),alive:false,brokenBy:''}));
  const perch={...pointOn(g.center,radial,-g.radius*.68),y:g.baseY+1.8};
  g.rainbow={origin:{...foe},start:perch,end:null,locked:false,embers,hot:0,age:0,
    direct:0,rammed:0,lockAt:0,hit:false,outcome:'',beat:'',wave:0};
  start(g,'sacred','warning',2.15);
}
function diveEnd(g,hero) {
  const f=g.rainbow,dir=unit(f.start,hero,unit(f.start,g.center));
  const dx=f.start.x-g.center.x,dz=f.start.z-g.center.z;
  const dot=dx*dir.x+dz*dir.z;
  const length=-dot+Math.sqrt(Math.max(0,dot*dot+(.91*g.radius)**2-dx*dx-dz*dz));
  return {...pointOn(f.start,dir,length),y:g.baseY+.3};
}
function aim(g,hero) {
  const f=g.rainbow; f.end=diveEnd(g,hero);
  g.facingYaw=Math.atan2(f.end.x-f.start.x,f.end.z-f.start.z);
}
function startDive(g,hero) {
  const f=g.rainbow;
  for(const ember of f.embers)ember.alive=true;
  f.lockAt=Math.max(3.2,Math.min(...f.embers.map(p=>dist(hero,p)))/4.6+1.5);
  f.lastHero=flat(hero);
  aim(g,hero);
  start(g,'dive','warning',f.lockAt+1.3);
}
const remaining = f => f.embers.filter(e=>e.alive).length;
function land(g,broken) {
  const f=g.rainbow;
  g.rainbowHeat=broken ? 0 : Math.min(2,remaining(f));
  if(broken)g.bonus='불새 추락';
  f.outcome=broken?'grounded':'kindled';
  f.landing=f.beat;
  f.landDir=unit(f.start,f.end||g.pose);
  g.pose={...g.pose,y:g.baseY-g.air};
  start(g,'land','recovery');
}
function extinguish(f,ember,how) {
  ember.alive=false;ember.brokenBy=how;ember.snuffedAt=f.age;
  if(how==='dive')f.rammed++;
  else f.direct++;
}
function attackable(g,move) {
  const f=g.rainbow;
  return f && ((f.beat==='dive' && (g.phase==='warning'||g.phase==='active')) ||
         (f.beat==='heat' && g.phase==='warning')) &&
         move?.engine?.power>0 && !['buff','shield','heal','debuff'].includes(move.engine.template);
}
function targetPoint(g,hero,move) {
  if(!attackable(g,move) || !hero)return null;
  let best=null,nearest=reach;
  for(const ember of g.rainbow.embers){
    if(!ember.alive)continue;
    const d=dist(hero,ember);
    if(d<=nearest){best=ember;nearest=d;}
  }
  return best;
}
function strikeTarget(g,hero,move,foe,originalTarget) {
  if(!hero||!attackable(g,move))return false;
  const f=g.rainbow;
  const ember=originalTarget===undefined ? targetPoint(g,hero,move) : originalTarget;
  if(!ember || !f.embers.includes(ember)||!ember.alive||dist(hero,ember)>reach)return false;
  extinguish(f,ember,'attack');
  // The bird must finish a committed dive. An extinguished heat cast can be interrupted immediately.
  if(f.beat==='heat' && !remaining(f))land(g,true);
  return true;
}
function markHit(g,id,contact) {
  if(!contact||g.rainbow.hit)return false;
  g.rainbow.hit=true;g.strikeMoveId=id;
  return true;
}
function step(g,dt,hero) {
  if(g.phase!=='warning'&&g.phase!=='active')return false;
  const f=g.rainbow;const prev=g.elapsed;g.elapsed+=dt;f.age=(f.age??0)+dt;
  if(f.beat==='sacred'){
    if(g.phase==='warning'){
      g.pose=glide(f.origin,f.start,g.elapsed/g.warn);
      if(g.elapsed>=g.warn){g.pose={...f.start};start(g,'sacred','active',.57);}
      return false;
    }
    const hit=markHit(g,221,f.embers.some(e=>dist(hero,e)<=fireRadius));
    if(g.elapsed>=g.active)startDive(g,hero);
    return hit;
  }
  if(f.beat==='dive'){
    if(g.phase==='warning'){
      if(!f.locked){
        const t=clamp((f.lockAt-prev)/dt);
        aim(g,{x:mix(f.lastHero.x,hero.x,t),z:mix(f.lastHero.z,hero.z,t)});
        f.locked=g.elapsed>=f.lockAt;
      }
      f.lastHero=flat(hero);
      if(g.elapsed>=g.warn)start(g,'dive','active',.96);
      return false;
    }
    const previous=g.pose;
    g.pose=glide(f.start,f.end,g.elapsed/g.active);
    const hit=markHit(g,143,segmentDistance(hero,previous,g.pose)<=diveWidth);
    for(const e of f.embers){
      if(!e.alive||segmentDistance(e,previous,g.pose)>diveWidth+.16)continue;
      extinguish(f,e,'dive');
      if(!remaining(f)){
        g.pose={...e,y:g.pose.y};
        land(g,true);
        return hit;
      }
    }
    if(g.elapsed>=g.active){
      if(!remaining(f))land(g,true);
      else {f.hot=remaining(f);f.wave=.35;start(g,'heat','warning',1.55);}
    }
    return hit;
  }
  if(f.beat==='heat'){
    if(g.phase==='warning'){
      if(g.elapsed>=g.warn)start(g,'heat','active',2.1);
      return false;
    }
    const previous=f.wave;
    f.wave=mix(.35,heatReach(f),clamp(g.elapsed/g.active));
    const hit=markHit(g,257,f.embers.some(e=>{
      const d=dist(hero,e);
      return e.alive && d>=previous-heatWidth && d<=f.wave+heatWidth;
    }));
    if(g.elapsed>=g.active)land(g,false);
    return hit;
  }
  return false;
}
function heatReach(f) {return 3.5+remaining(f)*.8;}
function cue(g) {
  const f=g.rainbow,n=remaining(f);
  if(f.beat==='sacred')return g.phase==='active'?'성스러운불꽃 · 낙하지점에 불씨가 남습니다':
    (g.rainbowHeat?'남은 불씨로 화력이 커집니다 · ':'')+'성스러운불꽃 · 불기둥 사이로!';
  if(f.beat==='dive'){
    if(g.phase==='active')return '불새 돌진! · 날개가 스친 불씨도 깨집니다';
    if(f.locked)return '불새 경로 고정 · 옆으로 빠지세요!';
    if(!n)return '불씨 진화 · 돌진이 끝나면 칠색조 추락!';
    return '불새 조준 · 불씨 곁에서 공격하거나 돌진을 유도 ('+n+'개)';
  }
  if(f.beat==='heat')return g.phase==='warning'?'열풍 준비 · 불씨를 깨면 파동이 줄어듭니다':'열풍 · 살아 있는 불씨에서 고리가 퍼집니다!';
  return f.outcome==='grounded'?'불새 추락 · 내려앉은 칠색조에게 반격!':'잔불 '+n+'개 · 다음 성스러운불꽃이 강해집니다';
}

function drawEmber(g,e,paint) {
  const f=g.rainbow,{block,rim,reduced}=paint;
  const bud=f.beat==='sacred';
  if(!bud&&!e.alive){
    for(const s of [-1,1])block(e.x+s*.32,e.z,.28,.65,.26,.26,colors.ash,s*.45);
    return;
  }
  const after=bud&&g.phase==='active';
  rim(e,bud?fireRadius:.84,bud?20:12,after?colors.tip:colors.gold);
  const height=after?2.3:bud?.24:1.06;
  const lift=reduced?0:Math.sin(g.elapsed*5+e.x)*.11;
  for(const side of [-1,0,1]) {
    const h=height*(side?.66:1);
    block(e.x+side*.34,e.z,.27+h*.5,.48,h,.46,side?colors.fire:colors.gold,.5,-side*.34);
  }
  if(!bud)block(e.x,e.z,1.5+lift,.29,.29,.29,colors.tip,.79,.77);
  if(bud&&!after){
    const u=clamp(g.elapsed/g.warn);
    block(e.x,e.z,.45+(1-u)*3,.34,.55,.34,colors.fire,.79);
  }
}
function drawDive(g,paint) {
  const f=g.rainbow,dir=unit(f.start,f.end);
  const side={x:-dir.z,z:dir.x};
  const yaw=Math.atan2(dir.x,dir.z);
  const length=dist(f.start,f.end);
  const bright=f.locked?colors.tip:colors.wing;
  for(let i=1;i<=12;i++){
    const c=pointOn(f.start,dir,length*i/12);
    for(const sign of [-1,1]){
      const p=pointOn(c,side,sign*diveWidth);
      paint.block(p.x,p.z,.29,.18,.14,Math.min(.94,length/14),bright,yaw);
    }
    if(i%3===0)for(const sign of [-1,1]){
      const p=pointOn(c,side,sign*.23);
      paint.block(p.x,p.z,.31,.16,.12,.76,bright,yaw-sign*.62);
    }
  }
  if(g.phase==='active'){
    for(let i=1;i<=7;i++){
      const p=pointOn(g.pose,dir,-i*.36);
      paint.block(p.x,p.z,.7,.65-i*.05,.2,1.1,featherColors[i-1],yaw);
    }
  }
}
function draw(g,paint){
  const f=g.rainbow;if(!f)return;
  for(const e of f.embers)drawEmber(g,e,paint);
  if(f.beat==='dive')drawDive(g,paint);
  if(f.beat==='heat')for(const e of f.embers){
    if(!e.alive)continue;
    const active=g.phase==='active',r=active?f.wave:heatReach(f);
    paint.rim(e,r,20,active?colors.gold:colors.fire,active?.64:.23);
    if(active)for(let i=0;i<8;i++){
      const a=i*TAU/8;
      paint.block(e.x+r*Math.cos(a),e.z+r*Math.sin(a),.88,.48,.85,.33,colors.fire,-a);
    }
  }
  if(f.beat==='land'&&f.outcome==='grounded')for(let i=0;i<7;i++){
    const a=i*TAU/7,t=paint.reduced?1:clamp(g.elapsed/.62),r=1.1+t*1.55;
    paint.block(g.pose.x+Math.cos(a)*r,g.pose.z+Math.sin(a)*r,.34+Math.sin(t*Math.PI)*.82,.32,.17,.75,featherColors[i],-a);
  }
}

export const rainbowFinale = {begin,step,cue,draw,targetPoint,strikeTarget};
