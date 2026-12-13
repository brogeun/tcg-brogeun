import {ORDINARY_REGION_SPECIES,investigationsIn} from './habitat-distribution.mjs';
// Johto's town/route connections, reinterpreted as compact traversable 3D areas.
// Reference: https://bulbapedia.bulbagarden.net/wiki/List_of_routes#Johto
const freeze = value => {
  if (value && typeof value === 'object') { Object.values(value).forEach(freeze); Object.freeze(value); }
  return value;
};
const region = (name,type,theme,band,wildlife,map,story) => ({name,type,theme,band,wildlife,map,kicker:type==='town'?'A TOWN ALONG THE JOURNEY':'ON THE JOHTO ROAD',description:story,story});
export const ORIGINAL_REGIONS = freeze(['dawn','wakaba','ilex','ecruteak','whirl','silver']);
export const WORLD_REGIONS = freeze({
  dawn:region('새벽물길 선착장','harbor','coast',null,[],[88,91],'새벽의 항구에서 쉬고 북쪽 숲길로 연두마을에 향해요.'),
  wakaba:region('연두 해안·초원','route','meadow',[-3,3],ORDINARY_REGION_SPECIES.wakaba,[72,83],'작은 연두마을과 무궁 해안 사이, 넓은 초원과 물가를 돌아보세요. 북서쪽은 도라지 방면이에요.'),
  route29:region('29번도로','route','meadow',[-3,3],[161,163,165,179,194],[72,83],'연두마을과 무궁시티 사이. 풀숲과 작은 물가에 야생 포켓몬이 살아요.'),
  cherrygrove:region('무궁시티','town','coast',null,[],[60,83],'바닷가 작은 마을. 포켓몬센터에서 쉬고 북쪽 30번도로로 향해요.'),
  route30:region('30번도로','route','grove',[-2,4],[163,165,167,183,152,172,174],[60,69],'그늘진 숲길과 물가를 따라 북쪽으로 걸어요.'),
  route31:region('31번도로','route','pond',[-1,5],[163,165,167,177,194,153],[53,57],'연못을 돌아 서쪽 도라지시티로. 북쪽에는 어둠의 동굴이 있어요.'),
  violet:region('도라지 유적지대','route','lake',[1,7],ORDINARY_REGION_SPECIES.violet,[41,57],'호수와 모다피의탑, 작은 마을과 넓은 초원. 남서쪽 알프의 유적 입구로 들어가 석실을 탐험해 보세요.'),
  route32:region('32번도로','route','wetland',[1,7],[179,180,187,194,195,159,181],[41,70],'강가의 풀밭을 내려가면 연결동굴 입구를 만나요.'),
  union_cave:region('연결동굴','cave','cave',[3,9],[169,206,213,231,156,208,218],[41,84],'바위 사이 통로를 지나 33번도로와 고동마을에 닿아요.'),
  route33:region('33번도로','route','rain',[4,10],[165,167,187,190,155,219,240],[33,85],'비에 젖은 짧은 산길. 서쪽의 고동마을에서 쉬어 갈 수 있어요.'),
  azalea:region('고동마을','town','grove',null,[],[24,85],'숲에 둘러싸인 마을과 느림보우물. 서쪽은 너도밤나무숲이에요.'),
  ilex:region('고동·깊은 숲','forest','forest',[8,18],ORDINARY_REGION_SPECIES.ilex,[24,78],'작은 고동마을에서 넓은 너도밤나무숲으로. 고목과 시내를 지나 깊은 세레비 사당과 시간의 잔상을 찾아보세요.'),
  route34:region('34번도로','route','meadow',[10,18],[152,153,191,209,154,158,176],[18,58],'양지바른 풀밭을 지나 북쪽 금빛시티로 향해요.'),
  goldenrod:region('금빛·자연공원','route','park',[12,22],ORDINARY_REGION_SPECIES.goldenrod,[18,45],'작은 라디오타워와 상점 거리를 지나 넓은 자연공원으로. 네 꽃정원과 외곽 초원, 갈대 연못의 포켓몬을 찾아보세요.'),
  route35:region('35번도로','route','park',[12,20],[172,174,193,188,189,210],[18,32],'울타리 너머 넓은 풀밭. 북쪽 자연공원으로 길이 이어져요.'),
  national_park:region('자연공원','route','park',[14,22],[165,166,167,191,204,214,192],[18,19],'꽃밭과 둥근 산책길을 돌며 곤충 포켓몬을 찾아보세요.'),
  route36:region('36번도로','route','grove',[14,22],[155,156,157,182,196,235],[31,30],'동쪽 도라지, 서쪽 자연공원, 북쪽 37번도로가 만나는 갈림길이에요.'),
  route37:region('37번도로','route','autumn',[18,26],[152,153,198,234,168,197,200],[40,19],'가을빛 나무가 길을 감싸요. 북쪽에 인주시티의 탑이 보여요.'),
  ecruteak:region('인주·단풍숲','route','autumn',[22,34],ORDINARY_REGION_SPECIES.ecruteak,[41,9],'작은 전통 마을에서 너른 단풍숲으로. 불탄탑의 남겨진 마루와 방울탑의 목조 회랑·하늘빛 상층을 직접 둘러보세요.'),
  route38:region('38번도로','route','pasture',[24,34],[159,181,208,209,154,158,242],[29,10],'넓은 초원 사이를 지나 서쪽 39번도로로 향해요.'),
  route39:region('39번도로','route','pasture',[26,36],[172,180,174,241,205,212,233],[13,17],'목장 옆 언덕길을 내려가면 남쪽에 담청시티가 있어요.'),
  olivine:region('담청시티','town','coast',null,[],[13,33],'등대와 항구가 맞이하는 바닷가 도시. 서쪽 해안길은 진청 방면이에요.'),
  route40:region('40번수로','sea','sea',[28,38],[170,171,183,222,184,186,199],[7,47],'얕은 물과 해안 잔교를 따라 바닷길로 나가요.'),
  route41:region('41번수로','sea','sea',[30,42],[170,171,211,222,226,223,224],[7,62],'섬과 모래톱 사이. 서쪽은 진청시티, 남쪽은 소용돌이섬이에요.'),
  cianwood:region('진청시티','town','beach',null,[],[2,62],'절벽과 바다 사이의 마을. 동쪽 해안길에서 41번수로로 돌아갈 수 있어요.'),
  whirl:region('담청·바다·섬','sea','sea',[28,42],ORDINARY_REGION_SPECIES.whirl,[13,45],'동쪽 등대와 작은 담청 항구에서 진청 해변과 소용돌이 군도로. 바위 동굴 안의 세 공명종을 지나 은빛 성역을 탐험해 보세요.'),
  route42:region('42번도로','route','mountain',[30,42],[218,219,188,203,189,160,202],[56,9],'절구산 기슭을 돌아 인주시티와 황토마을을 이어요.'),
  mahogany:region('황토·분노의 호수','route','lake',[34,48],ORDINARY_REGION_SPECIES.mahogany,[69,9],'작은 황토 거점에서 넓은 호수와 갈대 물가로. 소나무 호숫길을 돌아 붉은 물결을 살펴보고, 동쪽 얼음샛길 안으로 들어가 보세요.'),
  route43:region('43번도로','route','wetland',[34,46],[164,166,204,168,228,229],[69,2],'습한 풀숲과 나무 사이로 북쪽 호수에 다가가요.'),
  lake_rage:region('분노의 호수','route','lake',[36,48],[192,210,195,211],[69,-5],'넓은 물가를 돌아 서식지를 살피고 남쪽으로 돌아갈 수 있어요.'),
  route44:region('44번도로','route','pond',[38,50],[178,176,223,162,227,237],[80,9],'연못 사이의 동쪽 길 끝에 얼음샛길이 열려 있어요.'),
  ice_path:{...region('얼음샛길 · 빙결 회랑','interior','ice',[42,54],[215,220,221,225,238,173,217],[86,12],'서리가 맺힌 입구에서 푸른 결정 회랑과 얼어붙은 물거울로. 안전한 돌길을 따라 북동쪽 출구를 찾으면 검은먹 방면으로 이어져요.'),parent:'mahogany'},
  blackthorn:region('검은먹 산악지대','route','mountain',[44,58],ORDINARY_REGION_SPECIES.blackthorn,[92,25],'푸른 기와의 작은 검은먹 거점에서 넓은 능선과 산악 초원으로. 계곡의 두 다리를 건너 용의굴 안쪽을 둘러보고, 남쪽 귀환길로 연두 해안에 돌아가 보세요.'),
  dragon_den:{...region('용의굴 · 푸른 숨결의 성소','interior','cave',[48,62],[169,206,213,232,246,247],[94,18],'고요한 물길 둘레의 돌참배길을 따라 깊은 사당으로. 푸른 광선과 폭포, 물거울에 비친 용의 기척을 살펴보세요.'),parent:'blackthorn'},
  route45:region('45번도로','route','mountain',[44,58],[207,216,217,231,232,246,247],[91,45],'협곡과 낮은 절벽 사이로 남쪽 산길을 내려가요.'),
  route46:region('46번도로','route','mountain',[4,12],[152,190,206,231,248,236,153],[85,69],'산기슭 길을 내려가면 29번도로의 북쪽 갈림길과 만나요.'),
  dark_cave:region('어둠의 동굴','cave','cave',[8,18],[169,206,213,240,218,219,157],[63,49],'31번도로 북쪽의 어두운 바위 서식지를 조사해 보세요.'),
  ruins_alph:{...region('알프의 유적 · 석실','interior','ruins',[10,20],[201,177,206,213],[27,66],'도라지 유적 안쪽. 문자석실·물거울 방·문장실에서 벽의 문양과 안농의 기척을 살펴보세요.'),parent:'violet'},
  mt_mortar:region('절구산','cave','cave',[34,46],[169,197,213,236,237,239,240],[56,2],'42번도로 북쪽 바위굴. 동굴 안쪽의 작은 서식지를 찾아보세요.'),
  silver:region('은빛 산맥','route','mountain',[55,72],[215,220,231,246],[99,60],'기존 특별 탐험 지역. 개발 지도에서 별도로 둘러볼 수 있어요.'),
});
export const WORLD_REGION_IDS = Object.freeze(Object.keys(WORLD_REGIONS));
// Original IDs remain valid for imported research. Their roads now belong to
// the single approved coastal map rather than separate loading screens.
export const COASTAL_FOLDED_REGIONS = Object.freeze(['route29','cherrygrove','route30','route31']);
export const VIOLET_FOLDED_REGIONS = Object.freeze(['route32','union_cave','route33','dark_cave']);
export const AZALEA_FOLDED_REGIONS = Object.freeze(['azalea']);
export const GOLDENROD_FOLDED_REGIONS = Object.freeze(['route34','route35','national_park']);
export const ECRUTEAK_FOLDED_REGIONS = Object.freeze(['route37']);
export const OLIVINE_FOLDED_REGIONS = Object.freeze(['route38','route39','olivine','route40','route41','cianwood']);
export const MAHOGANY_FOLDED_REGIONS = Object.freeze(['route42','route43','lake_rage','route44','mt_mortar']);
export const BLACKTHORN_FOLDED_REGIONS = Object.freeze(['route45','route46']);
export const canonicalRegion = id => COASTAL_FOLDED_REGIONS.includes(id) ? 'wakaba' : VIOLET_FOLDED_REGIONS.includes(id) ? 'violet' : AZALEA_FOLDED_REGIONS.includes(id) ? 'ilex' : GOLDENROD_FOLDED_REGIONS.includes(id) ? 'goldenrod' : ECRUTEAK_FOLDED_REGIONS.includes(id) ? 'ecruteak' : OLIVINE_FOLDED_REGIONS.includes(id) ? 'whirl' : MAHOGANY_FOLDED_REGIONS.includes(id) ? 'mahogany' : BLACKTHORN_FOLDED_REGIONS.includes(id) ? 'blackthorn' : id;
export const ACTIVE_WORLD_REGION_IDS = Object.freeze(WORLD_REGION_IDS.filter(id=>!COASTAL_FOLDED_REGIONS.includes(id)&&!VIOLET_FOLDED_REGIONS.includes(id)&&!AZALEA_FOLDED_REGIONS.includes(id)&&!GOLDENROD_FOLDED_REGIONS.includes(id)&&!ECRUTEAK_FOLDED_REGIONS.includes(id)&&!OLIVINE_FOLDED_REGIONS.includes(id)&&!MAHOGANY_FOLDED_REGIONS.includes(id)&&!BLACKTHORN_FOLDED_REGIONS.includes(id)));
const exits = Object.fromEntries(WORLD_REGION_IDS.map(id=>[id,[]]));
const cardinal = {west:[-26,0],east:[26,0],north:[0,-18],south:[0,18]};
const inside = (point,direction) => [point[0]+(direction==='west'?3.5:direction==='east'?-3.5:0),point[1]+(direction==='north'?3.5:direction==='south'?-3.5:0)];
function connect(a,dirA,b,dirB,pointA=cardinal[dirA],pointB=cardinal[dirB],options={}) {
  const add=(from,to,direction,point,arrival,extra={})=>exits[from].push({id:`road-${from}-${to}`,kind:'route',typeId:'route',region:from,direction,point:[...point],x:point[0],z:point[1],radius:2.7,activationRadius:1.05,destinationRegion:to,destinationName:WORLD_REGIONS[to].name,arrivalPosition:arrival,title:`${WORLD_REGIONS[to].name} 방면`,actionLabel:'길 따라 이동',label:`길 · ${WORLD_REGIONS[to].name}`,...extra});
  add(a,b,dirA,pointA,options.arrivalB||inside(pointB,dirB),options.a);add(b,a,dirB,pointB,options.arrivalA||inside(pointA,dirA),options.b);
}
connect('wakaba','north','violet','south',[-55,-53],[66,49],{arrivalB:[63.8,46]});
connect('violet','west','ilex','east',[-67,39],[67,-49],{arrivalB:[64,-46]});
connect('ilex','north','goldenrod','south',[8,-56],[-49,57]);
connect('goldenrod','north','ecruteak','south',[55,-56],[-30,57],{arrivalA:[53,-53],arrivalB:[-30,53.5]});
connect('route36','east','violet','north',[26,0],[-65,-45]);
connect('route36','north','ecruteak','south',[0,-18],[64,55],{arrivalB:[62,51.5]});
connect('ecruteak','west','whirl','east',[-73,3],[72,-20],{arrivalB:[68.5,-20]});
connect('ecruteak','east','mahogany','west',[73,-2],[-72,38],{arrivalA:[69.5,-2],arrivalB:[-68.5,38]});
connect('mahogany','inside','ice_path','outside',[63,-23],[0,28],{
 arrivalA:[63,-19],arrivalB:[0,24],
 a:{automatic:false,interactionOnly:true,guideDirection:'north',title:'얼음샛길 입구',actionLabel:'얼음샛길 안으로',label:'입구 · 얼음샛길'},
 b:{automatic:false,interactionOnly:true,guideDirection:'south',title:'황토로 돌아가는 서리 돌문',actionLabel:'황토 호숫길로',label:'출구 · 황토·분노의 호수'},
});
connect('ice_path','east','blackthorn','north',[24,-22],[-63,-55],{
 arrivalA:[21.5,-19.5],arrivalB:[-63,-51.5],
 a:{automatic:false,interactionOnly:true,guideDirection:'north',title:'검은먹으로 이어지는 얼음 돌문',actionLabel:'검은먹 방면으로',label:'출구 · 검은먹 산악지대'},
 b:{automatic:false,interactionOnly:true,guideDirection:'north',title:'황토로 이어지는 얼음샛길',actionLabel:'얼음샛길 안으로',label:'입구 · 얼음샛길'},
});
connect('blackthorn','south','wakaba','north',[21,56],[56,-51],{arrivalA:[21,52.5],arrivalB:[56,-47.5]});
connect('blackthorn','inside','dragon_den','outside',[20,-48],[0,31],{
 arrivalA:[16.5,-48],arrivalB:[0,27],
 a:{automatic:false,interactionOnly:true,guideDirection:'north',title:'용의굴 입구',actionLabel:'용의굴 안으로',label:'입구 · 용의굴'},
 b:{automatic:false,interactionOnly:true,guideDirection:'south',title:'검은먹으로 나가는 돌계단',actionLabel:'용의굴 밖으로',label:'출구 · 검은먹 산악지대'},
});
connect('violet','inside','ruins_alph','outside',[-43,15.8],[0,29],{
  arrivalA:[-43,19.2],arrivalB:[0,24],
  a:{automatic:false,interactionOnly:true,guideDirection:'north',title:'알프의 유적 입구',actionLabel:'유적 안으로',label:'입구 · 알프의 유적'},
  b:{automatic:false,interactionOnly:true,guideDirection:'south',title:'도라지로 나가는 돌계단',actionLabel:'유적 밖으로',label:'출구 · 도라지 유적지대'},
});
freeze(exits);
export const getJourneyExits = id => Object.hasOwn(exits,id)?exits[id]:Object.freeze([]);
export function getRouteAtPosition(region,position,{automatic=false}={}) {
  const [x,z]=Array.isArray(position)?position:[position?.x,position?.z];
  if(!Number.isFinite(x)||!Number.isFinite(z))return null;
  return getJourneyExits(region).filter(exit=>!automatic||exit.automatic!==false).map(exit=>({...exit,distance:Math.hypot(x-exit.x,z-exit.z)})).filter(exit=>exit.distance<=(automatic?exit.activationRadius:exit.radius)).sort((a,b)=>a.distance-b.distance)[0]||null;
}
export function findWorldPath(from,to) {
  from=canonicalRegion(from);to=canonicalRegion(to);
  if(!Object.hasOwn(WORLD_REGIONS,from)||!Object.hasOwn(WORLD_REGIONS,to))return [];
  const queue=[[from]],seen=new Set([from]);
  for(let i=0;i<queue.length;i++){const path=queue[i],last=path.at(-1);if(last===to)return path;for(const exit of getJourneyExits(last)){if(!seen.has(exit.destinationRegion)){seen.add(exit.destinationRegion);queue.push([...path,exit.destinationRegion]);}}}
  return [];
}

/** Actual ordinary field locations, shared by the dex and the loaded spawn data. */
export function getSpeciesHabitats(speciesId) {
  if(!Number.isInteger(speciesId)||speciesId<1||speciesId>248||[243,244,245].includes(speciesId))return [];
  return Object.freeze(ACTIVE_WORLD_REGION_IDS.filter(id=>(Object.hasOwn(ORDINARY_REGION_SPECIES,id)||['ruins_alph','ice_path','dragon_den'].includes(id))&&(WORLD_REGIONS[id].wildlife.includes(speciesId)||investigationsIn(id).some(site=>site.speciesId===speciesId))));
}
