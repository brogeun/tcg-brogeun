// Only the silhouettes at the two recorded Future Sight positions are drawn.
// Each is a frozen copy of that moment's partner, including its animated bones.
const verseColours=[
  [0x4d456b,0xd9beed],
  [0x354e56,0xb4f4cc]
];

function takeImprint(T,arena,partner,index){
  if(!partner?.visible)return null;
  partner.updateWorldMatrix(true,true);
  arena.updateWorldMatrix(true,false);
  const inverse=new T.Matrix4().copy(arena.matrixWorld).invert();
  const origin=new T.Vector3().setFromMatrixPosition(partner.matrixWorld).applyMatrix4(inverse);
  const transform=new T.Matrix4(),normalMatrix=new T.Matrix3();
  const vertex=new T.Vector3(),normal=new T.Vector3();
  const positions=[],normals=[],uvs=[],indices=[];
  let sourceMap=null;
  partner.traverseVisible(node=>{
    const mesh=node.geometry,mat=node.material;
    if(!node.isMesh || !mat?.map || mat.visible===false || mat.polygonOffset)return;
    if(sourceMap && sourceMap!==mat.map)return;
    const pos=mesh.attributes.position,n=mesh.attributes.normal,uv=mesh.attributes.uv;
    if(!pos||!n||!uv)return;
    sourceMap=mat.map;
    transform.multiplyMatrices(inverse,node.matrixWorld);
    normalMatrix.getNormalMatrix(transform);
    const base=positions.length/3;
    for(let i=0;i<pos.count;i++){
      vertex.fromBufferAttribute(pos,i).applyMatrix4(transform).sub(origin);
      normal.fromBufferAttribute(n,i).applyNormalMatrix(normalMatrix);
      positions.push(vertex.x,vertex.y,vertex.z);
      normals.push(normal.x,normal.y,normal.z);
      uvs.push(uv.getX(i),uv.getY(i));
    }
    const count=mesh.index?.count??pos.count;
    for(let i=0;i<count;i++)indices.push(base+(mesh.index?mesh.index.getX(i):i));
  });
  if(!positions.length)return null;
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeBoundingBox();
  const size=geometry.boundingBox.getSize(vertex);
  const scale=Math.min(1.38,2.45/Math.max(size.x,size.y,size.z,.01));
  geometry.translate(0,-geometry.boundingBox.min.y,0);
  geometry.scale(scale,scale,scale);

  // The cached species/texture may be released if the player switches before
  // the second recording. Own the sampler but share its immutable pixel source.
  const map=sourceMap.clone();
  map.needsUpdate=true;
  const [shade,highlight]=verseColours[index];
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{map:{value:map},shade:{value:new T.Color(shade)},highlight:{value:new T.Color(highlight)},alpha:{value:.45}},
    vertexShader:`
      varying vec2 inkUv;
      varying vec3 eyeNormal;
      varying vec3 eyeRay;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.0);
        inkUv=uv;
        eyeNormal=normalMatrix*normal;
        eyeRay=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D map;
      uniform vec3 shade,highlight;
      uniform float alpha;
      varying vec2 inkUv;
      varying vec3 eyeNormal,eyeRay;
      void main(){
        vec4 texel=texture2D(map,inkUv);
        if(texel.a<.25)discard;
        vec3 n=normalize(eyeNormal);
        float facing=abs(dot(n,normalize(eyeRay)));
        float lit=.5+.5*dot(n,normalize(vec3(-.5,.75,.65)));
        float pigment=dot(texel.rgb,vec3(.30,.59,.11));
        float tone=.20+.32*step(.49,lit)+.28*pigment+.20*(1.0-smoothstep(.03,.43,facing));
        gl_FragColor=vec4(mix(shade,highlight,tone),alpha*texel.a);
        #include <colorspace_fragment>
      }`
  });
  const echo=new T.Mesh(geometry,material);
  echo.name='future-sight-imprint-'+(index+1);
  echo.renderOrder=3; // The numbered marker and clock face remain in front.
  arena.add(echo);
  return {echo,dispose(){echo.removeFromParent();geometry.dispose();material.dispose();map.dispose();}};
}

export function createTimeImprints(T,arena,ground,getPartner){
  const stills=[null,null];
  let prophecy=null,previousBeat=null;
  function clear(){
    for(let i=0;i<stills.length;i++){
      stills[i]?.dispose();
      stills[i]=null;
    }
    prophecy=null;previousBeat=null;
  }
  return {
    update(g){
      const p=g?.kind==='time'&&g.stage===2?g.chrono:null;
      if(!p||!p.marks||p.beat==='restore'||p.beat==='finished'||p.bursts>=2){
        if(prophecy)clear();
        return;
      }
      if(prophecy!==p){
        clear();
        prophecy=p;
        if(p.beat==='forecast')stills[0]=takeImprint(T,arena,getPartner(),0);
      }
      // During the forecast the second mark still follows the living partner.
      // Freeze it only on commitment, before either attack order branches.
      if(previousBeat==='forecast' && p.beat!=='forecast')
        stills[1]=takeImprint(T,arena,getPartner(),1);
      previousBeat=p.beat;
      const a=p.marks[0],b=p.marks[1];
      const stacked=Math.max(0,1-Math.hypot(a.x-b.x,a.z-b.z)/1.6);
      const next=p.beat==='reverse'?1-p.bursts:-1;
      for(let i=0;i<2;i++){
        const echo=stills[i]?.echo;
        if(!echo)continue;
        const gone=p.bursts>1-i;
        const mark=p.marks[i];
        echo.visible=!gone;
        // In a stationary cast the two stills share the same hit circle and
        // remain inside it. Offset their shoulders like the split numeral tabs.
        const hasPair=stills[0]&&stills[1];
        const offset=hasPair?(i===0?-1:1)*(.49+1.05*stacked):0;
        echo.position.set(mark.x+offset,ground+.32+(hasPair?.39*stacked:0),mark.z);
        echo.material.uniforms.alpha.value=i===next?.76:next<0?.48:.33;
      }
    },
    dispose:clear
  };
}
