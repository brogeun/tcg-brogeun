// Only the import path reads the previous record format.
function convertLegacyTogepi(record){
 const valid=record&&typeof record.shiny==='boolean'&&record.level===5&&record.required===280&&
  Number.isFinite(record.walked)&&record.walked>=0&&record.walked<=280;
 if(valid&&record.status==='incubating'&&record.uid===undefined)return {shiny:record.shiny};
 if(valid&&record.status==='hatched'&&record.walked===280&&typeof record.uid==='string'&&/^[A-Za-z0-9_.-]{1,80}$/.test(record.uid))
  return {uid:record.uid,shiny:record.shiny};
 throw Error('이전 토게피 기록이 올바르지 않습니다.');
}

export function upgradeTogepiAcquisition(records){
 if(!records||!Object.hasOwn(records,'togepiEgg'))return;
 if(Object.hasOwn(records,'togepiGift'))throw Error('토게피 기록이 중복됩니다.');
 records.togepiGift=convertLegacyTogepi(records.togepiEgg);
 delete records.togepiEgg;
}

export function upgradeTogepiLedger(record){
 if(!record||record.version!==1)return;
 if(Object.hasOwn(record,'togepiGift')||Object.hasOwn(record,'togepiPokemon'))throw Error('이전 토게피 기록이 올바르지 않습니다.');
 upgradeTogepiAcquisition(record);
 if(Object.hasOwn(record,'eggPokemon')){
  record.togepiPokemon=record.eggPokemon;
  delete record.eggPokemon;
 }
 record.version=2;
}

export function hasLegacyTogepiRecord(raw){return raw.includes('"togepiEgg"');}
