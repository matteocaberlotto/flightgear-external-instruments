# FlightGear External Instruments — 0.7.0-alpha-map-preview

Read-only external viewer for FlightGear **Canvas-based** instruments. Simulator use only. No changes to FlightGear or aircraft; native browser SVG and incremental WebSocket updates. MIT: retain the existing repository LICENSE.

## Start

Enable FlightGear HTTP on port 7777 and power the instruments. Open `panel.html` in Chrome/Edge. If browser restrictions block HTTP discovery, double-click `start-panel.cmd` or run `py -3 launcher.py` (Python 3.10+; no packages). Open http://127.0.0.1:8766/panel.html if needed. The launcher binds to loopback and proxies only fixed read-only inventory endpoints; the browser connects directly to the simulator via WebSocket.

- **Discover** after changing aircraft or powering instruments. Discovery runs on startup and on demand, not continuously.
- Choose one or two instruments independently. **None** leaves a slot empty. Use **Manual indices** if discovery is unavailable.
- Service canvases (Tooltip and SymbolCache) are hidden by default. Enable **Service canvases** to inspect them. Other names are not filtered by guesswork.
- Preferences are saved per aircraft in browser storage, by name and occurrence rather than index. Duplicate names are ordered by index; captain/FO identification is not guaranteed. Storage may be unavailable in file mode.
- **Reconnect** reloads the selected instruments; **Discover** also refreshes the inventory. H toggles controls; Fullscreen fills the monitor. Dual layout retains 10 px padding and 14 px gap.
- The standalone `websocket.html` remains available, e.g. `websocket.html?texture=6&label=ND`.

## Stability behavior

A quiet WebSocket can mean the Canvas is static. After two seconds without updates, retain the last received frame with an explicit notice. This is not a guarantee of freshness. A known disconnect/error blanks the instrument; reconnect manually. An absent initial Canvas snapshot times out after ten seconds. Obsolete socket callbacks cannot clear a newer session. Failed discovery clears the old selection instead of presenting it as current; rescan or use manual indices. No automatic reconnect across aircraft changes, since texture indices can change.

## ND map preview

The SVG renderer now traverses Canvas `map` containers, including visibility, transforms, clipping and layer z-index. Already projected coordinates are used directly; no geographic projection or navigation database is implemented. Verified by replaying the supplied A320 ND1 capture (77 frames; 28,663 initial property nodes) and rendering an offline SVG preview. Waypoint labels and route geometry are visible. Cached symbol images (`canvas://`) are still unsupported, and airport visibility was disabled in the supplied capture; live simulator validation is pending.

## Compatibility

User-reported live validation: 737-800YV PFD/ND, A320, A330, MD-11. The standard 777 inventory contains two ND and one MFD Canvas, but no named PFD. Legacy XML/texture instruments are outside the scope of this renderer. Other aircraft and Canvas element types require individual validation. The WebSocket transport is unchanged from 0.6.0-alpha. This preview extends the property mirror and SVG renderer to support map containers.

## Tests

From the repository root, with Node.js available:

    node tests/panel.cjs
    node tests/live.cjs
    node tests/clipping.cjs
    node tests/transforms.cjs
    node tests/map.cjs
    node tests/discovery.cjs PATH_TO_CANVAS_JSON
    node tests/replay.cjs PATH_TO_WEBSOCKET_TEST_JSON
    python -m unittest discover -s tests

The two capture-based tests require the previously recorded 737 inventory and WebSocket capture (not bundled). The live session tests use simulated socket and DOM objects, not a real browser. Inspect diagnostic captures before committing; never include credentials. `tools/websocket-probe.html` is the standalone recording tool.

## Security and limitations

Keep FlightGear HTTP off untrusted networks. No remote access or simulator writes are implemented. Rendering supports a subset of Canvas elements; removal behavior remains preliminary. No legacy instrument renderer. Browser and simulator integration must be tested on Windows.

## Legacy HTTP viewer
Start FlightGear with `--httpd=7777`, load the 737-800YV and power the instruments. In PowerShell, from this directory:

```powershell
py -3 server.py
```
Open http://127.0.0.1:8765 and press F11 for fullscreen. Stop the server with Ctrl+C. Optional `--host`, `--port`, `--viewer-port` flags. Offline test: `py -3 server.py --snapshot PATH_TO_JSON`.


The HTTP viewer is a historical polling baseline, not the recommended live implementation.
