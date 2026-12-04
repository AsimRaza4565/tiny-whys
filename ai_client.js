/**
 * ai_client.js - JSON calls to Gemini (text + images) with Groq as a text-only fallback.
 */

require('dotenv').config({ path: require('path').join(__dirname, '.env'), quiet: true });

const GEMINI_MODELS = ['gemini-flash-latest', 'gemini-3.8-flash'];
const GEMINI_LITE = 'gemini-flash-lite-latest';
const GROQ_MODEL = 'openai/gpt-oss-120b';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseJson(text) {
  const s = String(text || '');
  const from = s.indexOf('{');
  const to = s.lastIndexOf('}');
  if (from < 0 || to <= from) throw new Error('reply was not JSON');
  return JSON.parse(s.slice(from, to + 1));
}

async function geminiOnce(model, prompt, images, temperature, timeout) {
  const parts = [{ text: prompt }, ...images.map((buf) => ({ inlineData: { mimeType: 'image/jpeg', data: buf.toString('base64') } }))];
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY || '' },
    signal: AbortSignal.timeout(timeout),
    body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature, responseMimeType: 'application/json' } })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  return parseJson((data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join(''));
}

async function groqOnce(prompt, temperature) {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    signal: AbortSignal.timeout(60000),
    body: JSON.stringify({ model: GROQ_MODEL, temperature, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: prompt }] })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseJson((await res.json()).choices?.[0]?.message?.content);
}

/** Strongest models first; the small Gemini model is only a last resort. */
async function askJson(prompt, { images = [], temperature = 0.7, timeout = 60000 } = {}) {
  const gemini = (m) => [m, () => geminiOnce(m, prompt, images, temperature, timeout)];
  const calls = GEMINI_MODELS.map(gemini);
  if (!images.length && process.env.GROQ_API_KEY) calls.push([GROQ_MODEL, () => groqOnce(prompt, temperature)]);
  calls.push(gemini(GEMINI_LITE));

  const errors = {};
  for (let round = 0; round < 3; round++) {
    for (const [name, call] of calls) {
      try {
        return await call();
      } catch (e) {
        errors[name] = e.message;
      }
    }
    await sleep(20000 * (round + 1));
  }
  throw new Error(`AI unavailable: ${JSON.stringify(errors)}`);
}

module.exports = { askJson };
