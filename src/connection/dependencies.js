/* One independent PropertyTreeMirror stream per referenced Canvas. */
const depsMirror=typeof module!=='undefined'?require('../canvas/mirror.js'):Mirror;
const depsReferences=typeof module!=='undefined'?require('../canvas/references.js').canvasReferences:canvasReferences;
class CanvasDependencies{
  constructor(url,primary,changed,connect=connectMirror,limit=16){
    this.url=url;this.primary=primary;this.changed=changed;this.connect=connect;this.limit=limit;
    this.entries=new Map();this.closed=false;this.limited=false;
  }
  resolve(path){return this.entries.get(path)?.model?.tree||null;}
  sync(){
    if(this.closed)return;
    const reachable=new Set(),pending=[...depsReferences(this.primary)];this.limited=false;
    while(pending.length){
      const path=pending.shift();
      if(path===this.primary.root||reachable.has(path))continue;
      if(reachable.size>=this.limit){this.limited=true;continue;}
      reachable.add(path);
      let entry=this.entries.get(path);
      if(!entry)entry=this.open(path);
      if(entry.model?.tree)pending.push(...depsReferences(entry.model));
    }
    for(const [path,entry] of this.entries)if(!reachable.has(path)){this.entries.delete(path);this.disconnect(entry);}
  }
  open(path){
    const entry={model:new depsMirror(path),socket:null,failed:false,started:Date.now()};
    this.entries.set(path,entry);
    const valid=()=>!this.closed&&this.entries.get(path)===entry&&!entry.failed;
    const fail=()=>{
      if(!valid())return;
      entry.failed=true;entry.model=null;this.disconnect(entry);this.sync();this.changed();
    };
    entry.fail=fail;
    try{
      const url=new URL(this.url);url.pathname='/PropertyTreeMirror'+path;url.search='';url.hash='';
      entry.socket=this.connect(url.href,{
        open:()=>{},
        frame:frame=>{
          if(!valid())return;
          const c=entry.model.apply(frame);
          if(c.referencesChanged)this.sync();
          this.changed();
        },
        error:fail,close:fail
      });
    }catch{fail();}
    return entry;
  }
  disconnect(entry){
    const ws=entry.socket;entry.socket=null;
    if(ws){ws.onopen=ws.onmessage=ws.onerror=ws.onclose=null;ws.close();}
  }
  expire(now=Date.now()){
    for(const entry of [...this.entries.values()])if(!entry.failed&&!entry.model?.tree&&now-entry.started>=10000)entry.fail();
  }
  status(){
    let pending=0,failed=0;
    for(const entry of this.entries.values())if(entry.failed)failed++;else if(!entry.model?.tree)pending++;
    return {pending,failed,limited:this.limited};
  }
  close(){this.closed=true;for(const entry of this.entries.values())this.disconnect(entry);this.entries.clear();}
}
if(typeof module!=='undefined')module.exports=CanvasDependencies;
