// Alternative first-phase techniques. All telegraphs and contacts share the same encounter coordinates.
const TAU = 2 * Math.PI;
const clamp = (n,lo=0,hi=1) => Math.min(hi,Math.max(lo,n));
const point = p => ({x:p.x,z:p.z});
const dist = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const mix = (a,b,t) => ({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
const tilt = (from,to) => Math.atan2(to.z-from.z,to.x-from.x);
const shift = (p,a,along,side=0) => ({x:p.x+Math.cos(a)*along-Math.sin(a)*side,z:p.z+Math.sin(a)*along+Math.cos(a)*side});
const insideArena = (p,g,margin=1) => mix(g.center,p,Math.min(1,(g.radius-margin)/(dist(p,g.center)||1)));
const ease = t => t*t*(3-2*t);

function axes(p,origin,a) {
  const dx=p.x-origin.x, dz=p.z-origin.z;
  return {along:dx*Math.cos(a)+dz*Math.sin(a),side:dz*Math.cos(a)-dx*Math.sin(a)};
}
function stoneEnd(g,p,a,limit) {
  const offset=axes(p,g.center,a),r=g.radius-.65;
  const edge=-offset.along+Math.sqrt(Math.max(0,r*r-offset.side*offset.side));
  return shift(p,a,Math.min(limit,edge));
}
function segmentDistance(p,a,b) {
  const dx=b.x-a.x,dz=b.z-a.z;
  const u=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1));
  return dist(p,mix(a,b,u));
}
function bar(ink,a,b,width,height,color,y=.3) {
  // Local Z is the stroke's long axis.
  ink.block((a.x+b.x)/2,(a.z+b.z)/2,y,width,height,Math.max(.04,dist(a,b)),color,Math.atan2(b.x-a.x,b.z-a.z));
}
function setPose(g,p,y) {
  g.pose={...p,y};
}
function arc(ink,p,r,start,end,color) {
  for(let i=0;i<20;i++) {
    const a=start+(end-start)*i/20,b=start+(end-start)*(i+.92)/20;
    bar(ink,shift(p,a,r),shift(p,b,r),.23,.12,color);
  }
}

const aero = {
  id:177,name:'에어로블라스트',warning:1.7,duration:1.45,
  tell:'양 날개 사이의 흰 바람길을 가로질러 피하세요',active:'압축풍이 정면으로 터집니다',
  init(g,s,hero,foe) {
    s.pivot=point(foe);
    s.angle=dist(hero,foe)>.2?tilt(foe,hero):tilt(foe,g.center);
    s.length=Math.max(2*g.radius+2,dist(foe,hero)+2);
  },
  hit(g,s,hero,u) {
    const {along,side}=axes(hero,s.pivot,s.angle);
    return along>=-.15 && along<=s.length*clamp(u*2.1)+.65 && Math.abs(side)<=.85+Math.max(0,along)*.14;
  },
  draw(g,s,ink) {
    const live=g.phase==='active',length=live?s.length*clamp(g.elapsed/g.active*2.1):s.length;
    for(const side of [-1,1]) {
      const end=shift(s.pivot,s.angle,length,side*(.85+length*.14));
      bar(ink,shift(s.pivot,s.angle,0,side*.85),end,.16,.13,0xb0ecf4);
    }
    for(let i=1;i<=8;i++) {
      const d=length*i/9,w=.62+d*.13;
      const pivot=shift(s.pivot,s.angle,d);
      for(const side of [-1,1]) {
        bar(ink,shift(pivot,s.angle,-.65,side*w),shift(pivot,s.angle,.36,0),live?.32:.16,
          live?.42:.08,live?0xe0ffff:0x9ed6e1,live?.85:.27);
      }
    }
    if(live)bar(ink,s.pivot,shift(s.pivot,s.angle,length),.64,.47,0xffffff,1.15);
  }
};

const snow = {
  id:59,name:'눈보라',warning:2.4,duration:1.55,
  tell:'빙주 뒤 푸른 바람그늘에 숨으세요',active:'바람그늘 안에서 눈보라가 지나가길 기다리세요',
  init(g,s,hero) {
    const bearing=dist(g.center,hero)>.3?tilt(g.center,hero):s.angle;
    s.angle=bearing+Math.PI/2;
    s.pillars=[1,-1].map(sign=>shift(g.center,bearing,g.radius*.44*sign));
    s.shelters=s.pillars.map(p=>shift(p,s.angle,2.8));
    g.warn=Math.max(g.warn,1+Math.min(...s.shelters.map(p=>dist(p,hero)))/4.6);
  },
  hit(g,s,hero) {
    return !s.pillars.some(p=>{
      const {along,side}=axes(hero,p,s.angle);
      return along>=.4 && along<=5.2 && Math.abs(side)<=1.6;
    });
  },
  draw(g,s,ink) {
    const live=g.phase==='active';
    for(const p of s.pillars) {
      ink.block(p.x,p.z,1.48,1.35,2.6,1.3,0x64c4e5,s.angle,.08);
      ink.block(p.x,p.z,2.9,.72,.74,.78,0xdafaff,s.angle+.7,.1);
      for(const side of [-1,1])bar(ink,shift(p,s.angle,.4,side*1.6),shift(p,s.angle,5.2,side*1.6),.22,.14,0x83ffc4);
      for(const d of [.4,5.2])bar(ink,shift(p,s.angle,d,1.6),shift(p,s.angle,d,-1.6),.22,.14,0x83ffc4);
    }
    const time=live&&!ink.reduced?g.elapsed*6:0;
    for(let lane=-3;lane<=3;lane++)for(let i=0;i<5;i++) {
      const length=g.radius*1.64;
      const d=((i*length/5+time+lane*.76)%length+length)%length-length/2;
      const a=shift(g.center,s.angle,d,lane*g.radius*.235);
      if(!snow.hit(g,s,a))continue;
      bar(ink,a,shift(a,s.angle,live?1.8:1),live?.25:.16,live?.2:.09,
        live?0xeaffff:0x8ecadc,live?.7+.17*((lane+4)%3):.32);
    }
  }
};

const blaze = {
  id:126,name:'불대문자',warning:2,duration:1.55,
  tell:'불길이 그리는 大의 획 사이로 빠지세요',active:'점화된 획 위에 머물면 화상을 입을 수 있어요',
  init(g,s,hero) {
    s.pivot=insideArena(hero,g,4.4);
    // Three connected brushstrokes spell 大 from the game's default camera.
    const local=(x,z)=>({x:s.pivot.x+x,z:s.pivot.z+z});
    s.lines=[[local(-4,-1.2),local(4,-1.2)],[local(.25,-3.8),local(-.1,-.2)],
      [local(-.1,-.2),local(-3.5,3.65)],[local(-.1,-.2),local(3.55,3.65)]];
  },
  hit(g,s,hero) {
    return s.lines.some(([a,b])=>segmentDistance(hero,a,b)<=.88);
  },
  draw(g,s,ink) {
    const live=g.phase==='active';
    for(const [k,[a,b]] of s.lines.entries()) {
      bar(ink,a,b,1.65,.13,live?0xed6d38:0xb78962);
      bar(ink,a,b,.26,.16,live?0xffe28b:0xffd985,.33);
      if(live)for(let i=0;i<=6;i++) {
        const p=mix(a,b,i/6),h=.76+.32*Math.sin((ink.reduced?0:g.elapsed*7)+k+i);
        ink.block(p.x,p.z,.36+h/2,.38,h,.33,0xffad4e,k*.6,.14);
      }
    }
  }
};

const steel = {
  id:211,name:'강철날개',warning:2,duration:1.6,
  tell:'은빛 날개의 회전 반경 안쪽이나 바깥으로',active:'날개 끝이 돕니다 · 몸통 바로 밑은 안전해요',
  init(g,s,hero) {
    s.pivot=insideArena(hero,g,3.2);
    s.pivot=mix(g.center,s.pivot,.62);
    s.inner=1.95;
    s.outer=5.7;
    s.angle=tilt(s.pivot,hero)-.95;
  },
  hit(g,s,hero,u,previous) {
    const r=dist(hero,s.pivot);
    if(r<s.inner || r>s.outer)return false;
    const rel=((tilt(s.pivot,hero)-s.angle)%Math.PI+Math.PI)%Math.PI;
    const lo=previous*Math.PI-.17,hi=u*Math.PI+.17;
    return [rel-Math.PI,rel,rel+Math.PI].some(a=>a>=lo && a<=hi);
  },
  draw(g,s,ink) {
    const live=g.phase==='active',a=s.angle+(live?Math.PI*g.elapsed/g.active:0);
    ink.rim(s.pivot,s.inner,22,0xa8f9ca,.32);
    ink.rim(s.pivot,s.outer,38,0xc1d9dd,.32);
    for(const side of [0,Math.PI]) {
      const heading=a+side;
      bar(ink,shift(s.pivot,heading,s.inner),shift(s.pivot,heading,s.outer),live?.6:.32,live?.34:.12,0xe4fcff,live?.83:.4);
      const tip=shift(s.pivot,heading,s.outer);
      bar(ink,tip,shift(tip,heading,-.6,.58),.28,.15,0x88c7e1,.5);
      if(!live)arc(ink,s.pivot,4.2,heading,heading+.75,0x9fbccc);
    }
  }
};

const drain = {
  id:202,name:'기가드레인',warning:1.65,duration:1.45,
  tell:'덩굴이 조이기 전에 흰 뿌리 원 밖으로',active:'덩굴이 연결되면 세레비가 체력을 흡수해요',
  init(g,s,hero,foe) {
    // Fly close enough to tether a distant trainer without spawning the cast off the arena.
    const reach=dist(foe,hero);
    s.pivot=insideArena(mix(foe,hero,Math.max(0,1-2.4/(reach||1))),g,1);
    s.vineRadius=4.45;s.hero=point(hero);s.broken=false;
  },
  hit(g,s,hero,u) {
    s.hero=point(hero);
    if(g.spent)return false;
    if(dist(s.pivot,hero)>s.vineRadius && !s.broken) {
      s.broken=true;g.bonus='덩굴 절단';
    }
    return !s.broken && u>=.55;
  },
  draw(g,s,ink) {
    const live=g.phase==='active',safe=s.broken;
    ink.rim(s.pivot,s.vineRadius,34,safe?0x989e78:0xc4ef9e,.29);
    if(!safe) {
      for(let i=0;i<10;i++) {
        const t=i/10,u=(i+1)/10;
        const a=mix(s.pivot,s.hero,t),b=mix(s.pivot,s.hero,u);
        const swing=ink.reduced?0:g.elapsed*3;
        a.x+=Math.sin(t*TAU+swing)*Math.sin(Math.PI*t)*.4;
        b.x+=Math.sin(u*TAU+swing)*Math.sin(Math.PI*u)*.4;
        bar(ink,a,b,live?.28:.15,.2,i%2?0x7ed371:0xbed37a,.72);
      }
      for(let k=0;k<3;k++) {
        const t=(k/3+(ink.reduced?0:g.elapsed*.7))%1,p=mix(s.hero,s.pivot,t);
        ink.block(p.x,p.z,.85,.38,.4,.28,0xc4ff82,1,.65);
      }
    }
  }
};

const rocks = {
  id:246,name:'원시의힘',warning:1.85,duration:2.65,
  tell:'떠오른 돌 세 개가 흰 길을 따라 차례로 굴러와요',active:'첫 바위가 지나간 길로 건너가세요',
  init(g,s,hero) {
    s.pivot=insideArena(hero,g,3.5);
    s.rails=[];
    for(let i=0;i<3;i++) {
      const a=s.angle+TAU*i/3;
      const from=stoneEnd(g,s.pivot,a+Math.PI,8);
      const to=stoneEnd(g,s.pivot,a,7.5);
      s.rails.push({from,to,wait:.55*i});
    }
  },
  hit(g,s,hero,u,previous) {
    return s.rails.some(({from,to,wait})=>{
      const last=previous*g.active-wait,now=u*g.active-wait;
      if(now<0 || last>1.5)return false;
      return segmentDistance(hero,mix(from,to,clamp(last/1.5)),mix(from,to,clamp(now/1.5)))<=1.3;
    });
  },
  draw(g,s,ink) {
    const live=g.phase==='active';
    ink.rim(s.pivot,.7,10,0xd3c9ae,.25);
    for(const [i,{from,to,wait}] of s.rails.entries()) {
      const t=live?g.elapsed-wait:-1;
      if(t>1.5)continue;
      const p=mix(from,to,clamp(t/1.5)),moving=t>=0;
      if(!moving) {
        for(let j=1;j<=9;j++)bar(ink,mix(from,to,(j-1)/9),mix(from,to,(j-.42)/9),.24,.1,0xf4dfb8);
        ink.rim(from,1.35,12,0xe8d6b8,.26);
      }
      const y=moving?.99:1.2+i*.13;
      const yaw=ink.reduced?.4:.45+Math.max(0,t)*2.5;
      ink.block(p.x,p.z,y,1.55,1.56,1.55,0x968b8b,yaw,.58);
      ink.block(p.x+.1,p.z+.09,y+.43,1.2,.98,1.14,0xb4a7a2,yaw+.53,-.3);
    }
  }
};

const techniques = {abyss:[aero,snow],rainbow:[blaze,steel],time:[drain,rocks]};

const currentSlot = g => g.artSlot ?? ((g.cycle-1)%3+1);
const technique = g => techniques[g.kind][currentSlot(g)-2];

function begin(g,hero,foe) {
  const move=technique(g);
  const entry={id:move.id,name:move.name,origin:{...foe},pivot:point(foe),angle:tilt(foe,hero)};
  g.openingArt=entry;g.castMoveId=move.id;g.strikeMoveId=move.id;g.baseY??=foe.y;
  g.phase='warning';g.elapsed=0;g.warn=move.warning;g.active=move.duration;
  g.spent=false;g.bonus='';g.concealed=false;g.pose={...foe};
  move.init(g,entry,hero,foe);
}
function step(g,dt,hero) {
  const s=g.openingArt,move=technique(g);
  if(g.phase!=='warning' && g.phase!=='active')return false;
  const prev=g.elapsed;
  g.elapsed+=dt;
  if(g.phase==='warning') {
    const u=ease(clamp(g.elapsed/g.warn));
    if(move===drain || move===steel) {
      const p=mix(s.origin,s.pivot,u);
      setPose(g,p,s.origin.y+(g.baseY+(move===steel?.55:.2)-s.origin.y)*u);
    }
    if(move===drain)s.hero=point(hero);
    if(move===aero)g.facingYaw=Math.PI/2-s.angle;
    if(g.elapsed>=g.warn){g.phase='active';g.elapsed=0;}
    return false;
  }
  const u=clamp(g.elapsed/g.active);
  const hit=move.hit(g,s,hero,u,clamp(prev/g.active)) && !g.spent;
  if(hit){g.spent=true;g.strikeMoveId=move.id;}
  if(move===steel)g.facingYaw=Math.PI/2-(s.angle+u*Math.PI);
  if(g.kind==='rainbow')g.pose.y=g.baseY-(g.air||0)*ease(u)+(move===steel?.55*(1-u):0);
  if(g.elapsed>=g.active) {
    g.phase='recovery';g.elapsed=0;
    g.pose.y=g.baseY-(g.kind==='rainbow'?(g.air||0):0);
  }
  return hit;
}
function cue(g) {
  const s=g.openingArt,move=technique(g);
  if(g.phase==='recovery')return g.bonus?'덩굴 절단 · 세레비에게 반격':'기술이 끝났습니다 · 반격하세요';
  if(move===drain && s.broken)return '덩굴이 끊어졌습니다 · 다시 접근하세요';
  return move.name+' · '+(g.phase==='warning'?move.tell:move.active);
}
function draw(g,ink) {
  const s=g.openingArt,move=technique(g);
  if(g.phase==='recovery') {
    ink.rim(g.pose,1.5,16,0xb7e9bc,.3);
    return;
  }
  move.draw(g,s,ink);
}
const controller={begin,step,cue,draw};

export function guardianOpeningArt(g) {
  if(g?.stage!==1 || !techniques[g.kind] || !technique(g))return null;
  return controller;
}
