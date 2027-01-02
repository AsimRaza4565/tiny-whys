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
    ffmpeg(['-ss', mid.toFixed(2), '-i', file, '-frames:v', '1', '-vf', 'scale=360:-2', out]);
    return fs.readFileSync(out);
  });
  fs.rmSync(dir, { recursive: true, force: true });
  const lines = beats.map((b, i) => `${i + 1}. "${b.text}"${captions[i] ? ` (visible caption chunk at this frame: "${captions[i]}")` : ''}`).join('\n');
  const review = await askJson(`These are ${frames.length} frames, in order, from a science Short. Frame N is captured midway through spoken line N. Captions intentionally display only 1-3 uppercase words at a time without punctuation.
${lines}
Do NOT flag a caption just because it shows a short 1-3 word slice of line N (such as the expected chunk shown in parentheses).
List only SERIOUS problems: misspelled on-screen text, text cut off by the screen edge, a caption from a completely different line, pictures clearly unrelated to the line or literal word-pun mismatches (e.g. a highway bridge for "bridge of tissue", a gate padlock for a stuck finger, factory gears for body parts), inappropriate content, watermarks.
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
  const { search, hasUsableClips, unseenQueries, LAST_RESORT_SCORE } = require('./footage_engine');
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

  assert.strictEqual(LAST_RESORT_SCORE, 6);
  const triedQueries = new Set();
  assert.deepStrictEqual(unseenQueries(['Hand', ' hand ', '', 'Desk'], triedQueries), ['Hand', 'Desk']);
  assert.deepStrictEqual(unseenQueries(['HAND', 'desk', 'Rope'], triedQueries), ['Rope']);
  const usable = [{ id: 10, duration: 6, tags: 'eye', videos: { large: { url: 'https://x/v.mp4', width: 1920, height: 1080 } } }];
  assert.strictEqual(await hasUsableClips(['eye'], new Set([10]), 4, async () => usable), false);
  assert.strictEqual(await hasUsableClips(['eye'], new Set(), 4, async () => usable), true);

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
  let cfReq = null;
  const cfBuf = await generateCloudflareImage('hand tendon diagram', {
    env: { CLOUDFLARE_ACCOUNT_ID: 'acc-1', CLOUDFLARE_API_TOKEN: 'tok-1' },
    sleepImpl: async () => {},
    fetchImpl: async (url, opts) => {
      cfReq = { url, opts };
      return { ok: true, status: 200, json: async () => ({ success: true, result: { image: Buffer.from('fake-jpg').toString('base64') } }) };
    }
  });
  assert.strictEqual(cfReq.url, 'https://api.cloudflare.com/client/v4/accounts/acc-1/ai/run/@cf/black-forest-labs/flux-1-schnell');
  assert.strictEqual(JSON.parse(cfReq.opts.body).steps, 4);
  assert.strictEqual(cfBuf.toString(), 'fake-jpg');

  const { recordFailedRun, buildDescription } = require('./daily_autopilot');
  const noFootVideo = { id: 901, status: 'planned' };
  const noFootErr = new Error('No matching footage for "test"');
  noFootErr.noFootage = true;
  recordFailedRun({ video_queue: [noFootVideo] }, noFootVideo, noFootErr, () => {});
  assert.strictEqual(noFootVideo.failedRuns, 1);
  assert.strictEqual(noFootVideo.status, 'planned');
  recordFailedRun({ video_queue: [noFootVideo] }, noFootVideo, noFootErr, () => {});
  assert.strictEqual(noFootVideo.failedRuns, 2);
  assert.strictEqual(noFootVideo.status, 'failed');

  const transientVideo = { id: 902, status: 'planned' };
  recordFailedRun({ video_queue: [transientVideo] }, transientVideo, new Error('Pixabay HTTP 500'), () => {});
  assert.strictEqual(transientVideo.failedRuns, 1);
  assert.strictEqual(transientVideo.status, 'planned');
  recordFailedRun({ video_queue: [transientVideo] }, transientVideo, new Error('Pixabay HTTP 500'), () => {});
  assert.strictEqual(transientVideo.failedRuns, 2);
  assert.strictEqual(transientVideo.status, 'failed');

  // Coverr attribution only appears when a Coverr clip was used
  assert(!/coverr/i.test(buildDescription({ description: 'Test.' }, { title: 'Deep Haze' })));
  assert(/Videos by Coverr \(https:\/\/coverr\.co\)/.test(buildDescription({ description: 'Test.' }, { title: 'Deep Haze' }, { usedCoverr: true })));

  // Coverr normalization strictly filters out premium/watermarked & AI-generated clips
  const { normalizeCoverrHit, searchCoverr, findCoverrClip, collectFootage, pickFile } = require('./footage_engine');
  assert.strictEqual(normalizeCoverrHit({ id: 'p1', is_premium: true, is_ai_generated: false, urls: { mp4_download: 'https://cdn/p.mp4' } }), null);
  assert.strictEqual(normalizeCoverrHit({ id: 'a1', is_premium: false, is_ai_generated: true, urls: { mp4_download: 'https://cdn/a.mp4' } }), null);
  assert.strictEqual(normalizeCoverrHit({ id: 'n1', is_premium: false, is_ai_generated: false, urls: {} }), null);
  const okCoverr = normalizeCoverrHit({
    id: 'abc123',
    is_premium: false,
    is_ai_generated: false,
    is_vertical: true,
    duration: '8.5',
    max_width: 2160,
    max_height: 3840,
    tags: ['eye', 'close up'],
    thumbnail: 'https://cdn.coverr.co/t.jpg',
    urls: { mp4_download: 'https://cdn.coverr.co/v.mp4?download=true' }
  });
  assert.strictEqual(okCoverr.id, 'coverr:abc123');
  assert.strictEqual(okCoverr.source, 'coverr');
  assert.strictEqual(okCoverr.duration, 8.5);
  assert.strictEqual(okCoverr.tags, 'eye, close up');
  assert.strictEqual(pickFile(okCoverr).height, 1920);
  const lowResCoverr = normalizeCoverrHit({
    id: 'low1',
    is_premium: false,
    is_ai_generated: false,
    is_vertical: false,
    duration: '6',
    max_width: 1280,
    max_height: 720,
    urls: { mp4_download: 'https://cdn.coverr.co/low.mp4' }
  });
  assert.strictEqual(pickFile(lowResCoverr), null);

  // searchCoverr uses x-api-key header, filter=is_premium:false, urls=true, and separate cache key
  const covCache = fs.mkdtempSync(path.join(os.tmpdir(), 'tinywhys-cov-'));
  try {
    let covCall = null;
    const covHits = await searchCoverr('blue sky', {
      cacheDir: covCache,
      env: { COVERR_API_KEY: 'cov-key' },
      sleepImpl: async () => {},
      fetchImpl: async (url, opts) => {
        covCall = { url, opts };
        return {
          ok: true,
          status: 200,
          headers: new Headers(),
          json: async () => ({
            hits: [
              { id: 'free1', is_premium: false, is_ai_generated: false, duration: '7', max_width: 1920, max_height: 1080, tags: ['sky'], thumbnail: 'https://t', urls: { mp4_download: 'https://v.mp4' } },
              { id: 'prem1', is_premium: true, is_ai_generated: false, duration: '7', max_width: 1920, max_height: 1080, tags: ['sky'], thumbnail: 'https://t', urls: { mp4_download: 'https://v2.mp4' } },
              { id: 'ai1', is_premium: false, is_ai_generated: true, duration: '7', max_width: 1920, max_height: 1080, tags: ['sky'], thumbnail: 'https://t', urls: { mp4_download: 'https://v3.mp4' } }
            ]
          })
        };
      }
    });
    assert(/urls=true/.test(covCall.url) && /filter=is_premium:false/.test(covCall.url));
    assert.strictEqual(covCall.opts.headers['x-api-key'], 'cov-key');
    assert.deepStrictEqual(covHits.map((h) => h.id), ['coverr:free1']);
    const cachedCov = await searchCoverr('blue sky', {
      cacheDir: covCache,
      env: { COVERR_API_KEY: 'cov-key' },
      fetchImpl: async () => { throw new Error('must use cache'); }
    });
    assert.deepStrictEqual(cachedCov.map((h) => h.id), ['coverr:free1']);
  } finally {
    fs.rmSync(covCache, { recursive: true, force: true });
  }

  // findCoverrClip honors MIN_HOOK_SCORE for beat 1 and returns source:'coverr' when matched
  const covMatch = await findCoverrClip(fakeBeats[0], 0, 3, 'script', new Set(), os.tmpdir(), {
    searchImpl: async () => [okCoverr],
    sheetImpl: async (hits) => ({ image: Buffer.from('s'), hits }),
    shortlistImpl: async (_b, _s, sh) => sh.hits,
    downloadImpl: async () => {},
    chooseImpl: async () => ({ start: 0, focusX: 0.5, score: 8, shows: 'macro eye' })
  });
  assert(covMatch && covMatch.source === 'coverr' && covMatch.id === 'coverr:abc123');
  const covHookLow = await findCoverrClip(fakeBeats[0], 0, 3, 'script', new Set(), os.tmpdir(), {
    searchImpl: async () => [okCoverr],
    sheetImpl: async (hits) => ({ image: Buffer.from('s'), hits }),
    shortlistImpl: async (_b, _s, sh) => sh.hits,
    downloadImpl: async () => {},
    chooseImpl: async () => ({ start: 0, focusX: 0.5, score: 7, shows: 'macro eye' })
  });
  assert.strictEqual(covHookLow, null);

  // collectFootage order: Pixabay primary (0 Coverr calls) -> Coverr fallback on miss -> AI fallback when both miss -> Coverr rescues HTTP 500
  const covWork = fs.mkdtempSync(path.join(os.tmpdir(), 'tinywhys-order-'));
  try {
    let coverrCalls = 0;
    let drawCalls = 0;
    const timing2 = { duration: 6, beats: [{ start: 0, end: 3 }, { start: 3, end: 6 }] };
    const out1 = await collectFootage(995, fakeBeats.slice(0, 2), timing2, covWork, [], {}, {
      planScenesImpl: async () => async () => null,
      findClipImpl: async (_b, idx) => {
        if (idx === 0) return { file: 'pix1.mp4', id: 1, start: 0, focusX: 0.5, duration: 5, score: 9, shows: 'pix ok' };
        const e = new Error('No matching footage'); e.noFootage = true; throw e;
      },
      findCoverrImpl: async () => {
        coverrCalls++;
        return { file: 'cov2.mp4', id: 'coverr:x', source: 'coverr', start: 0, focusX: 0.5, duration: 6, score: 8, shows: 'cov ok' };
      },
      drawFallbackImpl: async () => { drawCalls++; return null; }
    });
    assert.strictEqual(coverrCalls, 1);
    assert.strictEqual(drawCalls, 0);
    assert.strictEqual(out1[0].id, 1);
    assert.strictEqual(out1[1].source, 'coverr');

    // When both Pixabay and Coverr miss on beat 2, AI fallback runs
    let covMiss = 0;
    const out2 = await collectFootage(994, fakeBeats.slice(0, 2), timing2, covWork, [], {}, {
      planScenesImpl: async () => async () => null,
      findClipImpl: async (_b, idx) => {
        if (idx === 0) return { file: 'pix1.mp4', id: 1, start: 0, focusX: 0.5, duration: 5, score: 9, shows: 'pix ok' };
        const e = new Error('No matching footage'); e.noFootage = true; throw e;
      },
      findCoverrImpl: async () => { covMiss++; return null; },
      drawFallbackImpl: async () => { drawCalls++; return { image: tinyImg, score: 8 }; },
      renderImageImpl: async (_buf, _sec, outFile) => { fs.writeFileSync(outFile, 'mp4'); return outFile; }
    });
    assert.strictEqual(covMiss, 1);
    assert.strictEqual(drawCalls, 1);
    assert.strictEqual(out2[1].drawn, true);

    // When Pixabay returns HTTP 500 on beat 1 and Coverr also misses, rethrow the original transient error (not noFootage)
    await assert.rejects(
      () => collectFootage(993, [fakeBeats[0]], { duration: 3, beats: [{ start: 0, end: 3 }] }, covWork, [], {}, {
        planScenesImpl: async () => async () => null,
        findClipImpl: async () => { const e = new Error('Pixabay HTTP 500'); e.transient = true; throw e; },
        findCoverrImpl: async () => null
      }),
      (e) => e.transient === true && !e.noFootage && /Pixabay HTTP 500/.test(e.message)
    );
  } finally {
    fs.rmSync(covWork, { recursive: true, force: true });
  }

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
