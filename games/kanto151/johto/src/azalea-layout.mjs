import {applyHabitatDistribution} from './habitat-distribution.mjs';
// Native Area 03. Pure terrain and movement; no campaign or save state.
export const bounds=Object.freeze({minX:-75,maxX:75,minZ:-60,maxZ:60});
export const spawn=Object.freeze({x:61,z:-35});
export const shrine=Object.freeze({x:-50,z:-37,interactionX:-50,interactionZ:-30});
export const storySites=Object.freeze({shrine:Object.freeze([-50,-30]),past:Object.freeze([-30,27]),present:Object.freeze([-1,16]),future:Object.freeze([18,31])});
export const mirror=Object.freeze({x:-47,z:-23,rx:8.1,rz:4.4});
export const bridges=[
 {id:'main-bridge',points:[[1.5,7.2],[-13,-1.5]],width:3.7},
 {id:'south-bridge',points:[[0,29],[-13,29]],width:3.1},
];
export const paths=[
 {id:'entry',width:3.7,points:[[67,-50],[63,-42],[60,-31],[56,-17],[52,-3],[45,9],[34,17],[20,17],[9,12],[1.5,7.2],[-13,-1.5],[-24,-9],[-35,-18],[-42,-29],[-50,-30]]},
 {id:'village',width:3.0,points:[[43,-1],[52,-3],[62,-1],[63,10],[60,17],[49,18],[43,12],[45,9]]},
 {id:'well',width:2.4,points:[[56,-17],[48,-17],[40,-16]]},
 {id:'center',width:2.4,points:[[62,-1],[62,3]]},
 {id:'artisan',width:2.4,points:[[43,-1],[43,-6.5]]},
 {id:'house',width:2.2,points:[[60,17],[60,24]]},
 {id:'north',width:3.0,points:[[9,12],[10,0],[12,-13],[13,-27],[10,-40],[8,-56]]},
 {id:'meadow',width:2.0,points:[[34,17],[33,30],[23,39],[9,43],[-1,38],[-5,29],[-13,29],[-24,29],[-32,22],[-35,8],[-24,-9]]},
 {id:'shrine-loop',width:2.2,points:[[-35,-18],[-36,-29],[-42,-37],[-50,-43],[-59,-39],[-62,-30],[-59,-19],[-49,-16],[-37,-18],[-35,-18]]},
 {id:'mirror',width:1.6,points:[[-50,-30],[-58,-28],[-59,-22],[-55,-17],[-49,-16]]},
];
export const buildings=[
 {id:'center',name:'고동 포켓몬센터',kind:'center',x:62,z:7,w:8.1,d:6.4,h:3.8,roof:0xb87769},
 {id:'artisan',name:'규토리 볼 장인의 집',kind:'artisan',x:43,z:-11,w:7.8,d:6.2,h:3.2,roof:0x8d7254},
 {id:'house1',name:'숲빛 지붕 집',kind:'house',x:60,z:28,w:6.3,d:5.4,h:3.0,roof:0x708d72},
 {id:'house2',name:'야돈우물 관리인의 집',kind:'house',x:47,z:23,w:6.1,d:5.2,h:2.8,roof:0x8e9872},
];
export const well=Object.freeze({x:40,z:-17,radius:2.1});
export const logs=[
 {id:'old-log',x:-23,z:21,length:7.8,angle:.23,radius:.72},
 {id:'stream-log',x:-13,z:43,length:6.1,angle:-.45,radius:.58},
 {id:'grove-log',x:-40,z:-5,length:5.7,angle:.7,radius:.58},
];
export const landmarks=[
 {id:'shrine',name:'세레비 사당',kind:'shrine',x:-50,z:-37,labelY:7.2},
 {id:'mirror',name:'시간을 비추는 물거울',kind:'water',x:-47,z:-23,labelY:1.4},
 {id:'village',name:'작은 고동마을',kind:'town',x:54,z:9,labelY:4.5},
 {id:'well',name:'야돈우물',kind:'well',x:40,z:-17,labelY:3.7},
 {id:'forest',name:'너도밤나무숲',kind:'habitat',x:-15,z:3,labelY:3},
 {id:'meadow',name:'햇살이 머무는 빈터',kind:'habitat',x:18,z:34,labelY:2.4},
 {id:'roots',name:'오래된 나무의 뿌리',kind:'habitat',x:-24,z:26,labelY:2.5},
];
export const exits=[
 {id:'violet',to:2,title:'② 도라지 유적지대 · 동굴길',x:67,z:-49,direction:'동북쪽'},
 {id:'goldenrod',to:4,title:'④ 금빛·자연공원',x:8,z:-56,direction:'북쪽'},
];
export const wildlife=[
 {key:'ledyba1',speciesId:165,x:19,z:32,radius:4,name:'레디바',place:'햇살 꽃빈터',period:'day'},
 {key:'ledyba2',speciesId:165,x:28,z:28,radius:3.6,name:'레디바',place:'햇살 꽃빈터',period:'day'},
 {key:'spinarak1',speciesId:167,x:-26,z:9,radius:3.2,name:'페이검',place:'그늘진 이끼길',period:'night'},
 {key:'spinarak2',speciesId:167,x:-35,z:2,radius:3.1,name:'페이검',place:'그늘진 이끼길',period:'night'},
 {key:'hoppip1',speciesId:187,x:9,z:39,radius:4,name:'통통코',place:'바람 드는 풀밭',period:'day'},
 {key:'hoppip2',speciesId:187,x:1,z:33,radius:3.4,name:'통통코',place:'바람 드는 풀밭',period:'day'},
 {key:'hoothoot1',speciesId:163,x:-28,z:-20,radius:3.3,name:'부우부',place:'깊은 숲 나무그늘',period:'night'},
 {key:'hoothoot2',speciesId:163,x:-19,z:-37,radius:3.1,name:'부우부',place:'깊은 숲 나무그늘',period:'night'},
 {key:'heracross1',speciesId:214,x:-30,z:28,radius:3.0,name:'헤라크로스',place:'오래된 나무뿌리',period:'both'},
 {key:'heracross2',speciesId:214,x:-18,z:24,radius:3.0,name:'헤라크로스',place:'오래된 나무뿌리',period:'both'},
 {key:'wooper1',speciesId:194,x:-1,z:17,radius:2.0,name:'우파',place:'얕은 숲 시내',period:'both'},
 {key:'wooper2',speciesId:194,x:-10,z:15,radius:1.8,name:'우파',place:'얕은 숲 시내',period:'both'},
];
export function streamAt(z){return -9+6*Math.sin(z*.075+.3);}
export function streamWidth(z){return 2.5+.45*Math.cos(z*.12);}
const segmentDistance=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);};
export function pathDistance(x,z){let d=Infinity;for(const p of paths)for(let i=1;i<p.points.length;i++)d=Math.min(d,segmentDistance(x,z,p.points[i-1],p.points[i])-p.width/2);return d;}
export function onBridge(x,z,r=0){return bridges.some(b=>segmentDistance(x,z,b.points[0],b.points[1])<b.width/2-r);}
export function mirrorAt(x,z,r=0){return ((x-mirror.x)/(mirror.rx+r))**2+((z-mirror.z)/(mirror.rz+r))**2<1;}
export function waterAt(x,z,r=0){return Math.abs(x-streamAt(z))<streamWidth(z)/2+r||mirrorAt(x,z,r);}
export function heightAt(x,z){
 if(onBridge(x,z,-.1))return .6;
 let h=.27+.32*Math.sin(x*.057+.4)*Math.cos(z*.067)+1.65*Math.exp(-(((x+48)/20)**2)-((z+33)/18)**2)+1.15*Math.exp(-(((x+24)/17)**2)-((z-24)/16)**2)+.65*Math.exp(-(((x-17)/21)**2)-((z-32)/21)**2);
 h*=.43+.57*Math.max(0,Math.min(1,pathDistance(x,z)/3.5));
 const sd=Math.abs(x-streamAt(z))-streamWidth(z)/2;h=h*Math.max(0,Math.min(1,(sd+.8)/2.5))-.38*Math.max(0,Math.min(1,(.6-sd)/1.5));
 const md=((x-mirror.x)/mirror.rx)**2+((z-mirror.z)/mirror.rz)**2;if(md<1.4)h=h*Math.max(0,Math.min(1,(md-.7)/.7))-.42*Math.max(0,Math.min(1,(1.2-md)/.45));
 for(const b of buildings){const d=Math.hypot((x-b.x)/(b.w*.9),(z-b.z)/(b.d*.9));h*=.2+.8*Math.max(0,Math.min(1,d-1));}
 return h;
}
let seed=301810;const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
export const trees=[];
for(let i=0;i<2300;i++){
 const x=-74+rand()*148,z=-59+rand()*118,edge=Math.min(74-Math.abs(x),59-Math.abs(z)),shrineDistance=Math.hypot((x+49)/1.12,z+31),meadowDistance=Math.hypot((x-16)/1.45,z-34);
 const density=edge<7?.85:shrineDistance<19?.03:meadowDistance<18?.035:(x>34&&z>-28&&z<36)?.015:.38;
 if(rand()>density||waterAt(x,z,2)||onBridge(x,z,-3)||pathDistance(x,z)<2||Math.hypot(x-shrine.x,z-shrine.z)<8||Math.hypot(x-well.x,z-well.z)<5||buildings.some(b=>Math.abs(x-b.x)<b.w/2+3&&Math.abs(z-b.z)<b.d/2+3)||wildlife.some(w=>Math.hypot(x-w.x,z-w.z)<3.6)||logs.some(l=>Math.hypot(x-l.x,z-l.z)<l.length*.55)||trees.some(t=>Math.hypot(x-t.x,z-t.z)<2.7))continue;
 trees.push({x,z,scale:1.0+rand()*.65,tint:Math.floor(rand()*5),angle:rand()*6.28,kind:rand()>.83?'old':'broadleaf'});
}
export const rocks=[];
for(let i=0;i<95;i++){
 const z=-56+rand()*112,x=i<60?streamAt(z)+(i%2?1:-1)*(streamWidth(z)/2+.5+rand()):(-69+rand()*138);
 if(pathDistance(x,z)<1.6||onBridge(x,z,-2)||mirrorAt(x,z,2)||Math.hypot(x-shrine.x,z-shrine.z)<8||wildlife.some(w=>Math.hypot(x-w.x,z-w.z)<2.5)||buildings.some(b=>Math.abs(x-b.x)<b.w&&Math.abs(z-b.z)<b.d))continue;
 rocks.push({x,z,scale:.45+rand()*.9,angle:rand()*6.28});
}
export const solids=[
 ...buildings.map(b=>({id:b.id,x:b.x,z:b.z,halfWidth:b.w/2+.18,halfDepth:b.d/2+.18})),
 {id:'shrine',x:shrine.x,z:shrine.z,halfWidth:3.6,halfDepth:2.8},
 {id:'well',x:well.x,z:well.z,radius:2.25},
 ...trees.map((t,i)=>({id:`tree-${i}`,x:t.x,z:t.z,radius:.36*t.scale})),
 ...rocks.filter(r=>!waterAt(r.x,r.z)).map((r,i)=>({id:`rock-${i}`,x:r.x,z:r.z,radius:.58*r.scale})),
 ...logs.map(l=>({id:l.id,x:l.x,z:l.z,halfWidth:l.length*.48,halfDepth:l.radius*.7})),
];
export function isAreaWalkable(x,z,r=.5){
 if(!Number.isFinite(x)||!Number.isFinite(z)||x<bounds.minX+r||x>bounds.maxX-r||z<bounds.minZ+r||z>bounds.maxZ-r)return false;
 if(waterAt(x,z,r)&&!onBridge(x,z,r))return false;
 return solids.every(s=>s.halfWidth!=null?(Math.abs(x-s.x)>=s.halfWidth+r||Math.abs(z-s.z)>=s.halfDepth+r):Math.hypot(x-s.x,z-s.z)>=s.radius+r);
}
export function safeAreaPosition(x=spawn.x,z=spawn.z){
 if(typeof x==='object'){z=x.z;x=x.x;}if(!Number.isFinite(x)||!Number.isFinite(z))return {...spawn};if(isAreaWalkable(x,z))return{x,z};
 for(let r=.5;r<180;r+=.5)for(let k=0;k<32;k++){const a=k*Math.PI/16,nx=x+Math.cos(a)*r,nz=z+Math.sin(a)*r;if(isAreaWalkable(nx,nz))return{x:nx,z:nz};}return {...spawn};
}
export function moveInArea(from,to){const dx=to.x-from.x,dz=to.z-from.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.32));let p={x:from.x,z:from.z};for(let i=0;i<n;i++){const q={x:p.x+dx/n,z:p.z+dz/n};if(isAreaWalkable(q.x,q.z))p=q;else if(isAreaWalkable(q.x,p.z))p={x:q.x,z:p.z};else if(isAreaWalkable(p.x,q.z))p={x:p.x,z:q.z};}return p;}
export const previewStops=[
 {id:'village',name:'작은 고동마을',description:'센터와 볼 장인의 집, 두 채의 집을 동쪽 입구에 모았습니다. 마을을 벗어나면 맵 대부분이 너도밤나무숲입니다.',x:53,z:8,walkX:62,walkZ:2.8,zoom:2.0},
 {id:'well',name:'야돈우물',description:'고동의 오래된 돌우물과 볼 장인의 작은 집. 마을의 이야기를 짧게 만나고 다시 숲으로 향합니다.',x:42,z:-14,walkX:36,walkZ:-16.5,zoom:2.0},
 {id:'meadow',name:'햇살 꽃빈터',description:'수관이 열리는 넓은 숲속 빈터. 풀과 꽃 사이로 레디바와 통통코가 바람을 따라 움직입니다.',x:18,z:33,walkX:18,walkZ:31,zoom:1.9},
 {id:'roots',name:'오래된 나무뿌리',description:'이끼 바위와 쓰러진 나무를 돌아가면 헤라크로스가 머무는 넓은 그늘 풀밭이 나옵니다.',x:-23,z:26,walkX:-30,walkZ:27,zoom:2.0},
 {id:'stream',name:'숲을 가르는 얕은 시내',description:'부드러운 흙길과 작은 나무다리. 투명한 물과 조약돌을 따라가면 물가에서 쉬는 우파를 만납니다.',x:-7,z:13,walkX:-1,walkZ:16,zoom:2.0},
 {id:'shrine',name:'세레비 사당·물거울',description:'숲 깊숙이 남은 오래된 나무 사당. 반딧불과 물거울 사이에서 잠깐 스쳐 가는 시간의 잔상을 관찰합니다.',x:-49,z:-30,walkX:-50,walkZ:-30,zoom:2.2},
];
export const layout={bounds,spawn,shrine,mirror,bridges,paths,buildings,well,logs,trees,rocks,solids,landmarks,exits,wildlife,previewStops,heightAt,streamAt,streamWidth};
for(const w of wildlife)w.habitat=Object.freeze({minX:w.x-w.radius,maxX:w.x+w.radius,minZ:w.z-w.radius,maxZ:w.z+w.radius});
layout.storySites=storySites;
export const AZALEA_LAYOUT=layout;
export const isAzaleaWalkable=isAreaWalkable;
export const moveInAzalea=moveInArea;
export const safeAzaleaPosition=safeAreaPosition;

// Bend the visible roads around the centre and the shrine's water mirror.
// Scenery is already authored, so this never changes its deterministic seed.
paths.find(p=>p.id==='village').points=[[43,-1],[52,-3],[56,-1],[55,7],[55,13],[61,14],[60,17],[49,18],[43,12],[45,9]];
paths.find(p=>p.id==='entry').points=[[67,-50],[63,-42],[60,-31],[56,-17],[52,-3],[45,9],[34,17],[20,17],[9,12],[1.5,7.2],[-13,-1.5],[-24,-9],[-35,-18],[-35,-29],[-42,-31],[-50,-30]];

// Apply pools after deterministic scenery generation; authored geometry stays exact.
applyHabitatDistribution('ilex',wildlife);
