import {applyHabitatDistribution} from './habitat-distribution.mjs';
// Approved Area 02, promoted to native terrain. No campaign or save state.
export const bounds=Object.freeze({minX:-75,maxX:75,minZ:-56,maxZ:56});
export const spawn=Object.freeze({x:61,z:43});
export const lake=Object.freeze({x:6,z:-30,rx:31,rz:18.8});
export const pond=Object.freeze({x:-12,z:3,rx:7.6,rz:5.2});
export const paths=[
 {id:'arrival',width:4.1,points:[[66,50],[61,43],[53,31],[44,22],[36,17],[31,9],[21,2],[6,-8]]},
 {id:'tower',width:4.8,points:[[6,-8],[6,-20],[6,-34],[6,-36]]},
 {id:'village',width:3.0,points:[[26,11],[37,11],[47,12],[54,15]]},
 {id:'town-center',width:3.1,points:[[47,12],[47,5.4]]},
 {id:'town-house',width:2.1,points:[[26,11],[26,6.4]]},
 {id:'town-shop',width:2.1,points:[[47,12],[47,20.5]]},
 {id:'ruins',width:3.5,points:[[36,17],[20,24],[3,28],[-17,28],[-31,24],[-43,21]]},
 {id:'cave',width:3.6,points:[[-31,24],[-43,32],[-55,37],[-67,39]]},
 {id:'grove',width:2.5,points:[[6,-8],[-9,-10],[-23,-9],[-35,-16],[-46,-26],[-56,-36],[-65,-45]]},
 {id:'lake-edge',width:2.4,points:[[-35,-16],[-31,-3],[-25,9],[-17,28]]},
 {id:'meadow-loop',width:2.0,points:[[44,22],[47,31],[36,39],[18,42],[3,37],[3,28]]},
 {id:'pond',width:1.8,points:[[-25,9],[-22,4],[-22,-1],[-15,-4],[-6,-3],[1,-5],[6,-8]]},
 {id:'alph-entry',width:3.2,points:[[-43,21],[-43,18],[-43,13]]},
];
export const buildings=[
 {id:'center',name:'도라지 포켓몬센터',kind:'center',x:47,z:1,w:8.4,d:7,h:3.7,roof:0xbf7f90},
 {id:'shop',name:'돌빛 상점',kind:'shop',x:47,z:25,w:7.2,d:6,h:3.1,roof:0x7a8fa6},
 {id:'house1',name:'보랏빛 지붕 집',kind:'house',x:26,z:3,w:6.4,d:5.5,h:3.1,roof:0x8a82a2},
 {id:'house2',name:'호숫바람 집',kind:'house',x:36,z:5,w:6.4,d:5.5,h:3.1,roof:0x9692b0},
];
export const tower={x:6,z:-42,w:11.5,d:10.5};
export const ruinsPillars=[[-49,20],[-45,31],[-36,34],[-27,30],[-25,17],[-36,12]].map(([x,z],i)=>({x,z,height:[3.7,2.2,4.4,1.6,3.2,2.6][i],lean:(i%2?1:-1)*.07}));
export const exits=[
 {id:'coast',to:1,title:'① 연두 해안·초원',x:66,z:49,direction:'남동쪽'},
 {id:'azalea',to:3,title:'③ 고동·깊은 숲',x:-67,z:39,direction:'남서쪽 동굴길'},
 {id:'ecruteak',to:5,title:'⑤ 인주·단풍숲 · 지름길',x:-65,z:-45,direction:'북서쪽'},
];
export const landmarks=[
 {id:'tower',name:'모다피의탑',kind:'tower',x:6,z:-42,labelY:24},
 {id:'lake',name:'도라지 푸른 호수',kind:'water',x:28,z:-27,labelY:1.5},
 {id:'village',name:'작은 도라지 거점',kind:'town',x:40,z:12,labelY:5.5},
 {id:'ruins',name:'알프의 유적',kind:'ruin',x:-39,z:21,labelY:5.5},
 {id:'meadow',name:'바람결 초원',kind:'habitat',x:18,z:35,labelY:2.5},
 {id:'grove',name:'부우부 그늘숲',kind:'habitat',x:-39,z:-23,labelY:4},
 {id:'pond',name:'갈대 연못',kind:'habitat',x:-12,z:3,labelY:2.5},
];
export const wildlife=[
 {key:'mareep1',speciesId:179,x:22,z:32,radius:5.1,name:'메리프',place:'바람결 초원',period:'both'},
 {key:'mareep2',speciesId:179,x:31,z:35,radius:4.2,name:'메리프',place:'바람결 초원',period:'both'},
 {key:'mareep3',speciesId:179,x:10,z:42,radius:4.3,name:'메리프',place:'바람결 초원',period:'both'},
 {key:'natu1',speciesId:177,x:-29,z:24,radius:3.2,name:'네이티',place:'알프 돌기둥 풀밭',period:'day'},
 {key:'natu2',speciesId:177,x:-39,z:36,radius:3.1,name:'네이티',place:'알프 돌기둥 풀밭',period:'day'},
 {key:'natu3',speciesId:177,x:13,z:-4,radius:3.5,name:'네이티',place:'탑으로 가는 길',period:'day'},
 {key:'hoothoot1',speciesId:163,x:-35,z:-26,radius:3.6,name:'부우부',place:'부우부 그늘숲',period:'night'},
 {key:'hoothoot2',speciesId:163,x:-46,z:-17,radius:3.2,name:'부우부',place:'부우부 그늘숲',period:'night'},
 {key:'wooper1',speciesId:194,x:-20.4,z:3,radius:2.0,name:'우파',place:'갈대 연못',period:'both'},
 {key:'wooper2',speciesId:194,x:-10,z:9.5,radius:1.7,name:'우파',place:'갈대 연못',period:'both'},
 {key:'unown1',speciesId:201,x:-39,z:19,radius:2.0,name:'안농',place:'알프 유적의 문양',period:'both'},
 {key:'unown2',speciesId:201,x:-49,z:27,radius:2.1,name:'안농',place:'알프 유적의 문양',period:'both'},
];
const segmentDistance=(x,z,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));return Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t);};
export function pathDistance(x,z){let d=Infinity;for(const p of paths)for(let i=1;i<p.points.length;i++)d=Math.min(d,segmentDistance(x,z,p.points[i-1],p.points[i])-p.width/2);return d;}
export function onBridge(x,z,r=0){return Math.abs(x-6)<2.5-r&&z>=-36&&z<=-8;}
export function onIsland(x,z,r=0){return Math.abs(x-6)<10-r&&z>-51+r&&z<-33-r;}
const ellipse=(x,z,p,r=0)=>((x-p.x)/(p.rx+r))**2+((z-p.z)/(p.rz+r))**2;
export function waterAt(x,z,r=0){return (ellipse(x,z,lake,r)<1&&!onIsland(x,z,r))||ellipse(x,z,pond,r)<1;}
export function heightAt(x,z){
 if(onBridge(x,z,-.25))return .55;
 if(onIsland(x,z,-.2))return .65;
 let h=.22+.23*Math.sin(x*.065+.4)*Math.cos(z*.077)+1.3*Math.exp(-(((x+40)/18)**2)-((z-23)/16)**2)+.8*Math.exp(-(((x-23)/22)**2)-((z-34)/19)**2)+Math.max(0,-z-41)*.17;
 h*=.42+.58*Math.max(0,Math.min(1,pathDistance(x,z)/4));
 for(const p of [lake,pond]){const d=ellipse(x,z,p);if(d<1.25)h=h*Math.max(0,Math.min(1,(d-.8)/.45))-.7*Math.max(0,Math.min(1,(1.15-d)/.32));}
 for(const b of buildings){const d=Math.hypot((x-b.x)/(b.w*.9),(z-b.z)/(b.d*.9));h*=.2+.8*Math.max(0,Math.min(1,d-1));}
 return h;
}
let randomState=230018;const rand=()=>{randomState=(1664525*randomState+1013904223)>>>0;return randomState/4294967296;};
export const trees=[];
function clearOfFeatures(x,z){return !waterAt(x,z,2.6)&&!onBridge(x,z,-4)&&!onIsland(x,z,-4)&&pathDistance(x,z)>2.5&&buildings.every(b=>Math.abs(x-b.x)>b.w/2+3||Math.abs(z-b.z)>b.d/2+3)&&wildlife.every(w=>Math.hypot(w.x-x,w.z-z)>3.4)&&Math.hypot(x+43,z-15)>7&&Math.hypot(x+67,z-37)>9&&Math.hypot((x+37)/1.4,z-24)>15;}
for(let i=0;i<1450;i++){
 const x=-74+rand()*148,z=-55+rand()*109,edge=Math.min(74-Math.abs(x),55-Math.abs(z));
 const density=edge<8?.8:(x<-27&&z<-7)?.48:(x>48&&z<-8)?.44:.035;
 if(rand()>density||!clearOfFeatures(x,z)||trees.some(t=>Math.hypot(t.x-x,t.z-z)<2.45))continue;
 trees.push({x,z,scale:.82+rand()*.48,tint:Math.floor(rand()*5),angle:rand()*6.28,kind:z<-38&&rand()>.45?'fir':'broadleaf'});
}
export const rocks=[];
for(let i=0;i<110;i++){
 const a=rand()*6.28,x=i<55?lake.x+Math.cos(a)*(lake.rx+1.6):(-72+rand()*144),z=i<55?lake.z+Math.sin(a)*(lake.rz+1.2):(-54+rand()*7);
 if(pathDistance(x,z)<2||onIsland(x,z,-3)||onBridge(x,z,-3)||buildings.some(b=>Math.abs(x-b.x)<b.w&&Math.abs(z-b.z)<b.d)||wildlife.some(w=>Math.hypot(w.x-x,w.z-z)<2.3))continue;
 rocks.push({x,z,scale:.55+rand()*1.25,angle:rand()*6.28});
}
export const solids=[
 ...buildings.map(b=>({id:b.id,x:b.x,z:b.z,halfWidth:b.w/2+.18,halfDepth:b.d/2+.18})),
 {id:'tower',x:6,z:-42,halfWidth:5.9,halfDepth:5.4},
 // The two wings leave a real walkable doorway, rather than a painted black panel.
 {id:'ruin-gate-left',x:-46.65,z:13.7,halfWidth:1.85,halfDepth:2.3},
 {id:'ruin-gate-right',x:-39.35,z:13.7,halfWidth:1.85,halfDepth:2.3},
 ...ruinsPillars.map((p,i)=>({id:`pillar-${i}`,x:p.x,z:p.z,radius:1})),
 ...trees.map((t,i)=>({id:`tree-${i}`,x:t.x,z:t.z,radius:.4*t.scale})),
 ...rocks.filter(r=>!waterAt(r.x,r.z)).map((r,i)=>({id:`rock-${i}`,x:r.x,z:r.z,radius:.6*r.scale})),
 {id:'cave-left',x:-71,z:38,radius:3},{id:'cave-right',x:-64,z:35,radius:3},
 {id:'bench',x:34,z:13.7,halfWidth:1.4,halfDepth:.5},
];
export function isAreaWalkable(x,z,r=.5){
 if(!Number.isFinite(x)||!Number.isFinite(z)||x<bounds.minX+r||x>bounds.maxX-r||z<bounds.minZ+r||z>bounds.maxZ-r)return false;
 if(waterAt(x,z,r)&&!onBridge(x,z,r))return false;
 return solids.every(s=>s.halfWidth!=null?(Math.abs(x-s.x)>=s.halfWidth+r||Math.abs(z-s.z)>=s.halfDepth+r):Math.hypot(x-s.x,z-s.z)>=s.radius+r);
}
export function safeAreaPosition(x=spawn.x,z=spawn.z){
 if(typeof x==='object'){z=x.z;x=x.x;}if(!Number.isFinite(x)||!Number.isFinite(z))return {...spawn};
 if(isAreaWalkable(x,z))return{x,z};
 for(let r=.5;r<180;r+=.5)for(let k=0;k<32;k++){const a=k*Math.PI/16,nx=x+Math.cos(a)*r,nz=z+Math.sin(a)*r;if(isAreaWalkable(nx,nz))return{x:nx,z:nz};}
 return {...spawn};
}
export function moveInArea(from,to){
 const dx=to.x-from.x,dz=to.z-from.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.32));let p={x:from.x,z:from.z};
 for(let i=0;i<n;i++){const q={x:p.x+dx/n,z:p.z+dz/n};if(isAreaWalkable(q.x,q.z))p=q;else if(isAreaWalkable(q.x,p.z))p={x:q.x,z:p.z};else if(isAreaWalkable(p.x,q.z))p={x:p.x,z:q.z};}return p;
}
export const previewStops=[
 {id:'tower',name:'호수 끝 모다피의탑',description:'호수를 가로지르는 긴 돌다리. 그 끝에는 연보라 지붕을 층층이 올린 모다피의탑이 조용히 서 있습니다.',x:6,z:-30,walkX:6,walkZ:-34,zoom:1.9},
 {id:'village',name:'작은 도라지 거점',description:'센터와 상점, 보랏빛 지붕 집 두 채만 모았습니다. 준비를 마치면 곧바로 초원과 호숫길로 나갑니다.',x:39,z:8,walkX:47,walkZ:6.8,zoom:2.0},
 {id:'meadow',name:'바람결 메리프 초원',description:'맵의 중앙과 남동쪽을 넓게 비웠습니다. 부드러운 구릉과 꽃 사이를 돌아다니는 메리프를 찾아보세요.',x:22,z:32,walkX:20,walkZ:31,zoom:1.8},
 {id:'ruins',name:'알프의 유적',description:'풍화된 석주와 오래된 문양. 돌무더기 사이에 머무는 네이티와 안농을 가까이서 관찰합니다.',x:-38,z:24,walkX:-38,walkZ:20,zoom:2},
 {id:'pond',name:'우파 갈대 연못',description:'호수 옆의 작은 습지입니다. 얕은 물과 조약돌, 빽빽한 갈대 사이에 우파가 쉬고 있어요.',x:-12,z:3,walkX:-20.7,walkZ:3,zoom:2},
 {id:'grove',name:'부우부 그늘숲',description:'북서쪽 숲길에는 나무 사이 작은 빈터를 남겼습니다. 낮에는 쉬고 밤에는 깨어나는 부우부를 만납니다.',x:-39,z:-23,walkX:-35,walkZ:-24,zoom:1.8},
];
export const layout={bounds,spawn,lake,pond,paths,buildings,tower,ruinsPillars,trees,rocks,solids,exits,landmarks,wildlife,heightAt,previewStops};
for(const w of wildlife){w.habitat=Object.freeze({minX:w.x-w.radius,maxX:w.x+w.radius,minZ:w.z-w.radius,maxZ:w.z+w.radius});if(w.speciesId===201)w.medium='air';}
export const VIOLET_LAYOUT=layout;
export const isVioletWalkable=isAreaWalkable;
export const moveInViolet=moveInArea;
export const safeVioletPosition=safeAreaPosition;

// Apply road corrections after scenery generation, preserving every existing
// tree, rock, collision footprint and saved field coordinate.
paths.find(p=>p.id==='arrival').points=[[66,50],[61,43],[53,31],[53,20],[44,17],[36,17],[31,17],[31,11],[20,10],[18,4],[21,2],[6,-8]];
paths.find(p=>p.id==='meadow-loop').points=[[44,17],[53,20],[54,29],[47,33],[36,39],[18,42],[3,37],[3,28]];
paths.find(p=>p.id==='town-shop').points=[[53,31],[47,31],[47,29.4]];

// Apply pools after deterministic scenery generation; authored geometry stays exact.
applyHabitatDistribution('violet',wildlife);
