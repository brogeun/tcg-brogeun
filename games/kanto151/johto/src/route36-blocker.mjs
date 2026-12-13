// The retained shortcut shares the existing Sudowoodo outcome. It never owns a
// second animal, progression record, or a new map ID.
export const ROUTE36_NORTH_GATE=Object.freeze({
 id:'route36-north-closure',region:'route36',destinationRegion:'ecruteak',
 minX:-3.2,maxX:3.2,minZ:-20,maxZ:-15.5,
 approach:Object.freeze([0,-14.3]),point:Object.freeze([0,-14.1]),
 title:'인주 방면 · 북쪽 길 통제',
 actionLabel:'꼬지모가 막은 길 확인',
});
export function isRoute36NorthGateClear(x,z,r=.5){
 const g=ROUTE36_NORTH_GATE;
 return x<=g.minX-r||x>=g.maxX+r||z<=g.minZ-r||z>=g.maxZ+r;
}
export function moveWithRoute36Closure(from,to,walkable){
 const dx=to.x-from.x,dz=to.z-from.z,n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.12));
 let p={x:from.x,z:from.z};
 for(let i=0;i<n;i++){
  const q={x:p.x+dx/n,z:p.z+dz/n};
  if(walkable(q.x,q.z))p=q;
  else if(walkable(q.x,p.z))p={x:q.x,z:p.z};
  else if(walkable(p.x,q.z))p={x:p.x,z:q.z};
 }
 return p;
}
