/**
 * hashtags.js - Unified metadata tag & visible description-hashtag builder for Tiny Whys.
 * Follows Everstoke's lib/hashtags.mjs approach: prioritizes 1-2 specific topic tags FIRST
 * (YouTube displays the first 3 above the title), followed by niche/audience tags and
 * popular discovery tags (#Shorts last).
 */

const DEFAULT_CHANNEL_TAGS = [
  'Tiny Whys',
  'science explained',
  'everyday science',
  'why questions',
  'educational shorts'
];

const SCIENCE_ACRONYMS = new Set([
  'AI', 'ATP', 'CO2', 'DNA', 'H2O', 'II', 'III', 'IV', 'NASA', 'NO2', 'PH', 'PPO', 'REM', 'RNA', 'TV', 'UV'
]);

const KNOWN_COMPOUND_CASING = {
  youtube: 'YouTube',
  youtubeshorts: 'YouTubeShorts',
  tinywhys: 'TinyWhys',
  phscale: 'pHScale'
};

const GENERIC_TOPIC_TAGS = new Set([
  'shorts', 'short', 'youtube shorts', 'youtubeshorts', 'science', 'facts',
  'science facts', 'sciencefacts', 'did you know', 'didyouknow', 'fun facts',
  'funfacts', 'quick facts', 'quickfacts', 'curiosity', 'tips', 'tricks',
  'video', 'videos', 'update', 'updates', 'guide', 'tutorial', 'life',
  'general', 'story', 'stories', 'daily', 'today', 'viral', 'trending',
  'fyp', 'foryou', 'foryoupage', 'explore', 'sub4sub', 'follow'
]);

const BANNED_SPAM_TAG_RE = /^(?:fyp|foryou|foryoupage|viral|trending|explore|sub4sub|follow|like4like|shorts\s*viral)$/i;
const URL_RE = /^(?:https?:\/\/|www\.)/i;
const VERSION_SUFFIX_RE = /\s+\bv?\d+(?:\.\d+)+\b/gi;
const DOC_WORD_RE = /\bdocumentar(?:y|ies)\b/i;
const SHORTS_WORD_RE = /\bshorts?\b/i;
const QUESTION_LEAD_RE = /^(?:why|how|what|when|where|who|can|do|does|is|are|will|did)\b/i;

const SUBJECT_HASHTAG_RULES = [
  [/\b(brain|neuron|nerve|memory|sleep|dream|mind|illusion|sensation|focus)\b/i, 'brain facts'],
  [/\b(eye|eyes|eyelid|ear|ears|finger|hand|skin|muscle|tendon|joint|knuckle|body|nose|nostril|tongue|throat|sneeze|yawn|goosebump|breath|breathing)\b/i, 'human body'],
  [/\b(cell|bacteria|virus|germ|enzyme|biology|dna|immune)\b/i, 'biology'],
  [/\b(physics|light|scatter|pressure|gravity|density|sound|wave|electric)\b/i, 'physics'],
  [/\b(chemical|chemistry|acid|molecule|gas|reaction|oxygen)\b/i, 'chemistry'],
  [/\b(food|onion|bread|banana|chili|pepper|popcorn|kitchen|cook|yeast)\b/i, 'food science'],
  [/\b(psychology|habit|stress|anxiety|expectation|emotion)\b/i, 'psychology']
];

function splitCamelParts(part) {
  const lower = part.toLowerCase();
  if (KNOWN_COMPOUND_CASING[lower] || SCIENCE_ACRONYMS.has(part.toUpperCase())) return [part];
  return part
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]{2,})([A-Z][a-z])/g, '$1 $2')
    .split(/\s+/)
    .filter(Boolean);
}

function splitHashtagCamelCase(text) {
  const s = String(text || '').trim();
  if (!s || /\s/.test(s)) return s;
  return splitCamelParts(s).join(' ');
}

function cleanRawTag(raw, { isDoc = false, asciiOnly = false } = {}) {
  const hadHash = String(raw || '').trim().startsWith('#');
  let t = String(raw || '').replace(/\s+/g, ' ').trim().replace(/^#+/, '');
  if (!t || t.length < 2 || URL_RE.test(t)) return '';
  if (asciiOnly && /[^\x00-\x7F]/.test(t)) return '';
  if (hadHash) t = splitHashtagCamelCase(t);
  if (BANNED_SPAM_TAG_RE.test(t)) return '';
  if (isDoc && SHORTS_WORD_RE.test(t)) return '';
  if (!isDoc && DOC_WORD_RE.test(t)) return '';
  return t.toLowerCase();
}

/** Format a tag phrase as a clean YouTube #Hashtag (Unicode & science-acronym safe). */
function formatHashtag(raw) {
  let s = String(raw || '').trim().replace(/^#+/, '');
  if (!s || URL_RE.test(s) || BANNED_SPAM_TAG_RE.test(s)) return '';

  // Non-Latin scripts (e.g. Urdu تاریخ -> #تاریخ, spaces -> underscore).
  if (/[\u0600-\u06FF\p{Script=Arabic}]/u.test(s)) {
    const cleaned = s
      .replace(/\s+/g, '_')
      .replace(/[^\p{L}\p{N}\p{M}_]/gu, '')
      .replace(/^_+|_+$/g, '');
    return cleaned.length >= 2 && cleaned.length <= 32 ? `#${cleaned}` : '';
  }

  s = s.replace(/['’]/g, '');
  const rawParts = s.split(/[^a-zA-Z0-9]+/).filter(Boolean);
  if (!rawParts.length) return '';

  const parts = rawParts.flatMap(splitCamelParts);

  const formatted = parts
    .map((part) => {
      const lower = part.toLowerCase();
      if (KNOWN_COMPOUND_CASING[lower]) return KNOWN_COMPOUND_CASING[lower];
      if (SCIENCE_ACRONYMS.has(part.toUpperCase())) return part.toUpperCase();
      return lower[0].toUpperCase() + lower.slice(1);
    })
    .join('');

  if (formatted.length < 2 || formatted.length > 32 || /^\d+$/.test(formatted)) return '';
  if (BANNED_SPAM_TAG_RE.test(formatted)) return '';
  return `#${formatted}`;
}

function normalizeEntitySubject(subject) {
  const raw = String(subject || '').trim();
  if (!raw) return '';
  const stripped = raw.replace(VERSION_SUFFIX_RE, '').replace(/\s+/g, ' ').trim();
  return stripped.length >= 2 ? stripped : raw;
}

function isConciseTopicPhrase(clean) {
  const words = clean.split(/\s+/).filter(Boolean);
  return words.length > 0 && words.length <= 3 && clean.length <= 28 && !QUESTION_LEAD_RE.test(clean);
}

/**
 * Collect filtered, deduplicated, specific-first topic tags from a video/script object.
 */
function collectTopicTags(input = {}, { isDoc = false, asciiOnly = false, brandTags = DEFAULT_CHANNEL_TAGS } = {}) {
  const video = input?.script || input || {};
  const opts = { isDoc, asciiOnly };
  const brandSet = new Set((brandTags || []).map((t) => String(t || '').toLowerCase().trim()).filter(Boolean));

  const primary = [];
  const secondary = [];
  const seen = new Set();

  const pushTag = (raw, { allowLong = false } = {}) => {
    const clean = cleanRawTag(raw, opts);
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    const isGeneric = GENERIC_TOPIC_TAGS.has(clean) || brandSet.has(clean);
    if (isGeneric || (!allowLong && !isConciseTopicPhrase(clean))) {
      secondary.push(clean);
    } else {
      primary.push(clean);
    }
  };

  if (Array.isArray(video.hashtags)) {
    for (const t of video.hashtags) pushTag(t);
  }
  if (Array.isArray(video.tags)) {
    for (const t of video.tags) pushTag(t);
  }
  if (Array.isArray(video.storyTags)) {
    for (const t of video.storyTags) pushTag(t);
  }
  if (video.figure) pushTag(video.figure);
  if (video.subject) pushTag(normalizeEntitySubject(video.subject));

  const descTags = String(video.description || '').match(/(?<=^|\s)#[\p{L}\p{N}_-]+/gu) || [];
  for (const t of descTags) pushTag(t);

  if (primary.length < 2) {
    const contextText = [video.topic, video.title, video.science_concept, ...(video.tags || [])].filter(Boolean).join(' ');
    for (const [pattern, subjectTag] of SUBJECT_HASHTAG_RULES) {
      if (primary.length >= 2) break;
      if (pattern.test(contextText)) pushTag(subjectTag);
    }
  }

  return [...primary, ...secondary];
}

function resolveTagProfile(brand = {}, { isDoc = false } = {}) {
  const brandTags = Array.isArray(brand?.nicheTags) && brand.nicheTags.length
    ? brand.nicheTags.map((t) => String(t || '').toLowerCase().trim()).filter(Boolean)
    : ['everyday science', 'science facts', 'science explained', 'tiny whys', 'why questions', 'educational shorts'];

  const overridePopular = isDoc ? brand?.docPopularTags : brand?.popularTags;
  const themeTag = String(brand?.theme || 'Science').toLowerCase().trim();
  const popularTags = Array.isArray(overridePopular) && overridePopular.length
    ? overridePopular
    : (isDoc
      ? [themeTag, 'documentary'].filter(Boolean)
      : ['shorts', themeTag, 'did you know', 'youtube shorts'].filter(Boolean));

  return {
    nicheTags: [...new Set(brandTags)],
    popularTags: [...new Set(popularTags)]
  };
}

function appendUniqueHashtag(list, seenLower, raw, opts) {
  const clean = cleanRawTag(raw, opts);
  if (!clean) return false;
  const tag = formatHashtag(clean);
  if (!tag) return false;
  const key = tag.toLowerCase();
  if (seenLower.has(key)) return false;
  seenLower.add(key);
  list.push(tag);
  return true;
}

/**
 * Build 3-5 visible hashtags for a video description:
 * 1-2 specific topic tags FIRST (displayed above title), 1-2 niche/audience tags,
 * and 1-2 popular YouTube tags (#Shorts last on Shorts, never on Docs).
 */
function buildDescriptionHashtags(videoOrOpts = {}, options = {}) {
  const hasWrapper = videoOrOpts && (videoOrOpts.script !== undefined || videoOrOpts.brand !== undefined || videoOrOpts.max !== undefined);
  const video = hasWrapper ? (videoOrOpts.script || {}) : (videoOrOpts || {});
  const brand = hasWrapper ? (videoOrOpts.brand || {}) : (options.brand || {});
  const isDoc = Boolean(hasWrapper ? videoOrOpts.isDoc : options.isDoc);
  const max = hasWrapper ? videoOrOpts.max : options.max;

  const limit = Math.max(3, Math.min(5, Number(max) || 5));
  const filterOpts = { isDoc, asciiOnly: false };

  const topicTags = collectTopicTags(video, { isDoc, asciiOnly: false });
  const { nicheTags, popularTags } = resolveTagProfile(brand, { isDoc });

  const specific = [];
  const niche = [];
  const popular = [];
  const seen = new Set();

  // Specific topic tags lead because YouTube displays the first 3 above the title.
  const maxSpecific = 2;
  for (const t of topicTags) {
    if (specific.length >= maxSpecific) break;
    appendUniqueHashtag(specific, seen, t, filterOpts);
  }

  // Reserve up to 2 popular slots (#Shorts / broad discovery) so niche tags cannot crowd them out.
  const popularTarget = Math.min(2, limit - specific.length);
  for (const t of popularTags) {
    if (popular.length >= popularTarget) break;
    appendUniqueHashtag(popular, seen, t, filterOpts);
  }

  const nicheSlots = Math.max(0, limit - specific.length - popular.length);
  for (const t of nicheTags) {
    if (niche.length >= nicheSlots) break;
    appendUniqueHashtag(niche, seen, t, filterOpts);
  }

  // Top up if the profile was narrower than `limit`.
  const extra = [];
  for (const pool of [topicTags.slice(maxSpecific), popularTags, nicheTags]) {
    for (const t of pool) {
      if (specific.length + niche.length + popular.length + extra.length >= limit) break;
      appendUniqueHashtag(extra, seen, t, filterOpts);
    }
  }

  // Order cleanly: [Specific..., Niche/Audience..., Popular (with #Shorts last)].
  const tail = [...popular].sort((a, b) => {
    const rank = (x) => (x.toLowerCase() === '#shorts' ? 2 : /[^\x00-\x7F]/.test(x) ? 1 : 0);
    return rank(a) - rank(b);
  });
  return [...specific, ...niche, ...extra, ...tail].slice(0, limit);
}

/**
 * Build YouTube `snippet.tags` array (up to `maxCount` items and `maxChars` JSON length).
 * Specific topic tags come FIRST, followed by DEFAULT_CHANNEL_TAGS (Rule 24) and
 * reserved popular discovery tags at the tail.
 */
function buildMetadataTags(videoOrOpts = {}, options = {}) {
  const hasWrapper = videoOrOpts && (videoOrOpts.script !== undefined || videoOrOpts.brand !== undefined || videoOrOpts.maxCount !== undefined);
  const video = hasWrapper ? (videoOrOpts.script || {}) : (videoOrOpts || {});
  const isDoc = Boolean(hasWrapper ? videoOrOpts.isDoc : options.isDoc);
  const maxCount = Number((hasWrapper ? videoOrOpts.maxCount : options.maxCount) ?? (isDoc ? 15 : 12));
  const maxChars = Number((hasWrapper ? videoOrOpts.maxChars : options.maxChars) ?? 450);

  const filterOpts = { isDoc, asciiOnly: false };
  const topicTags = collectTopicTags(video, { isDoc, asciiOnly: false }).slice(0, 5);
  const brandTags = DEFAULT_CHANNEL_TAGS.map((t) => cleanRawTag(t, filterOpts)).filter(Boolean);
  const requiredTail = isDoc ? ['science', 'documentary'] : ['shorts', 'science'];
  const cleanTail = [...new Set(requiredTail.map((t) => cleanRawTag(t, filterOpts)).filter(Boolean))];

  const headPool = [];
  const headSeen = new Set();
  for (const t of [...topicTags, ...brandTags]) {
    if (!t || headSeen.has(t)) continue;
    headSeen.add(t);
    headPool.push(t);
  }

  // Reserve room inside maxCount so tail popular tags are preserved alongside topic/channel tags.
  const tailUnique = cleanTail.filter((t) => !headSeen.has(t));
  const reservedTailCount = Math.min(tailUnique.length, isDoc ? 2 : 2);
  const headLimit = Math.max(0, maxCount - reservedTailCount);

  const candidates = [...headPool.slice(0, headLimit), ...cleanTail];
  const out = [];
  const outSeen = new Set();
  let usedChars = 0;

  for (const t of candidates) {
    if (out.length >= maxCount) break;
    if (!t || outSeen.has(t)) continue;
    const cost = t.length + (t.includes(' ') ? 2 : 0) + (out.length ? 1 : 0);
    if (usedChars + cost > maxChars) continue;
    outSeen.add(t);
    out.push(t);
    usedChars += cost;
  }

  return out;
}

module.exports = {
  DEFAULT_CHANNEL_TAGS,
  GENERIC_TOPIC_TAGS,
  formatHashtag,
  collectTopicTags,
  buildDescriptionHashtags,
  buildMetadataTags
};
