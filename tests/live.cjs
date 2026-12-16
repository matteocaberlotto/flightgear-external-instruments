const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
let now=0,tick,callback,nextRaf=0;const sockets=[];
const els=new Map();
function element(id){if(!els.has(id))els.set(id,{value:'ws://localhost:7777/PropertyTreeMirror/canvas/by-index/texture[3]',style:{},textContent:'',replaceChildren(){this.cleared=true;}});return els.get(id);}
const ctx={URL,performance:{now:()=>now},document:{getElementById:element,addEventListener(){}},window:{addEventListener(){}},setInterval(fn){tick=fn;},requestAnimationFrame(fn){callback=fn;return ++nextRaf;},cancelAnimationFrame(){callback=null;},Mirror:class{constructor(){this.ids=new Map();}apply(f){if(f.snapshot)this.tree={};return {structural:true,dirty:new Set()};}},SvgRenderer:class{build(){} update(){}},CanvasDependencies:class{close(){} expire(){} status(){return {pending:0,failed:0,limited:false};}},connectMirror(url,handlers){const socket={handlers,close(){this.closed=true;}};sockets.push(socket);return socket;}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../src/application/live.js'),'utf8'),ctx);
const first=sockets[0];first.handlers.open();first.handlers.frame({snapshot:true},100);callback();assert.equal(element('pfd').style.visibility,'visible');
now=3500;tick();assert.match(element('status').textContent,/last received frame/);assert.equal(element('pfd').style.visibility,'visible');
element('connect').onclick();assert(first.closed);const second=sockets[1];first.handlers.close();assert.equal(second.closed,undefined);second.handlers.frame({snapshot:true},100);callback();assert.equal(element('pfd').style.visibility,'visible');
second.handlers.close();assert.equal(element('pfd').style.visibility,'hidden');assert.match(element('status').textContent,/Connection closed/);
element('connect').onclick();now+=11000;tick();assert(sockets[2].closed);assert.match(element('status').textContent,/No Canvas snapshot/);
element('connect').onclick();element('disconnect').onclick();assert(sockets[3].closed);assert.equal(element('status').textContent,'Disconnected');
console.log('Live session, quiet stream, stale callback, disconnect and snapshot timeout tests passed');
