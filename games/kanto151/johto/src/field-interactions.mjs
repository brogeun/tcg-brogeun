import {getRouteAtPosition} from './world-map.mjs';
const freezePoint = point => Object.freeze([...point]);
const EMPTY = Object.freeze([]);
const TRAVEL_RADIUS = 3.2;
const MISSION_RADIUS = 4.5;

function travelPortal(region, id, point, destinationRegion, destinationName, arrivalPosition) {
  return Object.freeze({
    id, kind: 'travel', typeId: 'travel', region, x: point[0], z: point[1], point: freezePoint(point),
    radius: TRAVEL_RADIUS, destinationRegion, destinationName,
    arrivalPosition: freezePoint(arrivalPosition), title: `${destinationName} 이동 포털`,
    actionLabel: '마을 이동', label: `마을 이동 · ${destinationName}`,
  });
}

// The original safe arrival harbor remains available; the coastal side now
// meets the approved integrated map at its actual southern wooden pier.
// A portal is an explicit action; standing inside one never starts travel by itself.
const TRAVEL_PORTALS = Object.freeze({
  dawn: Object.freeze([travelPortal('dawn', 'forest', [1.5, -19], 'wakaba', '연두 해안·초원', [53, 31])]),
  wakaba: Object.freeze([travelPortal('wakaba', 'dawn-return', [53, 46], 'dawn', '새벽물길 선착장', [1.5, -16])]),
});
const SERVICES = Object.freeze({
  dawn: Object.freeze([
    Object.freeze({id: 'guide', kind: 'service', typeId: 'service', x: -3.5, z: 1, point: freezePoint([-3.5, 1]), title: '항구 안내인', radius: TRAVEL_RADIUS, actionLabel: '대화', label: '안내 · 항구 안내인'}),
    Object.freeze({id: 'rest', kind: 'service', typeId: 'service', x: -10, z: -3, point: freezePoint([-10, -3]), title: '쉬어 가는 집', radius: TRAVEL_RADIUS, actionLabel: '쉼터 이용', label: '쉼터 · 쉬어 가는 집'}),
  ]),
});

export function getTravelPortals(region) {
  return Object.hasOwn(TRAVEL_PORTALS, region) ? TRAVEL_PORTALS[region] : EMPTY;
}

function coordinates(value) {
  const point = Array.isArray(value) ? value : [value?.x, value?.z];
  return Number.isFinite(point[0]) && Number.isFinite(point[1]) ? point : null;
}

function fieldService(value) {
  if(value&&['legend-gate','legend-exit','legend-lore','legend-encounter'].includes(value.kind)){
    const point=coordinates(value.point||value);return point?{...value,x:point[0],z:point[1],point:[...point],radius:Math.min(3.2,value.radius||3.2)}:null;
  }
  if (!value || !['rare-investigation','apple-tree','water-source','food','togepi-gift','sudowoodo','service','inscription','time-echo','tower','tower-exit','stairs-up','stairs-down','trace','hooh-memory','cave','cave-exit','cave-deeper','cave-return','cave-inscription','lugia-memory','red-memory','dragon-memory'].includes(value.kind)) return null;
  const point = coordinates(value.point || value);
  if (!point) return null;
  const title = String(value.title || '항구 안내');
  return {
    ...value, kind: value.kind, typeId: value.kind, x: point[0], z: point[1], point: [...point],
    radius: ['apple-tree','water-source','food','service'].includes(value.kind)?4.5:Math.min(['time-echo','hooh-memory','lugia-memory','red-memory','dragon-memory'].includes(value.kind)?4:TRAVEL_RADIUS, Number.isFinite(value.radius) && value.radius > 0 ? value.radius : TRAVEL_RADIUS),
    title, actionLabel: value.actionLabel || '안내 보기', label: value.label || `안내 · ${title}`,
  };
}

/** Select exactly one action for both the HUD and the E/mobile action button. */
export function resolveFieldInteraction({region, position, objective = null, landmarks = [],allowRoutes=true} = {}) {
  const player = coordinates(position);
  if (!player) return null;
  const near = candidate => {
    const distance = Math.hypot(player[0] - candidate.x, player[1] - candidate.z);
    return distance <= candidate.radius ? {...candidate, distance} : null;
  };

  // The visible doorway owns its action range, even when a story marker overlaps it.
  const portal = (allowRoutes?getTravelPortals(region):EMPTY).map(near).filter(Boolean).sort((a, b) => a.distance - b.distance)[0];
  if (portal) return portal;

  const blockedRoad=allowRoutes?landmarks.filter(value=>value?.kind==='route'&&value.blocked).map(near).filter(Boolean).sort((a,b)=>a.distance-b.distance)[0]:null;
  if(blockedRoad)return blockedRoad;
  const road = allowRoutes?getRouteAtPosition(region, player):null;
  if (road) return road;

  const services = new Map((allowRoutes&&Object.hasOwn(SERVICES, region) ? SERVICES[region] : EMPTY).map(value => [value.id, value]));
  for (const value of landmarks) {
    const service = fieldService(value);
    if (service) services.set(service.id, service);
  }
  const candidates = [...services.values()].map(near).filter(Boolean);
  for (const value of landmarks) {
    if(value?.kind !== 'wild' || !Number.isInteger(value.speciesId)) continue;
    const point = coordinates(value.point || value);
    if(!point) continue;
    const wild = near({...value,point,x:point[0],z:point[1],radius:Math.min(3.4,Number(value.radius)||3.4),kind:'wild',typeId:'wild'});
    if(wild) candidates.push(wild);
  }
  if (objective && objective.region === region && objective.phase !== 'captured') {
    const missions = [objective];
    for (const bell of objective.availableBells || EMPTY) {
      if (bell.actionId === objective.actionId) continue;
      const stone = landmarks.find(value => value?.kind === 'cave-inscription' && `lugia-${value.bell}` === bell.actionId);
      if (stone) missions.push({...bell, point: stone.point || stone});
    }
    const actionLabel = objective.bell ? '종 울리기' : objective.actionId === 'encounter' ? '전설과 마주하기' : objective.phase === 'weakened' ? '포획 이어가기' : '기록 조사';
    for (const mission of missions) {
      const point = coordinates(mission.point);
      if (!point) continue;
      const candidate = near({
        id: mission.actionId || 'objective', kind: 'mission', typeId: 'mission', region, x: point[0], z: point[1], point: [...point],
        radius: MISSION_RADIUS, title: mission.title || '기록 조사', actionId: mission.actionId,
        phase: objective.phase, actionLabel, label: `미션 · ${actionLabel}`,
      });
      if (candidate) candidates.push(candidate);
    }
  }
  const missionNearby=candidates.some(value=>value.kind==='mission');
   return candidates.filter(value=>!(missionNearby&&['time-echo','hooh-memory','lugia-memory','red-memory','dragon-memory','cave-inscription'].includes(value.kind))).sort((a, b) => Number(!a.kind.startsWith('legend-'))-Number(!b.kind.startsWith('legend-'))||Number(a.kind === 'wild')-Number(b.kind === 'wild') || a.distance - b.distance || Number(a.kind === 'mission') - Number(b.kind === 'mission'))[0] || null;
}
