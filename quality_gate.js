/**
 * quality_gate.js - Checks the finished MP4 before upload. `node quality_gate.js` runs the self-tests.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { ffmpeg } = require('./video_renderer');
const { askJson } = require('./ai_client');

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
  const frames = timing.beats.map((b, i) => {
    const out = path.join(dir, `${i}.jpg`);
    ffmpeg(['-ss', ((b.start + b.end) / 2).toFixed(2), '-i', file, '-frames:v', '1', '-vf', 'scale=360:-2', out]);
    return fs.readFileSync(out);
  });
  fs.rmSync(dir, { recursive: true, force: true });
  const review = await askJson(`These are ${frames.length} frames, in order, from a science Short. Frame N is shown while line N is spoken. Captions show only 1-3 words at a time.
${beats.map((b, i) => `${i + 1}. ${b.text}`).join('\n')}
List only SERIOUS problems: misspelled on-screen text, text cut off by the screen edge, pictures clearly unrelated to the line (animated drawings with short labels are fine), inappropriate content, watermarks.
Return JSON: {"problems":[{"frame":number,"problem":"..."}]}`, { images: frames, temperature: 0.1 });
  (review.problems || []).forEach((p) => errors.push(`beat ${p.frame}: ${p.problem}`));
  return { measured: m, errors };
}

async function selfTest() {
  const assert = require('assert');
  const { everstokeWindow, getNextPublishSlotISO } = require('./schedule_config');
  const { captionGroups } = require('./video_renderer');
  const { checkScript, endsUnfinished, inventedFigures, isDuplicateTopic, writeScript } = require('./story_engine');
  const { cleanVideoTitle } = require('./yt_uploader');
  const at = (t) => new Date(`2026-12-04T${t}:00Z`);

  for (const t of ['01:07', '07:07', '11:49', '12:15', '13:07']) assert(everstokeWindow(at(t)), `${t} must be blocked`);
  for (const t of ['08:40', '09:40', '10:40', '15:10']) assert.strictEqual(everstokeWindow(at(t)), null, `${t} must be free`);
  assert.strictEqual(getNextPublishSlotISO(45, at('09:40')), '2026-12-04T17:00:00.000Z');
  assert.strictEqual(getNextPublishSlotISO(45, at('16:30')), '2026-12-05T17:00:00.000Z');

  const word = (text, beat, start) => ({ text, beat, start, end: start + 0.2 });
  const groups = captionGroups([word('Your', 0, 0), word('eyes', 0, 0.2), word('blink.', 0, 0.4), word('Why?', 1, 0.8)]);
  assert.deepStrictEqual(groups.map((g) => g.words.map((w) => w.show).join(' ')), ['YOUR EYES BLINK', 'WHY']);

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
  for (const v of require('./channel_rules.json').video_queue.filter((q) => q.status === 'planned')) {
    if (!cleanVideoTitle(v.title).endsWith('?')) console.warn(`Title of #${v.id} is not a question: ${v.title}`);
  }

  // Every hand-made drawing must belong to a real line and produce a picture
  const { sceneSheet } = require('./scene_engine');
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

  console.log('All self-tests passed');
}

if (require.main === module) {
  selfTest().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

module.exports = { checkVideo };
