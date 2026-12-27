# Tiny Whys — Future Improvements Backlog

Items saved here wait until we measure the performance of the current changes (`footage_engine.js` shortlist & pooling updates from 2026-12-27).

---

## 1. Photorealistic AI Style for Rescued `"stock"` Beats

- **Status:** Planned (defer until after evaluating current hybrid Pixabay mix)
- **Where:** `scene_writer.js` (`STYLE_PREFIX` / `drawFallback`) and `footage_engine.js` (`rescueWithAi`)
- **Problem:** Right now, every AI fallback uses `STYLE_PREFIX = 'Clean 3D editorial science illustration, ...'`. When an everyday real-world beat planned as `"stock"` (like *"Look up at a clear blue sky on a bright day."*) falls back to AI, it renders as a 3D cartoon instead of matching the feel of real Pixabay footage.
- **Proposed change:**
  - Keep **3D editorial science illustration** for beats planned as `"ai"` (anatomy, inside-the-body processes, nerves, illusions, metaphors).
  - Add a **photorealistic vertical style** only when AI rescues a beat that was originally planned as `"stock"` (e.g., natural daylight photography, crisp 9:16 portrait framing, no text/logos/watermarks).
- **Expected look:** Real-world lines look like camera footage/movie stills and blend smoothly next to Pixabay clips; only science/explanation lines use 3D illustrations.
- **Watch out for:** Small models like `@cf/black-forest-labs/flux-2-klein-4b` can occasionally render odd hands/faces in photorealistic mode, which may trigger extra Vision retries (slightly higher neuron usage/latency).
- **How to decide when to implement:**
  1. Check the next 3–5 autopilot runs using the new `footage_engine.js` miss logs (`queries`, `hits: raw/eligible/sheet`, `top shortlist`).
  2. Confirm whether Pixabay clips are now showing up cleanly for everyday `"stock"` beats without irrelevant clips slipping in.
  3. Only add the photorealistic rescue style if rescued `"stock"` beats still happen often and clash visually next to real Pixabay footage.

---

## Guardrail: Never Regress on Irrelevant Pixabay Clips

Before and after implementing any improvement above, keep **all** of these protections intact so irrelevant stock clips (word-puns, green screens, logos, dark clips, wrong actions) do not return:

- **`chooseMoment()` final bar stays strict (`MIN_SCORE = 8`)** on real 3-frame vertical 9:16 strips — looser `SHORTLIST_MIN_SCORE = 6` applies *only* to small contact-sheet thumbnails.
- **`RULES` disqualifiers stay intact** (immediate `0–4` for green screen, countdowns/HUD, brand logos/text/watermarks, literal word-pun mismatches, dark/blurry frames, wrong body part/action).
- **Pre-filters stay intact:** `BAD_TAGS` regex and `inspectImagePixels()` (drops green screens and pitch-black/blank frames before Vision calls).
- **Post-render gate stays intact:** `quality_gate.js` inspects one rendered frame per beat; any rejected Pixabay clip goes straight to `cache.forceAi` on retry instead of retrying stock.
- **Verification check:** After changes, audit logs for any `beat N` flagged by `quality_gate.js` as a mismatch/logo/word-pun and verify `node quality_gate.js` passes. If irrelevant Pixabay clips reappear, raise `SHORTLIST_MIN_SCORE` back to `7` or tighten `chooseMoment()` before adjusting anything else.
