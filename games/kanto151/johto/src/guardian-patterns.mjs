import {abyssFinale} from './abyss-finale.mjs';
import {rainbowFinale} from './rainbow-finale.mjs';
import {timeFinale} from './time-finale.mjs';

import {beastArt} from './beast-arts.mjs';
import {guardianOpeningArt} from './guardian-opening-arts.mjs';

const finales = {abyss:abyssFinale, rainbow:rainbowFinale, time:timeFinale};
export const guardianFinale = g => g?.stage === 2 ? finales[g.kind] : null;
export function guardianArt(g) {
  if (!g || g.cycle < 1) return null;
  return guardianFinale(g) || (g.stage === 0 ? beastArt(g) : guardianOpeningArt(g));
}
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const angle = (p, c) => Math.atan2(p.z - c.z, p.x - c.x);
const polar = (c, r, a) => ({x:c.x + r * Math.cos(a), z:c.z + r * Math.sin(a)});

const patterns = {
  thunder: {id:243, move:85, power:.85, warn:2.6, active:.45, recover:2.5,
    tell:'유도 낙뢰 · 라이코 곁으로 표식을 유도하세요', strike:'낙뢰!', counter:'번개가 잦아들었습니다 · 반격'},
  ember: {id:244, move:52, power:1.15, warn:2, active:.75, recover:3,
    tell:'화산 맥동 · 불씨가 그린 띠 안쪽이나 바깥으로', strike:'불씨 사이로 용암이 솟습니다', counter:'앤테이가 숨을 고릅니다 · 반격'},
  spring: {id:245, move:57, power:.8, warn:2.5, active:2.2, recover:3,
    tell:'정화의 물길 · 흰 물방울 안으로', strike:'흐르는 물방울과 함께 이동', counter:'샘이 고요해졌습니다 · 반격'},
  abyss: {id:249, move:57, power:.72, warn:2.3, active:2.9, recover:3,
    tell:'심해의 소용돌이 · 두 결정 사이로', strike:'하얀 파도가 밀려옵니다', counter:'루기아가 수면에 떠올랐습니다 · 반격'},
  rainbow: {id:250, move:19, power:.77, warn:2.1, active:1.05, recover:2.9,
    tell:'천공 활강 · 날개 그림자 옆으로', strike:'표시된 길을 따라 활강합니다', counter:'칠색조가 내려앉았습니다 · 반격'},
  time: {id:251, move:345, power:1.05, warn:2.55, active:.72, recover:3.25,
    tell:'시간의 잔상 · 새싹이 자라는 본체 곁으로', strike:'시든 잔상이 터집니다', counter:'새싹에 본체가 나타났습니다 · 반격'}
};

export function createGuardian(realm, id) {
  const spec = patterns[realm?.id];
  if (!spec || spec.id !== id) return null;
  return {spec, kind:realm.id, center:{x:realm.arena.x, z:realm.arena.z},
    radius:Math.min(realm.arena.rx, realm.arena.rz), air:realm.air || 0,
    stage:['abyss','rainbow','time'].includes(realm.id) ? 1 : 0, phase:'opening', elapsed:0, cycle:0, pose:null, baseY:null, concealed:false};
}

export const guardianBusy = g => !!g && ['opening','transition','warning','active','recovery'].includes(g.phase);
export const finaleTitles = {abyss:'심해의 두 암벽',rainbow:'불사조의 잔불',time:'되감긴 예언'};
const transitionTime = 1.35;
export function enterFinalStage(g) {
  if (g?.stage !== 1) return false;
  cancelGuardian(g);
  g.stage = 2;
  phase(g,'transition');
  return true;
}
export const counterSeconds = g => g.spec.recover + (g.bonus ? 1.5 : 0);
export function guardianTimeLeft(g) {
  const duration = g.phase === 'transition' ? transitionTime : g.phase === 'warning' ? g.warn : g.phase === 'active' ? g.active : counterSeconds(g);
  return clamp(1 - g.elapsed / duration, 0, 1);
}

// A damaging hit delivered from inside the fault interrupts Entei's stomp.
export function breakEmberCharge(g, attacker) {
  if (g?.kind !== 'ember' || g.phase !== 'warning' || guardianArt(g) || !attacker || !g.coreRadius ||
      distance(attacker,g.ringCenter) > g.coreRadius) return false;
  g.bonus = '분화 차단';
  phase(g,'recovery');
  return true;
}
export function guardianCue(g) {
  if (!g) return '';
  if (g.phase === 'transition') return '2페이즈 · '+finaleTitles[g.kind];
  const art = guardianArt(g);
  if (g.phase === 'recovery' && g.counterDamage > 0) return '반격 명중 · 피해 ' + g.counterDamage;
  if (art && ['warning','active','recovery'].includes(g.phase)) return art.cue(g);
  if (g.phase === 'warning') {
    if (g.kind === 'thunder' && g.locked) return '표식 고정 · 원 밖으로!';
    if (g.kind === 'ember') return g.coreRadius ? '분화 예고 · 발밑의 틈에서 명중시키면 차단' : '분화 예고 · 불씨 원 밖으로';
    if (g.kind === 'spring') return '물방울을 따라 끝의 샘에 닿으세요';
    return g.spec.tell;
  }
  if (g.phase === 'active') return g.spec.strike;
  if (g.phase === 'recovery') {
    return g.bonus ? g.bonus + ' · 반격 시간 연장' : g.spec.counter;
  }
  return '';
}

function phase(g, value) {
  g.phase = value;
  g.elapsed = 0;
}

export function cancelGuardian(g) {
  if (!g) return;
  if (g.baseY !== null && g.pose) g.pose = {...g.pose, y:g.baseY};
  g.concealed = false;
  g.bonus = '';
  g.spent = false;
  phase(g, 'opening');
}

function prepare(g, hero, foe, random) {
  g.cycle++;
  const turn=(g.cycle-1)%3;
  if(g.stage!==2){
    if(turn===0)g.artSlot=1;
    else if(turn===1){
      // Show each beast's setup before the first counter. On later sets, react to the trainer's range.
      const close=distance(hero,foe)<=g.radius*.52;
      const closeSlot=(g.kind==='time'||g.kind==='spring')?2:3;
      g.firstArtSlot=g.stage===0 && (g.cycle===2 || g.bonus) ? 2 : (close ? closeSlot : 5-closeSlot);
      g.artSlot=g.firstArtSlot;
    }else g.artSlot=5-(g.firstArtSlot||2);
  }
  g.bonus = '';
  g.counterDamage = 0;
  g.followup = false;
  g.strikeMoveId = null;
  g.castMoveId = g.spec.move;
  g.healAmount = 0;
  g.facingYaw = null;
  g.spent = false;
  g.pose = {...foe};
  g.origin = {...foe};
  g.baseY ??= foe.y;
  g.concealed = false;
  g.spin = g.cycle % 2 ? 1 : -1;
  const art = guardianArt(g);
  if (art) {art.begin(g,hero,foe,random); return;}
  const aim = angle(hero, g.center);
  g.warn = g.spec.warn;
  g.active = g.spec.active;
  switch (g.kind) {
    case 'thunder':
      g.target = {x:hero.x, z:hero.z};
      g.locked = false;
      // Allow the lure to reach the caster from the altar, then leave time to escape.
      g.lockAt = clamp(distance(hero, foe) / 4.6 + .45, .95, 3.15);
      g.warn = g.lockAt + 1.65;
      g.hitRadius = 2.9;
      break;
    case 'ember': {
      const reach = distance(hero, foe);
      g.ringCenter = {x:foe.x, z:foe.z};
      g.inner = Math.max(0, reach - 2.35);
      g.outer = reach + 2.35;
      g.coreRadius = g.inner >= 1.6 ? Math.min(g.inner-.25, 3) : 0;
      if (g.coreRadius) g.warn = Math.max(g.warn, .95 + (reach - 1.6) / 4.6);
      break;
    }
    case 'spring':
      // A short approach from the player's announced position stays reachable on foot.
      g.pathStart = {...hero};
      // Move toward a visible point in the basin at a speed below normal walking speed.
      {
        const goal = polar(g.center, g.radius * .55, aim + Math.PI / 2 * g.spin);
        const t = Math.min(1, 5.6 / (distance(hero,goal) || 1));
        g.pathEnd = {x:lerp(hero.x,goal.x,t), z:lerp(hero.z,goal.z,t)};
      }
      g.pool = {...g.pathStart};
      g.safeRadius = 3.1;
      break;
    case 'abyss':
      g.gapStart = aim + g.spin * .45;
      g.gap = g.gapStart;
      g.wave = 1.1;
      g.halfGap = .94;
      break;
    case 'rainbow': {
      const lane = distance(hero, g.center) > .5 ? aim : g.cycle * .89;
      g.start = polar(g.center, g.radius - 1, lane + (g.spin > 0 ? Math.PI : 0));
      g.end = polar(g.center, g.radius - 1, lane + (g.spin > 0 ? 0 : Math.PI));
      g.laneWidth = 1.6;
      break;
    }
    case 'time': {
      const direction = aim + (random() - .5) * .8;
      g.real = Math.min(2, Math.floor(random() * 3));
      g.sites = Array.from({length:3}, (_, i) => polar(g.center, g.radius * .59, direction + i * TAU / 3));
      // Even the farthest sprout must be reachable on foot.
      g.warn = Math.max(g.warn, .55 + Math.max(0, distance(hero,g.sites[g.real])-1.5)/4.6);
      g.concealed = true;
      break;
    }
  }
  phase(g, 'warning');
}

function segmentGap(p, a, b) {
  const x = b.x - a.x, z = b.z - a.z;
  const t = clamp(((p.x - a.x) * x + (p.z - a.z) * z) / (x*x + z*z || 1), 0, 1);
  return Math.hypot(p.x - a.x - t*x, p.z - a.z - t*z);
}

function warn(g, hero, dt) {
  if (g.kind === 'abyss') {
    const t = Math.min(1,g.elapsed / g.warn), ease = t*t*(3-2*t);
    g.pose = {x:lerp(g.origin.x,g.center.x,ease),z:lerp(g.origin.z,g.center.z,ease),
      y:lerp(g.origin.y,g.baseY-.75,ease)};
  }
  if (g.kind === 'thunder' && !g.locked) {
    if (g.elapsed < g.lockAt) g.target = {x:hero.x, z:hero.z};
    else {
      const t = clamp(1-(g.elapsed-g.lockAt)/dt,0,1);
      g.target = {x:lerp(g.target.x,hero.x,t),z:lerp(g.target.z,hero.z,t)};
      g.locked = true;
    }
  }
  if (g.kind === 'rainbow') {
    const s = Math.min(1, g.elapsed / g.warn * 1.65), t = s*s*(3-2*s);
    g.pose = {x:lerp(g.origin.x,g.start.x,t), z:lerp(g.origin.z,g.start.z,t), y:lerp(g.origin.y,g.baseY+1.7,t)};
  }
  if (g.elapsed >= g.warn) {
    phase(g, 'active');
    g.concealed = false;
    if (g.kind === 'time') g.pose = {...g.sites[g.real], y:g.baseY};
  }
}

function touches(g, hero, u) {
  switch (g.kind) {
    case 'thunder': return distance(hero, g.target) <= g.hitRadius;
    case 'ember': {
      const r = distance(hero, g.ringCenter);
      return r >= g.inner && r <= g.outer;
    }
    case 'spring':
      g.pool = {x:lerp(g.pathStart.x,g.pathEnd.x,u), z:lerp(g.pathStart.z,g.pathEnd.z,u)};
      g.pose = {x:lerp(g.origin.x,g.pathEnd.x,u),z:lerp(g.origin.z,g.pathEnd.z,u),y:g.baseY};
      return distance(hero, g.pool) > g.safeRadius;
    case 'abyss': {
      const previous = g.wave;
      g.pose.y = g.baseY-.75*(1-u*u);
      g.wave = 1.1 + (g.radius + .6) * u;
      g.gap = g.gapStart + g.spin * u * .88;
      const r = distance(hero,g.center), delta = angle(hero,g.center) - g.gap;
      return r >= Math.min(previous,g.wave)-.8 && r <= Math.max(previous,g.wave)+.8 &&
        Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta))) > g.halfGap;
    }
    case 'rainbow': {
      const prev = g.pose;
      g.pose = {x:lerp(g.start.x,g.end.x,u), z:lerp(g.start.z,g.end.z,u),
        y:g.baseY + 1.7*(1-u) - g.air*u - Math.sin(Math.PI*u)*.65};
      return segmentGap(hero,prev,g.pose) <= g.laneWidth;
    }
    case 'time':
      return g.sites.some((p,i) => i !== g.real && distance(hero,p) <= 2.8);
  }
}

export function stepGuardian(g, dt, hero, foe, {canStart=true, random=Math.random, healthFraction=1}={}) {
  if (!g || !hero || !foe || !Number.isFinite(dt) || dt <= 0 || dt > .25) return false;
  if (healthFraction > 0 && healthFraction <= .5) enterFinalStage(g);
  const art = guardianArt(g);
  if (art && (g.phase === 'warning' || g.phase === 'active')) return art.step(g,dt,hero,foe);
  g.elapsed += dt;
  if (g.phase === 'transition') {
    if (g.elapsed >= transitionTime && canStart) prepare(g,hero,foe,random);
    return false;
  }
  if (g.phase === 'opening' || g.phase === 'duel') {
    if (canStart && g.elapsed >= (g.phase === 'opening' ? .65 : 3.8)) prepare(g,hero,foe,random);
    return false;
  }
  if (g.phase === 'recovery') {
    const duration = counterSeconds(g);
    // Show a grounded counter window, then lift off before releasing the model to normal AI.
    const landed = g.kind === 'rainbow' || (g.stage === 2 && g.kind === 'abyss' && g.tide === 'resonance');
    if (landed && g.pose) {
      const rise = clamp((g.elapsed-duration+.8)/.55,0,1);
      g.pose.y = g.baseY-g.air*(1-rise);
    }
    if (g.elapsed >= duration) {phase(g,'duel'); g.pose=null;}
    return false;
  }
  if (g.phase === 'warning') {warn(g,hero,dt); return false;}
  if (g.phase !== 'active') return false;

  const u = Math.min(1, g.elapsed / g.active);
  const contact = touches(g,hero,u), hit = contact && !g.spent;
  if (contact) g.spent = true;
  if (u === 1) {
    if (g.kind === 'abyss') g.pose = {...g.center,y:g.baseY};
    if (g.kind === 'rainbow') g.pose = {...g.end,y:g.baseY-g.air};
    if (g.kind === 'thunder' && !g.spent && distance(g.origin,g.target) <= g.hitRadius) g.bonus = '낙뢰 유도 성공';
    if (g.kind === 'spring' && !g.spent && distance(hero,g.pathEnd) <= 1.5) g.bonus = '샘 도착';
    if (g.kind === 'time' && distance(hero,g.sites[g.real]) <= 2.8) g.bonus = '본체 발견';
    phase(g,'recovery');
  }
  return hit;
}
