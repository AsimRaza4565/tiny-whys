/**
 * scene_writer.js - Chooses which lines need a drawing and has the AI draw them.
 * Videos with hand-made drawings in scenes/<id>.js use those instead.
 */

const fs = require('fs');
const path = require('path');
const { askJson } = require('./ai_client');
const { camera, ease, mix, sceneSheet } = require('./scene_engine');

const MIN_SCORE = 8;
const FALLBACK_MIN_SCORE = 7;
const MAX_DRAWINGS = 6;
const num = (v, d) => (Number.isFinite(Number(v)) && v !== null ? Number(v) : d);
const pair = (v, d) => (Array.isArray(v) && v.length === 2 ? v.map((x) => num(x, d)) : null);

/** Turns the AI's layer list into a scene function. */
function layeredScene(spec) {
  const layers = spec.layers.map((l) => ({
    svg: String(l.svg), pivot: pair(l.pivot, 540) || [540, 680], move: pair(l.move, 0), scale: pair(l.scale, 1), rotate: pair(l.rotate, 0),
    opacity: pair(l.opacity, 1), from: num(l.from, 0), to: Math.max(num(l.to, 1), num(l.from, 0) + 0.05), loop: num(l.loop, 0), delay: num(l.delay, 0)
  }));
  return (p, t) => camera(1, 540, 680, `<defs>${spec.defs || ''}</defs>` + layers.map((l) => {
    const k = l.loop > 0 ? ((t + l.delay) % l.loop) / l.loop : ease(p, l.from, l.to);
    const [x, y] = l.pivot;
    const at = (range, rest) => (range ? mix(range[0], range[1], k) : rest);
    const move = l.move ? l.move.map((d) => (d * k).toFixed(1)).join(' ') : '0 0';
    return `<g opacity="${at(l.opacity, 1).toFixed(3)}" transform="translate(${move}) translate(${x} ${y}) rotate(${at(l.rotate, 0).toFixed(2)}) scale(${at(l.scale, 1).toFixed(3)}) translate(${-x} ${-y})">${l.svg}</g>`;
  }).join(''));
}

/** Only plain shapes: no scripts, outside files or embedded images. */
function checkSpec(spec) {
  if (!Array.isArray(spec?.layers) || spec.layers.length < 3) return 'Need at least 3 layers.';
  if (spec.layers.length > 40) return 'Use at most 40 layers.';
  const all = [spec.defs || '', ...spec.layers.map((l) => l.svg)].join(' ');
  return /<(script|image|foreignObject|style|animate|text)\b|href=|url\((?!['"]?#)/i.test(all) ? 'Use only SVG shapes, gradients and blur; no text, images or links.' : '';
}

async function planDrawings(beats) {
  const r = await askJson(`A science Short shows one picture per spoken line:
${beats.map((b, i) => `${i + 1}. ${b.text}`).join('\n')}

Most lines use real stock footage. Choose the lines that explain something a camera CANNOT film (inside the body, molecules, nerves, gas in dough, sound waves), where a simple animated drawing would make the viewer understand at once. Never choose line 1 or the last line, and at most ${MAX_DRAWINGS} lines.
For each, describe the drawing: the objects, and what moves where. It must show exactly what the line says, with no metaphors.
Return JSON: {"drawings":[{"line":3,"idea":"..."}]}`, { temperature: 0.2 });
  const plan = {};
  for (const d of (r.drawings || []).slice(0, MAX_DRAWINGS)) {
    const line = Number(d.line);
    if (line > 1 && line < beats.length && d.idea) plan[line] = String(d.idea);
  }
  return plan;
}

const FORMAT = `The stage is 1080 wide and 1920 high. Captions cover y 1140-1320, so keep the main subject between y 200 and y 1080, LARGE and centred; the background fills the whole stage.
Style: polished modern science animation. Rich colour gradients, soft shading and highlights, clean thick outlines, a few big shapes instead of many small ones. No text.
Return JSON:
{"defs":"<linearGradient id=...> etc., optional","layers":[{"svg":"SVG shapes in stage coordinates","pivot":[x,y],"move":[dx,dy],"scale":[from,to],"rotate":[fromDeg,toDeg],"opacity":[from,to],"from":0.1,"to":0.7,"loop":0,"delay":0}]}
Layers are painted in order; the first is the background. All animation fields are optional. "from"/"to" are moments of the shot (0-1). With "loop" above 0 the animation repeats every that many seconds (for flowing particles), shifted by "delay" seconds. In JSON strings use single quotes inside the SVG.`;

/** Draws one line and returns the scene, or null if nothing good enough came out. */
async function drawLine(beat, idea, seconds, minScore = MIN_SCORE) {
  let feedback = '';
  let best = null;
  let lastProblem = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    const spec = await askJson(`Create an animated drawing for a science Short.
Spoken line: "${beat.text}"
Drawing: ${idea}

${FORMAT}${feedback}`, { temperature: 0.5, timeout: 150000 });
    let problem = checkSpec(spec);
    if (!problem) {
      try {
        const scene = layeredScene(spec);
        const r = await askJson(`Three moments (start, middle, end) of an animated drawing in a science Short, shown while the narrator says: "${beat.text}"
It should show: ${idea}
Score 0-10 as a strict art director. 9-10 = instantly clear, correct and professional. 7 = understandable but amateur. 0-5 = confusing, ugly, broken, nearly empty or scientifically wrong.
Return JSON: {"score":0,"fix":"the most important things to improve"}`, { images: [await sceneSheet(scene, seconds)], temperature: 0.1 });
        const score = Number(r.score) || 0;
        if (score >= MIN_SCORE) return { scene, score };
        if (score >= minScore && (!best || score > best.score)) best = { scene, score };
        problem = `Scored ${score}/10. ${r.fix || ''}`;
      } catch (e) {
        problem = `It could not be used: ${e.message}`;
      }
    }
    lastProblem = problem;
    feedback = `\n\nYour previous version was rejected: ${problem}\nImprove it. Previous version: ${JSON.stringify(spec).slice(0, 12000)}`;
  }
  if (best) return best;
  console.warn(`  [draw] skipped "${beat.text}": ${lastProblem}`);
  return null;
}

/** Fallback animated drawing when stock footage cannot capture a non-hook line. */
async function drawFallback(beat, prevBeat, nextBeat, seconds) {
  const ctx = [prevBeat?.text && `Previous line: "${prevBeat.text}"`, `Current line: "${beat.text}"`, nextBeat?.text && `Next line: "${nextBeat.text}"`].filter(Boolean).join('\n');
  const r = await askJson(`Stock footage could not illustrate this spoken line in a science Short:
${ctx}
Wanted on screen: ${beat.visual}

Describe a clear, concrete animated drawing (objects and what moves where) that literally shows what this line means to someone watching without sound. No metaphors, no text.
Return JSON: {"idea":"..."}`, { temperature: 0.3 });
  return r?.idea ? drawLine(beat, String(r.idea), seconds, FALLBACK_MIN_SCORE) : null;
}

/** Returns a function that gives the drawing for a line, or null when the line should use footage. */
async function planScenes(videoId, beats, cache = {}) {
  const file = path.join(__dirname, 'scenes', `${videoId}.js`);
  if (fs.existsSync(file)) {
    const scenes = require(file);
    return async (line) => (scenes[line] ? { scene: scenes[line], score: 10 } : null);
  }
  cache.drawingPlan = cache.drawingPlan || await planDrawings(beats);
  cache.drawTried = cache.drawTried || new Set();
  const plan = cache.drawingPlan;
  return async (line, seconds) => {
    if (!plan[line] || cache.drawTried.has(line)) return null;
    const drawn = await drawLine(beats[line - 1], plan[line], seconds);
    cache.drawTried.add(line);
    return drawn;
  };
}

module.exports = { planScenes, drawFallback, layeredScene, checkSpec };
