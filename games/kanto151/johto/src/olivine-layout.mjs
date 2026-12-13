import {applyHabitatDistribution} from './habitat-distribution.mjs';
// Native Area 06. Pure coastal geography and safe habitats; no save or campaign imports.
export const bounds=Object.freeze({minX:-75,maxX:75,minZ:-60,maxZ:60});
export const spawn=Object.freeze({x:57,z:51});
export const whirlpool=Object.freeze({x:9,z:7,rx:10,rz:8});
export const islands=Object.freeze([
 {id:'whirl-main',x:-12,z:-14,rx:13,rz:11,h:2.2},
 {id:'whirl-west',x:-27,z:2,rx:7,rz:6,h:1.5},
 {id:'whirl-east',x:8,z:-18,rx:6,rz:7,h:1.7},
 {id:'whirl-north',x:-12,z:-37,rx:7,rz:6,h:1.9},
]);
export const lighthouse=Object.freeze({x:56,z:-38,w:7,d:7,h:22});
export const buildings=Object.freeze([
 {id:'center',kind:'center',name:'담청 회복소',x:65,z:9,w:8,d:6,h:3.4,roof:0xc77f68},
 {id:'shop',kind:'shop',name:'담청 작은 상점',x:65,z:-4,w:8,d:6,h:3.5,roof:0x709d9f},
 {id:'harborhouse',kind:'house',name:'뱃사람의 집',x:49,z:-5,w:6.5,d:5.5,h:3,roof:0x7b919a},
 {id:'cianwoodgym',kind:'gym',name:'진청 체육관',x:-64,z:10,w:11,d:8,h:4.8,roof:0x918979},
 {id:'cianwoodcenter',kind:'center',name:'진청 작은 회복소',x:-63,z:29,w:7,d:5.5,h:3.2,roof:0xc9826b},
 {id:'cianwoodhouse',kind:'house',name:'진청 약방',x:-65,z:43,w:6.8,d:5.4,h:3,roof:0x788da0},
]);
export const paths=Object.freeze([
 {id:'town',width:4,points:[[57,58],[57,45],[54,31],[55,18],[56,5],[56,-11],[54,-24],[56,-31]]},
 {id:'center',width:2.4,points:[[55,18],[65,18],[65,13]]},
 {id:'shop',width:2.4,points:[[56,5],[65,4],[65,0]]},
 {id:'house',width:2.4,points:[[56,5],[49,4],[49,-1]]},
 {id:'inland',width:4,points:[[56,-11],[66,-16],[73,-20]]},
 {id:'north',width:3.2,points:[[56,-31],[63,-44],[66,-50]]},
 {id:'cianwood',width:3.3,points:[[-52,25],[-55,21],[-55,15],[-58,16],[-64,16]]},
 {id:'beach',width:2.6,points:[[-55,21],[-54,33],[-56,40],[-55,51]]},
]);
// Permanent shore-to-island footbridges. The moored ferry remains closed.
export const decks=Object.freeze([
 {id:'port',width:5.7,points:[[54,31],[43,31],[35,28]]},
 {id:'survey',width:2.8,points:[[43,31],[25,35],[8,34],[-10,31],[-29,29],[-49,25],[-54,25]]},
 {id:'island',width:2.8,points:[[-10,31],[-13,20],[-16,9],[-17,0],[-13,-5]]},
 {id:'lookout',width:3.2,points:[[-16,9],[-3,14],[0,17],[5,18]]},
 {id:'cave',width:2.5,points:[[-13,-5],[-12,-8]]},
 {id:'west-island',width:2.8,points:[[-21,-7],[-26,-2]]},
 {id:'east-island',width:2.8,points:[[-1,-13],[4,-16]]},
 {id:'north-island',width:2.8,points:[[-12,-22],[-12,-33]]},
]);
export const exits=Object.freeze([
 {id:'ecruteak',to:5,title:'⑤ 인주·단풍숲',x:72,z:-20,direction:'동쪽 목장길'},
 {id:'inland-guide',via:5,title:'⑦ 황토·호수는 ⑤ 인주 경유',x:70,z:-51,direction:'안내 표식 · 직접 출구 아님'},
]);
export const landmarks=Object.freeze([
 {id:'town',name:'작은 담청 항구 마을',kind:'town',x:61,z:1,labelY:7},
 {id:'lighthouse',name:'담청 등대',kind:'tower',x:56,z:-38,labelY:24},
 {id:'port',name:'승선 Coming Soon',kind:'exit',x:34,z:27,labelY:3},
 {id:'cianwood',name:'진청 해변',kind:'town',x:-59,z:26,labelY:7},
 {id:'islands',name:'소용돌이 군도',kind:'habitat',x:-13,z:-14,labelY:8},
 {id:'whirlpool',name:'은빛 물결 관찰',kind:'habitat',x:7,z:7,labelY:3},
 {id:'survey',name:'군도 해안 목교',kind:'exit',x:-1,z:33,labelY:2},
]);
export const wildlife=Object.freeze([
 {key:'mareep1',speciesId:179,name:'메리프',x:63,z:-24,radius:3,medium:'ground',period:'both',place:'등대 뒤 바닷바람 풀밭'},
 {key:'mareep2',speciesId:179,name:'메리프',x:69,z:-31,radius:3,medium:'ground',period:'both',place:'등대 뒤 바닷바람 풀밭'},
 {key:'miltank1',speciesId:241,name:'밀탱크',x:66,z:36,radius:3.4,medium:'ground',period:'day',place:'담청 해안 초원'},
 {key:'miltank2',speciesId:241,name:'밀탱크',x:69,z:45,radius:3.2,medium:'ground',period:'day',place:'담청 해안 초원'},
 {key:'shuckle1',speciesId:213,name:'단단지',x:-52,z:2,radius:2.1,medium:'ground',period:'both',place:'진청 돌해변'},
 {key:'shuckle2',speciesId:213,name:'단단지',x:-56,z:-5,radius:2.1,medium:'ground',period:'both',place:'진청 돌해변'},
 {key:'corsola1',speciesId:222,name:'코산호',x:-40,z:30.1,radius:.6,medium:'water',period:'day',place:'진청 앞 산호 여울'},
 {key:'corsola2',speciesId:222,name:'코산호',x:-33,z:31.5,radius:.6,medium:'water',period:'day',place:'진청 앞 산호 여울'},
 {key:'chinchou1',speciesId:170,name:'초라기',x:20,z:38,radius:.65,medium:'water',period:'night',place:'목교 아래 푸른 물길'},
 {key:'chinchou2',speciesId:170,name:'초라기',x:10,z:37.7,radius:.65,medium:'water',period:'night',place:'목교 아래 푸른 물길'},
 {key:'mantine1',speciesId:226,name:'만타인',x:-15.4,z:23,radius:.65,medium:'water',period:'both',place:'군도 서쪽 깊은 물길'},
 {key:'mantine2',speciesId:226,name:'만타인',x:-18,z:12.5,radius:.65,medium:'water',period:'both',place:'군도 동쪽 깊은 물길'},
]);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const seg=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);};
export function pathDistance(x,z,collection=paths){let d=Infinity;for(const p of collection)for(let i=1;i<p.points.length;i++)d=Math.min(d,seg(x,z,p.points[i-1],p.points[i])-p.width/2);return d;}
export function landDistance(x,z){const east=x-(36+3*Math.sin(z*.085)+2*Math.cos(z*.16));const west=(-49+3*Math.sin(z*.082))-x;let island=-100;for(const i of islands)island=Math.max(island,(1-Math.hypot((x-i.x)/i.rx,(z-i.z)/i.rz))*Math.min(i.rx,i.rz));return Math.max(east,west,island);}
export function onDeck(x,z,r=0){return pathDistance(x,z,decks)<-r;}
export function waterAt(x,z,r=0){return landDistance(x,z)<r&&!onDeck(x,z,r);}
export function terrainHeightAt(x,z){const d=landDistance(x,z);if(d<0)return Math.max(-1.2,d*.6-.25);let h=.18+.42*clamp(d/5,0,1)+.18*Math.sin(x*.09)*Math.cos(z*.08)*clamp(d/3,0,1);for(const i of islands){const q=Math.hypot((x-i.x)/i.rx,(z-i.z)/i.rz);if(q<1)h+=i.h*Math.max(0,1-q*1.35);}return h;}
export function heightAt(x,z){return onDeck(x,z)?.65:terrainHeightAt(x,z);}
let seed=6061810;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
export const trees=[];for(let n=0;n<750;n++){const x=-74+rand()*148,z=-59+rand()*118;if(landDistance(x,z)<6||pathDistance(x,z)<2.8||pathDistance(x,z,decks)<3||buildings.some(b=>Math.abs(x-b.x)<b.w/2+3.2&&Math.abs(z-b.z)<b.d/2+3.2)||Math.hypot(x-lighthouse.x,z-lighthouse.z)<8||wildlife.some(w=>Math.hypot(w.x-x,w.z-z)<4)||trees.some(t=>Math.hypot(t.x-x,t.z-z)<3.3))continue;if(x>40&&z>-24&&z<19)continue;trees.push({x,z,scale:.8+rand()*.45,tint:Math.floor(rand()*4),angle:rand()*6.28});}
export const rocks=[];for(let n=0;n<105;n++){const x=-71+rand()*142,z=-55+rand()*110,d=landDistance(x,z);if(Math.abs(d)>3||pathDistance(x,z)<2.8||pathDistance(x,z,decks)<2.8||wildlife.some(w=>Math.hypot(w.x-x,w.z-z)<3)||Math.hypot(x-5,z-18)<5)continue;rocks.push({x,z,scale:.6+rand()*1.2,angle:rand()*6.28});}
export const caveEntrance=Object.freeze({x:-12,z:-8,radius:3.4});
export const centers=Object.freeze([{id:'olivine-center',name:'담청 포켓몬센터',x:65,z:13.2},{id:'cianwood-center',name:'진청 포켓몬센터',x:-63,z:33}]);
export const solids=[...buildings.map(b=>({id:b.id,x:b.x,z:b.z,halfWidth:b.w/2+.2,halfDepth:b.d/2+.2})),{id:'lighthouse',x:lighthouse.x,z:lighthouse.z,radius:4.3},...trees.map((t,i)=>({id:`tree-${i}`,x:t.x,z:t.z,radius:.36*t.scale})),...rocks.filter(r=>landDistance(r.x,r.z)>.6).map((r,i)=>({id:`rock-${i}`,x:r.x,z:r.z,radius:.5*r.scale}))];
export function isAreaWalkable(x,z,r=.5){return Number.isFinite(x)&&Number.isFinite(z)&&x>bounds.minX+r&&x<bounds.maxX-r&&z>bounds.minZ+r&&z<bounds.maxZ-r&&!waterAt(x,z,r)&&solids.every(s=>s.halfWidth!=null?(Math.abs(x-s.x)>=s.halfWidth+r||Math.abs(z-s.z)>=s.halfDepth+r):Math.hypot(x-s.x,z-s.z)>=s.radius+r);}
export function isWildlifeWalkable(config,x,z){if(config.medium==='water')return landDistance(x,z)<-.75&&!onDeck(x,z,-.3)&&Math.hypot((x-whirlpool.x)/whirlpool.rx,(z-whirlpool.z)/whirlpool.rz)>1.1;return isAreaWalkable(x,z,.32);}
export function safeAreaPosition(x=spawn.x,z=spawn.z){if(typeof x==='object'){z=x.z;x=x.x;}if(!Number.isFinite(x)||!Number.isFinite(z))return{...spawn};if(isAreaWalkable(x,z))return{x,z};for(let r=.5;r<180;r+=.5)for(let n=0;n<32;n++){const a=n*Math.PI/16,q={x:x+Math.cos(a)*r,z:z+Math.sin(a)*r};if(isAreaWalkable(q.x,q.z))return q;}return{...spawn};}
export function moveInArea(from,to){const dx=to.x-from.x,dz=to.z-from.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.08));let p={x:from.x,z:from.z};for(let i=0;i<n;i++){const q={x:p.x+dx/n,z:p.z+dz/n};if(isAreaWalkable(q.x,q.z))p=q;else if(isAreaWalkable(q.x,p.z))p={x:q.x,z:p.z};else if(isAreaWalkable(p.x,q.z))p={x:p.x,z:q.z};}return p;}
export const previewStops=Object.freeze([
 {id:'town',name:'작은 담청 거점',description:'담청의 회복소와 작은 상점, 뱃사람의 집을 동쪽 해안에 모았습니다. 마을을 짧게 지나면 초원과 넓은 바다가 열립니다.',x:58,z:1,walkX:56,walkZ:10,zoom:2},
 {id:'lighthouse',name:'바닷바람 부는 등대',description:'담청의 길잡이는 높은 등대 한 채. 낮에는 흰 외벽과 바닷빛, 밤에는 회전하는 금빛 불빛이 마을과 군도를 함께 비춥니다.',x:56,z:-38,focusY:7,walkX:56,walkZ:-30,zoom:2},
 {id:'port',name:'항구와 넓은 해안',description:'배와 밧줄, 목재 부두로 여행의 기대감을 남겼습니다. 승선은 Coming Soon. 목교는 배치 검토를 위한 답사 동선입니다.',x:40,z:29,walkX:41,walkZ:31,zoom:2},
 {id:'cianwood',name:'진청의 작은 돌해변',description:'서쪽 바위 해안에는 진청 체육관과 회복소, 약방만 남겼습니다. 넓은 모래와 돌여울에서 단단지와 코산호를 찾아봅니다.',x:-59,z:23,walkX:-55,walkZ:25,zoom:2},
 {id:'islands',name:'네 갈래 소용돌이 군도',description:'네 섬의 거친 바위와 어두운 동굴 입구, 멀리 흩어지는 흰 포말. 진청 해변과 담청 사이의 넓은 바다를 군도가 나눕니다.',x:-12,z:-14,walkX:-12,walkZ:-7,zoom:2},
 {id:'whirlpool',name:'루기아·은빛 물결',description:'소용돌이 곁 전망 목교에서 은빛 잔상을 7초 동안 관찰합니다. 바람과 물결 뒤에 거대한 날개가 잠시 비치고 다시 고요해집니다.',x:8,z:7,walkX:5,walkZ:18,zoom:2},
]);
export const layout={bounds,spawn,islands,lighthouse,whirlpool,buildings,paths,decks,exits,landmarks,wildlife,trees,rocks,solids,previewStops,heightAt};

for(const w of wildlife){w.habitat=Object.freeze({minX:w.x-w.radius,maxX:w.x+w.radius,minZ:w.z-w.radius,maxZ:w.z+w.radius});}
export const storySites=Object.freeze({
 current:Object.freeze({space:'field',point:Object.freeze([5,18])}),
 'west-bell':Object.freeze({space:'cave',point:Object.freeze([-16,3])}),
 'east-bell':Object.freeze({space:'cave',point:Object.freeze([16,1])}),
 'depth-bell':Object.freeze({space:'cave',point:Object.freeze([0,-13])}),
 storm:Object.freeze({space:'sanctum',point:Object.freeze([0,-6])}),
 encounter:Object.freeze({space:'sanctum',point:Object.freeze([0,-6])}),
 capture:Object.freeze({space:'sanctum',point:Object.freeze([0,-6])}),
});
layout.caveEntrance=caveEntrance;layout.centers=centers;layout.storySites=storySites;
export const OLIVINE_LAYOUT=layout;
export const isOlivineWalkable=isAreaWalkable;
export const moveInOlivine=moveInArea;
export const safeOlivinePosition=safeAreaPosition;

// The north footpath passes the east side of the lighthouse, not its body.
// Defer the visual road correction until all original scenery is generated.
paths.find(p=>p.id==='north').points=[[56,-31],[63,-32],[65,-40],[63,-44],[66,-50]];

// Apply pools after deterministic scenery generation; authored geometry stays exact.
applyHabitatDistribution('whirl',wildlife);
