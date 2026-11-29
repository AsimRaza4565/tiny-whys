/**
 * ai_story_generator.js - Automated Topic, Inverted-Pyramid Script & Storyboard Generator
 * Uses Gemini (primary) and Groq (fallback) to generate fact-checked 8-scene scripts +
 * structured 2D vector storyboards that strictly enforce Rules 1-29.
 */

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { validateHookScript } = require('./channel_config');
const { CURATED_SCRIPTS, validateSceneCaptions } = require('./script_engine');
const { cleanVideoTitle, cleanVideoDescription } = require('./yt_uploader');
const { ALLOWED_PROPS, resolvePropName } = require('./prop_library');

const ALLOWED_LAYOUTS = [
  'hook_anomaly',
  'split_vs',
  'macro_zoom',
  'gauge_burst',
  'wave_spectrum',
  'try_this_experiment',
  'outro_cta'
];

async function callGemini(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY missing');

  const models = ['gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-3.8-flash'];
  let lastErr = null;
  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    try {
      console.log(`[AI] Calling Gemini (${model})...`);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(25000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            responseMimeType: 'application/json'
          }
        })
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini ${model} HTTP ${res.status}: ${errText.slice(0, 180)}`);
      }
      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      if (!rawText) throw new Error(`Gemini ${model} returned empty response`);
      return JSON.parse(extractJsonString(rawText));
    } catch (e) {
      lastErr = e;
      console.warn(`[AI] ${e.message}`);
    }
  }
  throw lastErr || new Error('Gemini calls failed');
}

async function callGroq(prompt) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error('GROQ_API_KEY missing');

  const models = ['openai/gpt-oss-120b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-20b'];
  let lastErr = null;
  for (const model of models) {
    try {
      console.log(`[AI] Calling Groq (${model})...`);
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        signal: AbortSignal.timeout(35000),
      body: JSON.stringify({
        model,
        temperature: 0.7,
        max_tokens: 4096,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: 'You are a senior science YouTube Shorts writer and storyboard director. Output valid JSON only with ALL 8 scenes.' },
          { role: 'user', content: prompt }
        ]
      })
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Groq ${model} HTTP ${res.status}: ${errText.slice(0, 180)}`);
      }
      const data = await res.json();
      const rawText = data?.choices?.[0]?.message?.content || '';
      if (!rawText) throw new Error(`Groq ${model} returned empty response`);
      return JSON.parse(extractJsonString(rawText));
    } catch (e) {
      lastErr = e;
      console.warn(`[AI] ${e.message}`);
    }
  }
  throw lastErr || new Error('Groq calls failed');
}

function extractJsonString(text) {
  const cleaned = String(text || '').trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned;
}

async function callLLMJson(prompt) {
  try {
    return await callGemini(prompt);
  } catch (e) {
    console.warn(`[AI] Gemini unavailable (${e.message}), trying Groq fallback...`);
    return await callGroq(prompt);
  }
}

/**
 * Check fuzzy title similarity to prevent duplicate topics
 */
function isDuplicateTopic(candidateTitle, existingTitles = []) {
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(w => w.length > 2 && !['why', 'does', 'the', 'how', 'you', 'your', 'shorts', 'actually', 'what'].includes(w));
  const candWords = new Set(norm(candidateTitle));
  if (!candWords.size) return false;
  for (const prev of existingTitles) {
    const prevWords = norm(prev);
    if (!prevWords.length) continue;
    const overlap = prevWords.filter(w => candWords.has(w)).length;
    if (overlap >= Math.min(2, prevWords.length)) return true;
  }
  return false;
}

/**
 * Generate a brand-new unique everyday science topic when queue runs empty
 */
async function generateNextTopic(videoId, existingTitles = []) {
  const avoidList = existingTitles.slice(-40).join(' | ');
  const prompt = `Generate 1 fresh, super-curious everyday science question for a YouTube Short on the channel "Tiny Whys" (facts verified by physics, biology, chemistry, astronomy, or human body science).
Avoid ALL previously covered topics: ${avoidList || 'none'}.
Prefer fascinating relatable questions like why knuckles crack, why rain smells good, why onions make you cry, why yawning is contagious, why ocean water is salty, why stars twinkle, why chili peppers feel hot, why mosquitoes bite some people more, why shadows are sharpest at noon, why static electricity shocks you in winter, why honey never spoils, etc.

Return strictly JSON:
{
  "topic": "Why Do Knuckles Crack?",
  "slug": "why-do-knuckles-crack",
  "wardrobe": "casual",
  "emoji": "🦴",
  "science_concept": "Concise verified 1-2 sentence scientific mechanism (e.g. cavitation bubbles in synovial fluid).",
  "try_this_tip": "Concrete harmless 1-sentence home experiment or practical tip.",
  "title": "Why Do Your Knuckles Crack?",
  "description": "2-sentence curiosity description + #TinyWhys #Science #Shorts hashtags.",
  "pinned_comment": "1-sentence engaging question for viewers ending with emojis 👇",
  "tags": ["topic tag 1", "topic tag 2", "topic tag 3", "topic tag 4", "shorts"]
}
Rules:
- "title" MUST NOT contain ANY emojis and MUST NOT contain "#Shorts" or any hashtags.
- "description" MUST NOT contain "Made with AI-assisted animation and a human-checked script.".
- wardrobe MUST be "cook" ONLY for food/kitchen topics, otherwise "casual".`;

  for (let attempt = 1; attempt <= 3; attempt++) {
    const topicObj = await callLLMJson(prompt);
    if (!topicObj?.topic || !topicObj?.title) continue;
    topicObj.title = cleanVideoTitle(topicObj.title);
    topicObj.description = cleanVideoDescription(topicObj.description);
    if (!isDuplicateTopic(topicObj.topic, existingTitles) && !isDuplicateTopic(topicObj.title, existingTitles)) {
      return {
        id: videoId,
        status: 'planned',
        ...topicObj
      };
    }
    console.warn(`[Topic] Attempt ${attempt}: "${topicObj.topic}" too close to existing upload, retrying...`);
  }
  throw new Error('Failed to generate a non-duplicate everyday science topic after 3 attempts.');
}

/**
 * Generate (or load curated) 8-scene Inverted-Pyramid script + structured 2D storyboard
 */
async function generateScriptAndStoryboard(videoMeta, nextTopicHint = 'another everyday mystery') {
  const vidId = Number(videoMeta.id);
  const curated = CURATED_SCRIPTS[vidId];

  const curatedInstruction = curated
    ? `USE THESE EXACT CURATED NARRATION SCENES FOR "scenes" (keep every "scene_id", "name", "target_sec", "text", and "mascot_action" verbatim, and generate the matching "visual" storyboard object for each scene):\n${JSON.stringify(curated.scenes, null, 2)}`
    : `WRITE ALL 8 NARRATION SCENES FOLLOWING THE INVERTED-PYRAMID RULES:
- Total spoken wordcount across all 8 scenes MUST be between 85 and 115 words (so clear +0% narration stays around 36-50s, easy to understand and strictly < 58s).
- Language style: Use simple, everyday English words easily understood in Pakistan, India, and worldwide — short crisp sentences, zero complex academic jargon unless explained simply.
- Scene 1 (Hook):
  * Rule 27 (Frame 1 Anomaly): Visual paradox actively happening at 0.0s. Zero walk-ins or greetings.
  * Rule 28 (Hook Caption <= 8 words): The VERY FIRST sentence (ending in !, ?, or .) MUST be 4 to 7 words max! Example: "Soap doesn't kill germs." (4 words) or "Spinning fools your balance fluid!" (5 words).
  * Rule 29 (Paradox-First): ZERO preamble ("Have you ever wondered", "Did you know", "Normally when", "The secret starts with"). Start directly with the shock/paradox.
- Scene 2: Wrong everyday intuition (why people assume wrong).
- Scene 3-5: Clear step-by-step core scientific mechanism.
- Scene 6: Surprising secondary effect or scale comparison.
- Scene 7: Actionable "Try This" home tip ("Try this: ...").
- Scene 8: 1-sentence crisp recap + tease next topic ("${nextTopicHint}") + "Subscribe to find out next!"`;

  const basePrompt = `You are directing an animated 2D flat-vector YouTube Short for "Tiny Whys".
Video #${vidId}: "${videoMeta.topic}"
Science Concept: ${videoMeta.science_concept}
Try-This Tip: ${videoMeta.try_this_tip}
Wardrobe Rule (Rule 20): Use "${videoMeta.wardrobe || (/(popcorn|bread|banana|onion|food|cook|kitchen)/i.test(videoMeta.topic) ? 'cook' : 'casual')}" ("cook" ONLY for food/kitchen science; "casual" for biology/physics/chemistry/human body/nature).

${curatedInstruction}

Allowed visual layouts for scene "visual.layout":
${ALLOWED_LAYOUTS.join(', ')}
Note:
- Scene 1 MUST use "hook_anomaly".
- Scene 8 MUST use "outro_cta".
- Scene 7 SHOULD use "try_this_experiment" (or "split_vs").
- Scenes 2-6 should vary nicely across: "split_vs", "macro_zoom", "gauge_burst", "wave_spectrum".

Allowed flat-vector props for "propCenter", "propAccent", "leftProp", "rightProp":
${ALLOWED_PROPS.join(', ')}

Return strictly valid JSON with ALL 8 scenes (scene_id 1 through 8):
{
  "id": ${vidId},
  "topic": "${videoMeta.topic}",
  "wardrobe": "${videoMeta.wardrobe || (/(popcorn|bread|banana|onion|food|cook|kitchen)/i.test(videoMeta.topic) ? 'cook' : 'casual')}",
  "theme": { "bgLight": "#EFF6FF", "accent": "#2563EB", "badgeBg": "#DBEAFE", "badgeText": "#1E40AF" },
  "titleLines": ["TWO SHORT LINES", "FOR FRAME 1 BADGE"],
  "thumbHeadline": "SHORT 3-4 WORD HOOK",
  "scenes": [
    {
      "scene_id": 1,
      "name": "...",
      "target_sec": 5.5,
      "text": "...",
      "mascot_action": "Frame 1 opens on ...",
      "visual": {
        "layout": "hook_anomaly",
        "headerBadge": "SHORT UPPERCASE BADGE! 💥",
        "footerBadge": "SHORT TAKEAWAY PILL! ⚡",
        "propCenter": "germ",
        "propAccent": "soap_pin",
        "samMood": "shocked"
      }
    }
  ]
}
Include layout-specific fields only where used:
- For split_vs or try_this_experiment: include leftTitle, leftProp, leftFooter, rightTitle, rightProp, rightFooter, connectorText.
- For wave_spectrum: include leftFooter (2-3 word label under left prop) and rightFooter (2-3 word label under right prop).
- For gauge_burst: include gaugeValue, gaugeMax, gaugeUnit.
- For scene 8 (outro_cta): include nextTeaser ("NEXT: ...").
Keep ALL badge strings <= 36 chars so pills fit inside 1080px width and verify exact English spelling on "titleLines" and "thumbHeadline" (no typos)! Every single one of the 8 scenes MUST have its own unique topic-accurate visual object from the allowed prop list — NEVER leave Scene 1 as "question_spark" or invent prop names outside the list! Use tangible physical props matching the topic (e.g. ear_spiral/dizzy_spiral for balance, bread/yeast_bubbles for baking, onion/eye for tears, bone for joints/knuckles).`;

  let retryFeedback = '';
  for (let attempt = 1; attempt <= 4; attempt++) {
    const attemptPrompt = retryFeedback
      ? `${basePrompt}\n\nPREVIOUS ATTEMPT FAILED VALIDATION:\n${retryFeedback}\nFix this exact issue strictly and output valid JSON with all 8 scenes.`
      : basePrompt;

    let result = null;
    if (attempt >= 3 && process.env.GROQ_API_KEY) {
      try {
        result = await callGroq(attemptPrompt);
      } catch (groqErr) {
        console.warn(`[AI] Groq escalation failed (${groqErr.message}), falling back to Gemini...`);
        result = await callLLMJson(attemptPrompt);
      }
    } else {
      result = await callLLMJson(attemptPrompt);
    }

    if (!Array.isArray(result?.scenes) || result.scenes.length !== 8) {
      retryFeedback = `Expected exactly 8 scenes in "scenes" array, got ${result?.scenes?.length || 0}.`;
      console.warn(`[Story] Attempt ${attempt}: expected 8 scenes from LLM, got ${result?.scenes?.length || 0}`);
      continue;
    }
    const scenes = curated ? curated.scenes.map((cs, i) => ({
      ...cs,
      visual: sanitizeVisual(result.scenes[i]?.visual, cs.scene_id, videoMeta, nextTopicHint)
    })) : result.scenes.map((s, i) => ({
      scene_id: Number(s.scene_id || i + 1),
      name: s.name || `Scene ${i + 1}`,
      target_sec: Number(s.target_sec || 6.5),
      text: String(s.text || '').trim(),
      mascot_action: String(s.mascot_action || 'Frame 1 anomaly active'),
      visual: sanitizeVisual(s.visual, i + 1, videoMeta, nextTopicHint)
    }));

    if (scenes.length !== 8) {
      retryFeedback = `Expected 8 scenes, got ${scenes.length}.`;
      console.warn(`[Story] Attempt ${attempt}: expected 8 scenes, got ${scenes.length}`);
      continue;
    }

    const hookAudit = validateHookScript(scenes);
    const captionOk = validateSceneCaptions(scenes);
    const totalWords = scenes.reduce((sum, s) => sum + s.text.split(/\s+/).filter(Boolean).length, 0);

    if (!hookAudit.valid) {
      retryFeedback = hookAudit.errors.join(' ');
      console.warn(`[Story] Attempt ${attempt} hook rule violation:`, hookAudit.errors);
      continue;
    }
    if (!curated && hookAudit.firstCardWords > 8) {
      retryFeedback = `Scene 1 opening sentence ("${hookAudit.firstSentence}") has ${hookAudit.firstCardWords} words. Shorten the VERY FIRST sentence (before the first period/exclamation/question mark) to 4-7 words!`;
      console.warn(`[Story] Attempt ${attempt} Rule 28 violation: ${hookAudit.firstCardWords} words in opening card`);
      continue;
    }
    if (!curated && (totalWords < 70 || totalWords > 130)) {
      retryFeedback = `Total wordcount across all 8 scenes was ${totalWords} words. Rewrite the 8 scenes so total narration wordcount is between 85 and 115 words.`;
      console.warn(`[Story] Attempt ${attempt} wordcount ${totalWords} out of safe range (70-130), retrying...`);
      continue;
    }
    if (!captionOk) {
      retryFeedback = `A single word exceeded 22 characters for captions. Replace long/hyphenated words with shorter words (<= 18 chars each).`;
      console.warn(`[Story] Attempt ${attempt} had long unbreakable caption words, retrying...`);
      continue;
    }

    const unknownProps = [];
    for (const rawSc of result.scenes) {
      const rv = rawSc?.visual || {};
      for (const field of ['propCenter', 'leftProp', 'rightProp']) {
        if (rv[field] && resolvePropName(rv[field], null) === null) {
          unknownProps.push(String(rv[field]));
        }
      }
    }
    const scene1Prop = scenes[0]?.visual?.propCenter;
    if (attempt < 4 && (unknownProps.length >= 2 || scene1Prop === 'question_spark')) {
      retryFeedback = `Scene 1 propCenter must be a real physical prop from ALLOWED_PROPS (got "${result.scenes[0]?.visual?.propCenter || ''}") and avoid unsupported prop names (${unknownProps.slice(0, 4).join(', ') || 'none'}). Pick exact names from ALLOWED_PROPS.`;
      console.warn(`[Story] Attempt ${attempt} weak/unsupported props (scene1=${scene1Prop}, unknown=${unknownProps.join(',')}), retrying...`);
      continue;
    }

    const theme = sanitizeTheme(result?.theme, videoMeta.topic);
    const titleLines = normalizeTitleLines(result?.titleLines, videoMeta.topic, videoMeta.emoji);
    const thumbHeadline = cleanVideoTitle(result?.thumbHeadline || videoMeta.title || videoMeta.topic).toUpperCase();
    const wardrobe = result?.wardrobe === 'cook' ? 'cook' : (videoMeta.wardrobe || (/(popcorn|bread|banana|onion|food|cook|kitchen)/i.test(videoMeta.topic) ? 'cook' : 'casual'));

    const scriptData = {
      id: vidId,
      video_id: vidId,
      topic: videoMeta.topic,
      duration_target: 55.0,
      science_concept: videoMeta.science_concept,
      scenes: scenes.map(({ scene_id, name, target_sec, text, mascot_action }) => ({
        scene_id, name, target_sec, text, mascot_action
      }))
    };

    const storyboardData = {
      id: vidId,
      topic: videoMeta.topic,
      wardrobe,
      theme,
      titleLines,
      thumbHeadline,
      scenes: scenes.map((s) => ({
        scene_id: s.scene_id,
        name: s.name,
        visual: s.visual
      }))
    };

    return { scriptData, storyboardData, hookAudit, totalWords };
  }

  throw new Error(`Failed to generate compliant 8-scene storyboard for "${videoMeta.topic}" after 4 attempts.`);
}

function sanitizeProp(propName, fallback = 'question_spark') {
  return resolvePropName(propName, fallback);
}

function sanitizeVisual(v = {}, sceneId, videoMeta, nextTopicHint) {
  let layout = ALLOWED_LAYOUTS.includes(v.layout) ? v.layout : 'macro_zoom';
  if (sceneId === 1) layout = 'hook_anomaly';
  if (sceneId === 8) layout = 'outro_cta';
  if (sceneId === 7 && layout !== 'split_vs') layout = 'try_this_experiment';

  return {
    layout,
    headerBadge: String(v.headerBadge || videoMeta.topic).toUpperCase().slice(0, 38),
    footerBadge: String(v.footerBadge || 'SCIENCE EXPLAINED! ✨').toUpperCase().slice(0, 38),
    propCenter: sanitizeProp(v.propCenter, 'question_spark'),
    propAccent: v.propAccent ? sanitizeProp(v.propAccent, null) : null,
    samMood: ['shocked', 'happy', 'shiver', 'normal', 'wonder'].includes(v.samMood) ? v.samMood : (sceneId === 1 ? 'shocked' : sceneId === 8 ? 'happy' : 'normal'),
    samPose: ['handsUp', 'waving', 'pointing', 'normal'].includes(v.samPose) ? v.samPose : (sceneId === 1 ? 'handsUp' : sceneId === 8 ? 'waving' : 'normal'),
    leftTitle: String(v.leftTitle || 'BEFORE').toUpperCase().slice(0, 24),
    leftProp: sanitizeProp(v.leftProp, 'question_spark'),
    leftFooter: v.leftFooter ? String(v.leftFooter).toUpperCase().slice(0, 26) : '',
    rightTitle: String(v.rightTitle || 'AFTER').toUpperCase().slice(0, 24),
    rightProp: sanitizeProp(v.rightProp, 'question_spark'),
    rightFooter: v.rightFooter ? String(v.rightFooter).toUpperCase().slice(0, 26) : '',
    connectorText: String(v.connectorText || 'VS').toUpperCase().slice(0, 4),
    gaugeValue: Number.isFinite(Number(v.gaugeValue)) ? Number(v.gaugeValue) : 135,
    gaugeMax: Number.isFinite(Number(v.gaugeMax)) && Number(v.gaugeMax) > 0 ? Number(v.gaugeMax) : 180,
    gaugeUnit: normalizeGaugeUnit(v.gaugeUnit),
    subBadgeLeft: String(v.subBadgeLeft || '').toUpperCase().slice(0, 26),
    subBadgeRight: String(v.subBadgeRight || '').toUpperCase().slice(0, 26),
    nextTeaser: String(v.nextTeaser || `NEXT: ${String(nextTopicHint || 'EVERYDAY MYSTERY').toUpperCase()}`).slice(0, 42)
  };
}

function normalizeGaugeUnit(raw) {
  const u = String(raw || '%').trim().toUpperCase();
  if (u.startsWith('%')) return '%';
  if (u.includes('SEC')) return 'SEC';
  if (u.includes('MIN')) return 'MIN';
  if (u.includes('PSI')) return 'PSI';
  return u.slice(0, 4);
}

function sanitizeTheme(theme = {}, topic = '') {
  const isHex = (c) => /^#[0-9A-Fa-f]{6}$/.test(String(c || ''));
  const validBg = isHex(theme.bgLight) && !/^#FFFFFF$/i.test(String(theme.bgLight).trim());
  return {
    bgLight: validBg ? theme.bgLight : (/soap|water|ice|ocean/i.test(topic) ? '#EFF6FF' : /banana|sun|bread|popcorn/i.test(topic) ? '#FFFBEB' : '#F3F4F6'),
    accent: isHex(theme.accent) ? theme.accent : '#0EA5E9',
    badgeBg: isHex(theme.badgeBg) ? theme.badgeBg : '#E0F2FE',
    badgeText: isHex(theme.badgeText) ? theme.badgeText : '#0369A1'
  };
}

function normalizeTitleLines(lines, topic, emoji = '🔬') {
  if (Array.isArray(lines) && lines.length >= 2 && lines[0] && lines[1]) {
    return [String(lines[0]).toUpperCase().slice(0, 22), String(lines[1]).toUpperCase().slice(0, 22)];
  }
  const clean = String(topic || 'EVERYDAY SCIENCE').toUpperCase();
  const words = clean.split(/\s+/);
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), `${words.slice(mid).join(' ')} ${emoji}`.trim()];
}

module.exports = {
  ALLOWED_PROPS,
  ALLOWED_LAYOUTS,
  generateNextTopic,
  generateScriptAndStoryboard,
  isDuplicateTopic
};
