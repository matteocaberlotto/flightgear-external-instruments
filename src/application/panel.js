function panelSources(layout, nd) {
  const url=(index,label)=>`websocket.html?texture=${index}&label=${label}&embedded=1`;
  return {primary:layout==='nd'?null:url(3,'PFD'), navigation:layout==='pfd'?null:url(nd===7?7:6,'ND')};
}
if(typeof module!=='undefined')module.exports=panelSources;
if(typeof document!=='undefined'){
  const get=id=>document.getElementById(id);
  function update(force=false){
    const layout=get('layout').value;
    const sources=panelSources(layout,Number(get('nd').value));
    for(const [id,src] of Object.entries(sources)){
      const frame=get(id);frame.hidden=!src;
      if(!src){if(frame.getAttribute('src')!=='about:blank')frame.src='about:blank';}
      else if(force||frame.getAttribute('src')!==src)frame.src=src;
    }
    get('panel').classList.toggle('single',layout!=='both');
  }
  get('layout').onchange=()=>update();get('nd').onchange=()=>update();get('reload').onclick=()=>update(true);
  get('full').onclick=()=>document.documentElement.requestFullscreen().catch(e=>get('message').textContent=e.message);
  const toggle=()=>get('toolbar').hidden=!get('toolbar').hidden;
  get('hide').onclick=toggle;document.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='h')toggle();});
  // Child documents are separate SVG ID namespaces. Relay H even for file:// frames.
  window.addEventListener('message',e=>{if(e.data==='fei-toggle-controls'&&[get('primary').contentWindow,get('navigation').contentWindow].includes(e.source))toggle();});
  update();
}
