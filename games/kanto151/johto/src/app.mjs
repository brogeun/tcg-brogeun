import {JohtoHUD} from './hud.mjs';
import {createTimeThread,tickTimeThread} from './time-thread.mjs';
import {createTimeThreadUI} from './time-thread-ui.mjs';
import {JohtoSound} from './sound.mjs';
import {JohtoScene,THREE} from './scene.mjs';
import {PokemonResources} from '../../src/pokemon.mjs';
import {JohtoModels} from './johto-models.mjs';
import {parseSave,newSave,makePokemon,maxHP,BALLS,ITEMS,ensureMoveState,unlockMoveChoices,decideMove,advanceSurvival,drinkWater,SURVIVAL_RATES} from '../../src/core.mjs';
import {createExpedition,upgradeExpedition,validateExpedition,getEventObjective,interactEvent,recordLegendVictory,captureSpecies,canEncounterLegend,getGateStatus,RED_GYARADOS_KEY,redGyaradosAvailable,recordRedGyaradosDefeat} from './campaign.mjs';
import {restoreRedGyarados,persistRedGyarados,RED_GYARADOS_STORAGE_PREFIX} from './red-gyarados-storage.mjs';
import {guardianCue,guardianTimeLeft} from './guardian-patterns.mjs';
import {createBattle,attackBattle,tickBattle,guardBattle,throwAtBattle,tickFieldCooldowns,createFieldActor,tickFieldActor,applyBattleHit,battleHasPendingEffects} from './combat.mjs';
import {getSpecialAcquisitionState,receiveTogepi,SUDOWOODO_KEY,sudowoodoAvailable,recordSudowoodoDefeat,expeditionEvolutionOptions,evolveExpedition} from './campaign.mjs';
import {loadDevelopmentExpedition,storeDevelopmentExpedition} from './development-storage.mjs';
import {openJohtoVoyage} from '../../src/johto-voyage.mjs';
import {restoreAcquisitionRecords,persistAcquisitionRecords} from './acquisition-storage.mjs';
import {sudowoodoBattleRewardClaimed} from './acquisition.mjs';
import {prepareExpeditionDefaults,healExpedition,purchaseExpeditionItem,useExpeditionItem,supportedExpeditionMoves,tickExpeditionClockAndNeeds} from './kanto-services.mjs';
import {remainingText} from '../../src/cooldowns.mjs';
import {canAct,canMove,clearCombatStatus,tickCombatStatus} from '../../src/status-rules.mjs';
import {claimRations,refillCanteen} from '../../src/supplies.mjs';
import {AudioDirector} from '../../src/audio.mjs';
import {Game} from '../../src/game.mjs';
import {readCooldowns} from '../../src/cooldowns.mjs';
import {installTouchSteering} from '../../src/touch-steering.mjs';
import {startEscapeAction,updateEscapeAction,escapeActionInfo,protectedEscapeCast,cancelEscapeAction} from '../../src/escape-action.mjs';
import {returnBlock} from '../../src/rest.mjs';
import {EncounterGroup} from './encounter-group.mjs';
import {JohtoFieldControls,TARGET_TAP_SLOP} from './field-controls.mjs';
import {RUNTIME_DEFAULTS,simulationSteps,expeditionMoveSpeed,healthyPartyUid} from './runtime-defaults.mjs';
import {createMovePrompts} from './move-prompts.mjs';
import {initializeExpeditionCheckpoint,saveExpeditionCheckpoint,prepareExpeditionCheckpointRestore,checkpointSummary,CHECKPOINT_STATIONS} from './expedition-checkpoints.mjs';
import {getFieldSupplyProps,observeFieldSupplySources,interactFieldSupply,maybeDropExpeditionFood,expireExpeditionFoodDrops} from './field-supplies.mjs';
import {JohtoCombatPresentation} from './combat-presentation.mjs';
import {startBattleDodge,tickBattleMovement,startFieldDodge,tickFieldMovement} from './combat-movement.mjs';
import {createCompanionPanels,ITEM_NAMES} from './companion-panels.mjs';
import {configureLocale,niceLocal} from '../../src/i18n.mjs';
import {resolveFieldInteraction,getTravelPortals} from './field-interactions.mjs';
import {WORLD_REGIONS,ACTIVE_WORLD_REGION_IDS,getJourneyExits,getRouteAtPosition,getSpeciesHabitats} from './world-map.mjs';
import {habitatSummary,habitatDetailMarkup} from './habitat-guide.mjs';
import {attemptInvestigation,investigationInfo,settleInvestigation} from './rare-investigations.mjs';
import {prepareCoastalExpedition,coastalDestination,projectCoastalObjective} from './coastal-transition.mjs';
import {prepareVioletExpedition,violetDestination} from './violet-transition.mjs';
import {prepareAzaleaExpedition,azaleaDestination,projectAzaleaObjective} from './azalea-transition.mjs';
import {prepareGoldenrodExpedition,goldenrodDestination} from './goldenrod-transition.mjs';
import {prepareEcruteakExpedition,ecruteakDestination,projectEcruteakObjective} from './ecruteak-transition.mjs';
import {prepareOlivineExpedition,olivineDestination,projectOlivineObjective} from './olivine-transition.mjs';
import {prepareMahoganyExpedition,mahoganyDestination} from './mahogany-transition.mjs';
import {prepareBlackthornExpedition,blackthornDestination} from './blackthorn-transition.mjs';
import {worldMapMarkup,worldMapDiagram,worldDirections,directionName,directionArrow,journeyExit,navigationHint,navigationCompassAngle} from './world-ui.mjs';
import {createFirstSteps,recordFirstStep,firstStepsGuidance} from './first-steps.mjs';
import {JOHTO_LEVEL_CAP,recommendedLevelBand,encounterLevel,johtoExpNeeded,johtoMaxHP,awardInvestigationExperience,awardExpeditionExperience} from './progression.mjs';
import {LEGEND_REALMS,realmForSpecies} from './legend-realms.mjs';
import {legendApproach,isObjectiveInCurrentSpace} from './legend-approach.mjs';
import {createLegendRealmActions} from './legend-realm-app.mjs';
import {legendRewardClaimed,claimLegendReward,recordRealmDefeat} from './legend-encounters.mjs';

let legendActions=null,realmRevealKey=null;
let voyage=null;
const recordStorage=()=>voyage?.records||globalThis.localStorage;

const $=q=>document.querySelector(q),esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const REGIONS=WORLD_REGIONS;
const EVENT_INFO={lugia:{name:'루기아',title:'깊은 바다의 노래',id:249,region:'whirl',tag:'TIDE / RESONANCE / STORM'},hooh:{name:'칠색조',title:'잿빛 위에 피는 무지개',id:250,region:'ecruteak',tag:'ASH / EMBERS / RAINBOW'},celebi:{name:'세레비',title:'숲이 기억하는 내일',id:251,region:'ilex',tag:'PAST / PRESENT / FUTURE'}};
const read=async path=>{const response=await fetch(new URL(path,import.meta.url));if(!response.ok)throw Error(`${path}: ${response.status}`);return response.json();};
let state,scene,resources,kantoResources,species=[],kanto=[],byId=new Map(),eventId=null,battle=null,busy=false,previousTime=0,uiTime=0,loadToken=0,reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
let toastTimer,cinematicTimer,arrivalActive=false,firstSteps=createFirstSteps();const sound=new JohtoSound();
let activeWildKey=null,routeCooldown=0,worldTime='day',appFocused=true;
let movesById=new Map(),typeChart={},combatPresentation=null,selectedBall='poke-ball',saveClock=0,holdingBasic=false,depletionClock=0;
let companionPanels,hud;
const sharedAudio=new AudioDirector();
const encounters=new EncounterGroup(),wildRecords=new WeakMap(),actorProxies=new WeakMap();
let fieldActor=null,fieldControls=null,movePrompts=null,checkpointRecord=null,recoveryTask=null,recoveryError=null,faintRemaining=0,autoEncounterClock=0,retreatClock=0,touchGame=null,clearTouch=()=>{},padMove={x:0,z:0};
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
const fieldTouchPointer = matchMedia('(pointer: coarse)');
let performanceGame=null;
function playCue(cue){scene.playCue(cue);sound.play(cue);}
const partner=()=>state.collection.find(p=>p.uid===state.party[0]);
const inTower=()=>!scene?.legendRealm&&Boolean(scene?.towerSpace&&scene.towerSpace!=='field');
const inCave=()=>!scene?.legendRealm&&Boolean(scene?.caveSpace&&scene.caveSpace!=='field');
// These are transient rooms. Persistent ice_path/dragon_den keep normal encounters and doors.
const inInterior=()=>!!scene?.legendRealm||!!scene?.legendRoom||inTower()||inCave();
const expeditionPosition=()=>{const p=scene.expeditionPosition||scene.playerPosition;return [p.x,p.z];};
const currentObjective=preferredActionId=>{
 const objective=eventId?projectOlivineObjective(projectEcruteakObjective(projectAzaleaObjective(projectCoastalObjective(getEventObjective(state,eventId,preferredActionId))))):null;
 if(scene?.legendRealm&&objective?.speciesId!==scene.legendRealm.speciesId)return null;
 return legendApproach(objective,scene);
};
const objectiveHere=objective=>isObjectiveInCurrentSpace(objective,scene);
const caveObjectiveHint=objective=>objective?.eventId!=='lugia'?'탑 밖의 빛나는 조사 표식에서 기록을 이어가세요.':`${objective.space==='sanctum'?'동굴 깊은 은빛 성역':objective.space==='cave'?'소용돌이섬 공명 동굴':'동굴 밖 은빛 물결 전망대'}에서 기록을 이어가세요.`;
const fieldInteraction=()=>{const objective=currentObjective();return arrivalActive||scene.legendRoom?null:resolveFieldInteraction({region:state.region,position:scene.playerPosition,objective:!objective?.approachOnly&&objectiveHere(objective)?objective:null,landmarks:scene.interactables,allowRoutes:!inInterior()});};
function toast(message){$('#toast').textContent=message;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,4200);}
function notifyQuality(...parts){
 toast(parts.filter(x=>typeof x==='string').join(' · '));
 const node=$('#toast'),full=document.createElement('span'),short=document.createElement('span');
 full.className='quality-message';full.textContent=node.textContent;
 short.className='quality-short';short.textContent='해상도 조정';short.setAttribute('aria-hidden','true');
 node.replaceChildren(full,short);
}
function cinematic(kicker,title,body,duration=4300){$('#cinematic-kicker').textContent=kicker;$('#cinematic-title').textContent=title;$('#cinematic-body').textContent=body;$('#cinematic').hidden=false;document.body.dataset.cinematic='true';clearTimeout(cinematicTimer);cinematicTimer=setTimeout(()=>{$('#cinematic').hidden=true;delete document.body.dataset.cinematic;},reducedMotion?1800:duration);}
function closeDrawer(){if(recoveryError)return false;movePrompts?.deferCurrent();clearFieldInput();$('#drawer').close();$('#menu').setAttribute('aria-expanded','false');}

function clearFieldInput(){scene?.keys?.clear();scene?.setMove(0,0);if(scene?.pointers){for(const id of scene.pointers.keys()){try{scene.canvas?.releasePointerCapture(id);}catch{}}scene.pointers.clear();scene.pinchDistance=null;}padMove={x:0,z:0};clearTouch();fieldControls?.clear({target:false});}

function drawer(title,html){movePrompts?.deferCurrent();scene?.cancelTimeEcho?.();scene?.cancelHoohMemory?.();scene?.cancelLugiaMemory?.();scene?.cancelRedMemory?.();scene?.cancelDragonMemory?.();clearFieldInput();$('#drawer-title').textContent=title;$('#drawer-body').innerHTML=html;if(!$('#drawer').open)$('#drawer').showModal();$('#menu').setAttribute('aria-expanded','true');}
function restoredStory(record){return Object.hasOwn(record.events,record.trackedStory)?record.trackedStory:null;}
function refreshObjective(){
 scene.setStoryProgress(state);
 syncFieldSupplies();
 document.body.dataset.region=state.region;
 const info=REGIONS[state.region],objective=currentObjective(),realm=scene.legendRealm;
 document.body.dataset.roaming=String(!realm&&!objective&&info.type!=='town'&&state.region!=='dawn');
 renderNearbyPaths();
 $('#region-name').textContent=realm?realm.name:inCave()?scene.caveState.name:inTower()?scene.towerState.name:info.name;$('#region-kicker').textContent=realm?'JOHTO / LEGENDARY SANCTUARY':inCave()?'JOHTO / BENEATH THE SILVER TIDE':inTower()?'JOHTO / INSIDE THE TWO TOWERS':`JOHTO / ${info.kicker}`;$('#region-description').textContent=realm?realm.description:inCave()?scene.caveSpace==='cave'?'젖은 돌길과 깊은 물길 사이, 서로 다른 세 종의 울림을 찾아보세요.':'폭포 너머 고요해진 물결. 은빛 날개의 기척이 깊은 성역에 머뭅니다.':inTower()?scene.towerSpace==='burned'?'그을린 기둥과 끊긴 마루 아래, 세 생명의 흔적이 머뭅니다.':scene.towerSpace==='bell'?'나무 회랑을 지나 방울 소리가 닿는 상층으로 올라가 보세요.':'열린 하늘 아래, 깃털에 남은 일곱 빛을 살펴보세요.':info.description;
 document.querySelectorAll('[data-region]').forEach(b=>b.setAttribute('aria-current',String(b.dataset.region===state.region)));
 const welcome=objective||realm?null:firstStepsGuidance(firstSteps,state.region),welcomeList=$('#first-steps');
 welcomeList.hidden=!welcome;$('.story-card').dataset.firstSteps=String(!!welcome);
 if(welcome)welcomeList.innerHTML=welcome.steps.map(step=>`<li data-step="${step.id}" data-current="${step.current}" data-done="${step.done}"${step.current?' aria-current="step"':''}><b class="step-status">${step.done?'✓ 완료':step.optional?'선택':step.id==='travel'?'푸른 이동':'안내'}</b>${step.label}<span>${step.done?(step.id==='guide'?'인사했어요':step.id==='rest'?'쉬었어요':'도착했어요'):step.optional?'쉬어 가도 좋아요':step.id==='travel'?'E · 마을 이동':'E · 대화'}</span></li>`).join('');
 if(realm){
   $('#story-kicker').textContent=realm.pokemon+' · 숨은 성역';$('#story-title').textContent=realm.name;$('#story-body').textContent=realm.description;
   $('#story-location').textContent=realm.previewOnly?'관찰용 미리보기 · 포획과 보상은 진행되지 않아요.':realm.remembered?'함께한 인연이 남아 있어요. 성역을 둘러보고 들어온 길로 돌아가세요.':'돌길과 주변 흔적을 살펴보세요. 안쪽 단상에서 전설과 마주할 수 있어요.';$('#story-progress').innerHTML='';
   scene.setObjective(!realm.previewOnly&&!realm.remembered?{point:[...realm.altar],space:'legend-'+realm.id,title:realm.pokemon+'의 기척',approachOnly:true}:null);
  }else if(objective){
  $('#story-kicker').textContent=EVENT_INFO[eventId].tag;
  $('#story-title').textContent=objective.bell&&!objective.approachOnly?'세 울림의 암굴':objective.title;
  $('#story-body').textContent=objective.body;
  $('#story-location').textContent=objective.phase==='captured'?'함께한 기억이 수첩에 남았어요.':`${REGIONS[objective.region]?.name||'성도'} · ${objective.region===state.region?(objectiveHere(objective)?(objective.directions||'빛나는 표식을 찾아가세요.'):caveObjectiveHint(objective)):'성도 지도에서 이어지는 길을 확인해 주세요.'}`;
  const count=eventId==='lugia'?6:eventId==='hooh'?6:5,step=state.events[eventId].step;
  $('#story-progress').innerHTML=Array.from({length:count},(_,i)=>`<i class="${i<step?'done':''}"></i>`).join('');
  scene.setObjective(objectiveHere(objective)?objective:null);
 }else if(welcome){
  $('#story-kicker').textContent='성도의 첫걸음';$('#story-title').textContent=welcome.title;$('#story-body').textContent=welcome.body;$('#story-location').textContent=welcome.hint;$('#story-progress').innerHTML='';scene.setObjective(null);
 }else{
  $('#story-kicker').textContent='JOHTO FIELD RESEARCH';$('#story-title').textContent=state.region==='wakaba'?'새로운 지방, 첫 발자국':'이곳에서 만날 이야기';$('#story-body').textContent=info.story;$('#story-location').textContent='메뉴 → 전설의 기록에서 이야기를 추적할 수 있어요.';$('#story-progress').innerHTML='';scene.setObjective(null);
 }
 updateHud();
}
function updateHud(){
 if(!state||!scene)return;
 const dodger=getFieldActor(),dodgeBlocked=busy||battle?.phase==='weakened'||!canMove(dodger)||dodger.dodgeCooldown>0;
 $('#field-dodge').disabled=dodgeBlocked;$('#field-dodge').hidden=false;$('#target-lock').textContent='대상';
 const realm=scene.legendRealm;document.body.dataset.legendRealm=realm?.id||'';
 if(!realm?.revealing&&realmRevealKey!==null){
  realmRevealKey=null;
  if(!$('#cinematic').hidden&&$('#cinematic-kicker').textContent==='A LEGENDARY SANCTUARY'){
   clearTimeout(cinematicTimer);$('#cinematic').hidden=true;delete document.body.dataset.cinematic;
  }
 }
  $('#legend-return').hidden=!realm||encounters.list.length>0;$('#legend-return').disabled=busy||encounters.list.length>0||arrivalActive;
  if(realm?.revealing&&realmRevealKey!==scene.legendSpaces.token){realmRevealKey=scene.legendSpaces.token;cinematic('A LEGENDARY SANCTUARY',realm.pokemon,realm.reveal,reducedMotion?1200:4000);sound.play(realm.eventId==='lugia'?'storm':realm.eventId==='hooh'?'rainbow':realm.eventId==='celebi'?'time':'encounter');}
  const red=scene.redMemory||{active:false},redActive=Boolean(red.active);
 document.body.dataset.redMemory=String(redActive);$('#red-memory').hidden=!redActive;$('#ice-return').hidden=state.region!=='ice_path';$('#ice-return').disabled=busy||!!battle||arrivalActive;
 if(redActive){const phase=red.elapsed<2?0:red.elapsed<5?1:2;$('#red-memory-title').textContent=['고요한 호수의 이상 신호','물안개 너머 붉은 기척','붉은 파문은 다시 잦아들고'][phase];$('#red-memory-copy').textContent=['잔잔한 수면 아래에서 낯선 붉은 물결이 번집니다.','커다란 붉은 그림자가 물결 사이로 잠깐 몸을 드러냅니다.','낮은 안개만 남은 호수는 다시 조용해집니다.'][phase];}
 const dragon=scene.dragonMemory||{active:false},dragonActive=Boolean(dragon.active);
 document.body.dataset.dragonMemory=String(dragonActive);$('#dragon-memory').hidden=!dragonActive;$('#dragon-return').hidden=state.region!=='dragon_den';$('#dragon-return').disabled=busy||!!battle||arrivalActive||dragonActive;
 if(dragonActive){const phase=dragon.elapsed<2?0:dragon.elapsed<5?1:2;$('#dragon-memory-title').textContent=['물거울에 닿는 푸른 숨결','고요한 물길을 지나는 용의 그림자','오래된 사당에 남은 울림'][phase];$('#dragon-memory-copy').textContent=['작은 빛이 수면에 모이고 바람종의 여운이 가늘게 번집니다.','은은한 신뇽의 모습이 푸른 파문 사이를 잠깐 스쳐 갑니다.','빛은 물속으로 잦아들고 고요한 참배길이 다시 드러납니다.'][phase];}
 const cave=inCave(),seaMemory=scene.lugiaMemory||{active:false},seaMemoryActive=Boolean(seaMemory.active);
 document.body.dataset.caveSpace=scene.caveSpace||'field';document.body.dataset.lugiaMemory=String(seaMemoryActive);$('#cave-return').hidden=!cave;$('#lugia-memory').hidden=!seaMemoryActive;
 if(seaMemoryActive){const phase=seaMemory.elapsed<2?0:seaMemory.elapsed<5?1:2;$('#lugia-memory-title').textContent=['물이 기억하는 낮은 울림','고요한 물결 위 은빛 날개','깊은 바다는 다시 숨을 고르고'][phase];$('#lugia-memory-copy').textContent=['세 종의 여운이 물길 사이로 잔잔하게 번집니다.','폭포의 안개 너머, 거대한 날개가 잠깐 모습을 비춥니다.','은빛 기척이 물 아래로 잦아들고 성역은 고요해집니다.'][phase];}
 const tower=inTower(),memory=scene.hoohMemory||{active:false},memoryActive=Boolean(memory.active);
 document.body.dataset.towerSpace=scene.towerSpace||'field';document.body.dataset.hoohMemory=String(memoryActive);$('#tower-return').hidden=!tower;$('#hooh-memory').hidden=!memoryActive;
 if(memoryActive){const phase=memory.elapsed<2?0:memory.elapsed<5?1:2;$('#hooh-memory-title').textContent=['방울에 남은 빛','하늘에 스치는 일곱 빛','깃털은 바람에 남고'][phase];$('#hooh-memory-copy').textContent=['목조 회랑 끝에 따뜻한 빛이 모입니다.','칠색의 날개가 열린 하늘을 잠깐 가로지릅니다.','방울의 여운이 잦아들고, 고요한 상층으로 돌아옵니다.'][phase];}
 const echo=scene.timeEcho||{active:false},echoActive=Boolean(echo.active);
 $('#forest-echo').hidden=!echoActive;document.body.dataset.timeEcho=String(echoActive);
 if(echoActive){const phase=Math.max(0,Math.min(2,echo.phase||0));$('#forest-echo-title').textContent=['오래된 숲의 기억','지금, 같은 바람 아래','아직 오지 않은 봄'][phase];$('#forest-echo-copy').textContent=['빛바랜 잎 사이로 오래전 숲이 잠깐 겹칩니다.','물거울 위로 작은 날갯짓의 잔상이 스쳐 갑니다.','새 잎의 빛이 번지고, 숲은 고요한 현재로 돌아옵니다.'][phase];}
 const p=partner(),s=byId.get(p?.id),count=Object.values(state.dex).filter(d=>d.caught).length;
 $('#partner-name').textContent=s?.name||'탐험 파트너';$('#partner-info').textContent=`Lv. ${p?.level||5} / ${JOHTO_LEVEL_CAP} · ${p?.id<=151?'관동 동료':'성도 동료'} · EXP ${p?.level===JOHTO_LEVEL_CAP?'MAX':`${Math.floor(p?.exp||0)} / ${johtoExpNeeded(p?.level||5)}`} · 볼 ${(state.inventory[selectedBall]||0)}`;
 const band=REGIONS[state.region].type==='town'?null:recommendedLevelBand(state),growthPlace=realm?(realm.previewOnly?'성역 풍경 미리보기':realm.remembered?'인연이 남은 성역':`전설 Lv. ${state.legendEncounters?.[realm.speciesId]?.level??encounterLevel(state,{legendary:true,speciesId:realm.speciesId})}`):band?`야생 Lv. ${band[0]}~${band[1]}`:state.region==='dawn'?'전투 없는 첫 도착지':'마을 · 회복과 정비';$('#season-levels').textContent=`시즌 2 · 최대 Lv. ${JOHTO_LEVEL_CAP} · ${growthPlace} · 출발 기준 Lv. ${state.progression.entryLevel}`;
 $('#arrival-review').disabled=(!!voyage&&state.region!=='dawn')||busy||!!battle||arrivalActive||echoActive||memoryActive||seaMemoryActive||redActive||dragonActive;
 $('#dex-count').textContent=`${count} / 100`;$('#partner-health').style.width=`${Math.max(0,Math.min(100,(battle?battle.heroHp/battle.heroMaxHp:p.hp/maxHP(s,p.level))*100))}%`;$('#needs-status').textContent=`허기 ${Math.ceil(state.survival.hunger)} · 갈증 ${Math.ceil(state.survival.thirst)} · ${Math.floor(state.coins).toLocaleString('ko-KR')}원`;
 const objective=currentObjective(),here=objectiveHere(objective),differentSpace=objective&&objective.phase!=='captured'&&objective.region===state.region&&!here,d=here?Math.hypot(scene.playerPosition.x-objective.point[0],scene.playerPosition.z-objective.point[1]):Infinity;
 const field=fieldInteraction(),button=$('#investigate'),combatAction=!!battle&&!['wild','sudowoodo','togepi-gift','service','apple-tree','water-source','food','inscription'].includes(field?.kind);
 const kind=combatAction?'battle':echoActive?'time-echo':memoryActive?'hooh-memory':seaMemoryActive?'lugia-memory':redActive?'red-memory':dragonActive?'dragon-memory':field?.kind||'none',type=kind==='travel'?'마을 이동':kind==='route'?'다음 지역':kind==='togepi-gift'?'동료 맞이':kind==='sudowoodo'?'이상한 나무':kind==='wild'?'야생과 만남':kind==='mission'?'미션 조사':kind==='service'?'안내 / 쉼터':kind==='inscription'?'유적 관찰':kind==='time-echo'?'사당 관찰':kind==='red-memory'?'호수 관찰':kind==='dragon-memory'?'용의 기척 관찰':['tower','tower-exit','stairs-up','stairs-down','trace','hooh-memory'].includes(kind)?'두 탑 탐험':['cave','cave-exit','cave-deeper','cave-return','cave-inscription','lugia-memory'].includes(kind)?'소용돌이섬 탐험':'주변 조사';
 const inputLabel = fieldTouchPointer.matches ? '탭' : 'E';
 let action;
 if (realm?.revealing) action = `${inputLabel} · 등장 연출 건너뛰기`;
 else if (combatAction) action = '전투 중';
 else if (redActive || dragonActive) action = `${inputLabel} · 관찰 끝내기`;
 else if (echoActive || memoryActive || seaMemoryActive) action = `${inputLabel} · 잔상 끝내기`;
 else if (field) action = `${inputLabel} · ${field.actionLabel}`;
 else if (realm) action = '성역 둘러보기';
 else if (here) action = `${objective.approachOnly ? objective.title : '미션'}까지 ${Math.ceil(d)}m`;
 else {
  const nearbyAction = cave ? '동굴 둘러보기' : tower ? '탑 내부 둘러보기' : state.region === 'dawn' ? '주변 안내' : state.region === 'ruins_alph' ? '유적 살피기' : state.region === 'ice_path' ? '얼음 회랑 둘러보기' : state.region === 'dragon_den' ? '용의굴 둘러보기' : REGIONS[state.region].type === 'town' ? '쉼터 / 기록' : '주변 살펴보기';
  action = `${inputLabel} · ${nearbyAction}`;
 }
 const target=realm?.revealing?realm.pokemon:echoActive?'사당 · 시간의 잔상':memoryActive?'방울탑 · 깃털의 여운':seaMemoryActive?'소용돌이섬 · 은빛 물결':redActive?'분노의 호수 · 붉은 물결':dragonActive?'용의굴 · 푸른 숨결':field?.destinationName||field?.title||(realm?realm.name:here?objective.title:differentSpace?caveObjectiveHint(objective):cave?'종과 돌계단의 표식 가까이 다가가세요':tower?'문과 계단의 표식 가까이 다가가세요':state.region==='dawn'?'부두를 따라 마당으로':state.region==='ruins_alph'?'벽의 문양과 안농의 기척을 살펴보세요':state.region==='ice_path'?'얼음 결정과 돌길을 따라 출구를 찾아보세요':state.region==='dragon_den'?'돌참배길을 따라 사당과 물거울을 살펴보세요':REGIONS[state.region].type==='town'?'마을 밖 길을 따라가 보세요':'풀숲과 물가의 포켓몬에 다가가세요');
 $('#field-action').textContent=action;$('#field-target').textContent=target;button.dataset.kind=kind;button.dataset.interactionKind=kind;document.body.dataset.fieldKind=kind;button.setAttribute('aria-label',`${type} · ${target} · ${action}`);button.title=`${type} · ${target}`;
 const nearest=scene.nearestWildlife();
 $('#investigate').disabled=busy||!!encounters.captureEntry||arrivalActive||combatAction;$('#encounter').disabled=busy||!!battle||arrivalActive||echoActive||memoryActive||seaMemoryActive||redActive||dragonActive||inInterior()||!nearest;$('#encounter').textContent=nearest?`${byId.get(nearest.speciesId)?.name||'야생'} 만나기`:'포켓몬에게 다가가요';document.body.dataset.busy=String(busy);
 updateNavigationHud();
 if(battle){
  $('#battle-status').dataset.hp=`동료 HP ${Math.ceil(battle.heroHp)}/${battle.heroMaxHp} · `;
  const red=battle.encounterId==='redGyarados';$('#battle-name').textContent=(red?'붉은 갸라도스':byId.get(battle.speciesId)?.name)+(battle.shiny?' ✦':'');$('#battle-health').style.width=`${battle.hp/battle.maxHp*100}%`;$('#enemy-health-text').textContent=`Lv.${battle.level} · HP ${Math.ceil(battle.hp)} / ${battle.maxHp}`;$('#battle-status').textContent=`동료 ${niceLocal(battle.hero.status||'정상')} · 상대 ${niceLocal(battle.enemy.status||'정상')} · 거리 ${battle.distance.toFixed(1)}m`;
  $('#battle-kicker').textContent=battle.legendary?EVENT_INFO[battle.eventId]?.tag||'성도의 전설':battle.encounterId?'한 번뿐인 만남':'야생 포켓몬';$('#battle-detail').textContent=`${ITEM_NAMES[selectedBall]} ${(state.inventory[selectedBall]||0)}개 · ${battle.encounterId?'포획하거나 쓰러뜨리면 다시 나타나지 않아요.':battle.legendary?'보스 HP가 0이 되면 볼을 던질 수 있어요.':'HP가 0이 되기 전에 볼을 던져 주세요.'}`;

  $('#attack').disabled=battle.phase==='weakened'||!!battle.capture||busy||!canAct(battle.hero)||battle.basicCooldown>0;$('#dodge').disabled=dodgeBlocked;$('#capture').disabled=!!encounters.captureEntry||busy||!canAct(battle.hero)||battle.captureCooldown>0||battle.legendary&&(battle.hp!==0||battle.phase!=='weakened')||(state.inventory[selectedBall]||0)<=0;
  for(const option of $('#ball-choice').options)option.textContent=`${ITEM_NAMES[option.value]} (${state.inventory[option.value]||0})`;
 }
 hud?.update();
}
function syncFieldSupplies(){if(scene?.fieldSupplyDescriptors&&state?.survival)scene.syncFieldSupplies(getFieldSupplyProps(state,scene.fieldSupplyDescriptors));}
function getFieldActor(){
 const p=partner();if(!p)return null;
 if(!fieldActor||fieldActor.pokemon!==p||fieldActor.species.id!==p.id){const changed=!!fieldActor;fieldActor=createFieldActor(p,byId.get(p.id));if(changed)fieldActor.invincible=Math.max(fieldActor.invincible||0,2);if(encounters.list.length)finishBattle({all:true,persist:false});else encounters.clear();}
 fieldActor.model=scene?.partner;return fieldActor;
}
function refreshBattleMoves(p){
 if(p.uid!==state.party[0])return;const moves=supportedExpeditionMoves(p,byId.get(p.id),movesById);
 for(const entry of encounters.list){entry.battle.activeMoves=moves;entry.battle.cooldownGame.activeMoves=moves;readCooldowns(entry.battle.cooldownGame);}updateHud();
}
function actorProxy(actor){
 if(!actor)return null;if(actorProxies.has(actor))return actorProxies.get(actor);
 const model={get position(){const v=actor.model?.getWorldPosition?.(new THREE.Vector3())||new THREE.Vector3();if(Number.isFinite(actor.groundCombatY))v.y=actor.groundCombatY;return v;},get rotation(){return actor.model?.rotation||{y:0};},get userData(){return actor.model?.userData||{};}};
 const proxy=new Proxy(actor,{get:(a,k)=>k==='model'?model:k==='sourceActor'?a:Reflect.get(a,k),set:(a,k,v)=>Reflect.set(a,k,v)});actorProxies.set(actor,proxy);return proxy;
}
const escapeGame={
 get phase(){return busy||recoveryTask||recoveryError||arrivalActive?'loading':'playing';},get panel(){return $('#drawer').open;},get player(){return actorProxy(getFieldActor());},get save(){return state;},get regionEpoch(){return scene?.epoch;},get capture(){return encounters.captureEntry?.battle.capture;},get wild(){return encounters.activeList.map(e=>actorProxy(e.battle.enemy));},get projectiles(){return encounters.list.flatMap(e=>e.battle.projectiles||[]);},get world(){return{ring:()=>{}};},get feedback(){return{windup:()=>{},area:(...args)=>combatPresentation.feedback.area(...args)};},get transitioning(){return busy;},get restoring(){return !!recoveryTask;},get survivalDying(){return !!recoveryTask;},get keys(){return scene.keys;},persist:()=>persistDevelopment(),emit:()=>{},
 hit(source,target,move){const entry=encounters.list.find(e=>e.battle.enemy===target.sourceActor);if(!entry)return;const result=applyBattleHit(entry.battle,source.sourceActor,target.sourceActor,move);if(result){presentBattleEvent(entry.battle,result);checkBattleOutcome(entry,{...result,events:[]});}}
};
function selectBattle(key){battle=encounters.select(key);if(battle){combatPresentation.focusBattle(battle);$('#battle').hidden=false;document.body.dataset.battle='true';}updateHud();return battle;}
function escapePulse(){if(busy||$('#drawer').open)return false;const ok=startEscapeAction(escapeGame);if(ok){const target=battle?.enemy||encounters.activeList[0]?.battle.enemy;if(target)combatPresentation.attack(getFieldActor(),target,escapeGame.escapePending.move);toast('주변의 적을 밀쳐낼 준비를 합니다.');}return ok;}
let lastBossWindup='';
function presentBattleEvent(b,event){
 if(event.type==='guardian-heal')sound.playGuardianSkill(b.guardian,event.moveId||105,'release');
 const a=event.sourceActor||(event.source==='player'?b.hero:b.enemy),t=event.targetActor||(event.source==='player'?b.enemy:b.hero),move=event.move||movesById.get(event.moveId);if(!move)return;
 if(event.type==='objective-hit'){combatPresentation.objectiveEffect(event.point,true);$('#battle-line').textContent='불씨를 껐습니다';return;}
 if(event.type==='guardian-heal'){$('#battle-line').textContent=`세레비가 시간을 되감아 HP ${event.amount} 회복`;return;}
 if(event.type==='guardian-cast'||event.type==='windup'){
  combatPresentation.attack(a,t,event.basic?{...move,basic:true}:move,{pattern:event.type==='guardian-cast',objective:event.objective});
  const bossWindup=!!b.guardian&&a===b.enemy;
  if(!bossWindup||state.settings.bossHints===true){
   const line=`${a.species.name} · ${move.name} 준비!`;
   $('#battle-line').textContent=line;lastBossWindup=bossWindup?line:'';
  }
 }
 else{combatPresentation.impact(a,t,move,{damage:event.damage,effectiveness:event.effectiveness,critical:event.critical});$('#battle-line').textContent=event.type==='immune'?'효과가 없어요.':`${t.species.name} HP −${Math.ceil(event.damage)}${event.effectiveness>1?' · 효과가 굉장해요!':event.effectiveness<1?' · 효과가 적어요.':''}${event.statusApplied?' · '+niceLocal(event.status):''}`;}
}
function renderNearbyPaths(){
 const exits=[...getTravelPortals(state.region),...getJourneyExits(state.region)];
 $('.region-nav').innerHTML=exits.map(e=>`<button data-path="${e.id}" aria-pressed="false" title="길 안내 켜기">${e.kind==='travel'?'◉':e.interactionOnly?'↳':directionArrow(e.direction)} ${esc(e.destinationName)}</button>`).join('');
 for(const button of document.querySelectorAll('[data-path]'))button.onclick=()=>selectNavigationExit(button.dataset.path);
 updateNavigationHud();
}
function selectNavigationExit(id,{toggle=true}={}){
 const exit=journeyExit(state.region,id);if(!exit||busy||battle||arrivalActive)return false;
 scene.setNavigationTarget?.(toggle&&scene.navigationTarget===id?null:id);updateNavigationHud();
 return true;
}
function updateNavigationHud(){
 if(!scene||!state)return;
 const guide=$('#compass'),bottom='auto';
 if(guide.style.bottom!==bottom)guide.style.bottom=bottom;
 const target=scene.navigationTarget,exit=journeyExit(state.region,target),observing=scene.timeEcho?.active||scene.hoohMemory?.active||scene.lugiaMemory?.active||scene.redMemory?.active||scene.dragonMemory?.active;
 const hidden=!exit||inInterior()||arrivalActive||!!battle||observing;$('#navigation-card').hidden=Boolean(hidden);
 for(const button of document.querySelectorAll('[data-path]')){button.setAttribute('aria-pressed',String(button.dataset.path===target));button.disabled=busy||!!battle||arrivalActive||Boolean(observing);}
 if(hidden)return;
 const hint=navigationHint(exit,scene.playerPosition);$('#navigation-name').textContent=exit.destinationName;$('#navigation-detail').textContent=`${hint.bearing} · ${hint.distance}m · ${hint.mode}`;$('#navigation-bearing').style.transform=`rotate(${navigationCompassAngle(scene.orbit)}rad)`;
}
function showWorldMap(){
 if(recoveryError||recoveryTask)return;
 if(arrivalActive||busy)return;
 drawer('성도 · 여덟 권역 연결도',worldMapMarkup(state.region));
 const show=destination=>{$('#map-destination').value=destination;$('#map-atlas').innerHTML=worldMapDiagram(state.region,destination);$('#map-directions').innerHTML=worldDirections(state.region,destination);};
 $('#map-destination').onchange=event=>show(event.target.value);
 $('#map-atlas').onclick=event=>{const link=event.target.closest('[data-map-region]');if(link){event.preventDefault();show(link.dataset.mapRegion);}};
 $('#map-directions').onclick=event=>{const button=event.target.closest('[data-follow-exit]');if(button){const id=button.dataset.followExit;closeDrawer();selectNavigationExit(id,{toggle:false});}};
}
async function changeRegion(id,{position}={}){
 const mountain=blackthornDestination(id,position),lake=mahoganyDestination(mountain.region,mountain.position),sea=olivineDestination(lake.region,lake.position),maple=ecruteakDestination(sea.region,sea.position),park=goldenrodDestination(maple.region,maple.position),forest=azaleaDestination(park.region,park.position),violet=violetDestination(forest.region,forest.position),destination=coastalDestination(violet.region,violet.position);id=destination.region;position=destination.position;
 if(!Object.hasOwn(REGIONS,id)||busy||arrivalActive)return false;
 if(battle){toast('현재 만남에서 물러난 뒤 이동해 주세요.');return false;}
 if(!position){const entry=getJourneyExits(id)[0];position=id==='wakaba'?[53,31]:id==='violet'?[61,43]:id==='ruins_alph'?[0,24]:id==='ilex'?[61,-35]:id==='goldenrod'?[-49,51]:id==='ecruteak'?[-30,51]:id==='whirl'?[57,51]:id==='mahogany'?[-47,44]:id==='ice_path'?[0,24]:id==='blackthorn'?[-37,28]:id==='dragon_den'?[0,27]:entry?[entry.x+(entry.direction==='west'?3.5:entry.direction==='east'?-3.5:0),entry.z+(entry.direction==='north'?3.5:entry.direction==='south'?-3.5:0)]:[0,id==='dawn'?17:14];}
 scene.cancelTimeEcho?.();
 scene.cancelHoohMemory?.();
 scene.cancelLugiaMemory?.();
 scene.cancelRedMemory?.();
 scene.cancelDragonMemory?.();
 scene.setNavigationTarget?.(null);
 clearFieldInput();busy=true;routeCooldown=1.2;const token=++loadToken,previousRegion=state.region,previousPosition=expeditionPosition();
 try{
  scene.setRegion(id);scene.setPlayerPosition(...position);
  await scene.setPartner(partner().id,{kanto:partner().id<=151,shiny:partner().shiny});
  if(token!==loadToken)return false;
  state.region=id;state.position=[scene.playerPosition.x,scene.playerPosition.z];state.research[id]??={caught:[],sites:[]};
  refreshObjective();cinematic('JOHTO EXPEDITION',REGIONS[id].name,REGIONS[id].description,1400);return true;
 }catch(error){
  state.region=previousRegion;scene.setRegion(previousRegion);scene.setPlayerPosition(...previousPosition);
  try{await scene.setPartner(partner().id,{kanto:partner().id<=151,shiny:partner().shiny});}catch{}
  refreshObjective();toast('지역을 불러오지 못했어요: '+error.message);console.error(error);return false;
 }finally{clearFieldInput();busy=false;updateHud();}
}
function openTownServices(service=null){
 if(inInterior()||encounters.captureEntry||busy)return;
 const nearby=service||fieldInteraction();
 if(!nearby||nearby.kind!=='service'){toast('포켓몬센터나 쉼터의 입구 가까이 다가가 주세요.');return;}
 drawer(nearby.title||'성도 쉼터','<p>관동과 같은 기준으로 동료를 회복하고 탐험을 준비합니다.</p><div class="service-actions"><button id="town-rest">동료 회복 · 6시간 휴식</button><button id="town-shop">상점</button><button id="town-supplies">식량과 식수</button><button id="town-save">이곳에 탐험 기록 남기기</button><button id="town-map">다음 길 살펴보기</button></div>');
 $('#town-rest').onclick=()=>{restExpedition({position:nearby.point||[nearby.x,nearby.z]});closeDrawer();refreshObjective();};$('#town-shop').onclick=()=>companionPanels.shop();$('#town-supplies').onclick=()=>companionPanels.supplies();$('#town-map').onclick=showWorldMap;$('#town-save').onclick=()=>saveCheckpoint(nearby.id);
}

function openPortServices(){openTownServices();}

async function investigate(){
 if(busy||encounters.captureEntry||arrivalActive||$('#drawer').open)return;
 if(scene.legendRealm?.revealing){scene.legendSpaces.finishReveal();clearFieldInput();clearTimeout(cinematicTimer);$('#cinematic').hidden=true;delete document.body.dataset.cinematic;updateHud();return;}
  if(scene.timeEcho?.active){scene.cancelTimeEcho();clearFieldInput();updateHud();return;}
 if(scene.hoohMemory?.active){scene.cancelHoohMemory();clearFieldInput();updateHud();return;}
 if(scene.lugiaMemory?.active){scene.cancelLugiaMemory();clearFieldInput();updateHud();return;}
 if(scene.redMemory?.active){scene.cancelRedMemory();clearFieldInput();updateHud();return;}
 if(scene.dragonMemory?.active){scene.cancelDragonMemory();clearFieldInput();updateHud();return;}
 const field=fieldInteraction();
  if(field&&['legend-gate','legend-exit','legend-lore','legend-encounter'].includes(field.kind)){await legendActions.use(field);return;}
  if(scene.legendRealm)return;
 if(battle&&!['wild','sudowoodo','togepi-gift','service','apple-tree','water-source','food','inscription'].includes(field?.kind))return;
 if(field&&['tower','tower-exit','stairs-up','stairs-down','trace','hooh-memory'].includes(field.kind)){await useTowerAction(field);return;}
 if(field&&['cave','cave-exit','cave-deeper','cave-return','cave-inscription','lugia-memory'].includes(field.kind)){await useCaveAction(field);return;}
 if(inTower()){toast('문과 계단, 깃털 표식 가까이에서 살펴보세요.');return;}
 if(field?.kind==='travel'){const from=state.region,moved=await changeRegion(field.destinationRegion,{position:[...field.arrivalPosition]});firstSteps=recordFirstStep(firstSteps,{type:'portal-travel',region:from,destination:field.destinationRegion,succeeded:moved});if(moved)refreshObjective();return;}
 if(field?.kind==='route'){if(scene.canUseFieldRoute?.(field)===false){toast('꼬지모가 길을 막고 있어요.');return;}await changeRegion(field.destinationRegion,{position:[...field.arrivalPosition]});return;}
 if(field?.kind==='inscription'){drawer(field.title,`<p>${esc(field.body||'오래된 문양 사이로 작은 기척이 머뭅니다.')}</p><p class="notice">${state.region==='dragon_den'?'용의굴의 흔적을 살펴봤어요.':'유적의 흔적을 살펴봤어요.'}</p><button id="inscription-close">탐험 계속하기</button>`);$('#inscription-close').onclick=closeDrawer;return;}
 if(field?.kind==='time-echo'){await startForestEcho();return;}
 if(field?.kind==='red-memory'){await startLakeMemory();return;}
 if(field?.kind==='dragon-memory'){await startMountainMemory();return;}
 if(field?.kind==='rare-investigation'){await inspectRareInvestigation(field);return;}
 if(field&&['apple-tree','water-source','food'].includes(field.kind)){useFieldSupply(field);return;}
 if(field?.kind==='togepi-gift'){
  const result=receiveTogepi(state,{shiny:scene.togepiShiny,species:byId.get(175)});
  if(!result.ok){toast(result.reason);return;}
  supportedExpeditionMoves(result.pokemon,byId.get(175),movesById);
  refreshObjective();
  busy=true;
  try{
   const saved=persistDevelopment();
   await rememberAcquisitions();
   playCue('capture');
   cinematic('도라지 마을길','토게피가 동료가 됐어요!',state.party.includes(result.pokemon.uid)?'손을 내밀자 토게피가 웃으며 곁에 섰어요. 이제 함께 여행해요.':'손을 내밀자 토게피가 웃으며 다가왔어요. 파티가 가득 차서 동료 목록에서 기다리고 있어요.');
   if(!saved)toast('동료 기록을 보관했어요. 탐험 저장을 다시 확인해 주세요.');
  }catch(error){toast(error.message);}finally{busy=false;}
  return;
 }
 if(field?.kind==='sudowoodo'){await beginBattle(185,null,SUDOWOODO_KEY);return;}
 if(field?.kind==='wild'){await beginBattle(field.speciesId,null,field.key);return;}
 if(field?.kind==='service'&&(REGIONS[state.region].type==='town'||['wakaba','violet','ilex','goldenrod','ecruteak','whirl','mahogany','blackthorn'].includes(state.region))){openTownServices(field);return;}
 const nearby=field?.kind==='service'?field:null;
 if(state.region==='dawn'){
  if(!nearby||scene.distanceTo(nearby)>nearby.radius){toast('항구의 표식 가까이 다가가 주세요.');return;}
  if(nearby.id==='guide'){drawer('항구 안내인','<p>어서 와요. 북쪽 숲길의 푸른 포털을 이용하면 연두마을과 연구소로 이어집니다. 포털 가까이에서 E 또는 마을 이동을 눌러 주세요.</p><p>왼쪽 쉬어 가는 집에서는 친구들과 쉬고 볼을 보충할 수 있어요. 쉬는 건 선택이니, 곧바로 연두마을로 가도 좋습니다.</p><button id="arrival-guide-close">항구 더 둘러보기</button>');firstSteps=recordFirstStep(firstSteps,{type:'guide-talk',region:state.region});refreshObjective();$('#arrival-guide-close').onclick=closeDrawer;return;}
  drawer('쉬어 가는 집','<p>따뜻한 차와 작은 탐험 기록대가 놓인 항구 쉼터입니다.</p><div class="menu-grid"><button id="dawn-rest">동료 회복 · 6시간 휴식</button><button id="dawn-shop">상점</button><button id="dawn-supplies">식량과 식수</button><button id="dawn-save">이곳에 탐험 기록 남기기</button><button id="dawn-record">탐험 기록 내보내기</button></div>');
  $('#dawn-rest').onclick=()=>{restExpedition({position:nearby.point||[nearby.x,nearby.z]});firstSteps=recordFirstStep(firstSteps,{type:'harbor-rest',region:state.region});closeDrawer();refreshObjective();};$('#dawn-shop').onclick=()=>companionPanels.shop();$('#dawn-supplies').onclick=()=>companionPanels.supplies();$('#dawn-record').onclick=exportDevelopment;$('#dawn-save').onclick=()=>saveCheckpoint('rest');return;
 }
 const objective=currentObjective(field?.kind==='mission'?field.actionId:undefined);
 if(inCave()&&!objectiveHere(objective)){toast(objective?.eventId==='lugia'&&objective.phase!=='captured'?caveObjectiveHint(objective):'동굴의 종과 돌계단을 살펴보세요. 전설의 기록은 수첩에서 추적할 수 있어요.');return;}
 if(!objective||objective.phase==='captured'){
  if(REGIONS[state.region].type==='town'&&state.region!=='ecruteak'){openTownServices();}
  else{const key=Object.keys(EVENT_INFO).find(k=>EVENT_INFO[k].region===state.region);if(key){eventId=key;refreshObjective();toast('새로운 기록을 추적합니다. 빛나는 표식으로 다가가 주세요.');}else toast('이곳의 야생 기척을 찾아 성도 도감을 채워 보세요.');}return;
 }
 if(objective.region!==state.region){toast(REGIONS[objective.region].name+'에서 기록을 이어갈 수 있어요.');return;}
 if(!objectiveHere(objective)){toast(caveObjectiveHint(objective));return;}
 if(objective.approachOnly){toast(objective.directions||'입구 표식에 다가가세요.');return;}
 if(Math.hypot(scene.playerPosition.x-objective.point[0],scene.playerPosition.z-objective.point[1])>4.5){toast('빛나는 표식 가까이 다가가 주세요.');return;}
 const result=interactEvent(state,eventId,objective.actionId);
 if(!result.ok){toast(result.reason);return;}
 if(result.advanced){
  const changes=awardInvestigationExperience(state,byId,result.objective.phase==='appeared');
  applyGrowthMoves(changes);
  const actor=getFieldActor();
  if(actor){actor.level=actor.pokemon.level;actor.maxHp=maxHP(actor.species,actor.level);actor.hp=actor.pokemon.hp;}
 }
 playCue(objective.cue||eventId);cinematic(EVENT_INFO[eventId].tag,objective.title,result.narrative||objective.body);
  const next=getEventObjective(state,eventId);if(next.phase==='appeared'){const realm=realmForSpecies(next.speciesId);cinematic('A HIDDEN PATH AWAKENS',realm.name,realm.approachText,5000);}
 persistDevelopment();refreshObjective();
}
async function beginBattle(id,legendEvent=null,wildKey=null,{range=3.4,automatic=false}={}){
 if(busy||arrivalActive||recoveryTask||recoveryError||$('#drawer').open||scene.timeEcho?.active||scene.hoohMemory?.active||scene.lugiaMemory?.active||scene.redMemory?.active||scene.dragonMemory?.active||inTower()||state.region==='dawn')return false;
 const s=byId.get(id);let hero=getFieldActor();if(!s||!hero||hero.hp<=0)return false;
  const realm=scene.legendRealm;if(realmForSpecies(id)&&(!realm||realm.speciesId!==id||realm.previewOnly||!realm.ready||!scene.legendSpaces.revealDone))return false;
 const key=wildKey||(legendEvent?'legend-'+legendEvent:fieldControls.target(range)?.key);if(!key)return false;
 if(encounters.entriesMap.has(key)){selectBattle(key);return true;}
 const dedicated=[243,244,245,249,250,251].includes(id);
 if(scene.legendRoom||(dedicated&&encounters.list.length))return false;
 if([130,185].includes(id)&&!encounters.list.length){try{await syncRedGyaradosRecord();hero=getFieldActor();}catch(error){toast(error.message);return false;}}
 if(inCave()&&(id!==249||legendEvent!=='lugia'||scene.caveSpace!=='sanctum'||!objectiveHere(currentObjective())))return false;
 if(legendEvent==='lugia'&&(state.region!=='whirl'||scene.caveSpace!=='sanctum'))return false;
 if(id===130&&(legendEvent||key!==RED_GYARADOS_KEY||state.region!=='mahogany'||!redGyaradosAvailable(state)))return false;
 if(id===185&&(legendEvent||key!==SUDOWOODO_KEY||state.region!=='goldenrod'||!sudowoodoAvailable(state)))return false;
 if((s.isLegendary||s.isMythical)&&!canEncounterLegend(state,id)){if(!automatic)toast('이 포켓몬에게 이어지는 기록을 먼저 찾아 주세요.');return false;}
  const treeRewardClaimed=id===185&&sudowoodoBattleRewardClaimed(state);
  const special=!!realm||!!legendEvent||id===130||id===185,isBoss=!!realm||!!legendEvent||!!s.isLegendary||!!s.isMythical;let descriptor=null,owner=null,model=null,reserved=false;
 try{
  if(!special){const claim=scene.reserveCombatWildlife(key,{range});if(!claim)return false;({descriptor,owner,model}=claim);reserved=true;}
  else if(!legendEvent&&!realm){descriptor=scene.reserveWildlife(key,{oneOff:id===185});if(!descriptor)return false;owner=id===185?scene.sudowoodoModel:scene.redGyaradosModel;reserved=true;}
  if(id===185){busy=true;state.uniqueEncounters??={};state.uniqueEncounters.sudowoodo??={status:'available'};state.uniqueEncounters.sudowoodo.shiny=descriptor.shiny===true;await persistAcquisitionRecords(state,recordStorage());persistDevelopment();cinematic(treeRewardClaimed?'공원에서 다시 만난 친구':'길을 가로막은 이상한 나무',treeRewardClaimed?'꼬지모가 다시 다가옵니다':'물이 닿자 몸을 움직입니다',treeRewardClaimed?'이미 열린 길은 그대로예요. 이번에는 꼬지모와 동료가 되어 보세요.':'물뿌리개로 물을 뿌리자 꼬지모가 놀라 모습을 드러냈어요.',1900);await new Promise(resolve=>setTimeout(resolve,reducedMotion?450:1300));}
  if(realm){const record=state.legendEncounters?.[id];if(!record)return false;descriptor={shiny:record.shiny,fieldPoint:[...realm.boss],medium:'ground'};}
   if(special){busy=true;const point=id===130?[4,-.5]:descriptor?.fieldPoint||descriptor?.point;model=await scene.showPokemon(id,{legendary:!!legendEvent,shiny:descriptor?.shiny===true,fieldPoint:point,medium:descriptor?.medium});if(!model)throw Error('만날 포켓몬의 모습을 준비하지 못했어요.');}
  const old=owner&&wildRecords.get(owner),level=realm?state.legendEncounters[id].level:old?.level??owner?.roamer?.config.level??encounterLevel(state,{legendary:isBoss,speciesId:id}),b=createBattle(s,hero.pokemon,{partnerSpecies:hero.species,heroActor:hero,enemyActor:old?.actor,cooldownGame:encounters.cooldownGame||undefined,movesById,typeChart,collection:state.collection,legendary:isBoss,guardianRealm:realm,eventId:legendEvent,level,fieldActor:owner?.roamer?owner:null,protectedEscapeCast:a=>protectedEscapeCast(escapeGame,actorProxy(a)),areaTargets:()=>encounters.activeList.map(e=>({battle:e.battle,actor:e.battle.enemy}))});
  b.realmId=realm?.id;
  if(realm && $('#toast').textContent==='새로운 길 · '+realm.name){
   clearTimeout(toastTimer);$('#toast').hidden=true;
  }
   b.investigationId=owner?.roamer?.config.investigationId;b.investigationSerial=owner?.roamer?.config.serial;
  b.wildKey=key;b.encounterId=descriptor?.oneOffEncounterId||descriptor?.uniqueEncounterId;b.shiny=descriptor?.shiny===true;b.medium=descriptor?.medium||'ground';b.partyUids=[...state.party];b.hero.model=scene.partner;b.enemy.model=model;
  const progress=legendEvent&&state.events[legendEvent];b.experienceAwarded=treeRewardClaimed||!!realm&&legendRewardClaimed(state,id)||!!progress&&(progress.battleRewardClaimed===true||progress.phase==='weakened'&&progress.battleRewardClaimed===undefined);
  if((progress?.phase==='weakened'||realm&&state.legendEncounters[id].defeated)&&!old?.actor){b.hp=0;b.enemy.weakened=true;b.phase='weakened';}
  if(realm||[249,250,251].includes(id))b.enemy.groundCombatY=scene.surfaceHeight(model.position.x,model.position.z);
  if(owner)wildRecords.set(owner,{actor:b.enemy,level});
  b.battleKey=key;b.enemy.key=key;encounters.add(key,b,{owner,descriptor,special,legendEvent});encounters.select(key);battle=b;activeWildKey=key;
  if(!combatPresentation.active)combatPresentation.begin(b);else combatPresentation.attachBattle(b);combatPresentation.focusBattle(b);
  if(scene.legendRoom){document.body.dataset.legendRoom=scene.legendRoom.name;$('#legend-room-name').textContent=scene.legendRoom.name;}
  $('#battle').hidden=false;document.body.dataset.battle='true';$('#battle-line').textContent=id===185?'길을 막은 꼬지모가 달려듭니다.':id===130?'붉은 갸라도스가 물 위로 솟아올랐어요.':'Q / Tab · 대상 선택 · 1~4 기술 · Space 회피 · F 밀쳐내기';playCue(legendEvent==='lugia'?'storm':legendEvent==='hooh'?'rainbow':legendEvent==='celebi'?'time':'encounter');return true;
 }catch(error){if(dedicated){scene.legendRoom?.close();delete document.body.dataset.legendRoom;}if(reserved)scene.releaseWildlife(key,{cooldown:0});if(special)scene.hidePokemon();console.error(error);toast('만남을 준비하지 못했어요: '+error.message);return false;}
 finally{busy=false;updateHud();}
}

function updateBattleDistance(){if(!battle||!scene.encounter)return;const p=scene.playerPosition,e=scene.encounter.position;battle.distance=Math.hypot(p.x-e.x,p.z-e.z);}

async function attack(slot=-1){
 if(busy||$('#drawer').open||recoveryTask)return false;let b=battle;const selected=fieldControls.target(30);
 if(selected&&selected.key!==b?.wildKey){const move=slot<0?movesById.get(getFieldActor().species.basicActionId||33):supportedExpeditionMoves(partner(),byId.get(partner().id),movesById)[slot];if(!move)return false;
  if(!await beginBattle(selected.id||selected.descriptor.speciesId,null,selected.key,{range:move.engine.range}))return false;b=battle;}
 if(!b)return false;const result=attackBattle(b,{slot});if(!result.ok){if(result.reason)toast(result.reason);return false;}
 combatPresentation.attack(b.hero,b.enemy,{...result.move,basic:result.basic},{objective:result.objective});$('#battle-line').textContent=`${result.basic?'일반 공격':result.move.name} 준비 중`;updateHud();return true;
}

function dodge(){if(busy||$('#drawer').open||arrivalActive||recoveryTask)return false;const hero=getFieldActor();const ok=battle?guardBattle(battle)&&startBattleDodge(scene,battle):startFieldDodge(scene,hero);if(ok){playCue('dodge');updateHud();}return !!ok;}

function throwBall(){
 if(!battle||busy||encounters.captureEntry||$('#drawer').open)return false;
 const result=throwAtBattle(battle,byId.get(battle.speciesId),state.inventory,Math.random,{ball:selectedBall,deferResolution:true});if(!result.ok){toast(result.reason);return false;}
 combatPresentation.beginCapture(selectedBall,battle);$('#battle-line').textContent='볼을 던졌어요. 흔들림을 지켜보세요.';persistDevelopment();updateHud();return true;
}
async function completeCapture(result,b=battle){
 if(!b||!result?.ok)return false;combatPresentation.endCapture();
 if(b.investigationId&&investigationInfo(state,b.investigationId)?.active?.serial!==b.investigationSerial)return false;
 if(!result.caught){$('#battle-line').textContent='볼에서 빠져나왔어요. 아직 만남은 끝나지 않았습니다.';persistDevelopment();return false;}
 const caught=captureSpecies(state,b.speciesId,{species:byId.get(b.speciesId),level:b.level,shiny:b.shiny,encounterId:b.encounterId});if(!caught.ok){b.phase=b.enemy.weakened?'weakened':'active';b.enemy.captured=false;toast(caught.reason);return false;}
 if(b.investigationId)settleInvestigation(state,b.investigationId,b.investigationSerial);
 supportedExpeditionMoves(caught.pokemon,byId.get(caught.pokemon.id),movesById);const name=b.encounterId==='redGyarados'?'붉은 갸라도스':byId.get(b.speciesId).name;rewardBattleExperience(`${name}가 동료가 됐어요.`,b);
 try{if(b.encounterId==='redGyarados')await persistRedGyarados(state,recordStorage());await persistAcquisitionRecords(state,recordStorage());persistDevelopment();}catch(error){toast('기록 보관을 확인해 주세요: '+error.message);}
 playCue('capture');cinematic('새로운 동료',name,'새로운 동료의 기록을 남겼습니다.');finishBattle({caught:true,key:b.wildKey});refreshObjective();return true;
}

function rememberRedGyarados(){return persistRedGyarados(state,recordStorage()).catch(error=>{console.error(error);toast('붉은 갸라도스 기록을 이 기기에 보관하지 못했어요. 개발 기록 내보내기로 현재 진행을 보관해 주세요.');});}
async function syncRedGyaradosRecord(){
 if(!state||busy)return false;const previous=state;busy=true;
 try{const next=await restoreAcquisitionRecords(await restoreRedGyarados(previous,recordStorage()),recordStorage());if(state!==previous||JSON.stringify(next)===JSON.stringify(previous))return false;
  if(battle){const terminal=battle.encounterId==='redGyarados'&&!redGyaradosAvailable(next)||battle.encounterId==='sudowoodo'&&!sudowoodoAvailable(next);if(!terminal)return false;finishBattle({persist:false});}
  state=next;prepareExpeditionDefaults(state,byId,movesById);refreshObjective();return true;
 }finally{busy=false;}
}
function rememberAcquisitions(){return persistAcquisitionRecords(state,recordStorage()).catch(error=>{console.error(error);toast('특별한 만남 기록을 보관하지 못했어요. '+error.message);throw error;});}
function persistDevelopment(){
 if(!state||scene?.disposed)return false;
 if(voyage)state.voyagePackVersion=voyage.version;
 state.trackedStory=eventId;
 try{if(scene&&!arrivalActive)state.position=expeditionPosition();storeDevelopmentExpedition(state,recordStorage());if($('#save-status'))$('#save-status').textContent='성도 탐험 · 이 기기에 저장됨';return true;}
 catch(error){console.error(error);if($('#save-status'))$('#save-status').textContent='저장 실패 · 탐험 기록을 내보내 주세요';toast(error.message);return false;}
}
function prepareGeography(raw){return prepareBlackthornExpedition(prepareMahoganyExpedition(prepareOlivineExpedition(prepareEcruteakExpedition(prepareGoldenrodExpedition(prepareAzaleaExpedition(prepareVioletExpedition(prepareCoastalExpedition(upgradeExpedition(raw)))))))));}

function restExpedition({position,rescue=false}={}){if(busy)return false;if(!rescue){const reason=returnBlock({...escapeGame,player:actorProxy(getFieldActor()),tasks:encounters.list.flatMap(e=>e.battle.pending),projectiles:encounters.list.flatMap(e=>e.battle.projectiles),wild:encounters.activeList.map(e=>actorProxy(e.battle.enemy))});if(reason){toast(reason);return false;}}state.position=expeditionPosition();const point=position||fieldInteraction()?.point;if(!rescue&&!point){toast('쉼터 입구에서 회복해 주세요.');return false;}const healed=healExpedition(state,byId,{position:point||state.position,rescue,actor:getFieldActor(),persist:persistDevelopment,notify:(...m)=>toast(m.filter(x=>typeof x==='string').join(' · '))});if(healed){setWorldTime(state.worldTime>=6&&state.worldTime<19?'day':'night');scene.syncSudowoodo();refreshObjective();updateHud();}return healed;}

function applyGrowthMoves(changes){
 for(const c of changes){const p=state.collection.find(p=>p.uid===c.uid);if(p&&c.levels){const display=structuredClone(p);supportedExpeditionMoves(display,byId.get(p.id),movesById);unlockMoveChoices(display,byId.get(p.id),movesById);for(const key of ['knownMoveIds','pendingMoveIds']){p[key]??=[];for(const id of display[key])if(!p[key].includes(id))p[key].push(id);}}}
}
function rewardBattleExperience(message='',b=battle){
  if(!b||b.experienceAwarded||b.realmId&&legendRewardClaimed(state,b.speciesId))return null;const target=byId.get(b.speciesId),reward=awardExpeditionExperience(state,byId,{level:b.level,baseExperience:target.baseExperience??60,legendary:b.legendary,partyUids:b.partyUids});b.experienceAwarded=true;if(b.realmId)claimLegendReward(state,b.speciesId);if(b.eventId)state.events[b.eventId].battleRewardClaimed=true;
 state.coins+=b.legendary?600:80;state.flags??={};state.flags.battles=(state.flags.battles||0)+1;
 applyGrowthMoves(reward.changes);
 b.hero.level=partner().level;b.hero.maxHp=maxHP(byId.get(partner().id),partner().level);b.hero.hp=partner().hp;
 const gains=reward.changes.map(p=>p.before===JOHTO_LEVEL_CAP?`${byId.get(p.speciesId)?.name} Lv.${JOHTO_LEVEL_CAP} MAX`:`${byId.get(p.speciesId)?.name} +${p.experience} EXP${p.levels?` (Lv.${p.before} → ${p.level})`:''}`);if(message||gains.length)toast([message,...gains].filter(Boolean).join(' · '));persistDevelopment();return reward;
}

function finishBattle({caught=false,fainted=false,persist=true,key=battle?.wildKey,all=false}={}){
 const entry=encounters.entriesMap.get(key);
 if(!all&&entry&&(fainted||battleHasPendingEffects(entry.battle))){if(!caught&&!fainted)entry.battle.phase='retreated';entry.resolved=true;entry.caught=caught;entry.fainted=fainted;entry.cleanupRemaining=fainted?1.3:0;encounters.ensureSelection();}
 const entries=all?encounters.clear():entry&&!entry.resolved?[encounters.remove(key)]:[];
 for(const e of entries)releaseEncounterVisual(e,{caught,fainted});
 battle=encounters.selected;activeWildKey=battle?.wildKey||null;if(battle)combatPresentation.focusBattle(battle);else{if(!encounters.list.length)combatPresentation.clear();$('#battle').hidden=true;delete document.body.dataset.battle;}
 if(!encounters.list.length)encounters.clear();if(persist)persistDevelopment();updateHud();
}
function releaseEncounterVisual(entry,{caught=entry.caught||false,fainted=entry.fainted||false}={}){
 if(entry.visualReleased)return;entry.visualReleased=true;const b=entry.battle;combatPresentation.removeActor?.(b.enemy);if(b.capture){b.enemy.capturing=false;b.capture=null;combatPresentation.endCapture();}
 if(scene.legendRoom?.id===b.speciesId){scene.legendRoom.close();delete document.body.dataset.legendRoom;fieldControls.clear();retreatClock=2.5;}
 if(entry.owner){scene.releaseWildlife(entry.key,{resolved:caught||fainted,cooldown:caught||fainted?35:0});if(!caught&&!fainted&&entry.owner.model)b.enemy.model=entry.owner.model;}
 if(entry.special&&scene.encounter===b.enemy.model)scene.hidePokemon();
}
function cleanupEncounters(dt){
 for(const entry of [...encounters.list])if(entry.resolved){entry.cleanupRemaining=Math.max(0,(entry.cleanupRemaining||0)-dt);if(entry.cleanupRemaining===0){releaseEncounterVisual(entry);if(!battleHasPendingEffects(entry.battle))encounters.remove(entry.key);}}
 battle=encounters.selected;if(!encounters.list.length){encounters.clear();combatPresentation.clear();$('#battle').hidden=true;delete document.body.dataset.battle;}else if(battle)combatPresentation.focusBattle(battle);
}
function checkBattleOutcome(entry,outcome){
 if(!entry||entry.resolving||entry.resolved)return;const b=entry.battle;
 if(outcome?.captureResult){entry.resolving=true;completeCapture(outcome.captureResult,b).finally(()=>entry.resolving=false);return;}
 const result={...outcome,weakened:b.enemy.weakened&&!entry.weakHandled,fainted:b.phase==='fainted',defeated:getFieldActor().hp<=0};
 if(result.weakened||result.fainted||result.defeated)resolveBattleOutcome(result,entry).catch(error=>{entry.resolving=false;toast(error.message);});
}
async function resolveBattleOutcome(outcome,entry=encounters.selectedEntry){
 if(!entry||entry.resolving)return;const current=entry.battle;
 if(outcome.weakened){entry.weakHandled=true;if(current.realmId)recordRealmDefeat(state,current.speciesId);if(current.eventId&&state.events[current.eventId].phase!=='weakened'){const result=recordLegendVictory(state,current.eventId);if(result.ok)state.events[current.eventId].battleRewardClaimed=false;}persistDevelopment();refreshObjective();}
  if(outcome.fainted){entry.resolving=true;try{if(current.realmId)recordRealmDefeat(state,current.speciesId);if(current.encounterId==='redGyarados'){recordRedGyaradosDefeat(state);await persistRedGyarados(state,recordStorage());}if(current.encounterId==='sudowoodo'){recordSudowoodoDefeat(state);await persistAcquisitionRecords(state,recordStorage());}if(current.investigationId)settleInvestigation(state,current.investigationId,current.investigationSerial);const earned=rewardBattleExperience(current.encounterId==='redGyarados'?'한 번뿐인 만남이 끝났어요.':current.encounterId?'특별한 만남이 끝났어요.':'야생 포켓몬을 쓰러뜨렸어요.',current);
   if(earned&&!scene.legendRealm&&!scene.legendRoom)maybeDropExpeditionFood(state,current.enemy.model.position,{boss:current.legendary,walkable:(x,z)=>scene.isFieldPositionAllowed(x,z)});finishBattle({fainted:true,key:entry.key});refreshObjective();}
  catch(error){persistDevelopment();toast(error.message);}finally{entry.resolving=false;}}
 if(outcome.defeated&&!faintRemaining&&!recoveryTask){cancelEscapeAction(escapeGame);finishBattle({all:true});faintRemaining=RUNTIME_DEFAULTS.faintDelay;toast('동료가 쓰러졌어요. 남은 파티를 확인합니다.');}
}
function saveCheckpoint(stationId){
 const result=saveExpeditionCheckpoint(state,byId,{stationId,position:expeditionPosition(),actor:actorProxy(getFieldActor()),battle,busy,persist:persistDevelopment,storage:recordStorage()});if(result.ok){checkpointRecord=result.record;toast('탐험 기록을 남겼어요. '+checkpointSummary(checkpointRecord));}else toast(result.reason);return result.ok;
}
async function recoverFainted(){
 if(recoveryTask)return false;
 recoveryTask=(async()=>{const uid=healthyPartyUid(state);if(uid){const changed=await companionPanels.choosePartner(uid);if(!changed)throw Error('살아 있는 동료를 불러오지 못했어요.');getFieldActor().invincible=2;toast('남은 동료가 모험을 이어갑니다.');}
  else{await changeRegion('wakaba',{position:[-56,7.3]});restExpedition({rescue:true});toast('모든 동료가 쓰러져 쉼터에서 구조받았어요.');}})();
 try{await recoveryTask;return true;}catch(error){recoveryError=error;toast(error.message);return false;}finally{recoveryTask=null;}
}
function showCheckpointRecoveryError(error){
 recoveryError=error;
 drawer('복귀 기록 보관 대기',`<p>${error.checkpointSavePending?'안전한 복귀 상태를 화면에 유지하고 있어요. 저장 공간을 확인한 뒤 같은 상태를 다시 저장해 주세요.':'이전 탐험 기록을 유지하고 있어요. 같은 기록으로 복귀를 다시 시도할 수 있습니다.'}</p><p>${esc(error.message)}</p><div class="service-actions"><button id="retry-survival-recovery">${error.checkpointSavePending?'복귀 상태 다시 저장':'같은 기록으로 복귀 다시 시도'}</button><button id="export-survival-recovery">현재 기록 파일로 보관</button></div>`);
 $('#drawer-close').disabled=true;$('#drawer').oncancel=event=>{if(recoveryError)event.preventDefault();};
 $('#retry-survival-recovery').onclick=()=>restoreSurvivalCheckpoint({retry:true});$('#export-survival-recovery').onclick=exportDevelopment;
 toast(error.message);
}
async function retrySurvivalCheckpointSave(){
 if(recoveryTask)return false;
 recoveryTask=Promise.resolve().then(()=>{applySettings();refreshObjective();if(persistDevelopment()!==true)throw Error('안전한 복귀 상태를 이어하기 기록에 보관하지 못했어요. 현재 상태는 유지하며 다시 저장할 수 있습니다.');recoveryError=null;$('#drawer-close').disabled=false;closeDrawer();toast('복귀 상태를 이어하기 기록에 보관했어요.');});
 try{await recoveryTask;return true;}catch(error){error.checkpointSavePending=true;showCheckpointRecoveryError(error);return false;}finally{recoveryTask=null;}
}
async function restoreSurvivalCheckpoint({retry=false}={}){
 if(recoveryTask||recoveryError&&!retry)return false;
 if(recoveryError?.checkpointSavePending)return retrySurvivalCheckpointSave();
 recoveryError=null;$('#drawer-close').disabled=false;
 const previous=state;let applied=false;cancelEscapeAction(escapeGame);finishBattle({all:true,persist:false});clearFieldInput();closeDrawer();
 recoveryTask=(async()=>{let next=prepareExpeditionCheckpointRestore(previous,checkpointRecord,byId,recordStorage());next=await restoreAcquisitionRecords(await restoreRedGyarados(prepareGeography(next),recordStorage()),recordStorage());prepareExpeditionDefaults(next,byId,movesById);
  scene.setStoryProgress(next);scene.setRegion(next.region);scene.setPlayerPosition(...next.position);const lead=next.collection.find(p=>p.uid===next.party[0]);await scene.setPartner(lead.id,{kanto:lead.id<=151,shiny:lead.shiny});state=next;applied=true;fieldActor=null;eventId=restoredStory(next);movePrompts.reset();getFieldActor().invincible=3;applySettings();refreshObjective();if(persistDevelopment()!==true)throw Error('안전한 복귀 상태를 이어하기 기록에 보관하지 못했어요. 현재 상태는 유지하며 다시 저장할 수 있습니다.');toast('마지막 탐험 기록으로 복귀했어요. 복귀 직전 기록도 별도 사본으로 보관했습니다.');})();
 try{await recoveryTask;return true;}catch(error){if(!applied)state=previous;error.checkpointSavePending=applied;showCheckpointRecoveryError(error);return false;}finally{recoveryTask=null;}
}
function useFieldSupply(field){
 const options={byId,movesById,persist:persistDevelopment,notify:toast,position:scene.playerPosition,actor:getFieldActor()};
 if(field.kind==='water-source'){drawer('발견한 식수원','<p>이곳에서 물을 마시거나 물통을 채울 수 있어요.</p><div class="service-actions"><button id="source-drink">물 마시기</button><button id="source-fill">물통 채우기</button></div>');$('#source-drink').onclick=()=>{const r=interactFieldSupply(state,field,{...options,action:'drink'});if(r.ok)toast('물을 마셨어요.');syncFieldSupplies();updateHud();};$('#source-fill').onclick=()=>{const r=interactFieldSupply(state,field,{...options,action:'fill'});if(r.ok)toast('물통을 채웠어요.');syncFieldSupplies();updateHud();};return;}
 const result=interactFieldSupply(state,field,options);if(result.ok)toast(field.kind==='food'?'떨어진 열매를 먹었어요.':result.result.success?'사과 1개를 가방에 넣었어요.':'이번에는 사과를 찾지 못했어요.');syncFieldSupplies();updateHud();
}
async function inspectRareInvestigation(field){
 if(busy||battle||inInterior()||getFieldActor().hp<=0)return false;
 busy=true;
 try{
  const result=attemptInvestigation(state,field.id,{position:scene.playerPosition,persist:persistDevelopment,hasCapacity:scene.wildlife.length+scene.wildlifeLoads.size+scene.beastLoads.size<12});
  if(!result.ok){toast(result.reason);return false;}
  if(!result.found){toast(field.emptyText||'바람이 지나간 자리만 남아 있어요. 잠시 뒤 다시 살펴보세요.');return true;}
  await scene.loadWildlife(scene.epoch);
  const actor=scene.wildlife.find(a=>a.roamer.config.investigationId===field.id);
  toast(actor?byId.get(field.speciesId).name+'가 조심스럽게 모습을 드러냈어요. 가까이 다가가 보세요.':'곁에 작은 기척이 남아 있어요. 잠시 뒤 같은 장소를 다시 살펴보세요.');
  return !!actor;
 }catch(error){toast('조사에서 만난 기록을 유지했어요. '+error.message);return false;}
 finally{busy=false;updateHud();}
}
function applySettings(){
 reducedMotion=state.settings.motion===false||motionPreference.matches;scene.motionPreference=motionPreference;scene.setReducedMotion(reducedMotion);scene.setCameraSettings(state.settings);scene.setQuality(state.settings.quality||'auto');sharedAudio.setVolume(state.settings.volume??.4);sound.setVolume(state.settings.volume??.4);
}
function settingsMenu(){
 drawer('게임 설정',`<div class="settings-row"><label for="sound-level">음악과 효과음</label><input id="sound-level" type="range" min="0" max="1" step=".05" value="${state.settings.volume}"></div><div class="settings-row"><label for="render-quality">화면 품질</label><select id="render-quality"><option value="auto">자동</option><option value="high">높음</option><option value="low">성능 우선</option></select></div><div class="settings-row"><label for="camera-level">카메라 감도</label><input id="camera-level" type="range" min=".3" max="2" step=".1" value="${state.settings.camera}"></div><div class="settings-row"><label for="effects-motion">카메라 충격 연출</label><input id="effects-motion" type="checkbox"${state.settings.motion?' checked':''}></div><div class="settings-row"><label for="boss-hints">보스 패턴 힌트</label><input id="boss-hints" type="checkbox"${state.settings.bossHints===true?' checked':''}></div>`);
 $('#boss-hints').onchange=event=>{
  state.settings.bossHints=event.currentTarget.checked;
  if(!state.settings.bossHints&&lastBossWindup&&$('#battle-line').textContent===lastBossWindup)$('#battle-line').textContent='';
  lastBossWindup='';
  updateGuardianHint(battle?.phase==='active'&&!battle.capture?battle.guardian:null);
  updateHud();persistDevelopment();
 };
 $('#render-quality').value=state.settings.quality;const update=()=>{state.settings.volume=Number($('#sound-level').value);state.settings.camera=Number($('#camera-level').value);state.settings.quality=$('#render-quality').value;state.settings.motion=$('#effects-motion').checked;applySettings();persistDevelopment();};for(const id of ['sound-level','render-quality','camera-level','effects-motion'])$('#'+id).oninput=update;
}
async function returnToCamp(){
  if(scene.legendRealm)return legendActions.leave();
 const reason=returnBlock({...escapeGame,player:actorProxy(getFieldActor()),tasks:encounters.list.flatMap(e=>e.battle.pending),projectiles:encounters.list.flatMap(e=>e.battle.projectiles),wild:encounters.activeList.map(e=>actorProxy(e.battle.enemy))});if(reason){toast(reason);return false;}
 const stations=CHECKPOINT_STATIONS.filter(s=>s.region===state.region).sort((a,b)=>Math.hypot(scene.playerPosition.x-a.point[0],scene.playerPosition.z-a.point[1])-Math.hypot(scene.playerPosition.x-b.point[0],scene.playerPosition.z-b.point[1]));if(!stations.length){toast('이곳은 쉼터가 없는 내부 공간입니다. 입구로 돌아가 주세요.');return false;}closeDrawer();return changeRegion(state.region,{position:[...stations[0].point]});
}

async function startForestEcho(){
 if(busy||battle||arrivalActive)return false;
 if(state.region!=='ilex'||Math.hypot(scene.playerPosition.x+50,scene.playerPosition.z+30)>4){toast('깊은 숲의 세레비 사당 앞에서 잔상을 살펴보세요.');return false;}
 closeDrawer();clearFieldInput();clearTimeout(cinematicTimer);$('#cinematic').hidden=true;delete document.body.dataset.cinematic;
 busy=true;
 try{const started=await scene.startTimeEcho();if(!started)toast('사당의 잔상을 준비하지 못했어요. 잠시 뒤 다시 살펴보세요.');return started;}
 catch(error){scene.cancelTimeEcho();toast('잔상을 불러오지 못했어요: '+error.message);return false;}
 finally{clearFieldInput();busy=false;updateHud();}
}
async function useTowerAction(field){
 if(busy||battle||arrivalActive||state.region!=='ecruteak')return false;
 if(field.kind==='hooh-memory')return startTowerMemory();
 clearFieldInput();
 const result=field.kind==='tower'?scene.enterTower(field.towerId):scene.useTowerPoint(field.id);
 if(!result?.ok){toast('탑의 문이나 계단 표식 가까이 다가가 주세요.');return false;}
 routeCooldown=1.2;state.position=expeditionPosition();refreshObjective();
 if(result.kind==='trace'){drawer(result.title||'불탄탑 · 아래층의 세 기척',`<p>${esc(result.body)}</p><p class="notice">재에 남은 기억을 살펴봅니다. 전설의 기록은 야외의 빛나는 표식에서 이어집니다.</p><button id="tower-trace-close">탑 더 둘러보기</button>`);$('#tower-trace-close').onclick=closeDrawer;}
 return true;
}
function leaveTower(){
 if(busy||battle||arrivalActive||!inTower())return false;
 clearFieldInput();scene.cancelHoohMemory?.();const result=scene.leaveTower();
 if(!result?.ok)return false;
 state.position=expeditionPosition();routeCooldown=1.2;refreshObjective();return true;
}
async function startTowerMemory(){
 if(busy||battle||arrivalActive||scene.towerSpace!=='bell-upper')return false;
 closeDrawer();clearFieldInput();clearTimeout(cinematicTimer);$('#cinematic').hidden=true;delete document.body.dataset.cinematic;scene.movementLocked=false;busy=true;
 try{const started=await scene.startHoohMemory();if(!started)toast('상층의 깃털 표식 가까이 다가가 주세요.');return started;}
 catch(error){scene.cancelHoohMemory();toast('깃털의 여운을 불러오지 못했어요: '+error.message);return false;}
 finally{clearFieldInput();busy=false;updateHud();}
}
async function useCaveAction(field){
 if(busy||battle||arrivalActive||state.region!=='whirl')return false;
 if(field.kind==='lugia-memory')return startSeaMemory();
 clearFieldInput();const result=field.kind==='cave'?scene.enterWhirlCave():scene.useCavePoint(field.id);
 if(!result?.ok){toast('동굴 입구나 돌계단 표식 가까이 다가가 주세요.');return false;}
 routeCooldown=1.2;state.position=expeditionPosition();refreshObjective();
 if(result.kind==='cave-inscription'){drawer(result.title||'물길에 남은 기록',`<p>${esc(result.body)}</p><button id="cave-inscription-close">동굴 더 둘러보기</button>`);$('#cave-inscription-close').onclick=closeDrawer;}
 return true;
}
function leaveCave(){
 if(busy||battle||arrivalActive||!inCave())return false;
 clearFieldInput();scene.cancelLugiaMemory?.();const result=scene.leaveWhirlCave();if(!result?.ok)return false;
 state.position=expeditionPosition();routeCooldown=1.2;refreshObjective();return true;
}
async function startSeaMemory(){
 if(busy||battle||arrivalActive||state.region!=='whirl'||scene.caveSpace!=='sanctum')return false;
 closeDrawer();clearFieldInput();clearTimeout(cinematicTimer);$('#cinematic').hidden=true;delete document.body.dataset.cinematic;scene.movementLocked=false;busy=true;
 try{const started=await scene.startLugiaMemory();if(!started)toast('성역의 은빛 물결 표식 가까이 다가가 주세요.');return started;}
 catch(error){scene.cancelLugiaMemory();toast('은빛 물결을 불러오지 못했어요: '+error.message);return false;}
 finally{clearFieldInput();busy=false;updateHud();}
}
async function startLakeMemory(){
 if(busy||battle||arrivalActive||state.region!=='mahogany')return false;
 closeDrawer();
 if(!redGyaradosAvailable(state)){toast('붉은 갸라도스와의 만남은 끝났어요. 이 호수에는 다시 나타나지 않습니다.');return false;}
 return beginBattle(130,null,RED_GYARADOS_KEY);
}
async function startMountainMemory(){
 if(busy||battle||arrivalActive||!['blackthorn','dragon_den'].includes(state.region))return false;
 closeDrawer();clearFieldInput();clearTimeout(cinematicTimer);$('#cinematic').hidden=true;delete document.body.dataset.cinematic;scene.movementLocked=false;busy=true;
 try{const started=await scene.startDragonMemory();if(!started)toast('용의 물거울 앞 푸른 숨결 표식 가까이 다가가 주세요.');return started;}
 catch(error){scene.cancelDragonMemory();toast('푸른 숨결을 불러오지 못했어요: '+error.message);return false;}
 finally{clearFieldInput();busy=false;updateHud();}
}
function wildEncounter(){
 if(busy||battle||arrivalActive||scene.timeEcho?.active||scene.hoohMemory?.active||scene.lugiaMemory?.active||scene.redMemory?.active||scene.dragonMemory?.active||inInterior()||$('#drawer').open)return;
 const nearest=scene.nearestWildlife();
 if(!nearest){toast('풀숲이나 물가에서 배회하는 포켓몬 가까이 다가가 주세요.');return;}
 return beginBattle(nearest.speciesId,null,nearest.key);
}
function storyMenu(){

 drawer('전설의 기록과 숨은 길',`<p>조사한 흔적은 여섯 개의 숨은 공간으로 이어집니다. 전설은 그 공간 안에서만 마주할 수 있어요.</p><button id="clear-story">추적을 멈추고 자유 탐험</button>${Object.entries(EVENT_INFO).map(([id,e])=>`<section class="event-card"><span class="eyebrow">${e.tag}</span><h3>${e.title}</h3><p>${getEventObjective(state,id).body}</p><button data-story="${id}">${state.events[id].phase==='captured'?'기록 다시 보기':'이 이야기 추적'}</button><small>${state.events[id].step}단계 조사 · ${REGIONS[e.region].name}</small></section>`).join('')}<h3>여섯 갈래의 숨은 길</h3><p>아래 미리보기는 풍경을 둘러보는 관찰용입니다. 실제 만남은 각 지역의 조사를 마친 뒤 입구에서 이어가세요.</p><div class="legend-realm-grid">${Object.values(LEGEND_REALMS).map(r=>`<section><small>${esc(r.pokemon)}</small><h3>${esc(r.name)}</h3><p>${esc(r.description)}</p><small>${esc(REGIONS[r.region].name)}${r.space==='sanctum'?' · 동굴 안쪽 성역':r.space==='bell-upper'?' · 방울탑 상층':''}</small><button data-realm-preview="${r.id}">풍경 미리보기</button></section>`).join('')}</div>`);

 $('#clear-story').onclick=()=>{eventId=null;closeDrawer();refreshObjective();persistDevelopment();};

 document.querySelectorAll('[data-story]').forEach(button=>button.onclick=()=>{eventId=button.dataset.story;closeDrawer();refreshObjective();persistDevelopment();const objective=currentObjective();if(objective.phase!=='captured')toast(objective.region===state.region&&objective.directions?objective.directions:REGIONS[objective.region].name+'의 조사 기록을 추적합니다.');});

 document.querySelectorAll('[data-realm-preview]').forEach(button=>button.onclick=()=>legendActions.preview(button.dataset.realmPreview));
 const atlas=document.createElement('button');atlas.textContent='전설 6마리의 풍경 크게 둘러보기';atlas.id='legend-atlas';atlas.onclick=()=>drawer('전설의 서식지',`<iframe class="legend-atlas-frame" title="전설의 서식지 미리보기" src="./legend-atlas.html${voyage?'?pack='+state.voyagePackVersion:''}"></iframe>`);$('#drawer-body').prepend(atlas);

}



async function previewLegend(id){const realm=realmForSpecies(EVENT_INFO[id]?.id);return realm?legendActions.preview(realm.id):false;}



function starterMenu(){
 if(battle||busy||arrivalActive){toast('현재 만남을 마친 뒤 새 친구를 골라 주세요.');return;}
 if(state.flags?.starterChosen){toast('이미 새 친구를 만났어요. 파티에서 함께할 친구를 골라 주세요.');return;}
 drawer('성도에서 만날 첫 친구',`<p>관동에서 함께 온 친구들도 그대로 곁에 있어요. 새 동료와 함께 성도의 첫 장을 열어 보세요.</p><div class="menu-grid">${[152,155,158].map(id=>`<button data-starter="${id}">${byId.get(id).name}<small>${byId.get(id).types.join(' / ')}</small></button>`).join('')}</div>`);
 document.querySelectorAll('[data-starter]').forEach(button=>button.onclick=async()=>{if(battle||busy||arrivalActive||state.flags?.starterChosen)return;const id=Number(button.dataset.starter),result=captureSpecies(state,id,{level:Math.max(5,state.progression.entryLevel-3),species:byId.get(id)});if(!result.ok){toast(result.reason);return;}state.flags??={};state.flags.starterChosen=true;const p=result.pokemon||state.collection.at(-1);state.party=[p.uid,...state.party.filter(uid=>uid!==p.uid)].slice(0,6);supportedExpeditionMoves(p,byId.get(id),movesById);persistDevelopment();closeDrawer();await scene.setPartner(id);updateHud();cinematic('A NEW COMPANION',byId.get(id).name,'새 친구와 함께 성도의 이야기를 시작합니다.');});
}
function partyMenu(){if(recoveryError||recoveryTask)return;companionPanels.party();}

function acquisitionHint(s){return habitatSummary(s.id);}
function journal({query='',filter='all',scroll=0}={}){
 if(recoveryError||recoveryTask)return;
 const caught=Object.values(state.dex).filter(d=>d.caught).length;
 drawer(`성도 도감 · ${caught} / 100`,`<div class="dex-toolbar"><input id="dex-search" placeholder="이름 또는 도감 번호" aria-label="포켓몬 이름 또는 번호 검색"><select id="dex-filter" aria-label="도감 필터"><option value="all">전체 100종</option><option value="caught">등록한 친구</option><option value="missing">아직 만나지 않은 친구</option></select></div><div class="dex-grid" id="dex-grid"></div>`);
  const render=()=>{const q=$('#dex-search').value.trim().toLowerCase(),filter=$('#dex-filter').value;$('#dex-grid').innerHTML=species.filter(s=>(!q||[s.name,s.englishName,String(s.id)].some(n=>n.toLowerCase().includes(q)))&&(filter==='all'||filter==='caught'&&state.dex[s.id]?.caught||filter==='missing'&&!state.dex[s.id]?.caught)).map(s=>`<button class="${state.dex[s.id]?.caught?'caught':''}" data-species="${s.id}"><small>#${s.id} · ${state.dex[s.id]?.caught?'등록':'미등록'}</small>${s.name}<small>${esc(acquisitionHint(s))}</small></button>`).join('');document.querySelectorAll('[data-species]').forEach(button=>button.onclick=()=>{const s=byId.get(Number(button.dataset.species)),back={query:$('#dex-search').value,filter:$('#dex-filter').value,scroll:$('#drawer').scrollTop};drawer(s.name+' · 서식지',habitatDetailMarkup(s));$('#habitat-back').onclick=()=>journal(back);});};$('#dex-search').value=query;$('#dex-filter').value=filter;$('#dex-search').oninput=render;$('#dex-filter').onchange=render;render();$('#drawer').scrollTop=scroll;
}
function exportDevelopment(){
 if(arrivalActive){toast('항구에 도착한 뒤 기록을 내보낼 수 있어요.');return;}
 try{state.position=expeditionPosition();validateExpedition(state);const url=URL.createObjectURL(new Blob([JSON.stringify({format:'kanto151-johto-development',expedition:state},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=voyage?'johto-expedition.json':'johto-development.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast(inCave()?'성도 기록을 내보냈어요. 다시 불러오면 동굴에 들어온 야외 입구에서 이어집니다.':inTower()?'성도 기록을 내보냈어요. 다시 불러오면 현재 탑의 문 앞에서 이어집니다.':'성도 개발 기록을 내보냈어요. 관동 저장은 변경하지 않았습니다.');}catch(error){toast(error.message);}
}
function menu(){
 if(recoveryError||recoveryTask)return;
 if(busy||recoveryTask||arrivalActive)return;
 drawer('성도 탐험 수첩',`<div class="menu-grid"><button id="open-map">성도 지도와 길 찾기<small>현재 위치에서 이어지는 도로</small></button><button id="port-services">회복과 탐험 보급<small>마을에서 친구들을 쉬게 해요</small></button><button id="stories">전설의 기록<small>루기아 · 칠색조 · 세레비</small></button><button id="party">함께하는 친구들<small>기존 파티와 성도 동료</small></button><button id="dex-menu">성도 도감<small>새로운 100종</small></button><button id="new-starter">성도의 새 친구<small>연두마을 연구소</small></button><button id="world-time">${worldTime==='day'?'밤길 둘러보기':'낮길로 돌아가기'}<small>시간대에 따른 야생의 활동</small></button><button id="season-menu">시즌 2 성장 기준<small>관동 파티 기준 · 최대 레벨 200</small></button><button id="export-dev">개발 기록 내보내기<small>현재 성도 진행을 사본 파일로 보관</small></button><button id="load-dev">개발 기록 불러오기<small>내보낸 성도 파일에서 이어가기</small></button><button id="load-kanto">관동 저장의 사본으로 시작<small>151종 + 뮤츠 조건을 검사해요</small></button><button id="arrival-menu">출항부터 첫 도착까지<small>새벽물길 선착장 연출</small></button><button id="audio">소리 ${sound.muted?'켜기':'끄기'}</button><button id="motion">연출 움직임 ${reducedMotion?'켜기':'줄이기'}</button></div><details class="development-tools"><summary>개발용 지역 바로 보기</summary><label for="dev-region-select">확인할 지역</label><select id="dev-region-select">${ACTIVE_WORLD_REGION_IDS.map(id=>[id,REGIONS[id]]).map(([id,r])=>`<option value="${id}"${id===state.region?' selected':''}>${esc(r.name)}</option>`).join('')}</select><button id="dev-region-go">선택한 지역 보기</button></details><p class="notice">로컬 개발 화면입니다. 실제 승선은 Coming Soon이며, 관동 저장은 바꾸지 않습니다. 성도 진행은 이 기기에 자동 보관됩니다. 관동 원본과 계정 저장에는 쓰지 않습니다.</p>`);
 const settingButton=document.createElement('button');settingButton.textContent='게임 설정';settingButton.onclick=settingsMenu;
 const menuGrid=$('#drawer-body .menu-grid');
 if(battle?.guardian)menuGrid.prepend(settingButton);else menuGrid.append(settingButton);
 const campButton=document.createElement('button');campButton.textContent='이 지역 쉼터로 귀환';campButton.onclick=returnToCamp;$('#drawer-body .menu-grid').append(campButton);$('#open-map').onclick=showWorldMap;$('#arrival-menu').onclick=startArrival;$('#season-menu').onclick=seasonMenu;
 if(!inInterior()&&state.region==='ilex'){const button=document.createElement('button');button.id='forest-echo-menu';button.innerHTML='사당 · 시간의 잔상<small>사당 앞에서 잠깐 스쳐 가는 숲의 기억</small>';button.onclick=()=>{closeDrawer();startForestEcho();};$('#drawer-body .menu-grid').append(button);}
 if(inTower()){const button=document.createElement('button');button.id='leave-tower-menu';button.innerHTML='탑 밖으로 돌아가기<small>들어온 문 앞으로 안전하게 돌아가요</small>';button.onclick=()=>{closeDrawer();leaveTower();};$('#drawer-body .menu-grid').append(button);}
 if(inTower()&&scene.towerSpace==='bell-upper'){const button=document.createElement('button');button.id='hooh-memory-menu';button.innerHTML='깃털 · 일곱 빛의 여운<small>상층 표식에서 잠깐 스치는 날갯짓</small>';button.onclick=()=>{closeDrawer();startTowerMemory();};$('#drawer-body .menu-grid').append(button);}
 if(inCave()){const button=document.createElement('button');button.id='leave-cave-menu';button.innerHTML='동굴 밖으로 돌아가기<small>들어온 섬의 입구로 안전하게 돌아가요</small>';button.onclick=()=>{closeDrawer();leaveCave();};$('#drawer-body .menu-grid').append(button);}
 if(inCave()&&scene.caveSpace==='sanctum'){const button=document.createElement('button');button.id='lugia-memory-menu';button.innerHTML='성역 · 은빛 물결의 여운<small>성역 표식에서 잠깐 스치는 은빛 날개</small>';button.onclick=()=>{closeDrawer();startSeaMemory();};$('#drawer-body .menu-grid').append(button);}
 if(state.region==='mahogany'){const button=document.createElement('button');button.id='red-memory-menu';button.disabled=!redGyaradosAvailable(state);button.innerHTML=redGyaradosAvailable(state)?'호수 · 붉은 갸라도스<small>목교 끝의 단 한 마리 · 포획하거나 쓰러뜨리면 다시 나타나지 않아요</small>':'호수 · 끝난 만남<small>붉은 갸라도스는 다시 나타나지 않습니다</small>';button.onclick=()=>{closeDrawer();startLakeMemory();};$('#drawer-body .menu-grid').append(button);}
 if(['blackthorn','dragon_den'].includes(state.region)){const button=document.createElement('button');button.id='dragon-memory-menu';button.innerHTML='용의굴 · 푸른 숨결<small>물거울 표식에서 잠깐 스치는 용의 그림자</small>';button.onclick=()=>{closeDrawer();startMountainMemory();};$('#drawer-body .menu-grid').append(button);}
 $('#port-services').onclick=()=>{if(state.region==='dawn'){toast('항구의 쉬어 가는 집에 다가가 주세요.');return;}if(REGIONS[state.region].type!=='town'&&!['wakaba','violet','ilex','goldenrod','ecruteak','whirl','mahogany','blackthorn'].includes(state.region)){toast('다음 마을의 포켓몬센터에서 쉬어 갈 수 있어요.');return;}openTownServices();};
 $('#stories').onclick=storyMenu;$('#party').onclick=partyMenu;$('#dex-menu').onclick=journal;const bagButton=document.createElement('button');bagButton.id='open-bag';bagButton.textContent='가방 · 볼과 회복 도구';bagButton.onclick=()=>companionPanels.bag();$('#drawer-body .menu-grid').prepend(bagButton);
 $('#new-starter').onclick=()=>{if(state.region!=='wakaba'){toast('연두마을 공박사 연구소에서 새 친구를 만날 수 있어요.');return;}starterMenu();};
 $('#world-time').onclick=()=>{setWorldTime(worldTime==='day'?'night':'day');closeDrawer();toast(worldTime==='night'?'밤의 성도에서 다른 움직임을 찾아보세요.':'성도의 아침빛이 돌아왔어요.');};
 $('#export-dev').onclick=exportDevelopment;$('#load-dev').onclick=()=>$('#import-dev').click();$('#load-kanto').onclick=()=>$('#import-kanto').click();
 $('#audio').onclick=()=>{state.settings.volume=state.settings.volume>0?0:.4;applySettings();persistDevelopment();menu();};$('#motion').onclick=()=>{reducedMotion=!reducedMotion;scene.setReducedMotion(reducedMotion);state.settings.motion=!reducedMotion;persistDevelopment();menu();};
 $('#dev-region-go').onclick=()=>{const id=$('#dev-region-select').value;closeDrawer();changeRegion(id);};
 if(voyage){
  $('#drawer-body .development-tools').remove();
  $('#load-dev').remove();$('#load-kanto').remove();
  const returnKanto=document.createElement('button');
  returnKanto.id='return-kanto';returnKanto.disabled=!!battle||busy;
  returnKanto.innerHTML='관동 기록 이어하기<small>성도 진행을 저장하고 관동의 마지막 위치로 돌아가요.</small>';
  returnKanto.onclick=()=>{if(!battle&&!busy&&voyage.checkProfile()&&persistDevelopment())location.assign('../?resume=kanto');};
  menuGrid.append(returnKanto);
  $('#export-dev').textContent='성도 탐험 기록 내보내기';
  $('#drawer-body .notice').textContent='성도 진행은 이 기기에 저장됩니다.';
  if(state.region!=='dawn')$('#arrival-menu').remove();
 }
}
function setWorldTime(value){worldTime=value==='night'?'night':'day';if(state&&(state.worldTime>=6&&state.worldTime<19?'day':'night')!==worldTime)state.worldTime=worldTime==='night'?21:9;scene.setTimeOfDay(worldTime);return worldTime;}
function fixture(){const s=newSave();s.starter=25;s.region='waterside';s.bosses=[144,145,146,150,151];for(let id=1;id<=151;id++)s.dex[id]={seen:true,caught:true,shinySeen:false,shinyCaught:false};for(const id of [25,6,150]){const p=makePokemon(byId.get(id),id===150?70:65);s.collection.push(p);s.party.push(p.uid);}return s;}
function seasonMenu(){
 const inherited=Object.values(state.legacyExperience?.balances||{}).reduce((sum,row)=>sum+row.remaining,0);
 drawer('시즌 2 · 성장 기준',`<p>관동에서 함께 온 파티의 강한 동료 3마리 가운데 레벨을 기준으로 새 여정을 시작해요. 기존 동료의 레벨은 바뀌지 않고, 성도에서 경험치를 얻으며 최대 ${JOHTO_LEVEL_CAP}까지 성장합니다.</p><p class="notice">이번 탐험의 출발 기준: Lv. ${state.progression.entryLevel} · 성도의 새 친구도 이 수준에 맞춰 만나요.</p><table class="season-table"><thead><tr><th>지역</th><th>야생 레벨</th></tr></thead><tbody>${ACTIVE_WORLD_REGION_IDS.map(id=>[id,REGIONS[id]]).map(([id,r])=>{const band=recommendedLevelBand(state,id);return `<tr><td>${r.name}</td><td>${band?`${band[0]}~${band[1]}`:'전투 없는 도착지'}</td></tr>`;}).join('')}</tbody></table><p>지역별 권장 구간을 차례로 높입니다. 전설 포켓몬은 각 지역의 야생보다 높은 레벨로 만나요.</p>${inherited?`<p class="notice">관동에서 쌓아 둔 경험치 ${inherited.toLocaleString('ko-KR')} EXP가 남아 있어요. 실제 전투 보상을 받을 때마다 다음 레벨에 필요한 경험치의 25% 이내를 함께 이어받습니다. 사탕을 써도 이 기록은 남아요.</p>`:''}`);
}
const ARRIVAL_SHOTS=[
 ['관동에서의 마지막 저녁','물빛 선착장 출항','익숙한 해안의 불빛이 천천히 멀어집니다.','departure'],
 ['밤바다를 건너','새로운 땅으로','그 빛은, 파도였을까요.','sea-night'],
 ['성도의 첫 아침','새벽물길 선착장','안개 사이로 작은 항구의 아침이 열립니다.','dawn-arrival'],
 ['새로운 모험의 시작','처음 딛는 성도의 땅','바닷바람 끝에서, 성도의 첫 아침이 시작됩니다.','landfall']
];
function startArrival(){
 if(busy||battle||arrivalActive||(voyage&&state.region!=='dawn'))return false;
 scene.cancelTimeEcho?.();
 scene.cancelHoohMemory?.();
 scene.cancelLugiaMemory?.();
 scene.cancelRedMemory?.();
 scene.cancelDragonMemory?.();
 closeDrawer();clearTimeout(cinematicTimer);$('#cinematic').hidden=true;delete document.body.dataset.cinematic;
 arrivalActive=true;$('#arrival-cinematic').hidden=false;document.body.dataset.arrival='true';scene.keys.clear();scene.setMove(0,0);
 const finish=()=>{arrivalActive=false;state.region='dawn';state.position=[0,17];$('#arrival-cinematic').hidden=true;delete document.body.dataset.arrival;scene.keys.clear();scene.setMove(0,0);refreshObjective();};
 try{
  const started=scene.startArrival({onShot:({shot})=>{const [kicker,title,body,cue]=ARRIVAL_SHOTS[shot];$('#arrival-counter').textContent=`${shot+1} / 4 · 성도 도착`;$('#arrival-kicker').textContent=kicker;$('#arrival-title').textContent=title;$('#arrival-body').textContent=body;sound.play(cue);},onComplete:finish});
  if(!started){arrivalActive=false;$('#arrival-cinematic').hidden=true;delete document.body.dataset.arrival;return false;}
  updateHud();return true;
 }catch(error){scene.cancelArrival();arrivalActive=false;$('#arrival-cinematic').hidden=true;delete document.body.dataset.arrival;refreshObjective();toast('출항 연출을 불러오지 못했어요: '+error.message);console.error(error);return false;}
}
function cancelArrival(){
 if(!arrivalActive)return false;scene.cancelArrival();arrivalActive=false;$('#arrival-cinematic').hidden=true;delete document.body.dataset.arrival;refreshObjective();return true;
}
async function replaceState(raw){
 if(voyage)throw Error('출항한 탐험은 원래 관동 동료의 기록으로 이어집니다.');
 const next=await restoreAcquisitionRecords(await restoreRedGyarados(prepareGeography(raw),recordStorage()),recordStorage());prepareExpeditionDefaults(next,byId,movesById);validateExpedition(next);
 if(busy||arrivalActive)throw Error('지역을 준비한 뒤 다시 가져와 주세요.');if(!next.party.length||!next.collection.some(p=>p.uid===next.party[0]&&byId.has(p.id)))throw Error('함께할 동료가 있는 기록이 필요해요.');
 const previous=state,previousEvent=eventId,previousSteps=firstSteps,previousCheckpoint=checkpointRecord,previousPosition=expeditionPosition();if(encounters.list.length)finishBattle({all:true,persist:false});
 try{state=next;fieldActor=null;eventId=restoredStory(next);closeDrawer();if(!await changeRegion(next.region,{position:next.position}))throw Error('지역을 불러오지 못했어요.');firstSteps=createFirstSteps();applySettings();movePrompts.reset();refreshObjective();if(!persistDevelopment())throw Error('개발 기록을 보관하지 못했어요.');checkpointRecord=initializeExpeditionCheckpoint(state,byId,recordStorage(),{replaceSource:true});}
 catch(error){state=previous;fieldActor=null;eventId=previousEvent;firstSteps=previousSteps;checkpointRecord=previousCheckpoint;try{await changeRegion(previous.region,{position:previousPosition});}catch(e){console.error(e);}persistDevelopment();refreshObjective();throw Error('가져오지 못해 이전 탐험을 유지했어요. '+error.message);}
 try{await persistRedGyarados(state,recordStorage());await rememberAcquisitions();}catch(error){toast('선택한 탐험은 보관했어요. 특별한 만남 기록의 추가 보관을 확인해 주세요. '+error.message);}
}

async function init(){
 // An installed voyage uses the current device profile. Previews stay loopback-only.
 const local=['127.0.0.1','localhost','[::1]'].includes(location.hostname),params=new URLSearchParams(location.search);
 if(params.get('voyage')==='1'){
  $('#entry-error').textContent='성도 콘텐츠와 출항 기록을 확인하는 중…';
  const {requireJohtoPackControl}=await import('../../src/johto-pack.mjs');
  await requireJohtoPackControl(params.get('pack'));
  voyage=await openJohtoVoyage(params.get('pack'));
  document.body.dataset.voyage='true';
 }else if(!local||params.get('dev')!=='1')return;
 $('#entry-error').textContent='성도 탐험을 불러오는 중…';
 const [rawSpecies,rawKanto,patches,rawMoves,extraMoves,chart,localized,movesLocalized,entities,messages,literals]=await Promise.all([read('../data/species.json'),read('../../data/species.json'),read('../data/combat-species.json'),read('../../data/moves.json'),read('../data/combat-moves.json'),read('../../data/type-chart.json'),read('../../data/species-localized.json'),read('../../data/moves-localized.json'),read('../../data/locale-entities.json'),read('../../data/locale-messages.json'),read('../../data/locale-literals.json')]);
 configureLocale({entities,messages,literals},'ko-KR');document.title=voyage?'KANTO151 · 성도지방':'KANTO151 · 성도 개발맵';
 const patchById=new Map(patches.map(s=>[s.id,s]));species=rawSpecies.map(s=>({...s,...patchById.get(s.id)}));kanto=rawKanto.map(s=>({...s,englishName:s.name,name:localized[s.id]?.name?.ko||s.name}));byId=new Map([...kanto,...species].map(s=>[s.id,s]));typeChart=chart;movesById=new Map([...rawMoves,...extraMoves].map(m=>[m.id,{...m,name:entities.moves?.[m.id]?.ko||m.nameKo||m.name,description:movesLocalized[m.id]?.description?.ko||m.description}]));
 const [manifest,kantoManifest]=await Promise.all([read('../data/pokemon-manifest.json'),read('../../data/pokemon-manifest.json')]);
 resources=new JohtoModels(THREE,manifest,new URL('../assets/cobblemon/',import.meta.url).href,{maxSpecies:16});kantoResources=new PokemonResources(THREE,kantoManifest,new URL('../../assets/cobblemon/',import.meta.url).href,{maxSpecies:6});
 const saved=voyage?voyage.expedition:loadDevelopmentExpedition();
 const startingState=voyage?saved:(saved||createExpedition(fixture(),{preview:true}));
 state=await restoreAcquisitionRecords(await restoreRedGyarados(prepareGeography(startingState),recordStorage()),recordStorage());eventId=restoredStory(state);prepareExpeditionDefaults(state,byId,movesById);
 reducedMotion=state.settings.motion===false||reducedMotion;sound.setMuted((state.settings.volume??.4)===0);
 // Canvas signs are drawn once: prepare the shared local font before the world.
 if(document.fonts?.load)await Promise.race([document.fonts.load('600 16px Pretendard').catch(()=>[]),new Promise(resolve=>setTimeout(resolve,1800))]);
 scene=new JohtoScene($('#scene'),{onError:error=>toast(error.message)});await scene.init({resources,kantoResources,species,region:state.region,storyProgress:state,reducedMotion,timeOfDay:state.worldTime>=6&&state.worldTime<19?'day':'night'});scene.setPlayerPosition(...state.position);await scene.setPartner(partner().id,{kanto:partner().id<=151,shiny:partner().shiny});scene.audio=sharedAudio;sharedAudio.setVolume(state.settings.volume??.4);combatPresentation=new JohtoCombatPresentation(scene);companionPanels=createCompanionPanels({getState:()=>state,getActor:getFieldActor,getCapture:()=>encounters.captureEntry?.battle.capture,getScene:()=>scene,getBattle:()=>battle,getBusy:()=>busy||!!recoveryTask||!!recoveryError||!!encounters.captureEntry,setBusy:v=>busy=v,byId,movesById,resources,kantoResources,drawer,close:closeDrawer,refresh:refreshObjective,notify:(...m)=>toast(m.filter(x=>typeof x==='string').join(' · ')),persist:persistDevelopment,selectBall:id=>{selectedBall=id;$('#ball-choice').value=id;updateHud();},rememberAcquisitions,refreshMoves:refreshBattleMoves,replaceMemory:e=>{state=e;fieldActor=null;},cinematic});setWorldTime(state.worldTime>=6&&state.worldTime<19?'day':'night');
 hud=new JohtoHUD({getState:()=>state,getActor:getFieldActor,getBattle:()=>battle,getScene:()=>scene,getMoves:()=>supportedExpeditionMoves(partner(),byId.get(partner().id),movesById),getBall:()=>selectedBall,getEscapeGame:()=>escapeGame,getInteraction:fieldInteraction,isObserving:()=>!!(scene.legendRealm?.revealing||scene.timeEcho?.active||scene.hoohMemory?.active||scene.lugiaMemory?.active||scene.redMemory?.active||scene.dragonMemory?.active),isBusy:()=>busy||arrivalActive||!!recoveryTask||!!recoveryError||faintRemaining>0,isCapturing:()=>!!encounters.captureEntry,resources,kantoResources,ballNames:ITEM_NAMES,openPanel:name=>{if(busy||arrivalActive||recoveryTask||recoveryError)return;if(name==='party')partyMenu();else if(name==='bag')companionPanels.bag();else if(name==='dex')journal();else if(name==='map')showWorldMap();else menu();}});
  legendActions=createLegendRealmActions({onEnter(){clearTimeout(cinematicTimer);$('#cinematic').hidden=true;delete document.body.dataset.cinematic;},getState:()=>state,getScene:()=>scene,getActor:getFieldActor,getBusy:()=>busy||arrivalActive||!!recoveryTask||!!recoveryError,getBattles:()=>encounters.list,setBusy:value=>busy=value,setEventId:id=>eventId=id,persist:persistDevelopment,notify:toast,refresh:refreshObjective,close:closeDrawer,clearInput:clearFieldInput,beginBattle,changeRegion,showLore:(title,body)=>{drawer(title,`<p>${esc(body)}</p><button id="legend-lore-close">성역 더 둘러보기</button>`);$('#legend-lore-close').onclick=closeDrawer;}});

 applySettings();checkpointRecord=initializeExpeditionCheckpoint(state,byId,recordStorage());
 fieldControls=new JohtoFieldControls({getScene:()=>scene,getActor:getFieldActor,getBattle:()=>battle,getBattles:()=>encounters.list,getWildActor:owner=>wildRecords.get(owner)?.actor,isPaused:()=>$('#drawer').open||!appFocused||document.hidden,isBusy:()=>busy,selectBattle});
 movePrompts=createMovePrompts({getState:()=>state,byId,movesById,blocked:()=>busy||!!recoveryTask||arrivalActive||!!battle||$('#drawer').open||getFieldActor().hp<=0,drawer,close:closeDrawer,refresh:refreshObjective,persist:persistDevelopment,notify:toast,refreshMoves:refreshBattleMoves});
 scene.delegateTouchControls=true;touchGame={get phase(){return busy||arrivalActive||recoveryTask?'loading':'playing';},get panel(){return $('#drawer').open;},get save(){return state;},get regionEpoch(){return scene.epoch;},world:{orbit:scene.orbit,get bossArena(){return !!battle?.legendary;}},audio:sharedAudio,selectTargetAt:(x,y)=>fieldControls.pick(x,y)};clearTouch=installTouchSteering(touchGame,$('#scene'));
 performanceGame={world:scene,phase:'playing',panel:null,notify:notifyQuality};
 renderNearbyPaths();$('#world-map').onclick=showWorldMap;
 $('#forest-echo-stop').onclick=()=>{scene.cancelTimeEcho();clearFieldInput();updateHud();};
 $('#hooh-memory-stop').onclick=()=>{scene.cancelHoohMemory();clearFieldInput();updateHud();};$('#tower-return').onclick=leaveTower;
 $('#lugia-memory-stop').onclick=()=>{scene.cancelLugiaMemory();clearFieldInput();updateHud();};$('#cave-return').onclick=leaveCave;$('#legend-return').onclick=()=>legendActions.leave();
 $('#red-memory-stop').onclick=()=>{scene.cancelRedMemory();clearFieldInput();updateHud();};$('#ice-return').onclick=()=>changeRegion('mahogany',{position:[63,-19]});
 $('#dragon-memory-stop').onclick=()=>{scene.cancelDragonMemory();clearFieldInput();updateHud();};$('#dragon-return').onclick=()=>changeRegion('blackthorn',{position:[16.5,-48]});
 $('#navigation-clear').onclick=()=>{scene.setNavigationTarget?.(null);updateNavigationHud();};
 $('#leave-legend').onclick=()=>{if(scene.legendRoom&&!encounters.captureEntry&&!busy)finishBattle({all:true});};
 $('#arrival-review').onclick=startArrival;$('#arrival-skip').onclick=()=>scene.skipArrival();$('#menu').onclick=menu;$('#drawer-close').onclick=closeDrawer;$('#drawer').addEventListener('close',()=>{movePrompts?.deferCurrent();clearFieldInput();$('#menu').setAttribute('aria-expanded','false');});$('#journal').onclick=journal;$('#investigate').onclick=investigate;$('#encounter').onclick=wildEncounter;$('#attack').onclick=()=>attack(-1);$('#battle-bag').onclick=()=>companionPanels.bag();$('#ball-choice').onchange=e=>{selectedBall=e.target.value;updateHud();};document.querySelectorAll('[data-skill]').forEach(b=>b.onclick=()=>attack(Number(b.dataset.skill)));$('#dodge').onclick=dodge;$('#capture').onclick=throwBall;$('#retreat').onclick=()=>{if(busy||encounters.captureEntry)return;retreatClock=1.5;finishBattle({all:true});refreshObjective();toast('잠시 거리를 두었어요. 조사한 기록은 남아 있어 다시 도전할 수 있습니다.');};
 document.querySelectorAll('.touch-pad [data-move]').forEach(button=>{button.onpointerdown=e=>{e.preventDefault();button.setPointerCapture(e.pointerId);const [x,z]=button.dataset.move.split(',').map(Number);padMove={x,z};scene.setMove(x,z);};for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,()=>{padMove={x:0,z:0};scene.setMove(0,0);});});
 window.addEventListener('keydown',e=>{if(busy||recoveryTask||e.target.isContentEditable||arrivalActive||e.target.matches('input,select,textarea')||$('#drawer').open||e.repeat)return;const key=e.key.toLowerCase();if(key==='tab'&&(e.ctrlKey||e.metaKey||e.altKey))return;if(key==='tab'){e.preventDefault();fieldControls.lock(e.shiftKey?-1:1);}if(key==='q')fieldControls.lock();if(key==='f')escapePulse();if((scene.timeEcho?.active||scene.hoohMemory?.active||scene.lugiaMemory?.active||scene.redMemory?.active||scene.dragonMemory?.active)&&key==='escape'){scene.cancelTimeEcho();scene.cancelHoohMemory();scene.cancelLugiaMemory();scene.cancelRedMemory();scene.cancelDragonMemory();clearFieldInput();updateHud();return;}if((key==='e'||e.code==='KeyE')&&!e.altKey&&!e.ctrlKey&&!e.metaKey)investigate();if(/^[1-4]$/.test(key))attack(Number(key)-1);if(key===' '){e.preventDefault();dodge();}if(key==='p')partyMenu();if(key==='b')companionPanels.bag();if(key==='m')showWorldMap();if(key==='r')throwBall();if(key==='j')journal();if(key==='escape')menu();});
 $('#import-kanto').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>20_000_000)throw Error('파일이 너무 큽니다.');const source=parseSave(await file.text()),gate=getGateStatus(source);if(!gate.eligible)throw Error(`관동 도감 ${gate.registered}/151 · 뮤츠 ${gate.mewtwoCaught?'포획 완료':'미포획'}: 관동 모험을 먼저 완수해 주세요.`);await replaceState(createExpedition(source));toast('관동 원본을 보존한 채 사본으로 성도 탐험을 시작했어요.');}catch(error){toast('가져오지 못했어요: '+error.message);}finally{e.target.value='';}};
 $('#import-dev').onchange=async e=>{try{const file=e.target.files[0];if(!file)return;if(file.size>25_000_000)throw Error('파일이 너무 큽니다.');const value=JSON.parse(await file.text());if(value.format!=='kanto151-johto-development')throw Error('성도 개발 기록 파일이 아닙니다.');await replaceState(value.expedition);toast('성도 개발 기록을 불러왔어요.');}catch(error){toast('가져오지 못했어요: '+error.message);}finally{e.target.value='';}};
 let press=null;$('#scene').addEventListener('pointerdown',e=>{sharedAudio.start();if(e.pointerType==='touch'||e.button!==0)return;press={x:e.clientX,y:e.clientY,epoch:scene.epoch};});$('#scene').addEventListener('pointerup',e=>{if(e.pointerType==='touch')return;if(press&&press.epoch===scene.epoch&&Math.hypot(e.clientX-press.x,e.clientY-press.y)<TARGET_TAP_SLOP)fieldControls.pick(e.clientX,e.clientY);press=null;});$('#scene').addEventListener('contextmenu',e=>{e.preventDefault();fieldControls.walkAt(e.clientX,e.clientY);});window.addEventListener('keydown',()=>sharedAudio.start(),{once:true});$('#field-dodge').onclick=dodge;$('#escape-action').onclick=escapePulse;$('#target-lock').onclick=()=>fieldControls.lock();
 await scene.prepareFirstFrame();
 const firstVoyageArrival=!!voyage&&!state.voyageArrived&&state.region==='dawn';
 if(voyage)state.voyageArrived=true;
 persistDevelopment();await persistRedGyarados(state,recordStorage());await rememberAcquisitions();
 $('#workspace').hidden=false;$('#entry').hidden=true;refreshObjective();if(saved)cinematic('탐험 이어하기',REGIONS[state.region].name,'함께하던 친구와 마지막 기록에서 이어갑니다.',1400);else cinematic('THE FIRST DAWN','새벽물길 선착장','관동에서 함께 온 친구와, 성도의 첫 아침을 시작합니다.',2500);
 if(!voyage)window.johtoDevelopment={get state(){return state;},get battle(){return battle;},scene,resources,kantoResources,byId,movesById,encounters,get actor(){return getFieldActor();},legendActions,controls:fieldControls,completeCapture,saveCheckpoint,restoreSurvivalCheckpoint,get checkpoint(){return checkpointRecord;},panels:companionPanels,replaceState,persist:persistDevelopment,getSpecial:()=>getSpecialAcquisitionState(state),finishBattle,get eventId(){return eventId;},setTimeOfDay:setWorldTime,get timeOfDay(){return worldTime;},get paused(){return !appFocused||document.hidden||$('#drawer').open;},showWorldMap,selectStory(id){if(!EVENT_INFO[id]||battle||busy)return false;eventId=id;refreshObjective();return true;},changeRegion,investigate,beginBattle,attack,dodge,escapePulse,throwBall,startArrival,cancelArrival,skipArrival:()=>scene.skipArrival(),get arrival(){return scene.arrival;},validate:()=>validateExpedition(state),gate:getGateStatus,diagnostics:()=>({mode:'local-development',region:state.region,modelCount:manifest.length,caught:Object.values(state.dex).filter(d=>d.caught).length,battlePhase:battle?.phase||null,renderCalls:scene.renderer?.info?.render.calls})};
 requestAnimationFrame(frame);if(firstVoyageArrival||(!voyage&&params.get('arrival')==='1'))startArrival();
}
function autoEncounter(){
 if(busy||arrivalActive||retreatClock>0||$('#drawer').open||inInterior()||state.region==='dawn'||getFieldActor().hp<=0)return;
 const p=scene.playerPosition;
 for(const d of scene.getFieldWildlife({includeReserved:true})){
  if(d.uniqueEncounterId||d.reserved||encounters.entriesMap.has(d.key))continue;
  const s=byId.get(d.speciesId),distance=Math.hypot(d.point[0]-p.x,d.point[1]-p.z),owner=scene.wildlife.find(a=>a.roamer.config.key===d.key),old=owner&&wildRecords.get(owner)?.actor,angry=old?.angry===true;if(old&&!canAct(old))continue;if((angry&&distance<26)||distance<9&&(s.ai||[]).some(a=>['aggressive','territorial','ambush'].includes(a))){beginBattle(d.speciesId,null,d.key,{range:angry?26:9,automatic:true});break;}
 }
}
function simulate(dt,needsDt){
 if(busy||arrivalActive||recoveryTask||recoveryError)return;
 const hero=getFieldActor(),observing=scene.legendRealm?.revealing||scene.timeEcho?.active||scene.hoohMemory?.active||scene.lugiaMemory?.active||scene.redMemory?.active||scene.dragonMemory?.active,previous={...scene.playerPosition};
 routeCooldown=Math.max(0,routeCooldown-dt);retreatClock=Math.max(0,retreatClock-dt);
 const motions=encounters.activeList.map((e,i)=>tickBattleMovement(scene,e.battle,dt,{advanceHero:i===0})),fieldMotion=encounters.activeList.length?null:tickFieldMovement(scene,hero,dt);
 const motion=motions.find(Boolean)||fieldMotion,dashing=!!hero.dash||motion?.dodged||motion?.dodging,recoiling=!!hero.recoil||motion?.recoiling,throwLocked=!!encounters.captureEntry&&encounters.captureEntry.battle.capture.time<.2;
 scene.movementLocked=busy||!!observing||!canMove(hero)||recoiling||throwLocked;
 const tx=touchGame?.touchMove?.x||0,tz=-(touchGame?.touchMove?.z||0),manual=!!(tx||tz||padMove.x||padMove.z);
 if(manual){fieldControls.clear({target:false});scene.setMove(tx+padMove.x,tz+padMove.z);}else if(!fieldControls.route.length)scene.setMove(0,0);
 fieldControls.update();scene.movementSpeed=expeditionMoveSpeed(hero,scene.keys,state.survival,{dashing:dashing||recoiling,running:touchGame?.touchMove?.run});scene.update(dt,{render:false});
 if(scene.legendRealm?.previewOnly)return;
 const distance=Math.hypot(scene.playerPosition.x-previous.x,scene.playerPosition.z-previous.z),needs=tickExpeditionClockAndNeeds(state,dt,{needsDt,moving:distance>.0001,actor:hero,byId});
 const time=state.worldTime>=6&&state.worldTime<19?'day':'night';if(time!==worldTime)setWorldTime(time);
 if(needs?.fainted&&(state.survival.hunger===0||state.survival.thirst===0)){restoreSurvivalCheckpoint();return;}
 if(encounters.list.length){
  const advancing=encounters.activeList.length||encounters.list.some(e=>e.battle.capture||battleHasPendingEffects(e.battle));
  for(const row of encounters.tick(dt)){
   if(row.battle.phase==='active'){
    const g=row.battle.guardian;
    if(g?.castMoveId&&(g.phase==='warning'||g.phase==='active')){
     sound.playGuardianSkill(g,g.castMoveId,g.phase==='warning'?'cast':'release');
    }
    sound.playGuardianSuccess(g);
   }
   for(const event of row.outcome?.events||[])presentBattleEvent(row.battle,event);
   checkBattleOutcome(encounters.entriesMap.get(row.key),row.outcome);
  }
  for(const entry of [...encounters.list])checkBattleOutcome(entry,null);
  if(!advancing){tickFieldActor(hero,dt);tickFieldCooldowns(state.collection,dt);}
 }
 else{tickFieldActor(hero,dt);tickFieldCooldowns(state.collection,dt);}
 updateEscapeAction(escapeGame,dt);for(const entry of [...encounters.activeList])if(entry.battle.distance>42&&!entry.battle.capture)finishBattle({key:entry.key,persist:false});cleanupEncounters(dt);
 for(const owner of scene.wildlife){const record=wildRecords.get(owner);if(record&&!encounters.entriesMap.has(owner.roamer.config.key))tickFieldActor(record.actor,dt,{syncPokemon:false});}
 if(faintRemaining>0){faintRemaining=Math.max(0,faintRemaining-dt);if(faintRemaining===0)recoverFainted();}
 if(!observing&&!inInterior()&&routeCooldown===0&&distance>.0001){const exit=getRouteAtPosition(state.region,scene.playerPosition,{automatic:true});if(exit&&scene.canUseFieldRoute(exit)!==false){routeCooldown=1.2;if(encounters.list.length)finishBattle({all:true});changeRegion(exit.destinationRegion,{position:[...exit.arrivalPosition]});}}
 if(!inInterior()&&observeFieldSupplySources(state,scene.fieldSupplyDescriptors,scene.playerPosition))persistDevelopment();expireExpeditionFoodDrops(state);syncFieldSupplies();
 autoEncounterClock+=dt;if(autoEncounterClock>=.3){autoEncounterClock=0;autoEncounter();}
 combatPresentation.update(dt,{feedback:false});saveClock+=dt;if(saveClock>=RUNTIME_DEFAULTS.autosave){saveClock=0;persistDevelopment();}
}
let timeThreadPanel=null;
function playTimeThread(paused,dt){
 const g=battle?.guardian;
 if(battle?.phase!=='active'||g?.kind!=='time'||g.phase!=='transition'||g.timeThreadResolved){
  timeThreadPanel?.hide();return false;
 }
 if(!g.timeThread){
  if(paused)return false;
  clearFieldInput();
  g.timeThread=createTimeThread(Math.random);
 }
 timeThreadPanel??=createTimeThreadUI(document);
 if(!paused)tickTimeThread(g.timeThread,dt);
 timeThreadPanel.update(g.timeThread,result=>{
  if(g.timeThreadResolved)return;
  g.timeThreadResolved=true;
  g.timeSealSolved=result==='solved';
  g.timeThread=null;
  clearFieldInput();
  timeThreadPanel.hide();
 },state.settings.bossHints===true);
 return true;
}
function updateGuardianHint(guardian){
 const cue=state.settings.bossHints===true?guardianCue(guardian):'',label=$('#guardian-cue');
 if(label.textContent!==cue)label.textContent=cue;
 const hidden=!cue;
 if(label.hidden!==hidden)label.hidden=hidden;
 if(cue){
  if(label.dataset.phase!==guardian.phase)label.dataset.phase=guardian.phase;
  const hasCondition=Boolean(battle.enemy.status);
  if(label.hasAttribute('data-condition')!==hasCondition)label.toggleAttribute('data-condition',hasCondition);
  const remaining=Math.round(guardianTimeLeft(guardian)*100);
  if(label.dataset.remaining!==String(remaining)){
   label.dataset.remaining=String(remaining);
   label.style.setProperty('--guardian-left',String(remaining/100));
  }
 }
}
function frame(now){
 const paused=!appFocused||document.hidden||$('#drawer').open,raw=previousTime?(now-previousTime)/1000:.016,visualDt=Math.max(0,Math.min(.05,raw));previousTime=now;
 combatPresentation.feedback.update(visualDt);const active=raw>0&&raw<=RUNTIME_DEFAULTS.maximumFrame?raw:0,sim=combatPresentation.feedback.pause>0?0:combatPresentation.feedback.slow>0?active*.55:active;
 const readingTime=playTimeThread(paused||busy||!!recoveryTask,visualDt);
 if(!readingTime&&!paused&&!busy&&!arrivalActive&&!recoveryTask&&!recoveryError){for(const dt of simulationSteps(sim)){simulate(dt,sim>0?dt*active/sim:dt);if(busy||recoveryTask||recoveryError)break;}}
 else if(arrivalActive&&!paused){scene.movementLocked=true;scene.update(visualDt,{render:false});}
 if(!paused&&!readingTime)combatPresentation.updateCamera(visualDt);const guardian=battle?.phase==='active'&&!battle.capture?battle.guardian:null;
 scene.legendSpaces?.showGuardian(guardian);
 updateGuardianHint(guardian);
 scene.render();sharedAudio.update(visualDt,battle?(battle.legendary?'boss':'battle'):'field',state.region);
 Object.assign(performanceGame,{phase:'playing',panel:paused,transitioning:busy,partnerChanging:false,restoring:!!recoveryTask,survivalDying:false});Game.prototype.updateAutoQuality.call(performanceGame,raw);
 uiTime+=visualDt;if(uiTime>.12){uiTime=0;updateHud();}if(!paused)movePrompts.offer();requestAnimationFrame(frame);
}

window.addEventListener('blur',()=>{appFocused=false;clearFieldInput();previousTime=0;});
window.addEventListener('focus',()=>{appFocused=true;clearFieldInput();previousTime=0;syncRedGyaradosRecord().catch(error=>toast(error.message));});
window.addEventListener('storage',event=>{
 if(voyage?.profileChangedBy(event.key)&&!voyage.checkProfile()){location.reload();return;}
 const ledgers=[RED_GYARADOS_STORAGE_PREFIX,'kanto151:johto:acquisitions:v1:'];
 if(ledgers.some(prefix=>voyage?voyage.records.matchesEvent(event.key,prefix):event.key?.startsWith(prefix)))syncRedGyaradosRecord().catch(error=>toast(error.message));
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearFieldInput();persistDevelopment();if(state)rememberAcquisitions().catch(()=>{});}previousTime=0;});
window.addEventListener('pageshow',event=>{if(event.persisted&&voyage)location.reload();});
window.addEventListener('pagehide',event=>{persistDevelopment();voyage?.close();if(event.persisted)return;hud?.dispose();scene?.dispose();timeThreadPanel?.dispose();sound.dispose();});
init().catch(error=>{voyage?.close();console.error(error);$('#entry').hidden=false;$('#workspace').hidden=true;$('#entry-error').textContent='성도 탐험을 열지 못했어요. '+error.message;});
