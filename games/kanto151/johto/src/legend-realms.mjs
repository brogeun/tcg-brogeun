import {BELL_SKY_GATE} from './ecruteak-interiors.mjs';
import {BEAST_FIELD_ANCHORS} from './habitat-ecology.mjs';

const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
const disc=(x,z,rx,rz=rx)=>({x,z,rx,rz});
const common={bounds:{minX:-34,maxX:34,minZ:-40,maxZ:34},spawn:[0,23],exit:[0,28],altar:[0,-6],boss:[0,-17],arena:disc(0,-16,13,12)};
export const LEGEND_REALMS=freeze({
 thunder:{...common,id:'thunder',speciesId:243,name:'뇌운 협곡',pokemon:'라이코',region:'ecruteak',space:'field',gate:BEAST_FIELD_ANCHORS[243],approachText:'인주시티 두 탑 사이의 숲길에서 번개에 쪼개진 나무를 찾으세요.',eventId:null,theme:'thunder',accent:0xf5d485,ground:0x535d65,sky:0x293848,fog:0x536176,sun:0xe8dfc3,water:0x354d61,scale:6.2,air:0,
  description:'검게 그을린 나무와 번개가 갈라 놓은 협곡. 바람에 닳은 돌다리 너머, 뇌운의 원형 분지가 모습을 드러냅니다.',reveal:'먹구름 아래 묵직한 포효가 번집니다. 갈라진 바위 사이로 금빛 무늬가 깨어납니다.',locked:'불탄탑의 기억을 따라 번개의 흔적을 먼저 조사해 주세요.',
  floors:[disc(0,25,8,7),disc(-12,8,9,10),disc(0,-16,16,15)],paths:[{a:[0,27],b:[-12,8],width:6},{a:[-12,8],b:[0,-10],width:6}],lore:[{point:[-14,8],title:'번개를 견딘 돌',body:'돌의 검은 결 사이에 금빛 모래가 남아 있습니다. 뇌운은 지나갔지만 낮은 울림은 아직 바위에 머뭅니다.'},{point:[-15,-13],title:'포효가 돌아오는 곳',body:'깊은 골짜기에서 들려온 소리가 다시 하늘로 올라갑니다. 이곳의 바람은 거대한 발걸음 앞에서 잠시 잦아듭니다.'}]},
 ember:{...common,id:'ember',speciesId:244,name:'잿불 분화구',pokemon:'앤테이',region:'ecruteak',space:'field',gate:BEAST_FIELD_ANCHORS[244],approachText:'인주시티에서 불탄탑으로 향하는 참배길을 따라가다 서쪽의 검붉은 바위틈을 찾으세요.',eventId:null,theme:'ember',accent:0xeaa475,ground:0x62574f,sky:0x3b3033,fog:0x8e6554,sun:0xffc08f,water:0xc4673e,scale:6.7,air:0,
  description:'식은 용암이 만든 돌능선과 검붉은 분화구. 재가 쌓인 길은 아직 따뜻하고, 깊은 곳에서 산의 숨결이 올라옵니다.',reveal:'잿빛 능선 뒤에서 뜨거운 숨이 피어오릅니다. 산을 닮은 묵직한 발걸음이 분화구의 고요를 깨웁니다.',locked:'불탄탑의 기억을 따라 불꽃의 흔적을 먼저 조사해 주세요.',
  floors:[disc(0,24,10,9),disc(11,5,10,11),disc(0,-16,17,15)],paths:[{a:[0,25],b:[11,5],width:7},{a:[11,5],b:[0,-11],width:7}],lore:[{point:[14,6],title:'식은 용암의 결',body:'발밑은 오래전에 식은 돌입니다. 바위 저편의 붉은 물길과 이쪽의 안전한 능선 사이로 열기만 천천히 오갑니다.'},{point:[15,-15],title:'산의 심장',body:'부서진 돌 틈에서 붉은 빛이 새어 나옵니다. 깊은 곳의 울림은 분노보다 오래된, 이 땅이 살아 있다는 신호 같습니다.'}]},
 spring:{...common,id:'spring',speciesId:245,name:'정화의 수경',pokemon:'스이쿤',region:'ecruteak',space:'field',gate:BEAST_FIELD_ANCHORS[245],approachText:'인주시티 단풍 물거울의 남쪽 둑길에서 맑은 물이 흐르는 돌샘을 찾으세요.',eventId:null,theme:'spring',accent:0xb5e4da,ground:0xa1b7ad,sky:0xb2d3d4,fog:0xc4e2dc,sun:0xf2f5db,water:0x659dba,scale:6.1,air:0,
  description:'세 겹의 맑은 샘이 이어진 숨은 골짜기. 물 위의 돌길과 갈대, 푸른 수정 뒤로 정화된 물안개가 번집니다.',reveal:'거울 같은 물 위로 바람이 먼저 달립니다. 엷은 물안개가 걷히며, 맑은 샘의 수호자가 천천히 고개를 듭니다.',locked:'불탄탑의 기억을 따라 정화의 흔적을 먼저 조사해 주세요.',
  floors:[disc(0,25,9,7),disc(-11,7,8,7),disc(0,-16,16,14)],paths:[{a:[0,27],b:[-11,7],width:5.5},{a:[-11,7],b:[0,-10],width:5.5}],lore:[{point:[-13,7],title:'물결이 머무는 돌',body:'바람이 지나가도 이 돌 곁의 물은 맑습니다. 발밑의 흰 돌길은 샘을 건드리지 않고 안쪽 분지까지 이어집니다.'},{point:[14,-14],title:'아래로 흐르는 빛',body:'높은 곳의 작은 샘에서 시작한 물이 골짜기를 지나 다시 맑아집니다. 풀잎에 맺힌 물방울마다 같은 하늘이 비칩니다.'}]},
 abyss:{...common,id:'abyss',speciesId:249,name:'심해 공명성소',pokemon:'루기아',region:'whirl',space:'sanctum',gate:[0,-9.5],approachText:'소용돌이섬 암굴을 지나 성역의 돌길을 건너세요. 섬 북쪽 끝에 은빛 조개 무늬가 보입니다.',eventId:'lugia',theme:'abyss',accent:0xb5dbe9,ground:0x64818a,sky:0x142c42,fog:0x315468,sun:0xd8edf5,water:0x204c6b,scale:10.5,air:2.2,
  description:'폭포 뒤에 숨겨진 거대한 공명 성소. 푸른 심해를 가르는 참배길과 무너진 회랑, 세 개의 종이 은빛 원형 단상을 둘러쌉니다.',reveal:'세 종의 낮은 울림이 하나가 됩니다. 깊은 물의 노래를 따라, 은빛 날개가 거대한 성소 위로 펼쳐집니다.',locked:'은빛 해도와 세 종의 조사를 마친 뒤 폭풍의 기록을 이어가세요.',
  floors:[disc(0,25,9,7),disc(0,8,7,8),disc(0,-16,18,16)],paths:[{a:[0,28],b:[0,-10],width:6}],lore:[{point:[-15,-14],title:'먼 바다의 종',body:'서로 다른 세 울림이 이곳에서는 하나의 긴 음으로 이어집니다. 물 아래의 거대한 회랑도 같은 리듬으로 숨을 쉽니다.'},{point:[15,-14],title:'은빛 물거울',body:'깊이를 알 수 없는 푸른 물에 낡은 기둥이 비칩니다. 수면 위 참배길 끝에서 바다의 수호자를 마주할 수 있습니다.'}]},
 rainbow:{...common,id:'rainbow',speciesId:250,name:'무지개 하늘정원',pokemon:'칠색조',region:'ecruteak',space:'bell-upper',gate:BELL_SKY_GATE,approachText:'방울탑 목조 회랑의 계단을 올라 하늘빛 상층 북쪽 문턱으로 가세요.',eventId:'hooh',theme:'rainbow',accent:0xf2d79c,ground:0xd3c29c,sky:0xc8dadb,fog:0xe8dfc5,sun:0xffe5bb,water:0xbfcfd2,scale:10,air:2.8,
  description:'구름 위에 남은 오래된 방울탑의 정원. 금빛 처마와 목조 다리를 지나면 일곱 빛이 감싼 넓은 하늘 단상에 닿습니다.',reveal:'구름 사이로 방울 소리가 길게 이어집니다. 일곱 빛의 깃털이 열린 하늘을 스치며, 오래된 약속이 다시 내려옵니다.',locked:'세 짐승의 흔적과 봉화, 일곱 빛의 기록을 먼저 완성해 주세요.',
  floors:[disc(0,25,10,8),disc(11,7,9,9),disc(0,-16,18,16)],paths:[{a:[0,27],b:[11,7],width:5.5},{a:[11,7],b:[0,-10],width:5.5}],lore:[{point:[13,8],title:'바람에 닳은 방울',body:'손이 닿지 않는 높은 방울은 작은 바람에도 낮게 웁니다. 이 목조 길 아래로 성도의 구름이 느리게 흘러갑니다.'},{point:[-15,-13],title:'잿빛에서 돌아온 색',body:'단상의 금빛 틈에 작은 재의 흔적이 남았습니다. 일곱 빛은 그 흔적을 덮지 않고, 오래된 기억 곁에 함께 머뭅니다.'}]},
 time:{...common,id:'time',speciesId:251,name:'시간의 원시림',pokemon:'세레비',region:'ilex',space:'field',gate:[-57,-36],approachText:'너도밤나무숲 사당 앞에서 왼쪽 샛길로 돌아, 오래된 뿌리 사이의 어린잎을 찾으세요.',eventId:'celebi',theme:'time',accent:0xcde5ac,ground:0x748962,sky:0x456757,fog:0x87a48a,sun:0xf3efd2,water:0x61958b,scale:3.5,air:1.6,
  description:'과거의 거목과 아직 어린 미래의 숲이 만나는 자리. 뿌리 사이의 사당과 작은 샘, 시간의 고리 너머로 잊힌 숲길이 열립니다.',reveal:'낙엽이 잠시 공중에 머뭅니다. 오래된 숲과 아직 오지 않은 숲 사이에서, 작은 날갯짓이 시간의 문을 엽니다.',locked:'과거의 뿌리·현재의 샘·미래의 묘목과 사당의 기록을 완성해 주세요.',
  floors:[disc(0,25,10,9),disc(-11,8,10,9),disc(0,-16,18,16)],paths:[{a:[0,27],b:[-11,8],width:6},{a:[-11,8],b:[0,-10],width:6}],lore:[{point:[-14,8],title:'아직 자라지 않은 나무',body:'어린 묘목 곁으로 거대한 나무의 그림자가 드리웁니다. 한 그루를 지킨 순간과, 수많은 나무가 자랄 내일이 겹쳐 보입니다.'},{point:[15,-14],title:'세 시간이 만나는 샘',body:'바랜 잎과 방금 돋은 잎이 같은 물에 떠 있습니다. 물소리는 과거도 미래도 가리지 않고 지금의 숲에 닿습니다.'}]}
});
export const LEGEND_REALM_IDS=Object.freeze(Object.keys(LEGEND_REALMS));
export const realmForSpecies=id=>Object.values(LEGEND_REALMS).find(realm=>realm.speciesId===Number(id))||null;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function segmentDistance(x,z,a,b){const dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz);}
export function isRealmWalkable(id,x,z,r=.5){
 const realm=LEGEND_REALMS[id];if(!realm||![x,z,r].every(Number.isFinite)||r<0)return false;
 const b=realm.bounds;if(x<b.minX+r||x>b.maxX-r||z<b.minZ+r||z>b.maxZ-r)return false;
 return realm.floors.some(p=>p.rx>r&&p.rz>r&&((x-p.x)/(p.rx-r))**2+((z-p.z)/(p.rz-r))**2<=1)||realm.paths.some(p=>segmentDistance(x,z,p.a,p.b)<=p.width/2-r);
}
export function realmHeight(id,x,z){return LEGEND_REALMS[id]?.theme==='rainbow'?1.2:.2;}
export function safeRealmPosition(id,x,z){const realm=LEGEND_REALMS[id];if(!realm)return null;if(isRealmWalkable(id,x,z,.6))return{x,z};return{x:realm.spawn[0],z:realm.spawn[1]};}
export function moveInRealm(id,from,to){
 const n=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.z-from.z)/.2)),dx=(to.x-from.x)/n,dz=(to.z-from.z)/n;let p={x:from.x,z:from.z};
 for(let i=0;i<n;i++){if(isRealmWalkable(id,p.x+dx,p.z+dz))p={x:p.x+dx,z:p.z+dz};else if(isRealmWalkable(id,p.x+dx,p.z))p.x+=dx;else if(isRealmWalkable(id,p.x,p.z+dz))p.z+=dz;}return p;
}
