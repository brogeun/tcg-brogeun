import {lightningConductor} from './beast-arts.mjs';
// Positions supplied to the shared effect batch are arena coordinates with height above terrain.
const TAU = Math.PI*2;
const clamp = (x,lo=0,hi=1) => Math.max(lo,Math.min(hi,x));
const smooth = t => t*t*(3-2*t);
const at = (p,y) => ({x:p.x,y,z:p.z});
const polar = (p,a,r,y=.15) => ({x:p.x+r*Math.cos(a),y,z:p.z+r*Math.sin(a)});
const lerp = (a,b,t,y=.15) => ({x:a.x+(b.x-a.x)*t,y,z:a.z+(b.z-a.z)*t});
const bearing = (a,b) => Math.atan2(b.z-a.z,b.x-a.x);
const planarDistance = (a,b) => Math.hypot(b.x-a.x,b.z-a.z);
const arcOptions = {glow:true,taper:.72};
const amber = 0xffb32c, paleGold = 0xfff3a3, ion = 0x75b9fc;
const magma = 0xf34315, flame = 0xff922c, hot = 0xffec9b;
const water = 0x329bc5, foam = 0xbafaf7, ice = 0xa1e7ff;
const time = (g,fx) => fx.reduced ? .42 : g.elapsed;

// Keep the dark rim in the surface pass. It separates hot cores from sunlit rock and snow.
function filament(fx,points,color,width=.18,alpha=1){
  fx.ribbon(points,width*2.15,0x533a68,.86*alpha,{taper:.4});
  fx.ribbon(points,width*1.72,color,.92*alpha,{glow:true,taper:.46});
  fx.ribbon(points,width*.69,0xfffad5,.98*alpha,{glow:true,taper:.56});
}
function quad(fx,a,b,c,d,color,alpha=1){
  fx.facet(a,b,c,color,alpha);fx.facet(a,c,d,color,alpha);
}
function muzzle(fx,origin,heading,height){
  const skull=fx.anchor?.('head');
  return skull?polar(skull,heading,.49,skull.y-.08):polar(origin,heading,1.12,height);
}
function inCoil(fx,p,heading,charge,t){
  // Opposite jaws of corona curl outward along the mane, leaving the face unoccluded.
  for(const side of [-1,1]){
    const around=heading+side*Math.PI*.5,base=polar(p,around,.42,p.y-.16);
    const path=[base,polar(p,around,1.16+charge*.36,p.y+.18),polar(p,around,.84,p.y+.55),
      polar(p,around,1.31+.38*charge,p.y+.96+.11*Math.sin(5*t))];
    filament(fx,path,side>0?0xad87ff:0xffbe36,.14+charge*.10,.48+.51*charge);
  }
}
function groundArc(fx,a,b,seed,col=amber,width=.20,height=.43){
  const n=8,normal=bearing(a,b)+Math.PI/2,points=[];
  for(let i=0;i<=n;i++){
    const u=i/n,jag=Math.sin(Math.PI*u)*Math.sin(i*2.75+seed)*.68;
    points.push(polar(lerp(a,b,u),normal,jag,height+Math.sin(Math.PI*u)*(.4+.25*Math.sin(i+seed))));
  }
  filament(fx,points,col,width);
  for(const i of [2,6]){
    const p=points[i],mid=polar(p,normal+.55,i===2?.77:-.77,p.y+.18);
    fx.ribbon([p,mid,polar(mid,normal-.45,i===2?.68:-.68,.35)],.095,col,.86,arcOptions);
  }
}
function returnStroke(fx,points,width,life,color,taper=.68){
  // The charge follows the bend like a tapered brush stroke. The broad violet
  // limb stays opaque on sand; only the hairline on its leading edge emits light.
  fx.ribbon(points,width,0x563066,life,{taper});
  fx.ribbon(points,width*.75,color,life,{taper});
  fx.ribbon(points,width*.31,0xfff3bb,life,{taper,glow:true});
}
function anvilCloud(fx,p,power){
  // Broad scalloped crown, torn sides and a hot copper underbelly. All lobes
  // belong to one low storm shelf above the leader, clear of the hit marker.
  const lobes=[[-1.11,.06,.08,1.18,.56],[-.50,-.12,.53,1.16,.71],
    [.46,-.16,.63,1.19,.81],[1.33,.08,.15,1.04,.55],[.24,.26,-.06,1.45,.52]];
  for(const [x,z,y,w,h] of lobes){
    const center={x:p.x+x,y:p.y+y,z:p.z+z};
    const top=at(center,center.y+h),bottom=at(center,center.y-h*.88);
    let a=polar(center,0,w,center.y);
    for(let i=1;i<=7;i++){
      const b=polar(center,i*TAU/7,w,center.y+h*.13*Math.sin(i*2.15));
      fx.facet(a,b,top,i<4?0x615975:0x45435f,power);
      fx.facet(b,a,bottom,i<4?0x905767:0x64455f,power);
      a=b;
    }
  }
}
const boltPath=[[-1.62,-.48,1],[-.68,-.52,.89],[.07,-.25,.73],[-.52,-.22,.72],
  [.32,.02,.54],[.92,.22,.45],[.38,.21,.44],[-.11,.04,.22],[.18,-.08,.14],[0,0,0]];
function boltSpine(p,height,life=0){
  // The after-channel bows slightly as the branches extinguish. The ends stay pinned.
  return boltPath.map(([x,z,h])=>({
    x:p.x+x+Math.sin(h*Math.PI*2)*life*.22,y:.15+height*h,z:p.z+z-life*.12*Math.sin(h*Math.PI)
  }));
}
function channelSection(path,start,end){
  const last=path.length-1;
  const sample=t=>{
    const i=Math.min(Math.floor(t),last-1),u=t-i,a=path[i],b=path[i+1];
    return lerp(a,b,u,a.y+(b.y-a.y)*u);
  };
  const a=clamp(start)*last,b=clamp(end)*last;
  return [sample(a),...path.slice(Math.floor(a)+1,Math.ceil(b)),sample(b)];
}
function forkedBolt(fx,p,height,life){
  const u=fx.reduced?.37:life,points=boltSpine(p,height,u),flash=.56+.44*(1-u);
  anvilCloud(fx,points[0],.93-.43*u);
  // A pale leader meets the ground at the very first damaging frame. The much
  // wider return stroke races up the same channel, then contracts to a hot wire.
  const width=.49+.67*(1-u*u);
  returnStroke(fx,points,width,flash,0xffb13f,.18);
  const front=1-smooth(clamp(u/.70)),tail=Math.min(1,front+.48);
  if(tail>front+.02){
    const surge=channelSection(points,front,tail);
    fx.ribbon(surge,width*(1.12+.28*Math.sin(Math.PI*u)),0xffc963,.95-.38*u,{taper:.26});
    fx.ribbon(surge,width*.73,0xffffd8,.98-.30*u,{glow:true,taper:.20});
  }
  // Branches fork on actual bends in the channel. Their tips die back toward
  // the trunk; no free-floating lightning decals are used in the air.
  const limbs=[
    [2,[[1.13,.23,-.24],[1.52,.40,-1.05],[2.18,.62,-1.17],[2.86,.74,-2.21]],.42],
    [3,[[-.83,.46,-.12],[-1.78,.61,-1.24],[-1.69,.83,-1.42],[-3.08,1.13,-2.60]],.49],
    [5,[[.78,-.35,-.30],[1.22,-.42,-1.28],[2.12,-.67,-1.69]],.38]
  ];
  for(const [node,offsets,w] of limbs){
    const base=points[node],branch=[base,...offsets.map(([x,z,y])=>({x:base.x+x,z:base.z+z,y:base.y+y}))];
    const reach=1-.76*smooth(clamp((u-.23-node*.023)/.68));
    returnStroke(fx,channelSection(branch,0,reach),w,flash*.94,node===3?0xffcd74:0xd9bcff,.78);
    if(!fx.reduced&&reach>.68){
      const fork=branch[2],s=node===3?-1:1;
      fx.ribbon([fork,polar(fork,s>0?.22:2.74,.61,fork.y-.17),
        {x:fork.x+s*1.08,y:fork.y-.89,z:fork.z+.34}],.20,0xe6c5ff,.77*reach,{taper:.85});
    }
  }
  fx.flare(at(p,.28),1.65,0xffd778,.44*flash);
}
function strikeGround(fx,p,r,life){
  const travel=fx.reduced?.63:life,reach=r*(.24+.74*smooth(clamp(travel*3.2)));
  const glow=1-.59*life;
  // On contact basalt splinters tilt up at the noses of six branching cracks.
  for(let i=0;i<6;i++){
    const a=i*TAU/6+.42,root=polar(p,a,.12,.16),joint=polar(p,a+.21,reach*.52,.17);
    const outer=polar(p,a-.06,reach,.16);
    fx.ribbon([root,joint,outer],.44,0x4b3340,.95,{taper:.76});
    fx.ribbon([root,joint,outer],.20,0xffb548,glow,{taper:.82,glow:true});
    if(travel<.83){
      const left=polar(p,a-.20,reach*.48,.17),right=polar(p,a+.21,reach*.57,.16);
      const peak=polar(p,a+.09,reach*.83,.24+(1-travel)*1.18);
      fx.facet(left,peak,outer,0xbc6656,glow);
      fx.facet(peak,right,outer,0xfcb04c,glow);
    }
    if(i%2===0){
      const chip=polar(p,a,r*(.30+.54*travel),.20+4*travel*(1-travel)*1.12);
      fx.shard(chip,.25,.63,0x665061,.98,{yaw:a,lean:.58});
      fx.trail('storm',[at(chip,chip.y+.6),joint],.69,0xffd574,glow,{seed:i/6});
    }
  }
  if(life<.43){
    const rays=fx.reduced?3:5;
    for(let i=0;i<rays;i++){
      const a=i*TAU/rays+.25,foot=polar(p,a,r*.22,.20),tip=polar(p,a,reach,.48+1.35*(1-life/.43));
      fx.trail('storm',[foot,tip],1.22,0xffc66b,.95,{seed:i/rays});
    }
  }
}
function stormTarget(fx,p,r,locked,t,progress){
  fx.ring(p,r,.14,locked?paleGold:ion,.91,{y:.18,glow:true});
  for(let i=0;i<4;i++){
    const a=i*TAU/4+(locked?0:t*.52),d=r+.86-.54*progress;
    const outer=polar(p,a,d,.4),inside=polar(p,a,r*.80,.24);
    fx.ribbon([polar(outer,a+1.75,.34,.4),inside,polar(outer,a-1.75,.34,.4)],.12,
      locked?amber:ice,.87,{glow:true,taper:.48});
  }
  if(locked){
    const h=3.5+progress*1.8;
    fx.stroke(at(p,h),at(p,Math.max(1.30,h-1.15)),.11,amber,.76,arcOptions);
    fx.flare(at(p,h),.86,0xffc851,.76);
  }
}
function thunderbolt(g,fx){
  const p=g.target,t=time(g,fx);
  const origin=g.pose||g.origin||p,head=muzzle(fx,origin,bearing(origin,p),2.34);
  if(g.phase==='warning'){
    const charge=clamp(g.elapsed/g.warn);
    stormTarget(fx,p,g.hitRadius,g.locked,t,charge);
    inCoil(fx,head,bearing(origin,p),charge,t);
    if(g.locked&&charge>.65){
      const spine=boltSpine(p,6.95),cloud=spine[0];
      anvilCloud(fx,cloud,.94*smooth(clamp((charge-.65)/.21)));
      const descent=.05+.65*smooth(clamp((charge-.65)/.35));
      returnStroke(fx,channelSection(spine,0,descent),.40,.84,ion);
      const u=smooth(clamp((charge-.65)/.35));
      for(const side of [-1,1]){
        const start=polar(head,bearing(origin,p)+side*1.69,1.78-1.04*u,head.y+.46+.64*u);
        fx.stamp('storm',start,.92+.38*u,1.89-.58*u,amber,.95,{angle:side*.44,seed:(side+1)*.35});
      }
    }
    return;
  }
  if(g.phase==='active'){
    const u=clamp(g.elapsed/g.active);
    fx.ring(p,g.hitRadius,.14,paleGold,.73,{y:.17,glow:true});
    forkedBolt(fx,p,6.95,u);
    // A short arcing stream connects the mane to the descending leader during discharge.
    if(u<.44&&planarDistance(origin,p)>2.4){
      const hook=lerp(head,p,.37,head.y+1.58),hinge=lerp(head,p,.60,head.y+.57);
      const join=at(p,2.26);
      returnStroke(fx,[head,hook,hinge,join],.58,.82,0xc2a3ff);
    }
    strikeGround(fx,p,g.hitRadius,u);
    conductorGlass(fx,lightningConductor(g),p,.15+.85*smooth(clamp(u/.65)),false);
    inCoil(fx,head,bearing(origin,p),1-u,t);
    return;
  }
  electricAsh(fx,p,t,g.elapsed,Boolean(g.bonus));
  conductorGlass(fx,lightningConductor(g),p,1,false);
}
function conductorGlass(fx,p,contact,grow,discharged){
  // Forked, vitrified rock is the lure itself. Its feet, shape and position
  // persist across the recharge interval and into the next Quick Attack.
  const h=discharged?.55:1,origin=at(p,.17);
  const points=[[-.77,.27,.28],[-.13,.82,.65],[-.42,1.87,.20],[.22,.99,-.06],[.73,1.49,-.23]];
  const prongs=points.map(([x,y,z])=>({x:p.x+x*grow,y:.16+y*grow*h,z:p.z+z*grow}));
  const amberFace=discharged?0x6790a0:0xd4923b,seam=discharged?0x90d6c9:0xffe09a;
  const root=polar(p,1.87,.43*grow,.19);
  for(const [a,b,c] of [[origin,prongs[0],prongs[1]],[prongs[3],prongs[1],prongs[2]],[prongs[3],origin,prongs[4]]]){
    fx.facet(a,b,c,0x473851,1);
    fx.facet(b,root,c,amberFace,1);
    fx.ribbon([b,c],.13*grow,seam,.95,{taper:.70});
  }
  if(contact&&planarDistance(contact,p)>.15){
    const mid=lerp(contact,p,.52,.16);
    fx.ribbon([at(contact,.16),polar(mid,bearing(contact,p)+Math.PI/2,.28,.16),origin],.26,0xae854e,.78,{taper:.42});
  }
}
function electricAsh(fx,p,t,elapsed,grounded){
  const fade=clamp(1-elapsed/2,.20,1);
  fx.disc(at(p,.14),1.43,grounded?0x535768:0x653d37,.32*fade);
  for(let i=0;i<5;i++){
    const a=i*TAU/5+.21;
    fx.ribbon([at(p,.13),polar(p,a+.22,.72,.16),polar(p,a,1.45,.16)],.11,grounded?0x6fd6dd:0xe2a844,fade*.67);
  }
  fx.flare(at(p,.42+Math.sin(t*4)*.13),.66,grounded?0x89f3e0:amber,fade*.62);
}
function rails(fx,a,b,width,color,opacity=.64){
  const angle=bearing(a,b)+Math.PI/2;
  for(const side of [-1,1])fx.stroke(polar(a,angle,side*width),polar(b,angle,side*width),.13,color,opacity,{glow:true});
}
function dash(g,fx){
  const v=g.beast,t=time(g,fx),grounded=Boolean(g.beastMemory.grounded&&g.phase==='recovery');
  const color=grounded?0x83e6db:v.locked?paleGold:amber;
  conductorGlass(fx,v.rod,g.target,1,grounded);
  if(g.phase==='recovery'){
    electricAsh(fx,v.rod,t,g.elapsed,grounded);
    if(!grounded)groundArc(fx,v.start,v.end,.3,amber,.10,.18);
    return;
  }
  if(fx.bossHints)fx.ring(v.rod,1.65,.15,0x77e4e8,.91,{y:.19,glow:true});
  rails(fx,v.start,v.end,1.25,color,v.locked?.89:.56);
  for(let i=1;i<=6;i++){
    const p=polar(lerp(v.start,v.end,i/7),v.heading+Math.PI/2,i%2?.26:-.26,.21);
    fx.disc(p,.22,color,.69);
    for(const side of [-1,1])fx.flare(polar(p,v.heading+side*.57,.30,.29),.25,color,.71);
  }
  if(g.phase==='active'){
    const u=clamp(g.elapsed/g.active),head=lerp(v.start,v.end,u,1.06),tail=lerp(v.start,v.end,Math.max(0,u-.72),.47);
    for(const sign of [-1,1]){
      const middle=polar(lerp(tail,head,.51),v.heading+sign*Math.PI/2,.5,1.1);
      fx.trail('storm',[tail,middle,head],1.70,amber,.95,{seed:(sign+1)*.36});
    }
    groundArc(fx,tail,head,t*4,ion,.17,1.0);
    // Three stepped bow waves bank toward the actual live head, independent of terrain scale.
    const nose=muzzle(fx,head,v.heading,1.55);
    for(const side of [-1,1]){
      const shoulder=polar(nose,v.heading+side*1.94,1.32,nose.y+.2);
      const wing=polar(shoulder,v.heading+side*2.18,1.25,shoulder.y-.32);
      const wake=polar(wing,v.heading+side*2.83,1.55,Math.max(.23,wing.y-.64));
      filament(fx,[nose,shoulder,wing,wake],ion,.22,.82);
    }
    fx.flare(head,1.75,0xffffcd,.68);
  }
}
function thunder(g,fx){
  const v=g.beast,t=time(g,fx);
  if(g.phase==='recovery'){electricAsh(fx,v.target,t,g.elapsed,false);return;}
  if(g.phase==='warning'||g.elapsed<.5)stormTarget(fx,v.target,2.6,true,t,clamp(g.elapsed/g.warn));
  if(v.echo)rails(fx,v.trail.start,v.trail.end,1.4,0xf4bb47,.67);
  if(g.phase==='active'&&g.elapsed<.54){
    const impact=clamp(g.elapsed/.54);
    forkedBolt(fx,v.target,9.4,impact);strikeGround(fx,v.target,2.6,impact);
  }
  else if(g.phase==='active')electricAsh(fx,v.target,t,g.elapsed,false);
  if(!v.echo||g.phase!=='active'||g.elapsed<=.50)return;
  const front=lerp(v.trail.start,v.trail.end,smooth(clamp((g.elapsed-.50)/.28)),.53);
  groundArc(fx,v.trail.start,front,t*6,amber,.31,.62);
  fx.stamp('storm',at(front,1.05),2.1,2.66,amber,.96,{angle:-.36});
  fx.flare(front,1.35,0xffe791,.59);
}
function plume(fx,p,height,radius,t,seed){
  const a=seed+t*.48,foot=at(p,.16),tip=polar(foot,a,.61*radius,.15+height);
  const lip=polar(foot,a+Math.PI*.5,radius,.19+height*.23);
  const right=polar(foot,a-Math.PI*.5,radius*.78,.18+height*.30);
  const spine=polar(foot,a+.38,radius*.43,height*.54);
  const hook=polar(p,a+2.3,radius*.50,height*.76);
  fx.facet(foot,lip,spine,0x921f16,.95);
  fx.facet(foot,spine,right,0xef4818,.98);
  fx.facet(lip,hook,spine,0xc83215,.95);
  fx.facet(right,spine,tip,0xff891e,.96);
  fx.facet(spine,hook,tip,0xf34816,.95);
  fx.ribbon([foot,spine,tip],radius*.61,0xffcf56,.99,{taper:.95,glow:true});
  fx.stamp('flame',at(p,height*.56),radius*2.55,height*1.16,flame,.98,{angle:.12*Math.sin(seed),seed:seed*.15});
  fx.flare(foot,radius*.96,hot,.35);
}
// Each hot front peels off the same torn sheet. Its bottom lip follows the
// collision capsule, while the tall, cooler folds are drawn back into spent ground.
function fireFront(fx,origin,angle,travel,laneWidth,t,arm,strength){
  if(strength<=0||travel<=.02)return;
  const reach=Math.min(travel,4.6+.55*Math.sin(arm*2.3));
  const width=Math.min(laneWidth,travel*.64+.13);
  const nose=polar(origin,angle,travel,.19),side=angle+Math.PI/2;
  const point=(behind,across,y)=>polar(polar(nose,angle,-behind),side,across,y);
  // A broken bed of cooling fuel connects the fold to the crater, even when
  // the danger has moved on. It stays far darker than the moving wall.
  if(travel>1.4){
    const widthAt=Math.min(.55,travel*.09),length=travel-.55;
    let left=at(origin,.15),right=left,ridge=at(origin,.18);
    for(let j=1;j<=5;j++){
      const u=j/5,r=length*u,asym=.11*Math.sin(j*2.27+arm);
      const middle=polar(origin,angle,r,.18);
      const nextLeft=polar(middle,side,widthAt*(.23+.94*u+asym),.17);
      const nextRight=polar(middle,side,-widthAt*(.28+.80*u-asym),.16);
      const nextRidge=polar(middle,side,asym,.21+u*.15);
      quad(fx,left,nextLeft,nextRidge,ridge,j<4?0x522c34:0x9c3a32,.95*strength);
      quad(fx,ridge,nextRidge,nextRight,right,j<4?0x733836:0xc55632,.96*strength);
      left=nextLeft;right=nextRight;ridge=nextRidge;
    }
  }
  // A concave breaker rather than a round missile: each side of the hot lip
  // curls over a separate red fold, joined underneath by the darker firebed.
  const base=[],brow=[],lip=[],roll=[],back=[],tongue=[];
  const slices=fx.reduced?6:8;
  const height=(.92+.16*Math.sin(arm*2.51))*Math.min(1,travel/1.5);
  for(let j=0;j<=slices;j++){
    const u=2*j/slices-1,abs=Math.abs(u),d=abs*abs*.70;
    const lobe=.5+.5*Math.sin(5.2*u+arm*1.89+t*3.4);
    const cut=.5+.5*Math.cos(7.4*u-arm-t*4.2);
    base.push(point(d*.82,u*width,.16));
    brow.push(point(d+.09,u*width,.20+height*(.32+.24*(1-abs))));
    lip.push(point(d+.31+.10*lobe,u*width,.26+height*(.73+.23*lobe)*(1-.28*abs)));
    roll.push(point(Math.min(travel,d+.65+.20*cut),u*width*.94,
      .20+height*(1.09+.65*lobe)*(1-.31*abs)));
    back.push(point(Math.min(travel,reach*(.44+.12*cut)),u*width*(.87-.22*cut),
      .15+height*(.48+.69*cut)*(1-.64*abs)));
    tongue.push(point(reach*(.64+.36*cut),u*width*(.51+.15*lobe),
      .16+height*(.26+1.30*cut*cut)*(1-.46*abs)));
    const depth=[.82,1,.72,.16,-.51,-1];
    [base,brow,lip,roll,back,tongue].forEach((row,index)=>{
      row[j].u=u;row[j].v=depth[index];
    });
    if(j){
      const k=j-1;
      quad(fx,base[k],base[j],brow[j],brow[k],0x842637,strength);
      quad(fx,brow[k],brow[j],lip[j],lip[k],0xffb735,strength);
      if(fx.inkSurface){
        fx.inkSurface('fireFold',lip[k],lip[j],roll[j],roll[k],strength);
        fx.inkSurface('fireFold',roll[k],roll[j],back[j],back[k],strength);
        fx.inkSurface('fireFold',back[k],back[j],tongue[j],tongue[k],strength);
      }else{
        quad(fx,lip[k],lip[j],roll[j],roll[k],0xffdf74,strength);
        quad(fx,roll[k],roll[j],back[j],back[k],lobe>.45?0xfa772b:0xe14b2c,strength);
        quad(fx,back[k],back[j],tongue[j],tongue[k],cut>.56?0xc74334:0x992c33,strength);
      }
    }
  }
  fx.ribbon(lip,.10,0xffe7a1,.77*strength,{glow:true});
  const warm=point(Math.min(.86,travel),0,.93*height+.16);
  const fold=point(reach*.64,Math.sin(arm*3)*.27,.47+height);
  const spent=point(reach,.16*Math.cos(arm),.33+height*.30);
  fx.trail('flame',[nose,warm,fold,spent],width*2.21,0xffa244,.46*strength,{seed:arm/5});
}
function cinders(fx,p,rad,h,t,n=7){
  for(let i=0;i<n;i++){
    const u=(t*.75+i*.377)%1,a=i*2.40;
    const tip=polar(p,a,rad*(.35+u*.7),.4+h*u);
    fx.stroke(tip,polar(tip,a+.31,.12+.12*u,tip.y-.16-.18*u),.08,0xffce75,(1-u)*.8+.16,arcOptions);
  }
}
function char(fx,p,r,fade=.64){
  for(let i=0;i<5;i++){
    const a=i*TAU/5+.14;
    fx.ribbon([polar(p,a,r*.22,.15),polar(p,a+.25,r*.65,.16),polar(p,a,r,.15)],
      .14,0xbb633c,fade,{taper:.6});
  }
}
function eruption(g,fx){
  const p=g.ringCenter,t=time(g,fx),r=(g.inner+g.outer)/2;
  if(g.phase==='recovery'){
    char(fx,p,2,g.bonus?.76:.45);cinders(fx,p,1.1,1.9,t,4);return;
  }
  if(g.inner>.05)fx.ring(p,g.inner,.16,0xffac65,.88,{y:.16,glow:true});
  fx.ring(p,g.outer,.17,0xffa456,.91,{y:.16,glow:true});
  if(fx.bossHints&&g.phase==='warning'&&g.coreRadius)fx.ring(p,g.coreRadius,.15,0x91dfc8,.94,{y:.23,glow:true});
  const n=Math.max(8,Math.min(16,Math.ceil(r*1.36)));
  const u=g.phase==='active'?clamp(g.elapsed/g.active):0;
  for(let i=0;i<n;i++){
    const a=i*TAU/n,pit=polar(p,a,r,.16),angle=.2*Math.sin(i*2.13);
    const seam=[polar(p,a-.13,r-.49,.16),polar(p,a+.02,r+.34,.18),polar(p,a+.16,r+angle,.16)];
    fx.ribbon(seam,.18,flame,.81,{glow:true,taper:.45});
    if(g.phase==='active'){
      const height=(1.36+2.4*Math.sin(Math.PI*(.12+.77*u)))*(.70+.28*Math.sin(i*2.4));
      plume(fx,pit,height,.56+.32*(i%3)/2,t,i*.74);
      if(!(i%3))fx.shard(polar(p,a,r+.32,.4+1.42*Math.sin(Math.PI*u)),.28,.52,0x714339,.96,{yaw:a,lean:.72});
    }else if(!(i%2)){
      fx.flare(pit,.61+.39*clamp(g.elapsed/g.warn),0xff9935,.58);
    }
  }
}
function breath(g,fx){
  const v=g.beast,t=time(g,fx),p=v.origin;
  if(g.phase==='recovery'){char(fx,p,1.65);cinders(fx,p,1.1,1.7,t,5);return;}
  for(const side of [-1,1])fx.stroke(at(p,.2),polar(p,v.heading+side*v.width,v.reach,.2),.15,
    g.phase==='warning'?0xfcbb78:0xff944e,.82,{glow:true});
  if(g.phase==='warning'){
    const lo=Math.min(v.aim-.78,v.aim+.78);
    fx.ring(p,v.reach*.70,.16,flame,.67,{y:.18,start:lo,end:lo+1.56,glow:true});
    const edge=v.aim+v.turn*.78;
    const arrow=polar(p,edge,v.reach*.70,.28);
    fx.ribbon([polar(arrow,edge-v.turn*1.9,.85,.28),arrow,polar(arrow,edge-v.turn*1.14,.78,.28)],
      .20,hot,.90,arcOptions);
    const mouth=muzzle(fx,p,v.heading,1.60);
    const pull=clamp(g.elapsed/g.warn);
    for(let i=0;i<5;i++){
      const a=v.heading+i*TAU/5,dist=1.15+(1-pull)*.88;
      const outer=polar(mouth,a,dist,mouth.y+.24*Math.sin(a));
      const hook=polar(mouth,a+.45,dist*.5,mouth.y+.40);
      fx.ribbon([outer,hook,mouth],.26,0xff8028,.87,{taper:.72});
    }
    fx.flare(mouth,.80+pull*.56,flame,.68);
    return;
  }
  const mouth=muzzle(fx,p,v.heading,1.55),side=v.heading+Math.PI*.5;
  const travel=t*3.5;
  // Continuous cone, visibly rooting the burning jet in the caster's animated head.
  // Each section has its own wind shear; the crest brightens while the far wall stays red.
  let last;
  for(let i=0;i<=9;i++){
    const u=i/9,axis=lerp(mouth,polar(p,v.heading,v.reach),u,mouth.y*(1-u)+1.01*u);
    const radius=.14+Math.tan(v.width)*v.reach*u*.82;
    const ripple=.8+.18*Math.sin(u*15-travel*2);
    const west=polar(axis,side,radius*ripple,axis.y+.10*Math.sin(i+travel));
    const east=polar(axis,side,-radius*ripple,axis.y-.17);
    const center=polar(axis,side,Math.sin(u*13-3*travel)*radius*.19,axis.y+.18+radius*.43);
    const low=at(axis,Math.max(.22,axis.y-radius*.47));
    if(last){
      quad(fx,last[0],west,center,last[2],i%3===0?0xd74919:0xee651a,.94);
      quad(fx,last[2],center,east,last[1],i%3===0?0xf98523:0xffa631,.93);
      quad(fx,last[0],last[3],low,west,0xaf321c,.94);
      quad(fx,last[1],east,low,last[3],0xcc431b,.94);
    }
    if(i%2===1){
      const fin=polar(axis,v.heading,-.60-u*.56,axis.y+.28+.41*u);
      fx.trail('flame',[fin,center,polar(axis,v.heading,.59+u,axis.y+.34+radius*.58)],.89+1.43*u,flame,.99,{seed:u});
    }
    last=[west,east,center,low];
  }
  cinders(fx,polar(p,v.heading,v.reach*.88),1.8,2.4,t,6);
  fx.flare(mouth,.94,hot,.84);
}
// From the center of 大, clockwise in the image: crown, right arm, right
// foot, left foot, left arm. These same five strokes become the live lanes.
const fireStrokes=[
  [[0,.18],[.02,.57],[.10,.96],[.16,1.39]],
  [[0,.18],[.40,.22],[.79,.27],[1.23,.29]],
  [[0,.18],[.33,-.14],[.76,-.63],[1.28,-.98]],
  [[0,.18],[-.32,-.30],[-.73,-.78],[-1.24,-1.08]],
  [[0,.18],[-.43,.18],[-.80,.16],[-1.22,.15]]
];
const strokeStart=[.34,.17,.69,.51,0],strokeLength=[.17,.17,.31,.18,.17];
function glyphBough(fx,points,width,energy){
  fx.ribbon(points,width,0x792d39,energy,{taper:.43});
  fx.ribbon(points,width*.72,0xff7130,energy,{taper:.55});
  fx.ribbon(points,width*.30,0xffe887,energy,{taper:.68});
}
function drawFireRelease(g,fx){
  const v=g.beast,p=v.origin,warning=g.phase==='warning',t=g.elapsed;
  const written=warning?clamp(t/g.warn*1.17):1;
  const loading=warning?smooth(clamp((t/g.warn-.71)/.29)):1;
  const launch=warning?0:clamp(t/.43);
  if(launch>=1)return;
  const skull=muzzle(fx,p,v.heading,2.1);
  const mouth=polar(skull,v.heading,.44,skull.y+1.73);
  const emitter=lerp(mouth,p,.07*loading,mouth.y+.88+.40*loading);
  const size=1.54+.32*written+.15*loading;
  const collapse=smooth(launch);
  const topLane=Math.round((-Math.PI/2-v.heading)/(TAU/5));
  const radius=warning?0:v.reach*clamp(t/1.3);
  const speedInk=fx.reduced?0:Math.sin(loading*Math.PI)*.08;
  for(let i=0;i<5;i++){
    const ink=clamp((written-strokeStart[i])/strokeLength[i]);
    if(ink<=.004)continue;
    const angle=v.heading+(topLane+i)*TAU/5;
    const vertices=fireStrokes[i].map(([x,y],j)=>{
      const u=j/3,localY=y*size;
      const glyph={x:emitter.x+x*size,y:emitter.y+localY*(1-.22*loading),
        z:emitter.z+.11*localY+.44*loading*u};
      const ground=polar(p,angle,radius*u,.19+.43*u);
      return lerp(glyph,ground,collapse,
        glyph.y*(1-collapse)+ground.y*collapse+(.34+speedInk)*Math.sin(launch*Math.PI)*u);
    });
    // Draw the original three written strokes in order; the left arm and
    // upper stalk grow from the tip back to the shared junction.
    if(ink<1){
      if(i===0||i===4)vertices.reverse();
      const cursor=ink*(vertices.length-1),last=Math.floor(cursor);
      const a=vertices[last],b=vertices[last+1];
      vertices.length=last+1;
      vertices.push(lerp(a,b,cursor-last,a.y+(b.y-a.y)*(cursor-last)));
    }
    const opacity=1-smooth(clamp((launch-.67)/.33));
    glyphBough(fx,vertices,size*(.53+.11*loading)*(1-.32*collapse),opacity);
    if(warning&&ink<1)fx.flare(vertices.at(-1),.50,0xffdb84,.57);
  }
}
function fireSpokeTell(fx,v,a){
  // Etched, interrupted paths stay legible on orange rock without ten
  // continuous neon rails competing with the glyph at the muzzle.
  for(const sign of [-1,1])for(const [near,far] of [[.13,.36],[.43,.65],[.73,.98]]){
    const axis=a+Math.PI*.5;
    const left=polar(polar(v.origin,a,v.reach*near),axis,v.width*sign,.16);
    const right=polar(polar(v.origin,a,v.reach*far),axis,v.width*sign,.16);
    fx.stroke(left,right,.19,0x713839,.91);
    fx.stroke(at(left,.19),at(right,.19),.07,0xffac64,.67);
  }
}
function drawingFurnace(fx,p,t,phase){
  const radius=4.1,draw=smooth(clamp(t));
  fx.disc(at(p,.13),radius,0x683534,.28+.12*draw);
  fx.ring(p,radius,.15,0xff9d60,.79,{y:.19});
  for(let i=0;i<6;i++){
    const a=i*TAU/6+.23,lip=polar(p,a,radius*.93,.18);
    const bend=polar(p,a+.11,radius*.60,.20),hub=polar(p,a-.30,.51,.21);
    fx.ribbon([lip,bend,hub],.37,0x612839,.96,{taper:.53});
    fx.ribbon([lip,bend,hub],.15,0xff803d,.33+.61*draw,{taper:.52});
    const offset=(i%2?.10:0)*(1-draw);
    const ash=polar(p,a+.07,Math.max(.3,radius*(1-.92*draw-offset)),.24+draw*.43);
    const to=polar(ash,a,-Math.min(.84,.30+draw*.60),ash.y+.18);
    fx.trail('flame',[ash,to],.62,0xe78353,.45+.41*draw,{seed:i/6});
  }
  fx.ring(p,Math.max(.28,radius*(1-draw)),.14,0xffbc70,.80,{y:.22});
  if(!fx.reduced)cinders(fx,p,1.0,.62,phase,4);
}
// The second damage area is a filled disk. Build one continuous inflated
// ground surface and float splitting scoria plates on its flanks.
function eruptFurnace(fx,p,pulse){
  const rad=4.1,count=fx.reduced?18:26;
  const lift=fx.reduced?.69:Math.sin(Math.PI*(.12+.88*clamp(pulse)));
  const opacity=1-smooth(clamp((pulse-.82)/.18));
  if(opacity<=0)return;
  const bands=[0,.22,.43,.62,.80,.92,1],layers=[];
  for(let n=0;n<bands.length;n++){
    const u=bands[n],row=[];
    for(let i=0;i<count;i++){
      const a=i*TAU/count,flute=.5+.5*Math.sin(3*a+.47+u*2.5);
      const edgePulse=fx.reduced?0:Math.sin(pulse*Math.PI)*.26;
      const r=rad*u*(1+(1-u)*.13*Math.sin(4*a+u+edgePulse));
      const neck=(1-u)*.32,shoulder=Math.sin(Math.PI*u);
      const y=.17+lift*(4.8*(1-u)+shoulder*(.73+3.33*flute*flute));
      const pt=polar(p,a,r,y);pt.x-=neck;pt.z+=neck*.5;
      pt.u=(pt.x-p.x)/rad;pt.v=(pt.z-p.z)/rad;
      row.push(pt);
    }
    layers.push(row);
    if(n===0)continue;
    const inner=layers[n-1];
    for(let i=0;i<count;i++){
      const k=(i+1)%count;
      const hue=n===1?0xffce5d:n===2?(i%4===1?0xffaf40:0xfa9434):
        n===3?(i%5<2?0xfc772c:0xec5a2c):0xb73b33;
      if(fx.inkSurface)fx.inkSurface('furnace',inner[i],row[i],row[k],inner[k],opacity);
      else quad(fx,inner[i],row[i],row[k],inner[k],hue,opacity);
    }
  }
  // Slate is separated by molten seams. The broken plates contract as the
  // dome peaks, unveiling the orange mantle underneath across the whole disk.
  for(let i=0;i<count;i++){
    const k=(i+1)%count;
    if(![2,8,13,19,24].includes(i))continue;
    const a=layers[4][i],b=layers[5][k],c=layers[6][i];
    const inset=lift*.35+.15;
    const mid={x:(a.x+b.x+c.x)/3,z:(a.z+b.z+c.z)/3,y:(a.y+b.y+c.y)/3+.29*lift};
    const shell=[a,b,c].map(v=>lerp(v,mid,inset,v.y*(1-inset)+mid.y*inset+.055));
    fx.facet(shell[0],shell[1],shell[2],i%3?0x693638:0x89413c,opacity);
  }
  fx.ring(p,rad,.13,0xf38d4b,.68*opacity,{y:.20});
  fx.flare(at(p,.4+3.9*lift),1.3,0xffdc82,.48*opacity);
}
function blast(g,fx){
  const v=g.beast,p=v.origin,t=time(g,fx);
  if(g.phase==='recovery'){
    char(fx,p,v.vented?1.6:3.7);
    cinders(fx,p,v.vented?.58:1.60,v.vented?.62:2,t,5);
    return;
  }
  drawFireRelease(g,fx);
  if(g.phase==='warning'){
    for(let i=0;i<5;i++)fireSpokeTell(fx,v,v.heading+i*TAU/5);
    return;
  }
  if(g.elapsed<=1.3){
    const travel=v.reach*clamp(g.elapsed/1.3);
    const strength=.34+.66*smooth(clamp(g.elapsed/.27));
    for(let i=0;i<5;i++)fireFront(fx,p,v.heading+i*TAU/5,travel,v.width,t,i,strength);
    return;
  }
  if(v.vented){char(fx,p,1.6);return;}
  if(g.elapsed<2.25){drawingFurnace(fx,p,(g.elapsed-1.3)/.95,t);return;}
  if(g.elapsed<2.74){eruptFurnace(fx,p,(g.elapsed-2.25)/.49);return;}
  char(fx,p,3.7);
}
function ripples(fx,p,r,t,color=foam){
  for(let i=0;i<2;i++){
    const u=(t*.48+i*.49)%1;
    fx.ring(p,Math.max(.16,r*(.28+.70*u)),.11,color,.60*(1-u)+.10,{y:.21});
  }
}
function surf(g,fx){
  const p=g.pool,goal=g.pathEnd,t=time(g,fx);
  if(g.phase==='recovery'){ripples(fx,g.pose||goal,2.7,t);fx.flare(at(goal,.48),.78,foam,.55);return;}
  const h=bearing(g.pathStart,goal),normal=h+Math.PI/2;
  // Keep the safe pool transparent. The aquamarine crest is on the hazardous side.
  fx.disc(at(p,.13),g.safeRadius,0x3ebed1,.15);
  fx.ring(p,g.safeRadius,.19,foam,.92,{y:.23,glow:true});
  const active=g.phase==='active',lift=active?1:.36+.16*clamp(g.elapsed/g.warn);
  // Two banks curl away from the eye. Their outer backs face the hazardous current.
  for(const sign of [-1,1]){
    let prev;const lip=[];
    for(let i=0;i<=11;i++){
      const u=i/11,angle=h+sign*(.33+u*2.36);
      const rise=(.52+1.12*Math.sin(Math.PI*u))*(.90+.13*Math.sin(14*u-t*3.7))*lift;
      const toe=polar(p,angle,g.safeRadius+.16,.16);
      const ridge=polar(p,angle,g.safeRadius+.69,rise+.33);
      const outer=polar(p,angle-.12*sign,g.safeRadius+1.46,.17);
      const curl=polar(p,angle-.045*sign,g.safeRadius+.39,rise+.14);
      lip.push(ridge);
      if(prev){
        quad(fx,prev.toe,toe,ridge,prev.ridge,i%3===0?0x287fa5:0x388fad,.87);
        quad(fx,prev.ridge,ridge,outer,prev.outer,i%3===0?0x256780:0x287b98,.80);
        quad(fx,prev.ridge,ridge,curl,prev.curl,i%4===1?0x8ddedb:0xb8ece0,.92);
        if(active && i%3===2){
          const drop=polar(p,angle-.04*sign,g.safeRadius+.86,rise+.76);
          fx.shard(drop,.16,.38,0xc9f4eb,.89,{yaw:angle,lean:.52});
        }
      }
      prev={toe,ridge,outer,curl};
    }
    fx.ribbon(lip,.16,foam,.76,{glow:true,taper:.66});
    for(const i of [3,7]){
      const crest=lip[i];
      fx.stamp('water',at(crest,crest.y+.18*lift),1.56,1.74*lift,water,.93,{angle:sign*.48,seed:i/11});
    }
  }
  ripples(fx,goal,1.50,t);
  if(!fx.bossHints)return;
  fx.ring(goal,1.50,.14,0x95f5d4,.91,{y:.17,glow:true});
  for(let i=0;i<5;i++){
    const u=(i*.21+t*.38)%1,pos=lerp(p,goal,u,.28+.45*Math.sin(Math.PI*u));
    const bead=polar(pos,normal,.16*Math.sin(8*u+t),pos.y);
    fx.flare(bead,.43+.19*Math.sin(Math.PI*u),0xe0fffa,.85);
  }
}
function glacier(fx,p,grow,t){
  // The footprint locks first. Then a tilted slab grows through it, with a
  // continuous pale lip and blue shear planes. This is one piece of cover.
  const h=clamp(grow,.06,1),w=Math.sqrt(h);
  const rim=[[-1.29,-.33,2.65],[-.42,-.98,3.88],[.80,-.80,3.11],
    [1.12,.18,2.53],[.48,.90,2.79],[-.87,.70,2.18]];
  const foot=[],waist=[],lip=[];
  for(const [x,z,y] of rim){
    foot.push({x:p.x+x*w,y:.17,z:p.z+z*w});
    waist.push({x:p.x+(x*1.05-.08)*w,y:.17+y*h*.28,z:p.z+z*w*1.03});
    lip.push({x:p.x+(x*.70-.29)*w,y:.17+y*h,z:p.z+(z*.68-.05)*w});
  }
  const colors=[0x467fab,0x5c96b3,0x88cbda,0x6faac9,0x5893b4,0x366788];
  const apex={x:p.x-.32*w,y:.17+3.36*h,z:p.z-.14*w};
  for(let i=0;i<rim.length;i++){
    const k=(i+1)%rim.length;
    quad(fx,foot[i],foot[k],waist[k],waist[i],i%3===0?0x395f82:0x4a82a1,1);
    quad(fx,waist[i],waist[k],lip[k],lip[i],colors[i],.97);
    fx.facet(lip[i],lip[k],apex,i%2?0xb9e7e7:0xdcf6ee,1);
    fx.ribbon([lip[i],lip[k]],.105*w,0xdefff5,.94);
    const middle=lerp(waist[i],lip[i],.58,waist[i].y+.58*(lip[i].y-waist[i].y));
    const cut=lerp(lip[i],lip[k],.64,lip[i].y+.64*(lip[k].y-lip[i].y));
    fx.facet(waist[k],middle,cut,i%2?0x377895:0x9cd6dd,.60);
    if(i%2===0)fx.ribbon([waist[i],middle,cut],.08*w,0xd1f6ec,.94,{taper:.74});
    const a=i*TAU/6+.27,joint=polar(p,a,1.02*w,.15);
    const end=polar(joint,a+(i%2===0?.38:-.22),w*(.59+.20*(i%3)),.15);
    fx.ribbon([at(p,.15),joint,end],.14*w,0x407a92,.86,{taper:.86});
  }
}
function lancePlate(fx,root,tip,heading,breadth,seed){
  // The shoulder of one plate sits inside the previous tip. A dark notch
  // between their pauldrons makes each advancing spearhead countable in silhouette.
  const side=heading+Math.PI*.5,shoulder=lerp(root,tip,.32,root.y+(tip.y-root.y)*.32);
  const crest=at(shoulder,shoulder.y+breadth*.80),keel=at(shoulder,Math.max(.14,shoulder.y-breadth*.52));
  const l=polar(shoulder,side,breadth,shoulder.y+.13),r=polar(shoulder,side,-breadth,shoulder.y+.03);
  fx.facet(root,l,crest,0x5095c6,1);fx.facet(root,crest,r,0xc6f4f5,1);
  fx.facet(root,r,keel,0x3a719e,1);fx.facet(root,keel,l,0x38698d,1);
  fx.facet(l,tip,crest,0x4197c4,1);fx.facet(r,crest,tip,0x92d8e8,1);
  fx.facet(r,tip,keel,0x407baa,1);fx.facet(l,keel,tip,0x67badb,1);
  // Backward barbs break the straight top edge, retaining the actual safe margins.
  for(const sign of [-1,1]){
    const edge=sign===1?l:r;
    const notch=lerp(root,tip,.17,root.y+.18);
    const tooth=polar(notch,side,sign*breadth*1.12,notch.y+.37*breadth);
    fx.facet(edge,tooth,crest,sign===1?0x638ebd:0xa9e1e9,.99);
  }
  fx.trail('ice',[root,crest,tip],breadth*1.44,ice,1,{seed});
}
function iceBeam(g,fx){
  const v=g.beast,t=time(g,fx);
  if(g.phase==='recovery'){glacier(fx,v.ice,1,t);return;}
  const mouth=muzzle(fx,v.origin,v.heading,1.42),side=v.heading+Math.PI*.5;
  if(g.phase==='warning'){
    rails(fx,v.origin,v.end,1.25,0x5686a9,v.locked?.76:.43);
    const charge=clamp(g.elapsed/g.warn);
    fx.ring(v.ice,1.14,.15,0x63acc9,.86,{y:.17});
    for(let i=0;i<6;i++){
      const a=i*TAU/6+.31;
      fx.stroke(polar(v.ice,a,.48,.17),polar(v.ice,a,1.23,.18),.12,ice,.83);
      const r=1.48-.80*smooth(charge),phase=a-.57*charge;
      const pin=polar(mouth,side,Math.cos(phase)*r,mouth.y+Math.sin(phase)*r);
      fx.stamp('ice',pin,.76+.22*charge,1.34-.25*charge,ice,.96,{angle:phase+1.57,seed:i/6});
    }
    fx.flare(mouth,.49+.36*charge,0xb9eeff,.63);
    return;
  }
  const ext=clamp(g.elapsed/.32),tip=lerp(v.origin,v.end,ext,.85),cap=at(v.end,.85);
  fx.flare(mouth,.78,0xc6f3ff,.62);
  const span=planarDistance(mouth,cap),length=(tip.x-mouth.x)*Math.cos(v.heading)+(tip.z-mouth.z)*Math.sin(v.heading);
  if(length>.04&&span>.04){
    // Plates emerge at fixed stations as the head travels. Existing pieces keep
    // their position and the last wedge ends exactly at the advancing collision front.
    const count=5,interval=span/count,pulse=fx.reduced?.72:.91+.09*Math.cos(g.elapsed*12);
    const axis=d=>lerp(mouth,cap,d/span,mouth.y+(cap.y-mouth.y)*d/span);
    for(let i=0;i<count;i++){
      const from=i*interval;
      if(from>=length)break;
      const available=Math.min(interval,length-from),fraction=available/interval;
      const width=(.70+.40*Math.sin((i+.55)*Math.PI/count))*(.69+.31*pulse)*Math.min(1,fraction*2);
      lancePlate(fx,axis(from),axis(from+available),v.heading,width,i/count);
    }
    fx.flare(tip,.61,foam,.48);
  }
  const reach=planarDistance(v.origin,v.end),arrival=clamp(planarDistance(v.origin,v.ice)/(reach||1))*.32;
  if(g.elapsed<arrival)return;
  const impact=clamp((g.elapsed-arrival)/.52);
  glacier(fx,v.ice,.07+.93*smooth(impact),t);
  if(impact<1){
    const flight=fx.reduced?.48:impact,burst=1-smooth(impact),hub=at(v.ice,.55);
    // The beam strikes above the locked footprint. A collapsing V conducts its
    // energy down the impact face before the slab thrusts up through that socket.
    const inset=1-smooth(clamp(impact/.48)),stem=polar(v.ice,v.heading+Math.PI,.08,.18);
    for(const sideSign of [-1,1]){
      const top=polar(v.ice,v.heading+sideSign*2.10,.45+.45*inset,1.06+.46*inset);
      const fold=polar(v.ice,v.heading+sideSign*2.01,.72,top.y*.64);
      fx.ribbon([top,fold,stem],.27+.19*inset,0xb7f6f4,(.24+.65*inset),{taper:.75});
    }
    // Six lobes cleave from one hexagonal crown. During the break the pieces
    // climb out of their sockets and expose the permanent cover crystal below.
    for(let i=0;i<6;i++){
      const a=i*TAU/6+.27,reach=(1.13+.78*flight)*(i%2===0?1:.79);
      const stem=polar(hub,a,.22+.86*flight,.38+.27*flight);
      const end=polar(hub,a,reach,.72+(i%2===0?1.40:.85)*(1-.49*flight));
      fx.trail('ice',[stem,end],.96+.49*burst,ice,.86*burst+.12,{seed:i/6});
    }
    for(let i=0;i<8;i++){
      const a=i*TAU/8+.28,r=(.39+1.45*flight)*(i%3===0?1:.73);
      fx.shard(polar(v.ice,a,r,.18+4*flight*(1-flight)*(.80+.25*(i%4))),
        .12+.16*burst,.39+.35*burst,i%3===0?0xe4fbf4:0x75bfd5,.97,{yaw:a,lean:.78});
    }
  }
}
function lee(v,p){
  if(!v.ice)return false;
  const dx=p.x-v.ice.x,dz=p.z-v.ice.z,u=dx*v.wx+dz*v.wz;
  return u>=-.20&&u<=5.5&&Math.abs(-dx*v.wz+dz*v.wx)<=1.55+u*.09;
}
function deflectedSnow(v,along,side,height){
  const halfWidth=1.55+.09*Math.max(0,along);
  const split=smooth(clamp((along+3.9)/3.70));
  const across=side*(.49+split*(halfWidth+.36));
  return {x:v.ice.x+along*v.wx-across*v.wz,z:v.ice.z+along*v.wz+across*v.wx,
    y:height+.44*Math.sin(Math.PI*split)};
}
function windAtPillar(fx,v,t,active){
  // Moving spindrift actually bends round the two corners of the wall. The lee
  // comes from the same wind vector and taper as the battle's cover check.
  for(const side of [-1,1]){
    const count=fx.reduced?2:3;
    for(let i=0;i<count;i++){
      const progress=(t*(active?.70:.30)+i/count+(side>0?.13:.36))%1;
      const lead=-3.8+progress*8.9,span=active?1.63:1.14;
      const h=.72+i*.56;
      const pts=[0,.25,.5,.75,1].map(f=>deflectedSnow(v,lead-span*(1-f),side,h));
      if(pts.some(p=>planarDistance(v.origin,p)<2.22))continue;
      const col=i%2?0x93cedd:0xd9f4ef;
      fx.ribbon(pts,active?.25:.15,col,.52+.36*Math.sin(progress*Math.PI),{taper:.73});
    }
  }
}
function blizzard(g,fx){
  const v=g.beast,t=time(g,fx),active=g.phase==='active';
  if(g.phase==='recovery'){
    if(v.ice){
      const decay=clamp(1-g.elapsed/1.15,.06,1);glacier(fx,v.ice,decay,t);
    }else ripples(fx,v.origin,2.0,t);
    return;
  }
  const wx=v.wx??Math.cos(v.heading),wz=v.wz??Math.sin(v.heading),origin=g.center;
  fx.ring(v.origin,2,.17,0xbaffde,.9,{y:.19,glow:true});
  if(v.ice){
    glacier(fx,v.ice,1,t);
    windAtPillar(fx,v,t,active);
  }
  if(v.ice&&fx.bossHints){
    for(const side of [-1,1]){
      const pts=[0,.45,1].map(k=>{
        const length=k*5.5,width=1.55+length*.09;
        return {x:v.ice.x+wx*length-side*wz*width,y:.18,z:v.ice.z+wz*length+side*wx*width};
      });
      fx.ribbon(pts,.14,0x98f0cd,.88,arcOptions);
    }
    fx.disc(at(v.shelter,.13),1.25,0x85d2ba,.18);
  }
  const total=active?39:21;
  for(let i=0;i<total;i++){
    const across=(((i*31+5)%43)/43*2-1)*g.radius;
    const turn=(i*.381+t*(active?.58:.21))%1;
    const along=(turn*2-1)*g.radius,h=.28+.70*((i*11)%17)/17+(i%5===0?.65:0);
    const p={x:origin.x+wx*along-wz*across,y:h,z:origin.z+wz*along+wx*across};
    const span=active?(i%4===0?2.14:1.05):.72;
    const head={x:p.x+wx*span,y:h-.15,z:p.z+wz*span};
    if(planarDistance(origin,p)>g.radius*.97||planarDistance(v.origin,p)<=2.15||
      planarDistance(v.origin,head)<=2.15||lee(v,p)||lee(v,head))continue;
    // Layers of icy ribbons shear along the real wind direction. Cold edges stay legible on pale snow.
    if(active && i%4===0){
      const q={x:p.x+wx*span*.55,y:h+.15,z:p.z+wz*span*.55};
      if(!lee(v,q)&&planarDistance(v.origin,q)>2.15){
        fx.trail('ice',[p,q,head],.71,0x72acca,.81,{seed:i/total});
        fx.stroke(q,head,.12,0xdcfffa,.89,{glow:true,taper:.18});
      }
    }else fx.stroke(p,head,i%5===0?.20:.12,i%4===0?0xc9f4fa:0x619aba,active?.83:.56,{taper:.28});
  }
}
const original = {thunder:thunderbolt,ember:eruption,spring:surf};
const moveEffect = {98:dash,87:thunder,53:breath,126:blast,58:iceBeam,59:blizzard};

function waitingConductor(g){
  return g.kind==='thunder'&&g.target&&(g.artSlot===1||g.artSlot===3&&g.cycle%3===2);
}
export function hasBeastRemnant(g){
  return g?.phase==='duel'&&Boolean(waitingConductor(g)||g.kind==='spring'&&g.beastMemory?.ice);
}
export function drawBeastEffects(g,fx){
  if(!g||!original[g.kind])return false;
  if(g.phase==='duel'){
    if(g.kind==='spring'&&g.beastMemory?.ice){
      glacier(fx,g.beastMemory.ice,1,time(g,fx));return true;
    }
    if(waitingConductor(g)){
      conductorGlass(fx,lightningConductor(g),g.target,1,false);return true;
    }
    return false;
  }
  if(!['warning','active','recovery'].includes(g.phase))return false;
  const slot=g.artSlot??((g.cycle-1)%3+1);
  // The previous move's memory survives the ordinary cycle. Draw only the currently equipped art.
  const render=slot===1?original[g.kind]:moveEffect[g.beast?.moveId];
  if(!render)return false;
  if(g.kind==='spring'&&slot===1&&g.beastMemory?.ice)glacier(fx,g.beastMemory.ice,1,time(g,fx));
  if(slot===3&&waitingConductor(g))conductorGlass(fx,lightningConductor(g),g.target,1,false);
  render(g,fx);return true;
}
