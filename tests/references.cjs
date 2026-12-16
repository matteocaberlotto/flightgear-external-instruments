const assert=require('node:assert/strict');
const Mirror=require('../src/canvas/mirror.js');
const {canvasReference}=require('../src/canvas/references.js');
const CanvasDependencies=require('../src/connection/dependencies.js');
const p='/canvas/by-index/texture[6]',c='/canvas/by-index/texture[1]',c2='/canvas/by-index/texture[2]';
const src='canvas://by-index/texture[1]';
assert.equal(canvasReference(src),c);
assert.equal(canvasReference('https://example.test/a.png'),null);
assert.equal(canvasReference('canvas://by-index/texture[1]/../../foo'),null);
const primary=new Mirror(p);
let id=0;
function frame(root,ref){
  const created=[{path:root,id:++id,type:'-',index:0,position:0}];
  if(ref)for(const [suffix,type,value] of [['/group','-'],['/group/image','-'],['/group/image/src','string',ref]])created.push({path:root+suffix,id:++id,type,value,index:0,position:0});
  return {created};
}
const initial=frame(p,src);primary.apply(initial);
let changes=0;const sockets=[];
const manager=new CanvasDependencies('ws://localhost:7777/PropertyTreeMirror'+p,primary,()=>changes++, (url,handlers)=>{
 const socket={url,handlers,close(){this.closed=true;}};sockets.push(socket);return socket;
});
manager.sync();manager.sync();assert.equal(sockets.length,1);
assert.equal(new URL(sockets[0].url).pathname,'/PropertyTreeMirror'+c);
assert.deepEqual(manager.status(),{pending:1,failed:0,limited:false});
sockets[0].handlers.frame(frame(c,'canvas://by-index/texture[2]'));assert(manager.resolve(c));assert.equal(sockets.length,2);
sockets[1].handlers.frame(frame(c2,src));assert.equal(sockets.length,2);assert(manager.resolve(c2));
assert.deepEqual(manager.status(),{pending:0,failed:0,limited:false});
sockets[0].handlers.close();assert.equal(manager.resolve(c),null);assert(sockets[1].closed);
assert.deepEqual(manager.status(),{pending:0,failed:1,limited:false});
const srcId=initial.created.at(-1).id;
const update=primary.apply({changed:[[srcId,'canvas://by-index/texture[2]']]});assert(update.referencesChanged);
manager.sync();assert.equal(sockets.length,3);assert.equal(manager.entries.has(c),false);
manager.expire(Date.now()+11000);assert(sockets[2].closed);assert.equal(manager.status().failed,1);
manager.close();assert.equal(manager.entries.size,0);
const before=changes;sockets[2].handlers.frame(frame(c2));assert.equal(changes,before);
console.log('Reference validation, dependency reuse, recursive references, cycles, disconnect, timeout and cleanup passed');
