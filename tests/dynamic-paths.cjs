const assert=require('node:assert/strict');
const Mirror=require('../src/canvas/mirror.js');
const {SvgRenderer,pathData,PathDataError}=require('../src/renderer/svg.js');
class E{
  constructor(tag){this.tag=tag;this.children=[];this.attrs={};}
  appendChild(e){this.children.push(e);}
  replaceChildren(){this.children=[];}
  setAttribute(k,v){this.attrs[k]=String(v);}
  removeAttribute(k){delete this.attrs[k];}
}
global.document={createElementNS:(_,tag)=>new E(tag)};
const root='/canvas/by-index/texture[6]',g=root+'/group',map=g+'/map',path=map+'/path',text=g+'/text';
let next=0;
function prop(path,type,value,index=0){return {path,type,value,index,position:index,id:++next};}
const model=new Mirror(root),r=new SvgRenderer(new E('svg'));
const element=path=>r.elements.get(path).e;
function apply(frame){
  const c=model.apply(frame);
  if(c.structural)r.build(model.tree);
  else for(const n of c.dirty)r.update(n);
}
apply({created:[prop(root,'-'),prop(root+'/view','double',1024),prop(root+'/view[1]','double',1024,1),prop(g,'-'),prop(text,'-'),prop(text+'/text','string','ROMUN'),prop(map,'-')]});
const cmd=prop(path+'/cmd','int',2);
apply({created:[prop(path,'-'),cmd]}); // MoveTo arrives before its x/y.
assert.equal(r.pathIssues.size,1);
assert.match(r.pathIssues.get(path).message,/Incomplete coordinates for path command 2/);
assert.equal(element(path).attrs.d,undefined);
assert.equal(element(text).textContent,'ROMUN');
const x=prop(path+'/coord','float',10),y=prop(path+'/coord[1]','float',20,1);
apply({created:[y]});assert.match(r.pathIssues.get(path).message,/coord array/);
apply({created:[x]});assert.equal(r.pathIssues.size,0);
assert.equal(element(path).attrs.d,'M 10 20');
apply({changed:[[x.id,30]]});assert.equal(element(path).attrs.d,'M 30 20');
apply({changed:[[cmd.id,99]]});assert.equal(element(path).attrs.d,undefined);
assert.match(r.pathIssues.get(path).message,/Unsupported path command 99/);
assert.equal(element(text).textContent,'ROMUN');
apply({changed:[[cmd.id,2]]});assert.equal(element(path).attrs.d,'M 30 20');
apply({removed:[y.id]});assert.equal(element(path).attrs.d,undefined);
assert.equal(r.pathIssues.size,1);
apply({created:[prop(path+'/coord[1]','float',40,1)]});
assert.equal(element(path).attrs.d,'M 30 40');assert.equal(r.pathIssues.size,0);
apply({changed:[[x.id,null]]});assert.equal(element(path).attrs.d,undefined);
apply({changed:[[x.id,0]]});assert.equal(element(path).attrs.d,'M 0 40');
assert.throws(()=>pathData({children:[{name:'cmd',index:0,value:99}]}),PathDataError);
const badPath=prop(path+'[1]','-');
apply({created:[badPath,prop(path+'[1]/cmd','int',2)]});assert.equal(r.pathIssues.size,1);
apply({removed:[badPath.id]});assert.equal(r.pathIssues.size,0);assert.equal(element(text).textContent,'ROMUN');
console.log('Incomplete MoveTo, out-of-order coords, unknown commands, removal, invalid values and automatic recovery without blanking unrelated elements passed');
