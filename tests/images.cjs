const assert=require('node:assert/strict');
const {SvgRenderer}=require('../src/renderer/svg.js');
class E{
  constructor(tag){this.tag=tag;this.children=[];this.attrs={};}
  appendChild(e){this.children.push(e);}
  replaceChildren(){this.children=[];}
  setAttribute(k,v){this.attrs[k]=String(v);}
  removeAttribute(k){delete this.attrs[k];}
}
global.document={createElementNS:(_,tag)=>new E(tag)};
const prop=(name,value,index=0)=>({name,value,index,children:[]});
function node(path,name,children=[]){return {path,name,type:'-',index:0,children};}
const dims=(key,a,b)=>[prop(key,a),prop(key,b,1)];
const p='/canvas/by-index/texture[6]',c='/canvas/by-index/texture[1]',src='canvas://by-index/texture[1]';
const cp=node(c+'/group/path','path',[prop('cmd',2),prop('cmd',4,1),...([0,0,20,20].map((v,i)=>prop('coord',v,i))),prop('stroke','magenta'),prop('clip','rect(0,32,32,0)')]);
const atlas=node(c,'texture',[...dims('size',1024,1024),...dims('view',512,512),node(c+'/group','group',[cp])]);
const imgPath=p+'/group/image',source=node(imgPath+'/source','source',[prop('left',0),prop('right',32),prop('top',992),prop('bottom',1024),prop('normalized',false)]);
const img=node(imgPath,'image',[...dims('size',32,32),prop('src',src),source]);
const img2=node(imgPath+'[1]','image',[...dims('size',64,64),prop('src',src),node(imgPath+'[1]/source','source',[prop('left',.125),prop('right',.25),prop('top',.5),prop('bottom',.75)])]);
const root=node(p,'texture',[...dims('view',1024,1024),node(p+'/group','group',[img,img2])]);
let ready=false;
const svg=new E('svg'),r=new SvgRenderer(svg,path=>path===c&&ready?atlas:null);
r.build(root);assert.equal(r.elements.get(imgPath).image,undefined);
ready=true;r.build(root);
const image=r.elements.get(imgPath).image,image2=r.elements.get(img2.path).image;
assert.equal(r.registry.atlases.size,1);assert.equal(image.use.attrs.href,image2.use.attrs.href);
const matrix=e=>e.attrs.transform.match(/matrix\((.*)\)/)[1].split(' ').map(Number);
assert.deepEqual(matrix(image.use),[2,0,0,2,0,0]);
assert.deepEqual(matrix(image2.use),[1,0,0,.5,-64,-64]);
assert.equal(image.rect.attrs.width,'32');assert.equal(image.rect.attrs.height,'32');
source.children.find(x=>x.name==='left').value=16;
r.update(img);assert.deepEqual(matrix(image.use),[4,0,0,2,-32,0]);
ready=false;r.update(img);assert.equal(image.group.attrs.display,'none');
ready=true;r.update(img);assert.equal(image.group.attrs.display,undefined);
img.children.find(x=>x.name==='src').value='https://example.test/a.png';r.update(img);assert.equal(image.group.attrs.display,'none');
console.log('Shared atlas, bottom-origin crop, normalized source, view scale, image clipping, incremental updates and external URL rejection passed');
