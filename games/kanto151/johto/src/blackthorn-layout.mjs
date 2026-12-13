import {applyHabitatDistribution} from './habitat-distribution.mjs';
// Native Area 08. Pure mountain geography; no account, storage or reward access.
export const bounds=Object.freeze({minX:-75,maxX:75,minZ:-60,maxZ:60});
export const spawn=Object.freeze({x:-37,z:28});
export const pond=Object.freeze({x:20,z:-35,rx:21,rz:12,level:4.22});
export const dragon=Object.freeze({x:20,z:-52});
export const memory=Object.freeze({x:16,z:-31,walkX:5,walkZ:-21});
export const stream=Object.freeze([[30,-25],[34,-12],[31,0],[29,13],[33,27],[39,41],[41,60]]);
export const bridges=[{id:'windbridge',points:[[22,13],[37,13]],width:3.6},{id:'northbridge',points:[[27,-16],[41,-16]],width:3.3}];
export const buildings=Object.freeze([
 {id:'center',kind:'center',name:'검은먹 회복소',x:-45,z:17,w:8,d:6,h:3.6,roof:0xb67c77},
 {id:'gym',kind:'gym',name:'검은먹 체육관',x:-24,z:7,w:12,d:9,h:4.7,roof:0x627e91},
 {id:'house1',kind:'house',name:'산길 안내인의 집',x:-51,z:32,w:7,d:5.7,h:3.1,roof:0x7a8c9b},
 {id:'house2',kind:'house',name:'바람종 공방',x:-24,z:27,w:7,d:5.8,h:3.1,roof:0x859397},
]);
export const paths=Object.freeze([
 {id:'ice-road',width:3.7,points:[[-63,-59],[-61,-43],[-53,-28],[-48,-12],[-38,0],[-37,22],[-37,30]]},
 {id:'town',width:3.3,points:[[-45,21],[-37,22],[-24,22],[-24,13]]},
 {id:'house1',width:2.7,points:[[-51,36],[-43,36],[-37,30]]},
 {id:'house2',width:2.7,points:[[-24,31],[-37,30]]},
 {id:'pool-road',width:3.1,points:[[-37,22],[-12,13],[-11,-4],[-4,-15],[5,-21],[9,-20],[20,-20],[27,-16]]},
 {id:'shrine-west',width:3.1,points:[[-4,-15],[-8,-31],[-5,-43],[6,-50],[20,-47]]},
 {id:'shrine-east',width:3.1,points:[[41,-16],[48,-25],[47,-41],[36,-49],[20,-47]]},
 {id:'wind-road',width:3.5,points:[[-12,13],[5,13],[22,13]]},
 {id:'east-loop',width:3.2,points:[[37,13],[50,13],[57,-2],[56,-15],[48,-25]]},
 {id:'meadow-loop',width:3.2,points:[[50,13],[56,28],[48,38],[31,39],[15,37],[3,31],[-12,13]]},
 {id:'return-road',width:3.7,points:[[-37,30],[-26,41],[-9,46],[9,47],[20,55],[21,59]]},
 {id:'return-view',width:2.9,points:[[3,31],[7,43],[9,47]]},
 {id:'gate',width:3.5,points:[[20,-47],[20,-48]]},
]);
export const exits=Object.freeze([
 {id:'ice-path',to:'ice_path',title:'얼음샛길 안으로',x:-63,z:-55,direction:'북쪽 얼음샛길',automatic:false,interactionOnly:true},
 {id:'wakaba',to:'wakaba',title:'① 연두 해안·초원',x:21,z:56,direction:'남쪽 45·46번 내리막'},
]);
export const landmarks=Object.freeze([
 {id:'town',name:'작은 검은먹 거점',kind:'town',x:-36,z:19,labelY:8},
 {id:'dragon',name:'용의굴·푸른 물거울',kind:'tower',x:20,z:-50,labelY:15},
 {id:'west',name:'바람이 깎은 바위 능선',kind:'habitat',x:-50,z:-25,labelY:8},
 {id:'bridge',name:'계곡의 바람다리',kind:'habitat',x:30,z:13,labelY:4.5},
 {id:'meadow',name:'너른 산악 초원',kind:'habitat',x:53,z:2,labelY:4.8},
 {id:'return',name:'45·46번 귀환 능선',kind:'habitat',x:5,z:43,labelY:5},
]);
export const wildlife=Object.freeze([
 {key:'gligar1',speciesId:207,name:'글라이거',x:-48,z:-22,radius:3.4,medium:'air',period:'night',place:'서쪽 바람 능선',flightHeight:1.15},
 {key:'gligar2',speciesId:207,name:'글라이거',x:-34,z:-31,radius:3.4,medium:'air',period:'night',place:'서쪽 바람 능선',flightHeight:1.15},
 {key:'teddiursa1',speciesId:216,name:'깜지곰',x:-18,z:37,radius:3.2,medium:'ground',period:'day',place:'마을 남쪽 산딸기 풀밭'},
 {key:'teddiursa2',speciesId:216,name:'깜지곰',x:-7,z:29,radius:3.2,medium:'ground',period:'day',place:'마을 남쪽 산딸기 풀밭'},
 {key:'ursaring1',speciesId:217,name:'링곰',x:49,z:32,radius:3,medium:'ground',period:'both',place:'동남쪽 높은 초원'},
 {key:'ursaring2',speciesId:217,name:'링곰',x:58,z:20,radius:3,medium:'ground',period:'both',place:'동남쪽 높은 초원'},
 {key:'phanpy1',speciesId:231,name:'코코리',x:48,z:1,radius:4,medium:'ground',period:'day',place:'동쪽 너른 산악 초원'},
 {key:'phanpy2',speciesId:231,name:'코코리',x:58,z:-8,radius:3,medium:'ground',period:'day',place:'동쪽 너른 산악 초원'},
 {key:'larvitar1',speciesId:246,name:'애버라스',x:-30,z:-12,radius:3.2,medium:'ground',period:'both',place:'북서쪽 흙빛 바위뜰'},
 {key:'larvitar2',speciesId:246,name:'애버라스',x:-21,z:-26,radius:3.2,medium:'ground',period:'both',place:'북서쪽 흙빛 바위뜰'},
 {key:'pupitar1',speciesId:247,name:'데기라스',x:57,z:-35,radius:2.6,medium:'ground',period:'both',place:'용의굴 동쪽 바위 초원'},
 {key:'pupitar2',speciesId:247,name:'데기라스',x:36,z:-54,radius:2.4,medium:'ground',period:'both',place:'용의굴 동쪽 바위 초원'},
]);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const segment=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);};
export function pathDistance(x,z,collection=paths){let d=Infinity;for(const p of collection)for(let i=1;i<p.points.length;i++)d=Math.min(d,segment(x,z,p.points[i-1],p.points[i])-p.width/2);return d;}
export function pondDistance(x,z){const dx=(x-pond.x)/pond.rx,dz=(z-pond.z)/pond.rz;return(Math.hypot(dx,dz)-1)*pond.rz;}
export function streamDistance(x,z){let d=Infinity;for(let i=1;i<stream.length;i++)d=Math.min(d,segment(x,z,stream[i-1],stream[i]));return d-2.35;}
export function onBridge(x,z,r=0){return pathDistance(x,z,bridges)<-r;}
export function waterAt(x,z,r=0){return(pondDistance(x,z)<r||streamDistance(x,z)<r)&&!onBridge(x,z,r);}
export function baseHeight(x,z){return .8+(60-z)*.035+1.7*Math.exp(-(((x+48)/20)**2+((z+28)/34)**2))+1.5*Math.exp(-(((x-57)/18)**2+((z+12)/40)**2))+1.1*Math.exp(-(((x-4)/27)**2+((z-40)/14)**2));}
export function waterHeightAt(x,z){return pondDistance(x,z)<0?pond.level:baseHeight(x,z)-.48;}
export function terrainHeightAt(x,z){const d=pondDistance(x,z),b=baseHeight(x,z);if(d<0)return pond.level-.7-Math.min(1.5,-d*.15);let h=b+.09*Math.sin(x*.16)*Math.cos(z*.13);if(d<5)h=(pond.level+.16)* (1-d/5)+h*(d/5);const s=streamDistance(x,z);if(z>-26&&s<2.3)h-=.85*(1-clamp(s/2.3,0,1));return h;}
export function heightAt(x,z){return onBridge(x,z)?baseHeight(x,z)+.2:terrainHeightAt(x,z);}
let seed=8081810;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
export const trees=[];for(let n=0;n<1050;n++){const x=-73+rand()*146,z=-58+rand()*116;if(waterAt(x,z,3)||pathDistance(x,z)<3||pathDistance(x,z,bridges)<2||buildings.some(b=>Math.abs(x-b.x)<b.w/2+3&&Math.abs(z-b.z)<b.d/2+3)||wildlife.some(w=>Math.hypot(w.x-x,w.z-z)<4.5)||Math.hypot(x-dragon.x,z-dragon.z)<12||trees.some(t=>Math.hypot(t.x-x,t.z-z)<4))continue;if(x>-20&&x<64&&z>-10&&z<45&&rand()<.85)continue;if(x>-45&&x<50&&z< -20&&rand()<.7)continue;trees.push({x,z,scale:.78+rand()*.52,tint:Math.floor(rand()*4),angle:rand()*6.28});}
export const rocks=[];for(let n=0;n<150;n++){const x=-72+rand()*144,z=-57+rand()*114;if(waterAt(x,z,3)||pathDistance(x,z)<3.5||pathDistance(x,z,bridges)<3||buildings.some(b=>Math.abs(x-b.x)<b.w/2+4&&Math.abs(z-b.z)<b.d/2+4)||wildlife.some(w=>Math.hypot(w.x-x,w.z-z)<4)||Math.hypot(x-dragon.x,z-dragon.z)<14||Math.hypot(x-5,z+21)<6||trees.some(t=>Math.hypot(x-t.x,z-t.z)<3)||rocks.some(r=>Math.hypot(x-r.x,z-r.z)<3))continue;if(x>-30&&z>0&&x<58&&rand()<.85)continue;rocks.push({x,z,scale:.7+rand()*1.2,angle:rand()*6.28});}
export const solids=[...buildings.map(b=>({id:b.id,x:b.x,z:b.z,halfWidth:b.w/2+.25,halfDepth:b.d/2+.25})),{id:'dragon-wall',x:20,z:-55.5,halfWidth:11,halfDepth:5.2},...trees.map((t,i)=>({id:`tree-${i}`,x:t.x,z:t.z,radius:.34*t.scale})),...rocks.map((r,i)=>({id:`rock-${i}`,x:r.x,z:r.z,radius:.65*r.scale}))];
export function isAreaWalkable(x,z,r=.5){return Number.isFinite(x)&&Number.isFinite(z)&&x>bounds.minX+r&&x<bounds.maxX-r&&z>bounds.minZ+r&&z<bounds.maxZ-r&&!waterAt(x,z,r)&&solids.every(s=>s.halfWidth!=null?(Math.abs(x-s.x)>=s.halfWidth+r||Math.abs(z-s.z)>=s.halfDepth+r):Math.hypot(x-s.x,z-s.z)>=s.radius+r);}
export function isWildlifeWalkable(config,x,z){return isAreaWalkable(x,z,.32);}
export function safeAreaPosition(x=spawn.x,z=spawn.z){if(typeof x==='object'){z=x.z;x=x.x;}if(!Number.isFinite(x)||!Number.isFinite(z))return{...spawn};if(isAreaWalkable(x,z))return{x,z};for(let r=.5;r<180;r+=.5)for(let n=0;n<32;n++){const a=n*Math.PI/16,q={x:x+Math.cos(a)*r,z:z+Math.sin(a)*r};if(isAreaWalkable(q.x,q.z))return q;}return{...spawn};}
export function moveInArea(from,to){const dx=to.x-from.x,dz=to.z-from.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.08));let p={x:from.x,z:from.z};for(let i=0;i<n;i++){const q={x:p.x+dx/n,z:p.z+dz/n};if(isAreaWalkable(q.x,q.z))p=q;else if(isAreaWalkable(q.x,p.z))p={x:q.x,z:p.z};else if(isAreaWalkable(p.x,q.z))p={x:p.x,z:q.z};}return p;}
export const previewStops=Object.freeze([
 {id:'town',name:'작은 검은먹 거점',description:'계곡 서남쪽의 회복소·체육관·집 두 채. 푸른 기와와 낮은 돌담을 지나면 마을보다 훨씬 넓은 산악 초원이 열립니다.',x:-36,z:20,walkX:-37,walkZ:26,zoom:2},
 {id:'dragon',name:'용의굴·푸른 물거울',description:'북쪽 암벽의 오래된 용 문양과 맑은 연못. 참배길을 따라 입구 앞까지 걸어가고, 남서 물가에서는 푸른 숨결이 7초 동안 비칩니다. 안쪽 물회랑과 용의 사당까지 직접 탐험할 수 있습니다.',x:20,z:-37,walkX:5,walkZ:-21,focusY:6,zoom:2},
 {id:'ridge',name:'바람이 깎은 서쪽 능선',description:'황토에서 얼음샛길을 건너 처음 만나는 높은 바위뜰. 글라이거는 바람 위를 낮게 맴돌고 애버라스는 드러난 흙과 돌 사이를 오갑니다.',x:-46,z:-25,walkX:-47,walkZ:-21,focusY:7,zoom:2},
 {id:'bridge',name:'계곡의 바람다리',description:'연못에서 흘러나온 물길 위의 목교. 난간과 돌기둥 사이로 아래 물결을 보며, 서쪽 마을과 동쪽 초원을 끊김 없이 건넙니다.',x:29,z:13,walkX:29,walkZ:13,focusY:4,zoom:2},
 {id:'meadow',name:'너른 산악 초원',description:'능선 안쪽을 넓게 비워 코코리와 링곰이 천천히 배회합니다. 북쪽의 짧은 다리와 남쪽 바람다리를 돌아 하나의 큰 산책 고리가 됩니다.',x:51,z:1,walkX:48,walkZ:3,focusY:5,zoom:2},
 {id:'return',name:'45·46번 귀환 능선',description:'여덟 번째 풍경의 마지막 내리막. 바람종과 옛 이정표를 지나 남쪽으로 내려가면 1번 연두 해안·초원으로 돌아갑니다. 먼 바다는 귀환의 방향을 보여주는 풍경입니다.',x:8,z:43,walkX:9,walkZ:47,focusY:4,zoom:2},
]);
export const layout={bounds,spawn,pond,dragon,memory,stream,bridges,buildings,paths,exits,landmarks,wildlife,trees,rocks,solids,previewStops,heightAt};

export const centers=Object.freeze([{id:'blackthorn-center',name:'검은먹 포켓몬센터',x:-45,z:21.2}]);
export const denEntrance=Object.freeze({x:20,z:-48,radius:3.4});
for(const w of wildlife){w.habitat=Object.freeze({minX:w.x-w.radius,maxX:w.x+w.radius,minZ:w.z-w.radius,maxZ:w.z+w.radius});}
layout.centers=centers;layout.denEntrance=denEntrance;
export const BLACKTHORN_LAYOUT=layout;
export const isBlackthornWalkable=isAreaWalkable;
export const moveInBlackthorn=moveInArea;
export const safeBlackthornPosition=safeAreaPosition;

// Append the missing southern crossing after scenery generation: existing
// trees and rocks, wildlife habitats and all old safe positions stay intact.
bridges.push({id:'meadow-return',points:[[45.5,38.14705882352941],[32,38.94117647058823]],width:3.4});
Object.freeze(bridges);
paths.find(p=>p.id==='shrine-east').points=[[41,-16],[48,-25],[47,-41],[36,-49],[20,-48]];
paths.find(p=>p.id==='shrine-west').points=[[-4,-15],[-8,-31],[-5,-43],[6,-50],[20,-48]];
paths.find(p=>p.id==='gate').points=[[20,-48],[20,-48.5]];

// Apply pools after deterministic scenery generation; authored geometry stays exact.
applyHabitatDistribution('blackthorn',wildlife);
