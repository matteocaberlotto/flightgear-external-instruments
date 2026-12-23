"""Serve the panel and two fixed, read-only FlightGear inventory endpoints."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import urlopen
import webbrowser

ROOT = Path(__file__).resolve().parent
ROUTES = {'/fg-json/canvas?d=3': '/json/canvas?d=3',
          '/fg-json/sim/aircraft?d=0': '/json/sim/aircraft?d=0'}

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)
    def do_GET(self):
        if self.path in ROUTES:
            try:
                with urlopen('http://127.0.0.1:7777'+ROUTES[self.path], timeout=5) as r:
                    data=r.read(2_000_001)
                if len(data)>2_000_000: raise ValueError('Inventory too large')
            except Exception:
                self.send_error(503, 'FlightGear inventory unavailable'); return
            self.send_response(200); self.send_header('Content-Type','application/json'); self.send_header('Cache-Control','no-store'); self.send_header('Content-Length',str(len(data))); self.end_headers(); self.wfile.write(data); return
        # Only serve the application, never Git metadata, diagnostics or arbitrary files.
        if self.path.split('?')[0] not in ('/panel.html','/websocket.html') and self.path.split('?')[0] not in ASSETS:
            self.send_error(404); return
        super().do_GET()
    def end_headers(self):
        # Revalidate updated UI code when switching versions.
        if self.path.split('?')[0] in ('/panel.html','/websocket.html') or self.path.split('?')[0] in ASSETS:
            self.send_header('Cache-Control','no-cache')
        super().end_headers()
    def do_HEAD(self): self.send_error(405)

ASSETS = {'/'+p.relative_to(ROOT).as_posix() for p in (ROOT/'src').rglob('*.js')}
if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',8766),Handler) as server:
        url='http://127.0.0.1:8766/panel.html'
        print(url+' (Ctrl+C to stop)',flush=True)
        webbrowser.open(url)
        try: server.serve_forever()
        except KeyboardInterrupt: pass
