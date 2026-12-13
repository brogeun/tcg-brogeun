import {finaleTitles} from './guardian-patterns.mjs';
import {UI} from '../../src/ui.mjs';
import {PartnerPortraits,ballArtwork} from '../../src/hud-artwork.mjs';
import {TYPE_COLORS} from '../../src/core.mjs';
import {cooldownSeconds,remainingText} from '../../src/cooldowns.mjs';
import {foodCount} from '../../src/supplies.mjs';
import {canAct} from '../../src/status-rules.mjs';
import {escapeActionInfo} from '../../src/escape-action.mjs';
import {niceLocal,t} from '../../src/i18n.mjs';
import {johtoExpNeeded,JOHTO_LEVEL_CAP} from './progression.mjs';
import {JohtoMiniMap} from './hud-minimap.mjs';
import {isMobileHUD} from '../../src/hud-layout.mjs';

const $=s=>document.querySelector(s),percent=value=>Math.max(0,Math.min(100,Number(value)*100||0));
const glyph={electric:'ϟ',water:'≈',fire:'♨',grass:'❧',ice:'❄',psychic:'◎',ghost:'☽',dragon:'✧'};
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/** Read-only presentation of the actual field actor. Kanto owns portraits,
 * ball art, status descriptions and move-name fitting; no save is edited here. */
export class JohtoHUD{
 constructor(api){
  this.api=api;this.game={activeMoves:[]};this.combat=false;this.skillOverride=null;
  const scene=api.getScene();
  this.minimap=new JohtoMiniMap(scene);
  this.portraits=new PartnerPortraits(scene.renderer,{create:(id,options)=>(id<=151?api.kantoResources:api.resources).create(id,options)});
  this.partnerStatusInfo=UI.prototype.partnerStatusInfo;
  this.fitMoveLabels=UI.prototype.fitMoveLabels;
  this.partnerArtwork=UI.prototype.partnerArtwork;
  this.bind();
 }
 bind(){
  // Interior exits belong to the navigation stack, never over the map title.
  document.querySelectorAll('.tower-return').forEach(button=>$('.navigation-dock').append(button));
  document.querySelectorAll('[data-hud-panel]').forEach(button=>button.onclick=()=>this.api.openPanel(button.dataset.hudPanel));
  $('#hud-details')?.addEventListener('click',()=>{const hud=$('#hud'),open=hud.classList.toggle('hud-details-open');if(!isMobileHUD())this.mapExpanded=open;$('#hud-details').setAttribute('aria-expanded',String(open));$('#hud-details').setAttribute('aria-label',open?'상세 정보 접기':'상세 정보 펼치기');$('#hud-details').textContent=open?'정보 ⌃':'정보 ⌄';this.updateMap();});
  $('#hud-objective-toggle')?.addEventListener('click',()=>{const open=$('#hud').classList.toggle('hud-objective-open');$('#hud-objective-toggle').setAttribute('aria-expanded',String(open));});
  $('#touch-skills')?.addEventListener('click',()=>{this.skillOverride=!$('#hud').classList.contains('skills-open');this.update();});
  const commands=$('#battle .target-controls');
  commands?.querySelector('.target-controls-list')?.addEventListener('click',e=>{
   if(isMobileHUD()&&e.target.closest('button'))commands.open=false;
  });
  $('#minimap-toggle')?.addEventListener('click',()=>{this.mapExpanded=!this.mapExpanded;this.updateMap();});
  $('#hud-map-open')?.addEventListener('click',()=>this.api.openPanel('map'));
  $('#camera-near')?.addEventListener('click',()=>this.zoom(-3));
  $('#camera-far')?.addEventListener('click',()=>this.zoom(3));
  $('#camera-overview')?.addEventListener('click',()=>{const s=this.api.getScene();s.orbit.distance=s.orbit.distance>40?28:62;});
  window.addEventListener('resize',()=>{this.fitMoveLabels();this.updateMap();});
 }
 zoom(delta){const s=this.api.getScene();s.orbit.distance=Math.max(18,Math.min(74,s.orbit.distance+delta));}
 updateMap(){
  const dock=$('.navigation-dock'),toggle=$('#minimap-toggle');if(!dock||!toggle)return;
  const expanded=!!this.mapExpanded&&!this.api.getBattle();$('.minimap-wrap').classList.toggle('is-collapsed',!expanded);dock.classList.toggle('minimap-expanded',expanded);toggle.setAttribute('aria-expanded',String(expanded));toggle.title=expanded?'주변 지도 접기':'주변 지도 펼치기';toggle.setAttribute('aria-label',toggle.title);
  if(expanded)this.minimap?.draw($('#minimap'),{region:this.api.getState().region,expanded:true});
 }
 update(){
  const state=this.api.getState(),actor=this.api.getActor(),battle=this.api.getBattle(),busy=this.api.isBusy(),capturing=this.api.isCapturing();if(!state||!actor)return;
  const pokemon=actor.pokemon,moves=this.api.getMoves();this.game.activeMoves=moves;
  for(const kind of ['hunger','thirst']){
   const value=Math.max(0,Math.min(100,state.survival[kind]||0));$('#'+kind+'-value').textContent=Math.round(value);$('#'+kind+'-fill').style.width=value+'%';$('#'+kind+'-fill').style.background=value<20?'#f49377':kind==='thirst'?'#80d0e7':'#e8cb86';
  }
  $('#survival-status').classList.toggle('critical',state.survival.hunger<20||state.survival.thirst<20);
  $('#survival-status').setAttribute('aria-label',`허기 ${Math.round(state.survival.hunger)} · 갈증 ${Math.round(state.survival.thirst)}`);
  $('#portable-supplies').textContent=`물 ${state.inventory.canteen||0}/${state.survival.provisions.capacity} · 식량 ${foodCount(state)} ▸`;
  $('#portable-supplies').title='가방에서 음식과 물 사용';
  $('#partner-name').textContent=actor.species.name+(pokemon.shiny?' ✦':'');
  $('#partner-level').textContent=`LV ${actor.level}`;
  $('#partner-vitals').textContent=`${Math.ceil(actor.hp)} / ${actor.maxHp}`;
  $('#partner-hp').style.width=percent(actor.hp/actor.maxHp)+'%';$('#partner-hp').style.background=actor.hp/actor.maxHp<.25?'#ff967d':'#b3e79c';
  $('#partner-exp').style.width=percent(actor.level===JOHTO_LEVEL_CAP?1:pokemon.exp/johtoExpNeeded(actor.level))+'%';
  $('#partner-exp').parentElement.title=actor.level===JOHTO_LEVEL_CAP?'최대 레벨':`경험치 ${Math.floor(pokemon.exp||0)} / ${johtoExpNeeded(actor.level)}`;
  this.partnerArtwork(actor);const status=this.partnerStatusInfo(actor),badge=$('#partner-status');badge.hidden=!status.visible;badge.classList.toggle('status-guard',status.guard);badge.innerHTML=status.visible?`<span>${esc(status.name)}</span><small>${esc(status.seconds)}초</small>`:'';badge.title=status.detail;
  const key=moves.map(m=>m.id+':'+m.name).join('|');let fit=key!==this.moveKey;this.moveKey=key;
  document.querySelectorAll('[data-skill]').forEach((button,index)=>{
   const move=moves[index];button.hidden=!move;if(!move)return;
   button.dataset.move=index;
   if(button.dataset.moveId!==String(move.id)||button.dataset.moveName!==move.name){button.dataset.moveId=String(move.id);button.dataset.moveName=move.name;button.style.setProperty('--type',TYPE_COLORS[move.type]);button.innerHTML=`<span class="cooldown"></span><kbd>${index+1}</kbd><em></em><strong>${esc(move.name)}</strong>`;fit=true;}
   const remaining=battle?.cooldowns[index]??pokemon.cooldowns?.[move.id]??0;button.querySelector('.cooldown').style.height=percent(remaining/cooldownSeconds(move))+'%';button.querySelector('em').textContent=remaining>0?remainingText(remaining):glyph[move.type]||'◇';button.disabled=busy||capturing||!canAct(actor)||remaining>0;button.title=`${move.name} · ${niceLocal(move.type)} · ${move.effectDescription||move.description||''}${remaining>0?' · '+remainingText(remaining)+'초':''}`;button.setAttribute('aria-label',`${index+1} · ${move.name}${remaining>0?' · 재사용 '+remainingText(remaining)+'초':''}`);
  });
  // Mobile slots can open after their first render. The native fitter caches
  // actual width, so revisit it after visibility changes as Kanto does.
  this.fitMoveLabels();if(fit)document.fonts?.ready.then(()=>this.fitMoveLabels());
  const dodge=$('#field-dodge'),label=actor.dodgeCooldown>0?remainingText(actor.dodgeCooldown)+'초':'회피';
  if(dodge.textContent!==label){
   dodge.textContent=label;
   dodge.setAttribute('aria-label',actor.dodgeCooldown>0?'회피 재사용까지 '+label:'회피 · Space');
  }
  const victory=!!battle?.legendary && battle.hp===0 && battle.phase==='weakened';
  $('#hud').classList.toggle('legend-capture-locked',!!battle?.legendary&&!victory);
  $('#hud').classList.toggle('legend-capture-ready',victory);
  const ball=this.api.getBall(),count=state.inventory[ball]||0,ballName=this.api.ballNames[ball];$('#ball-count').textContent=count;
  if(this.ballKind!==ball){this.ballKind=ball;$('#capture .ball-icon').innerHTML=ballArtwork(ball);}
  for(const option of $('#ball-choice').options)option.textContent=`${this.api.ballNames[option.value]} (${state.inventory[option.value]||0})`;
  $('#ball-choice').value=ball;
  const captureLabel = victory ? (battle.enemy.captureFailures ? '다시 포획' : '포획') : '던지기';
  $('#ball-action-label').textContent=capturing?'포획 중':captureLabel;
  $('#capture').title=`${captureLabel} · ${ballName} ${count}개 · R`;
  $('#capture').setAttribute('aria-label',$('#capture').title);
  $('#capture').disabled=!battle||busy||capturing||!canAct(actor)||battle.captureCooldown>0||battle.legendary&&!victory||count<=0;
  const info=escapeActionInfo(this.api.getEscapeGame()),escape=$('#escape-action');escape.disabled=!info.ready;escape.querySelector('strong').textContent='밀쳐내기';escape.querySelector('small').textContent=info.cooldown>0?remainingText(info.cooldown)+'초':info.targetCount?'위협 '+info.targetCount+'마리':'근처 없음';escape.title=info.reason?t(info.reason,{seconds:remainingText(info.cooldown),status:niceLocal(actor.status||'')}):'F · 주변 적을 밀쳐내기';
  const hour=Math.floor(state.worldTime),minute=Math.floor(state.worldTime%1*60);$('#world-clock').textContent=`${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')} · ${niceLocal(state.weather)}${hour<6||hour>=19?' · 밤':''}`;
  $('#coins-value').textContent=Math.floor(state.coins).toLocaleString('ko-KR')+'원';
  $('#investigate').hidden=!this.api.getInteraction()&&!this.api.isObserving();
  if(battle){$('#battle-kicker').textContent=(battle.encounterId?'한 번뿐인 만남':battle.legendary?'성도의 전설':'야생')+' · '+battle.enemy.species.types.map(niceLocal).join(' / ');const guardian=battle.guardian;
   if(guardian&&battle.phase==='active'){
    const stage=guardian.stage?guardian.stage+'페이즈':'전설';
    let subtitle;
    if(state.settings.bossHints===true){
     const casting=guardian.phase==='warning'||guardian.phase==='active';
     subtitle=(casting&&battle.movesById.get(guardian.castMoveId)?.name)||(guardian.stage===2&&finaleTitles[guardian.kind]);
    }
    $('#battle-kicker').textContent=subtitle?stage+' · '+subtitle:stage;
   }
   $('#battle-status').textContent=(battle.enemy.status?niceLocal(battle.enemy.status)+' · ':'')+(capturing?'포획 중':victory?(count?'승리! 볼을 던져 동료로 맞이하세요':'승리! 사용할 볼을 선택하거나 보충하세요'):battle.legendary?'HP 0에서 포획 가능':'R로 볼 던지기');}
  $('#hud-objective-summary').textContent=$('#story-title').textContent;
  $('#minimap-region-name').textContent=$('#region-name').textContent;
  const combat=!!battle;if(combat!==this.combat){this.combat=combat;this.skillOverride=null;$('#battle .target-controls').open=false;}const open=this.skillOverride??combat;$('#hud').classList.toggle('in-combat',combat);$('#hud').classList.toggle('skills-open',open);$('#touch-skills').setAttribute('aria-expanded',String(open));$('#touch-skills').textContent=open?'기술 ▾':'기술 ▴';
  this.updateMap();
 }
 dispose(){this.minimap.dispose();this.portraits.target?.dispose();}
}
