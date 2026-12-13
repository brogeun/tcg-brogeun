import {habitatContext} from './habitat-ecology.mjs';
import {WILD_POPULATION_LIMIT} from '../../src/wild-population.mjs';

// Kanto's field planner has no rarity tickets: duplicate source rows count once,
// and less represented species get the next available habitat. Its rare nests
// remain a separate interaction. Johto uses that same ordinary-field policy.
export {WILD_POPULATION_LIMIT};
export const WILD_SHINY_CHANCE = 1 / 512;
export const SPECIAL_ACQUISITION_SPECIES = Object.freeze([175, 185, 230]);
const excluded = new Set([...SPECIAL_ACQUISITION_SPECIES,144,145,146,150,151,243,244,245]);
const waterOnly = new Set([117,170,171,211,222,223,224,226,230]);
const flying = new Set([169,193,198,200,201,207,227]);
const day = new Set([161,162,165,166,177,178,187,188,189,191,192,193,196,203,216,231,241]);
const night = new Set([163,164,167,168,169,170,171,173,197,198,200,207,215,228,229]);
const normalizePeriod = period => period === 'day' || period === 'night' ? period : 'any';
export const wildTimeOfDay = hour => Number(hour) >= 6 && Number(hour) < 19 ? 'day' : 'night';
export const wildPeriodMatches = (period,timeOfDay='day') => normalizePeriod(period)==='any' || period===timeOfDay;
export const ordinaryWildSpecies = id => Number.isInteger(id) && id>=1 && id<=248 && !excluded.has(id);
export const rollWildShiny = (rng=Math.random) => rng() < WILD_SHINY_CHANCE;

export function wildSpeciesPeriod(id, fallback='any') {
 return day.has(id) ? 'day' : night.has(id) ? 'night' : normalizePeriod(fallback);
}

export function wildSpeciesMedium(id, habitatMedium='ground') {
 if(waterOnly.has(id))return habitatMedium==='water'?'water':null;
 if(habitatMedium==='water')return [158,159,160,183,184,186,194,195,199].includes(id)?'water':null;
 return flying.has(id)?'air':habitatMedium;
}

/** Select within each authored habitat; its anchor, bounds and clearance stay put.
 * Time restricts NEW actors only, matching Kanto. Existing actors retain their
 * individual/model and remain encounterable when the clock crosses 06 or 19.
 */
export function selectWildlifeConfigs(authored,{timeOfDay='day',rng=Math.random,maxWildlife=WILD_POPULATION_LIMIT,region='',existing=[]}={}) {
 const limit=Math.max(0,Math.min(WILD_POPULATION_LIMIT,Math.floor(Number(maxWildlife)||0)));
 const keys=new Set(existing.map(config=>config.key));
 const counts=new Map();
 for(const config of existing)counts.set(config.speciesId,(counts.get(config.speciesId)||0)+1);
 const selected=[];
 for(const [index,value] of authored.entries()){
  if(existing.length+selected.length>=limit)break;
  const key=value.key||`${region}-${index}`;
  if(keys.has(key))continue;
  const pool=[...new Set(value.speciesPool?.length?value.speciesPool:[Number(value.speciesId||value.id)])];
  const candidates=pool.filter(ordinaryWildSpecies).map(speciesId=>({
   speciesId,medium:wildSpeciesMedium(speciesId,value.medium||'ground'),
   period:wildSpeciesPeriod(speciesId,pool.length===1?value.period:'any'),
  })).filter(candidate=>candidate.medium&&wildPeriodMatches(candidate.period,timeOfDay));
  if(!candidates.length)continue;
  const least=Math.min(...candidates.map(c=>(counts.get(c.speciesId)||0)));
  const balanced=candidates.filter(c=>(counts.get(c.speciesId)||0)===least);
  const candidate=balanced[Math.min(balanced.length-1,Math.max(0,Math.floor(rng()*balanced.length)))];
  selected.push({...value,...habitatContext(region,key,value.place),...candidate,key});keys.add(key);
  counts.set(candidate.speciesId,(counts.get(candidate.speciesId)||0)+1);
 }
 return selected;
}
