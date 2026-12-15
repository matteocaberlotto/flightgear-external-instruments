# FlightGear External Instruments — 0.5.0-alpha
Experimental read-only PFD viewer. Python 3.10+ and a modern browser; no additional packages. No FlightGear or aircraft modifications.

## Recommended: Alpha 5 panel on Windows

Start FlightGear with HTTP port 7777 and power the instruments. Double-click `start-panel.cmd` (Python 3.10+ already used for Alpha 1), or run `py -3 launcher.py`. Open http://127.0.0.1:8766/panel.html if the browser does not open automatically. Discovery starts on page load; click Discover after changing aircraft or powering instruments. Select any two active Canvas textures and a layout. Preferences are stored locally per aircraft using Canvas name and occurrence, not numerical index. Duplicate names are ordered by index; captain/FO identification is not guaranteed. Internal textures are labelled, not hidden. H toggles controls. Dual layout has 10 px outer padding and 14 px gap.

Alternatively open `panel.html` directly; discovery requires browser permission for cross-origin localhost HTTP requests. If blocked, use the launcher or Manual indices. The launcher binds to loopback and proxies only two fixed read-only metadata requests. Rendering and live updates still use direct WebSockets, not Python. No additional packages.

Discovery is performed at startup and on demand, not continuously. Aircraft switches require Discover; unsupported Canvas element types may still be missing. Browser storage may be unavailable in file mode.

## Legacy HTTP viewer
Start FlightGear with `--httpd=7777`, load the 737-800YV and power the instruments. In PowerShell, from this directory:

```powershell
py -3 server.py
```
Open http://127.0.0.1:8765 and press F11 for fullscreen. Stop the server with Ctrl+C. Optional `--host`, `--port`, `--viewer-port` flags. Offline test: `py -3 server.py --snapshot PATH_TO_JSON`.

## Limitations
The legacy HTTP viewer is an HTTP polling proof of concept. It reads the full Canvas approximately twice per second (large payloads; do not use for prolonged flight if it slows the simulator). The first active Canvas named PFD is selected; captain-side disambiguation is not implemented. Fonts, clipping, transform ordering and visibility may differ from FlightGear. No ND yet. The browser hides stale instruments on request failure. Local viewer listens on loopback only. Keep the FlightGear HTTP interface off untrusted networks. Simulator use only.

Future: JavaScript renderer and incremental WebSocket updates after verifying the protocol. Source intended for MIT; retain existing repository LICENSE.

## WebSocket investigation (`feature/websocket`)

The existing HTTP viewer is unchanged. The directories under `src/` contain the WebSocket renderer. The profile is descriptive only and is not loaded by the current viewer.

1. Start FlightGear with the 737-800YV and powered instruments, using port 7777.
2. Open `tools/websocket-probe.html` in Chrome or Edge on the simulator PC.
3. Click **Start capture**, change speed/altitude/attitude for a few seconds, then click **Stop and save JSON**. The endpoint is experimental; connection failures are useful diagnostic results too.
4. Move the downloaded `websocket-test.json` into `diagnostics/` and inspect it before committing. Do not include credentials or unrelated data. Commit only the intended capture and push the feature branch.

The probe may automatically stop at its capture limit. If a browser blocks WebSocket connections from a local file, serve the repository with `py -3 -m http.server 8766 --bind 127.0.0.1` and open `http://127.0.0.1:8766/tools/websocket-probe.html` instead.

## Layout

- Root Python and HTML files: working HTTP baseline.
- `tools/`: standalone diagnostics.
- `diagnostics/`: reviewed captures, added manually.
- `profiles/`: aircraft discovery metadata (future integration).
- `src/connection`, `src/canvas`, `src/renderer`, `src/application`: WebSocket client modules.
- `tests/`: baseline smoke tests.

Keep the original repository LICENSE; this archive intentionally does not replace it. No aircraft snapshots, credentials or Git metadata are included.

## Alpha 2 — experimental WebSocket viewer

Keep the original HTTP viewer as a baseline. Start FlightGear with the 737-800YV and HTTP port 7777; open `websocket.html` locally in Chrome or Edge. No Python or install required. The endpoint defaults to Canvas texture[3]; check the correct index when switching aircraft. H hides controls; Fullscreen enters fullscreen. Disconnect clears the display. Stale data is hidden after two seconds without messages (even if the aircraft is static). The status shows total payload and messages. The first snapshot builds the SVG; subsequent value changes update only affected graphical elements. Structural changes rebuild the SVG. Removal handling is provisional, since no removals were present in the capture. Rendering retains Alpha 1 approximations (clipping, transforms and fonts). This is simulation-only software.

Offline protocol replay (Node.js, no dependencies):

    node tests/replay.cjs diagnostics/websocket-test.json

The capture is intentionally not bundled. Browser and live connection still need Windows validation.

## Alpha 3.1 — clipping reference frames

Open `websocket.html` exactly as for Alpha 2. The WebSocket transport, property mirror and HTTP baseline are unchanged. SVG clip rectangles now use inverse transforms to anchor GLOBAL clips in Canvas coordinates (default), PARENT clips in parent coordinates, and LOCAL clips in element coordinates. Ancestor transform updates recompute descendant clips. Rectangle order is top, right, bottom, left.

Run `node tests/clipping.cjs` and the existing replay test. The tests verify affine cancellation, rectangle dimensions and ancestor updates. Text metrics, drawing order and other rendering differences remain outside this iteration. Live Windows validation is required.

## Alpha 3.2 — affine transform composition

SimGear applies indexed transforms with OSG row-vector post-multiplication. SVG uses column vectors, so the equivalent composed matrix is built in reverse multiplication order. The same matrix is used by SVG and clipping calculations; disabled transforms are skipped. The implementation is generic and does not change the WebSocket protocol, sibling drawing order, text metrics or HTTP baseline. Six-component affine matrix transforms are supported as before; other transform encodings are not implemented in this iteration.

Source reference: https://github.com/FlightGear/simgear/blob/next/simgear/canvas/elements/CanvasElement.cxx (Element::updateMatrix).

Run `node tests/transforms.cjs`, `node tests/clipping.cjs`, and the replay test. All passed with the supplied 20-frame capture. Live browser verification is still required. Test text positions, speed/altitude rolling digits, compass, and the horizon during bank. Font differences are intentionally deferred.

## Alpha 4 — Navigation Display and dual panel

Open `panel.html` in Chrome/Edge with FlightGear running on port 7777. Select PFD + ND, PFD only or ND only. The two ND indices (6 and 7) were observed in the 737-800YV Canvas inventory; captain/first-officer assignment is not verified. H toggles the toolbar, and Fullscreen fills the monitor. Each visible instrument has a separate local WebSocket and SVG document, preventing clip-path ID collisions; hidden instruments are unloaded. Routine embedded status counters are hidden but connection errors and stale messages remain visible. `websocket.html` still defaults to PFD; use `websocket.html?texture=6&label=ND` for a standalone ND.

The Alpha 3.2 renderer, property mirror and WebSocket transport are unchanged. Only the original PFD recording was available for replay. ND-specific element types (e.g. images) may not yet be rendered. Live ND fidelity and dual-panel performance remain unverified. No automatic discovery or aircraft modifications. Run `node tests/panel.cjs` alongside previous tests.
