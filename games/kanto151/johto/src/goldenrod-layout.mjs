import {applyHabitatDistribution} from './habitat-distribution.mjs';
// Native Area 04. Pure geography, habitats and collision; no campaign/save imports.
export const bounds=Object.freeze({minX:-75,maxX:75,minZ:-60,maxZ:60});
export const spawn=Object.freeze({x:-49,z:51});
export const park=Object.freeze({x:14,z:-21,rx:29,rz:22});
export const fountain=Object.freeze({x:14,z:-21,radius:3.2});
export const pond=Object.freeze({x:45,z:23,rx:9,rz:5.8});
// Route 36 leaves through one gap in a low forested stone ridge. Its terrain
// remains pure; the scene supplies the one-off animal's current blocked state.
export const ROUTE36_GATE=Object.freeze({x:48,z:-47,tx:10/Math.sqrt(149),tz:7/Math.sqrt(149),nx:7/Math.sqrt(149),nz:-10/Math.sqrt(149),halfGap:1.7,halfDepth:1.3,bodyRadius:1.25,approach:Object.freeze([46.4,-44.7])});
export function route36GateCoordinates(x,z){const g=ROUTE36_GATE,dx=x-g.x,dz=z-g.z;return{along:dx*g.tx+dz*g.tz,side:dx*g.nx+dz*g.nz};}
export function isRoute36GateClear(x,z,r=.5,{blocked=false}={}){
 const g=ROUTE36_GATE,p=route36GateCoordinates(x,z);
 if(Math.abs(p.side)<g.halfDepth+r&&Math.abs(p.along)>g.halfGap-r)return false;
 return !blocked||Math.hypot(x-g.x,z-g.z)>=g.bodyRadius+r;
}
const oval=[];for(let i=0;i<=32;i++){const a=i/32*Math.PI*2;oval.push([park.x+Math.cos(a)*park.rx,park.z+Math.sin(a)*park.rz]);}
const fountainRing=[];for(let i=0;i<=24;i++){const a=i/24*Math.PI*2;fountainRing.push([fountain.x+Math.cos(a)*5.2,fountain.z+Math.sin(a)*5.2]);}
export const paths=[
 {id:'route34',name:'34번 숲길',width:4.2,points:[[-49,58],[-49,50],[-48,41],[-45,32],[-38,25],[-29,18]]},
 {id:'city',width:3.5,points:[[-63,32],[-55,33],[-45,32],[-35,35],[-28,30],[-29,18]]},
 {id:'radio',width:2.8,points:[[-59,32],[-59,29]]},
 {id:'center',width:2.8,points:[[-48,41],[-49,46],[-57,46],[-57,45]]},
 {id:'shop',width:2.6,points:[[-35,35],[-36,35]]},
 {id:'house',width:2.2,points:[[-45,32],[-49,26],[-49,21.4]]},
 {id:'house-east',width:2.2,points:[[-35,35],[-30,41],[-31,49],[-36,49],[-36,47.5]]},
 {id:'route35',name:'35번 꽃초원길',width:4.0,points:[[-29,18],[-21,11],[-16,3],[-10,-4],[-6,-6]]},
 {id:'park-oval',width:3.2,points:oval},
 {id:'park-north-south',width:2.9,points:[[14,-43],[14,-34],[14,-27],[14,-15],[14,-8],[14,1]]},
 {id:'park-east-west',width:2.9,points:[[-15,-21],[-2,-21],[8,-21],[20,-21],[31,-21],[43,-21]]},
 {id:'fountain-ring',width:1.6,points:fountainRing},
 {id:'route36',name:'36번 공원 북쪽 길',width:3.5,points:[[35,-36],[43,-40],[48,-47],[55,-57]]},
 {id:'meadow',width:2.4,points:[[-21,11],[-10,19],[5,27],[18,32],[30,31],[38,22],[41,13],[36,4],[28,-1]]},
 {id:'pond',width:2.2,points:[[38,22],[35,27],[38,32],[47,33],[56,29],[58,22],[54,15],[46,13],[41,13]]},
 {id:'shade',width:2.1,points:[[43,-21],[52,-19],[57,-10],[56,1],[46,13]]},
];
export const buildings=[
 {id:'radio',name:'금빛 라디오타워',kind:'radio',x:-59,z:24,w:8.8,d:7.8,h:10.4,roof:0x8d9787},
 {id:'department',name:'금빛 핵심 상점가',kind:'shop',x:-36,z:29,w:9.1,d:8,h:7.3,roof:0xc29a60},
 {id:'center',name:'금빛 포켓몬센터',kind:'center',x:-57,z:41,w:8.1,d:6.4,h:3.7,roof:0xbd7e6d},
 {id:'house1',name:'꽃길 안내인의 집',kind:'house',x:-36,z:44,w:6.2,d:5.2,h:3,roof:0x84a08a},
 {id:'house2',name:'라디오 옆 작은 집',kind:'house',x:-49,z:18,w:6.1,d:5.1,h:3,roof:0xa7a479},
];
export const flowerBeds=[
 {x:0,z:-33,rx:7.7,rz:5.2,color:0xd7bb8b},
 {x:28,z:-33,rx:7.7,rz:5.2,color:0xbbb4ce},
 {x:0,z:-9,rx:7.7,rz:5.2,color:0xd2b0a6},
 {x:28,z:-9,rx:7.7,rz:5.2,color:0xc9ce94},
];
export const landmarks=[
 {id:'radio',name:'금빛 라디오타워',kind:'tower',x:-59,z:24,labelY:25},
 {id:'city',name:'작은 금빛 거점',kind:'town',x:-42,z:35,labelY:3.5},
 {id:'park',name:'자연공원',kind:'park',x:14,z:-21,labelY:6},
 {id:'route35',name:'35번 꽃초원길',kind:'habitat',x:-25,z:5,labelY:2.5},
 {id:'flowers',name:'벌레 포켓몬 꽃정원',kind:'habitat',x:0,z:-32,labelY:2.5},
 {id:'meadow',name:'바람결 외곽 초원',kind:'habitat',x:16,z:30,labelY:2.4},
 {id:'pond',name:'왕자리 갈대 연못',kind:'habitat',x:45,z:23,labelY:2.4},
];
export const exits=[
 {id:'azalea',to:3,title:'③ 고동·깊은 숲 · 34번길',x:-49,z:57,direction:'남쪽'},
 {id:'ecruteak',to:5,title:'⑤ 인주·단풍숲 · 36번길',x:55,z:-56,direction:'북동쪽'},
];
export const wildlife=[
 {key:'ledyba1',speciesId:165,x:-2,z:-34,radius:3,name:'레디바',place:'자연공원 꽃정원',period:'day'},
 {key:'ledyba2',speciesId:165,x:4,z:-29,radius:2.7,name:'레디바',place:'자연공원 꽃정원',period:'day'},
 {key:'sunkern1',speciesId:191,x:26,z:-10,radius:3,name:'해너츠',place:'햇살 잔디정원',period:'day'},
 {key:'sunkern2',speciesId:191,x:32,z:-6,radius:2.6,name:'해너츠',place:'햇살 잔디정원',period:'day'},
 {key:'yanma1',speciesId:193,x:34.5,z:21,radius:2,name:'왕자리',place:'갈대 연못 가장자리',period:'day'},
 {key:'yanma2',speciesId:193,x:46,z:30.7,radius:2.1,name:'왕자리',place:'갈대 연못 가장자리',period:'day'},
 {key:'heracross1',speciesId:214,x:49,z:-12,radius:3.3,name:'헤라크로스',place:'공원 바깥 나무그늘',period:'both'},
 {key:'heracross2',speciesId:214,x:59,z:-3,radius:3.1,name:'헤라크로스',place:'공원 바깥 나무그늘',period:'both'},
 {key:'hoothoot1',speciesId:163,x:-25,z:-23,radius:3.1,name:'부우부',place:'공원 서쪽 그늘숲',period:'night'},
 {key:'hoothoot2',speciesId:163,x:-33,z:-10,radius:3.1,name:'부우부',place:'공원 서쪽 그늘숲',period:'night'},
 {key:'hoppip1',speciesId:187,x:11,z:31,radius:4.1,name:'통통코',place:'바람결 외곽 초원',period:'day'},
 {key:'hoppip2',speciesId:187,x:20,z:36,radius:3.8,name:'통통코',place:'바람결 외곽 초원',period:'day'},
];
const segmentDistance=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);};
export function pathDistance(x,z){let d=Infinity;for(const p of paths)for(let i=1;i<p.points.length;i++)d=Math.min(d,segmentDistance(x,z,p.points[i-1],p.points[i])-p.width/2);return d;}
export function onDeck(x,z,r=0){return Math.abs(x-35.8)<1.3-r&&z>18+r&&z<26.3-r;}
export function waterAt(x,z,r=0){return ((x-pond.x)/(pond.rx+r))**2+((z-pond.z)/(pond.rz+r))**2<1;}
export function heightAt(x,z){
 if(onDeck(x,z,-.1))return .45;
 let h=.22+.23*Math.sin(x*.061+.2)*Math.cos(z*.079)+.85*Math.exp(-(((x-16)/24)**2)-((z-29)/22)**2)+.65*Math.exp(-(((x+29)/20)**2)-((z+18)/20)**2);
 const pd=pathDistance(x,z);h*=.42+.58*Math.max(0,Math.min(1,pd/4));
 const parkDistance=((x-park.x)/park.rx)**2+((z-park.z)/park.rz)**2;if(parkDistance<1.13)h*=.23+.77*Math.max(0,Math.min(1,(parkDistance-.95)/.18));
 const d=((x-pond.x)/pond.rx)**2+((z-pond.z)/pond.rz)**2;if(d<1.3)h=h*Math.max(0,Math.min(1,(d-.75)/.55))-.48*Math.max(0,Math.min(1,(1.15-d)/.35));
 for(const b of buildings){const bd=Math.hypot((x-b.x)/(b.w*.9),(z-b.z)/(b.d*.9));h*=.2+.8*Math.max(0,Math.min(1,bd-1));}return h;
}
let seed=4041810;const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
export const trees=[];
for(let i=0;i<1550;i++){
 const x=-74+rand()*148,z=-59+rand()*118,edge=Math.min(74-Math.abs(x),59-Math.abs(z)),parkD=((x-park.x)/(park.rx+3))**2+((z-park.z)/(park.rz+3))**2;
 const density=edge<7?.8:parkD<1?.006:(x<-19&&z<-1)?.42:(x>44&&z<6)?.32:.035;
 if(rand()>density||waterAt(x,z,2)||onDeck(x,z,-3)||pathDistance(x,z)<2.3||buildings.some(b=>Math.abs(x-b.x)<b.w/2+3.3&&Math.abs(z-b.z)<b.d/2+3.3)||wildlife.some(w=>Math.hypot(x-w.x,z-w.z)<3.7)||trees.some(t=>Math.hypot(x-t.x,z-t.z)<2.7))continue;
 trees.push({x,z,scale:.9+rand()*.47,tint:Math.floor(rand()*5),angle:rand()*6.28});
}
export const rocks=[];for(let i=0;i<60;i++){const a=rand()*6.28,x=i<42?pond.x+Math.cos(a)*(pond.rx+.8):(-72+rand()*144),z=i<42?pond.z+Math.sin(a)*(pond.rz+.6):(-57+rand()*8);if(pathDistance(x,z)<1.5||onDeck(x,z,-2)||buildings.some(b=>Math.abs(x-b.x)<b.w&&Math.abs(z-b.z)<b.d)||wildlife.some(w=>Math.hypot(x-w.x,z-w.z)<2.4))continue;rocks.push({x,z,scale:.45+rand()*.8,angle:rand()*6.28});}
export const benches=[[-7,-18,0],[-7,-24,0],[35,-18,0],[35,-24,0],[11,-39,Math.PI/2],[17,-39,Math.PI/2],[11,-3,Math.PI/2],[17,-3,Math.PI/2],[-20,12,.3],[33,32,-.2]].map(([x,z,angle])=>({x,z,angle}));
export const solids=[
 ...buildings.map(b=>({id:b.id,x:b.x,z:b.z,halfWidth:b.w/2+.18,halfDepth:b.d/2+.18})),
 {id:'fountain',x:fountain.x,z:fountain.z,radius:fountain.radius+.2},
 ...trees.map((t,i)=>({id:`tree-${i}`,x:t.x,z:t.z,radius:.38*t.scale})),
 ...rocks.filter(r=>!waterAt(r.x,r.z)).map((r,i)=>({id:`rock-${i}`,x:r.x,z:r.z,radius:.57*r.scale})),
 ...benches.map((b,i)=>({id:`bench-${i}`,x:b.x,z:b.z,radius:1.0})),
];
export function isAreaWalkable(x,z,r=.5,{blocked=false}={}){if(!Number.isFinite(x)||!Number.isFinite(z)||x<bounds.minX+r||x>bounds.maxX-r||z<bounds.minZ+r||z>bounds.maxZ-r)return false;if(!isRoute36GateClear(x,z,r,{blocked}))return false;if(waterAt(x,z,r)&&!onDeck(x,z,r))return false;return solids.every(s=>s.halfWidth!=null?(Math.abs(x-s.x)>=s.halfWidth+r||Math.abs(z-s.z)>=s.halfDepth+r):Math.hypot(x-s.x,z-s.z)>=s.radius+r);}
export function safeAreaPosition(x=spawn.x,z=spawn.z){if(typeof x==='object'){z=x.z;x=x.x;}if(!Number.isFinite(x)||!Number.isFinite(z))return {...spawn};if(isAreaWalkable(x,z))return{x,z};for(let r=.5;r<180;r+=.5)for(let k=0;k<32;k++){const a=k*Math.PI/16,nx=x+Math.cos(a)*r,nz=z+Math.sin(a)*r;if(isAreaWalkable(nx,nz))return{x:nx,z:nz};}return {...spawn};}
export function moveInArea(from,to,{blocked=false}={}){const dx=to.x-from.x,dz=to.z-from.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.12));let p={x:from.x,z:from.z};for(let i=0;i<n;i++){const q={x:p.x+dx/n,z:p.z+dz/n};if(isAreaWalkable(q.x,q.z,.5,{blocked}))p=q;else if(isAreaWalkable(q.x,p.z,.5,{blocked}))p={x:q.x,z:p.z};else if(isAreaWalkable(p.x,q.z,.5,{blocked}))p={x:p.x,z:q.z};}return p;}
export const previewStops=[
 {id:'city',name:'작은 금빛 거점',description:'라디오타워와 핵심 상점, 회복소를 짧은 거리로 모았습니다. 남쪽 34번 숲길에서 도착해 곧바로 북쪽 공원으로 나갑니다.',x:-48,z:32,walkX:-45,walkZ:32,zoom:2},
 {id:'radio',name:'라디오타워의 금빛 실루엣',description:'높은 안테나와 작은 창의 불빛. 거대한 도시 대신 성도의 중심임을 기억하게 하는 하나의 랜드마크로 남깁니다.',x:-57,z:23,walkX:-59,walkZ:29.3,zoom:2},
 {id:'park',name:'자연공원·분수 광장',description:'부드러운 타원 산책길과 작은 분수, 넓은 잔디. 길을 건너 어느 쪽 꽃정원으로든 자유롭게 걸어 들어갈 수 있습니다.',x:14,z:-21,walkX:14,walkZ:-14.7,zoom:1.8},
 {id:'flowers',name:'벌레 포켓몬 꽃정원',description:'공원 잔디와 꽃밭 사이에서 레디바와 해너츠를 찾습니다. 낮에는 꽃 사이가 분주하고 밤에는 나무그늘의 친구들이 깨어납니다.',x:0,z:-32,walkX:-1,walkZ:-32.5,zoom:2},
 {id:'pond',name:'왕자리 갈대 연못',description:'나무 데크와 갈대가 둘러싼 외곽 물가. 물 위를 가로지르는 왕자리의 작은 움직임을 가까이서 살펴보세요.',x:45,z:23,walkX:34.7,walkZ:21,zoom:2},
 {id:'meadow',name:'35번길·바람결 초원',description:'도시와 공원 사이를 들판으로 넓혔습니다. 통통코가 움직이는 풀밭과 꽃언덕이 하나의 큰 배회 공간으로 이어집니다.',x:14,z:31,walkX:10,walkZ:30,zoom:1.8},
];
export const layout={bounds,spawn,park,fountain,pond,paths,buildings,flowerBeds,landmarks,exits,wildlife,trees,rocks,benches,solids,previewStops,heightAt};
for(const w of wildlife){w.habitat=Object.freeze({minX:w.x-w.radius,maxX:w.x+w.radius,minZ:w.z-w.radius,maxZ:w.z+w.radius});if(w.speciesId===193)w.medium='air';}
export const GOLDENROD_LAYOUT=layout;
export const isGoldenrodWalkable=isAreaWalkable;
export const moveInGoldenrod=moveInArea;
export const safeGoldenrodPosition=safeAreaPosition;

// Correct the walking roads only after the original deterministic scenery has
// been generated. The fountain remains an intentional obstacle with its ring.
paths.find(p=>p.id==='route34').points=[[-49,58],[-49,50],[-48,41],[-45,32],[-45,24],[-40,22],[-29,18]];
paths.find(p=>p.id==='city').points=[[-63,32],[-55,33],[-45,36],[-35,36],[-28,36],[-28,22],[-29,18]];
paths.find(p=>p.id==='route35').points=[[-29,18],[-24,13],[-23,9],[-16,3],[-10,-4],[-6,-6]];
paths.find(p=>p.id==='meadow').points=[[-23,9],[-23,15],[-15,18],[5,27],[18,32],[30,31],[34,26],[34,17],[41,13],[36,4],[28,-1]];
paths.find(p=>p.id==='pond').points=[[34,17],[34,26],[38,32],[47,33],[56,29],[58,22],[54,15],[46,13],[41,13]];
paths.find(p=>p.id==='route36').width=2.4;

// Apply pools after deterministic scenery generation; authored geometry stays exact.
applyHabitatDistribution('goldenrod',wildlife);
