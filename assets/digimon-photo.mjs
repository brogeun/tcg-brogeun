// Local OCR for the small, high-contrast collector number. The dash anchors
// the baseline. Only real catalogue numbers enter the visual comparison.
const glyphs={
  0:'0e11111111110e',1:'040c1404040404',2:'0e11010204081f',3:'1e01010e01011e',
  4:'02060a121f0202',5:'1f10101e01011e',6:'0e10101e11110e',7:'1f010204040808',
  8:'0e11110e11110e',9:'0e11110f01010e',A:'040a0a111f1111',B:'1e11111e11111e',
  D:'1e11111111111e',E:'1f10101e10101f',L:'1010101010101f',M:'111b1515111111',
  P:'1e11111e101010',R:'1e11111e141211',S:'0f10100e01011e',T:'1f040404040404',X:'11110a040a1111'
};
const templates=Object.entries(glyphs).map(([c,v])=>[c,Array.from({length:35},(_,i)=>
  (parseInt(v.slice(2*Math.floor(i/5),2*Math.floor(i/5)+2),16)>>(4-i%5))&1)]);
function glyphCosts(b,mask,w){
  const cells=[];
  for(let y=0;y<7;y++)for(let x=0;x<5;x++){
    let n=0;
    for(let i=0;i<3;i++)for(let j=0;j<3;j++)
      n+=mask[(b.y+Math.floor((y+(j+.5)/3)*b.h/7))*w+b.x+Math.floor((x+(i+.5)/3)*b.w/5)];
    cells.push(n/9);
  }
  const cost=Object.fromEntries(templates.map(([c,t])=>[c,t.reduce((s,v,i)=>s+Math.abs(v-cells[i]),0)/35]));
  // A narrow 1 loses its stem proportions when resampled to a square grid.
  if(b.w/b.h<.50)cost['1']-=.115;
  if(b.w/b.h>.53)cost['1']+=.06;
  // 5 has an open upper-right corner and an open lower-left corner.
  cost['5']=Math.min(cost['S'],cost['5']);
  cost['9']+=.045*(1-cells[9]);
  cost['6']+=.04*(1-cells[25]);
  return cost;
}
function components(mask,w,h){
  const seen=new Uint8Array(w*h),queue=new Int32Array(w*h),boxes=[];
  for(let i=0;i<mask.length;i++){
    if(!mask[i]||seen[i])continue;
    let left=w,top=h,right=0,bottom=0,end=1;
    queue[0]=i;seen[i]=1;
    for(let j=0;j<end;j++){
      const p=queue[j],x=p%w,y=(p/w)|0;
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
      for(const k of [p-1,p+1,p-w,p+w])if(mask[k]&&!seen[k]){seen[k]=1;queue[end++]=k;}
    }
    const width=right-left+1,height=bottom-top+1;
    if(width>=3&&width<28&&height>=2&&height<30&&end>=6)
      boxes.push({x:left,y:top,w:width,h:height,cx:left+width/2,cy:top+height/2});
  }
  return boxes.sort((a,b)=>a.x-b.x);
}
function readNumbers(crop,known,scores){
  const {width:w,height:h,data}=crop,gray=new Uint8Array(w*h);
  for(let i=0;i<gray.length;i++)gray[i]=(data[i*4]+2*data[i*4+1]+data[i*4+2])/4;
  for(const threshold of [95,120,145,170,195,215,235,75]){
    const mask=gray.map(v=>Number(v>threshold)),boxes=components(mask,w,h);
    for(const dash of boxes){
      if(dash.h>7||dash.w<4||dash.w>14||dash.w<1.25*dash.h)continue;
      const letters=boxes.filter(b=>b.h>=10&&b.h<=25&&b.w/b.h<.99&&Math.abs(b.cy-dash.cy)<b.h*.31);
      const left=letters.filter(b=>b.cx<dash.x),right=letters.filter(b=>b.cx>dash.x+dash.w);
      for(const lens of [[4,3],[3,3],[2,3],[1,3],[4,2],[3,2]]){
        const [l,r]=lens;if(l>left.length||r>right.length)continue;
        const line=[...left.slice(-l),dash,...right.slice(0,r)],chars=line.filter(b=>b!==dash);
        const height=chars.reduce((s,b)=>s+b.h,0)/chars.length;
        if(chars.some(b=>Math.abs(b.h-height)>height*.26)||line.some((b,i)=>i&&(b.x-line[i-1].x-line[i-1].w>height*.4||b.x<line[i-1].x+line[i-1].w-1)))continue;
        const costs=chars.map(b=>b.costs??=glyphCosts(b,mask,w));
        const penalty=(left.length>l&&left.at(-l).x-left.at(-l-1).x<height*.89?.065:0)
          +(right.length>r&&right[r].x-right[r-1].x<height*.86?.065:0);
        for(const [number,key] of known.get(l+':'+r)||[]){
          let score=penalty;
          for(let i=0;i<key.length;i++)score+=(costs[i][key[i]]??1)/key.length;
          if(score<.38&&score<(scores.get(number)??1))scores.set(number,score);
        }
      }
    }
  }
}
export function analyze(image,geo,numbers){
  const shapes=geo.detectOuter(image),segments=[shapes,...(shapes?.alternatives||[])].filter(Boolean);
  const w=image.width-1,h=image.height-1;
  if(Math.abs(w/h-.715)<.09)segments.push({quad:[{x:0,y:0},{x:w,y:0},{x:w,y:h},{x:0,y:h}]});
  const known=new Map(),scores=new Map(),views=[];
  for(const number of new Set(numbers)){
    const [prefix,suffix]=number.split('-');if(!suffix)continue;
    const id=prefix.length+':'+suffix.length;
    if(!known.has(id))known.set(id,[]);
    known.get(id).push([number,prefix+suffix]);
  }
  for(const {quad} of segments){
    if(!geo.validQuad(quad,image.width,image.height))continue;
    const H=geo.homography(quad);
    const sub=[[.60,.74],[.997,.74],[.997,.98],[.60,.98]].map(([u,v])=>geo.project(H,u,v));
    if(geo.validQuad(sub,image.width,image.height))readNumbers(geo.warp(image,sub,322,272),known,scores);
    views.push(signature(geo.warp(image,quad,96,132)));
  }
  return {views,numbers:[...scores].sort((a,b)=>a[1]-b[1]).slice(0,6)};
}

// Compare central artwork under different lighting. Ignore rules, panel text,
// border, and foil hotspots by clipping normalized channels.
export function signature({data,width,height}){
  const cells=[];
  for(let j=0;j<9;j++)for(let i=0;i<10;i++){
    const channels=[0,0,0];
    for(let dy=0;dy<5;dy++)for(let dx=0;dx<5;dx++){
      const x=Math.floor(width*(.10+.08*(i+(dx+.5)/5)));
      const y=Math.floor(height*(.11+.066*(j+(dy+.5)/5)));
      const k=4*(width*y+x),r=data[k],g=data[k+1],b=data[k+2];
      channels[0]+=r+2*g+b;channels[1]+=r-g;channels[2]+=b-g;
    }
    cells.push(channels);
  }
  return [0,1,2].flatMap(c=>{
    const mean=cells.reduce((s,p)=>s+p[c],0)/cells.length;
    const sd=Math.max(c?160:880,Math.sqrt(cells.reduce((s,p)=>s+(p[c]-mean)**2,0)/cells.length));
    return cells.map(p=>Math.max(-2,Math.min(2,(p[c]-mean)/sd)));
  });
}
export function distance(views,ref){
  return Math.min(...views.map(v=>v.reduce((s,n,i)=>s+Math.min(2,Math.abs(n-ref[i])),0)/v.length));
}

export async function pixels(file,limit=1600){
  const image=await createImageBitmap(file);
  try{
    const scale=Math.min(1,limit/Math.max(image.width,image.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale);
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    return ctx.getImageData(0,0,canvas.width,canvas.height);
  }finally{image.close();}
}
export async function rank(views,candidates,current,load=async card=>{
  const res=await fetch('/api/img?u='+encodeURIComponent(card.image),{signal:AbortSignal.timeout(10000)});
  if(!res.ok)throw Error('Image unavailable');
  return pixels(await res.blob(),500);
}){
  const rows=[],scores=new Map();
  let next=0;
  async function worker(){
    while(current()&&next<candidates.length){
      const card=candidates[next++];
      if(!scores.has(card.image))scores.set(card.image,Promise.resolve().then(()=>load(card))
        .then(img=>distance(views,signature(img))).catch(()=>Infinity));
      rows.push({card,score:await scores.get(card.image)});
    }
  }
  await Promise.all(Array.from({length:3},worker));
  return rows.sort((a,b)=>a.score-b.score||a.card.id.localeCompare(b.card.id));
}
