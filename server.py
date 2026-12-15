"""Local read-only FlightGear viewer, experimental HTTP polling."""
import argparse, json, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.request import urlopen
from urllib.parse import quote
from pathlib import Path
from renderer import render, children, val

HTML=Path(__file__).with_name('index.html').read_bytes()

def get(base,path,depth):
    with urlopen(base+'/json'+quote(path,safe='/')+'?d='+str(depth),timeout=5) as response:
        return json.load(response)

def find_pfd(base):
    root=get(base,'/canvas',3)
    for group in children(root,'by-index'):
        for texture in children(group,'texture'):
            if val(texture,'name')=='PFD' and val(texture,'status')==0:
                return texture['path']
    raise RuntimeError('No active PFD Canvas found')

def main():
    p=argparse.ArgumentParser(); p.add_argument('--host',default='127.0.0.1'); p.add_argument('--port',type=int,default=7777); p.add_argument('--viewer-port',type=int,default=8765); p.add_argument('--snapshot',type=Path); args=p.parse_args()
    base=f'http://{args.host}:{args.port}'
    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path=='/': return self.send(200,'text/html; charset=utf-8',HTML)
            if self.path!='/pfd.svg': return self.send(404,'text/plain',b'Not found')
            try:
                root=json.loads(args.snapshot.read_text(encoding='utf-8-sig')) if args.snapshot else get(base,find_pfd(base),20)
                if val(root,'name')!='PFD': raise RuntimeError('Canvas changed; retrying')
                self.send(200,'image/svg+xml',render(root).encode())
            except Exception as e: self.send(503,'text/plain; charset=utf-8',str(e).encode())
        def send(self,status,mime,data):
            self.send_response(status); self.send_header('Content-Type',mime); self.send_header('Content-Length',str(len(data))); self.send_header('Cache-Control','no-store'); self.end_headers(); self.wfile.write(data)
        def log_message(self,*args): pass
    address=('127.0.0.1',args.viewer_port)
    print(f'Open http://127.0.0.1:{args.viewer_port} (Ctrl+C to stop)',flush=True)
    with ThreadingHTTPServer(address,Handler) as server:
        try: server.serve_forever()
        except KeyboardInterrupt: pass
if __name__=='__main__': main()
