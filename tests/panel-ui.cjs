const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {choose,visibleItems}=require('../src/application/discovery.js');
const {preferenceKey}=require('../src/application/panel.js');
const source=fs.readFileSync(require.resolve('../src/application/panel.js'),'utf8');
const item=(name,index)=>({name,index,key:JSON.stringify([name,1]),internal:false});
const items=[item('PFD',3),item('ND',6),item('MFD',8)];
const data=new Map();
const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
const wait=()=>new Promise(resolve=>setImmediate(resolve));
async function open(profile,aircraft='A320 neo PW',localStorage=storage){
  const nodes=new Map();
  function node(id){
    if(!nodes.has(id))nodes.set(id,{
      value:'',checked:false,hidden:false,textContent:'',dataset:{},
      classList:{toggle(){}},getAttribute(name){return this[name];},
      appendChild(){},replaceChildren(){},
    });
    return nodes.get(id);
  }
  const location=new URL('http://127.0.0.1:8766/panel.html?monitor='+profile);
  location.assign=()=>{throw Error('Unexpected navigation');};
  const ctx={
    document:{getElementById:node,createElement:()=>({}),addEventListener(){}},
    window:{addEventListener(){}},location,localStorage,URL,URLSearchParams,
    history:{replaceState(_state,_title,href){location.href=href;}},
    choose,visibleItems,discover:async()=>({items,aircraft}),
  };
  vm.runInNewContext(source,ctx);
  await wait();
  return {node,location,ctx};
}
(async()=>{
  const a=await open('1'),b=await open('2');
  assert.match(a.node('persistence').textContent,/Monitor 1.*No saved layout/);
  assert.match(b.node('persistence').textContent,/Monitor 2.*No saved layout/);
  a.node('pfdSelect').value=items[0].key;a.node('nd').value=items[1].key;
  a.node('layout').value='both';a.node('save').onclick();
  b.node('pfdSelect').value=items[2].key;b.node('nd').value='';
  b.node('layout').value='pfd';b.node('layout').onchange();
  assert.match(a.node('persistence').textContent,/Layout saved/);
  assert.match(b.node('persistence').textContent,/Layout saved/);
  assert.equal(JSON.parse(data.get(preferenceKey('A320 neo PW','1'))).primary,items[0].key);
  assert.equal(JSON.parse(data.get(preferenceKey('A320 neo PW','2'))).primary,items[2].key);
  const a2=await open('1'),b2=await open('2');
  assert.equal(a2.node('pfdSelect').value,items[0].key);
  assert.equal(b2.node('pfdSelect').value,items[2].key);
  assert.equal(b2.node('layout').value,'pfd');
  assert.match(a2.node('persistence').textContent,/Layout restored/);
  a2.node('monitor').value='2';a2.node('monitor').onchange();
  assert.equal(a2.location.search,'?monitor=2');
  assert.equal(a2.node('pfdSelect').value,items[2].key);
  a2.node('monitor').value='1';a2.node('monitor').onchange();
  assert.equal(a2.node('pfdSelect').value,items[0].key);
  const c=await open('1','777');
  assert.match(c.node('persistence').textContent,/No saved layout/);
  const d=await open('1','');
  d.node('save').onclick();assert.match(d.node('persistence').textContent,/Not saved/);
  const blocked=await open('1','A320',{getItem:()=>null,setItem(){throw Error('Blocked');}});
  blocked.node('save').onclick();assert.match(blocked.node('persistence').textContent,/Save failed: Blocked/);
  const dropped=await open('1','A320',{getItem:()=>null,setItem(){}});
  dropped.node('save').onclick();assert.match(dropped.node('persistence').textContent,/Storage read-back failed/);
  console.log('Panel UI: two tabs, automatic and explicit save, reload, profile switch, per-aircraft isolation and storage failure passed');
})().catch(err=>{console.error(err);process.exitCode=1;});
