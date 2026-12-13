import {applyHabitatDistribution} from './habitat-distribution.mjs';
// Native Area 07. Pure lake geography and reachable habitats; no save or account access.
export const bounds=Object.freeze({minX:-75,maxX:75,minZ:-60,maxZ:60});
export const spawn=Object.freeze({x:-47,z:44});
export const lake=Object.freeze({x:-3,z:-22,rx:40,rz:28});
export const memory=Object.freeze({x:4,z:-8,walkX:4,walkZ:3});
export const ice=Object.freeze({x:63,z:-28});
export const buildings=Object.freeze([
 {id:'center',kind:'center',name:'황토 회복소',x:-58,z:30,w:8,d:6,h:3.5,roof:0xc57b65},
 {id:'gym',kind:'gym',name:'황토 체육관',x:-42,z:26,w:11,d:8,h:4.4,roof:0x78989d},
 {id:'shop',kind:'shop',name:'작은 잡화점',x:-57,z:45,w:7,d:5.5,h:3.3,roof:0x96775b},
 {id:'house',kind:'house',name:'호수지기의 집',x:-28,z:37,w:7,d:5.8,h:3.3,roof:0x799393},
]);
export const paths=Object.freeze([
 {id:'west',width:4.1,points:[[-74,38],[-63,39],[-47,38],[-36,39],[-22,35]]},
 {id:'town',width:3,points:[[-58,35],[-47,35],[-47,43],[-47,53]]},
 {id:'house',width:2.5,points:[[-36,39],[-28,42]]},
 {id:'south',width:3.6,points:[[-47,38],[-36,19],[-23,14],[-8,14],[4,13],[21,17],[39,10],[50,-3],[52,-21],[59,-22]]},
 {id:'west-lake',width:3,points:[[-36,19],[-46,4],[-51,-14],[-48,-34],[-34,-49],[-12,-54],[10,-52],[30,-43],[44,-28],[50,-3]]},
 {id:'east',width:3.5,points:[[59,-22],[63,-22],[63,-23]]},
 {id:'overlook',width:2.7,points:[[30,-43],[40,-44],[48,-42]]},
 {id:'reed',width:2.8,points:[[21,17],[24,9],[30,4]]},
]);
export const decks=Object.freeze([{id:'observatory',width:3.5,points:[[4,13],[4,3]]},{id:'reedwalk',width:2.8,points:[[30,4],[31,-2],[27,-6]]},{id:'west-watch',width:3.2,points:[[-49,-22],[-38,-22]]},{id:'east-watch',width:3.2,points:[[47,-23],[35,-23]]}]);
export const exits=Object.freeze([
 {id:'ecruteak',to:5,title:'⑤ 인주·단풍숲',x:-72,z:38,direction:'서쪽 42번 산기슭길'},
 {id:'ice-path',to:'ice_path',title:'얼음샛길 안으로',x:63,z:-23,direction:'동쪽 얼음 동굴',automatic:false,interactionOnly:true},
]);
export const landmarks=Object.freeze([
 {id:'town',name:'작은 황토 거점',kind:'town',x:-47,z:33,labelY:8},
 {id:'lake',name:'분노의 호수',kind:'habitat',x:-6,z:-30,labelY:2.5},
 {id:'redwater',name:'붉은 물결의 자리',kind:'habitat',x:4,z:-8,labelY:5},
 {id:'reed',name:'갈대 물가',kind:'habitat',x:29,z:1,labelY:3},
 {id:'pine',name:'안개 소나무숲',kind:'habitat',x:-55,z:-22,labelY:7},
 {id:'ice',name:'얼음샛길 입구',kind:'tower',x:63,z:-28,labelY:11},
]);
export const wildlife=Object.freeze([
 {key:'noctowl1',speciesId:164,name:'야부엉',x:-57,z:-13,radius:3,medium:'ground',period:'night',place:'서쪽 소나무 그늘'},
 {key:'noctowl2',speciesId:164,name:'야부엉',x:-58,z:-33,radius:3,medium:'ground',period:'night',place:'서쪽 소나무 그늘'},
 {key:'girafarig1',speciesId:203,name:'키링키',x:-14,z:32,radius:4,medium:'ground',period:'day',place:'황토 동쪽 넓은 초원'},
 {key:'girafarig2',speciesId:203,name:'키링키',x:3,z:38,radius:4,medium:'ground',period:'day',place:'황토 동쪽 넓은 초원'},
 {key:'swinub1',speciesId:220,name:'꾸꾸리',x:56,z:-8,radius:3,medium:'ground',period:'both',place:'얼음샛길 앞 서리 낀 흙길'},
 {key:'swinub2',speciesId:220,name:'꾸꾸리',x:58,z:-39,radius:3,medium:'ground',period:'both',place:'얼음샛길 옆 눈 쌓인 바위터'},
 {key:'wooper1',speciesId:194,name:'우파',x:28.3,z:-8.1,radius:.48,medium:'water',period:'both',place:'갈대밭의 얕은 여울'},
 {key:'wooper2',speciesId:194,name:'우파',x:25.2,z:-8.3,radius:.48,medium:'water',period:'both',place:'갈대밭의 얕은 여울'},
 {key:'quagsire1',speciesId:195,name:'누오',x:1,z:1.8,radius:.48,medium:'water',period:'both',place:'남쪽의 고요한 물길'},
 {key:'quagsire2',speciesId:195,name:'누오',x:7,z:1.8,radius:.48,medium:'water',period:'both',place:'남쪽의 고요한 물길'},
 {key:'qwilfish1',speciesId:211,name:'침바루',x:-35.9,z:-22,radius:.48,medium:'water',period:'both',place:'서쪽 깊은 호숫물'},
 {key:'qwilfish2',speciesId:211,name:'침바루',x:32.8,z:-23,radius:.48,medium:'water',period:'both',place:'동쪽 깊은 호숫물'},
]);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const segment=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);};
export function pathDistance(x,z,collection=paths){let d=Infinity;for(const p of collection)for(let i=1;i<p.points.length;i++)d=Math.min(d,segment(x,z,p.points[i-1],p.points[i])-p.width/2);return d;}
export function landDistance(x,z){const dx=(x-lake.x)/lake.rx,dz=(z-lake.z)/lake.rz,a=Math.atan2(dz,dx);return(Math.hypot(dx,dz)-(1+.018*Math.sin(a*5)+.012*Math.cos(a*9)))*Math.min(lake.rx,lake.rz);}
export function onDeck(x,z,r=0){return pathDistance(x,z,decks)<-r;}
export function waterAt(x,z,r=0){return landDistance(x,z)<r&&!onDeck(x,z,r);}
export function terrainHeightAt(x,z){const d=landDistance(x,z);if(d<0)return Math.max(-1.9,d*.28-.2);return .26+.45*clamp(d/5,0,1)+.12*Math.sin(x*.1)*Math.cos(z*.085)*clamp(d/3,0,1)+Math.max(0,x-43)*.035;}
export function heightAt(x,z){return onDeck(x,z)?.68:terrainHeightAt(x,z);}
let seed=7071810;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
export const trees=[];for(let n=0;n<1100;n++){const x=-73+rand()*146,z=-58+rand()*116;if(landDistance(x,z)<4||pathDistance(x,z)<2.5||pathDistance(x,z,decks)<2||buildings.some(b=>Math.abs(x-b.x)<b.w/2+3&&Math.abs(z-b.z)<b.d/2+3)||wildlife.some(w=>Math.hypot(w.x-x,w.z-z)<4)||Math.hypot(x-ice.x,z-ice.z)<10||trees.some(t=>Math.hypot(t.x-x,t.z-z)<3.3))continue;if(z>16&&x>-29&&x<43&&rand()<.9)continue;trees.push({x,z,scale:.85+rand()*.55,tint:Math.floor(rand()*4),angle:rand()*6.28});}
export const rocks=[];for(let n=0;n<130;n++){const x=-72+rand()*144,z=-56+rand()*112;if(Math.abs(landDistance(x,z))>3||pathDistance(x,z)<2.5||pathDistance(x,z,decks)<2.5||wildlife.some(w=>Math.hypot(w.x-x,w.z-z)<3)||Math.hypot(x-4,z-3)<5)continue;rocks.push({x,z,scale:.5+rand()*1.0,angle:rand()*6.28});}
export const solids=[...buildings.map(b=>({id:b.id,x:b.x,z:b.z,halfWidth:b.w/2+.25,halfDepth:b.d/2+.25})),{id:'ice-cave',x:63,z:-30,halfWidth:7,halfDepth:4.6},...trees.map((t,i)=>({id:`tree-${i}`,x:t.x,z:t.z,radius:.32*t.scale})),...rocks.filter(r=>landDistance(r.x,r.z)>.8).map((r,i)=>({id:`rock-${i}`,x:r.x,z:r.z,radius:.45*r.scale}))];
export function isAreaWalkable(x,z,r=.5){return Number.isFinite(x)&&Number.isFinite(z)&&x>bounds.minX+r&&x<bounds.maxX-r&&z>bounds.minZ+r&&z<bounds.maxZ-r&&!waterAt(x,z,r)&&solids.every(s=>s.halfWidth!=null?(Math.abs(x-s.x)>=s.halfWidth+r||Math.abs(z-s.z)>=s.halfDepth+r):Math.hypot(x-s.x,z-s.z)>=s.radius+r);}
export function isWildlifeWalkable(config,x,z){return config.medium==='water'?landDistance(x,z)<-.5&&!onDeck(x,z,-.28):isAreaWalkable(x,z,.32);}
export function safeAreaPosition(x=spawn.x,z=spawn.z){if(typeof x==='object'){z=x.z;x=x.x;}if(!Number.isFinite(x)||!Number.isFinite(z))return{...spawn};if(isAreaWalkable(x,z))return{x,z};for(let r=.5;r<180;r+=.5)for(let n=0;n<32;n++){const a=n*Math.PI/16,q={x:x+Math.cos(a)*r,z:z+Math.sin(a)*r};if(isAreaWalkable(q.x,q.z))return q;}return{...spawn};}
export function moveInArea(from,to){const dx=to.x-from.x,dz=to.z-from.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.08));let p={x:from.x,z:from.z};for(let i=0;i<n;i++){const q={x:p.x+dx/n,z:p.z+dz/n};if(isAreaWalkable(q.x,q.z))p=q;else if(isAreaWalkable(q.x,p.z))p={x:q.x,z:p.z};else if(isAreaWalkable(p.x,q.z))p={x:p.x,z:q.z};}return p;}
export const previewStops=Object.freeze([
 {id:'town',name:'작은 황토 거점',description:'남서쪽에 회복소·체육관·잡화점과 호수지기의 집만 모았습니다. 준비를 짧게 끝내고 넓은 초원과 호숫길로 나섭니다.',x:-47,z:34,walkX:-47,walkZ:39,zoom:2},
 {id:'lake',name:'분노의 호수·붉은 물결',description:'북쪽 절반을 크게 비운 호수. 짧은 관찰 목교 끝에서 붉은 갸라도스가 물안개 사이로 7초 동안 모습을 드러냅니다.',x:0,z:-17,walkX:4,walkZ:3,zoom:2},
 {id:'reed',name:'갈대밭과 얕은 물길',description:'동남쪽 갈대 여울에는 우파와 누오가 머뭅니다. 얕은 물에 남은 발자국과 짧은 나무길을 따라 물가를 가까이 살펴봅니다.',x:26,z:0,walkX:27,walkZ:-6,zoom:2},
 {id:'pine',name:'서늘한 소나무 호숫길',description:'서쪽 42번 길에서 이어지는 소나무숲. 수관 사이로 호수가 다시 보이고, 밤이면 야부엉과 옅은 안개가 분위기를 바꿉니다.',x:-51,z:-24,walkX:-51,walkZ:-16,zoom:2},
 {id:'overlook',name:'북쪽 물안개 전망터',description:'호수를 돌아 북동쪽 낮은 바위턱에 섭니다. 먼 황토 지붕과 갈대 물가, 붉은 물결의 자리를 한 풍경 안에 담습니다.',x:37,z:-41,walkX:40,walkZ:-44,zoom:2},
 {id:'ice',name:'얼음샛길·동쪽의 찬바람',description:'동쪽 암벽 틈에서 푸른 얼음빛과 흰 입김이 새어 나옵니다. 다음 검은먹 산악지대로 이어질 길목이며 이번에는 안쪽 얼음 회랑과 세 빛의 석실을 직접 탐험합니다.',x:63,z:-28,walkX:63,walkZ:-22,zoom:2},
]);
export const layout={bounds,spawn,lake,memory,ice,buildings,paths,decks,exits,landmarks,wildlife,trees,rocks,solids,previewStops,heightAt};

export const centers=Object.freeze([{id:'mahogany-center',name:'황토 포켓몬센터',x:-58,z:34.2}]);
export const iceEntrance=Object.freeze({x:63,z:-23,radius:3.4});
for(const w of wildlife)w.habitat=Object.freeze({minX:w.x-w.radius,maxX:w.x+w.radius,minZ:w.z-w.radius,maxZ:w.z+w.radius});
layout.centers=centers;layout.iceEntrance=iceEntrance;
export const MAHOGANY_LAYOUT=layout;
export const isMahoganyWalkable=isAreaWalkable;
export const safeMahoganyPosition=safeAreaPosition;
export const moveInMahogany=moveInArea;


// Preserve the approved houses, gym and every generated scenery position;
// the painted lake roads now take the same clear approaches as the player.
paths.find(p=>p.id==='west').points=[[-74,38],[-63,39],[-47,38],[-36,42.5],[-22,42.5],[-18,35],[-22,35]];
paths.find(p=>p.id==='south').points=[[-47,38],[-33,35],[-33,24],[-36,19],[-23,14],[-8,14],[4,13],[21,17],[39,10],[50,-3],[52,-21],[59,-22]];

// Apply pools after deterministic scenery generation; authored geometry stays exact.
applyHabitatDistribution('mahogany',wildlife);
