/**
 * usage_ledger.js - Fail-soft Postgres ledger for Tiny Whys:
 *   1. Logs Gemini, Groq, Pixabay, Cloudflare, and YouTube Data API calls into
 *      the shared `key_usage_events` table under `TINY_WHYS_*` logical key names.
 *   2. Reads pause state from `external_channel_controls` so Everstoke Studio
 *      can pause/resume Tiny Whys across both localhost and Vercel without git commits.
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env'), quiet: true });

const PT_TZ = 'America/Los_Angeles';

const YT_METHOD_COSTS = Object.freeze({
  'videos.insert': 1600,
  'thumbnails.set': 50,
  'commentThreads.insert': 50,
  'search.list': 100,
  'videos.list': 1,
  'channels.list': 1,
  'playlistItems.list': 1,
  'commentThreads.list': 1,
});

const ENSURE_KEY_USAGE_SQL = `CREATE TABLE IF NOT EXISTS key_usage_events (
  id bigserial PRIMARY KEY,
  key_name TEXT NOT NULL,
  provider TEXT NOT NULL,
  channel_id TEXT,
  action TEXT NOT NULL,
  model TEXT,
  calls INTEGER NOT NULL DEFAULT 1,
  tokens INTEGER NOT NULL DEFAULT 0,
  quota_units INTEGER NOT NULL DEFAULT 0,
  ok BOOLEAN NOT NULL DEFAULT true,
  http_status INTEGER,
  error_class TEXT,
  rate_limit_limit INTEGER,
  rate_limit_remaining INTEGER,
  rate_limit_reset TEXT,
  pt_day TEXT NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
)`;

const ENSURE_KEY_USAGE_INDEX_SQL = [
  'CREATE INDEX IF NOT EXISTS key_usage_events_pt_day_idx ON key_usage_events (pt_day, key_name)',
  'CREATE INDEX IF NOT EXISTS key_usage_events_key_created_idx ON key_usage_events (key_name, created_at DESC, id DESC)',
];

const ENSURE_CONTROLS_SQL = `CREATE TABLE IF NOT EXISTS external_channel_controls (
  slug TEXT PRIMARY KEY,
  paused BOOLEAN NOT NULL DEFAULT false,
  paused_until TEXT,
  updated_by TEXT,
  updated_at timestamptz NOT NULL DEFAULT now()
)`;

function ptDateKey(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: PT_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function stripQuotes(s) {
  return String(s || '').trim().replace(/^(['"])(.*)\1$/, '$2');
}

function extractRateLimitHeaders(res) {
  const get = (name) => {
    try { return res?.headers?.get?.(name) ?? null; } catch { return null; }
  };
  const intOrNull = (v) => {
    if (v == null || v === '') return null;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? Math.trunc(n) : null;
  };
  const limitRaw = get('x-ratelimit-limit-requests') ?? get('x-ratelimit-limit') ?? get('ratelimit-limit');
  const remRaw = get('x-ratelimit-remaining-requests') ?? get('x-ratelimit-remaining') ?? get('ratelimit-remaining');
  const resetRaw = get('x-ratelimit-reset-requests') ?? get('x-ratelimit-reset') ?? get('ratelimit-reset');
  return {
    rate_limit_limit: intOrNull(limitRaw),
    rate_limit_remaining: intOrNull(remRaw),
    rate_limit_reset: resetRaw != null && String(resetRaw).trim() ? String(resetRaw).trim().slice(0, 48) : null,
  };
}

function classifyQuotaError(status, detail = '') {
  const msg = String(detail || '');
  if (/per.?day|daily|RequestsPerDay|quotaExceeded|dailyLimitExceeded|userRateLimitExceeded|limit exceeded/i.test(msg)) {
    return 'daily_quota';
  }
  if (status === 429) return 'rate_limited';
  if (status === 403 && /quota/i.test(msg)) return 'daily_quota';
  if (typeof status === 'number' && status >= 400) return 'http_error';
  return 'network_error';
}

let sqlClient = null;
let sqlUrl = '';
let schemaEnsured = false;
let controlsEnsured = false;

function getSql() {
  if (process.env.TINY_WHYS_SKIP_DB === '1') return null;
  const raw = stripQuotes(process.env.DATABASE_URL);
  if (!raw) return null;
  if (sqlClient && sqlUrl === raw) return sqlClient;
  const pgMod = require('postgres');
  const postgres = typeof pgMod === 'function' ? pgMod : pgMod.default;
  sqlClient = postgres(raw, {
    ssl: 'require',
    max: 1,
    idle_timeout: 2,
    connect_timeout: 5,
    prepare: false,
    onnotice: () => {},
  });
  sqlUrl = raw;
  return sqlClient;
}

async function ensureSchema(sql) {
  if (schemaEnsured) return;
  await sql.unsafe(ENSURE_KEY_USAGE_SQL);
  for (const idx of ENSURE_KEY_USAGE_INDEX_SQL) await sql.unsafe(idx);
  schemaEnsured = true;
}

function sanitizeEvent(ev) {
  if (!ev || !ev.key_name || !ev.provider || !ev.action) return null;
  const intOrNull = (v) => (v == null || v === '' ? null : Number.isFinite(Number(v)) ? Math.trunc(Number(v)) : null);
  return {
    key_name: String(ev.key_name).slice(0, 80),
    provider: String(ev.provider).slice(0, 40),
    channel_id: ev.channel_id ? String(ev.channel_id).slice(0, 64) : 'tiny-whys',
    action: String(ev.action).slice(0, 60),
    model: ev.model ? String(ev.model).slice(0, 100) : null,
    calls: Math.max(1, Math.trunc(Number(ev.calls) || 1)),
    tokens: Math.max(0, Math.trunc(Number(ev.tokens) || 0)),
    quota_units: Math.max(0, Math.trunc(Number(ev.quota_units) || 0)),
    ok: ev.ok !== false,
    http_status: intOrNull(ev.http_status),
    error_class: ev.error_class ? String(ev.error_class).slice(0, 40) : null,
    rate_limit_limit: intOrNull(ev.rate_limit_limit),
    rate_limit_remaining: intOrNull(ev.rate_limit_remaining),
    rate_limit_reset: ev.rate_limit_reset ? String(ev.rate_limit_reset).slice(0, 48) : null,
    pt_day: String(ev.pt_day || ptDateKey()).slice(0, 10),
  };
}

async function recordKeyUsage(event, opts = {}) {
  if (opts?.skip || process.env.TINY_WHYS_SKIP_DB === '1') return false;
  const row = sanitizeEvent(event);
  if (!row) return false;
  const sql = getSql();
  if (!sql) return false;
  try {
    await Promise.race([
      (async () => {
        await ensureSchema(sql);
        await sql.unsafe(
          `INSERT INTO key_usage_events (
            key_name, provider, channel_id, action, model, calls, tokens, quota_units,
            ok, http_status, error_class, rate_limit_limit, rate_limit_remaining, rate_limit_reset, pt_day
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
          [
            row.key_name, row.provider, row.channel_id, row.action, row.model,
            row.calls, row.tokens, row.quota_units, row.ok, row.http_status,
            row.error_class, row.rate_limit_limit, row.rate_limit_remaining, row.rate_limit_reset,
            row.pt_day,
          ]
        );
      })(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3500)),
    ]);
    return true;
  } catch {
    return false;
  }
}

function wrapYouTubeClient(yt, { keyName = 'TINY_WHYS_YOUTUBE_DATA_API', channelId = 'tiny-whys' } = {}) {
  if (!yt || typeof yt !== 'object' || yt.__usageWrapped) return yt;
  for (const [key, units] of Object.entries(YT_METHOD_COSTS)) {
    const [resource, method] = key.split('.');
    const target = yt[resource];
    if (!target || typeof target[method] !== 'function') continue;
    const orig = target[method].bind(target);
    target[method] = async (...args) => {
      try {
        const res = await orig(...args);
        await recordKeyUsage({
          key_name: keyName,
          provider: 'youtube',
          channel_id: channelId,
          action: key,
          model: key,
          quota_units: units,
          ok: true,
          http_status: res?.status || 200,
        });
        return res;
      } catch (err) {
        const status = err?.code || err?.status || err?.response?.status || null;
        const msg = err?.errors?.[0]?.reason || err?.errors?.[0]?.message || err?.message || '';
        await recordKeyUsage({
          key_name: keyName,
          provider: 'youtube',
          channel_id: channelId,
          action: key,
          model: key,
          quota_units: /quotaExceeded/i.test(String(msg)) ? 0 : units,
          ok: false,
          http_status: Number.isFinite(Number(status)) ? Number(status) : null,
          error_class: classifyQuotaError(Number(status), msg),
        });
        throw err;
      }
    };
  }
  try {
    Object.defineProperty(yt, '__usageWrapped', { value: true, enumerable: false });
  } catch { /* frozen stub */ }
  return yt;
}

async function isExternalPaused(slug = 'tiny-whys', todayStr = new Date().toISOString().slice(0, 10)) {
  const sql = getSql();
  if (!sql) return { paused: false, pausedUntil: null };
  try {
    return await Promise.race([
      (async () => {
        if (!controlsEnsured) {
          await sql.unsafe(ENSURE_CONTROLS_SQL);
          controlsEnsured = true;
        }
        const rows = await sql.unsafe(
          `SELECT paused, paused_until FROM external_channel_controls WHERE slug = $1 LIMIT 1`,
          [slug]
        );
        const r = rows?.[0];
        if (!r) return { paused: false, pausedUntil: null };
        const paused = Boolean(r.paused || (r.paused_until && String(r.paused_until) >= todayStr));
        return { paused, pausedUntil: r.paused_until || null };
      })(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3500)),
    ]);
  } catch {
    return { paused: false, pausedUntil: null };
  }
}

module.exports = {
  PT_TZ,
  YT_METHOD_COSTS,
  ptDateKey,
  extractRateLimitHeaders,
  classifyQuotaError,
  recordKeyUsage,
  wrapYouTubeClient,
  isExternalPaused,
};
