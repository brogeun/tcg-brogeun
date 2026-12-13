import {COASTAL_LAYOUT} from './coastal-layout.mjs';
import {VIOLET_LAYOUT} from './violet-layout.mjs';
import {AZALEA_LAYOUT} from './azalea-layout.mjs';
import {GOLDENROD_LAYOUT} from './goldenrod-layout.mjs';
import {ECRUTEAK_LAYOUT} from './ecruteak-layout.mjs';
import {OLIVINE_LAYOUT} from './olivine-layout.mjs';
import {MAHOGANY_LAYOUT} from './mahogany-layout.mjs';
import {BLACKTHORN_LAYOUT} from './blackthorn-layout.mjs';
import {ICE_LAYOUT} from './ice-layout.mjs';
import {DRAGON_DEN_LAYOUT} from './dragon-den-layout.mjs';
import {ALPH_LAYOUT} from './alph-layout.mjs';
import {wildSpeciesPeriod,wildSpeciesMedium} from './wild-encounter-rules.mjs';
import {RARE_INVESTIGATIONS} from './habitat-distribution.mjs';
import {WORLD_REGIONS} from './world-map.mjs';
import {habitatContext} from './habitat-ecology.mjs';

export const FIELD_HABITATS=Object.freeze({wakaba:COASTAL_LAYOUT,violet:VIOLET_LAYOUT,ilex:AZALEA_LAYOUT,goldenrod:GOLDENROD_LAYOUT,ecruteak:ECRUTEAK_LAYOUT,whirl:OLIVINE_LAYOUT,mahogany:MAHOGANY_LAYOUT,blackthorn:BLACKTHORN_LAYOUT,ice_path:ICE_LAYOUT,dragon_den:DRAGON_DEN_LAYOUT,ruins_alph:ALPH_LAYOUT});
export const periodName=period=>period==='day'?'낮':period==='night'?'밤':'낮·밤';
/** Read the actual authored pools and the same period/medium rules as spawn. */
export function speciesHabitatGuide(id){
 const found=[];
 for(const [region,layout] of Object.entries(FIELD_HABITATS))for(const slot of layout.wildlife){
  const pool=slot.speciesPool||[slot.speciesId];if(!pool.includes(id))continue;
  const medium=wildSpeciesMedium(id,slot.medium||'ground');if(!medium)continue;
  const row={region,...habitatContext(region,slot.key,slot.place||slot.name||'야생 서식지'),period:wildSpeciesPeriod(id,pool.length===1?slot.period:'any'),medium,mode:'ordinary'};
  if(!found.some(x=>JSON.stringify(x)===JSON.stringify(row)))found.push(row);
 }
 for(const site of RARE_INVESTIGATIONS.filter(s=>s.speciesId===id))found.push({region:site.region,place:site.place,period:'any',medium:'ground',mode:'investigation',siteId:site.id});
 return found;
}

const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shortNames={wakaba:'연두',violet:'도라지',ilex:'깊은 숲',goldenrod:'금빛',ecruteak:'인주',whirl:'담청·바다',mahogany:'황토·호수',blackthorn:'검은먹',ice_path:'얼음샛길',dragon_den:'용의굴',ruins_alph:'알프 유적'};
const special={
 175:{summary:'도라지 마을길에서 만나기',place:'도라지 유적지대 · 마을길',body:'보랏빛 지붕이 모인 도라지 거점에서 토게피를 찾아보세요. 가까이 가서 손을 내밀면 바로 동료가 됩니다.'},
 185:{summary:'금빛 · 특별한 만남',place:'금빛·자연공원',body:'북동쪽 길의 이상한 나무에 물을 뿌려 보세요. 꼬지모를 쓰러뜨렸다면 쉼터에서 휴식한 뒤 공원 동쪽에서 다시 만날 수 있어요.'},
 230:{summary:'시드라에게 통신케이블',place:'담청의 물길',body:'담청에서 군도 서쪽 깊은 물길로 가면 낮과 밤 모두 시드라를 만날 수 있어요. 동료 메뉴에서 통신케이블을 사용하면 같은 개체가 킹드라로 진화합니다.'},
 243:{summary:'불탄탑의 번개 흔적',place:'인주·불탄탑',body:'불탄탑의 기억을 따라 번개의 흔적을 조사하세요. 그 뒤에는 인주 서쪽의 숨은 길로 들어가 뇌운 협곡에서 라이코를 만날 수 있어요.'},
 244:{summary:'불탄탑의 불꽃 흔적',place:'인주·불탄탑',body:'불탄탑의 기억을 따라 불꽃의 흔적을 조사하세요. 그 뒤에는 인주 들판의 숨은 길로 들어가 잿불 분화구에서 앤테이를 만날 수 있어요.'},
 245:{summary:'불탄탑의 맑은 물 흔적',place:'인주·불탄탑',body:'불탄탑의 기억을 따라 정화의 흔적을 조사하세요. 그 뒤에는 인주 동쪽의 숨은 길로 들어가 정화의 수경에서 스이쿤을 만날 수 있어요.'},
 249:{summary:'폭풍 아래 바다의 노래',place:'소용돌이섬',body:'연두 해안의 바닷길 해도를 펼친 뒤 소용돌이섬에서 세 개의 종을 찾아보세요. 동굴 안쪽 은빛 성역에서 심해 공명성소의 길이 열립니다.'},
 250:{summary:'두 탑을 잇는 무지개',place:'인주의 두 탑',body:'불탄탑에 남은 기억과 방울탑의 빛을 따라가 보세요. 기록을 완성하면 방울탑 앞에서 무지개 하늘정원으로 이어지는 길이 열립니다.'},
 251:{summary:'깊은 숲 시간의 사당',place:'고동·깊은 숲',body:'깊은 숲의 사당에서 시간의 흔적을 찾아보세요. 기록을 완성하면 사당에서 시간의 원시림으로 이어지는 길이 열립니다.'},
};
export function speciesHabitatGroups(id){
 const groups=[];
 for(const row of speciesHabitatGuide(id)){
  let group=groups.find(g=>g.region===row.region);if(!group){group={region:row.region,spots:[]};groups.push(group);}group.spots.push(row);
 }
 return groups;
}
export function habitatSummary(id){
 if(special[id])return special[id].summary;
 const groups=speciesHabitatGroups(id);if(!groups.length)return '서식지 살펴보기';
 const first=groups[0],periods=new Set(groups.flatMap(g=>g.spots.map(s=>s.period)));
 const period=periods.has('any')||periods.size>1?'낮·밤':periodName([...periods][0]);
 return `${shortNames[first.region]}${groups.length>1?' 외 '+(groups.length-1)+'곳':''} · ${first.spots[0].mode==='investigation'?'주변 흔적':period}`;
}
export function habitatDetailMarkup(species){
 const id=species.id,record=special[id];
 let content;
 if(record)content=`<p class="habitat-intro">${esc(record.place)}</p><p>${esc(record.body)}</p>`;
 else{
  const groups=speciesHabitatGroups(id),rare=groups.some(g=>g.spots.some(s=>s.mode==='investigation'));
  content=`<p class="habitat-intro">${rare?'주변에 남은 작은 흔적을 살펴보세요. 조용하다면 다른 곳을 둘러본 뒤 다시 찾아와도 좋아요.':'풍경 속에서 만날 수 있는 장소예요. 낮과 밤에 머무는 친구가 달라집니다.'}</p><div class="habitat-list">${groups.map(g=>`<section class="habitat-area"><h3>${esc(WORLD_REGIONS[g.region].name)}</h3>${g.spots.some(s=>s.habitatNote)?`<p class="habitat-area-note">${esc([...new Set(g.spots.map(s=>s.habitatNote).filter(Boolean))].join(' '))}</p>`:''}<ul>${g.spots.map(s=>`<li><strong>${esc(s.place)}</strong><span>${periodName(s.period)}${s.medium==='water'?' · 물가':''}${s.mode==='investigation'?' · 주변 흔적':''}</span></li>`).join('')}</ul></section>`).join('')}</div>`;
 }
 return `<p class="habitat-number">#${id} · 만날 수 있는 곳</p>${content}<button id="habitat-back" class="habitat-back">도감으로 돌아가기</button>`;
}
