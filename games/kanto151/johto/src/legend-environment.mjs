// One batched prop layer and one small animated layer shared by the battlefield and atlas.
// Keep tall props beyond the fighting area and leave the approach and the boss silhouette clear.
export function createLegendEnvironment(T,id,realm=null){
  const root=new T.Group();root.name='legend-environment-'+id;
  const fixed=[],moving=[],cube=new T.BoxGeometry(),transform=new T.Object3D();
  let seed=id*4553;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function block(x,y,z,w,h,d,color){fixed.push({x,y,z,w,h,d,color});}
  function particle(x,y,z,w,h,d,color,phase=random()){moving.push({x,y,z,w,h,d,color,phase});}
  function cluster(x,z,n,dark,cap){
    for(let j=0;j<n;j++){const xx=x+(random()-.5)*3.1,zz=z+(random()-.5)*2.2;
      const h=.4+random()*1.7,w=.7+random()*1.05;
      block(xx,h/2,zz,w,h,w*.78,dark);block(xx,h+.055,zz,w+.025,.11,w*.80,cap);}
  }
  function trail(x,z,dx,dz,n,color){
    for(let i=0;i<n;i++)block(x+i*dx,.036,z+i*dz,.27,.039,.42,color);
  }
  // Realm battles need the full dodge ellipse. The standalone atlas uses
  // tighter framing, so its props stay near the model.
  const anchors=(atlas,rim)=>{
    if(!realm)return atlas;
    // Continue the ledge under the rocks at the edge of the court.
    for(const [x,z]of rim)block(x,-1.27,z,4.7,2.5,3.7,realm.ground);
    return rim;
  };
  if(id===243){
    for(const [x,z] of anchors([[-11,-9],[10,-13],[-14,0]],[[-13,-11],[10,-13],[-16,-2]])){
      cluster(x,z,6,0x414757,0x888b85);
      for(let j=0;j<4;j++){
        const xx=x+j*.49,zz=z+j*.28,h=2.25+random()*3.6;
        block(xx,h/2,zz,.55,h,.68,0x596170);block(xx,h+.07,zz,.57,.14,.69,0x9ca2a0);
        for(let k=0;k<5;k++)block(xx+.21*Math.sin(k*1.6),h*(.25+.12*k),zz+.35,.18,.13*h,.03,0xb7a06a);
      }
    }
    for(let j=0;j<3;j++)for(let i=0;i<7;i++){const x=(realm?-13:-9)+j*.45+i*.45,z=(realm?-8:-6)+j*.3+i*.28;block(x,.02,z,.36,.035,.21,0x584f41);if(i%2===0)particle(x,.07,z,.17,.045,.11,0xf5cc72,i/8+j*.03);}
  }else if(id===244){
    for(const [x,z] of anchors([[-10,-9],[10,-7],[-8,3]],[[-12,-10],[13,-9],[-16,3]])){
      const s=.8+random()*.25;
      for(let k=0;k<4;k++)for(const sign of [-1,1]){
        block(x+sign*(1.05-k*.16)*s,(.19+k*.36)*s,z,(1.38-k*.18)*s,.39*s,(2.7-k*.42)*s,k%2?0x514248:0x614e4c);
        block(x,(.19+k*.36)*s,z+sign*(.92-k*.16)*s,1.16*s,.39*s,.48*s,0x4b4147);}
      block(x,.99*s,z,.85*s,.13,.88*s,0xf28c39);
      for(let j=0;j<9;j++)particle(x+(random()-.5)*.8,1.11*s,z+(random()-.5)*.8,.10,.15,.10, j%3?0xf0aa54:0xe57738,j/9);
    }
    trail(realm?-15:-6,3,.47,-.18,7,0x795647);
  }else if(id===245){
    for(const [x,z] of anchors([[-10,-10],[11,-11],[-12,2]],[[-12,-10],[10,-11],[-16,-3]])){
      cluster(x,z,5,0x788d82,0xa2b898);
      for(let j=0;j<12;j++){const xx=x+random()*2.3,zz=z+random()*1.8,h=.38+random()*.85;block(xx,h*.48,zz,.09,h,.09,0x6e995f);if(j%3===0)block(xx,h,zz,.13,.26,.14,0x9a7c52);}
    }
    for(const [x,z] of (realm?[[-10,-7],[12,6],[-12,7]]:[[-6,-4],[7,3],[-8,6]])){
      for(let j=0;j<13;j++){const a=j/13*Math.PI*2;
        particle(x+1.48*Math.cos(a),.056,z+.58*Math.sin(a),.35,.028,.14,0xb4e5d4,j/13);}
    }
  }else if(id===249){
    for(const [x,z] of anchors([[-10,-11],[10,-12],[-13,2],[12,0]],[[-12,-11],[11,-12],[-17,-2],[17,-2]])){
      cluster(x,z,5,0x374d61,0x56717b);
      for(let j=0;j<6;j++){const xx=x+(random()-.5)*2.4,zz=z+(random()-.5)*1.4,h=1+random()*2.8;
        block(xx,h*.47,zz,.48,h*.94,.49,0x3e8396);block(xx,h*.78,zz+.23,.19,h*.41,.055,0x82b7c5);
        block(xx,h,zz,.32,.24,.34,0x99d8d8);particle(xx,h+.28,zz,.10,.13,.10,0x83cecf,j/6);}
    }
    for(let j=0;j<29;j++){const a=j*.31,r=realm?13+j*.058:4.2+j*.08;particle(Math.cos(a)*r,.062,Math.sin(a)*r,.32,.031,.15,0x6ba9af,j/29);}
  }else if(id===250){
    for(const [x,z] of anchors([[-9,-11],[9,-11]],[[-11,-11],[11,-11]])){
      block(x,.23,z,1.19,.46,1.16,0x7e8072);block(x,2.75,z,.34,5.15,.39,0x94452f);
      block(x,5.4,z,1.66,.25,.58,0x674c3e);block(x,5.64,z,1.95,.21,.71,0x515955);
      block(x+.46,4.91,z,.085,.72,.085,0xb39865);
      block(x+.46,4.46,z,.32,.42,.31,0xd5ac58);block(x+.46,4.23,z,.42,.15,.41,0xeac677);
      block(x+.46,4.03,z,.065,.25,.065,0x665646);particle(x+.46,3.62,z,.19,.65,.045,0xca6541);
    }
    for(let j=0;j<11;j++){const x=(random()-.5)*18,z=-10+random()*9;particle(x,2.5+random()*3.2,z,.24,.055,.14,j%2?0xe8bf69:0xca8557);}
  }else{
    for(const [x,z] of anchors([[-10,-10],[10,-12]],[[-12,-11],[11,-12]])){
      const bark=0x654f39;block(x,1.45,z,1.65,2.9,1.75,bark);block(x,2.96,z,1.7,.13,1.8,0x937952);
      block(x,3.04,z,1.19,.07,1.27,0x6f593c);block(x,3.09,z,.77,.04,.83,0xba9b68);
      for(let j=0;j<5;j++){const a=j*1.26;for(let k=1;k<5;k++)block(x+Math.cos(a)*k*.51,.47-k*.061,z+Math.sin(a)*k*.51,.86-k*.09,.74-k*.11,.85-k*.07,bark);}
      for(let j=0;j<12;j++){const xx=x+(random()-.5)*3.8,zz=z+(random()-.5)*3.1;block(xx,.22,zz,.09,.42,.1,0x649058);block(xx+.10,.29,zz,.29,.13,.14,0x88a55f);}
      for(let j=0;j<11;j++)particle(x+(random()-.5)*4.6,.5+random()*2.9,z+(random()-.5)*2.7,.105,.105,.105,0xe4da87,j/11);
    }
  }
  if(realm){
    // Inlaid stones, using the existing landmark batch. Point each along a
    // tangent of the actual platform, leaving the access bridge unmarked.
    const rim=realm.floors[realm.floors.length-1];
    const [bx,bz]=realm.boss;
    for(let i=0;i<48;i++){
      const angle=i*Math.PI/24,s=Math.sin(angle),c=Math.cos(angle);
      const x=rim.x+(rim.rx-1.35)*c,z=rim.z+(rim.rz-1.35)*s;
      if(realm.paths.some(({a,b,width})=>{
        const dx=b[0]-a[0],dz=b[1]-a[1];
        const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
        return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)<width/2+.65;
      }))continue;
      const tile=(u,v,w,d,turn=0,color=realm.accent,y=.017)=>fixed.push({
        x:x-bx+c*v-s*u,y,z:z-bz+s*v+c*u,w,h:.022,d,color,rotation:-angle+turn
      });
      if(i%4!==0){tile(0,0,.11,1.45,0,realm.ground);continue;}
      switch(realm.theme){
        case 'thunder': tile(-.24,-.13,.18,.71,-.65);tile(.24,.13,.18,.71,-.65);tile(0,0,.54,.12);break;
        case 'ember': for(const side of [-1,1])tile(side*.32,0,.21,.94,side*.69);break;
        case 'spring': tile(-.24,-.21,.1,1.24);tile(.24,.13,.1,1.24);break;
        case 'abyss': tile(0,0,.82,.82,Math.PI/4);tile(0,0,.48,.48,Math.PI/4,realm.ground,.029);break;
        case 'rainbow': for(let n=-2;n<=2;n++)tile(n*.32,0,.86-.13*Math.abs(n),.12,-n*.25);break;
        case 'time': tile(0,0,1.14,.09);for(const side of [-1,1])tile(side*.24,0,.63,.24,-side*.6);break;
      }
    }
  }
  const lit=new T.MeshLambertMaterial(),spark=new T.MeshBasicMaterial();
  function batch(rows,mat,name){const mesh=new T.InstancedMesh(cube,mat,rows.length);mesh.name=name;
    rows.forEach((v,i)=>{transform.position.set(v.x,v.y,v.z);transform.rotation.y=v.rotation||0;transform.scale.set(v.w,v.h,v.d);transform.updateMatrix();mesh.setMatrixAt(i,transform.matrix);mesh.setColorAt(i,new T.Color(v.color));});root.add(mesh);return mesh;}
  const props=batch(fixed,lit,'landmarks'),fx=batch(moving,spark,'ambient-motion');fx.instanceMatrix.setUsage(T.DynamicDrawUsage);fx.frustumCulled=false;
  transform.rotation.set(0,0,0);
  function tick(t){for(const [i,v] of moving.entries()){
    const cycle=(t*(id===244?.44:.23)+v.phase)%1,a=cycle*Math.PI*2;
    let x=v.x,y=v.y,z=v.z,size=1,angle=0;
    if(id===243)size=.35+.65*Math.pow(.5+.5*Math.cos(a),5);
    if(id===244){y+=cycle*1.6;x+=cycle*.35;size=.8*(1-cycle)+.08;}
    if(id===245){z+=Math.sin(a)*.18;size=.65+.33*Math.sin(a);}
    if(id===249){if(v.h>.1){y+=cycle*.74;size=1-cycle*.65;}else{x+=.19*Math.cos(a);z+=.13*Math.sin(a);}}
    if(id===250){if(v.h>.5){angle=.21*Math.sin(a);x+=.065*Math.sin(a);}else{x+=cycle*1.4;y-=cycle*.95;angle=.7*Math.sin(a);size=Math.sin(Math.PI*cycle);}}
    if(id===251){y+=.26*Math.sin(a);x+=.19*Math.cos(a);size=.64+.35*Math.sin(a);}
    transform.position.set(x,y,z);transform.rotation.z=angle;transform.scale.set(v.w*size,v.h*size,v.d*size);transform.updateMatrix();fx.setMatrixAt(i,transform.matrix);
  }fx.instanceMatrix.needsUpdate=true;}
  return {root,count:fixed.length+moving.length,tick,dispose(){root.removeFromParent();props.dispose();fx.dispose();cube.dispose();lit.dispose();spark.dispose();}};
}

