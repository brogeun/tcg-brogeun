// Lugia commits to a bearing. The two reefs turn the same dive into a short-term
// opening or a lasting change to the next tides. Coordinates are in arena space.
const TAU = Math.PI*2;
const speed = 4.6;
const reefRadius = 1.5;
const diveWidth = 1.45;
const steelWing = 211, surf = 57;
const waveWidth = .8;
const channelWidth = .57;
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const vector = (a,b) => ({x:b.x-a.x,z:b.z-a.z});
const clamp = n => Math.min(1,Math.max(0,n));
const at = (p,d,len) => ({x:p.x+d.x*len,z:p.z+d.z*len});
const direction = a => ({x:Math.cos(a),z:Math.sin(a)});
const bearing = d => Math.atan2(d.z,d.x);
const angleGap = (a,b) => Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const blend = (a,b,t) => ({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});

function next(g,beat,phase,duration) {
  g.reef.beat=beat;
  g.phase=phase;
  g.elapsed=0;
  if (phase==='warning') g.warn=duration;
  if (phase==='active') g.active=duration;
}

function aim(g,hero) {
  const r=g.reef;
  const length=distance(r.origin,hero);
  if (length>.35) r.dir={x:(hero.x-r.origin.x)/length,z:(hero.z-r.origin.z)/length};
  g.facingYaw=Math.atan2(r.dir.x,r.dir.z);
  r.target=null;
  r.travel=g.radius+.5;
  for (const [name,rock] of Object.entries(r.rocks)) {
    // An opened sluice no longer catches a charge. The resonator's bedrock does.
    if (name==='sluice' && rock.broken) continue;
    const offset=vector(r.origin,rock);
    const forward=offset.x*r.dir.x+offset.z*r.dir.z;
    const side=offset.x*r.dir.z-offset.z*r.dir.x;
    if (forward<=0 || Math.abs(side)>reefRadius) continue;
    const contact=forward-Math.sqrt(Math.max(0,reefRadius*reefRadius-side*side));
    if (contact<r.travel) {r.travel=contact;r.target=name;}
  }
  r.edge=at(r.origin,r.dir,g.radius+.5);
  r.impact=at(r.origin,r.dir,r.travel);
}

function begin(g,hero,foe,random=Math.random) {
  const center=g.center;
  if (!g.reef) {
    const angle=distance(hero,center)>.35 ? bearing(vector(center,hero)) : random()*TAU;
    const reefDist=g.radius*.56;
    const rockAt=a=>({...at(center,direction(a),reefDist),broken:false});
    g.reef={rocks:{resonator:rockAt(angle-.78),sluice:rockAt(angle+.78)},channelAngle:angle+.78};
  }
  const r=g.reef;
  r.origin={...center}; r.takeoff={...foe};
  r.dir=direction(r.channelAngle);r.outcome='';r.spent=false;r.wave=0;r.previousHero={x:hero.x,z:hero.z};
  g.castMoveId=steelWing;g.strikeMoveId=steelWing;
  g.tide='dive';g.bonus='';g.counterDamage=0;g.concealed=false;
  g.baseY??=foe.y;g.pose={...foe};
  aim(g,hero);
  const farthest=Math.max(...Object.values(r.rocks).map(rock=>distance(hero,rock)));
  next(g,'aim','warning',Math.max(2.45,.65+farthest/speed));
}

// Closest approach while both the player and the diving body move this frame.
function crossed(previousHero,hero,previousBoss,boss,radius) {
  const a=vector(previousBoss,previousHero), b=vector(boss,hero);
  const v=vector(a,b);
  const t=clamp(-(a.x*v.x+a.z*v.z)/(v.x*v.x+v.z*v.z || 1));
  return Math.hypot(a.x+v.x*t,a.z+v.z*t)<=radius;
}
function safeChannel(g,pos) {
  const r=g.reef;
  return r.rocks.sluice.broken && angleGap(bearing(vector(r.origin,pos)),r.channelAngle)<=channelWidth;
}

function step(g,dt,hero) {
  if (g.phase!=='warning' && g.phase!=='active') return false;
  const r=g.reef,previous=g.elapsed,prevHero=r.previousHero;
  r.previousHero={x:hero.x,z:hero.z};g.elapsed+=dt;
  if (r.beat==='aim') {
    const t=clamp(g.elapsed/Math.min(g.warn,1.25)),ease=t*t*(3-2*t);
    g.pose={...blend(r.takeoff,r.origin,ease),y:r.takeoff.y+(g.baseY+1.6-r.takeoff.y)*ease};
    // Sample aim at the exact commit instant even if the frame straddles it.
    aim(g,blend(prevHero,hero,clamp((g.warn-previous)/dt)));
    if (g.elapsed>=g.warn) next(g,'locked','warning',1.15);
    return false;
  }
  if (r.beat==='locked') {
    if (g.elapsed>=g.warn) next(g,'dive','active',Math.max(.5,r.travel/12));
    return false;
  }
  if (r.beat==='dive') {
    const t=clamp(g.elapsed/g.active),last=g.pose;
    g.pose={...at(r.origin,r.dir,t*r.travel),y:g.baseY+1.6-(g.air+1.6)*t};
    g.strikeMoveId=steelWing;
    const hit=!r.spent && crossed(prevHero,hero,last,g.pose,diveWidth);
    if (hit) r.spent=true;
    if (t<1) return hit;
    g.pose.y=g.baseY-g.air;
    if (r.target==='resonator') {
      r.outcome=r.rocks.resonator.broken?'grounded':'shattered';
      r.rocks.resonator.broken=true;
      g.tide='resonance';g.bonus='공명암 좌초';
      next(g,'recovery','recovery');
    } else {
      if (r.target==='sluice') {r.rocks.sluice.broken=true;r.outcome='breached';}
      else r.outcome='miss';
      r.spent=false;
      // The first missed shot remains survivable: a crest starts at the central
      // launch pool with one open gap even when the sluice has not been breached.
      r.gapAngle=bearing(r.dir)+(g.cycle%2?1:-1)*.92;
      g.castMoveId=surf;
      next(g,'swell','warning',1.6);
    }
    return hit;
  }
  if (r.beat==='swell') {
    const t=clamp(g.elapsed/g.warn);
    g.pose.y=g.baseY-g.air+g.air*t;
    if (t===1) next(g,'surge','active',2.3);
    return false;
  }
  if (r.beat==='surge') {
    const t=clamp(g.elapsed/g.active);
    const oldWave=r.wave;
    r.wave=(g.radius+1.7)*t;
    // Intersect the moving wave with the player's radial sweep, then test the
    // actual bearing at the crossing instead of a post-frame endpoint.
    const oldDelta=distance(prevHero,r.origin)-oldWave;
    const newDelta=distance(hero,r.origin)-r.wave;
    const crossing=Math.min(oldDelta,newDelta)<=waveWidth && Math.max(oldDelta,newDelta)>=-waveWidth;
    const fraction=oldDelta===newDelta?1:clamp(oldDelta/(oldDelta-newDelta));
    const p=blend(prevHero,hero,fraction);
    const safe=safeChannel(g,p) || angleGap(bearing(vector(r.origin,p)),r.gapAngle)<=.38;
    g.strikeMoveId=surf;
    const hit=!r.spent && crossing && !safe;
    if (hit) r.spent=true;
    if (t===1) next(g,'recovery','recovery');
    return hit;
  }
  return false;
}

function cue(g) {
  const r=g.reef;
  if (r.beat==='aim') {
    if (r.target==='resonator') return '강철날개 · 공명암 조준 중 · 고정되면 옆으로!';
    if (r.target==='sluice') return '강철날개 · 수문암 조준 중 · 고정되면 옆으로!';
    return r.rocks.sluice.broken?'강철날개 · 금빛 암초로 돌진을 유도하거나 열린 수로로':'강철날개 · 금빛 암초는 좌초, 푸른 수문은 해일 차단';
  }
  if (r.beat==='locked') return '강철날개 고정 · 옆으로 피하세요!';
  if (r.beat==='dive') return '강철날개 · 급강하!';
  if (r.beat==='recovery' && g.bonus) return r.outcome==='shattered'?'공명암이 갈라졌다 · 좌초한 루기아에게 반격!':'루기아가 드러난 암초에 걸렸다 · 반격!';
  if (r.beat==='recovery') return '해일이 잦아들었다 · 반격!';
  return r.rocks.sluice.broken?(r.outcome==='breached'?'파도타기 · 무너진 수문의 푸른 물길로!':'파도타기 · 열린 수로나 흰 틈으로!'):'파도타기 · 흰 물기둥 사이의 틈으로!';
}

function reefArt(rock,sluice,highlight,paint) {
  const {block,rim}=paint;
  const color=sluice?0x66dae0:0xffc968, base=sluice?0x46758a:0x806242;
  // Two gate pillars vs. three slanting shards stay distinguishable without color.
  rim(rock,reefRadius,16,highlight?0xffffd9:color,.26);
  for (const s of [-1,1]) {
    const h=rock.broken?.44:sluice?2.05:1.42;
    block(rock.x+s*.72,rock.z,h*.5+.15,.61,h,.79,base,.18*s,sluice?0:s*.31);
    block(rock.x+s*.72,rock.z,h+.21,.55,.26,.67,color,0,sluice?0:s*.31);
  }
  if (sluice && !rock.broken) {
    block(rock.x,rock.z,1.12,1.75,.32,.49,0xa0f8f1);
    block(rock.x,rock.z,.67,1.7,.17,.42,base);
  }
  if (!sluice) {
    const h=rock.broken?.97:2.38;
    block(rock.x,rock.z,.18+h*.5,.55,h,.62,color,.78,-.13);
    block(rock.x+.19,rock.z+.13,h+.18,.22,.3,.26,0xffedad,.78,-.13);
  }
}
function draw(g,paint) {
  const {block,rim,reduced}=paint,r=g.reef;
  for (const [name,rock] of Object.entries(r.rocks)) reefArt(rock,name==='sluice',r.target===name && ['aim','locked','dive'].includes(r.beat),paint);
  if (r.rocks.sluice.broken) {
    // The barricade has become an actual safe wedge in every future surge.
    for (const s of [-1,1]) {
      const dir=direction(r.channelAngle+s*channelWidth);
      for (let i=2;i<=7;i++) {
        const p=at(r.origin,dir,g.radius*i/7);
        block(p.x,p.z,.23,.35,.13,.58,0x73e4d1,-bearing(dir));
      }
    }
  }
  if (['aim','locked','dive'].includes(r.beat)) {
    const locked=r.beat!=='aim', tint=locked?0xff9c83:0xd5e5ef;
    const normal={x:-r.dir.z,z:r.dir.x};
    const yaw=Math.atan2(r.dir.x,r.dir.z);
    for (let i=0;i<=11;i++) {
      const p=at(r.origin,r.dir,r.travel*i/11);
      for (const s of [-1,1]) {
        const q=at(p,normal,s*diveWidth);
        block(q.x,q.z,.28,.18,.14,locked?.71:.38,tint,yaw);
      }
      if (i>0 && i%3===0) {
        for (const s of [-1,1]) {
          const q=at(p,normal,s*.19);
          block(q.x,q.z,.31,.13,.11,.62,tint,yaw-s*.52);
        }
      }
    }
    if (r.target) rim(r.impact,.62,12,locked?0xffbd91:0xf5edb9,.39);
    if (r.beat==='dive') {
      // Silver wakes trace the committed wingspan through the lane.
      for (const s of [-1,1]) for (let i=0;i<4;i++) {
        const back=at(g.pose,r.dir,-.58*i);
        const wing=at(back,normal,s*(1.4+.18*i));
        block(wing.x,wing.z,.63+.17*(3-i),.26,.10,.85,i===0?0xeafffd:0x8eb4cb,yaw);
      }
    }
    return;
  }
  if (r.beat==='recovery') {
    if (g.bonus) for (const s of [-1,1]) {
      block(g.pose.x+s*1.2,g.pose.z,.59,.65,.22,.26,0xffcf6c,0,s*.6);
      block(g.pose.x+s*1.6,g.pose.z,.7,.4,.14,.16,0xffe9bb,0,-s*.6);
    }
    return;
  }
  const active=r.beat==='surge';
  const radius=active?Math.max(.38,r.wave):Math.max(1.4,g.radius*.67);
  for (let i=0;i<60;i++) {
    const a=TAU*i/60,dir=direction(a);
    if (angleGap(a,r.gapAngle)<=.38 || r.rocks.sluice.broken && angleGap(a,r.channelAngle)<=channelWidth) continue;
    const p=at(r.origin,dir,radius);
    block(p.x,p.z,.38,.42,active?.55:.16,Math.max(.25,radius*.105),0x478fb7,-a);
    if (active && i%2===0) block(p.x,p.z,.7,.31,.12,Math.max(.2,radius*.097),0xd2f6f0,-a);
  }
  for (const s of [-1,1]) {
    const dir=direction(r.gapAngle+s*.38);
    for (let i=2;i<=6;i++) {
      const p=at(r.origin,dir,g.radius*i/6);
      block(p.x,p.z,.3,.2,.2,.49,0xdfedfa,-bearing(dir));
      if (i===5) {
        block(p.x,p.z,.73,.33,.91,.33,0x82b3d0,.78);
        block(p.x,p.z,reduced?1.27:1.27+.07*Math.sin(g.elapsed*4),.38,.24,.38,0xf6faf4,.78);
      }
    }
  }
}
export const abyssFinale={begin,step,cue,draw};
