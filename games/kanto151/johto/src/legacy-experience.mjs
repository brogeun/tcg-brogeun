import {expNeeded} from '../../src/core.mjs';

const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const count=value=>Number.isSafeInteger(value)&&value>=0;

// Only the immutable level-100 Kanto balance is eligible. Ordinary Johto EXP
// and candy resets never enter this ledger. A migration marker survives even
// when an old expedition has already converted the complete original balance.
export function migrateLegacyExperience(expedition){
 if(expedition.legacyExperience!==undefined)return false;
 const originals=(expedition.kantoSnapshot?.collection||[]).filter(p=>p.level===100&&p.exp>0);
 if(!originals.length)return false;
 const balances={};
 for(const original of originals){
  if(!count(original.exp))throw Error('관동 누적 경험치가 올바르지 않습니다.');
  const live=expedition.collection.find(p=>p.uid===original.uid);
  if(!live)throw Error('관동 누적 경험치의 동료를 찾을 수 없습니다.');
  let initial=original.exp;
  if(live.level===100)live.exp=Math.max(0,live.exp-original.exp);
  else{
   let converted=live.exp;
   for(let level=100;level<live.level;level++)converted+=expNeeded(level);
   initial=Math.max(0,original.exp-converted);
  }
  if(!count(initial))throw Error('관동 누적 경험치의 이전 값을 확인할 수 없습니다.');
  Object.defineProperty(balances,original.uid,{value:{initial,remaining:initial,released:0},enumerable:true,writable:true,configurable:true});
 }
 expedition.legacyExperience={version:1,balances};
 return true;
}

export function validateLegacyExperience(expedition,invalid){
 const ledger=expedition.legacyExperience;if(ledger===undefined)return;
 if(!object(ledger)||ledger.version!==1||!object(ledger.balances)||Object.keys(ledger).some(k=>!['version','balances'].includes(k)))invalid('관동 누적 경험치');
 const originals=new Map((expedition.kantoSnapshot.collection||[]).map(p=>[p.uid,p]));
 const eligible=[...originals.values()].filter(p=>p.level===100&&p.exp>0);
 if(Object.keys(ledger.balances).length!==eligible.length)invalid('관동 누적 경험치의 동료 연결');
 for(const [uid,row]of Object.entries(ledger.balances)){
  const original=originals.get(uid);
  if(!original||original.level!==100||!count(original.exp)||original.exp<=0||!object(row)||Object.keys(row).some(k=>!['initial','remaining','released'].includes(k))||![row.initial,row.remaining,row.released].every(count)||row.initial>original.exp||row.remaining+row.released!==row.initial)invalid('관동 누적 경험치 잔액');
 }
}

export function legacyExperienceBonus(expedition,pokemon,normalExperience){
 if(normalExperience<=0||pokemon.hp<=0||pokemon.level>=200)return 0;
 const balances=expedition.legacyExperience?.balances;
 const row=balances&&Object.hasOwn(balances,pokemon.uid)?balances[pokemon.uid]:null;
 if(!row)return 0;
 let room=-pokemon.exp;for(let level=pokemon.level;level<200;level++)room+=expNeeded(level);
 // Release at most the EXP actually earned, retaining any balance that would
 // otherwise spill past level 200. Weak-route farming cannot drain the bank.
 return Math.max(0,Math.min(row.remaining,Math.floor(expNeeded(pokemon.level)*.25),Math.floor(normalExperience),Math.floor(room-normalExperience)));
}

export function releaseLegacyExperience(expedition,uid,amount){
 if(!amount)return;
 const row=expedition.legacyExperience?.balances?.[uid];
 if(!row||!count(amount)||amount>row.remaining)throw Error('관동 누적 경험치 해제 값이 올바르지 않습니다.');
 row.remaining-=amount;row.released+=amount;
}
