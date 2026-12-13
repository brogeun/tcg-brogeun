// A real walkable interior. Reading its inscriptions never changes a save or unlocks a quest.
export const bounds=Object.freeze({minX:-24,maxX:24,minZ:-31,maxZ:31});
export const spawn=Object.freeze({x:0,z:24});
export const rooms=Object.freeze([
 {id:'entry',name:'바깥빛 돌계단',minX:-4,maxX:4,minZ:15,maxZ:31},
 {id:'hall',name:'물결의 돌회랑',minX:-11,maxX:11,minZ:-1,maxZ:18},
 {id:'west-neck',name:'서쪽 돌문',minX:-17,maxX:-8,minZ:-3,maxZ:4},
 {id:'west',name:'번진 문자의 석실',minX:-23,maxX:-8,minZ:-17,maxZ:0},
 {id:'east-neck',name:'동쪽 돌문',minX:8,maxX:17,minZ:-3,maxZ:4},
 {id:'east',name:'물거울의 석실',minX:8,maxX:23,minZ:-17,maxZ:0},
 {id:'north-neck',name:'깊은 회랑',minX:-4,maxX:4,minZ:-15,maxZ:2},
 {id:'north',name:'고요한 문장의 방',minX:-10,maxX:10,minZ:-30,maxZ:-13},
]);
export const pools=[
 {id:'hall-pool',x:0,z:8,halfWidth:2.55,halfDepth:4.25},
 {id:'east-mirror',x:17.2,z:-8,halfWidth:3.1,halfDepth:2.5},
];
export const pillars=[[-7.4,13], [7.4,13],[-7.4,5.2],[7.4,5.2],[-19.6,-3.5],[-11.4,-12.8],[11.4,-3.5],[20,-13],[-6.7,-24.7],[6.7,-24.7]].map(([x,z],i)=>({id:'pillar-'+i,x,z,radius:.75,height:4.4+(i%3)*.35}));
export const solids=[...pillars.map(p=>({id:p.id,x:p.x,z:p.z,radius:p.radius})),
 {id:'west-broken-slab',x:-21,z:-7,halfWidth:1.0,halfDepth:.65},
 {id:'north-seal',x:0,z:-28.3,halfWidth:2.1,halfDepth:.65},
];
export const inscriptions=[
 {id:'alph-script-west',title:'번진 문자의 석판',body:'닳은 선 사이로 둥근 눈 같은 문양이 이어져 있습니다. 몇 글자는 지워졌고, 곁을 떠도는 안농의 모양과 닮은 흔적이 남아 있습니다. 바람이 들면 돌 틈의 가루만 조용히 흩어집니다.',x:-18.2,z:-13.5,radius:2.8},
 {id:'alph-script-east',title:'물거울에 비친 문자',body:'물 위에 비친 문양이 잔물결을 따라 겹쳐집니다. 벽의 선과 수면의 선이 잠시 하나의 모양이 되지만, 작은 파문이 일면 다시 흩어집니다. 무언가를 작동시키는 장치는 보이지 않습니다.',x:19.3,z:-14.2,radius:2.8},
 {id:'alph-script-north',title:'고요한 방의 원형 문장',body:'한가운데 눈을 닮은 원을 두고 여러 방향의 선이 뻗어 있습니다. 멀리서 들리던 물소리도 이곳에서는 작게 울립니다. 안농들이 문장 곁에서 천천히 자리를 바꿉니다.',x:0,z:-26.3,radius:2.8},
];
export const wildlife=[
 {key:'alph-unown-west',speciesId:201,x:-16,z:-8.5,radius:2.8,name:'안농',place:'번진 문자의 석실',period:'both',medium:'air'},
 {key:'alph-unown-east',speciesId:201,x:11.8,z:-9.0,radius:2.3,name:'안농',place:'물거울의 석실',period:'both',medium:'air'},
 {key:'alph-unown-north',speciesId:201,x:1,z:-20,radius:3.0,name:'안농',place:'고요한 문장의 방',period:'both',medium:'air'},
 {key:'alph-natu-hall',speciesId:177,x:-6,z:8.5,radius:2.2,name:'네이티',place:'물결의 돌회랑',period:'both'},
 {key:'alph-natu-east',speciesId:177,x:18,z:-2.5,radius:2.1,name:'네이티',place:'물거울의 석실',period:'both'},
 {key:'alph-dunsparce',speciesId:206,x:5.8,z:-17.2,radius:2.5,name:'노고치',place:'깊은 회랑',period:'both'},
 {key:'alph-shuckle',speciesId:213,x:-18,z:-1.7,radius:2.0,name:'단단지',place:'서쪽 돌문',period:'both'},
].map(w=>({...w,habitat:Object.freeze({minX:w.x-w.radius,maxX:w.x+w.radius,minZ:w.z-w.radius,maxZ:w.z+w.radius})}));
export const landmarks=[
 {id:'entry',name:'바깥으로 이어지는 돌계단',kind:'exit',x:0,z:27},
 {id:'hall',name:'물결의 돌회랑',kind:'hall',x:0,z:9},
 {id:'west',name:'번진 문자의 석실',kind:'room',x:-16,z:-9},
 {id:'east',name:'물거울의 석실',kind:'room',x:16,z:-9},
 {id:'north',name:'고요한 문장의 방',kind:'room',x:0,z:-23},
];
export const exits=[{id:'alph-return',to:'violet',title:'도라지 유적지대 밖으로',x:0,z:29,direction:'south',automatic:false,interactionOnly:true}];
const inRoom=(r,x,z,margin=0)=>x>=r.minX+margin&&x<=r.maxX-margin&&z>=r.minZ+margin&&z<=r.maxZ-margin;
export function waterAt(x,z,r=0){return pools.some(p=>Math.abs(x-p.x)<p.halfWidth+r&&Math.abs(z-p.z)<p.halfDepth+r)&&!(Math.abs(z-8)<=1.15-r&&Math.abs(x)<4);}
export function heightAt(x,z){
 if(z>16&&Math.abs(x)<4.3)return Math.min(1.24,Math.max(0,(z-16)*.095));
 if(z<-11&&Math.abs(x)<10.5)return Math.min(.3,Math.max(0,(-z-11)*.15));
 return 0;
}
export function isAlphWalkable(x,z,r=.5){
 if(!Number.isFinite(x)||!Number.isFinite(z)||x<bounds.minX+r||x>bounds.maxX-r||z<bounds.minZ+r||z>bounds.maxZ-r)return false;
 if(!rooms.some(room=>inRoom(room,x,z)))return false;
 // A circle is checked at its rim as well as its centre, so wall corners stay solid.
 for(let i=0;i<12;i++){const a=i*Math.PI/6;if(!rooms.some(room=>inRoom(room,x+Math.cos(a)*r,z+Math.sin(a)*r)))return false;}
 if(waterAt(x,z,r))return false;
 return solids.every(s=>s.radius!=null?Math.hypot(x-s.x,z-s.z)>=s.radius+r:Math.abs(x-s.x)>=s.halfWidth+r||Math.abs(z-s.z)>=s.halfDepth+r);
}
export function safeAlphPosition(x=spawn.x,z=spawn.z){
 if(typeof x==='object'){z=x.z;x=x.x;}if(!Number.isFinite(x)||!Number.isFinite(z))return {...spawn};
 if(isAlphWalkable(x,z))return {x,z};
 let best={...spawn},distance=Infinity;
 for(let nz=bounds.minZ+.5;nz<=bounds.maxZ-.5;nz+=.4)for(let nx=bounds.minX+.5;nx<=bounds.maxX-.5;nx+=.4){const d=(nx-x)**2+(nz-z)**2;if(d<distance&&isAlphWalkable(nx,nz)){best={x:nx,z:nz};distance=d;}}
 return best;
}
export function moveInAlph(from,to){
 const dx=to.x-from.x,dz=to.z-from.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.20));let p={x:from.x,z:from.z};
 for(let i=0;i<n;i++){const q={x:p.x+dx/n,z:p.z+dz/n};if(isAlphWalkable(q.x,q.z))p=q;else if(isAlphWalkable(q.x,p.z))p={x:q.x,z:p.z};else if(isAlphWalkable(p.x,q.z))p={x:p.x,z:q.z};}return p;
}
export const ALPH_LAYOUT={bounds,spawn,rooms,pools,pillars,solids,inscriptions,wildlife,landmarks,exits,heightAt};
export const layout=ALPH_LAYOUT;
