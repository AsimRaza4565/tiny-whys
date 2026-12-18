/**
 * story_engine.js - Picks topics and writes a complete script (about 35-50 seconds) for one Short.
 */

const { askJson } = require('./ai_client');
const { cleanVideoTitle, isQuestion, formatHashtag } = require('./yt_uploader');

const MIN_WORDS = 95;
const MAX_WORDS = 155;
const MAX_ATTEMPTS = 6;
const BANNED = /\b(subscribe|did you know|have you ever|in this video|next time|stay tuned|let's talk|in conclusion|so remember|find out next|welcome back)\b/i;
const FIGURES = /\b(\d[\d,.]*|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundreds?|thousands?|millions?|billions?|half|quarter|twice|percent|hours|minutes|seconds|days|weeks|months|years|degrees)\b/gi;

const STOP = new Set(['why', 'does', 'the', 'how', 'you', 'your', 'shorts', 'actually', 'what', 'cant', 'dont', 'are', 'when', 'get', 'feel', 'own', 'and']);
const keyWords = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));
const countWords = (s) => String(s || '').split(/\s+/).filter(Boolean).length;

/** Plain quotes, dashes and spaces, so captions and the narrator never meet odd characters. */
const plain = (s) => String(s || '')
  .replace(/[‘’]/g, "'")
  .replace(/[“”]/g, '"')
  .replace(/[‐‑]/g, '-')
  .replace(/\s*[–—]\s*/g, ', ')
  .replace(/…/g, '...')
  .replace(/\s+/g, ' ')
  .trim();

function isDuplicateTopic(candidate, existing = []) {
  const cand = new Set(keyWords(candidate));
  if (!cand.size) return false;
  return existing.some((prev) => {
    const words = [...new Set(keyWords(prev))];
    return words.length > 0 && words.filter((w) => cand.has(w)).length >= Math.min(2, words.length);
  });
}

async function generateNextTopic(id, existing = [], { askImpl = askJson } = {}) {
  const banned = [];
  for (let attempt = 0; attempt < 4; attempt++) {
    const t = await askImpl(`Pick one topic for a science Short under one minute about something strange the viewer's OWN BODY or BRAIN does.
It must be surprising (most people do not know it), testable or recognisable right away, and well-established science (no disputed or fringe claims).
Good examples of the style: "Why can't you tickle yourself?", "Why do fingers wrinkle in water?"
Never repeat or closely resemble: ${[...existing, ...banned].slice(-70).join(' | ')}

For "hook", write ten possible opening lines in your head and return only the best: 9 words or fewer, true, about "you", and impossible to scroll past. Style: "You can see your own nose right now."

Return JSON: {"topic":"question","title":"a plain question under 55 characters, worded the way an ordinary person would ask it, e.g. Why Do We Get Goosebumps? It must make sense before watching: no riddles, wordplay or science terms, no emojis or hashtags","thumb_keywords":["1-2 short key words or phrases copied verbatim from title to highlight in yellow on the thumbnail, e.g. [\"Goosebumps\"] or [\"Ring Finger\"]"],"hook":"...","science_concept":"5-6 sentences of verified mechanism, enough to explain it fully","try_this_tip":"one harmless thing the viewer can try or notice","description":"2 short sentences","pinned_comment":"one short question for viewers","tags":["3-4 specific lowercase search tags naming this topic and core mechanism (e.g. nasal cycle, autonomic nervous system, sense of smell) — no full questions and no generic filler like shorts or science"]}`, { temperature: 0.9 });
    // Every title is a simple question; the topic itself is the fallback
    const title = [t?.title, t?.topic].map(cleanVideoTitle).find((s) => isQuestion(s) && s.length <= 60);
    if (title && t.topic && t.hook && t?.science_concept && !isDuplicateTopic(t.topic, existing) && !isDuplicateTopic(title, existing)) {
      const rawTags = Array.isArray(t.tags) ? t.tags : [];
      const tags = [...new Set(rawTags
        .map((x) => String(x || '').toLowerCase().trim())
        .filter((x) => x.length >= 2 && x.length <= 40))].slice(0, 5);
      const rawHashtags = Array.isArray(t.hashtags) ? t.hashtags : String(t.hashtags || '').split(/[\s,]+/);
      const hashtags = [...new Set(rawHashtags
        .map(formatHashtag)
        .filter((h) => h && h.length <= 28))].slice(0, 3);
      const rawThumbKw = Array.isArray(t.thumb_keywords)
        ? t.thumb_keywords
        : (Array.isArray(t.thumbKeywords) ? t.thumbKeywords : []);
      const thumbKeywords = [...new Set(rawThumbKw
        .map((k) => String(k || '').replace(/\s+/g, ' ').trim())
        .filter((k) => k.length >= 2 && k.length <= 35))].slice(0, 2);
      return {
        ...t,
        id,
        status: 'planned',
        title,
        hook: plain(t.hook),
        ...(tags.length ? { tags } : {}),
        ...(hashtags.length ? { hashtags } : {}),
        ...(thumbKeywords.length ? { thumb_keywords: thumbKeywords } : {})
      };
    }
    banned.push(t?.topic || '');
  }
  throw new Error('Could not find a fresh topic after 4 attempts');
}

/** Numbers and units the verified facts never mention. The AI likes to invent these. */
function inventedFigures(text, facts) {
  const known = new Set((facts.match(FIGURES) || []).map((w) => w.toLowerCase()));
  return [...new Set((text.match(FIGURES) || []).map((w) => w.toLowerCase()))].filter((w) => !known.has(w));
}

/** True when the narration stops mid-thought, e.g. "But in a mirror, you never will, because..." */
function endsUnfinished(text) {
  const t = plain(text);
  return !/[.!?]["']?$/.test(t) || /\.\.["']?$/.test(t)
    || /\b(because|so|and|but|or|when|while|if|as|that|which|which is why|until|since|the|a|to|of|now)[.!?]["']?$/i.test(t);
}

/** Returns a list of problems; an empty list means the script is usable. */
function checkScript(script, facts = '') {
  const beats = Array.isArray(script?.beats) ? script.beats : [];
  const text = beats.map((b) => plain(b.text)).join(' ');
  const errors = [];
  if (beats.length < 10 || beats.length > 18) errors.push(`Need 10-18 beats, got ${beats.length}.`);
  const total = countWords(text);
  if (total < MIN_WORDS || total > MAX_WORDS) errors.push(`Total narration must be ${MIN_WORDS}-${MAX_WORDS} words, got ${total}.`);
  if (BANNED.test(text)) errors.push(`Remove the phrase "${text.match(BANNED)[0]}".`);
  if (/[^\x20-\x7E]/.test(text)) errors.push('Use plain English letters only in "text".');
  const invented = inventedFigures(text, facts);
  if (invented.length) errors.push(`These figures are not in the verified science, remove them: ${invented.join(', ')}.`);
  if (beats.length && endsUnfinished(beats[beats.length - 1].text)) errors.push('The last beat must be a complete sentence that finishes the explanation.');
  beats.forEach((b, i) => {
    const n = countWords(b.text);
    if (n < 2 || n > 17) errors.push(`Beat ${i + 1} has ${n} words (allowed 2-17).`);
  });
  if (beats.some((b) => !b.visual || !Array.isArray(b.queries) || !b.queries.length)) errors.push('Every beat needs "visual" and "queries".');
  return errors;
}

const EXAMPLE = `You can see your own nose right now. / Close one eye. There it is. / It never left. Your brain just deletes it. / Your eyes send your brain far more than it can use. / So it pays attention to whatever changes, / and quietly ignores whatever stays the same. / Your nose has been in the same spot your whole life, / so your brain stopped mentioning it. / It does the same with the feeling of your socks. / That isn't laziness. / It saves your attention for things that matter, / like something moving in the corner of your eye. / So your nose is always there. You only see it when somebody brings it up.`;

const VISUAL_GUIDE = `Pixabay only has ordinary real-world stock clips, NEVER hyper-specific body tricks, exact finger/tongue/eye poses, or odd props (never ask for things like "tucked middle finger", "finger glued to desk", "staring at a dot on paper", or "tongue pressing roof of mouth").
- Use clear, literal science wording in narration: avoid misleading metaphor words like "bridge of tissue", "hardware", or "machines" that pull off-topic bridges, phones, or gears — say "band of tissue", "tendon", or "muscle" instead.
- For human-action lines, pick a broad, everyday human/body shot that stock sites actually film ("close-up of human hand on table", "fingers flexing", "person looking in mirror", "extreme close-up of open eye", "human brain", "glowing neurons").
- Only use a real-world analogy when it closely matches the physical action (e.g., "closed door" for a valve staying shut, "tangled cables" for crossed nerve signals — NEVER unrelated objects like a gate padlock, highway bridge, or factory gears for anatomy).
- "queries": 3 simple 1-2 word everyday stock searches from specific to broad (never rare multi-object combinations).`;

function makeBeatChecker(usedClips = []) {
  if (!process.env.PIXABAY_API_KEY) return null;
  const { hasUsableClips } = require('./footage_engine');
  const taken = new Set(usedClips);
  return (beat) => hasUsableClips(beat.queries, taken);
}

async function ensurePixabayBeats(video, beats, verifyBeat, { attempt, askImpl, usedClips }) {
  const empty = [];
  for (let i = 0; i < beats.length; i++) {
    if (!(await verifyBeat(beats[i], i))) empty.push(i);
  }
  if (!empty.length) return { beats, errors: [] };

  let next = beats;
  const unresolved = [];
  if (empty.length <= 2) {
    for (const idx of empty) {
      const swapped = await rewriteBeat(video, next, idx, `zero usable Pixabay clips for ${JSON.stringify(next[idx].queries)}`, { askImpl, usedClips, checkBeat: verifyBeat });
      if (swapped) next = swapped;
      else unresolved.push(idx);
    }
    if (!unresolved.length) return { beats: next, errors: [] };
  }

  const bad = empty.length <= 2 ? unresolved : empty;
  if (attempt === MAX_ATTEMPTS && !bad.includes(0)) {
    console.warn(`  [script] proceeding; Pixabay had no hits on lines ${bad.map((i) => i + 1).join(', ')} (drawings may cover them)`);
    return { beats: next, errors: [] };
  }
  return {
    beats: next,
    errors: bad.map((i) => `Line ${i + 1} ("${next[i].text}") found zero stock clips on Pixabay for ${JSON.stringify(next[i].queries)}; keep the same topic and switch to a simpler everyday visual or clear physical analogy with broader 1-2 word queries that exist on Pixabay.`)
  };
}

/** Uses the hand-written script in the queue when there is one, otherwise writes a new one. */
async function writeScript(video, extraFeedback = '', { usedClips = [], checkBeat, askImpl = askJson } = {}) {
  const brief = `Topic: ${video.topic}
Verified science: ${video.science_concept}
Something to try: ${video.try_this_tip || 'none'}`;

  if (video.beats) {
    const errors = checkScript(video, brief);
    if (errors.length) throw new Error(`Queue script #${video.id} is not usable: ${errors.join(' ')}`);
    return video.beats;
  }

  const verifyBeat = checkBeat !== undefined ? checkBeat : (askImpl === askJson ? makeBeatChecker(usedClips) : null);
  const prompt = `Write the voice-over for a curious science Short that fully explains its topic in under one minute.
${brief}

Match the voice of this example (a different topic; never copy its lines). "/" separates beats:
${EXAMPLE}

RULES
- 12 to 15 beats. Each beat is one short spoken sentence (4-14 words). Total ${MIN_WORDS + 10}-${MAX_WORDS - 15} words.
- Beat 1 is exactly: "${video.hook}"
- Beats 2-3 let the viewer test it or recognise it right now.
- Then explain the cause completely, step by step: what happens, how it happens and why. A viewer who knew nothing must fully understand it by the end. Never say the same thing twice.
- The LAST beat is a complete sentence that finishes the story with a satisfying final thought or useful tip. Never stop mid-sentence or end on "...". No subscribe request or teaser.
- Talk like a clever friend. Everyday words a 12-year-old in any country knows; no jargon. Only claims supported by the verified science.
- "visual": the concrete everyday scene to SHOW full-screen for that beat (no diagrams, and a different subject from the beat before).
- ${VISUAL_GUIDE}

Return JSON: {"beats":[{"text":"...","visual":"...","queries":["...","...","..."]}]}`;

  let feedback = extraFeedback ? `\n\nNOTE FROM PREVIOUS ATTEMPT: ${extraFeedback}` : '';
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const script = await askImpl(prompt + feedback, { temperature: 0.8 });
    if (script?.beats?.[0]) script.beats[0].text = video.hook;
    let errors = checkScript(script, brief);
    if (!errors.length) {
      // A separate fact check, so the writer never grades its own work
      const review = await askImpl(`You are the fact-checker and copy editor for a popular science Short.
${brief}

Narration:
${script.beats.map((b, i) => `${i + 1}. ${b.text}`).join('\n')}

Line 1 is already approved. Check the others and grade each problem:
"serious" = a scientist would call it plainly false, a spelling mistake, or it makes no sense when heard once. "minor" = anything else.
Everyday simplification, casual wording and playful tone are fine. Short fragments are fine. It is "serious" if the explanation is incomplete or the last line does not finish its thought.
Return JSON: {"problems":[{"line":number,"grade":"serious or minor","fix":"what is wrong and how to fix it"}]}`, { temperature: 0 });
      errors = (review.problems || []).filter((p) => p.grade === 'serious' && Number(p.line) > 1).map((p) => `Line ${p.line}: ${p.fix}`);
    }
    if (!errors.length) {
      let beats = script.beats.map((b) => ({ text: plain(b.text), visual: String(b.visual), queries: b.queries.slice(0, 3).map(String) }));
      if (verifyBeat) {
        const checked = await ensurePixabayBeats(video, beats, verifyBeat, { attempt, askImpl, usedClips });
        beats = checked.beats;
        errors = checked.errors;
      }
      if (!errors.length) return beats;
    }
    console.log(`  [script] attempt ${attempt} rejected: ${errors.join(' ')}`);
    feedback = `\n\nYOUR PREVIOUS ATTEMPT WAS REJECTED. Keep its good lines and fix these problems: ${errors.join(' ')}\nPrevious attempt: ${JSON.stringify(script)}`;
  }
  throw new Error(`No valid script for "${video.topic}" after ${MAX_ATTEMPTS} attempts`);
}

/** Rewrites only the single beat that failed footage search while keeping surrounding beats intact. */
async function rewriteBeat(video, beats, beatIndex, reason = '', { askImpl = askJson, usedClips = [], checkBeat } = {}) {
  if (!Array.isArray(beats) || beatIndex < 0 || beatIndex >= beats.length) return null;
  const brief = `Topic: ${video.topic}
Verified science: ${video.science_concept}`;
  const target = beats[beatIndex];
  const isHook = beatIndex === 0;
  const verifyBeat = checkBeat !== undefined ? checkBeat : (askImpl === askJson ? makeBeatChecker(usedClips) : null);
  let feedback = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await askImpl(`Only line ${beatIndex + 1} of this science Short script could not find stock footage (${reason || 'no matching clip'}).
${brief}
Failed visual for line ${beatIndex + 1}: "${target.visual}" (queries tried: ${JSON.stringify(target.queries)})
Script:
${beats.map((b, i) => `${i + 1}. ${b.text}${i === beatIndex ? '   <-- REPLACE THIS LINE ONLY' : ''}`).join('\n')}

${isHook
    ? `Keep "text" EXACTLY as "${video.hook}". Do NOT repeat the failed visual or queries; suggest a completely different, broad everyday real-world "visual" that fits the hook + 3 simple 1-2 word "queries" that stock footage actually films.`
    : `Do NOT repeat or tweak the failed pose/prop ("${target.visual}"). Switch to a completely different, common human/body or science stock-video scene (e.g., "close-up of human hand", "fingers moving", "glowing neurons", "human brain", "pouring coffee") — avoid literal word-pun metaphors like padlocks, bridges, or gears — and rewrite ONLY line ${beatIndex + 1} (about ${countWords(target.text)} words, plain English ASCII only, matching the verified science and flowing smoothly between its neighbors) so narration and visual fit naturally.`}
${VISUAL_GUIDE}
Return JSON: {"text":"...","visual":"...","queries":["...","...","..."]}${feedback}`, { temperature: 0.7 });
    if (!r?.visual || !Array.isArray(r?.queries) || !r.queries.length) {
      feedback = '\nPrevious reply missed text, visual, or queries.';
      continue;
    }
    const nextBeat = {
      text: isHook ? plain(video.hook) : plain(r.text),
      visual: String(r.visual),
      queries: r.queries.slice(0, 3).map(String)
    };
    const candidate = beats.map((b, i) => (i === beatIndex ? nextBeat : b));
    const errors = checkScript({ beats: candidate }, brief);
    if (errors.length) {
      feedback = `\nPrevious replacement failed validation: ${errors.join(' ')}`;
      continue;
    }
    if (verifyBeat && !(await verifyBeat(nextBeat, beatIndex))) {
      feedback = `\nPrevious queries ${JSON.stringify(nextBeat.queries)} found zero usable clips on Pixabay; choose a simpler everyday visual and broader 1-2 word queries.`;
      continue;
    }
    return candidate;
  }
  return null;
}

module.exports = { isDuplicateTopic, generateNextTopic, writeScript, rewriteBeat, checkScript, endsUnfinished, inventedFigures };
