import {WORLD_REGIONS} from './world-map.mjs';
import {maxHP,expNeeded,awardExp,makePokemon} from '../../src/core.mjs';
import {legacyExperienceBonus,releaseLegacyExperience} from './legacy-experience.mjs';
import {battleGrowthExperience,GROWTH_RULES} from './growth-balance.mjs';
// Season two grows only the live development expedition. Kanto's imported
// snapshot retains its original level limit and every original partner field.
export const JOHTO_LEVEL_CAP = 200;
export const KANTO_LEVEL_CAP = 100;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const BANDS = Object.freeze(Object.fromEntries(Object.entries(WORLD_REGIONS).map(([id, region]) => [id, region.band])));

export function deriveEntryLevel(kantoSave) {
 const party = new Set(kantoSave?.party ?? []);
 const levels = (kantoSave?.collection ?? []).filter(pokemon => party.has(pokemon.uid) && Number.isInteger(pokemon.level) && pokemon.level >= 1 && pokemon.level <= KANTO_LEVEL_CAP)
  .map(pokemon => pokemon.level).sort((a, b) => b - a).slice(0, 3);
 if (!levels.length) return 75;
 const middle = levels.length === 2 ? Math.round((levels[0] + levels[1]) / 2) : levels[Math.floor(levels.length / 2)];
 return clamp(middle, 70, KANTO_LEVEL_CAP);
}

export function createProgression(kantoSave) {
 return {version: 1, entryLevel: deriveEntryLevel(kantoSave), levelCap: JOHTO_LEVEL_CAP};
}

export function validateProgression(expedition) {
 const expected = createProgression(expedition.kantoSnapshot), actual = expedition.progression;
 if (!actual || Object.entries(expected).some(([key, value]) => actual[key] !== value)) throw Error('성도 개발 기록이 올바르지 않습니다: 성장 기준');
 return actual;
}

export function recommendedLevelBand(expedition, region = expedition.region) {
 if (!Object.hasOwn(BANDS, region)) throw Error('알 수 없는 성도 지역입니다.');
 if (!BANDS[region]) return null; // The arrival harbor is a quiet, safe landing.
 const entry = expedition.progression?.entryLevel ?? deriveEntryLevel(expedition.kantoSnapshot);
 return BANDS[region].map(offset => clamp(entry + offset, 1, JOHTO_LEVEL_CAP));
}

export function encounterLevel(expedition, {region = expedition.region, legendary = false, speciesId = null, random = Math.random} = {}) {
 const band = recommendedLevelBand(expedition, region);
 if (!band) return null;
 const entry = expedition.progression?.entryLevel ?? deriveEntryLevel(expedition.kantoSnapshot);
 if (legendary) return clamp(entry + (speciesId === 251 ? 90 : 78), 1, JOHTO_LEVEL_CAP);
 const roll = clamp(Number(random()) || 0, 0, 1 - Number.EPSILON);
 return band[0] + Math.floor(roll * (band[1] - band[0] + 1));
}

export function johtoExpNeeded(level) {
 if (!Number.isInteger(level) || level < 1 || level > JOHTO_LEVEL_CAP) throw Error('포켓몬 레벨이 올바르지 않습니다.');
 return expNeeded(level);
}

export function johtoMaxHP(species, level) {
 return maxHP(species?.baseStats?species:{baseStats:{hp:60}},level);
}

export function awardJohtoExp(pokemon, species, amount) {
 if (!Number.isFinite(amount) || amount < 0 || !Number.isInteger(pokemon?.level) || pokemon.level < 1 || pokemon.level > JOHTO_LEVEL_CAP || !Number.isFinite(pokemon.exp) || pokemon.exp < 0) throw Error('경험치 기록이 올바르지 않습니다.');
 const before = pokemon.level;
 if(pokemon.friendship===undefined)pokemon.friendship=makePokemon(species,pokemon.level,pokemon.shiny).friendship;
 // Core owns rounding, friendship and the original 1..100 growth. Extend
 // only its cap; every later level still uses the shared EXP/HP functions.
 awardExp(pokemon,species,amount);
 while (pokemon.level < JOHTO_LEVEL_CAP && pokemon.exp >= johtoExpNeeded(pokemon.level)) {
  pokemon.exp -= johtoExpNeeded(pokemon.level);
  pokemon.level++;
 }
 if (pokemon.level === JOHTO_LEVEL_CAP) pokemon.exp = 0;
 if (pokemon.level !== before) pokemon.hp = johtoMaxHP(species, pokemon.level);
 return pokemon.level - before;
}

export function awardInvestigationExperience(expedition, speciesById, completed=false) {
 const changes=[];
 for(const [index,uid] of expedition.party.entries()){
  const member=expedition.collection.find(p=>p.uid===uid);
  if(!member||member.hp<=0||member.level>=JOHTO_LEVEL_CAP)continue;
  const before=member.level,share=index===0?1:GROWTH_RULES.partyShare;
  const experience=Math.round(johtoExpNeeded(before)*(completed?2.2:.82)*share);
  const levels=awardJohtoExp(member,speciesById.get(member.id),experience);
  changes.push({uid,before,level:member.level,experience,levels});
 }
 return changes;
}

export function awardExpeditionExperience(expedition, speciesById, {level, baseExperience = 60, legendary = false, partyUids = expedition.party} = {}) {
 if (!Number.isInteger(level) || level < 1 || level > JOHTO_LEVEL_CAP || !Number.isFinite(baseExperience) || baseExperience < 0 || !Array.isArray(partyUids)) throw Error('전투 경험치 정보가 올바르지 않습니다.');
 const party = [...new Set(partyUids)].slice(0, 6);
 const amount = Math.round(baseExperience * (.5 + level / 12));
  if(!Number.isSafeInteger(amount))throw Error('전투 경험치 정보가 올바르지 않습니다.');
  const partyLevel=Math.max(1,...party.map(uid=>expedition.collection.find(p=>p.uid===uid)).filter(p=>p&&p.hp>0).map(p=>p.level));
 const changes = [];
 for (const [index, uid] of party.entries()) {
  const pokemon = expedition.collection.find(member => member.uid === uid);
  const species = speciesById instanceof Map ? speciesById.get(pokemon?.id) : speciesById?.[pokemon?.id];
  if (!pokemon || !species || pokemon.hp <= 0) continue;
  const before = pokemon.level, gained = battleGrowthExperience(pokemon,{level,amount,legendary,leading:index===0,partyLevel});
  const legacyBonus=legacyExperienceBonus(expedition,pokemon,gained);
  const settleEarned=amount>0&&pokemon.level<JOHTO_LEVEL_CAP&&pokemon.exp>=johtoExpNeeded(pokemon.level);
  const levels = gained+legacyBonus>0||settleEarned?awardJohtoExp(pokemon, species, gained+legacyBonus):0;
  releaseLegacyExperience(expedition,uid,legacyBonus);
  changes.push({uid, speciesId: pokemon.id, before, level: pokemon.level, levels, experience: gained+legacyBonus,...(legacyBonus?{legacyBonus}:{})});
 }
 return {amount, legendary: !!legendary, changes, levels: changes.reduce((sum, change) => sum + change.levels, 0)};
}
