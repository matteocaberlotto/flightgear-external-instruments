/* Lightweight Canvas inventory; no graphics fetched here. */
function inventory(root) {
  const value=(n,k)=>n.children?.find(c=>c.name===k)?.value;
  const textures=root.children?.find(c=>c.name==='by-index')?.children;
  if(!Array.isArray(textures))throw Error('Invalid Canvas inventory');
  const counts=new Map();
  return textures.filter(n=>n.name==='texture'&&Number.isInteger(n.index)&&n.index>=0&&n.index<=99999&&value(n,'status')===0).sort((a,b)=>a.index-b.index).map(n=>{
    const name=String(value(n,'name')||'Unnamed Canvas');
    const ordinal=(counts.get(name)||0)+1;counts.set(name,ordinal);
    return {index:n.index,name,ordinal,key:JSON.stringify([name,ordinal]),internal:/^(Tooltip|SymbolCache)/i.test(name)};
  });
}
function visibleItems(items, advanced=false){return advanced?items:items.filter(x=>!x.internal);}
function choose(items,saved={}){
  if(!saved||typeof saved!=='object')saved={};
  const find=k=>items.find(x=>x.key===k);
  const useful=items.filter(x=>!x.internal);
  const p=saved.primary===''?undefined:(find(saved.primary)||useful.find(x=>/^pfd/i.test(x.name))||useful[0]);
  const n=saved.navigation===''?undefined:(find(saved.navigation)||useful.find(x=>/^nd/i.test(x.name)&&x!==p)||useful.find(x=>x!==p));
  return {primary:p,navigation:n,layout:['both','pfd','nd'].includes(saved.layout)?saved.layout:(n?'both':'pfd')};
}
async function discover(){
  const base=location.protocol==='file:'?'http://localhost:7777/json':'/fg-json';
  const get=async path=>{const r=await fetch(base+path,{cache:'no-store',signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error(`HTTP ${r.status}`);return r.json();};
  const [canvas,aircraft]=await Promise.all([get('/canvas?d=3'),get('/sim/aircraft?d=0')]);
  return {items:inventory(canvas),aircraft:typeof aircraft.value==='string'?aircraft.value:''};
}
if(typeof module!=='undefined')module.exports={inventory,choose,visibleItems};
