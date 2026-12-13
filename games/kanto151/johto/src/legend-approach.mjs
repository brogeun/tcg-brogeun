import {realmForSpecies} from './legend-realms.mjs';
import {ECRUTEAK_LAYOUT} from './ecruteak-layout.mjs';
import {INTERIORS} from './ecruteak-interiors.mjs';
import {OLIVINE_LAYOUT} from './olivine-layout.mjs';
import {WHIRL_INTERIORS} from './whirl-interiors.mjs';

const spaceOf = scene => scene.caveSpace && scene.caveSpace !== 'field' ? scene.caveSpace : scene.towerSpace || 'field';

// Follow the real door, stair or path in the room the player is standing in.
// Its existing interaction owns E. The tracking marker is only for navigation.
export function legendApproach(objective, scene) {
  if (!objective) return objective;
  const realm = realmForSpecies(objective.speciesId);
  if (!realm) return objective;
  const inWhirl = realm.space === 'sanctum' && scene?.region === realm.region && !scene.legendRealm;
  if (objective.phase === 'investigating') {
    if (!inWhirl || objective.region !== realm.region || !objective.space) return objective;
  } else if (!['appeared', 'weakened'].includes(objective.phase)) return objective;
  const space = spaceOf(scene);
  const tracked = (title, point, space, directions) => ({
    ...objective, title, point: [...point], space, directions, approachOnly: true,
  });
  if (scene.legendRealm?.id === realm.id) {
    return tracked(realm.pokemon+'의 단상', realm.altar, 'legend-'+realm.id, '돌길을 따라 안쪽 단상으로 가세요.');
  }
  function door(title, site, directions) {
    return tracked(title, [site.x, site.z], space, directions);
  }
  if (objective.phase === 'investigating') {
    if (objective.space === space) return objective;
    if (space === 'sanctum') return door('세 울림의 암굴로 돌아가는 길', WHIRL_INTERIORS.sanctum.points.find(p => p.kind === 'cave-return'), '들어온 길로 돌아가세요.');
    if (space === 'cave' && objective.space === 'field') return door('동굴 출구', WHIRL_INTERIORS.cave.exit, '섬 밖으로 나가 해류를 살펴보세요.');
  }
  if (scene.region === realm.region && !scene.legendRealm && realm.space === 'bell-upper') {
    if (space === 'field') return door('방울탑 입구', ECRUTEAK_LAYOUT.towers.find(t => t.id === 'bell').door, '방울탑 문을 지나 목조 회랑으로 들어가세요.');
    if (space === 'burned') return door('불탄탑 출구', INTERIORS.burned.exit, '불탄탑 밖으로 나와 방울탑으로 가세요.');
    if (space === 'bell') return door('상층으로 오르는 계단', INTERIORS.bell.points.find(p => p.kind === 'stairs-up'), '목조 회랑 안쪽 계단을 올라가세요.');
  }
  if (inWhirl) {
    if (space === 'field') return door('소용돌이섬 동굴 입구', OLIVINE_LAYOUT.caveEntrance, '섬의 동굴 입구로 들어가세요.');
    if (space === 'cave') return door('폭포 너머 은빛 성역', WHIRL_INTERIORS.cave.points.find(p => p.kind === 'cave-deeper'), '암굴 안쪽 폭포를 지나 은빛 성역으로 가세요.');
  }
  return tracked(realm.name+' 입구', realm.gate, realm.space, realm.approachText);
}

export function isObjectiveInCurrentSpace(objective, scene) {
  if (!objective || objective.phase === 'captured' || objective.region !== scene.region) return false;
  const space = scene.legendRealm ? 'legend-'+scene.legendRealm.id : spaceOf(scene);
  return (objective.space || 'field') === space;
}
