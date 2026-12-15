/* SVG renderer, matching the experimental HTTP renderer's conventions. */
const NS='http://www.w3.org/2000/svg';
const kids=(n,k)=>n.children.filter(x=>x.name===k).sort((a,b)=>a.index-b.index);
const val=(n,k,d)=>kids(n,k)[0]?.value??d;
const nums=(n,k)=>kids(n,k).map(x=>Number(x.value));
function pathData(n){const ops={0:['Z',0],2:['M',2],4:['L',2],6:['H',1],8:['V',1],10:['Q',4],12:['C',6],14:['T',2],16:['S',4],18:['A',5],20:['A',5],22:['A',5],24:['A',5]};const coords=nums(n,'coord');let pos=0;return nums(n,'cmd').map(code=>{const base=code&~1;const [op,count]=ops[base]||[];if(!op||pos+count>coords.length)throw Error('Unsupported path command '+code);let v=coords.slice(pos,pos+=count);if(op==='A')v=[...v.slice(0,3),Number(base>=22),Number(base===20||base===24),...v.slice(3)];return (code&1?op.toLowerCase():op)+' '+v.join(' ');}).join(' ');}
class SvgRenderer {
  constructor(svg){this.svg=svg;this.elements=new Map();this.serial=0;}
  make(tag,parent){const e=document.createElementNS(NS,tag);parent.appendChild(e);return e;}
  build(root){this.svg.replaceChildren();this.elements.clear();this.serial=0;const s=nums(root,'view');const size=s.length===2?s:nums(root,'size');this.svg.setAttribute('viewBox',`0 0 ${size[0]} ${size[1]}`);this.defs=this.make('defs',this.svg);for(const n of kids(root,'group'))this.visit(n,this.svg);}
  visit(n,parent){const e=this.make({group:'g',path:'path',text:'text'}[n.name],parent);this.elements.set(n.path,{e,clip:null});this.update(n);if(n.name==='group')for(const c of n.children)if(c.type==='-'&&['group','path','text'].includes(c.name))this.visit(c,e);}
  update(n){const entry=this.elements.get(n.path);if(!entry)return;const e=entry.e;const set=(k,v)=>v===undefined||v===null?e.removeAttribute(k):e.setAttribute(k,String(v));
    set('display',[false,0,'false','0'].includes(val(n,'visible',true))?'none':null);
    set('transform',kids(n,'tf').map(t=>nums(t,'m')).filter(m=>m.length===6).map(m=>'matrix('+m.join(' ')+')').join(' ')||null);
    for(const k of ['fill','fill-opacity','stroke','stroke-width','stroke-opacity','stroke-linecap','stroke-linejoin','stroke-dasharray'])set(k,val(n,k));
    const clip=String(val(n,'clip',''));const a=clip.match(/-?\d+(?:\.\d+)?/g);
    if(a?.length===4){if(!entry.clip){const cp=this.make('clipPath',this.defs);cp.id='clip'+(++this.serial);entry.clip={cp,rect:this.make('rect',cp)};}const [t,r,b,l]=a.map(Number);for(const [k,v] of Object.entries({x:l,y:t,width:Math.max(0,r-l),height:Math.max(0,b-t)}))entry.clip.rect.setAttribute(k,v);set('clip-path',`url(#${entry.clip.cp.id})`);}else set('clip-path',null);
    if(n.name==='path')set('d',pathData(n));
    if(n.name==='text'){e.textContent=String(val(n,'text',''));set('font-size',val(n,'character-size',24));set('font-family','Arial, Liberation Sans, sans-serif');set('text-anchor',({left:'start',center:'middle',right:'end'})[String(val(n,'alignment','left-baseline')).split('-')[0]]||'start');set('font-weight',String(val(n,'font','')).includes('Bold')?'bold':null);}
  }
}
if(typeof module!=='undefined')module.exports={SvgRenderer,pathData};
