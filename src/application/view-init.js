const viewConfig=instrumentConfig(location.search);
document.title=`FlightGear External Instruments — ${viewConfig.label}`;
document.getElementById('pfd').setAttribute('aria-label',`Simulated ${viewConfig.label}`);
document.getElementById('endpoint').value=viewConfig.endpoint;
if(viewConfig.embedded){
  document.getElementById('controls').hidden=true;
  // Keep connection errors/staleness visible, hide routine counters in the panel.
  const status=document.getElementById('status');
  const updateStatus=()=>{status.hidden=/^\d+ frames \|/.test(status.textContent);};
  new MutationObserver(updateStatus).observe(status,{childList:true,characterData:true,subtree:true});
}
if(viewConfig.embedded&&window.parent!==window){
  document.addEventListener('keydown',e=>{if(e.key.toLowerCase()==='h'){e.stopImmediatePropagation();window.parent.postMessage('fei-toggle-controls','*');}},true);
}
