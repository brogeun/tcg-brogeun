// Each chamber has a genuine fork. Traversable blank tiles may be used as bridges.
const chambers=[
  {start:0,end:8,briars:[2,5],leaves:[1,3,4,6]},
  {start:1,end:5,briars:[2,6],leaves:[0,3,4,7]},
  {start:4,end:7,briars:[6],leaves:[0,1,2,3,5]},
  {start:8,end:6,briars:[0],leaves:[1,2,3,4,5]},
  {start:3,end:1,briars:[0],leaves:[2,4,5,6]}
];
export const timeThreadChambers=chambers.length;

export function createTimeThread(random=Math.random){
  const selected=Math.max(0,Math.min(chambers.length-1,Math.floor(random()*chambers.length)||0));
  const chamber=chambers[selected];
  return {start:chamber.start,end:chamber.end,leaves:[...chamber.leaves],briars:[...chamber.briars],
    path:[chamber.start],elapsed:0,duration:12,preview:2,status:'active',message:''};
}
export function tickTimeThread(p,dt){
  if(p.status!=='active'||!Number.isFinite(dt)||dt<=0)return p.status;
  p.elapsed=Math.min(p.duration,p.elapsed+dt);
  if(p.elapsed>=p.duration-1e-8){p.elapsed=p.duration;p.status='expired';}
  return p.status;
}
export function resetTimeThread(p){
  if(p.status!=='active')return false;
  p.path=[p.start];p.message='';return true;
}
export function skipTimeThread(p){
  if(p.status==='active')p.status='skipped';
  return p.status;
}
export function visitTimeThread(p,index){
  if(p.status!=='active'||!Number.isInteger(index)||index<0||index>8)return false;
  const at=p.path.at(-1);
  if(index===at)return false;
  const adjacent=Math.abs(index%3-at%3)+Math.abs(Math.floor(index/3)-Math.floor(at/3))===1;
  if(!adjacent){p.message='서로 닿지 않는 칸이에요.';return false;}
  if(p.briars.includes(index)){p.message='가시에 막혔어요.';return false;}
  if(p.path.length>=2 && index===p.path.at(-2)){
    p.path.pop();p.message='';return true;
  }
  if(p.path.includes(index)){p.message='이미 연결한 칸이에요.';return false;}
  if(index===p.end&&!p.leaves.every(i=>p.path.includes(i))){
    p.message='아직 꽃이 닫혀 있어요.';return false;
  }
  p.path.push(index);p.message='';
  if(index===p.end)p.status='solved';
  return true;
}

// The board is only nine tiles. Ask the same move validator used by real input
// so a suggested step can always finish this particular chamber.
export function timeThreadHint(p){
  if(p.status!=='active')return '';
  function findFinish(state){
    if(state.status==='solved')return state.path;
    for(let i=0;i<9;i++){
      if(state.path.includes(i))continue;
      const branch={...state,path:[...state.path]};
      if(!visitTimeThread(branch,i))continue;
      const finish=findFinish(branch);
      if(finish)return finish;
    }
  }
  const finish=findFinish(p);
  const next=finish?finish[p.path.length]:p.path.at(-2);
  if(next==null)return '';
  const step={[-3]:'위',[3]:'아래',[-1]:'왼쪽',[1]:'오른쪽'}[next-p.path.at(-1)];
  return finish?`다음은 바로 ${step} 칸이에요.`:`직전 칸(${step})으로 되짚어 보세요.`;
}
