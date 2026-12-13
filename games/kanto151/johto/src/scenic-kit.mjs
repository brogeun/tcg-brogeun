// Shared, bounded Johto scenery. Only geometry is owned here; colours, materials,
// instancing, occlusion and all gameplay/collision remain with each native world.
const TAU=Math.PI*2;
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value));
const finite=(value,fallback)=>Number.isFinite(value)?value:fallback;
const variant=value=>((Math.floor(finite(value,0))%4)+4)%4;
const hash=text=>{let value=2166136261;for(const char of String(text))value=Math.imul(value^char.charCodeAt(0),16777619);return value>>>0;};
const randomFrom=value=>()=>{value|=0;value=value+0x6d2b79f5|0;let n=Math.imul(value^value>>>15,1|value);n^=n+Math.imul(n^n>>>7,61|n);return((n^n>>>14)>>>0)/4294967296;};

export function createScenicKit(THREE){
 const cache=new Map(),owned=new Set();let disposed=false;
 const assertLive=()=>{if(disposed)throw new Error('Scenic kit has been disposed');};
 const point=(x,y,z)=>new THREE.Vector3(x,y,z);

 function model(type,spec,make,limit){
  assertLive();const key=type+JSON.stringify(spec);if(cache.has(key))return cache.get(key);
  const random=randomFrom(hash(key)),buckets=new Map();
  function bucket(slot,role,layer='body',canopy=false){
   const key=[slot,role,layer,canopy].join(':');
   if(!buckets.has(key))buckets.set(key,{slot,role,layer,canopy,position:[],color:[]});
   return buckets.get(key);
  }
  function triangle(target,a,b,c,tone=1){
   const points=[a,b,c].map(p=>limit?limit([...p],target):p);
   const ab=point(...points[1]).sub(point(...points[0])),ac=point(...points[2]).sub(point(...points[0]));
   const normal=ab.cross(ac).normalize();
   if(normal.lengthSq()<.5)return;
   const shade=clamp((.88+Math.max(0,normal.y)*.15+Math.min(0,normal.y)*.12+normal.x*.035-normal.z*.025)*tone,.58,1.16);
   for(const p of points){target.position.push(...p);target.color.push(shade,shade,shade);}
  }
  function quad(target,a,b,c,d,tone=1){triangle(target,a,b,c,tone);triangle(target,a,c,d,tone);}
  function box(target,center,size,rotation=[0,0,0],tone=1){
   const [w,h,d]=size.map(n=>Math.max(.001,n/2)),q=new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation));
   const vertices=[[-w,-h,-d],[w,-h,-d],[w,h,-d],[-w,h,-d],[-w,-h,d],[w,-h,d],[w,h,d],[-w,h,d]].map(p=>point(...p).applyQuaternion(q).add(point(...center)).toArray());
   for(const indices of[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]])quad(target,...indices.map(i=>vertices[i]),tone);
  }
  function beam(target,a,b,r0,r1=r0,sides=6,tone=1,capped=true){
   const from=point(...a),to=point(...b),direction=to.clone().sub(from).normalize();
   if(from.distanceToSquared(to)<.000001)return;
   const across=point(0,1,0);if(Math.abs(direction.y)>.92)across.set(1,0,0);
   across.cross(direction).normalize();const around=direction.clone().cross(across).normalize();
   const ring=(center,r)=>Array.from({length:sides},(_,i)=>center.clone().addScaledVector(across,Math.cos(i/sides*TAU)*r).addScaledVector(around,Math.sin(i/sides*TAU)*r).toArray());
   const low=ring(from,r0),high=ring(to,r1);
   for(let i=0;i<sides;i++){const next=(i+1)%sides;quad(target,low[i],low[next],high[next],high[i],tone*(i%3===0?.96:1));if(capped){triangle(target,a,low[next],low[i],tone*.94);triangle(target,b,high[i],high[next],tone);}}
  }
  function leaf(target,center,size,turn=0,tone=1){
   // A lobed, slightly flattened, low-poly leaf mass. Overlapping small masses
   // leave real gaps and crooked branchwork instead of one spherical crown.
   const sectors=6,levels=3,rings=[];
   for(let row=0;row<=levels;row++){
    const latitude=row/levels*Math.PI;
    rings.push(Array.from({length:sectors},(_,i)=>{
     const angle=i/sectors*TAU+turn,edge=1+Math.sin(angle*3+turn)*.12+Math.cos(angle*5-latitude*2+turn)*.055;
     return[center[0]+Math.cos(angle)*Math.sin(latitude)*size[0]*edge,center[1]+Math.cos(latitude)*size[1],center[2]+Math.sin(angle)*Math.sin(latitude)*size[2]*edge];
    }));
   }
   for(let row=0;row<levels;row++)for(let i=0;i<sectors;i++){
    const next=(i+1)%sectors,a=rings[row][i],b=rings[row][next],c=rings[row+1][next],d=rings[row+1][i];
    if(row>0)triangle(target,a,b,c,tone);if(row<levels-1)triangle(target,a,c,d,tone);
   }
  }
  const api={bucket,triangle,quad,box,beam,leaf,random};make(api);
  const parts=[],bounds=new THREE.Box3();
  for(const data of buckets.values()){
   if(!data.position.length)continue;
   const geometry=new THREE.BufferGeometry();
   geometry.setAttribute('position',new THREE.Float32BufferAttribute(data.position,3));
   geometry.setAttribute('color',new THREE.Float32BufferAttribute(data.color,3));
   geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
   geometry.name=`johto-scenic-${type}-${spec.seed??0}-${data.slot}-${data.layer}`;
   geometry.userData={scenicKit:true,scenicType:type,scenicSlot:data.slot,layer:data.layer,canopy:data.canopy};
   owned.add(geometry);bounds.union(geometry.boundingBox);
   parts.push(Object.freeze({geometry,slot:data.slot,role:data.role,layer:data.layer,canopy:data.canopy,tone:1,vertexColors:true}));
  }
  const result=Object.freeze({type,spec:Object.freeze({...spec}),parts:Object.freeze(parts),bounds:Object.freeze({min:Object.freeze(bounds.min.toArray()),max:Object.freeze(bounds.max.toArray())}),
   triangles:parts.reduce((sum,part)=>sum+part.geometry.attributes.position.count/3,0),
   ...(type==='tree'?{lowWoodHeight:spec.branchClearance,lowWoodRadius:spec.trunkRadius}:{}),
  });
  cache.set(key,result);return result;
 }

 function tree(options={}){
  const kind=options.kind==='fir'?'fir':options.kind==='old'?'old':'broadleaf';
  const spec={kind,seed:variant(options.seed),width:Math.max(1,finite(options.width,4.8)),depth:Math.max(1,finite(options.depth,4.6)),height:Math.max(3.6,finite(options.height,6.4)),trunkRadius:clamp(finite(options.trunkRadius,.26),.08,.65),groundDepth:clamp(finite(options.groundDepth,.20),0,.4),branchClearance:Math.max(2,finite(options.branchClearance,finite(options.lowWoodHeight,2.7)))};
  const limit=(p,part)=>{
   p[0]=clamp(p[0],-spec.width/2,spec.width/2);p[2]=clamp(p[2],-spec.depth/2,spec.depth/2);p[1]=clamp(p[1],-spec.groundDepth,spec.height);
   // Preserve the authored collision trunk and every existing route below it.
   if(part.role==='wood'&&p[1]<spec.branchClearance){const r=Math.hypot(p[0],p[2]);if(r>spec.trunkRadius){p[0]*=spec.trunkRadius/r;p[2]*=spec.trunkRadius/r;}}
   return p;
  };
  return model('tree',spec,({bucket,beam:closedBeam,triangle,random})=>{
   const beam=(target,a,b,r0,r1,sides=6,tone=1)=>closedBeam(target,a,b,r0,r1,sides,tone,false);
   const bark=bucket('bark','wood'),leaves=bucket('leaf','foliage','body',true),h=spec.height,w=spec.width,d=spec.depth,r=spec.trunkRadius;
   const turn=spec.seed*.71+.19,leanX=(random()-.5)*w*.16,leanZ=(random()-.5)*d*.13;
   const splitY=Math.max(spec.branchClearance+.13,h*.45),trunk=[[0,-spec.groundDepth,0],[leanX*.12,h*.24,leanZ*.1],[leanX*.48,splitY,leanZ*.45],[leanX*.85,Math.max(splitY+.22,h*.67),leanZ*.83],[leanX,Math.max(splitY+.38,h*.78),leanZ]];
   for(let i=0;i<trunk.length-1;i++)beam(bark,trunk[i],trunk[i+1],r*(.85-i*.16),r*(.69-i*.15),i<2?7:5,.9+i*.045);
   for(let i=0;i<(kind==='old'?6:4);i++){
    const a=turn+i*2.399963,length=r*(.76+random()*.18),mid=[Math.cos(a)*length*.55,-.005,Math.sin(a)*length*.55],end=[Math.cos(a+.12)*r*.94,-spec.groundDepth,Math.sin(a+.12)*r*.94];
    beam(bark,[Math.cos(a)*r*.12,r*.38,Math.sin(a)*r*.12],mid,r*.16,r*.075,5,.8);beam(bark,mid,end,r*.075,.009,4,.8);
   }
   // The released Kanto forest uses flattened, uneven seven-sided leaf masses.
   // Keep that visual language here without touching the common building helper.
   const crown=(center,size,angle,tone)=>{
    const sectors=7,levels=4,rings=[],tiltX=.10*Math.sin(angle),tiltZ=.08*Math.cos(angle),co=Math.cos(angle),si=Math.sin(angle);
    for(let row=0;row<=levels;row++){
     const latitude=row/levels*Math.PI;
     rings.push(Array.from({length:sectors},(_,i)=>{
      const a=i/sectors*TAU,edge=1+Math.sin(a*3+angle)*.13+Math.cos(a*5-Math.cos(latitude)*3+angle)*.07;
      const xx=Math.cos(a)*Math.sin(latitude)*size[0]*edge,zz=Math.sin(a)*Math.sin(latitude)*size[2]*edge,yy=Math.cos(latitude)*size[1]*(1+Math.sin(a*4+angle)*.1);
      return[center[0]+xx*co-zz*si,center[1]+yy+xx*tiltX+zz*tiltZ,center[2]+xx*si+zz*co];
     }));
    }
    for(let row=0;row<levels;row++)for(let i=0;i<sectors;i++){
     const next=(i+1)%sectors,a=rings[row][i],b=rings[row][next],c=rings[row+1][next],e=rings[row+1][i],shade=tone*(1+Math.sin((row*sectors+i)*1.871+angle)*.035);
     if(row>0)triangle(leaves,a,b,c,shade);if(row<levels-1)triangle(leaves,a,c,e,shade);
    }
   };
   if(kind==='fir'){
    // Slender bent limbs and separate drooping boughs replace the regular stack.
    for(let tier=0;tier<6;tier++){
     const along=tier/5,cy=Math.max(spec.branchClearance+.15,h*(.39+along*.49)),reachX=w*.46*(1-along*.75),reachZ=d*.46*(1-along*.75),arms=tier===5?4:5;
     for(let arm=0;arm<arms;arm++){
      const a=turn+tier*.87+arm/arms*TAU+(random()-.5)*.28,co=Math.cos(a),si=Math.sin(a),spread=.82+random()*.20,drop=h*(.025+random()*.019),ox=leanX*(cy/h),oz=leanZ*(cy/h),width=Math.min(reachX,reachZ)*(.25+random()*.05);
      const p=(along,across,lift)=>[ox+co*reachX*spread*along-si*width*across,cy+lift-drop*along,oz+si*reachZ*spread*along+co*width*across];
      const start=p(.07,0,.025),mid=p(.60,0,h*.026),tip=p(1,0,-h*.006),left=p(.58,1,0),right=p(.57,-1,0),lower=p(.57,0,-h*.027),joint=p(.42,0,-h*.004);
      beam(bark,[ox,cy,oz],joint,r*.12*(1-along*.5),r*.05,4,.86);beam(bark,joint,p(.79,0,-h*.012),r*.05,.007,4,.9);
      const shade=.82+tier*.044+random()*.06;
      for(const[a,b,c,k]of[[start,mid,left,1],[start,right,mid,.86],[left,mid,tip,1.07],[mid,right,tip,.95],[start,left,lower,.72],[start,lower,right,.76],[left,tip,lower,.82],[lower,tip,right,.79]])triangle(leaves,a,c,b,shade*k);
      for(const side of[-1,1]){const a=p(.39,side*.6,-.015),b=p(.76,side*1.03,-h*.012),c=p(.68,side*.36,h*.012);triangle(leaves,a,side>0?b:c,side>0?c:b,shade*1.04);}
     }
    }
    crown([leanX,h*.945,leanZ],[w*.065,h*.052,d*.065],turn,1.08);
   }else{
    // Four irregular scaffolds support thin overlapping foliage; no central ball.
    const arms=kind==='old'?6:4;
    for(let arm=0;arm<arms;arm++){
     const a=turn+arm*2.399963+(random()-.5)*.3,co=Math.cos(a),si=Math.sin(a),reach=.23+random()*.055,level=.61+random()*.145;
     const start=trunk[2],joint=[leanX*.72+co*w*reach*.46,Math.max(spec.branchClearance+.13,h*(level-.10)),leanZ*.72+si*d*reach*.46],end=[leanX+co*w*reach,Math.max(spec.branchClearance+.30,h*level),leanZ+si*d*reach];
     beam(bark,start,joint,r*.39,r*.19,5,.94);beam(bark,joint,end,r*.19,r*.065,4,1.02);
     for(let cluster=0;cluster<3;cluster++){
      const b=a+(cluster-1)*.8,offset=cluster===1?.035:.072,cx=end[0]+Math.cos(b)*w*offset,cz=end[2]+Math.sin(b)*d*offset,size=.13+random()*.032,flat=.58+random()*.13,sy=Math.min(w,d)*size*flat,cy=Math.max(spec.branchClearance+sy+.08,end[1]+h*(cluster===1?.058:.008+random()*.023));
      if(cluster!==1)beam(bark,joint,[cx,cy-sy*.3,cz],r*.11,r*.028,4,.96);
      crown([cx,cy,cz],[w*size*(1+random()*.13),sy,d*size],b,.91+cluster*.052+(level-.61)*.65);
     }
    }
    for(let i=0;i<3;i++){
     const a=turn+i*TAU/3,radius=.075,level=.84+(i===1?.035:0),size=.14+random()*.022;
     crown([leanX+Math.cos(a)*w*radius,h*level,leanZ+Math.sin(a)*d*radius],[w*size,Math.min(w,d)*size*.66,d*size],a,1.08+i*.025);
    }
   }
  },limit);
 }

 function rock(options={}){
  const width=Math.max(.25,finite(options.width,2)),depth=Math.max(.25,finite(options.depth,1.65));
  const spec={seed:variant(options.seed),width,depth,height:Math.max(.2,finite(options.height,.95)),radius:Math.max(.1,finite(options.radius,Math.max(width,depth)/2)),groundDepth:clamp(finite(options.groundDepth,.20),0,.4)};
  const limit=p=>{p[0]=clamp(p[0],-width/2,width/2);p[2]=clamp(p[2],-depth/2,depth/2);p[1]=clamp(p[1],-spec.groundDepth,spec.height);const r=Math.hypot(p[0],p[2]);if(r>spec.radius){p[0]*=spec.radius/r;p[2]*=spec.radius/r;}return p;};
  return model('rock',spec,({bucket,triangle,quad,random})=>{
   const stone=bucket('stone','stone'),moss=bucket('moss','stone'),n=8,rings=[],turn=spec.seed*.47,shear=(random()-.5)*.16;
   const corners=Array.from({length:n},()=>.82+random()*.16);
   for(let row=0;row<5;row++){
    const scale=[.95,1,.91,.67,.31][row],level=[-spec.groundDepth,spec.height*.13,spec.height*.44,spec.height*.76,spec.height*.94][row];
    rings.push(Array.from({length:n},(_,i)=>{const a=i/n*TAU+turn;return[Math.cos(a)*width*.5*corners[i]*scale+row*width*shear*.16,level+(row===0?0:(random()-.5)*spec.height*.08),Math.sin(a)*depth*.5*corners[i]*scale+(row>2?depth*.035:0)];}));
   }
   for(let row=0;row<4;row++)for(let i=0;i<n;i++)quad(stone,rings[row][i],rings[row+1][i],rings[row+1][(i+1)%n],rings[row][(i+1)%n],.90+row*.04+(i%3)*.025);
   const cap=[width*shear*.55,spec.height*.98,depth*.04];for(let i=0;i<n;i++)triangle(stone,rings[4][i],rings[4][(i+1)%n],cap,1.035);
   // Thin, discontinuous shelves are actual geometry; the upper moss patches
   // follow those shelves rather than making a floating green sphere.
   for(let row=1;row<4;row++)for(let i=0;i<n;i++){
    if((i+row+spec.seed)%3===0)continue;const a=rings[row][i],b=rings[row][(i+1)%n],offset=.025+spec.height*.012;
    const inner=p=>[p[0]*.94,p[1]+offset,p[2]*.94],outer=p=>[p[0]*1.025,p[1]-.015,p[2]*1.025];
    quad(stone,outer(a),outer(b),inner(b),inner(a),1.08);
    if(row>1&&(i+spec.seed)%3===1)quad(moss,[a[0]*.97,a[1]+offset+.012,a[2]*.97],[b[0]*.97,b[1]+offset+.012,b[2]*.97],[b[0]*.67,b[1]+offset+.018,b[2]*.67],[a[0]*.67,a[1]+offset+.018,a[2]*.67],.96);
   }
  },limit);
 }

 function building(options={}){
  const width=Math.max(2.8,finite(options.width,6)),depth=Math.max(2.8,finite(options.depth,5.4)),wallHeight=Math.max(2.4,finite(options.wallHeight,3.8));
  const spec={kind:options.kind||'house',region:String(options.region||''),seed:variant(options.seed),width,depth,wallHeight,roofHeight:Math.max(.32,finite(options.roofHeight,1.8)),eave:clamp(finite(options.eave,.45),.12,.8),porchDepth:clamp(finite(options.porchDepth,0),0,1.2),front:options.front===-1?-1:1,roofStyle:['hipped','flat'].includes(options.roofStyle)?options.roofStyle:'gable',wallStyle:options.wallStyle==='plaster'?'plaster':'timber',groundDepth:clamp(finite(options.groundDepth,.28),0,.4)};
  // Ground-level architecture stays inside the old solid footprint. Only high
  // roofs and canopies occupy the existing eave allowance; door anchors stay put.
  const limit=(p,part)=>{const high=p[1]>=2.65,extra=high?spec.eave:0,threshold=part.slot==='stone'&&p[1]>=.049&&p[1]<=.161&&Math.abs(p[0])<=Math.min(1.55,width*.27)/2+.176&&p[2]*spec.front>=depth/2-.196;return[clamp(p[0],-width/2-extra,width/2+extra),clamp(p[1],-spec.groundDepth,wallHeight+spec.roofHeight),clamp(p[2],-depth/2-extra-(threshold&&spec.front<0?.165:0),depth/2+extra+(threshold&&spec.front>0?.165:0))];};
  return model('building',spec,({bucket,box,beam,triangle,quad})=>{
   const stone=bucket('stone','stone'),wall=bucket('wall',spec.wallStyle==='timber'?'wood':'stone'),wood=bucket('wood','wood'),trim=bucket('trim','wood'),dark=bucket('dark','wood'),glass=bucket('glass','plain'),roof=bucket('roof','roof','roof'),roofWood=bucket('wood','wood','roof'),roofTrim=bucket('trim','wood','roof'),accent=bucket('roof','wood','body');
   const w=width,d=depth,h=wallHeight,rh=spec.roofHeight,e=spec.eave,doorWidth=Math.min(1.55,w*.27),face=d/2-.055,top=h+rh,seed=spec.seed;
   const home=!['center','shop','gym','lab','radio'].includes(spec.kind),traditional=['ecruteak','blackthorn','azalea'].includes(spec.region),flip=seed%2?-1:1;
   const P=p=>[p[0],p[1],p[2]*spec.front];
   const B=(t,x,y,z,sx,sy,sz,tone=1,rx=0,ry=0,rz=0)=>box(t,P([x,y,z]),[sx,sy,sz],[rx*spec.front,ry*spec.front,rz],tone);
   const E=(t,a,b,r0,r1=r0,sides=4,tone=1)=>beam(t,P(a),P(b),r0,r1,sides,tone);
   const Q=(t,a,b,c,d0,tone=1)=>quad(t,...(spec.front<0?[d0,c,b,a]:[a,b,c,d0]).map(P),tone);
   const T=(t,a,b,c,tone=1)=>triangle(t,...(spec.front<0?[c,b,a]:[a,b,c]).map(P),tone);
   const band=(t,y,sw=w,sd=d,th=.12,out=0,cx=0,cz=0,tone=1)=>{for(const side of[-1,1]){B(t,cx,y,cz+side*(sd/2-.05+out),sw,th,.13,tone);B(t,cx+side*(sw/2-.05+out),y,cz,.13,th,sd,tone);}};
   // A real four-sided shell, split at the original doorway. Layered panels,
   // foundations and architectural frames give large faces a human scale.
   function shell(sw,sd,y0,y1,cx=0,cz=0,hasDoor=false){
    const hh=y1-y0;
    for(const sign of[-1,1]){
     if(sign>0&&hasDoor){const span=(sw-doorWidth)/2;for(const side of[-1,1])B(wall,cx+side*(doorWidth/2+span/2),y0+hh/2,cz+sd/2-.18,span-.015,hh,.22);const lintel=Math.max(.04,y1-2.55);B(wall,cx,y1-lintel/2,cz+sd/2-.18,doorWidth,lintel,.22);}
     else B(wall,cx,y0+hh/2,cz+sign*(sd/2-.18),sw-.13,hh,.22);
     B(wall,cx+sign*(sw/2-.18),y0+hh/2,cz,.22,hh,sd-.25,.98);
    }
   }
   function window(x,y,z,ww,hh,{side=false,shutters=false,grid=2,rows=1,sill=true,frame=trim,tone=1}={}){
    const sign=Math.sign(side?x:z)||1;
    const pane=(t,dx,dy,depth,sx,sy,sz,k=1)=>B(t,x+(side?sign*depth:dx),y+dy,z+(side?dx:sign*depth),side?sz:sx,sy,side?sx:sz,k);
    pane(dark,0,0,0,ww+.24,hh+.22,.09,.83);
    pane(glass,0,0,.051,ww-.05,hh-.05,.045,tone);
    // Broad clear panes with a thin upper reflection read at the play camera.
    pane(trim,0,hh*.31,.079,ww-.12,.055,.022,1.10);
    for(const sign of[-1,1]){pane(frame,sign*(ww/2+.025),0,.079,.09,hh+.24,.14);pane(frame,0,sign*(hh/2+.025),.079,ww+.24,.09,.14);}
    for(let col=1;col<grid;col++)pane(frame,-ww/2+ww*col/grid,0,.105,.055,hh,.10,1.06);
    for(let row=1;row<rows;row++)pane(frame,0,-hh/2+hh*row/rows,.105,ww,.055,.10,1.06);
    if(sill)pane(stone,0,-hh/2-.13,.06,ww+.38,.13,.30,.98);
    if(shutters){for(const edge of[-1,1]){pane(dark,edge*ww*.405,0,.083,ww*.13,hh-.10,.018,.91);pane(trim,edge*ww*.395,hh*.05,.097,ww*.075,hh*.85,.018,.97);}pane(dark,0,-hh*.40,.083,ww*.71,.065,.018,.90);}
    if(shutters)for(const side of[-1,1]){const shutter=ww*.25;pane(wood,side*(ww/2+shutter/2+.14),0,.027,shutter,hh+.20,.10,.94);for(let slat=0;slat<5;slat++)pane(trim,side*(ww/2+shutter/2+.14),-hh*.37+slat*hh*.185,.092,shutter-.045,.055,.04,.91+slat*.025);pane(trim,side*(ww/2+shutter/2+.14),hh/2+.04,.09,shutter+.045,.07,.06);}
   }
   function gableRoof(cx,cz,sw,sd,base,peak,{asym=0,flare=0,rows=6,ends=true}={}){
    const half=sw/2,ridge=cx+asym*sw;
    for(const sign of[-1,1]){
     const outer=cx+sign*half,run=Math.abs(outer-ridge),cols=Math.max(3,Math.ceil(sd/.64));
     const at=t=>[ridge+(outer-ridge)*t,peak-(peak-base)*t+flare*t*t*t];
     for(let row=0;row<rows;row++){
      const a=at(row/rows),b=at((row+1)/rows),dx=b[0]-a[0],dy=b[1]-a[1],angle=Math.atan2(dy,dx),length=Math.hypot(dx,dy);
      for(let col=0;col<cols;col++){const z=cz-sd/2+(col+.5)*sd/cols;B(roof,(a[0]+b[0])/2,(a[1]+b[1])/2+.045,z,length+.047,.075,sd/cols-.014,.92+((row*3+col+seed)%5)*.035,0,0,angle);}
     }
     const edge=at(1);B(roofWood,edge[0],edge[1]-.045,cz,.15,.20,sd,.85);
     for(const z of[cz-sd/2+.025,cz+sd/2-.025]){const a=at(0);for(let row=0;row<rows;row++){const p=at(row/rows),q=at((row+1)/rows);E(roofWood,[p[0],p[1]-.015,z],[q[0],q[1]-.015,z],.065,.065,4,.96);}if(ends&&sign>0){const zz=z+Math.sign(z-cz)*-.08,left=[cx-half+.08,base,zz],right=[cx+half-.08,base,zz],tip=[ridge,peak-.08,zz];if(z>cz)T(wall,left,right,tip,1.02);else T(wall,tip,right,left,1.02);}}
    }
    B(roofWood,ridge,peak-.025,cz,.21,.16,sd+.02,.86);for(let z=cz-sd/2+.18;z<cz+sd/2;z+=.56)B(roof,ridge,peak+.055,z,.29,.11,Math.min(.52,sd),1.08);
   }
   function hipRoof(cx,cz,sw,sd,base,peak){
    sw=Math.min(sw,w+e*2-.22-Math.abs(cx)*2);sd=Math.min(sd,d+e*2-.22-Math.abs(cz)*2);
    const lower=[[-sw/2,base,-sd/2],[sw/2,base,-sd/2],[sw/2,base,sd/2],[-sw/2,base,sd/2]].map(p=>[p[0]+cx,p[1],p[2]+cz]);
    const upper=[[-sw*.17,peak,-sd*.13],[sw*.17,peak,-sd*.13],[sw*.17,peak,sd*.13],[-sw*.17,peak,sd*.13]].map(p=>[p[0]+cx,p[1],p[2]+cz]);
    Q(roof,upper[3],upper[2],upper[1],upper[0],1.09);
    for(let side=0;side<4;side++){const next=(side+1)%4,a=lower[side],b=lower[next],c=upper[next],dd=upper[side],cols=Math.ceil(Math.hypot(a[0]-b[0],a[2]-b[2])/.67),rows=5;const at=(u,v)=>a.map((n,k)=>(n*(1-u)+b[k]*u)*(1-v)+(dd[k]*(1-u)+c[k]*u)*v+(k===1?.025:0));for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){const u0=col/cols+.003,u1=(col+1)/cols-.003,v0=row/rows+.006,v1=(row+1)/rows-.006;Q(roof,at(u0,v0),at(u0,v1),at(u1,v1),at(u1,v0),.94+((row+col+seed)%4)*.04);E(roof,at(u0,v0),at(u1,v0),.023,.023,4,1.05);}E(roofWood,a,b,.09,.09,4,.86);E(roofWood,a,dd,.075,.05,4,.98);}
   }
   function flatRoof(cx,cz,sw,sd,y){
    B(roof,cx,y,cz,sw,.17,sd,.94);band(roofWood,y+.12,sw-.04,sd-.04,.22,0,cx,cz,.90);for(let x=-sw/2+.42;x<sw/2;x+=.75)B(roof,cx+x,y+.10,cz,.025,.035,sd-.25,1.07);
   }
   function barrelRoof(cx,cz,sw,sd,base,peak){
    const n=14,cols=Math.ceil(sd/.66),curve=t=>[cx+sw*(t-.5),base+(peak-base)*Math.sin(t*Math.PI)];
    for(let i=0;i<n;i++){const a=curve(i/n),b=curve((i+1)/n),dx=b[0]-a[0],dy=b[1]-a[1],angle=Math.atan2(dy,dx);for(let col=0;col<cols;col++)B(roof,(a[0]+b[0])/2,(a[1]+b[1])/2,cz-sd/2+(col+.5)*sd/cols,Math.hypot(dx,dy)+.025,.11,sd/cols-.015,.96+((i+col+seed)%4)*.035,0,0,angle);for(const sign of[-1,1]){const z=cz+sign*(sd/2-.025);E(roofWood,[a[0],a[1]-.045,z],[b[0],b[1]-.045,z],.085,.085,5,1.02);const zz=z-sign*.09,center=[cx,base-.08,zz],aa=[a[0],a[1]-.07,zz],bb=[b[0],b[1]-.07,zz],inside=p=>[p[0],p[1],p[2]-sign*.085];if(sign>0){T(wall,center,bb,aa,1.02);T(wall,inside(center),inside(aa),inside(bb),.95);}else{T(wall,center,aa,bb,1.02);T(wall,inside(center),inside(bb),inside(aa),.95);}Q(wall,aa,bb,inside(bb),inside(aa),.99);}}
    for(const side of[-1,1])B(roofWood,cx+side*sw/2,base-.08,cz,.13,.22,sd,.86);
   }
   // Mortared individual stones retain the same buried base and doorway gap.
   for(const side of[-1,1]){const n=Math.ceil(d/.72);for(let i=0;i<n;i++)B(stone,side*(w/2-.11),(.24-spec.groundDepth)/2,-d/2+(i+.5)*d/n,.22,.24+spec.groundDepth,d/n-.026,.94+(i%3)*.055);const m=Math.ceil(w/.72);for(let i=0;i<m;i++){const x=-w/2+(i+.5)*w/m;if(side>0&&Math.abs(x)<doorWidth*.58)continue;B(stone,x,(.24-spec.groundDepth)/2,side*(d/2-.11),w/m-.025,.24+spec.groundDepth,.22,.94+(i%4)*.04);}}
   B(dark,0,.16,0,w-.03,.13,d-.03,.92);
   if(spec.kind==='radio'){
    const floors=Math.max(3,Math.round(h/2.5)),fh=h/floors;
    for(let floor=0;floor<floors;floor++){
     const setback=floor===0?0:Math.min(.09,(floor-1)*.025+.025),sw=w*(1-setback),sd=d*(1-setback),y0=floor*fh+.27,y1=(floor+1)*fh;
     shell(sw,sd,y0,y1,0,0,floor===0);band(stone,y0+.03,sw,sd,.23);band(roofWood,y1-.10,sw+.12,sd+.12,.17,.045,0,0,.87);band(trim,y1-.27,sw,sd,.085);
     const wy=y0+(y1-y0)*.50,wh=(y1-y0)*.59;
     if(floor===0){for(const side of[-1,1])window(side*sw*.31,1.55,sd/2-.08,sw*.24,1.45,{grid:2,frame:stone});}
     else for(const x of[-sw*.29,0,sw*.29])window(x,wy,sd/2-.09,sw*.235,wh,{grid:2,frame:stone});
     for(const side of[-1,1])for(const z of[-sd*.27,sd*.08,sd*.32])window(side*(sw/2-.09),wy,z,sd*.21,wh,{side:true,grid:2,frame:stone});
     for(const side of[-1,1])B(stone,side*(sw/2-.19),(y0+y1)/2,sd/2-.08,.32,y1-y0,.28,1.04);
     if(floor>0){band(stone,y1-.06,sw+.26,sd+.26,.13,.035);for(const x of[-sw*.38,-sw*.19,0,sw*.19,sw*.38])B(wood,x,y1+.10,sd/2+.10,.055,.33,.055,.84);B(trim,0,y1+.23,sd/2+.10,sw-.28,.065,.09,1.07);}
    }
    flatRoof(0,0,w*.94+e,d*.94+e,h+.10);B(stone,0,h+.23,0,w*.35,.23,d*.30);B(roofWood,0,h+.37,0,w*.42,.10,d*.35,.90);
   }else if(spec.kind==='lab'){
    const lower=Math.max(2.9,h*.55),uw=w*.80,ud=d*.78,ux=w*.055,uz=-d*.035;
    shell(w,d,.26,lower,0,0,true);shell(uw,ud,lower,h,ux,uz,false);
    band(stone,.52,w,d,.27);band(roofWood,lower-.08,w+.10,d+.10,.23);flatRoof(0,0,w+.18,d+.18,lower+.05);
    for(const side of[-1,1]){window(side*w*.31,1.72,face-.015,w*.235,1.50,{grid:3,frame:stone});window(side*(w/2-.09),1.75,-d*.11,d*.48,1.47,{side:true,grid:4,frame:stone});}
    const upperY=lower+(h-lower)*.53,upperHH=(h-lower)*.66;
    window(ux,upperY,uz+ud/2-.08,uw*.78,upperHH,{grid:5,rows:1,frame:stone});for(const side of[-1,1])window(ux+side*(uw/2-.08),upperY,uz,ud*.75,upperHH,{side:true,grid:4,frame:stone});
    for(const side of[-1,1])B(stone,ux+side*(uw/2-.14),(h+lower)/2,uz+ud/2-.10,.24,h-lower,.28,1.08);
    flatRoof(ux,uz,uw+.50,ud+.50,h+.13);
    // A glazed monitor roof and short ventilator give a research silhouette.
    const monitorY=h+rh*.39;B(dark,ux+w*.12,monitorY,uz,uw*.39,rh*.43,ud*.57,.88);window(ux+w*.12,monitorY,uz+ud*.285,uw*.34,rh*.31,{grid:3,sill:false,frame:stone});gableRoof(ux+w*.12,uz,uw*.47,ud*.66,h+rh*.56,h+rh*.87,{rows:3,ends:false});
    B(stone,-w*.27,h+rh*.41,-d*.12,.72,rh*.67,.90,.98);B(roofWood,-w*.27,h+rh*.77,-d*.12,.98,.14,1.13,.88);for(let i=0;i<4;i++)B(dark,-w*.27,h+rh*(.21+i*.105),-d*.12+.46,.50,.055,.035,.88);
    B(stone,doorWidth*.75,2.12,face-.025,.28,.43,.10,1.07);for(let i=0;i<3;i++)B(accent,doorWidth*.75,2.22-i*.11,face+.025,.12,.045,.035,1.10);
   }else if(spec.kind==='shop'){
    const tall=h>5,floorLine=tall?Math.max(3.05,h*.43):h-.20,bayTop=Math.min(2.83,floorLine-.05);
    // The ground-floor frontage is genuinely open. Its walls stop at the
    // jambs and frieze, leaving deep, shaded display bays on both door sides.
    for(const side of[-1,1])B(wall,side*(w/2-.18),(h+.27)/2,0,.22,h-.27,d-.25,.98);
    B(wall,0,(h+.27)/2,-d/2+.18,w-.13,h-.27,.22);B(wall,0,(h+bayTop)/2,face-.13,w-.13,h-bayTop,.22);
    band(wood,.55,w,d,.18);
    for(const side of[-1,1]){
     const ww=(w-doorWidth)/2-.55,x=side*(doorWidth/2+.19+ww/2),back=face-.96;
     B(dark,x,(bayTop+.36)/2,back,ww+.22,bayTop-.36,.09,.72);
     B(wood,x-ww/2-.08,(bayTop+.36)/2,face-.51,.13,bayTop-.36,.99,.90);B(wood,x+ww/2+.08,(bayTop+.36)/2,face-.51,.13,bayTop-.36,.99,.90);
     B(wood,x,.83,face-.235,ww+.05,.79,.43,.91);B(trim,x,1.255,face-.26,ww+.20,.12,.54,1.04);
     // Counter planks, corner stiles and exposed end grain are visible even
     // when the contents are small at the native playing distance.
     const planks=Math.max(4,Math.ceil(ww/.33));for(let i=0;i<planks;i++)B(wood,x-ww/2+(i+.5)*ww/planks,.85,face-.012,ww/planks-.014,.68,.045,.91+(i%3)*.045);
     for(const edge of[-1,1])B(trim,x+edge*(ww/2-.035),.85,face-.005,.075,.84,.07,.97);
     for(const sy of[1.12,1.72,2.30]){
      B(wood,x,sy,face-.75,ww+.08,.09,.40,.94);B(trim,x,sy+.045,face-.53,ww+.12,.10,.055,1.03);
      const n=Math.max(3,Math.floor(ww/.40));for(let item=0;item<n;item++){
       const gx=x-ww*.41+(item+.5)*ww*.82/n,gz=face-.78+(item%2)*.10,gy=sy+.055,style=(item+Math.round(sy*10)+seed+(side>0?1:0))%3;
       if(style===0){E(glass,[gx,gy,gz],[gx,gy+.26,gz],.082,.072,6,1.10);E(glass,[gx,gy+.26,gz],[gx,gy+.36,gz],.037,.037,5,1.04);B(accent,gx,gy+.375,gz,.09,.045,.09,1.08);}
       else if(style===1){B(wall,gx,gy+.15,gz,.25,.30,.23,1.06);B(accent,gx,gy+.15,gz+.122,.07,.31,.018,1.04);B(trim,gx,gy+.30,gz,.28,.035,.25,1.11);}
       else{B(wood,gx,gy+.13,gz,.25,.26,.23,1.07,0,0,(item%2?.05:-.04));B(trim,gx,gy+.235,gz,.18,.075,.20,1.10);B(stone,gx,gy+.13,gz+.125,.12,.09,.015,1.08);}
      }
     }
     // A shallow produce tray on the counter supplies a second depth layer.
     const tx=x+side*ww*.19;B(wood,tx,1.36,face-.30,ww*.48,.11,.33,.86);for(const edge of[-1,1])B(trim,tx+edge*ww*.24,1.43,face-.30,.045,.16,.35,.95);for(let i=0;i<3;i++){const gx=tx+(i-1)*ww*.135;E(i%2?glass:accent,[gx,1.43,face-.30],[gx,1.61+(i%2)*.09,face-.30],.09,.065,5,1.06);}
     B(trim,x,bayTop-.035,face-.09,ww+.24,.12,.23,1.05);window(side*(w/2-.09),1.80,-d*.17,d*.38,1.47,{side:true,grid:3,frame:wood});
     B(wood,side*(w/2-.17),floorLine/2,face-.025,.30,floorLine-.15,.26,.96);
    }
    if(tall){band(stone,floorLine,w+.10,d+.10,.24);const upperH=h-floorLine,levels=upperH>3.5?2:1;for(let level=0;level<levels;level++){const y=floorLine+(level+.5)*upperH/levels,hh=upperH/levels*.61;for(const x of[-w*.30,0,w*.30])window(x,y,face-.015,w*.235,hh,{grid:2,frame:stone});for(const side of[-1,1])window(side*(w/2-.09),y,-d*.04,d*.68,hh,{side:true,grid:4,frame:stone});if(level)band(trim,floorLine+level*upperH/levels,w,d,.16);}}
    // Alternating canvas panels, a scalloped valance and visible tie rods stay
    // above head height. No market props or new supports occupy the path.
    const ay=Math.max(2.88,Math.min(3.20,floorLine-.02)),aw=w-.22,ad=Math.min(e+.32,.84),cols=Math.max(7,Math.ceil(aw/.65));
    for(let i=0;i<cols;i++){const x=-aw/2+(i+.5)*aw/cols,t=i%2?roofTrim:roof;B(t,x,ay,face+ad*.30,aw/cols-.008,.11,ad,1.01,-.16);B(t,x,ay-.135,face+ad*.77,aw/cols-.012,.22,.075,.98);for(let scallop=0;scallop<3;scallop++)B(t,x+(scallop-1)*aw/cols*.27,ay-.24,face+ad*.77,aw/cols*.30,.07,.076,1.03);}
    for(const side of[-1,1])E(wood,[side*(aw/2-.12),ay-.11,face-.05],[side*(aw/2-.12),ay+.20,face+ad*.67],.035,.035,4,.86);
    if(tall||spec.roofStyle==='flat')flatRoof(0,0,w+e*2,d+e*2,h+.15);else hipRoof(0,0,w+e*2,d+e*2,h+.02,top-.10);
    if(!tall){for(const side of[-1,1])B(trim,side*w*.30,h-.24,face+.03,w*.28,.20,.16,1.07);}
   }else if(spec.kind==='center'){
    shell(w,d,.27,h,0,0,true);band(stone,.58,w,d,.38);band(roofWood,h-.12,w+.10,d+.10,.18);
    for(const side of[-1,1]){window(side*w*.315,1.84,face-.025,w*.255,1.55,{grid:3,frame:stone});window(side*(w/2-.09),1.86,-d*.05,d*.66,1.48,{side:true,grid:4,frame:stone});B(stone,side*(w/2-.16),h/2,face-.01,.33,h-.22,.29,1.08);B(stone,side*(doorWidth/2+.25),1.48,face-.015,.29,2.48,.25,1.08);}
    barrelRoof(0,0,w+Math.max(0,e-.12)*2,d+Math.max(0,e-.12)*2,h+.02,top-.10);
    // White entry pavilion under a separate red eyebrow, with a real raised
    // medical cross instead of a text plate used as the entire distinction.
    const cy=Math.max(2.94,h-.48);B(stone,0,cy+.02,face+.12,doorWidth+1.20,.66,.35,1.10);B(accent,0,cy+.01,face+.315,.64,.17,.08,1.10);B(accent,0,cy+.01,face+.325,.17,.60,.08,1.10);
    barrelRoof(0,face+.08,doorWidth+1.75,.95,cy+.37,Math.min(top-.20,cy+.72));B(stone,0,2.64,face+.04,doorWidth+.63,.15,.26,1.06);
   }else if(spec.kind==='gym'){
    shell(w,d,.27,h,0,0,true);band(stone,.64,w,d,.48);band(stone,h-.16,w,d,.29);
    const portal=Math.min(w*.45,3.7),py=Math.min(2.86,h-.35),cap=Math.min(h-.10,py+.60);
    for(const side of[-1,1]){
     B(stone,side*(portal/2+.12),py/2+.17,face-.01,.38,py,.33,1.06);B(trim,side*(portal/2+.12),.53,face+.025,.52,.25,.36,.98);B(trim,side*(portal/2+.12),py+.03,face+.025,.52,.23,.36,1.06);
     window(side*w*.335,h*.54,face-.025,w*.155,h*.39,{grid:2,rows:3,frame:stone});window(side*(w/2-.09),h*.54,-d*.07,d*.60,h*.40,{side:true,grid:5,rows:3,frame:stone});
     B(stone,side*(w/2-.20),h/2,face-.015,.42,h-.16,.34,1.03);for(let y=.95;y<h-.38;y+=.57)B(trim,side*(w/2-.19),y,face+.02,.43,.055,.35,.97);
    }
    // Three shallow facets make a monumental arch around the unchanged door.
    for(const sign of[-1,1]){E(stone,[sign*portal/2,py,face+.025],[sign*portal*.28,cap-.02,face+.025],.19,.19,4,1.08);E(stone,[sign*portal*.28,cap-.02,face+.025],[0,cap+.18,face+.025],.19,.19,4,1.08);}B(trim,0,2.59,face+.04,doorWidth+.42,.14,.27,1.07);
    hipRoof(0,-d*.04,w+e*2,d+e*1.8,h+.015,h+rh*.70);
    gableRoof(0,d*.27,w*.72,d*.52+e,h-.03,top-.09,{rows:5,ends:false});
    const gz=d/2+.10,gw=w*.32;T(stone,[-gw,h-.03,gz],[gw,h-.03,gz],[0,top-.20,gz],1.06);E(trim,[-gw,h+.01,gz+.025],[0,top-.16,gz+.025],.105,.105,4,1.05);E(trim,[0,top-.16,gz+.025],[gw,h+.01,gz+.025],.105,.105,4,1.05);
    const badgeY=h+rh*.27,br=Math.min(.44,rh*.25),points=[[0,badgeY+br,gz+.055],[br*.83,badgeY+br*.4,gz+.055],[br*.62,badgeY-br*.54,gz+.055],[0,badgeY-br,gz+.055],[-br*.62,badgeY-br*.54,gz+.055],[-br*.83,badgeY+br*.4,gz+.055]];for(let i=0;i<points.length;i++)T(accent,[0,badgeY,gz+.075],points[(i+1)%points.length],points[i],1.12);E(trim,[-br*.38,badgeY,gz+.09],[0,badgeY-br*.42,gz+.09],.033,.033,4,1.13);E(trim,[0,badgeY-br*.42,gz+.09],[br*.42,badgeY+br*.41,gz+.09],.033,.033,4,1.13);
   }else{
    shell(w,d,.27,h,0,0,true);
    // Split timber lower walls, plaster upper panels and pegged corner framing.
    const dado=Math.min(.96,h*.29);for(let row=0;row<3;row++){const y=.35+(row+.5)*(dado-.27)/3,hh=(dado-.27)/3-.013;for(const side of[-1,1]){const span=(w-doorWidth)/2;B(wood,side*(doorWidth/2+span/2),y,face-.032,span-.025,hh,.12,.91+row*.045);B(wood,side*(w/2-.09),y,0,.12,hh,d-.26,.95+row*.025);B(wood,0,y,-d/2+.09,w-.25,hh,.12,.94);}}
    band(trim,dado+.055,w-.03,d-.03,.11);band(wood,h-.12,w,d,.19);for(const x of[-w/2+.14,w/2-.14])for(const z of[-d/2+.14,d/2-.14]){B(wood,x,h/2,z,.22,h,.22,.93);for(const y of[.58,h-.39])B(trim,x,y,z,.27,.13,.27,1.05);}
    const ww=Math.min(1.42,w*.23),wh=Math.min(1.32,h*.38),wy=Math.max(1.72,h*.54);for(const side of[-1,1]){window(side*w*.315,wy,face-.025,ww,wh,{shutters:true,grid:2,rows:2});window(side*(w/2-.09),wy,-d*.06,d*.26,wh,{side:true,shutters:spec.kind!=='artisan',grid:2,rows:2});}
    // Unequal pitches and a lower front wing break the repeated-box silhouette.
    gableRoof(0,-d*.045,w+e*2,d+e*1.65,h+.02,top-.12,{asym:flip*.065,flare:traditional?.20:.045});
    const wingX=-flip*w*.265,wingW=w*.47+e*.5,wingD=d*.38+e;
    gableRoof(wingX,d*.34,wingW,wingD,Math.max(2.78,h-.22),h+rh*.46,{asym:-flip*.05,rows:4,ends:false});
    // A glazed dormer emerges from the opposite pitch, rather than a small
    // window pasted into the huge main gable. Its side cheeks close the roof.
    const dx=flip*w*.235,dz=d*.21,dw=Math.max(1.1,w*.235),db=h+rh*.40,dh=rh*.31;B(wall,dx,db+dh*.37,dz,dw,dh*.74,d*.23,1.03);window(dx,db+dh*.40,dz+d*.115+.015,dw*.70,dh*.59,{grid:2,sill:false,frame:trim});gableRoof(dx,dz,dw+.32,d*.31,db+dh*.78,h+rh*.91,{rows:3,ends:true});
    if(!traditional||spec.kind==='artisan'){
     const cx=-flip*w*.29,cz=-d*.21,base=h+rh*.22,ch=Math.min(rh*.73,1.45);B(stone,cx,base+ch/2,cz,.53,ch,.65,.96);for(let i=0;i<4;i++)B(trim,cx,base+(i+.35)*ch/4,cz,.56,.055,.68,.96+i*.025);B(dark,cx,base+ch+.045,cz,.73,.11,.84,.82);B(stone,cx,base+ch+.12,cz,.65,.08,.76,1.08);
    }
    if(traditional){for(const sign of[-1,1])E(wood,[sign*(w/2-.27),h-.20,face-.03],[sign*(w/2-.75),h-.73,face-.03],.07,.07,4,.93);}
    if(spec.kind==='artisan'){const x=flip*w*.30;B(wood,x,1.42,face-.035,w*.27,.12,.28,1.03);for(let i=0;i<3;i++)B(trim,x+(i-1)*w*.065,1.61,face-.035,.18,.24,.18,.94+i*.045);}
   }
   // Door, lintel, inset transom and threshold retain the previous doorway's
   // width, centre, direction and low landing. Service entrances remain open.
   for(const side of[-1,1])B(home?wood:stone,side*(doorWidth/2+.08),1.37,face,.14,2.28,.18,1.02);B(trim,0,2.53,face,doorWidth+.38,.15,.22,1.07);
   B(dark,0,1.37,face-.095,doorWidth-.10,2.12,.035,.85);
   if(home){for(let i=0;i<5;i++)B(wood,(i-2)*(doorWidth-.16)/5,1.37,face-.045,(doorWidth-.16)/5-.013,2.02,.045,.91+(i%2)*.06);B(trim,0,1.47,face-.01,doorWidth-.18,.085,.045,1.05);B(trim,doorWidth*.29,1.25,face+.02,.065,.15,.07,1.13);if(h>3.12)window(0,2.88,face-.035,doorWidth*.60,.36,{grid:3,sill:false,frame:wood});}
   else{for(const side of[-1,1])B(trim,side*(doorWidth/2-.08),1.40,face-.04,.045,2.05,.04,1.10);B(glass,0,2.28,face-.07,doorWidth-.20,.22,.025,1.10);}
   B(stone,0,.105,face+.04,doorWidth+.35,.11,.36,1.02);
   // Preserve optional old porch boards, entirely within its original footprint;
   // no new low posts or props are introduced on the exterior walking route.
   if(spec.porchDepth>.12){const pw=Math.min(w*.58,3.2),pd=Math.min(spec.porchDepth,.56),rows=Math.max(2,Math.ceil(pw/.34));for(let i=0;i<rows;i++)B(wood,-pw/2+(i+.5)*pw/rows,.15,d/2-pd*.52,pw/rows-.016,.10,pd*.84);}
  },limit);
 }

 function cover(options={}){
  const spec={kind:options.kind==='fern'?'fern':'grass',seed:variant(options.seed),width:Math.max(.05,finite(options.width,1)),depth:Math.max(.05,finite(options.depth,1)),height:Math.max(.05,finite(options.height,1)),centered:Boolean(options.centered)};
  const base=spec.centered?-spec.height/2:0;
  const limit=p=>[clamp(p[0],-spec.width/2,spec.width/2),clamp(p[1],base,base+spec.height),clamp(p[2],-spec.depth/2,spec.depth/2)];
  return model('cover',spec,({bucket,triangle,quad,beam,random})=>{
   const leaf=bucket('cover','foliage','body',false),turn=spec.seed*.79;
   if(spec.kind==='grass'){
    for(let i=0;i<4;i++){
     const angle=turn+i*2.399963,co=Math.cos(angle),si=Math.sin(angle),h=spec.height*(i===0?1:.62+random()*.28),reach=.14+random()*.20,px=co*spec.width*.10,pz=si*spec.depth*.10;
     const left=[px-si*spec.width*.055,base,pz+co*spec.depth*.055],right=[px+si*spec.width*.055,base,pz-co*spec.depth*.055],mid=[px+co*spec.width*reach*.45,base+h*.55,pz+si*spec.depth*reach*.45],tip=[px+co*spec.width*reach,base+h,pz+si*spec.depth*reach];
     const ml=[mid[0]-si*spec.width*.045,mid[1],mid[2]+co*spec.depth*.045],mr=[mid[0]+si*spec.width*.045,mid[1],mid[2]-co*spec.depth*.045],crease=[mid[0],mid[1]+h*.025,mid[2]],shade=.92+(i%3)*.055;
     for(const points of[[left,right,crease],[left,crease,tip],[crease,right,tip]]){
      triangle(leaf,...points,shade);triangle(leaf,...[...points].reverse(),shade*.92);
     }
    }
   }else{
    for(let arm=0;arm<3;arm++){
     const angle=turn+arm/3*TAU,co=Math.cos(angle),si=Math.sin(angle),length=.34+random()*.1;
     const at=t=>[co*spec.width*length*t,base+spec.height*(.12+.88*Math.sin(t*Math.PI*.54)),si*spec.depth*length*t];
     beam(leaf,at(0),at(1),Math.min(spec.width,spec.depth)*.012,.003,4,.89,false);
     for(let row=1;row<=4;row++){
      const t=row/5,center=at(t),next=at(t+.10),spread=(1-t*.65)*.15;
      for(const side of[-1,1]){
       const tip=[center[0]-si*spec.width*spread*side+co*spec.width*.05,center[1]-.04*spec.height,center[2]+co*spec.depth*spread*side+si*spec.depth*.05];
       triangle(leaf,center,tip,next,.93+row*.022);triangle(leaf,next,tip,center,.86+row*.022);
      }
     }
    }
   }
  },limit);
 }

 return Object.freeze({tree,rock,building,cover,
  get disposed(){return disposed;},
  get stats(){return{templates:cache.size,geometries:owned.size,triangles:[...cache.values()].reduce((sum,t)=>sum+t.triangles,0)};},
  dispose(){if(disposed)return;disposed=true;for(const geometry of owned)geometry.dispose();owned.clear();cache.clear();},
 });
}
