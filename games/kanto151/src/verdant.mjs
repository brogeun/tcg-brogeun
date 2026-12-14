import {version,preview} from './verdant-mips.mjs';

const root=new URL('../assets/environment/',import.meta.url).href;
const keyFor=url=>url.startsWith(root)?url.slice(root.length):'';
const asBytes=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0));

async function download(url,ms,expected){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),ms);
  try{
    const response=await fetch(url,{signal:controller.signal});
    if(!response.ok)throw Error('HTTP '+response.status);
    const bytes=await response.arrayBuffer();
    if(expected && globalThis.crypto?.subtle){
      const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
      if(!digest.every((b,i)=>b===parseInt(expected.slice(i*2,i*2+2),16)))throw Error('Field asset version mismatch');
    }
    return bytes;
  }finally{clearTimeout(timer);}
}

async function meshPack(){
  if(typeof DecompressionStream==='undefined')return null;
  const packed=await download(root+'verdant-meshes.bin?v='+version.meshes.slice(0,16),15000,version.meshes);
  const stream=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
  const meshes=await new Response(stream).json();
  if(version.models.some(name=>!meshes[name]?.startsWith('Z2xURg')))throw Error('Invalid field mesh');
  return meshes;
}

async function materialPack(){
  const bytes=await download(root+'verdant-textures.json?v='+version.textures.slice(0,16),15000,version.textures);
  const textures=JSON.parse(new TextDecoder().decode(bytes));
  if(Object.keys(preview).some(name=>!/^data:image\/(webp|png);base64,/.test(textures[name])))throw Error('Invalid field material');
  return textures;
}

function decode(uri){
  const image=new Image();
  image.src=uri;
  return image.decode().then(()=>image);
}

// Reuse decoded images, but let glTF own the sampler, UVs and color space.
// A slow material transfer never gates collision, placement or player input.
export function fieldImages(THREE,detail,{read=decode,grace=180}={}){
  const images=new Map();
  function pair(key){
    if(!images.has(key)){
      const full=detail.then(data=>data && read(data[key])).catch(()=>null);
      const first=new Promise((resolve,reject)=>{
        let requested=false;
        function low(){
          if(requested)return;
          requested=true;
          read(preview[key]).then(resolve,reject);
        }
        const timer=setTimeout(low,grace);
        full.then(image=>{
          clearTimeout(timer);
          if(image)resolve(image);
          else low();
        });
      });
      images.set(key,{first,full});
    }
    return images.get(key);
  }
  return {
    load(url,onLoad,onProgress,onError){
      const key=keyFor(url);
      const {first,full}=pair(key);
      const texture=new THREE.Texture();
      first.then(image=>{
        texture.image=image;
        texture.needsUpdate=true;
        onLoad(texture);
        full.then(next=>{
          if(next && next!==image){
            // A different mip size needs fresh WebGL texture storage.
            texture.dispose();
            texture.image=next;
            texture.needsUpdate=true;
          }
        });
      },onError);
      return texture;
    }
  };
}

// A separate manager keeps these bindings out of Johto and other worlds.
// Begin only when a template is requested, never on the title or starter menu.
export function installFieldLoader(world,THREE,GLTFLoader){
  const standard=world.loader;
  let packed, parser;
  const models=new Set(version.models);
  function start(){
    const manager=new THREE.LoadingManager();
    packed=meshPack().catch(()=>null);
    manager.addHandler(/\.png$/i,fieldImages(THREE,materialPack().catch(()=>null)));
    parser=new GLTFLoader(manager);
  }
  world.loader={
    crossOrigin:standard.crossOrigin,requestHeader:standard.requestHeader,
    async loadAsync(url,progress){
      const key=keyFor(url);
      if(!models.has(key)||(!packed && world.region!=='verdant'))return standard.loadAsync(url,progress);
      if(!packed)start();
      const meshes=await packed;
      // Older WebViews and interrupted transfers can use the original GLBs.
      // Never substitute missing geometry or leave a pending retry forever.
      let bytes;
      if(meshes)bytes=asBytes(meshes[key]).buffer;
      else{
        try{bytes=await download(url,10000);}
        catch{throw Error('숲 지형을 받지 못했어요. 연결을 확인하고 다시 시도해 주세요.');}
      }
      return parser.parseAsync(bytes,new URL('.',url).href);
    }
  };
}
