/**
 * quality_gate.js - Checks the finished MP4 before upload. `node quality_gate.js` runs the self-tests.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { ffmpeg, captionGroups } = require('./video_renderer');
const { askJson } = require('./ai_client');

function expectedCaptionAt(groups, t) {
  const g = groups.find((x) => t >= x.start && t < x.end);
  return g ? g.words.map((w) => w.show).join(' ') : '';
}

function measure(file) {
  const log = ffmpeg(['-i', file, '-vf', 'blackdetect=d=0.2:pix_th=0.08,freezedetect=n=0.001:d=1.5', '-af', 'loudnorm=print_format=json', '-f', 'null', '-']);
  const [, h, m, s] = log.match(/Duration: (\d+):(\d+):([\d.]+)/);
  return {
    duration: Number(h) * 3600 + Number(m) * 60 + Number(s),
    vertical: /1080x1920/.test(log),
    stereo: /Audio:.*stereo/.test(log),
    black: /black_start/.test(log),
    frozen: /freeze_start/.test(log),
    lufs: Number(log.match(/"input_i" : "(-?[\d.]+)"/)?.[1])
  };
}

/** Technical checks, then Gemini watches one frame per beat for typos and wrong visuals. */
async function checkVideo(file, beats, timing) {
  const m = measure(file);
  const errors = [];
  if (m.duration < 25 || m.duration > 59) errors.push(`length ${m.duration}s is outside 25-59s`);
  if (!m.vertical) errors.push('not 1080x1920');
  if (!m.stereo) errors.push('audio is not stereo');
  if (m.black) errors.push('contains black frames');
  if (m.frozen) errors.push('picture freezes for over 1.5s');
  if (!(Math.abs(m.lufs + 14) <= 1.5)) errors.push(`loudness ${m.lufs} LUFS (target -14)`);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tinywhys-'));
  const groups = Array.isArray(timing?.words) ? captionGroups(timing.words) : [];
  const captions = [];
  const frames = timing.beats.map((b, i) => {
    const mid = (b.start + b.end) / 2;
    captions.push(expectedCaptionAt(groups, mid));
    const out = path.join(dir, `${i}.jpg`);
    ffmpeg(['-ss', mid.toFixed(2), '-i', file, '-frames:v', '1', '-vf', 'scale=480:-2', out]);
    return fs.readFileSync(out);
  });
  fs.rmSync(dir, { recursive: true, force: true });
  const lines = beats.map((b, i) => `${i + 1}. "${b.text}"${captions[i] ? ` (visible caption chunk at this frame: "${captions[i]}")` : ''}`).join('\n');
  const review = await askJson(`These are ${frames.length} frames, in order, from a vertical science Short. Frame N is captured midway through spoken line N. Captions intentionally display only 1-3 uppercase words at a time without punctuation.
${lines}
Do NOT flag a caption just because it shows a short 1-3 word slice of line N (such as the expected chunk shown in parentheses).
This video intentionally uses a HYBRID style mixing real-world live-action stock clips and clean 3D editorial science illustrations (glowing brains, neurons, spines, nerves, human silhouettes, body-part diagrams). Do NOT flag a frame for switching between live-action footage and 3D illustration, or for "inconsistent visual style" / "style continuity" — only flag actual content, quality, framing, or caption errors.
List EVERY serious visual problem (any flagged frame will be replaced automatically with a custom AI illustration):
- Raw green screen or blue chroma-key studio background.
- Digital countdown timers or big black-background numbers.
- Readable brand logos/text on shirts, signs, or objects (e.g. whiskey/clothing brand logos) or watermarks.
- Pitch-black, murky, underexposed, or horror-lit frames where the subject is hard to see.
- Misspelled on-screen text, text cut off by the screen edge, garbled AI text/labels, or a caption from a completely different line.
- Pictures clearly unrelated to line N or literal word-pun mismatches (e.g. GPS map for "map of vessels", grass for "air", guitar for "vibrations", rain gutter for "pipe", ribbons for "couples", dark hallway for "escape route", marching band for "same direction", fiery eyeball for "kitchen", skincare mask for "sealed lips", random window blinds, abstract CGI tunnels, or unrelated close-up of a stranger's face/angry man/smiling child).
- Wrong body action or badly cropped subject (especially Frame 1 hook: it must show what line 1 describes, not a random face or cropped shoulder).
- Inappropriate content.
Return JSON: {"problems":[{"frame":number,"problem":"..."}]}`, { images: frames, temperature: 0.1 });
  (review.problems || []).forEach((p) => errors.push(`beat ${p.frame}: ${p.problem}`));
  return { measured: m, errors };
}

async function selfTest() {
  process.env.TINY_WHYS_SKIP_DB = '1';
  const assert = require('assert');
  const { getNextPublishSlotISO } = require('./schedule_config');
  const { captionGroups, wrapThumbLines, selectThumbHighlights, renderThumbnailFromImage } = require('./video_renderer');
  const { checkScript, endsUnfinished, inventedFigures, isDuplicateTopic, generateNextTopic, writeScript, rewriteBeat } = require('./story_engine');
  const { search, hasUsableClips, unseenQueries, selectCandidates, shortlist, inspectImagePixels, pickFile, isVerticalHit, collectFootage, MIN_SCORE, SHORTLIST_MIN_SCORE, MAX_SHEET_CLIPS, MAX_SHORTLIST_PICKS } = require('./footage_engine');
  const { cleanVideoTitle } = require('./yt_uploader');
  const at = (t) => new Date(`2026-12-04T${t}:00Z`);

  assert.strictEqual(getNextPublishSlotISO(45, at('09:40')), '2026-12-04T17:00:00.000Z');
  assert.strictEqual(getNextPublishSlotISO(45, at('16:30')), '2026-12-05T17:00:00.000Z');

  const word = (text, beat, start) => ({ text, beat, start, end: start + 0.2 });
  const groups = captionGroups([word('Your', 0, 0), word('eyes', 0, 0.2), word('blink.', 0, 0.4), word('Why?', 1, 0.8)]);
  assert.deepStrictEqual(groups.map((g) => g.words.map((w) => w.show).join(' ')), ['YOUR EYES BLINK', 'WHY']);
  const jumbled = ['You', 'can', 'read', 'this', 'sentence', 'even', 'if', 'scrambled.'].map((w, i) => word(w, 0, i * 0.3));
  assert.strictEqual(expectedCaptionAt(captionGroups(jumbled), 1.1), 'THIS SENTENCE');

  assert(checkScript({ beats: [] }).length > 0);
  for (const t of ['But in a mirror, you never will, because...', 'And that is because.', 'It leads to', 'which is why...']) assert(endsUnfinished(t), t);
  for (const t of ['To everyone else, that voice is simply you.', 'Why not try it?']) assert(!endsUnfinished(t), t);
  // Every hand-written script waiting in the queue must be complete
  for (const v of require('./channel_rules.json').video_queue) if (v.status === 'planned' && v.beats) await writeScript(v);
  assert.deepStrictEqual(inventedFigures('You are blind three hours a day', 'about three every second'), ['hours']);
  assert(isDuplicateTopic('Why Do Chili Peppers Burn?', ['Why Do Chili Peppers Feel Hot']));
  assert(!isDuplicateTopic("Why Can't You Tickle Yourself?", ['Why Do Chili Peppers Feel Hot']));
  assert.strictEqual(cleanVideoTitle('Why Do Your Knuckles Crack #Shorts'), 'Why Do Your Knuckles Crack?');
  assert.strictEqual(cleanVideoTitle("Why You Can't Tickle Yourself"), "Why You Can't Tickle Yourself");
  assert.strictEqual(cleanVideoTitle('What Makes Bread Rise'), 'What Makes Bread Rise?');
  assert.strictEqual(cleanVideoTitle("Why Can't You Tickle Yourself"), "Why Can't You Tickle Yourself?");

  // Thumbnail keyword highlighting: explicit thumb_keywords + automatic fallback + rendered pixels
  const thumbCanvas = require('@napi-rs/canvas').createCanvas(1080, 1920);
  const thumbCtx = thumbCanvas.getContext('2d');
  const { lines: ringLines } = wrapThumbLines(thumbCtx, "Why Can't You Lift Your Ring Finger?");
  const ringSegsExplicit = selectThumbHighlights(ringLines, ['Ring Finger']);
  assert(ringSegsExplicit.some((ls) => ls.some((s) => s.highlight && s.text.includes('RING FINGER'))));
  assert(ringSegsExplicit.every((ls) => ls.every((s) => !s.highlight || !s.text.includes('WHY'))));
  const autoTickle = selectThumbHighlights(["WHY CAN'T YOU", 'TICKLE YOURSELF?']);
  assert.strictEqual(autoTickle[0].every((s) => !s.highlight), true);
  assert.deepStrictEqual(autoTickle[1], [
    { text: 'TICKLE', highlight: true },
    { text: 'YOURSELF?', highlight: false }
  ]);
  const autoColon = selectThumbHighlights(['BRAIN FREEZE:', 'WHY DOES IT HAPPEN?']);
  assert(autoColon[0].every((s) => s.highlight));
  assert(autoColon[1].every((s) => !s.highlight));

  const topicWithThumbKw = await generateNextTopic(101, [], {
    askImpl: async () => ({
      topic: 'Why do we get hiccups?',
      title: 'Why Do You Get Hiccups?',
      thumb_keywords: ['Hiccups'],
      hook: 'Your diaphragm just had a sudden spasm.',
      science_concept: 'Sudden involuntary contractions of the diaphragm snap your vocal cords shut.',
      description: 'Hiccups come from sudden diaphragm spasms.',
      tags: ['hiccups', 'diaphragm spasm', 'human body']
    })
  });
  assert.deepStrictEqual(topicWithThumbKw.thumb_keywords, ['Hiccups']);

  const tmpThumbDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tinywhys-thumb-'));
  try {
    const bgCanvas = require('@napi-rs/canvas').createCanvas(1080, 1920);
    const bgCtx = bgCanvas.getContext('2d');
    bgCtx.fillStyle = '#202634';
    bgCtx.fillRect(0, 0, 1080, 1920);
    const bgFile = path.join(tmpThumbDir, 'bg.png');
    const outThumb = path.join(tmpThumbDir, 'thumb.jpg');
    fs.writeFileSync(bgFile, bgCanvas.toBuffer('image/png'));
    const jpegBuf = await renderThumbnailFromImage(bgFile, "Why Can't You Tickle Yourself?", outThumb, ['Tickle']);
    assert(Buffer.isBuffer(jpegBuf) && jpegBuf.length > 0 && fs.existsSync(outThumb));
    const renderedImg = await require('@napi-rs/canvas').loadImage(outThumb);
    assert.strictEqual(renderedImg.width, 1080);
    assert.strictEqual(renderedImg.height, 1920);
    const verifyCanvas = require('@napi-rs/canvas').createCanvas(1080, 1920);
    const verifyCtx = verifyCanvas.getContext('2d');
    verifyCtx.drawImage(renderedImg, 0, 0);
    const px = verifyCtx.getImageData(0, 0, 1080, 1920).data;
    let yellowPx = 0;
    let whitePx = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i] > 230 && px[i + 1] > 205 && px[i + 2] < 60) yellowPx++;
      if (px[i] > 235 && px[i + 1] > 235 && px[i + 2] > 235) whitePx++;
    }
    assert(yellowPx > 1000 && whitePx > 1000, `expected yellow (${yellowPx}) and white (${whitePx}) thumbnail pixels`);
  } finally {
    fs.rmSync(tmpThumbDir, { recursive: true, force: true });
  }
  for (const v of require('./channel_rules.json').video_queue.filter((q) => q.status === 'planned')) {
    if (!cleanVideoTitle(v.title).endsWith('?')) console.warn(`Title of #${v.id} is not a question: ${v.title}`);
  }

  // Every hand-made drawing must belong to a real line and produce a picture
  const { sceneSheet, imagePreviewSheet } = require('./scene_engine');
  const { generateCloudflareImage, hasCloudflare } = require('./scene_writer');
  for (const v of require('./channel_rules.json').video_queue.filter((q) => q.status === 'planned')) {
    const file = path.join(__dirname, 'scenes', `${v.id}.js`);
    for (const [line, scene] of Object.entries(fs.existsSync(file) ? require(file) : {})) {
      assert(v.beats[line - 1], `scenes/${v.id}.js has a drawing for missing line ${line}`);
      await sceneSheet(scene, 3, [0.5], 90);
    }
  }

  const slack = require('./slack_notify');
  assert.strictEqual(slack.scheduledText(), ':calendar: *Tiny Whys*: Short scheduled');
  assert.strictEqual(slack.plainReason('AI unavailable: {"gemini-flash-latest":"HTTP 429"}'), 'AI daily limit reached (Gemini/Groq)');
  assert.strictEqual(slack.plainReason('No matching footage for "test"'), 'stock footage (Pixabay) failed');
  assert.strictEqual((await slack.postSlack('test', { env: {}, log: () => {} })).skipped, true);
  assert.strictEqual((await slack.postSlack('test', { env: { SLACK_WEBHOOK_URL: 'https://example.invalid' }, fetchImpl: async () => ({ ok: false, status: 500 }), log: () => {} })).ok, false);
  const posted = [];
  const fakeFetch = async (_u, o) => { posted.push(JSON.parse(o.body).text); return { ok: true }; };
  const fakeState = { lastVideos: [{ videoId: 'v1', publishAt: '2026-12-16T17:00:00.000Z' }] };
  await slack.checkPublishWatch({ state: fakeState, live: [{ id: 'v1', privacyStatus: 'public' }], now: new Date('2026-12-16T17:20:00Z'), env: { SLACK_WEBHOOK_URL: 'https://example.invalid' }, fetchImpl: fakeFetch, log: () => {} });
  assert.deepStrictEqual(posted, [':white_check_mark: *Tiny Whys*: Short published']);
  await slack.checkPublishWatch({ state: fakeState, live: [{ id: 'v1', privacyStatus: 'public' }], now: new Date('2026-12-16T17:25:00Z'), env: { SLACK_WEBHOOK_URL: 'https://example.invalid' }, fetchImpl: fakeFetch, log: () => {} });
  assert.strictEqual(posted.length, 1);

  const tmpCache = fs.mkdtempSync(path.join(os.tmpdir(), 'tinywhys-pix-'));
  try {
    const prevKey = process.env.PIXABAY_API_KEY;
    process.env.PIXABAY_API_KEY = 'test-key';
    let calls = 0;
    const retryOk = await search('jumbled letters', {
      cacheDir: tmpCache,
      sleepImpl: async () => {},
      fetchImpl: async () => (++calls < 3
        ? { ok: false, status: 500, headers: new Headers(), text: async () => 'upstream error' }
        : { ok: true, status: 200, headers: new Headers({ 'x-ratelimit-remaining': '99' }), json: async () => ({ hits: [{ id: 42 }] }) })
    });
    assert.strictEqual(calls, 3);
    assert.deepStrictEqual(retryOk, [{ id: 42 }]);

    let authCalls = 0;
    await assert.rejects(
      () => search('bad key', {
        cacheDir: tmpCache,
        sleepImpl: async () => {},
        fetchImpl: async () => (++authCalls, { ok: false, status: 403, headers: new Headers(), text: async () => 'Invalid API key' })
      }),
      /HTTP 403: Invalid API key/
    );
    assert.strictEqual(authCalls, 1);

    let failCalls = 0;
    await assert.rejects(
      () => search('always 500', {
        cacheDir: tmpCache,
        sleepImpl: async () => {},
        fetchImpl: async () => (++failCalls, { ok: false, status: 500, headers: new Headers(), text: async () => 'server error' })
      }),
      (e) => e.transient === true && /Pixabay search "always 500" HTTP 500/.test(e.message)
    );
    assert.strictEqual(failCalls, 4);
    if (prevKey === undefined) delete process.env.PIXABAY_API_KEY;
    else process.env.PIXABAY_API_KEY = prevKey;
  } finally {
    fs.rmSync(tmpCache, { recursive: true, force: true });
  }

  const fakeVideo = { topic: 'Why?', hook: 'You can see your nose.', science_concept: 'Your brain ignores constant input from your nose while staying alert to motion.' };
  const fakeBeats = Array.from({ length: 12 }, (_, i) => ({
    text: i === 0 ? fakeVideo.hook : 'Your brain quietly ignores steady visual signals from the nose.',
    visual: 'close up eye',
    queries: ['human eye', 'eye blink', 'eye']
  }));
  let sawFailedVisual = false;
  const swapped = await rewriteBeat(fakeVideo, fakeBeats, 11, 'No matching footage', {
    askImpl: async (p) => {
      sawFailedVisual = p.includes('close up eye') && p.includes('human eye');
      return { text: 'Your eyes notice movement right away instead.', visual: 'person looking around', queries: ['looking around', 'person face', 'eyes'] };
    }
  });
  assert(sawFailedVisual);
  assert(swapped && swapped.length === 12);
  assert.strictEqual(swapped[0].text, fakeVideo.hook);
  assert.strictEqual(swapped[11].text, 'Your eyes notice movement right away instead.');
  assert.strictEqual(swapped[5].text, fakeBeats[5].text);
  const badSwap = await rewriteBeat(fakeVideo, fakeBeats, 11, 'No matching footage', {
    askImpl: async () => ({ text: 'And because...', visual: 'eye', queries: ['eye'] })
  });
  assert.strictEqual(badSwap, null);

  assert.strictEqual(MIN_SCORE, 8);
  assert.strictEqual(SHORTLIST_MIN_SCORE, 6);
  const triedQueries = new Set();
  assert.deepStrictEqual(unseenQueries(['Hand', ' hand ', '', 'Desk'], triedQueries), ['Hand', 'Desk']);
  assert.deepStrictEqual(unseenQueries(['HAND', 'desk', 'Rope'], triedQueries), ['Rope']);
  const usable = [{ id: 10, duration: 6, tags: 'eye', videos: { large: { url: 'https://x/v.mp4', width: 1920, height: 1080 } } }];
  assert.strictEqual(await hasUsableClips(['eye'], new Set([10]), 4, async () => usable), false);
  assert.strictEqual(await hasUsableClips(['eye'], new Set(), 4, async () => usable), true);

  // Candidate pooling keeps Pixabay relevance order across queries and does not let vertical clips drown out landscape ones
  const mkHit = (id, width = 1920, height = 1080, tags = 'blue sky') => ({ id, duration: 8, tags, videos: { large: { url: `https://x/${id}.mp4`, width, height } } });
  const q1 = [mkHit(1), mkHit(2), mkHit(3, 1080, 1920), mkHit(4), mkHit(5), mkHit(6), mkHit(7), mkHit(8), mkHit(9)];
  const q2 = [mkHit(10), mkHit(2), mkHit(11, 1080, 1920), mkHit(12)];
  const pooled = selectCandidates([q1, q2], new Set(), 3);
  assert.strictEqual(pooled.rawCount, 13);
  assert.strictEqual(pooled.eligibleCount, 13);
  assert.deepStrictEqual(pooled.hits.slice(0, 4).map((h) => h.id), [1, 10, 2, 3]);
  assert(!pooled.hits.some((h) => h.id === 9), 'perQuery cap keeps q1 to top 8');
  assert(pooled.hits.length <= MAX_SHEET_CLIPS);

  // Shortlist uses unbiased prompt, accepts 6-7/10 thumbnails sorted desc, and exposes topScore/reason when rejected
  const slSheet = { image: Buffer.from('sheet'), hits: [mkHit(101), mkHit(102), mkHit(103), mkHit(104)] };
  let slPrompt = '';
  const slPass = await shortlist(
    { text: 'Look up at a clear blue sky.', visual: 'person looking up at blue sky' },
    'Look up at a clear blue sky.',
    slSheet,
    {
      askImpl: async (p) => {
        slPrompt = p;
        return { picks: [{ number: 1, score: 6 }, { number: 2, score: 7 }, { number: 3, score: 8 }, { number: 4, score: 5 }] };
      }
    }
  );
  assert(!/AI illustration/i.test(slPrompt), 'shortlist prompt must not bias toward AI illustrations');
  assert.deepStrictEqual(slPass.picks.map((h) => h.id), [103, 102, 101]);
  assert.strictEqual(slPass.picks.length, MAX_SHORTLIST_PICKS);
  assert.strictEqual(slPass.topScore, 8);
  const slMiss = await shortlist(
    { text: 'Look up at a clear blue sky.', visual: 'person looking up at blue sky' },
    'Look up at a clear blue sky.',
    slSheet,
    { askImpl: async () => ({ picks: [], topScore: 4, reason: 'only dark clouds' }) }
  );
  assert.deepStrictEqual(slMiss.picks, []);
  assert.strictEqual(slMiss.topScore, 4);
  assert.strictEqual(slMiss.reason, 'only dark clouds');

  // Parentheses stripped from captions and rejected in newly written scripts
  assert.deepStrictEqual(captionGroups([word('(both', 0, 0), word('clockwise)', 0, 0.2)]).map((g) => g.words.map((w) => w.show).join(' ')), ['BOTH CLOCKWISE']);
  assert(checkScript({ beats: fakeBeats.map((b, i) => (i === 1 ? { ...b, text: 'Both move together (both clockwise).' } : b)) }, '').some((e) => /parentheses/i.test(e)));

  // Vertical clip preference
  const mixedHit = {
    videos: {
      large: { url: 'https://x/land.mp4', width: 1920, height: 1080 },
      medium: { url: 'https://x/vert.mp4', width: 720, height: 1280 }
    }
  };
  assert.strictEqual(pickFile(mixedHit).url, 'https://x/vert.mp4');
  assert.strictEqual(isVerticalHit(mixedHit), true);

  // Deterministic pixel checks: reject neon green screen & pitch-black, allow bright subject on dark & normal scenes
  const { createCanvas } = require('@napi-rs/canvas');
  const mkImg = (drawFn) => { const c = createCanvas(120, 120); drawFn(c.getContext('2d')); return c; };
  assert.strictEqual(inspectImagePixels(mkImg((ctx) => { ctx.fillStyle = '#00FF20'; ctx.fillRect(0, 0, 120, 120); })).ok, false);
  assert.strictEqual(inspectImagePixels(mkImg((ctx) => { ctx.fillStyle = '#050505'; ctx.fillRect(0, 0, 120, 120); })).ok, false);
  assert.strictEqual(inspectImagePixels(mkImg((ctx) => {
    ctx.fillStyle = '#0A0E18'; ctx.fillRect(0, 0, 120, 120);
    ctx.fillStyle = '#40B0FF'; ctx.fillRect(25, 20, 70, 80); // bright diagram on dark navy
  })).ok, true);
  assert.strictEqual(inspectImagePixels(mkImg((ctx) => {
    ctx.fillStyle = '#E8D5C0'; ctx.fillRect(0, 0, 120, 120);
    ctx.fillStyle = '#3A6B35'; ctx.fillRect(0, 60, 120, 60); // natural foliage green must pass
  })).ok, true);

  let scriptCall = 0;
  const checked = await writeScript(fakeVideo, '', {
    askImpl: async (p) => {
      if (p.includes('fact-checker')) return { problems: [] };
      if (p.includes('REPLACE THIS LINE ONLY')) {
        return { text: 'Your eyes notice movement right away instead.', visual: 'person looking around', queries: ['looking around', 'eye', 'face'] };
      }
      scriptCall++;
      return {
        beats: fakeBeats.map((b, i) => (i === 5
          ? { text: b.text, visual: 'impossible prop', queries: ['no results query'] }
          : b))
      };
    },
    checkBeat: async (b) => !b.queries.includes('no results query')
  });
  assert.strictEqual(scriptCall, 1);
  assert.strictEqual(checked[5].text, 'Your eyes notice movement right away instead.');

  const tinyImg = require('@napi-rs/canvas').createCanvas(64, 64).toBuffer('image/png');
  const croppedPreview = await imagePreviewSheet(tinyImg, 180);
  assert(Buffer.isBuffer(croppedPreview) && croppedPreview.length > 0);
  assert.strictEqual(hasCloudflare({}), false);
  assert.strictEqual(hasCloudflare({ CLOUDFLARE_ACCOUNT_ID: 'acc', CLOUDFLARE_API_TOKEN: 'tok' }), true);

  // Cloudflare FLUX.2 Klein 4B native 9:16 FormData request + fallback to flux-1-schnell
  const { CF_PRIMARY_MODEL, CF_FALLBACK_MODEL, CF_WIDTH, CF_HEIGHT, planDrawings, drawFallback } = require('./scene_writer');
  const cfCalls = [];
  const cfBuf = await generateCloudflareImage('hand tendon diagram', {
    env: { CLOUDFLARE_ACCOUNT_ID: 'acc-1', CLOUDFLARE_API_TOKEN: 'tok-1' },
    sleepImpl: async () => {},
    fetchImpl: async (url, opts) => {
      cfCalls.push({ url, opts });
      return { ok: true, status: 200, json: async () => ({ success: true, result: { image: Buffer.from('fake-jpg').toString('base64') } }) };
    }
  });
  assert.strictEqual(cfCalls[0].url, `https://api.cloudflare.com/client/v4/accounts/acc-1/ai/run/${CF_PRIMARY_MODEL}`);
  assert(cfCalls[0].opts.body instanceof FormData, 'FLUX.2 Klein must use FormData');
  assert.strictEqual(cfCalls[0].opts.body.get('width'), String(CF_WIDTH));
  assert.strictEqual(cfCalls[0].opts.body.get('height'), String(CF_HEIGHT));
  assert.strictEqual(CF_WIDTH % 16, 0);
  assert.strictEqual(CF_HEIGHT % 16, 0);
  assert.strictEqual(cfBuf.toString(), 'fake-jpg');

  const fbCalls = [];
  const fbBuf = await generateCloudflareImage('nerve cell', {
    env: { CLOUDFLARE_ACCOUNT_ID: 'acc-1', CLOUDFLARE_API_TOKEN: 'tok-1' },
    sleepImpl: async () => {},
    fetchImpl: async (url, opts) => {
      fbCalls.push({ url, opts });
      if (url.includes(CF_PRIMARY_MODEL)) return { ok: false, status: 404, text: async () => 'not found' };
      return { ok: true, status: 200, json: async () => ({ success: true, result: { image: Buffer.from('schnell-jpg').toString('base64') } }) };
    }
  });
  assert.strictEqual(fbCalls.length, 2);
  assert(fbCalls[1].url.includes(CF_FALLBACK_MODEL));
  assert.strictEqual(fbBuf.toString(), 'schnell-jpg');

  // Stock-first hybrid planner: aims for ~60-70% stock, allows AI on hook/outro only when needed, does not force omitted line 1 to AI
  let planPrompt = '';
  const plan = await planDrawings(fakeBeats.slice(0, 3), {
    askImpl: async (p) => {
      planPrompt = p;
      return {
        plan: [
          { line: 1, source: 'ai', idea: 'hook visual' },
          { line: 2, source: 'stock' },
          { line: 3, source: 'ai', idea: 'outro visual' }
        ]
      };
    }
  });
  assert(/STOCK-FIRST/i.test(planPrompt) && /60-70% "stock"/.test(planPrompt), 'planner must use stock-first hybrid target');
  assert.deepStrictEqual(plan, { 1: 'hook visual', 3: 'outro visual' });
  const omittedLine1 = await planDrawings(fakeBeats.slice(0, 2), {
    askImpl: async () => ({ plan: [{ line: 2, source: 'ai', idea: 'anatomy diagram' }] })
  });
  assert.deepStrictEqual(omittedLine1, { 2: 'anatomy diagram' });

  // drawFallback rescues via SVG if Cloudflare fails
  const svgRes = await drawFallback(fakeBeats[0], null, fakeBeats[1], 3, {}, {
    idea: 'close up eye',
    env: { CLOUDFLARE_ACCOUNT_ID: 'acc', CLOUDFLARE_API_TOKEN: 'tok' },
    sleepImpl: async () => {},
    fetchImpl: async () => ({ ok: false, status: 403, text: async () => 'forbidden' }),
    askImpl: async () => ({ score: 8 }),
    svgFallback: async () => ({ scene: () => '', score: 8 })
  });
  assert(svgRes && typeof svgRes.scene === 'function');

  // collectFootage routes forceAi beats AND Pixabay HTTP 500 straight to AI without failing
  const tmpWork = fs.mkdtempSync(path.join(os.tmpdir(), 'tinywhys-hybrid-'));
  try {
    let pixabayCalls = 0;
    const aiRescued = [];
    const testBeats = [fakeBeats[0], fakeBeats[1]];
    const testTiming = { duration: 6, beats: [{ start: 0, end: 3 }, { start: 3, end: 6 }] };
    const testCache = { forceAi: new Set([1]) };
    const resClips = await collectFootage(999, testBeats, testTiming, tmpWork, [], testCache, {
      planScenesImpl: async () => async () => null,
      findClipImpl: async () => { pixabayCalls++; const e = new Error('Pixabay HTTP 500'); throw e; },
      drawFallbackImpl: async (beat, _p, _n, _s, _c, opts) => {
        aiRescued.push({ text: beat.text, fb: opts.extraFeedback });
        return { image: tinyImg, score: 9 };
      },
      renderImageImpl: async (_buf, _sec, outFile, opts) => {
        fs.writeFileSync(outFile, 'mp4');
        assert(opts.motion);
        return outFile;
      }
    });
    assert.strictEqual(resClips.length, 2);
    assert.strictEqual(pixabayCalls, 1); // beat 1 skipped Pixabay completely via forceAi; beat 2 rescued HTTP 500
    assert.strictEqual(aiRescued.length, 2);

    // Pixabay noFootage miss marks forceAi, and AI failure throws err.aiFailed instead of stale Pixabay error
    const missCache = {};
    let missStockCalls = 0;
    await assert.rejects(
      () => collectFootage(998, [fakeBeats[0]], { duration: 3, beats: [{ start: 0, end: 3 }] }, tmpWork, [], missCache, {
        planScenesImpl: async () => async () => null,
        findClipImpl: async () => { missStockCalls++; const e = new Error('No matching footage'); e.noFootage = true; throw e; },
        drawFallbackImpl: async (_b, _p, _n, _s, c) => { c.lastDrawError = 'Scored 2/10. bad pose'; return null; }
      }),
      (e) => e.aiFailed === true && e.beatIndex === 0 && e.stockMiss === true && /AI visual failed/.test(e.message) && /Scored 2\/10/.test(e.message)
    );
    assert.strictEqual(missStockCalls, 1);
    assert(missCache.forceAi.has(1), 'Pixabay noFootage miss must add beat to forceAi');

    // Retry with forceAi skips Pixabay completely even when AI fails again
    await assert.rejects(
      () => collectFootage(998, [fakeBeats[0]], { duration: 3, beats: [{ start: 0, end: 3 }] }, tmpWork, [], missCache, {
        planScenesImpl: async () => async () => null,
        findClipImpl: async () => { missStockCalls++; throw new Error('must not call Pixabay'); },
        drawFallbackImpl: async (_b, _p, _n, _s, c) => { c.lastDrawError = 'Scored 3/10'; return null; }
      }),
      (e) => e.aiFailed === true && /forceAi/.test(e.message)
    );
    assert.strictEqual(missStockCalls, 1, 'forceAi beat must never fall through to Pixabay');

    // If planScenes already tried AI and failed, a stock miss must not double-call drawFallback
    let doubleDrawCalls = 0;
    const planFailCache = { drawTried: new Set() };
    await assert.rejects(
      () => collectFootage(997, [fakeBeats[0]], { duration: 3, beats: [{ start: 0, end: 3 }] }, tmpWork, [], planFailCache, {
        planScenesImpl: async () => async (line) => { planFailCache.drawTried.add(line); planFailCache.lastDrawError = 'plan AI failed'; return null; },
        findClipImpl: async () => { const e = new Error('No matching footage'); e.noFootage = true; throw e; },
        drawFallbackImpl: async () => { doubleDrawCalls++; return null; }
      }),
      (e) => e.aiFailed === true && /plan AI failed/.test(e.message)
    );
    assert.strictEqual(doubleDrawCalls, 0);
  } finally {
    fs.rmSync(tmpWork, { recursive: true, force: true });
  }

  // drawCloudflareImage rejects 5/10 normally, keeps >=4/10 on finalRescue (even past cap), rejects 2/10 always
  const { drawCloudflareImage, MAX_CF_IMAGES } = require('./scene_writer');
  const mockCfEnv = { CLOUDFLARE_ACCOUNT_ID: 'acc-1', CLOUDFLARE_API_TOKEN: 'tok-1' };
  const mockCfFetch = async () => ({ ok: true, status: 200, json: async () => ({ success: true, result: { image: tinyImg.toString('base64') } }) });
  const normalLow = await drawCloudflareImage(fakeBeats[0], 'simple hand', {}, {
    minScore: 6,
    allowBestAny: false,
    env: mockCfEnv,
    fetchImpl: mockCfFetch,
    sleepImpl: async () => {},
    askImpl: async () => ({ score: 5, fix: 'slightly off' })
  });
  assert.strictEqual(normalLow, null);
  const rescueCache = { cfCount: MAX_CF_IMAGES };
  const rescueKept = await drawCloudflareImage(fakeBeats[0], 'simple hand', rescueCache, {
    minScore: 6,
    allowBestAny: true,
    env: mockCfEnv,
    fetchImpl: mockCfFetch,
    sleepImpl: async () => {},
    askImpl: async () => ({ score: 5, fix: 'slightly off' })
  });
  assert(rescueKept && rescueKept.score === 5);
  const rescueReject = await drawCloudflareImage(fakeBeats[0], 'simple hand', {}, {
    minScore: 6,
    allowBestAny: true,
    env: mockCfEnv,
    fetchImpl: mockCfFetch,
    sleepImpl: async () => {},
    askImpl: async () => ({ score: 2, fix: 'wrong subject' })
  });
  assert.strictEqual(rescueReject, null);

  const ledger = require('./usage_ledger');
  assert.strictEqual(ledger.YT_METHOD_COSTS['videos.insert'], 1600);
  assert.strictEqual(ledger.classifyQuotaError(429, 'RequestsPerDay'), 'daily_quota');
  assert.strictEqual(await ledger.recordKeyUsage({ key_name: 'k', provider: 'gemini', action: 'text' }), false);

  console.log('All self-tests passed');
}

module.exports = { checkVideo, expectedCaptionAt };

if (require.main === module) {
  selfTest().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
