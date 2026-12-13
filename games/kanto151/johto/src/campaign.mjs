import {getJohtoEligibility} from '../../src/johto-eligibility.mjs';
import {upgradeTogepiAcquisition} from './legacy-togepi.mjs';
import {JOHTO_LEVEL_CAP, createProgression, validateProgression, encounterLevel} from './progression.mjs';
import {migrateLegacyExperience,validateLegacyExperience} from './legacy-experience.mjs';
import {validateLegendEncounters} from './legend-encounters.mjs';
import {validateInvestigations} from './rare-investigations.mjs';
import {WORLD_REGION_IDS, ORIGINAL_REGIONS} from './world-map.mjs';
import {COASTAL_MAP_LAYOUT} from './coastal-transition.mjs';
import {VIOLET_MAP_LAYOUT} from './violet-transition.mjs';
import {AZALEA_MAP_LAYOUT} from './azalea-transition.mjs';
import {GOLDENROD_MAP_LAYOUT} from './goldenrod-transition.mjs';
import {ECRUTEAK_MAP_LAYOUT} from './ecruteak-transition.mjs';
import {OLIVINE_MAP_LAYOUT} from './olivine-transition.mjs';
import {MAHOGANY_MAP_LAYOUT,ICE_MAP_LAYOUT} from './mahogany-transition.mjs';
import {BLACKTHORN_MAP_LAYOUT,DRAGON_MAP_LAYOUT} from './blackthorn-transition.mjs';
import {makePokemon,registerCaught} from '../../src/core.mjs';
import {validateDefaultState} from './default-state.mjs';
import {isLegalEvolution,captureStatSpecies,normalizeLegacyBalls,getSpecialAcquisitionState,sudowoodoAvailable,validateAcquisitionRecords,hasAcquisitionProvenance,expeditionEvolutionOptions as evolutionChoices,performExpeditionEvolution} from './acquisition.mjs';
export {SUDOWOODO_KEY,sudowoodoAvailable,getSpecialAcquisitionState} from './acquisition.mjs';
// The Johto workshop is deliberately isolated from Kanto's save/storage layer.
// Every change below affects only an explicitly created in-memory expedition.
const clone = value => structuredClone(value);
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const unique = values => Array.isArray(values) && new Set(values).size === values.length;
const UID = /^[A-Za-z0-9_.-]{1,80}$/;
export const REGIONS = WORLD_REGION_IDS;
const LEGACY_REGIONS = Object.freeze(ORIGINAL_REGIONS.filter(region => region !== 'dawn'));
const LEGENDS = new Set([243, 244, 245, 249, 250, 251]);
const freeze = value => {
 if (object(value) || Array.isArray(value)) {
  for (const item of Object.values(value)) freeze(item);
  Object.freeze(value);
 }
 return value;
};

export const EVENT_IDS = Object.freeze(['lugia', 'hooh', 'celebi']);
export const RED_GYARADOS_KEY = 'mahogany-red-gyarados';
export const redGyaradosAvailable = expedition => (expedition?.uniqueEncounters?.redGyarados?.status ?? 'available') === 'available';
export const EVENTS = freeze([
 {
  id: 'lugia', speciesId: 249, name: '루기아 · 폭풍 아래의 노래', region: 'whirl',
  description: '서로 다른 세 종소리가 잠든 해류를 깨운다. 폭풍의 눈 아래, 바다의 수호자가 당신의 의지를 시험한다.',
  steps: [
   {actionId: 'lugia-chart', title: '파도에 젖은 은빛 해도', body: '연구소의 해도를 펼치자 소용돌이섬의 세 종이 떠오릅니다. 바람이 멈추는 곳에서 해류의 숨을 읽어 보세요.', region: 'wakaba', point: [10, 4], cue: 'lugia-tide-chart'},
   {actionId: 'lugia-current', title: '거꾸로 흐르는 물길', body: '물살을 거스르지 않고 고요한 틈을 따라갑니다. 섬의 울림이 가라앉고, 세 개의 종에 이르는 길이 열립니다.', region: 'whirl', point: [-15, 12], cue: 'lugia-tide'},
    {actionId: 'lugia-west-bell', bell: true, title: '서쪽 종 · 먼 바다', body: '낮은 종소리에 파도가 한 박자 멎습니다. 수면 아래로 은빛 그림자가 스칩니다.', region: 'whirl', point: [-18, -8], cue: 'lugia-bell-west'},
    {actionId: 'lugia-east-bell', bell: true, title: '동쪽 종 · 돌아오는 바람', body: '맑은 종소리가 돌기둥 사이를 돕니다. 바닥에 붙어 있던 은빛 깃털이 살짝 떠오릅니다.', region: 'whirl', point: [18, -7], cue: 'lugia-bell-east'},
    {actionId: 'lugia-depth-bell', bell: true, title: '깊은 종 · 심해의 심장', body: '종 아래 고인 물에 둥근 파문이 번집니다. 발밑에서 묵직한 울림이 돌아옵니다.', region: 'whirl', point: [0, -18], cue: 'lugia-bell-depth'},
   {actionId: 'lugia-storm', title: '폭풍의 눈에서 기다리는 것', body: '비바람 한가운데 고요한 원이 열립니다. 은빛 날개가 수면을 가르고, 루기아의 노래가 폭풍보다 깊게 울립니다. 이제 직접 마주할 때입니다.', region: 'whirl', point: [0, 0], cue: 'lugia-storm'},
  ],
 },
 {
  id: 'hooh', speciesId: 250, name: '칠색조 · 재에서 피는 무지개', region: 'ecruteak',
  description: '불탄탑에 남은 세 생명의 기억을 따라간다. 잿빛 봉화가 다시 타오르면, 하늘에 약속의 일곱 빛이 걸린다.',
  steps: [
   {actionId: 'hooh-ashes', title: '불탄탑이 기억하는 밤', body: '검게 그을린 기둥에 손을 얹자 천둥과 불꽃, 그리고 비의 기억이 겹칩니다. 세 생명이 다시 달리기 시작한 흔적을 찾아 주세요.', region: 'ecruteak', point: [-15, -12], cue: 'hooh-ash'},
   {actionId: 'hooh-thunder-trace', title: '번개가 남긴 발자국', body: '노란 번갯불이 새겨진 돌에서 라이코의 맥박이 느껴집니다. 먼 풀밭에서 포효가 들립니다. 이제 인주의 숨은 길에서 뇌운 협곡으로 들어가 라이코와 마주할 수 있습니다.', region: 'ecruteak', point: [-17, 6], cue: 'hooh-thunder', unlockSpeciesId: 243},
   {actionId: 'hooh-fire-trace', title: '식지 않는 재의 온기', body: '재 속의 붉은 발자국에 새 불꽃이 피어납니다. 앤테이의 기억이 깨어나며 잿불 분화구로 이어지는 숨은 길에 온기가 돌아옵니다.', region: 'ecruteak', point: [16, 7], cue: 'hooh-fire', unlockSpeciesId: 244},
   {actionId: 'hooh-rain-trace', title: '맑아진 물에 비친 약속', body: '스이쿤의 발자국 아래에서 탁한 물이 맑아집니다. 정화의 수경으로 이어지는 길이 열립니다. 번개와 불, 비는 다시 살아가는 시작이었습니다.', region: 'ecruteak', point: [0, 18], cue: 'hooh-rain', unlockSpeciesId: 245},
   {actionId: 'hooh-beacon', title: '세 기억으로 켜는 봉화', body: '세 흔적을 봉화에 바칩니다. 차가웠던 잿더미에 따뜻한 빛이 번지고, 바람에 실린 방울 소리가 하늘로 올라갑니다.', region: 'ecruteak', point: [0, -5], cue: 'hooh-fire-beacon'},
   {actionId: 'hooh-rainbow', title: '일곱 빛이 돌아오는 하늘', body: '구름이 걷히자 무지개가 탑 위로 이어집니다. 칠색조가 불빛 같은 깃털을 흩날리며 내려옵니다. 되살아난 약속을 지킬 마음을 보여 주세요.', region: 'ecruteak', point: [0, -19], cue: 'hooh-rainbow'},
  ],
 },
 {
  id: 'celebi', speciesId: 251, name: '세레비 · 숲이 기억하는 내일', region: 'ilex',
  description: '과거의 뿌리, 현재의 샘, 미래의 어린 나무를 회복한다. 세 시간이 만나는 사당에서 아직 오지 않은 숲의 목소리를 듣는다.',
  steps: [
   {actionId: 'celebi-shrine', title: '멈춘 숲의 사당', body: '사당의 방울은 움직이는데 소리는 나지 않습니다. 바랜 잎 한 장에 과거와 현재, 미래의 숲이 겹쳐 보입니다.', region: 'ilex', point: [0, 0], cue: 'celebi-time-shrine'},
   {actionId: 'celebi-past', title: '과거 · 상처 입은 뿌리', body: '오래전 숲으로 한 걸음 들어갑니다. 상처 난 뿌리 주위의 돌을 걷어내자 잊혔던 초록빛이 돌아오고, 현재의 나무가 크게 숨을 쉽니다.', region: 'ilex', point: [-17, -10], cue: 'celebi-past'},
   {actionId: 'celebi-present', title: '현재 · 다시 흐르는 샘', body: '지금 이 순간의 샘을 막은 잔해를 치웁니다. 맑은 물이 숲 전체에 흐르자 시간을 잇는 작은 빛들이 수면 위에 떠오릅니다.', region: 'ilex', point: [15, 9], cue: 'celebi-present'},
   {actionId: 'celebi-future', title: '미래 · 아직 작은 숲', body: '아직 자라지 않은 내일의 묘목을 돌봅니다. 한 그루의 어린 나무 뒤로 수많은 새 나무의 그림자가 펼쳐집니다. 숲은 당신의 선택을 기억합니다.', region: 'ilex', point: [-4, 19], cue: 'celebi-future'},
   {actionId: 'celebi-return', title: '세 시간이 만나는 자리', body: '사당에서 세 숲의 빛이 포개집니다. 처음으로 방울 소리가 울리고, 세레비가 시간의 틈에서 고개를 내밉니다. 지켜 낸 숲의 마음으로 인사를 건네세요.', region: 'ilex', point: [0, 0], cue: 'celebi-time-return'},
  ],
 },
]);

function eventDefinition(eventId) {
 const definition = EVENTS.find(event => event.id === eventId);
 if (!definition) throw Error('알 수 없는 성도 전설 이벤트입니다.');
 return definition;
}

// Historical development exports validate these fields verbatim. The harbor
// uses the same eligibility facts, with its own current boarding state.
export function getGateStatus(kantoSave) {
 const {registered, mewtwoCaught, eligible} = getJohtoEligibility(kantoSave);
 const reason = eligible
  ? '성도 초대 조건을 달성했어요. 확장팩을 준비 중이므로 항로는 아직 열리지 않아요.'
  : registered < 151
   ? `관동 도감 ${registered}/151종 · 관동 151종 등록과 뮤츠 포획이 필요해요.`
   : '관동 도감을 완성했어요. 뮤츠 포획 기록을 확인하면 성도 초대 조건이 충족돼요.';
 return {eligible, registered, total: 151, mewtwoCaught, open: false, label: 'Coming Soon', reason};
}

export function createExpedition(kantoSave, {preview = false} = {}) {
 if (typeof preview !== 'boolean') throw Error('개발 미리보기 설정이 올바르지 않습니다.');
 const snapshot = clone(kantoSave ?? {version: 3, collection: [], party: [], dex: {}, bosses: []});
 if (!object(snapshot)) throw Error('관동 저장 기록이 올바르지 않습니다.');
 const gate = getGateStatus(snapshot);
 if (!gate.eligible && !preview) throw Error('관동 151종 등록과 뮤츠 포획을 먼저 완료해야 합니다.');
 const expedition = {
  schema: 'kanto151-johto-development', version: 2, mode: 'development', preview,
  gate, kantoSnapshot: freeze(snapshot), region: 'dawn', position: [0, 17],
  progression: createProgression(snapshot),
  collection: clone(snapshot.collection ?? []), party: clone(snapshot.party ?? []),
  inventory: clone(snapshot.inventory ?? {}), coins: snapshot.coins ?? 0,
  dex: {}, research: Object.fromEntries(ORIGINAL_REGIONS.map(region => [region, {caught: [], sites: []}])),
  roamerUnlocks: [], nextUid: 1,
  uniqueEncounters: {redGyarados: {status: 'available'}},
  events: Object.fromEntries(EVENT_IDS.map(id => [id, {step: 0, phase: 'investigating', victories: 0, captured: false}])),
 };
  normalizeLegacyBalls(expedition);validateExpedition(expedition);migrateLegacyExperience(expedition);
  return validateExpedition(expedition);
}

// Version one exports are upgraded on a clone, after enforcing their former
// 100-level contract. Their field progress and imported snapshot stay intact.
export function upgradeExpedition(value) {
 const expedition = clone(value);
 if (expedition?.version === 1) {
  if (!object(expedition.research) || Object.keys(expedition.research).length !== LEGACY_REGIONS.length || LEGACY_REGIONS.some(region => !object(expedition.research[region])) || !Array.isArray(expedition.collection) || expedition.collection.some(pokemon => !Number.isInteger(pokemon?.level) || pokemon.level < 1 || pokemon.level > 100)) throw Error('성도 개발 기록이 올바르지 않습니다: 이전 성장 기록');
  expedition.version = 2;
  expedition.research.dawn = {caught: [], sites: []};
  expedition.progression = createProgression(expedition.kantoSnapshot);
 }
 upgradeTogepiAcquisition(expedition.acquisitions);
 normalizeLegacyBalls(expedition);
 validateExpedition(expedition);
  migrateLegacyExperience(expedition);
  validateExpedition(expedition);
 freeze(expedition.kantoSnapshot);
 return expedition;
}

export function validateExpedition(expedition) {
 const invalid = reason => { throw Error(`성도 개발 기록이 올바르지 않습니다: ${reason}`); };
 const e = expedition;
 if (!object(e) || e.schema !== 'kanto151-johto-development' || e.version !== 2 || e.mode !== 'development' || typeof e.preview !== 'boolean') invalid('형식');
 if (!object(e.kantoSnapshot) || !object(e.kantoSnapshot.dex) || !Array.isArray(e.kantoSnapshot.collection) || !Array.isArray(e.kantoSnapshot.party) || !Array.isArray(e.kantoSnapshot.bosses)) invalid('관동 원본');
 validateProgression(e);
  validateLegendEncounters(e,invalid);
 const expectedGate = getGateStatus(e.kantoSnapshot);
 if (!object(e.gate) || Object.entries(expectedGate).some(([key, value]) => e.gate[key] !== value)) invalid('입장 조건');
 if (!e.preview && !e.gate.eligible) invalid('관동 완료 조건');
 if (e.mapLayout !== undefined && e.mapLayout !== COASTAL_MAP_LAYOUT) invalid('지도 배치');
 if (e.violetLayout !== undefined && e.violetLayout !== VIOLET_MAP_LAYOUT) invalid('도라지 배치');
 if (e.forestLayout !== undefined && e.forestLayout !== AZALEA_MAP_LAYOUT) invalid('깊은 숲 배치');
 if (e.parkLayout !== undefined && e.parkLayout !== GOLDENROD_MAP_LAYOUT) invalid('금빛 공원 배치');
 if (e.ecruteakLayout !== undefined && e.ecruteakLayout !== ECRUTEAK_MAP_LAYOUT) invalid('인주 단풍숲 배치');
 if (e.seaLayout !== undefined && e.seaLayout !== OLIVINE_MAP_LAYOUT) invalid('담청 바다 배치');
 if (e.lakeLayout !== undefined && e.lakeLayout !== MAHOGANY_MAP_LAYOUT) invalid('황토 호수 배치');
 if (e.iceLayout !== undefined && e.iceLayout !== ICE_MAP_LAYOUT) invalid('얼음샛길 배치');
 if (e.mountainLayout !== undefined && e.mountainLayout !== BLACKTHORN_MAP_LAYOUT) invalid('검은먹 산악 배치');
 if (e.dragonLayout !== undefined && e.dragonLayout !== DRAGON_MAP_LAYOUT) invalid('용의굴 배치');
 if (!REGIONS.includes(e.region) || !Array.isArray(e.position) || e.position.length !== 2 || e.position.some(value => !Number.isFinite(value))) invalid('위치');
 const coastal=e.region==='wakaba'&&e.mapLayout===COASTAL_MAP_LAYOUT;
 const violet=e.region==='violet'&&e.violetLayout===VIOLET_MAP_LAYOUT,alph=e.region==='ruins_alph'&&e.violetLayout===VIOLET_MAP_LAYOUT;
 const forest=e.region==='ilex'&&e.forestLayout===AZALEA_MAP_LAYOUT||e.region==='goldenrod'&&e.parkLayout===GOLDENROD_MAP_LAYOUT||e.region==='ecruteak'&&e.ecruteakLayout===ECRUTEAK_MAP_LAYOUT||e.region==='whirl'&&e.seaLayout===OLIVINE_MAP_LAYOUT||e.region==='mahogany'&&e.lakeLayout===MAHOGANY_MAP_LAYOUT||e.region==='blackthorn'&&e.mountainLayout===BLACKTHORN_MAP_LAYOUT;
 const ice=e.region==='ice_path'&&e.iceLayout===ICE_MAP_LAYOUT;
 const dragon=e.region==='dragon_den'&&e.dragonLayout===DRAGON_MAP_LAYOUT;
 if (coastal ? e.position[0]<-76||e.position[0]>76||e.position[1]<-58||e.position[1]>56 : violet ? Math.abs(e.position[0])>75||Math.abs(e.position[1])>56 : alph ? Math.abs(e.position[0])>24||Math.abs(e.position[1])>31 : forest ? Math.abs(e.position[0])>75||Math.abs(e.position[1])>60 : ice ? Math.abs(e.position[0])>32||Math.abs(e.position[1])>32 : dragon ? Math.abs(e.position[0])>33||Math.abs(e.position[1])>35 : e.position.some(value=>Math.abs(value)>70)) invalid('위치');
 if (!Array.isArray(e.collection) || e.collection.length > 20000 || !unique(e.party) || e.party.length > 6) invalid('포켓몬 목록');
 const uids = new Set();
 const liveByUid = new Map();
 for (const pokemon of e.collection) {
  if (!object(pokemon) || !UID.test(pokemon.uid) || typeof pokemon.uid !== 'string' || uids.has(pokemon.uid) || !Number.isInteger(pokemon.id) || pokemon.id < 1 || pokemon.id > 251 || !Number.isInteger(pokemon.level) || pokemon.level < 1 || pokemon.level > JOHTO_LEVEL_CAP || !Number.isFinite(pokemon.hp) || pokemon.hp < 0 || !Number.isFinite(pokemon.exp) || pokemon.exp < 0 || typeof pokemon.shiny !== 'boolean') invalid('포켓몬 개체');
  uids.add(pokemon.uid);
  liveByUid.set(pokemon.uid, pokemon);
 }
 if (e.party.some(uid => !uids.has(uid))) invalid('파티 연결');
 const originals = e.kantoSnapshot.collection ?? [];
 if (!Array.isArray(originals) || !unique(originals.map(pokemon => pokemon?.uid))) invalid('관동 원본 목록');
 const originalByUid = new Map(originals.map(pokemon => [pokemon.uid, pokemon]));
 if (!unique(e.kantoSnapshot.party) || e.kantoSnapshot.party.length > 6 || e.kantoSnapshot.party.some(uid => !originalByUid.has(uid))) invalid('관동 원본 파티');
 for (const original of originals) {
  const live=liveByUid.get(original?.uid);
  if (!object(original) || !Number.isInteger(original.id) || original.id < 1 || original.id > 151 || typeof original.uid !== 'string' || !UID.test(original.uid) || !Number.isInteger(original.level) || original.level < 1 || original.level > 100 || !Number.isFinite(original.hp) || original.hp < 0 || !Number.isFinite(original.exp) || original.exp < 0 || typeof original.shiny !== 'boolean' || !live || !isLegalEvolution(original.id,live.id) || live.shiny!==original.shiny) invalid('관동 포켓몬 보존');
 }
 // Older v2 exports have no unique encounter record. Only this named, shiny
 // lake individual may be added below #152; the imported Kanto roster stays exact.
 if (e.uniqueEncounters !== undefined && (!object(e.uniqueEncounters) || Object.keys(e.uniqueEncounters).some(key => !['redGyarados','sudowoodo'].includes(key)))) invalid('고정 조우 기록');
 const red = e.uniqueEncounters?.redGyarados;
 if (red !== undefined && (!object(red) || !['available', 'captured', 'defeated'].includes(red.status) || (red.status === 'captured' ? typeof red.uid !== 'string' || !UID.test(red.uid) : red.uid !== undefined))) invalid('붉은 갸라도스 기록');
 const redPokemon = red?.status === 'captured' ? liveByUid.get(red.uid) : null;
 if (red?.status === 'captured' && (!redPokemon || redPokemon.id !== 130 || !redPokemon.shiny || originalByUid.has(red.uid))) invalid('붉은 갸라도스 개체');
  validateAcquisitionRecords(e,invalid);
  validateLegacyExperience(e,invalid);
   validateInvestigations(e,invalid);
 if (e.collection.some(pokemon => pokemon.id <= 151 && !originalByUid.has(pokemon.uid) && pokemon !== redPokemon && !hasAcquisitionProvenance(e,pokemon))) invalid('추가된 관동 개체');
 if (!object(e.dex) || Object.entries(e.dex).some(([id, record]) => !/^(15[2-9]|1[6-9]\d|2[0-4]\d|25[01])$/.test(id) || !object(record) || typeof record.seen !== 'boolean' || typeof record.caught !== 'boolean' || record.caught && !record.seen)) invalid('성도 도감');
 for (const pokemon of e.collection) if (pokemon.id >= 152 && !e.dex[pokemon.id]?.caught) invalid('미등록 성도 개체');
 if (!object(e.inventory) || Object.values(e.inventory).some(value => !Number.isFinite(value) || value < 0) || !Number.isFinite(e.coins) || e.coins < 0) invalid('소지품');
 if (!Number.isSafeInteger(e.nextUid) || e.nextUid < 1) invalid('새 개체 번호');
 validateDefaultState(e,invalid);
 // Existing v2 exports retain their six records exactly. New areas append a
 // record only when visited; unknown keys and missing original records fail.
 if (!object(e.research) || ORIGINAL_REGIONS.some(region => !Object.hasOwn(e.research, region)) || Object.keys(e.research).some(region => !REGIONS.includes(region))) invalid('연구 기록');
 for (const region of Object.keys(e.research)) {
  const record = e.research[region];
  if (!object(record) || !unique(record.caught) || record.caught.some(id => !Number.isInteger(id) || id < 152 || id > 251 || !e.dex[id]?.caught) || !unique(record.sites) || record.sites.some(id => typeof id !== 'string' || id.length > 100)) invalid('지역 연구');
 }
 if (!object(e.events) || Object.keys(e.events).length !== EVENT_IDS.length) invalid('전설 이벤트');
 for (const definition of EVENTS) {
  const progress = e.events[definition.id];
  const length = definition.steps.length;
  if(progress?.battleRewardClaimed!==undefined&&typeof progress.battleRewardClaimed!=='boolean')invalid('전설 보상 기록');
  if (!object(progress) || !Number.isInteger(progress.step) || progress.step < 0 || progress.step > length || !['investigating', 'appeared', 'weakened', 'captured'].includes(progress.phase) || ![0, 1].includes(progress.victories) || typeof progress.captured !== 'boolean') invalid('전설 단계');
  if (progress.phase === 'investigating' ? progress.step >= length || progress.victories !== 0 || progress.captured : progress.step !== length) invalid('전설 탐험 순서');
  if (progress.phase === 'appeared' && (progress.victories !== 0 || progress.captured) || progress.phase === 'weakened' && (progress.victories !== 1 || progress.captured) || progress.phase === 'captured' && (progress.victories !== 1 || !progress.captured)) invalid('전설 승리 기록');
  if (progress.captured !== (e.dex[definition.speciesId]?.caught === true)) invalid('전설 포획 기록');
  if (e.collection.filter(pokemon => pokemon.id === definition.speciesId).length !== (progress.captured ? 1 : 0)) invalid('중복 전설 포켓몬');
   let expectedBells = 0;
   let recordedBells = 0;
   for (const [index, step] of definition.steps.entries()) {
    const visited = e.research[step.region].sites.includes(step.actionId);
    if (step.bell) {
     if (index < progress.step) expectedBells++;
     if (visited) recordedBells++;
    } else if (index < progress.step && !visited) invalid('전설 조사 기록');
  }
   if (recordedBells !== expectedBells) invalid('공명종 조사 기록');
 }
 const expectedRoamers = EVENTS.find(event => event.id === 'hooh').steps.slice(0, e.events.hooh.step).map(step => step.unlockSpeciesId).filter(Boolean);
 if (!unique(e.roamerUnlocks) || e.roamerUnlocks.length !== expectedRoamers.length || e.roamerUnlocks.some(id => !expectedRoamers.includes(id))) invalid('전설의 짐승 흔적');
 for (const id of [243, 244, 245]) if (e.dex[id]?.caught && !e.roamerUnlocks.includes(id)) invalid('짐승 포획 해금');
 for (const id of [243, 244, 245]) if (e.collection.filter(pokemon => pokemon.id === id).length > 1) invalid('중복 전설의 짐승');
 return e;
}

export function getEventObjective(expedition, eventId, preferredActionId) {
 const definition = eventDefinition(eventId);
 const progress = expedition.events?.[eventId];
 if (!progress) throw Error('전설 이벤트 진행 기록이 없습니다.');
 const base = {eventId, speciesId: definition.speciesId, step: progress.step, phase: progress.phase};
 if (progress.phase === 'investigating') {
  const step = definition.steps[progress.step];
  if (!step) throw Error('전설 이벤트 단계가 올바르지 않습니다.');
   if (step.bell) {
    const sites = expedition.research[step.region].sites;
    const bells = definition.steps.filter(candidate => candidate.bell);
    const remaining = bells.filter(bell => !sites.includes(bell.actionId));
    const selected = remaining.find(bell => bell.actionId === preferredActionId) || remaining[0];
    return {...base, ...clone(selected), availableBells: remaining.map(({actionId, title}) => ({actionId, title})),
     body: `가까운 종부터 하나씩 울려 보세요. 울린 종 ${bells.length - remaining.length}/${bells.length}`};
   }
  return {...base, ...clone(step)};
 }
 const finalStep = definition.steps.at(-1);
 const battle = progress.phase === 'appeared';
 const captured = progress.phase === 'captured';
 return {
  ...base, actionId: captured ? null : battle ? 'encounter' : 'capture',
  title: captured ? `${definition.name.split(' · ')[0]}와 이어진 인연` : battle ? `${definition.name.split(' · ')[0]}의 시험` : '승리 뒤의 마지막 한 걸음',
  body: captured ? '이 만남은 성도 도감과 탐험 기록에 남았습니다. 관동의 원래 저장 기록에는 영향을 주지 않습니다.' : battle ? '준비가 되면 가까이 다가가 전투를 시작하세요. 패배하거나 중단해도 다시 도전할 수 있어요.' : '전투에서 승리했습니다. 포켓몬이 당신의 볼을 기다립니다. 볼을 던져 실제 포획에 성공해야 동료가 됩니다.',
  region: definition.region, point: [...finalStep.point], cue: finalStep.cue,
 };
}

export function interactEvent(expedition, eventId, actionId) {
 validateExpedition(expedition);
  const objective = getEventObjective(expedition, eventId, actionId);
 if (objective.phase === 'captured') return {ok: false, reason: '이미 인연을 맺은 전설 포켓몬입니다.', objective};
 if (objective.region !== expedition.region) return {ok: false, reason: '해당 조사 지점이 있는 지역으로 이동해 주세요.', objective};
 if (actionId !== objective.actionId) return {ok: false, reason: '현재 조사 순서에 맞는 지점을 확인해 주세요.', objective};
 if (objective.phase === 'weakened') return {ok: true, encounter: true, speciesId: objective.speciesId, weakened: true, objective};
 if (objective.phase === 'appeared') return {ok: true, encounter: true, speciesId: objective.speciesId, objective};
 const progress = expedition.events[eventId];
 const definition = eventDefinition(eventId);
  const step = definition.steps.find(candidate => candidate.actionId === actionId);
 const sites = expedition.research[step.region].sites;
 if (!sites.includes(step.actionId)) sites.push(step.actionId);
 if (step.unlockSpeciesId && !expedition.roamerUnlocks.includes(step.unlockSpeciesId)) expedition.roamerUnlocks.push(step.unlockSpeciesId);
 progress.step++;
 if (progress.step === definition.steps.length) {
  progress.phase = 'appeared';
  expedition.dex[definition.speciesId] = {seen: true, caught: false, shinySeen: false, shinyCaught: false};
 }
  const harmony = objective.availableBells?.length === 1 ? ' 세 음이 포개지자 폭포 너머에서 노랫소리가 들려옵니다.' : '';
  return {ok: true, advanced: true, narrative: step.body + harmony, cue: step.cue, objective: getEventObjective(expedition, eventId)};
}

export function canEncounterLegend(expedition, speciesId) {
 if ([243, 244, 245].includes(speciesId)) return expedition.roamerUnlocks?.includes(speciesId) === true && expedition.dex?.[speciesId]?.caught !== true;
 const definition = EVENTS.find(event => event.speciesId === speciesId);
 if (!definition) return false;
 const progress = expedition.events?.[definition.id];
 return !!progress && ['appeared', 'weakened'].includes(progress.phase) && !progress.captured;
}

export function recordLegendVictory(expedition, eventId) {
 validateExpedition(expedition);
 const definition = eventDefinition(eventId);
 const progress = expedition.events[eventId];
 if (progress.phase !== 'appeared') return {ok: false, reason: '전설 포켓몬이 등장한 뒤 실제 전투에서 승리해야 합니다.'};
 if (expedition.region !== definition.region) return {ok: false, reason: '전설 포켓몬이 있는 지역에서 도전해 주세요.'};
 progress.victories = 1;
 progress.phase = 'weakened';
 return {ok: true, objective: getEventObjective(expedition, eventId)};
}

export function recordRedGyaradosDefeat(expedition) {
 validateExpedition(expedition);
 if (expedition.region !== 'mahogany' || !redGyaradosAvailable(expedition)) return {ok: false, reason: '붉은 갸라도스와 다시 만날 수 없습니다.'};
 (expedition.uniqueEncounters ??= {}).redGyarados = {status: 'defeated'};
 return {ok: true};
}

export function captureSpecies(expedition, speciesId, {uid, level, encounterId,shiny=false,species} = {}) {
 validateExpedition(expedition);
 const red = speciesId === 130 && encounterId === 'redGyarados';
 const seadra=speciesId===117;
 const gift=speciesId===175&&encounterId==='togepiGift';
 const tree=speciesId===185&&encounterId==='sudowoodo';
 if (red && (expedition.region !== 'mahogany' || !redGyaradosAvailable(expedition))) return {ok: false, reason: '붉은 갸라도스와 다시 만날 수 없습니다.'};
 if (!red && !seadra && (!Number.isInteger(speciesId) || speciesId < 152 || speciesId > 251)) return {ok: false, reason: '이 탐험에서 만날 수 없는 포켓몬입니다.'};
 if(seadra&&expedition.region!=='whirl')return {ok:false,reason:'시드라는 담청의 바닷길에서 만날 수 있어요.'};
 if(speciesId===230)return {ok:false,reason:'킹드라는 시드라에게 연결 케이블을 사용해 진화시켜 만나요.'};
 if(speciesId===175){
  const pending=expedition.acquisitions?.togepiGift;
  if(!gift||pending?.uid||(!pending&&expedition.region!=='violet')||expedition.collection.some(p=>p.id===175||p.id===176))return {ok:false,reason:'토게피는 도라지 마을길에서 한 번만 동료로 맞이할 수 있어요.'};
  if(level!==5||(pending&&shiny!==pending.shiny))return {ok:false,reason:'토게피의 개체 기록을 확인해 주세요.'};
 }
 if(speciesId===185&&(!tree||!['goldenrod','ecruteak','route36'].includes(expedition.region)||!sudowoodoAvailable(expedition)))return {ok:false,reason:'길을 막은 꼬지모에게 물뿌리개로 말을 걸어 주세요.'};
 if(typeof shiny!=='boolean')return {ok:false,reason:'이로치 기록이 올바르지 않습니다.'};
 if(tree&&expedition.uniqueEncounters?.sudowoodo?.shiny!==undefined&&shiny!==expedition.uniqueEncounters.sudowoodo.shiny)return {ok:false,reason:'눈앞의 꼬지모와 이로치 기록이 맞지 않습니다.'};
 const definition = EVENTS.find(event => event.speciesId === speciesId);
 if (definition && expedition.events[definition.id].phase !== 'weakened') return {ok: false, reason: '전설의 흔적을 조사하고 실제 전투에서 승리한 뒤 포획해 주세요.'};
 if ([243, 244, 245].includes(speciesId) && !canEncounterLegend(expedition, speciesId)) return {ok: false, reason: '불탄탑에서 이 전설의 짐승이 남긴 흔적을 먼저 조사해 주세요.'};
 if (LEGENDS.has(speciesId) && expedition.dex[speciesId]?.caught) return {ok: false, reason: '이미 동료가 된 전설 포켓몬입니다.'};
 if (definition && expedition.region !== definition.region) return {ok: false, reason: '전설 포켓몬을 만난 지역에서 포획해 주세요.'};
 const captureLevel = level ?? encounterLevel(expedition, {legendary: LEGENDS.has(speciesId), speciesId}) ?? expedition.progression.entryLevel;
 if (!Number.isInteger(captureLevel) || captureLevel < 1 || captureLevel > JOHTO_LEVEL_CAP) return {ok: false, reason: '포켓몬 레벨이 올바르지 않습니다.'};
 let nextUid = expedition.nextUid;
 let captureUid = uid;
 if (captureUid === undefined) {
  do { captureUid = `johto-${speciesId}-${nextUid++}`; } while (expedition.collection.some(pokemon => pokemon.uid === captureUid));
 }
 if (typeof captureUid !== 'string' || !UID.test(captureUid) || expedition.collection.some(pokemon => pokemon.uid === captureUid)) return {ok: false, reason: '포켓몬 개체 번호가 중복되거나 올바르지 않습니다.'};
 if (expedition.collection.length >= 20000) return {ok: false, reason: '포켓몬 보관 공간이 가득 찼습니다.'};
 const pokemon = makePokemon(captureStatSpecies(speciesId,species),captureLevel,red||shiny);
 pokemon.uid=captureUid;
 const save={collection:expedition.collection,party:expedition.party,coins:expedition.coins,dex:speciesId>=152?expedition.dex:clone(expedition.kantoSnapshot.dex)};
 const fresh=registerCaught(save,pokemon);
 expedition.nextUid = nextUid;
 if(!gift)expedition.coins=save.coins;
 if (red) {
  (expedition.uniqueEncounters ??= {}).redGyarados = {status: 'captured', uid: pokemon.uid};
  return {ok: true, pokemon, fresh: true};
 }
 if(seadra){expedition.acquisitionSources??={};expedition.acquisitionSources[pokemon.uid]={kind:'wild',speciesId:117};return {ok:true,pokemon,fresh};}
 if(gift)(expedition.acquisitions??={}).togepiGift={uid:pokemon.uid,shiny};
 if(tree)(expedition.uniqueEncounters??={}).sudowoodo={status:'captured',uid:pokemon.uid,shiny:pokemon.shiny};
 const research = expedition.research[expedition.region] ??= {caught: [], sites: []};
 if (!research.caught.includes(speciesId)) research.caught.push(speciesId);
 if (definition) {
  expedition.events[definition.id].phase = 'captured';
  expedition.events[definition.id].captured = true;
 }
 return {ok: true, pokemon, fresh};
}

export function receiveTogepi(expedition,{shiny=false,species}={}){
 const pending=expedition.acquisitions?.togepiGift;
 return captureSpecies(expedition,175,{encounterId:'togepiGift',level:5,shiny:pending?.shiny??shiny,species});
}

export function recordSudowoodoDefeat(expedition){
 validateExpedition(expedition);
 if(!['goldenrod','ecruteak','route36'].includes(expedition.region)||!sudowoodoAvailable(expedition))return {ok:false,reason:'꼬지모와 다시 만날 수 없습니다.'};
 const shiny=expedition.uniqueEncounters?.sudowoodo?.shiny;
 (expedition.uniqueEncounters??={}).sudowoodo={status:'defeated',...(shiny!==undefined?{shiny}:{})};return {ok:true};
}
export function expeditionEvolutionOptions(expedition,uid,speciesById){
 validateExpedition(expedition);return evolutionChoices(expedition,uid,speciesById);
}
export function evolveExpedition(expedition,uid,evolution,speciesById){
 validateExpedition(expedition);
 const result=performExpeditionEvolution(expedition,uid,evolution,speciesById);
 if(result.ok)validateExpedition(expedition);
 return result;
}
