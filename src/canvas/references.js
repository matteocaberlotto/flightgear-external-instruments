/* Canvas texture references are local simulator property paths, never image URLs. */
function canvasReference(src){
  const m=/^canvas:\/\/by-index\/(texture(?:\[\d{1,5}\])?)$/.exec(String(src??''));
  return m?'/canvas/by-index/'+m[1]:null;
}
function canvasReferences(model){
  const paths=new Set();
  for(const n of model.paths.values())if(n.name==='src'&&/\/image(?:\[\d+\])?\/src$/.test(n.path)){
    const path=canvasReference(n.value);if(path)paths.add(path);
  }
  return paths;
}
if(typeof module!=='undefined')module.exports={canvasReference,canvasReferences};
