/* SVG renderer, matching the experimental HTTP renderer's conventions. */
const canvasRef=typeof module!=='undefined'?require('../canvas/references.js').canvasReference:canvasReference;
const NS='http://www.w3.org/2000/svg';
const kids=(n,k)=>n.children.filter(x=>x.name===k).sort((a,b)=>a.index-b.index);
const val=(n,k,d)=>kids(n,k)[0]?.value??d;
const nums=(n,k)=>kids(n,k).map(x=>Number(x.value));
const pathOps={0:['Z',0],2:['M',2],4:['L',2],6:['H',1],8:['V',1],10:['Q',4],12:['C',6],14:['T',2],16:['S',4],18:['A',5],20:['A',5],22:['A',5],24:['A',5]};
class PathDataError extends Error{
  constructor(message){super(message);this.name='PathDataError';}
}
function pathProperties(n,key){
  const properties=kids(n,key);
  // A dynamic list can be received over several mirror frames. Never
  // collapse holes in the indexed arrays into a different geometry.
  if(properties.some((p,i)=>p.index!==i||p.value===null||p.value===undefined||p.value===''||!Number.isFinite(Number(p.value))))
    throw new PathDataError('Incomplete or invalid '+key+' array');
  return properties.map(p=>Number(p.value));
}
function pathData(n){
  const commands=pathProperties(n,'cmd'),coords=pathProperties(n,'coord');
  let pos=0;const segments=[];
  for(const code of commands){
    const base=code&~1;
    const [op,count]=Number.isInteger(code)&&code>=0&&code<=25?pathOps[base]||[]:[];
    if(!op)throw new PathDataError('Unsupported path command '+code);
    if(pos+count>coords.length)throw new PathDataError('Incomplete coordinates for path command '+code);
    let v=coords.slice(pos,pos+=count);
    if(op==='A')v=[...v.slice(0,3),Number(base>=22),Number(base===20||base===24),...v.slice(3)];
    segments.push((code&1?op.toLowerCase():op)+' '+v.join(' '));
  }
  // Trailing coordinates can be leftover capacity; only consume those
  // required by the command list, as the previous renderer did.
  return segments.join(' ');
}
const I=[1,0,0,1,0,0];
function mul(a,b){return [a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];}
function inverse(m){const [a,b,c,d,e,f]=m,det=a*d-b*c;if(!det)return null;return [d/det,-b/det,-c/det,a/det,(c*f-d*e)/det,(b*e-a*f)/det];}
const matrices=n=>kids(n,'tf').filter(t=>![false,0,'false','0'].includes(val(t,'enabled',true))).map(t=>nums(t,'m')).filter(m=>m.length===6);
// OSG applies transforms in index order to row vectors; SVG uses column vectors.
const matrix=n=>matrices(n).reduce((acc,m)=>mul(m,acc),I);
const svgMatrix=m=>'matrix('+m.join(' ')+')';
const tags={group:'g',map:'g',path:'path',text:'text',image:'g'};
const isContainer=n=>n.name==='group'||n.name==='map';
const drawable=n=>n.type==='-'&&Object.hasOwn(tags,n.name);
const ordered=n=>n.children.filter(drawable).sort((a,b)=>Number(val(a,'z-index',0))-Number(val(b,'z-index',0)));

class SvgRenderer {
  constructor(svg,resolve=()=>null,shared=null,prefix=''){
    this.svg=svg;this.resolve=resolve;this.shared=shared;this.prefix=prefix;this.elements=new Map();this.serial=0;
  }
  nextId(kind){return this.prefix+kind+(++this.serial);}
  atlas(path){
    const root=this.resolve(path);if(!root)return null;
    const registry=this.registry;
    const cached=registry.atlases.get(path);
    if(cached)return cached.building?null:cached;
    const size=nums(root,'size'),view=nums(root,'view');
    if(size.length!==2||!size.every(v=>Number.isFinite(v)&&v>0))return null;
    const bounds=view.length===2&&view.every(v=>Number.isFinite(v)&&v>0)?view:size;
    const id='atlas'+(++registry.serial);
    const atlas={id,size,view:bounds,building:true};registry.atlases.set(path,atlas);
    const g=this.make('g',registry.defs);g.setAttribute('id',id);g.setAttribute('fill','none');
    const renderer=new SvgRenderer(g,this.resolve,registry,id+'-');
    renderer.build(root);atlas.building=false;return atlas;
  }
  updateImage(entry){
    const {n,e}=entry;
    const path=canvasRef(val(n,'src',''));
    const atlas=path?this.atlas(path):null;
    const size=nums(n,'size'),source=kids(n,'source')[0];
    if(!atlas||size.length!==2||!size.every(v=>Number.isFinite(v)&&v>0)){
      if(entry.image)entry.image.group.setAttribute('display','none');return;
    }
    const [tw,th]=atlas.size,[vw,vh]=atlas.view;
    const normalized=![false,0,'false','0'].includes(source?val(source,'normalized',true):true);
    const l=Number(source?val(source,'left',0):0)*(normalized?tw:1);
    const r=Number(source?val(source,'right',normalized?1:tw):1)*(normalized?tw:1);
    const t=Number(source?val(source,'top',0):0)*(normalized?th:1);
    const b=Number(source?val(source,'bottom',normalized?1:th):1)*(normalized?th:1);
    // Canvas texture source rectangles use the GL bottom-left origin.
    const x=l*vw/tw,y=(th-b)*vh/th,w=(r-l)*vw/tw,h=(b-t)*vh/th;
    if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0){
      if(entry.image)entry.image.group.setAttribute('display','none');return;
    }
    if(!entry.image){
      const cp=this.make('clipPath',this.defs);const id=this.nextId('imageclip');
      cp.setAttribute('id',id);cp.setAttribute('clipPathUnits','userSpaceOnUse');
      const rect=this.make('rect',cp),group=this.make('g',e),use=this.make('use',group);
      group.setAttribute('clip-path','url(#'+id+')');entry.image={rect,group,use};
    }
    const {rect,group,use}=entry.image;
    group.removeAttribute('display');
    for(const [k,v] of Object.entries({x:0,y:0,width:size[0],height:size[1]}))rect.setAttribute(k,v);
    use.setAttribute('href','#'+atlas.id);use.setAttribute('transform',svgMatrix([size[0]/w,0,0,size[1]/h,-x*size[0]/w,-y*size[1]/h]));
  }
  make(tag,parent){const e=document.createElementNS(NS,tag);parent.appendChild(e);return e;}
  build(root){const previousPathIssues=this.registry?.pathIssues;this.svg.replaceChildren();this.elements.clear();this.serial=0;const s=nums(root,'view');const size=s.length===2?s:nums(root,'size');this.svg.setAttribute('viewBox',`0 0 ${size[0]} ${size[1]}`);this.defs=this.make('defs',this.svg);this.registry=this.shared||{defs:this.defs,atlases:new Map(),serial:0,pathIssues:new Map(),previousPathIssues};for(const n of ordered(root))this.visit(n,this.svg);if(!this.shared)this.registry.previousPathIssues=null;}
  get pathIssues(){return this.registry?.pathIssues||new Map();}
  visit(n,parent){const e=this.make(tags[n.name],parent);this.elements.set(n.path,{e,n,clip:null});this.update(n);if(isContainer(n))for(const c of ordered(n))this.visit(c,e);}
  update(n){const entry=this.elements.get(n.path);if(!entry)return;const e=entry.e;const set=(k,v)=>v===undefined||v===null?e.removeAttribute(k):e.setAttribute(k,String(v));
    set('display',[false,0,'false','0'].includes(val(n,'visible',true))?'none':null);
    set('transform',svgMatrix(matrix(n))); 
    for(const k of ['fill','fill-opacity','stroke','stroke-width','stroke-opacity','stroke-linecap','stroke-linejoin','stroke-dasharray'])set(k,val(n,k));
    if(n.name==='map'&&val(n,'fill')===undefined)set('fill','none');
    this.updateClip(entry);
    // A changed ancestor transform also changes descendant global clipping.
    if(isContainer(n)) for(const [path,child] of this.elements) if(path.startsWith(n.path+'/')&&child.clip)this.updateClip(child);
    if(n.name==='path'){
      try{
        set('d',pathData(n));
        this.registry.pathIssues.delete(n.path);
      }catch(error){
        if(!(error instanceof PathDataError))throw error;
        // An incomplete path is not a valid flight indication. Hide only
        // that geometry (never retain a stale shape), and retry on the next
        // mirror update or rebuild. Keep the rest of the Canvas live.
        set('d',null);
        const previous=this.registry.pathIssues.get(n.path)||this.registry.previousPathIssues?.get(n.path);
        this.registry.pathIssues.set(n.path,{message:error.message,since:previous?.since??Date.now()});
      }
    }
    if(n.name==='image')this.updateImage(entry);
    if(n.name==='text'){e.textContent=String(val(n,'text',''));set('font-size',val(n,'character-size',24));set('font-family','Arial, Liberation Sans, sans-serif');set('text-anchor',({left:'start',center:'middle',right:'end'})[String(val(n,'alignment','left-baseline')).split('-')[0]]||'start');set('font-weight',String(val(n,'font','')).includes('Bold')?'bold':null);}
  }
  updateClip(entry){
    const {n,e}=entry;const raw=String(val(n,'clip',''));
    const match=raw.match(/^rect\(\s*(.*?)\s*\)$/i);
    const a=match?match[1].split(/[,\s]+/).map(Number):[];
    if(a.length!==4||!a.every(Number.isFinite)){e.removeAttribute('clip-path');return;}
    if(!entry.clip){const cp=this.make('clipPath',this.defs);const id=this.nextId('clip');cp.setAttribute('id',id);cp.setAttribute('clipPathUnits','userSpaceOnUse');entry.clip={cp,id,rect:this.make('rect',cp)};}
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
if(typeof module!=='undefined')module.exports={SvgRenderer,pathData,PathDataError,mul,inverse,matrix};
