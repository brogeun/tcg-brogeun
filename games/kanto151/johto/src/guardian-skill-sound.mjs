// The moves share one short filtered-wind sample per context. The resonant
// body, air envelope and transient are synthesized separately for each cast.
const sounds={
  thunder:{85:'static',87:'thunder',98:'rush'},
  ember:{52:'embers',53:'torch',126:'flare'},
  spring:{57:'stream',58:'shatter',59:'snow'},
  abyss:{57:'swell',59:'gale',177:'vortex',211:'blade'},
  rainbow:{19:'pinion',126:'sunfire',143:'pinion',211:'blade',221:'sacred',257:'heat'},
  time:{105:'bloom',202:'sap',246:'stone',248:'rewind',345:'leaves'}
};
// Filter shape, frequency sweep, resonance, cast/release duration, body
// sweep, noise and body gains. Sources stay well below the battle mix peak.
const surfaces={
  static:['bandpass',3200,1320,2.6,.13,.23,870,162,.12,.027],
  thunder:['lowpass',3010,260,1.2,.23,.45,168,59,.15,.079],
  rush:['bandpass',1020,4650,.9,.12,.19,610,172,.12,.026],
  embers:['highpass',1050,3020,.8,.16,.27,189,94,.09,.032],
  torch:['lowpass',2700,680,1.1,.19,.48,176,72,.15,.060],
  flare:['bandpass',1920,420,.8,.20,.48,197,63,.17,.060],
  stream:['bandpass',1850,610,1.4,.22,.43,326,127,.10,.038],
  shatter:['highpass',2500,4500,.8,.17,.37,1980,1410,.07,.045],
  snow:['highpass',920,2150,.7,.26,.41,1330,903,.11,.023],
  swell:['lowpass',2250,265,1.15,.35,.58,112,53,.19,.085],
  gale:['bandpass',2200,1140,2.3,.28,.42,1830,820,.14,.025],
  vortex:['bandpass',2460,520,3.9,.31,.52,570,122,.17,.046],
  blade:['highpass',1870,4200,.7,.16,.33,1210,406,.08,.043],
  pinion:['bandpass',1320,405,1.1,.20,.42,346,147,.16,.028],
  sunfire:['bandpass',1860,415,.8,.21,.47,479,182,.13,.052],
  sacred:['bandpass',1540,410,.9,.25,.51,529,226,.13,.066],
  heat:['lowpass',2400,570,1.3,.25,.46,179,96,.16,.035],
  rewind:['bandpass',2490,1120,2.2,.32,.38,688,991,.035,.049],
  bloom:['lowpass',2020,1250,1.2,.34,.4,525,660,.024,.054],
  sap:['bandpass',1280,570,2.8,.25,.36,731,291,.064,.040],
  stone:['lowpass',1580,285,1.1,.19,.34,139,59,.15,.073],
  leaves:['highpass',1300,2800,.8,.17,.29,830,537,.11,.021]
};
const cachedWind=new WeakMap();
function wind(ctx){
  if(cachedWind.has(ctx))return cachedWind.get(ctx);
  const n=Math.ceil(ctx.sampleRate*.85);
  const buf=ctx.createBuffer(1,n,ctx.sampleRate),data=buf.getChannelData(0);
  let seed=0x441ad7,low=0;
  for(let i=0;i<n;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const white=seed/2147483648-1;
    low=.88*low+.12*white;
    data[i]=white*.63+low*.91;
  }
  cachedWind.set(ctx,buf);
  return buf;
}
function envelope(ctx,nodes,src,filter,t,dt,attack,level,offset,afterAttack=[]){
  const amp=ctx.createGain(),v=amp.gain;
  v.setValueAtTime(.0001,t);
  v.exponentialRampToValueAtTime(Math.max(.00012,level),t+attack);
  for(const [at,fraction] of afterAttack)v.exponentialRampToValueAtTime(Math.max(.00012,level*fraction),t+at);
  v.exponentialRampToValueAtTime(.0001,t+dt);
  if(filter){src.connect(filter);filter.connect(amp);}else src.connect(amp);
  amp.connect(ctx.destination);
  nodes.add(src);
  const cleanup=()=>{nodes.delete(src);src.disconnect();filter?.disconnect();amp.disconnect();};
  src.onended=cleanup;
  try{
    if(offset===undefined)src.start(t);else src.start(t,offset);
    src.stop(t+dt+.006);
  }catch(error){cleanup();throw error;}
}
function tone(ctx,nodes,t,dt,attack,level,f1,f2,type='sine'){
  const osc=ctx.createOscillator();osc.type=type;
  osc.frequency.setValueAtTime(f1,t);osc.frequency.exponentialRampToValueAtTime(f2,t+dt);
  envelope(ctx,nodes,osc,null,t,dt,attack,level);
}
function gust(ctx,nodes,t,duration,attack,level,mode,from,to,resonance,offset,afterAttack){
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
  source.buffer=wind(ctx);
  filter.type=mode;
  filter.Q.setValueAtTime(resonance,t);
  filter.frequency.setValueAtTime(from,t);
  filter.frequency.exponentialRampToValueAtTime(to,t+duration*.91);
  envelope(ctx,nodes,source,filter,t,duration,attack,level,offset,afterAttack);
}

// Air keeps moving after the source stops. These tails carry the gesture across
// the playfield. The short second onset is part of the sound, not another hit cue.
function releaseTail(sound,profile,t,v){
  const ctx=sound.context,nodes=sound.nodes;
  switch(profile){
    case 'static':
    case 'thunder':{
      const near=profile==='static';
      gust(ctx,nodes,t+(near?.060:.105),near?.38:.65,.018,.19*v,'lowpass',near?1420:890,180,.85,.013,
        near?[[.105,.43]]:[[.09,.23],[.16,.75],[.31,.23]]);
      if(!near)tone(ctx,nodes,t+.13,.46,.045,.058*v,152,76,'triangle');
      break;
    }
    case 'flare':
    case 'torch':
      // Multiple combustion fronts followed by the soft rush of settling cinders.
      gust(ctx,nodes,t+.035,.66,.031,.23*v,'bandpass',920,285,1.25,.07,
        [[.11,.43],[.18,.91],[.26,.29],[.335,.62]]);
      break;
    case 'shatter':
      tone(ctx,nodes,t+.079,.22,.003,.043*v,2137,1658,'triangle');
      tone(ctx,nodes,t+.168,.29,.003,.037*v,3382,2829);
      break;
    case 'swell':
    case 'stream':
      gust(ctx,nodes,t+.12,.66,.13,.18*v,'bandpass',profile==='swell'?1240:2190,650,1.12,.03,
        [[.24,.66],[.33,.88]]);
      break;
    case 'vortex':
      // A short diaphragm thump anchors the higher, tearing exhaust.
      tone(ctx,nodes,t+.056,.35,.012,.083*v,205,79,'triangle');
      gust(ctx,nodes,t+.12,.60,.045,.16*v,'bandpass',2860,570,1.7,.12,
        [[.18,.61],[.24,.74]]);
      break;
    case 'sacred':
    case 'sunfire':
      gust(ctx,nodes,t+.082,.52,.032,.13*v,'highpass',2180,980,.82,.09,[[.19,.57]]);
      tone(ctx,nodes,t+.17,.43,.024,.035*v,1476,1194);
      break;
    case 'pinion':
      gust(ctx,nodes,t+.112,.42,.054,.13*v,'bandpass',2210,780,1.25,.05);
      break;
    case 'rewind':
      // Reverse the envelope on two inharmonic tones, then resolve at the seam.
      tone(ctx,nodes,t+.040,.285,.265,.059*v,613,969);
      tone(ctx,nodes,t+.319,.36,.005,.048*v,482,475);
      break;
    case 'bloom':
      tone(ctx,nodes,t+.093,.52,.095,.043*v,782,788);
      break;
    case 'stone':
      gust(ctx,nodes,t+.079,.32,.009,.17*v,'lowpass',1240,265,.95,.19,[[.085,.52]]);
      break;
  }
}
function synth(sound,kind,id,profile,release){
  const ctx=sound.context,nodes=sound.nodes,t=ctx.currentTime;
  const [mode,from,to,q,cast,burst,h1,h2,air,body]=surfaces[profile];
  const dt=release?burst:cast,v=sound.volume*(release?.94:.55);
  const ice=['shatter','snow','gale'].includes(profile);
  const reverse=['rewind','bloom','sap','leaves'].includes(profile);
  const bronze=kind==='rainbow' && ['sacred','sunfire','pinion'].includes(profile);
  const electric=kind==='thunder'&&profile!=='rush',metal=profile==='blade';
  const attack=dt*(release?(reverse?.23:.055):(electric?.14:.68));
  const chargePulses=!release&&electric?[[dt*.34,.16],[dt*.55,.73],[dt*.67,.27],[dt*.85,.88]]:undefined;
  gust(ctx,nodes,t,dt,attack,air*v,mode,release?from:Math.max(180,to*.75),
    release?to:from,q,(id%9)*.021,chargePulses);
  tone(ctx,nodes,t,dt,attack,body*v,release?h1:h2,release?h2:h1,electric||metal?'triangle':'sine');
  if(!release){
    if(profile==='shatter')tone(ctx,nodes,t+.022,dt*.82,dt*.63,.033*v,1690,2310);
    if(profile==='sacred')tone(ctx,nodes,t+.034,dt*.83,dt*.61,.041*v,583,884);
    if(profile==='rewind')tone(ctx,nodes,t+.013,dt*.92,dt*.85,.045*v,410,733);
    if(profile==='vortex')gust(ctx,nodes,t+.016,dt*.93,dt*.70,.12*v,'lowpass',360,1840,.93,.035);
  }
  // Ice fractures late; bronze rings immediately; time effects swell backward.
  if(release && (ice||metal||bronze||electric||reverse)){
    const delay=electric?.044:ice?.061:.013;
    const partial=ice?2.51:bronze?2.71:metal?2.38:reverse?1.714:1.9;
    const len=dt*(bronze?.92:electric?.31:.67);
    tone(ctx,nodes,t+delay,len,reverse?len*.72:Math.min(.008,len*.1),body*v*.58,
      reverse?h2*.83:h1*partial,reverse?h1*partial:Math.max(h2*partial,h1*partial*.82));
  }
  if(release)releaseTail(sound,profile,t,v);
}
export function playGuardianSkill(sound,seen,g,moveId,beat){
  const profile=sounds[g?.kind]?.[moveId];
  if(!profile)return false;
  // These accents are sampled from live combat time. Interrupted casts never
  // leave a timer behind that can explode during recovery or after capture.
  const core=g.kind==='ember' && moveId===126 && g.phase==='active' && g.beast?.vented===false &&
    g.elapsed>=2.25 && g.elapsed<2.74 && beat==='release';
  const landing=beat==='landing' && g.kind==='rainbow' && g.rainbow?.outcome==='grounded' && g.phase==='recovery';
  if(!core && !landing && beat!=='cast' && beat!=='release')return false;
  let entry=seen.get(g);
  if(!entry || entry.cycle!==g.cycle || entry.stage!==g.stage){
    entry={cycle:g.cycle,stage:g.stage,moves:new Map()};seen.set(g,entry);
  }
  const bit=landing?8:core?4:beat==='cast'?1:2,mask=entry.moves.get(moveId)||0;
  if(mask&bit)return false;
  entry.moves.set(moveId,mask|bit);
  const ctx=sound.context;
  if(sound.muted||sound.volume<=0||!ctx)return false;
  // A suspended offline context schedules its graph before rendering. A device
  // context must already have been activated through the game's gesture path.
  if(ctx.state!=='running' && typeof ctx.startRendering!=='function')return false;
  try{
    const t=ctx.currentTime,v=sound.volume;
    if(core){
      tone(ctx,sound.nodes,t,.45,.009,.14*v,158,49,'triangle');
      gust(ctx,sound.nodes,t,.58,.022,.22*v,'lowpass',2350,260,.9,.02,[[.11,.76],[.21,.35]]);
      gust(ctx,sound.nodes,t+.09,.31,.012,.09*v,'highpass',1450,3220,.7,.12);
    }else if(landing){
      tone(ctx,sound.nodes,t,.27,.006,.12*v,130,52,'triangle');
      gust(ctx,sound.nodes,t+.024,.40,.023,.14*v,'bandpass',1350,285,1.05,.16,[[.10,.70]]);
    }else synth(sound,g.kind,moveId,profile,beat==='release');
    return true;
  }
  catch{return false;}
}
