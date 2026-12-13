// Each beast's follow-up reads what its previous technique left on the battlefield.
const TAU = Math.PI * 2;
const clamp = (v,lo,hi) => Math.max(lo,Math.min(hi,v));
const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const copied = p => ({x:p.x,z:p.z});
const angle = (a,b) => Math.atan2(b.z-a.z,b.x-a.x);
const polar = (p,a,r) => ({x:p.x+r*Math.cos(a),z:p.z+r*Math.sin(a)});
const mix = (a,b,t) => ({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
const delta = (a,b) => Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));

function insideArena(g,p,fraction) {
  const r=dist(g.center,p);
  return mix(g.center,p,Math.min(1,g.radius*fraction/(r||1)));
}
function rayEnd(g,p,a) {
  const x=p.x-g.center.x,z=p.z-g.center.z;
  const dot=x*Math.cos(a)+z*Math.sin(a),bound=g.radius*.94;
  return polar(p,a,Math.max(0,-dot+Math.sqrt(Math.max(0,dot*dot+bound*bound-x*x-z*z))));
}
function lineDistance(p,a,b) {
  const x=b.x-a.x,z=b.z-a.z;
  const t=clamp(((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1),0,1);
  return dist(p,mix(a,b,t));
}
function start(g,hero,foe,id,warn,active) {
  const origin=copied(foe);
  g.beastMemory??={};
  g.beast={moveId:id,origin,heading:angle(foe,hero),hit:false};
  g.castMoveId=id;
  g.strikeMoveId=id;
  g.pose={...foe};g.baseY??=foe.y;
  g.coreRadius=0;g.bonus='';g.counterDamage=0;g.concealed=false;
  g.warn=warn;g.active=active;g.elapsed=0;g.phase='warning';
  return g.beast;
}
function finish(g) {g.elapsed=0;g.phase='recovery';}
function startActive(g) {g.elapsed=0;g.phase='active';}
function once(g,contact,mark='hit') {
  if(!contact||g.beast[mark])return false;
  g.beast[mark]=true;
  g.strikeMoveId=g.beast.moveId;
  return true;
}
function chargeAim(g,v,hero) {
  if(dist(v.start,hero)>.05)v.heading=angle(v.start,hero);
  v.end=rayEnd(g,v.start,v.heading);
}
function facing(g,heading) {g.facingYaw=Math.PI/2-heading;}
export function lightningConductor(g){
  return insideArena(g,g.target||polar(g.center,g.beast.heading,g.radius*.52),.90);
}
const quick={
  begin(g,h,f){
    const v=start(g,h,f,98,2.55,.80);
    v.start=insideArena(g,f,.80);
    v.rod=lightningConductor(g);
    v.lockAt=Math.max(1.1,.45+dist(h,v.rod)/4.6);
    g.warn=v.lockAt+1.05;v.last=copied(h);
    chargeAim(g,v,h);
  },
  step(g,dt,h){
    const v=g.beast,prev=g.elapsed;g.elapsed+=dt;
    if(g.phase==='warning'){
      if(!v.locked){
        const t=clamp((v.lockAt-prev)/dt,0,1);
        chargeAim(g,v,mix(v.last,h,t));
        v.last=copied(h);
        v.locked=g.elapsed>=v.lockAt;
      }
      const p=mix(v.origin,v.start,Math.min(1,g.elapsed/.65));
      g.pose={...p,y:g.baseY};
      facing(g,v.heading);
      if(g.elapsed>=g.warn)startActive(g);
      return false;
    }
    const t=Math.min(1,g.elapsed/g.active),old=g.pose,p=mix(v.start,v.end,t);
    g.pose={...p,y:g.baseY+.38*Math.sin(Math.PI*t)};
    const hit=once(g,lineDistance(h,old,p)<=1.25);
    if(t===1){
      const grounded=lineDistance(v.rod,v.start,v.end)<=1.65;
      g.beastMemory.trail={start:v.start,end:v.end};
      g.beastMemory.grounded=grounded;
      if(grounded)g.bonus='잔류 전류 접지';
      finish(g);
    }
    return hit;
  },
  cue(g){
    const v=g.beast;
    if(g.phase==='warning')return v.locked?'전광석화 · 발자국 옆으로 피하세요!':'전광석화 · 돌진선을 피뢰 자국에 겹치세요';
    if(g.phase==='active')return '전광석화 · 라이코가 번개 자국을 가릅니다';
    return g.beastMemory.grounded?'접지 성공 · 다음 번개가 궤적으로 번지지 않습니다':'돌진 궤적 충전 · 다음 번개는 이 길로 번집니다';
  },
  draw(g,pen){
    const v=g.beast;
    const safe=g.phase==='recovery'&&g.beastMemory.grounded;
    pen.rim(v.rod,1.65,20,safe?0x97eacf:0x9deef6);
    bolt(pen,v.rod,0x8fe8f3);
    corridor(pen,v.start,v.end,1.25,safe?0x8bdbc2:0xffcf54);
    for(let i=1;i<=7;i++){
      const p=mix(v.start,v.end,i/8),side=i%2?1:-1;
      const q=polar(p,v.heading+side*Math.PI/2,.31);
      pen.block(q.x,q.z,.27,.43,.12,.3,safe?0x96dcb9:0xedc25b,-v.heading);
      for(const toe of [-1,1]){
        const r=polar(q,v.heading+toe*.54,.28);
        pen.block(r.x,r.z,.29,.13,.13,.15,safe?0xbff1d1:0xffed93);
      }
    }
    if(g.phase==='active'){
      pen.rim(g.pose,1.20,12,0xffe69d);
      electricArc(pen,mix(v.start,g.pose,.4),g.pose,0xffe47e);
    }
  }
};
const thunder={
  begin(g,h,f){
    const v=start(g,h,f,87,1.9,1.42);
    v.target=copied(h);v.trail=g.beastMemory.trail;
    v.echo=!!v.trail&&!g.beastMemory.grounded;
  },
  step(g,dt,h){
    const v=g.beast,prev=g.elapsed;g.elapsed+=dt;
    if(g.phase==='warning'){if(g.elapsed>=g.warn)startActive(g);return false;}
    const first=prev<.42&&dist(h,v.target)<=2.6;
    const chain=v.echo&&g.elapsed>=.78&&prev<1.26&&lineDistance(h,v.trail.start,v.trail.end)<=1.4;
    const hit=once(g,first,'boltHit')||once(g,chain,'chainHit');
    if(g.elapsed>=g.active){
      delete g.beastMemory.trail;
      g.beastMemory.grounded=false;
      finish(g);
    }
    return hit;
  },
  cue(g){
    const v=g.beast;
    if(g.phase==='warning')return v.echo?'번개 · 원을 피한 뒤 돌진 자국도 벗어나세요':'번개 · 낙뢰 원 밖으로!';
    if(g.phase==='active')return v.echo&&g.elapsed>.45?'연쇄 방전 · 노란 궤적이 터집니다':'번개가 내리꽂힙니다';
    return '방전 종료 · 라이코에게 반격';
  },
  draw(g,pen){
    const v=g.beast;
    if(g.phase==='recovery'){pen.rim(v.target,1.65,14,0x96cec5);return;}
    pen.rim(v.target,2.6,30,0xffdf66);
    if(v.echo)corridor(pen,v.trail.start,v.trail.end,1.4,g.phase==='active'&&g.elapsed>.55?0xffef8a:0x99744c);
    if(g.phase==='active'&&g.elapsed<.52)bolt(pen,v.target,0xfff494,2.1);
    if(v.echo&&g.phase==='active'&&g.elapsed>.53){
      const progress=pen.reduced?1:clamp((g.elapsed-.53)/.33,0,1);
      electricArc(pen,v.trail.start,mix(v.trail.start,v.trail.end,progress),0xfff4a7);
    }
  }
};

const breath={
  begin(g,h,f){
    const v=start(g,h,f,53,1.65,2.35);
    v.turn=g.cycle%2?1:-1;v.aim=v.heading;
    v.heading=v.aim-v.turn*.78;v.reach=g.radius*1.25;v.width=.24;
    g.beastMemory.vented=false;
    facing(g,v.heading);
  },
  step(g,dt,h){
    const v=g.beast;g.elapsed+=dt;
    if(g.phase==='warning'){if(g.elapsed>=g.warn)startActive(g);return false;}
    // Test the angle interval swept this frame, including the boundary at the player's feet.
    const last=v.heading,t=Math.min(g.elapsed/g.active,1);
    v.heading=v.aim+v.turn*(-.78+1.56*t);
    const swept=Math.abs(v.heading-last);
    const hit=once(g,dist(h,v.origin)<=v.reach&&delta(angle(v.origin,h),(last+v.heading)/2)<=v.width+swept/2);
    facing(g,v.heading);
    if(g.elapsed>=g.active)finish(g);
    return hit;
  },
  onStrike(g,h,move,damage){
    const v=g.beast;
    if(g.phase!=='active'||!h||!move||!(damage>0)||dist(h,v.origin)>4.5||delta(angle(v.origin,h),v.heading)<Math.PI*.55)return false;
    g.beastMemory.vented=true;g.bonus='열기 배출';finish(g);return true;
  },
  cue(g){
    if(g.phase==='warning')return '화염방사 · 부채꼴 옆으로 돌아 측면을 공격하세요';
    if(g.phase==='active')return '화염방사 · 옆구리 근접 명중 시 불길 차단';
    return g.beastMemory.vented?'열기 배출 · 다음 불대문자의 재폭발이 사라집니다':'열기 축적 · 다음 불대문자 뒤에 재폭발';
  },
  draw(g,pen){
    const v=g.beast;
    if(g.phase==='recovery'){pen.rim(v.origin,1.6,18,g.beastMemory.vented?0x9ee5cc:0xff9256);return;}
    const active=g.phase==='active';
    for(const sign of [-1,1])stroke(pen,v.origin,polar(v.origin,v.heading+sign*v.width,v.reach),active?.19:.12,.3,0xffc47f);
    // Curved arrow along the outer edge announces the direction of rotation.
    for(let i=0;i<=10;i++){
      const a=v.aim+v.turn*(-.78+i*.156),p=polar(v.origin,a,v.reach*.74);
      pen.block(p.x,p.z,.31,.18,.13,i===10?.88:.35,i===10?0xffeda7:0xdf946a,-a+v.turn*.6);
    }
    if(active)for(let i=1;i<=9;i++){
      const r=v.reach*i/10,p=polar(v.origin,v.heading,r);
      pen.block(p.x,p.z,.46+.08*i,1.2,.66+Math.sin(i)*.15,Math.max(.4,2*Math.tan(v.width)*r),i%2?0xff7548:0xffca69,-v.heading);
      const lick=polar(p,v.heading+(i%2?1:-1)*Math.PI/2,r*.1);
      const waver=pen.reduced?0:Math.sin(g.elapsed*8+i*2)*.21;
      pen.block(lick.x,lick.z,.78+i*.06,.32,.9+i*.045,.4,0xffdd86,-v.heading,.38+waver);
    }
  }
};
const blast={
  begin(g,h,f){
    const v=start(g,h,f,126,1.85,2.85);
    v.reach=g.radius*1.28;v.vented=!!g.beastMemory.vented;v.width=1.05;
    if(v.vented)g.active=1.33;
  },
  step(g,dt,h){
    const v=g.beast,prev=g.elapsed;g.elapsed+=dt;
    if(g.phase==='warning'){if(g.elapsed>=g.warn)startActive(g);return false;}
    let contact=false;
    if(prev<1.3){
      const front=v.reach*Math.min(1,g.elapsed/1.3),back=Math.max(0,v.reach*prev/1.3-1.1);
      for(let i=0;i<5;i++){
        const a=v.heading+i*TAU/5;
        if(lineDistance(h,polar(v.origin,a,back),polar(v.origin,a,front))<=v.width)contact=true;
      }
    }
    const hit=once(g,contact,'armHit')||once(g,!v.vented&&g.elapsed>=2.25&&prev<2.74&&dist(h,v.origin)<=4.1,'burstHit');
    if(g.elapsed>=g.active){g.beastMemory.vented=false;finish(g);}
    return hit;
  },
  cue(g){
    const v=g.beast;
    if(g.phase==='warning')return v.vented?'불대문자 · 열기가 빠졌습니다. 다섯 갈래 틈으로!':'불대문자 · 다섯 갈래 틈을 찾고 중심에서 물러나세요';
    if(g.phase==='active'){
      if(g.elapsed<=1.3)return '불대문자가 다섯 갈래로 퍼집니다';
      return v.vented?'열기가 빠졌습니다 · 반격 준비':'용광로 재폭발 · 중심 원 밖으로!';
    }
    return '불꽃이 꺼졌습니다 · 앤테이에게 반격';
  },
  draw(g,pen){
    const v=g.beast;
    if(g.phase==='recovery'){pen.rim(v.origin,1.7,16,0xd39266);return;}
    for(let i=0;i<5;i++){
      const a=v.heading+i*TAU/5,end=polar(v.origin,a,v.reach);
      if(g.phase==='warning')corridor(pen,v.origin,end,v.width,0xec9360);
      else if(g.elapsed<=1.4){
        const p=polar(v.origin,a,Math.min(1,g.elapsed/1.3)*v.reach);
        stroke(pen,v.origin,p,.18,.28,0xc26446);
        pen.block(p.x,p.z,.69,1.75,1.1,1.85,0xffc15d,-a);
        for(const side of [-1,1]){
          const plume=polar(p,a+side*2.67,.86);
          pen.block(plume.x,plume.z,.95,.45,1.24,.64,0xff8147,-a,.45*side);
        }
      }
    }
    if(!v.vented){
      const burst=g.phase==='active'&&g.elapsed>=2.25;
      pen.rim(v.origin,4.1,28,burst?0xffe5a2:0xfa8653);
      if(burst)for(let i=0;i<12;i++){const p=polar(v.origin,i*TAU/12,2.9);pen.block(p.x,p.z,1,.68,1.8,.65,0xffa34d);}
    }
  }
};
function beamAim(g,v,h){
  if(dist(v.origin,h)>.05)v.heading=angle(v.origin,h);
  v.end=polar(v.origin,v.heading,g.radius*1.45);
  // The pillar forms where the beam was aimed, inside the playable basin.
  v.ice=insideArena(g,polar(v.origin,v.heading,clamp(dist(v.origin,h),4.2,g.radius*.72)),.84);
}
const freeze={
  begin(g,h,f){
    const v=start(g,h,f,58,1.95,.95);
    v.lockAt=.7;v.last=copied(h);beamAim(g,v,h);
  },
  step(g,dt,h){
    const v=g.beast,prev=g.elapsed;g.elapsed+=dt;
    if(g.phase==='warning'){
      if(!v.locked){
        beamAim(g,v,mix(v.last,h,clamp((v.lockAt-prev)/dt,0,1)));
        v.last=copied(h);v.locked=g.elapsed>=v.lockAt;
      }
      facing(g,v.heading);
      if(g.elapsed>=g.warn)startActive(g);
      return false;
    }
    const tip=mix(v.origin,v.end,Math.min(1,g.elapsed/.32));
    const hit=once(g,lineDistance(h,v.origin,tip)<=1.25);
    if(g.elapsed>=g.active){g.beastMemory.ice=v.ice;finish(g);}
    return hit;
  },
  cue(g){
    if(g.phase==='warning')return g.beast.locked?'냉동빔 · 방향 고정! 푸른 선 옆으로':'냉동빔 · 얼음기둥을 세울 방향을 유도하세요';
    if(g.phase==='active')return '냉동빔 · 광선 자리에 얼음이 솟습니다';
    return '얼음기둥이 남았습니다 · 다음 눈보라의 방풍벽';
  },
  draw(g,pen){
    const v=g.beast;
    if(g.phase!=='recovery')corridor(pen,v.origin,v.end,1.25,0x94e9f6);
    if(g.phase==='active'){
      const tip=mix(v.origin,v.end,Math.min(1,g.elapsed/.32));
      stroke(pen,v.origin,tip,.72,.7,0xd7ffff);
      for(let i=1;i<=6;i++){
        const p=mix(v.origin,tip,i/7);
        pen.block(p.x,p.z,.71,.34,.66,.38,0xcaf9ff,-v.heading,.79);
      }
    }
    if(g.phase==='warning')pen.rim(v.ice,1.2,14,0x95ccef);
    else crystal(pen,v.ice,g.phase==='active'?Math.min(1,.2+g.elapsed):1);
  }
};
function inLee(v,h){
  if(!v.ice)return false;
  const x=h.x-v.ice.x,z=h.z-v.ice.z;
  const along=x*v.wx+z*v.wz,across=-x*v.wz+z*v.wx;
  return along>=-.2&&along<=5.5&&Math.abs(across)<=1.55+along*.09;
}
const blizzard={
  begin(g,h,f){
    const v=start(g,h,f,59,2.1,2.2);v.ice=g.beastMemory.ice;
    if(v.ice){
      // Aim the wind into the field if a near-boundary pillar would otherwise hide its lee.
      const wind=dist(v.ice,g.center)>g.radius*.48?angle(v.ice,g.center):angle(v.origin,v.ice);
      v.wx=Math.cos(wind);v.wz=Math.sin(wind);
      v.shelter=polar(v.ice,wind,2.6);
    }
    const reach=Math.min(dist(h,v.origin)-1.7,v.ice?dist(h,v.shelter)-1.4:Infinity);
    g.warn=Math.max(g.warn,.85+reach/4.6);
  },
  step(g,dt,h){
    const v=g.beast;g.elapsed+=dt;
    if(g.phase==='warning'){if(g.elapsed>=g.warn)startActive(g);return false;}
    const covered=inLee(v,h);
    const hit=once(g,!covered&&dist(h,v.origin)>2&&dist(h,g.center)<=g.radius*1.75);
    if(g.elapsed>=g.active){
      if(!v.hit&&covered)g.bonus='얼음 그늘';
      delete g.beastMemory.ice;
      finish(g);
    }
    return hit;
  },
  cue(g){
    const v=g.beast;
    if(g.phase==='warning')return v.ice?'눈보라 · 얼음 뒤 바람그늘이나 스이쿤 곁으로!':'눈보라 · 스이쿤 발밑 폭풍의 눈으로!';
    if(g.phase==='active')return v.ice?'눈보라 · 기둥 뒤 청록색 바람그늘에 머무르세요':'눈보라 · 발밑의 고요한 원이 안전합니다';
    return g.bonus?'얼음 그늘에서 버텼습니다 · 반격':'눈보라가 걷혔습니다 · 반격';
  },
  draw(g,pen){
    const v=g.beast;
    if(g.phase==='recovery'){pen.rim(v.origin,2,18,0xb0e4da);return;}
    pen.rim(v.origin,2,26,0xacffde);
    if(v.ice){
      crystal(pen,v.ice,1);
      const a=Math.atan2(v.wz,v.wx);
      for(const side of [-1,1]){
        const start={x:v.ice.x-side*1.55*v.wz,z:v.ice.z+side*1.55*v.wx};
        const end=polar({x:start.x-side*.495*v.wz,z:start.z+side*.495*v.wx},a,5.5);
        stroke(pen,start,end,.15,.23,0x97f5cf);
      }
      pen.rim(v.shelter,1.45,16,0x9bffce);
    }
    const wx=v.wx??Math.cos(v.heading),wz=v.wz??Math.sin(v.heading),yaw=-Math.atan2(wz,wx);
    for(let i=0;i<42;i++){
      const across=((i*13)%43)/43*2-1;
      const travel=(i*.326+(pen.reduced?0:g.elapsed*(g.phase==='active'?.35:.13)))%1;
      const along=(travel*2-1)*g.radius,x=g.center.x+wx*along-wz*across*g.radius,z=g.center.z+wz*along+wx*across*g.radius;
      if(dist({x,z},g.center)>g.radius||dist({x,z},v.origin)<2||inLee(v,{x,z}))continue;
      pen.block(x,z,.38+(i%4)*.20,.6+(i%3)*.23,.10,.13,g.phase==='active'?0xe6faff:0xa3c7cb,yaw);
    }
  }
};
function stroke(pen,a,b,width,height,color){
  const len=dist(a,b);
  if(len<.01)return;
  pen.block((a.x+b.x)/2,(a.z+b.z)/2,height,width,.13,len,color,Math.atan2(b.x-a.x,b.z-a.z));
}
function electricArc(pen,a,b,color){
  if(dist(a,b)<.25)return;
  const normal=angle(a,b)+Math.PI/2;
  let previous=a;
  for(let i=1;i<=10;i++){
    const sign=i%2?1:-1;
    const p=polar(mix(a,b,i/10),normal,i===10?0:.68*sign);
    stroke(pen,previous,p,.24,.68,color);
    if(i===3||i===7)stroke(pen,p,polar(p,normal+sign*.82,1.05),.13,.68,0xffe674);
    previous=p;
  }
}
function corridor(pen,a,b,r,color){
  const heading=angle(a,b)+Math.PI/2;
  for(const side of [-1,1])stroke(pen,polar(a,heading,r*side),polar(b,heading,r*side),.15,.29,color);
}
function crystal(pen,p,rise){
  for(let i=0;i<5;i++){
    const q=polar(p,i*TAU/5,.54),h=(1.5+.23*(i%3))*rise;
    pen.block(q.x,q.z,.25+h/2,.59,h,.72,i%2?0xb1ecff:0x83b8dc,i*.7,(i%3-1)*.2);
  }
  pen.block(p.x,p.z,1.58*rise,.72,2.95*rise,.7,0xd9fafa,.72);
}
function bolt(pen,p,color,scale=1){
  const shape=[[0,.2],[.32,.94],[-.25,1.52],[.3,2.38]];
  for(let i=1;i<shape.length;i++){
    const [x,y]=shape[i-1],[u,v]=shape[i];
    pen.block(p.x+(x+u)*scale/2,p.z,(y+v)*scale/2,.2*scale,Math.hypot(u-x,v-y)*scale,.22*scale,color,0,-Math.atan2(u-x,v-y));
  }
}
const arts={
  thunder:[quick,thunder],
  ember:[breath,blast],
  spring:[freeze,blizzard]
};
export function beastArt(g){
  const slot=g?.artSlot??((g?.cycle-1)%3+1);
  return arts[g?.kind]?.[slot-2]??null;
}
