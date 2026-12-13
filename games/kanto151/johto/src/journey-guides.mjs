// Johto-only visual wayfinding. No movement, scene transitions, saves or account access.
const DIRECTIONS=Object.freeze({north:[0,-1],south:[0,1],east:[1,0],west:[-1,0],northeast:[Math.SQRT1_2,-Math.SQRT1_2],northwest:[-Math.SQRT1_2,-Math.SQRT1_2],southeast:[Math.SQRT1_2,Math.SQRT1_2],southwest:[-Math.SQRT1_2,Math.SQRT1_2]});
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function journeyGuideDirection(exit){const key=String(exit.guideDirection||exit.direction||'north').replace(/[-_]/g,'');return [...(DIRECTIONS[key]||DIRECTIONS.north)];}

/** Pure placement shared by the renderer and geometry verification. */
export function planJourneyGuides(exits,{walkable=()=>true,safePosition=(x,z)=>({x,z}),heightAt=()=>0,mountedSigns=[]}={}){
 return Object.freeze(exits.map(exit=>{
  const [dx,dz]=journeyGuideDirection(exit),isPortal=exit.kind==='travel',automatic=!isPortal&&exit.automatic!==false;
  const choose=(candidates,fits=p=>walkable(p.x,p.z,.22))=>{for(const p of candidates)if(fits(p))return p;const p=safePosition(candidates[0].x,candidates[0].z);return{x:p.x,z:p.z};};
  const fitsArrow=p=>[[.85,0],[-.55,.70],[-.24,0],[-.55,-.70]].every(([a,b])=>walkable(p.x+dx*a+dz*b,p.z+dz*a-dx*b,.06));
  const arrow=choose([1.7,2.4,3.1,3.8,.8,0].map(d=>({x:exit.x-dx*d,z:exit.z-dz*d})),fitsArrow);
  const signs=[];for(const back of[2.9,3.8,4.8])for(const side of[3.15,-3.15,3.8,-3.8])signs.push({x:exit.x-dx*back+dz*side,z:exit.z-dz*back-dx*side});
  const mounted=mountedSigns.includes(exit.id),sign=isPortal||mounted?{x:exit.x,z:exit.z}:choose(signs,p=>walkable(p.x,p.z,.85)),type=isPortal?'푸른 포털 · E':automatic?'이 길을 따라 이동':'문 앞에서 E · 이동';
  return Object.freeze({id:exit.id,destination:exit.destinationRegion||null,title:exit.destinationName||exit.title||'다음 지역',type,kind:isPortal?'travel':automatic?'road':'door',automatic,mounted,heading:Object.freeze([dx,dz]),exit:Object.freeze({x:exit.x,z:exit.z}),arrow:Object.freeze({...arrow,y:heightAt(arrow.x,arrow.z),safe:fitsArrow(arrow)}),sign:Object.freeze({...sign,y:heightAt(sign.x,sign.z)})});
 }));
}

export function createJourneyGuides(THREE,{exits=[],walkable,safePosition,heightAt=()=>0,renderHeightAt=null,showNormal=true,mountedSigns=[],reducedMotion:initialReducedMotion=false}={}){
 const started=globalThis.performance?.now?.()??Date.now();let projectionSamples=0;const root=new THREE.Group();root.name='johto-journey-guides';
 const owned=new Set(),items=[],plans=planJourneyGuides(exits,{walkable,safePosition,heightAt,mountedSigns});
 let target=null,disposed=false,reducedMotion=Boolean(initialReducedMotion);
 const geo=g=>{owned.add(g);return g;};
 const wood=new THREE.MeshStandardMaterial({color:0x82765d,roughness:.94});owned.add(wood);
 const cube=geo(new THREE.BoxGeometry(1,1,1)),postGeo=geo(new THREE.CylinderGeometry(.08,.11,1,7)),panelGeo=geo(new THREE.PlaneGeometry(5.4,1.32));
 function panelTexture(plan){const canvas=document.createElement('canvas');canvas.width=768;canvas.height=188;const ctx=canvas.getContext('2d');if(!ctx)return null;ctx.fillStyle='#e9dfbf';ctx.fillRect(0,0,768,188);ctx.strokeStyle='#99876b';ctx.lineWidth=10;ctx.strokeRect(5,5,758,178);ctx.fillStyle='#3c4c43';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='600 64px Pretendard, "Malgun Gothic", sans-serif';ctx.fillText(plan.title,384,68,710);ctx.fillStyle='#6a7864';ctx.font='500 35px Pretendard, "Malgun Gothic", sans-serif';ctx.fillText(plan.type,384,139,710);const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;owned.add(texture);return texture;}
 function chevron(plan){
  const[dx,dz]=plan.heading,{x,z}=plan.arrow,local=[[.85,0],[-.55,.70],[-.24,0],[-.55,-.70]],corners=local.map(([a,b])=>[x+dx*a+dz*b,z+dz*a-dx*b]),positions=[],sampled=new Map();
  const vertex=p=>{const key=p[0].toFixed(6)+','+p[1].toFixed(6);if(!sampled.has(key)){const base=heightAt(p[0],p[1]),top=renderHeightAt?renderHeightAt(p[0],p[1]):base+.08;sampled.set(key,[p[0],top+.06,p[1]]);projectionSamples++;}return sampled.get(key);};
  const midpoint=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
  // Small triangles follow the actual road face instead of disappearing beneath interpolated slopes.
  for(const ids of[[0,1,2],[0,2,3]]){const[a,b,c]=ids.map(i=>corners[i]),ab=midpoint(a,b),bc=midpoint(b,c),ca=midpoint(c,a);for(const tri of[[a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]])for(const p of tri)positions.push(...vertex(p));}
  let lift=0;if(renderHeightAt)for(let i=0;i<positions.length;i+=9){const px=(positions[i]+positions[i+3]+positions[i+6])/3,pz=(positions[i+2]+positions[i+5]+positions[i+8])/3,y=(positions[i+1]+positions[i+4]+positions[i+7])/3;lift=Math.max(lift,renderHeightAt(px,pz)+.045-y);projectionSamples++;}if(lift>0)for(let i=1;i<positions.length;i+=3)positions[i]+=lift;
  const g=geo(new THREE.BufferGeometry());g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.computeVertexNormals();const material=new THREE.MeshBasicMaterial({color:plan.kind==='door'?0xc8dfcb:0xf1e3b3,side:THREE.DoubleSide,transparent:true,opacity:.93,depthWrite:false});owned.add(material);const mesh=new THREE.Mesh(g,material);mesh.name=`journey-arrow-${plan.id}`;mesh.renderOrder=1;return mesh;
 }

 for(const plan of plans){
  const group=new THREE.Group();group.name=`journey-guide-${plan.id}`;root.add(group);
  const baseVisible=showNormal&&plan.kind!=='travel',boardLift=plan.mounted?4.085:2.3,flagLift=plan.mounted?5.035:4.20,signX=plan.sign.x+(plan.mounted?plan.heading[0]*2.2:0),signZ=plan.sign.z+(plan.mounted?plan.heading[1]*2.2:0);
  const post=new THREE.Mesh(postGeo,wood);post.position.set(plan.sign.x,plan.sign.y+1.16,plan.sign.z);post.scale.y=2.32;post.castShadow=true;group.add(post);
  const material=new THREE.MeshBasicMaterial({map:panelTexture(plan),color:0xffffff,side:THREE.DoubleSide,transparent:true,opacity:.97,depthWrite:false});owned.add(material);const board=new THREE.Mesh(panelGeo,material);board.position.set(signX,plan.sign.y+boardLift,signZ);board.name=`journey-destination-${plan.id}`;group.add(board);
  const arrow=chevron(plan);group.add(arrow);
  const mastMat=new THREE.MeshBasicMaterial({color:0xe6bf70,transparent:true,opacity:.8,depthWrite:false});owned.add(mastMat);const mast=new THREE.Mesh(cube,mastMat);mast.position.set(signX,plan.sign.y+(plan.mounted?4.635:3.45),signZ);mast.scale.set(.065,plan.mounted?.45:1.15,.065);group.add(mast);
  const flagG=geo(new THREE.BufferGeometry());flagG.setAttribute('position',new THREE.Float32BufferAttribute([-.33,0,0,.33,0,0,0,-.4,0],3));flagG.computeVertexNormals();const flagMat=new THREE.MeshBasicMaterial({color:0xf6d28b,side:THREE.DoubleSide,transparent:true,opacity:.9,depthWrite:false});owned.add(flagMat);const flag=new THREE.Mesh(flagG,flagMat);flag.position.set(signX,plan.sign.y+flagLift,signZ);group.add(flag);
  items.push({plan,group,post,board,arrow,mast,flag,baseVisible,boardLift,flagLift,signX,signZ,opacity:.97});
  board.visible=baseVisible;post.visible=baseVisible&&!plan.mounted;arrow.visible=baseVisible&&plan.arrow.safe;mast.visible=flag.visible=false;
 }
 const buildTimeMs=(globalThis.performance?.now?.()??Date.now())-started;
 return {root,plans,get renderStats(){return Object.freeze({buildTimeMs,projectionSamples});},get target(){return target;},get diagnostics(){return Object.freeze(items.map(i=>Object.freeze({...i.plan,selected:target===i.plan.id,visible:root.visible&&i.group.visible&&(i.board.visible||i.arrow.visible||i.flag.visible),normalVisible:i.baseVisible,boardOpacity:i.opacity})));},setTarget(id=null){if(id!==null&&!items.some(i=>i.plan.id===id))return false;target=id;for(const item of items){const selected=item.plan.id===target;item.board.visible=item.plan.kind!=='travel'&&(item.baseVisible||selected);item.post.visible=item.board.visible&&!item.plan.mounted;item.arrow.visible=item.plan.kind!=='travel'&&item.plan.arrow.safe&&(item.baseVisible||selected);item.mast.visible=item.flag.visible=selected;item.arrow.material.color.set(selected?0xc99539:item.plan.kind==='door'?0xc8dfcb:0xf1e3b3);item.board.material.color.set(selected?0xffe6aa:0xffffff);}return true;},setReducedMotion(v){reducedMotion=Boolean(v);},update(dt=0,{camera,player,elapsed=0,visible=true}={}){if(disposed)return;root.visible=Boolean(visible);if(!root.visible||!camera)return;for(const item of items){const{y}=item.plan.sign,x=item.signX,z=item.signZ;item.board.rotation.y=Math.atan2(camera.position.x-x,camera.position.z-z);item.flag.rotation.y=item.board.rotation.y;const selected=item.plan.id===target;item.flag.position.y=y+item.flagLift+(selected&&!reducedMotion?Math.sin(elapsed*1.7)*.045:0);item.mast.material.opacity=reducedMotion?.8:.76+Math.sin(elapsed*1.3)*.05;let desired=.97;if(player){const dx=camera.position.x-player.x,dz=camera.position.z-player.z,len=dx*dx+dz*dz||1,t=((x-player.x)*dx+(z-player.z)*dz)/len,side=Math.hypot(x-player.x-dx*t,z-player.z-dz*t),rayY=player.y+1.0+(camera.position.y-player.y)*Math.max(0,t);if(t>0&&t<1&&side<2.5&&Math.abs(rayY-(y+item.boardLift))<.95)desired=.18;}item.opacity+=(desired-item.opacity)*(1-Math.exp(-clamp(dt,0,.1)*12));if(Math.abs(item.opacity-desired)<.002)item.opacity=desired;item.board.material.opacity=item.opacity;}},dispose(){if(disposed)return;disposed=true;target=null;root.removeFromParent();for(const r of owned)r.dispose?.();root.clear();items.length=0;}};
}
