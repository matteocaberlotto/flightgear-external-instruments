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
function loadPreferences(storage,aircraft,monitor){
  if(!aircraft)return {prefs:{},state:'unknown-aircraft'};
  try{
    const current=storage.getItem(preferenceKey(aircraft,monitor));
    const legacy=current===null&&monitor==='1'?storage.getItem('fei.panel.v1:'+aircraft):null;
    const raw=current??legacy;
    if(raw===null)return {prefs:{},state:'new'};
    const saved=JSON.parse(raw);
    if(!saved||typeof saved!=='object'||Array.isArray(saved))throw Error('Invalid saved layout');
    return {prefs:saved,state:legacy!==null?'legacy':'restored'};
  }catch(e){return {prefs:{},state:'error',error:e.message};}
}
function readPreferences(storage,aircraft,monitor){
  return loadPreferences(storage,aircraft,monitor).prefs;
}
function writePreferences(storage,aircraft,monitor,prefs){
  if(!aircraft)throw Error('Aircraft not identified');
  const key=preferenceKey(aircraft,monitor),raw=JSON.stringify(prefs);
  storage.setItem(key,raw);
  if(storage.getItem(key)!==raw)throw Error('Storage read-back failed');
}
function monitorURL(href,monitor){
  const url=new URL(href);
  url.searchParams.set('monitor',monitor==='2'?'2':'1');
  return url.href;
}
if(typeof module!=='undefined')module.exports=Object.assign(panelSources,{monitorProfile,preferenceKey,loadPreferences,readPreferences,writePreferences,monitorURL});
if(typeof document!=='undefined'){
  const get=id=>document.getElementById(id);
  let items=[],aircraft='',busy=false;
  let monitor=monitorProfile(location.search);
  function profileTitle(){
    get('monitor').value=monitor;
    document.title='FlightGear External Instruments — Monitor '+monitor;
  }
  profileTitle();
  function persistence(message,error=false){
    const node=get('persistence');
    node.textContent='Monitor '+monitor+(aircraft?' · '+aircraft:'')+' — '+message;
    node.dataset.error=String(error);
  }
  function currentPrefs(){
    return {primary:get('pfdSelect').value,navigation:get('nd').value,layout:get('layout').value,advanced:get('advanced').checked};
  }
  function save(){
    if(busy){persistence('Wait for discovery',true);return;}
    if(!aircraft||!items.length){persistence('Not saved: aircraft or canvases unavailable',true);return;}
    try{
      writePreferences(localStorage,aircraft,monitor,currentPrefs());
      persistence('Layout saved');
    }catch(e){persistence('Save failed: '+e.message,true);}
  }
  function restore(force=false){
    let result;
    try{result=loadPreferences(localStorage,aircraft,monitor);}
    catch(e){result={prefs:{},state:'error',error:e.message};}
    get('advanced').checked=!!result.prefs.advanced;
    populate(result.prefs,force);
    if(result.state==='unknown-aircraft')persistence('No aircraft ID; saving unavailable',true);
    else if(result.state==='error')persistence('Load failed: '+result.error,true);
    else if(result.state==='new')persistence('No saved layout; using defaults');
    else {
      const current=currentPrefs();
      const missing=['primary','navigation'].some(k=>typeof result.prefs[k]==='string'&&result.prefs[k]!==current[k]);
      persistence(missing?'Saved layout loaded; some instruments unavailable':result.state==='legacy'?'Previous layout restored':'Layout restored',missing);
    }
  }
  get('monitor').onchange=()=>{
    if(busy){get('monitor').value=monitor;return;}
    const next=get('monitor').value==='2'?'2':'1';
    if(next===monitor)return;
    const url=monitorURL(location.href,next);
    try{history.replaceState(null,'',url);}
    catch{location.assign(url);return;}
    monitor=next;
    profileTitle();
    if(aircraft&&items.length)restore(true);
    else{persistence('Discover aircraft before saving',true);scan();}
  };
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
    if(busy)return;busy=true;get('scan').disabled=true;get('monitor').disabled=true;get('save').disabled=true;get('message').textContent='Discovering…';persistence('Discovering…');
    try{const result=await discover();items=result.items;aircraft=result.aircraft;restore(true);const useful=visibleItems(items);get('message').textContent=`${aircraft||'Unknown aircraft'} — ${useful.length} instrument canvases`;if(!useful.length)get('message').textContent+='; power instruments and rescan';else if(!useful.some(x=>/^pfd/i.test(x.name)))get('message').textContent+='; no Canvas named PFD';}
    catch(e){items=[];aircraft='';populate({});get('message').textContent='Discovery failed: '+e.message+' — use launcher or manual indices';persistence('Not saved: discovery failed',true);}
    finally{busy=false;get('scan').disabled=false;get('monitor').disabled=false;get('save').disabled=false;}
  }
  get('manual').onclick=()=>{
    if(busy)return;
    const p=prompt('First Canvas index','3'),n=prompt('Second Canvas index','6');if(p===null||n===null||![p,n].every(x=>/^\d{1,5}$/.test(x)))return;
    aircraft='';get('advanced').checked=false;items=[...new Set([Number(p),Number(n)])].map(index=>({index,name:`Canvas ${index}`,key:String(index)}));populate({primary:String(Number(p)),navigation:String(Number(n))});get('message').textContent='Manual selection (not saved)';persistence('Manual indices; saving unavailable',true);
  };
  for(const id of ['layout','pfdSelect','nd'])get(id).onchange=()=>{update();save();};
  get('advanced').onchange=()=>{const saved={primary:get('pfdSelect').value,navigation:get('nd').value,layout:get('layout').value};populate(saved);save();};
  get('save').onclick=save;get('scan').onclick=scan;get('reload').onclick=()=>update(true);
  get('full').onclick=()=>document.documentElement.requestFullscreen().catch(e=>get('message').textContent=e.message);
  const toggle=()=>get('toolbar').hidden=!get('toolbar').hidden;
  get('hide').onclick=toggle;document.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='h')toggle();});
  window.addEventListener('message',e=>{if(e.data==='fei-toggle-controls'&&[get('primary').contentWindow,get('navigation').contentWindow].includes(e.source))toggle();});
  update();scan();
}
