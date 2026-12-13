// Only the three external images shared by the authored tree GLBs belong here.
// glTF retains ownership of its own Texture, sampler, UV and colour-space state.
export const SHARED_TREE_IMAGES=/(?:^|\/)(?:Bark_NormalTree(?:_Normal)?|Leaf_Pine_C)\.png(?:[?#].*)?$/i;

export function supportsWorldImageBitmap(scope=globalThis){
 const ua=scope.navigator?.userAgent||'',safari=/^((?!chrome|android).)*safari/i.test(ua),firefox=ua.includes('Firefox');
 const safariVersion=parseInt(ua.match(/Version\/(\d+)/)?.[1]||'-1',10),firefoxVersion=parseInt(ua.match(/Firefox\/([0-9]+)/)?.[1]||'-1',10);
 return typeof scope.createImageBitmap==='function'&&!(safari&&safariVersion<17)&&!(firefox&&firefoxVersion<98);
}
const disposedError=()=>Object.assign(new Error('World image cache is disposed'),{name:'AbortError'});
const sortedHeaders=value=>{
 const entries=typeof Headers==='function'?[...new Headers(value||{}).entries()]:typeof value?.entries==='function'?[...value.entries()]:Object.entries(value||{});
 return Object.fromEntries(entries.map(([key,v])=>[key.toLowerCase(),String(v)]).sort(([a],[b])=>a.localeCompare(b)));
};

export function createWorldImageCache(THREE,{
 manager=new THREE.LoadingManager(),maxEntries=8,
 useImageBitmap=supportsWorldImageBitmap(),fetchImpl=globalThis.fetch?.bind(globalThis),
 createImageBitmapImpl=globalThis.createImageBitmap?.bind(globalThis),
 imageLoaderFactory=()=>new THREE.ImageLoader(new THREE.LoadingManager()),
 getLoadOptions=()=>({}),
}={}){
 const entries=new Map(),closedImages=new WeakSet(),abort=new AbortController();
 const limit=Math.max(1,Math.min(8,Math.floor(maxEntries)||8));
 const counters={requests:0,hits:0,bypasses:0};let disposed=false;
 const close=image=>{if(image&&typeof image.close==='function'&&!closedImages.has(image)){closedImages.add(image);image.close();}};
 class SharedTreeLoader extends THREE.Loader{
  constructor(){super(manager);this.isImageBitmapLoader=useImageBitmap;this.options={premultiplyAlpha:'none'};}
  setOptions(options){this.options={...options};return this;}
  load(input,onLoad,onProgress,onError){
   const raw=(this.path||'')+(input||''),url=this.manager.resolveURL(raw),overrides=getLoadOptions()||{};
   const crossOrigin=overrides.crossOrigin??this.crossOrigin;
   // Copy before starting asynchronous work, including the browser decode options.
   const headers=sortedHeaders(overrides.requestHeader??this.requestHeader);
   const options={...this.options,...overrides.options,colorSpaceConversion:'none'};
   const credentials=crossOrigin==='anonymous'?'same-origin':'include';
   const managerSignal=this.manager.abortController?.signal;
   const key=JSON.stringify([url,credentials,headers,Object.entries(options).sort(([a],[b])=>a.localeCompare(b)),useImageBitmap]);
   let entry=entries.get(key);
   if(disposed){
    this.manager.itemStart(url);Promise.resolve().then(()=>{throw disposedError();})
     .catch(error=>{try{onError?.(error);}finally{this.manager.itemError(url);}})
     .finally(()=>this.manager.itemEnd(url)).catch(()=>{});return;
   }
   if(!entry&&(!SHARED_TREE_IMAGES.test(url)||entries.size>=limit)){
    // Do not retain an unbounded secondary list of images. Other assets continue
    // through the vendor loader with the same URL/options and their normal owner.
    counters.bypasses++;
    const resolvedManager={resolveURL:value=>value,itemStart:this.manager.itemStart.bind(this.manager),itemEnd:this.manager.itemEnd.bind(this.manager),itemError:this.manager.itemError.bind(this.manager),abortController:this.manager.abortController};
    const fallback=useImageBitmap?new THREE.ImageBitmapLoader(resolvedManager):new THREE.TextureLoader(resolvedManager);
    fallback.setCrossOrigin(crossOrigin);fallback.setRequestHeader({...headers});
    if(useImageBitmap)fallback.setOptions({...options});
    return fallback.load(url,onLoad,onProgress,onError);
   }
   if(entry)counters.hits++;
   else{
    counters.requests++;entry={image:null,promise:null};entries.set(key,entry);
    entry.promise=Promise.resolve().then(async()=>{
     if(disposed)throw disposedError();
     let image;
     if(useImageBitmap){
      const signals=[abort.signal,managerSignal].filter(Boolean);
      const signal=typeof AbortSignal.any==='function'?AbortSignal.any(signals):abort.signal;
      const response=await fetchImpl(url,{credentials,headers:{...headers},signal});
      const blob=await response.blob();
      image=await createImageBitmapImpl(blob,{...options});
     }else{
      image=await new Promise((resolve,reject)=>{imageLoaderFactory().setCrossOrigin(crossOrigin).load(url,resolve,undefined,reject);});
     }
     if(disposed){close(image);throw disposedError();}
     entry.image=image;return image;
    }).catch(error=>{if(entries.get(key)===entry)entries.delete(key);throw error;});
   }
   this.manager.itemStart(url);
   const texture=useImageBitmap?null:new THREE.Texture();
   entry.promise.then(image=>{
    if(disposed)throw disposedError();
    if(texture){texture.image=image;texture.needsUpdate=true;onLoad?.(texture);}else onLoad?.(image);
   }).catch(error=>{try{onError?.(error);}finally{this.manager.itemError(url);}})
    .finally(()=>this.manager.itemEnd(url)).catch(()=>{});
   return texture||undefined;
  }
 }
 const loader=new SharedTreeLoader();manager.addHandler(SHARED_TREE_IMAGES,loader);
 return{
  loader,manager,
  stats:()=>({...counters,entries:entries.size,maxEntries:limit,disposed}),
  ownsImage:image=>[...entries.values()].some(entry=>entry.image===image),
  dispose(){if(disposed)return;disposed=true;abort.abort();for(const entry of entries.values())close(entry.image);entries.clear();},
 };
}

// A page placed in the back-forward cache is still a live World. Its images
// must survive both that event and normal region/context rebuilds.
export function bindWorldImageCacheLifetime(cache,target=globalThis.window){
 const release=()=>{target?.removeEventListener?.('pagehide',pagehide);cache.dispose();};
 const pagehide=event=>{if(!event.persisted)release();};
 target?.addEventListener?.('pagehide',pagehide);
 return release;
}
