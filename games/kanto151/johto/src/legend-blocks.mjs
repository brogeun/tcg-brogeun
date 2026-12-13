import * as T from '../../vendor/three.module.js';
import {buildingPalette} from './building-palettes.mjs';

const TAU=Math.PI*2;
const palettes={
  243:{sky:0x8c96b0,fog:0x8e93ae,stone:[0x53546a,0x5a6078,0x697185],soil:[0x757549,0x868258],key:0xffe2ae},
  244:{sky:0xa8706b,fog:0x966460,stone:[0x433c45,0x594850,0x51414a],soil:[0x574c4c,0x63504d],key:0xffbe83},
  245:{sky:0xa9d9e6,fog:0xb7ddd9,stone:[0x70897d,0x819482,0x677d71],soil:[0x91b377,0xa0bc83],key:0xfff1ce},
  249:{sky:0x284455,fog:0x284c5d,stone:[0x395063,0x425c69,0x30475b],soil:[0x425966,0x486675],key:0xc8e1f1},
  250:{sky:0xf1c4a2,fog:0xf2cdb3,stone:[0x79757a,0x9c8d7e,0x706a78],soil:[0xb77e54,0xaa7350],key:0xffe0ab},
  251:{sky:0x91b59e,fog:0x8da993,stone:[0x67775a,0x738064,0x62735d],soil:[0x6d925c,0x75955f],key:0xffedbf}
};
function hash(x,z,seed){let h=Math.imul(x+seed,374761393)+Math.imul(z,668265263);h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296;}
function blockMaterial(kind){
  const mat=new T.MeshLambertMaterial();
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 blockPoint;varying vec3 faceAxis;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nblockPoint=(instanceMatrix*vec4(position,1.)).xyz;faceAxis=normal;');
    shader.fragmentShader='varying vec3 blockPoint;varying vec3 faceAxis;float pixelSeed(vec2 k){return fract(sin(dot(k,vec2(37.1,93.7)))*13678.3);}\n'+shader.fragmentShader;
    const grain=kind==='wood'?'q*=vec2(.67,2.5);':kind==='water'?'q*=vec2(.5,1.8);':'';
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 q=abs(faceAxis.y)>.5?blockPoint.xz:abs(faceAxis.x)>.5?blockPoint.zy:blockPoint.xy;
      ${grain} vec2 cell=floor(q*5.); float grain=pixelSeed(cell);float blockShade=pixelSeed(floor(q*1.6));
      diffuseColor.rgb*=.90+.13*blockShade+.09*grain;
      ${kind==='stone'?'diffuseColor.rgb*=1.-.11*step(.93,pixelSeed(floor(q*vec2(1.3,4.))));':''}
    `);
  };
  mat.customProgramCacheKey=()=> 'legend-voxel-'+kind;return mat;
}

export function buildBlockLandscape(id,scene,own,{landmarksOnly=false}={}){
  const p=palettes[id],cube=own(new T.BoxGeometry()),groups=new Map(),dummy=new T.Object3D();
  let seed=id*13;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const pick=a=>a[Math.floor(rand()*a.length)],tone=(c,f)=>new T.Color(c).multiplyScalar(f);
  function box(kind,x,y,z,w,h,d,c){
    // The explorable map supplies its own walkable floor. Keep the skyline
    // behind the altar and the side scenery clear of the approach.
    if(landmarksOnly && (z>-9 || Math.abs(x)>27 || z < -43 || (kind==='cloud' && z>-16)))return;
    if(!groups.has(kind))groups.set(kind,[]);
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();
    groups.get(kind).push([dummy.matrix.clone(),c?.isColor?c:new T.Color(c)]);
  }
  function run(kind,a,b,width,color,step=.42){
    const n=Math.max(1,Math.ceil(Math.max(...a.map((v,i)=>Math.abs(v-b[i])))/step));
    for(let i=0;i<=n;i++){
      const q=a.map((v,k)=>Math.round((v+(b[k]-v)*i/n)/step)*step);
      box(kind,...q,width,width,width,color);
    }
  }
  const leaf=id===251?[0x486b42,0x597c47,0x6e8e51,0x809b61]:[0x568665,0x679569,0x78a575,0x8eaf78];
  function tree(x,y,z,h,s=1){
    const trunk=id===251?0x67543c:0x756246;
    box('wood',x,y+h*.49,z,1.12*s,h,1.12*s,trunk);
    for(const [dx,dz] of [[-1,0],[1,.3],[-.4,1]]){
      box('wood',x+dx*.85*s,y+h*.62,z+dz*s,1.4*s,.7*s,1.0*s,trunk);
      const cx=x+dx*1.35*s,cz=z+dz*1.4*s;
      box('leaf',cx,y+h*.78,cz,3.5*s,1.6*s,3.1*s,pick(leaf));
    }
    box('leaf',x,y+h*.96,z,3.65*s,1.8*s,3.65*s,pick(leaf));
    box('leaf',x-.35*s,y+h*1.10,z+.2*s,2.4*s,1.0*s,2.65*s,pick(leaf));
  }
  function lantern(x,y,z,s=1){
    box('stone',x,y+.22*s,z,.85*s,.44*s,.85*s,0x7a8078);
    box('stone',x,y+.85*s,z,.37*s,.92*s,.37*s,0x8c9186);
    box('stone',x,y+1.38*s,z,.86*s,.2*s,.86*s,0x767a73);
    box('glow',x,y+1.68*s,z,.55*s,.48*s,.55*s,0xffd471);
    for(const d of [-1,1])for(const f of [-1,1])box('wood',x+d*.28*s,y+1.67*s,z+f*.28*s,.1*s,.55*s,.1*s,0x5c4e43);
    box('stone',x,y+2*s,z,1.02*s,.23*s,1.02*s,0x686e68);
    box('stone',x,y+2.2*s,z,.62*s,.21*s,.62*s,0x86897b);
  }
  const palace=buildingPalette('house','ecruteak',0);
  function shrine(x,y,z,s,levels){
    const wood=id===251?palace.wood:0x9d4430,roof=id===251?0x48655a:palace.roof;
    box('stone',x,y+.35*s,z,6.25*s,.7*s,5.9*s,0x8a9083);
    for(let k=0;k<levels;k++){
      const b=y+(.7+2.8*k)*s,w=(5.5-k*.65)*s;
      box('wood',x,b+.93*s,z,w*.8,1.85*s,w*.76,wood);
      for(let j=-1;j<=1;j++){
        box('wood',x+j*w*.24,b+1.05*s,z+w*.388,w*.16,.93*s,.12*s,0xe3c99a);
        box('wood',x+j*w*.24,b+1.05*s,z+w*.405,.075*s,1.08*s,.13*s,wood);
      }
      for(let j=0;j<4;j++){
        const side=w+(1.65-j*.58)*s;
        box('stone',x,b+(1.98+j*.23)*s,z,side,.26*s,side*.90,j===0?0x3f5456:roof);
        if(j===0)for(const a of [-1,1])for(const c of [-1,1])box('stone',x+a*(side/2-.32*s),b+2.24*s,z+c*(side*.45-.32*s),.8*s,.33*s,.87*s,roof);
      }
    }
    box('wood',x,y+(levels*2.8+1.4)*s,z,.23*s,1.5*s,.23*s,0xc9a362);
  }
  const cell=2,half=23;
  function terrain(x,z){
    const r=Math.hypot(x,z),a=Math.atan2(z,x),outer=Math.max(0,r-14),w=Math.sin(a*3+id)*.48+Math.cos(a*5+.3)*.3;
    const hills=(1+Math.sin(x*.19+z*.09))*.47+(1+Math.cos(z*.23-x*.08))*.27;
    let h=0,kind='stone',c=p.stone[0];
    if(id===243){h=Math.min(17,Math.floor(outer*(.32+.21*w)+hills*Math.min(outer*.3,4)));c=r<14?p.soil[0]:pick(p.stone);kind=r<15?'soil':'stone';}
    if(id===244){h=Math.min(17,Math.floor(outer*(.4+.22*w)+hills*Math.min(outer*.28,3.9)));c=pick(p.stone);}
    if(id===245){const bank=15+Math.sin(a*4)*2;h=Math.max(0,Math.floor((r-bank)*(.22+.12*w)+hills*Math.max(0,Math.min(2,(r-bank)*.18))));kind=r<bank?'water':'soil';c=kind==='water'?(r<9?0x69bab1:0x4ea6ac):pick(p.soil);}
    if(id===249){h=Math.min(15,Math.floor(outer*(.44+.25*w)+hills*Math.min(outer*.35,3)));kind=r<15?'water':'stone';c=r<15?0x326777:pick(p.stone);}
    if(id===251){h=Math.max(0,Math.min(8,Math.floor(outer*(.14+.1*w)+hills*Math.min(outer*.16,2))));kind='soil';c=pick(p.soil);}
    return {h:Math.max(0,h),kind,c};
  }
  if(id!==250)for(let ix=-half;ix<=half;ix++)for(let iz=-half;iz<=half;iz++){
    const x=ix*cell,z=iz*cell;
    if(landmarksOnly && (z>-10 || z < -42 || Math.abs(x)>26 || (z>-16 && Math.abs(x)<14)))continue;
    const r=Math.hypot(x,z),t=terrain(x,z);
    const top=t.h*.82;
    box('stone',x,(top-2.5)/2-.10,z,cell,top+2.5,cell,tone(p.stone[1],.86+hash(ix,iz,id)*.23));
    box(t.kind,x,top-.075,z,cell,.15,cell,tone(t.c,.9+hash(ix+16,iz+34,id)*.18));
    if(!landmarksOnly&&t.h>0&&hash(ix+2,iz+8,id)>.78&&r>16)box('stone',x+.3,top+.21,z-.24,.86,.42,1.23,pick(p.stone));
  }
  if(id===243){
    for(const [x,z,ht] of [[-11,-13,13],[16,-17,19],[-23,1,12],[24,6,14],[-7,-31,16]]){
      for(let i=0;i<10;i++){
        const dx=Math.floor((rand()-.5)*7),dz=Math.floor((rand()-.5)*6),h=ht*(.36+rand()*.64);
        box('stone',x+dx,h*.5,z+dz,1.75,h,1.75,pick(p.stone));box('stone',x+dx,h+.10,z+dz,1.78,.2,1.78,0x888c9d);
      }
    }
    for(const [x,z,h] of [[-12,-22,16],[12,-31,21]]){
      const knots=[[x+3,h+6,z],[x-1,h*.78,z],[x+.8,h*.75,z],[x-2,h*.43,z],[x-.8,h*.42,z],[x-4,h*.16,z]];
      for(let j=1;j<knots.length;j++)run('glow',knots[j-1],knots[j],.36,0xffe797,.27);
    }
    for(let i=0;i<135;i++){const x=(rand()-.5)*29,z=(rand()-.5)*28;if(Math.hypot(x,z)<3)continue;box('leaf',x,.16,z,.10,.38+rand()*.35,.14,pick([0xbbab67,0x9c955a]));}
  }else if(id===244){
    for(const d of [-1,1])for(let i=0;i<37;i++){
      const z=12-i*.91,x=d*(7.5+Math.round(Math.sin(i*.29+d)*1.6));
      const y=terrain(Math.round(x/2)*2,Math.round(z/2)*2).h*.82;
      box('glow',x,y+.024,z,1.45,.035,1.17,0xf27c26);box('glow',x+d*.3,y+.048,z,.50,.025,.72,pick([0xffb940,0xffda67]));
    }
    for(const [x,z,sz] of [[6,-30,1.37],[-20,-22,.97],[29,-13,1.04]]){
      for(let j=0;j<10;j++){
        const w=(18-j*1.35)*sz;
        box('stone',x,(j+1)*1.39*sz,z,w,1.5*sz,w*.85,pick(p.stone));
      }
      box('glow',x,14.66*sz,z,4.85*sz,.24,4.3*sz,0xffb83c);
      for(let j=2;j<=9;j++){
        const edge=(18-j*1.35)*sz*.425,xx=x+Math.sin(j*.53)*.73*sz;
        box('glow',xx,(j+1)*1.39*sz,z+edge+.04,1.12*sz,1.52*sz,.13,0xee6a2c);
        box('glow',xx,(j+1.53)*1.39*sz,z+edge+.28*sz,.94*sz,.1,.62*sz,0xffab39);
      }
      for(let k=0;k<9;k++){const y=(15+k*.73)*sz;box('cloud',x+k*.48,y,z+k*.24,(1+k*.23)*sz,.98*sz,(1+k*.18)*sz,pick([0x886f70,0x9a7875,0x71636a]));}
    }
  }else if(id===245){
    for(let ix=-9;ix<=8;ix++){
      const x=ix*2,z=-16+Math.floor(Math.cos(ix*.48)*1.6),h=3+Math.floor(2.6*(1+Math.sin(ix*.47)));
      box('stone',x,h*.45,z,2,h,4,pick(p.stone));
      box('leaf',x,h*.95,z,2,.4,4,pick(p.soil));
      if(ix>=-4&&ix<=-2||ix>=3&&ix<=4){
        box('water',x,h*.47,z+2.03,1.99,h*.96,.24,0x85d6e3);
        for(let j=0;j<3;j++)box('water',x-.65+j*.53,h*.48,z+2.17,.17,h*(.68+rand()*.25),.08,0xc5eeee);
        box('water',x,.075,z+2.8,2.3,.10,1.6,0xb9eee9);
      }
    }
    for(let i=0;i<38;i++){const a=rand()*TAU,r=19+rand()*14,x=Math.cos(a)*r,z=Math.sin(a)*r;tree(x,terrain(x,z).h*.82,z,4+rand()*4,.8+rand()*.5);}
    for(let i=0;i<100;i++){const a=rand()*TAU,r=3+rand()*11,x=Math.cos(a)*r,z=Math.sin(a)*r;
      if(i%4)box('water',x,.029,z,.55+rand()*1.2,.035,.085,0x8dcfc5);
      else{box('leaf',x,.046,z,.61,.08,.55,0x729e6a);if(i%8===0)box('leaf',x+.06,.15,z,.20,.15,.19,0xe7b9c9);}}
  }else if(id===249){
    for(let i=0;i<48;i++){
      const a=i*TAU/48,r=19+rand()*6,x=Math.cos(a)*r,z=Math.sin(a)*r;
      for(let j=0;j<4;j++)box('stone',x,13.6+j*.84,z,(2.3+j*.78),1.05,(2.3+j*.55),pick(p.stone));
      if(i%3===0)for(let j=0;j<4;j++)box('stone',x,13-j*.80,z,1.6-j*.36,.86,1.5-j*.3,pick(p.stone));
      if(i%2===0)for(let j=0;j<4;j++){const xx=x*.84+(j-1.5)*.58,zz=z*.84,h=.7+rand()*2.4;box('stone',xx,h*.48,zz,.42,h,.46,0x56a4b5);box('glow',xx,h,zz,.24,.25,.27,0x8adae5);}
    }
    for(let j=0;j<2;j++){const z=-15-j*9;
      for(let k=0;k<18;k++){const a=k*Math.PI/17,x=Math.round(Math.cos(a)*10),y=Math.round(Math.sin(a)*9);
        box('stone',x,y,z,2.2,1.7,2.4,pick(p.stone));}}
    for(const [x,z] of [[-7,-5],[9,-7],[-12,1],[7,-14]]){
      box('stone',x,.12,z,2.2,.24,1.56,0x365d68);
      for(let j=0;j<5;j++){const h=.5+rand()*1.38,xx=x+(rand()-.5)*1.7,zz=z+(rand()-.5)*.92;
        box('stone',xx,h*.5,zz,.3,h,.32,0x478da5);box('glow',xx,h+.12,zz,.21,.26,.22,0x7cd6e1);}
    }
    for(let i=0;i<82;i++){const a=i*.20,r=2+i*.106;box('water',Math.cos(a)*r,.04,Math.sin(a)*r,.47,.045,.24,i%4?0x5699a6:0x8ccad1);}
  }else if(id===250){
    for(let i=-8;i<=8;i++)for(let j=-11;j<=11;j++)box('wood',i*1.7,-.13,j*1.21,1.685,.26,1.195,tone(i%3?0xb07955:0xae7653,.91+rand()*.14));
    for(const d of [-1,1]){
      for(let k=0;k<9;k++)box('wood',d*14,.76,-13+k*3.25,.32,1.55,.36,0xa44a36);
      for(const y of [.49,1.12])box('wood',d*14,y,0,.19,.16,26.1,0xc06445);
    }
    for(const [x,z,s] of [[-12,-25,1.54],[13,-34,1.39],[32,-15,1.13]]){
      for(let j=0;j<5;j++)box('stone',x,-.71-j*1.38,z,(8.2-j*.79)*s,1.49,(8.0-j*.7)*s,pick(p.stone));
      shrine(x,0,z,s,4);
    }
    for(let j=0;j<14;j++){
      const x=-5-j*.51,z=-13.2-j*.67;
      box('wood',x,-.2,z,2.85,.38,.91,0x935f46);
      if(j%3===0)for(const d of [-1,1])box('wood',x+d*1.3,.42,z,.19,1.12,.21,0xb2563b);
    }
    for(const d of [-1,1]){box('wood',d*4.1,3.5,-11,.63,7,.66,0xaf4935);box('stone',d*4.1,.46,-11,.85,.92,.86,0x516064);}
    box('wood',0,5.44,-11,10.1,.53,.52,0xb35136);box('wood',0,6.87,-11,11.5,.48,.76,0x984530);
    box('stone',0,7.22,-11,12.0,.3,.88,0x4f5351);for(const d of [-1,1])box('stone',d*5.9,7.41,-11,1.12,.27,.89,0x4f5351);
    for(let i=0;i<155;i++){const a=rand()*TAU,r=21+rand()*49;box('cloud',Math.cos(a)*r,-4-rand()*6,Math.sin(a)*r,3+rand()*10,1+rand()*2,3+rand()*7,pick([0xf7debf,0xf5e5d4,0xffeddb]));}
    for(let k=0;k<6;k++)for(let j=0;j<=48;j++){const a=j*Math.PI/48,r=25+k*.41;box('cloud',Math.cos(a)*r,-6+Math.sin(a)*r,-42,1.6,.52,1.0,[0xc49abb,0xa59ac1,0x91adcb,0xa8c293,0xe3c98e,0xe0a792][k]);}
  }else{
    for(let i=0;i<75;i++){const a=rand()*TAU,r=16+rand()*24,x=r*Math.cos(a),z=r*Math.sin(a);
      if(Math.abs(x)<5&&z<0)continue;tree(x,terrain(x,z).h*.82,z,5+rand()*7,1.05+rand()*.94);}
    for(const d of [-1,1]){
      const points=[[d*11,0,-11],[d*9.5,4,-11],[d*8.4,8,-12],[d*5.5,10,-13],[d*1.5,11,-13]];
      for(let j=1;j<points.length;j++)run('wood',points[j-1],points[j],2.32-j*.25,0x6c583f,.57);
      for(let j=0;j<9;j++)box('leaf',d*(.8+j*1.24),11.8+rand()*1.35,-12+rand()*2.5,3.4,2.15,3.9,pick(leaf));
    }
    shrine(2.4,0,-13.3,.81,1);lantern(-2.0,0,-9,.8);lantern(4.9,0,-8,.8);
    for(let i=0;i<19;i++){const z=6-i*.96,x=Math.sin(i*.38)*1.08+i*.07;box('stone',x,.035,z,1.15+rand()*.4,.07,.64+rand()*.19,pick(p.stone));}
    for(let i=0;i<115;i++){const x=(rand()-.5)*27,z=(rand()-.5)*27;if(Math.abs(x)<2||Math.hypot(x,z)<3)continue;
      box('leaf',x,.16,z,.10,.31,.10,0x5c7b4e);if(i%3===0)box('leaf',x,.33,z,.22,.14,.20,pick([0xe9d49a,0xe6c5c1,0xb2c58b]));}
  }
  if(id!==249&&id!==250)for(let j=0;j<32;j++){const a=rand()*TAU,r=47+rand()*22;
    box('cloud',Math.cos(a)*r,18+rand()*9,Math.sin(a)*r,5+rand()*10,.8+rand()*1.8,4+rand()*7,id===243?0xb9b4c6:id===244?0xba9494:0xe1e9df);}
  for(const [kind,items] of groups){
    const material=own(kind==='glow'?new T.MeshBasicMaterial():blockMaterial(kind));
    const batch=own(new T.InstancedMesh(cube,material,items.length));batch.name='legend-'+kind;
    items.forEach(([m,c],i)=>{batch.setMatrixAt(i,m);batch.setColorAt(i,c);});scene.add(batch);
  }
  if(landmarksOnly)return;
  scene.background=new T.Color(p.sky);scene.fog=new T.FogExp2(p.fog,id===249?.025:.016);
  scene.add(new T.HemisphereLight(p.key,id===249?0x42677d:0xa29284,1.52));
  const sun=new T.DirectionalLight(p.key,2.12);sun.position.set(-12,18,12);scene.add(sun);
  const fill=new T.DirectionalLight(id===249?0x7bd1e3:0xffedca,.78);fill.position.set(10,10,-13);scene.add(fill);
}

