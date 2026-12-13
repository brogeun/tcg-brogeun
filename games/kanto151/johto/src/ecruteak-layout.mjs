import {applyHabitatDistribution} from './habitat-distribution.mjs';
// Native Area 05. Pure geography, collision and habitats; no campaign/save imports.
export const bounds=Object.freeze({minX:-75,maxX:75,minZ:-60,maxZ:60});
export const spawn=Object.freeze({x:-30,z:51});
export const pond=Object.freeze({x:15,z:30,rx:8.7,rz:5.4});
export const towers=[
 {id:'burned',name:'불탄탑',x:-42,z:-34,w:13,d:11,h:8,door:{x:-42,z:-26.4}},
 {id:'bell',name:'방울탑',x:40,z:-38,w:12,d:10,h:24,door:{x:40,z:-30.4}},
];
export const buildings=[
 {id:'center',name:'인주 포켓몬센터',kind:'center',x:-38,z:34,w:8,d:6.2,h:3.5,roof:0x9f766a},
 {id:'hall',name:'인주 전통회관',kind:'hall',x:-22,z:26,w:9,d:6.4,h:3.7,roof:0x7e8477},
 {id:'house1',name:'참배길 안내인의 집',kind:'house',x:-9,z:32,w:6.4,d:5.2,h:3,roof:0x9a8466},
 {id:'house2',name:'단풍빛 작은 집',kind:'house',x:-34,z:19,w:6.2,d:5.2,h:3,roof:0x8f7b70},
];
export const paths=[
 {id:'south',width:4,points:[[-30,58],[-30,48],[-28,39],[-21,35],[-11,29],[-3,21],[-1,13]]},
 {id:'town',width:3,points:[[-42,39],[-34,40],[-28,39],[-21,35],[-9,37],[-4,34],[-3,21]]},
 {id:'hall',width:2.4,points:[[-21,35],[-22,30.3]]},
 {id:'house2',width:2.2,points:[[-28,39],[-34,29],[-34,23]]},
 {id:'west',width:3.5,points:[[-73,3],[-59,6],[-44,10],[-29,13],[-12,15],[-1,13]]},
 {id:'east',width:3.5,points:[[-1,13],[15,11],[32,7],[49,3],[63,0],[73,-2]]},
 {id:'violet',width:3.3,points:[[64,57],[60,47],[53,35],[44,24],[32,7]]},
 {id:'burned',width:3.3,points:[[-29,13],[-34,2],[-39,-10],[-42,-20],[-42,-26.4]]},
 {id:'bell',width:3.6,points:[[15,11],[23,1],[31,-9],[37,-20],[40,-30.4]]},
 {id:'maple',width:2.2,points:[[-1,13],[-5,3],[-3,-10],[7,-21],[20,-25],[31,-21],[37,-20]]},
 {id:'grove',width:2.1,points:[[-39,-10],[-26,-13],[-14,-12],[-3,-10]]},
 {id:'pond',width:2.2,points:[[-3,21],[3,29],[6,37],[17,39],[27,34],[31,25],[28,18],[15,11]]},
];
export const exits=[
 {id:'goldenrod',to:4,title:'④ 금빛·자연공원',x:-30,z:57,direction:'남쪽 참배길'},
 {id:'violet',to:2,title:'② 도라지 유적지대 · 지름길',x:64,z:55,direction:'남동쪽'},
 {id:'olivine',to:6,title:'⑥ 담청 바다·섬',x:-73,z:3,direction:'서쪽 목장길'},
 {id:'mahogany',to:7,title:'⑦ 황토·분노의 호수',x:73,z:-2,direction:'동쪽 산기슭'},
];
export const landmarks=[
 {id:'burned',name:'불탄탑 · 문 앞 E',kind:'tower',x:-42,z:-34,labelY:10},
 {id:'bell',name:'방울탑 · 문 앞 E',kind:'tower',x:40,z:-38,labelY:23},
 {id:'town',name:'작은 인주 거점',kind:'town',x:-23,z:35,labelY:4},
 {id:'maple',name:'단풍 참배숲',kind:'habitat',x:13,z:-3,labelY:3},
 {id:'pond',name:'단풍 물거울',kind:'water',x:15,z:30,labelY:2},
 {id:'grove',name:'고요한 두 탑 사이',kind:'habitat',x:-18,z:-16,labelY:3},
];
export const wildlife=[
 {key:'hoothoot1',speciesId:163,x:-27,z:-18,radius:3.1,name:'부우부',place:'두 탑 사이 나무그늘',period:'night'},
 {key:'hoothoot2',speciesId:163,x:-9,z:-32,radius:3.2,name:'부우부',place:'두 탑 사이 나무그늘',period:'night'},
 {key:'natu1',speciesId:177,x:29,z:-18,radius:3,name:'네이티',place:'방울탑 참배길',period:'day'},
 {key:'natu2',speciesId:177,x:30,z:-29,radius:3,name:'네이티',place:'방울탑 참배길',period:'day'},
 {key:'murkrow1',speciesId:198,x:-53,z:-14,radius:3,name:'니로우',place:'불탄탑 바깥 마른 숲',period:'night'},
 {key:'murkrow2',speciesId:198,x:-48,z:-24,radius:2.6,name:'니로우',place:'불탄탑 바깥 마른 숲',period:'night'},
 {key:'misdreavus1',speciesId:200,x:-35,z:-23,radius:2.7,name:'무우마',place:'불탄탑의 남은 그늘',period:'night'},
 {key:'misdreavus2',speciesId:200,x:-23,z:-32,radius:2.9,name:'무우마',place:'불탄탑의 남은 그늘',period:'night'},
 {key:'stantler1',speciesId:234,x:13,z:-1,radius:4,name:'노라키',place:'너른 단풍 빈터',period:'both'},
 {key:'stantler2',speciesId:234,x:29,z:14,radius:3.8,name:'노라키',place:'너른 단풍 빈터',period:'both'},
];
const segmentDistance=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);};
export function pathDistance(x,z){let d=Infinity;for(const p of paths)for(let i=1;i<p.points.length;i++)d=Math.min(d,segmentDistance(x,z,p.points[i-1],p.points[i])-p.width/2);return d;}
export function waterAt(x,z,r=0){return ((x-pond.x)/(pond.rx+r))**2+((z-pond.z)/(pond.rz+r))**2<1;}
export function heightAt(x,z){let h=.25+.26*Math.sin(x*.057)*Math.cos(z*.069)+1.1*Math.exp(-(((x-38)/22)**2)-((z+34)/23)**2)+.6*Math.exp(-(((x+40)/23)**2)-((z+30)/19)**2);h*=.4+.6*Math.max(0,Math.min(1,pathDistance(x,z)/4));const d=((x-pond.x)/pond.rx)**2+((z-pond.z)/pond.rz)**2;if(d<1.3)h=h*Math.max(0,Math.min(1,(d-.75)/.55))-.45*Math.max(0,Math.min(1,(1.15-d)/.35));for(const b of [...buildings,...towers]){const q=Math.hypot((x-b.x)/(b.w*.9),(z-b.z)/(b.d*.9));h*=.2+.8*Math.max(0,Math.min(1,q-1));}return h;}
let seed=5051810;const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
export const trees=[];for(let i=0;i<1850;i++){const x=-74+rand()*148,z=-59+rand()*118,edge=Math.min(74-Math.abs(x),59-Math.abs(z)),town=x>-48&&x<1&&z>15&&z<45,density=edge<7?.8:town?.01:(x>-4&&x<37&&z>-16&&z<21)?.15:.34;if(rand()>density||waterAt(x,z,2)||pathDistance(x,z)<2.2||[...buildings,...towers].some(b=>Math.abs(x-b.x)<b.w/2+3.2&&Math.abs(z-b.z)<b.d/2+3.2)||wildlife.some(w=>Math.hypot(w.x-x,w.z-z)<3.5)||trees.some(t=>Math.hypot(t.x-x,t.z-z)<2.8))continue;trees.push({x,z,scale:.95+rand()*.5,tint:Math.floor(rand()*6),angle:rand()*6.28});}
export const rocks=[];for(let i=0;i<70;i++){const a=rand()*6.28,x=i<40?pond.x+Math.cos(a)*(pond.rx+.8):-70+rand()*140,z=i<40?pond.z+Math.sin(a)*(pond.rz+.6):-55+rand()*8;if(pathDistance(x,z)<1.6||wildlife.some(w=>Math.hypot(w.x-x,w.z-z)<2.3)||[...buildings,...towers].some(b=>Math.abs(x-b.x)<b.w&&Math.abs(z-b.z)<b.d))continue;rocks.push({x,z,scale:.45+rand()*.9,angle:rand()*6.28});}
// Young maples on the two trail shoulders keep the follower in view on the
// last approach. Apply after sampling so the rest of the forest is identical.
for(const tree of trees){
 if(Math.hypot(tree.x+9,tree.z-1)<1.8||Math.hypot(tree.x-20,tree.z-53)<3)
  tree.scale=Math.min(tree.scale,.49);
}
export const solids=[...[...buildings,...towers].map(b=>({id:b.id,x:b.x,z:b.z,halfWidth:b.w/2+.2,halfDepth:b.d/2+.2})),...trees.map((t,i)=>({id:`tree-${i}`,x:t.x,z:t.z,radius:.38*t.scale})),...rocks.filter(r=>!waterAt(r.x,r.z)).map((r,i)=>({id:`rock-${i}`,x:r.x,z:r.z,radius:.58*r.scale}))];
export function isAreaWalkable(x,z,r=.5){if(!Number.isFinite(x)||!Number.isFinite(z)||x<bounds.minX+r||x>bounds.maxX-r||z<bounds.minZ+r||z>bounds.maxZ-r||waterAt(x,z,r))return false;return solids.every(s=>s.halfWidth!=null?(Math.abs(x-s.x)>=s.halfWidth+r||Math.abs(z-s.z)>=s.halfDepth+r):Math.hypot(x-s.x,z-s.z)>=s.radius+r);}
export function safeAreaPosition(x=spawn.x,z=spawn.z){if(typeof x==='object'){z=x.z;x=x.x;}if(!Number.isFinite(x)||!Number.isFinite(z))return{...spawn};if(isAreaWalkable(x,z))return{x,z};for(let r=.5;r<180;r+=.5)for(let k=0;k<32;k++){const a=k*Math.PI/16,nx=x+Math.cos(a)*r,nz=z+Math.sin(a)*r;if(isAreaWalkable(nx,nz))return{x:nx,z:nz};}return{...spawn};}
export function moveInArea(from,to){const dx=to.x-from.x,dz=to.z-from.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.32));let p={x:from.x,z:from.z};for(let i=0;i<n;i++){const q={x:p.x+dx/n,z:p.z+dz/n};if(isAreaWalkable(q.x,q.z))p=q;else if(isAreaWalkable(q.x,p.z))p={x:q.x,z:p.z};else if(isAreaWalkable(p.x,q.z))p={x:p.x,z:q.z};}return p;}
export const previewStops=[
 {id:'town',name:'작은 인주 거점',description:'전통회관과 회복소, 작은 집을 남쪽 길목에 모았습니다. 정비를 마치면 마을 바깥 단풍숲과 두 탑을 향합니다.',x:-25,z:31,walkX:-27,walkZ:36,zoom:2},
 {id:'burned',name:'불탄탑·남겨진 자리',description:'그을린 목재와 무너진 지붕이 남은 탑. 문 앞에서 E를 눌러 재와 끊긴 마루, 아래층의 흔적을 직접 둘러봅니다.',x:-42,z:-31,walkX:-42,walkZ:-26.4,zoom:2},
 {id:'bell',name:'방울탑·단풍 참배길',description:'단풍 너머 높이 선 목조 탑. 문으로 들어가 회랑과 계단을 지나 상층 하늘빛과 방울을 만납니다.',x:40,z:-34,walkX:40,walkZ:-30.4,zoom:2},
 {id:'maple',name:'너른 단풍 빈터',description:'빽빽한 건물 대신 단풍숲과 넓은 빈터를 남겼습니다. 노라키와 꼬지모를 찾아 길 밖으로 천천히 걸어보세요.',x:14,z:2,walkX:12,walkZ:1,zoom:1.8},
 {id:'pond',name:'단풍 물거울',description:'가을빛 나무가 비치는 낮은 연못. 돌길과 물가를 돌아가며 마을 밖 풍경을 감상합니다.',x:15,z:30,walkX:4.7,walkZ:29,zoom:2},
 {id:'grove',name:'고요한 두 탑 사이',description:'마른 숲과 따뜻한 단풍 참배길 사이의 그늘. 밤에는 부우부·니로우·무우마의 움직임이 살아납니다.',x:-23,z:-20,walkX:-27,walkZ:-18,zoom:1.9},
];
export const layout={bounds,spawn,pond,towers,buildings,paths,exits,landmarks,wildlife,trees,rocks,solids,previewStops,heightAt};

for(const w of wildlife){w.habitat=Object.freeze({minX:w.x-w.radius,maxX:w.x+w.radius,minZ:w.z-w.radius,maxZ:w.z+w.radius});if(w.speciesId===200)w.medium='air';}
export const storySites=Object.freeze({ash:Object.freeze([-42,-23]),thunder:Object.freeze([-27,-18]),fire:Object.freeze([12,1]),purify:Object.freeze([4.7,29]),beacon:Object.freeze([30,-20]),tower:Object.freeze([40,-25])});
layout.storySites=storySites;
export const ECRUTEAK_LAYOUT=layout;
export const isEcruteakWalkable=isAreaWalkable;
export const moveInEcruteak=moveInArea;
export const safeEcruteakPosition=safeAreaPosition;

// Apply pools after deterministic scenery generation; authored geometry stays exact.
applyHabitatDistribution('ecruteak',wildlife);
