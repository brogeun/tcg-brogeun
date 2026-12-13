// Wait for parallel shader compilation before the first full scene draw.
// Materials, renderer quality, textures and shadow settings stay unchanged.
export async function prepareStartupRender(renderer,scene,camera,{
 yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0)),
 isCurrent=()=>true,
 timeoutMs=8000,
 now=()=>globalThis.performance?.now?.()??Date.now(),
 setTimer=setTimeout,clearTimer=clearTimeout,
}={}){
 if(!renderer||!scene||!camera||typeof renderer.compile!=='function'||!isCurrent())return false;
 // Keep the established render path on browsers without a non-blocking query.
 if(!renderer.extensions?.has?.('KHR_parallel_shader_compile'))return false;
 const extension=renderer.extensions.get('KHR_parallel_shader_compile'),gl=renderer.getContext();
 if(!extension||!gl||gl.isContextLost?.())return false;
 await yieldTask();
 if(!isCurrent()||gl.isContextLost?.())return false;
 const started=now(),materials=renderer.compile(scene,camera),programs=new Set();
 for(const material of materials){
  const program=renderer.properties.get(material).currentProgram?.program;
  if(!program)return false;
  programs.add(program);
 }
 // Own the poll so context loss, superseded work, or a driver that never
 // completes cannot leave an uncancellable vendor timer running.
 return new Promise(resolve=>{
  let timer=null,finished=false;
  const target=renderer.domElement;
  const finish=result=>{if(finished)return;finished=true;if(timer!==null)clearTimer(timer);target?.removeEventListener?.('webglcontextlost',lost);resolve(result);};
  const lost=()=>finish(false);
  const check=()=>{
   timer=null;
   if(!isCurrent()||gl.isContextLost?.()){finish(false);return;}
   try{
    for(const program of programs){
     const ready=gl.getProgramParameter(program,extension.COMPLETION_STATUS_KHR);
     if(ready===true)programs.delete(program);
     else if(ready!==false){finish(false);return;}
    }
   }catch{finish(false);return;}
   if(!programs.size){finish(true);return;}
   if(now()-started>=Math.max(0,timeoutMs)){finish(false);return;}
   timer=setTimer(check,10);
  };
  target?.addEventListener?.('webglcontextlost',lost);
  check();
 });
}
