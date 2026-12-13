// Numeric input/clock defaults are taken from the released Game.step/tick.
// Map geometry, season-two level bands and original Kanto records are separate.
export const RUNTIME_DEFAULTS=Object.freeze({walk:4.8,run:8,paralysis:.55,casting:.5,lowNeeds:.8,warning:20,simulationStep:.05,maximumFrame:1,autosave:20,faintDelay:1.4});
export function simulationSteps(raw){
 if(!Number.isFinite(raw)||raw<=0||raw>RUNTIME_DEFAULTS.maximumFrame)return [];
 const steps=[];let left=raw;while(left>1e-8){const dt=Math.min(RUNTIME_DEFAULTS.simulationStep,left);steps.push(dt);left-=dt;}return steps;
}
export function expeditionMoveSpeed(actor,keys,needs,{dashing=false,running=false}={}){
 if(dashing)return 0;
 const sprint=running||keys?.has('ShiftLeft')||keys?.has('ShiftRight');
 return (sprint?RUNTIME_DEFAULTS.run:RUNTIME_DEFAULTS.walk)*(actor?.status==='paralysis'?RUNTIME_DEFAULTS.paralysis:1)*(actor?.actionTime>0?RUNTIME_DEFAULTS.casting:1)*(needs?.hunger<RUNTIME_DEFAULTS.warning||needs?.thirst<RUNTIME_DEFAULTS.warning?RUNTIME_DEFAULTS.lowNeeds:1);
}
export function healthyPartyUid(e){return e.party.find(uid=>e.collection.find(p=>p.uid===uid)?.hp>0)||null;}
export function partyAfterSwitch(party,uid){
 const next=[...party],index=next.indexOf(uid);if(index>=0)[next[0],next[index]]=[uid,next[0]];
 else{if(next.length<6)next.push(uid);else next[5]=uid;[next[0],next[next.length-1]]=[uid,next[0]];}return next;
}
