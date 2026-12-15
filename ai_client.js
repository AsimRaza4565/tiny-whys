/**
 * ai_client.js - JSON calls to Gemini (text + images) with Groq as a text-only fallback.
 */

require('dotenv').config({ path: require('path').join(__dirname, '.env'), quiet: true });

const GEMINI_MODELS = ['gemini-flash-latest', 'gemini-3.8-flash', 'gemini-3.7-flash', 'gemini-3-flash-preview'];
const GEMINI_LITE_MODELS = ['gemini-flash-lite-latest', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
const GROQ_MODELS = ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b'];
const MIN_GEMINI_GAP_MS = 2500;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const dailyExhausted = new Map();
const cooldownUntil = new Map();
let lastGeminiOkAt = 0;

function parseJson(text) {
  const s = String(text || '');
  const from = s.indexOf('{');
  const to = s.lastIndexOf('}');
  if (from < 0 || to <= from) throw new Error('reply was not JSON');
  return JSON.parse(s.slice(from, to + 1));
}

function makeHttpError(status, raw, retryAfterHeader = '') {
  let msg = `HTTP ${status}`;
  let isDaily = status === 404;
  let retryAfterMs = Number(retryAfterHeader) > 0 ? Math.ceil(Number(retryAfterHeader) * 1000) : 0;
  try {
    const parsed = JSON.parse(raw);
    const full = JSON.stringify(parsed);
    const detail = String(parsed?.error?.message || '').split('.')[0].trim();
    if (/per day|PerDay|RequestsPerDay/i.test(full)) isDaily = true;
    const delayMatch = /"retryDelay"\s*:\s*"([\d.]+)s"/.exec(full);
    if (delayMatch) retryAfterMs = Math.max(retryAfterMs, Math.ceil(Number(delayMatch[1]) * 1000));
    if (isDaily) msg = `HTTP ${status} (daily limit)`;
    else if (detail) msg = `HTTP ${status}: ${detail.slice(0, 90)}`;
  } catch { /* non-JSON error body */ }
  const err = new Error(msg);
  err.status = status;
  err.isDaily = isDaily;
  err.retryAfterMs = retryAfterMs;
  return err;
}

async function geminiOnce(model, prompt, images, temperature, timeout) {
  const gap = MIN_GEMINI_GAP_MS - (Date.now() - lastGeminiOkAt);
  if (gap > 0) await sleep(gap);
  const parts = [{ text: prompt }, ...images.map((buf) => ({ inlineData: { mimeType: 'image/jpeg', data: buf.toString('base64') } }))];
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY || '' },
    signal: AbortSignal.timeout(timeout),
    body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature, responseMimeType: 'application/json' } })
  });
  if (!res.ok) throw makeHttpError(res.status, await res.text().catch(() => ''), res.headers.get('retry-after'));
  lastGeminiOkAt = Date.now();
  const data = await res.json();
  return parseJson((data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join(''));
}

async function groqOnce(model, prompt, temperature) {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    signal: AbortSignal.timeout(60000),
    body: JSON.stringify({ model, temperature, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: prompt }] })
  });
  if (!res.ok) throw makeHttpError(res.status, await res.text().catch(() => ''), res.headers.get('retry-after'));
  return parseJson((await res.json()).choices?.[0]?.message?.content);
}

function recordFailure(name, err, errors) {
  errors[name] = err.message;
  if (err.isDaily) {
    dailyExhausted.set(name, err.message);
    return;
  }
  const isTimeout = err.name === 'TimeoutError' || err.name === 'AbortError' || /timeout|aborted/i.test(err.message);
  if (err.status === 429) {
    const ms = Math.min(Math.max(err.retryAfterMs || 30000, 10000), 60000);
    cooldownUntil.set(name, Date.now() + ms);
  } else if (err.status >= 500 || isTimeout) {
    cooldownUntil.set(name, Date.now() + 30000);
  }
}

/** Strongest Gemini models first, Groq as text fallback, Flash-Lite last resort. */
async function askJson(prompt, { images = [], temperature = 0.7, timeout = 60000 } = {}) {
  const gemini = (m) => [m, () => geminiOnce(m, prompt, images, temperature, timeout)];
  const calls = GEMINI_MODELS.map(gemini);
  if (!images.length && process.env.GROQ_API_KEY) {
    GROQ_MODELS.forEach((m) => calls.push([m, () => groqOnce(m, prompt, temperature)]));
  }
  GEMINI_LITE_MODELS.forEach((m) => calls.push(gemini(m)));

  const errors = {};
  for (let round = 0; round < 3; round++) {
    let attempted = 0;
    let earliestReady = Infinity;
    for (const [name, call] of calls) {
      if (dailyExhausted.has(name)) {
        errors[name] = dailyExhausted.get(name);
        continue;
      }
      const until = cooldownUntil.get(name) || 0;
      if (until > Date.now()) {
        earliestReady = Math.min(earliestReady, until);
        continue;
      }
      attempted++;
      try {
        return await call();
      } catch (e) {
        recordFailure(name, e, errors);
        const nextUntil = cooldownUntil.get(name) || 0;
        if (nextUntil > Date.now()) earliestReady = Math.min(earliestReady, nextUntil);
      }
    }
    if (!calls.some(([name]) => !dailyExhausted.has(name))) break;
    if (round < 2) {
      const waitMs = attempted === 0 && Number.isFinite(earliestReady)
        ? Math.min(Math.max(earliestReady - Date.now(), 1000), 45000)
        : 20000 * (round + 1);
      await sleep(waitMs);
    }
  }
  throw new Error(`AI unavailable: ${JSON.stringify(errors)}`);
}

module.exports = { askJson };
