/* One session per instrument; ignore callbacks from a superseded socket. */
const $=id=>document.getElementById(id);
let ws,model,renderer,dependencies,raf=0,dirty=new Set(),rebuild=false,frames=0,bytes=0,start=0,last=0,active=false,generation=0;
function stop(message='Disconnected'){
  generation++;active=false;
  if(dependencies){dependencies.close();dependencies=null;}
  if(ws){const old=ws;ws=null;old.onopen=old.onmessage=old.onerror=old.onclose=null;old.close();}
  if(raf)cancelAnimationFrame(raf);raf=0;dirty.clear();rebuild=false;
  $('pfd').replaceChildren();$('pfd').style.visibility='hidden';$('status').textContent=message;$('status').title='';
}
function startLive(){
  stop();const session=generation;
  try{
    const url=new URL($('endpoint').value);
    if(url.protocol!=='ws:'||!['localhost','127.0.0.1','[::1]'].includes(url.hostname))throw Error('Use a local FlightGear WebSocket endpoint');
    const prefix='/PropertyTreeMirror';if(!url.pathname.startsWith(prefix+'/'))throw Error('Invalid mirror path');
    model=new Mirror(decodeURIComponent(url.pathname.slice(prefix.length)));dependencies=new CanvasDependencies(url.href,model,()=>{if(session!==generation)return;rebuild=true;if(!raf)raf=requestAnimationFrame(()=>{if(session===generation)draw();});});renderer=new SvgRenderer($('pfd'),path=>dependencies?.resolve(path));
    frames=bytes=0;start=performance.now();last=start;active=true;$('status').textContent='Connecting…';
    ws=connectMirror(url.href,{
      open:()=>{if(session===generation)$('status').textContent='Waiting for snapshot…';},
      frame:(frame,size)=>{
        if(session!==generation)return;
        const change=model.apply(frame);frames++;bytes+=size;last=performance.now();rebuild||=change.structural;
        if(change.referencesChanged)dependencies.sync();
        for(const n of change.dirty)dirty.add(n);
        if(!raf)raf=requestAnimationFrame(()=>{if(session===generation)draw();});
      },
      error:e=>{if(session===generation)stop(e.message+' — reconnect');},
      close:()=>{if(session===generation)stop('Connection closed — reconnect');}
    });
  }catch(e){stop(e.message);}
}
function draw(){
  raf=0;
  try{
    if(!model.tree){$('pfd').replaceChildren();$('pfd').style.visibility='hidden';$('status').textContent='Waiting for Canvas…';return;}
    if(rebuild)renderer.build(model.tree);else for(const n of dirty)renderer.update(n);
    rebuild=false;dirty.clear();$('pfd').style.visibility='visible';
  }catch(e){stop('Render error: '+e.message);}
}
function report(){
  if(!active)return;
  const now=performance.now(),age=now-last;
  if(!model.tree){if(now-start>10000)stop('No Canvas snapshot — check instrument and reconnect');return;}
  // Quiet streams are valid when a Canvas does not change. Never claim that
  // the retained frame is fresh: show an explicit notice after two seconds.
  dependencies.expire();
  const {pending,failed,limited}=dependencies.status();
  const missing=pending||failed||limited?'Canvas symbols incomplete — '+(pending?pending+' loading; ':'')+(failed?failed+' failed; ':'')+(limited?'limit reached; ':''):'';
  const issues=[...(renderer.pathIssues||new Map()).entries()].filter(([,issue])=>Date.now()-issue.since>=1000);
  const partial=issues.length?'Incomplete paths: '+issues.length+' — '+issues[0][1].message+' | ':'';
  $('status').title=issues.map(([path,issue])=>path+': '+issue.message).join('\n');
  const quiet=age>30000?`No updates for ${Math.floor(age/1000)} s — last received frame | `:'';
  $('status').textContent=`${missing}${partial}${quiet}${frames} frames | ${model.ids.size} nodes | ${(bytes/1024).toFixed(1)} KiB total`;
}
setInterval(report,250);
$('connect').onclick=startLive;$('disconnect').onclick=()=>stop();
$('fullscreen').onclick=()=>document.documentElement.requestFullscreen().catch(e=>$('status').textContent=e.message);
document.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='h')$('controls').hidden=!$('controls').hidden;});
window.addEventListener('pagehide',()=>stop());startLive();
