import {playGuardianSkill} from './guardian-skill-sound.mjs';
// Original synthesized motifs. No recordings or music from the original games.
const guardianCues = {abyss:'guardian-bell-ring',rainbow:'guardian-feather-saved',time:'guardian-bloom'};

export class JohtoSound {
 constructor(){this.context=null;this.muted=false;this.volume=.4;this.nodes=new Set();this.guardianCycles=new WeakMap();this.guardianSkillBeats=new WeakMap();}
 async unlock(){const Context=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Context||this.muted)return;this.context??=new Context();if(this.context.state==='suspended')await this.context.resume();}
 note(frequency,time,duration=.8,gain=.035,type='sine',attack=.035){
  const ctx=this.context;if(!ctx||this.muted)return;
  const oscillator=ctx.createOscillator(),volume=ctx.createGain();oscillator.type=type;oscillator.frequency.value=frequency;
  volume.gain.setValueAtTime(.0001,time);volume.gain.exponentialRampToValueAtTime(Math.max(.0001,gain*this.volume),time+attack);volume.gain.exponentialRampToValueAtTime(.0001,time+duration);
  oscillator.connect(volume);volume.connect(ctx.destination);this.nodes.add(oscillator);oscillator.onended=()=>{this.nodes.delete(oscillator);oscillator.disconnect();volume.disconnect();};oscillator.start(time);oscillator.stop(time+duration+.02);
 }
 playGuardianSkill(g,moveId,beat='cast'){return playGuardianSkill(this,this.guardianSkillBeats,g,moveId,beat);}
 playGuardianSuccess(g){
  if(g?.stage!==2||!g.bonus||(g.phase!=='active'&&g.phase!=='recovery'))return;
  const cue=guardianCues[g.kind];
  if(!cue||this.guardianCycles.get(g)===g.cycle)return;
  this.guardianCycles.set(g,g.cycle);
  if(g.kind==='rainbow'&&g.rainbow?.outcome==='grounded')this.playGuardianSkill(g,143,'landing');
  if(!this.muted)return this.play(cue);
 }
 async play(cue=''){
  try{await this.unlock();if(!this.context||this.muted)return;const name=String(cue),t=this.context.currentTime;
   if(name==='guardian-bell-ring'){
    // Inharmonic upper partials decay quickly above the sustained silver bell.
    this.note(659.25,t,1.12,.068,'sine',.008);
    this.note(1568,t,.46,.028,'sine',.006);
    this.note(2772,t,.24,.013,'sine',.005);
   }else if(name==='guardian-feather-saved'){
    this.note(261.63,t,.64,.055,'triangle',.05);
    this.note(329.63,t+.07,.67,.047,'triangle',.07);
    this.note(392,t+.14,.72,.04,'sine',.09);
   }else if(name==='guardian-bloom'){
    // Swell into the note boundary, then resolve both timelines in one chord.
    this.note(880,t,.22,.036,'sine',.19);
    this.note(659.25,t+.16,.23,.04,'sine',.20);
    for(const f of [440,554.37,659.25])this.note(f,t+.39,.61,.029,'sine',.025);
   }else if(name==='departure'){
    this.note(110,t,1.7,.018,'triangle');this.note(164.81,t+.15,1.4,.012,'sine');
   }else if(name==='sea-night'){
    this.note(73.42,t,2.8,.009);this.note(146.83,t+.45,2,.007);
   }else if(name==='dawn-arrival'||name==='landfall'){
    [392,523.25,659.25].forEach((f,i)=>this.note(f,t+i*.24,1.6,.013/(i+1)));
   }else if(/lugia|tide|bell|storm/.test(name)){
    const root=/west/.test(name)?146.83:/east/.test(name)?220:/depth/.test(name)?293.66:146.83;
    for(const [i,m] of [1,1.5,2,3].entries())this.note(root*m,t+i*.18,2.4,.025/(i+1));
    this.note(root/2,t,3,.025,'triangle');
   }else if(/hooh|rainbow|beacon|ash|fire/.test(name)){
    const notes=/rainbow/.test(name)?[261.63,293.66,329.63,392,440,493.88,523.25]:[196,261.63,329.63];
    notes.forEach((f,i)=>this.note(f,t+i*.15,1.7,.022));
   }else if(/celebi|time|past|present|future/.test(name)){
    [523.25,659.25,783.99,1046.5,783.99,659.25].forEach((f,i)=>this.note(f,t+i*.13,1.25,.017));
   }else if(/capture/.test(name)){
    [329.63,392,523.25].forEach((f,i)=>this.note(f,t+i*.08,.45,.025));
   }else if(/warning/.test(name)){this.note(130.81,t,.25,.02,'triangle');this.note(130.81,t+.27,.25,.015,'triangle');}
   else if(/attack/.test(name))this.note(196,t,.1,.018,'triangle');
  }catch{/* Audio availability never blocks the expedition. */}
 }
 setMuted(value){this.muted=!!value;if(this.muted)for(const node of this.nodes){try{node.stop();}catch{}}}
 setVolume(value){this.volume=Math.max(0,Math.min(1,Number(value)||0));this.setMuted(this.volume===0);}
 dispose(){for(const node of this.nodes){try{node.stop();}catch{}}this.nodes.clear();this.context?.close().catch(()=>{});this.context=null;}
}
