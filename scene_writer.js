/**
 * scene_writer.js - Hybrid visual planner & AI generator (Cloudflare FLUX.2 Klein 4B native 9:16 -> FLUX.1 Schnell -> SVG).
 * Videos with hand-made drawings in scenes/<id>.js use those instead.
 */

const fs = require('fs');
const path = require('path');
const { askJson } = require('./ai_client');
const { camera, ease, imagePreviewSheet, mix, sceneSheet } = require('./scene_engine');
const { recordKeyUsage, extractRateLimitHeaders, classifyQuotaError } = require('./usage_ledger');

const MIN_SCORE = 8;
const FALLBACK_MIN_SCORE = 6;
const CF_IMAGE_MIN_SCORE = 7;
const CF_RESCUE_MIN_SCORE = 6;
const MAX_CF_IMAGES = 24; // ~104 neurons/image on flux-2-klein-4b => ~2,500 neurons max (25% of 10k free/day)
const CF_PRIMARY_MODEL = '@cf/black-forest-labs/flux-2-klein-4b';
const CF_FALLBACK_MODEL = '@cf/black-forest-labs/flux-1-schnell';
const CF_WIDTH = 720;  // exact 9:16 and multiple of 16 (0.92 MP <= 1 MP minimum billing tier)
const CF_HEIGHT = 1280;
const STYLE_PREFIX = 'Clean 3D editorial science illustration, soft studio lighting, vivid natural colors, high-contrast uncluttered background, vertical 9:16 portrait framing, main subject centered in the upper two-thirds with clean empty lower third, text-free image';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const num = (v, d) => (Number.isFinite(Number(v)) && v !== null ? Number(v) : d);
const pair = (v, d) => (Array.isArray(v) && v.length === 2 ? v.map((x) => num(x, d)) : null);

function hasCloudflare(env = process.env) {
  return Boolean(String(env.CLOUDFLARE_ACCOUNT_ID || '').trim() && String(env.CLOUDFLARE_API_TOKEN || '').trim());
}

function buildCfRequest(model, prompt, { width = CF_WIDTH, height = CF_HEIGHT, steps = 4 } = {}) {
  const safePrompt = String(prompt).slice(0, 2048);
  if (model === CF_PRIMARY_MODEL) {
    const form = new FormData();
    form.append('prompt', safePrompt);
    form.append('width', String(width));
    form.append('height', String(height));
    return { method: 'POST', body: form };
  }
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: safePrompt, steps })
  };
}

async function runCloudflareModel(model, prompt, {
  env = process.env,
  fetchImpl = fetch,
  sleepImpl = sleep,
  width = CF_WIDTH,
  height = CF_HEIGHT,
  steps = 4,
  timeoutMs = 60000
} = {}) {
  const accountId = String(env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const token = String(env.CLOUDFLARE_API_TOKEN || '').trim();
  if (!accountId || !token) throw new Error('Cloudflare credentials missing');

  const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const req = buildCfRequest(model, prompt, { width, height, steps });
      const res = await fetchImpl(url, {
        ...req,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(req.headers || {})
        },
        signal: AbortSignal.timeout(timeoutMs)
      });
      await recordKeyUsage({
        key_name: 'TINY_WHYS_CLOUDFLARE_API_TOKEN',
        provider: 'cloudflare',
        channel_id: 'tiny-whys',
        action: 'image',
        model,
        ok: res.ok,
        http_status: res.status,
        error_class: res.ok ? null : classifyQuotaError(res.status),
        ...extractRateLimitHeaders(res),
      }, { skip: fetchImpl !== fetch });
      if (!res.ok) {
        const detail = String(await res.text().catch(() => '')).replace(/\s+/g, ' ').trim().slice(0, 140);
        const retryable = res.status === 429 || res.status >= 500;
        if (retryable && attempt < 2) {
          await sleepImpl(3000);
          continue;
        }
        const err = new Error(`Cloudflare AI (${model}) HTTP ${res.status}${detail ? `: ${detail}` : ''}`);
        err.status = res.status;
        throw err;
      }
      const data = await res.json();
      const b64 = data?.result?.image;
      if (!data?.success || !b64) {
        const errMsg = data?.errors?.[0]?.message || 'missing image payload';
        throw new Error(`Cloudflare AI (${model}) error: ${errMsg}`);
      }
      return Buffer.from(b64, 'base64');
    } catch (e) {
      if (attempt < 2 && /timeout|aborted|fetch failed|ECONNRESET/i.test(e.message)) {
        await sleepImpl(3000);
        continue;
      }
      throw e;
    }
  }
}

/** Generates one native 9:16 image via Cloudflare Workers AI (flux-2-klein-4b, falling back to flux-1-schnell). */
async function generateCloudflareImage(prompt, opts = {}) {
  const model = opts.model || CF_PRIMARY_MODEL;
  try {
    return await runCloudflareModel(model, prompt, opts);
  } catch (primaryErr) {
    if (opts.model || opts.noFallback) throw primaryErr;
    console.warn(`  [cf-draw] ${CF_PRIMARY_MODEL} failed (${primaryErr.message}); falling back to ${CF_FALLBACK_MODEL}`);
    return runCloudflareModel(CF_FALLBACK_MODEL, prompt, opts);
  }
}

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

/**
 * Stock-first hybrid router: chooses "stock" vs "ai" for EVERY line (including line 1 hook and the last line).
 * Typical split: ~60-70% real Pixabay video clips, ~30-40% AI vertical science illustrations (usually 3-5 beats).
 */
async function planDrawings(beats, { askImpl = askJson } = {}) {
  const r = await askImpl(`A vertical science Short shows one picture per spoken line:
${beats.map((b, i) => `${i + 1}. "${b.text}" (suggested visual: ${b.visual || 'none'})`).join('\n')}

Decide for EVERY line whether it should use "stock" (real Pixabay stock video) or "ai" (custom vertical 9:16 3D science illustration).
Use a STOCK-FIRST hybrid split: aim for roughly 60-70% "stock" (real moving video) and 30-40% "ai" (typically 3-5 beats for the lines a camera cannot film cleanly).

Prefer "stock" (including line 1 hook and the last line when filmable) for:
- Everyday human actions, reactions, and emotions: person thinking, wondering, smiling, surprised, staring, reading a book, walking in a park, lying down relaxing, looking up at the sky, looking in a mirror.
- Filmable body details and simple props: close-up of an open human eye, hands or fingers moving, bare feet, wall clock ticking, flipping book pages, pouring coffee, rain falling, airplane window, ocean waves, sharp flower in focus, city street.
- Only pick "stock" when ordinary real-world footage literally depicts the scene without needing edits, overlays, or metaphors.

Use "ai" ONLY for lines real stock sites cannot film cleanly (so we avoid literal word-puns and wrong matches):
- Inside-the-body anatomy and mechanisms: retina rods/cones, nerve signals, synapses, tendons, capillary blood flow, air pressure trapped in throat/nose, muscle contraction, molecules.
- Specific hard-to-film body tricks or multi-part poses: pinching nose while humming, pressing wrist against doorway, crossing index and middle fingers, tracing a 6 in the air, holding a colored ball behind your head, staring at a dot while covering one eye.
- Metaphors, comparisons, or edited split-views: mental chapters, lid on a bottle, crossed wires, pipe with no exit, ghost pulling arm, split color-center/grayscale-edges view — NEVER send metaphors or edited views to "stock".
- Dark/moody scenes, abstract concepts, or anything involving text, screens, or brand logos.
- Line 1 (hook) or the last line ONLY when it specifically requires an unfilmable illusion, anatomy cutaway, or body trick.

For every "ai" line, include "idea": ONE clear, simple, literal 9:16 vertical scene (1-2 sentences, single focal subject, natural front or 3/4 view — avoid complex overlapping multi-finger poses or cramming cutaway + airflow + hands into one shot). Keep every scene clean and free of text, labels, letters, numbers, question marks, or logos.
Return JSON: {"plan":[{"line":1,"source":"stock"},{"line":2,"source":"ai","idea":"..."}]}`, { temperature: 0.2 });

  const plan = {};
  for (const item of (r.plan || [])) {
    const line = Number(item.line);
    if (!Number.isInteger(line) || line < 1 || line > beats.length) continue;
    if (item.source === 'ai' && item.idea) plan[line] = String(item.idea).trim();
  }
  return plan;
}

const FORMAT = `The stage is 1080 wide and 1920 high. Captions cover y 1140-1320, so keep the main subject between y 200 and y 1080, LARGE and centred; the background fills the whole stage.
Style: polished modern science animation. Rich colour gradients, soft shading and highlights, clean thick outlines, a few big shapes instead of many small ones. No text.
Return JSON:
{"defs":"<linearGradient id=...> etc., optional","layers":[{"svg":"SVG shapes in stage coordinates","pivot":[x,y],"move":[dx,dy],"scale":[from,to],"rotate":[fromDeg,toDeg],"opacity":[from,to],"from":0.1,"to":0.7,"loop":0,"delay":0}]}
Layers are painted in order; the first is the background. All animation fields are optional. "from"/"to" are moments of the shot (0-1). With "loop" above 0 the animation repeats every that many seconds (for flowing particles), shifted by "delay" seconds. In JSON strings use single quotes inside the SVG.`;

/** Draws one line with animated SVG and returns the scene, or null if nothing good enough came out. */
async function drawLine(beat, idea, seconds, minScore = MIN_SCORE, { askImpl = askJson } = {}) {
  let feedback = '';
  let best = null;
  let lastProblem = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    const spec = await askImpl(`Create an animated drawing for a science Short.
Spoken line: "${beat.text}"
Drawing: ${idea}

${FORMAT}${feedback}`, { temperature: 0.5, timeout: 150000 });
    let problem = checkSpec(spec);
    if (!problem) {
      try {
        const scene = layeredScene(spec);
        const r = await askImpl(`Three moments (start, middle, end) of an animated drawing in a science Short, shown while the narrator says: "${beat.text}"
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

/** Generates and verifies a native 9:16 Cloudflare FLUX.2 Klein illustration. */
async function drawCloudflareImage(beat, idea, cache = {}, {
  minScore = CF_IMAGE_MIN_SCORE,
  allowBestAny = false,
  lastResortMinScore = 4,
  initialFix = '',
  askImpl = askJson,
  fetchImpl = fetch,
  sleepImpl = sleep,
  env = process.env
} = {}) {
  let fixNote = String(initialFix || '').slice(0, 220);
  let best = null;
  let bestAny = null;
  let lastProblem = '';
  const cap = allowBestAny ? MAX_CF_IMAGES + 3 : MAX_CF_IMAGES;
  for (let attempt = 0; attempt < 3; attempt++) {
    if ((cache.cfCount || 0) >= cap) {
      lastProblem = 'Cloudflare per-video image cap reached';
      break;
    }
    try {
      cache.cfCount = (cache.cfCount || 0) + 1;
      const cfOpts = attempt === 2
        ? { model: CF_FALLBACK_MODEL, noFallback: true, env, fetchImpl, sleepImpl }
        : { env, fetchImpl, sleepImpl };
      const prompt = `${STYLE_PREFIX}. ${idea}.${fixNote ? ` ${fixNote}.` : ''}`;
      const image = await generateCloudflareImage(prompt, cfOpts);
      const preview = await imagePreviewSheet(image);
      const r = await askImpl(`This vertical 9:16 frame will appear in a science Short while the narrator says: "${beat.text}"
It is meant to show: ${idea}
Score 0-10 for visual clarity, framing, and relevance to the line.
- 8-10 = clearly shows the right subject/action/anatomy, sharp, well-lit, centered, no cropped essentials, no text/logos/question marks.
- 7 = clearly understandable and clean.
- 0-6 = wrong subject, badly cropped off edges, deformed hands/anatomy, murky/dark/blank, or contains readable/garbled text, numbers, labels, watermarks, or distracting comic symbols.
Return JSON: {"score":0,"fix":"what to fix if under 8"}`, { images: [preview], temperature: 0.1 });
      const score = Number(r.score) || 0;
      if (!bestAny || score > bestAny.score) bestAny = { image, score };
      if (score >= CF_IMAGE_MIN_SCORE) return { image, score };
      if (score >= minScore && (!best || score > best.score)) best = { image, score };
      lastProblem = `Scored ${score}/10. ${r.fix || ''}`;
      fixNote = String(r.fix || '').slice(0, 220);
    } catch (e) {
      lastProblem = e.message;
      if (!/timeout|HTTP 429|HTTP 5/i.test(e.message)) break;
    }
  }
  if (best) return best;
  if (allowBestAny && bestAny && bestAny.score >= lastResortMinScore) {
    console.warn(`  [cf-draw] final rescue keeping best Cloudflare image (${bestAny.score}/10) for "${beat.text}"`);
    return bestAny;
  }
  cache.lastDrawError = lastProblem;
  console.warn(`  [cf-draw] skipped "${beat.text}": ${lastProblem}`);
  return null;
}

async function describeIllustration(beat, prevBeat, nextBeat, extraFeedback = '', { askImpl = askJson } = {}) {
  const ctx = [
    prevBeat?.text && `Previous line: "${prevBeat.text}"`,
    `Current line: "${beat.text}"`,
    nextBeat?.text && `Next line: "${nextBeat.text}"`,
    extraFeedback && `Previous visual was rejected because: ${extraFeedback}`
  ].filter(Boolean).join('\n');
  const r = await askImpl(`Create a visual prompt for a vertical 9:16 3D editorial science illustration for this spoken line in a science Short:
${ctx}
Original visual note: ${beat.visual}

Describe ONE simple, crystal-clear, literal visual illustration (1-2 sentences, single focal subject, natural front or 3/4 view, clean vertical framing; avoid cramming multiple concepts or tricky overlapping finger poses into one frame; free of text, labels, letters, numbers, question marks, or logos) that makes someone watching WITHOUT sound understand the exact sentence instantly.
Return JSON: {"idea":"..."}`, { temperature: 0.3 });
  return r?.idea ? String(r.idea).trim() : '';
}

/**
 * Generates an AI illustration for ANY beat (hook, body, or outro), falling back cleanly
 * from Cloudflare FLUX.2 Klein 4B -> FLUX.1 Schnell -> animated SVG drawLine().
 */
async function drawFallback(beat, prevBeat, nextBeat, seconds, cache = {}, {
  idea: presetIdea = '',
  extraFeedback = '',
  askImpl = askJson,
  fetchImpl = fetch,
  sleepImpl = sleep,
  env = process.env,
  svgFallback = drawLine
} = {}) {
  const idea = String(presetIdea || '').trim()
    || await describeIllustration(beat, prevBeat, nextBeat, extraFeedback, { askImpl });
  if (!idea) return null;

  if (hasCloudflare(env)) {
    const cf = await drawCloudflareImage(beat, idea, cache, {
      minScore: CF_RESCUE_MIN_SCORE,
      allowBestAny: Boolean(cache.finalRescue),
      initialFix: extraFeedback,
      askImpl,
      fetchImpl,
      sleepImpl,
      env
    });
    if (cf) return cf;
    console.warn(`  [draw-fallback] Cloudflare did not produce a passing image for "${beat.text}"; trying SVG fallback`);
  }
  const svg = await svgFallback(beat, idea, seconds, FALLBACK_MIN_SCORE, { askImpl });
  if (!svg && !cache.lastDrawError) cache.lastDrawError = 'SVG fallback did not pass review';
  return svg;
}

/** Returns a function that gives the AI illustration/drawing for a line, or null when the line should try Pixabay. */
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
    const beat = beats[line - 1];
    const idea = plan[line];
    const fix = cache.beatFeedback?.[line] || '';
    cache.drawTried.add(line);
    return drawFallback(beat, beats[line - 2], beats[line], seconds, cache, { idea, extraFeedback: fix });
  };
}

module.exports = {
  planScenes,
  planDrawings,
  drawFallback,
  drawCloudflareImage,
  generateCloudflareImage,
  buildCfRequest,
  hasCloudflare,
  layeredScene,
  checkSpec,
  CF_PRIMARY_MODEL,
  CF_FALLBACK_MODEL,
  CF_WIDTH,
  CF_HEIGHT,
  MAX_CF_IMAGES
};
