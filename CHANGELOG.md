# Changelog

## 1.0.0

First stable release of the external Canvas viewer for simulator use.

- Read-only Canvas discovery and incremental PropertyTreeMirror WebSocket rendering to browser SVG.
- Independent instrument selection, single/dual layout, fullscreen and manual reconnect.
- ND map layers and referenced Canvas symbol atlases; recovery from incomplete dynamic paths.
- Independent aircraft and monitor layout profiles, automatic persistence and an explicit Save layout button with feedback.
- Local Windows launcher for HTTP inventory discovery without cross-origin requests.
- Documented use of FlightGear's built-in FG1000 debug instruments as an optional fallback for aircraft without a native Canvas PFD/MFD. No separate addon is required.

This release retains the tested 0.11.0-alpha implementation, updates its asset version and consolidates the documentation. See README for compatibility, caveats and test instructions.
