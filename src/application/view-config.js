/* Standalone instrument configuration; no external dependencies. */
function instrumentConfig(search) {
  const p = new URLSearchParams(search);
  const raw = p.get('texture');
  const index = raw !== null && /^\d{1,5}$/.test(raw) ? Number(raw) : 3;
  const label = p.get('label') || (index === 3 ? 'PFD' : [6,7].includes(index) ? 'ND' : `Canvas ${index}`);
  return {index, label, embedded:p.get('embedded')==='1', endpoint:`ws://localhost:7777/PropertyTreeMirror/canvas/by-index/texture${index===0?'':`[${index}]`}`};
}
if(typeof module!=='undefined')module.exports=instrumentConfig;
