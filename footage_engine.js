/**
 * footage_engine.js - Hybrid visual builder: AI vertical illustrations (via scene_writer) + strictly vetted Pixabay clips.
 * Any Pixabay miss, error, green screen, dark/unreadable shot, or quality-gate rejection rescues straight to AI.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const { askJson } = require('./ai_client');
const { ffmpeg } = require('./video_renderer');
const { renderScene, renderImageClip, MOTIONS } = require('./scene_engine');
const { planScenes, drawFallback } = require('./scene_writer');
const { recordKeyUsage, extractRateLimitHeaders, classifyQuotaError } = require('./usage_ledger');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

const SEARCH_CACHE = path.join(__dirname, '.footage_cache');
const DAY_MS = 24 * 3600 * 1000;
const MIN_SCORE = 8; // strict bar on real 9:16 video frames in chooseMoment()
const SHORTLIST_MIN_SCORE = 6; // looser bar on small contact-sheet thumbnails so good clips get inspected properly
const MAX_PER_QUERY = 8;
const MAX_SHEET_CLIPS = 20;
const MAX_SHORTLIST_PICKS = 3;
const BAD_TAGS = /ai generated|generated ai|green ?screen|chroma|blue ?screen|countdown|timer|subscribe|lower ?third|\btext\b|watermark|logo|overlay|template|motion graphic|background loop|abstract tunnel|wireframe|\bhud\b/i;
const SHEET = { cols: 4, w: 360, h: 202 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function isRetryableError(err) {
  return Boolean(err && (err.name === 'TimeoutError' || err.name === 'AbortError' || err instanceof TypeError
    || /fetch failed|ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|socket hang up|timeout|aborted/i.test(err.message)));
}

function retryDelayMs(attempt, res, baseDelayMs) {
  const retryAfter = Number(res?.headers?.get?.('retry-after'));
  if (Number.isFinite(retryAfter) && retryAfter > 0) return Math.min(Math.ceil(retryAfter * 1000), 60000);
  return baseDelayMs * (2 ** (attempt - 1));
}

/** Retries HTTP 429/5xx and transient network/timeout errors with exponential backoff. */
async function fetchWithRetry(url, label, { fetchImpl = fetch, sleepImpl = sleep, timeoutMs = 30000, maxAttempts = 4, baseDelayMs = 2000 } = {}) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (res.ok) return res;
      const retryable = res.status === 429 || res.status >= 500;
      const detail = String(await res.text().catch(() => '')).replace(/\s+/g, ' ').trim().slice(0, 140);
      if (retryable && attempt < maxAttempts) {
        const waitMs = retryDelayMs(attempt, res, baseDelayMs);
        console.warn(`  [pixabay] ${label} returned HTTP ${res.status}${detail ? ` (${detail})` : ''}; retrying in ${Math.round(waitMs / 1000)}s`);
        await sleepImpl(waitMs);
        continue;
      }
      const err = new Error(`${label} HTTP ${res.status}${detail ? `: ${detail}` : ''}`);
      err.status = res.status;
      err.transient = retryable;
      throw err;
    } catch (e) {
      if (e.status !== undefined) throw e;
      if (isRetryableError(e) && attempt < maxAttempts) {
        const waitMs = retryDelayMs(attempt, null, baseDelayMs);
        console.warn(`  [pixabay] ${label} failed (${e.message}); retrying in ${Math.round(waitMs / 1000)}s`);
        await sleepImpl(waitMs);
        continue;
      }
      e.transient = e.transient || isRetryableError(e);
      throw e;
    }
  }
}

/** One Pixabay search. Results are cached for 24 hours, as their API rules require. */
async function search(query, { fetchImpl = fetch, sleepImpl = sleep, cacheDir = SEARCH_CACHE } = {}) {
  fs.mkdirSync(cacheDir, { recursive: true });
  const q = query.toLowerCase().trim().slice(0, 90);
  const file = path.join(cacheDir, `${crypto.createHash('sha1').update(q).digest('hex')}.json`);
  if (fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < DAY_MS) return JSON.parse(fs.readFileSync(file, 'utf8'));

  if (!process.env.PIXABAY_API_KEY) throw new Error('PIXABAY_API_KEY missing');

  const trackedFetch = async (url, opts) => {
    try {
      const r = await fetchImpl(url, opts);
      await recordKeyUsage({
        key_name: 'TINY_WHYS_PIXABAY_API_KEY',
        provider: 'pixabay',
        channel_id: 'tiny-whys',
        action: 'search',
        model: 'pixabay-videos',
        ok: r.ok,
        http_status: r.status,
        error_class: r.ok ? null : classifyQuotaError(r.status),
        ...extractRateLimitHeaders(r),
      }, { skip: fetchImpl !== fetch });
      return r;
    } catch (e) {
      await recordKeyUsage({
        key_name: 'TINY_WHYS_PIXABAY_API_KEY',
        provider: 'pixabay',
        channel_id: 'tiny-whys',
        action: 'search',
        model: 'pixabay-videos',
        ok: false,
        error_class: classifyQuotaError(0, e?.message),
      }, { skip: fetchImpl !== fetch });
      throw e;
    }
  };

  const res = await fetchWithRetry(
    `https://pixabay.com/api/videos/?key=${process.env.PIXABAY_API_KEY}&q=${encodeURIComponent(q)}&per_page=40&safesearch=true`,
    `Pixabay search "${q}"`,
    { fetchImpl: trackedFetch, sleepImpl, timeoutMs: 30000, maxAttempts: 4, baseDelayMs: 2000 }
  );
  const hits = (await res.json()).hits || [];
  fs.writeFileSync(file, JSON.stringify(hits));
  if (Number(res.headers?.get?.('x-ratelimit-remaining') || 100) < 40) await sleepImpl(60000); // always leave room on the shared key
  return hits;
}

/** Smallest file sharp enough for a vertical 9:16 screen; strongly prefers portrait/vertical footage. */
function pickFile(hit) {
  const files = ['large', 'medium', 'small'].map((k) => hit.videos?.[k]).filter((f) => f?.url && f.width && f.height);
  const tall = files.filter((f) => f.height >= 1060);
  const vertical = tall.filter((f) => f.height >= f.width * 0.75).sort((a, b) => a.height - b.height);
  if (vertical.length) return vertical.find((f) => f.height >= 1280) || vertical[vertical.length - 1];
  const sorted = tall.sort((a, b) => a.height - b.height);
  return sorted.find((f) => f.height >= 1400) || sorted[sorted.length - 1] || null;
}

function isVerticalHit(hit) {
  const f = pickFile(hit);
  return Boolean(f && f.height >= f.width * 0.75);
}

/**
 * Deterministic pixel check on a canvas/image before wasting a Gemini Vision call.
 * Flags raw chroma-key green screens, murky pitch-black clips, and blank/countdown backgrounds.
 */
function inspectImagePixels(img, sampleW = 120, sampleH = 120) {
  const c = createCanvas(sampleW, sampleH);
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0, sampleW, sampleH);
  const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
  const total = sampleW * sampleH;
  let greenPx = 0;
  let darkPx = 0;
  let brightPx = 0;
  let lumaSum = 0;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    lumaSum += luma;
    if (luma < 18) darkPx++;
    if (luma > 90) brightPx++;
    if (g > 150 && (g - r) > 65 && (g - b) > 50) greenPx++;
  }

  const greenPct = greenPx / total;
  const darkPct = darkPx / total;
  const brightPct = brightPx / total;
  const avgLuma = lumaSum / total;

  if (greenPct > 0.22) {
    return { ok: false, reason: `green screen background (${Math.round(greenPct * 100)}%)`, greenPct, darkPct, avgLuma };
  }
  if (avgLuma < 26 || (darkPct > 0.75 && brightPct < 0.08)) {
    return { ok: false, reason: `too dark/blank (luma ${Math.round(avgLuma)}, dark ${Math.round(darkPct * 100)}%)`, greenPct, darkPct, avgLuma };
  }
  return { ok: true, reason: '', greenPct, darkPct, avgLuma };
}

async function contactSheet(hits) {
  const images = await Promise.all(hits.map(async (h) => {
    try {
      const url = h.videos.tiny?.thumbnail || h.videos.small?.thumbnail || h.videos.medium?.thumbnail;
      const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) return null;
      const img = await loadImage(Buffer.from(await res.arrayBuffer()));
      if (!inspectImagePixels(img).ok) return null; // drop green screens & pitch-black thumbnails early
      return img;
    } catch {
      return null;
    }
  }));
  const usable = hits.map((hit, i) => ({ hit, img: images[i] })).filter((x) => x.img);
  if (!usable.length) return null;
  const { cols, w, h } = SHEET;
  const canvas = createCanvas(cols * w, Math.ceil(usable.length / cols) * h);
  const ctx = canvas.getContext('2d');
  usable.forEach(({ img }, i) => {
    const x = (i % cols) * w;
    const y = Math.floor(i / cols) * h;
    const k = Math.min(w / img.width, h / img.height);
    ctx.drawImage(img, x + (w - img.width * k) / 2, y + (h - img.height * k) / 2, img.width * k, img.height * k);
    ctx.fillStyle = '#000';
    ctx.fillRect(x, y, 48, 36);
    ctx.fillStyle = '#FFE600';
    ctx.font = 'bold 26px Anton, sans-serif';
    ctx.fillText(String(i + 1), x + 8, y + 27);
  });
  return { image: canvas.toBuffer('image/jpeg', 88), hits: usable.map((u) => u.hit) };
}

const RULES = `Score 0-10 carefully:
- 9-10 = unmistakably shows the exact everyday subject or action for the spoken line, bright, crisp, zero distractions.
- 8 = clearly matches the exact line and reads well to someone watching without sound.
- 6-7 = plausible match that might work if cropped well, or slightly generic/loose.
- 0-5 = reject (wrong subject, poor quality, or distraction).
Score 0-4 IMMEDIATELY for ANY of these:
- Green screen or blue chroma-key studio background.
- Digital countdown timers, clock digits on black, HUD graphics, or abstract glowing tunnels.
- Readable brand names, t-shirt logos (e.g. whiskey/brand logos), signs, text overlays, or watermarks (even small ones).
- Literal word-pun mismatches (e.g. grass blowing in wind for "air", guitar strings for "vibrations", outdoor rain gutter for "pipe", tying ribbons for "couples", dark horror hallway for "escape route", marching band for "same direction", fiery eyeball for "kitchen", skincare face mask for "lips sealed", window blinds/starry texture for "memory cues").
- Pitch-black, murky, underexposed, horror-lit, or blurry shots.
- Extreme close-up of a random face/angry man/smiling child unless the line specifically calls for that expression.
- Wrong body part or action (e.g. "shhh" finger over lips instead of pinching nose, keyboard typing instead of foot, marker on wall instead of drawing in air).`;

/** Step 1: shortlist clips from their preview thumbnails (unbiased; real 9:16 frames are checked strictly next). */
async function shortlist(beat, script, sheet, { askImpl = askJson } = {}) {
  const r = await askImpl(`You pick candidate real-world stock clips for a vertical science Short.
Full narration: "${script}"
Line being spoken: "${beat.text}"
Wanted on screen: ${beat.visual}

The image shows numbered preview thumbnails. Pick up to ${MAX_SHORTLIST_PICKS} clips that reasonably depict this line so we can download them and inspect full 9:16 frames in the next step.
Do NOT reject a strong clip just because the preview tile is small or horizontal/landscape — the next step tests real vertical crops and checks the exact frames strictly.
Only return an empty list if none of the thumbnails depict the subject at all (or every candidate violates the disqualifiers below).
${RULES}
Return JSON: {"picks":[{"number":1,"score":0}],"topScore":0,"reason":"brief reason if nothing fits"}`, { images: [sheet.image], temperature: 0.1 });
  const ranked = (r.picks || [])
    .filter((p) => sheet.hits[Number(p.number) - 1])
    .map((p) => ({ hit: sheet.hits[Number(p.number) - 1], score: Number(p.score) || 0 }))
    .sort((a, b) => b.score - a.score);
  const picks = ranked.filter((p) => p.score >= SHORTLIST_MIN_SCORE).slice(0, MAX_SHORTLIST_PICKS).map((p) => p.hit);
  const topScore = ranked[0]?.score ?? (r.topScore !== undefined && r.topScore !== null && Number.isFinite(Number(r.topScore)) ? Number(r.topScore) : null);
  const reason = String(r.reason || '').trim();
  return { picks, topScore, reason };
}

/** Checks whether at least one query returns a usable Pixabay clip (reuses 24h search cache). */
async function hasUsableClips(queries, taken = new Set(), minSeconds = 4, searchImpl = search) {
  for (const q of queries || []) {
    const query = String(q || '').trim();
    if (!query) continue;
    const hits = await searchImpl(query);
    if (hits.some((h) => !taken.has(h.id) && h.duration >= minSeconds && pickFile(h) && !BAD_TAGS.test(h.tags || ''))) {
      return true;
    }
  }
  return false;
}

const LANDSCAPE_CROPS = [0.25, 0.5, 0.75];
const VERTICAL_CROPS = [0.5];
const TILE = { w: 180, h: 320, gap: 14 };

/** Step 2: look at real vertical crops across start, middle, and end frames and run pixel sanity checks first. */
async function chooseMoment(beat, script, isHook, file, hit, seconds) {
  const last = Math.max(0, hit.duration - seconds - 0.2);
  const starts = [...new Set([0, 0.5, 1].map((k) => Number((last * k).toFixed(2))))];
  const crops = isVerticalHit(hit) ? VERTICAL_CROPS : LANDSCAPE_CROPS;
  const { w, h, gap } = TILE;
  const canvas = createCanvas(starts.length * (w * 3 + gap), crops.length * (h + gap));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FF00FF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const still = path.join(path.dirname(file), 'moment.jpg');
  const options = [];
  const validFlags = [];

  for (const [c, start] of starts.entries()) {
    const frameImgs = [];
    for (const at of [0.1, 0.5, 0.88]) {
      ffmpeg(['-ss', (start + seconds * at).toFixed(2), '-i', file, '-frames:v', '1', '-vf', 'scale=-2:640', still]);
      frameImgs.push(await loadImage(fs.readFileSync(still)));
    }
    crops.forEach((focus, row) => {
      const cropW = Math.min(frameImgs[0].width, frameImgs[0].height * 9 / 16);
      let allFramesOk = true;
      frameImgs.forEach((img, part) => {
        const sx = Math.min(Math.max(img.width * focus - cropW / 2, 0), img.width - cropW);
        const dx = c * (w * 3 + gap) + part * w;
        const dy = row * (h + gap);
        ctx.drawImage(img, sx, 0, cropW, img.height, dx, dy, w, h);
        const probe = createCanvas(w, h);
        probe.getContext('2d').drawImage(img, sx, 0, cropW, img.height, 0, 0, w, h);
        if (!inspectImagePixels(probe, 90, 120).ok) allFramesOk = false;
      });
      validFlags.push(allFramesOk);
      options.push({ start, focusX: focus, c, row, ok: allFramesOk });
    });
  }

  if (!validFlags.some(Boolean)) {
    return { start: 0, focusX: 0.5, score: 0, shows: 'rejected by pixel check (dark/blank/green screen)' };
  }

  options.forEach((o, i) => {
    const x = o.c * (w * 3 + gap);
    const y = o.row * (h + gap);
    ctx.fillStyle = '#000';
    ctx.fillRect(x, y, 48, 34);
    ctx.fillStyle = o.ok ? '#FFE600' : '#FF4444';
    ctx.font = '26px Anton, sans-serif';
    ctx.fillText(String(i + 1), x + 8, y + 26);
  });

  const r = await askJson(`Full narration of a vertical science Short: "${script}"
Line being spoken: "${beat.text}"
Wanted on screen: ${beat.visual}

The image shows numbered options for the same clip. Each option is a strip of 3 vertical frames: START (left), MIDDLE (center), and END (right). This is EXACTLY what viewers will see.
Check EVERY frame carefully for: shirt logos/text, green screen backgrounds, countdown numbers, pitch-black/blurry frames, cropped heads/hands/arms, and unrelated objects.
Score the WORST of the 3 frames — if even one frame is wrong, dark, cropped badly, or distracting, score 0-4.${isHook ? '\nThis is the OPENING shot: frame 1 must unmistakably show the exact anomaly/action and stop scrolling.' : ''}
${RULES}
Return JSON: {"pick":1,"score":0,"shows":"what is visible"}`, { images: [canvas.toBuffer('image/jpeg', 88)], temperature: 0.1 });
  const o = options[Number(r.pick) - 1];
  if (!o || !o.ok) return { start: 0, focusX: 0.5, score: 0, shows: `rejected (${o ? 'bad pixels' : 'invalid pick'})` };
  return { start: o.start, focusX: o.focusX, score: Number(r.score) || 0, shows: String(r.shows || '') };
}

async function download(hit, file) {
  const res = await fetchWithRetry(pickFile(hit).url, `Clip download #${hit.id}`, { timeoutMs: 180000, maxAttempts: 3, baseDelayMs: 2000 });
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
}

/** Filters out empty or already-tried queries (case-insensitive) and records the rest in `tried`. */
function unseenQueries(queries, tried) {
  const out = [];
  for (const raw of queries || []) {
    const q = String(raw || '').trim();
    const key = q.toLowerCase();
    if (!key || tried.has(key)) continue;
    tried.add(key);
    out.push(q);
  }
  return out;
}

/**
 * Builds a balanced contact-sheet candidate pool by round-robining across queries
 * in Pixabay relevance order so neither one query nor loosely tagged vertical clips crowd out relevant landscape shots.
 */
function selectCandidates(queryHitLists, taken = new Set(), seconds = 0, { perQuery = MAX_PER_QUERY, maxTotal = MAX_SHEET_CLIPS } = {}) {
  let rawCount = 0;
  let eligibleCount = 0;
  const buckets = queryHitLists.map((hits) => {
    rawCount += (hits || []).length;
    const ok = (hits || []).filter((h) => !taken.has(h.id) && h.duration >= seconds + 0.4 && pickFile(h) && !BAD_TAGS.test(h.tags || ''));
    eligibleCount += ok.length;
    return ok.slice(0, perQuery);
  });
  const pool = new Map();
  for (let idx = 0; pool.size < maxTotal; idx++) {
    let added = false;
    for (const bucket of buckets) {
      if (idx >= bucket.length) continue;
      added = true;
      const h = bucket[idx];
      if (!pool.has(h.id)) pool.set(h.id, h);
      if (pool.size >= maxTotal) break;
    }
    if (!added) break;
  }
  return { hits: [...pool.values()], rawCount, eligibleCount };
}

/**
 * Tries up to 2 fast Pixabay rounds: unbiased thumbnail shortlist (>=6/10) followed by strict >=8/10 vertical frame check.
 * Throws `err.noFootage = true` with full diagnostics when stock doesn't match cleanly so AI rescues the beat.
 */
async function findClip(beat, index, seconds, script, taken, workDir) {
  const file = path.join(workDir, `clip_${index + 1}.mp4`);
  const tried = new Set();
  const seen = [];
  let totalRaw = 0;
  let totalEligible = 0;
  let totalSheet = 0;
  let bestShortlistScore = null;
  let bestShortlistReason = '';
  let queries = beat.queries;

  for (let round = 0; round < 2; round++) {
    const queryHitLists = [];
    for (const q of unseenQueries(queries, tried)) {
      queryHitLists.push(await search(q));
    }
    const { hits, rawCount, eligibleCount } = selectCandidates(queryHitLists, taken, seconds);
    totalRaw += rawCount;
    totalEligible += eligibleCount;
    const sheet = hits.length ? await contactSheet(hits) : null;
    totalSheet += sheet?.hits.length || 0;
    const sl = sheet ? await shortlist(beat, script, sheet) : { picks: [], topScore: null, reason: '' };
    if (sl.topScore !== null && (bestShortlistScore === null || sl.topScore > bestShortlistScore)) {
      bestShortlistScore = sl.topScore;
      bestShortlistReason = sl.reason || '';
    } else if (!bestShortlistReason && sl.reason) {
      bestShortlistReason = sl.reason;
    }
    for (const hit of sl.picks) {
      taken.add(hit.id);
      await download(hit, file);
      const m = await chooseMoment(beat, script, index === 0, file, hit, seconds);
      if (m && m.score >= MIN_SCORE) return { file, id: hit.id, duration: hit.duration, ...m };
      seen.push(`${m?.score ?? 0}: ${m?.shows || 'unclear'}`);
    }
    if (round === 1) break;
    const rejectHint = seen.length
      ? `; rejected: ${seen.slice(-2).join(' | ')}`
      : (bestShortlistReason ? `; shortlist note: ${bestShortlistReason}` : '');
    const more = await askJson(`Stock-video searches ${JSON.stringify([...tried])} did not find a strict match for "${beat.text}" (wanted: ${beat.visual}${rejectHint}).
Suggest 3 different simple 1-2 word searches (NOT in ${JSON.stringify([...tried])}) ONLY if ordinary footage literally depicts this scene; avoid word-pun metaphors. Return JSON: {"queries":["","",""]}`, { temperature: 0.2 });
    queries = (more.queries || []).map(String);
  }

  const triedList = [...tried].map((q) => `"${q}"`).join(', ') || 'none';
  const topNote = bestShortlistScore !== null
    ? `${bestShortlistScore}/10${bestShortlistReason ? ` "${bestShortlistReason}"` : ''}`
    : (bestShortlistReason ? `"${bestShortlistReason}"` : 'none');
  const err = new Error(
    `No matching footage for "${beat.text}" (queries: ${triedList}; hits: ${totalRaw} raw/${totalEligible} eligible/${totalSheet} sheet; top shortlist: ${topNote}; rejected: ${seen.join(' | ') || 'nothing found'})`
  );
  err.noFootage = true;
  err.beatIndex = index;
  err.beatText = beat.text;
  throw err;
}

/** Makes one verified clip per beat. `recentIds` are clips used in earlier videos. */
async function collectFootage(videoId, beats, timing, workDir, recentIds = [], cache = {}, deps = {}) {
  const planScenesImpl = deps.planScenesImpl || planScenes;
  const findClipImpl = deps.findClipImpl || findClip;
  const drawFallbackImpl = deps.drawFallbackImpl || drawFallback;
  const renderImageImpl = deps.renderImageImpl || renderImageClip;
  const renderSceneImpl = deps.renderSceneImpl || renderScene;

  const taken = new Set(recentIds);
  const script = beats.map((b) => b.text).join(' ');
  const drawingFor = await planScenesImpl(videoId, beats, cache);
  cache.clips = cache.clips || [];
  cache.forceAi = cache.forceAi || new Set();
  cache.beatFeedback = cache.beatFeedback || {};

  const validCache = beats.map((_, i) => {
    const c = cache.clips[i];
    if (!c || !fs.existsSync(c.file) || (c.id && taken.has(c.id))) return null;
    const seconds = timing.beats[i].end - timing.beats[i].start;
    if (!c.drawn && c.duration && c.start + seconds > c.duration - 0.1) return null;
    return c;
  });
  validCache.forEach((c) => { if (c?.id) taken.add(c.id); });

  const clips = [];
  const saveDrawing = async (drawn, i, onScreen) => {
    const outFile = path.join(workDir, `scene_${i + 1}.mp4`);
    const motion = MOTIONS[i % MOTIONS.length];
    const file = drawn.image
      ? await renderImageImpl(drawn.image, onScreen, outFile, { motion })
      : await renderSceneImpl(drawn.scene, onScreen, outFile);
    console.log(`  beat ${i + 1} [${drawn.score}/10] "${beats[i].text}" -> ${drawn.image ? `Cloudflare AI (${motion})` : 'animated SVG'}`);
    const item = { file, start: 0, focusX: 0.5, drawn: true, motion, onScreen, scene: drawn.scene, image: drawn.image, score: drawn.score };
    cache.clips[i] = item;
    clips.push(item);
  };

  const rescueWithAi = async (i, onScreen, reason = '') => {
    cache.lastDrawError = '';
    const feedback = [cache.beatFeedback[i + 1], reason].filter(Boolean).join('; ');
    const fb = await drawFallbackImpl(beats[i], beats[i - 1], beats[i + 1], onScreen, cache, { extraFeedback: feedback });
    cache.drawTried = cache.drawTried || new Set();
    cache.drawTried.add(i + 1);
    if (fb) {
      await saveDrawing(fb, i, onScreen);
      return true;
    }
    return false;
  };

  const makeAiError = (i, prefix, cause = null) => {
    const detail = cache.lastDrawError ? `: ${cache.lastDrawError}` : '';
    const err = new Error(`AI visual failed for beat ${i + 1} ("${beats[i].text}")${prefix ? ` ${prefix}` : ''}${detail}`);
    err.aiFailed = true;
    err.beatIndex = i;
    err.beatText = beats[i].text;
    if (cause) {
      err.stockMiss = Boolean(cause.noFootage);
      if (cause.transient) err.transient = true;
    }
    return err;
  };

  for (let i = 0; i < beats.length; i++) {
    const seconds = timing.beats[i].end - timing.beats[i].start;
    const onScreen = (timing.beats[i + 1]?.start ?? timing.duration) - timing.beats[i].start;
    const cached = validCache[i];
    if (cached) {
      if (cached.drawn && (cached.scene || cached.image) && Math.abs((cached.onScreen || 0) - onScreen) > 0.1) {
        await saveDrawing({ scene: cached.scene, image: cached.image, score: cached.score || 10 }, i, onScreen);
      } else {
        console.log(`  beat ${i + 1} [cached] "${beats[i].text}"`);
        clips.push(cached);
      }
      continue;
    }

    // Never retry Pixabay once a beat failed stock search or quality gate — go straight to AI (or fail accurately for beat rewrite)
    if (cache.forceAi.has(i + 1)) {
      const ok = await rescueWithAi(i, onScreen, cache.beatFeedback[i + 1] || 'previous visual failed quality check');
      if (ok) continue;
      throw makeAiError(i, '(forceAi)');
    }

    const hadDrawAttempt = Boolean(cache.drawTried?.has(i + 1));
    const drawing = await drawingFor(i + 1, onScreen);
    if (drawing) {
      await saveDrawing(drawing, i, onScreen);
      continue;
    }
    const aiJustFailed = !hadDrawAttempt && Boolean(cache.drawTried?.has(i + 1));

    try {
      const clip = await findClipImpl(beats[i], i, seconds, script, taken, workDir);
      console.log(`  beat ${i + 1} [${clip.score}/10] "${beats[i].text}" -> ${clip.shows}`);
      cache.clips[i] = clip;
      clips.push(clip);
    } catch (e) {
      if (e.noFootage) cache.forceAi.add(i + 1); // never waste another Pixabay search on this beat on retry
      // Rescue ANY beat (hook, middle, or outro) on Pixabay miss OR Pixabay outage (HTTP 500/429/network)
      console.warn(`  [footage] beat ${i + 1} Pixabay skipped (${e.message}); switching to AI illustration`);
      if (aiJustFailed) {
        throw makeAiError(i, 'after stock miss', e);
      }
      if (await rescueWithAi(i, onScreen, e.noFootage ? '' : 'stock footage API unavailable')) {
        continue;
      }
      throw makeAiError(i, e.noFootage ? 'after stock miss' : 'during stock outage', e);
    }
  }
  return clips;
}

module.exports = {
  collectFootage,
  search,
  download,
  fetchWithRetry,
  hasUsableClips,
  unseenQueries,
  selectCandidates,
  shortlist,
  findClip,
  inspectImagePixels,
  pickFile,
  isVerticalHit,
  MIN_SCORE,
  SHORTLIST_MIN_SCORE,
  MAX_PER_QUERY,
  MAX_SHEET_CLIPS,
  MAX_SHORTLIST_PICKS,
  BAD_TAGS
};
