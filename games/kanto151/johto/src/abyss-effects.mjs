const TAU=2*Math.PI;
const ice=0x95e7fa, spindrift=0xe8fff8, deep=0x185684, teal=0x34b5c3;
const silver=0xe2f8ff, steel=0x6f8fae, gold=0xffca72;
const clamp=n=>Math.max(0,Math.min(1,n));
const gap=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const point=(x,z,y=0)=>({x,z,y});
const at=(p,a,d,side=0,y=.14)=>point(p.x+d*Math.cos(a)-side*Math.sin(a),p.z+d*Math.sin(a)+side*Math.cos(a),y);
const polar=(p,r,a,y)=>at(p,a,r,0,y);
const withY=(p,y)=>point(p.x,p.z,y);
const scale=(p,g,fx)=>Math.max(.22,(p.y??g.baseY??fx.ground)-fx.ground);
const clock=(g,fx)=>fx.reduced?0:g.elapsed;
function slice(start,end,n,fn) {return Array.from({length:n+1},(_,i)=>fn(start+(end-start)*i/n,i));}

function guide(fx,c,a,half,r,color) {
  if(!fx.bossHints)return;
  for(const sign of [-1,1]) {
    const heading=a+sign*half;
    fx.stroke(polar(c,1.4,heading,.18),polar(c,r,heading,.18),.065,color,.64);
    const p=polar(c,r*.77,heading,.16);
    fx.shard(p,.27,.89,color,.79,{lean:.095*sign,yaw:heading});
    fx.flare(withY(p,1.02),.42,color,.38);
  }
}
// Split at the exact safe bearings. Every face, including the white water under
// the curling lip, is tessellated inside its own interval.
function breakerArcs(center, half, sluice) {
  const openings=[[center,half]];
  if(sluice!=null)openings.push([sluice,.57]);
  const cuts=[0,TAU];
  for(const [a,w] of openings)for(const sign of [-1,1])cuts.push(((a+sign*w)%TAU+TAU)%TAU);
  cuts.sort((a,b)=>a-b);
  const arcs=[];
  for(let i=1;i<cuts.length;i++){
    const lo=cuts[i-1],hi=cuts[i],mid=(lo+hi)*.5;
    if(hi-lo>.001&&!openings.some(([a,w])=>gap(mid,a)<w))arcs.push([lo,hi]);
  }
  return arcs;
}
function water(g,fx,c,r,gapAngle,half,sluice,live) {
  const time=clock(g,fx),size=clamp(r/2.7),arcs=breakerArcs(gapAngle,half,sluice);
  const front=(a,depth,h)=>polar(c,Math.max(.08,r+depth*size),a,.14+size*h);
  const swell=a=>.5+.5*Math.cos(5*a+.55*Math.sin(3*a)-time*1.65);
  const waveHeight=a=>.94+2.08*swell(a)**1.7+.17*Math.sin(11*a+time*2);
  for(const [lo,hi] of arcs){
    const count=Math.max(2,Math.ceil((hi-lo)*(fx.reduced?9:13)));
    const angles=slice(lo,hi,count,x=>x);
    if(!live){
      const ridge=angles.map(a=>front(a,0,.10));
      fx.ribbon(ridge,.20,0x8dd2dd,.72);
      for(let k=0;k<count;k+=4){
        const a=angles[k],b=angles[Math.min(k+2,count)];
        fx.sheet([front(a,-.62,.04),front(b,-.62,.04)],[front(a,0,.13),front(b,0,.13)],0x1c5e92,0x7ee2e1,.66);
      }
      continue;
    }
    // A cross-section curls forward into open air. The lip hangs in front of a
    // dark pocket and pitches farther over the water only at the growing peak.
    const row=(depth,height,overhang=0)=>angles.map(a=>
      front(a,depth+overhang*swell(a),waveHeight(a)*height));
    const back=row(-1.80,.015),shoulder=row(-.94,.43),crown=row(-.38,.91);
    const roll=row(.11,1,.32),lip=row(.43,.92,.36),curl=row(.47,.68,.44);
    const pocket=row(-.27,.48,.15),heel=row(.0,.21),toe=row(.94,.025);
    fx.sheet(back,shoulder,0x0b476e,0x237b9d,.87);
    fx.sheet(shoulder,crown,0x276c9a,0x47becc,.95);
    fx.sheet(crown,roll,0x3ab7c9,0xaff5df,.99);
    fx.sheet(toe,heel,0x3daeb9,0x12628a,.92);
    fx.sheet(heel,pocket,0x125d83,0x08395e,.95);
    fx.sheet(pocket,curl,0x103a60,0x47b9be,.91);
    fx.sheet(roll,lip,0xdbfff2,0x86e7dc,.99);
    fx.sheet(lip,curl,0x92e7dd,0x5ac8c8,.94);
    const safeWidth=(a,width)=>Math.min(width,1.1*Math.max(.001,r-1.8)*Math.sin(Math.min(a-lo,hi-a,1.4)));
    const teeth=Math.max(1,Math.round((hi-lo)*2.8));
    for(let k=0;k<teeth;k++){
      const span=(hi-lo)/teeth,mid=lo+span*(k+.5),peak=swell(mid),h=waveHeight(mid);
      // Scalloped foam clings to the forward lip. Interlocking sacs drain in
      // long fingers and leave dark holes, so the surf does not read as a wall.
      const half=span*(.34+.12*peak);
      const lace=(edge)=>slice(-1,1,10,q=>{
        const a=mid+q*half,bell=Math.sqrt(Math.max(0,1-q*q));
        const scallop=.5+.5*Math.cos(q*Math.PI*3.6+.8*Math.sin(k+q)-time*1.9);
        const pour=bell*(.11+(.09+.23*peak)*scallop);
        return front(a,.19+.33*swell(a)+(edge?(.32+pour*.81)*bell:0),
          waveHeight(a)*(1.005-(edge?pour:.022*bell)));
      });
      const top=lace(false),bottom=lace(true);
      fx.sheet(top,bottom,0xf6ffea,0xb7e8dc,.91);
      fx.ribbon(bottom,.085,0xe5f9e9,.83,{taper:.58});
      fx.trail('water',top.slice(2,-2),Math.min(safeWidth(mid,.27),.12+.15*peak),0xe8fff1,.62,{taper:.62,seed:k});
      // Narrow streams curve across the inner face; the two descending forks
      // spring off the roof at slightly different times.
      for(let arm=0;arm<2;arm++){
        const sign=arm===0?-1:1;
        const path=slice(0,1,6,q=>{
          const a=mid+span*(sign*.16+q*.12+.055*Math.sin(q*Math.PI));
          return front(a,-1.42+q*1.29,waveHeight(a)*(.09+.81*q)+.05);
        });
        fx.ribbon(path,.092+.055*peak,0x79cbd2,.66,{taper:.74});
        if(arm===0)fx.ribbon(path.slice(3),.061,0xe1f6ed,.79,{taper:.94});
      }
      if(peak>.44){
        for(let speck=0;speck<4;speck++){
          const spin=(k*.67+speck*.194+time*.88)%1;
          const a=mid+span*(speck-2)*.092;
          const spray=front(a,.43+peak*.38+spin*(.56+.11*speck),h*(.93+.27*Math.sin(Math.PI*spin)-.15*spin));
          const w=safeWidth(a,.072+.054*(1-spin)+.024*(speck%2));
          fx.shard(spray,w,1.62*w,0xdff9ef,.94*(1-.55*spin),{yaw:a,lean:.53});
          if(speck===2){
            const mist=safeWidth(a,.65);
            fx.flare(spray,.43*mist,0xb6e8dd,.50*(1-spin));
          }
        }
      }
    }
  }
  guide(fx,c,gapAngle,half,g.radius-.3,spindrift);
}
function spentSurf(g,fx){
  const life=clamp(g.elapsed/.78);
  if(life===1)return false;
  const motion=fx.reduced?.40:life;
  const foam=(a,r,y)=>polar(g.center,r,a,y);
  // The last breaker drains at the rim. Short broken streaks retreat over
  // their own wet ground, leaving the middle clear as Lugia settles.
  for(const [lo,hi] of breakerArcs(g.gap,g.halfGap,null)){
    const count=Math.max(1,Math.ceil((hi-lo)*1.7));
    for(let i=0;i<count;i++){
      const span=(hi-lo)/count,mid=lo+span*(i+.50);
      const width=span*(.26-.11*motion);
      const radius=g.wave-.62-.17*Math.sin(mid*4)-motion*(.53+.24*Math.cos(mid*3));
      const ridge=slice(-1,1,5,u=>{
        const belly=1-u*u;
        return foam(mid+u*width,radius+.28*belly,.19+belly*(.78-.66*motion));
      });
      const wash=ridge.map((p,k)=>foam(mid+(k/5*2-1)*width,radius-.51,.15));
      fx.sheet(wash,ridge,0x337b9d,0x9adcd6,.59*(1-life));
      fx.ribbon(ridge,.13,0xd0ece0,.77*(1-life),{taper:.84});
    }
  }
  return true;
}
function vacuum(g,fx,s) {
  const live=g.phase==='active',time=clock(g,fx),u=clamp(g.elapsed/(live?g.active:g.warn));
  const reach=live?s.length*clamp(u*2.1):s.length;
  const c=s.pivot,angle=s.angle;
  for(const sign of [-1,1]){
    const end=at(c,angle,reach,sign*(.85+.14*reach),.16);
    fx.stroke(at(c,angle,0,sign*.85,.16),end,live?.10:.085,0x95dce4,live?.64:.85);
  }
  // Start at the articulated mouth, often several metres in front of the
  // collision origin. A single flight axis avoids doubling back into the body.
  const mouth=fx.anchor?.('jaw')??at(c,angle,.85,0,scale(g.pose||s.origin,g,fx)+2.2);
  const ux=Math.cos(angle),uz=Math.sin(angle);
  const mouthAlong=(mouth.x-c.x)*ux+(mouth.z-c.z)*uz;
  const travel=Math.max(.1,s.length-mouthAlong);
  const len=Math.max(0,reach-mouthAlong);
  const end=at(c,angle,s.length,0,2.05);
  function cross(d,r,phi){
    const q=d/travel,side=Math.cos(phi)*r;
    return point(mouth.x+(end.x-mouth.x)*q-uz*side,mouth.z+(end.z-mouth.z)*q+ux*side,
      Math.max(.18,mouth.y+(end.y-mouth.y)*q+Math.sin(phi)*r*.66));
  }
  if(!live){
    const charge=.25+.75*u,handL=fx.anchor?.('hand_left'),handR=fx.anchor?.('hand_right');
    for(const [sign,hand] of [[-1,handL],[1,handR]]){
      const start=hand??at(c,angle,-.4,sign*3.1,mouth.y+1.0);
      const path=slice(0,1,12,t=>{
        const p=at(mouth,angle,-Math.sin(t*Math.PI)*1.2,sign*.56*Math.sin(t*TAU),mouth.y);
        return point(start.x*(1-t)+p.x*t,start.z*(1-t)+p.z*t,start.y*(1-t)+p.y*t+.72*Math.sin(t*Math.PI));
      });
      fx.trail('pressure',path,.70+.42*charge,0x537f9c,.86,{taper:.40,seed:sign+2});
      const lit=path.map((p,k)=>withY(p,p.y+.11*Math.sin(k*Math.PI/12)));
      fx.trail('pressure',lit,.37+.24*charge,0xd9fff1,.98,{taper:.80,seed:sign+2});
      // Repeat the inward motion along the feather; both streams terminate
      // on the animated jaw even as Lugia banks.
      const cursor=fx.reduced?.62:(time*1.25+sign*.21+1)%1;
      const i=Math.min(11,Math.floor(cursor*12)),f=cursor*12-i,p=path[i],q=path[i+1];
      const eddy=point(p.x+(q.x-p.x)*f,p.z+(q.z-p.z)*f,p.y+(q.y-p.y)*f);
      fx.stamp('pressure',eddy,1.35,.74,0xbdfff1,.90,{angle:sign*.65,seed:sign+3});
    }
    const radius=.56+.61*charge;
    for(let i=0;i<3;i++){
      const phi=i*TAU/3+time*2.2;
      const rim=slice(0,1,12,q=>cross(.02+q*.76,radius*(1+.25*Math.sin(q*Math.PI)),phi+q*1.75));
      const bevel=slice(0,1,12,q=>cross(.02+q*.36,radius*(.41+.30*Math.sin(q*Math.PI)),phi+q*1.75));
      fx.sheet(bevel,rim,0x244269,0x9ee8cb,.95);
      fx.trail('pressure',rim,.35,spindrift,.98,{taper:.75,seed:i});
    }
    fx.stamp('pressure',mouth,2.0+charge*.92,1.64+charge*.91,0xe9fff5,.98,{angle:time*.8});
    fx.flare(cross(.12,0,0),.48+.88*charge,0xa7fbde,.75);
    return;
  }
  if(len<.08){fx.flare(mouth,.72,spindrift,.88);return;}
  const fade=1-.46*clamp((u-.76)/.24);
  const radius=d=>Math.max(.49,Math.min(.85+.14*(mouthAlong+d),.56+d*.235));
  // The thin central jet runs straight from the beak; most of the silhouette
  // comes from the split bow shocks and the cut ribbon of air around this axis.
  for(let face=0;face<6;face++){
    const line=i=>slice(0,1,12,q=>{
      const d=len*q,phi=TAU*i/6+q*.50;
      return cross(d,radius(d)*(.35+.13*Math.sin(Math.PI*q)),phi);
    });
    const tones=[0x2e667c,0x3795a0,0x8ed6be,0x7bc4c3,0x426f94,0x344467];
    fx.sheet(line(face),line(face+1),tones[face],tones[(face+1)%6],.44*fade);
  }
  // Two flat-edged opposing streams corkscrew down the jet. The dark exposed
  // underside and the pale folded-over edge stay readable on sea and sand.
  for(let lane=0;lane<2;lane++){
    const base=lane*Math.PI-time*3.1;
    const edge=(fold,underside)=>slice(0,1,26,q=>{
      const d=len*q,r=radius(d),theta=base+d*.43;
      return cross(d,r*(underside?.56:fold?.78:.96),theta+(fold?.48:underside?.94:0));
    });
    const out=edge(false,false),ridge=edge(true,false),inside=edge(false,true);
    fx.sheet(out,ridge,0xc2eadb,0x77c6be,.72*fade);
    fx.sheet(ridge,inside,0x31879a,0x23395f,.69*fade);
    fx.trail('pressure',out,.45+.27*lane,0xf3fff1,.90*fade,{taper:.46,seed:lane*.8});
  }
  function bow(d,strength,seed){
    if(d<.65)return;
    const rad=radius(d)*strength,back=Math.min(d*.75,rad*1.48);
    for(let petal=0;petal<3;petal++){
      const phi=petal*TAU/3+seed*.31-time*.47;
      const rim=(offset,factor,turn)=>slice(0,1,16,q=>{
        const swell=Math.sin(q*Math.PI),curvature=.29+.71*swell;
        return cross(d-back*(offset*curvature+.48*(1-swell)*(1-q)),rad*factor*(.68+.32*swell),phi+q*1.90+turn*swell);
      });
      const tip=rim(0,.28,0),outer=rim(.58,1,.05),tail=rim(1,.84,.22);
      fx.sheet(tip,outer,0x1f5677,0x8fd4c7,.38*fade);
      fx.sheet(outer,tail,0xd4f8e7,0x376879,.68*fade);
      fx.trail('pressure',outer,Math.min(.86,.23+.15*rad),0xf2ffea,.93*fade,{taper:.66,seed:petal+seed});
      // Frayed condensation along the rim stretches out behind the leading
      // edge. Each streamer lifts away at a slightly different angle.
      for(let strand=0;strand<3;strand++){
        const atPhi=phi+.37+.49*strand,rimD=d-back*(.34+.20*Math.sin(atPhi));
        const flight=slice(0,1,11,q=>cross(Math.max(0,rimD-back*q*(.56+.31*strand)),
          rad*(.81+.19*Math.sin(q*Math.PI)),atPhi+q*(.53+.22*strand)));
        fx.ribbon(flight,.13+.07*(1+strand%2),0xd6f6e6,.63*fade,{taper:.97});
      }
    }
  }
  bow(len,1,0);
  const pulse=fx.reduced?.56:(time*1.15+.12)%1;
  if(len>5)bow(len*(.18+.63*pulse),.87,1.4);
  // Low, forked wakes connect the airborne release to both edges of the lane.
  // They fan sideways behind the current front, never ahead of the hit test.
  for(const sign of [-1,1]){
    const stations=3;
    for(let k=0;k<stations;k++){
      const q=.14+.78*((k+pulse)/stations),d=len*q;
      const spread=radius(d);
      const swept=slice(0,1,8,h=>at(c,angle,mouthAlong+d-Math.min(d,2.8)*h,
        sign*spread*(.56+.42*Math.sin(h*Math.PI*.5)),.13+.58*Math.sin(h*Math.PI)));
      fx.trail('pressure',swept,.44+.26*q,0x9ec3c2,.76*fade,{taper:.84,seed:k+sign});
    }
  }
  fx.stamp('pressure',mouth,2.2,1.8,0xc5fff0,.91*fade,{angle:time});
  fx.flare(cross(.20,0,0),1.10,0xb4f9df,.80*fade);
}
function settlingAir(g,fx,s){
  const t=clamp(g.elapsed/.50);
  if(t===1)return false;
  const atEnd=at(s.pivot,s.angle,s.length,0,.2);
  for(let i=0;i<7;i++){
    const a=s.angle+TAU*i/7,progress=fx.reduced?.42:t;
    const line=slice(0,1,6,q=>at(atEnd,a,(.55+progress*1.4+q*1.4),q*q*.53,.22+Math.sin(q*Math.PI)*.36));
    fx.trail('pressure',line,.60,0xc5ded6,(1-t)*.80,{taper:.90,seed:i});
  }
  return true;
}
function blizzard(g,fx,s) {
  const live=g.phase==='active',t=clock(g,fx),a=s.angle;
  const shelters=s.pillars;
  const sheltered=p=>shelters.some(c=>{
    const x=p.x-c.x,z=p.z-c.z,along=x*Math.cos(a)+z*Math.sin(a);
    return along>=.4 && along<=5.2 && Math.abs(-x*Math.sin(a)+z*Math.cos(a))<=1.6;
  });
  for(const p of shelters) {
    const base=withY(p,.15);
    fx.disc(base,1.14,deep,.36);
    fx.shard(base,1.02,3.35,0x3f9dc5,.95,{yaw:a+.55,lean:.10});
    fx.shard(at(p,a,.08,.17,.24),.62,3.34,ice,.83,{yaw:a,lean:.10});
    fx.shard(at(p,a,-.26,.67,.19),.47,1.9,0x81dbe5,.96,{yaw:a+.8,lean:.39});
    fx.shard(at(p,a,-.15,-.81,.15),.44,1.47,0x66b6d3,.90,{yaw:a-.5,lean:-.28});
    fx.stroke(at(p,a,-.75,.14,.35),at(p,a,-.05,.18,3.38),.09,0xebffff,.83);
    fx.flare(at(p,a,.14,.18,3.50),.42,spindrift,.69);
    if(!fx.bossHints)continue;
    const rail=(d,side)=>at(p,a,d,side,.14);
    for(const lane of [-.95,0,.95])fx.stroke(rail(.4,lane),rail(5.2,lane),.24,0x75c8bf,.28);
    for(const sign of [-1,1])fx.stroke(rail(.4,sign*1.6),rail(5.2,sign*1.6),.11,0x91f0ca,.92);
    fx.stroke(rail(5.2,-1.6),rail(5.2,1.6),.075,0x91f0ca,.72);
  }
  for(let i=0;i<(live?43:20);i++) {
    const lane=((i*.61803398875)%1-.5)*g.radius*1.84;
    const offset=((i*.37+t*(live?.73:.22))%1-.5)*g.radius*1.86;
    const len=live?1.25+(i%3)*.55:.95;
    const h=.49+((i*7)%10)*.11;
    const from=at(g.center,a,offset,lane,h),to=at(g.center,a,offset+len,lane-.16,h-.22);
    const middle=at(g.center,a,offset+len*.5,lane-.08,h-.08);
    if(sheltered(from)||sheltered(middle)||sheltered(to))continue;
    if(live && i%4===1){
      // Thin fins of snow form in the wind, then disappear behind the shelter.
      const mids=slice(0,1,6,u=>at(g.center,a,offset+u*len,lane-u*.16,h-.22*u));
      const skirt=mids.map((p,k)=>withY(p,p.y+.53*Math.sin(Math.PI*k/6)));
      fx.sheet(mids,skirt,0x427092,0xa0d8dc,.61);
      fx.ribbon(skirt,.075,0xd7f3f5,.77,{taper:.85});
    }
    fx.stroke(from,to,live?.10:.065,i%5===0?0xb2d7ff:spindrift,live?.8:.57,{taper:.2});
    if(live && i%4===0)fx.shard(middle,.13,.33,ice,.88,{yaw:a,lean:.92});
  }
}
function rock(g,fx,p,gate,focus) {
  const c=gate?teal:gold,tint=gate?0x537a8d:0x73594f;
  fx.disc(withY(p,.13),1.5,tint,.36);
  for(const sign of [-1,1]) {
    const h=p.broken?.55:gate?2.36:1.76;
    fx.shard(point(p.x+sign*.65,p.z,.14),gate?.69:.79,h,tint,.98,{yaw:sign*.6,lean:gate?.045:sign*.23});
    fx.shard(point(p.x+sign*.72,p.z-.12,.24),.39,h*.92,c,.9,{yaw:.8,lean:gate?.035:sign*.23});
  }
  if(gate) {
    if(!p.broken) {
      for(const y of [.89,1.36,1.77])fx.stroke(point(p.x-.78,p.z,y),point(p.x+.78,p.z,y+.06),.19,c,.96);
      fx.stroke(point(p.x-.80,p.z,2.10),point(p.x+.80,p.z,2.10),.28,0xcae5dc,.93);
    }
  } else {
    fx.shard(withY(p,.17),p.broken?.54:.81,p.broken?1.1:2.8,0xd59455,.98,{yaw:.82,lean:-.15});
    fx.stroke(point(p.x-.36,p.z+.32,.49),point(p.x+.18,p.z+.14,p.broken?1.1:2.73),.10,0xffecae,.91,{glow:true});
  }
  if(fx.bossHints&&focus) {
    fx.ring(withY(p,.19),1.55,.14,c,.92,{y:.19});
    fx.flare(withY(p,p.broken?.80:2.11),.66,c,.61);
  }
}
function wreck(fx,p,t,gate) {
  const u=clamp(t);
  for(let i=0;i<11;i++) {
    const a=i*2.39996,d=.7+u*(1.1+(i%3)*.43),h=.18+Math.sin(Math.PI*u)*(.9+(i%4)*.36);
    fx.shard(polar(p,d,a,h),.23+(i%2)*.11,.42+(i%3)*.15,gate?0x6eaeae:0xd5a16a,(1-u)*.95,
      {yaw:a+u,lean:.63*Math.sin(a+u)});
  }
  fx.ring(withY(p,.22),.58+u*2.5,.19,gate?0xa1f9ef:0xffda99,(1-u)*.78,{y:.25});
}
function metallic(g,fx,r) {
  const a=Math.atan2(r.dir.z,r.dir.x),live=r.beat==='dive',locked=r.beat==='locked'||live;
  const edge=locked?0xffb58b:0xa5c7d3;
  for(const sign of [-1,1]) {
    fx.stroke(at(r.origin,a,.10,sign*1.45,.19),at(r.origin,a,r.travel,sign*1.45,.19),locked?.15:.095,edge,.9);
  }
  for(let i=1;i<=5;i++) {
    const d=r.travel*i/6;
    for(const sign of [-1,1])fx.stroke(at(r.origin,a,d-.5,sign*.28,.24),at(r.origin,a,d+.12,0,.24),.12,edge,.9);
  }
  const pos=g.pose,y=scale(pos,g,fx);
  const sweep=live?1.0:locked?.74:.42;
  for (const sign of [-1,1]) {
    const feather=(f,back,h)=>at(pos,a,back,sign*f,y+h);
    if(live||locked){
      const hand=fx.anchor?.(sign<0?'hand_left':'hand_right');
      const span=(live?1:.72),root=hand??feather(1.05,.05,.69);
      const blade=(back,side,lift)=>at(root,a,back,sign*side*span,root.y+lift);
      const edge=[root,blade(.18,1.00,.16),blade(-.09,2.02,.33),blade(-.72,2.82,.46)];
      const bevel=[root,blade(-.20,1.08,.27),blade(-.57,2.00,.39),edge[3]];
      const sweep=[root,blade(-.83,1.02,.05),blade(-.74,2.08,.18),edge[3]];
      fx.sheet(sweep,bevel,0x345379,0x8ebddb,.90);
      fx.sheet(bevel,edge,0x8c9fae,0xe8f4e8,.96);
      fx.ribbon(edge,.11,silver,.86,{taper:.79});
    }
    fx.ribbon([feather(.58,.22,.55),feather(1.5,.09,.74),feather(2.83,-.42,1.1),
      feather(3.65,-.91,1.34)],.26,silver,sweep,{glow:true,taper:1});
    for(let i=0;i<4;i++) {
      const span=1.1+i*.60;
      fx.ribbon([feather(span,.06,.67+i*.14),feather(span+.22,-.31,.61+i*.14),
        feather(span+.62,-1.02-i*.11,.53+i*.18)],.23,i%2===0?silver:steel,sweep,{taper:1});
    }
    if(live) {
      const tail=Math.min(4.4,r.travel*clamp(g.elapsed/g.active));
      const trail=slice(0,1,8,u=>feather(1.75+.69*u,-tail*u-.34,.72+Math.sin(u*Math.PI)*.48));
      const trailing=trail.map((p,i)=>at(p,a,-tail*.37*Math.sin(Math.PI*i/8),sign*.48*Math.sin(Math.PI*i/8),p.y+.14));
      fx.sheet(trailing,trail,0x426c91,0xafdcdf,.68);
      fx.ribbon(trail,.16,0xc7f2f4,.82,{taper:1});
      fx.ribbon(slicewake(sign),.20,teal,.70,{taper:1});
    }
  }
  function slicewake(sign) {
    const tail=Math.min(4,r.travel*clamp(g.elapsed/g.active));
    return slice(0,1,8,u=>at(pos,a,-tail*u,sign*(.64+u*1.55),.26+Math.sin(u*Math.PI)*.23));
  }
}
function finale(g,fx) {
  const r=g.reef;
  const attack=['aim','locked','dive'].includes(r.beat);
  for(const [name,p] of Object.entries(r.rocks))rock(g,fx,p,name==='sluice',attack && r.target===name);
  const opened=r.rocks.sluice.broken;
  if(opened)guide(fx,r.origin,r.channelAngle,.57,g.radius-.3,0x71e5ba);
  if(attack){metallic(g,fx,r);return;}
  if(r.beat==='swell'||r.beat==='surge') {
    if(r.outcome==='breached' && r.beat==='swell' && g.elapsed<.76)wreck(fx,r.rocks.sluice,fx.reduced?.54:g.elapsed/.76,true);
    const live=r.beat==='surge';
    water(g,fx,r.origin,live?Math.max(.28,r.wave):g.radius*.66,r.gapAngle,.38,opened?r.channelAngle:null,live);
  } else if(r.beat==='recovery' && r.outcome==='shattered' && g.elapsed<.85) {
    wreck(fx,r.rocks.resonator,fx.reduced?.56:g.elapsed/.85,false);
  }
}

export function drawAbyssEffects(g,fx) {
  if(g?.kind!=='abyss'||!['warning','active','recovery'].includes(g.phase))return false;
  if(g.stage===2 && g.reef){finale(g,fx);return true;}
  if(g.stage!==1)return false;
  if(g.phase==='recovery'){
    if(g.castMoveId===57&&Number.isFinite(g.wave)&&Number.isFinite(g.gap))return spentSurf(g,fx);
    return g.openingArt?.id===177 && settlingAir(g,fx,g.openingArt);
  }
  if(g.castMoveId===177 && g.openingArt?.id===177){vacuum(g,fx,g.openingArt);return true;}
  if(g.castMoveId===59 && g.openingArt?.id===59){blizzard(g,fx,g.openingArt);return true;}
  if(g.castMoveId===57 && Number.isFinite(g.gap)) {
    const live=g.phase==='active';
    water(g,fx,g.center,live?g.wave:g.radius*.65,g.gap,g.halfGap,null,live);return true;
  }
  return false;
}
