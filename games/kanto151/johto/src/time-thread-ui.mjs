import {visitTimeThread,resetTimeThread,skipTimeThread,timeThreadHint} from './time-thread.mjs';

const names={leaf:'잎',briar:'시든 가시',empty:'빈 길'};
const direction={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
const nextCell=(i,dx,dy)=>{
  const x=i%3+dx,y=Math.floor(i/3)+dy;
  return x>=0&&x<3&&y>=0&&y<3 ? y*3+x : -1;
};

// Built on first use so entering the expedition needs no modal markup or listeners.
export function createTimeThreadUI(doc){
  let panel,grid,buttons,ink,meter,remaining,label,progress,hint,hintButton,reset,skip;
  let puzzle=null,resolve=null,reported=null,priorFocus=null,drawn='',drag=null;
  let globalHints=false,localHints=null,hintedPath;
  const win=doc.defaultView;
  function build(){
    panel=doc.createElement('dialog');panel.id='time-thread-panel';
    panel.setAttribute('aria-labelledby','time-thread-title');
    panel.setAttribute('aria-describedby','time-thread-rule');
    panel.innerHTML=`<div class="thread-card"><div class="thread-head">
      <p class="thread-kicker">세레비 · 시간 정지</p><h2 id="time-thread-title">시간의 실</h2>
      <p id="time-thread-rule">모든 잎과 <strong>꽃</strong>을 한 줄로 이으세요.<br>상하좌우로 누르거나 끌기 · 방향키로 이동<br>직전 칸으로 돌아가면 한 칸이 풀립니다.</p>
      <div class="thread-clock"><span class="thread-clock-track" aria-hidden="true"><i></i></span><span class="thread-remaining"></span></div>
      </div><div class="thread-board" role="group" aria-label="3행 3열의 시간 정원"></div>
      <div class="thread-foot"><p class="thread-progress" role="status"></p><p class="thread-hint" id="time-thread-guide" aria-live="polite" hidden></p>
      <div class="thread-actions"><button type="button" data-thread-action="hint" aria-controls="time-thread-guide" aria-expanded="false">힌트 보기</button><button type="button" data-thread-action="reset">처음부터</button><button type="button" data-thread-action="skip">건너뛰기</button></div>
      </div></div>`;
    grid=panel.querySelector('.thread-board');meter=panel.querySelector('.thread-clock-track i');
    remaining=panel.querySelector('.thread-remaining');progress=panel.querySelector('.thread-progress');
    hint=panel.querySelector('.thread-hint');reset=panel.querySelector('[data-thread-action="reset"]');
    hintButton=panel.querySelector('[data-thread-action="hint"]');
    skip=panel.querySelector('[data-thread-action="skip"]');buttons=[];
    for(let i=0;i<9;i++){
      const b=doc.createElement('button');b.type='button';b.dataset.threadCell=i;b.className='thread-cell';
      const icon=doc.createElement('i');icon.className='thread-glyph';icon.setAttribute('aria-hidden','true');
      const tag=doc.createElement('span');tag.className='thread-tag';tag.setAttribute('aria-hidden','true');
      b.append(icon,tag);grid.append(b);buttons.push(b);
    }
    ink=doc.createElement('div');ink.className='thread-ink';ink.setAttribute('aria-hidden','true');grid.append(ink);
    grid.addEventListener('pointerdown',e=>{
      if(e.button!==0||drag!==null)return;
      const cell=e.target.closest?.('[data-thread-cell]');if(!cell)return;
      e.preventDefault();drag=e.pointerId;grid.setPointerCapture?.(drag);move(+cell.dataset.threadCell,true);
    });
    grid.addEventListener('pointermove',e=>{
      if(drag!==e.pointerId || !puzzle)return;
      const cell=doc.elementFromPoint(e.clientX,e.clientY)?.closest?.('[data-thread-cell]');
      if(cell&&grid.contains(cell))move(+cell.dataset.threadCell,false);
    });
    const release=e=>{if(e.pointerId===drag)drag=null;};
    grid.addEventListener('lostpointercapture',release);grid.addEventListener('pointerup',release);grid.addEventListener('pointercancel',release);
    grid.addEventListener('click',e=>{
      // Pointerdown already accepts a tap. AT and synthetic activation may only dispatch click.
      const cell=e.target.closest?.('[data-thread-cell]');
      if(cell&&e.detail===0)move(+cell.dataset.threadCell,true);
    });
    reset.addEventListener('click',restart);
    hintButton.addEventListener('click',()=>{localHints=!(localHints??globalHints);paint();});
    skip.addEventListener('click',()=>{if(puzzle){skipTimeThread(puzzle);paint();}});
    panel.addEventListener('cancel',e=>e.preventDefault());
    for(const name of ['pointerdown','pointermove','pointerup','click','wheel'])panel.addEventListener(name,e=>e.stopPropagation());
    doc.body.append(panel);
  }
  function restart(){
    if(!puzzle)return;
    resetTimeThread(puzzle);paint();
    buttons[puzzle.start].focus({preventScroll:true});
  }
  function move(i,focus){
    if(!puzzle||puzzle.status!=='active')return;
    const changed=visitTimeThread(puzzle,i);paint();
    if((focus||changed)&&puzzle?.status==='active')buttons[puzzle.path.at(-1)].focus({preventScroll:true});
  }
  function keyboard(e){
    if(!puzzle||puzzle.status!=='active')return;
    if(e.metaKey||e.altKey||e.ctrlKey)return;
    e.stopImmediatePropagation();
    if(e.type==='keyup')return;
    const key=e.key;
    if(direction[key]){
      e.preventDefault();if(e.repeat)return;
      const cell=nextCell(puzzle.path.at(-1),...direction[key]);
      if(cell>=0)move(cell,true);
    }else if(key==='r'||key==='R'){e.preventDefault();restart();}
    else if(key==='Enter'||key===' '){
      e.preventDefault();if(e.repeat)return;
      if(doc.activeElement===skip)skip.click();
      else if(doc.activeElement===hintButton)hintButton.click();
      else if(doc.activeElement===reset)restart();
      else if(doc.activeElement?.hasAttribute('data-thread-cell'))move(+doc.activeElement.dataset.threadCell,true);
    }else if(key==='Tab'){
      e.preventDefault();
      const controls=[buttons[puzzle.path.at(-1)],hintButton,reset,skip],at=controls.indexOf(doc.activeElement);
      controls[(Math.max(0,at)+(e.shiftKey?controls.length-1:1))%controls.length].focus({preventScroll:true});
    }else if(key==='Escape'){e.preventDefault();}
  }
  function paint(){
    if(!puzzle)return;
    const p=puzzle;
    const detail=p.path.join('-');
    if(detail!==drawn){
      drawn=detail;ink.replaceChildren();
      for(let i=1;i<p.path.length;i++){
        const a=p.path[i-1],b=p.path[i],seg=doc.createElement('i');
        seg.style.left='calc('+((a%3)+.5)+' * var(--thread-cell-size))';
        seg.style.top='calc('+(Math.floor(a/3)+.5)+' * var(--thread-cell-size))';
        seg.style.transform='translateY(-50%) rotate('+Math.atan2(Math.floor(b/3)-Math.floor(a/3),b%3-a%3)+'rad)';
        ink.append(seg);
      }
      for(let i=0;i<9;i++){
        const b=buttons[i],at=i===p.path.at(-1),visited=p.path.includes(i);
        b.tabIndex=at?0:-1;b.dataset.current=String(at);b.dataset.joined=String(visited);
        b.setAttribute('aria-label',label[i]+(at?' · 현재 위치':visited?' · 연결됨':''));
      }
    }
    if(p.status!=='active'){
      if(reported!==p){reported=p;resolve?.(p.status);}
      return;
    }
    const n=p.leaves.filter(i=>p.path.includes(i)).length;
    const summary='연결한 잎 '+n+' / '+p.leaves.length+(p.message?' · '+p.message:'');
    if(progress.textContent!==summary)progress.textContent=summary;
    const guideOpen=localHints??globalHints;
    const guidePath=guideOpen?detail:null;
    if(hintedPath!==guidePath){
      hintedPath=guidePath;
      hint.hidden=!guideOpen;
      hint.textContent=guideOpen?timeThreadHint(p):'';
      hintButton.textContent=guideOpen?'힌트 닫기':'힌트 보기';
      hintButton.setAttribute('aria-expanded',String(guideOpen));
    }
    const seconds=Math.min(p.duration-p.preview,p.duration-p.elapsed);
    const percentage=Math.round(100*Math.max(0,seconds)/(p.duration-p.preview));
    const clock=p.elapsed<p.preview?'경로 살피기':Math.ceil(Math.max(0,seconds))+'초';
    if(remaining.textContent!==clock)remaining.textContent=clock;
    if(meter.dataset.fill!==String(percentage)){meter.dataset.fill=percentage;meter.style.width=percentage+'%';}
    panel.dataset.urgent=String(seconds<=3);
  }
  function hide(){
    if(!puzzle)return;
    drag=null;puzzle=null;resolve=null;
    win.removeEventListener('keydown',keyboard,true);win.removeEventListener('keyup',keyboard,true);
    if(panel.open)panel.close();
    if(priorFocus?.isConnected)priorFocus.focus({preventScroll:true});
    priorFocus=null;
  }
  function update(p,onResolve,showHints=false){
    if(!p){hide();return;}
    if(!panel)build();
    globalHints=showHints===true;
    if(p!==puzzle){
      hide();priorFocus=doc.activeElement;puzzle=p;drawn='';localHints=null;hintedPath=undefined;
      label=[];panel.dataset.start=p.start;panel.dataset.end=p.end;
      for(let i=0;i<9;i++){
        const b=buttons[i],kind=p.leaves.includes(i)?'leaf':p.briars.includes(i)?'briar':'empty';
        b.dataset.kind=kind;b.dataset.start=String(i===p.start);b.dataset.end=String(i===p.end);
        b.disabled=kind==='briar';
        b.querySelector('.thread-tag').textContent=i===p.start?'시작':i===p.end?'꽃':'';
        label[i]=(Math.floor(i/3)+1)+'행 '+(i%3+1)+'열 · '+(i===p.start?'시작':i===p.end?'도착 꽃':names[kind]);
      }
      if(p.status==='active'){
        panel.showModal();
        win.addEventListener('keydown',keyboard,true);win.addEventListener('keyup',keyboard,true);
        buttons[p.start].focus({preventScroll:true});
      }
    }
    resolve=onResolve;paint();
  }
  return {update,hide,dispose(){hide();panel?.remove();panel=null;}};
}
