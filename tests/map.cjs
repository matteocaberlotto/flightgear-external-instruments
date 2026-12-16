const assert=require('node:assert/strict');
const Mirror=require('../src/canvas/mirror.js');
const {SvgRenderer}=require('../src/renderer/svg.js');
class E{
  constructor(tag){this.tag=tag;this.children=[];this.attrs={};}
  appendChild(e){this.children.push(e);}
  replaceChildren(){this.children=[];}
  setAttribute(k,v){this.attrs[k]=String(v);}
  removeAttribute(k){delete this.attrs[k];}
}
global.document={createElementNS:(_,tag)=>new E(tag)};
const root='/canvas/by-index/texture[6]', group=root+'/group', map=group+'/map', layer=map+'/group', route=layer+'/path', label=layer+'/text', foreground=group+'/group';
let next=0;const created=[];
function add(path,type,value,index=0,position=0){const id=++next;created.push({path,type,value,index,position,id});return id;}
const container=(path,position=0)=>add(path,'-',undefined,0,position);
container(root);add(root+'/view','double',1024);add(root+'/view[1]','double',1024,1);
container(group);container(foreground,0);container(map,1);
const z=add(map+'/z-index','int',-1);
add(map+'/clip','string','rect(124, 1024, 1024, 0)');
container(map+'/tf[1]');[1,0,0,1,512,824].forEach((v,i)=>add(map+'/tf[1]/m'+(i?'['+i+']':''),'float',v,i));
container(layer);const visibility=add(layer+'/visible','bool',true);
container(route);add(route+'/cmd','int',2);add(route+'/cmd[1]','int',4,1);
const coords=[0,0,10,-200].map((v,i)=>add(route+'/coord'+(i?'['+i+']':''),'float',v,i));
add(route+'/stroke','string','rgb(102,178,102)');
container(label,1);add(label+'/text','string','ROMUN');add(label+'/fill','string','white');
const model=new Mirror(root), svg=new E('svg'), renderer=new SvgRenderer(svg);
model.apply({created});renderer.build(model.tree);
const entry=p=>renderer.elements.get(p);
assert.equal(entry(map).e.tag,'g');
assert.equal(entry(map).e.attrs.fill,'none');
assert.deepEqual(entry(group).e.children,[entry(map).e,entry(foreground).e]);
assert.equal(entry(map).e.attrs.transform,'matrix(1 0 0 1 512 824)');
assert.equal(entry(map).clip.rect.attrs.transform,'matrix(1 0 0 1 -512 -824)');
assert.equal(entry(route).e.attrs.d,'M 0 0 L 10 -200');
assert.equal(entry(label).e.textContent,'ROMUN');
let change=model.apply({changed:[[coords[3],-250],[visibility,false]]});
assert.equal(change.structural,false);for(const n of change.dirty)renderer.update(n);
assert.equal(entry(route).e.attrs.d,'M 0 0 L 10 -250');
assert.equal(entry(layer).e.attrs.display,'none');
change=model.apply({changed:[[z,1]]});assert(change.structural);renderer.build(model.tree);
assert.deepEqual(entry(group).e.children,[entry(foreground).e,entry(map).e]);
console.log('Map container, projected route, text, clipping, visibility, z-order and incremental updates passed');
