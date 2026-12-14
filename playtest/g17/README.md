# BRIDGEBOUND — G17 isolated playtest

This archive is an isolated candidate, not a published release. The original G16 web build is unchanged.

## Start locally

Extract the entire ZIP into a folder, then run from that folder:

```sh
python -m http.server 4174 --bind 127.0.0.1
```

On Windows, use `py -m http.server 4174 --bind 127.0.0.1` if Python is registered through the Python launcher. Open http://127.0.0.1:4174/bridgebound/g16-diagnostic-review.html in a WebGL-capable browser. Do not open the HTML via file://; its bundled modules require HTTP. No npm install, backend, cloud account or production data is needed for the built package.

## Playtest

G17 Open Crossing is selected by default (540 x 280); choose Gauntlets, Dual Blades or Claws, then Start. G16 is a selectable diagnostic control, not a byte-identical published build. Default camera is 14% farther than the reference. WASD/arrows or directional buttons move; automatic engagement and auto-learn earned skills are enabled by default. Manual Blessing selection is available via policy. Try at least 60 active seconds per weapon, then five minutes if comfortable; pause and export the report. Retry applies next-run controls. Focus loss pauses the run. Use Light graphics if necessary.

Feedback priorities: weight of starts/stops/reversals; weapon identity and earned follow-up; enemy hit reaction; melee spacing; map openness; camera visibility; edge foot planting. Record weapon, device/browser, observed tick or approximate active time and report JSON. Export contains gameplay metrics, selected profile, visual diagnostics and timing. Sound is opt-in.

## Provenance

CANDIDATE.json (in the archive root) records the exact implementation/review commits and owner pin manifest. The archive is intended for local review only. An automated test pass does not establish aesthetic quality or device FPS. No deployment is authorized.
