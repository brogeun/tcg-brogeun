// One flat playable island per encounter. Decorations beyond the rim never collide.
// Batch static shapes by sector so foreground scenery can be cut away without
// touching the encounter, the map's assets or the original field collision data.
const specs={
 144:['빙하의 첨탑','Glacial Spires',0x406780,0x203a56,0xa4e6ee,0x79afce,0x8dbcd7],
 145:['폭풍의 변전소','Storm Substation',0x364856,0x182a39,0xffcc50,0x36475e,0x5b697b],
 146:['용암의 왕관','Lava Crown',0x5c4039,0x261f2a,0xffac44,0xa44823,0x8b4943],
 150:['심층 격리실','Containment Core',0x3a405b,0x141c35,0x91f3ed,0x21233f,0x5a4f87],
 151:['기억의 수원','Memory Springs',0x52756c,0x264b50,0xffdfa0,0x478f92,0x83bda6]
};
export function createLandscape(T,id){
 const [ko,en,floor,rock,ink,water,haze]=specs[id];
 const root=new T.Group(), tau=2*Math.PI, sectors=[], palette={sky:haze,fog:haze};
 root.name='sanctuary-'+id;
 let seed=71*id;
 const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const mat=new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide});
 const glow=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide});
 const prim=new Map(), matrix=new T.Matrix4(),q=new T.Quaternion(),pt=new T.Vector3(),v=new T.Vector3(),euler=new T.Euler(),s=new T.Vector3(),paint=new T.Color();
 let buffers;
 const batch=()=>buffers=[{p:[],c:[]},{p:[],c:[]}];
 function add(kind,c,x,y,z,w,h,d,ry=0,rx=0,rz=0,lit=0,tint=1){
   if(!prim.has(kind)){
    const mesh=kind==='box'?new T.BoxGeometry():kind==='gem'?new T.DodecahedronGeometry(.5,0):kind==='point'?new T.ConeGeometry(.5,1,6):kind==='pillar'?new T.CylinderGeometry(.5,.5,1,6):new T.CylinderGeometry(.5,.5,1,80);
    prim.set(kind,mesh);
   }
   const g=prim.get(kind),a=g.attributes.position,ix=g.index,b=buffers[lit];
   matrix.compose(pt.set(x,y,z),q.setFromEuler(euler.set(rx,ry,rz,'YXZ')),s.set(w,h,d));
   paint.set(c).multiplyScalar(tint);
   for(let i=0;i<(ix?ix.count:a.count);i++){
    v.fromBufferAttribute(a,ix?ix.getX(i):i).applyMatrix4(matrix);
    b.p.push(v.x,v.y,v.z);b.c.push(paint.r,paint.g,paint.b);
   }
 }
 function flush(parent){
   for(let i=0;i<2;i++){
    const b=buffers[i];if(!b.p.length)continue;
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(b.c,3));
    if(!i)g.computeVertexNormals();
    const m=new T.Mesh(g,i?glow:mat);m.receiveShadow=!i;parent.add(m);
   }
 }
 const polar=(a,r)=>[Math.sin(a)*r,Math.cos(a)*r];
 function stripe(a,dist,y,w,l,c,lit=0,tint=1){
   const [x,z]=polar(a,dist);add('box',c,x,y,z,w,.01,l,a,0,0,lit,tint);
 }
 function band(d,w,y,c,lit=0){
   add('disc',c,0,y-.013,0,d*2,.022,d*2,0,0,0,lit);
   add('disc',floor,0,y-.009,0,2*(d-w),.022,2*(d-w));
 }
 batch();
 add('disc',water,0,-2.7,0,172,.7,172,0,0,0,id===146?1:0);
 add('disc',rock,0,-1.51,0,28.2,2.35,28.2);
 add('disc',ink,0,-.36,0,27.55,.21,27.55,0,0,0,1,.6);
 add('disc',floor,0,-.16,0,27.4,.31,27.4);
 band(13.15,.14,.002,ink,1);band(12.54,.08,.008,rock);
 // Sparse architectural inlays below the warning planes. No red or green safe
 // circles in the playing surface, which would compete with combat cues.
 for(let i=0;i<48;i++){
   const a=tau*i/48;
   stripe(a,12.8,.022,i%6?.075:.28,i%6?.28:.54,i%6?rock:ink,i%6?0:1);
   if(i%3===0){
    stripe(a,10.35,.016,.054,4.25,rock,0,1.1);
    stripe(a,11.72,.028,.55,.12,ink,1,.62);
   }
   if(id===144&&i%8===0){
    stripe(a,6.2,.027,.11,10.5,0x64889c);
    for(const dir of [-1,1])for(const k of [6.1,8.3]){
      const [x,z]=polar(a+dir*.115,k);
      add('box',0x64889c,x,.025,z,.09,.014,2.5,a+dir*.8);
    }
   }
 }
 if(id===145||id===150){
  for(let i=-5;i<=5;i++){
   const len=2*Math.sqrt(12.44**2-(i*2.25)**2);
   for(const a of [0,Math.PI/2])add('box',rock,Math.cos(a)*2.25*i,.016,-Math.sin(a)*2.25*i,.026,.01,len,a);
  }
  for(let i=0;i<8;i++){const a=i*tau/8;stripe(a,9.4,.028,.105,3.4,ink,1,.38);}
 }else{
  for(let i=0;i<56;i++){
   const a=r()*tau,[x,z]=polar(a,Math.sqrt(r())*11.5);
   add('box',floor,x,.012,z,.18+r()*.65,.012,.08+r()*.19,a,0,0,0,.72+r()*.48);
  }
 }
 for(let i=0;i<72;i++){
   const a=i*tau/72,[x,z]=polar(a,13.54);
   add('box',i%6?rock:floor,x,-.2,z,1.13,.49,.62,a);
   if(i%3===0)add('box',ink,x,.063,z,.72,.025,.16,a,0,0,1);
 }
 for(let i=0;i<94;i++){
  const a=r()*tau,[x,z]=polar(a,15+r()*28);
  add('box',id===146?0xffb64a:ink,x,-2.29,z,1+r()*5,.03,.1+r()*.22,a,0,0,1,.38+r()*.4);
 }
 flush(root);
 for(let i=0;i<10;i++){
  const a=(i+.5)*tau/10,[x,z]=polar(a,id===151?18:16.5),sector=new T.Group();
  batch();
  // Irregular outer skyline, separated from the near architectural layer.
  for(let j=0;j<5;j++){
   const angle=a+(r()-.5)*.65,[px,pz]=polar(angle,26+r()*14),h=5+r()*14;
   if(id===150||id===145){
    add('box',rock,px,h/2-3,pz,4.8,h,4.9,a,0,0,0,.6+r()*.75);
    for(let k=0;k<3;k++)add('box',id===145?0xaadffa:0xd79aff,px,h-4-k*1.2,pz,4.92,.22,5.02,a,0,0,1,.48);
   }else{
    add('point',rock,px,h/2-3,pz,14,h,14,a,0,.15,0,.7+r()*.65);
    if(id===144)add('point',0xd2faff,px-h*.05,h*.815-3,pz,5.9,h*.398,5.9,a,0,.15);
    if(id===151)add('gem',0x296657,px,h*.58,pz,12,6,10,a);
   }
  }
  if(id===144){
   for(let k=-1;k<=1;k++){
    const [px,pz]=polar(a+k*.105,16.5+Math.abs(k)*1.2),h=(k===0?5.5:2.5)+r()*3;
    add('pillar',k===0?0x5089ae:0x94ccdf,px,h/2-1.4,pz,2.1,h+2,2.1,a,0,k*.14);
    add('point',0xbbe9fc,px-k*.08*h,h+.85,pz,2.13,2.6,2.13,a,0,k*.14);
    add('gem',0xbad7e1,px,-.45,pz,4,2.3,4);
   }
  }else if(id===145){
   add('box',rock,x,-.9,z,4.8,3,3,a);
   for(const side of [-1,1]){
    const px=x+Math.cos(a)*side*1.2,pz=z-Math.sin(a)*side*1.2;
    add('box',0x636776,px,2.9,pz,.32,6.2,.46,a);
    for(let j=0;j<3;j++)add('pillar',j===2?ink:0x96b4c5,px,6.1+j*.36,pz,.73,.21,.73,a,0,0,j===2?1:0);
   }
   for(const h of [1.6,3.6,5.7])add('box',0x939ba2,x,h,z,4.5,.28,.48,a);
   for(const side of [-1,1])add('box',0xd39037,x,2.56,z,.16,3.55,.16,a,0,side*.73);
   add('pillar',0x73808d,x,1.9,z,1.6,3,1.6);
   add('pillar',ink,x,2.8,z,1.69,.32,1.69,a,0,0,1);
  }else if(id===146){
   for(let k=-2;k<=2;k++){
    const [px,pz]=polar(a+k*.088,16.8+r()*1.9),h=1.3+r()*6;
    add('pillar',rock,px,h*.5-1.5,pz,2.25,h+1.8,2.25,a,0,0,0,.8+r()*.75);
    add('pillar',0xff7425,px,h-.53,pz,2.29,.19,2.29,a,0,0,1);
    add('pillar',0x4d3035,px,h-.1,pz,2.32,.68,2.32,a);
   }
  }else if(id===150){
   add('pillar',rock,x,1,z,4,7,4,a);
   add('pillar',0x512f77,x,4.9,z,2.7,3.8,2.7,a);
   for(const y of [1.5,3.2,6.6,7.3])add('pillar',y<2?ink:0xd2a6ff,x,y,z,3.45,.17,3.45,a,0,0,1,.84);
   for(let j=0;j<4;j++){
    const angle=a+j*tau/4;
    add('box',0x28324b,x+1.6*Math.sin(angle),5,z+1.6*Math.cos(angle),.55,4.7,.6,angle);
   }
   add('pillar',rock,x,7.7,z,3.7,.68,3.7);
   add('gem',0xc8a2ff,x,9,z,.98,1.5,.98,a,0,0,1);
  }else{
   add('gem',rock,x,-1,z,6,4,6);
   add('gem',0x548255,x,.2,z,5.5,2,5.5);
   if(i%2){
    add('box',0x7a6054,x,3,z,.92,6,.95,a,.15);
    for(let k=0;k<6;k++)add('gem',k%2?0xecacc1:0xeda8a3,x+Math.sin(k)*2.4,5.1+r()*2,z+Math.cos(k)*2.2,4,3,4,k);
   }else{
    for(const side of [-1,1]){
     add('box',0xa09277,x+Math.cos(a)*side*1.42,2.4,z-Math.sin(a)*side*1.42,.72,5,.84,a);
    }
    add('box',0x556652,x,5,z,5.2,.72,1.2,a);
    add('box',ink,x,4.4,z,.8,.74,.92,a,0,0,1);
   }
  }
  flush(sector);sectors.push({node:sector,a});root.add(sector);
 }
 for(const g of prim.values())g.dispose();
 return {root,ko,en,palette,orient(yaw){
  for(const {node,a} of sectors)node.visible=Math.cos(a-yaw)<.44;
 },dispose(){root.removeFromParent();root.traverse(o=>o.geometry?.dispose());mat.dispose();glow.dispose();}};
}
