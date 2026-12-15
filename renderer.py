"""Experimental FlightGear Canvas to SVG converter. MIT."""
import json, sys, re, math
from xml.etree import ElementTree as E
from pathlib import Path

def children(n,k): return sorted((x for x in n.get('children',[]) if x['name']==k),key=lambda x:x['index'])
def val(n,k,default=None): return next((x.get('value',default) for x in children(n,k)),default)
def nums(n,k): return [float(x['value']) for x in children(n,k)]
def pathdata(n):
    ops={0:('Z',0),2:('M',2),4:('L',2),6:('H',1),8:('V',1),10:('Q',4),12:('C',6),14:('T',2),16:('S',4),18:('A',5),20:('A',5),22:('A',5),24:('A',5)}
    coords=iter(nums(n,'coord')); out=[]
    for raw in nums(n,'cmd'):
        code=int(raw); op,count=ops[code&~1]; v=[next(coords) for _ in range(count)]
        if op=='A': v=v[:3]+[int((code&~1)>=22),int((code&~1) in (20,24))]+v[3:]
        out.append((op.lower() if code&1 else op)+' '+' '.join(map(str,v)))
    return ' '.join(out)
def render(root):
    size=nums(root,'view') or nums(root,'size'); svg=E.Element('svg',xmlns='http://www.w3.org/2000/svg',viewBox=f'0 0 {size[0]} {size[1]}'); E.SubElement(svg,'rect',width=str(size[0]),height=str(size[1]),fill='black'); defs=E.SubElement(svg,'defs'); count=0
    def visit(n,parent):
        nonlocal count
        if val(n,'visible',True) in (False,0,'false','0'):return
        kind=n['name']; tag={'group':'g','path':'path','text':'text'}[kind]; el=E.SubElement(parent,tag)
        transforms=[]
        for tf in children(n,'tf'):
            m=nums(tf,'m')
            if len(m)==6:transforms.append('matrix('+ ' '.join(map(str,m))+')')
        if transforms:el.set('transform',' '.join(transforms))
        for k in ('fill','fill-opacity','stroke','stroke-width','stroke-opacity','stroke-linecap','stroke-linejoin','stroke-dasharray'):
            v=val(n,k)
            if v is not None:el.set(k,str(v))
        clip=val(n,'clip')
        if clip:
            a=re.findall(r'-?\d+(?:\.\d+)?',clip)
            if len(a)==4:
                t,r,b,l=map(float,a); count+=1; cid=f'clip{count}'; cp=E.SubElement(defs,'clipPath',id=cid); E.SubElement(cp,'rect',x=str(l),y=str(t),width=str(max(0,r-l)),height=str(max(0,b-t))); el.set('clip-path',f'url(#{cid})')
        if kind=='path':el.set('d',pathdata(n))
        elif kind=='text':
            el.text=str(val(n,'text','')); el.set('font-size',str(val(n,'character-size',24))); el.set('font-family','Arial, Liberation Sans, sans-serif'); el.set('text-anchor',{'left':'start','center':'middle','right':'end'}.get(str(val(n,'alignment','left-baseline')).split('-')[0],'start'))
            if 'Bold' in str(val(n,'font','')):el.set('font-weight','bold')
        else:
            for ch in n.get('children',[]):
                if ch['name'] in ('group','path','text'):visit(ch,el)
    for n in children(root,'group'):visit(n,svg)
    return E.tostring(svg,encoding='unicode')
if __name__=='__main__':
    Path(sys.argv[2]).write_text(render(json.loads(Path(sys.argv[1]).read_text(encoding='utf-8-sig'))),encoding='utf-8')
