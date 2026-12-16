/* SVG renderer, matching the experimental HTTP renderer's conventions. */
const NS='http://www.w3.org/2000/svg';
const kids=(n,k)=>n.children.filter(x=>x.name===k).sort((a,b)=>a.index-b.index);
const val=(n,k,d)=>kids(n,k)[0]?.value??d;
const nums=(n,k)=>kids(n,k).map(x=>Number(x.value));
function pathData(n){const ops={0:['Z',0],2:['M',2],4:['L',2],6:['H',1],8:['V',1],10:['Q',4],12:['C',6],14:['T',2],16:['S',4],18:['A',5],20:['A',5],22:['A',5],24:['A',5]};const coords=nums(n,'coord');let pos=0;return nums(n,'cmd').map(code=>{const base=code&~1;const [op,count]=ops[base]||[];if(!op||pos+count>coords.length)throw Error('Unsupported path command '+code);let v=coords.slice(pos,pos+=count);if(op==='A')v=[...v.slice(0,3),Number(base>=22),Number(base===20||base===24),...v.slice(3)];return (code&1?op.toLowerCase():op)+' '+v.join(' ');}).join(' ');}
const I=[1,0,0,1,0,0];
function mul(a,b){return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];}
function inverse(m){const [a,b,c,d,e,f]=m,det=a*d-b*c;if(!det)return null;return [d/det,-b/det,-c/det,a/det,(c*f-d*e)/det,(b*e-a*f)/det];}
const matrices=n=>kids(n,'tf').filter(t=>![false,0,'false','0'].includes(val(t,'enabled',true))).map(t=>nums(t,'m')).filter(m=>m.length===6);
// OSG applies transforms in index order to row vectors; SVG uses column vectors.
const matrix=n=>matrices(n).reduce((acc,m)=>mul(m,acc),I);
const svgMatrix=m=>'matrix('+m.join(' ')+')';
const tags={group:'g',map:'g',path:'path',text:'text'};
const isContainer=n=>n.name==='group'||n.name==='map';
const drawable=n=>n.type==='-'&&Object.hasOwn(tags,n.name);
const ordered=n=>n.children.filter(drawable).sort((a,b)=>Number(val(a,'z-index',0))-Number(val(b,'z-index',0)));

class SvgRenderer {
  constructor(svg){this.svg=svg;this.elements=new Map();this.serial=0;}
  make(tag,parent){const e=document.createElementNS(NS,tag);parent.appendChild(e);return e;}
  build(root){this.svg.replaceChildren();this.elements.clear();this.serial=0;const s=nums(root,'view');const size=s.length===2?s:nums(root,'size');this.svg.setAttribute('viewBox',`0 0 ${size[0]} ${size[1]}`);this.defs=this.make('defs',this.svg);for(const n of ordered(root))this.visit(n,this.svg);}
  visit(n,parent){const e=this.make(tags[n.name],parent);this.elements.set(n.path,{e,n,clip:null});this.update(n);if(isContainer(n))for(const c of ordered(n))this.visit(c,e);}
  update(n){const entry=this.elements.get(n.path);if(!entry)return;const e=entry.e;const set=(k,v)=>v===undefined||v===null?e.removeAttribute(k):e.setAttribute(k,String(v));
    set('display',[false,0,'false','0'].includes(val(n,'visible',true))?'none':null);
    set('transform',svgMatrix(matrix(n))); 
    for(const k of ['fill','fill-opacity','stroke','stroke-width','stroke-opacity','stroke-linecap','stroke-linejoin','stroke-dasharray'])set(k,val(n,k));
    if(n.name==='map'&&val(n,'fill')===undefined)set('fill','none');
    this.updateClip(entry);
    // A changed ancestor transform also changes descendant global clipping.
    if(isContainer(n)) for(const [path,child] of this.elements) if(path.startsWith(n.path+'/')&&child.clip)this.updateClip(child);
    if(n.name==='path')set('d',pathData(n));
    if(n.name==='text'){e.textContent=String(val(n,'text',''));set('font-size',val(n,'character-size',24));set('font-family','Arial, Liberation Sans, sans-serif');set('text-anchor',({left:'start',center:'middle',right:'end'})[String(val(n,'alignment','left-baseline')).split('-')[0]]||'start');set('font-weight',String(val(n,'font','')).includes('Bold')?'bold':null);}
  }
  updateClip(entry){
    const {n,e}=entry;const raw=String(val(n,'clip',''));
    const match=raw.match(/^rect\(\s*(.*?)\s*\)$/i);
    const a=match?match[1].split(/[,\s]+/).map(Number):[];
    if(a.length!==4||!a.every(Number.isFinite)){e.removeAttribute('clip-path');return;}
    if(!entry.clip){const cp=this.make('clipPath',this.defs);cp.setAttribute('id','clip'+(++this.serial));cp.setAttribute('clipPathUnits','userSpaceOnUse');entry.clip={cp,id:'clip'+this.serial,rect:this.make('rect',cp)};}
    const [t,r,b,l]=a;const {cp,rect}=entry.clip;
    const frame=String(val(n,'clip-frame','GLOBAL')).toUpperCase();
    let m=matrix(n);
    if(frame==='GLOBAL'||frame==='0'){
      let p=n.path;
      while(p.includes('/')){p=p.slice(0,p.lastIndexOf('/'));const parent=this.elements.get(p);if(parent)m=mul(matrix(parent.n),m);}
    }else if(frame==='LOCAL'||frame==='2')m=I;
    const inv=inverse(m);
    for(const [k,v] of Object.entries({x:l,y:t,width:inv?Math.max(0,r-l):0,height:inv?Math.max(0,b-t):0}))rect.setAttribute(k,v);
    rect.setAttribute('transform',svgMatrix(inv||I));
    e.setAttribute('clip-path',`url(#${entry.clip.id})`);
  }

}
if(typeof module!=='undefined')module.exports={SvgRenderer,pathData,mul,inverse,matrix};
