// The forest records a position as a pressed leaf. When the spell runs backward
// the leaf comes off the ground and opens, keeping both numbered footprints legible.
const TAU=2*Math.PI;
const clamp=n=>Math.max(0,Math.min(1,n));
const at=(p,y)=>({x:p.x,z:p.z,y});
const radial=(p,r,a,y)=>({x:p.x+r*Math.cos(a),z:p.z+r*Math.sin(a),y});
const along=(p,a,r,s,y)=>({x:p.x+Math.cos(a)*r-Math.sin(a)*s,z:p.z+Math.sin(a)*r+Math.cos(a)*s,y});
const lerp=(a,b,t)=>a+(b-a)*t;
const forest=0x368e65, jade=0x84e6a1, young=0xe8ffb3, ivory=0xfff1bf;
const bronze=0x987b4a, brass=0xe8b468, lilac=0xbf86ee, night=0x4f4279, aqua=0x98f6d6;
const gold=0xffcf53, ember=0xfd917b;
const bark=0x493c46, plum=0x523469, iris=0xb17aec, seaGlass=0x74d7c7, moss=0x267452;
const ease=t=>{t=clamp(t);return t*t*(3-2*t);};

function dial(p,r,a,color,fx,full=false) {
  fx.ring(p,r,.083,color,.9,{y:.15});
  const n=full?12:8;
  for(let i=0;i<n;i++){
    const t=TAU*i/n-Math.PI/2,long=i%(full?3:2)===0;
    fx.stroke(radial(p,r*.94,t,.19),radial(p,r*(long?.66:.8),t,.2),long?.082:.04,color,.86);
  }
  fx.stroke(at(p,.24),radial(p,r*.82,a,.25),.09,color,.98,{taper:.45});
  fx.stroke(at(p,.235),radial(p,r*.56,-Math.PI/2,.235),.125,brass,.9,{taper:.35});
}

function leaf(p,a,length,half,color,fx,{rise=.30,bank=.12,shade=moss,vein=young,opacity=1}={}) {
  const mid=[],left=[],right=[];
  for(let k=0;k<=6;k++){
    const u=k/6, profile=Math.sin(Math.PI*Math.pow(u,.82)), y=p.y+rise*u;
    const curl=half*.28*u*u;
    mid.push(along(p,a,length*u,curl,y+half*.31*profile));
    left.push(along(p,a,length*u,curl-half*profile,y-bank*profile));
    right.push(along(p,a,length*u,curl+half*profile,y+bank*profile));
  }
  fx.sheet(left,mid,shade,color,opacity);
  fx.sheet(mid,right,color,shade,opacity*.94);
  fx.ribbon(mid,Math.max(.07,half*.21),vein,opacity,{taper:.74});
  for(const k of [1,3])for(const edge of [left,right]){
    fx.stroke(mid[k],edge[k+1],Math.max(.035,.10*half),vein,opacity*.83,{taper:.30});
  }
}

function sprout(p,growth,fx) {
  const top={x:p.x+.15,z:p.z,y:.55+growth*.96};
  const stem=[at(p,.09),{x:p.x-.22,z:p.z+.08,y:.45},top];
  fx.ribbon(stem,.24,bark,.98,{taper:.47});
  fx.ribbon(stem,.12,jade,.94,{taper:.5});
  leaf(top,-2.7,.63+growth*.66,.24+growth*.15,jade,fx,{rise:.57,bank:.24});
  leaf(at(top,top.y-.24),.42,.73+growth*.43,.32,young,fx,{rise:.45,bank:-.18});
  leaf(at(p,.12),2.58,.60,.23,forest,fx,{rise:.18});
  fx.flare(at(top,top.y+.22),.45,young,.67);
}

function falsePortal(p,u,fx) {
  fx.ring(p,2.8,.105,ember,.91,{y:.17});
  // The broken branches look like a damaged clock face before the shock.
  for(let i=0;i<4;i++){
    const a=i*TAU/4+.32, distal=radial(p,1.1+u*1.5,a,.15);
    fx.ribbon([at(p,.19),radial(p,.51,a-.25,.22),radial(p,.84,a+.18,.2),distal],
      .16,0xe4b7ef,.93,{taper:.17});
    if(u<.85){
      const height=fx.reduced?.45:.28+Math.sin(u*Math.PI)*1.45;
      const flake=radial(p,.47+1.3*u,a,height);
      leaf(flake,a+.43,.77,.28,brass,fx,{rise:.48-u*.51,bank:.22,shade:plum,vein:lilac,opacity:.90-u*.61});
    }
  }
  fx.flare(at(p,.52),1.2,0xfce0dd,.42*(1-u));
}

function splitArt(g,fx) {
  if(!g.sites || g.sites.length!==3)return false;
  if(g.phase==='recovery') {
    sprout(g.pose,1,fx);
    return true;
  }
  const live=g.phase==='active';
  for(const [i,p] of g.sites.entries()) {
    if(live && i!==g.real) {
      falsePortal(p,clamp(g.elapsed/g.active),fx);
      continue;
    }
    if(!live)fx.ring(p,2.8,.075,night,.9,{y:.1});
    if(i===g.real) {
      // The mesh clone remains at the center, so place the living tell beside it.
      sprout({x:p.x+.98,z:p.z+.58},clamp(g.elapsed/.88),fx);
    } else {
      for(const turn of [0,Math.PI]){
        fx.ring(p,1.03,.1,lilac,.63,{y:.2,start:turn+.15,end:turn+2.15});
        const a=turn+.55;
        fx.ribbon([radial(p,.35,a,.22),radial(p,.71,a+.31,.21),radial(p,1.13,a-.05,.21)],.11,night,.9,{taper:.1});
      }
    }
  }
  return true;
}

function drainArt(g,s,fx){
  const p=s.pivot,live=g.phase==='active', cut=s.broken, t=fx.reduced?.28:g.elapsed;
  if(g.phase==='recovery'){
    if(cut)for(let i=0;i<5;i++)fx.shard(radial(p,1.0+i*.1,i*1.31,.14),.09,.42,bronze,.75,{lean:.95,yaw:i*1.31});
    else fx.ring(p,.85,.11,jade,.8,{y:.2});
    return;
  }
  fx.ring(p,s.vineRadius,.10,cut?bronze:jade,cut?.43:.91,{y:.14});
  if(cut){
    for(let i=0;i<4;i++) {
      const a=i*Math.PI/2+.2;
      fx.ribbon([radial(p,s.vineRadius+.45,a,.11),radial(p,s.vineRadius,a+.08,.42),
        radial(p,s.vineRadius-.58,a+.1,.19)],.15,bronze,.8,{taper:.16});
    }
    return;
  }
  const h=s.hero,theta=Math.atan2(h.z-p.z,h.x-p.x);
  for(const side of [-1,1]){
    const wrist=fx.anchor?.(side<0?'arm_l':'arm_r')??along(p,theta,-.08,side*.27,1.16);
    const curve=t0=>{
      const swerve=side*Math.sin(Math.PI*t0)*(.36+.25*Math.sin(t0*TAU*1.3+t));
      return {x:lerp(wrist.x,h.x,t0)-Math.sin(theta)*swerve,
        z:lerp(wrist.z,h.z,t0)+Math.cos(theta)*swerve,
        y:lerp(wrist.y,.43,t0)+Math.sin(Math.PI*t0)*(.49+.31*Math.sin(t0*TAU*1.5+side))};
    };
    const knots=Array.from({length:9},(_,i)=>curve(i/8));
    fx.ribbon(knots,live?.40:.25,bark,1,{taper:.28});
    fx.ribbon(knots,live?.22:.14,side===1?forest:jade,.96,{taper:.30});
    if(live)fx.trail('echo',knots,.46,side===1?0x8ecf87:0xc0d99b,.76,{seed:side===1?.20:.66});
    for(const i of [2,5]){
      const v=knots[i],a=theta+side*(i===5?1.38:2.1);
      leaf(v,a,.76,.30,side<0?jade:young,fx,{rise:.36,shade:forest});
    }
    if(live){
      const pull=1-((t*.83+(side===1?.0:.43))%1);
      const bead=curve(pull);
      fx.shard(at(bead,bead.y-.16),.20,.43,young,.94,{lean:0,yaw:theta});fx.flare(bead,.65,young,.69);
    }
  }
  for(let i=0;i<5;i++){
    const a=i*TAU/5;
    fx.ribbon([radial(p,2.03,a,.11),radial(p,1.58,a+.1,.18),radial(p,1.14,a-.15,.47),at(p,.79)],
      .14,forest,.86,{taper:.43});
  }
}

// A layered ammonite nodule rotates around a horizontal axle. Its moving centre
// matches the swept collision sphere on each of the three timed trajectories.
function fossil(p,angle,y,roll,fx) {
  const place=(s,phi,r)=>along(p,angle,Math.cos(phi+roll)*r,s,y+Math.sin(phi+roll)*r);
  const bands=[[-.77,.51],[-.55,.84],[-.24,.99],[-.07,1.04],[.29,.98],[.62,.81],[.80,.49]];
  const faces=[0x525a58,0x8b927a,0x554952,0xb69d72,0x69645d,0x868574];
  const contours=bands.map(([s,r])=>Array.from({length:9},(_,i)=>{
    const a=i*TAU/8;
    return place(s,a,r*(1+.055*Math.sin(a*3+.7)));
  }));
  for(let i=0;i<faces.length;i++)fx.sheet(contours[i],contours[i+1],faces[i],i===2?0xe4bd79:faces[i],1);
  for(const s of [-1,1]){
    const rim=s<0?contours[0]:contours[contours.length-1];
    for(let i=0;i<8;i++)fx.facet(rim[i],rim[i+1],place(s*.81,0,0),0x626765,1);
    const inlay=[];
    for(let i=0;i<=14;i++){
      const u=i/14;
      inlay.push(place(s*.82,-u*TAU*1.4,.035+u*.43));
    }
    fx.ribbon(inlay,.11,ivory,.97,{taper:.30});
  }
}

function rockArt(g,s,fx) {
  if(g.phase==='recovery') {
    for(let i=0;i<4;i++)fx.shard(radial(s.pivot,.8+i*.12,i*1.34,.16),.20,.32,bronze,.72,{lean:.7,yaw:i});
    return;
  }
  for(const [i,rail] of s.rails.entries()){
    const fire=g.phase==='active'?g.elapsed-rail.wait:-1;
    if(fire>1.5)continue;
    const flight=clamp(fire/1.5), angle=Math.atan2(rail.to.z-rail.from.z,rail.to.x-rail.from.x);
    const floor={x:lerp(rail.from.x,rail.to.x,flight),z:lerp(rail.from.z,rail.to.z,flight)};
    const spin=fx.reduced?.34:(-flight*10.5+i);
    const pathLeft=Math.hypot(rail.to.x-floor.x,rail.to.z-floor.z);
    if(fire<0)fx.ring(rail.from,1.3,.095,brass,.95,{y:.13});
    if(pathLeft>.3)for(const side of [-1,1]){
      fx.stroke(along(floor,angle,0,1.30*side,.12),along(floor,angle,pathLeft,1.30*side,.12),.063,brass,.68);
    }
    const h=fire<0?1.20+i*.13:1.06;
    fx.disc(at(floor,.093),1.08,0x3c4140,.30);
    fossil(floor,angle,h,spin,fx);
    if(fire>0){
      for(let k=1;k<=3;k++){
        const offset=Math.min(k*.49,Math.hypot(floor.x-rail.from.x,floor.z-rail.from.z));
        fx.shard(along(floor,angle,-offset,.18*(k%2?1:-1),.22+.13*(k%2)),.13,.26,bronze,.56,{yaw:i+k,lean:.8});
      }
    }
  }
}

// This enamel clock is tilted toward the sky. Its hands and numerals are solid
// strokes on the face, so the player's arena camera can move during the cast.
function facePoint(p,x,v,forward=0){
  return {x:p.x+x,z:p.z-.62*v+forward*.76,y:p.y+v*.78+forward*.62};
}
function sector(fx,p,radius,start,end,inner,outer,alpha,turn=0){
  const rim=[],lip=[],face=[];
  for(let i=0;i<=7;i++){
    const a=start+(end-start)*i/7,c=Math.cos(a+turn),s=Math.sin(a+turn);
    rim.push(facePoint(p,radius*c,radius*s));
    lip.push(facePoint(p,radius*.83*c,radius*.83*s,.04));
    face.push(facePoint(p,radius*.23*c,radius*.23*s,.04));
  }
  fx.sheet(face,lip,inner,inner,alpha);
  fx.sheet(lip,rim,outer,brass,alpha);
  fx.ribbon(lip,.052,0x623f45,alpha*.95);
  for(const u of [.17,.83]){
    const tick=lerp(start,end,u)+turn,c=Math.cos(tick),s=Math.sin(tick);
    fx.stroke(facePoint(p,radius*.75*c,radius*.75*s,.075),facePoint(p,radius*.85*c,radius*.85*s,.075),
      .077,brass,alpha*.92,{taper:1});
  }
  const mid=(start+end)*.5+turn,c=Math.cos(mid),s=Math.sin(mid);
  fx.stroke(facePoint(p,radius*.64*c,radius*.64*s,.085),facePoint(p,radius*.84*c,radius*.84*s,.085),
    .105,ivory,alpha,{taper:.82});
}
// A knurled winding crown and chain bow distinguish the object from the
// circular danger mark below. The bow breaks away with the top case at impact.
function windingCrown(fx,p,r,turn,alpha){
  const point=(x,v)=>facePoint(p,x*Math.cos(turn)-v*Math.sin(turn),x*Math.sin(turn)+v*Math.cos(turn),.05);
  const base=r*.94;
  fx.stroke(point(0,base),point(0,base+.29),.17,bronze,alpha,{taper:1});
  fx.stroke(point(-.22,base+.25),point(.22,base+.25),.21,0x705045,alpha,{taper:1});
  fx.stroke(point(-.22,base+.30),point(.22,base+.30),.12,brass,alpha,{taper:1});
  const bow=[];
  for(let k=0;k<=10;k++){
    const a=-Math.PI*.34+k*1.68*Math.PI/10;
    bow.push(point(.30*Math.cos(a),base+.52+.24*Math.sin(a)));
  }
  fx.ribbon(bow,.115,0x745047,alpha);
  fx.ribbon(bow,.063,ivory,alpha*.95);
}
function hands(fx,p,r,start,tint,alpha){
  const a=start,b=start*.27+1.56;
  for(const [angle,length,width,color] of [[a,r*.83,.18,ivory],[b,r*.59,.25,tint]]){
    const c=Math.cos(angle),s=Math.sin(angle),heel=facePoint(p,-.21*c,-.21*s,.13);
    const end=facePoint(p,c*length,s*length,.13);
    fx.stroke(heel,end,width+.09,0x34263f,alpha,{taper:.31});
    fx.stroke(heel,end,width,color,alpha,{taper:.24});
  }
  fx.flare(facePoint(p,0,0,.16),.26,ivory,alpha*.87);
}
function recording(mark,index,fx,urgent){
  // These tabs sit across the two poles of the footprint. Overlapping recordings
  // therefore still display I and II in two different places.
  const offset=index?.86:-.86,tint=index?seaGlass:iris;
  const p=along(mark,0,0,offset,.55);
  const corner=(x,v)=>facePoint(p,x,v);
  const half=index?.62:.49;
  const top=[corner(-half,.31),corner(half,.31)],base=[corner(-half,-.31),corner(half,-.31)];
  fx.sheet(base,top,urgent?0x4a2942:0x382f45,urgent?0x83435d:0x514b60,.92);
  fx.stroke(top[0],top[1],.12,tint,.96,{taper:1});
  for(let n=0;n<=index;n++){
    const x=(n-index*.5)*.38;
    fx.stroke(facePoint(p,x,-.20,.07),facePoint(p,x,.22,.07),.15,urgent?ivory:tint,.98,{taper:1});
  }
}
function rewindClock(mark,u,index,fx) {
  const wind=ease(u),fold=ease((u-.77)/.23);
  // At first the memory and the winding face can be seen side by side. On
  // the last beat the brass case snaps shut at the recorded ground position.
  const p=along(mark,0,(index?.54:-.54)*(1-wind),0,2.35+.36*Math.sin(Math.PI*u)-1.03*fold);
  const r=1.53-.32*fold, spin=(fx.reduced?-.48:-wind*.94), tint=index?seaGlass:iris;
  // Four broken quarters wind back into one watch. Each fracture closes onto
  // the same centre as the hit circle, then both hands spin counterclockwise.
  for(let k=0;k<4;k++){
    const a=(k+.5)*Math.PI/2+spin,dist=(1-wind)*.33;
    const hub=facePoint(p,dist*Math.cos(a),dist*Math.sin(a));
    sector(fx,hub,r,k*Math.PI/2+.045,(k+1)*Math.PI/2-.035,
      k%2?0x564166:0x39334b,k%2?0xc18c58:0xf4cb80,.98,spin);
  }
  windingCrown(fx,p,r,spin,1);
  const angle=fx.reduced?-Math.PI*.5:Math.PI*1.69-wind*TAU*1.16;
  hands(fx,p,r,angle,tint,1);
  // A short procession of pressed time petals flows toward the watch's broken
  // edge. At the instant of lock their silhouettes have folded completely in.
  if(u<.86){
    for(let k=0;k<3;k++){
      const a=.73+k*TAU/3+(fx.reduced?0:-wind*1.48);
      const d=1.70-.47*wind;
      const spot=facePoint(p,d*Math.cos(a),d*Math.sin(a),.04);
      fx.stamp('echo',spot,.70,.99,tint,.84,{angle:a-.88,seed:k/3});
    }
  }
}
function openingBloom(mark,life,index,fx) {
  const surge=1-(1-life)**3, opacity=1-ease((life-.44)/.56);
  if(opacity<=0)return;
  const dir=index?-1:1, lift=fx.reduced?.37:Math.sin(Math.PI*life);
  const p=at(mark,.82+.72*lift),r=.96-.21*surge;
  // These are the same four enamel sectors with their bronze rim and hour
  // index still attached. They leave a jagged hole instead of a second clock.
  for(let k=0;k<4;k++){
    const a=(k+.5)*Math.PI/2-.94,dist=.26+surge*1.17;
    const hub=facePoint(p,dist*Math.cos(a),dist*Math.sin(a)*.55);
    sector(fx,hub,r,k*Math.PI/2+.08,(k+1)*Math.PI/2-.08,
      k%2?0x5b4173:0x3d3349,k%2?0xf3cd75:seaGlass,opacity,-.94+dir*surge*(.81+.13*k));
    if(k===1)windingCrown(fx,hub,r,-.94+dir*surge*(.81+.13*k),opacity);
    const splinter=radial(mark,.36+surge*(1.25+.10*(k%2)),a,.38+lift*(1.28+.36*(k%2)));
    fx.stamp('echo',splinter,.70,.96,k%2?seaGlass:lilac,opacity,{angle:a+dir*surge,seed:k/4});
    const joint=radial(mark,.95,a+.14,.18);
    fx.ribbon([at(mark,.19),joint,radial(mark,1.17+surge*1.19,a,.19)],.15,
      k%2?ivory:lilac,opacity,{taper:.76});
  }
  // The long and short hands shear in opposite directions on impact.
  for(const side of [-1,1]){
    const a=side*1.17+dir*surge,centre=radial(mark,.36+surge*.79,a,.75+lift*.91);
    const heel=facePoint(centre,-.49*Math.cos(a),-.49*Math.sin(a),.1);
    const tip=facePoint(centre,.78*Math.cos(a),.78*Math.sin(a),.1);
    fx.stroke(heel,tip,.30,night,opacity,{taper:.13});
    fx.stroke(heel,tip,.18,ivory,opacity,{taper:.08});
  }
  fx.ring(mark,.38+2.08*surge,.14,ivory,.70*opacity,{y:.24,glow:true});
}
const IMPACTS=[.95,2.15];
function prediction(g,p,index,fx) {
  const order=1-index,mark=p.marks[index],live=p.beat==='reverse';
  const age=g.elapsed-IMPACTS[order],burst=live&&p.bursts>order;
  if(burst&&age>=.48)return;
  const imminent=live&&p.bursts===order;
  const from=order?IMPACTS[0]:0;
  const u=imminent?clamp((g.elapsed-from)/(IMPACTS[order]-from)):0;
  const y=.145+index*.068, tint=index?seaGlass:iris;
  if(burst){
    openingBloom(mark,clamp(age/.48),index,fx);
    return;
  }
  fx.disc(at(mark,y-.045),2.48,imminent?0x703451:plum,imminent?.38:.12);
  fx.ring(mark,2.5,imminent?.21:.095,imminent?ember:tint,imminent?1:.60,{y});
  recording(mark,index,fx,imminent);
  if(!imminent)return;
  rewindClock(mark,u,index,fx);
  // The rim's five brass shutters close on this footprint only. Warning and
  // damage share their centre even when the previous footprint coincides.
  for(let k=0;k<5;k++){
    const angle=.28+k*TAU/5,closing=ease((u-.35)/.65);
    const radius=2.25-.51*closing,length=.40+.48*closing;
    const left=along(mark,angle,radius,-.35,.22),right=along(mark,angle,radius,.35,.22);
    const nose=along(mark,angle,radius-length,0,.22+.20*(1-closing));
    fx.facet(left,right,nose,0x78404e,.90);
    fx.facet(right,along(mark,angle,radius-.10,-.10,.25),nose,0xffcf83,.96);
  }
  for(let i=0;i<3;i++){
    const a=i*TAU/3+(.50-u)*1.35;
    fx.ring(mark,2.12-.87*u,.15,brass,.87,{y:y+.10,start:a,end:a+.94});
    fx.stroke(radial(mark,2.43,a,.19),radial(mark,2.12,a,.21),.16,ivory,.9,{taper:.4});
  }
}

function blades(g,p,fx) {
  const active=p.beat==='leaves', u=active?clamp(g.elapsed/g.active):0;
  for(const [index,a] of p.directions.entries()){
    const headDistance=.4+(p.reach-.4)*u;
    // Curved leaf body and trailing wake; the head stays on the real attack ray.
    const head=along(p.departed,a,headDistance,0,.88);
    for(let j=1;j<=6;j++){
      const d=p.reach*j/6;
      if(d<headDistance+.24)continue;
      fx.stroke(along(p.departed,a,Math.max(d-.62,headDistance),0,.14),along(p.departed,a,d,0,.14),.084,jade,.81);
    }
    const extent=active?1.73:1.20;
    const start=along(head,a,-extent*.55,0,head.y);
    leaf(start,a,extent,active?.64:.43,index===1?seaGlass:jade,fx,
      {rise:active?.32:.71,bank:index===1?.41:-.26,shade:0x285343});
    if(!active&&index!==1){
      const hand=fx.anchor?.(index===0?'arm_l':'arm_r');
      if(hand)fx.ribbon([hand,at(head,head.y+.44),start],.16,seaGlass,.61,{taper:.76});
    }
    if(active){
      const tail=[];
      for(let j=0;j<7;j++){
        const t=j/6,back=Math.min(headDistance,t*2.25);
        tail.push(along(head,a,-back,Math.sin(t*4.3+index)*t*.36,.87+.26*Math.sin(t*Math.PI)));
      }
      fx.trail('echo',tail,.72,index===1?aqua:jade,.85,{taper:.63,seed:index/3});
      fx.ribbon(tail,.18,young,.62,{taper:.92});
      fx.flare(along(head,a,.55,0,1.05),.45,young,.85);
    }
  }
}

// The same stem that feeds HP is torn in half when the rewind is stopped.
// Each cut end recoils toward its own root, then the sap drains out of it.
function tornGraft(g,p,fx,age){
  const settle=ease(age/.87),snap=fx.reduced?.78:1-(1-clamp(age/.34))**3;
  const palmL=fx.anchor?.('arm_l'),palmR=fx.anchor?.('arm_r');
  const core=palmL&&palmR?{x:(palmL.x+palmR.x)*.5,z:(palmL.z+palmR.z)*.5,y:(palmL.y+palmR.y)*.5}:
    at(p.origin,Math.max(1.12,(g.pose?.y??fx.ground)-fx.ground+.77));
  const dir=Math.atan2((p.departed?.z??p.origin.z)-p.origin.z,(p.departed?.x??(p.origin.x+1))-p.origin.x);
  for(const side of [-1,1]){
    const palm=(side<0?palmL:palmR)??along(core,dir,0,side*.42,core.y);
    const root=along(p.origin,dir,2.20,side*1.24,.26);
    const chord=Math.atan2(root.z-palm.z,root.x-palm.x);
    const joint={x:lerp(palm.x,root.x,.43),z:lerp(palm.z,root.z,.43),
      y:lerp(palm.y,root.y,.43)+.26};
    const separation=.10+.62*snap;
    const cutTop=along(joint,chord,-separation,side*.10*snap,joint.y+.16*snap);
    const cutBase=along(joint,chord,separation,-side*.10*snap,
      .30+(joint.y-.30)*(1-.73*settle));
    const upper=[],lower=[];
    function filament(from,to,bend,t){
      const curve=Math.sin(Math.PI*t);
      const point={x:lerp(from.x,to.x,t),z:lerp(from.z,to.z,t)};
      return along(point,chord,0,bend*curve,lerp(from.y,to.y,t)+curve*.24);
    }
    for(let k=0;k<=7;k++){
      upper.push(filament(palm,cutTop,side*.24,k/7));
      lower.push(filament(root,cutBase,-side*.18,k/7));
    }
    const shade=age<.40?0xa28767:0x706352;
    for(const vine of [upper,lower]){
      fx.ribbon(vine,.27,0x493b48,1,{taper:.35});
      fx.ribbon(vine,.14,shade,.97,{taper:.24});
      const tip=vine[7];
      fx.stroke(vine[6],tip,.12,ivory,.98*(1-settle),{taper:.44});
    }
    leaf(lower[4],dir+side*.55,.92,.34,0x9b8e60,fx,{rise:.35-.55*settle,bank:.15,shade:bark,vein:brass});
    if(age<.44){
      const chip=along(core,dir,.65+.28*snap,side*(.19+.50*snap),core.y-.05+.35*Math.sin(Math.PI*snap));
      fx.shard(chip,.13,.36,brass,1-age/.44,{yaw:dir,lean:.6});
    }
  }
  const y=.28;
  for(const s of [-1,1]){
    // A steady gilt clasp in two halves outlasts the last bright sap.
    const jaw=[along(p.origin,dir,-.11,s*.11,y),along(p.origin,dir,-.45,s*.57,y),
      along(p.origin,dir,.66,s*.66,y),along(p.origin,dir,.91,s*.37,y)];
    fx.ribbon(jaw,.19,0x77543b,.98);
    fx.ribbon(jaw,.085,brass,.93);
  }
}
function healing(g,p,fx) {
  if(p.sealActive){tornGraft(g,p,fx,g.elapsed);return;}
  const aligned=p.sealActive || g.elapsed>=g.warn-.85;
  const frac=p.sealActive?1:clamp(g.elapsed/Math.max(.1,g.warn-.85));
  const tint=aligned?gold:aqua, angle=-Math.PI/2+(1-frac)*TAU;
  dial(p.origin,2.05,angle,tint,fx,true);
  // The gold hour hand stops exactly vertical when a repeated technique becomes valid.
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2,turn=aligned?0:(fx.reduced?.12:g.elapsed*.7);
    fx.ring(p.origin,2.38,.09,aligned?gold:bronze,.86,{y:.20,start:a+turn+.12,end:a+turn+1.19});
  }
  const endY=Math.max(.85,Math.min(3.2,(g.pose?.y??.5)-(fx.ground||0)+.72));
  const left=fx.anchor?.('arm_l'),right=fx.anchor?.('arm_r');
  const core=left&&right?{x:(left.x+right.x)*.5,z:(left.z+right.z)*.5,y:(left.y+right.y)*.5}:
    at(p.origin,endY);
  // First the unfurled leaves fold over the stored time. The gold flash on
  // the fold and the stopped clock share exactly the valid interrupt window.
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2+(fx.reduced?.21:frac*.5);
    const base=radial(core,.2+.30*frac,a,core.y-.61);
    leaf(base,a,.80-.23*frac,.31,aligned?brass:jade,fx,
      {rise:1.03,bank:.25,shade:aligned?0x9a643f:forest,vein:aligned?ivory:young});
  }
  fx.flare(core,aligned?1.38:.90,aligned?gold:aqua,aligned?.48:.27);
  if(!aligned)for(let i=1;i<=2;i++){
    const ghost=angle+.23*i;
    fx.stroke(radial(p.origin,.27,ghost,.24),radial(p.origin,1.64-.13*i,ghost,.25),.085,aqua,.43/i,{taper:.31});
  }
  const t=fx.reduced?.42:g.elapsed;
  for(let i=0;i<3;i++){
    // A head travels from the departure point to the caster on an inward, shrinking arc.
    const pos=u=>{
      const rad=3.2*(1-u), a=i*TAU/3+u*3.8;
      return {x:lerp(p.departed.x,core.x,u)+rad*Math.cos(a),
        z:lerp(p.departed.z,core.z,u)+rad*Math.sin(a),y:.30+u*(core.y-.30)+Math.sin(u*Math.PI)*.59};
    };
    const u=(t*.79+i/3)%1, tail=[];
    for(let j=0;j<6;j++)tail.push(pos(Math.max(0,u-j*.042)));
    fx.ribbon(tail,.23,aligned?gold:jade,.93,{glow:true,taper:.94});
    fx.flare(pos(u),.51,aligned?ivory:young,.9);
  }
}

export function drawTimeEffects(g,fx) {
  if(g?.kind!=='time' || !['warning','active','recovery'].includes(g.phase))return false;
  if(g.stage===1) {
    if(g.artSlot===1 || !g.openingArt)return splitArt(g,fx);
    if(g.openingArt.id===202){drainArt(g,g.openingArt,fx);return true;}
    if(g.openingArt.id===246){rockArt(g,g.openingArt,fx);return true;}
    return false;
  }
  const p=g.chrono;
  if(g.stage!==2 || !p)return false;
  if(p.beat==='restore'){healing(g,p,fx);return true;}
  if(p.beat==='finished') {
    if(p.locked){
      // The puzzle seal tore the graft at the start of its short cast.
      // Interruption by an attack starts the snap at the hit that caused it.
      tornGraft(g,p,fx,g.elapsed+(p.sealActive?.95:0));
      return true;
    }
    dial(p.origin,1.49,-Math.PI/2,jade,fx);
    for(let i=0;i<4;i++) {
      const a=i*Math.PI/2+.53;
      fx.ring(p.origin,1.78,.07,forest,.82,{y:.14,start:a,end:a+.82});
      leaf(radial(p.origin,.56,a,.19),a,.98,.29,jade,fx,{rise:.43,bank:.20});
    }
    return true;
  }
  dial(p.origin,1.33,-Math.PI/2-(fx.reduced?.42:g.elapsed*.68),brass,fx);
  if(!p.quickened || p.bursts<2)for(let i=0;i<2;i++)prediction(g,p,i,fx);
  if(p.beat==='leafTell' || p.beat==='leaves')blades(g,p,fx);
  return true;
}
