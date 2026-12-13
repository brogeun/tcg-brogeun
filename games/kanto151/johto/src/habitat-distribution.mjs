import {habitatContext} from './habitat-ecology.mjs';
// One source for the new field pools and the regional guide. Slots retain
// their authored geometry, clearance and population limit; old saves are not
// redistributed. A pool is a set, never a rarity-weighted ticket list.
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};
export const HABITAT_POOLS=freeze({
 wakaba:{sentret1:[161,162,174],sentret2:[155],mareep1:[179],mareep2:[179],mareep3:[179],hoothoot1:[163],hoothoot2:[163],ledyba1:[165],ledyba2:[165],hoppip1:[187,188],wooper1:[194],wooper2:[158,194]},
 violet:{mareep1:[179,180],mareep2:[179,180],mareep3:[172],natu1:[177],natu2:[177],natu3:[177],hoothoot1:[163],hoothoot2:[163],wooper1:[183,194],wooper2:[183,194],unown1:[201],unown2:[201]},
 ilex:{ledyba1:[152],ledyba2:[165],spinarak1:[167,168],spinarak2:[167,168],hoppip1:[187],hoppip2:[187],hoothoot1:[163],hoothoot2:[163],heracross1:[214],heracross2:[190,204],wooper1:[194],wooper2:[194]},
 goldenrod:{ledyba1:[165,166],ledyba2:[165,166],sunkern1:[182,191,192],sunkern2:[182,191,192],yanma1:[193],yanma2:[193],heracross1:[214],heracross2:[235],hoothoot1:[163],hoothoot2:[163],hoppip1:[187,209],hoppip2:[187,209]},
 ecruteak:{hoothoot1:[163,164],hoothoot2:[163,164],natu1:[177,196],natu2:[177,196],murkrow1:[198],murkrow2:[198],misdreavus1:[197,200],misdreavus2:[197,200],stantler1:[234],stantler2:[234]},
 whirl:{mareep1:[179,180,181],mareep2:[179,180,181],miltank1:[241],miltank2:[241],shuckle1:[213],shuckle2:[213],corsola1:[184,186,222],corsola2:[159,184],chinchou1:[170,171,211],chinchou2:[170,171,199],mantine1:[117,224,226],mantine2:[224,226]},
 mahogany:{noctowl1:[164,228,229],noctowl2:[164,176,178],girafarig1:[189,202,203,210],girafarig2:[236,237],swinub1:[220],swinub2:[220],wooper1:[160,194],wooper2:[160,194],quagsire1:[195,223],quagsire2:[195,223],qwilfish1:[160,223],qwilfish2:[160,223]},
 blackthorn:{gligar1:[207,227],gligar2:[207,227],teddiursa1:[153,154,216],teddiursa2:[153,154,216],ursaring1:[217],ursaring2:[217],phanpy1:[206,231,232],phanpy2:[206,231,232],larvitar1:[246],larvitar2:[246],pupitar1:[247],pupitar2:[156,157,218,219,240]},
});
export const ORDINARY_REGION_SPECIES=freeze(Object.fromEntries(Object.entries(HABITAT_POOLS).map(([region,pools])=>[region,[...new Set(Object.values(pools).flat())].sort((a,b)=>a-b)])));


export function applyHabitatDistribution(region,wildlife){
 const pools=HABITAT_POOLS[region];if(!pools)return wildlife;
 if(wildlife.length!==Object.keys(pools).length||wildlife.some(w=>!Object.hasOwn(pools,w.key)))throw Error('성도 서식지 배치가 실제 장소와 다릅니다: '+region);
 for(const w of wildlife){w.speciesPool=pools[w.key];Object.assign(w,habitatContext(region,w.key,w.place));}
 return wildlife;
}

// Natural objects, not map portals. Each investigation owns one species and
// uses Kanto's 20% / 180-second / fifth-attempt encounter policy.
export const RARE_INVESTIGATIONS=freeze([
 {id:'violet-spark',region:'violet',speciesId:239,title:'풀밭의 바람종',place:'바람결 초원의 작은 바람종',kind:'device',appearance:'wind-chime',action:'바람종 살펴보기',emptyText:'작은 종이 바람에 흔들려요. 풀숲의 기척은 잠시 멀어졌습니다.',point:[10,42],spawnPoint:[11.5,42.6]},
 {id:'ilex-bark',region:'ilex',speciesId:205,title:'떨어진 단단한 나무껍질',place:'고목 뿌리의 나무껍질',kind:'bark',appearance:'fallen-log',action:'나무껍질 살펴보기',emptyText:'껍질 아래에 잎 조각이 남아 있어요. 지금은 고요합니다.',point:[-30,28],spawnPoint:[-29,26.7]},
 {id:'park-mantis',region:'goldenrod',speciesId:212,title:'날카로운 자국이 남은 고목',place:'공원 동쪽의 자국 난 고목',kind:'bark',appearance:'scarred-stump',action:'고목 살펴보기',emptyText:'나무에 가느다란 자국이 남아 있어요. 나뭇잎만 조용히 흔들립니다.',point:[49,-12],spawnPoint:[50.3,-11.5]},
 {id:'radio-device',region:'goldenrod',speciesId:233,title:'잡음이 섞인 작은 수신기',place:'라디오탑 앞의 오래된 수신기',kind:'device',appearance:'radio',action:'수신기 살펴보기',emptyText:'수신기에서 작은 잡음이 들려요. 잠시 다른 곳을 둘러볼까요.',point:[-59,30],spawnPoint:[-57.7,31.2]},
 {id:'daycare-trace',region:'goldenrod',speciesId:242,title:'열매와 담요가 든 바구니',place:'작은 집 앞의 돌봄 바구니',kind:'bark',appearance:'care-basket',action:'바구니 곁 살펴보기',emptyText:'접힌 담요에 온기가 남아 있어요. 바구니 곁은 비어 있습니다.',point:[-45,24],spawnPoint:[-44.5,25.4]},
 {id:'mountain-iron',region:'blackthorn',speciesId:208,title:'은빛이 비치는 광맥',place:'북서쪽 바위뜰의 은빛 광맥',kind:'mineral',appearance:'iron-ore',action:'광맥 살펴보기',emptyText:'틈에서 은빛 돌가루가 떨어져요. 바위 너머는 조용합니다.',point:[-30,-12],spawnPoint:[-28.8,-11.3]},
 {id:'mountain-depth',region:'blackthorn',speciesId:248,title:'깊게 긁힌 바위',place:'용의굴 동쪽의 긁힌 바위',kind:'mineral',appearance:'scarred-rock',action:'바위 흔적 살펴보기',emptyText:'바위 아래에 새 돌조각이 흩어져 있어요. 큰 기척은 멀어졌습니다.',point:[57,-35],spawnPoint:[54.8,-34.3]},
].map(site=>({...site,radius:3.3,rarity:'rare',biomeId:'johto-'+site.id,encounterChance:.2,respawnSeconds:180,pityAt:5})));
export const investigationSite=id=>RARE_INVESTIGATIONS.find(site=>site.id===id)||null;
export const investigationsIn=region=>RARE_INVESTIGATIONS.filter(site=>site.region===region);
