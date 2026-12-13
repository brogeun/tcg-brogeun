import {WORLD_REGIONS,ACTIVE_WORLD_REGION_IDS,canonicalRegion,getJourneyExits,findWorldPath} from './world-map.mjs';
import {getTravelPortals} from './field-interactions.mjs';
const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const directionName = direction => ({north:'북쪽',south:'남쪽',east:'동쪽',west:'서쪽',inside:'입구 안쪽',outside:'바깥쪽'}[direction]||'길');
export const directionArrow = direction => ({north:'↑',south:'↓',east:'→',west:'←',inside:'↳',outside:'↩'}[direction]||'◇');

// A legible connection diagram for the approved eight fields. These positions
// describe the travel graph, never collision, save coordinates or new roads.
export const WORLD_ATLAS_NODES=Object.freeze({
 wakaba:{x:750,y:510,n:1,lines:['연두 해안','초원']},
 violet:{x:460,y:510,n:2,lines:['도라지','유적지대']},
 ilex:{x:170,y:405,n:3,lines:['고동','깊은 숲']},
 goldenrod:{x:170,y:250,n:4,lines:['금빛','자연공원']},
 ecruteak:{x:460,y:90,n:5,lines:['인주','단풍숲']},
 whirl:{x:160,y:90,n:6,lines:['담청','바다·섬']},
 mahogany:{x:750,y:90,n:7,lines:['황토','분노의 호수']},
 blackthorn:{x:750,y:330,n:8,lines:['검은먹','산악지대']},
 ice_path:{x:750,y:210,lines:['얼음샛길']},
 route36:{x:460,y:300,lines:['36번 지름길']},
 ruins_alph:{x:460,y:640,lines:['알프의 유적']},
 dragon_den:{x:940,y:330,lines:['용의굴']},
 dawn:{x:750,y:640,lines:['새벽물길 선착장']},
 silver:{x:170,y:640,lines:['은빛 산맥','별도 특별 지역']},
});
export function worldItinerary(from,to){
 from=canonicalRegion(from);to=canonicalRegion(to);
 if(!Object.hasOwn(WORLD_REGIONS,from)||!Object.hasOwn(WORLD_REGIONS,to))return [];
 if(from===to)return [from];
 const path=findWorldPath(from==='dawn'?'wakaba':from,to==='dawn'?'wakaba':to);
 return path.length?(from==='dawn'?['dawn',...path]:path).concat(to==='dawn'?['dawn']:[]):[];
}
export function journeyExit(region,id){return [...getJourneyExits(region),...getTravelPortals(region)].find(exit=>exit.id===id)||null;}
export function navigationHint(exit,position){
 if(!exit)return null;
 const dx=exit.x-position.x,dz=exit.z-position.z,distance=Math.hypot(dx,dz);
 const bearings=['북쪽','북동쪽','동쪽','남동쪽','남쪽','남서쪽','서쪽','북서쪽'];
 const bearing=distance<1?'바로 앞':bearings[((Math.round(Math.atan2(dx,-dz)/(Math.PI/4))%8)+8)%8];
 const mode=exit.kind==='travel'?'푸른 포털 앞에서 E':exit.interactionOnly?'입구 앞에서 E':'길 끝까지 걸어서 이동';
 return {distance:Math.ceil(distance),bearing,mode,near:distance<=exit.radius};
}
export function navigationCompassAngle(orbit={}){const yaw=orbit.yaw||0,pitch=orbit.pitch||.7;return Math.atan2(Math.sin(yaw),Math.cos(yaw)*Math.sin(pitch));}
const edgeKey=(a,b)=>[a,b].sort().join(':');
export function worldMapDiagram(current,destination=current){
 current=canonicalRegion(current);destination=canonicalRegion(destination);
 const itinerary=worldItinerary(current,destination),highlight=new Set(itinerary.slice(1).map((id,i)=>edgeKey(itinerary[i],id))),seen=new Set(),lines=[];
 for(const id of ACTIVE_WORLD_REGION_IDS)for(const exit of [...getJourneyExits(id),...getTravelPortals(id)]){
  const to=exit.destinationRegion,key=edgeKey(id,to);if(seen.has(key))continue;seen.add(key);
  const a=WORLD_ATLAS_NODES[id],b=WORLD_ATLAS_NODES[to];if(!a||!b)continue;
  const kind=exit.kind==='travel'?'portal':exit.interactionOnly?'door':'road';
  lines.push(`<path class="atlas-edge atlas-${kind}${highlight.has(key)?' atlas-selected':''}" d="M${a.x} ${a.y}L${b.x} ${b.y}"/>`);
 }
 const nodes=ACTIVE_WORLD_REGION_IDS.map(id=>{
  const n=WORLD_ATLAS_NODES[id];if(!n)return '';
  const width=n.n?180:id==='dragon_den'?122:170,height=n.n?76:52;
  const title=WORLD_REGIONS[id].name,tag=n.n?String(n.n).padStart(2,'0'):id==='dawn'?'PORT':id==='silver'?'별도':'길목';
  return `<a href="#map-directions" data-map-region="${id}" aria-label="${esc(title)} 길 찾기"><g transform="translate(${n.x-width/2} ${n.y-height/2})" class="atlas-node${n.n?' atlas-area':''}${current===id?' atlas-current':''}${destination===id?' atlas-destination':''}${id==='silver'?' atlas-separate':''}"><rect width="${width}" height="${height}" rx="12"/><text class="atlas-number" x="13" y="${n.n?24:18}">${tag}</text>${n.lines.map((line,i)=>`<text class="atlas-label" x="${n.n?43:width/2}" y="${n.n?32+i*23:32+i*14}"${n.n?'':' text-anchor="middle"'}>${esc(line)}</text>`).join('')}${current===id?`<circle class="atlas-here" cx="${width-12}" cy="13" r="4"/>`:''}</g></a>`;
 }).join('');
 return `<svg viewBox="0 0 1030 710" role="group" aria-label="성도 여덟 권역 연결도. 지역을 누르면 길 찾기를 표시합니다."><g class="atlas-edges">${lines.join('')}</g>${nodes}</svg>`;
}
export function worldMapMarkup(current){
 return `<p class="map-location">현재 위치 <strong>${esc(WORLD_REGIONS[current].name)}</strong></p><p class="atlas-intro">여덟 풍경을 잇는 길<span>지역을 눌러 이동 순서를 살펴보세요.</span></p><div id="map-atlas" class="journey-atlas">${worldMapDiagram(current)}</div><div class="atlas-legend"><span>━ 걸어서 잇는 길</span><span>┄ E로 드나드는 입구</span><span class="atlas-portal-key">┄ 항구의 푸른 포털</span><span>● 현재 위치</span></div><label class="map-select-label" for="map-destination">가고 싶은 곳의 길 찾기</label><select id="map-destination">${ACTIVE_WORLD_REGION_IDS.map(id=>[id,WORLD_REGIONS[id]]).map(([id,r])=>`<option value="${id}"${id===current?' selected':''}>${esc(r.name)}</option>`).join('')}</select><div id="map-directions" class="map-directions" aria-live="polite">${worldDirections(current,current)}</div><p class="map-footnote">길은 걸어서, 동굴과 유적은 문 앞에서 E로 이동해요. 실제 지형의 크기와 거리는 다를 수 있습니다. 작은 화면에서는 연결도를 옆으로 밀어 살펴보세요.</p>`;
}
export function worldDirections(from,to){
 from=canonicalRegion(from);to=canonicalRegion(to);
 const path=worldItinerary(from,to);
 if(!path.length)return '<p>이곳은 별도로 둘러보는 특별 지역입니다. 여덟 권역과 이어지는 길은 아직 없습니다.</p>';
 if(from===to){const exits=[...getJourneyExits(from),...getTravelPortals(from)];return '<p>지금 이곳에 있어요. 주변 길을 선택하면 현장 표식과 거리 안내를 볼 수 있어요.</p>'+exits.map(e=>`<p>${directionArrow(e.direction)} ${esc(e.destinationName)} · ${e.kind==='travel'?'푸른 포털에서 E':e.interactionOnly?'문 앞에서 E':'걸어서 이동'}</p>`).join('');}
 const steps=path.slice(1).map((id,i)=>{
  const exit=[...getJourneyExits(path[i]),...getTravelPortals(path[i])].find(e=>e.destinationRegion===id);
  const mode=exit?.kind==='travel'?'푸른 포털에서 E':exit?.interactionOnly?'입구 앞에서 E':'길 끝까지 걸어서';
  return `<li><strong>${esc(WORLD_REGIONS[id].name)}</strong><small>${mode}</small></li>`;
 });
 const first=[...getJourneyExits(from),...getTravelPortals(from)].find(e=>e.destinationRegion===path[1]);
 return `<p class="itinerary-start">${first?.interactionOnly||first?.kind==='travel'?`${esc(first.title)} 앞에서 E를 눌러 주세요.`:`${directionArrow(first?.direction)} ${directionName(first?.direction)} ${esc(WORLD_REGIONS[path[1]].name)} 방면으로 걸어요.`}</p><ol class="itinerary-steps">${steps.join('')}</ol>${first?`<button id="map-follow" data-follow-exit="${esc(first.id)}">첫 번째 길 안내 켜기</button>`:''}`;
}
