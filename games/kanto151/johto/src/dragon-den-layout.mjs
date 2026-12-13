// Persistent Dragon's Den geometry. No save, event, reward or account access.
export const bounds=Object.freeze({minX:-33,maxX:33,minZ:-35,maxZ:35});
export const spawn=Object.freeze({x:0,z:27});
export const chambers=Object.freeze([
 {id:'entry',name:'산바람 돌계단',x:0,z:23,rx:11,rz:11},
 {id:'water',name:'푸른 숨결 물회랑',x:0,z:1,rx:29,rz:19},
 {id:'shrine',name:'용의 작은 사당',x:0,z:-23,rx:18,rz:11},
]);
export const pond=Object.freeze({x:0,z:0,rx:18,rz:10,level:-.12});
export const memory=Object.freeze({x:-7,z:-3,walkX:0,walkZ:-17});
export const shrine=Object.freeze({x:0,z:-27,w:7,d:4.8,h:3.1,roof:0x668b91});
export const pillars=Object.freeze([[-23,0],[23,0],[-12,-22],[12,-22],[-7,23],[7,23]].map(([x,z],i)=>({id:`den-column-${i}`,x,z,radius:.7,height:4.1+i%3*.5})));
export const solids=Object.freeze([...pillars.map(p=>({id:p.id,x:p.x,z:p.z,radius:p.radius})),{id:'dragon-shrine',x:shrine.x,z:shrine.z,halfWidth:shrine.w/2+.15,halfDepth:shrine.d/2+.15}]);
export const inscriptions=Object.freeze([
 {id:'dragon-stone',title:'물결을 따르는 용 문양',body:'젖은 바위에 길게 이어진 용 문양이 남아 있습니다. 비늘을 새긴 홈 사이로 푸른 물빛이 움직이고, 작은 물방울 소리가 안쪽 사당까지 이어집니다.',x:-22,z:8,radius:2.8},
 {id:'dragon-falls',title:'벽 틈에서 내려오는 물소리',body:'암벽 높은 곳에서 가느다란 폭포가 물거울로 흘러듭니다. 물보라가 번지면 멀리 있는 돌참배길도 잠깐 안개 속으로 숨습니다. 차가운 바람은 밖의 산길과 연결되어 있습니다.',x:22,z:6,radius:2.8},
 {id:'dragon-shrine',title:'용의 작은 사당',body:'작은 목조 사당 앞에 둥근 돌과 빛바랜 천이 놓여 있습니다. 방울이 살짝 흔들릴 때마다 물회랑에 맑은 울림이 남습니다. 오래된 문양은 용과 물이 함께 숨 쉬던 시간을 조용히 전합니다.',x:0,z:-22.6,radius:2.8},
]);
export const wildlife=Object.freeze([
 {key:'den-crobat',speciesId:169,name:'크로뱃',x:3,z:17,radius:2.0,medium:'air',period:'night',place:'바깥바람이 들어오는 바위 천장'},
 {key:'den-dunsparce',speciesId:206,name:'노고치',x:-23,z:8,radius:1.8,medium:'ground',period:'both',place:'서쪽 마른 물가'},
 {key:'den-shuckle',speciesId:213,name:'단단지',x:23,z:7,radius:1.7,medium:'ground',period:'both',place:'동쪽 폭포 아래 돌턱'},
 {key:'den-donphan',speciesId:232,name:'코리갑',x:-16,z:-12,radius:1.8,medium:'ground',period:'both',place:'사당으로 이어지는 서쪽 바위길'},
 {key:'den-larvitar',speciesId:246,name:'애버라스',x:-4,z:25,radius:1.7,medium:'ground',period:'both',place:'입구의 마른 돌계단'},
 {key:'den-pupitar',speciesId:247,name:'데기라스',x:10,z:-21,radius:1.4,medium:'ground',period:'both',place:'작은 사당 동쪽 바위뜰'},
].map(w=>Object.freeze({...w,habitat:Object.freeze({minX:w.x-w.radius,maxX:w.x+w.radius,minZ:w.z-w.radius,maxZ:w.z+w.radius})})));
export const exits=Object.freeze([{id:'dragon-return',to:'blackthorn',title:'검은먹 산악지대 밖으로',x:0,z:31,direction:'south',automatic:false,interactionOnly:true}]);
export const landmarks=Object.freeze([{id:'entry',name:'산바람 돌계단',x:0,z:26},{id:'water',name:'푸른 숨결 물회랑',x:0,z:0},{id:'shrine',name:'용의 작은 사당',x:0,z:-23}]);
const inChambers=(x,z)=>chambers.some(r=>Math.hypot((x-r.x)/r.rx,(z-r.z)/r.rz)<=1+1e-8);
export function waterHeightAt(){return pond.level;}
export function pondDistance(x,z){return (Math.hypot((x-pond.x)/pond.rx,(z-pond.z)/pond.rz)-1)*Math.min(pond.rx,pond.rz);}
export function onCauseway(x,z,r=0){return Math.abs(x)<=2.2-r&&Math.abs(z)<=13;}
export function waterAt(x,z,r=0){return pondDistance(x,z)<r&&!onCauseway(x,z,r);}
export function heightAt(x,z){return Math.max(0,Math.min(.9,(z-23)*.09))+Math.max(0,Math.min(.35,(-z-17)*.04))+(onCauseway(x,z)?Math.max(0,1-Math.abs(z)/13)*.16:0);}
export function isDragonDenWalkable(x,z,r=.5){
 if(!Number.isFinite(x)||!Number.isFinite(z)||x<bounds.minX+r||x>bounds.maxX-r||z<bounds.minZ+r||z>bounds.maxZ-r||!inChambers(x,z)||waterAt(x,z,r))return false;
 for(let i=0;i<16;i++){const a=i*Math.PI/8;if(!inChambers(x+Math.cos(a)*r,z+Math.sin(a)*r))return false;}
 return solids.every(s=>s.radius!=null?Math.hypot(x-s.x,z-s.z)>=s.radius+r:Math.abs(x-s.x)>=s.halfWidth+r||Math.abs(z-s.z)>=s.halfDepth+r);
}
export function isWildlifeWalkable(config,x,z){return config.medium==='water'?pondDistance(x,z)<-.7&&!onCauseway(x,z,-.3):isDragonDenWalkable(x,z,.27);}
export function safeDragonDenPosition(x=spawn.x,z=spawn.z){if(typeof x==='object'){z=x.z;x=x.x;}if(!Number.isFinite(x)||!Number.isFinite(z))return {...spawn};if(isDragonDenWalkable(x,z))return{x,z};let best={...spawn},distance=Infinity;for(let nz=-34.5;nz<=34.5;nz+=.4)for(let nx=-32.5;nx<=32.5;nx+=.4){const d=(nx-x)**2+(nz-z)**2;if(d<distance&&isDragonDenWalkable(nx,nz)){best={x:nx,z:nz};distance=d;}}return best;}
export function moveInDragonDen(from,to){const dx=to.x-from.x,dz=to.z-from.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.08));let p={x:from.x,z:from.z};for(let i=0;i<n;i++){const q={x:p.x+dx/n,z:p.z+dz/n};if(isDragonDenWalkable(q.x,q.z))p=q;else if(isDragonDenWalkable(q.x,p.z))p={x:q.x,z:p.z};else if(isDragonDenWalkable(p.x,q.z))p={x:p.x,z:q.z};}return p;}
export const previewStops=Object.freeze([{id:'entry',name:'산바람 돌계단',x:0,z:26,walkX:0,walkZ:27},{id:'water',name:'푸른 숨결 물회랑',x:0,z:0,walkX:-21,walkZ:6},{id:'shrine',name:'용의 작은 사당',x:0,z:-23,walkX:0,walkZ:-21},{id:'falls',name:'물보라의 동쪽 돌턱',x:24,z:-3,walkX:22,walkZ:6},{id:'memory',name:'푸른 숨결의 자리',x:memory.x,z:memory.z,walkX:memory.walkX,walkZ:memory.walkZ}]);
export const DRAGON_DEN_LAYOUT={bounds,spawn,chambers,pond,memory,shrine,pillars,solids,inscriptions,wildlife,landmarks,exits,previewStops,heightAt};
export const layout=DRAGON_DEN_LAYOUT;

export const DRAGON_LAYOUT=DRAGON_DEN_LAYOUT;
export const isDragonWalkable=isDragonDenWalkable;
export const moveInDragon=moveInDragonDen;
export const safeDragonPosition=safeDragonDenPosition;
