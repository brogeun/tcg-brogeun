import {applyHabitatDistribution} from './habitat-distribution.mjs';
// Native Area 01 terrain, promoted from the approved local composition.
// Pure data and movement only; no save, account or production travel imports.
export const bounds = Object.freeze({minX:-76,maxX:76,minZ:-58,maxZ:56});
export const shoreLinks=Object.freeze([{id:'west-pier-approach',points:[[-62,20],[-65,25]],width:3}]);
let shoreLinksEnabled=false;
export const spawn = Object.freeze({x:53,z:31});
export const paths = [
  {id:'route29',name:'29번 초원길',width:4.2,points:[[56,0],[43,-1],[29,-6],[15,-9],[2,-7],[-12,-2],[-28,1],[-44,7],[-57,9]]},
  {id:'arrival',width:3.8,points:[[53,41],[53,30],[50,22],[47,14],[49,6],[56,0]]},
  {id:'village',width:3.0,points:[[40,12],[47,14],[61,14],[63,9]]},
  {id:'lab',width:3.0,points:[[55,-5],[55,0],[49,6],[47,14]]},
  {id:'violet',width:3.5,points:[[-44,7],[-47,-3],[-49,-16],[-52,-28],[-55,-40],[-55,-54]]},
  {id:'blackthorn',width:3.2,points:[[43,-1],[45,-12],[50,-24],[55,-36],[56,-52]]},
  {id:'shore',width:2.8,points:[[-57,9],[-54,17],[-46,22],[-32,23],[-16,20],[-4,20],[8,25],[25,28],[39,26],[50,22]]},
  {id:'grove',width:2.2,points:[[-12,-2],[-15,-13],[-13,-25],[-4,-30],[7,-31],[17,-24],[22,-15],[29,-6]]},
  {id:'flowers',width:2.1,points:[[-28,1],[-33,-7],[-34,-16],[-27,-23],[-13,-25]]},
  {id:'pond',width:2.0,points:[[2,-7],[4,3],[6,10],[4,20]]},
  {id:'west-pier',width:3.0,points:[[-54,17],[-61,20],[-65,25],[-65,33]]},
];
export const buildings = [
  {id:'lab',name:'공박사 연구소',kind:'lab',x:55,z:-10,w:10,d:7,h:5,roof:0x4f9d8c},
  {id:'newbark-house1',name:'연두마을 · 바닷바람 집',kind:'house',x:63,z:6,w:6.2,d:5,h:3,roof:0x4e9ca6},
  {id:'newbark-house2',name:'연두마을 · 풀빛 집',kind:'house',x:39,z:7,w:6.1,d:4.8,h:3,roof:0x73a887},
  {id:'center',name:'무궁 해안마을 · 포켓몬센터',kind:'center',x:-56,z:3,w:8.1,d:6,h:3.6,roof:0xd58678},
  {id:'cherrygrove-house',name:'무궁 해안마을 · 안내인의 집',kind:'house',x:-48,z:13,w:5.7,d:4.5,h:2.8,roof:0x6297a2},
];

export const exits = [
  {id:'violet',to:2,title:'② 도라지 유적지대',x:-55,z:-53,direction:'북서쪽'},
  {id:'blackthorn',to:8,title:'⑧ 검은먹 산악지대 · 후반 복귀길',x:56,z:-51,direction:'북동쪽'},
];
export const landmarks = [
  {id:'dawn',name:'새벽물길 선착장',kind:'harbor',x:53,z:35},
  {id:'lighthouse',name:'아침빛 작은 등대',kind:'lighthouse',x:66,z:28},
  {id:'newbark',name:'연두마을 작은 거점',kind:'town',x:49,z:6},
  {id:'lab',name:'공박사 연구소',kind:'lab',x:55,z:-5.1},
  {id:'cherrygrove',name:'무궁 해안마을',kind:'town',x:-54,z:10},
  {id:'meadow',name:'바람결 메리프 초원',kind:'habitat',x:3,z:-2},
  {id:'grove',name:'부우부 그늘숲',kind:'habitat',x:-4,z:-31},
  {id:'flowers',name:'레디바 꽃언덕',kind:'habitat',x:-31,z:-16},
  {id:'pond',name:'우파 물가',kind:'habitat',x:18,z:14},
  {id:'shore',name:'조개빛 해안 산책길',kind:'shore',x:-9,z:23},
];
export const wildlife = [
  {key:'sentret1',speciesId:161,x:34,z:-13,radius:4.5,habitat:'풀숲',label:'꼬리선'},
  {key:'sentret2',speciesId:161,x:25,z:1,radius:4,habitat:'풀숲',label:'꼬리선'},
  {key:'mareep1',speciesId:179,x:4,z:-1,radius:5.5,habitat:'초원',label:'메리프'},
  {key:'mareep2',speciesId:179,x:-4,z:6,radius:5,habitat:'초원',label:'메리프'},
  {key:'mareep3',speciesId:179,x:12,z:-15,radius:4,habitat:'초원',label:'메리프'},
  {key:'hoothoot1',speciesId:163,x:-5,z:-32,radius:3.8,habitat:'숲그늘',label:'부우부'},
  {key:'hoothoot2',speciesId:163,x:10,z:-30,radius:3.3,habitat:'숲그늘',label:'부우부'},
  {key:'ledyba1',speciesId:165,x:-33,z:-16,radius:4.2,habitat:'꽃밭',label:'레디바'},
  {key:'ledyba2',speciesId:165,x:-25,z:-12,radius:4.0,habitat:'꽃밭',label:'레디바'},
  {key:'hoppip1',speciesId:187,x:-20,z:10,radius:4.2,habitat:'초원',label:'통통코'},
  {key:'wooper1',speciesId:194,x:8.5,z:14.3,radius:2.5,habitat:'물가',label:'우파'},
  {key:'wooper2',speciesId:194,x:20,z:22.3,radius:2.0,habitat:'물가',label:'우파'},
];

export function coastAt(x) {
  return 29 + 4.1*Math.sin(x*.061+.3) + 2.4*Math.sin(x*.137+1.1)
    + 7*Math.exp(-(((x-59)/15)**2)) - 6*Math.exp(-(((x+63)/11)**2));
}
const pond = {id:'wooper-pond',x:18,z:14,rx:8.4,rz:6.3};
const oceanOutline=[[-82,64],[82,64],[82,coastAt(76)]];
for(let x=76;x>=-76;x-=2)oceanOutline.push([x,coastAt(x)]);
oceanOutline.push([-82,coastAt(-76)]);
export const water=[{...pond,kind:'ellipse'},{id:'sea',kind:'poly',points:oceanOutline}];

const distanceSegment=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],q=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-dx*q,z-a[1]-dz*q);};
export function pathDistance(x,z){let best=Infinity;for(const p of paths)for(let i=1;i<p.points.length;i++)best=Math.min(best,distanceSegment(x,z,p.points[i-1],p.points[i])-p.width/2);return best;}
export function waterAt(x,z,r=0){return z>coastAt(x)-r||((x-pond.x)/(pond.rx+r))**2+((z-pond.z)/(pond.rz+r))**2<1;}
export function onShoreLink(x,z,r=0){return shoreLinksEnabled&&shoreLinks.some(link=>{const[a,b]=link.points,dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),along=((x-a[0])*dx+(z-a[1])*dz)/length,across=Math.abs((x-a[0])*dz-(z-a[1])*dx)/length;return along>=r&&along<=length-r&&across<=link.width/2-r;});}
export function onPier(x,z,r=0){return (Math.abs(x-53)<=2-r&&z>=30&&z<=48-r)||(Math.abs(x+65)<=1.7-r&&z>=23&&z<=34-r)||onShoreLink(x,z,r);}
export function heightAt(x,z){
  if(onPier(x,z,-.5))return .15;
  let h=.22 + .22*Math.sin(x*.073)*Math.cos(z*.09)
    + 1.2*Math.exp(-(((x+29)/17)**2)-((z+18)/17)**2)
    + .75*Math.exp(-(((x-24)/19)**2)-((z+28)/15)**2)
    + Math.max(0,-z-37)*.20;
  // Lowland paths, small villages and the shore remain easy to walk.
  const pd=pathDistance(x,z);h*=.42+.58*Math.max(0,Math.min(1,pd/4));
  h*=Math.max(.13,Math.min(1,(coastAt(x)-z)/7));
  for(const b of buildings){const d=Math.hypot((x-b.x)/(b.w*.9),(z-b.z)/(b.d*.9));h*=.18+.82*Math.max(0,Math.min(1,d-1));}
  const pondDistance=((x-pond.x)/pond.rx)**2+((z-pond.z)/pond.rz)**2;
  if(pondDistance<1.2)h=h*Math.max(0,Math.min(1,(pondDistance-.82)/.38))-.48*Math.max(0,Math.min(1,(1.12-pondDistance)/.28));
  return h;
}

function random(seed){let n=seed>>>0;return()=>{n=(1664525*n+1013904223)>>>0;return n/4294967296;};}
const rand=random(290017),trees=[];
const buildingClear=(x,z,extra=0)=>buildings.every(b=>Math.abs(x-b.x)>b.w/2+extra||Math.abs(z-b.z)>b.d/2+extra);
function treeCandidate(x,z,scale=1,kind='broadleaf'){
  if(x<-74||x>74||z<-56||z>coastAt(x)-5||waterAt(x,z,2)||pathDistance(x,z)<2.4||!buildingClear(x,z,3.4)||landmarks.some(l=>Math.hypot(x-l.x,z-l.z)<4.5)||wildlife.some(l=>Math.hypot(x-l.x,z-l.z)<3.2)||trees.some(t=>Math.hypot(x-t.x,z-t.z)<2.25))return;
  trees.push({x,z,scale,kind,tint:Math.floor(rand()*5),angle:rand()*Math.PI*2});
}
// Irregular edge forests leave a broad clear centre, with pockets of shade inside.
for(let i=0;i<1000;i++){
 const x=-74+rand()*148,z=-56+rand()*89;
 const edge=Math.min(74-Math.abs(x),z+56),grove=Math.hypot((x+1)/1.45,z+35);
 const density=edge<9?.90:grove<16?.65:((x<-33&&z<-4)||(x>31&&z<-22))?.45:.035;
 if(rand()<density)treeCandidate(x,z,.92+rand()*.47,z<-35&&rand()>.5?'fir':'broadleaf');
}
export {trees};
export const rocks=[];
for(let i=0;i<90;i++){
 const x=-74+rand()*148,z=i<52?coastAt(x)+1.2+rand()*5:-56+rand()*7;
 if(pathDistance(x,z)<2.0||onPier(x,z,-4)||Math.hypot(x-66,z-28)<5)continue;
 rocks.push({x,z,scale:.65+rand()*1.5,angle:rand()*6.28});
}
export const solids=[
 ...buildings.map(b=>({id:b.id,x:b.x,z:b.z,halfWidth:b.w/2+.25,halfDepth:b.d/2+.25})),
 {id:'lighthouse',x:66,z:28,radius:2.1},
 {id:'garden-fence-1',x:39.5,z:14,halfWidth:3.5,halfDepth:.09},
 {id:'garden-fence-2',x:62.5,z:-15,halfWidth:3.5,halfDepth:.09},
 {id:'garden-fence-3',x:-58,z:-1,halfWidth:3,halfDepth:.09},
 {id:'garden-fence-4',x:-44,z:17.5,halfWidth:.09,halfDepth:1.5},
 {id:'bench-east',x:43,z:28,halfWidth:1.2,halfDepth:.4},
 {id:'bench-west',x:-41,z:25,halfWidth:1.2,halfDepth:.4},
 {id:'bench-central',x:-10,z:22,halfWidth:1.2,halfDepth:.4},
 {id:'chart-table',x:47,z:19,halfWidth:1.1,halfDepth:.7},
 ...[[49.8,28],[56.3,30],[-61,21],[45,14]].map(([x,z],i)=>({id:`lamp-${i}`,x,z,radius:.15})),
 ...trees.map((t,i)=>({id:`tree-${i}`,x:t.x,z:t.z,radius:.43*t.scale})),
 ...rocks.filter(t=>t.z<coastAt(t.x)-.3).map((t,i)=>({id:`rock-${i}`,x:t.x,z:t.z,radius:.62*t.scale})),
];
export function isAreaWalkable(x,z,r=.5){
 if(!Number.isFinite(x)||!Number.isFinite(z)||x<bounds.minX+r||x>bounds.maxX-r||z<bounds.minZ+r||z>bounds.maxZ-r)return false;
 if(waterAt(x,z,r)&&!onPier(x,z,r))return false;
 return solids.every(s=>s.halfWidth!=null?(Math.abs(x-s.x)>=s.halfWidth+r||Math.abs(z-s.z)>=s.halfDepth+r):Math.hypot(x-s.x,z-s.z)>=s.radius+r);
}
export function safeAreaPosition(x=spawn.x,z=spawn.z){
 if(typeof x==='object'){z=x.z;x=x.x;}
 if(!Number.isFinite(x)||!Number.isFinite(z))return {...spawn};
 if(isAreaWalkable(x,z))return {x,z};
 for(let radius=.5;radius<180;radius+=.5)for(let k=0;k<32;k++){const a=k*Math.PI/16,nx=x+Math.cos(a)*radius,nz=z+Math.sin(a)*radius;if(isAreaWalkable(nx,nz))return {x:nx,z:nz};}
 return {...spawn};
}
export function moveInArea(from,to){
 const dx=to.x-from.x,dz=to.z-from.z,length=Math.hypot(dx,dz),n=Math.max(1,Math.ceil(length/.32));let p={x:from.x,z:from.z};
 for(let i=1;i<=n;i++){const q={x:p.x+dx/n,z:p.z+dz/n};if(isAreaWalkable(q.x,q.z))p=q;else if(isAreaWalkable(q.x,p.z))p={x:q.x,z:p.z};else if(isAreaWalkable(p.x,q.z))p={x:p.x,z:q.z};}
 return p;
}
export const previewStops = [
 {id:'arrival',name:'새벽물길 선착장',description:'따뜻한 아침빛, 나무 부두와 작은 등대. 첫 도착은 남동쪽 해안에서 시작합니다.',x:56,z:31,walkX:53,walkZ:31,zoom:1.8},
 {id:'newbark',name:'연두마을 작은 거점',description:'공박사 연구소와 두 집만 남긴 작은 정착지. 문 앞에서 바로 넓은 초원길로 나갑니다.',x:51,z:3,walkX:55,walkZ:-4.9,zoom:1.7},
 {id:'meadow',name:'바람결 메리프 초원',description:'가장 넓게 비운 중앙 들판. 작은 무리를 찾아 길 밖으로 자유롭게 돌아다닙니다.',x:2,z:-1,walkX:1,walkZ:1,zoom:1.6},
 {id:'cherrygrove',name:'무궁 해안마을',description:'센터와 안내인의 집, 작은 부두가 모인 서쪽 거점. 해안 산책길과 북쪽 길이 이어집니다.',x:-52,z:13,walkX:-56,walkZ:7.3,zoom:1.7},
 {id:'pond',name:'우파 물가',description:'초원에서 한 걸음 벗어나 만나는 얕은 연못. 갈대와 조약돌 사이에 우파가 머뭅니다.',x:17,z:15,walkX:8.1,walkZ:14,zoom:2.0},
 {id:'grove',name:'부우부 그늘숲',description:'북쪽 숲은 굽은 샛길과 그늘을 살렸습니다. 밤에는 부우부를 중심으로 분위기가 바뀝니다.',x:-2,z:-30,walkX:-4,walkZ:-29.5,zoom:1.8},
];
for(const w of wildlife){w.name=w.label;w.place=w.habitat==='물가'?'우파 물가':w.habitat==='숲그늘'?'부우부 그늘숲':w.habitat==='꽃밭'?'레디바 꽃언덕':'바람결 초원';w.period=w.speciesId===163?'night':w.speciesId===165?'day':'both';w.habitatLabel=w.habitat;w.habitat=Object.freeze({minX:w.x-w.radius,maxX:w.x+w.radius,minZ:w.z-w.radius,maxZ:w.z+w.radius});}
export const layout = {bounds,spawn,paths,solids,water,landmarks,wildlife,exits,buildings,trees,rocks,heightAt,coastAt,previewStops};
export const COASTAL_LAYOUT = layout;
export const isCoastalWalkable = isAreaWalkable;
export const moveInCoastal = moveInArea;
export const safeCoastalPosition = safeAreaPosition;

// The angled wooden approach is enabled after scenery generation so original
// tree/rock positions and all pre-existing safe coordinates are preserved.
shoreLinksEnabled=true;
layout.shoreLinks=shoreLinks;
paths.find(p=>p.id==='west-pier').points=[[-54,17],[-61,20],[-62,20],[-65,25],[-65,33]];

// Apply pools after deterministic scenery generation; authored geometry stays exact.
applyHabitatDistribution('wakaba',wildlife);
