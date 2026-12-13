import * as THREE from '../../vendor/three.module.js';
import {prepareStartupRender} from '../../src/startup-render.mjs';
import { ArrivalSequence, buildDawnHarbor, dawnHeight, isDawnWalkable } from './arrival-scene.mjs';
import {RED_GYARADOS_KEY,redGyaradosAvailable,SUDOWOODO_KEY,sudowoodoAvailable,getSpecialAcquisitionState} from './campaign.mjs';
import {sudowoodoRoadBlocked,sudowoodoEncounterPoint} from './acquisition.mjs';
import {legendEncounterPoint} from './legend-placement.mjs';
import {LegendRealmScene} from './legend-realm-scene.mjs';
import {isRealmWalkable,moveInRealm,realmHeight,safeRealmPosition} from './legend-realms.mjs';
import {createFieldDressing} from './field-dressing.mjs';
import { createTravelPortal } from './travel-portals.mjs';
import { getTravelPortals } from './field-interactions.mjs';
import { createCoastalWorld } from './coastal-world.mjs';
import { COASTAL_LAYOUT, isCoastalWalkable, moveInCoastal, safeCoastalPosition, heightAt as coastalHeight } from './coastal-layout.mjs';
import { createVioletWorld } from './violet-world.mjs';
import { VIOLET_LAYOUT, isVioletWalkable, moveInViolet, safeVioletPosition, heightAt as violetHeight } from './violet-layout.mjs';
import { createAlphWorld } from './alph-world.mjs';
import { ALPH_LAYOUT, isAlphWalkable, moveInAlph, safeAlphPosition, heightAt as alphHeight } from './alph-layout.mjs';
import { createAzaleaWorld } from './azalea-world.mjs';
import { AZALEA_LAYOUT, isAzaleaWalkable, moveInAzalea, safeAzaleaPosition, heightAt as azaleaHeight } from './azalea-layout.mjs';
import { createGoldenrodWorld } from './goldenrod-world.mjs';
import { GOLDENROD_LAYOUT, isGoldenrodWalkable, moveInGoldenrod, safeGoldenrodPosition, ROUTE36_GATE, route36GateCoordinates, isRoute36GateClear, heightAt as goldenrodHeight } from './goldenrod-layout.mjs';
import { createEcruteakWorld } from './ecruteak-world.mjs';
import { ECRUTEAK_LAYOUT, isEcruteakWalkable, moveInEcruteak, safeEcruteakPosition, heightAt as ecruteakHeight } from './ecruteak-layout.mjs';
import { INTERIORS, isInteriorWalkable, safeInteriorPosition, moveInInterior } from './ecruteak-interiors.mjs';
import {createOlivineWorld} from './olivine-world.mjs';
import {OLIVINE_LAYOUT,isOlivineWalkable,moveInOlivine,safeOlivinePosition,heightAt as olivineHeight,isWildlifeWalkable as isOlivineWildlifeWalkable} from './olivine-layout.mjs';
import {WHIRL_INTERIORS,isWhirlInteriorWalkable,whirlInteriorWaterAt,safeWhirlInteriorPosition,moveInWhirlInterior,interiorHeightAt} from './whirl-interiors.mjs';
import {createWhirlCaveWorld} from './whirl-cave-world.mjs';
import {createMahoganyWorld} from './mahogany-world.mjs';
import {MAHOGANY_LAYOUT,isMahoganyWalkable,moveInMahogany,safeMahoganyPosition,heightAt as mahoganyHeight,isWildlifeWalkable as isMahoganyWildlifeWalkable} from './mahogany-layout.mjs';
import {createIceWorld} from './ice-world.mjs';
import {createBlackthornWorld} from './blackthorn-world.mjs';
import {BLACKTHORN_LAYOUT,isBlackthornWalkable,moveInBlackthorn,safeBlackthornPosition,heightAt as blackthornHeight} from './blackthorn-layout.mjs';
import {createDragonDenWorld} from './dragon-den-world.mjs';
import {DRAGON_DEN_LAYOUT,isDragonDenWalkable,moveInDragonDen,safeDragonDenPosition,heightAt as dragonDenHeight,isWildlifeWalkable as isDragonDenWildlifeWalkable,waterHeightAt as dragonDenWaterHeight} from './dragon-den-layout.mjs';
import {ICE_LAYOUT,isIceWalkable,moveInIce,safeIcePosition,heightAt as iceHeight} from './ice-layout.mjs';
import { buildJourneyWorld, getJourneyLayout, isJourneyRegion, isJourneyWalkable, isJourneyWater, moveInJourney, safeJourneyPosition } from './journey-worlds.mjs';
import { WORLD_REGIONS, getJourneyExits } from './world-map.mjs';
import {ROUTE36_NORTH_GATE,isRoute36NorthGateClear,moveWithRoute36Closure} from './route36-blocker.mjs';
import { createJourneyGuides } from './journey-guides.mjs';
import { JOHTO_FIELD_STYLE } from './environment-style.mjs';
import { createRoamer, updateRoamer, reserveRoamer, releaseRoamer, snapshotRoamer } from './wildlife-roaming.mjs';
import {selectWildlifeConfigs,rollWildShiny} from './wild-encounter-rules.mjs';
import {investigationsIn} from './habitat-distribution.mjs';
import {investigationInfo,investigationConfigs,investigationMatches} from './rare-investigations.mjs';
import {createHabitatProps} from './habitat-props.mjs';
import {BEAST_FIELD_ANCHORS} from './habitat-ecology.mjs';
import {TOGEPI_MEETING} from './acquisition-props.mjs';
import {FIELD_SUPPLY_DESCRIPTORS,createFieldSupplyProps} from './field-supply-props.mjs';
export { THREE };

const TAU = Math.PI * 2;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const smooth = (a, b, t) => THREE.MathUtils.lerp(a, b, 1 - Math.exp(-t));
const NATIVE_AREAS = Object.freeze({
  blackthorn:{layout:BLACKTHORN_LAYOUT,walkable:isBlackthornWalkable,move:moveInBlackthorn,safe:safeBlackthornPosition,height:blackthornHeight,maxWildlife:12,zoom:72,distance:28,pitch:.64,yaw:.30},
  dragon_den:{layout:DRAGON_DEN_LAYOUT,walkable:isDragonDenWalkable,move:moveInDragonDen,safe:safeDragonDenPosition,height:dragonDenHeight,maxWildlife:7,zoom:58,distance:34,pitch:.74,yaw:0},
  mahogany:{layout:MAHOGANY_LAYOUT,walkable:isMahoganyWalkable,move:moveInMahogany,safe:safeMahoganyPosition,height:mahoganyHeight,maxWildlife:12,zoom:72,distance:28,pitch:.64,yaw:.30},
  ice_path:{layout:ICE_LAYOUT,walkable:isIceWalkable,move:moveInIce,safe:safeIcePosition,height:iceHeight,maxWildlife:7,zoom:56,distance:29,pitch:.74,yaw:0},
  whirl:{layout:OLIVINE_LAYOUT,walkable:isOlivineWalkable,move:moveInOlivine,safe:safeOlivinePosition,height:olivineHeight,maxWildlife:12,zoom:72,distance:28,pitch:.64,yaw:.30},
  wakaba: { layout: COASTAL_LAYOUT, walkable: isCoastalWalkable, move: moveInCoastal, safe: safeCoastalPosition, height: coastalHeight, maxWildlife: 12, zoom: 72, distance: 27, pitch: .64, yaw: .30 },
  violet: { layout: VIOLET_LAYOUT, walkable: isVioletWalkable, move: moveInViolet, safe: safeVioletPosition, height: violetHeight, maxWildlife: 12, zoom: 72, distance: 27, pitch: .64, yaw: .30 },
  ruins_alph: { layout: ALPH_LAYOUT, walkable: isAlphWalkable, move: moveInAlph, safe: safeAlphPosition, height: alphHeight, maxWildlife: 7, zoom: 44, distance: 25, pitch: .73, yaw: 0 },
  ilex: { layout: AZALEA_LAYOUT, walkable: isAzaleaWalkable, move: moveInAzalea, safe: safeAzaleaPosition, height: azaleaHeight, maxWildlife: 12, zoom: 72, distance: 26, pitch: .64, yaw: .30 },
  goldenrod: { layout: GOLDENROD_LAYOUT, walkable: isGoldenrodWalkable, move: moveInGoldenrod, safe: safeGoldenrodPosition, height: goldenrodHeight, maxWildlife: 12, zoom: 72, distance: 28, pitch: .64, yaw: .30 },
  ecruteak: { layout: ECRUTEAK_LAYOUT, walkable: isEcruteakWalkable, move:moveInEcruteak, safe:safeEcruteakPosition, height:ecruteakHeight, maxWildlife:12, zoom:72, distance:27, pitch:.64, yaw:.30 },
});
const PALETTES = {
  blackthorn:{sky:0xb9cbbd,fog:0xb9cbbd,ground:0x8ea087,path:0xc2bea6,leaf:0x638474,accent:0x91ced3,sun:0xffefd1},
  dragon_den:{sky:0x2b4955,fog:0x2b4955,ground:0x829c99,path:0xa8b6a9,leaf:0x6b8a8b,accent:0xa0dce1,sun:0xd0e6dc},
  mahogany:{sky:0xb9cfbf,fog:0xb9cfbf,ground:0x87a47f,path:0xc5bf9c,leaf:0x557e6a,accent:0xc88577,sun:0xffdfa8},
  ice_path:{sky:0x385463,fog:0x385463,ground:0xadc3c6,path:0xc1d5d5,leaf:0x8facb6,accent:0xb9e7f1,sun:0xc9ecf5},
  dawn: { sky: 0x9bb7b0, fog: 0xadc4b8, ground: 0x69896c, path: 0xc6b58d, leaf: 0x416c57, accent: 0xe4d39c, sun: 0xffd4a1 },
  wakaba: { sky: 0xc4ded7, fog: 0xc4ded7, ground: 0x85b575, path: 0xe7ca90, leaf: 0x62965d, accent: 0x80e4ed, sun: 0xfff0cb },
  violet: { sky: 0xb9d0c3, fog: 0xb9d0c3, ground: 0x83ae6e, path: 0xdad3b8, leaf: 0x57855c, accent: 0xb8c2db, sun: 0xffe9c4 },
  ruins_alph: { sky: 0x243d35, fog: 0x344b3f, ground: 0x919e8d, path: 0xb5baa4, leaf: 0x546e58, accent: 0xc7d6a2, sun: 0xdce1b7 },
  ilex: { sky: 0xacc4ad, fog: 0xacc4ad, ground: 0x759c65, path: 0xb8ac86, leaf: 0x477550, accent: 0xa9f7a3, sun: 0xffefd1 },
  goldenrod: { sky: 0xbdcdb8, fog: 0xbdcdb8, ground: 0x86ad6b, path: 0xd1bd91, leaf: 0x608f5e, accent: 0xe9d59b, sun: 0xffdfa8 },
  ecruteak: { sky: 0xd5b9a6, fog: 0xd5b9a6, ground: 0x9f9977, path: 0xdbceb5, leaf: 0xb07943, accent: 0xffd875, sun: 0xffd9a3 },
  whirl: { sky: 0xa3c6d4, fog: 0xa3c6d4, ground: 0x6b8190, path: 0xbcc4ba, leaf: 0x658f8b, accent: 0x8eeaff, sun: 0xd9f7ff },
  silver: { sky: 0xc5d4dc, fog: 0xc5d4dc, ground: 0x8f9c97, path: 0xcdd0bd, leaf: 0x4c746d, accent: 0xd7ecff, sun: 0xf7f2e1 },
};
const LANDMARKS = {
  dawn: [ ['guide', -3.5, 1, '항구 안내인'], ['rest', -10, -3, '쉬어 가는 집'], ['forest', 1.5, -19, '연두마을 방면 숲길'] ],
  wakaba: [ ['research', 55, -4.9, '공박사 연구소'], ['chart', 47, 19, '바닷길 해도'] ],
  ilex: [ ['shrine', ...AZALEA_LAYOUT.storySites.shrine, '시간의 사당'], ['past', ...AZALEA_LAYOUT.storySites.past, '과거의 뿌리'], ['present', ...AZALEA_LAYOUT.storySites.present, '현재의 샘'], ['future', ...AZALEA_LAYOUT.storySites.future, '미래의 묘목'] ],
  ecruteak: [ ['ash', ...ECRUTEAK_LAYOUT.storySites.ash, '불탄탑의 재'], ['thunder', ...ECRUTEAK_LAYOUT.storySites.thunder, '번개의 흔적'], ['fire', ...ECRUTEAK_LAYOUT.storySites.fire, '불꽃의 흔적'], ['purify', ...ECRUTEAK_LAYOUT.storySites.purify, '정화의 흔적'], ['beacon', ...ECRUTEAK_LAYOUT.storySites.beacon, '기억의 봉화'], ['tower', ...ECRUTEAK_LAYOUT.storySites.tower, '방울탑의 기억'] ],
  whirl:[['current',5,18,'해류 관측대']],
  silver: [ ['shelter', -11, 7, '은빛산 쉼터'], ['summit', 0, -11, '별빛 전망대'] ],
};
const WILDLIFE = {
  dawn: [],
  wakaba: [],
  ilex: [ [165, -9, 6], [167, 10, -7], [177, -11, -15] ],
  ecruteak: [],
  whirl: [ [170, -8, 6], [222, 11, -10], [226, 8, 11] ],
  silver: [ [215, 8, -4], [220, -9, 3], [246, -6, -15] ],
};

/** Self-contained Johto viewport. It never reads or writes either save slot. */
export class JohtoScene {
  constructor(canvas, { onInteract, onError } = {}) {
    if (!canvas) throw new Error('성도 탐험 화면을 찾을 수 없습니다.');
    this.canvas = canvas;
    this.onInteract = onInteract;
    this.onError = onError;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(PALETTES.wakaba.sky);
    this.scene.fog = new THREE.Fog(PALETTES.wakaba.fog, 40, 110);
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.15, 180);
    this.camera.position.set(0, 23, 41);
    this.focus = new THREE.Vector3(0, 1, 12);
    this.hemi = new THREE.HemisphereLight(0xe3f5ff, 0x7d8067, 2.7);
    this.sun = new THREE.DirectionalLight(0xffedc6, 3.0);
    this.sun.position.set(-22, 40, 20);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);this.quality='auto';this.autoQualityReduced=false;
    Object.assign(this.sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 100 });
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.06;
    this.rim = new THREE.DirectionalLight(0xbfe8ff, 1.2);
    this.rim.position.set(20, 10, -24);
    this.scene.add(this.hemi, this.sun, this.sun.target, this.rim);
    this.level = new THREE.Group();
    this.actors = new THREE.Group();
    this.markers = new THREE.Group();
    this.cueGroup = new THREE.Group();
    this.memoryGroup = new THREE.Group();
    this.scene.add(this.level, this.actors, this.markers, this.cueGroup, this.memoryGroup);
    this.player = new THREE.Group();
    this.player.position.set(0, 0, 14);
    this.actors.add(this.player);
    this.geometryPool = new Map();
    this.materialPool = new Map();
    this.regionalResources = new Set();
    this.markerResources = new Set();
    this.travelPortals = [];
    this.cueResources = new Set();
    this.solids = [];
    this.wildlife = [];
    this.beastLoads = new Map();
    this.wildlifeLoads = new Map();
    this.wildlifeRespawns = new Map();
    this.togepiModel=null;this.togepiLoad=null;this.combatPresentation=null;this.fieldSupplyProps=null;this.fieldSupplyRecords=[];
    this.sudowoodoModel=null;this.sudowoodoLoad=null;this.sudowoodoEpoch=0;this.sudowoodoReserved=false;this.sudowoodoShiny=null;
    this.timeOfDay = 'day';this.cameraSensitivity=1;this.delegateTouchControls=false;
    this.journeyProps = null;
    this.journeyGuides=null;this._navigationTarget=null;
    this.coastalProps = null;
    this.violetProps = null;
    this.alphProps = null;
    this.azaleaProps = null;
    this.goldenrodProps = null;
    this.ecruteakProps = null;
    this.blackthornProps=null;this.dragonDenProps=null;this.blackthornVisitCount=0;this.blackthornHabitatCycle=0;this.dragonModel=null;this.dragonMaterials=new Set();this.dragonEpoch=0;this.dragonState={active:false,elapsed:0,loading:false};
    this.mahoganyProps=null;this.iceProps=null;this.mahoganyVisitCount=0;this.mahoganyHabitatCycle=0;this.redModel=null;this.redMaterials=new Set();this.redEpoch=0;this.redState={active:false,elapsed:0,loading:false};
    this.redGyaradosModel=null;this.redGyaradosLoad=null;this.redGyaradosEpoch=0;this.redGyaradosReserved=false;
    this.olivineProps=null;this.whirlCaveProps=null;this._caveSpace='field';this.caveAnchor=null;this.caveOrbit=null;this.caveFieldVisibility=new Map();this.whirlVisitCount=0;this.whirlHabitatCycle=0;this.lugiaModel=null;this.lugiaMaterials=new Set();this.lugiaEpoch=0;this.lugiaState={active:false,elapsed:0,loading:false};
    this._towerSpace = 'field';this.towerAnchor = null;this.towerOrbit = null;this.towerFieldVisibility = new Map();
    this.hoohModel = null;this.hoohMaterials = new Set();this.hoohEpoch = 0;this.hoohState = {active:false,elapsed:0,loading:false};
    this.echoModel = null;
    this.echoMaterials = new Set();
    this.echoEpoch = 0;
    this.echoState = { active: false, elapsed: 0, phase: 0, loading: false };
    this.instancedBatches = [];
    this.animations = [];
    this.keys = new Set();
    this.input = { x: 0, z: 0 };
    this.orbit = { yaw: 0, pitch: 0.67, distance: 29 };
    this.pointers = new Map();
    this.oldTouchAction = canvas.style.touchAction;
    canvas.style.touchAction = 'none';
    this.elapsed = 0;
    this.legendSpaces=new LegendRealmScene(this);
    this.epoch = 0;
    this.partnerEpoch = 0;
    this.encounterEpoch = 0;
    this.disposed = false;
    this.reducedMotion = false;
    this.region = 'wakaba';
    this.arrivalSequence = new ArrivalSequence(this);
    this.errors = [];
    this.playerRing = this.ring(this.actors, 0, 14, 0.68, 0.84, 0xffe6a4, 0.55, 0.045);
    this._keydown = event => {
      if (this.disposed || this.arrival.active || /INPUT|TEXTAREA|SELECT/.test(event.target?.tagName) || event.target?.isContentEditable) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight'].includes(event.code)) {
        this.keys.add(event.code);
        if (document.activeElement === canvas || event.code.startsWith('Arrow')) event.preventDefault();
      }
      if (event.code === 'KeyE' && !event.repeat && this.onInteract) {
        const nearest = this.interactables.slice().sort((a, b) => this.distanceTo(a) - this.distanceTo(b))[0];
        if (nearest && this.distanceTo(nearest) < nearest.radius) this.onInteract(nearest);
      }
    };
    this._keyup = event => this.keys.delete(event.code);
    this._blur = () => { this.keys.clear(); this.setMove(0, 0); };
    this._resize = () => this.resize();
    this._pointerdown = event => {
      if(this.delegateTouchControls&&event.pointerType==='touch')return;
      if (this.arrival.active) return;
      if (event.button !== 0 && event.pointerType !== 'touch') return;
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      try { canvas.setPointerCapture(event.pointerId); } catch { /* A detached viewport cannot capture a pointer. */ }
      if (this.pointers.size === 2) { const values = [...this.pointers.values()]; this.pinchDistance = Math.hypot(values[0].x - values[1].x, values[0].y - values[1].y); }
    };
    this._pointermove = event => {
      if(this.delegateTouchControls&&event.pointerType==='touch')return;
      if (this.arrival.active) return;
      const old = this.pointers.get(event.pointerId); if (!old) return;
      const dx = event.clientX - old.x, dy = event.clientY - old.y;
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (this.pointers.size === 2) {
        const values = [...this.pointers.values()], distance = Math.hypot(values[0].x - values[1].x, values[0].y - values[1].y);
        if (this.pinchDistance > 8 && distance > 8) this.orbit.distance = clamp(this.orbit.distance * this.pinchDistance / distance, 18, NATIVE_AREAS[this.region]?.zoom || 40);
        this.pinchDistance = distance;
      } else {
        this.orbit.yaw -= dx * 0.005 * this.cameraSensitivity;
        this.orbit.pitch = clamp(this.orbit.pitch + dy * 0.003, 0.27, 1.18);
      }
    };
    this._pointerup = event => { if(this.delegateTouchControls&&event.pointerType==='touch')return; this.pointers.delete(event.pointerId); this.pinchDistance = null; };
    this._wheel = event => { event.preventDefault(); if (this.arrival.active) return; this.orbit.distance = clamp(this.orbit.distance * Math.exp(event.deltaY * 0.001), 18, NATIVE_AREAS[this.region]?.zoom || 40); };
    window.addEventListener('keydown', this._keydown);
    window.addEventListener('keyup', this._keyup);
    window.addEventListener('blur', this._blur);
    window.addEventListener('resize', this._resize);
    canvas.addEventListener('pointerdown', this._pointerdown);
    canvas.addEventListener('pointermove', this._pointermove);
    canvas.addEventListener('pointerup', this._pointerup);
    canvas.addEventListener('pointercancel', this._pointerup);
    canvas.addEventListener('lostpointercapture', this._pointerup);
    canvas.addEventListener('wheel', this._wheel, { passive: false });
    this.resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(this._resize) : null;
    this.resizeObserver?.observe(canvas.parentElement || canvas);
    this.resize();
  }

  async init({ resources, kantoResources, species = [], region = this.region, storyProgress = this.storyProgress, reducedMotion = this.reducedMotion, timeOfDay = this.timeOfDay } = {}) {
    if (!resources?.create) throw new Error('성도 포켓몬 자료를 먼저 불러와 주세요.');
    const {World}=await import('../../src/world.mjs');this.sharedWorldQuality=World.prototype;this.setQuality(this.quality||'auto');
    this.resources = resources;
    this.kantoResources = kantoResources;
    this.species = new Map((Array.isArray(species) ? species : [...species.values()]).map(row => [Number(row.id), row]));
    // Seed the first world's state without running sync/load hooks against the
    // constructor's default region. setRegion owns those hooks for this region.
    this.storyProgress = storyProgress || {};
    this.reducedMotion = Boolean(reducedMotion);
    this.timeOfDay = timeOfDay === 'night' ? 'night' : 'day';
    this.setRegion(region);
    return this;
  }

  async prepareFirstFrame() {
    const epoch = this.epoch;
    return prepareStartupRender(this.renderer, this.scene, this.camera, { isCurrent: () => this.epoch === epoch });
  }

  get targetScenery(){return this.level;}
  get navigationTarget(){return this._navigationTarget;}
  setNavigationTarget(id=null){if(id!==null&&typeof id!=='string')return false;if(!this.journeyGuides){if(id!==null)return false;this._navigationTarget=null;return true;}if(!this.journeyGuides.setTarget(id))return false;this._navigationTarget=id;return true;}
  get playerPosition() { return { x: this.player.position.x, z: this.player.position.z }; }
  get towerSpace() { return this.region === 'ecruteak' ? this._towerSpace : 'field'; }
  get caveSpace(){return this.region==='whirl'?this._caveSpace:'field';}
  get caveState(){return Object.freeze({space:this.caveSpace,name:WHIRL_INTERIORS[this.caveSpace]?.name||'담청·바다·섬',exteriorAnchor:this.caveAnchor?Object.freeze({...this.caveAnchor}):null,transient:true});}
  get habitatCycle(){return this.region==='blackthorn'?this.blackthornHabitatCycle:this.region==='mahogany'?this.mahoganyHabitatCycle:this.region==='whirl'?this.whirlHabitatCycle:null;}
  get dragonMemory(){return Object.freeze({active:Boolean(this.dragonState.active),elapsed:this.dragonState.elapsed,loading:Boolean(this.dragonState.loading),visible:Boolean(this.dragonModel?.visible),region:this.dragonState.region||null,visualOnly:true,capturable:false,unlocks:false});}
  get redMemory(){return Object.freeze({active:Boolean(this.redState.active),elapsed:this.redState.elapsed,loading:Boolean(this.redState.loading),visible:Boolean(this.redModel?.visible),visualOnly:true,capturable:false,unlocks:false});}
  get lugiaMemory(){return Object.freeze({active:Boolean(this.lugiaState.active),elapsed:this.lugiaState.elapsed,loading:Boolean(this.lugiaState.loading),visible:Boolean(this.lugiaModel?.visible),visualOnly:true,capturable:false,unlocks:false});}
  get legendRealm(){return this.legendSpaces?.state||null;}
  enterLegendRealm(id,options){return this.legendSpaces.enter(id,options);}
  leaveLegendRealm(options){return this.legendSpaces.leave(options);}
  get expeditionPosition() { if(this.legendSpaces?.exteriorPosition)return {...this.legendSpaces.exteriorPosition};if(this.legendRoom)return {...this.legendRoom.anchor};if(this.caveSpace!=='field'&&this.caveAnchor)return {...this.caveAnchor};return this.towerSpace !== 'field' && this.towerAnchor ? {...this.towerAnchor} : this.playerPosition; }
  get towerState() { return Object.freeze({space:this.towerSpace,name:INTERIORS[this.towerSpace]?.name||'인주·단풍숲',exteriorAnchor:this.towerAnchor?Object.freeze({...this.towerAnchor}):null,transient:true}); }
  get hoohMemory() { return Object.freeze({active:Boolean(this.hoohState.active),elapsed:this.hoohState.elapsed,loading:Boolean(this.hoohState.loading),visible:Boolean(this.hoohModel?.visible),visualOnly:true,capturable:false,unlocks:false}); }
  get arrival() { return this.arrivalSequence.status; }
  get nativeWorld() { return this.legendSpaces?.world||(this.region==='blackthorn'?this.blackthornProps:this.region==='dragon_den'?this.dragonDenProps:this.region==='mahogany'?this.mahoganyProps:this.region==='ice_path'?this.iceProps:this.region === 'wakaba' ? this.coastalProps : this.region === 'violet' ? this.violetProps : this.region === 'ruins_alph' ? this.alphProps : this.region === 'ilex' ? this.azaleaProps : this.region === 'goldenrod' ? this.goldenrodProps : this.region === 'ecruteak' ? this.ecruteakProps : this.region==='whirl'?(this.caveSpace==='field'?this.olivineProps:this.whirlCaveProps):null); }
  get timeEcho() { return Object.freeze({ active: Boolean(this.echoState?.active), elapsed: this.echoState?.elapsed || 0, phase: this.echoState?.phase || 0, loading: Boolean(this.echoState?.loading), visible: Boolean(this.echoModel?.visible), visualOnly: true, capturable: false }); }
  startArrival(options = {}) { if(this.journeyGuides)this.journeyGuides.root.visible=false;return this.arrivalSequence.start(options); }
  skipArrival() { return this.arrivalSequence.skip(); }
  cancelArrival() { return this.arrivalSequence.cancel(); }
  get interactables() {
    if(this.legendRoom)return [];
    if (this.arrival.active || this.movementLocked) return [];
    if(this.legendRealm)return this.legendSpaces.interactions();
    const legendGates=this.legendSpaces?.fieldGates()||[];
    if (this.towerSpace !== 'field') return [...legendGates,...this.getTowerInteractions()];
    if(this.caveSpace!=='field')return [...legendGates,...this.getCaveInteractions()];
    const doors = this.region === 'ecruteak' ? ECRUTEAK_LAYOUT.towers.map(t=>({id:`tower-${t.id}`,towerId:t.id,space:t.id,kind:'tower',typeId:'tower',region:'ecruteak',x:t.door.x,z:t.door.z,point:[t.door.x,t.door.z],radius:3.4,title:t.name,actionLabel:`${t.name} 안으로`,label:`탑 입구 · ${t.name}`})) : [];
    const routes = getTravelPortals(this.region);
    const points = (LANDMARKS[this.region] || []).filter(([id]) => !routes.some(route => route.id === id)).map(([id, x, z, title]) => ({ id, x, z, title, kind: this.region === 'dawn' || this.region === 'wakaba' && id === 'research' ? 'service' : 'landmark', radius: 3.2, ...(this.region === 'wakaba' && id === 'research' ? { actionLabel: '연구소 이용', label: '안내 · 공박사 연구소' } : {}) }));
    const inscriptions = (NATIVE_AREAS[this.region]?.layout.inscriptions || []).map(value => ({ ...value, kind: 'inscription', typeId: 'inscription', region: this.region, point: [value.x, value.z], actionLabel: '문양 읽기', label: `유적 관찰 · ${value.title}` }));
    const echo = this.region === 'ilex' ? [{ id: 'celebi-time-echo', kind: 'time-echo', typeId: 'time-echo', region: 'ilex', x: -50, z: -30, point: [-50, -30], radius: 4, title: '사당 · 시간의 잔상', actionLabel: '시간의 잔상 보기', label: '사당 관찰 · 시간의 잔상', visualOnly: true }] : [];
    return [...legendGates,...points, ...this.getTownServices(), ...inscriptions, ...echo, ...doors, ...this.getDragonInteractions(), ...this.getCaveInteractions(), ...routes, ...getJourneyExits(this.region).filter(exit=>this.canUseFieldRoute(exit)), ...this.getBlockedRouteInteractions(), ...this.getTogepiInteractions(), ...this.getSudowoodoInteractions(), ...this.getFieldSupplies(), ...this.getInvestigationInteractions(), ...this.getFieldWildlife()];
  }
  getRedInteractions(){
    if(this.disposed||this.region!=='mahogany'||!redGyaradosAvailable(this.storyProgress||{})||this.redGyaradosReserved||!this.redGyaradosModel?.visible)return [];
    return [Object.freeze({id:RED_GYARADOS_KEY,key:RED_GYARADOS_KEY,speciesId:130,uniqueEncounterId:'redGyarados',oneOffEncounterId:'redGyarados',shiny:true,kind:'wild',typeId:'wild',region:'mahogany',x:4,z:3,point:Object.freeze([4,3]),fieldPoint:Object.freeze([4,-8]),medium:'water',radius:4,title:'붉은 갸라도스',actionLabel:'붉은 갸라도스 만나기',label:'고정 조우 · 붉은 갸라도스'})];
  }
  getTogepiInteractions(){
    if(this.disposed||this.region!=='violet'||!this.togepiModel?.visible||getSpecialAcquisitionState(this.storyProgress||{}).togepi.status!=='unclaimed')return [];
    const {key,region,point,radius}=TOGEPI_MEETING;
    return [Object.freeze({id:key,key,kind:'togepi-gift',typeId:'togepi-gift',shiny:this.togepiShiny,region,x:point[0],z:point[1],point,radius,title:'마을길의 토게피',actionLabel:'토게피에게 손 내밀기',label:'만남 · 토게피'})];
  }
  getSudowoodoInteractions(){
    if(this.disposed||this.arrival.active||this.movementLocked||this.region!=='goldenrod'||this.towerSpace!=='field'||this.caveSpace!=='field'||!sudowoodoAvailable(this.storyProgress||{})||this.sudowoodoReserved||!this.sudowoodoModel?.visible)return [];
    const point=Object.freeze([...sudowoodoEncounterPoint(this.storyProgress||{})]),reunion=!sudowoodoRoadBlocked(this.storyProgress||{});
    return [Object.freeze({id:SUDOWOODO_KEY,key:SUDOWOODO_KEY,speciesId:185,uniqueEncounterId:'sudowoodo',oneOffEncounterId:'sudowoodo',shiny:Boolean(this.sudowoodoModel.userData.shiny),kind:'sudowoodo',typeId:'sudowoodo',region:'goldenrod',x:point[0],z:point[1],point,fieldPoint:point,medium:'ground',radius:3.4,title:reunion?'다시 찾아온 꼬지모':'움직이는 나무 · 꼬지모',actionLabel:reunion?'꼬지모와 다시 만나기':'물뿌리개로 살펴보기',label:reunion?'공원 동쪽 · 꼬지모 재회':'고정 조우 · 꼬지모'})];
  }
  getDragonInteractions(){const p=this.region==='blackthorn'?[5,-21]:this.region==='dragon_den'?[0,-17]:null;return p?[{id:'dragon-blue-memory',kind:'dragon-memory',typeId:'dragon-memory',region:this.region,x:p[0],z:p[1],point:p,radius:4,title:'푸른 숨결의 잔상',actionLabel:'푸른 숨결 관찰',label:'용의 기억 · 푸른 숨결',visualOnly:true}]:[];}
  getTownServices() {
    if(this.region==='blackthorn')return BLACKTHORN_LAYOUT.centers.map(c=>({id:c.id,kind:'service',typeId:'service',region:'blackthorn',x:c.x,z:c.z,point:[c.x,c.z],radius:3.2,title:c.name,actionLabel:'회복과 보급',label:`쉼터 · ${c.name}`}));
    if(this.region==='mahogany')return MAHOGANY_LAYOUT.centers.map(c=>({id:c.id,kind:'service',typeId:'service',region:'mahogany',x:c.x,z:c.z,point:[c.x,c.z],radius:3.2,title:c.name,actionLabel:'회복과 보급',label:`쉼터 · ${c.name}`}));
    if(this.region==='whirl')return this.caveSpace==='field'?OLIVINE_LAYOUT.centers.map(c=>({id:c.id,kind:'service',typeId:'service',region:'whirl',x:c.x,z:c.z,point:[c.x,c.z],radius:3.2,title:c.name,actionLabel:'회복과 보급',label:`쉼터 · ${c.name}`})):[];
    if (this.region === 'wakaba') return [{ id: 'coastal-center', kind: 'service', typeId: 'service', region: 'wakaba', x: -56, z: 7.3, point: [-56, 7.3], radius: 3.2, title: '무궁 포켓몬센터', actionLabel: '회복과 보급', label: '쉼터 · 무궁 포켓몬센터' }];
    if (this.region === 'violet') return [{ id: 'violet-center', kind: 'service', typeId: 'service', region: 'violet', x: 47, z: 5.4, point: [47, 5.4], radius: 3.2, title: '도라지 포켓몬센터', actionLabel: '회복과 보급', label: '쉼터 · 도라지 포켓몬센터' }];
    if (this.region === 'ilex') return [{ id: 'azalea-center', kind: 'service', typeId: 'service', region: 'ilex', x: 62, z: 2.8, point: [62, 2.8], radius: 3.2, title: '고동 포켓몬센터', actionLabel: '회복과 보급', label: '쉼터 · 고동 포켓몬센터' }];
    if (this.region === 'goldenrod') return [{ id: 'goldenrod-center', kind: 'service', typeId: 'service', region: 'goldenrod', x: -57, z: 45.4, point: [-57, 45.4], radius: 3.2, title: '금빛 포켓몬센터', actionLabel: '회복과 보급', label: '쉼터 · 금빛 포켓몬센터' }];
    if (this.region === 'ecruteak' && this.towerSpace === 'field') return [{ id: 'ecruteak-center', kind: 'service', typeId: 'service', region: this.region, x: -38, z: 38.2, point: [-38, 38.2], radius: 3.2, title: '인주 포켓몬센터', actionLabel: '회복과 보급', label: '쉼터 · 인주 포켓몬센터' }];
    if (!isJourneyRegion(this.region) || WORLD_REGIONS[this.region]?.type !== 'town') return [];
    return (getJourneyLayout(this.region).buildings || []).filter(building => building.kind === 'center').map((building, index) => {
      const x = building.x, z = building.z + building.depth / 2 + 1;
      return { id: `${this.region}-center-${index}`, kind: 'service', typeId: 'service', region: this.region, x, z, point: [x, z], radius: 3.2, title: '포켓몬센터', actionLabel: '회복과 보급', label: '쉼터 · 포켓몬센터' };
    });
  }
  distanceTo(point) { return Math.hypot(point.x - this.player.position.x, point.z - this.player.position.z); }
  resize() {
    if (this.disposed) return;
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width || this.canvas.clientWidth || 800));
    const height = Math.max(1, Math.round(rect.height || this.canvas.clientHeight || 600));
    this.renderer.setSize(width, height, false);
    this.compactPortrait = height > width;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }
  applyQuality(value){return this.sharedWorldQuality?.applyQuality.call(this,value);}
  setQuality(value){if(this.sharedWorldQuality)return this.sharedWorldQuality.setQuality.call(this,value);this.quality=value;this.autoQualityReduced=false;}
  setAutoQuality(reduced){return this.sharedWorldQuality?this.sharedWorldQuality.setAutoQuality.call(this,reduced):false;}
  setCameraSettings(settings={}){const camera=Number(typeof settings==='number'?settings:settings.camera);this.cameraSensitivity=Number.isFinite(camera)?clamp(camera,.2,3):1;this.orbit.pitch=clamp(this.orbit.pitch,.27,1.18);return this.cameraSensitivity;}
  setMove(x = 0, z = 0) { this.input.x = clamp(Number(x) || 0, -1, 1); this.input.z = clamp(Number(z) || 0, -1, 1); }
  setReducedMotion(value) { this.reducedMotion = Boolean(value); this.nativeWorld?.setReducedMotion?.(this.reducedMotion);this.journeyGuides?.setReducedMotion(this.reducedMotion); }
  setTimeOfDay(value = 'day') {
    this.timeOfDay = value === 'night' ? 'night' : 'day';
    this.applyLighting();
    this.nativeWorld?.setTimeOfDay?.(this.timeOfDay);
    // Fill newly eligible habitats without rerolling existing individuals.
    if(this.resources&&!this.disposed)this.wildlifeLoad=this.loadWildlife(this.epoch);
    return this.timeOfDay;
  }
  getCaveInteractions(){
    if(this.region!=='whirl')return [];
    if(this.caveSpace==='field'){const p=OLIVINE_LAYOUT.caveEntrance;return[{id:'whirl-cave',kind:'cave',typeId:'cave',region:'whirl',space:'field',x:p.x,z:p.z,point:[p.x,p.z],radius:3.4,title:'소용돌이섬 동굴',actionLabel:'소용돌이섬 동굴 안으로',label:'동굴 탐험 · 섬 안으로'}];}
    return WHIRL_INTERIORS[this.caveSpace].points.map(p=>({...p,kind:p.kind,typeId:p.kind,region:'whirl',space:this.caveSpace,point:[p.x,p.z],radius:3.4,title:p.action,actionLabel:p.action,label:`동굴 탐험 · ${p.action}`,visualOnly:p.kind==='lugia-memory'||p.kind==='cave-inscription'}));
  }
  enterWhirlCave(){
    const door=OLIVINE_LAYOUT.caveEntrance;if(this.disposed||this.region!=='whirl'||this.caveSpace!=='field'||this.encounter||this.arrival.active||this.movementLocked||this.distanceTo(door)>3.4)return{ok:false};
    this.caveAnchor=safeOlivinePosition(this.playerPosition);this.caveOrbit={...this.orbit};this.caveFieldVisibility.clear();
    for(const child of this.level.children)if(child!==this.olivineProps?.root&&child!==this.whirlCaveProps?.root){this.caveFieldVisibility.set(child,child.visible);child.visible=false;}
    return{ok:this.changeCaveSpace('cave'),kind:'enter',space:this.caveSpace};
  }
  changeCaveSpace(space,point){
    if(this.disposed||this.region!=='whirl'||!WHIRL_INTERIORS[space]||!this.caveAnchor)return false;
    this.cancelLugiaMemory();this.hidePokemon();this.clearCue();this._caveSpace=space;this.whirlCaveProps?.setReducedMotion(this.reducedMotion);this.olivineProps.root.visible=false;this.whirlCaveProps?.setSpace(space);this.keys.clear();this.setMove(0,0);
    this.markers.visible=true;this.memoryGroup.visible=true;this.cueGroup.visible=true;for(const actor of this.wildlife)actor.model.visible=false;
    this.orbit.distance=space==='sanctum'?29:32;this.orbit.pitch=.81;this.orbit.yaw=.02;const p=safeWhirlInteriorPosition(space,point?.x,point?.z);this.setPlayerPosition(p.x,p.z);this.setObjective(null);this.memoryKey='';this.setStoryProgress(this.storyProgress);this.applyLighting();return true;
  }
  leaveWhirlCave(){
    if(this.disposed||this.region!=='whirl'||this.caveSpace==='field'||this.encounter&&this.movementLocked)return{ok:false};
    const p=safeOlivinePosition(this.caveAnchor||OLIVINE_LAYOUT.caveEntrance);this.cancelLugiaMemory();this.hidePokemon();this.clearCue();this._caveSpace='field';this.olivineProps.root.visible=true;this.whirlCaveProps?.setSpace('field');
    for(const[child,visible]of this.caveFieldVisibility)child.visible=visible;this.caveFieldVisibility.clear();this.markers.visible=true;this.memoryGroup.visible=true;this.cueGroup.visible=true;
    if(this.caveOrbit)Object.assign(this.orbit,this.caveOrbit);this.caveOrbit=null;this.caveAnchor=null;this.keys.clear();this.setMove(0,0);this.setPlayerPosition(p.x,p.z);this.setObjective(null);this.memoryKey='';this.setStoryProgress(this.storyProgress);this.applyLighting();for(const a of this.wildlife)a.model.visible=!a.roamer.reserved&&a.roamer.cooldown<=0;return{ok:true,kind:'exit',space:'field'};
  }
  useCavePoint(id){
    const p=this.getCaveInteractions().find(v=>v.id===id);if(!p||this.distanceTo(p)>p.radius||this.movementLocked||this.lugiaMemory.active)return{ok:false};
    if(p.kind==='cave')return this.enterWhirlCave();
    if(p.kind==='cave-exit')return this.leaveWhirlCave();
    if(p.kind==='cave-deeper')return{ok:this.changeCaveSpace('sanctum'),kind:'cave-deeper',space:this.caveSpace};
    if(p.kind==='cave-return')return{ok:this.changeCaveSpace('cave',{x:0,z:-16}),kind:'cave-return',space:this.caveSpace};
    if(p.kind==='cave-inscription')return{ok:true,kind:'cave-inscription',space:this.caveSpace,title:p.action,body:p.bell==='west-bell'?'젖은 금속의 낮은 울림이 먼 바다로 번집니다. 종 아래에는 수많은 파도가 스친 자국이 남아 있습니다.':p.bell==='east-bell'?'폭포의 물보라 사이로 맑은 바람이 돌아옵니다. 동쪽 종에 맺힌 물방울이 은빛으로 반짝입니다.':'한 걸음 뒤에서는 폭포가 우렁차지만, 이 종 곁에서는 바다의 깊은 숨만 들립니다. 안쪽으로 이어지는 돌길에 고요한 빛이 번집니다.'};
    return{ok:p.kind==='lugia-memory',kind:'lugia-memory',space:this.caveSpace};
  }
  async startLugiaMemory(){
    const p=this.getCaveInteractions().find(v=>v.kind==='lugia-memory');if(this.disposed||this.legendRealm||this.region!=='whirl'||this.caveSpace!=='sanctum'||!p||this.distanceTo(p)>4||this.lugiaMemory.active||this.encounter||this.movementLocked||this.arrival.active||!this.resources?.create)return false;
    this.cancelLugiaMemory();const epoch=this.lugiaEpoch,regionEpoch=this.epoch;this.lugiaState={active:true,elapsed:0,loading:true};this.keys.clear();this.setMove(0,0);let model;const clones=new Set();
    try{model=await this.resources.create(249,{maxDimension:8,scale:1,grounded:false});if(this.disposed||epoch!==this.lugiaEpoch||regionEpoch!==this.epoch||this.caveSpace!=='sanctum'||!this.lugiaState.active){model.userData.release?.();return false;}
      this.poseLugiaMemory(model,0);model.updateMatrixWorld(true);const size=new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());model.scale.multiplyScalar(10.5/Math.max(size.x,size.y,size.z,.001));
      const mapped=new Map(),clone=o=>{if(!mapped.has(o)){const m=o.clone();m.transparent=true;m.opacity=0;m.depthWrite=false;m.alphaTest=.02;m.color?.lerp(new THREE.Color(0xbce7f3),.32);m.emissive?.set(0x86bad9);m.emissiveIntensity=.5;mapped.set(o,m);clones.add(m);}return mapped.get(o);};model.traverse(o=>{if(!o.isMesh)return;o.material=Array.isArray(o.material)?o.material.map(clone):clone(o.material);o.castShadow=false;o.receiveShadow=false;});
      model.name='lugia-visual-silver-water-memory';model.userData.visualOnly=true;model.visible=false;this.lugiaModel=model;this.lugiaMaterials=clones;this.actors.add(model);this.lugiaState.loading=false;return true;
    }catch(error){model?.userData.release?.();for(const m of clones)m.dispose();if(epoch===this.lugiaEpoch&&regionEpoch===this.epoch&&!this.disposed){this.cancelLugiaMemory();this.reportError(error,'은빛 날개의 잔상');}return false;}
  }
  poseLugiaMemory(model,dt){model.userData.update?.(this.reducedMotion?0:dt,{moving:false,action:'animation.lugia.air_idle'});model.userData.bones?.get('wings_open')?.scale.setScalar(1);}
  cancelLugiaMemory(){this.lugiaEpoch=(Number(this.lugiaEpoch)||0)+1;this.lugiaState={active:false,elapsed:0,loading:false};this.lugiaModel?.userData.release?.();this.lugiaModel=null;for(const m of this.lugiaMaterials||[])m.dispose();this.lugiaMaterials?.clear();this.whirlCaveProps?.setMemoryStrength(0);this.olivineProps?.setMemoryStrength(0);}
  updateLugiaMemory(dt){if(!this.lugiaState.active||this.lugiaState.loading)return;const t=this.lugiaState.elapsed=Math.min(7,this.lugiaState.elapsed+dt);if(t>=7){this.cancelLugiaMemory();this.lugiaState.elapsed=7;return;}const alpha=t>.75&&t<5.8?Math.sin((t-.75)/5.05*Math.PI)*.34:0;this.whirlCaveProps?.setMemoryStrength(alpha*2.4);if(!this.lugiaModel)return;this.lugiaModel.visible=alpha>.001;for(const m of this.lugiaMaterials)m.opacity=alpha;this.lugiaModel.position.set(0,1.6+(this.reducedMotion?0:Math.sin(t*.7)*.17),-11);this.lugiaModel.rotation.y=.15;this.poseLugiaMemory(this.lugiaModel,dt);}


  clearTogepi(){
    this.togepiLoad=null;
    this.togepiModel?.userData.release?.();
    this.togepiModel=null;
  }
  syncTogepi(){
    if(this.disposed||this.region!=='violet'||getSpecialAcquisitionState(this.storyProgress||{}).togepi.status!=='unclaimed'){
      this.clearTogepi();
      return;
    }
    if(this.togepiModel){
      this.togepiModel.visible=this.towerSpace==='field'&&this.caveSpace==='field';
      return;
    }
    if(this.togepiLoad||!this.resources?.create)return;
    this.togepiShiny??=rollWildShiny();
    const load=this.resources.create(175,{shiny:this.togepiShiny,maxDimension:2.6,scale:1});
    this.togepiLoad=load;
    load.then(model=>{
      if(this.togepiLoad!==load){model.userData.release();return;}
      const [x,z]=TOGEPI_MEETING.point;
      model.name=TOGEPI_MEETING.key;
      model.position.set(x,violetHeight(x,z),z);
      model.visible=this.towerSpace==='field'&&this.caveSpace==='field';
      this.togepiModel=model;
      this.actors.add(model);
    }).catch(error=>{if(this.togepiLoad===load)this.reportError(error,'마을길의 토게피');})
      .finally(()=>{if(this.togepiLoad===load)this.togepiLoad=null;});
  }
  clearSudowoodo(){
    this.sudowoodoEpoch=(Number(this.sudowoodoEpoch)||0)+1;
    const model=this.sudowoodoModel;this.sudowoodoModel=null;this.sudowoodoLoad=null;this.sudowoodoReserved=false;
    model?.removeFromParent();model?.userData.release?.();
  }
  syncSudowoodo(){
    if(this.disposed||this.region!=='goldenrod'||!sudowoodoAvailable(this.storyProgress||{})){
      if(this.sudowoodoModel||this.sudowoodoLoad||this.sudowoodoReserved)this.clearSudowoodo();
      return Promise.resolve(false);
    }
    if(this.sudowoodoModel){this.sudowoodoModel.visible=!this.sudowoodoReserved;return Promise.resolve(true);}
    if(this.sudowoodoLoad)return this.sudowoodoLoad;
    if(!this.resources?.create)return Promise.resolve(false);
    const recorded=this.storyProgress?.uniqueEncounters?.sudowoodo?.shiny;
    if(typeof recorded==='boolean')this.sudowoodoShiny=recorded;
    else if(typeof this.sudowoodoShiny!=='boolean')this.sudowoodoShiny=rollWildShiny();
    const epoch=this.epoch,generation=this.sudowoodoEpoch,shiny=this.sudowoodoShiny;
    const task=Promise.resolve().then(async()=>{
      let model;
      try{
        model=await this.resources.create(185,{shiny,maxDimension:5.5,scale:1.2});
        if(this.disposed||epoch!==this.epoch||generation!==this.sudowoodoEpoch||this.region!=='goldenrod'||!sudowoodoAvailable(this.storyProgress||{})){model.userData.release?.();return false;}
        model.name=SUDOWOODO_KEY;model.userData.uniqueEncounterId='sudowoodo';model.userData.oneOffEncounterId='sudowoodo';model.userData.visualOnly=false;
        this.sudowoodoModel=model;this.actors.add(model);this.updateSudowoodo(0);return true;
      }catch(error){
        model?.removeFromParent();model?.userData.release?.();
        if(!this.disposed&&epoch===this.epoch&&generation===this.sudowoodoEpoch&&sudowoodoAvailable(this.storyProgress||{}))this.reportError(error,'꼬지모');
        return false;
      }
    }).finally(()=>{if(this.sudowoodoLoad===task)this.sudowoodoLoad=null;});
    this.sudowoodoLoad=task;return task;
  }
  updateSudowoodo(dt){
    const model=this.sudowoodoModel;
    if(this.disposed||this.region!=='goldenrod'||!sudowoodoAvailable(this.storyProgress||{})){
      if(model||this.sudowoodoLoad||this.sudowoodoReserved)this.clearSudowoodo();
      return;
    }
    if(!model)return;
    model.visible=!this.sudowoodoReserved&&this.towerSpace==='field'&&this.caveSpace==='field';
    const [x,z]=sudowoodoEncounterPoint(this.storyProgress||{});
    model.position.set(x,goldenrodHeight(x,z)+.08,z);model.rotation.y=-.7;
    model.userData.update?.(this.sudowoodoReserved||this.reducedMotion?0:dt,{moving:false});
  }

  clearRedGyarados(){
    this.redGyaradosEpoch=(Number(this.redGyaradosEpoch)||0)+1;
    const model=this.redGyaradosModel;this.redGyaradosModel=null;this.redGyaradosLoad=null;this.redGyaradosReserved=false;
    model?.removeFromParent();model?.userData.release?.();
  }
  syncRedGyarados(){
    if(this.disposed||this.region!=='mahogany'||!redGyaradosAvailable(this.storyProgress||{})){
      if(this.redGyaradosModel||this.redGyaradosLoad||this.redGyaradosReserved)this.clearRedGyarados();
      return Promise.resolve(false);
    }
    if(this.redGyaradosModel){this.redGyaradosModel.visible=!this.redGyaradosReserved;return Promise.resolve(true);}
    if(this.redGyaradosLoad)return this.redGyaradosLoad;
    if(!this.kantoResources?.create)return Promise.resolve(false);
    const epoch=this.epoch,redEpoch=this.redGyaradosEpoch;
    const task=Promise.resolve().then(async()=>{
      let model;
      try{
        model=await this.kantoResources.create(130,{shiny:true,maxDimension:8,scale:1,grounded:false});
        if(this.disposed||epoch!==this.epoch||redEpoch!==this.redGyaradosEpoch||this.region!=='mahogany'||!redGyaradosAvailable(this.storyProgress||{})){model.userData.release?.();return false;}
        this.poseRedMemory(model,0);model.updateMatrixWorld(true);
        const size=new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());model.scale.multiplyScalar(8/Math.max(size.x,size.y,size.z,.001));
        model.name='mahogany-red-gyarados';model.userData.uniqueEncounterId='redGyarados';model.userData.shiny=true;model.userData.visualOnly=false;
        this.redGyaradosModel=model;this.actors.add(model);this.updateRedGyarados(0);return true;
      }catch(error){
        model?.removeFromParent();model?.userData.release?.();
        if(!this.disposed&&epoch===this.epoch&&redEpoch===this.redGyaradosEpoch&&redGyaradosAvailable(this.storyProgress||{}))this.reportError(error,'붉은 갸라도스');
        return false;
      }
    }).finally(()=>{if(this.redGyaradosLoad===task)this.redGyaradosLoad=null;});
    this.redGyaradosLoad=task;return task;
  }
  updateRedGyarados(dt){
    const model=this.redGyaradosModel;
    if(this.disposed||this.region!=='mahogany'||!redGyaradosAvailable(this.storyProgress||{})){
      if(model||this.redGyaradosLoad||this.redGyaradosReserved)this.clearRedGyarados();
      return;
    }
    if(!model)return;
    model.visible=!this.redGyaradosReserved;
    model.position.set(4,.1+(this.reducedMotion?0:Math.sin((this.elapsed||0)*.7)*.06),-8);model.rotation.y=.78;
    this.poseRedMemory(model,this.redGyaradosReserved?0:dt);
  }
  // Legacy workshop entry point stays inert; the lake now owns one real encounter.
  async startRedMemory(){return false;}

  poseRedMemory(model,dt){model.userData.update?.(this.reducedMotion?0:dt,{moving:false,action:'animation.gyarados.surface_water_idle'});}
  cancelRedMemory(){this.redEpoch=(Number(this.redEpoch)||0)+1;this.redState={active:false,elapsed:0,loading:false};this.redModel?.userData.release?.();this.redModel=null;for(const m of this.redMaterials||[])m.dispose();this.redMaterials?.clear();this.mahoganyProps?.setMemoryStrength(0);}
  updateRedMemory(dt){if(!this.redState.active||this.redState.loading)return;const t=this.redState.elapsed=Math.min(7,this.redState.elapsed+dt);if(t>=7){this.cancelRedMemory();this.redState.elapsed=7;return;}const alpha=t>.75&&t<5.8?Math.sin((t-.75)/5.05*Math.PI)*.66:0;this.mahoganyProps?.setMemoryStrength(alpha*2.4);if(!this.redModel)return;this.redModel.visible=alpha>.001;for(const m of this.redMaterials)m.opacity=alpha;this.redModel.position.set(4,.1+(this.reducedMotion?0:Math.sin(t*.7)*.12),-8);this.redModel.rotation.y=.78;this.poseRedMemory(this.redModel,dt);}


  async startDragonMemory(){
    const point=this.getDragonInteractions()[0];if(this.disposed||!['blackthorn','dragon_den'].includes(this.region)||!point||this.distanceTo(point)>4||this.dragonMemory.active||this.encounter||this.movementLocked||this.arrival.active||!this.kantoResources?.create)return false;
    this.cancelDragonMemory();const epoch=this.dragonEpoch,regionEpoch=this.epoch,region=this.region;this.dragonState={active:true,elapsed:0,loading:true,region};this.keys.clear();this.setMove(0,0);let model;const clones=new Set();
    try{model=await this.kantoResources.create(148,{maxDimension:7,scale:1,grounded:false});if(this.disposed||epoch!==this.dragonEpoch||regionEpoch!==this.epoch||this.region!==region||!this.dragonState.active){model.userData.release?.();return false;}
      this.poseDragonMemory(model,0);model.updateMatrixWorld(true);const size=new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());model.scale.multiplyScalar(8/Math.max(size.x,size.y,size.z,.001));
      const mapped=new Map(),clone=o=>{if(!mapped.has(o)){const m=o.clone();m.transparent=true;m.opacity=0;m.depthWrite=false;m.alphaTest=.02;m.color?.lerp(new THREE.Color(0xb5e4e2),.1);m.emissive?.set(0x5a9fae);m.emissiveIntensity=.25;mapped.set(o,m);clones.add(m);}return mapped.get(o);};model.traverse(o=>{if(!o.isMesh)return;o.material=Array.isArray(o.material)?o.material.map(clone):clone(o.material);o.castShadow=false;o.receiveShadow=false;});
      model.name='dragonair-visual-blue-breath-memory';model.userData.visualOnly=true;model.visible=false;this.dragonModel=model;this.dragonMaterials=clones;this.actors.add(model);this.dragonState.loading=false;return true;
    }catch(error){model?.userData.release?.();for(const m of clones)m.dispose();if(epoch===this.dragonEpoch&&regionEpoch===this.epoch&&!this.disposed){this.cancelDragonMemory();this.reportError(error,'푸른 숨결의 잔상');}return false;}
  }
  poseDragonMemory(model,dt){model.userData.update?.(this.reducedMotion?0:dt,{moving:false});}
  cancelDragonMemory(){this.dragonEpoch=(Number(this.dragonEpoch)||0)+1;this.dragonState={active:false,elapsed:0,loading:false};this.dragonModel?.userData.release?.();this.dragonModel=null;for(const m of this.dragonMaterials||[])m.dispose();this.dragonMaterials?.clear();this.blackthornProps?.setMemoryStrength(0);this.dragonDenProps?.setMemoryStrength(0);}
  updateDragonMemory(dt){if(!this.dragonState.active||this.dragonState.loading)return;const t=this.dragonState.elapsed=Math.min(7,this.dragonState.elapsed+dt);if(t>=7){this.cancelDragonMemory();this.dragonState.elapsed=7;return;}const alpha=t>.75&&t<5.8?Math.sin((t-.75)/5.05*Math.PI)*.66:0;this.nativeWorld?.setMemoryStrength?.(alpha*2.4);if(!this.dragonModel)return;this.dragonModel.visible=alpha>.001;for(const m of this.dragonMaterials)m.opacity=alpha;const den=this.dragonState.region==='dragon_den';this.dragonModel.position.set(den?DRAGON_DEN_LAYOUT.memory.x:16,(den?.46:4.8)+(this.reducedMotion?0:Math.sin(t*.7)*.18),den?DRAGON_DEN_LAYOUT.memory.z:-31);this.dragonModel.rotation.y=.65;this.poseDragonMemory(this.dragonModel,dt);}

  getTowerInteractions() {
    const room=INTERIORS[this.towerSpace];if(!room)return [];
    return room.points.map(p=>{const kind=p.kind==='exit'?'tower-exit':p.kind==='memory'?'hooh-memory':p.kind;const id=p.id==='exit'?'tower-exit':p.id==='memory'?'tower-memory':p.id==='trace'?'tower-trace':p.id;return {...p,id,kind,typeId:kind,space:this.towerSpace,region:'ecruteak',point:[p.x,p.z],radius:3.4,title:p.action,actionLabel:p.action,label:`탑 탐색 · ${p.action}`,visualOnly:p.kind==='memory'||p.kind==='trace'};});
  }
  enterTower(id) {
    const tower=ECRUTEAK_LAYOUT.towers.find(t=>t.id===id);
    if(this.disposed||this.region!=='ecruteak'||this.towerSpace!=='field'||!tower||this.arrival.active||this.encounter||this.movementLocked||this.distanceTo(tower.door)>3.4)return {ok:false};
    this.towerAnchor=safeEcruteakPosition(this.playerPosition);this.towerOrbit={...this.orbit};
    this.towerFieldVisibility.clear();for(const child of this.level.children)if(child!==this.ecruteakProps?.root){this.towerFieldVisibility.set(child,child.visible);child.visible=false;}
    const ok=this.changeTowerSpace(id);return {ok,kind:'enter',space:this.towerSpace};
  }
  changeTowerSpace(space,point) {
    if(this.disposed||this.region!=='ecruteak'||!INTERIORS[space]||!this.towerAnchor)return false;
    this.cancelHoohMemory();this._towerSpace=space;this.ecruteakProps?.setSpace(space);this.setMove(0,0);this.keys.clear();
    this.markers.visible=false;this.memoryGroup.visible=false;this.cueGroup.visible=false;for(const actor of this.wildlife)actor.model.visible=false;
    this.orbit.distance=space==='bell-upper'?24:26;this.orbit.pitch=.80;this.orbit.yaw=.04;
    const p=safeInteriorPosition(space,point?.x,point?.z);this.setPlayerPosition(p.x,p.z);this.applyLighting();return true;
  }
  leaveTower() {
    if(this.disposed||this.region!=='ecruteak'||this.towerSpace==='field')return {ok:false};
    const anchor=safeEcruteakPosition(this.towerAnchor||ECRUTEAK_LAYOUT.spawn);this.cancelHoohMemory();this._towerSpace='field';this.ecruteakProps?.setSpace('field');
    for(const[child,visible]of this.towerFieldVisibility)child.visible=visible;this.towerFieldVisibility.clear();this.markers.visible=true;this.memoryGroup.visible=true;this.cueGroup.visible=true;
    if(this.towerOrbit)Object.assign(this.orbit,this.towerOrbit);this.towerOrbit=null;this.towerAnchor=null;this.setMove(0,0);this.keys.clear();this.setPlayerPosition(anchor.x,anchor.z);this.applyLighting();
    for(const actor of this.wildlife)actor.model.visible=!actor.roamer.reserved&&actor.roamer.cooldown<=0;return {ok:true,kind:'exit',space:'field'};
  }
  useTowerPoint(id) {
    const point=this.getTowerInteractions().find(p=>p.id===id);if(!point||this.distanceTo(point)>point.radius||this.hoohMemory.active||this.encounter||this.movementLocked)return {ok:false};
    if(point.kind==='tower-exit')return this.leaveTower();
    if(point.kind==='stairs-up')return {ok:this.changeTowerSpace('bell-upper'),kind:'stairs-up',space:this.towerSpace};
    if(point.kind==='stairs-down')return {ok:this.changeTowerSpace('bell',{x:8,z:-6.5}),kind:'stairs-down',space:this.towerSpace};
    if(point.kind==='trace')return {ok:true,kind:'trace',space:this.towerSpace,title:'아래층에 남은 세 기척',body:'재 사이의 번개 같은 가느다란 홈, 오래 남은 불꽃의 자국, 맑은 물결의 빛. 끊긴 마루 아래에는 세 가지 기척이 희미하게 남아 있습니다. 숲에서 이어지는 조사는 탑 밖에서 계속할 수 있습니다.'};
    return {ok:point.kind==='hooh-memory',kind:'memory',space:this.towerSpace};
  }
  async startHoohMemory() {
    const point=this.getTowerInteractions().find(p=>p.kind==='hooh-memory');
    if(this.disposed||this.legendRealm||this.region!=='ecruteak'||this.towerSpace!=='bell-upper'||!point||this.distanceTo(point)>4||this.hoohMemory.active||this.encounter||this.movementLocked||this.arrival.active||!this.resources?.create)return false;
    this.cancelHoohMemory();const epoch=this.hoohEpoch,regionEpoch=this.epoch;this.hoohState={active:true,elapsed:0,loading:true};this.keys.clear();this.setMove(0,0);let model;const clones=new Set();
    try {model=await this.resources.create(250,{maxDimension:4.8,scale:1.25});if(this.disposed||epoch!==this.hoohEpoch||regionEpoch!==this.epoch||this.towerSpace!=='bell-upper'||!this.hoohState.active){model.userData.release?.();return false;}
      const airAnimation=model.userData.animationNames?.find(name=>name.endsWith('.air_idle'));model.userData.hoohMemoryAirAnimation=airAnimation||'';this.poseHoohMemory(model,0);model.updateMatrixWorld(true);const size=new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());model.scale.multiplyScalar(6.2/Math.max(size.x,size.y,size.z,.001));
      const mapped=new Map(),clone=original=>{if(!mapped.has(original)){const m=original.clone();m.transparent=true;m.opacity=0;m.depthWrite=false;m.alphaTest=.02;mapped.set(original,m);clones.add(m);}return mapped.get(original);};model.traverse(o=>{if(!o.isMesh)return;o.material=Array.isArray(o.material)?o.material.map(clone):clone(o.material);o.castShadow=false;o.receiveShadow=false;});
      model.position.set(point.x,4.1,point.z-2.7);this.hoohModel=model;this.hoohMaterials=clones;model.name='hooh-visual-feather-memory';model.userData.visualOnly=true;model.visible=false;this.actors.add(model);this.hoohState.loading=false;return true;
    }catch(error){model?.userData.release?.();for(const material of clones)material.dispose();if(epoch===this.hoohEpoch&&regionEpoch===this.epoch&&!this.disposed){this.cancelHoohMemory();this.reportError(error,'깃털의 잔상');}return false;}
  }
  cancelHoohMemory() {this.hoohEpoch=(Number(this.hoohEpoch)||0)+1;this.hoohState={active:false,elapsed:0,loading:false};this.hoohModel?.userData.release?.();this.hoohModel=null;for(const m of this.hoohMaterials||[])m.dispose();this.hoohMaterials?.clear();this.ecruteakProps?.setMemoryStrength(0);}
  poseHoohMemory(model,dt) {
    const action=model.userData.hoohMemoryAirAnimation;model.userData.update?.(this.reducedMotion?0:dt,{moving:false,action});if(!action)return;
    // The shared ground idle hides the open wings. Restore only this transient ghost's flight pose.
    for(const[name,bone]of model.userData.bones||[]){bone.scale.set(1,1,1);if(!['neck','neck3','head'].includes(name)&&bone.userData.restPosition)bone.position.copy(bone.userData.restPosition);}
    for(const name of ['wing_folded_left','wing_folded_right'])model.userData.bones?.get(name)?.scale.setScalar(0);
    const torso=model.userData.bones?.get('torso');if(torso?.userData.restRotation)torso.rotation.copy(torso.userData.restRotation);
  }
  updateHoohMemory(dt) {
    if(!this.hoohState.active||this.hoohState.loading)return;const t=this.hoohState.elapsed=Math.min(7,this.hoohState.elapsed+dt);if(t>=7){this.cancelHoohMemory();this.hoohState.elapsed=7;return;}
    const alpha=t>.8&&t<5.3?Math.sin((t-.8)/4.5*Math.PI)*.25:0;this.ecruteakProps?.setMemoryStrength(alpha*2);if(!this.hoohModel)return;
    this.hoohModel.visible=alpha>.001;for(const m of this.hoohMaterials)m.opacity=alpha;this.hoohModel.position.y=4.1+(this.reducedMotion?0:Math.sin(t*.55)*.12);this.hoohModel.rotation.y=this.orbit.yaw-.15;this.poseHoohMemory(this.hoohModel,dt);
  }
  async startTimeEcho() {
    const point = AZALEA_LAYOUT.storySites.shrine;
    if (this.disposed || this.legendRealm || this.region !== 'ilex' || this.echoState?.active || this.encounter || this.arrival.active || !this.resources?.create || Math.hypot(this.player.position.x-point[0],this.player.position.z-point[1])>4.5) return false;
    this.cancelTimeEcho();
    const epoch = this.echoEpoch, regionEpoch = this.epoch;
    this.echoState = { active: true, elapsed: 0, phase: 0, loading: true };
    this.keys.clear(); this.setMove(0, 0);
    let model; const clones = new Set();
    try {
      model = await this.resources.create(251, { maxDimension: 2.4, scale: 1.6 });
      if (this.disposed || this.region !== 'ilex' || epoch !== this.echoEpoch || regionEpoch !== this.epoch || !this.echoState.active) { model.userData.release?.(); return false; }
      const mapped = new Map();
      const clone = original => { if (!mapped.has(original)) { const material=original.clone(); material.transparent=true;material.opacity=0;material.alphaTest=.02;material.depthWrite=false;mapped.set(original,material);clones.add(material); } return mapped.get(original); };
      model.traverse(object => { if (!object.isMesh) return; object.material=Array.isArray(object.material)?object.material.map(clone):clone(object.material);object.castShadow=false;object.receiveShadow=false; });
      this.echoModel=model;this.echoMaterials=clones;model.name='celebi-visual-time-echo';model.userData.visualOnly=true;model.visible=false;this.actors.add(model);this.echoState.loading=false;
      this.azaleaProps?.setTimeEcho?.(0, 0);
      return true;
    } catch (error) {
      model?.userData.release?.();for (const material of clones) material.dispose();
      if (epoch === this.echoEpoch && regionEpoch === this.epoch && !this.disposed) { this.cancelTimeEcho();this.reportError(error,'시간의 잔상'); }
      return false;
    }
  }
  cancelTimeEcho() {
    this.echoEpoch=(Number(this.echoEpoch)||0)+1;
    this.echoState={active:false,elapsed:0,phase:0,loading:false};
    this.echoModel?.userData.release?.();this.echoModel=null;
    for (const material of this.echoMaterials || []) material.dispose();this.echoMaterials?.clear();
    this.azaleaProps?.setTimeEcho?.(0,1);
  }
  updateTimeEcho(dt) {
    if (!this.echoState?.active || this.echoState.loading) return;
    const t = this.echoState.elapsed = Math.min(9, this.echoState.elapsed + dt);
    if (t >= 9) { this.cancelTimeEcho();this.echoState.elapsed=9;this.echoState.phase=2;return; }
    const phase=this.echoState.phase=Math.min(2,Math.floor(t/3));
    const alpha=clamp((t-1.4)/1.1,0,1)*clamp((5.8-t),0,1)*.46;
    this.azaleaProps?.setTimeEcho?.(Math.sin(t/9*Math.PI)*.8,phase);
    if (!this.echoModel) return;
    this.echoModel.visible=alpha>.001;for (const material of this.echoMaterials) material.opacity=alpha;
    const shrine=AZALEA_LAYOUT.shrine;
    this.echoModel.position.set(shrine.x+1.3,azaleaHeight(shrine.x,shrine.z)+2.5+(this.reducedMotion?0:Math.sin(t*.7)*.14),shrine.z+4.5);
    this.echoModel.rotation.y=this.orbit.yaw-.15;
    this.echoModel.userData.update?.(this.reducedMotion?0:dt,{moving:false});
  }
  get wildlifeStatus() { return Object.freeze(this.wildlife.map(actor => Object.freeze({ ...snapshotRoamer(actor.roamer), inCombat:Boolean(actor.roamer.inCombat), shiny:Boolean(actor.model?.userData.shiny), loaded: Boolean(actor.model), visible: Boolean(actor.model?.visible) }))); }
  getFieldWildlife({includeReserved=false}={}) {
    if(this.legendRealm||this.legendRoom)return [];
    if(this.disposed||this.arrival.active||this.movementLocked||this.towerSpace!=='field'||this.caveSpace!=='field')return [];
    if(!includeReserved&&(this.sudowoodoReserved||this.redGyaradosReserved||this.encounter||this.wildlife.some(actor=>actor.roamer.reserved)))return [];
    const field=this.wildlife.filter(actor=>actor.model&&(includeReserved||actor.model.visible&&!actor.roamer.reserved)&&actor.roamer.cooldown<=0).map(actor=>{
      const r=actor.roamer,{key,speciesId}=r.config,title=this.species?.get(speciesId)?.name||actor.model.userData.info?.name||`포켓몬 ${speciesId}`;
      const point=r.inCombat?actor.model.getWorldPosition(new THREE.Vector3()):{x:r.x,z:r.z};
      return Object.freeze({id:key,key,speciesId,shiny:Boolean(actor.model.userData.shiny),reserved:Boolean(r.reserved),inCombat:Boolean(r.inCombat),medium:r.config.medium||'ground',kind:'wild',typeId:'wild',region:this.region,x:point.x,z:point.z,point:Object.freeze([point.x,point.z]),radius:3.4,title,label:`야생 · ${title}`,actionLabel:'야생 포켓몬 만나기'});
    });
    return [...field,...this.getRedInteractions()];
  }
  nearestWildlife(radius = 3.4) {
    radius = Math.min(3.4, Math.max(0, Number(radius) || 0));
    return this.getFieldWildlife().map(actor => ({ ...actor, distance: this.distanceTo(actor) })).filter(actor => actor.distance <= radius).sort((a, b) => a.distance - b.distance)[0] || null;
  }
  reserveWildlife(key,{oneOff=false,range=3.4,multiple=false}={}) {
    const exclusive=this.encounter||this.wildlife.some(actor=>actor.roamer.reserved&&!actor.roamer.inCombat);
    if(key===SUDOWOODO_KEY){
      const descriptor=this.getSudowoodoInteractions()[0];
      if(!oneOff||!descriptor||this.distanceTo(descriptor)>descriptor.radius||exclusive||this.redGyaradosReserved)return null;
      this.sudowoodoReserved=true;this.sudowoodoModel.visible=false;return descriptor;
    }
    if(key===RED_GYARADOS_KEY){
      const descriptor=this.getRedInteractions()[0];
      if(!descriptor||this.distanceTo(descriptor)>descriptor.radius||exclusive||this.sudowoodoReserved||this.redGyaradosReserved||!this.redGyaradosModel||!redGyaradosAvailable(this.storyProgress||{}))return null;
      this.redGyaradosReserved=true;this.redGyaradosModel.visible=false;return descriptor;
    }
    const descriptor=this.getFieldWildlife({includeReserved:multiple}).find(actor=>actor.key===key),allowed=Math.max(0,Math.min(30,Number(range)||3.4));
    if(!descriptor||this.distanceTo(descriptor)>allowed)return null;
    const actor=this.wildlife.find(value=>value.roamer.config.key===key);
    if(!reserveRoamer(actor?.roamer))return null;
    actor.model.visible=false;return descriptor;
  }
  reserveCombatWildlife(key,{range=3.4}={}) {
    if(key===SUDOWOODO_KEY||key===RED_GYARADOS_KEY)return null;
    const descriptor=this.reserveWildlife(key,{range,multiple:true});if(!descriptor)return null;
    const owner=this.wildlife.find(actor=>actor.roamer.config.key===key);
    owner.roamer.inCombat=true;owner.model.visible=true;
    return Object.freeze({descriptor:Object.freeze({...descriptor,reserved:true,inCombat:true}),owner,model:owner.model});
  }
  releaseWildlife(key, options = {}) {
    if(key===SUDOWOODO_KEY){
      const reserved=this.sudowoodoReserved;this.sudowoodoReserved=false;
      if(this.disposed||this.region!=='goldenrod'||!sudowoodoAvailable(this.storyProgress||{})){this.clearSudowoodo();return true;}
      if(this.sudowoodoModel)this.updateSudowoodo(0);else this.syncSudowoodo();
      return reserved;
    }
    if(key===RED_GYARADOS_KEY){
      const reserved=this.redGyaradosReserved;this.redGyaradosReserved=false;
      if(this.disposed||this.region!=='mahogany'||!redGyaradosAvailable(this.storyProgress||{})){this.clearRedGyarados();return true;}
      if(this.redGyaradosModel)this.redGyaradosModel.visible=true;else this.syncRedGyarados();
      return reserved;
    }
    const actor = this.wildlife.find(value => value.roamer.config.key === key);
    if(options.resolved){
      if(!actor?.roamer.reserved)return false;
      this.wildlifeRespawns??=new Map();
      if(!actor.roamer.config.investigationId)this.wildlifeRespawns.set(key,{epoch:this.epoch,remaining:35,config:actor.roamer.config});
      actor.roamer.inCombat=false;this.wildlife.splice(this.wildlife.indexOf(actor),1);actor.model.removeFromParent();actor.model.userData.release?.();return true;
    }
    if(!actor?.roamer.reserved)return false;
    if(actor.roamer.inCombat){
      const r=actor.roamer,p=actor.model.getWorldPosition(new THREE.Vector3()),h=r.config.habitat;
      if(p.x>=h.minX&&p.x<=h.maxX&&p.z>=h.minZ&&p.z<=h.maxZ&&this.wildlifeWalkable(this.region,p.x,p.z,r.config.medium)){r.x=p.x;r.z=p.z;r.yaw=actor.model.rotation.y;}
      r.inCombat=false;
    }
    if(!releaseRoamer(actor.roamer,options))return false;
    actor.model.position.set(actor.roamer.x,this.wildlifeHeight(actor.roamer.x,actor.roamer.z,actor.roamer.config.medium),actor.roamer.z);actor.model.rotation.y=actor.roamer.yaw;
    actor.model.visible=actor.roamer.cooldown<=0;
    return true;
  }
  updateWildlifeRespawns(dt){
    if(this.legendRealm)return false;
    if(!this.wildlifeRespawns?.size)return false;
    let ready=false;
    for(const [key,record] of this.wildlifeRespawns){
      if(record.epoch!==this.epoch||this.disposed){this.wildlifeRespawns.delete(key);continue;}
      record.remaining=Math.max(0,record.remaining-Math.max(0,Number(dt)||0));
      if(record.remaining===0&&!this.movementLocked&&this.towerSpace==='field'&&this.caveSpace==='field'){
        this.wildlifeRespawns.delete(key);ready=true;
      }
    }
    if(ready)this.wildlifeLoad=this.loadWildlife(this.epoch);
    return ready;
  }
  get fieldSupplyDescriptors(){return FIELD_SUPPLY_DESCRIPTORS;}
  getInvestigationInteractions(){
    if(this.legendRealm||this.legendRoom)return [];
    if(this.arrival.active||this.movementLocked||this.towerSpace!=='field'||this.caveSpace!=='field')return [];
    return investigationsIn(this.region).flatMap(site=>{
      const info=investigationInfo(this.storyProgress||{},site.id);
      // Once its model is present, the normal wild encounter action takes over.
      if(info.active&&this.wildlife.some(a=>a.roamer.config.investigationId===site.id))return [];
      return [{...site,kind:'rare-investigation',typeId:'rare-investigation',x:site.point[0],z:site.point[1],actionLabel:info.active?'남아 있는 기척 살펴보기':site.action,label:'주변의 기척 · '+site.title}];
    });
  }
  buildInvestigationProps(){
    this.level.add(createHabitatProps(this));
    this.level.add(createFieldDressing(this,THREE));
  }
  clearFieldSupplies(){this.fieldSupplyProps?.dispose();this.fieldSupplyProps=null;this.fieldSupplyRecords=[];}
  syncFieldSupplies(props=[]){
    this.fieldSupplyRecords=(Array.isArray(props)?props:[]).filter(p=>p&&p.region===this.region&&['apple-tree','water-source','food'].includes(p.kind)&&Number.isFinite(p.x)&&Number.isFinite(p.z));
    if(!this.fieldSupplyProps){this.fieldSupplyProps=createFieldSupplyProps(THREE,{heightAt:(x,z)=>this.surfaceHeight(x,z)});this.actors.add(this.fieldSupplyProps.root);}
    this.fieldSupplyProps.set(this.fieldSupplyRecords);this.fieldSupplyProps.root.visible=!this.legendRealm&&this.towerSpace==='field'&&this.caveSpace==='field';return this.fieldSupplyRecords.length;
  }
  getFieldSupplies(){
    if(this.legendRealm||this.legendRoom)return [];
    if(this.arrival.active||this.movementLocked||this.towerSpace!=='field'||this.caveSpace!=='field')return [];
    return (this.fieldSupplyRecords||[]).map(p=>Object.freeze({...p,key:p.id,typeId:p.kind,point:Object.freeze([p.x,p.z]),radius:p.kind==='food'?3.2:4.5,title:p.title||(p.kind==='food'?'떨어진 열매':'물가'),actionLabel:p.kind==='apple-tree'?'열매 나무 살펴보기':p.kind==='water-source'?'물가 이용':'열매 먹기',label:p.kind==='apple-tree'?'채집 · 열매 나무':p.kind==='water-source'?'수원 · 맑은 물가':'식량 · 떨어진 열매'}));
  }
  get sudowoodoBlocking(){return this.region==='goldenrod'&&sudowoodoRoadBlocked(this.storyProgress||{});}
  get route36Blocking(){return this.region==='route36'&&sudowoodoRoadBlocked(this.storyProgress||{});}
  isFieldPositionAllowed(x,z,r=.5,{wild=false,medium='ground'}={}){
    if(this.legendRealm)return isRealmWalkable(this.legendRealm.id,x,z,r);
    if(!Number.isFinite(x)||!Number.isFinite(z))return false;
    if(this.legendRoom){const p=this.legendRoom.clamp(x,z,r);return Math.hypot(p.x-x,p.z-z)<.00001;}
    if(this.route36Blocking&&!isRoute36NorthGateClear(x,z,r))return false;
    if(wild){
      if(this.sudowoodoBlocking&&!isRoute36GateClear(x,z,r,{blocked:true}))return false;
      return this.wildlifeWalkable(this.region,x,z,medium);
    }
    if(WHIRL_INTERIORS[this.caveSpace])return isWhirlInteriorWalkable(this.caveSpace,x,z,r);
    if(INTERIORS[this.towerSpace])return isInteriorWalkable(this.towerSpace,x,z,r);
    const area=NATIVE_AREAS[this.region];
    if(area)return this.region==='goldenrod'?isGoldenrodWalkable(x,z,r,{blocked:this.sudowoodoBlocking}):area.walkable(x,z,r);
    if(isJourneyRegion(this.region))return isJourneyWalkable(this.region,x,z,r);
    if(Math.abs(x)>23||Math.abs(z)>23)return false;
    if(this.region==='dawn'&&!isDawnWalkable(x,z,r))return false;
    return (this.solids||[]).every(s=>s.halfWidth!=null?Math.abs(x-s.x)>=s.halfWidth+r||Math.abs(z-s.z)>=s.halfDepth+r:Math.hypot(x-s.x,z-s.z)>=s.radius+r);
  }
  resolveFieldMovement(from,to){
    if(this.legendRealm)return moveInRealm(this.legendRealm.id,from,to);
    if(!Number.isFinite(to?.x)||!Number.isFinite(to?.z))return{x:from.x,z:from.z};
    if(this.legendRoom)return this.legendRoom.clamp(to.x,to.z);
    if(WHIRL_INTERIORS[this.caveSpace])return moveInWhirlInterior(this.caveSpace,from,to);
    if(INTERIORS[this.towerSpace])return moveInInterior(this.towerSpace,from,to);
    const area=NATIVE_AREAS[this.region];
    if(area)return this.region==='goldenrod'?moveInGoldenrod(from,to,{blocked:this.sudowoodoBlocking}):area.move(from,to);
    if(isJourneyRegion(this.region)){
      if(this.route36Blocking)return moveWithRoute36Closure(from,to,(x,z)=>this.isFieldPositionAllowed(x,z));
      return moveInJourney(this.region,from,to);
    }
    let nx=clamp(to.x,-23,23),nz=clamp(to.z,-23,23);
    for(const solid of this.solids||[]){
      if(solid.halfWidth!=null){
        const dx=nx-solid.x,dz=nz-solid.z,ox=solid.halfWidth+.47-Math.abs(dx),oz=solid.halfDepth+.47-Math.abs(dz);
        if(ox>0&&oz>0){if(ox<oz)nx+=(dx<0?-1:1)*ox;else nz+=(dz<0?-1:1)*oz;}
      }else{const dx=nx-solid.x,dz=nz-solid.z,d=Math.hypot(dx,dz),min=solid.radius+.47;if(d<min&&d>.001){nx=solid.x+dx/d*min;nz=solid.z+dz/d*min;}}
    }
    if(this.region==='dawn'&&!isDawnWalkable(nx,nz)){
      if(isDawnWalkable(nx,from.z))nz=from.z;else if(isDawnWalkable(from.x,nz))nx=from.x;else{nx=from.x;nz=from.z;}
    }
    return{x:nx,z:nz};
  }
  canUseFieldRoute(exit){return !((this.sudowoodoBlocking||this.route36Blocking)&&exit?.destinationRegion==='ecruteak');}
  getBlockedRouteInteractions(){
    if(!this.route36Blocking)return [];
    const exit=getJourneyExits('route36').find(e=>e.destinationRegion==='ecruteak'),g=ROUTE36_NORTH_GATE;
    return [{...exit,id:g.id,blocked:true,point:[...g.point],x:g.point[0],z:g.point[1],radius:3.2,title:g.title,actionLabel:g.actionLabel,label:'금빛 북쪽의 이상한 나무를 먼저 살펴보세요'}];
  }
  syncRoute36Barrier(){
    if(this.region!=='route36')return;
    if(!this.route36Barrier&&this.route36Blocking&&this.level){
      const root=new THREE.Group();root.name='route36-north-closure';root.userData.routeBlocker=true;this.level.add(root);this.route36Barrier=root;
      const g=ROUTE36_NORTH_GATE,wood=0x846d54;
      for(const x of [g.minX,g.maxX])for(const z of [g.maxZ,g.minZ])this.box(root,x,.65,z,.22,1.3,.22,wood);
      for(const y of [.5,.95]){
        this.box(root,0,y,g.maxZ,g.maxX-g.minX,.14,.15,wood);
        for(const x of [g.minX,g.maxX])this.box(root,x,y,(g.minZ+g.maxZ)/2,.15,.14,g.maxZ-g.minZ);
      }
      const previous=new Set(this.level.children);this.sign(0,g.maxZ+1.3,'북쪽 통제 · 금빛의 꼬지모',0xffe7b6);
      for(const child of [...this.level.children])if(!previous.has(child))root.add(child);
    }
    if(this.route36Barrier)this.route36Barrier.visible=this.route36Blocking;
  }
  normalizeFieldPosition(x,z){
    if(this.legendRoom)return this.legendRoom.clamp(x,z);
    if(this.route36Blocking&&!isRoute36NorthGateClear(x,z))return{x:ROUTE36_NORTH_GATE.approach[0],z:ROUTE36_NORTH_GATE.approach[1]};
    if(this.region!=='goldenrod')return{x,z};
    const point=safeGoldenrodPosition(x,z);
    if(this.sudowoodoBlocking&&(route36GateCoordinates(point.x,point.z).side>0||!isGoldenrodWalkable(point.x,point.z,.5,{blocked:true})))return{x:ROUTE36_GATE.approach[0],z:ROUTE36_GATE.approach[1]};
    return point;
  }
  surfaceHeight(x, z, region = this.region) { if(this.legendRealm&&region===this.region)return realmHeight(this.legendRealm.id,x,z)+.08;if(this.legendRoom)return 0;if(region===this.region&&this.caveSpace!=='field')return interiorHeightAt(this.caveSpace,x,z)+.08;if(region===this.region&&this.towerSpace!=='field')return .08;return NATIVE_AREAS[region] ? NATIVE_AREAS[region].height(x, z) + .08 : region === 'dawn' ? dawnHeight(x, z) : 0; }
  wildlifeHeight(x, z, medium = 'ground', region = this.region) { if(region==='dragon_den'&&medium==='water')return dragonDenWaterHeight(x,z)+.07;if(region==='blackthorn'&&medium==='air')return this.surfaceHeight(x,z,region)+1.15;return medium === 'water' ? -.05 : (region==='ecruteak'?ecruteakHeight(x,z)+.08:this.surfaceHeight(x, z, region)) + (medium === 'air' ? .65 : 0); }
  setPlayerPosition(x, z) {
    if(this.legendRealm){const p=safeRealmPosition(this.legendRealm.id,x,z),y=realmHeight(this.legendRealm.id,p.x,p.z)+.08;this.player.position.set(p.x,y,p.z);this.focus.set(p.x,y+1,p.z-1.8);this.camera.position.set(p.x+Math.sin(this.orbit.yaw)*this.orbit.distance,y+this.orbit.distance*Math.tan(this.orbit.pitch),p.z+Math.cos(this.orbit.yaw)*this.orbit.distance);this.camera.lookAt(this.focus);return;}
    if(this.caveSpace!=='field'){const p=safeWhirlInteriorPosition(this.caveSpace,x,z),y=interiorHeightAt(this.caveSpace,p.x,p.z)+.08;this.player.position.set(p.x,y,p.z);this.focus.set(p.x,y+1,p.z-1.8);this.camera.position.set(p.x+Math.sin(this.orbit.yaw)*this.orbit.distance,y+this.orbit.distance*Math.tan(this.orbit.pitch),p.z+Math.cos(this.orbit.yaw)*this.orbit.distance);this.camera.lookAt(this.focus);return;}
    const room=INTERIORS[this.towerSpace];
    if(room){const p=safeInteriorPosition(this.towerSpace,x,z);this.player.position.set(p.x,.08,p.z);this.focus.set(p.x,1.08,p.z-1.8);this.camera.position.set(p.x+Math.sin(this.orbit.yaw)*this.orbit.distance,.08+this.orbit.distance*Math.tan(this.orbit.pitch),p.z+Math.cos(this.orbit.yaw)*this.orbit.distance);this.camera.lookAt(this.focus);return;}
    const area = NATIVE_AREAS[this.region];
    if (x === undefined) x = area ? area.layout.spawn.x : 0;
    if (z === undefined) z = area ? area.layout.spawn.z : 14;
    const bounds = area ? area.layout.bounds : isJourneyRegion(this.region) ? getJourneyLayout(this.region).bounds : { minX: -23, maxX: 23, minZ: -23, maxZ: 23 };
    x = clamp(Number(x) || 0, bounds.minX, bounds.maxX); z = clamp(Number(z) || 0, bounds.minZ, bounds.maxZ);
    if (this.region === 'dawn' && !isDawnWalkable(x, z)) { x = 0; z = 17; }
    if (area) ({ x, z } = area.safe(x, z));
    else if (isJourneyRegion(this.region)) ({ x, z } = safeJourneyPosition(this.region, x, z));
    ({x,z}=this.normalizeFieldPosition(x,z));
    this.player.position.set(x, this.surfaceHeight(x, z), z);
    this.focus.set(this.player.position.x, this.player.position.y + 1, this.player.position.z - 1.8);
    this.camera.position.set(this.player.position.x + Math.sin(this.orbit.yaw) * this.orbit.distance, this.player.position.y + this.orbit.distance * Math.tan(this.orbit.pitch), this.player.position.z + Math.cos(this.orbit.yaw) * this.orbit.distance);
    this.camera.lookAt(this.focus);
  }

  geometry(key, create) {
    if (!this.geometryPool.has(key)) this.geometryPool.set(key, create());
    return this.geometryPool.get(key);
  }
  material(color, { emissive = 0, opacity = 1, metalness = 0, basic = false, side = THREE.FrontSide } = {}) {
    const key = [color, emissive, opacity, metalness, basic, side].join(':');
    if (!this.materialPool.has(key)) {
      const props = { color, transparent: opacity < 1, opacity, side, depthWrite: opacity > 0.7 };
      const material = basic ? new THREE.MeshBasicMaterial(props) : new THREE.MeshStandardMaterial({ ...props, roughness: 0.88, metalness, emissive, emissiveIntensity: emissive ? 0.5 : 0 });
      this.materialPool.set(key, material);
    }
    return this.materialPool.get(key);
  }
  mesh(parent, geometry, material, x, y, z, sx = 1, sy = 1, sz = 1) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
    mesh.castShadow = material.opacity > 0.7 && sy > 0.15;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  box(parent, x, y, z, w, h, d, color, options) {
    return this.mesh(parent, this.geometry('box', () => new THREE.BoxGeometry(1, 1, 1)), this.material(color, options), x, y, z, w, h, d);
  }
  cylinder(parent, x, y, z, top, bottom, height, color, sides = 10, options) {
    const key = `cylinder:${top}:${bottom}:${sides}`;
    return this.mesh(parent, this.geometry(key, () => new THREE.CylinderGeometry(top, bottom, 1, sides)), this.material(color, options), x, y, z, 1, height, 1);
  }
  rock(parent, x, z, size = 1, color = 0x87958e, y = 0) {
    const geometry = this.geometry('rock', () => new THREE.DodecahedronGeometry(1, 0));
    const mesh = this.mesh(parent, geometry, this.material(color), x, y + size * 0.5, z, size, size * 0.8, size * 0.85);
    mesh.rotation.set(0.1, x * 2 + z, 0.15);
    return mesh;
  }
  ring(parent, x, z, inner, outer, color, opacity = 0.6, y = 0.08) {
    const geometry = this.geometry(`ring:${inner}:${outer}`, () => new THREE.RingGeometry(inner, outer, 64));
    const mesh = this.mesh(parent, geometry, this.material(color, { opacity, basic: true, side: THREE.DoubleSide }), x, y, z);
    mesh.rotation.x = -Math.PI / 2;
    return mesh;
  }
  solid(x, z, radius) { this.solids.push({ x, z, radius }); }
  road(points, width = 2.5, color = this.palette.path) {
    const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0.035, z)));
    const positions = [], indices = [];
    const count = Math.max(12, points.length * 12);
    for (let i = 0; i <= count; i++) {
      const p = curve.getPoint(i / count), t = curve.getTangent(i / count);
      const side = new THREE.Vector3(-t.z, 0, t.x).multiplyScalar(width / 2);
      positions.push(p.x + side.x, p.y, p.z + side.z, p.x - side.x, p.y, p.z - side.z);
      if (i < count) { const k = i * 2; indices.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    this.regionalResources.add(geometry);
    const mesh = new THREE.Mesh(geometry, this.material(color, { side: THREE.DoubleSide }));
    mesh.receiveShadow = true; this.level.add(mesh);
  }
  tree(x, z, scale = 1, color = this.palette.leaf, pine = false) {
    const group = new THREE.Group(); group.position.set(x, 0, z); group.scale.setScalar(scale); this.level.add(group);
    this.cylinder(group, 0, 1.25, 0, 0.18, 0.27, 2.5, 0x72614b, 7);
    if (pine) {
      for (let i = 0; i < 3; i++) this.cylinder(group, 0, 2.4 + i * 0.9, 0, 0, 1.65 - i * 0.33, 2.6, color, 7);
    } else {
      const geometry = this.geometry('foliage', () => new THREE.IcosahedronGeometry(1, 0));
      for (const [dx, y, dz, size] of [[0, 3.5, 0, 2.1], [-1.1, 2.8, 0.4, 1.5], [1.1, 2.9, -0.2, 1.55]]) {
        const crown = this.mesh(group, geometry, this.material(color), dx, y, dz, size, size * 0.85, size);
        crown.rotation.y = x * 0.7 + z;
      }
    }
    this.solid(x, z, scale * 0.55);
    return group;
  }
  grass(x, z, color = 0x71905d, scale = 1) {
    for (let i = 0; i < 3; i++) {
      const blade = this.box(this.level, x + i * 0.14 - 0.14, 0.2 * scale, z, 0.05 * scale, 0.4 * scale, 0.17 * scale, color);
      blade.rotation.z = (i - 1) * 0.3;
    }
  }
  flower(x, z, color = 0xf0d6a0) {
    this.box(this.level, x, 0.16, z, 0.04, 0.32, 0.04, 0x65845a);
    this.mesh(this.level, this.geometry('flower', () => new THREE.IcosahedronGeometry(0.15, 0)), this.material(color), x, 0.35, z, 1, 0.6, 1);
  }
  fence(x, z, length, rotation = 0, color = 0x8b7159) {
    const group = new THREE.Group(); group.position.set(x, 0, z); group.rotation.y = rotation; this.level.add(group);
    for (let i = 0; i <= length; i += 2) this.box(group, i - length / 2, 0.57, 0, 0.16, 1.14, 0.16, color);
    this.box(group, 0, 0.45, 0, length, 0.1, 0.12, color);
    this.box(group, 0, 0.9, 0, length, 0.1, 0.12, color);
  }
  lantern(x, z, color = 0xffdf9b, tall = 2) {
    this.box(this.level, x, tall / 2, z, 0.18, tall, 0.18, 0x67584c);
    this.box(this.level, x, tall + 0.15, z, 0.53, 0.65, 0.53, color, { emissive: color });
    this.cylinder(this.level, x, tall + 0.56, z, 0, 0.55, 0.28, 0x5f6155, 4);
    if (this.lanternCount++ < 4) { const light = new THREE.PointLight(color, 1.8, 8, 2); light.position.set(x, tall + 0.4, z); this.level.add(light); }
  }
  sign(x, z, text, color = 0xefe5c5) {
    const base=NATIVE_AREAS[this.region]?NATIVE_AREAS[this.region].height(x,z):this.region==='dawn'?dawnHeight(x,z):0;
    this.box(this.level, x, base+0.6, z, 0.14, 1.2, 0.14, 0x7e6652);
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 112;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.fillStyle = '#eee5c9'; context.fillRect(0, 0, 512, 112);
    context.strokeStyle = '#a18e6c'; context.lineWidth = 8; context.strokeRect(4, 4, 504, 104);
    context.fillStyle = '#454b41'; context.font = '600 44px Pretendard, "Malgun Gothic", sans-serif'; context.textAlign = 'center'; context.textBaseline = 'middle'; context.fillText(text, 256, 58, 465);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({ map: texture, color, side: THREE.DoubleSide });
    this.regionalResources.add(texture); this.regionalResources.add(material);
    this.mesh(this.level, this.geometry('sign-board', () => new THREE.PlaneGeometry(3.3, 0.72)), material, x, base+1.35, z + 0.1);
  }
  building(x, z, { width = 5, depth = 4, height = 3.1, roof = 0x6a8d93, walls = 0xe2d3ac, open = false } = {}) {
    const group = new THREE.Group(); group.position.set(x, 0, z); this.level.add(group);
    this.box(group, 0, 0.14, 0, width + 0.4, 0.28, depth + 0.4, 0x9b9b8d);
    if (!open) {
      this.box(group, 0, height / 2 + 0.25, 0, width, height, depth, walls);
      this.box(group, 0, 1.15, depth / 2 + 0.035, 1.1, 1.9, 0.12, 0x73624e);
      for (const dx of [-width * 0.3, width * 0.3]) {
        this.box(group, dx, 1.8, depth / 2 + 0.08, 0.9, 0.9, 0.09, 0x8ec1ca, { emissive: 0x75a8ac });
        this.box(group, dx, 1.8, depth / 2 + 0.14, 0.07, 0.95, 0.08, 0x6b7568);
      }
      this.solid(x, z, Math.min(width, depth) * 0.57);
    } else for (const dx of [-width * 0.4, width * 0.4]) for (const dz of [-depth * 0.4, depth * 0.4]) this.box(group, dx, height / 2, dz, 0.3, height, 0.3, 0x856e50);
    const roofMesh = this.cylinder(group, 0, height + 0.65, 0, 0.15, width * 0.84, 1.5, roof, 4);
    roofMesh.rotation.y = Math.PI / 4; roofMesh.scale.z = depth / width;
    this.box(group, 0, height + 0.05, 0, width + 0.8, 0.16, depth + 0.8, roof);
    return group;
  }
  particles(parent, { count = 80, color = 0xffffff, spread = 25, height = 9, size = 0.11, mode = 'float', center = [0, 0] } = {}, resources = this.regionalResources) {
    const positions = new Float32Array(count * 3), seeds = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const a = i * 2.399963, r = Math.sqrt((i + 0.5) / count) * spread;
      seeds.set([Math.cos(a) * r, (i * 0.618034 % 1) * height, Math.sin(a) * r, i * 0.73], i * 4);
      positions.set([seeds[i * 4] + center[0], seeds[i * 4 + 1], seeds[i * 4 + 2] + center[1]], i * 3);
    }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.72, depthWrite: false, sizeAttenuation: true });
    const points = new THREE.Points(geometry, material); points.frustumCulled = false; parent.add(points);
    resources.add(geometry); resources.add(material);
    const animation = { points, positions, seeds, count, height, mode, center };
    this.animations.push(animation);
    return animation;
  }

  setRegion(id) {
    this.legendRoom?.close();
    if (this.disposed) return this;
    if (!PALETTES[id] && !isJourneyRegion(id)) throw new Error(`알 수 없는 성도 지역: ${id}`);
    this.legendSpaces?.leave({restore:false});
    this.clearRedGyarados();
    this.clearSudowoodo();
    this.clearTogepi();
    this.clearFieldSupplies();
    this.route36Barrier=null;
    this.combatPresentation?.clear();
    this.cancelArrival();
    this.cancelTimeEcho();
    this.cancelRedMemory();
    this.cancelDragonMemory();
    this.cancelHoohMemory();this._towerSpace='field';this.towerAnchor=null;this.towerOrbit=null;this.towerFieldVisibility.clear();
    this.cancelLugiaMemory();this._caveSpace='field';this.caveAnchor=null;this.caveOrbit=null;this.caveFieldVisibility.clear();this.markers.visible=true;this.memoryGroup.visible=true;this.cueGroup.visible=true;
    this.clearTravelPortals();
    this.epoch++;
    this.hidePokemon();
    this.clearCue();
    this.setObjective(null);
    this.journeyGuides?.dispose();this.journeyGuides=null;this._navigationTarget=null;
    this.journeyProps?.dispose?.(); this.journeyProps = null;
    this.coastalProps?.dispose?.(); this.coastalProps = null; this.newBarkProps = null;
    this.violetProps?.dispose?.(); this.violetProps = null;
    this.alphProps?.dispose?.(); this.alphProps = null;
    this.azaleaProps?.dispose?.(); this.azaleaProps = null;
    this.goldenrodProps?.dispose?.(); this.goldenrodProps = null;
    this.ecruteakProps?.dispose?.(); this.ecruteakProps = null;
    this.blackthornProps?.dispose?.();this.blackthornProps=null;this.dragonDenProps?.dispose?.();this.dragonDenProps=null;
    this.mahoganyProps?.dispose?.();this.mahoganyProps=null;this.iceProps?.dispose?.();this.iceProps=null;
    this.olivineProps?.dispose?.();this.olivineProps=null;this.whirlCaveProps?.dispose?.();this.whirlCaveProps=null;
    this.beastLoads.clear();
    this.wildlifeLoads.clear();
    this.wildlifeRespawns.clear();
    for (const actor of this.wildlife) actor.model?.userData.release?.();
    this.wildlife = []; this.animations = []; this.solids = []; this.lanternCount = 0;
    for (const batch of this.instancedBatches) batch.dispose();
    this.instancedBatches = [];
    this.level.clear();
    for (const resource of this.regionalResources) resource.dispose();
    this.regionalResources.clear();
    const wasNative = Boolean(NATIVE_AREAS[this.region]);
    this.region = id;
    if(id==='whirl')this.whirlHabitatCycle=this.whirlVisitCount++;
    if(id==='mahogany')this.mahoganyHabitatCycle=this.mahoganyVisitCount++;
    if(id==='blackthorn')this.blackthornHabitatCycle=this.blackthornVisitCount++;
    const area = NATIVE_AREAS[id];
    if (area) { this.orbit.distance = area.distance; this.orbit.pitch = area.pitch; this.orbit.yaw = area.yaw; }
    else if (wasNative) { this.orbit.distance = 29; this.orbit.pitch = .67; this.orbit.yaw = 0; }
    const type = WORLD_REGIONS[id]?.type;
    this.palette = PALETTES[id] || PALETTES[type === 'cave' ? 'silver' : type === 'sea' ? 'whirl' : type === 'forest' ? 'ilex' : 'wakaba'];
    this.applyLighting();
    if (id !== 'dawn' && !area && !isJourneyRegion(id)) {
      this.box(this.level, 0, id === 'whirl' ? -1.8 : -0.7, 0, 54, 1.35, 54, this.palette.ground);
      this.box(this.level, 0, id === 'whirl' ? -2.6 : -1.6, 0, 53.3, 0.6, 53.3, id === 'whirl' ? 0x4e6874 : 0x687763);
    }
    if (id === 'dawn') {
      this.dawnProps = buildDawnHarbor(this);
      this.animations.push({ mesh: this.dawnProps.ferry, mode: 'boat', baseY: 0 });
      this.particles(this.level, { count: 36, color: 0xe1e8cf, spread: 24, height: 4, size: 0.065, center: [0, -12] });
    } else this.dawnProps = null;
    if (id === 'wakaba') {
      this.coastalProps = this.buildWakaba();
      this.newBarkProps = this.coastalProps;
      this.coastalProps.setTimeOfDay(this.timeOfDay);
    }
    if (id === 'violet') { this.violetProps = createVioletWorld(THREE, { reducedMotion: this.reducedMotion }); this.level.add(this.violetProps.root); this.violetProps.setTimeOfDay(this.timeOfDay); }
    if (id === 'ruins_alph') { this.alphProps = createAlphWorld(THREE, { reducedMotion: this.reducedMotion }); this.level.add(this.alphProps.root); this.alphProps.setTimeOfDay(this.timeOfDay); }
    if (id === 'ilex') { this.azaleaProps = createAzaleaWorld(THREE, { reducedMotion: this.reducedMotion }); this.level.add(this.azaleaProps.root); this.azaleaProps.setTimeOfDay(this.timeOfDay); }
    if (id === 'goldenrod') { this.goldenrodProps = createGoldenrodWorld(THREE, { reducedMotion: this.reducedMotion }); this.level.add(this.goldenrodProps.root); this.goldenrodProps.setTimeOfDay(this.timeOfDay); }
    if (id === 'ecruteak') { this.ecruteakProps = createEcruteakWorld(THREE, { reducedMotion: this.reducedMotion }); this.level.add(this.ecruteakProps.root); this.ecruteakProps.setTimeOfDay(this.timeOfDay); }
    if(id==='whirl'){this.olivineProps=createOlivineWorld(THREE,{reducedMotion:this.reducedMotion});this.whirlCaveProps=createWhirlCaveWorld(THREE,{reducedMotion:this.reducedMotion});this.level.add(this.olivineProps.root,this.whirlCaveProps.root);this.olivineProps.setTimeOfDay(this.timeOfDay);}
    if(id==='mahogany'){this.mahoganyProps=createMahoganyWorld(THREE,{reducedMotion:this.reducedMotion});this.level.add(this.mahoganyProps.root);this.mahoganyProps.setTimeOfDay(this.timeOfDay);}
    if(id==='ice_path'){this.iceProps=createIceWorld(THREE,{reducedMotion:this.reducedMotion});this.level.add(this.iceProps.root);this.iceProps.setTimeOfDay(this.timeOfDay);}
    if(id==='blackthorn'){this.blackthornProps=createBlackthornWorld(THREE,{reducedMotion:this.reducedMotion});this.level.add(this.blackthornProps.root);this.blackthornProps.setTimeOfDay(this.timeOfDay);}
    if(id==='dragon_den'){this.dragonDenProps=createDragonDenWorld(THREE,{reducedMotion:this.reducedMotion});this.level.add(this.dragonDenProps.root);this.dragonDenProps.setTimeOfDay(this.timeOfDay);}
    if (!area && isJourneyRegion(id)) this.journeyProps = buildJourneyWorld(this, id);
    for (const service of this.getTownServices()) {
      const y = this.surfaceHeight(service.x, service.z);
      this.ring(this.level, service.x, service.z, .52, .69, 0x7bd3a0, .85, y + .06);
      this.box(this.level, service.x, y + .075, service.z, .68, .035, .16, 0xf7f3d7);
      this.box(this.level, service.x, y + .075, service.z, .16, .035, .68, 0xf7f3d7);
    }
    if (id === 'ecruteak' && !area) this.buildEcruteak();
    if (id === 'whirl'&&!area) this.buildWhirl();
    if (id === 'silver') this.buildSilver();
    if (id !== 'dawn' && !area && !isJourneyRegion(id)) this.buildBorder();
    if (!isJourneyRegion(id)&&!area) this.buildJourneyGuides();
    if (!area && !isJourneyRegion(id)) this.batchStaticScenery();
    for (const route of getTravelPortals(id)) {
      const portal = createTravelPortal(this, { ...route, ...(id === 'wakaba' ? { y: this.surfaceHeight(route.x, route.z) } : {}), destination: route.destinationRegion, label: route.destinationName, preserveAvatar: id === 'wakaba' });
      this.level.add(portal.group); this.travelPortals.push(portal);
    }
    const guideExits=[...getJourneyExits(id),...getTravelPortals(id)];
    let guideRenderHeight=null;
    if(area&&this.nativeWorld?.root){const nativeRoot=this.nativeWorld.root;nativeRoot.updateMatrixWorld(true);const ray=new THREE.Raycaster();ray.ray.direction.set(0,-1,0);ray.near=0;ray.far=1.0;guideRenderHeight=(x,z)=>{const base=area.height(x,z);ray.ray.origin.set(x,base+.8,z);for(const hit of ray.intersectObject(nativeRoot,true)){if(hit.point.y<base-.15||hit.point.y>base+.8)continue;if(!['BufferGeometry','PlaneGeometry','BoxGeometry'].includes(hit.object.geometry?.type))continue;return Math.max(base,hit.point.y);}return base;};}

    if(guideExits.length){this.journeyGuides=createJourneyGuides(THREE,{exits:guideExits,showNormal:Boolean(area),mountedSigns:id==='ruins_alph'?['road-ruins_alph-violet']:[],renderHeightAt:guideRenderHeight,heightAt:area?(x,z)=>area.height(x,z):(x,z)=>id==='dawn'?dawnHeight(x,z):0,walkable:area?area.walkable:isJourneyRegion(id)?(x,z,r)=>isJourneyWalkable(id,x,z,r):()=>true,safePosition:area?area.safe:isJourneyRegion(id)?(x,z)=>safeJourneyPosition(id,x,z):(x,z)=>({x,z}),reducedMotion:this.reducedMotion});this.level.add(this.journeyGuides.root);}
    this.memoryKey = ''; this.setStoryProgress(this.storyProgress);
    this.buildInvestigationProps();
    this.setPlayerPosition(area ? area.layout.spawn.x : 0, area ? area.layout.spawn.z : id === 'dawn' ? 17 : 14);
    this.setMove(0, 0); this.keys.clear();
    this.wildlifeLoad = this.loadWildlife(this.epoch);
    return this;
  }

  applyLighting() {
    if(this.legendSpaces?.applyLighting())return;
    if (!this.palette || this.disposed) return;
    const id = this.region;
    const towerIndoor=this.towerSpace!=='field',caveIndoor=this.caveSpace!=='field';
    const outdoor = !towerIndoor&&!caveIndoor&&(id === 'wakaba' || id === 'violet' || id === 'ilex' || id === 'goldenrod' || id === 'ecruteak'||id==='whirl'||id==='mahogany'||id==='blackthorn'), indoor = id === 'ruins_alph'||id==='ice_path'||id==='dragon_den'||towerIndoor||caveIndoor;
    this.scene.background.setHex(this.palette.sky);
    this.scene.fog = id === 'dawn' ? new THREE.FogExp2(this.palette.fog, 0.0096) : outdoor ? new THREE.Fog(this.palette.fog, 100, 280) : indoor ? new THREE.Fog(this.palette.fog, 40, 180) : new THREE.Fog(this.palette.fog, 40, 110);
    this.camera.far = outdoor ? 360 : indoor ? 150 : 180; this.camera.updateProjectionMatrix();
    const shadowExtent = outdoor ? 62 : indoor ? 42 : 34;
    Object.assign(this.sun.shadow.camera, { left: -shadowExtent, right: shadowExtent, top: shadowExtent, bottom: -shadowExtent, near: 1, far: outdoor ? 250 : 100 });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.color.setHex(this.palette.sun); this.sun.intensity = id === 'dawn' ? 2 : id === 'ilex' ? 2.25 : id === 'wakaba' ? 3.2 : 3;
    this.sun.position.set(id === 'dawn' ? -28 : id === 'wakaba' ? -26 : -22, id === 'dawn' ? 19 : id === 'wakaba' ? 44 : 40, id === 'dawn' ? 8 : id === 'wakaba' ? 24 : 20);
    this.sun.target.position.set(0, 0, 0);
    this.hemi.color.setHex(id === 'dawn' ? 0xc7dee1 : id === 'wakaba' ? 0xf7ffed : 0xe3f5ff);
    this.hemi.groundColor.setHex(id === 'dawn' ? 0x536650 : id === 'wakaba' ? 0x8b9e78 : 0x7d8067);
    this.hemi.intensity = id === 'dawn' ? 1.55 : id === 'whirl' ? 3.1 : id === 'wakaba' ? 2.2 : 2.7;
    this.rim.color.setHex(id === 'wakaba' ? 0xc9f7ef : 0xbfe8ff);
    this.rim.position.set(id === 'wakaba' ? 25 : 20, id === 'wakaba' ? 15 : 10, id === 'wakaba' ? -30 : -24);
    this.rim.intensity = id === 'dawn' ? 0.65 : 1.2;
    this.renderer.toneMappingExposure = id === 'dawn' ? 1.04 : id === 'wakaba' ? 1.05 : 1.14;
    if (id === 'violet') { this.sun.color.setHex(0xffe9c4); this.sun.intensity=2.8;this.hemi.color.setHex(0xfff2da);this.hemi.groundColor.setHex(0x5b806d);this.hemi.intensity=1.55;this.rim.intensity=.65;this.renderer.toneMappingExposure=1.03; }
    if (id === 'ilex') { this.sun.color.setHex(0xffefd1);this.sun.intensity=3.2;this.hemi.color.setHex(0xfff2da);this.hemi.groundColor.setHex(0x64836a);this.hemi.intensity=1.55;this.rim.intensity=.65;this.renderer.toneMappingExposure=1.03; }
    if (id === 'goldenrod') { this.sun.color.setHex(0xffdfa8);this.sun.intensity=2.7;this.hemi.color.setHex(0xfff0d5);this.hemi.groundColor.setHex(0x6b8869);this.hemi.intensity=1.55;this.rim.intensity=.65;this.renderer.toneMappingExposure=1.03; }
    if(id==='ecruteak'){this.sun.color.setHex(0xffe0b1);this.sun.intensity=2.7;this.hemi.color.setHex(0xfff0d5);this.hemi.groundColor.setHex(0x7b896c);this.hemi.intensity=1.55;this.rim.intensity=.65;this.renderer.toneMappingExposure=1.03;}
    if(id==='whirl'&&this.caveSpace==='field'&&this.timeOfDay==='day'){this.sun.color.setHex(0xffdfa8);this.sun.intensity=2.7;this.hemi.color.setHex(0xfff0d5);this.hemi.groundColor.setHex(0x749b8e);this.hemi.intensity=1.55;this.rim.intensity=.65;this.renderer.toneMappingExposure=1.03;}
    if(id==='mahogany'){this.sun.color.setHex(0xffdfa8);this.sun.intensity=2.7;this.hemi.color.setHex(0xfff0d5);this.hemi.groundColor.setHex(0x749b8e);this.hemi.intensity=1.55;this.rim.intensity=.65;this.renderer.toneMappingExposure=1.03;}
    if(id==='blackthorn'){this.sun.color.setHex(0xffefd1);this.sun.intensity=2.7;this.hemi.color.setHex(0xfff0d5);this.hemi.groundColor.setHex(0x748c7c);this.hemi.intensity=1.55;this.rim.intensity=.65;this.renderer.toneMappingExposure=1.03;}
    const fieldStyle=outdoor&&this.timeOfDay==='day'?JOHTO_FIELD_STYLE[id]:null;
    if(fieldStyle){
      this.scene.background.setHex(fieldStyle.sky);this.scene.fog=new THREE.Fog(fieldStyle.fog,48,fieldStyle.far);
      this.sun.intensity=fieldStyle.sun;this.hemi.color.setHex(0xf1edda);this.hemi.groundColor.setHex(fieldStyle.ground);this.hemi.intensity=fieldStyle.hemi;
      this.rim.color.setHex(0xc5d8d5);this.rim.intensity=fieldStyle.rim;this.renderer.toneMappingExposure=1.06;
    }
    if(towerIndoor){const sky=this.towerSpace==='bell-upper'?(this.timeOfDay==='night'?0x506c77:0xb8cece):this.towerSpace==='burned'?0x92958a:0xbec1ac;this.scene.background.setHex(sky);this.scene.fog=new THREE.Fog(sky,75,160);this.hemi.color.setHex(0xffefd5);this.hemi.groundColor.setHex(0x929881);this.hemi.intensity=1.85;this.sun.intensity=this.towerSpace==='burned'?1.7:2.1;this.rim.intensity=.8;this.renderer.toneMappingExposure=1.03;}
    if (indoor && !towerIndoor) { this.sun.intensity=.75;this.hemi.color.setHex(0xe5e4c3);this.hemi.groundColor.setHex(0x435e4d);this.hemi.intensity=1.85;this.rim.color.setHex(0xb8d8c6);this.rim.intensity=.45;this.renderer.toneMappingExposure=1.03; }
    if(id==='ice_path'){this.scene.background.setHex(0x385463);this.scene.fog=new THREE.Fog(0x385463,65,170);this.hemi.color.setHex(0xc6e8f1);this.hemi.groundColor.setHex(0x476e86);this.hemi.intensity=1.75;this.sun.color.setHex(0xd1f0f7);this.sun.position.set(-18,40,12);this.sun.intensity=1.25;this.rim.color.setHex(0x8bd4f1);this.rim.intensity=.85;this.renderer.toneMappingExposure=1.06;}
    if(id==='dragon_den'){this.scene.background.setHex(0x2b4955);this.scene.fog=new THREE.Fog(0x2b4955,65,180);this.hemi.color.setHex(0xd0e6df);this.hemi.groundColor.setHex(0x3e6970);this.hemi.intensity=1.7;this.sun.color.setHex(0xcbe9e6);this.sun.position.set(-16,40,10);this.sun.intensity=1.25;this.rim.color.setHex(0x9ed4de);this.rim.intensity=.8;this.renderer.toneMappingExposure=1.05;}
    if(caveIndoor){this.scene.background.setHex(0x263f4d);this.scene.fog=new THREE.Fog(0x263f4d,45,140);this.hemi.color.setHex(0xbadce7);this.hemi.groundColor.setHex(0x2f5b69);this.hemi.intensity=1.45;this.sun.color.setHex(0xb9e5ee);this.sun.position.set(-14,32,6);this.sun.intensity=.85;this.rim.color.setHex(0x86c8e5);this.rim.intensity=1.2;this.renderer.toneMappingExposure=1.08;}
    if (this.timeOfDay === 'night' && !indoor) {
      this.scene.background.setHex(0x142c45); this.scene.fog.color.setHex(0x294254);
      this.sun.color.setHex(0xa5c8ed); this.sun.intensity *= .27;
      this.hemi.color.setHex(0x9ab8dc); this.hemi.groundColor.setHex(0x405c63); this.hemi.intensity *= .53;
      this.rim.color.setHex(0xb9d9ff); this.rim.intensity = .8;
      this.renderer.toneMappingExposure = 1.08;
    }
    this.nativeWorld?.setTimeOfDay?.(this.timeOfDay);
  }

  buildJourneyGuides() {
    if (this.region === 'ecruteak' && !NATIVE_AREAS.ecruteak) {
      this.road([[-22, 0], [-20, 3], [-17, 6]], 2.8);
      this.road([[22, 0], [19, 3], [16, 7]], 2.8);
    }
    for (const exit of getJourneyExits(this.region)) {
      const [dx, dz] = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] }[exit.direction] || [0, -1];
      const x = exit.x - dx * 1.5, z = exit.z - dz * 1.5;
      // Coastal scenery already carries its authored high-resolution destination signposts.
      if (this.region !== 'wakaba') this.sign(x + dz * 2, z - dx * 2, exit.destinationName);
      // A low, pale chevron belongs to the road; the two harbor portals remain blue.
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute([
        x + dx * .7, this.surfaceHeight(x, z) + .065, z + dz * .7,
        x - dx * .45 + dz * .6, this.surfaceHeight(x, z) + .065, z - dz * .45 - dx * .6,
        x - dx * .45 - dz * .6, this.surfaceHeight(x, z) + .065, z - dz * .45 + dx * .6,
      ], 3));
      geometry.computeVertexNormals(); this.regionalResources.add(geometry);
      const arrow = new THREE.Mesh(geometry, this.material(0xf8e9bc, { basic: true, side: THREE.DoubleSide }));
      arrow.name = `road-exit-${exit.destinationRegion}`; this.level.add(arrow);
    }
  }

  batchStaticScenery() {
    // Share one GPU draw for repeated trunks, blocks, rocks and roof pieces.
    // Moving objects retain their original hierarchy and authored animation references.
    const moving = new Set(this.animations.map(animation => animation.mesh || animation.points));
    const groups = new Map();
    this.level.updateMatrixWorld(true);
    const local = this.level.matrixWorld.clone().invert();
    this.level.traverse(mesh => {
      if (!mesh.isMesh || mesh.isInstancedMesh || Array.isArray(mesh.material)) return;
      for (let parent = mesh; parent && parent !== this.level; parent = parent.parent) if (moving.has(parent)) return;
      const key = [mesh.geometry.uuid, mesh.material.uuid, mesh.castShadow, mesh.receiveShadow, mesh.renderOrder].join(':');
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(mesh);
    });
    for (const meshes of groups.values()) {
      if (meshes.length < 2) continue;
      const first = meshes[0], batch = new THREE.InstancedMesh(first.geometry, first.material, meshes.length);
      batch.castShadow = first.castShadow; batch.receiveShadow = first.receiveShadow; batch.renderOrder = first.renderOrder;
      batch.name = `johto-scenery-${meshes.length}`;
      const matrix = new THREE.Matrix4();
      meshes.forEach((mesh, index) => { matrix.multiplyMatrices(local, mesh.matrixWorld); batch.setMatrixAt(index, matrix); mesh.removeFromParent(); });
      batch.instanceMatrix.needsUpdate = true; batch.computeBoundingSphere(); batch.computeBoundingBox();
      this.level.add(batch); this.instancedBatches.push(batch);
    }
  }

  buildBorder() {
    for (let i = 0; i < 19; i++) {
      const x = -26 + i * 2.9;
      if (this.region !== 'wakaba' || x < 13) this.rock(this.level, x, -27, 2.5 + (i % 3) * 0.7, this.region === 'silver' ? 0xced9d6 : 0x6e8173);
      if (this.region === 'ilex' || this.region === 'silver') {
        this.tree(-25.5, x, 1.0 + (i % 3) * 0.15, this.palette.leaf, this.region === 'silver');
        this.tree(25.5, x, 1.0 + ((i + 1) % 3) * 0.15, this.palette.leaf, this.region === 'silver');
      }
    }
    if (this.region !== 'whirl') for (let i = 0; i < 54; i++) {
      const x = Math.sin(i * 54.19) * 23, z = Math.cos(i * 15.33) * 23;
      if (this.region === 'wakaba' && x > 12) continue;
      if (Math.abs(x) < 2.7 || LANDMARKS[this.region].some(([, lx, lz]) => Math.hypot(x - lx, z - lz) < 3)) continue;
      if (i % 5 === 0) this.flower(x, z, this.region === 'ecruteak' ? 0xe4a86f : 0xf3d9ac);
      else this.grass(x, z, this.region === 'silver' ? 0xc1cdbb : this.region === 'ilex' ? 0x83a36e : 0x7e9a61);
    }
    this.particles(this.level, { count: this.region === 'ilex' ? 90 : 42, color: this.region === 'ilex' ? 0xd8ffd0 : this.region === 'silver' ? 0xffffff : this.palette.sun, mode: this.region === 'silver' ? 'snow' : 'float', spread: 27, height: 13, size: this.region === 'silver' ? 0.08 : 0.09 });
  }

  buildWakaba() {
    const world = createCoastalWorld(THREE, { reducedMotion: this.reducedMotion });
    this.level.add(world.root);
    return world;
  }

  buildIlex() {
    this.road([[0, 25], [-1, 17], [2, 10], [0, 3], [0, -5], [-5, -16], [-4, -25]], 3.0);
    this.road([[0, 0], [-8, -5], [-17, -10], [-21, -14]], 2.3);
    this.road([[0, 7], [8, 7], [15, 9], [20, 14]], 2.1);
    this.road([[0, 14], [-4, 19], [-12, 22]], 2.0);
    for (const [x, z, s] of [[-20, 3, 1.5], [-16, 18, 1.3], [-11, 10, 1.2], [-8, -1, 0.8], [9, -6, 1.4], [16, -13, 1.6], [-12, -19, 1.4], [12, 19, 1.4], [21, 1, 1.4], [4, -21, 1.5], [18, -21, 1.1]]) this.tree(x, z, s);
    this.ring(this.level, 0, 0, 2.9, 3.5, 0xa1ae85, 0.85, 0.045);
    this.ring(this.level, 0, 0, 1.8, 1.9, 0xa9dda1, 0.45, 0.065);
    this.box(this.level, 0, 0.15, -2.8, 3.3, 0.3, 2.1, 0x899580);
    this.building(0, -3.0, { width: 2.7, depth: 1.8, height: 2.0, roof: 0x658775, walls: 0xa39872 });
    this.box(this.level, 0, 1.2, -1.92, 0.65, 0.82, 0.12, 0x69ba91, { emissive: 0x53ae76 });
    this.sign(0, 3.4, '時間 · 너도밤나무 사당');
    for (const x of [-3.4, 3.4]) this.lantern(x, -1, 0xb5e4a0, 1.1);
    // Three places tell the same forest's past, present and possible future.
    this.tree(-19, -12, 1.4, 0x738e74);
    for (let i = 0; i < 5; i++) {
      const root = this.box(this.level, -17.5 + Math.cos(i * 1.2) * 1.2, 0.18, -10 + Math.sin(i * 1.2) * 1.4, 2.9, 0.36, 0.3, 0x8a795f);
      root.rotation.y = i * 1.2; root.rotation.z = i % 2 ? 0.1 : -0.1;
    }
    this.ring(this.level, -17, -10, 1.4, 1.55, 0xcbd5a4, 0.6);
    this.cylinder(this.level, 15, 0.0, 9, 2.4, 2.6, 0.2, 0x638e98, 24, { opacity: 0.9 });
    for (let i = 0; i < 11; i++) this.rock(this.level, 15 + Math.cos(i * TAU / 11) * 2.65, 9 + Math.sin(i * TAU / 11) * 2.65, 0.55, 0x93a497);
    this.ring(this.level, 15, 9, 0.5, 0.57, 0xc1e3dc, 0.6, 0.13);
    this.tree(-4, 19, 0.3, 0xa0b977);
    this.ring(this.level, -4, 19, 1.25, 1.35, 0xe0d5a0, 0.75);
    for (let i = 0; i < 7; i++) this.flower(-4 + Math.cos(i * TAU / 7) * 1.8, 19 + Math.sin(i * TAU / 7) * 1.8, 0xe4dcac);
    this.particles(this.level, { count: 52, spread: 6, height: 6, size: 0.13, color: 0xc1ffa6, center: [0, 0], mode: 'firefly' });
  }

  buildEcruteak() {
    this.road([[0, 25], [0, 16], [1, 7], [0, -5], [0, -18], [0, -25]], 4);
    this.road([[-24, 4], [-17, 6], [-8, 5], [0, 4], [9, 5], [16, 7], [24, 6]], 2.8);
    this.road([[0, -4], [-8, -8], [-15, -12]], 2.6);
    this.box(this.level, 0, 0.04, -5, 5.5, 0.08, 5.5, 0xb1ada1);
    this.ring(this.level, 0, -5, 1.1, 1.7, 0x776c5e, 1);
    this.cylinder(this.level, 0, 0.45, -5, 0.8, 1.1, 0.8, 0x6f645a, 8);
    for (let i = 0; i < 6; i++) { const log = this.box(this.level, 0, 0.92 + (i % 2) * 0.18, -5, 1.5, 0.2, 0.28, 0x71604d); log.rotation.y = i * 0.9; }
    this.sign(3.6, -3, '세 갈래 기억의 봉화');
    this.burnedTower(-15, -14);
    this.sign(-15, -9.6, '불탄탑 · 남아 있는 기억');
    this.pagoda(0, -22);
    this.sign(0, -16.2, '방울탑');
    for (const [x, z] of [[-6, -13], [6, -13], [-5, -21], [5, -21]]) this.lantern(x, z, 0xffd08a, 2.5);
    this.building(-13, 15, { width: 6, depth: 4, roof: 0xcb7e70 });
    this.box(this.level, -13, 2.8, 17.1, 1.0, .64, .12, 0xc87565);
    this.box(this.level, -13, 2.8, 17.18, .47, .12, .06, 0xfff4d9);
    this.box(this.level, -13, 2.8, 17.18, .12, .47, .06, 0xfff4d9);
    this.building(14, -6, { width: 6, depth: 4, roof: 0x8c7161 });
    for (const [x, z, s] of [[-22, 16, 1.1], [-7, 18, 0.9], [9, 17, 1.1], [21, 15, 1.2], [21, -16, 1.3], [-7, -22, 0.8], [-21, -1, 0.9], [8, -1, 0.8]]) this.tree(x, z, s);
    this.traceStone(-17, 6, 0xc5b6eb, 'bolt');
    this.traceStone(16, 7, 0xecb47b, 'fire');
    this.traceStone(0, 18, 0x9ed9dc, 'water');
    this.fence(-12, 10, 7); this.fence(12, 12, 6);
    this.particles(this.level, { count: 25, color: 0xe7c98f, spread: 6, height: 4.7, center: [-15, -12], mode: 'ash' });
  }
  burnedTower(x, z) {
    this.box(this.level, x, 0.16, z, 6.5, 0.32, 5.8, 0x938a7b);
    for (let i = 0; i < 7; i++) {
      const px = x + (i % 3 - 1) * 2.3, pz = z + (Math.floor(i / 3) - 1) * 2.1;
      this.box(this.level, px, 1.3 + (i % 2) * 0.5, pz, 0.43, 2.6 + (i % 2), 0.43, 0x554d45);
      this.solid(px, pz, 0.42);
    }
    for (let i = 0; i < 5; i++) {
      const beam = this.box(this.level, x - 2 + i * 1.0, 0.4, z + (i % 3 - 1), 3.2, 0.28, 0.36, 0x5b5247);
      beam.rotation.y = i * 0.8;
    }
    for (let i = 0; i < 6; i++) this.rock(this.level, x + Math.sin(i * 3) * 3, z + Math.cos(i * 3) * 2.5, 0.6, 0x80786a);
  }
  pagoda(x, z) {
    const group = new THREE.Group(); group.position.set(x, 0, z); this.level.add(group);
    this.box(group, 0, 0.2, 0, 7.1, 0.4, 5.5, 0xb9b19c);
    for (let floor = 0; floor < 4; floor++) {
      const width = 5.8 - floor * 0.85, y = 0.4 + floor * 2.45;
      this.box(group, 0, y + 0.9, 0, width * 0.7, 1.8, width * 0.57, 0xddcda4);
      for (const px of [-width * 0.33, width * 0.33]) for (const pz of [-width * 0.27, width * 0.27]) this.box(group, px, y + 0.85, pz, 0.25, 1.9, 0.25, 0x8c5141);
      this.box(group, 0, y + 0.55, width * 0.3, width * 0.7, 0.16, 0.15, 0x915a47);
      const roof = this.cylinder(group, 0, y + 2.0, 0, 0.12, width * 0.76, 1.15, 0x796b58, 4);
      roof.rotation.y = Math.PI / 4; roof.scale.z = 0.8;
      this.box(group, 0, y + 1.5, 0, width + 0.4, 0.15, width * 0.8 + 0.2, 0x8a785c);
    }
    this.cylinder(group, 0, 11.1, 0, 0.04, 0.1, 2.3, 0xd7ba78, 8);
    for (let i = 0; i < 4; i++) this.cylinder(group, 0, 10.6 + i * 0.3, 0, 0.25 - i * 0.04, 0.25 - i * 0.04, 0.07, 0xd7ba78, 12);
    this.solid(x, z, 2.5);
    for (let i = 0; i < 3; i++) this.box(group, 0, 0.12 + i * 0.12, 3.3 - i * 0.45, 3.0, 0.24, 1.3, 0xbdb8a7);
  }
  traceStone(x, z, color, kind) {
    this.ring(this.level, x, z, 1.7, 2, color, 0.45);
    for (let i = 0; i < 3; i++) this.rock(this.level, x + Math.cos(i * TAU / 3) * 1.5, z + Math.sin(i * TAU / 3) * 1.5, 0.45, 0x9e9d8b);
    if (kind === 'bolt') {
      for (let i = 0; i < 3; i++) { const shard = this.box(this.level, x + (i % 2 ? -0.22 : 0.22), 0.3 + i * 0.35, z, 0.6, 0.1, 0.25, color, { emissive: color }); shard.rotation.z = -0.6; }
    } else if (kind === 'fire') {
      this.mesh(this.level, this.geometry('crystal', () => new THREE.OctahedronGeometry(1, 0)), this.material(color, { emissive: color }), x, 0.65, z, 0.4, 0.7, 0.4);
    } else this.ring(this.level, x, z, 0.5, 0.64, color, 0.85, 0.16);
  }

  buildWhirl() {
    this.box(this.level, 0, -0.12, 0, 53, 0.15, 53, 0x4b8eaa, { opacity: 0.95 });
    this.cylinder(this.level, 0, -0.35, 0, 5.9, 6.6, 0.8, 0x8e9f9a, 16);
    for (const [x, z, r] of [[-15, 12, 4], [-18, -8, 3.8], [18, -7, 4], [0, -18, 4], [0, 15, 3.9], [10, 11, 3]]) {
      this.cylinder(this.level, x, -0.33, z, r, r + 0.4, 0.7, 0x93a29a, 12);
      this.ring(this.level, x, z, r + 0.2, r + 0.33, 0xc7e0d5, 0.35, -0.02);
    }
    // An unbroken cross of stone causeways connects every bell; water never becomes an invisible trap.
    this.road([[0, 25], [0, 15], [0, 0], [0, -18], [0, -23]], 3.0);
    this.road([[-23, -9], [-18, -8], [-9, -4], [0, 0], [8, -3], [18, -7], [23, -9]], 3.0);
    this.road([[-15, 12], [-8, 10], [0, 7], [10, 11]], 2.6);
    for (const [, x, z] of LANDMARKS.whirl.slice(1, 4)) this.bell(x, z);
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8, x = Math.cos(a) * 5.1, z = Math.sin(a) * 5.1;
      this.cylinder(this.level, x, 1.35, z, 0.3, 0.47, 2.7, 0x798e92, 8);
      this.cylinder(this.level, x, 2.8, z, 0.55, 0.55, 0.23, 0xa9b8ae, 8);
      this.solid(x, z, 0.55);
    }
    this.ring(this.level, 0, 0, 2.5, 2.65, 0x9debf2, 0.65, 0.18);
    this.ring(this.level, 0, 0, 3.2, 3.35, 0xbfdfd4, 0.7, 0.16);
    for (let i = 0; i < 3; i++) {
      const ring = this.ring(this.level, 0, 0, 7.5 + i * 2.8, 7.65 + i * 2.8, 0xb7e4e7, 0.25 - i * 0.035, -0.02);
      this.animations.push({ mesh: ring, mode: 'tide', seed: i });
    }
    this.sign(3.6, 5, '바다의 수호자 · 공명제단');
    this.building(-16, 15, { width: 3.3, depth: 2.2, height: 2.2, roof: 0x788d8e, open: true });
    this.box(this.level, -15, 0.8, 12, 1.6, 0.15, 1, 0xa7aa91);
    this.cylinder(this.level, -15, 1.45, 11.8, 0.12, 0.12, 1.1, 0x5a7985, 8);
    this.sign(-15, 9.5, '세 갈래 해류 관측대');
    for (let i = 0; i < 15; i++) {
      const x = Math.sin(i * 6.7) * 23, z = Math.cos(i * 3.5) * 23;
      if (Math.abs(x) < 6 || LANDMARKS.whirl.some(([, lx, lz]) => Math.hypot(x - lx, z - lz) < 5)) continue;
      this.rock(this.level, x, z, 1.1 + i % 3 * 0.5, 0x6b858c, -0.25);
    }
    for (const [x, z] of [[-3, 13], [3, -11], [-10, -6], [10, -5]]) this.lantern(x, z, 0xb3eff2, 1.5);
  }
  bell(x, z) {
    this.box(this.level, x, 0.1, z, 2.8, 0.2, 2.4, 0xb3b8aa);
    for (const dx of [-1.05, 1.05]) { this.box(this.level, x + dx, 1.55, z, 0.2, 3.1, 0.22, 0x677e7d); this.solid(x + dx, z, 0.3); }
    this.box(this.level, x, 3.0, z, 2.7, 0.22, 0.4, 0x677e7d);
    this.cylinder(this.level, x, 2.4, z, 0.38, 0.65, 1.05, 0xb9bc9a, 10, { metalness: 0.4 });
    this.cylinder(this.level, x, 1.76, z, 0.1, 0.14, 0.4, 0x7a8979, 8);
    this.ring(this.level, x, z, 1.5, 1.65, 0xb5e8e8, 0.6);
  }

  buildSilver() {
    this.road([[0, 25], [-2, 16], [2, 7], [0, -1], [3, -8], [0, -14], [-1, -23]], 3.5);
    this.road([[-2, 11], [-11, 7], [-18, 3]], 2.8);
    this.building(-12, 3, { width: 5, depth: 4.5, roof: 0x6d8790, walls: 0xb6b2a0 });
    this.sign(-11, 8, '은빛산 탐사 쉼터');
    for (const [x, z, s] of [[-18, 15, 1.2], [-9, 16, 1], [10, 18, 1.2], [17, 10, 1.3], [-18, -8, 1], [15, -12, 0.9], [-10, -18, 0.7]]) this.tree(x, z, s, this.palette.leaf, true);
    for (let i = 0; i < 12; i++) {
      const side = i % 2 ? 1 : -1, x = side * (16 + (i % 3) * 3), z = -20 + i * 3.9;
      const rock = this.rock(this.level, x, z, 3.7 + i % 3, 0x8d9c9c);
      this.rock(this.level, x, z, 2.8 + i % 3, 0xd8e2db, rock.position.y + 1.4);
      this.solid(x, z, 2.9);
    }
    this.cylinder(this.level, 0, 0.08, -11, 3, 3.4, 0.4, 0xb6c2b7, 10);
    this.ring(this.level, 0, -11, 2.5, 2.65, 0xecdfae, 0.7, 0.3);
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + i * Math.PI / 4;
      this.cylinder(this.level, Math.cos(a) * 3.1, 1.2, -11 + Math.sin(a) * 3.1, 0.16, 0.22, 2.4, 0x8a9792, 7);
    }
    this.sign(0, -7, '별빛 전망대');
    for (const [x, z] of [[-3.5, 12], [5, 3], [-3, -8]]) this.lantern(x, z, 0xffedbc, 1.5);
    this.fence(-6, -6, 7, -0.4); this.fence(8, -14, 7, Math.PI / 2);
  }

  async loadWildlife(epoch) {
    if(this.legendRealm)return;
    if(this.disposed||epoch!==this.epoch)return;
    if(epoch===this.epoch){this.syncRedGyarados();this.syncSudowoodo();}
    if (!this.resources) return;
    const region = this.region, metadata = WORLD_REGIONS[region];
    if (region === 'dawn' || !NATIVE_AREAS[region] && metadata?.type === 'town') return;
    this.syncLegendaryWildlife();
    const layout = NATIVE_AREAS[region]?.layout || (isJourneyRegion(region) ? getJourneyLayout(region) : null);
    const pool = metadata?.wildlife || [];
    const legacy = WILDLIFE[region] || [];
    const authored = layout?.wildlife || Array.from({ length: legacy.length ? Math.min(7, Math.max(6, pool.length)) : 0 }, (_, index) => {
      const [originalId, x, z] = legacy[index % legacy.length], speciesId = pool[index % pool.length] || originalId;
      return { speciesId, x: x + (index >= legacy.length ? .85 : -.3), z: z + (index >= legacy.length ? .7 : -.3), radius: 2.1, period: [163, 164, 167, 168, 169, 197, 198, 200].includes(speciesId) ? 'night' : [161, 165, 166].includes(speciesId) ? 'day' : 'any' };
    });
    this.wildlifeLoads??=new Map();
    const existing=[...this.wildlife.map(actor=>actor.roamer.config),...[...this.beastLoads.keys()].map(key=>({key,speciesId:Number(key.split('-').at(-1))})),...[...this.wildlifeLoads.values()].filter(load=>load.epoch===epoch).map(load=>load.config),...[...(this.wildlifeRespawns?.values()||[])].filter(record=>record.epoch===epoch).map(record=>record.config)];
    const cap=NATIVE_AREAS[region]?.maxWildlife||7,sites=investigationsIn(region),keys=new Set(existing.map(c=>c.key));
    const rare=investigationConfigs(this.storyProgress||{},region).filter(c=>!keys.has(c.key)).slice(0,Math.max(0,cap-existing.length));
    const configs=[...rare,...selectWildlifeConfigs(authored,{timeOfDay:this.timeOfDay,maxWildlife:cap-sites.length,region,existing:existing.filter(c=>!c.investigationId)})];
    const tasks=configs.map((config,index)=>{
      const pending={epoch,config,task:null};this.wildlifeLoads.set(config.key,pending);
      const task=Promise.resolve().then(async()=>{
      let model;
      try {
        const roamer = createRoamer(config, index, (x, z) => this.wildlifeWalkable(region, x, z, config.medium));
        if (!roamer) return;
        const resources = config.speciesId <= 151 ? this.kantoResources : this.resources;
        if (!resources?.create) return;
        // PokemonResources shares pending species loads, geometry and textures across actors.
        const shiny=config.investigationId?config.shiny:rollWildShiny();roamer.shiny=shiny;
        model = await resources.create(config.speciesId, { shiny, maxDimension: 5.5, scale: 1.2 });
        if (this.disposed || epoch !== this.epoch || config.investigationId&&!investigationMatches(this.storyProgress||{},config)) { model.userData.release?.(); return; }
        this.actors.add(model);model.visible=this.towerSpace==='field'&&this.caveSpace==='field'; model.position.set(roamer.x, this.wildlifeHeight(roamer.x, roamer.z, config.medium, region), roamer.z); model.rotation.y = roamer.yaw;
        this.wildlife.push({ id: config.speciesId, shiny:Boolean(model.userData.shiny), model, index, roamer });
        this.trimWildlife();
      } catch (error) { model?.userData.release?.(); if (epoch === this.epoch && !this.disposed) this.reportError(error, `야생 ${config.speciesId}`); }
      finally {if(this.wildlifeLoads.get(config.key)===pending)this.wildlifeLoads.delete(config.key);}
      });pending.task=task;return task;
    });
    await Promise.all(tasks);
    if (!this.disposed && epoch === this.epoch) {this.syncLegendaryWildlife();await Promise.all([this.syncRedGyarados(),this.syncSudowoodo()]);}
  }

  availableBeasts() { return []; } // Each beast now waits inside its own isolated map.

  trimWildlife() {
    while (this.wildlife.length > (NATIVE_AREAS[this.region]?.maxWildlife || 8)) {
      let index = this.wildlife.length - 1;
      if(this.region==='ecruteak'&&NATIVE_AREAS.ecruteak){
        // The five native species must remain collectible after the three original beasts arrive.
        const counts=new Map();for(const actor of this.wildlife)if(!actor.roamer.config.legendaryRoamer)counts.set(actor.id,(counts.get(actor.id)||0)+1);
        while(index>=0&&(this.wildlife[index].roamer.config.legendaryRoamer||this.wildlife[index].roamer.reserved||(counts.get(this.wildlife[index].id)||0)<=1))index--;
      }else while (index >= 0 && (this.wildlife[index].roamer.config.legendaryRoamer || this.wildlife[index].roamer.config.investigationId || this.wildlife[index].roamer.reserved)) index--;
      if (index < 0) return;
      this.wildlife[index].model.userData.release?.(); this.wildlife.splice(index, 1);
    }
  }

  protectedWildlifeCount(){
    const protectedActors=this.wildlife.filter(actor=>actor.roamer.reserved||actor.roamer.config.legendaryRoamer);
    if(this.region!=='ecruteak')return protectedActors.length;
    const reservedSpecies=new Set(protectedActors.filter(actor=>!actor.roamer.config.legendaryRoamer).map(actor=>actor.id));
    const remainingSpecies=new Set(this.wildlife.filter(actor=>!actor.roamer.config.legendaryRoamer&&!reservedSpecies.has(actor.id)).map(actor=>actor.id));
    return protectedActors.length+remainingSpecies.size;
  }
  syncLegendaryWildlife() {
    for(let i=this.wildlife.length-1;i>=0;i--){const actor=this.wildlife[i];if(actor.roamer.config.legendaryRoamer&&!actor.roamer.reserved){actor.model.userData.release?.();this.wildlife.splice(i,1);}}
    this.legendSpaces?.syncGates();
  }

  wildlifeWalkable(region, x, z, medium = 'ground') {
    if(this.legendRealm&&region===this.region)return isRealmWalkable(this.legendRealm.id,x,z,.6);
    if(region===this.region&&WHIRL_INTERIORS[this.caveSpace])return medium==='water'?whirlInteriorWaterAt(this.caveSpace,x,z,.27):isWhirlInteriorWalkable(this.caveSpace,x,z,.27);
    if(region===this.region&&INTERIORS[this.towerSpace])return medium!=='water'&&isInteriorWalkable(this.towerSpace,x,z,.27);
    if(region==='route36'&&this.route36Blocking&&!isRoute36NorthGateClear(x,z,.27))return false;
    if(region==='dragon_den'&&NATIVE_AREAS.dragon_den)return isDragonDenWildlifeWalkable({medium},x,z);
    if(region==='mahogany'&&NATIVE_AREAS.mahogany)return isMahoganyWildlifeWalkable({medium},x,z);
    if(region==='whirl'&&NATIVE_AREAS.whirl)return isOlivineWildlifeWalkable({medium},x,z);
    if (NATIVE_AREAS[region]) return NATIVE_AREAS[region].walkable(x, z, .27);
    if (isJourneyRegion(region) && medium === 'water') return isJourneyWater(region, x, z, .27);
    if (isJourneyRegion(region)) return isJourneyWalkable(region, x, z, .27);
    if (Math.abs(x) > 22.5 || Math.abs(z) > 22.5) return false;
    return this.solids.every(solid => solid.halfWidth != null
      ? Math.abs(x - solid.x) >= solid.halfWidth + .27 || Math.abs(z - solid.z) >= solid.halfDepth + .27
      : Math.hypot(x - solid.x, z - solid.z) >= solid.radius + .27);
  }

  async setPartner(id, { kanto = false, shiny = false } = {}) {
    const epoch = ++this.partnerEpoch;
    const resources = kanto ? this.kantoResources : this.resources;
    if (!resources?.create) throw new Error('동료 포켓몬의 3D 자료가 준비되지 않았습니다.');
    const model = await resources.create(Number(id), { shiny, maxDimension: 5, scale: 1.3 });
    if (this.disposed || epoch !== this.partnerEpoch) { model.userData.release?.(); return null; }
    this.partner?.userData.release?.();
    this.partner = model; this.player.add(model); model.position.set(0, 0, 0); model.rotation.y = Math.PI;
    this.playerRing.visible = true;
    return model;
  }

  async showPokemon(id, { legendary = false, shiny = false, fieldPoint = null, medium = 'ground' } = {}) {
    if(this.legendRealm)return this.legendSpaces.claimModel(id);
    if(this.towerSpace!=='field'||this.caveSpace!=='field'&&!(this.region==='whirl'&&this.caveSpace==='sanctum'&&legendary&&Number(id)===249))return null;
    this.cancelTimeEcho();this.cancelHoohMemory();this.cancelLugiaMemory();this.cancelRedMemory();this.cancelDragonMemory();
    this.hidePokemon();
    const epoch = this.encounterEpoch;
    const resources = Number(id) <= 151 ? this.kantoResources : this.resources;
    if (!resources?.create) throw new Error('만날 포켓몬의 3D 자료가 준비되지 않았습니다.');
    const featured = legendary && [249, 250, 251].includes(Number(id));
    const redGyarados=Number(id)===130&&shiny&&this.region==='mahogany'&&medium==='water';
    const model = await resources.create(Number(id), { shiny, scale: featured || redGyarados ? 1 : legendary ? 1.4 : 1.2, maxDimension: redGyarados ? 8 : featured ? 12 : legendary ? 6.4 : 5.5 });
    if (this.disposed || epoch !== this.encounterEpoch) { model.userData.release?.(); return null; }
    const field = !legendary && Array.isArray(fieldPoint) && fieldPoint.length === 2 && fieldPoint.every(Number.isFinite);
    const fallback = NATIVE_AREAS[this.region] ? NATIVE_AREAS[this.region].safe(this.player.position.x, this.player.position.z - 5.5) : { x: clamp(this.player.position.x, -20, 20), z: clamp(this.player.position.z - 5.5, -20, 20) };
    let [x, z] = legendary && this.objective?.point ? this.objective.point : field ? fieldPoint : [fallback.x, fallback.z];
    let dimensions = null;
    const airAnimation = redGyarados ? 'animation.gyarados.surface_water_idle' : featured && [249, 250].includes(Number(id)) ? model.userData.animationNames?.find(name => name.endsWith('.air_idle')) : null;
    if(redGyarados){this.poseRedMemory(model,0);model.updateMatrixWorld(true);const size=new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());model.scale.multiplyScalar(8/Math.max(size.x,size.y,size.z,.001));model.updateMatrixWorld(true);dimensions=new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());}
    if (featured) {
      if (airAnimation) model.userData.update(0, { action: airAnimation });
      if(Number(id)===249&&this.region==='whirl')model.userData.bones?.get('wings_open')?.scale.setScalar(1);
      model.updateMatrixWorld(true);
      const initialSize = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
      const longest = Math.max(initialSize.x, initialSize.y, initialSize.z, 0.001);
      const targetSize = Number(id) === 251 ? 3.5 : Number(id) === 249 ? 10.5 : 10;
      model.scale.multiplyScalar(targetSize / longest);
      model.updateMatrixWorld(true);
      dimensions = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
      // Keep the shrine, temple roofs and altar pillars behind the actual apparition.
      try{[x,z]=legendEncounterPoint({speciesId:Number(id),region:this.region,caveSpace:this.caveSpace,point:[x,z],walkable:(a,b)=>this.isFieldPositionAllowed(a,b,.8)});}
      catch(error){model.userData.release?.();throw error;}
    }
    this.encounter = model; this.actors.add(model);
    const floating = featured;
    model.position.set(x, redGyarados ? .1 : floating ? (Number(id) === 251 ? 4.6 : 5.2)+(NATIVE_AREAS[this.region]?this.surfaceHeight(x,z):0) : this.wildlifeHeight(x, z, field ? medium : 'ground'), z);
    model.rotation.y = featured ? this.orbit.yaw - 0.18 : Math.atan2(this.player.position.x - x, this.player.position.z - z);
    this.encounterInfo = { id: Number(id), legendary, featured, airAnimation, ...(redGyarados?{uniqueEncounterId:'redGyarados',shiny:true}:{}), x, z, baseY: model.position.y, floating, dimensions: dimensions ? { x: dimensions.x, y: dimensions.y, z: dimensions.z } : null, centerY: model.position.y + (dimensions?.y || model.userData.height || 2) / 2 };
    return model;
  }
  hidePokemon() { this.encounterEpoch++; this.encounter?.userData.release?.(); this.encounter = null; this.encounterInfo = null; }
  reportError(error, source = '') {
    const message = `${source ? `${source}: ` : ''}${error.message || error}`;
    this.errors.push(message); this.onError?.(new Error(message));
  }

  setStoryProgress(progress = {}) {
    this.storyProgress = progress || {};
    this.legendSpaces?.syncGates();
    if(this.legendRoom)return;
    if(this.region==='goldenrod'&&this.player){const p=this.playerPosition,n=this.normalizeFieldPosition(p.x,p.z);if(Math.hypot(n.x-p.x,n.z-p.z)>.01)this.setPlayerPosition(n.x,n.z);}
    this.syncRedGyarados();
    this.syncSudowoodo();
    this.syncTogepi();
    this.syncRoute36Barrier();
    if(this.fieldSupplyProps)this.fieldSupplyProps.root.visible=!this.legendRealm&&this.towerSpace==='field'&&this.caveSpace==='field';
    this.syncLegendaryWildlife();
    const events = this.storyProgress.events || {}, h = events.hooh || {}, l = events.lugia || {}, c = events.celebi || {};
    const seaSites = this.storyProgress.research?.whirl?.sites || [];
    const key = [this.region, this.caveSpace, h.step, h.phase, l.step, l.phase, c.step, c.phase, seaSites.join(',')].join(':');
    if (key === this.memoryKey) return;
    this.memoryKey = key; this.memoryGroup.clear();
    const glow = (x, z, color, height = 1) => {
      const baseY=this.region==='ecruteak'?ecruteakHeight(x,z)+.08:NATIVE_AREAS[this.region]?this.surfaceHeight(x,z):0;
      this.ring(this.memoryGroup, x, z, 1.1, 1.18, color, 0.52, baseY+.21);
      this.mesh(this.memoryGroup, this.geometry('memory-orb', () => new THREE.IcosahedronGeometry(0.17, 1)), this.material(color, { basic: true }), x, baseY+height, z);
    };
    if (this.region === 'ecruteak') {
      const {thunder,fire,purify,beacon,tower}=ECRUTEAK_LAYOUT.storySites;
      if (h.step >= 2) glow(...thunder, 0xe1c7ff);
      if (h.step >= 3) glow(...fire, 0xffca89);
      if (h.step >= 4) glow(...purify, 0xa9e6ed);
      if (h.step >= 5) {
        const y=ecruteakHeight(...beacon)+.08;
        this.mesh(this.memoryGroup, this.geometry('memory-flame', () => new THREE.OctahedronGeometry(1, 0)), this.material(0xffcf83, { emissive: 0xffa94d }), beacon[0], y+1.35, beacon[1], 0.38, 0.75, 0.38);
        const light = new THREE.PointLight(0xffc076, 4, 12, 2); light.position.set(beacon[0],y+2.3,beacon[1]); this.memoryGroup.add(light);
        this.ring(this.memoryGroup, ...beacon, 2.1, 2.2, 0xffdaa1, 0.6,y+.08);
      }
      if (h.step >= 6) glow(...tower, 0xffdfa3, 4.5);
    }
    if(this.region==='whirl'){
      for (const key of ['current','west-bell','east-bell','depth-bell']) {
        const site = OLIVINE_LAYOUT.storySites[key];
        if (site.space === this.caveSpace && seaSites.includes(`lugia-${key}`)) glow(...site.point, 0xacecf3, 2.5);
      }
      if(l.step>=6&&this.caveSpace==='sanctum'){const point=OLIVINE_LAYOUT.storySites.storm.point;this.ring(this.memoryGroup,...point,2.8,2.96,0xacecf3,.7,this.surfaceHeight(...point)+.15);}
    }
    if (this.region === 'ilex') {
      const {past,present,future,shrine}=AZALEA_LAYOUT.storySites;
      if (c.step >= 2) glow(...past, 0xd7e7af);
      if (c.step >= 3) glow(...present, 0xafeee0);
      if (c.step >= 4) {
        glow(...future, 0xc4f2b2);
        this.mesh(this.memoryGroup, this.geometry('future-canopy', () => new THREE.IcosahedronGeometry(1, 0)), this.material(0xb0e5a6, { opacity: 0.3, emissive: 0x5c965a }), future[0], this.surfaceHeight(...future)+1.75, future[1], 1.1, 1.2, 1.1);
      }
      if (c.step >= 5) for (let i = 0; i < 3; i++) glow(shrine[0]+Math.cos(i * TAU / 3) * 1.8, shrine[1]+Math.sin(i * TAU / 3) * 1.8, [0xe6dfb1, 0xa4ebbe, 0xc5b6ed][i], 1.7);
    }
  }

  clearTravelPortals() {
    for (const portal of this.travelPortals || []) portal.dispose();
    this.travelPortals = [];
  }

  setObjective(objective) {
    this.markers.clear();
    for (const resource of this.markerResources) resource.dispose();
    this.markerResources.clear();
    this.objectiveGem = null;
    this.objective = objective?.point ? { ...objective, point: [...objective.point] } : null;
    if (!this.objective) return;
    const space=this.legendRealm?'legend-'+this.legendRealm.id:this.caveSpace!=='field'?this.caveSpace:this.towerSpace;
    if(this.objective.space&&this.objective.space!==space){this.objective=null;return;}
    if(this.objective.approachOnly)return;
    const [x, z] = this.objective.point, color = 0xffd36e, y = this.surfaceHeight(x, z);
    this.markers.name = 'mission-ground-marker'; this.markers.userData.kind = 'mission';
    this.ring(this.markers, x, z, 1.12, 1.25, color, 0.9, y + 0.1);
    this.ring(this.markers, x, z, 1.48, 1.52, color, 0.5, y + 0.09);
    this.ring(this.markers, x, z, 0.04, 0.8, color, 0.12, y + 0.085);
    for (let i = 0; i < 4; i++) {
      const angle = i * Math.PI / 2, mark = this.mesh(this.markers, this.geometry('mission-notch', () => new THREE.PlaneGeometry(0.24, 0.24)), this.material(color, { basic: true, side: THREE.DoubleSide }), x + Math.sin(angle) * 1.56, y + 0.11, z + Math.cos(angle) * 1.56);
      mark.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
    }
    this.objectiveGem = this.mesh(this.markers, this.geometry('objective-gem', () => new THREE.OctahedronGeometry(0.22, 0)), this.material(color, { basic: true }), x, y + 0.95, z);
    this.objectiveGem.userData.baseY = y + 0.95;
    const canvas = document.createElement('canvas'); canvas.width = 768; canvas.height = 160;
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#183a39eb'; ctx.fillRect(0, 0, 768, 160);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffdb85'; ctx.font = '600 35px Pretendard, sans-serif'; ctx.fillText('미션 · 기록 조사', 384, 45);
    ctx.fillStyle = '#f0edd9'; ctx.font = '500 30px Pretendard, sans-serif'; ctx.fillText(this.objective.title || '미션 조사 지점', 384, 111, 720);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({ map: texture, depthWrite: false, transparent: true });
    this.markerResources.add(texture); this.markerResources.add(material);
    const label = new THREE.Sprite(material); label.position.set(x, y + 2.05, z); label.scale.set(5.2, 1.08, 1); label.userData.kind = 'mission-label'; this.markers.add(label);
  }

  clearCue() {
    if (this.cue?.name === 'attack') { this.partnerAction = ''; this.encounterHitFlash = 0; }
    if (this.cueGroup) { this.cueGroup.clear(); this.cueGroup.position.y = 0; }
    for (const resource of this.cueResources || []) resource.dispose();
    this.cueResources?.clear();
    this.animations = (this.animations || []).filter(animation => animation.scope !== 'cue');
    this.cue = null; this.rainbow = null; this.cueLight = null;
  }

  /** Authored story beats: blue sea resonance; ash → golden beacon → rainbow; three eras of forest. */
  playCue(input = '') {
    if (this.disposed) return;
    const name = String(typeof input === 'object' ? input.kind || input.id || input.cue || '' : input).toLowerCase();
    this.clearCue();
    const quick = /^(attack|warning|dodge|capture|encounter)$/.test(name);
    const featuredCue = /lugia|storm|hooh|ho-oh|rainbow|celebi|time/.test(name) && this.encounterInfo?.featured;
    const center = (quick || featuredCue) && this.encounterInfo ? [this.encounterInfo.x, this.encounterInfo.z] : this.objective?.point || (this.region === 'ecruteak' ? ECRUTEAK_LAYOUT.storySites.beacon : [0, 0]);
    const [x, z] = center;
    if (quick) return this.playBattleCue(name, center);
    if (NATIVE_AREAS[this.region]) this.cueGroup.position.y = this.surfaceHeight(x, z);
    const sea = /lugia|storm|tide|bell|current|ocean|sea|resonan/.test(name);
    const fire = /hooh|ho-oh|rainbow|fire|ash|flame|beacon|gold|thunder|purif/.test(name);
    const time = /celebi|past|present|future|time|forest|root|seed|era/.test(name);
    const color = sea ? 0x8aeaff : fire ? /rain|purif/.test(name) ? 0xb2e7f0 : /thunder/.test(name) ? 0xd8c4ff : /ash/.test(name) ? 0xcfc5b2 : 0xffd17b : time ? /past/.test(name) ? 0xe5d9a1 : /future/.test(name) ? 0xb9b2ff : 0xb4ffbd : this.palette.accent;
    this.cue = { name, center, sea, fire, time, age: 0, duration: /storm|rainbow|time-return|return|awak|appear|final/.test(name) ? 11 : 7, color };
    for (let i = 0; i < (sea ? 5 : 3); i++) {
      const ring = this.ring(this.cueGroup, x, z, 1 + i * 1.5, 1.07 + i * 1.5, color, 0.48, 0.24 + i * 0.05);
      this.animations.push({ mesh: ring, mode: sea ? 'seaCue' : 'cueRing', seed: i, scope: 'cue' });
    }
    const count = this.reducedMotion ? 28 : /storm/.test(name) ? 220 : 125;
    const particle = this.particles(this.cueGroup, { count, color, spread: sea ? 12 : time ? 6 : 9, height: sea ? 13 : 10, size: sea ? 0.11 : 0.14, mode: /storm/.test(name) ? 'rain' : /ash/.test(name) ? 'ash' : time ? 'time' : 'embers', center }, this.cueResources);
    particle.scope = 'cue';
    this.cueLight = new THREE.PointLight(color, sea ? 5 : 4, 22, 1.7); this.cueLight.position.set(x, 4, z); this.cueGroup.add(this.cueLight);
    if (sea) {
      // The storm rises as a blue helix; the center remains readable and free of opaque overlays.
      for (let i = 0; i < 3; i++) {
        const points = [];
        for (let n = 0; n <= 96; n++) { const t = n / 96, a = t * TAU * 2 + i * TAU / 3, r = 3.5 + t * 3; points.push(new THREE.Vector3(x + Math.cos(a) * r, 0.35 + t * 8 + (featuredCue ? this.encounterInfo.baseY * 0.75 : 0), z + Math.sin(a) * r)); }
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity: /storm/.test(name) ? 0.52 : 0.24 });
        this.cueResources.add(geometry); this.cueResources.add(material); this.cueGroup.add(new THREE.Line(geometry, material));
      }
      if (/bell|resonan/.test(name)) {
        const ring = this.ring(this.cueGroup, x, z, 1.8, 1.9, 0xd7fcff, 0.8, 2);
        ring.rotation.x = 0; this.animations.push({ mesh: ring, mode: 'bellWave', seed: 0, scope: 'cue' });
      }
    }
    if (fire && /beacon|rainbow|gold|^hooh$|^ho-oh$/.test(name)) {
      const beamMaterial = new THREE.MeshBasicMaterial({ color: 0xffce6f, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false });
      this.cueResources.add(beamMaterial);
      this.mesh(this.cueGroup, this.geometry('gold-beacon', () => new THREE.CylinderGeometry(0.1, 1.1, 16, 20, 1, true)), beamMaterial, x, 8, z);
      if (/rainbow|hooh|ho-oh|gold|final|appear/.test(name)) this.makeRainbow(x, z);
    }
    if (time) {
      for (let i = 0; i < 3; i++) {
        const geometry = this.geometry(`time-torus-${i}`, () => new THREE.TorusGeometry(2.1 + i * 0.8, 0.025, 5, 80));
        const ring = this.mesh(this.cueGroup, geometry, this.material([0xeadfa4, 0xb3ffc0, 0xc8beff][i], { basic: true, opacity: 0.65 }), x, featuredCue ? this.encounterInfo.centerY : 2.5, z);
        ring.rotation.set(Math.PI * 0.15 * i, i * 0.7, i * 0.5);
        this.animations.push({ mesh: ring, mode: 'timeRing', seed: i, scope: 'cue' });
      }
      // Three versions of the sacred tree fade into one another around the real shrine.
      for (let i = 0; i < 3; i++) {
        const angle = i * TAU / 3, px = x + Math.cos(angle) * 4.2, pz = z + Math.sin(angle) * 4.2;
        const material = new THREE.MeshBasicMaterial({ color: [0xe4d49f, 0xa4edb6, 0xb8b0ef][i], transparent: true, opacity: 0.12, wireframe: true, depthWrite: false });
        this.cueResources.add(material);
        this.mesh(this.cueGroup, this.geometry('era-tree', () => new THREE.IcosahedronGeometry(1.7, 1)), material, px, 3 + i * 0.4, pz, 0.8 + i * 0.18, 1.2 + i * 0.15, 0.8 + i * 0.18);
        this.box(this.cueGroup, px, 1.1, pz, 0.12, 2.2, 0.12, [0xe4d49f, 0xa4edb6, 0xb8b0ef][i], { basic: true, opacity: 0.25 });
      }
    }
    return this.cue.duration;
  }

  playBattleCue(name, center) {
    const [x, z] = center, color = name === 'warning' ? 0xffb477 : name === 'capture' ? 0xd7efac : name === 'dodge' ? 0xb5e7ff : 0xffecd0;
    this.cue = { name, center, sea: false, fire: false, time: false, age: 0, duration: name === 'warning' ? 1.5 : name === 'encounter' ? 2.2 : 0.8, color };
    const px = name === 'dodge' ? this.player.position.x : x, pz = name === 'dodge' ? this.player.position.z : z;
    const baseY = NATIVE_AREAS[this.region] ? this.surfaceHeight(px, pz) : 0;
    const ring = this.ring(this.cueGroup, px, pz, 1.3, name === 'warning' ? 1.65 : 1.5, color, 0.6, baseY + .25);
    this.animations.push({ mesh: ring, mode: 'bellWave', seed: 0, scope: 'cue' });
    const particles = this.particles(this.cueGroup, { count: this.reducedMotion ? 10 : 30, color, spread: 2.3, height: 3.5, size: 0.14, mode: 'embers', center: [px, pz] }, this.cueResources);
    particles.points.position.y = baseY;
    particles.scope = 'cue';
    if (name === 'attack' && this.encounter) {
      const start = this.player.position.clone().add(new THREE.Vector3(0, 1.2, 0)), end = this.encounter.position.clone().add(new THREE.Vector3(0, 1.5, 0));
      const geometry = new THREE.BufferGeometry().setFromPoints([start, start.clone().lerp(end, 0.5).add(new THREE.Vector3(0, 0.6, 0)), end]);
      const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 });
      this.cueResources.add(geometry); this.cueResources.add(material); this.cueGroup.add(new THREE.Line(geometry, material));
      this.partnerAction = 'attack'; this.encounterHitFlash = 0.5;
    }
    if (name === 'capture' && this.encounter) {
      const sphere = this.mesh(this.cueGroup, this.geometry('capture-ball', () => new THREE.SphereGeometry(0.24, 12, 8)), this.material(0xf4ecd7, { emissive: 0x8f7d66 }), this.player.position.x, (NATIVE_AREAS[this.region] ? this.player.position.y : 0) + 1, this.player.position.z);
      this.animations.push({ mesh: sphere, mode: 'ball', from: sphere.position.clone(), to: new THREE.Vector3(x, NATIVE_AREAS[this.region] ? this.encounter.position.y + 1 : baseY + 1, z), scope: 'cue' });
    }
    return this.cue.duration;
  }

  makeRainbow(x, z) {
    this.rainbow = new THREE.Group(); this.rainbow.position.set(x, this.encounterInfo?.featured ? this.encounterInfo.baseY + 2.3 : 0.3, z - 3); this.cueGroup.add(this.rainbow);
    const colors = [0xef997f, 0xf4c277, 0xf1e493, 0xaed79a, 0x90ced6, 0xa9b7e8, 0xc9a8dc];
    colors.forEach((color, i) => {
      const geometry = this.geometry(`rainbow-${i}`, () => new THREE.TorusGeometry(7.8 - i * 0.25, 0.15, 6, 72, Math.PI));
      const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.62, depthWrite: false }); this.cueResources.add(material);
      const mesh = new THREE.Mesh(geometry, material); this.rainbow.add(mesh);
    });
  }

  movePlayer(dt) {
    let x = this.input.x + (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    let z = this.input.z + (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) - (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0);
    const length = Math.hypot(x, z); if (length > 1) { x /= length; z /= length; }
    const co = Math.cos(this.orbit.yaw), si = Math.sin(this.orbit.yaw), screenX = x;
    x = screenX * co + z * si; z = -screenX * si + z * co;
    this.moving = Math.hypot(x, z) > 0.05;
    if (!this.moving || this.movementLocked || this.timeEcho.active || this.hoohMemory.active || this.lugiaMemory.active || this.redMemory.active || this.dragonMemory.active) return;
    const step = (this.movementSpeed ?? 6.4) * dt, p = this.player.position;
    const journey = isJourneyRegion(this.region);
    const area = NATIVE_AREAS[this.region];
    const room=INTERIORS[this.towerSpace],caveRoom=WHIRL_INTERIORS[this.caveSpace];
    const bounds = this.legendRealm?this.legendRealm.bounds:caveRoom?caveRoom.bounds:room?room.bounds:area ? area.layout.bounds : journey ? getJourneyLayout(this.region).bounds : { minX: -23, maxX: 23, minZ: -23, maxZ: 23 };
    let nx = clamp(p.x + x * step, bounds.minX, bounds.maxX), nz = clamp(p.z + z * step, bounds.minZ, bounds.maxZ);
    ({x:nx,z:nz}=this.resolveFieldMovement(p,{x:nx,z:nz}));
    p.x = clamp(nx, bounds.minX, bounds.maxX); p.z = clamp(nz, bounds.minZ, bounds.maxZ);
    p.y = this.surfaceHeight(p.x, p.z);
    if (this.partner) {
      const target = Math.atan2(x, z), delta = Math.atan2(Math.sin(target - this.partner.rotation.y), Math.cos(target - this.partner.rotation.y));
      this.partner.rotation.y += delta * Math.min(1, dt * 13);
    }
  }

  updateParticles(animation, dt) {
    const { positions, seeds, count, height, mode, center, points } = animation, t = this.elapsed;
    if (this.reducedMotion) return;
    for (let i = 0; i < count; i++) {
      const offset = i * 3, seed = i * 4, phase = seeds[seed + 3];
      let x = seeds[seed], y = seeds[seed + 1], z = seeds[seed + 2];
      if (mode === 'rain') { y = (y - t * 10) % height; if (y < 0) y += height; x += Math.sin(t * 0.35 + phase) * 0.8; }
      else if (mode === 'snow') { y = (y - t * 0.5) % height; if (y < 0) y += height; x += Math.sin(t * 0.4 + phase) * 0.7; }
      else if (mode === 'time') { const a = Math.atan2(z, x) + t * 0.35, r = Math.hypot(x, z); x = Math.cos(a) * r; z = Math.sin(a) * r; y = (y + t * 0.7) % height; }
      else if (mode === 'embers' || mode === 'ash') { y = (y + t * (mode === 'ash' ? 0.25 : 0.8)) % height; x += Math.sin(t * 0.9 + phase) * 0.8; z += Math.cos(t * 0.6 + phase) * 0.5; }
      else { x += Math.sin(t * 0.35 + phase) * 0.3; y += Math.sin(t * 0.5 + phase) * 0.3; z += Math.cos(t * 0.25 + phase) * 0.3; }
      positions[offset] = x + center[0]; positions[offset + 1] = y; positions[offset + 2] = z + center[1];
    }
    points.geometry.attributes.position.needsUpdate = true;
  }

  update(dt = 0,{render=true}={}) {
    if (this.disposed) return;
    dt = clamp(Number(dt) || 0, 0, 0.05); this.elapsed += dt;
    this.motionPreference ??= globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
    const modelReducedMotion = this.reducedMotion || this.motionPreference?.matches === true;
    if (this.arrival.active) {
      this.arrivalSequence.update(dt);
      if (this.arrival.active) {
        this.partner?.userData.update?.(dt, { moving: false, battle: false, action: '' });
        if(render)this.renderer.render(this.scene, this.camera);
        return;
      }
    }
    this.movePlayer(dt);
    this.legendSpaces?.tick(dt);
    this.updateTimeEcho(dt);this.updateHoohMemory(dt);this.updateLugiaMemory(dt);this.updateRedMemory(dt);this.updateRedGyarados(dt);this.updateSudowoodo(dt);this.togepiModel?.userData.update?.(this.reducedMotion?0:dt,{moving:false});this.updateDragonMemory(dt);this.updateWildlifeRespawns(dt);
    this.journeyProps?.tick?.(dt, this.elapsed);
    this.nativeWorld?.tick?.(dt, this.elapsed);
    if(!this.combatPresentation?.active)this.partner?.userData.update?.(dt, { moving: this.moving && !this.movementLocked, battle: this.movementLocked, action: this.partnerAction || '', hitFlash: this.partnerHitFlash || 0, reducedMotion: modelReducedMotion });
    this.playerRing.position.set(this.player.position.x, this.player.position.y + 0.045, this.player.position.z);
    const wildlifeLocked = this.movementLocked || this.timeEcho.active || this.lugiaMemory.active || this.redMemory.active || this.dragonMemory.active || this.towerSpace !== 'field' || this.caveSpace !== 'field';
    for (const actor of this.wildlife) {
      const r = actor.roamer;
      if(this.legendRealm){actor.model.visible=false;continue;}
      if(r.inCombat)continue;
      updateRoamer(r, dt, { player: this.playerPosition, timeOfDay: this.timeOfDay, walkable: (x, z) => this.wildlifeWalkable(this.region, x, z, r.config.medium), locked: wildlifeLocked, reducedMotion: this.reducedMotion });
      actor.model.visible = this.towerSpace === 'field' && this.caveSpace === 'field' && !r.reserved && r.cooldown <= 0;
      actor.model.position.set(r.x, this.wildlifeHeight(r.x, r.z, r.config.medium), r.z); actor.model.rotation.y = r.yaw;
      actor.model.userData.update?.(wildlifeLocked || this.reducedMotion ? 0 : dt, { moving: !wildlifeLocked && !this.reducedMotion && (r.mode === 'walk' || r.mode === 'wary') });
    }
    if (this.encounter) {
      const info = this.encounterInfo;
      if (info.floating && !this.reducedMotion) this.encounter.position.y = info.baseY + Math.sin(this.elapsed * 1.4) * 0.35;
      if(!this.combatPresentation?.active)this.encounter.userData.update?.(dt, { battle: Boolean(this.movementLocked), action: this.encounterAction || info.airAnimation || '', hitFlash: this.encounterHitFlash || 0, reducedMotion: modelReducedMotion });
      if(info.id===249&&this.region==='whirl')this.encounter.userData.bones?.get('wings_open')?.scale.setScalar(1);
    }
    for (const animation of this.animations) {
      if (animation.points) { this.updateParticles(animation, dt); continue; }
      const { mesh, mode, seed = 0 } = animation;
      if (!mesh || this.reducedMotion) continue;
      if (mode === 'boat') { mesh.position.y = animation.baseY + Math.sin(this.elapsed * 1.1) * 0.06; mesh.rotation.z = Math.sin(this.elapsed * 0.8) * 0.018; }
      if (mode === 'windmill') mesh.rotation.z -= dt * .35;
      if (mode === 'waterline') mesh.position.x = animation.x + Math.sin(this.elapsed * 0.5 + seed) * 0.4;
      if (mode === 'tide') mesh.scale.setScalar(1 + Math.sin(this.elapsed * 0.7 + seed) * 0.025);
      if (mode === 'timeRing') { mesh.rotation.y += dt * (0.16 + seed * 0.08); mesh.rotation.z += dt * 0.1; }
      if (mode === 'ball') { const t = clamp((this.cue?.age || 0) * 2.4, 0, 1); mesh.position.lerpVectors(animation.from, animation.to, t); mesh.position.y += Math.sin(t * Math.PI) * 2.0; }
      if (mode === 'cueRing' || mode === 'seaCue' || mode === 'bellWave') {
        const pulse = ((this.cue?.age || 0) * (mode === 'bellWave' ? 0.8 : 0.18) + seed * 0.28) % 1;
        mesh.scale.setScalar(1 + pulse * (mode === 'bellWave' ? 5 : 0.6));
      }
    }
    if (this.objectiveGem && this.objective) {
      this.objectiveGem.position.y = this.objectiveGem.userData.baseY + (this.reducedMotion ? 0 : Math.sin(this.elapsed * 2) * 0.08);
      if (!this.reducedMotion) this.objectiveGem.rotation.y += dt * 0.7;
    }
    if (this.cue) {
      this.cue.age += dt;
      if (this.cue.name === 'attack' && this.cue.age > 0.3) { this.partnerAction = ''; this.encounterHitFlash = 0; }
      if (this.cueLight) this.cueLight.intensity = Math.max(0, Math.min(1, this.cue.duration - this.cue.age)) * (this.reducedMotion ? 3 : 4 + Math.sin(this.cue.age * 1.8) * 0.5);
      if (this.rainbow) { this.rainbow.scale.setScalar(clamp(this.cue.age * 0.45, 0.04, 1)); this.rainbow.rotation.y = this.orbit.yaw; }
      if (this.cue.age > this.cue.duration) this.clearCue();
    }
    const p = this.player.position, target = new THREE.Vector3(p.x, p.y + 1.1, p.z - 1.4);
    let distance = this.orbit.distance * (this.camera.aspect < 0.8 ? 0.95 : 1), height = distance * Math.tan(this.orbit.pitch);
    if(this.dragonMemory.active){const den=this.dragonState.region==='dragon_den';target.set(den?DRAGON_DEN_LAYOUT.memory.x:16,(den?.46:4.8)+2.5,den?DRAGON_DEN_LAYOUT.memory.z:-31);distance=Math.max(distance,36);height=Math.max(height,29);}
    else if (this.legendRealm?.revealing) {
      const r=this.legendRealm;target.set(r.boss[0],realmHeight(r.id,...r.boss)+2.4,r.boss[1]+2);distance=Math.max(distance,34);height=Math.max(height,24);
    }else if (this.encounterInfo?.featured) {
      const info = this.encounterInfo, modelHeight = info.dimensions?.y || 4;
      // Look below the airborne model so it occupies the upper center above the story caption.
      target.set(info.x, Math.max(0.8, info.centerY - modelHeight * 0.7 - 1.8), info.z);
      const battle = this.combatPresentation?.battle;
      distance = Math.max(distance, this.camera.aspect < 0.8 ? 38 : 33);
      height = Math.max(height, 25);
      if (battle?.phase === 'active' && battle.guardian && this.legendSpaces?.id) {
        // Frame the two ground positions in camera space, including on wide phones
        // in portrait. Keep the near side free for the dodge and skill controls.
        const sin = Math.sin(this.orbit.yaw), cos = Math.cos(this.orbit.yaw);
        const dx = p.x - info.x, dz = p.z - info.z;
        const lead = this.compactPortrait ? 2.2 : 1.4;
        target.x += dx * .54 + sin * lead;
        target.z += dz * .54 + cos * lead;
        if (this.compactPortrait) {
          const span = Math.abs(dx * cos - dz * sin);
          const halfWidth = span * .54 + 3.3;
          const required = halfWidth / (this.camera.aspect * Math.tan(this.camera.fov * Math.PI / 360));
          // Bound the zoom during a long dash. Smoothing below handles the transition.
          distance = Math.max(distance, Math.min(56, required));
          height = Math.max(height, distance * .65);
        }
      }
    } else if (this.cue && !this.reducedMotion && this.cue.age < 5.5 && /storm|rainbow|hooh|ho-oh|lugia|time-return|return|appear|awak/.test(this.cue.name)) {
      const [x, z] = this.cue.center;
      target.lerp(new THREE.Vector3(x, this.encounter ? 3.4 : 2.2, z), 0.78);
      distance = Math.max(distance, 31); height = Math.max(height, 22);
    }
    this.focus.lerp(target, 1 - Math.exp(-dt * 5));
    this.camera.position.x = smooth(this.camera.position.x, this.focus.x + Math.sin(this.orbit.yaw) * distance, dt * 4);
    this.camera.position.y = smooth(this.camera.position.y, height + (NATIVE_AREAS[this.region] ? p.y : 0), dt * 4);
    this.camera.position.z = smooth(this.camera.position.z, this.focus.z + Math.cos(this.orbit.yaw) * distance, dt * 4);
    this.camera.lookAt(this.focus);
    if (this.towerSpace==='field'&&this.caveSpace==='field'&&(this.region === 'wakaba' || this.region === 'violet' || this.region === 'ilex' || this.region === 'goldenrod' || this.region === 'ecruteak'||this.region==='whirl'||this.region==='mahogany'||this.region==='blackthorn')) {
      // Keep the crisp local shadow area around the travelling player on this large map.
      this.sun.position.set(p.x - 65, 115, p.z + 52);
      this.sun.target.position.set(p.x, 0, p.z);
    }
    this.nativeWorld?.updateOcclusion?.(p, this.camera, dt);
    this.journeyGuides?.update(dt,{camera:this.camera,player:p,elapsed:this.elapsed,visible:!this.legendRealm&&this.towerSpace==='field'&&this.caveSpace==='field'&&!this.arrival.active&&!this.encounter&&!this.timeEcho.active&&!this.hoohMemory.active&&!this.lugiaMemory.active&&!this.redMemory.active&&!this.dragonMemory.active});
    for (const portal of this.travelPortals) portal.update(dt, { elapsed: this.elapsed, reducedMotion: this.reducedMotion, camera: this.camera });
    if(render)this.renderer.render(this.scene, this.camera);
  }

  render() { if (!this.disposed) this.renderer.render(this.legendRoom?.world.scene||this.scene, this.camera); }

  dispose() {
    this.legendRoom?.close();
    if (this.disposed) return;
    this.legendSpaces?.dispose();
    this.clearRedGyarados();
    this.clearSudowoodo();
    this.clearTogepi();
    this.clearFieldSupplies();
    this.combatPresentation?.dispose();
    this.wildlifeLoads?.clear();this.wildlifeRespawns?.clear();
    this.cancelArrival();
    this.cancelTimeEcho();
    this.cancelRedMemory();
    this.cancelDragonMemory();
    this.cancelHoohMemory();this._towerSpace='field';this.towerAnchor=null;this.towerOrbit=null;this.towerFieldVisibility.clear();
    this.cancelLugiaMemory();this._caveSpace='field';this.caveAnchor=null;this.caveOrbit=null;this.caveFieldVisibility.clear();this.markers.visible=true;this.memoryGroup.visible=true;this.cueGroup.visible=true;
    this.clearTravelPortals();
    this.journeyGuides?.dispose();this.journeyGuides=null;this._navigationTarget=null;
    this.journeyProps?.dispose?.(); this.journeyProps = null;
    this.coastalProps?.dispose?.(); this.coastalProps = null; this.newBarkProps = null;
    this.violetProps?.dispose?.(); this.violetProps = null;
    this.alphProps?.dispose?.(); this.alphProps = null;
    this.azaleaProps?.dispose?.(); this.azaleaProps = null;
    this.goldenrodProps?.dispose?.(); this.goldenrodProps = null;
    this.ecruteakProps?.dispose?.(); this.ecruteakProps = null;
    this.blackthornProps?.dispose?.();this.blackthornProps=null;this.dragonDenProps?.dispose?.();this.dragonDenProps=null;
    this.mahoganyProps?.dispose?.();this.mahoganyProps=null;this.iceProps?.dispose?.();this.iceProps=null;
    this.olivineProps?.dispose?.();this.olivineProps=null;this.whirlCaveProps?.dispose?.();this.whirlCaveProps=null;
    this.disposed = true; this.epoch++; this.partnerEpoch++;
    window.removeEventListener('keydown', this._keydown); window.removeEventListener('keyup', this._keyup);
    window.removeEventListener('blur', this._blur); window.removeEventListener('resize', this._resize);
    this.canvas.removeEventListener('pointerdown', this._pointerdown); this.canvas.removeEventListener('pointermove', this._pointermove);
    this.canvas.removeEventListener('pointerup', this._pointerup); this.canvas.removeEventListener('pointercancel', this._pointerup);
    this.canvas.removeEventListener('lostpointercapture', this._pointerup); this.canvas.removeEventListener('wheel', this._wheel);
    this.pointers.clear(); this.canvas.style.touchAction = this.oldTouchAction;
    this.resizeObserver?.disconnect(); this.keys.clear();
    this.hidePokemon(); this.partner?.userData.release?.();
    for (const actor of this.wildlife) actor.model?.userData.release?.();
    this.wildlife = []; this.clearCue(); this.setObjective(null);
    for (const batch of this.instancedBatches) batch.dispose(); this.instancedBatches = [];
    for (const resource of this.regionalResources) resource.dispose(); this.regionalResources.clear();
    for (const resource of this.geometryPool.values()) resource.dispose(); this.geometryPool.clear();
    for (const resource of this.materialPool.values()) resource.dispose(); this.materialPool.clear();
    this.animations = []; this.level.clear(); this.actors.clear(); this.markers.clear(); this.cueGroup.clear(); this.memoryGroup.clear();
    this.partner = null; this.scene.clear(); this.renderer.dispose();
  }
}
