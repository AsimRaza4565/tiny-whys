/**
 * slack_notify.js - Slack Incoming Webhook notices for Tiny Whys (never throws, never breaks a run).
 * Mirrors Everstoke's lib/slack.mjs + slack-notify.mjs message style so all channels share one Slack feed.
 *
 * Usage (CLI fallback for GitHub Actions `if: ${{ failure() || cancelled() }}` steps):
 *   node slack_notify.js run-failed
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { PUBLISH_HOUR_UTC, PUBLISH_MINUTE_UTC } = require('./schedule_config');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

const CHANNEL_NAME = 'Tiny Whys';
const GRACE_MIN = 10;
const LOOKBACK_HOURS = 36;
const NOTIFIED_KEEP_DAYS = 14;
const MIN_MS = 60 * 1000;
const HOUR_MS = 60 * MIN_MS;

const REASONS = [
  [/uploadLimitExceeded/i, 'YouTube upload limit reached for this channel'],
  [/AI unavailable.*(429|daily limit|quota|rate)|RESOURCE_EXHAUSTED|gemini.*(429|quota|rate)|(429|quota|rate).*gemini|groq.*(429|rate)|tokens per (minute|day)/i, 'AI daily limit reached (Gemini/Groq)'],
  [/AI unavailable/i, 'AI unavailable (Gemini/Groq)'],
  [/quotaExceeded|dailyLimitExceeded|daily upload budget|budget reached|quota budget/i, 'YouTube daily quota used up (resets 1 PM PKT)'],
  [/invalid_grant|expired or revoked|unauthorized_client|invalid_client|no refresh token|no token|token .*missing|login required|\b401\b/i, 'YouTube login expired, reconnect the channel'],
  [/Cannot read the channel/i, 'could not read YouTube channel'],
  [/No matching footage|pixabay/i, 'stock footage (Pixabay) failed'],
  [/Quality check failed/i, 'video quality check failed'],
  [/edge-tts|audio_engine|narration failed|\btts\b|voice/i, 'voice-over failed'],
  [/ffmpeg|render/i, 'video render failed'],
  [/ENOSPC|no space left/i, 'GitHub machine ran out of disk space'],
  [/ETIMEDOUT|ECONNRESET|ENOTFOUND|EAI_AGAIN|fetch failed|socket hang up|\b50[234]\b|Service Unavailable/i, 'network hiccup (usually fixes itself)'],
  [/timed out|timeout|aborted|SIGTERM/i, 'took too long and was stopped']
];

const STEPS = [
  [/token/i, 'YouTube token secret missing'],
  [/checkout/i, "GitHub couldn't download the code (re-run it)"],
  [/install|npm|dependenc/i, 'installing packages failed (re-run it)'],
  [/ffmpeg|tts|python|setup node|self-tests/i, 'setting up video tools failed (re-run it)'],
  [/commit|state/i, 'saving progress failed (the video may be fine)'],
  [/autopilot|heal|sweep|publish/i, 'the script crashed (see the run log)']
];

function plainReason(raw) {
  const s = String(raw || '');
  if (!s.trim()) return null;
  for (const [re, plain] of REASONS) if (re.test(s)) return plain;
  return null;
}

function briefReason(raw, max = 100) {
  const plain = plainReason(raw);
  if (plain) return plain;
  const s = String(raw || '').replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 3)}...` : s;
}

function plainStep(name) {
  const s = String(name || '');
  for (const [re, plain] of STEPS) if (re.test(s)) return plain;
  return s ? `step "${s}" failed` : null;
}

const scheduledText = ({ name = CHANNEL_NAME, kind = 'Short' } = {}) => `:calendar: *${name}*: ${kind} scheduled`;
const publishedText = ({ name = CHANNEL_NAME, kind = 'Short', late = false } = {}) => `:white_check_mark: *${name}*: ${kind} published${late ? ' (late)' : ''}`;
const missedText = ({ name = CHANNEL_NAME, kind = 'Short', status } = {}) => {
  const why = status === 'missing' ? 'the video was removed from YouTube' : `YouTube didn't publish it (still ${status || 'private'})`;
  return `:x: *${name}*: ${kind} not published — ${why}`;
};
const noVideoText = ({ name = CHANNEL_NAME, kind = 'Short' } = {}) => `:x: *${name}*: ${kind} not published — nothing was uploaded for its slot`;
const runFailedReasonText = (raw, { name = CHANNEL_NAME } = {}) => `:x: *${name}*: run failed — ${briefReason(raw) || 'see the run log'}`;

function runFailedText({ workflow, name = CHANNEL_NAME, step = null, status = 'failure' } = {}) {
  const wf = String(workflow || 'Workflow').replace(/^[^\p{L}\p{N}]+/u, '').split(/\s+[—-]\s+/)[0].trim() || 'Workflow';
  const why = status === 'cancelled' ? 'stopped (time limit or cancelled)' : (plainStep(step) || 'a step failed');
  return `:x: *${name}*: ${wf} run failed — ${why}`;
}

/** Posts one Slack message. Never throws; missing webhook is a logged no-op. */
async function postSlack(text, { env = process.env, fetchImpl = globalThis.fetch, log = console.log } = {}) {
  const url = String(env.SLACK_WEBHOOK_URL || '').trim();
  if (!url) {
    log('[slack] SLACK_WEBHOOK_URL not set, message skipped');
    return { ok: false, skipped: true };
  }
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text, unfurl_links: false, unfurl_media: false }),
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) {
      log(`[slack] post failed: HTTP ${res.status}`);
      return { ok: false, skipped: false };
    }
    log('[slack] message sent');
    return { ok: true, skipped: false };
  } catch (e) {
    log(`[slack] post failed: ${String(e?.message || e).slice(0, 80)}`);
    return { ok: false, skipped: false };
  }
}

function failureMarkerPath(env = process.env) {
  const key = String(env.TINYWHYS_SLACK_KEY || env.GITHUB_RUN_ID || '').replace(/[^a-zA-Z0-9_-]/g, '');
  return key ? path.join(os.tmpdir(), `tinywhys-slack-failed-${key}.flag`) : '';
}

function hasRunFailureNotice(env = process.env) {
  const file = failureMarkerPath(env);
  return Boolean(file && fs.existsSync(file));
}

function markRunFailureNotice(env = process.env) {
  const file = failureMarkerPath(env);
  if (!file) return;
  try { fs.writeFileSync(file, new Date().toISOString()); } catch { /* ignore */ }
}

async function notifyScheduled(opts = {}) {
  try {
    return await postSlack(scheduledText(), opts);
  } catch {
    return { ok: false, skipped: false };
  }
}

async function notifyRunError(errOrMsg, opts = {}) {
  const env = opts.env || process.env;
  if (hasRunFailureNotice(env)) return { ok: false, skipped: true };
  const raw = errOrMsg instanceof Error ? errOrMsg.message : errOrMsg;
  const r = await postSlack(runFailedReasonText(raw), opts);
  if (r.ok) markRunFailureNotice(env);
  return r;
}

function pruneNotified(notified = {}, now = new Date()) {
  const keep = {};
  let pruned = false;
  for (const [k, at] of Object.entries(notified || {})) {
    const t = Date.parse(at);
    if (Number.isFinite(t) && now.getTime() - t <= NOTIFIED_KEEP_DAYS * 24 * HOUR_MS) keep[k] = at;
    else pruned = true;
  }
  return { keep, pruned };
}

function slotAt(day) {
  return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), PUBLISH_HOUR_UTC, PUBLISH_MINUTE_UTC, 0));
}

/**
 * Checks scheduled videos whose 10:00 PM PKT (17:00 UTC) slot has passed by GRACE_MIN
 * and posts "Short published" / "Short not published" / "nothing was uploaded" once per video/slot.
 */
async function checkPublishWatch({ state = {}, live = [], now = new Date(), dryRun = false, env = process.env, fetchImpl = globalThis.fetch, log = console.log } = {}) {
  const { keep: notified, pruned } = pruneNotified(state.slackNotified || {}, now);
  const byId = new Map();
  for (const v of [...(state.lastVideos || []), ...(state.titleHistory || [])]) {
    if (v?.videoId && v?.publishAt) byId.set(v.videoId, v);
  }
  for (const v of live || []) {
    if (v?.id && v?.publishAt && !byId.has(v.id)) byId.set(v.id, { videoId: v.id, publishAt: v.publishAt });
  }

  const liveById = new Map((live || []).map((v) => [v.id, v]));
  const due = [...byId.values()].filter((v) => {
    if (notified[`published:${v.videoId}`]) return false;
    const age = now.getTime() - Date.parse(v.publishAt);
    return age >= GRACE_MIN * MIN_MS && age <= LOOKBACK_HOURS * HOUR_MS;
  });

  let changed = pruned;
  let sent = 0;
  async function say(key, text) {
    if (dryRun) {
      log(`  DRY RUN [slack] ${text}`);
      return;
    }
    const r = await postSlack(text, { env, fetchImpl, log });
    if (r.ok) {
      notified[key] = now.toISOString();
      changed = true;
      sent++;
    }
  }

  for (const v of due) {
    const yt = liveById.get(v.videoId);
    const status = yt ? (yt.privacyStatus || 'private') : 'missing';
    if (status === 'public') {
      const late = Boolean(notified[`missed:${v.videoId}`]);
      await say(`published:${v.videoId}`, publishedText({ late }));
    } else if (!notified[`missed:${v.videoId}`]) {
      await say(`missed:${v.videoId}`, missedText({ status }));
    }
  }

  const stateTimes = [...byId.values()].map((v) => Date.parse(v.publishAt)).filter(Number.isFinite);
  for (const back of [1, 0]) {
    const slot = slotAt(new Date(now.getTime() - back * 24 * HOUR_MS));
    const age = now.getTime() - slot.getTime();
    if (age < GRACE_MIN * MIN_MS || age > 24 * HOUR_MS) continue;
    const slotDay = slot.toISOString().slice(0, 10);
    const key = `noslot:${slot.toISOString()}`;
    if (notified[key]) continue;
    const inState = stateTimes.some((t) => Math.abs(t - slot.getTime()) <= 90 * MIN_MS);
    const inLive = (live || []).some((v) => (v.publishAt || '').startsWith(slotDay)
      || (v.privacyStatus === 'public' && (v.publishedAt || '').startsWith(slotDay)));
    if (!inState && !inLive) {
      await say(key, noVideoText());
    }
  }

  if (changed && !dryRun) state.slackNotified = notified;
  return { sent, changed };
}

async function failedStep(env = process.env) {
  if (!env.GH_TOKEN || !env.GITHUB_REPOSITORY || !env.GITHUB_RUN_ID) return null;
  try {
    const url = `${env.GITHUB_API_URL || 'https://api.github.com'}/repos/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}/attempts/${env.GITHUB_RUN_ATTEMPT || 1}/jobs?per_page=100`;
    const res = await fetch(url, {
      headers: { authorization: `Bearer ${env.GH_TOKEN}`, accept: 'application/vnd.github+json' },
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) return null;
    const jobs = (await res.json()).jobs || [];
    const mine = jobs.filter((j) => j.status === 'in_progress');
    for (const j of mine.length ? mine : jobs) {
      const step = (j.steps || []).find((s) => s.conclusion === 'failure');
      if (step) return step.name;
    }
  } catch { /* ignore */ }
  return null;
}

async function runCli() {
  if (process.argv[2] !== 'run-failed') {
    console.error('usage: node slack_notify.js run-failed');
    process.exit(2);
  }
  const status = process.env.JOB_STATUS || 'failure';
  if (status !== 'cancelled' && hasRunFailureNotice(process.env)) {
    console.log('[slack] failure notice already sent by script');
    return;
  }
  const step = await failedStep(process.env);
  await postSlack(runFailedText({ workflow: process.env.GITHUB_WORKFLOW || 'Workflow', step, status }));
}

if (require.main === module) {
  runCli().catch((e) => console.warn('[slack] run-failed error:', e.message));
}

module.exports = {
  briefReason,
  checkPublishWatch,
  hasRunFailureNotice,
  markRunFailureNotice,
  missedText,
  notifyRunError,
  notifyScheduled,
  noVideoText,
  plainReason,
  plainStep,
  postSlack,
  pruneNotified,
  publishedText,
  runFailedReasonText,
  runFailedText,
  scheduledText
};
