import {expNeeded} from '../../src/core.mjs';

// These rules affect new expedition rewards only. Existing levels, residual
// EXP, the imported snapshot and the shared Kanto growth curve stay intact.
export const GROWTH_RULES=Object.freeze({
 partyShare:.6,ordinaryFraction:.35,legendaryFraction:.5,
 mentorFraction:.45,mentorGrace:4,mentorGap:24,
 overlevelGrace:5,overlevelScale:18,minimumChallenge:.1,
 maximumChallenge:1.25,maximumRewardLevels:3
});

export function experienceRoom(pokemon,levels=200-pokemon.level){
 let room=-pokemon.exp;
 for(let n=pokemon.level;n<Math.min(200,pokemon.level+levels);n++)room+=expNeeded(n);
 return Math.max(0,Math.floor(room));
}

export function battleGrowthExperience(pokemon,{level,amount,legendary=false,leading=true,partyLevel=pokemon.level}){
 if(amount<=0||pokemon.level>=200)return 0;
 const rules=GROWTH_RULES,share=leading?1:rules.partyShare;
 const fights=8+Math.min(6,Math.max(0,(level-100)/15));
 const typical=60*(.5+level/12);
 const paced=legendary?amount:Math.min(amount,expNeeded(level)/fights*Math.sqrt(amount/typical));
 const recovery=Math.min(1,Math.max(0,level-pokemon.level)/4);
 const adjusted=level<pokemon.level?Math.min(amount,paced):paced+(amount-paced)*recovery;
 const ordinary=Math.min(adjusted,expNeeded(pokemon.level)*(legendary?rules.legendaryFraction:rules.ordinaryFraction))*share;
 // A high-level reserve can help a new companion, but a distant late-game
 // party member never turns weak early-route encounters into a shortcut.
 const reference=Math.min(level,partyLevel),gap=Math.max(0,reference-pokemon.level-rules.mentorGrace);
 const mentor=expNeeded(reference)*rules.mentorFraction*Math.min(1,gap/rules.mentorGap);
 const difference=level-pokemon.level;
 const challenge=difference>=0?Math.min(rules.maximumChallenge,1+difference/60):Math.max(rules.minimumChallenge,1/(1+(Math.max(0,-difference-rules.overlevelGrace)/rules.overlevelScale)**2));
 const rewardRoom=experienceRoom({...pokemon,exp:Math.min(pokemon.exp,expNeeded(pokemon.level)-1)},rules.maximumRewardLevels);
 return Math.min(experienceRoom(pokemon),rewardRoom,Math.max(1,Math.round((ordinary+mentor)*challenge)));
}
