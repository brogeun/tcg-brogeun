import {spellInkTypes,spellInkGLSL} from './guardian-spell-ink.mjs';
// Two transient triangle streams for an entire arena. Spell surfaces use alpha blending;
// small highlights use additive blending. All geometry is overwritten in place.
const TAU = Math.PI * 2;
const VERTICES = 32760;
const flat = 0, band = 1, halo = 2, fill = 3;
const vertexShader = `
  attribute vec4 pigment;
  attribute vec3 brush;
  varying vec4 ink;
  varying vec3 shape;
  void main() {
    ink = pigment;
    shape = brush;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const fragmentShader = `
  uniform float spellTime;
  varying vec4 ink;
  varying vec3 shape;
  ${spellInkGLSL}
  void main() {
    vec4 result = ink;
    float coverage = 1.0;
    if (shape.z >= 3.5) {
      result = spellInk(shape.xy,shape.z,ink);
    } else if (shape.z > 0.5 && shape.z < 1.5) {
      coverage = 1.0 - smoothstep(0.66, 1.0, abs(shape.x));
    } else if (shape.z > 1.5) {
      float r = length(shape.xy);
      coverage = shape.z < 2.5
        ? (exp(-4.4*r*r) + 0.32*exp(-30.0*r*r)) * (1.0-smoothstep(0.75,1.0,r))
        : (1.0-smoothstep(0.80,1.0,r)) * (1.0-0.32*r);
    }
    float a = coverage * result.a;
    if (a < 0.003) discard;
    gl_FragColor = vec4(result.rgb, a);
    #include <colorspace_fragment>
  }`;

function stream(T, parent, name, additive, clock) {
  const geom = new T.BufferGeometry();
  const attr = (name,size) => {
    const a=new T.BufferAttribute(new Float32Array(VERTICES*size),size);
    a.setUsage(T.DynamicDrawUsage);
    geom.setAttribute(name,a);
    return a;
  };
  const positions=attr('position',3), colors=attr('pigment',4), brushes=attr('brush',3);
  const material=new T.ShaderMaterial({
    vertexShader,fragmentShader,uniforms:{spellTime:clock},transparent:true,depthWrite:false,side:T.DoubleSide,
    forceSinglePass:true,toneMapped:false,blending:additive?T.AdditiveBlending:T.NormalBlending
  });
  const mesh=new T.Mesh(geom,material);
  mesh.name=name;mesh.renderOrder=additive?5:4;mesh.frustumCulled=false;mesh.visible=false;
  parent.add(mesh);
  let count=0;
  const rgb=new T.Color();
  let alpha=1;
  return {
    mesh,
    get count(){return count;},
    reset(){count=0;},
    reserve(n){
      if(count+n>VERTICES)throw new RangeError('Guardian effects vertex budget exceeded in '+name);
    },
    tint(color,opacity,shade=1){rgb.setHex(color).multiplyScalar(shade);alpha=opacity;},
    tintLinear(color,opacity){rgb.copy(color);alpha=opacity;},
    put(x,y,z,u,v,mode){
      positions.setXYZ(count,x,y,z);
      colors.setXYZW(count,rgb.r,rgb.g,rgb.b,alpha);
      brushes.setXYZ(count,u,v,mode);
      count++;
    },
    flush(){
      mesh.visible=count>0;
      geom.setDrawRange(0,count);
      if(!count)return;
      for(const a of [positions,colors,brushes]){
        a.clearUpdateRanges();a.addUpdateRange(0,count*a.itemSize);a.needsUpdate=true;
      }
    },
    dispose(){mesh.removeFromParent();geom.dispose();material.dispose();}
  };
}

export function createGuardianEffects(T,parent,ground,camera=null,model=null){
  const clock={value:0};
  const solid=stream(T,parent,'guardian-surfaces',false,clock);
  const light=stream(T,parent,'guardian-light',true,clock);
  const right=new T.Vector3(1,0,0),up=new T.Vector3(0,.76,-.65),eye=new T.Vector3(0,.65,.76);
  const tangent=new T.Vector3(),side=new T.Vector3(),q=new T.Quaternion();
  const previous=new T.Vector3(),next=new T.Vector3(),previousSide=new T.Vector3();
  const height=p=>ground+(p.y??.12);
  const batch=glow=>glow?light:solid;
  const bones=model?.userData?.bones,anchors=new Map(),localFromWorld=new T.Matrix4();
  const edgeInkA=new T.Color(),edgeInkB=new T.Color();
  let frame=0,spaceFrame=-1;
  function anchor(name){
    const bone=bones?.get(name);
    if(!bone)return null;
    let entry=anchors.get(name);
    if(!entry){entry={frame:-1,point:new T.Vector3()};anchors.set(name,entry);}
    if(entry.frame!==frame){
      if(spaceFrame!==frame){
        parent.updateWorldMatrix(true,false);
        localFromWorld.copy(parent.matrixWorld).invert();
        spaceFrame=frame;
      }
      bone.getWorldPosition(entry.point).applyMatrix4(localFromWorld);
      entry.point.y-=ground;
      entry.frame=frame;
    }
    return entry.point;
  }
  function facePoint(s,p){
    s.put(p.x,height(p),p.z,0,0,flat);
  }
  function facet(a,b,c,color,opacity=1,{glow=false}={}){
    if(opacity<=0)return;
    const s=batch(glow);
    s.reserve(3);s.tint(color,opacity);
    facePoint(s,a);facePoint(s,b);facePoint(s,c);
  }
  // Winding alternates across the paired edges so both triangles face the same way.
  // Each edge keeps its own pigment, interpolated in linear color space on the GPU.
  function sheet(edgeA,edgeB,colorA,colorB,opacity=1,{glow=false}={}){
    const n=edgeA.length;
    if(n<2||edgeB.length!==n||opacity<=0)return;
    const s=batch(glow);
    s.reserve((n-1)*6);
    edgeInkA.setHex(colorA);edgeInkB.setHex(colorB);
    for(let i=1;i<n;i++){
      s.tintLinear(edgeInkA,opacity);facePoint(s,edgeA[i-1]);facePoint(s,edgeA[i]);
      s.tintLinear(edgeInkB,opacity);facePoint(s,edgeB[i-1]);facePoint(s,edgeB[i-1]);
      s.tintLinear(edgeInkA,opacity);facePoint(s,edgeA[i]);
      s.tintLinear(edgeInkB,opacity);facePoint(s,edgeB[i]);
    }
  }
  function vertexAt(s,p,dir,k,v,mode){
    s.put(p.x+k*dir.x,p.y+k*dir.y,p.z+k*dir.z,k,v,mode);
  }
  function stripSegment(s,a,aSide,b,bSide,from=0,to=0,mode=band){
    vertexAt(s,a,aSide,-1,from,mode);vertexAt(s,b,bSide,-1,to,mode);vertexAt(s,a,aSide,1,from,mode);
    vertexAt(s,a,aSide,1,from,mode);vertexAt(s,b,bSide,-1,to,mode);vertexAt(s,b,bSide,1,to,mode);
  }
  const distance=(a,b)=>Math.hypot(b.x-a.x,height(b)-height(a),b.z-a.z);
  function drawStrip(points,width,color,opacity,glow,taper,mode){
    if(points.length<2||width<=0||opacity<=0)return;
    let total=0,along=0,from=-1;
    if(mode!==band){
      for(let i=1;i<points.length;i++)total+=distance(points[i-1],points[i]);
      if(total<1e-5)return;
    }
    const s=batch(glow);s.reserve((points.length-1)*6);s.tint(color,opacity);
    // Central difference gives the two segments at a bend a common edge.
    for(let i=0;i<points.length;i++){
      const p=points[i],a=points[Math.max(0,i-1)],b=points[Math.min(points.length-1,i+1)];
      tangent.set(b.x-a.x,height(b)-height(a),b.z-a.z);
      side.crossVectors(tangent,eye);
      if(side.lengthSq()<.000001)side.copy(i?previousSide:right);
      if(i&&total)along+=distance(points[i-1],p);
      const fraction=total?along/total:i/(points.length-1);
      side.normalize().multiplyScalar(width*.5*(1-Math.max(0,Math.min(1,taper))*fraction));
      next.set(p.x,height(p),p.z);
      const to=2*fraction-1;
      if(i)stripSegment(s,previous,previousSide,next,side,from,to,mode);
      from=to;
      previous.copy(next);previousSide.copy(side);
    }
  }
  function ribbon(points,width,color,opacity=1,{glow=false,taper=0}={}){
    drawStrip(points,width,color,opacity,glow,taper,band);
  }
  // Fractional mode encodes a stable flipbook phase, without another vertex attribute.
  const inkMode=(style,seed)=>spellInkTypes[style]+((Math.round(seed*7)%8+8)%8)/32;
  function inkSurface(style,a,b,c,d,opacity=1){
    const mode=spellInkTypes[style];
    if(mode===undefined||opacity<=0)return;
    solid.reserve(6);solid.tint(0xffffff,opacity);
    for(const p of [a,b,c,a,c,d])solid.put(p.x,height(p),p.z,p.u,p.v,mode);
  }
  function trail(style,points,width,color,opacity=1,{glow=false,taper=0,seed=0}={}){
    if(spellInkTypes[style]===undefined)return;
    drawStrip(points,width,color,opacity,glow,taper,inkMode(style,seed));
  }
  function stamp(style,p,width,h,color,opacity=1,{angle=0,glow=false,seed=0}={}){
    if(spellInkTypes[style]===undefined||width<=0||h<=0||opacity<=0)return;
    const s=batch(glow),mode=inkMode(style,seed),cos=Math.cos(angle),sin=Math.sin(angle),y=height(p);
    s.reserve(6);s.tint(color,opacity);
    for(const i of [0,1,2,2,1,3]){
      const u=(i%2)*2-1,v=(i>>1)*2-1;
      const x=(u*width*cos-v*h*sin)*.5,dy=(u*width*sin+v*h*cos)*.5;
      s.put(p.x+right.x*x+up.x*dy,y+right.y*x+up.y*dy,p.z+right.z*x+up.z*dy,u,v,mode);
    }
  }
  function stroke(a,b,width,color,opacity=1,{glow=false,taper=1}={}){
    // For segments, taper is the ratio of tip width to base width.
    ribbon([a,b],width,color,opacity,{glow,taper:1-taper});
  }
  function ring(p,r,width,color,opacity=1,{y=p.y??.12,start=0,end=TAU,glow=false}={}){
    if(r<=0||width<=0||opacity<=0||start===end)return;
    const s=batch(glow),arc=end-start;
    const steps=Math.min(90,Math.max(3,Math.ceil(Math.abs(arc)*Math.max(7,Math.sqrt(r)*4))));
    s.reserve(steps*6);s.tint(color,opacity);
    for(let i=0;i<=steps;i++){
      const a=start+arc*i/steps,x=Math.cos(a),z=Math.sin(a);
      next.set(p.x+x*r,ground+y,p.z+z*r);
      side.set(x*width*.5,0,z*width*.5);
      if(i)stripSegment(s,previous,previousSide,next,side);
      previous.copy(next);previousSide.copy(side);
    }
  }
  function disc(p,r,color,opacity=1){
    if(r<=0||opacity<=0)return;
    const s=solid,y=height(p),n=32;
    s.reserve(n*3);s.tint(color,opacity);
    let x=1,z=0;
    for(let i=1;i<=n;i++){
      const a=TAU*i/n,nx=Math.cos(a),nz=Math.sin(a);
      s.put(p.x,y,p.z,0,0,fill);
      s.put(p.x+r*x,y,p.z+r*z,x,z,fill);s.put(p.x+r*nx,y,p.z+r*nz,nx,nz,fill);
      x=nx;z=nz;
    }
  }
  function flare(p,size,color,opacity=1){
    if(size<=0||opacity<=0)return;
    const s=light,y=height(p);
    s.reserve(6);s.tint(color,opacity);
    for(const i of [0,1,2,2,1,3]){
      const u=(i%2)*2-1,v=(i>>1)*2-1;
      s.put(p.x+(right.x*u+up.x*v)*size,y+(right.y*u+up.y*v)*size,p.z+(right.z*u+up.z*v)*size,u,v,halo);
    }
  }
  function shard(p,r,h,color,opacity=1,{yaw=0,lean=0,glow=false}={}){
    if(r<=0||h<=0||opacity<=0)return;
    const s=batch(glow),y=height(p),dx=Math.sin(yaw)*lean*h,dz=Math.cos(yaw)*lean*h;
    s.reserve(30);
    for(let i=0;i<5;i++){
      const a=yaw+TAU*i/5,b=a+TAU/5;
      const ax=p.x+r*Math.cos(a)+dx*.37,az=p.z+r*Math.sin(a)+dz*.37;
      const bx=p.x+r*Math.cos(b)+dx*.37,bz=p.z+r*Math.sin(b)+dz*.37;
      const middle=y+.37*h,shade=.76+.24*Math.cos(a+.8);
      s.tint(color,opacity,shade);
      s.put(ax,middle,az,0,0,flat);s.put(bx,middle,bz,0,0,flat);s.put(p.x+dx,y+h,p.z+dz,0,0,flat);
      s.tint(color,opacity,shade*.81);
      s.put(p.x,y,p.z,0,0,flat);s.put(bx,middle,bz,0,0,flat);s.put(ax,middle,az,0,0,flat);
    }
  }
  const api={ground,reduced:false,bossHints:false,anchor,facet,sheet,stamp,trail,inkSurface,stroke,ribbon,ring,shard,flare,disc,
    begin(reduced=false,elapsed=0,bossHints=false){
      api.bossHints=bossHints===true;
      clock.value=reduced?0:elapsed;
      frame++;solid.reset();light.reset();api.reduced=reduced;
      if(camera){
        camera.getWorldQuaternion(q);
        right.set(1,0,0).applyQuaternion(q);up.set(0,1,0).applyQuaternion(q);eye.set(0,0,1).applyQuaternion(q);
      }
    },
    finish(){solid.flush();light.flush();},
    dispose(){solid.dispose();light.dispose();}
  };
  return api;
}
