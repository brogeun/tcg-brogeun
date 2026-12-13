// Persistent Ice Path geography. This module has no storage, reward or campaign access.
export const bounds=Object.freeze({minX:-32,maxX:32,minZ:-32,maxZ:32});
export const spawn=Object.freeze({x:0,z:24});
export const rooms=Object.freeze([
 {id:'entry',name:'바깥빛 눈계단',minX:-12,maxX:12,minZ:8,maxZ:31},
 {id:'mirror',name:'푸른 얼음거울 회랑',minX:-27,maxX:12,minZ:-13,maxZ:16},
 {id:'crystal',name:'눈빛 결정의 석실',minX:-8,maxX:31,minZ:-29,maxZ:-4},
]);
export const pools=Object.freeze([
 {id:'frozen-mirror',x:-15,z:0,halfWidth:5,halfDepth:6},
 {id:'deep-ice',x:15,z:-14,halfWidth:5,halfDepth:4},
]);
export const pillars=Object.freeze([[-8.4,22],[8.4,22],[-23,9],[-23,-9],[8,-23],[27,-15]].map(([x,z],i)=>({id:`ice-pillar-${i}`,x,z,radius:.75,height:4.7+i%3*.5})));
export const solids=pillars.map(p=>({id:p.id,x:p.x,z:p.z,radius:p.radius}));
export const inscriptions=Object.freeze([
 {id:'ice-breath',title:'바깥바람이 멎는 자리',body:'눈계단의 발자국이 안쪽으로 갈수록 옅어집니다. 천장의 고드름 끝에서는 물방울 대신 가느다란 빛이 떨어집니다. 미끄러진 자국 옆의 마른 돌길이 길을 안내합니다.',x:-5,z:18,radius:2.8},
 {id:'ice-mirror',title:'푸른 얼음거울',body:'두꺼운 얼음 밑에 갇힌 기포들이 별자리처럼 흩어져 있습니다. 얼음 가장자리에 귀를 기울이면 먼 호수에서 시작한 물소리가 바위 너머로 작게 이어집니다.',x:-21,z:0,radius:2.8},
 {id:'ice-crystal',title:'산바람을 품은 결정',body:'수정 같은 얼음 기둥에 검은먹 쪽 새벽빛이 비칩니다. 입김은 위로 흩어지고, 눈가루가 내려앉은 돌길은 동북쪽 밝은 출구로 이어집니다.',x:20,z:-21,radius:2.8},
]);
export const wildlife=Object.freeze([
 {key:'ice-sneasel',speciesId:215,name:'포푸니',x:-5,z:11,radius:2.1,place:'눈계단 아래 바위 그늘',medium:'ground',period:'night'},
 {key:'ice-swinub',speciesId:220,name:'꾸꾸리',x:6,z:12,radius:2.1,place:'입구의 눈 쌓인 돌길',medium:'ground',period:'both'},
 {key:'ice-piloswine',speciesId:221,name:'메꾸리',x:-8,z:-9,radius:1.8,place:'얼음거울 북쪽 돌회랑',medium:'ground',period:'both'},
 {key:'ice-delibird',speciesId:225,name:'딜리버드',x:1,z:-19,radius:2.2,place:'푸른 결정의 석실',medium:'ground',period:'both'},
 {key:'ice-smoochum',speciesId:238,name:'뽀뽀라',x:24,z:-7,radius:2,place:'산바람이 드는 동쪽 석실',medium:'ground',period:'both'},
 {key:'ice-cleffa',speciesId:173,name:'삐',x:-2,z:-3,radius:2.2,place:'눈빛이 비치는 결정 회랑',medium:'ground',period:'night'},
 {key:'ice-ursaring',speciesId:217,name:'링곰',x:-24,z:3,radius:1.4,place:'얼음거울 서쪽 돌길',medium:'ground',period:'both'},
].map(w=>Object.freeze({...w,habitat:Object.freeze({minX:w.x-w.radius,maxX:w.x+w.radius,minZ:w.z-w.radius,maxZ:w.z+w.radius})})));
export const landmarks=Object.freeze([
 {id:'entry',name:'눈계단·황토 방면',kind:'exit',x:0,z:27},
 {id:'mirror',name:'푸른 얼음거울',kind:'room',x:-15,z:0},
 {id:'crystal',name:'눈빛 결정의 석실',kind:'room',x:12,z:-21},
 {id:'mountain',name:'산바람·검은먹 방면',kind:'exit',x:24,z:-22},
]);
export const exits=Object.freeze([
 {id:'ice-mahogany',to:'mahogany',title:'황토·분노의 호수 밖으로',x:0,z:28,direction:'south',automatic:false,interactionOnly:true},
 {id:'ice-blackthorn',to:'blackthorn',title:'검은먹 산악지대로',x:24,z:-22,direction:'northeast',automatic:false,interactionOnly:true},
]);
const inside=(x,z)=>rooms.some(r=>x>=r.minX-1e-7&&x<=r.maxX+1e-7&&z>=r.minZ-1e-7&&z<=r.maxZ+1e-7);
export function waterAt(x,z,r=0){return pools.some(p=>Math.abs(x-p.x)<p.halfWidth+r&&Math.abs(z-p.z)<p.halfDepth+r);}
export function heightAt(x,z){return Math.max(0,Math.min(1.1,(z-18)*.105))+Math.max(0,Math.min(.45,(-z-20)*.065));}
export function isIceWalkable(x,z,r=.5){
 if(!Number.isFinite(x)||!Number.isFinite(z)||x<bounds.minX+r||x>bounds.maxX-r||z<bounds.minZ+r||z>bounds.maxZ-r||!inside(x,z)||waterAt(x,z,r))return false;
 for(let i=0;i<12;i++){const a=i*Math.PI/6;if(!inside(x+Math.cos(a)*r,z+Math.sin(a)*r))return false;}
 return solids.every(s=>Math.hypot(x-s.x,z-s.z)>=s.radius+r);
}
export function safeIcePosition(x=spawn.x,z=spawn.z){
 if(typeof x==='object'){z=x.z;x=x.x;}if(!Number.isFinite(x)||!Number.isFinite(z))return {...spawn};if(isIceWalkable(x,z))return{x,z};
 let best={...spawn},distance=Infinity;for(let nz=-31.5;nz<=31.5;nz+=.4)for(let nx=-31.5;nx<=31.5;nx+=.4){const d=(nx-x)**2+(nz-z)**2;if(d<distance&&isIceWalkable(nx,nz)){best={x:nx,z:nz};distance=d;}}return best;
}
export function moveInIce(from,to){const dx=to.x-from.x,dz=to.z-from.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.08));let p={x:from.x,z:from.z};for(let i=0;i<n;i++){const q={x:p.x+dx/n,z:p.z+dz/n};if(isIceWalkable(q.x,q.z))p=q;else if(isIceWalkable(q.x,p.z))p={x:q.x,z:p.z};else if(isIceWalkable(p.x,q.z))p={x:p.x,z:q.z};}return p;}
export const previewStops=Object.freeze([
 {id:'entry',name:'바깥빛 눈계단',walkX:0,walkZ:24,x:0,z:23},
 {id:'mirror',name:'푸른 얼음거울',walkX:-21,walkZ:0,x:-15,z:0},
 {id:'crystal',name:'눈빛 결정의 석실',walkX:7,walkZ:-16,x:15,z:-14},
 {id:'mountain',name:'검은먹 쪽 산바람',walkX:21.5,walkZ:-19.5,x:24,z:-22},
]);
export const ICE_LAYOUT={bounds,spawn,rooms,pools,pillars,solids,inscriptions,wildlife,landmarks,exits,previewStops,heightAt};
export const layout=ICE_LAYOUT;
