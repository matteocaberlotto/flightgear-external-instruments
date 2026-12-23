# FlightGear External Instruments — 1.0.0

Read-only external viewer for FlightGear **Canvas-based** instruments. Simulator use only. No changes to FlightGear or aircraft; native browser SVG and incremental WebSocket updates. MIT: retain the existing repository LICENSE.

## Start

1. Enable FlightGear HTTP on port 7777 (`--httpd=7777` or the equivalent launcher setting) and power the aircraft instruments.
2. On the Windows simulator PC, double-click `start-panel.cmd` or run `py -3 launcher.py` from PowerShell in the repository directory (Python 3.10+; no additional packages).
3. Open http://127.0.0.1:8766/panel.html in Chrome or Edge if it does not open automatically.

The launcher binds to loopback and proxies only fixed read-only inventory endpoints; the browser connects directly to FlightGear via WebSocket. Opening `panel.html` directly as a file is also supported where browser discovery and storage restrictions allow it. The local launcher is recommended for consistent layout persistence.

If discovery returns HTTP 503, check that http://127.0.0.1:7777/json is reachable on the simulator PC. Run the launcher in native Windows Python rather than WSL: WSL loopback is not necessarily the Windows host, even if FlightGear is accessible from the Windows browser.

- **Discover** after changing aircraft or powering instruments. Discovery runs on startup and on demand, not continuously.
- Choose one or two instruments independently. **None** leaves a slot empty. Use **Manual indices** if discovery is unavailable.
- Service canvases (Tooltip and SymbolCache) are hidden by default. Enable **Service canvases** to inspect them. Other names are not filtered by guesswork.
- Preferences are saved independently per aircraft **and monitor profile** in browser storage, by name and occurrence rather than index. Duplicate names are ordered by index; captain/FO identification is not guaranteed. Storage may be unavailable in file mode.
- Existing single-monitor preferences are read as Monitor 1 until it is saved in the new format. Monitor 2 starts independent. No old preference is deleted.
- **Reconnect** reloads the selected instruments; **Discover** also refreshes the inventory. H toggles controls; Fullscreen fills the monitor. Dual layout retains 10 px padding and 14 px gap.
- The standalone `websocket.html` remains available, e.g. `websocket.html?texture=6&label=ND`.

## Two physical monitors

Open two browser windows (not just two tabs in the same window) using the same
browser profile and local server. Assign Monitor 1 in the first window and
Monitor 2 in the second using the toolbar. Move each window to its physical
screen and set its instruments, single/dual layout, and service-canvas option.
Each selection is saved separately per aircraft. The toolbar reports the profile
and aircraft, whether a stored layout was restored, and any storage failure.
Use **Save layout** to explicitly save even an unchanged selection; successful
writes are immediately read back. Switching the monitor profile loads the
other layout without a page reload where the browser supports URL replacement. The monitor selector is a
logical profile number, not OS-level screen detection. It is encoded in the URL:

- http://127.0.0.1:8766/panel.html?monitor=1
- http://127.0.0.1:8766/panel.html?monitor=2

Use the same exact host (127.0.0.1, not localhost) and browser profile for both windows; file URLs, private sessions and different hosts may have separate storage. Bookmark both URLs and reopen the same two windows when needed. Fullscreen is
per window. Using the same monitor number in two windows intentionally shares
preferences. Discover again after the aircraft/FG1000 initializes. The browser
does not automatically position windows on physical monitors.

## Stability behavior

A quiet WebSocket can mean the Canvas is static. After two seconds without updates, retain the last received frame with an explicit notice. This is not a guarantee of freshness. A known disconnect/error blanks the instrument; reconnect manually. An absent initial Canvas snapshot times out after ten seconds. Obsolete socket callbacks cannot clear a newer session. Failed discovery clears the old selection instead of presenting it as current; rescan or use manual indices. No automatic reconnect across aircraft changes, since texture indices can change.

## Dynamic path resilience

Canvas paths may be incomplete while map layers are regenerated (for example while toggling ND waypoint/airport layers). The renderer validates indexed command and coordinate lists, suppresses only incomplete/unsupported path geometry, and automatically retries it when the mirror updates. It never keeps stale path geometry. Persistent path issues are reported in the status bar (hover for the property path); the remaining instrument stays live. Unknown commands remain unsupported. Synthetic regression tests reproduce a MoveTo command arriving before its coordinates, including out-of-order creation and deletion. The prior 77-frame A320 ND replay resolves all 78 cached image references without path issues. Live waypoint-layer switching was subsequently reported working by the user.

## ND map and cached symbols

The renderer traverses Canvas `map` containers, including visibility, transforms, clipping and layer z-index. Already projected coordinates are used directly; no geographic projection or navigation database is implemented.

Canvas `image` nodes with local `canvas://by-index/texture[n]` sources are rendered from the referenced Canvas via a separate read-only PropertyTreeMirror WebSocket connection. Each referenced Canvas is rendered once as an SVG atlas and reused through SVG references with individual source rectangles, scaling and clipping. Normalized and pixel source rectangles are supported, including the bottom-origin source coordinates observed in the A320 capture. References are discovered automatically, deduplicated and limited to 16 per instrument; cycles are not rendered recursively. Independent model streams prevent numeric property ID collisions. Dependencies are closed on reconnect, disconnect or removal. Missing snapshots time out after ten seconds and failed dependencies are reported without blanking the rest of the display. Reconnect to retry.

Offline validation: A320 ND1 capture (77 frames; 28,663 initial property nodes) and its SymbolCache capture (48 properties). All 78 image references resolved to a single atlas; rendered preview includes original magenta fix symbols, labels and route. Airports and radio navaids were switched off in this capture, so the replay does not validate those layers. Arbitrary raster-file images, opaque backgrounds of nested Canvas textures, and image-specific tint effects are not covered.

## Compatibility

Native Canvas instruments are preferred wherever available. User-reported live validation includes A320, A330, MD-11 and 737-800YV. The standard Boeing 777 inventory exposes two ND canvases and an MFD, but does not expose a native PFD Canvas. Other aircraft, including different versions of the same model, may expose a different inventory.

### FG1000 fallback for aircraft without a native Canvas

FlightGear can create its own generic FG1000 instruments through the simulator's debug/development tools.

1. Open FlightGear's Debug menu and enable the development extensions if the FG1000 entries are not visible (menu labels may vary by version).
2. Open **FG1000 PFD** and, if desired, **FG1000 MFD**.
3. Press **Discover** in the external panel and select the newly available Canvas by name. Use native aircraft canvases for the remaining slots wherever possible.
4. Save the layout for the current aircraft and monitor. In the tested setup the FG1000 Canvas remains live after closing its in-simulator window.

Repeat the FlightGear debug step when starting a session if the generic instruments are needed again. The saved browser layout does not itself create FlightGear canvases.

This is a generic fallback, not an aircraft-specific PFD/MFD: some annunciations, flap-speed bands and aircraft-specific logic may be absent or inappropriate. The fallback PFD was tested on the 777 by the user. It requires no addon, simulator patch, aircraft modification or second 3D viewport. Legacy XML/texture instruments are not decoded by this project.

## Tests

From the repository root, with Node.js available:

    node tests/panel.cjs
    node tests/panel-ui.cjs
    node tests/live.cjs
    node tests/clipping.cjs
    node tests/transforms.cjs
    node tests/map.cjs
    node tests/references.cjs
    node tests/images.cjs
    node tests/dynamic-paths.cjs
    node tests/discovery.cjs PATH_TO_CANVAS_JSON
    node tests/replay.cjs PATH_TO_WEBSOCKET_TEST_JSON [PATH_TO_REFERENCED_CANVAS_CAPTURE ...]
    python -m unittest discover -s tests

The two capture-based tests require recorded inventory and WebSocket captures (not bundled). The replay test accepts optional dependency captures following the main Canvas capture. The live session tests use simulated socket and DOM objects, not a real browser. Inspect diagnostic captures before committing; never include credentials. `tools/websocket-probe.html` is the standalone recording tool.

## Security and limitations

Keep FlightGear HTTP off untrusted networks. No remote access or simulator writes are implemented. Rendering supports a subset of Canvas elements; removal behavior remains preliminary. No legacy instrument renderer. Live integration results are user-reported; untested aircraft and Canvas elements may render differently. Not for real-world navigation or flight operations.

## Historical HTTP polling viewer
Start FlightGear with `--httpd=7777`, load the 737-800YV and power the instruments. In PowerShell, from this directory:

```powershell
py -3 server.py
```
Open http://127.0.0.1:8765 and press F11 for fullscreen. Stop the server with Ctrl+C. Optional `--host`, `--port`, `--viewer-port` flags. Offline test: `py -3 server.py --snapshot PATH_TO_JSON`.


The HTTP viewer is a historical polling baseline, not the recommended live implementation.
