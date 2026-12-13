const TAU=Math.PI*2;
const clamp=n=>Math.max(0,Math.min(1,n));
const palette={umber:0x692722,red:0xe84932,orange:0xff8539,gold:0xffce69,cream:0xfff2b4,
  ivory:0xfff9dc,steel:0xb8dbe4,silver:0xf3ffff,slate:0x40586b,ash:0x886968};
const plumage=[0xfb7357,0xffb24e,0xfbd978,0xaed984,0x85d5c8,0x91b8e6,0xc5a1dd];
const glow={glow:true,taper:1};
const flat={taper:1};
const tapered={taper:.92};
const ribbonTipGlow={glow:true,taper:.92};
const ribbonFullGlow={glow:true,taper:0};
const lightTip={glow:true,taper:.08};
const at=(p,y)=>({x:p.x,z:p.z,y});
const local=(p,a,ahead,side,y=.22)=>({
  x:p.x+ahead*Math.cos(a)-side*Math.sin(a),z:p.z+ahead*Math.sin(a)+side*Math.cos(a),y
});
const radial=(p,a,d,y)=>local(p,a,d,0,y);
const between=(a,b,t,y)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,y});
const timed=(g,fx)=>fx.reduced?.47:g.elapsed;
const ratio=g=>clamp(g.elapsed/(g.phase==='warning'?g.warn:g.active||1));
const modelHeight=(p,fx)=>Math.max(.4,p.y-fx.ground+.65);

// Each side of a flight feather has its own pigment. The shoulder grows quickly,
// then two cuts through the trailing vane break up the edge before its fine tip.
const vaneOutline=[[0,.04],[.20,.80],[.42,1],[.48,.59],[.53,.91],[.68,.71],[.72,.40],[.77,.60],[1,.015]];
const fireVane=[0x882a31,0xe15828,0xfcac4d,0xffe999];
const sunVane=[0xb44224,0xf28b35,0xffcf68,0xfff0ac];
const steelVane=[0x324754,0x79999d,0xc1dfdd,0xfff1c5];
function pinion(fx,root,tip,sideAngle,width,colors,bow,alpha=1){
  const sideX=Math.cos(sideAngle),sideZ=Math.sin(sideAngle),left=[],ridge=[],right=[];
  for(const [u,w] of vaneOutline){
    const arc=Math.sin(Math.PI*u),s=arc*bow;
    const p=between(root,tip,u,root.y+(tip.y-root.y)*u);
    const x=p.x+sideX*s,z=p.z+sideZ*s;
    left.push({x:x-sideX*width*w*.74,z:z-sideZ*width*w*.74,y:p.y});
    ridge.push({x,z,y:p.y+width*.28*arc});
    // Keep the leading edge largely intact, even where the opposite vane splits.
    const lead=width*.96*Math.sin(Math.PI*(.07+.93*u))*(1-.21*u);
    right.push({x:x+sideX*lead,z:z+sideZ*lead,y:p.y-width*.16*arc});
  }
  fx.sheet(left,ridge,colors[0],colors[1],alpha);
  fx.sheet(ridge,right,colors[2],colors[1],alpha);
  fx.ribbon(ridge,Math.max(.04,width*.16),colors[3],alpha*.94,tapered);
  for(const k of [2,5]){
    fx.stroke(ridge[k-1],right[k+1],Math.max(.035,width*.09),colors[3],alpha*.78,lightTip);
    fx.stroke(ridge[k-1],left[k],Math.max(.03,width*.085),colors[2],alpha*.8,lightTip);
  }
}

function sacredFlight(origin,e,index,u){
  const a=Math.atan2(e.z-origin.z,e.x-origin.x),side=index%2?1:-1;
  const arch=Math.sin(Math.PI*u),p=between(origin,e,u,origin.y*(1-u)+.23*u+2.8*arch);
  return local(p,a,0,side*1.6*arch,p.y);
}
function incomingQuill(g,fx,e,index){
  const caster=g.pose||g.rainbow.start;
  if(!caster)return;
  const a=Math.atan2(e.z-caster.z,e.x-caster.x),side=index%2?1:-1;
  const origin=fx.anchor?.(index%2?'wing_open_left2':'wing_open_right2')??
    local(caster,a,0,side*1.05,modelHeight(caster,fx)+.7);
  const progress=clamp((ratio(g)-.24)/.76),head=sacredFlight(origin,e,index,progress);
  if(progress<.04){
    fx.flare(head,.42+ratio(g)*.54,palette.orange,.61);
    return;
  }
  // The feather lifts shaft-first, pitches over at the apex and falls point-first.
  // Keep the point attached to the trajectory even on the last warning frame.
  const pitch=side*(.58+2.23*progress+(fx.reduced?0:.21*Math.sin(progress*Math.PI*2)));
  const length=2.55+.55*Math.sin(progress*Math.PI);
  const body=at(head,head.y-Math.cos(pitch)*length*.40);
  const tail=sacredFlight(origin,e,index,Math.max(0,progress-.19));
  pinion(fx,tail,head,a+Math.PI*.5,.35,fireVane,.22*side);
  const plume=Array.from({length:7},(_,k)=>sacredFlight(origin,e,index,Math.max(0,progress-.27+.25*k/6)));
  fx.trail('flame',plume,.89,0xe55332,.78,{seed:index*.31});
  fx.stamp('feather',body,2.16,length,side<0?0xfc6039:0xeb9d3c,1,{angle:pitch,seed:index*.27});
  fx.flare(head,.45,palette.gold,.48);
}

// The two wings unfold from one coal. Three primaries on each side share a
// wrist and diverge towards separate tips like a raised phoenix silhouette.
function sacredBloom(g,fx,e,index){
  const u=ratio(g),attack=1-(1-clamp(u/.32))**3;
  const settle=clamp((u-.47)/.53),lift=attack*(1-.79*settle*settle);
  const width=.54+1.10*attack, yaw=index%2?.18:-.18;
  fx.disc(at(e,.14),1.64,0x49222b,.69-.13*u);
  for(let k=0;k<5;k++){
    const a=.27+index*.53+k*TAU/5;
    fx.ribbon([radial(e,a,.22,.20),local(e,a,.90,.15,.21),local(e,a,1.45,-.06,.21)],
      .14,0xf99f41,.85,{taper:.67});
  }
  for(const side of [-1,1]){
    const elbow=local(e,yaw,side*.58,0,.50+1.12*lift);
    for(let i=0;i<3;i++){
      const step=i/2,spread=width*(.57+.43*step);
      const root=between(at(e,.26),elbow,.78-.23*step,.32+lift*(.82-.27*step));
      const tip=local(e,yaw,side*spread,.20-.41*step,
        .46+lift*(3.85-1.19*step));
      pinion(fx,root,tip,yaw,.20+.035*step,i===0?sunVane:fireVane,side*.16,.98);
      const mid=between(root,tip,.55,root.y+(tip.y-root.y)*.55);
      fx.stamp('feather',mid,.80+.29*step,
        Math.hypot(tip.y-root.y,tip.x-root.x,tip.z-root.z)*1.13,
        i===0?0xffbb49:0xd7412b,.98,{angle:-side*(.20+.59*step),seed:(index*3+i)/7});
    }
  }
  const flameHeight=.67+(3.0-1.82*settle)*(.45+.55*attack);
  fx.stamp('flame',at(e,.24+flameHeight*.44),1.36,flameHeight,0xff6927,.97,{seed:index/5});
  // When the wings descend, their three hot coals remain material targets.
  for(let i=0;i<3;i++){
    const a=index+.48+i*TAU/3;
    const coal=radial(e,a,.39+.25*settle,.20);
    fx.shard(coal,.24+.05*(i%2),.47+.26*settle,0x77372c,.98,{yaw:a});
    fx.shard(at(coal,.34),.11,.29,0xffc56c,.94,{yaw:a+.39});
  }
  fx.flare(at(e,.48),.79+.28*lift,palette.gold,.46);
}

function feather(fx,p,a,length,width,tint,down=0) {
  // Split barbs and an off-centre shaft leave the dark notch of an actual feather.
  const shape=[local(p,a,-length*.46,0,p.y+.06),local(p,a,-length*.12,-width*.23,p.y+.16),
    local(p,a,length*.18,-width*.28,p.y+.22),local(p,a,length*.5,0,p.y+down)];
  fx.ribbon(shape,width,tint,.86,tapered);
  fx.stroke(local(p,a,-length*.59,width*.12,p.y+.07),local(p,a,length*.37,0,p.y+.17+down*.8),
    Math.max(.055,width*.12),palette.ivory,.82,lightTip);
}
function fireGlyph(g,fx,s) {
  const live=g.phase==='active',t=timed(g,fx);
  for(const [i,[a,b]] of s.lines.entries()){
    const start=at(a,.12),end=at(b,.12);
    // The hit mask is four capped segments, radius .88. Colour the same silhouettes.
    fx.stroke(start,end,1.76,palette.umber,live?.85:.7,flat);
    for(const p of [a,b])fx.disc(at(p,.13),.88,palette.umber,live?.57:.34);
    fx.stroke(at(a,.15),at(b,.15),live?1.42:1.13,live?palette.red:palette.orange,live?.93:.69,flat);
    fx.stroke(at(a,.20),at(b,.20),live?.35:.14,palette.cream,.97,glow);
    if(live){
      // The floor stroke stays fully lit for the whole contact window.
      // Above it, the crest races along each character stroke in writing order.
      const angle=Math.atan2(b.z-a.z,b.x-a.x),u=ratio(g);
      const intervals=Math.max(6,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)*1.8));
      const foot=[],fold=[],crest=[];
      for(let j=0;j<=intervals;j++){
        const v=j/intervals,p=between(a,b,v,.19);
        const pulse=fx.reduced?.67:Math.max(0,1-Math.abs(v-(u*1.48-i*.11))/.43);
        const edge=.35+.65*Math.pow(Math.sin(v*8.1+i*.75+t*1.6),2);
        foot.push(local(p,angle,0,-.40,.20));
        fold.push(local(p,angle,-.17,.04,.44+edge*.38+pulse*.24));
        crest.push(local(p,angle,-.15-pulse*.28,.17,edge*(.72+pulse*1.51)+.35));
      }
      fx.sheet(foot,fold,0xa22c28,0xffb147,.92);
      fx.sheet(fold,crest,0xffd06a,0xdd512b,.88);
      fx.ribbon(fold,.13,palette.cream,.92,ribbonFullGlow);
      const brushTip=between(a,b,clamp(u*1.48-i*.11),.80);
      fx.stamp('flame',brushTip,1.10,1.74,palette.orange,.98,{angle:-.24,seed:i/4});
    }else{
      const p=between(a,b,ratio(g),.27);
      fx.flare(p,.42,palette.gold,.66);
    }
  }
}
function steelWings(g,fx,s) {
  const live=g.phase==='active',t=live?ratio(g):0,heading=s.angle+t*Math.PI;
  fx.ring(s.pivot,s.inner,.13,0x2a6760,.94,{y:.15});
  fx.ring(s.pivot,s.inner-.10,.08,0xb5f5d6,.97,{y:.23,glow:true});
  fx.ring(s.pivot,s.outer,.14,palette.slate,.88,{y:.16});
  for(const turn of [0,Math.PI]){
    const a=heading+turn;
    if(live){
      // The broad blade touches only its radial contact line. Narrow rear arcs are afterimages.
      for(let i=0;i<3;i++){
        const trailing=Math.min(t*Math.PI,.89-i*.15);
        if(trailing<=.006)continue;
        const points=[];
        for(let j=0;j<=7;j++)points.push(radial(s.pivot,a-trailing+j*trailing/7,s.outer-i*.58,.55+i*.12));
        fx.ribbon(points,.23+i*.035,i===0?palette.silver:palette.steel,.8-i*.16,ribbonTipGlow);
      }
      const blade=[radial(s.pivot,a,s.inner,.4),local(s.pivot,a,s.inner+.7,-.12,1.05),
        local(s.pivot,a,s.outer-.72,-.28,1.26),radial(s.pivot,a,s.outer,.85)];
      pinion(fx,blade[0],blade[3],a+Math.PI*.5,.54,steelVane,-.28);
      for(let i=1;i<=3;i++){
        const root=radial(s.pivot,a,s.inner+i*.62,.48+i*.06);
        const tip=local(s.pivot,a,s.inner+i*.90,-.76,1.02+i*.07);
        pinion(fx,root,tip,a+Math.PI*.5,.25,steelVane,-.10,.9);
      }
    }else{
      fx.stroke(radial(s.pivot,a,s.inner,.25),radial(s.pivot,a,s.outer,.25),.32,palette.slate,.95,flat);
      fx.ring(s.pivot,s.outer-.55,.15,palette.steel,.94,{y:.29,start:a,end:a+.72});
      const tip=radial(s.pivot,a+.72,s.outer-.55,.30);
      fx.stroke(tip,local(tip,a+.72,.45,-.57,.3),.15,palette.slate,.92,flat);
    }
  }
}
function dive(g,fx,start,end,width,locked) {
  if(!start||!end)return;
  const a=Math.atan2(end.z-start.z,end.x-start.x),live=g.phase==='active';
  const cap=locked?palette.cream:palette.gold,edge=locked?palette.red:palette.umber;
  for(const side of [-1,1]){
    const p=local(start,a,0,side*width,.16),q=local(end,a,0,side*width,.16);
    fx.stroke(p,q,.19,edge,live?.62:.91,flat);
    fx.stroke(at(p,.20),at(q,.20),.065,cap,.93,glow);
  }
  if(!live){
    // A broad set of split-feather barbs points along the committed lane. No fill over safe exits.
    for(let i=1;i<=4;i++){
      const p=between(start,end,i/5,.18);
      for(const side of [-1,1]){
        fx.stroke(local(p,a,-.50,side*.56,.23),local(p,a,.49,0,.24),
          locked?.20:.14,locked?palette.cream:palette.umber,.89,flat);
      }
    }
    if(locked)fx.ring(end,width,.14,palette.orange,.88,{y:.16});
    return;
  }
  const u=ratio(g),h=modelHeight(g.pose,fx);
  const travelled=Math.hypot(g.pose.x-start.x,g.pose.z-start.z);
  const tail=Math.min(7.0,travelled);
  if(tail<.08)return;
  for(const side of [-1,1]){
    const suffix=side<0?'left':'right';
    const shoulder=fx.anchor?.('wing_open_'+suffix)||local(g.pose,a,-.22,side*1.13,h+.56);
    const wrist=fx.anchor?.('wing_open_'+suffix+'2')||local(g.pose,a,-.24,side*2.04,h+.70);
    const depth=Math.min(1,travelled/2.5);
    // A burgundy underside joins shoulder, wrist and trailing primaries.
    // Its brass front edge stays anchored to the model through a bank.
    const elbow=between(shoulder,wrist,.56,(shoulder.y+wrist.y)*.5+.30*depth);
    const primaries=[shoulder,elbow,wrist];
    const underneath=[
      local(shoulder,a,-tail*.43,side*.19,shoulder.y+.16),
      local(elbow,a,-tail*.70,side*.46,elbow.y+.55*depth),
      local(wrist,a,-tail*.83,side*1.01,wrist.y+.79*depth)
    ];
    fx.sheet(primaries,underneath,0x4b2130,0xaa3b37,.96);
    fx.ribbon(primaries,.26*depth,0xf6ba66,.92);
    // Five long primaries continue the animated wing on either side. Their
    // shafts follow the dive, while the outer tips lag the wrist.
    for(let i=0;i<5;i++){
      const k=i/4,root=between(shoulder,wrist,k,shoulder.y+(wrist.y-shoulder.y)*k);
      const length=tail*(.40+.46*k);
      const tip=local(root,a,-length,side*(.40+.93*k)*depth,root.y+(.27+.84*k)*depth);
      const colors=i===0?sunVane:i<3?fireVane:[0x5d383f,plumage[i],palette.gold,palette.ivory];
      pinion(fx,root,tip,a+Math.PI*.5,(.27+.16*k)*depth,colors,side*.28,.96-.07*k);
    }
    const p=local(wrist,a,-tail*.86,side*1.15,wrist.y+.72);
    const wake=[p,local(wrist,a,-tail*.63,side*1.32,wrist.y+.7),
      local(wrist,a,-tail*.34,side*.75,wrist.y+.44),wrist];
    fx.trail('feather',wake,.86*depth,side===1?0xffb753:0xea6940,.95,{seed:side===1?.2:.7});
    fx.ribbon(wake,.13,palette.gold,.84,ribbonTipGlow);
  }
  if(g.castMoveId===143){
    // The bow of compressed fire stays fastened to the beak, then folds back
    // across both wrists. The moving bird remains visible through the centre.
    const nose=fx.anchor?.('jaw')??local(g.pose,a,.95,0,h+.56);
    const depth=clamp(travelled/2);
    for(const side of [-1,1]){
      const bow=[],fold=[];
      const wrist=fx.anchor?.('wing_open_'+(side<0?'left2':'right2'))??
        local(nose,a,-1.5,side*2.23,nose.y+.35);
      for(let k=0;k<=10;k++){
        const v=k/10,curl=Math.sin(Math.PI*v);
        const joint=between(nose,wrist,v,nose.y+(wrist.y-nose.y)*v);
        const lip=local(joint,a,.37*(1-v)+.48*curl,side*.21*curl,joint.y+.18*curl);
        bow.push(lip);
        fold.push(local(lip,a,-depth*(.28+.89*curl),0,lip.y+.18+.50*curl));
      }
      fx.sheet(bow,fold,0xffec98,0xbd3b2e,.76*depth);
      fx.ribbon(bow,.16,0xffedbb,.96*depth);
    }
  }
  if(u>.1)fx.flare(at(g.pose,h+.34),.66,palette.cream,.58);
}
function aimedEmber(f,e){
  if(f.beat!=='dive'||!f.end)return false;
  const dx=f.end.x-f.start.x,dz=f.end.z-f.start.z,len=dx*dx+dz*dz;
  if(len<.01)return false;
  const u=clamp(((e.x-f.start.x)*dx+(e.z-f.start.z)*dz)/len);
  return Math.hypot(e.x-f.start.x-dx*u,e.z-f.start.z-dz*u)<=1.61;
}
function coldEmber(g,fx,e,index){
  const f=g.rainbow;
  const clock=(f.age??0)+(f.beat==='land'?g.elapsed:0);
  const age=Number.isFinite(e.snuffedAt)?Math.max(0,clock-e.snuffedAt):1;
  const collapse=clamp(age/.40),settled=fx.reduced?1:1-(1-collapse)**3;
  // The standing lantern splits into three scorched vanes. A short pale seam
  // pinches out along each one and leaves a broad, unlit husk at floor level.
  const colours=[0x493a47,0x6e5655,0x927b72,0xa79687];
  for(let k=0;k<3;k++){
    const a=index+.54+k*TAU/3,base=radial(e,a,.20,.16);
    const tip=radial(e,a,.55+.68*settled,.22+.84*(1-settled));
    pinion(fx,base,tip,a+Math.PI*.5,.22,colours,.13);
    if(age<.42)fx.stroke(at(base,.32),tip,.13,palette.gold,(1-collapse)*.86,lightTip);
  }
  if(age>=.63)return;
  // The spent seed's last smoke folds inward; it has no expanding damage front.
  const u=fx.reduced?.58:clamp(age/.63),alpha=(1-age/.63)*.66;
  for(const side of [-1,1]){
    const path=[at(e,.39),local(e,index,.08,side*.33,.71+u*.39),
      local(e,index,.12+u*.39,side*(.34-.29*u),1.02+u*1.25)];
    fx.ribbon(path,.26,0x917d82,alpha,{taper:.92});
  }
}
function ember(g,fx,e,index) {
  const f=g.rainbow,seed=f.beat==='sacred',impact=seed&&g.phase==='active';
  if(seed){
    fx.disc(at(e,.12),2,palette.umber,impact?.42:.20);
    fx.ring(e,2,.18,palette.red,.97,{y:.17});
    fx.ring(e,1.90,.09,palette.cream,.96,{y:.23,glow:true});
    if(impact) {
      sacredBloom(g,fx,e,index);
    }else{
      const u=ratio(g);
      for(let i=0;i<3;i++){
        const a=i*TAU/3+index*.31;
        const n=radial(e,a,1.60,.20);
        fx.facet(n,local(e,a,1.91,.17,.20),local(e,a,1.91,-.17,.20),palette.umber,.92);
      }
      fx.ring(e,Math.max(.28,1.72*(1-u)),.10,palette.orange,.86,{y:.21});
      incomingQuill(g,fx,e,index);
    }
    return;
  }
  if(!e.alive) {
    coldEmber(g,fx,e,index);
    return;
  }
  fx.disc(at(e,.12),.80,palette.umber,.58);
  fx.ring(e,.91,.13,palette.cream,.94,{y:.19});
  for(let i=0;i<3;i++)fx.ring(e,1.04,.16,palette.red,.91,{start:i*TAU/3+.13,end:i*TAU/3+1.04,y:.17});
  // A glowing seed rests between three dark husks. Shattering the seed
  // removes the vertical silhouette, even with motion reduced.
  for(let i=0;i<3;i++){
    const a=index+.54+i*TAU/3;
    pinion(fx,radial(e,a,.19,.23),local(e,a,.51,.13,1.30),a+Math.PI*.5,.24,fireVane,.10);
  }
  fx.shard(at(e,.23),.45,1.06,0x593033,.98,{yaw:index});
  fx.stamp('flame',at(e,.91),1.21,1.54,0xf68339,.98,{seed:index/4});
  fx.flare(at(e,.94),.62,palette.gold,.56);
  if(fx.bossHints&&aimedEmber(f,e)){
    // The two dark brackets close on the seed that is actually in the dive
    // lane. They stay beside it, leaving its silhouette and both exits clear.
    const dir=Math.atan2(f.end.z-f.start.z,f.end.x-f.start.x);
    for(const side of [-1,1]){
      const r=f.locked?1.2:1.58;
      const notch=[local(e,dir,-.61,side*r,.22),local(e,dir,0,side*(r-.30),.26),local(e,dir,.61,side*r,.22)];
      fx.ribbon(notch,.29,0x562e48,.98);
      fx.ribbon(notch,.13,f.locked?0xffeec5:0xdcc198,.97);
    }
  }
}
function heat(g,fx,f) {
  const live=g.phase==='active',alive=f.embers.filter(e=>e.alive);
  const reach=3.5+alive.length*.8,t=timed(g,fx);
  for(const [i,e] of alive.entries()){
    if(!live){
      fx.ring(e,reach,.11,palette.umber,.82,{y:.16});
      for(let k=0;k<5;k++)fx.ring(e,reach,.14,palette.orange,.97,{y:.23,start:k*TAU/5,end:k*TAU/5+.66});
      continue;
    }
    const r=f.wave;
    fx.ring(e,r+.63,.11,palette.red,.94,{y:.16});
    if(r>.77)fx.ring(e,r-.63,.10,palette.orange,.88,{y:.17});
    // The translucent rings ripple upward from the damage band. The spent interior stays clear.
    for(let k=0;k<4;k++){
      const points=[],core=[],skirt=[];
      for(let n=0;n<=8;n++){
        const a=(k+n/8)*TAU/4;
        const h=.46+.88*Math.pow(.5+.5*Math.sin(a*3-t*4+i),2);
        points.push(radial(e,a,r,h));core.push(radial(e,a,r-.12,h+.13));
        skirt.push(radial(e,a,Math.max(.16,r-.15),.24+.2*Math.sin(a*3+i)**2));
      }
      const leading=points.map((p,n)=>{const a=(k+n/8)*TAU/4;return radial(e,a,r+.23,.18);});
      // A hot front curls over the floor like a folded fan. Its spent interior is open.
      fx.sheet(leading,points,0xa43b25,0xf5903a,.74);
      fx.sheet(points,skirt,0xffb550,0xc44528,.64);
      fx.trail('flame',points,.72,palette.orange,.76,{seed:(k+i*.5)/4});
      fx.ribbon(core,.15,palette.cream,.85,ribbonFullGlow);
    }
  }
}
function crashLanding(g,fx){
  const f=g.rainbow,p=g.pose,orientation=f.landDir??{x:1,z:0};
  const a=Math.atan2(orientation.z,orientation.x),dive=f.landing==='dive';
  const elapsed=g.elapsed,settled=clamp(elapsed/1.10),u=fx.reduced?.73:settled;
  const spread=1-(1-u)**3,flight=Math.sin(Math.PI*u),dust=1-clamp(elapsed/.93);
  // A skid ends at the actual stopping point; the single heavy impression
  // underneath the breast is low and dark throughout the counter window.
  const track=dive?4.15:1.16;
  for(const side of [-1,1]){
    const outside=[],inside=[];
    for(let k=0;k<=9;k++){
      const v=k/9,bow=Math.sin(Math.PI*v);
      const root=local(p,a,-track*(1-v),side*(.49+.88*(1-v)+.12*bow),.13);
      outside.push(local(root,a,0,side*(.06+.33*bow),.14));
      inside.push(local(root,a,0,-side*(.04+.15*bow),.14));
    }
    fx.sheet(inside,outside,0x553842,0x9b6551,.85);
    // One ochre plume rolls off each side in the original direction of flight.
    if(dust>0){
      const foot=[],lip=[],insideCurl=[];
      for(let k=0;k<=13;k++){
        const v=k/13,bow=Math.sin(Math.PI*v);
        const sweep=-1.12+v*(dive?3.2:2.25);
        const width=.74+bow*(.35+1.46*spread);
        const root=local(p,a,sweep,side*width,.16);
        const lobes=.65+.35*Math.cos((3.5*v+.17)*TAU);
        const height=(.32+1.33*flight)*bow*lobes;
        foot.push(root);
        lip.push(local(root,a,.19*spread,side*.28,.19+height));
        insideCurl.push(local(root,a,.22,side*.47,.18+height*.47));
      }
      fx.sheet(foot,lip,0x79524b,0xd1a977,dust*.86);
      fx.sheet(lip,insideCurl,0xe3c392,0xa37962,dust*.77);
    }
    for(let k=0;k<3;k++){
      const d=.62+k*.54,throwAngle=a+side*(.49+.38*k);
      const lift=.22+flight*(.74+k*.13);
      const heel=radial(p,throwAngle,d+.93*spread,lift);
      const tip=radial(heel,throwAngle+side*.27,1.17+.23*k,lift+.12+.28*flight);
      // Charred primary feathers settle in the dirt. No bright blast circle
      // underneath the vulnerable target to compete with the real counter ring.
      pinion(fx,heel,tip,throwAngle+Math.PI*.5,.20+.02*k,
        k%2?[0x4c3846,0x8e4941,0xc98453,0xd3a578]:[0x57505a,0x91694f,0xc6a47c,0xe3ca95],side*.16);
    }
  }
  if(elapsed<.38){
    const fade=1-elapsed/.38;
    for(let k=0;k<5;k++){
      const angle=a+(k-2)*.39,r=.4+(1-fade)*(1.82+.37*(k%2));
      const tip=radial(p,angle,r,.28+.60*Math.sin(Math.PI*(1-fade)));
      fx.shard(tip,.12+.09*(k%2),.29+.14*(k%3),0xac7f62,fade,{yaw:angle,lean:.48});
    }
  }
}
function landing(g,fx,grounded) {
  if(!g.pose)return;
  if(grounded){crashLanding(g,fx);return;}
  const t=clamp(g.elapsed/.72),spin=g.facingYaw||0,stretch=fx.reduced?1:t;
  const n=4;
  for(let i=0;i<n;i++){
    const a=TAU*i/n+.36+spin*.18;
    const d=1.20+1.32*stretch;
    const rise=fx.reduced?.14:Math.sin(Math.PI*t)*.43;
    feather(fx,radial(g.pose,a,d,.20+rise),a+.57,.94,.28,plumage[i],-.13);
  }
}
export function drawRainbowEffects(g,fx) {
  if(g?.kind!=='rainbow'||!['warning','active','recovery'].includes(g.phase))return false;
  const f=g.rainbow;
  if(g.stage===2){
    if(!f)return false;
    for(const [i,e] of f.embers.entries())ember(g,fx,e,i);
    if(f.beat==='dive')dive(g,fx,f.start,f.end,1.45,f.locked);
    if(f.beat==='heat')heat(g,fx,f);
    if(f.beat==='land')landing(g,fx,f.outcome==='grounded');
    return true;
  }
  if(g.stage!==1)return false;
  if(g.phase==='recovery'){landing(g,fx,false);return true;}
  const s=g.openingArt;
  if(g.castMoveId===126 && s?.lines)fireGlyph(g,fx,s);
  else if(g.castMoveId===211 && Number.isFinite(s?.inner))steelWings(g,fx,s);
  else if(g.castMoveId===19 && g.start && g.end)dive(g,fx,g.start,g.end,g.laneWidth,true);
  else return false;
  return true;
}
