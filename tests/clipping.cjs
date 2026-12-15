const assert=require('node:assert/strict');const {SvgRenderer,mul,inverse}=require('../src/renderer/svg.js');
class E{constructor(){this.children=[];this.attrs={};}appendChild(e){this.children.push(e);}replaceChildren(){this.children=[];}setAttribute(k,v){this.attrs[k]=String(v);}removeAttribute(k){delete this.attrs[k];}}
global.document={createElementNS:()=>new E()};
const prop=(name,value,index=0)=>({name,value,index,children:[]});const tf=m=>({name:'tf',index:0,children:m.map((v,i)=>prop('m',v,i))});
const root={name:'texture',path:'/root',children:[prop('view',1024),prop('view',1024,1)]};
const group={name:'group',type:'-',path:'/root/group',children:[tf([1,0,0,1,100,200])]};root.children.push(group);
const child={name:'group',type:'-',path:'/root/group/group',children:[tf([0,1,-1,0,20,30]),prop('clip','rect(10, 90, 80, 5)')]};group.children.push(child);
const renderer=new SvgRenderer(new E());renderer.build(root);const entry=renderer.elements.get(child.path);const read=()=>entry.clip.rect.attrs.transform.match(/matrix\((.*)\)/)[1].split(' ').map(Number);const near=(a,b)=>a.forEach((v,i)=>assert(Math.abs(v-b[i])<1e-8));
near(mul(mul([1,0,0,1,100,200],[0,1,-1,0,20,30]),read()),[1,0,0,1,0,0]);assert.equal(entry.clip.rect.attrs.height,'70');assert.equal(entry.clip.rect.attrs.width,'85');
group.children[0].children[4].value=300;renderer.update(group);near(mul(mul([1,0,0,1,300,200],[0,1,-1,0,20,30]),read()),[1,0,0,1,0,0]);
child.children.push(prop('clip-frame','PARENT'));renderer.update(child);near(mul([0,1,-1,0,20,30],read()),[1,0,0,1,0,0]);child.children.at(-1).value='LOCAL';renderer.update(child);near(read(),[1,0,0,1,0,0]);console.log('Clipping tests passed: GLOBAL, PARENT, LOCAL, ancestor update, rectangle dimensions');
