import {getJohtoEligibility} from './johto-eligibility.mjs';
import {ACCOUNT_SAVE_META_KEY} from './account-save.mjs';
import {loadSave} from './core.mjs';
import * as THREE from '../vendor/three.module.js';

export function johtoTravelStatus(save) {
 const progress = getJohtoEligibility(save);
 return {...progress, open: progress.eligible, label: progress.eligible ? '승선 가능' : '승선 조건'};
}

export function atJohtoGangway(game) {
 if (game.phase !== 'playing' || game.save.region !== 'harbor') return false;
 const player = game.player?.model?.position;
 const gate = game.world.interactions?.find(point => point.kind === 'johto-gate');
 return Boolean(player && gate && Math.hypot(player.x - gate.x, player.z - gate.z) <= 4.5);
}

function accountConflict(game) {
 const state = game.accountSave?.snapshot;
 if (!state) return false;
 if (state.reason === 'different-account') return true;
 const owner = JSON.parse(game.storage.getItem(ACCOUNT_SAVE_META_KEY) || '{}').ownerUserId;
 return Boolean(state.user && owner && String(state.user.id) !== String(owner));
}

export async function canResumeJohto(game) {
 if (!game.save.starter || game.qaMode || game.accountStartupBlocked) return false;
 try {
  if (accountConflict(game)) return false;
  const {hasJohtoVoyage} = await import('./johto-voyage.mjs');
  return hasJohtoVoyage(game.save,game.storage);
 } catch (error) {
  game.notify?.('성도 출항 기록을 확인할 수 없어요.',error.message,true);
  return false;
 }
}

const activeBoards = new WeakMap();
export function closeJohtoBoarding(ui) {
 activeBoards.get(ui)?.abort();
 activeBoards.delete(ui);
}

const size = bytes => bytes < 1000000 ? Math.ceil(bytes / 1000)+' KB' : (bytes / 1000000).toFixed(1)+' MB';
function element(tag, text) {
 const node = document.createElement(tag);
 if (text) node.textContent = text;
 return node;
}

export function renderJohtoGate(ui,{compact=false,resume=false}={}) {
 const game = ui.game, original = game.save, state = johtoTravelStatus(original);
 const section = element('section');
 section.className = 'johto-gate-card';
 section.dataset.johtoGate = 'info';
 document.querySelector('#panel-body').append(section);
 if (compact || !resume && (!state.eligible || !atJohtoGangway(game))) {
  section.append(element('h3','성도행 선착장'),element('p',state.eligible?'물빛 선착장의 배 앞에서 성도로 출항할 수 있어요.':'관동 도감 151종을 등록하고 뮤츠를 포획하면 승선할 수 있어요.'),
   element('small',`관동 도감 ${state.registered} / 151 · 뮤츠 ${state.mewtwoCaught?'포획 완료':'미포획'}`));
  return section;
 }
 section.classList.add('johto-sailing-card');
 const question = resume?'성도에서 이어하기':'성도지방으로 떠날까요?';
 const title = element('h3',question);
 // Local artwork only. Nothing from the optional pack is needed on the pier.
 const sea = element('div');
 sea.className = 'johto-crossing';
 sea.setAttribute('aria-hidden','true');
 sea.innerHTML = '<div><svg viewBox="0 0 90 48" width="90" height="48" fill="none"><path fill="#ef765c" d="M25 3h9v17h-9z"/><path fill="#213f50" d="M25 3h9v5h-9z"/><path fill="#fff7d8" d="M14 29V16h29V8h17l7 9v12z"/><path stroke="#2c5e6b" stroke-width="5" stroke-dasharray="6 5" d="M19 22h45M47 13h12"/><path fill="#18384a" d="M4 28h70l12-4-12 17H16z"/><path fill="#e56a54" d="M9 34h70l-5 7H16z"/><path stroke="#e3fffa" stroke-width="3" d="M1 42h78m-65 5h17m30 0h24"/></svg></div><span>관동</span><span>성도</span>';
 const status = element('p','추가 다운로드 용량을 확인하고 있어요.');
 status.dataset.johtoStatus = '';
 status.setAttribute('role','status');
 const meter = element('progress');
 meter.hidden = true;
 meter.max = 100;
 meter.setAttribute('aria-label','성도 콘텐츠 준비');
 const board = element('button','용량 확인 중');
 board.type = 'button';
 board.className = 'primary';
 board.dataset.johtoBoard = '';
 board.disabled = true;
 const cancel = element('button',resume?'관동 기록 이어하기':'나중에');
 cancel.type = 'button';
 cancel.dataset.johtoCancel = '';
 cancel.onclick = () => {
  const continueKanto = resume && !working && game.phase==='title' && game.save === original;
  game.closePanel();
  if(continueKanto) void ui.startScreen.continue('kanto');
 };
 section.append(title,sea,status,meter,board,cancel);
 const controller = new AbortController();
 activeBoards.set(ui,controller);
 const signal = controller.signal;
 let plan, pack, working = false;
 let voyage;
 const accessible = () => !signal.aborted && section.isConnected && game.save === original;
 function ensureBoarding() {
  if (!accessible()) throw new DOMException('승선을 취소했어요.','AbortError');
  if (accountConflict(game)) throw Error('계정 저장에서 사용할 기록을 먼저 확인해 주세요.');
  if (game.qaMode) throw Error('이 임시 플레이에서는 성도 출항 기록을 보관할 수 없어요.');
  if (!resume && (!atJohtoGangway(game) || !getJohtoEligibility(game.save).eligible)) throw Error('승선 조건을 확인한 뒤 물빛 선착장에서 다시 시도해 주세요.');
  if (loadSave(game.storage)?.collection?.[0]?.uid !== original.collection?.[0]?.uid) throw Error('다른 창에서 관동 기록이 바뀌었어요. 타이틀에서 사용할 탐험을 다시 확인해 주세요.');
 }
 function failed(error) {
  if (!accessible()) return;
  section.dataset.johtoGate = 'error';
  title.textContent = question;
  status.textContent = '성도를 준비하지 못했어요. '+error.message;
  meter.hidden = true;
  board.textContent = '다시 확인';
  board.disabled = false;
  board.onclick = () => inspect(false);
  cancel.textContent = resume?'관동 기록 이어하기':'나중에';
  cancel.disabled = false;
 }
 function report(progress) {
  if (!accessible()) return;
  // Installation counts both verified local bytes and newly fetched files.
  // Reserve arrival for the committed, complete pack.
  const percent = progress.phase==='ready' ? 100 : Math.min(99,Math.floor(100*progress.completedBytes/Math.max(1,progress.totalBytes)));
  const label = plan.downloadBytes ? '성도 콘텐츠 받는 중' : '성도 파일 확인 중';
  const message = `${label} · ${percent}%`;
  if (status.textContent === message) return;
  status.textContent = message;
  sea.firstElementChild.style.left = percent+'%';
  meter.hidden = false;
  meter.value = percent;
 }
 function confirmPlan(latest) {
  section.dataset.johtoGate = 'confirm';
  title.textContent = question;
  meter.hidden = true;
  const amount = plan.downloadBytes ? '추가 파일 '+size(plan.downloadBytes)+' (압축 전)' : '추가 다운로드 없음';
  status.textContent = latest ? '기존 성도 기록을 최신 파일로 복구할 수 있어요. '+amount
   : plan.downloadBytes ? amount+(resume?' · 저장한 기록은 유지돼요.':' · 항해 중에 받아요. 중단해도 이어받을 수 있어요.') : '성도 콘텐츠가 이 기기에 있어요.';
  board.textContent = latest ? '최신 파일로 복구 후 이어하기' : plan.downloadBytes ? (resume?'파일 복구 후 이어하기':'승선하고 콘텐츠 받기') : (resume?'성도에서 이어하기':'성도로 출항');
  board.disabled = false;
  board.onclick = () => depart(true);
  cancel.textContent = resume?'관동 기록 이어하기':'나중에';
 }
 async function depart(consented) {
  if (working || !accessible()) return;
  working = true;
  board.disabled = true;
  let needsConsent = false;
  try {
   ensureBoarding();
   if (!resume && !game.persist()) throw Error('관동 기록을 저장하지 못했어요. 저장 공간을 확인해 주세요.');
   section.dataset.johtoGate = 'installing';
   title.textContent = resume?'성도 탐험 준비 중':'성도로 항해 중';
   report({phase:'verify',completedBytes:0,totalBytes:1});
   cancel.textContent = '중단';
   const {version} = await pack.installJohtoPack({manifest:plan.manifest,signal,onProgress:report,allowDownload:consented});
   ensureBoarding();
   section.dataset.johtoGate = 'boarding';
   cancel.disabled = true;
   status.textContent = resume ? '성도 기록을 여는 중이에요.' : '출항 기록을 저장하고 있어요.';
   const {url} = await voyage.commitJohtoVoyage(game.save,version,game.storage,{resumeOnly:resume});
   if (accessible()) location.assign(url.href);
  } catch (error) {
   needsConsent = !consented && error.code === 'JOHTO_PACK_REPAIR_REQUIRED';
   if (resume && consented && error.code === 'JOHTO_PACK_SOURCE_CHANGED' && accessible()) {
    try {
     const latest = await pack.getJohtoPackPlan({signal,verify:true});
     ensureBoarding();
     if (latest.version !== plan.version) {
      plan = latest;
      confirmPlan(true);
      return;
     }
    } catch { /* A failed metadata check preserves the original repair option. */ }
   }
   if (!needsConsent) failed(error);
  } finally {
   working = false;
  }
  if (needsConsent && accessible()) await inspect(false,true);
 }
 async function inspect(autoResume,verify=false) {
  board.disabled = true;
  cancel.disabled = false;
  meter.hidden = true;
  section.dataset.johtoGate = 'checking';
  title.textContent = question;
  board.textContent = '용량 확인 중';
  status.textContent = '추가 다운로드 용량을 확인하고 있어요.';
  try {
   ensureBoarding();
   [pack,voyage] = await Promise.all([import('./johto-pack.mjs'),import('./johto-voyage.mjs')]);
   const version = resume ? voyage.getJohtoVoyageVersion(original,game.storage) : undefined;
   if (resume && !version) throw Error('이 관동 기록에 연결된 성도 출항 기록을 찾지 못했어요.');
   plan = await pack.getJohtoPackPlan({signal,version,verify});
   ensureBoarding();
   const latest = Boolean(version && version !== plan.version);
   if (autoResume && !latest && plan.downloadBytes === 0) { await depart(false); return; }
   confirmPlan(latest);
  } catch (error) { failed(error); }
 }
 void inspect(resume);
 return section;
}

// The coast entrance leads to the actual boarding interaction on the harbor pier.
export function mountHarborGate(game){
 const world=game.world;
 if(game.save.region!=='waterside'||!world.level||world.level.children.some(n=>n.userData.harborEntrance))return;
 const x=37,z=39,y=world.height(x,z),group=new THREE.Group();group.position.set(x,y,z);group.userData.harborEntrance=true;
 const wood=new THREE.MeshStandardMaterial({color:0x927654,roughness:1});
 const blue=new THREE.MeshStandardMaterial({color:0x477d83,roughness:.85});
 const box=(w,h,d,px,py,pz,material)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(px,py,pz);group.add(m);};
 for(const dx of [-1.65,1.65])box(.18,2.9,.18,dx,1.45,0,wood);
 box(3.65,.76,.16,0,2.52,0,blue);
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=160;
 const ctx=canvas.getContext('2d');ctx.fillStyle='#477d83';ctx.fillRect(0,0,768,160);ctx.fillStyle='#f3e9cc';ctx.textAlign='center';ctx.font='bold 48px sans-serif';ctx.fillText('물빛 선착장',384,100);
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
 const material=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide});material.addEventListener('dispose',()=>texture.dispose());
 const sign=new THREE.Mesh(new THREE.PlaneGeometry(3.45,.71),material);sign.position.set(0,2.52,-.09);sign.rotation.y=Math.PI;group.add(sign);
 group.traverse(node=>{if(node.isMesh)node.userData.owned=true;});world.level.add(group);
 for(const dx of [-1.65,1.65])world.colliders.push({x:x+dx,z,r:.16,h:2.9,structureId:'harbor-trail-post'});
}
