function panelSources(layout, nd, primary=3, primaryLabel='PFD', navigationLabel='ND') {
  const url=(index,label)=>index==null?null:`websocket.html?texture=${index}&label=${encodeURIComponent(label)}&embedded=1`;
  return {primary:layout==='nd'?null:url(primary,primaryLabel),navigation:layout==='pfd'?null:url(nd,navigationLabel)};
}
// The monitor is selected explicitly in each tab's URL (not the physical
// display number reported by the OS). Browser storage is isolated by aircraft
// and monitor, while URLs can be bookmarked/reopened independently.
function monitorProfile(search){
  return new URLSearchParams(search).get('monitor')==='2'?'2':'1';
}
function preferenceKey(aircraft,monitor){
  return 'fei.panel.v2:'+JSON.stringify([aircraft,monitor==='2'?'2':'1']);
}
function readPreferences(storage,aircraft,monitor){
  if(!aircraft)return {};
  try{
    const current=storage.getItem(preferenceKey(aircraft,monitor));
    // Preserve the original single-monitor preferences only for monitor 1.
    const raw=current??(monitor==='1'?storage.getItem('fei.panel.v1:'+aircraft):null);
    const saved=JSON.parse(raw??'{}');
    return saved&&typeof saved==='object'&&!Array.isArray(saved)?saved:{};
  }catch{return {};}
}
function writePreferences(storage,aircraft,monitor,prefs){
  if(!aircraft)return;
  storage.setItem(preferenceKey(aircraft,monitor),JSON.stringify(prefs));
}
function monitorURL(href,monitor){
  const url=new URL(href);
  url.searchParams.set('monitor',monitor==='2'?'2':'1');
  return url.href;
}
if(typeof module!=='undefined')module.exports=Object.assign(panelSources,{monitorProfile,preferenceKey,readPreferences,writePreferences,monitorURL});
if(typeof document!=='undefined'){
  const get=id=>document.getElementById(id);
  let items=[],aircraft='',busy=false;
  const monitor=monitorProfile(location.search);
  get('monitor').value=monitor;
  document.title='FlightGear External Instruments — Monitor '+monitor;
  get('monitor').onchange=()=>{
    // Navigate rather than mutate shared state: each tab's URL determines its
    // profile even after refresh or restoring the browser session.
    location.assign(monitorURL(location.href,get('monitor').value));
  };
  function read(){try{return readPreferences(localStorage,aircraft,monitor);}catch{return {};}}
  function save(){if(!aircraft||!items.length)return;try{writePreferences(localStorage,aircraft,monitor,{primary:get('pfdSelect').value,navigation:get('nd').value,layout:get('layout').value,advanced:get('advanced').checked});}catch{get('message').textContent='Preferences could not be saved';}}
  function update(force=false){
    const layout=get('layout').value;
    const p=items.find(x=>x.key===get('pfdSelect').value),n=items.find(x=>x.key===get('nd').value);
    const sources=panelSources(layout,n?.index??null,p?.index??null,p?.name,n?.name);
    for(const [id,src] of Object.entries(sources)){
      const frame=get(id);frame.hidden=!src;
      if(!src){if(frame.getAttribute('src')!=='about:blank')frame.src='about:blank';}
      else if(force||frame.getAttribute('src')!==src)frame.src=src;
    }
    get('panel').classList.toggle('single',layout!=='both'||!sources.primary||!sources.navigation);
  }
  function populate(saved,force=false){
    const displayed=visibleItems(items,get('advanced').checked);
    const selection=choose(displayed,saved);
    for(const [id,item] of [['pfdSelect',selection.primary],['nd',selection.navigation]]){
      const select=get(id);select.replaceChildren();const blank=document.createElement('option');blank.value='';blank.textContent='None';select.appendChild(blank);
      for(const entry of displayed){const option=document.createElement('option');option.value=entry.key;option.textContent=`${entry.name} [${entry.index}]${entry.internal?' (internal)':''}`;select.appendChild(option);}
      select.value=item?.key||'';
    }
    get('layout').value=selection.layout;update(force);
  }
  async function scan(){
    if(busy)return;busy=true;get('scan').disabled=true;get('message').textContent='Discovering…';
    try{const result=await discover();items=result.items;aircraft=result.aircraft;const saved=read();get('advanced').checked=!!saved?.advanced;populate(saved,true);const useful=visibleItems(items);get('message').textContent=`${aircraft||'Unknown aircraft'} — ${useful.length} instrument canvases`;if(!useful.length)get('message').textContent+='; power instruments and rescan';else if(!useful.some(x=>/^pfd/i.test(x.name)))get('message').textContent+='; no Canvas named PFD';}
    catch(e){items=[];aircraft='';populate({});get('message').textContent='Discovery failed: '+e.message+' — use launcher or manual indices';}
    finally{busy=false;get('scan').disabled=false;}
  }
  get('manual').onclick=()=>{
    if(busy)return;
    const p=prompt('First Canvas index','3'),n=prompt('Second Canvas index','6');if(p===null||n===null||![p,n].every(x=>/^\d{1,5}$/.test(x)))return;
    aircraft='';get('advanced').checked=false;items=[...new Set([Number(p),Number(n)])].map(index=>({index,name:`Canvas ${index}`,key:String(index)}));populate({primary:String(Number(p)),navigation:String(Number(n))});get('message').textContent='Manual selection (not saved)';
  };
  for(const id of ['layout','pfdSelect','nd'])get(id).onchange=()=>{update();save();};
  get('advanced').onchange=()=>{const saved={primary:get('pfdSelect').value,navigation:get('nd').value,layout:get('layout').value};populate(saved);save();};
  get('scan').onclick=scan;get('reload').onclick=()=>update(true);
  get('full').onclick=()=>document.documentElement.requestFullscreen().catch(e=>get('message').textContent=e.message);
  const toggle=()=>get('toolbar').hidden=!get('toolbar').hidden;
  get('hide').onclick=toggle;document.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='h')toggle();});
  window.addEventListener('message',e=>{if(e.data==='fei-toggle-controls'&&[get('primary').contentWindow,get('navigation').contentWindow].includes(e.source))toggle();});
  update();scan();
}
