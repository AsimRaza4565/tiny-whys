/**
 * footage_engine.js - One picture per script line: an animated drawing or a real clip from Pixabay.
 * Gemini looks at the candidate frames and only accepts a clip that shows what the line says.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const { askJson } = require('./ai_client');
const { ffmpeg } = require('./video_renderer');
const { renderScene, renderImageClip } = require('./scene_engine');
const { planScenes, drawFallback } = require('./scene_writer');
const { recordKeyUsage, extractRateLimitHeaders, classifyQuotaError } = require('./usage_ledger');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

const SEARCH_CACHE = path.join(__dirname, '.footage_cache');
const DAY_MS = 24 * 3600 * 1000;
const MIN_SCORE = 7;
const MIN_HOOK_SCORE = 8;
const LAST_RESORT_SCORE = 6; // only when nothing better exists anywhere
const BAD_TAGS = /ai generated|generated ai|green screen|chroma|countdown|subscribe|\btext\b/i;
const SHEET = { cols: 4, w: 320, h: 180 };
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
async function fetchWithRetry(url, label, { fetchImpl = fetch, sleepImpl = sleep, timeoutMs = 30000, maxAttempts = 4, baseDelayMs = 2000, headers = {} } = {}) {
  const tag = /coverr/i.test(label) ? 'coverr' : 'pixabay';
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetchImpl(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
      if (res.ok) return res;
      const retryable = res.status === 429 || res.status >= 500;
      const detail = String(await res.text().catch(() => '')).replace(/\s+/g, ' ').trim().slice(0, 140);
      if (retryable && attempt < maxAttempts) {
        const waitMs = retryDelayMs(attempt, res, baseDelayMs);
        console.warn(`  [${tag}] ${label} returned HTTP ${res.status}${detail ? ` (${detail})` : ''}; retrying in ${Math.round(waitMs / 1000)}s`);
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
        console.warn(`  [${tag}] ${label} failed (${e.message}); retrying in ${Math.round(waitMs / 1000)}s`);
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

function hasCoverr(env = process.env) {
  return Boolean(String(env.COVERR_API_KEY || '').trim());
}

/** Normalizes a free, non-AI Coverr clip into the same shape as a Pixabay hit. */
function normalizeCoverrHit(h) {
  if (!h || h.is_premium !== false || h.is_ai_generated === true) return null;
  const mp4Url = h.urls?.mp4_download || h.urls?.mp4;
  if (!mp4Url) return null;
  const isVertical = Boolean(h.is_vertical);
  // Coverr's mp4_download delivers up to 1080p (1920x1080 landscape or 1080x1920 vertical)
  const width = isVertical ? Math.min(Number(h.max_width) || 1080, 1080) : Math.min(Number(h.max_width) || 1920, 1920);
  const height = isVertical ? Math.min(Number(h.max_height) || 1920, 1920) : Math.min(Number(h.max_height) || 1080, 1080);
  return {
    id: `coverr:${h.id}`,
    source: 'coverr',
    is_vertical: isVertical,
    duration: Number(h.duration) || 0,
    tags: Array.isArray(h.tags) ? h.tags.join(', ') : String(h.tags || ''),
    videos: {
      large: { url: mp4Url, width, height },
      tiny: { thumbnail: h.thumbnail || h.poster || '' }
    }
  };
}

/** One Coverr search (free watermark-free clips only). Results are cached for 24 hours under a separate key. */
async function searchCoverr(query, { fetchImpl = fetch, sleepImpl = sleep, cacheDir = SEARCH_CACHE, env = process.env } = {}) {
  const key = String(env.COVERR_API_KEY || '').trim();
  if (!key) return [];
  fs.mkdirSync(cacheDir, { recursive: true });
  const q = query.toLowerCase().trim().slice(0, 90);
  const file = path.join(cacheDir, `${crypto.createHash('sha1').update(`coverr:${q}`).digest('hex')}.json`);
  if (fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < DAY_MS) return JSON.parse(fs.readFileSync(file, 'utf8'));

  const trackedFetch = async (url, opts) => {
    try {
      const r = await fetchImpl(url, opts);
      await recordKeyUsage({
        key_name: 'TINY_WHYS_COVERR_API_KEY',
        provider: 'coverr',
        channel_id: 'tiny-whys',
        action: 'search',
        model: 'coverr-videos',
        ok: r.ok,
        http_status: r.status,
        error_class: r.ok ? null : classifyQuotaError(r.status),
        ...extractRateLimitHeaders(r),
      }, { skip: fetchImpl !== fetch });
      return r;
    } catch (e) {
      await recordKeyUsage({
        key_name: 'TINY_WHYS_COVERR_API_KEY',
        provider: 'coverr',
        channel_id: 'tiny-whys',
        action: 'search',
        model: 'coverr-videos',
        ok: false,
        error_class: classifyQuotaError(0, e?.message),
      }, { skip: fetchImpl !== fetch });
      throw e;
    }
  };

  const url = `https://api.coverr.co/videos?query=${encodeURIComponent(q)}&page_size=20&urls=true&filter=is_premium:false`;
  const res = await fetchWithRetry(url, `Coverr search "${q}"`, {
    fetchImpl: trackedFetch,
    sleepImpl,
    headers: { 'x-api-key': key },
    timeoutMs: 30000,
    maxAttempts: 2,
    baseDelayMs: 2000
  });
  const hits = ((await res.json()).hits || []).map(normalizeCoverrHit).filter(Boolean);
  fs.writeFileSync(file, JSON.stringify(hits));
  return hits;
}

/** Smallest file that still looks sharp when cropped to a vertical screen. */
function pickFile(hit) {
  const files = ['large', 'medium', 'small'].map((k) => hit.videos?.[k]).filter((f) => f?.url && f.width);
  const tall = files.filter((f) => f.height >= 1060).sort((a, b) => a.height - b.height);
  return tall.find((f) => f.height >= 1400) || tall[tall.length - 1] || null;
}

async function contactSheet(hits) {
  const images = await Promise.all(hits.map(async (h) => {
    try {
      const url = h.videos.tiny?.thumbnail || h.videos.small?.thumbnail || h.videos.medium?.thumbnail;
      const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
      return res.ok ? await loadImage(Buffer.from(await res.arrayBuffer())) : null;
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
    ctx.fillRect(x, y, 44, 34);
    ctx.fillStyle = '#FFE600';
    ctx.font = 'bold 26px Anton, sans-serif';
    ctx.fillText(String(i + 1), x + 8, y + 27);
  });
  return { image: canvas.toBuffer('image/jpeg', 85), hits: usable.map((u) => u.hit) };
}

const RULES = `Score 0-10: 9-10 = clearly shows the right subject/action for the line, striking; 7-8 = clearly shows the right subject or a closely related human/body detail (e.g., close-up of hands/fingers, brain, or muscle imagery); 5-6 = vague mood filler (a lake for "calm", a light bulb for "idea") or an unrelated literal word-pun (a steel highway bridge for "bridge of tissue", a gate padlock for "stuck finger", factory/watch gears for body anatomy); 0-4 = wrong.
Score 0-4 for: wrong objects, literal word-pun mismatches (highway bridge, gate padlock, gears/machines for human anatomy), animals when the line is about people, readable brand names, signs, logos or watermarks (even small ones), out-of-focus shots, very dark or murky shots, plain or empty backgrounds, adult or distressing content.`;

/** Step 1: shortlist clips from their preview images. */
async function shortlist(beat, script, sheet) {
  const r = await askJson(`You choose footage for a vertical science Short.
Full narration: "${script}"
Line being spoken: "${beat.text}"
Wanted on screen: ${beat.visual}

The image shows numbered video clips. Pick up to 3 clips that best show what the line means to someone watching without sound, best first.
${RULES}
Return JSON: {"picks":[{"number":1,"score":0}]}`, { images: [sheet.image], temperature: 0.1 });
  return (r.picks || []).filter((p) => Number(p.score) >= MIN_SCORE && sheet.hits[Number(p.number) - 1]).slice(0, 3).map((p) => sheet.hits[Number(p.number) - 1]);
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

const CROPS = [0.2, 0.5, 0.8];
const TILE = { w: 135, h: 240, gap: 14 };

/** Step 2: look at the real vertical crops at several moments and choose the one that will play. */
async function chooseMoment(beat, script, isHook, file, hit, seconds) {
  const last = Math.max(0, hit.duration - seconds - 0.2);
  const starts = [...new Set([0, 1 / 3, 2 / 3, 1].map((k) => Number((last * k).toFixed(2))))];
  const { w, h, gap } = TILE;
  const canvas = createCanvas(starts.length * (w * 2 + gap), CROPS.length * (h + gap));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#FF00FF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const still = path.join(path.dirname(file), 'moment.jpg');
  const options = [];
  for (const [c, start] of starts.entries()) {
    for (const [half, at] of [0.1, 0.85].entries()) {
      ffmpeg(['-ss', (start + seconds * at).toFixed(2), '-i', file, '-frames:v', '1', '-vf', 'scale=-2:480', still]);
      const img = await loadImage(fs.readFileSync(still));
      const cropW = Math.min(img.width, img.height * 9 / 16);
      CROPS.forEach((focus, row) => {
        const sx = Math.min(Math.max(img.width * focus - cropW / 2, 0), img.width - cropW);
        ctx.drawImage(img, sx, 0, cropW, img.height, c * (w * 2 + gap) + half * w, row * (h + gap), w, h);
      });
    }
  }
  CROPS.forEach((focusX, row) => starts.forEach((start, c) => {
    options.push({ start, focusX, c, row });
  }));
  options.forEach((o, i) => {
    const x = o.c * (w * 2 + gap);
    const y = o.row * (h + gap);
    ctx.fillStyle = '#000';
    ctx.fillRect(x, y, 46, 32);
    ctx.fillStyle = '#FFE600';
    ctx.font = '24px Anton, sans-serif';
    ctx.fillText(String(i + 1), x + 7, y + 25);
  });
  const r = await askJson(`Full narration of a vertical science Short: "${script}"
Line being spoken: "${beat.text}"
Wanted on screen: ${beat.visual}

The image shows numbered options for the same clip. Each option is a pair of frames: how the shot starts (left) and ends (right). This is exactly what viewers will see.
The picture must show what this line means in this story, not match an isolated word (a highway bridge for "bridge of tissue", a gate padlock for "stuck finger", factory/watch gears for body parts, a random eyeball when the line is about a hand, or keyboard typing when touching a foot all score 0-4).
Choose the option where the subject is clearly visible, complete and well framed in BOTH frames. Score the WORSE of the two frames: if the subject is missing or blurry in one of them, score 0-4. If the line is about several people or a reflection, they must be in the frame.${isHook ? '\nThis is the OPENING shot: the first frame must instantly show the subject and make people stop scrolling (for example, eyes must be open).' : ''}
${RULES}
Return JSON: {"pick":1,"score":0,"shows":"what is visible"}`, { images: [canvas.toBuffer('image/jpeg', 88)], temperature: 0.1 });
  const o = options[Number(r.pick) - 1];
  return o ? { start: o.start, focusX: o.focusX, score: Number(r.score) || 0, shows: String(r.shows || '') } : null;
}

async function download(hit, file) {
  const res = await fetchWithRetry(pickFile(hit).url, `Clip download #${hit.id}`, { timeoutMs: 180000, maxAttempts: 3, baseDelayMs: 2000 });
  const contentType = String(res.headers?.get?.('content-type') || '');
  if (/text\/html/i.test(contentType)) throw new Error(`Clip download #${hit.id} returned HTML instead of video`);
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

async function findClip(beat, index, seconds, script, taken, workDir) {
  const wanted = index === 0 ? MIN_HOOK_SCORE : MIN_SCORE;
  const file = path.join(workDir, `clip_${index + 1}.mp4`);
  const tried = new Set();
  const seen = [];
  let spare = null;
  let current = { ...beat };
  let queries = beat.queries;
  for (let round = 0; round < 4; round++) {
    const pool = new Map();
    for (const q of unseenQueries(queries, tried)) {
      (await search(q))
        .filter((h) => !taken.has(h.id) && h.duration >= seconds + 0.4 && pickFile(h) && !BAD_TAGS.test(h.tags || ''))
        .slice(0, 7)
        .forEach((h) => pool.set(h.id, h));
    }
    const hits = [...pool.values()].slice(0, 16);
    const sheet = hits.length ? await contactSheet(hits) : null;
    const picked = sheet ? await shortlist(current, script, sheet) : [];
    for (const hit of picked) {
      taken.add(hit.id);
      await download(hit, file);
      const m = await chooseMoment(current, script, index === 0, file, hit, seconds);
      if (m && m.score >= wanted) return { file, id: hit.id, duration: hit.duration, ...m };
      if (m && m.score >= LAST_RESORT_SCORE && m.score > (spare?.score || 0)) spare = { hit, m };
      seen.push(`${m?.score ?? 0}: ${m?.shows || 'unclear'}`);
    }
    if (round === 3) break;
    const shouldRefreshVisual = round > 0 || picked.length === 0;
    const more = shouldRefreshVisual
      ? await askJson(`Stock-video searches ${JSON.stringify([...tried])} did not find footage for the line "${beat.text}" (previous visual "${current.visual}" may be too hard to film${seen.length ? `; rejected: ${seen.slice(-3).join(' | ')}` : ''}).
${index === 0
    ? 'Pick a different, common everyday human or real-world shot that Pixabay definitely has and that fits this opening line (no niche poses or odd props),'
    : 'Pick a simple, concrete human, body, or everyday science scene that Pixabay actually films (e.g., close-up of hands or fingers, human brain, glowing nerve cells, muscle close-up — NEVER literal word puns like a bridge, gate padlock, smartphone, or machine gears),'} plus 3 simple 1-2 word searches not in ${JSON.stringify([...tried])}.
Return JSON: {"visual":"...","queries":["","",""]}`)
      : await askJson(`Stock-video searches ${JSON.stringify([...tried])} found candidates for "${beat.text}" (wanted: ${current.visual}) but none scored high enough (${seen.slice(-3).join(' | ')}).
Suggest 3 different simple 1-2 word searches not in ${JSON.stringify([...tried])} for ordinary footage that clearly shows this. Return JSON: {"queries":["","",""]}`);
    if (more.visual) current = { ...current, visual: String(more.visual) };
    queries = (more.queries || []).map(String);
  }
  if (spare && index > 0) {
    await download(spare.hit, file);
    return { file, id: spare.hit.id, duration: spare.hit.duration, ...spare.m };
  }
  const err = new Error(`No matching footage for "${beat.text}" (rejected: ${seen.join(' | ') || 'nothing found'})`);
  err.noFootage = true;
  err.beatIndex = index;
  err.beatText = beat.text;
  throw err;
}

/** Secondary real-footage fallback using free, non-AI Coverr clips. Never throws; returns null on miss or error. */
async function findCoverrClip(beat, index, seconds, script, taken, workDir, { searchImpl = searchCoverr, sheetImpl = contactSheet, shortlistImpl = shortlist, downloadImpl = download, chooseImpl = chooseMoment } = {}) {
  if (searchImpl === searchCoverr && !hasCoverr()) return null;
  const wanted = index === 0 ? MIN_HOOK_SCORE : MIN_SCORE;
  const file = path.join(workDir, `clip_${index + 1}.mp4`);
  const tried = new Set();
  const pool = new Map();
  let spare = null;

  try {
    for (const q of unseenQueries(beat.queries, tried).slice(0, 3)) {
      const hits = await searchImpl(q);
      hits
        .filter((h) => h && !taken.has(h.id) && h.duration >= seconds + 0.4 && pickFile(h) && !BAD_TAGS.test(h.tags || ''))
        .sort((a, b) => Number(Boolean(b.is_vertical)) - Number(Boolean(a.is_vertical)))
        .slice(0, 8)
        .forEach((h) => pool.set(h.id, h));
    }
    const hits = [...pool.values()].slice(0, 16);
    const sheet = hits.length ? await sheetImpl(hits) : null;
    const picked = sheet ? await shortlistImpl(beat, script, sheet) : [];
    for (const hit of picked) {
      taken.add(hit.id);
      await downloadImpl(hit, file);
      const m = await chooseImpl(beat, script, index === 0, file, hit, seconds);
      if (m && m.score >= wanted) return { file, id: hit.id, source: 'coverr', duration: hit.duration, ...m };
      if (m && m.score >= LAST_RESORT_SCORE && m.score > (spare?.score || 0)) spare = { hit, m };
    }
    if (spare && index > 0) {
      await downloadImpl(spare.hit, file);
      return { file, id: spare.hit.id, source: 'coverr', duration: spare.hit.duration, ...spare.m };
    }
  } catch (e) {
    console.warn(`  [coverr] fallback skipped for "${beat.text}": ${e.message}`);
  }
  return null;
}

/** Makes one verified clip per beat. `recentIds` are clips used in earlier videos. */
async function collectFootage(videoId, beats, timing, workDir, recentIds = [], cache = {}, deps = {}) {
  const planScenesImpl = deps.planScenesImpl || planScenes;
  const findClipImpl = deps.findClipImpl || findClip;
  const findCoverrImpl = deps.findCoverrImpl || findCoverrClip;
  const drawFallbackImpl = deps.drawFallbackImpl || drawFallback;
  const renderImageImpl = deps.renderImageImpl || renderImageClip;
  const renderSceneImpl = deps.renderSceneImpl || renderScene;

  const taken = new Set(recentIds);
  const script = beats.map((b) => b.text).join(' ');
  const drawingFor = await planScenesImpl(videoId, beats, cache);
  cache.clips = cache.clips || [];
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
    const file = drawn.image
      ? await renderImageImpl(drawn.image, onScreen, outFile)
      : await renderSceneImpl(drawn.scene, onScreen, outFile);
    console.log(`  beat ${i + 1} [${drawn.score}/10] "${beats[i].text}" -> ${drawn.image ? 'Cloudflare illustration' : 'animated drawing'}`);
    const item = { file, start: 0, focusX: 0.5, drawn: true, onScreen, scene: drawn.scene, image: drawn.image, score: drawn.score };
    cache.clips[i] = item;
    clips.push(item);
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
    const drawing = await drawingFor(i + 1, onScreen);
    if (drawing) {
      await saveDrawing(drawing, i, onScreen);
      continue;
    }
    try {
      const clip = await findClipImpl(beats[i], i, seconds, script, taken, workDir);
      console.log(`  beat ${i + 1} [${clip.score}/10] "${beats[i].text}" -> ${clip.shows}`);
      cache.clips[i] = clip;
      clips.push(clip);
    } catch (e) {
      const coverrClip = (e.noFootage || e.transient)
        ? await findCoverrImpl(beats[i], i, seconds, script, taken, workDir)
        : null;
      if (coverrClip) {
        console.log(`  beat ${i + 1} [${coverrClip.score}/10] [coverr] "${beats[i].text}" -> ${coverrClip.shows}`);
        cache.clips[i] = coverrClip;
        clips.push(coverrClip);
        continue;
      }
      if (i > 0 && e.noFootage && !cache.drawTried?.has(i + 1)) {
        cache.drawTried = cache.drawTried || new Set();
        const fb = await drawFallbackImpl(beats[i], beats[i - 1], beats[i + 1], onScreen, cache);
        cache.drawTried.add(i + 1);
        if (fb) {
          await saveDrawing(fb, i, onScreen);
          continue;
        }
      }
      throw e;
    }
  }
  return clips;
}

module.exports = {
  collectFootage,
  search,
  searchCoverr,
  normalizeCoverrHit,
  hasCoverr,
  pickFile,
  findCoverrClip,
  download,
  fetchWithRetry,
  hasUsableClips,
  unseenQueries,
  LAST_RESORT_SCORE
};
