const FUTURE_SIGHT = 248;
const MAGICAL_LEAF = 345;
const RECOVER = 105;
const BURST_RADIUS = 2.5;
const LEAF_WIDTH = .9;
const BURSTS = [.95, 2.15];
const GOLD_WINDOW = .85;
const TAU = 2 * Math.PI;

const purple = 0xd2abfc, red = 0xfa9d99, gold = 0xffdf83, green = 0xacf08d;
const point = p => ({x:p.x, z:p.z});
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const mix = (a,b,t) => ({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
const polar = (p,r,a) => ({x:p.x+r*Math.cos(a),z:p.z+r*Math.sin(a)});
const clamp = t => Math.max(0,Math.min(t,1));

function setBeat(g, beat, phase, duration, move) {
  g.chrono.beat = beat;
  g.phase = phase;
  g.elapsed = 0;
  g.castMoveId = move;
  if (phase === 'warning') g.warn = duration;
  if (phase === 'active') g.active = duration;
}

function begin(g, hero, foe) {
  // Breaking the rewind changes which threat arrives first in the next prophecy.
  const quickened = g.chrono?.locked === true;
  const spin = (g.cycle || 1)%2 ? 1 : -1;
  const bearing = Math.atan2(foe.z-g.center.z,foe.x-g.center.x);
  const departed = polar(g.center, g.radius*.48, bearing+spin*1.85);
  g.baseY ??= foe.y;
  g.pose = {...foe};
  g.bonus = '';
  g.spent = false;
  g.healAmount = 0;
  g.strikeMoveId = 0;
  g.concealed = false;
  g.chrono = {origin:point(foe), departed, fromY:foe.y, spin, quickened,
    marks:[point(hero),point(hero)], lastHero:point(hero), directions:[], reach:0, leafHit:false, bursts:0,
    recordedMove:null, damage:0, locked:false, restored:0, last:'',
    sealReady:Boolean(g.timeSealSolved && !g.timeSealSpent), sealActive:false};
  setBeat(g,'forecast','warning',2.05,FUTURE_SIGHT);
}

function aimLeaves(g, hero) {
  const p = g.chrono, origin=p.departed;
  const aim = Math.atan2(hero.z-origin.z,hero.x-origin.x);
  p.reach = Math.max(g.radius*1.6,Math.min(distance(hero,origin)+3,g.radius*2.4));
  p.directions = [-.50,0,.50].map(turn => aim+turn);
  setBeat(g,'leafTell','warning',1.2,MAGICAL_LEAF);
}

function reverse(g) {
  setBeat(g,'reverse','active',2.46,FUTURE_SIGHT);
}

function restore(g,hero) {
  const p = g.chrono;
  // The clock has stayed at the exact return location since the first cast.
  g.pose = {...p.origin,y:g.baseY};
  if (p.sealReady && !g.timeSealSpent) {
    p.sealActive=true;
    g.timeSealSpent=true;
    setBeat(g,'restore','warning',.95,RECOVER);
    return;
  }
  const walk = Math.max(0,distance(hero,p.origin)-2.3)/4.6;
  setBeat(g,'restore','warning',Math.max(2.3,walk+1.2),RECOVER);
}

function finish(g, locked) {
  const p = g.chrono;
  p.locked = locked;
  if (!locked) {
    p.restored = Math.floor(.6*p.damage);
    g.healAmount = p.restored;
  }
  g.bonus = locked ? '시간 고정' : '';
  g.pose = {...p.origin,y:g.baseY};
  setBeat(g,'finished','recovery',0,0);
}

// Called only for damage that actually reduced Celebi's HP. An early repeat is
// readable by Celebi, but a precisely timed basic attack is enough for any party.
function onStrike(g, hero, move, damage) {
  const p = g.chrono;
  if (!p || !Number.isFinite(damage) || damage<=0 || !Number.isInteger(move?.id) ||
      !['warning','active'].includes(g.phase)) return false;
  p.damage += damage;
  if (p.beat === 'restore' && !p.sealActive) {
    if (p.recordedMove!==move.id || g.elapsed>=g.warn-GOLD_WINDOW) {
      finish(g,true);
      return true;
    }
    p.last = 'repeat';
  }
  p.recordedMove ??= move.id;
  return false;
}

function segmentDistance(hero,from,to) {
  const dx=to.x-from.x, dz=to.z-from.z;
  const t=clamp(((hero.x-from.x)*dx+(hero.z-from.z)*dz)/(dx*dx+dz*dz || 1));
  return distance(hero,mix(from,to,t));
}

// Only the blade is dangerous. A player can pass behind it after the bright tip has gone by.
function blade(p,a,t) {
  const r=.4+(p.reach-.4)*clamp(t);
  return polar(p.departed,r,a);
}

function step(g, dt, hero) {
  if (g.phase !== 'warning' && g.phase !== 'active') return false;
  const p=g.chrono, previous=g.elapsed, fromHero=p.lastHero;
  p.lastHero=point(hero);
  g.elapsed += dt;
  switch (p.beat) {
    case 'forecast': {
      p.marks[1]=mix(fromHero,hero,clamp((g.warn-previous)/dt));
      const t=clamp(g.elapsed/g.warn), ease=t*t*(3-2*t);
      g.pose={...mix(p.origin,p.departed,ease),y:p.fromY+(g.baseY+.9-p.fromY)*ease};
      if (g.elapsed >= g.warn) {
        if (p.quickened) reverse(g);
        else aimLeaves(g,hero);
      }
      return false;
    }
    case 'leafTell':
      if (g.elapsed>=g.warn) setBeat(g,'leaves','active',1.48,MAGICAL_LEAF);
      return false;
    case 'leaves': {
      const contact = !p.leafHit && p.directions.some(a => {
        const from=blade(p,a,previous/g.active), to=blade(p,a,g.elapsed/g.active);
        return segmentDistance({x:0,z:0},{x:from.x-fromHero.x,z:from.z-fromHero.z},
          {x:to.x-hero.x,z:to.z-hero.z}) <= LEAF_WIDTH;
      });
      if (contact) {p.leafHit=true;g.strikeMoveId=MAGICAL_LEAF;}
      if (g.elapsed>=g.active) {
        if (p.quickened) restore(g,hero);
        else reverse(g);
      }
      return contact;
    }
    case 'reverse': {
      let hit=false;
      if (p.bursts<BURSTS.length && g.elapsed>=BURSTS[p.bursts]) {
        const mark=p.marks[1-p.bursts];
        const atBlast=mix(fromHero,hero,clamp((BURSTS[p.bursts]-previous)/dt));
        hit=distance(atBlast,mark)<=BURST_RADIUS;
        if (hit) g.strikeMoveId=FUTURE_SIGHT;
        p.bursts++;
      }
      if (g.elapsed>=g.active) {
        if (p.quickened) aimLeaves(g,hero);
        else restore(g,hero);
      }
      return hit;
    }
    case 'restore':
      if (g.elapsed>=g.warn) finish(g,p.sealActive);
      return false;
  }
  return false;
}

function cue(g) {
  const p=g.chrono;
  switch(p.beat) {
    case 'forecast': return p.sealReady ? '시간 봉인 준비 · 미래예지 표식을 흩으세요' : '미래예지 · 두 자리를 기록합니다. 이동해 폭발을 흩으세요';
    case 'leafTell': return '매지컬리프 · 세 잎날 사이로, 보라 시계는 피하세요';
    case 'leaves': return '매지컬리프 · 잎날이 지나간 뒤엔 궤도를 건널 수 있어요';
    case 'reverse': return p.bursts===0 ? '미래예지 역행 · 두 번째 자리부터 폭발!' :
      p.bursts===1 ? '미래예지 역행 · 첫 번째 자리가 곧 폭발!' : '시간이 접힙니다';
    case 'restore': {
      if(p.sealActive) return '시간 봉인 발동 · 첫 HP회복이 끊깁니다!';
      const amount=Math.floor(.6*p.damage);
      if (g.elapsed>=g.warn-GOLD_WINDOW) return '시곗바늘 일치! 아무 공격으로 HP회복 차단';
      if (p.recordedMove===null) return 'HP회복 · 처음 시계로 돌아온 세레비를 공격하세요';
      return p.last==='repeat' ? '같은 기술을 읽혔어요 · 바꾸거나 금빛 순간에 명중!' :
        'HP회복 +'+amount+' 예고 · 첫 공격과 다른 기술로 끊으세요';
    }
    case 'finished': return p.sealActive ? '시간 봉인이 HP회복을 끊었습니다 · 반격!' : p.locked ? '시간 고정! 되감기를 끊었습니다 · 반격' :
      p.restored ? '되감기 완료 · 저장된 피해 일부를 회복했습니다' : '되감기 완료 · 세레비가 숨을 고릅니다';
  }
  return '';
}

function number(p,n,color,{block},height=.34) {
  for(let i=0;i<n;i++)block(p.x+(i-(n-1)/2)*.48,p.z,height,.18,.14,.99,color);
}

function clock(p,r,hand,tint,paint) {
  const {block,rim}=paint;
  rim(p,r,24,tint,.27);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6, tip=polar(p,r-.14,a);
    block(tip.x,tip.z,.36,i%3===0?.38:.18,.12,.14,tint,-a);
  }
  const handTip=polar(p,(r-.28)/2,hand);
  block(handTip.x,handTip.z,.37,r-.28,.14,.13,tint,-hand);
}

function drawMark(g,i,paint) {
  const p=g.chrono, where=p.marks[i], turn=1-i;
  const exploded=p.beat==='reverse' && p.bursts>turn;
  if(exploded && g.elapsed>BURSTS[turn]+.25)return;
  const imminent=p.beat==='reverse' && p.bursts===turn;
  const tracking=p.beat==='forecast' && i===1;
  const tint=exploded?0xfff0ba:imminent?red:tracking?0xe7d6ff:purple;
  const {rim,block}=paint;
  rim(where,BURST_RADIUS,24,tint,.28+i*.09);
  // Record I and II are still distinguishable when both footprints overlap.
  number({x:where.x,z:where.z+(i===0?-.65:.65)},i+1,tint,paint,.48);
  if(imminent || exploded){
    const start=turn===0?0:BURSTS[0], progress=clamp((g.elapsed-start)/(BURSTS[turn]-start));
    rim(where,.4+(BURST_RADIUS-.4)*progress,16,tint,.39);
    if(exploded)for(let j=0;j<7;j++){
      const a=j*TAU/7, q=polar(where,1.45,a);
      block(q.x,q.z,.89,.4,1.15,.26,tint,-a,.32);
    }
  }
}

function draw(g, paint) {
  const p=g.chrono;
  if (!p || !['warning','active','recovery'].includes(g.phase)) return;
  const {block,rim,reduced}=paint;
  const returning=p.beat==='restore';
  const aligned=returning && (p.sealActive || g.elapsed>=g.warn-GOLD_WINDOW);
  const hand=returning?(-Math.PI/2-TAU*clamp((g.warn-g.elapsed-GOLD_WINDOW)/(g.warn-GOLD_WINDOW))):
    p.locked ? -Math.PI/2 : -Math.PI/2-(reduced?0:g.elapsed*.8);
  clock(p.origin,returning?2.05:1.35,hand,p.locked||aligned?gold:0xbac4ff,paint);
  if (p.beat==='finished') {
    if(p.locked)for(let i=0;i<4;i++){
      const a=i*Math.PI/2, q=polar(p.origin,1.65,a);
      block(q.x,q.z,.58,.24,.68,.24,gold,.78);
    }
    return;
  }
  if (returning) {
    if(aligned)rim(p.origin,2.36,24,gold,.35);
    else for(let i=1;i<=8;i++){
      const q=mix(p.origin,p.departed,i/9);
      block(q.x,q.z,.49,.24,.14,.24,purple,.78);
    }
    return;
  }
  if (!p.quickened || p.bursts<2) for(let i=0;i<2;i++)drawMark(g,i,paint);
  if (p.beat!=='leafTell' && p.beat!=='leaves') return;
  for(const a of p.directions){
    for(let j=1;j<=7;j++){
      const t=j/7, q=blade(p,a,t);
      if(p.beat==='leaves' && t<g.elapsed/g.active-.04) continue;
      block(q.x,q.z,.29,.64,.11,.19,0x7fcb8d,-a);
    }
    const t=p.beat==='leafTell'?0:clamp(g.elapsed/g.active), head=blade(p,a,t);
    // The stem and paired leaflets point along the actual collision trajectory.
    block(head.x,head.z,.98,1.52,.21,.21,0xffeba6,-a);
    for(const s of [-1,1]){
      const wing=polar(head,.38,a+s*1.9);
      block(wing.x,wing.z,.93,.84,.22,.38,green,-a+s*.46);
    }
  }
}

export const timeFinale={begin,step,cue,draw,onStrike};
