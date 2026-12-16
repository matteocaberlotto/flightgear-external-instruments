/* PropertyTreeMirror model: numeric wire IDs, ordered sibling positions. */
class Mirror {
  constructor(root) { this.root=root; this.ids=new Map(); this.paths=new Map(); }
  apply(frame) {
    const dirty=new Set(); let structural=!!(frame.created?.length||frame.removed?.length);
    let referencesChanged=structural;
    for(const id of frame.removed||[]) {
      const n=this.ids.get(id); if(!n) continue;
      for(const [path,p] of this.paths) if(path===n.path||path.startsWith(n.path+'/')) {this.paths.delete(path);this.ids.delete(p.id);}
    }
    for(const raw of frame.created||[]) {
      if(raw.path!==this.root&&!raw.path.startsWith(this.root+'/')) throw Error('Unexpected property path');
      const old=this.paths.get(raw.path); if(old) this.ids.delete(old.id);
      const n={...raw,name:raw.path.split('/').pop().replace(/\[\d+\]$/,''),children:[]};
      this.ids.set(n.id,n);this.paths.set(n.path,n);
    }
    if(structural) {
      for(const n of this.paths.values()) n.children=[];
      for(const n of this.paths.values()) if(n.path!==this.root) this.paths.get(n.path.slice(0,n.path.lastIndexOf('/')))?.children.push(n);
      for(const n of this.paths.values()) n.children.sort((a,b)=>a.position-b.position);
    }
    for(const [id,value] of frame.changed||[]) {
      const n=this.ids.get(id); if(!n) throw Error('Unknown property ID '+id);
      if(n.name==='src'&&n.value!==value)referencesChanged=true;
      if(n.name==='z-index'&&n.value!==value)structural=true; n.value=value; let p=n.path;
      while(p!==this.root) { const owner=this.paths.get(p); if(owner&&['group','map','path','text','image'].includes(owner.name)&&owner.type==='-'){dirty.add(owner);break;} p=p.slice(0,p.lastIndexOf('/')); }
    }
    return {structural,dirty,referencesChanged};
  }
  get tree(){return this.paths.get(this.root);}
}
if(typeof module!=='undefined') module.exports=Mirror;
