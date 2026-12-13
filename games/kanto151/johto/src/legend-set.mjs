import {createLegendEnvironment} from './legend-environment.mjs';
import * as T from '../../vendor/three.module.js';
import {buildBlockLandscape} from './legend-blocks.mjs';

const LOOK={
  243:{accent:0xffca6d,weather:'rain'},
  244:{accent:0xff7a29,weather:'ember'},
  245:{accent:0xafedff,weather:'petal'},
  249:{accent:0x50d6ff,weather:'bubble'},
  250:{accent:0xffae73,weather:'leaf'},
  251:{accent:0xcaed7d,weather:'pollen'}
};
function motes(T,id,kind,own){
  const n=kind==='rain'?140:kind==='ember'?75:52,positions=new Float32Array(n*3);
  let seed=id*7341;const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  for(let i=0;i<n;i++){positions[3*i]=(rand()-.5)*37;positions[3*i+1]=rand()*12;positions[3*i+2]=(rand()-.59)*34;}
  const g=own(new T.BufferGeometry());g.setAttribute('position',new T.BufferAttribute(positions,3));
  const rain=kind==='rain',leaf=kind==='leaf'||kind==='petal',bubble=kind==='bubble';
  const material=own(new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{clock:{value:0},color:{value:new T.Color(LOOK[id].accent)}},
    vertexShader:`uniform float clock;void main(){vec3 p=position;
      p.y=mod(p.y+${rain?'-6.0':leaf?'-.38':'.48'}*clock,12.);
      p.x+=${rain?'.12':'.35'}*sin(clock*.8+p.z+p.y*.23);
      vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(${rain?'38.0':leaf?'53.0':'34.0'}/max(-mv.z,1.),1.,${rain?'6.':'7.'});}`,
    fragmentShader:`uniform vec3 color;void main(){vec2 p=gl_PointCoord-.5;
      float d=length(p*vec2(${rain?'5.,.85':leaf?'1.55,.85':'1.,1.'}));
      float a=${bubble?'smoothstep(.18,.34,d)*(1.-smoothstep(.36,.47,d))':'1.-smoothstep(.12,.49,d)'};
      gl_FragColor=vec4(color,a*${rain?'.43':'.75'}); #include <colorspace_fragment>
      }`.replace('; #include',';\n#include')}));
  return new T.Points(g,material);
}
export function buildLegendSet(id,spec){
  const style=LOOK[id],scene=new T.Scene();scene.name=spec.place;
  const resources=new Set(),own=value=>(resources.add(value),value);
  buildBlockLandscape(id,scene,own);
  const dressing=createLegendEnvironment(T,id);scene.add(dressing.root);
  const ready=Promise.resolve();
  const dust=motes(T,id,style.weather,own);dust.frustumCulled=false;scene.add(dust);
  const shadowGeo=own(new T.PlaneGeometry(1,1));
  function shadow(){
    const mat=own(new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{strength:{value:.4}},
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;uniform float strength;void main(){vec2 q=(v-.5)*2.;float a=max(0.,1.-dot(q,q));gl_FragColor=vec4(.015,.021,.026,strength*a*a);}' }));
    const mesh=new T.Mesh(shadowGeo,mat);mesh.rotation.x=-Math.PI/2;mesh.visible=false;mesh.renderOrder=1;scene.add(mesh);return mesh;
  }
  const shades=[shadow(),shadow()];let subjects=[];
  function updateShadows(){for(let i=0;i<shades.length;i++){
    const m=shades[i],s=subjects[i];m.visible=!!s;if(!s)continue;
    const width=(s.userData.dimensions?.x||2)*s.scale.x,length=(s.userData.dimensions?.z||2.6)*s.scale.z;
    const size=Math.max(.9,Math.min(8,Math.max(width,length)));
    m.position.set(s.position.x,.022,s.position.z);m.scale.set(size*1.18,size*.88,1);
    m.material.uniforms.strength.value=Math.max(.19,.57-Math.max(0,s.position.y)*.095);
  }}
  return {id,spec,scene,ready,bindActors(...actors){subjects=actors;updateShadows();},
    tick(t){dressing.tick(t);dust.material.uniforms.clock.value=t;updateShadows();},
    dispose(){dressing.dispose();subjects=[];scene.clear();for(const r of resources)r.dispose();}};
}

