# FlightGear External Instruments — 0.1.0-alpha.1
Experimental read-only PFD viewer. Python 3.10+ and a modern browser; no additional packages. No FlightGear or aircraft modifications.

## Run on Windows
Start FlightGear with `--httpd=7777`, load the 737-800YV and power the instruments. In PowerShell, from this directory:

```powershell
py -3 server.py
```
Open http://127.0.0.1:8765 and press F11 for fullscreen. Stop the server with Ctrl+C. Optional `--host`, `--port`, `--viewer-port` flags. Offline test: `py -3 server.py --snapshot PATH_TO_JSON`.

## Limitations
This is an HTTP polling proof of concept, not the planned WebSocket renderer. It reads the full Canvas approximately twice per second (large payloads; do not use for prolonged flight if it slows the simulator). The first active Canvas named PFD is selected; captain-side disambiguation is not implemented. Fonts, clipping, transform ordering and visibility may differ from FlightGear. No ND yet. The browser hides stale instruments on request failure. Local viewer listens on loopback only. Keep the FlightGear HTTP interface off untrusted networks. Simulator use only.

Future: JavaScript renderer and incremental WebSocket updates after verifying the protocol. Source intended for MIT; retain existing repository LICENSE.
