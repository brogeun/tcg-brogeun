import * as THREE from '../../vendor/three.module.js';
import { getJourneyExits } from './world-map.mjs';
import { TOWN_LAYOUTS, ROUTE_DATA, ROUTE29_TREES as TREES, ROUTE29_ROCKS as ROCKS, ROUTE29_POND as POND } from './journey-world-data.mjs';
import { getJourneyLayout } from './journey-layout.mjs';
export { getJourneyLayout, isJourneyRegion, isJourneyWalkable, isJourneyWater, safeJourneyPosition, moveInJourney } from './journey-layout.mjs';
// Johto town scenery promoted from the approved compositions into traversable game regions.
// Shared shapes, recorded obstacles and instancing keep rendering and walking in agreement.
export const TOWNS = Object.freeze({
  cherrygrove: {name:'무궁시티',mood:'서쪽 바다와 작은 부두가 있는 성도의 해안 마을',features:['서쪽 바다','작은 부두','포켓몬센터','북쪽 길']},
  violet: {name:'도라지시티',mood:'호수 위 다리와 탑이 맞이하는 고요한 마을',note:'북쪽 모다피의 탑 · 중앙 체육관 · 서쪽 주택가',features:['북쪽 호수','모다피의 탑','호수 다리','중앙 체육관','서쪽 길']},
  azalea: {name:'고동마을',mood:'숲 가장자리, 장인의 집과 오래된 우물이 있는 마을',note:'서쪽 너도밤나무숲 길 · 강집 · 동쪽 야돈의 우물',features:['너도밤나무숲 입구','강집','야돈의 우물','고동체육관','동서 숲길']},
  goldenrod: {name:'금빛시티',mood:'골목과 철길 사이로 일상이 쌓이는 성도의 큰 도시',note:'서쪽 라디오타워 · 북쪽 기차역 · 동쪽 백화점',features:['라디오타워','금빛백화점','리니어 기차역','도시 격자길','금빛체육관','서쪽 바다']},
  ecruteak: {name:'인주시티',mood:'가을 나무와 두 탑 사이, 시간이 천천히 흐르는 마을',note:'북서쪽 불탄탑 · 북동쪽 방울탑 · 전통 가옥과 춤추는 무대',features:['불탄탑','방울탑','가을 숲길','무용장','인주체육관','중앙 격자길']},
  olivine: {name:'담청시티',mood:'등대의 빛을 따라 바닷길이 모이는 항구 도시',note:'동쪽 빛남의 등대 · 남쪽 항구 · 북쪽 담청체육관',features:['빛남의 등대','담청 항구','남쪽 바다','담청체육관','선착장 산책로']},
  cianwood: {name:'진청시티',mood:'절벽 아래 모래길, 파도와 수련의 마을',note:'서쪽 절벽 · 동쪽 바다 · 진청체육관과 약국',features:['서쪽 절벽','동쪽 바다','모래 해변','진청체육관','진청 약국','해상 바위길']},
  mahogany: {name:'황토마을',mood:'산길이 만나는 조용한 마을에 수상한 가게 하나',note:'북쪽 분노의 호수 방면 · 기념품가게 · 동쪽 44번도로',features:['산골 마을','북쪽 호수길','기념품가게','비밀기지 계단','황토체육관','동쪽 산길']},
  blackthorn: {name:'검은먹시티',mood:'높은 절벽과 푸른 물길이 감싸는 용의 마을',note:'북쪽 체육관과 용의 굴 · 중앙 고지대 길 · 남쪽 다리',features:['협곡 절벽','북쪽 호수','검은먹체육관','용의 굴','남쪽 다리','동쪽 강']},
});

export function createTownLibrary(THREE) {
  const materials=new Map(),geometries=new Map();
  const C={grass:0x8db982,deepGrass:0x729e67,path:0xe7cc96,stone:0xb9b5a0,wood:0x9a7954,cream:0xf1e5c6,trim:0xd7c89f,teal:0x5e9c8b,blue:0x5994af,rose:0xcb7e70,water:0x55aec2,sand:0xe8d8ac,cliff:0xb69b73};
  function material(color){if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.9}));return materials.get(color);}
  function geometry(key,create){if(!geometries.has(key))geometries.set(key,create());return geometries.get(key);}
  const cube=geometry('cube',()=>new THREE.BoxGeometry(1,1,1));
  const sphere=geometry('sphere',()=>new THREE.SphereGeometry(1,9,7));
  const cylinder=geometry('cylinder',()=>new THREE.CylinderGeometry(1,1,1,9));
  const cone=geometry('cone',()=>new THREE.CylinderGeometry(.78,1,1,9));
  function build(id) {
    const root=new THREE.Group(),buildings=[],landmarks=[],ownedGeometry=[],solids=[],waterZones=[],walkways=[];
    const obstacle=(id,x,z,w,d)=>solids.push({id,x,z,halfWidth:w/2,halfDepth:d/2});
    let pathHeight=.18,treeBase=()=>.08;
    const add=(parent,geo,color,x,y,z,sx=1,sy=1,sz=1)=>{const m=new THREE.Mesh(geo,material(color));m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;};
    const box=(x,y,z,w,h,d,color=C.cream,parent=root)=>add(parent,cube,color,x,y,z,w,h,d);
    const ball=(x,y,z,r,color,sx=1,sy=1,sz=1,parent=root)=>add(parent,sphere,color,x,y,z,r*sx,r*sy,r*sz);
    const cyl=(x,y,z,r,h,color,parent=root,taper=false)=>add(parent,taper?cone:cylinder,color,x,y,z,r,h,r);
    function land(color=C.grass){box(0,-1.05,0,60,2.0,48,0xa2b69b);box(0,-2.1,0,59.5,.2,47.5,0x7f9b86);box(0,.025,0,60,.15,48,color);}
    function rect(x,z,w,d,color=C.path,y=.14){return box(x,.14,z,w,.08,d,color);}
    function poly(points,color,y=.16){const shape=new THREE.Shape();points.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();const geo=new THREE.ShapeGeometry(shape);ownedGeometry.push(geo);const m=add(root,geo,color,0,y,0);m.rotation.x=-Math.PI/2;m.castShadow=false;return m;}
    function path(x,z,w,d,color=C.path){return rect(x,z,w,d,color,pathHeight);}
    function mark(name,kind,x,z,y=1.2){landmarks.push({name,kind,x,z,point:[x,y,z]});}
    function water(x,z,w,d){waterZones.push({x,z,halfWidth:w/2,halfDepth:d/2});rect(x,z,w,d,C.water,.19);const m=box(x,.08,z,w,.2,d,0x4a9caf);m.castShadow=false;for(let i=0;i<Math.floor(w*d/12);i++){const xx=x-w/2+.7+(i*3.77)%(w-1.4),zz=z-d/2+.6+(i*2.93)%(d-1.2);const wave=rect(xx,zz,.48+(i%3)*.21,.055,i%4?0x7ac4ca:0xb5ded6,.242);wave.castShadow=false;}return m;}
    function stonePath(x,z,w,d){path(x,z,w,d,0xc8c6af);for(let i=0;i<Math.floor(w/1.3);i++)for(let j=0;j<Math.floor(d/1.3);j++){if((i+j)%3)rect(x-w/2+.65+i*1.3,z-d/2+.65+j*1.3,1.08,1.08,(i+j)%2?0xd0cfb9:0xc2c3ad,pathHeight+.05);}}
    function tree(x,z,size=1,autumn=false,tint=0){
      if(getJourneyExits(id).some(({x:ex,z:ez})=>Math.hypot(x-ex,z-ez)<3.4))return;
      solids.push({id:'tree',x,z,radius:.48*size});const g=new THREE.Group();g.position.set(x,treeBase(x,z),z);g.scale.setScalar(size);root.add(g);
      cyl(0,1.0,0,.23,2.0,0x8e7651,g);
      const colors=autumn?[0xc59758,0xbb7848,0xdba55c,0xbd8f4e]:[0x527e54,0x63925c,0x73a266,0x5c8d57];
      ball(0,2.8,0,1.19,colors[tint%4],1.05,1.17,1,g);
      ball(-.51,2.24,.2,.89,colors[(tint+1)%4],1,1.1,1,g);
      ball(.55,2.38,.02,.92,colors[(tint+2)%4],1,1.1,.96,g);
      ball(.03,3.79,-.07,.69,colors[(tint+1)%4],.93,1.06,.91,g);
    }
    function forestRect(x,z,cols,rows,spacing=2.65,autumn=false){for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)tree(x+i*spacing,z+j*spacing,.88+((i+j)%3)*.035,autumn,i+j);}
    function border({north=true,south=true,west=true,east=true,gaps=[]}={}){for(const [side,active]of [['n',north],['s',south],['w',west],['e',east]])if(active){const count=side==='n'||side==='s'?22:18;for(let i=0;i<count;i++){const a=side==='n'||side==='s'?-28+i*2.66:-22+i*2.66;if(gaps.some(g=>g[0]===side&&a>=g[1]&&a<=g[2]))continue;const x=side==='w'?-28:side==='e'?28:a,z=side==='n'?-22:side==='s'?22:a;tree(x,z,.9,false,i);}}}
    function flowerbed(x,z,w,d,tone=0xf4dca2){rect(x,z,w,d,0x79a268,.15);for(let i=0;i<Math.floor(w/.7);i++)for(let j=0;j<Math.floor(d/.65);j++){const xx=x-w/2+.4+i*.7,zz=z-d/2+.35+j*.65;box(xx,.3,zz,.045,.22,.045,0x648d57);ball(xx,.44,zz,.15,(i+j)%3?tone:0xf3eabd,1,.65,1);}}
    function fence(x,z,len,axis='x',color=0xdbceab){obstacle('fence',x+(axis==='x'?len/2:0),z+(axis==='z'?len/2:0),axis==='x'?len:.25,axis==='z'?len:.25);const g=new THREE.Group();g.position.set(x,0,z);if(axis==='z')g.rotation.y=Math.PI/2;root.add(g);for(let i=0;i<=len;i+=1.0){box(i,.65,0,.15,1.12,.17,color,g);ball(i,1.23,0,.105,color,1,.7,1,g);}box(len/2,.83,0,len,.12,.11,color,g);box(len/2,.42,0,len,.12,.11,color,g);}
    function roof(g,w,d,eave,rise,color){
      const half=w/2+.4,depth=d+.8,key=`roof:${w}:${d}:${rise}`;
      const geo=geometry(key,()=>{const s=new THREE.Shape();s.moveTo(-half,0);s.lineTo(0,rise);s.lineTo(half,0);s.closePath();const result=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:false});result.translate(0,0,-depth/2);return result;});
      add(g,geo,color,0,eave,0);
      const edge=new THREE.Color(color).multiplyScalar(.78).getHex(),seam=new THREE.Color(color).lerp(new THREE.Color(0xffe9be),.25).getHex();
      box(0,eave-.05,0,w+.95,.18,d+.92,edge,g);
      const angle=Math.atan2(rise,half),slope=Math.hypot(half,rise);
      for(const side of[-1,1])for(let z=-depth/2+.25;z<depth/2;z+=.65){const strip=box(side*half/2,eave+rise/2+.04,z,slope,.04,.055,seam,g);strip.rotation.z=-side*angle;}
      for(const side of[-1,1])for(let i=1;i<4;i++)box(side*half*i/4,eave+rise*(1-i/4)+.045,0,.05,.05,depth,edge,g);
      box(0,eave+rise+.05,0,.15,.13,depth+.1,seam,g);
    }
    function windows(g,x,y,z,w=.86,h=.92){box(x,y,z,w+.18,h+.16,.12,C.trim,g);box(x,y,z+.08,w,h,.06,0x709d9c,g);box(x,y,z+.12,.055,h,.035,0xe5dfbd,g);box(x,y-.06,z+.12,w,.05,.035,0xe5dfbd,g);box(x,y-h/2-.13,z+.05,w+.25,.1,.22,0xb4b68e,g);}
    function house({name,x,z,w=5,d=4,h=2.6,color=C.teal,kind='house',traditional=false,turn=0}){
      if(kind==='station'||kind==='gate'){
        const g=new THREE.Group();g.position.set(x,0,z);root.add(g);const opening=3.8,wing=(w-opening)/2;
        // Town gates and station concourses are genuinely open at walking height.
        for(const side of[-1,1]){const xx=side*(opening/2+wing/2);obstacle(name+' wing',x+xx,z,wing,d);
          box(xx,h/2+.18,0,wing,h,d,C.cream,g);box(xx,h+.35,0,wing+.28,.35,d+.35,color,g);windows(g,xx,1.7,d/2+.1,Math.max(.4,wing*.55),.9);}
        box(0,.14,0,w,.08,d,C.stone,g);box(0,h+.28,0,opening,.22,.42,color,g);box(0,h-.15,d/2+.15,2.6,.57,.18,0xc8b487,g);
        buildings.push({name,kind,x,z,width:w,depth:d,height:h+.8,point:[x,h+1,z]});return g;
      }
      obstacle(name,x,z,w+.4,d+.4);const g=new THREE.Group();g.position.set(x,.16,z);g.rotation.y=turn;root.add(g);
      box(0,.23,0,w+.28,.4,d+.28,0xa8a88a,g);box(0,h/2+.44,0,w,h,d,C.cream,g);box(0,.66,0,w+.08,.2,d+.08,0xb8aa84,g);
      for(const xx of[-w/2+.12,w/2-.12])box(xx,h/2+.42,d/2+.04,.15,h,.13,traditional?0x8c7150:0xc4b68d,g);
      if(traditional)for(let yy=.95;yy<h+.35;yy+=.76)box(0,yy,d/2+.035,w,.1,.11,0x9d8058,g);
      roof(g,w,d,h+.47,traditional?1.7:1.6,color);
      box(0,1.15,d/2+.12,1.03,1.55,.18,0xc0b08a,g);box(0,1.16,d/2+.23,.83,1.39,.1,0x689584,g);box(0,1.44,d/2+.3,.56,.62,.035,0xa9c3ad,g);
      ball(.25,1.0,d/2+.32,.05,0xf0d7a1,1,1,.7,g);
      for(let i=0;i<3;i++)box(0,-.02,d/2+.95-i*.25,1.4,.08,.8-i*.18,0xdcd3ae,g);
      for(const xx of[-w*.3,w*.3])windows(g,xx,1.82,d/2+.1,.79,.9);
      for(let yy=3.5;yy<h+.1;yy+=1.65)for(let xx=-w/2+.9;xx<w/2;xx+=1.65)windows(g,xx,yy,d/2+.1,.79,.85);
      if(kind==='center'){box(0,h-.02,d/2+.15,2.38,.65,.2,0xc87565,g);const badge=add(g,geometry('badge',()=>new THREE.CircleGeometry(.28,20)),0xfff5db,0,h,d/2+.27);badge.castShadow=false;box(0,h,d/2+.29,.52,.055,.03,0xbc6a59,g);ball(0,h,d/2+.32,.065,0xce7a67,1,1,.2,g);}
      if(kind==='shop'){box(0,h+.02,d/2+.15,2.15,.57,.2,0x5790a5,g);for(const xx of[-.5,0,.5])box(xx,h+.02,d/2+.27,.28,.2,.03,0xece4bd,g);}
      if(kind==='gym'){box(0,h+.02,d/2+.14,2.58,.6,.2,0xc7a374,g);for(const xx of[-.67,.67]){const m=box(xx,h+.01,d/2+.27,.5,.14,.04,0x68929b,g);m.rotation.z=xx<0?Math.PI/4:-Math.PI/4;}box(0,h+.04,d/2+.29,.4,.4,.04,0xd6d3aa,g);}
      if(kind==='pharmacy'){box(0,h+.02,d/2+.15,1.65,.65,.2,0xb09d72,g);box(0,h+.02,d/2+.28,.45,.12,.04,0xe4e2af,g);box(0,h+.02,d/2+.29,.12,.44,.04,0xe4e2af,g);}
      buildings.push({name,kind,x,z,width:w,depth:d,height:h+2.1,point:[x,h+2.6,z]});return g;
    }
    function pagoda(name,x,z,levels=4,color=0x7d7095){obstacle(name,x,z,6.9,6.4);
      const g=new THREE.Group();g.position.set(x,.2,z);root.add(g);box(0,.3,0,6.8,.6,6.3,0xb4aa86,g);
      for(let level=0;level<levels;level++){const size=6.0-level*.65,y=.6+level*2.0;box(0,y+.72,0,size,1.45,size*.8,0xc5b88e,g);for(const xx of[-size*.4,size*.4])box(xx,y+.72,size*.4+.04,.2,1.45,.18,0x8b7758,g);for(const xx of[-size*.22,0,size*.22])box(xx,y+.7,size*.4+.09,.4,.72,.09,0x6d887e,g);roof(g,size,size*.8,y+1.5,.94,color);}
      cyl(0,levels*2.0+2.2,0,.11,2.0,0xd4bc78,g);ball(0,levels*2.0+3.25,0,.25,0xdfcb89,1,.7,1,g);
      box(0,.9,3.17,1.15,1.4,.15,0x7c8162,g);for(let i=0;i<4;i++)box(0,.12+i*.13,3.98-i*.25,2.4,.17,1.0-i*.18,0xcac3a0,g);
      buildings.push({name,kind:'tower',x,z,width:6.8,depth:6.3,height:levels*2+3.5,point:[x,levels*2+3.5,z]});mark(name,'tower',x,z,levels*2+3.5);return g;
    }
    function bridge(x,z,w,d,axis='z',color=0xc3ba94){walkways.push({x,z,halfWidth:(axis==='x'?d:w)/2,halfDepth:(axis==='x'?w:d)/2});const g=new THREE.Group();g.position.set(x,0,z);if(axis==='x')g.rotation.y=Math.PI/2;root.add(g);box(0,.10,0,w,.08,d,color,g);box(0,.165,0,w,.03,d,0xe0d2ac,g);for(let zz=-d/2+.4;zz<d/2;zz+=.7)box(0,.186,zz,w-.1,.012,.04,0xaa9678,g);for(const xx of[-w/2+.08,w/2-.08]){box(xx,.72,0,.12,.14,d,0x948e76,g);for(let zz=-d/2+.5;zz<d/2;zz+=1.7)box(xx,.56,zz,.2,.87,.2,0xc0b38c,g);}}
    function cliff(x,z,w,d,h=3){obstacle('cliff',x,z,w,d);box(x,h/2-.1,z,w,h,d,0xb19b78);box(x,h+.02,z,w+.04,.22,d+.04,0xc8b48b);for(let xx=x-w/2+.55;xx<x+w/2;xx+=1.4){box(xx,h*.46,z+d/2+.03,.13,h*.8,.12,0x9b8566);box(xx,h*.72,z+d/2+.07,.55,.17,.14,0xc2ac85);}for(let zz=z-d/2+.6;zz<z+d/2;zz+=1.4)box(x+w/2+.03,h*.48,zz,.1,h*.85,.13,0xa18c6b);}
    function steps(x,z,w,count=7,step=.35){for(let i=0;i<count;i++)box(x,.12+i*step,z-i*.55,w,.18+i*step,.65,0xd5c6a1);}
    function rock(x,z,r=.7){ball(x,.48*r,z,r,0xb0b3a0,1,.76,.85);ball(x-.2*r,.95*r,z-.16*r,r*.62,0xc4c6ab,1,.6,.8);}
    function sign(x,z,color=0xc6b58a){box(x,.73,z,.14,1.3,.15,0x957d54);box(x,1.35,z,1.18,.71,.2,color);for(let i=0;i<2;i++)box(x,1.48-i*.2,z+.115,.66-i*.13,.045,.025,0x8d8b69);}
    function streetlamp(x,z){cyl(x,1.77,z,.07,3.4,0x688276);box(x,3.46,z,.55,.12,.55,0x769489);box(x,3.2,z,.36,.45,.36,0xefe3ab);}
    function well(x,z){obstacle('well',x,z,3,3);cyl(x,.61,z,1.35,1.05,0xb0ae94);cyl(x,1.15,z,1.48,.22,0xd3c9a6);cyl(x,1.28,z,1.1,.05,0x54837d);for(const xx of[x-1.3,x+1.3])box(xx,2.2,z,.2,2.5,.22,0x9f8056);const g=new THREE.Group();g.position.set(x,0,z);root.add(g);roof(g,3.3,2.6,3.2,.9,0x7b9a83);cyl(x,2.55,z,.11,2.3,0xc3b18a).rotation.z=Math.PI/2;box(x,1.95,z,.035,1.25,.035,0x887759);}
    function entrance(name,x,z,w=3.1,h=3.2,color=0x625e54){obstacle(name,x,z,w+1.4,1.6);box(x,h/2,z,w,h,1.2,color);box(x,2.8,z+.7,w+1,.65,.9,0x9e8c6b);box(x-w/2-.2,1.5,z+.65,.7,3.0,.7,0xa99473);box(x+w/2+.2,1.5,z+.65,.7,3.0,.7,0xa99473);mark(name,'entrance',x,z,3.7);}

    if(id==='cherrygrove'){
      land();water(-15,1,30,46);
      poly([[-30,-24],[30,-24],[30,24],[4,24],[4,12],[0,12],[0,5],[-4,5],[-4,-3],[-7,-3],[-7,-15],[-30,-15]],C.sand,.16);
      poly([[-30,-24],[30,-24],[30,24],[6,24],[6,11],[2,11],[2,4],[-1,4],[-1,-4],[-4,-4],[-4,-16],[-30,-16]],C.grass,.17);
      // The north bank and stepped beach are raised land inside the west sea zone.
      walkways.push({x:0,z:-20,halfWidth:30,halfDepth:4},{x:-3.5,z:-9,halfWidth:3.5,halfDepth:6},{x:-2,z:1,halfWidth:2,halfDepth:4},{x:2,z:8.5,halfWidth:2,halfDepth:3.5});
      path(1.3,-4.3,3.7,31.4);path(8.9,-7.7,15.4,3.2);path(7.4,1.9,12.1,3.2);path(14.1,5.2,3.3,9.8);path(16,8.5,28,3.4);
      house({name:'프렌들리숍',x:7.5,z:-12.4,w:5.4,d:4.25,h:2.95,color:C.blue,kind:'shop'});house({name:'포켓몬센터',x:15.8,z:-12.3,w:6,d:4.5,h:3,color:C.rose,kind:'center'});
      house({name:'주택 · 서쪽',x:6.5,z:-3.2,w:4.65,d:3.7,h:2.5,color:0xc47b72});house({name:'주택 · 가운데',x:13.8,z:.1,w:4.9,d:3.85,h:2.55,color:0xc87968});house({name:'주택 · 동쪽',x:20,z:3.3,w:4.8,d:3.9,h:2.6,color:0xc9786a});
      bridge(-4.3,7.3,2.2,9.4,'x');bridge(-8.8,6.25,1.4,4.1);for(const[x,z]of[[-17,-5.2],[-20,3.1],[-13.9,13.7],[-20.8,14.8]])rock(x,z,.9);
      for(let row=0;row<2;row++)for(let col=0;col<21;col++){const x=-27+col*2.64;if(x<-1.8||x>4.4)tree(x,-22+row*2.1,.88,false,col+row);}
      forestRect(7,17,8,2);for(let i=0;i<14;i++){const z=-18+i*2.8;if(z<6||z>11)tree(28,z,.9,false,i);}
      flowerbed(11,-13.7,.8,3,0xf5e0b1);flowerbed(9.3,5.5,4.5,1.2);sign(-.6,-10.8);mark('작은 바닷가 부두','pier',-4.5,7.3,1.2);
    } else if(id==='violet'){
      land();border({gaps:[['n',-.5,8.5],['s',-14,-8],['w',6,12]]});
      forestRect(-25,-18,7,3);forestRect(15,-18,5,3);forestRect(-25,15,4,2);forestRect(17,13,4,3);
      water(4.3,-10.7,25.8,17);rect(4.3,-10.7,25.8,17,0x53a9ba,.2);
      for(let i=0;i<26;i++){const x=-7.8+(i*2.13)%24.1,z=-18.4+(i*1.73)%15.3;rect(x,z,.57,.05,0x8dced0,.245);}
      rect(4.3,-7.5,9.0,4.6,0xc8c2a2,.29);bridge(4.3,-.8,3.2,9.1);bridge(4.3,-14.6,3.2,9.5);
      pagoda('모다피의 탑',4.3,-21.0,4,0x776d97);
      stonePath(-4.8,4.9,33,3.5);stonePath(4.3,4.4,3.6,9.4);stonePath(-11.2,12.8,3.5,21.3);stonePath(1,15.5,27.8,3.5);stonePath(14.1,10.1,3.5,14.2);path(-26,9.4,8,3.5);
      house({name:'도라지체육관',x:-2.7,z:9.4,w:6.7,d:5,h:3.0,color:0xd2a564,kind:'gym'});
      house({name:'포켓몬센터',x:16,z:17.5,w:5.6,d:4.1,h:2.65,color:C.rose,kind:'center'});
      house({name:'프렌들리숍',x:-17.9,z:1.1,w:4.7,d:3.9,h:2.6,color:C.blue,kind:'shop'});
      house({name:'포켓몬스쿨',x:14.6,z:3.4,w:6.0,d:4,h:2.8,color:0x81759d});
      house({name:'주택 · 서쪽',x:-20,z:11.8,w:4.8,d:3.9,color:0x7e9d86});
      house({name:'주택 · 남쪽',x:2.9,z:20.0,w:5,d:3.8,color:0x82769a});
      flowerbed(-4.1,1.5,6.8,1.1);flowerbed(18.8,9.6,1.4,3.9,0xd9c2df);fence(-23.8,-3.5,8);sign(-8,19.3);tree(-19.5,-7.5,.94);tree(-16.8,-7.6,.94);mark('북쪽 호수와 두 다리','lake',4.3,-10.7,.7);
    } else if(id==='azalea'){
      land();border({gaps:[['w',-2,4],['e',-1,5]]});forestRect(-25,-20,8,3);forestRect(4,-20,10,3);forestRect(-25,11,7,4);forestRect(9,10,8,4);
      path(0,1.6,60,4.0);path(-17.1,-5.5,3.7,18.0);path(-4.4,9.6,3.5,13.0);path(5.7,5.4,23.5,3.5);path(5.4,-4.7,3.5,15.8);path(-4.7,-10.1,24,3.5);
      house({name:'강집 · 규토리 장인',x:-17.0,z:-12.8,w:6.3,d:4.8,h:2.9,color:0xb28d52,traditional:true});
      house({name:'포켓몬센터',x:-5.5,z:-5.5,w:5.6,d:4.2,h:2.7,color:C.rose,kind:'center'});
      house({name:'프렌들리숍',x:5.4,z:-10.1,w:4.9,d:4,h:2.65,color:C.blue,kind:'shop'});
      house({name:'고동체육관',x:-4.8,z:9.7,w:7.3,d:5.4,h:3.0,color:0xb69455,kind:'gym'});
      house({name:'주택 · 우물 가는 길',x:8.4,z:1.0,w:4.7,d:3.8,h:2.5,color:0xae8f58,traditional:true});
      const court=poly([[15,-10],[24,-10],[27,-6],[27,-1],[22,2],[15,0]],0xc7b48a,.27);court.castShadow=false;
      well(21.3,-6.5);path(21.3,-1.6,3.1,6.5);mark('야돈의 우물','well',21.3,-6.5,4.5);
      for(const[x,z]of[[-22,-10.3],[-24,-7.8],[-21,-5.3]]){tree(x,z,.65,false,1);ball(x,.75,z+.8,.24,0xd3bc71,1,.9,1);}
      fence(-23,-16.3,12);fence(-25,5.1,7.0);flowerbed(-11.5,-1.6,1.4,3.2,0xe9c77e);sign(-25.6,-1.7);sign(25.2,.1);mark('너도밤나무숲 입구','forest',-27,1.6,1.8);
      // A weathered wooden gate frames the western forest exit, never a portal.
      for(const z of[-1.5,4.7])box(-25.7,2.0,z,.55,3.8,.55,0x9c855e);box(-25.7,3.7,1.6,.6,.48,7.4,0x947b54);
    } else if(id==='goldenrod'){
      land(0x9dbb8d);water(-24,3,12,42);rect(-17.3,3,2.2,42,0xc2af85,.25);
      for(const x of[-10.4,1.7,15.0])stonePath(x,4.0,3.2,39.6);for(const z of[-12.0,-.7,11.4,21.0])stonePath(4.0,z,46.0,3.3);
      // Northern elevated rail and its covered station are specific to the city.
      box(4.8,1.28,-19.9,46,.55,2.7,0xb6ac89);for(let i=0;i<40;i++)box(-17.8+i*1.15,1.6,-19.9,.14,.14,2.8,0x8a8068);for(const z of[-20.68,-19.1])box(4.5,1.75,z,47,.14,.14,0x89989a);for(const x of[-14,-4,6,16,26])box(x,.6,-19.9,.5,1.2,1.5,0x9a9277);
      house({name:'리니어 기차역',x:2.7,z:-17.2,w:9.3,d:4.4,h:3.2,color:0x79a99b,kind:'station'});mark('북쪽 철길','railway',12,-19.9,2.2);
      const radio=house({name:'라디오타워',x:-11.5,z:1.5,w:6.1,d:6.2,h:9.3,color:0x62949e,kind:'radio'});
      for(let y=3.8;y<9.5;y+=1.7)box(0,y,0,6.25,.19,6.35,0xa2b9a7,radio);cyl(0,13.6,0,.13,4.6,0x849b96,radio);for(const y of[12.3,13.2,14.1])box(0,y,0,2.8,.1,.1,0xb0bca7,radio);box(0,14.8,0,.1,.1,1.95,0xa8b4a0,radio);ball(0,16,0,.2,0xbd7f63,1,1,1,radio);mark('라디오타워','radio',-11.5,1.5,16.2);
      const mall=house({name:'금빛백화점',x:21.8,z:3.7,w:8.5,d:6.1,h:7.6,color:0xbca16f,kind:'department'});
      for(let y=3.2;y<7.6;y+=1.7)box(0,y,0,8.65,.14,6.25,0xd2c3a0,mall);box(0,8.05,3.2,3.6,.6,.22,0x849b90,mall);for(const x of[-1.3,-.65,0,.65,1.3])box(x,8.05,3.34,.32,.24,.025,0xebe5bf,mall);mark('금빛백화점','department',21.8,3.7,10.3);
      house({name:'금빛체육관',x:15.5,z:-9.0,w:6.4,d:4.9,h:3.2,color:0xc78d79,kind:'gym'});
      house({name:'포켓몬센터',x:-4.6,z:16.4,w:5.7,d:4.1,h:2.7,color:C.rose,kind:'center'});
      house({name:'게임코너',x:7.9,z:4.6,w:6.2,d:5,h:3.5,color:0x7e9d98,kind:'arcade'});
      house({name:'자전거가게',x:22.0,z:15.2,w:4.9,d:3.8,h:2.7,color:0x8d8fa3,kind:'bikes'});
      house({name:'지하통로 · 북쪽',x:-12,z:-9.0,w:4.4,d:3.4,h:2.3,color:0xa3a48a,kind:'passage'});
      house({name:'지하통로 · 남쪽',x:-12,z:16.0,w:4.4,d:3.4,h:2.3,color:0xa3a48a,kind:'passage'});
      house({name:'주택 · 북동',x:24,z:-8.2,w:4.6,d:3.9,h:3.5,color:0x889e92});
      house({name:'주택 · 중앙',x:7.9,z:-5.5,w:4.7,d:3.7,h:3.9,color:0xb69a79});
      house({name:'주택 · 남쪽',x:8,z:16.5,w:5.6,d:4.5,h:3.7,color:0xb69c85});
      flowerbed(-4.4,-8.4,3.6,1.2,0xe9c1b2);flowerbed(1.8,7.7,1,4);fence(20.1,19.1,6.8);
      for(const[x,z]of[[-6.2,-12],[-6.2,11.3],[2,-.8],[15,11.4],[26,-.8],[1.7,21]])streetlamp(x,z);
      for(const[x,z]of[[-17,-17],[-17,21],[28,-15],[28,-3],[28,11],[28,21]])tree(x,z,.8);mark('도시 격자길','streets',2,4,.6);
    } else if(id==='ecruteak'){
      land(0x9bab78);border({gaps:[['w',1,7],['e',1,7],['s',-3,3]]});forestRect(-25,-21,6,3,2.7,true);forestRect(-6,-21,13,3,2.7,true);
      // Both towers occupy distinct northern precincts with different silhouettes.
      rect(-16.5,-12.5,12,10,0xb6aa80,.2);rect(18.3,-14.0,11,13,0xb5a27b,.22);
      const burned=new THREE.Group();burned.position.set(-16.5,.2,-12.6);root.add(burned);box(0,.44,0,7.3,.8,6.4,0x9f9b80,burned);for(const x of[-2.5,2.5])for(const z of[-2.1,2.1]){box(x,2.7,z,.4,4.1,.4,0x70644f,burned);box(x+.08,4.8,z,.24,.5,.22,0x504b43,burned);}box(0,3.9,0,5.9,.28,4.9,0x8f8467,burned);roof(burned,5.9,4.8,4.1,.8,0x65747b);box(0,5.2,0,2.6,.45,2.8,0x827c65,burned);for(let i=0;i<4;i++){const m=box(-1.7+i*1.0,1.13,.2,2.4,.18,.27,0x74654e,burned);m.rotation.y=i*.7;}buildings.push({name:'불탄탑',kind:'ruined-tower',x:-16.5,z:-12.6,width:7.3,depth:6.4,height:6,point:[-16.5,6,-12.6]});mark('불탄탑','ruined-tower',-16.5,-12.6,6);
      pagoda('방울탑',18.2,-16.2,5,0xa47559);path(18.2,-5.9,3.6,11.4,0xd4b486);for(const z of[-9.2,-5.8]){for(const x of[15.9,20.5])box(x,2.4,z,.25,4.5,.27,0xa47558);box(18.2,4.4,z,5.6,.35,.5,0x8c7151);}
      stonePath(0,4.4,60,4);stonePath(0,12.7,3.8,22.7);stonePath(-12,12.4,3.6,19.0);stonePath(12,12.4,3.6,19);stonePath(0,20.1,28,3.5);stonePath(0,11.8,28,3.4);
      house({name:'무용장',x:2.0,z:-3.7,w:9,d:5.2,h:3.4,color:0xa3755a,kind:'theater',traditional:true});
      house({name:'인주체육관',x:-21,z:11.2,w:6.2,d:4.7,h:2.95,color:0xaa8659,kind:'gym',traditional:true});
      house({name:'포켓몬센터',x:18.8,z:18,w:5.6,d:4.2,h:2.6,color:C.rose,kind:'center'});
      house({name:'프렌들리숍',x:20,z:8.5,w:4.8,d:3.9,h:2.55,color:C.blue,kind:'shop'});
      house({name:'주택 · 서쪽',x:-6,z:8,w:4.8,d:3.7,color:0xb4875e,traditional:true});
      house({name:'주택 · 동쪽',x:6,z:8,w:4.8,d:3.7,color:0xb4825c,traditional:true});
      house({name:'주택 · 남서',x:-6,z:17.2,w:4.9,d:3.8,color:0xaf845d,traditional:true});
      house({name:'주택 · 남동',x:6,z:17.2,w:4.9,d:3.8,color:0xb48a60,traditional:true});
      water(22.7,-2.4,7,6);bridge(22.7,1.8,2.5,4.7);for(const[x,z]of[[-23,-7],[-9,-9],[-8,-14],[11,-11],[25,-10],[25,-17],[23,-20]])tree(x,z,.88,true,Math.abs(Math.floor(x+z)));fence(-22.5,-7.1,10.0);mark('가을의 참배길','autumn-path',18.2,-5.9,1.0);
    } else if(id==='olivine'){
      land();water(0,17,60,14);water(22,1,16,45);rect(-7,9.1,44,2,0xb9ad89,.31);rect(13.3,-5,2,28,0xb9ad89,.31);rect(0,14,60,3,0x8d9e8f,.24);
      for(let i=0;i<38;i++){const x=-29+i*1.55;box(x,.56,9.9,.85,.34,.5,0xccc3a0);}for(let i=0;i<16;i++)box(13.9,.55,-22+i*1.85,.5,.4,.85,0xccc3a0);
      stonePath(-9.5,-3.4,3.8,29);stonePath(-4.8,5.4,29.3,3.8);stonePath(-3.0,-7.4,31.8,3.6);stonePath(7.6,-2.4,3.5,22);path(-9.5,-21.7,3.8,4.7);
      house({name:'담청체육관',x:-3.0,z:-16.3,w:7.3,d:5.3,h:3.0,color:0x8aa698,kind:'gym'});
      house({name:'포켓몬센터',x:-18.0,z:-4.2,w:5.6,d:4.2,h:2.7,color:C.rose,kind:'center'});
      house({name:'프렌들리숍',x:.5,z:-12.9,w:5,d:3.9,h:2.65,color:C.blue,kind:'shop'});
      house({name:'항구 식당',x:-21.0,z:3.0,w:5.2,d:4.0,h:2.5,color:0xb99b70});
      house({name:'주택 · 북쪽',x:-21,z:-14.3,w:4.8,d:3.9,color:0x80a188});
      house({name:'주택 · 동쪽',x:5.6,z:-3,w:4.6,d:3.8,color:0x7aa68c});
      // The lighthouse stands on a raised promontory beside, rather than inside, town.
      rect(20.1,-3.5,11.7,11.7,C.grass,.3);cliff(20.1,-3.9,10.5,10.5,.65);pathHeight=.84;stonePath(16.4,-.8,5.7,2.8);pathHeight=.18;steps(13.7,2.1,2.5,4,.18);
      const tower=new THREE.Group();tower.position.set(21.0,.8,-4.3);root.add(tower);
      cyl(0,.3,0,3.45,.6,0xb6b194,tower);cyl(0,4.75,0,2.3,8.6,0xf0e6c5,tower,true);
      for(const y of[1.6,4.5,7.2])cyl(0,y,0,2.33,.25,0x7caaa7,tower,true);
      for(const y of[2.8,5.5])for(const theta of[0,Math.PI/2,Math.PI,Math.PI*1.5]){const frame=box(Math.sin(theta)*2.02,y,Math.cos(theta)*2.02,.7,1.1,.12,0x729b99,tower);frame.rotation.y=theta;}
      cyl(0,9.2,0,2.65,.4,0xa3b6a6,tower);cyl(0,10,0,1.74,1.3,0xb8d0bb,tower);cyl(0,10.8,0,2.23,.4,0x6b9fa2,tower,true);cyl(0,11.25,0,1.3,.6,0x709896,tower,true);ball(0,11.8,0,.35,0xc7cda7,1,.7,1,tower);box(0,1.1,2.15,1,1.4,.15,0x6c8f81,tower);
      buildings.push({name:'빛남의 등대',kind:'lighthouse',x:21,z:-4.3,width:6.9,depth:6.9,height:12.5,point:[21,13.5,-4.3]});mark('빛남의 등대','lighthouse',21,-4.3,13.5);
      bridge(-3.6,13.0,4.1,10);rect(-3.6,18.8,10,4.3,0xd3c09a,.77);house({name:'담청 항구 대합실',x:-3.6,z:18.7,w:5.1,d:3.3,h:2.25,color:0x6f9ead,kind:'harbor'});for(const[x,z]of[[-10,11.9],[-12.3,15.6],[-14.7,18.7],[3.7,21.6],[8.5,18.4],[12.6,14.5],[17.0,12.3]])rock(x,z,.55);mark('담청 항구','harbor',-3.6,18.7,4.8);
      border({south:false,east:false,gaps:[['n',-13,-6]]});flowerbed(-6,-12.4,1.2,4.0,0xf4dcab);flowerbed(-14.1,1.4,1.4,4.2);for(const[x,z]of[[-9.5,8],[7.6,6],[13.6,4.5]])streetlamp(x,z);
    } else if(id==='cianwood'){
      land(C.sand);water(15.7,0,28.6,48);poly([[-9,-24],[6,-24],[6,-15],[3,-15],[3,-3],[6,-3],[6,9],[3,9],[3,24],[-9,24]],C.sand,.27);rect(-16,0,12.5,48,0x96b489,.22);
      cliff(-27,0,6,48,5.8);cliff(-20.6,-14.5,6.8,19.0,4.8);cliff(-22.1,16.9,7.3,14.1,5.8);cliff(-16.2,-21.3,4.1,5.4,3.7);
      path(-6.2,1.3,3.6,45,0xdfc994);path(-12.0,4.0,11.5,3.4,0xdfc994);path(-11.6,-11.0,10.9,3.2,0xdfc994);
      house({name:'진청체육관',x:-14.8,z:0.2,w:7.2,d:5.6,h:3.1,color:0x9d8c66,kind:'gym'});
      house({name:'진청 약국',x:-2.1,z:1.0,w:5.0,d:4.0,h:2.75,color:0x7b96a3,kind:'pharmacy'});
      house({name:'포켓몬센터',x:-1.6,z:16.0,w:5.6,d:4.2,h:2.7,color:C.rose,kind:'center'});
      house({name:'주택 · 북쪽',x:-11,z:-15.2,w:4.6,d:3.9,h:2.55,color:0x7f9c9d});
      house({name:'주택 · 해변',x:-11,z:9.7,w:4.6,d:3.9,h:2.55,color:0x7b99a0});
      house({name:'주택 · 남쪽',x:-10.8,z:19.0,w:4.6,d:3.8,h:2.5,color:0x7d9c9d});
      // A northern meditation ledge and offshore boulders make a coast, not a harbor.
      cliff(-10.2,-22.4,8.6,3.3,1.2);ball(-10.5,2.3,-22.1,.66,0x909d87,1,.75,1);steps(-6.8,-18.7,2,4,.2);
      for(let i=0;i<13;i++){const x=11.1+Math.sin(i*.56)*3.5,z=-22+i*3.2;rock(x,z,.61+(i%3)*.11);}for(const[x,z]of[[20,-14],[24,3],[18,17],[6.2,3.3],[6.2,-11]])rock(x,z,.6);
      for(const z of[-13,-10,-7,7,10,13]){box(1,.55,z,.17,1.05,.16,0xb5a077);box(2.5,.55,z,.17,1.05,.16,0xb5a077);box(1.75,.85,z,1.7,.13,.13,0xa48c63);}sign(-4,-6.2);sign(-8.8,13.2);mark('해상 바위길','sea-rocks',13,-6,.9);mark('서쪽 해안 절벽','cliff',-24,4,6.2);
    } else if(id==='mahogany'){
      land(0x9bb682);cliff(-24.6,-13.9,10.8,20.2,3.8);cliff(22,-12.6,16,22.8,4.1);cliff(23,17.5,14,13,3.9);cliff(-26,16.5,8,15,3.7);
      // Only this study has forest rows on these two mountain shelves.
      treeBase=(x,z)=>x>=14&&x<=30&&z>=-24&&z<=-1.2?4.23:x>=16&&x<=30&&z>=11&&z<=24?4.03:.08;
      forestRect(-18,-22,7,3);forestRect(12,-22,3,3);forestRect(-20,17.3,7,2);forestRect(3,17.3,7,2);forestRect(-28,-1.3,3,3);
      path(-1.2,2.6,60,4.2);path(-1.2,-8,3.9,31.9);path(-7.5,10.3,17,3.7);path(-14.7,6.9,3.5,10.6);
      house({name:'기념품가게',x:3.1,z:-4.1,w:5.2,d:4.2,h:2.7,color:0x7e624c,kind:'souvenir',traditional:true});
      house({name:'황토체육관',x:-14.5,z:4.4,w:7.3,d:5.4,h:3.1,color:0xb79b6a,kind:'gym'});
      house({name:'포켓몬센터',x:6.1,z:6.7,w:5.6,d:4.2,h:2.7,color:C.rose,kind:'center'});
      house({name:'주택 · 북서',x:-12.2,z:-10.2,w:5,d:4.1,h:2.6,color:0xa37e55,traditional:true});
      house({name:'북쪽 관문',x:-1.2,z:-18.2,w:5.7,d:4.3,h:3,color:0x68a18d,kind:'gate'});
      // A small service stair at the shop hints at the hidden base without a quest.
      rect(8.8,-4.4,3.2,4.6,0xa59e80,.22);box(8.8,.26,-4.6,2.7,.12,4.0,0x5b6658);for(let i=0;i<6;i++)box(8.8,.38-i*.045,-2.8-i*.45,2.4,.09,.4,0xc1b694);fence(10.4,-6.6,4.3,'z',0xb19a73);mark('가게 옆 비밀기지 계단','hidden-stairs',8.8,-4.4,1.2);
      sign(13.8,1);sign(-3.5,-13);for(const[x,z]of[[-18,-3],[-7,15],[13,9],[16,12]])tree(x,z,.88);flowerbed(-19,8.6,3.4,1.0,0xf2d8a3);mark('분노의 호수로 향하는 북쪽 길','north-trail',-1.2,-22,1.2);
    } else if(id==='blackthorn'){
      land(0xa9b88b);pathHeight=.18;water(20,0,20,48);water(2.9,-14.5,26,14);water(0,20.8,60,6.4);
      poly([[-30,-24],[-14,-24],[-14,-7],[11,-7],[11,17],[-16,17],[-16,24],[-30,24]],0xb89b73,.26);
      rect(-4.6,4.3,37.7,22.7,0x8fb684,.32);rect(-7.5,13.9,33,6.4,0x9cb98a,.34);rect(17.2,3.4,12,8.0,0x97b68b,.33);
      cliff(-25,0,10,48,5.7);cliff(-16.8,-15.8,6.5,16.4,4.9);cliff(24.8,-16.7,10.4,14.6,5.5);cliff(18.1,-23,23.8,2,5.6);cliff(26.1,15.7,7.8,16.6,4.4);
      stonePath(-5.2,3.9,34.5,3.6);stonePath(-7.2,8.8,3.6,16.8);stonePath(-4.9,12.6,28,3.6);stonePath(8.8,7.5,3.5,14.0);bridge(-7.2,20.4,4.2,9.8);bridge(13.0,3.3,3.2,9.4,'x');
      house({name:'검은먹체육관',x:1,z:-13.8,w:7.1,d:5.3,h:3.3,color:0xa48b60,kind:'gym'});rect(1,-13.9,9.4,7.1,0x97b38a,.3); // Island footing is below the gym's .16 base but above the lake.
      bridge(1,-7.1,3.2,5.3);stonePath(1,-2.2,3.6,7);
      entrance('용의 굴',8.0,-22,3.7,3.4);rect(8,-19.8,5.6,3.3,0x91a77e,.33);cliff(4.5,-23.1,20.5,1.8,5.3);bridge(6,-17.6,2.2,3.8);
      house({name:'포켓몬센터',x:5,z:8.3,w:5.5,d:4.2,h:2.7,color:C.rose,kind:'center'});
      house({name:'프렌들리숍',x:-2.3,z:8.2,w:4.8,d:3.9,h:2.6,color:C.blue,kind:'shop'});
      house({name:'기술을 가르치는 집',x:-16.0,z:7.7,w:5,d:3.9,h:2.65,color:0xa69366,traditional:true});
      house({name:'주택 · 언덕',x:-15.6,z:-.4,w:4.7,d:3.8,h:2.55,color:0x9d8e65,traditional:true});
      house({name:'주택 · 강 건너',x:18.1,z:1.3,w:4.8,d:3.7,h:2.5,color:0x9f8f66,traditional:true});
      for(const[x,z]of[[-20,-8],[-19,14],[10,15],[13,-8],[23,7]])rock(x,z,.57);for(const[x,z]of[[-18,16],[-14,16],[-10,16],[6,16],[10,16]])tree(x,z,.69);sign(-10.5,14);mark('남쪽 협곡 다리','bridge',-7.2,20.4,1.4);mark('동쪽 푸른 물길','river',21,9,.8);
    }
    // Flatten static meshes into shared-geometry batches; labels remain data only.
    // The composition's plain roads now connect to real neighboring regions.
    if(id==='violet'){path(-21,7.7,18,3.4);path(-26,8.3,3.4,4.2);path(22,9,16,3.6);}
    if(id==='goldenrod'){path(1.7,-16,3.7,11);}
    if(id==='olivine'){path(-23,7.5,14,3.6);}
    if(id==='cianwood'){bridge(11,-6.2,3.7,33,'x');path(-4.6,-6.2,4.2,3.7);}
    if(id==='mahogany'){path(-1.2,-15.6,3.7,13);}
    if(id==='blackthorn'){
      // A low causeway follows the dragon lake's eastern rim to the ice passage.
      bridge(8,-12.3,3.6,18.5);path(8,-3.1,3.6,5);walkways.push({x:8,z:-19.8,halfWidth:3,halfDepth:2.3});
    }
    root.position.y=-.18;root.updateMatrixWorld(true);const buckets=new Map();
    root.traverse(m=>{if(!m.isMesh)return;const key=`${m.geometry.uuid}:${m.material.uuid}`;if(!buckets.has(key))buckets.set(key,{geo:m.geometry,mat:m.material,matrices:[]});buckets.get(key).matrices.push(m.matrixWorld.clone());});
    const batched=new THREE.Group();batched.name=`town-${id}`;
    for(const{geo,mat,matrices}of buckets.values()){const instances=new THREE.InstancedMesh(geo,mat,matrices.length);for(let i=0;i<matrices.length;i++)instances.setMatrixAt(i,matrices[i]);instances.instanceMatrix.needsUpdate=true;instances.castShadow=true;instances.receiveShadow=true;instances.computeBoundingSphere();instances.computeBoundingBox();batched.add(instances);}
    return {root:batched,buildings,landmarks,solids,water:waterZones,walkways,meta:TOWNS[id],instanceGroups:buckets.size,dispose(){for(const item of batched.children)item.dispose();for(const geo of ownedGeometry)geo.dispose();}};
  }
  return {build,dispose(){for(const g of geometries.values())g.dispose();for(const m of materials.values())m.dispose();geometries.clear();materials.clear();},get materialCount(){return materials.size;},get geometryCount(){return geometries.size;}};
}


// Rounded, pooled native scenery; all data and geometry belong to this preview.
function buildRoute29Art(THREE,scene){
 const root=new THREE.Group();root.name='route29-game-field';root.position.y=-.09;scene.add(root);
 const geometries=new Map(),materials=new Map(),batches=new Map(),owned=[];
 const matrix=new THREE.Matrix4(),position=new THREE.Vector3(),quaternion=new THREE.Quaternion(),size=new THREE.Vector3();
 const shapeGeo=(key)=>{
  if(!geometries.has(key)){
   const geo=key==='box'?new THREE.BoxGeometry(1,1,1):key==='ball'?new THREE.SphereGeometry(1,9,7):key==='trunk'?new THREE.CylinderGeometry(.78,1,1,7):key==='disc'?new THREE.CylinderGeometry(1,1,1,40):key==='rock'?new THREE.IcosahedronGeometry(1,0):key==='cone'?new THREE.ConeGeometry(1,1,5):new THREE.BufferGeometry();
   if(key==='leaf'){geo.setAttribute('position',new THREE.Float32BufferAttribute([-.2,0,0,0,1,0,.2,0,0],3));geo.computeVertexNormals();}
   geometries.set(key,geo);
  }return geometries.get(key);
 };
 const material=(color,transparent=false)=>{
  const key=`${color}/${transparent}`;
  if(!materials.has(key))materials.set(key,new THREE.MeshStandardMaterial({color,roughness:.94,side:THREE.DoubleSide,...(transparent?{transparent:true,opacity:.8,depthWrite:false}:{})}));return materials.get(key);
 };
 let sectionOffsetX=0;
 const part=(kind,color,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>{
  const key=`${kind}/${color}`,entry=batches.get(key)||{kind,color,transforms:[]};
  position.set(x+sectionOffsetX,y,z);size.set(sx,sy,sz);quaternion.setFromEuler(new THREE.Euler(rx,ry,rz));matrix.compose(position,quaternion,size);entry.transforms.push(matrix.clone());batches.set(key,entry);
 };
 const box=(x,y,z,w,h,d,c,ry=0,rz=0)=>part('box',c,x,y,z,w,h,d,0,ry,rz);
 const ball=(x,y,z,r,c,sx=1,sy=1,sz=1)=>part('ball',c,x,y,z,r*sx,r*sy,r*sz);
 const disc=(x,y,z,rx,rz,h,c)=>part('disc',c,x,y,z,rx,h,rz);
 const C={grass:0x8dbb7c,path:0xebd39a,wood:0x99774f,bark:0x92754f};
 box(0,-1.15,0,63.5,2.1,38,0xa7b39a);box(0,-2.14,0,63,.22,37.5,0x7e9c80);box(0,-.055,0,63.5,.15,38,C.grass);
 for(let i=0;i<28;i++)box(-30.3+i*2.25,-.95,19.03,1.7,.32,.04,i%2?0xbcc1a2:0x969e80);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(230,230),new THREE.ShadowMaterial({opacity:.12}));ground.rotation.x=-Math.PI/2;ground.position.y=-2.28;ground.receiveShadow=true;scene.add(ground);owned.push(ground);
 // A low hill crowns the north; its gentle green faces stay behind the habitats.
 disc(-16,-.25,-20.8,7.4,3.0,.6,0x7daa6c);
 disc(15,-.25,-20.8,5.2,3.0,.6,0x7fa86c);
 function ribbon(points,width,color,y){
  const curve=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(x,y,z)),false,'centripetal');
  const p=[],uv=[],indices=[],count=110;
  for(let i=0;i<=count;i++){
   const at=curve.getPoint(i/count),tan=curve.getTangent(i/count),nx=-tan.z*width/2,nz=tan.x*width/2;
   p.push(at.x+nx,y,at.z+nz,at.x-nx,y,at.z-nz);uv.push(0,i/count,1,i/count);
   if(i<count){const n=i*2;indices.push(n,n+2,n+1,n+1,n+2,n+3);}
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,material(color));mesh.receiveShadow=true;root.add(mesh);owned.push(mesh);return curve;
 }
 const road=[[-31.7,6],[-23,6],[-15,4],[-6,4],[3,6],[12,6],[21,4],[31.7,4]];
 ribbon(road,4.4,0xccbb88,.04);ribbon(road,3.9,C.path,.07);ribbon([[0,-16],[1,-14],[1,-8],[3,-4],[0,-3],[0,5]],3.3,C.path,.07);
 ribbon([[-3,4],[-3,0],[-2,-4],[-2,-8.7]],2.2,C.path,.075);
 ribbon([[11,6],[12.1,8],[12.5,11]],1.6,0xd9cc98,.076);
 // A small rest shelter, moved one step west to leave Route 46's arrival clear.
 sectionOffsetX=-1;
 box(-1.9,.2,-10.5,5,.35,4.3,0xa89d79);box(-1.9,.43,-8.7,4.8,.16,1,0xd7c9a3);
 for(const x of[-3.8,0])for(const z of[-12,-9.1])box(x,1.7,z,.2,2.7,.2,C.wood);
 box(-1.9,1.75,-12.1,4,.7,.15,0xb59565);
 box(-1.9,3.03,-10.5,5.3,.23,4.9,0x4f8f7b);
 for(const side of[-1,1]){box(-1.9+side*1.27,3.43,-10.5,2.85,.18,5.15,0x65a18c,0,-side*.28);}
 box(-1.9,3.82,-10.5,.22,.18,5.3,0x8ec2a0);
 for(let n=0;n<9;n++)box(-1.9,3.85,-12.8+n*.58,.3,.1,.07,0xb6d2af);
 box(-1.9,1.0,-11.1,3.1,.16,.55,0xc8ac7c);for(const x of[-3.1,-.7])box(x,.66,-11.1,.16,.64,.5,C.wood);
 box(-5.6,1.5,-8.7,1.9,1.2,.14,0xb39b70);box(-5.6,1.5,-8.59,1.56,.9,.05,0xf1e7bc);box(-5.6,.6,-8.7,.17,1.2,.18,0x8c7652);
 for(let i=0;i<3;i++)box(-5.65,1.76-i*.21,-8.55,1.05,.045,.01,0x7d8b65);
 box(-1.9,.45,-7.9,3.2,.14,.6,0xd0c7a0);
 sectionOffsetX=0;
 // Two separated habitats: the dark west grass and the open, warm meadow.
 disc(-12.5,.055,-.8,6.5,4.1,.05,0x7eae68);disc(6.6,.055,-4.1,6.9,4.2,.05,0x92bd75);disc(20,.055,-6,5.6,4.8,.05,0x87b77b);
 function grassPatch(cx,cz,rx,rz,count,color){
  for(let i=0;i<count;i++){
   const angle=i*2.399963,d=Math.sqrt((i+.5)/count),x=cx+Math.cos(angle)*rx*d,z=cz+Math.sin(angle)*rz*d;
   for(let j=0;j<3;j++)part('leaf',j===1?0x95c777:color,x,.09,z,.8,.38+(i%5)*.055,.8,0,angle+j*1.17,0);
  }
 }
 grassPatch(-12.5,-.8,6.5,3.6,165,0x5d9a5b);grassPatch(6.6,-4.1,6.3,3.8,95,0x78a65d);grassPatch(20,-6,4.8,4.0,70,0x68a465);grassPatch(12.5,12.2,2,2.1,30,0x679a60);
 // Flowers remain low enough to see the actual Pokémon models.
 for(let i=0;i<38;i++){
  const a=i*2.399,d=Math.sqrt((i+.5)/38),x=20+Math.cos(a)*4.3*d,z=-6+Math.sin(a)*3.8*d;
  part('trunk',0x6a9758,x,.27,z,.025,.39,.025);
  ball(x,.48,z,.14,[0xf7e0a6,0xe4b5a8,0xf7efcb][i%3],1,.55,1);
 }
 // Pond bank is a collision boundary, with the walkable observation edge to its west.
 disc(POND.x,.065,POND.z,POND.rx+.65,POND.rz+.55,.08,0xb9ba8d);disc(POND.x,.12,POND.z,POND.rx,POND.rz,.06,0x57a8af);disc(POND.x+.4,.155,POND.z+.3,POND.rx*.88,POND.rz*.85,.035,0x65bcc0);
 const waterLines=[];
 for(let i=0;i<17;i++){
  const a=i*2.4,d=Math.sqrt((i+.5)/17),x=POND.x+Math.cos(a)*POND.rx*.82*d,z=POND.z+Math.sin(a)*POND.rz*.8*d;
  const g=new THREE.Mesh(new THREE.BoxGeometry(.35+(i%4)*.2,.016,.04),material(i%2?0xa4d9c8:0x86ceca));g.position.set(x,.18,z);root.add(g);waterLines.push(g);owned.push(g);
 }
 for(let i=0;i<25;i++){
  const a=-1.5+i*.17,x=POND.x+Math.cos(a)*(POND.rx+.3),z=POND.z+Math.sin(a)*(POND.rz+.25);
  if(x<15.6)continue;for(let j=0;j<2;j++)part('trunk',0x708b50,x+j*.12,.43,z,.035,.75,.035);
  if(i%2===0)part('trunk',0xb39d62,x,.85,z,.065,.36,.065);
 }
 for(const[x,z]of[[20,10],[22,9.2],[23.5,12]])disc(x,.193,z,.3,.26,.016,0x8cb46b);
 // A fallen branch and leaf litter hint at the owl's shaded home.
 part('trunk',0xa1895e,-18.4,.34,-5.1,.39,3.7,.39,0,0,Math.PI/2);disc(-20.2,.07,-5.7,1.6,1.1,.035,0x9aa56b);
 for(let i=0;i<14;i++)ball(-21.5+(i*1.37)%6,.12,-7+(i*1.71)%3,.13,i%2?0xd5bf7b:0xa7aa67,1,.2,.55);
 // Three small stone observation circles are landmarks, not mission gates.
 for(const[x,z]of[[-5.3,-5.4],[13.1,8.2],[-21.3,3.6]]){
  disc(x,.11,z,.63,.63,.06,0xb7bd91);disc(x,.145,z,.45,.45,.025,0xd2d5ad);
 }
 function tree(t,i){
  const{x,z,scale:s}=t,c=[0x4c8056,0x60935c,0x568c56,0x719d60][i%4];
  part('trunk',C.bark,x,1.0*s,z,.26*s,2*s,.29*s);
  ball(x,2.7*s,z,1.23*s,c,1.05,1.25,.96);ball(x-.53*s,2.18*s,z+.2*s,.89*s,0x60915a);ball(x+.55*s,2.37*s,z,.88*s,0x719b61);ball(x,3.72*s,z,.72*s,c,.95,1.06,.93);
 }
 TREES.forEach(tree);
 ROCKS.forEach((r,i)=>{part('rock',i%2?0xa4ac94:0xb0ae8f,r.x,.46*r.r,r.z,r.r,.8*r.r,.9*r.r,0,i*.7,0);part('rock',0xc9c5a3,r.x-.15,.76*r.r,r.z-.06,r.r*.55,.38*r.r,r.r*.5,0,i,0);});
 // Fence gaps and roadside arrows communicate travel, without teleports or boarding.
 for(const [x,z,angle]of[[-26.8,8.4,-.1],[26.8,6.4,.1]]){
  box(x,.95,z,.15,1.9,.17,C.wood);box(x,1.67,z,2.4,.55,.18,0xc7aa75,angle);
  for(const s of[-1,1]){box(x+s*1.8,.44,z+.1,.13,.88,.15,0xd4c197);box(x+s*2.5,.72,z+.1,1.5,.12,.11,0xddcda6);}
 }
 // Flush geometry/material pools into static instances to keep mobile draw calls bounded.
 for(const entry of batches.values()){
  const mesh=new THREE.InstancedMesh(shapeGeo(entry.kind),material(entry.color),entry.transforms.length);
  entry.transforms.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.castShadow=entry.kind!=='leaf'&&entry.kind!=='disc';mesh.receiveShadow=true;root.add(mesh);
 }
 const labels=[{text:'무궁시티 방면',x:-26.5,y:2.35,z:8.4},{text:'연두마을 방면',x:26.5,y:2.35,z:6.4},{text:'숲길 쉼터',x:-1.9,y:4.3,z:-10.5},{text:'꼬리선 풀숲',x:-12.5,y:.8,z:2.4,kind:'habitat'},{text:'메리프 초원',x:6,y:.65,z:-.8,kind:'habitat'},{text:'작은 연못',x:21,y:.6,z:15.6,kind:'habitat'}];
 return {root,labels,waterLines,stats:{trees:TREES.length,instancedBatches:batches.size,habitats:5},dispose(){scene.remove(root);for(const child of root.children)child.dispose?.();for(const g of geometries.values())g.dispose();for(const m of materials.values())m.dispose();for(const o of owned){o.geometry?.dispose();if(o.material?.type==='ShadowMaterial')o.material.dispose();o.removeFromParent();}}};
}

// Native field scenery shares the same road/obstacle data as walking and roaming.
function buildRouteArt(host,id) {
  const layout=getJourneyLayout(id),config=ROUTE_DATA[id],theme=layout.theme;
  const root=new THREE.Group();root.name=`journey-field-${id}`;host.level.add(root);
  const geometries=new Map(),materials=new Map(),batches=new Map();
  const matrix=new THREE.Matrix4(),q=new THREE.Quaternion(),p=new THREE.Vector3(),scale=new THREE.Vector3();
  const geometry=(kind)=>{
    if(!geometries.has(kind))geometries.set(kind,kind==='ball'?new THREE.SphereGeometry(1,8,6):kind==='cylinder'?new THREE.CylinderGeometry(1,1,1,9):kind==='rock'?new THREE.IcosahedronGeometry(1,0):new THREE.BoxGeometry(1,1,1));
    return geometries.get(kind);
  };
  const material=color=>{if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.94}));return materials.get(color);};
  const part=(kind,color,x,y,z,sx,sy,sz,ry=0)=>{
    const key=`${kind}:${color}`,entry=batches.get(key)||{kind,color,transforms:[]};p.set(x,y,z);scale.set(sx,sy,sz);q.setFromEuler(new THREE.Euler(0,ry,0));matrix.compose(p,q,scale);entry.transforms.push(matrix.clone());batches.set(key,entry);
  };
  const box=(x,y,z,w,h,d,c,ry=0)=>part('box',c,x,y,z,w,h,d,ry);
  const ball=(x,y,z,r,c,sx=1,sy=1,sz=1)=>part('ball',c,x,y,z,r*sx,r*sy,r*sz);
  const disc=(x,y,z,r,h,c)=>part('cylinder',c,x,y,z,r,h,r);
  const underground=['cave','mountain-cave','ice'].includes(theme),sea=['sea','shore'].includes(theme),autumn=theme==='autumn';
  const C={ground:underground?theme==='ice'?0xa5bec0:0x777b70:theme==='rain'?0x82a785:autumn?0x9aab77:theme==='ruins'?0xb2b18b:0x88b37b,path:underground?theme==='ice'?0xd2e5d9:0xaaa78d:0xe5cc95,tree:autumn?0xbd8d51:theme==='rain'?0x527e66:0x65945f};
  box(0,-1.1,0,58,2.0,42,underground?0x696e67:0x9cac8b);box(0,-.09,0,58,.12,42,C.ground);
  for(const w of layout.water){const width=w.halfWidth*2,depth=w.halfDepth*2;box(w.x,-.05,w.z,width,.08,depth,theme==='ice'?0x7faeb5:0x57a9b6);for(let i=0;i<Math.floor(width*depth/15);i++){const x=w.x-width/2+.6+(i*3.718)%(width-1.2),z=w.z-depth/2+.5+(i*2.973)%(depth-1);box(x,-.003,z,.45+(i%3)*.16,.016,.045,i%3?0x82c9ca:0xb6ddd3);}}
  function road(path){
    const color=sea?0xc5ac81:C.path;
    for(let i=1;i<path.points.length;i++){
      const a=path.points[i-1],b=path.points[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),angle=-Math.atan2(dz,dx),x=(a[0]+b[0])/2,z=(a[1]+b[1])/2;
      box(x,-.03,z,length+.1,.05,path.width+.45,0xb4ae85,angle);box(x,-.0175,z,length+.1,.035,path.width,color,angle);
      const waterCrossing=sea||layout.water.some(w=>Math.abs(x-w.x)<w.halfWidth+length/2&&Math.abs(z-w.z)<w.halfDepth+path.width/2);
      if(waterCrossing){
        for(let along=.22;along<length;along+=.62){const t=along/length;box(a[0]+dx*t,.003,a[1]+dz*t,.045,.005,path.width-.05,0xa68d68,angle);}
        for(const side of[-1,1]){const nx=-dz/(length||1)*path.width/2*side,nz=dx/(length||1)*path.width/2*side;for(let along=1;along<length;along+=3){const t=along/length;box(a[0]+dx*t+nx,.45,a[1]+dz*t+nz,.13,.9,.13,0xbfa77d);}}
      }
    }
    for(const [x,z]of path.points)disc(x,-.0175,z,path.width/2,.035,color);
  }
  layout.paths.forEach(road);
  for(const t of layout.trees){const{x,z,scale:s,tint}=t;part('cylinder',0x907550,x,.85*s,z,.22*s,1.7*s,.22*s);const c=autumn?[0xc79d5e,0xb77c48,0xd9a65f,0xa78355][tint]:[C.tree,0x76a166,0x5d8959,0x6f9963][tint];ball(x,2.8*s,z,1.2*s,c,1.04,1.2,.97);ball(x-.5*s,2.2*s,z+.2*s,.87*s,c);ball(x+.55*s,2.35*s,z,.88*s,c);ball(x,3.7*s,z,.67*s,c,.95,1.08,.93);}
  for(const s of layout.solids){
    if(['rock-wall','cliff'].includes(s.id)){
      const h=s.id==='cliff'?2.4:3.3;box(s.x,h/2-.05,s.z,s.halfWidth*2,h,s.halfDepth*2,theme==='ice'?0x88a8b1:underground?0x777c74:0xb49b74);box(s.x,h,s.z,s.halfWidth*2+.04,.13,s.halfDepth*2+.04,theme==='ice'?0xc7dcd8:underground?0x919789:0xc9b58d);
      for(let x=s.x-s.halfWidth+.6;x<s.x+s.halfWidth;x+=1.4)box(x,h*.47,s.z+s.halfDepth+.04,.12,h*.83,.1,theme==='ice'?0x7298a7:0x958469);
    }
    if(s.id==='ancient-pillar'){box(s.x,1.5,s.z,1.7,3,1.7,0xa2a387);box(s.x,3.05,s.z,2.1,.22,2.1,0xbfc1a4);for(let i=0;i<3;i++)box(s.x,1.0+i*.55,s.z+.87,.8,.1,.03,0x788673);}
  }
  for(const h of layout.buildings){box(h.x,1.5,h.z,h.width,3,h.depth,0xe5d9b5);box(h.x,3.15,h.z,h.width+.5,.35,h.depth+.6,theme==='ranch'?0xb78665:0x669a86);box(h.x,1,h.z+h.depth/2+.06,1.1,1.9,.12,0x6c8771);for(const side of[-1,1])box(h.x+side*h.width*.28,1.8,h.z+h.depth/2+.08,1,1,.1,0x85a99d);}
  for(const g of layout.grass){
    if(underground)continue;
    for(let i=0;i<70;i++){const angle=i*2.399963,r=Math.sqrt((i+.5)/70),x=g.x+Math.cos(angle)*g.halfWidth*r,z=g.z+Math.sin(angle)*g.halfDepth*r;for(let j=0;j<2;j++)box(x,.12,z,.05,.3+(i%3)*.06,.42,theme==='rain'?0x589964:0x709f59,angle+j*Math.PI/2);}
  }
  if(theme==='park'||theme==='garden'){
    for(const [cx,cz]of[[-16,-10],[16,10],[10,-13]])for(let i=0;i<30;i++){const a=i*2.399,d=Math.sqrt((i+.5)/30),x=cx+Math.cos(a)*3.0*d,z=cz+Math.sin(a)*2.0*d;ball(x,.26,z,.12,[0xedd2a0,0xebc1b3,0xe7e9bd][i%3],1,.6,1);}
    if(theme==='park'){disc(0,-.005,-6,4.0,.035,0xb9b99a);disc(0,.028,-6,2.8,.04,0xd9d7b9);box(0,.3,-6,1.5,.58,1.5,0xb7b69a);}
  }
  if(theme==='ranch')for(const x of[10,12,14,16,18,20]){box(x,.5,-2,.12,1,.14,0xc5b287);box(x,.7,-2,2,.12,.1,0xd7c69b);}
  if(underground)for(const[x,z]of[[-24,0],[24,0],[-3,-14],[9,13]]){box(x,.7,z,.12,1.4,.12,0x9b9776);ball(x,1.5,z,.21,theme==='ice'?0xc1e9ea:0xe2cb8d,1,1.3,1);}
  if(theme==='rain')for(let i=0;i<36;i++){const x=-25+(i*3.37)%50,z=-18+(i*4.113)%36;box(x,.12,z,.03,.3,.03,0xa5c7bd);}
  for(const entry of batches.values()){const m=new THREE.InstancedMesh(geometry(entry.kind),material(entry.color),entry.transforms.length);entry.transforms.forEach((mat,i)=>m.setMatrixAt(i,mat));m.instanceMatrix.needsUpdate=true;m.castShadow=entry.kind!=='cylinder'||entry.color!==C.path;m.receiveShadow=true;root.add(m);}
  return {root,solids:layout.solids,layout,tick(){},dispose(){root.removeFromParent();for(const child of root.children)child.dispose?.();for(const g of geometries.values())g.dispose();for(const m of materials.values())m.dispose();root.clear();}};
}

export function buildJourneyWorld(host,id) {
  const layout=getJourneyLayout(id);if(!layout)return null;
  let world;
  if(TOWN_LAYOUTS[id]){
    const library=createTownLibrary(THREE);world=library.build(id);host.level.add(world.root);const release=world.dispose;
    world.dispose=()=>{world.root.removeFromParent();release();library.dispose();world.root.clear();};world.tick=()=>{};
  }else if(id==='route29'){
    world=buildRoute29Art(THREE,host.level);world.solids=layout.solids;world.layout=layout;
    world.tick=(dt,time)=>{for(let i=0;i<world.waterLines.length;i++)world.waterLines[i].position.x+=Math.sin(time*.5+i)*dt*.025;};
  }else world=buildRouteArt(host,id);
  // Low directional boards keep route exits distinct from blue town-return portals.
  for(const exit of getJourneyExits(id)){
    const dx=exit.direction==='north'||exit.direction==='south'?2.5:0,dz=exit.direction==='east'||exit.direction==='west'?-2.5:0;
    host.sign?.(exit.x+dx,exit.z+dz,exit.title);
  }
  return {...world,layout};
}
