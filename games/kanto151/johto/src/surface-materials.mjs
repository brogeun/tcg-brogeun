import {habitatSurfaceGLSL} from './habitat-ecology.mjs';
import {createShoreField} from './water-domain.mjs';
import {surfaceTrailSegments} from './surface-trails.mjs';
// Johto-only presentation, adapted from the released Kanto terrain/detail approach.
// World-metre shading never displaces vertices or changes authored paths/physics.
export const JOHTO_SURFACE_ROLES=Object.freeze(['plain','ground','path','verge','wood','stone','roof','water','foliage','courtyard']);
const VERSION='johto-nature-v8-habitats';
// Visual shore only; movement and the pier remain owned by arrival-scene.
const DAWN_VISUAL_SHORE=[[-40,-45],[40,-45],[38,-18],[27,-7],[15,2],[7,5],[-5,4],[-13,8],[-27,7],[-40,-5]];

const declarations=`
varying vec3 johtoWorld;
varying float johtoSlope;
float johtoHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float johtoNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(johtoHash(i),johtoHash(i+vec2(1.0,0.0)),f.x),mix(johtoHash(i+vec2(0.0,1.0)),johtoHash(i+vec2(1.0,1.0)),f.x),f.y);}
vec3 johtoReliefNormal(vec3 position,vec3 surfaceNormal,float relief){
 vec3 dx=dFdx(position),dy=dFdy(position),rx=cross(dy,surfaceNormal),ry=cross(surfaceNormal,dx);
 float det=dot(dx,rx);
 return normalize(max(abs(det),.000001)*surfaceNormal-sign(det)*(dFdx(relief)*rx+dFdy(relief)*ry));
}
`;

function surfaceColour(role,region){
 const autumn=region==='ecruteak',forest=region==='ilex',mountain=region==='blackthorn';
 const common=`
 vec2 jP=johtoWorld.xz;
 float jBroad=johtoNoise(jP*.075),jVariation=johtoNoise(jP*.48+vec2(31.7,8.9)),jGrain=johtoNoise(jP*3.2);
 float jFootprint=max(length(dFdx(johtoWorld)),length(dFdy(johtoWorld)));
 float jFine=1.0-smoothstep(.12,.42,jFootprint);
 float jShore=johtoShoreDistance(jP);
 float jRelief=0.0,jRoughness=roughness;
 `;
 if(role==='courtyard')return common+`
 // The village clearing shares the field's soil, rather than a pale painted slab.
 float jTrailEdge=1000.0;
 for(int i=0;i<JOHTO_TRAIL_COUNT;i++){
  vec2 a=johtoTrails[i].xy,d=johtoTrails[i].zw-a;
  float t=clamp(dot(jP-a,d)/max(dot(d,d),.001),0.0,1.0);
  jTrailEdge=min(jTrailEdge,length(jP-a-t*d)-johtoTrailRadii[i]);
 }
 float jTraffic=1.0-smoothstep(-.24,1.8,jTrailEdge+(jVariation-.5)*.80);
 float jDapple=smoothstep(.22,.76,jBroad)*(.62+jVariation*.38);
 vec3 jEarth=diffuseColor.rgb*vec3(.67,.57,.43)*(.84+jVariation*.23);
 vec3 jLiving=diffuseColor.rgb*vec3(${autumn?'.61,.58,.37':forest?'.43,.54,.36':'.52,.62,.40'})*(.84+jDapple*.24);
 diffuseColor.rgb=mix(jLiving,jEarth,.22+jTraffic*.78);
 diffuseColor.rgb*=.91+jVariation*.13+(jGrain-.5)*.065*jFine;
 vec2 jCell=jP*3.4,jId=floor(jCell);float jSeed=johtoHash(jId+vec2(9.2,43.1));
 vec2 jUV=fract(jCell)-vec2(.24+jSeed*.48,.25+fract(jSeed*7.13)*.5);
 float jPebble=(1.0-smoothstep(.065,.13,length(jUV*vec2(1.0,1.4))))*step(.79,jSeed)*jFine;
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.23,jPebble*.42);
 float jWet=(1.0-smoothstep(.15,2.2,jShore))*smoothstep(-.12,.18,jShore);
 diffuseColor.rgb*=1.0-jWet*.28;
 jRelief=((jGrain-.5)*.024+jPebble*.030)*jFine;
 jRoughness=mix(.97,.77,jWet);
 `;
 if(role==='ground'||role==='verge')return common+`
 ${role==='verge'?'diffuseColor.a*=smoothstep(.0,.23,min(johtoRoadUV.x,1.0-johtoRoadUV.x));':''}
 ${mountain&&role==='ground'?'if(jShore<-.40&&jP.y<59.6&&length((jP-vec2(20.0,-35.0))/vec2(21.0,12.0))>1.0)discard;':''}
 // Three world-space scales match the released Kanto living ground and soil.
 // Vertex-painted sand and snow retain their authored positions and colours.
 vec3 jBase=diffuseColor.rgb;
 float jMeadow=smoothstep(.18,.82,jBroad);
 diffuseColor.rgb*=mix(vec3(.63,.78,.67),vec3(1.02,1.08,.88),jMeadow);
 diffuseColor.rgb*=.88+jVariation*.22+(jGrain-.5)*.050*jFine;
 float jDry=smoothstep(.57,.79,jVariation)*jMeadow;
 diffuseColor.rgb=mix(diffuseColor.rgb,jBase*vec3(1.04,.96,.69),jDry*.13);
 float jExposed=smoothstep(.07,.38,johtoSlope+(jVariation-.5)*.07);
 vec3 jRock=jBase*vec3(.79,.84,.88)*(.79+jVariation*.24);
 diffuseColor.rgb=mix(diffuseColor.rgb,jRock,jExposed*.78);
 ${mountain?'float jSnow=smoothstep(9.0,16.0,johtoWorld.y+(jBroad-.5)*3.0)*(1.0-jExposed*.76);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.67,.64)*(.90+jGrain*.1),jSnow*.85);':''}
 ${forest?'diffuseColor.rgb*=vec3(.95,1.0,.97);':''}
 vec2 jCell=jP*1.9,jId=floor(jCell);float jSeed=johtoHash(jId+vec2(71.2,9.8));
 vec2 jUV=fract(jCell)-vec2(.25+jSeed*.5,.25+fract(jSeed*9.7)*.5);
 float jAngle=jSeed*6.283185,jCS=cos(jAngle),jSN=sin(jAngle);
 vec2 jTurn=mat2(jCS,-jSN,jSN,jCS)*jUV;
 float jLeaf=(1.0-smoothstep(.52,.85,length(jTurn/vec2(.085,.20))))*step(.22,jSeed)*step(jSeed,.43)*jFine;
 float jStone=(1.0-smoothstep(.10,.17,length(jTurn*vec2(1.0,1.4))))*step(.80,jSeed)*jFine;
 vec3 jLeafTint=${autumn?'mix(vec3(.30,.11,.028),vec3(.43,.22,.055),fract(jSeed*17.0))':forest?'mix(vec3(.12,.10,.045),vec3(.23,.20,.083),fract(jSeed*17.0))':'mix(vec3(.18,.17,.078),vec3(.29,.27,.13),fract(jSeed*17.0))'};
 diffuseColor.rgb=mix(diffuseColor.rgb,jLeafTint,jLeaf*${autumn?'.58':forest?'.46':'.26'}*(.45+jBroad*.55));
 vec3 jStoneTint=mix(vec3(.16,.18,.13),vec3(.29,.30,.23),fract(jSeed*13.0));
 diffuseColor.rgb=mix(diffuseColor.rgb,jStoneTint,jStone*.30);
 float jWet=(1.0-smoothstep(.18,2.1,jShore+(jVariation-.5)*.55))*smoothstep(-.12,.18,jShore);
 vec3 jWetSoil=mix(jBase*vec3(.39,.40,.29),vec3(.085,.12,.080),.22)*(.84+jGrain*.28);
 diffuseColor.rgb=mix(diffuseColor.rgb,jWetSoil,jWet*.80);
 float jMicro=johtoNoise(jP*8.0+vec2(5.7,19.2));
 jRelief=((jGrain-.5)*.024+(jMicro-.5)*.009+jStone*.035)*jFine;
 jRelief+=(jVariation-.5)*.018;
 jRoughness=mix(.98,.74,jWet);
 `;
 if(role==='path')return common+`
 float jEdge=min(johtoRoadUV.x,1.0-johtoRoadUV.x);
 // Broken grass shoulders surround compacted earth; no solid orange outline.
 float jCore=smoothstep(.09,.29,jEdge+(jVariation-.5)*.075);
 float jShoulder=.26+smoothstep(.34,.67,jVariation)*.36;
 float jFeather=smoothstep(.0,.10,jEdge+(jGrain-.5)*.018);
 diffuseColor.a*=jFeather*mix(jShoulder,1.0,jCore);
 vec3 jEarth=diffuseColor.rgb*vec3(${mountain?'.76,.72,.64':'.68,.57,.43'})*(.84+jBroad*.25+(jVariation-.5)*.12+(jGrain-.5)*.065*jFine);
 vec3 jShoulderTint=jEarth*vec3(.79,.94,.75);
 diffuseColor.rgb=mix(jShoulderTint,jEarth,.32+jCore*.68);
 float jRuts=exp(-pow((abs(johtoRoadUV.x-.5)-.21)/.075,2.0))*(.45+jVariation*.55)*jCore;
 diffuseColor.rgb*=1.0-jRuts*.14;
 vec2 jCell=jP*3.4,jId=floor(jCell);float jSeed=johtoHash(jId+vec2(9.2,43.1));
 vec2 jUV=fract(jCell)-vec2(.24+jSeed*.48,.25+fract(jSeed*7.13)*.5);
 float jPebble=(1.0-smoothstep(.075,.14,length(jUV*vec2(1.0,1.4))))*step(.77,jSeed)*jFine;
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.26,jPebble*.52);
 float jWet=1.0-smoothstep(.0,1.7,jShore);
 diffuseColor.rgb*=1.0-jWet*.24;
 jRelief=((jGrain-.5)*.024+jPebble*.035-jRuts*.018)*jFine;
 jRoughness=.96-jWet*.16;
 `;
 if(role==='water')return common+`
 float jTime=johtoTime;
 vec2 jFlow=normalize(vec2(${forest?'.16,1.0':mountain?'.05,1.0':region==='whirl'?'.82,.57':'.61,.79'})),jAcross=vec2(jFlow.y,-jFlow.x);
 vec2 jQ=vec2(dot(jP,jAcross),dot(jP,jFlow));
 float jBend=johtoNoise(jQ*.29+vec2(0.0,-jTime*.052));
 float jCross=johtoNoise(jQ*.43+vec2(jTime*.046,8.4));
 float jA=jQ.x*.91+jQ.y*.38-jTime*.47+(jBend-.5)*1.5;
 float jB=jQ.x*1.67-jQ.y*.63+jTime*.32+(jCross-.5)*1.8;
 float jC=jQ.x*4.7+jQ.y*2.4-jTime*1.06+jBend*2.7;
 float jD=-jQ.x*3.2+jQ.y*5.3+jTime*.85+jCross*2.4;
 float jBankDistance=max(0.0,-jShore);
 float jShoreNoise=johtoNoise(jP*.56+jFlow*jTime*.039);
 float jDepth=smoothstep(.0,${forest?'2.0':region==='whirl'||region==='wakaba'?'9.0':'5.5'},jBankDistance+(jShoreNoise-.5)*.32);
 vec3 jBase=diffuseColor.rgb;
 vec3 jShallow=jBase*.91+vec3(.018,.022,.006);
 vec3 jDeep=jBase*.43+vec3(.006,.020,.026);
 diffuseColor.rgb=mix(jShallow,jDeep,jDepth)*(.96+.043*sin(jA)+.026*sin(jB));
 vec3 jView=normalize(cameraPosition-johtoWorld);
 vec2 jSlope=vec2(.031*.91*cos(jA)+.018*1.67*cos(jB)+.0045*4.7*cos(jC)*jFine-.0035*3.2*cos(jD)*jFine,.031*.38*cos(jA)-.018*.63*cos(jB)+.0045*2.4*cos(jC)*jFine+.0035*5.3*cos(jD)*jFine);
 vec2 jWorldSlope=jAcross*jSlope.x+jFlow*jSlope.y;
 vec3 jWaterNormal=normalize(vec3(-jWorldSlope.x,1.0,-jWorldSlope.y));
 float jFresnel=.035+.42*pow(1.0-clamp(dot(jWaterNormal,jView),0.0,1.0),4.0);
 vec3 jReflected=reflect(-jView,jWaterNormal);
 vec3 jSky=mix(vec3(.10,.16,.17),vec3(.22,.31,.32),smoothstep(.0,.9,jReflected.y));
 jSky+=vec3(.025,.027,.023)*smoothstep(.48,.8,johtoNoise(jReflected.xz*3.4+jFlow*jTime*.016));
 diffuseColor.rgb=mix(diffuseColor.rgb,jSky,jFresnel);
 float jCrest=pow(.5+.5*sin(jB),4.0)*smoothstep(.32,.77,jBend)*jFine;
 diffuseColor.rgb+=vec3(.008,.017,.014)*jCrest;
 float jSheen=pow(max(0.0,dot(jWaterNormal,normalize(jView+normalize(vec3(.32,.88,-.34))))),48.0);
 float jGlimmer=smoothstep(.44,.78,johtoNoise(jQ*1.8+vec2(-jTime*.12,jTime*.15)));
 diffuseColor.rgb+=vec3(.085,.10,.085)*jSheen*(.3+jGlimmer*.7);
 // Short, moving flecks against actual banks; a bridge does not create foam.
 float jFoam=(1.0-smoothstep(.035,.48,jBankDistance))*smoothstep(-.20,.12,-jShore)*smoothstep(.55,.78,johtoNoise(jP*2.15-jFlow*jTime*.156));
 float jWash=.5+.5*sin(jBankDistance*12.0-jTime*1.1+jShoreNoise*4.0);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.43,.55,.48),jFoam*(.16+jWash*.19));
 jRelief=.031*sin(jA)+.018*sin(jB)+(.0045*sin(jC)+.0035*sin(jD))*jFine;
 jRoughness=mix(.40,.56,jFoam);
 `;
 if(role==='wood')return common+`
 vec2 jWood=vec2(johtoWorld.x+johtoWorld.z*.71,johtoWorld.y);
 float jCloud=johtoNoise(jWood*vec2(2.2,.27));
 float jFibre=sin(jWood.x*35.0+jCloud*9.0+johtoNoise(jWood*.9)*3.0);
 diffuseColor.rgb*=.83+jCloud*.23+jFibre*.027*jFine;
 jRelief=jFibre*.0025*jFine;jRoughness=.91;
 `;
 if(role==='stone')return common+`
 float jCloud=johtoNoise(jP*.34+johtoWorld.y*.13);
 float jLayer=.5+.5*sin(johtoWorld.y*4.3+johtoNoise(jP*.46)*2.1);
 diffuseColor.rgb*=.80+jCloud*.27+(jGrain-.5)*.05*jFine;
 diffuseColor.rgb*=1.0-.055*smoothstep(.57,.95,jLayer);
 jRelief=((jGrain-.5)*.020+(jLayer-.5)*.012)*jFine;jRoughness=.96;
 `;
 if(role==='roof')return common+`
 float jRoof=johtoNoise(jP*.72+johtoWorld.y*.31);
 diffuseColor.rgb*=.84+jRoof*.24+(jGrain-.5)*.025*jFine;
 jRelief=(jGrain-.5)*.008*jFine;jRoughness=.86;
 `;
 return common+`
 // Broad crown variation follows the natural Kanto foliage rather than a sheen.
 float jCrown=johtoNoise(jP*.31+johtoWorld.y*.24);
 float jTip=johtoNoise(jP*.75+johtoWorld.y*.17);
 diffuseColor.rgb*=.84+jCrown*.21+(jTip-.5)*.045;
 jRoughness=1.0;
 `;
}

export function createJohtoMaterial(THREE,{color,region='wakaba',role='plain',...parameters}={}){
 if(!JOHTO_SURFACE_ROLES.includes(role))throw new TypeError(`Unknown Johto surface: ${role}`);
 const road=role==='path'||role==='verge';
 const material=new THREE.MeshStandardMaterial({color,roughness:.9,...(road?{transparent:true,depthWrite:false,forceSinglePass:true}:{}),...parameters,...(role==='water'?{metalness:.03}:{})});
 material.userData.johtoSurface=Object.freeze({region,role});
 if(role==='plain')return material;
 const shore=['ground','verge','path','water','courtyard'].includes(role)?createShoreField(THREE,region):null;
 const trails=role==='courtyard'?surfaceTrailSegments(region):[];
 const dawnShore=region==='dawn'&&['ground','verge','path','water','courtyard'].includes(role);
 if(shore){let released=false;material.addEventListener('dispose',()=>{if(!released){released=true;shore.texture.dispose();}});}
 if(role==='water'){material.userData.johtoTime={value:0};material.userData.johtoWaterLight={value:1};}
 material.customProgramCacheKey=()=>`${VERSION}-${region}-${role}`;
 material.onBeforeCompile=shader=>{
  const varying='varying vec3 johtoWorld;\nvarying float johtoSlope;\n'+(road?'varying vec2 johtoRoadUV;\n':'');
  const world=`#include <begin_vertex>
 vec4 johtoPosition=vec4(transformed,1.0);
 #ifdef USE_INSTANCING
 johtoPosition=instanceMatrix*johtoPosition;
 #endif
 johtoWorld=(modelMatrix*johtoPosition).xyz;
 johtoSlope=1.0-abs(normal.y);
 ${road?'johtoRoadUV=uv;':''}`;
  shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',world);
  const shoreCode=shore?`uniform sampler2D johtoShore;uniform vec4 johtoShoreBounds;uniform vec2 johtoShoreSize;uniform float johtoShoreRange;
float johtoShoreDistance(vec2 p){vec2 uv=clamp((p-johtoShoreBounds.xy)/johtoShoreBounds.zw,0.0,1.0);uv=uv*(1.0-1.0/johtoShoreSize)+.5/johtoShoreSize;vec2 rg=texture2D(johtoShore,uv).rg;return ((rg.x*65280.0+rg.y*255.0)/65535.0*2.0-1.0)*johtoShoreRange;}
`:dawnShore?`uniform vec4 johtoDawnShore[10];
float johtoShoreDistance(vec2 p){
 float distanceToBank=1000.0;bool inside=false;
 for(int i=0;i<10;i++){
  vec2 a=johtoDawnShore[i].xy,b=johtoDawnShore[i].zw,d=b-a;
  float along=clamp(dot(p-a,d)/max(dot(d,d),.001),0.0,1.0);
  distanceToBank=min(distanceToBank,length(p-a-along*d));
  if((a.y>p.y)!=(b.y>p.y)){if(p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside;}
 }
 return inside?distanceToBank:-distanceToBank;
}
`:'float johtoShoreDistance(vec2 p){return 16.0;}\n';
  const trailCode=role==='courtyard'?`#define JOHTO_TRAIL_COUNT ${Math.max(1,trails.length)}\nuniform vec4 johtoTrails[JOHTO_TRAIL_COUNT];uniform float johtoTrailRadii[JOHTO_TRAIL_COUNT];\n`:'';
  shader.fragmentShader=declarations+shoreCode+trailCode+(road?'varying vec2 johtoRoadUV;\n':'')+(role==='water'?'uniform float johtoTime;\n':'')+shader.fragmentShader
   .replace('#include <color_fragment>','#include <color_fragment>\n'+surfaceColour(role,region)+habitatSurfaceGLSL(region,role))
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(jRoughness,.35,1.0);')
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=johtoReliefNormal(-vViewPosition,normal,jRelief);');
  if(role==='water'){
   shader.fragmentShader='uniform float johtoWaterLight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>','outgoingLight=diffuseColor.rgb*johtoWaterLight;\n#include <opaque_fragment>');
   shader.uniforms.johtoTime=material.userData.johtoTime;shader.uniforms.johtoWaterLight=material.userData.johtoWaterLight;
  }
  if(dawnShore)shader.uniforms.johtoDawnShore={value:DAWN_VISUAL_SHORE.map((a,i)=>new THREE.Vector4(...a,...DAWN_VISUAL_SHORE[(i+1)%DAWN_VISUAL_SHORE.length]))};
  if(role==='courtyard'){
   shader.uniforms.johtoTrails={value:trails.length?trails.map(s=>new THREE.Vector4(...s.line)):[new THREE.Vector4(10000,10000,10000,10000)]};
   shader.uniforms.johtoTrailRadii={value:trails.length?trails.map(s=>s.radius):[0]};
  }
  if(shore){shader.uniforms.johtoShore={value:shore.texture};shader.uniforms.johtoShoreBounds={value:shore.bounds};shader.uniforms.johtoShoreSize={value:shore.size};shader.uniforms.johtoShoreRange={value:shore.range};}
 };
 return material;
}
