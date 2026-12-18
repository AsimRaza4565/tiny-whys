/**
 * yt_uploader.js - YouTube Data API v3 Upload, Scheduling & Audit Engine for Tiny Whys
 * Modeled after Everstoke's yt-daily.mjs publishing & verification modules.
 */

const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const { google } = require('googleapis');
const { PUBLISH_LABEL, getNextPublishSlotISO } = require('./schedule_config');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const CLIENT_ID = process.env.YOUTUBE_CLIENT_ID;
const CLIENT_SECRET = process.env.YOUTUBE_CLIENT_SECRET;
const TOKEN_PATH = path.join(__dirname, 'youtube_token.json');

const DEFAULT_CHANNEL_TAGS = [
  'Tiny Whys',
  'science explained',
  'everyday science',
  'why questions',
  'educational shorts'
];

const DEFAULT_HASHTAGS = [
  '#TinyWhys',
  '#Science',
  '#Shorts',
  '#ScienceFacts',
  '#DidYouKnow',
  '#FunFacts'
];

const FALLBACK_HASHTAGS = [
  '#EverydayScience',
  '#Facts',
  '#QuickFacts',
  '#YouTubeShorts'
];

const BANNED_HASHTAGS = new Set([
  '#fyp',
  '#foryou',
  '#foryoupage',
  '#viral',
  '#trending',
  '#explore',
  '#sub4sub',
  '#follow'
]);

const MAX_DESCRIPTION_HASHTAGS = 9;
const MIN_DESCRIPTION_HASHTAGS = 8;
const MAX_TOPIC_HASHTAGS = 3;
const CHANNEL_TAG_KEYS = new Set(DEFAULT_CHANNEL_TAGS.map((t) => `#${t.replace(/[^A-Za-z0-9]+/g, '')}`.toLowerCase()));

const SUBJECT_HASHTAG_RULES = [
  [/\b(brain|neuron|nerve|memory|sleep|dream|mind|illusion|sensation|focus)\b/i, '#BrainFacts'],
  [/\b(eye|eyes|eyelid|ear|ears|finger|hand|skin|muscle|tendon|joint|knuckle|body|nose|tongue|throat|sneeze|yawn|goosebump)\b/i, '#HumanBody'],
  [/\b(cell|bacteria|virus|germ|enzyme|biology|dna|immune)\b/i, '#Biology'],
  [/\b(physics|light|scatter|pressure|gravity|density|sound|wave|electric)\b/i, '#Physics'],
  [/\b(chemical|chemistry|acid|molecule|gas|reaction|oxygen)\b/i, '#Chemistry'],
  [/\b(food|onion|bread|banana|chili|pepper|popcorn|kitchen|cook|yeast)\b/i, '#FoodScience'],
  [/\b(psychology|habit|stress|anxiety|expectation|emotion)\b/i, '#Psychology']
];

/**
 * Clean video title: remove #Shorts / hashtags and all emojis (Rule 30),
 * and make sure a question ends with a question mark.
 */
function cleanVideoTitle(title) {
  const clean = String(title || '')
    .replace(/#shorts\b/gi, '')
    .replace(/#[\w-]+/g, '')
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return isQuestion(clean) ? `${clean.replace(/[?!.]+$/, '')}?` : clean;
}

/** True for "Why do...", "What makes...", "Can you..."; false for statements like "Why your ears pop". */
function isQuestion(title) {
  return /^((why|how|what|when|where|who) )?(do|does|did|is|are|can|could|will|would|should)(n?['’]?t)?\b/i.test(title)
    || /^what (makes|causes|happens)\b/i.test(title);
}

/**
 * Clean video description: remove boilerplate AI-assisted line (Rule 31).
 */
function cleanVideoDescription(description) {
  return String(description || '')
    .split(/\r?\n/)
    .filter((line) => !/made with ai-assisted animation/i.test(line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Stack topic tags onto channel default tags cleanly within YouTube's 500-char limit (Rule 24).
 */
function stackTags(topicTags = []) {
  const seen = new Set();
  const finalTags = [];
  let charCount = 0;

  for (const raw of [...DEFAULT_CHANNEL_TAGS, ...(topicTags || [])]) {
    const tag = String(raw || '').trim();
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    const addition = finalTags.length === 0 ? tag.length : tag.length + 1; // comma separator
    if (charCount + addition > 480) break;
    seen.add(key);
    finalTags.push(tag);
    charCount += addition;
  }
  return finalTags;
}

/** Normalize a raw phrase or #tag into a valid PascalCase YouTube hashtag, or '' if unusable. */
function normalizeHashtag(raw) {
  const cleaned = String(raw || '').trim().replace(/^#+/, '');
  if (!cleaned) return '';
  const words = cleaned
    .replace(/['’]/g, '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean);
  if (!words.length) return '';
  const body = words
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');
  if (body.length < 2 || /^\d+$/.test(body)) return '';
  const tag = `#${body}`;
  if (BANNED_HASHTAGS.has(tag.toLowerCase())) return '';
  return tag;
}

/** Build ordered, deduplicated description hashtags combining evergreen demand tags and topic tags. */
function buildDescriptionHashtags(video = {}) {
  const seen = new Set();
  const baseTags = [];
  const pushUnique = (list, raw, limit) => {
    if (list.length >= limit) return false;
    const tag = normalizeHashtag(raw);
    if (!tag) return false;
    const key = tag.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    list.push(tag);
    return true;
  };

  for (const tag of DEFAULT_HASHTAGS) {
    pushUnique(baseTags, tag, MAX_DESCRIPTION_HASHTAGS);
  }

  const topicTags = [];
  const explicit = [
    ...(Array.isArray(video.hashtags) ? video.hashtags : []),
    ...(String(video.description || '').match(/(?<=^|\s)#[\w-]+/g) || [])
  ];
  for (const raw of explicit) {
    const tag = normalizeHashtag(raw);
    if (tag && tag.length <= 28) pushUnique(topicTags, tag, MAX_TOPIC_HASHTAGS);
  }

  const contextText = [video.topic, video.science_concept, ...(video.tags || [])].filter(Boolean).join(' ');
  for (const [pattern, subjectTag] of SUBJECT_HASHTAG_RULES) {
    if (topicTags.length >= MAX_TOPIC_HASHTAGS) break;
    if (pattern.test(contextText)) pushUnique(topicTags, subjectTag, MAX_TOPIC_HASHTAGS);
  }

  for (const raw of video.tags || []) {
    if (topicTags.length >= MAX_TOPIC_HASHTAGS) break;
    const text = String(raw || '').trim();
    const words = text.split(/\s+/).filter(Boolean);
    if (!words.length || words.length > 3) continue;
    if (/^(why|how|what|when|who|where|can|do|does|is|are)\b/i.test(text)) continue;
    const tag = normalizeHashtag(text);
    if (tag && tag.length <= 22 && !CHANNEL_TAG_KEYS.has(tag.toLowerCase())) {
      pushUnique(topicTags, tag, MAX_TOPIC_HASHTAGS);
    }
  }

  const finalHashtags = [...baseTags, ...topicTags].slice(0, MAX_DESCRIPTION_HASHTAGS);
  for (const raw of FALLBACK_HASHTAGS) {
    if (finalHashtags.length >= MIN_DESCRIPTION_HASHTAGS) break;
    pushUnique(finalHashtags, raw, MAX_DESCRIPTION_HASHTAGS);
  }
  return finalHashtags;
}

/**
 * Build raw OAuth2 client with stored refresh token
 */
function getOAuthClient() {
  if (!CLIENT_ID || !CLIENT_SECRET) {
    throw new Error('YOUTUBE_CLIENT_ID or YOUTUBE_CLIENT_SECRET missing from environment/.env');
  }

  let refreshToken = process.env.YOUTUBE_REFRESH_TOKEN;
  if (!refreshToken && process.env.YT_TOKEN_TINY_WHYS) {
    try {
      refreshToken = JSON.parse(process.env.YT_TOKEN_TINY_WHYS).refresh_token;
    } catch (e) {
      // ignore
    }
  }
  if (!refreshToken && fs.existsSync(TOKEN_PATH)) {
    try {
      const tok = JSON.parse(fs.readFileSync(TOKEN_PATH, 'utf8'));
      refreshToken = tok.refresh_token;
    } catch (e) {
      // ignore
    }
  }

  if (!refreshToken) {
    throw new Error('No refresh token found. Please run: node auth_channel.js first.');
  }

  const oauth2Client = new google.auth.OAuth2(CLIENT_ID, CLIENT_SECRET);
  oauth2Client.setCredentials({ refresh_token: refreshToken });
  return oauth2Client;
}

/**
 * Initialize authenticated YouTube client using stored refresh token
 * Supports YOUTUBE_REFRESH_TOKEN env, YT_TOKEN_TINY_WHYS JSON env, or local youtube_token.json.
 */
function getYouTubeClient() {
  return google.youtube({ version: 'v3', auth: getOAuthClient() });
}

/**
 * Wait for YouTube initial video processing before setting custom thumbnail (60s window like Everstoke)
 */
async function waitForVideoProcessing(yt, videoId, maxWaitMs = 60000) {
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    try {
      const r = await yt.videos.list({ part: ['processingDetails'], id: [videoId] });
      const status = r.data.items?.[0]?.processingDetails?.processingStatus;
      if (status && status !== 'processing') return status;
    } catch {
      return null;
    }
    await new Promise((r) => setTimeout(r, 5000));
  }
  return null;
}

/**
 * Upload custom thumbnail matching Everstoke's pattern:
 * 1. Wait up to 60s for processingStatus !== 'processing'
 * 2. Upload via googleapis Readable + explicit mimeType 'image/jpeg'
 * 3. Fallback to direct REST thumbnails/set?uploadType=media (Everstoke ab-runner.mjs pattern)
 */
async function uploadThumbnailWithFallback(videoId, thumbnailPath) {
  if (!thumbnailPath || !fs.existsSync(thumbnailPath)) {
    return { ok: false, reason: 'thumbnail file missing' };
  }
  const oauth2Client = getOAuthClient();
  const yt = google.youtube({ version: 'v3', auth: oauth2Client });
  const buf = fs.readFileSync(thumbnailPath);

  const procStatus = await waitForVideoProcessing(yt, videoId, 60000);
  console.log(`🖼️ Setting custom thumbnail (processingStatus=${procStatus || 'timeout'}, ${Math.round(buf.length / 1024)} KB)...`);

  try {
    const thumbRes = await yt.thumbnails.set({
      videoId,
      media: {
        mimeType: 'image/jpeg',
        body: Readable.from(buf)
      }
    });
    console.log(`✓ Custom thumbnail set (via googleapis):`, thumbRes.data?.items?.[0]?.default?.url || 'OK');
    return { ok: true, method: 'googleapis', data: thumbRes.data };
  } catch (err1) {
    const msg1 = err1?.response?.data ? JSON.stringify(err1.response.data) : err1.message;
    console.warn(`⚠ googleapis thumbnails.set attempt failed (${msg1}), trying Everstoke direct REST upload...`);

    await new Promise((r) => setTimeout(r, 5000));
    try {
      const tokenResp = await oauth2Client.getAccessToken();
      const accessToken = typeof tokenResp === 'string' ? tokenResp : tokenResp?.token;
      if (!accessToken) throw new Error('Could not obtain fresh access token');

      const restRes = await fetch(
        `https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${encodeURIComponent(videoId)}&uploadType=media`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'image/jpeg',
            'Content-Length': String(buf.length)
          },
          body: buf
        }
      );
      const bodyText = await restRes.text();
      if (!restRes.ok) {
        throw new Error(`HTTP ${restRes.status}: ${bodyText.slice(0, 220)}`);
      }
      console.log(`✓ Custom thumbnail set (via direct REST)!`);
      return { ok: true, method: 'rest', data: bodyText };
    } catch (err2) {
      console.warn(`⚠ Thumbnail upload FAILED for ${videoId}: ${err2.message}`);
      return { ok: false, reason: err2.message };
    }
  }
}

/**
 * Fetch recent uploaded/scheduled videos from the Tiny Whys channel (for duplicate gate & sweeper)
 */
async function getRecentChannelVideos(maxResults = 30) {
  const yt = getYouTubeClient();
  const chRes = await yt.channels.list({
    part: ['contentDetails'],
    mine: true
  });
  const uploadsPlaylistId = chRes.data.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploadsPlaylistId) return [];

  const plRes = await yt.playlistItems.list({
    part: ['snippet', 'contentDetails', 'status'],
    playlistId: uploadsPlaylistId,
    maxResults: Math.min(50, maxResults)
  });

  const videoIds = (plRes.data.items || [])
    .map((it) => it.contentDetails?.videoId)
    .filter(Boolean);

  if (!videoIds.length) return [];

  const vidRes = await yt.videos.list({
    part: ['snippet', 'status', 'contentDetails'],
    id: videoIds
  });

  return (vidRes.data.items || []).map((v) => ({
    id: v.id,
    title: v.snippet?.title || '',
    publishedAt: v.snippet?.publishedAt || '',
    privacyStatus: v.status?.privacyStatus || '',
    publishAt: v.status?.publishAt || '',
    duration: v.contentDetails?.duration || ''
  }));
}

/**
 * Post each video's first comment once it is public (YouTube refuses comments on private videos).
 * Skips videos that already have a comment from the channel.
 */
async function postFirstComments(queue) {
  const dayAgo = Date.now() - 24 * 3600 * 1000;
  const recent = (await getRecentChannelVideos(5)).filter((v) => v.privacyStatus === 'public' && Date.parse(v.publishedAt) > dayAgo);
  const yt = getYouTubeClient();
  for (const { id } of recent) {
    const text = queue.find((q) => q.video_id === id)?.pinned_comment;
    if (!text) continue;
    const threads = (await yt.commentThreads.list({ part: ['snippet'], videoId: id, maxResults: 100 })).data.items || [];
    if (threads.some((t) => t.snippet.topLevelComment.snippet.authorChannelId?.value === t.snippet.channelId)) continue;
    await yt.commentThreads.insert({
      part: ['snippet'],
      requestBody: { snippet: { videoId: id, topLevelComment: { snippet: { textOriginal: text } } } }
    });
    console.log(`First comment posted on ${id}: "${text}"`);
  }
}

/**
 * Upload a YouTube Short as private with scheduled publishAt release, optional thumbnail & pinned comment
 */
async function uploadScheduledShort(options) {
  const {
    videoPath,
    thumbnailPath,
    title,
    description,
    tags = [],
    publishAt = getNextPublishSlotISO()
  } = options;

  if (!fs.existsSync(videoPath)) {
    throw new Error(`Video file not found at: ${videoPath}`);
  }

  const cleanTitle = cleanVideoTitle(title);
  const cleanDescription = cleanVideoDescription(description);
  const finalTags = stackTags(tags);
  const stats = fs.statSync(videoPath);
  const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
  console.log(`\n======================================================`);
  console.log(`📤 UPLOADING SHORT TO YOUTUBE`);
  console.log(`======================================================`);
  console.log(`File             : ${videoPath} (${sizeMB} MB)`);
  console.log(`Title            : ${cleanTitle}`);
  console.log(`Tags (${finalTags.length})        : ${finalTags.join(',').length}/500 chars`);
  console.log(`Scheduled Release: ${publishAt} (${PUBLISH_LABEL})`);
  console.log(`Category         : Education (27) | MadeForKids: false`);

  const yt = getYouTubeClient();

  const fileSize = stats.size;
  const res = await yt.videos.insert(
    {
      part: ['snippet', 'status'],
      requestBody: {
        snippet: {
          title: cleanTitle.slice(0, 100),
          description: cleanDescription.slice(0, 5000),
          tags: finalTags,
          categoryId: '27', // Education
          defaultLanguage: 'en',
          defaultAudioLanguage: 'en'
        },
        status: {
          privacyStatus: 'private',
          publishAt: publishAt,
          selfDeclaredMadeForKids: false
        }
      },
      media: {
        body: fs.createReadStream(videoPath)
      }
    },
    {
      onUploadProgress: (evt) => {
        const progress = (evt.bytesRead / fileSize) * 100;
        process.stdout.write(`Upload progress: ${progress.toFixed(1)}%\r`);
      }
    }
  );

  const videoId = res.data.id;
  console.log(`\n✅ UPLOAD SUCCESSFUL!`);
  console.log(`Video ID : ${videoId}`);
  console.log(`Short URL: https://youtube.com/shorts/${videoId}`);
  console.log(`Status   : Private (Scheduled for ${publishAt})`);

  let thumbResult = { ok: false, reason: 'no thumbnailPath provided' };
  if (thumbnailPath && fs.existsSync(thumbnailPath)) {
    thumbResult = await uploadThumbnailWithFallback(videoId, thumbnailPath);
  }

  return {
    videoId,
    shortUrl: `https://youtube.com/shorts/${videoId}`,
    publishAt,
    title: cleanTitle,
    thumbResult
  };
}

/**
 * Verify authentication and channel identity (Dry run test)
 */
async function testAuth() {
  console.log('\nChecking YouTube Data API connection...');
  const yt = getYouTubeClient();
  const res = await yt.channels.list({
    part: ['id', 'snippet', 'statistics'],
    mine: true
  });

  const channel = res.data.items?.[0];
  if (!channel) {
    throw new Error('Connected account has no YouTube channel or permission is missing.');
  }

  console.log('\n======================================================');
  console.log('✅ YOUTUBE API AUTHENTICATION VERIFIED');
  console.log('======================================================');
  console.log(`Channel Title : ${channel.snippet.title}`);
  console.log(`Channel ID    : ${channel.id}`);
  console.log(`Subscribers   : ${channel.statistics.subscriberCount || 'Hidden/0'}`);
  console.log(`Total Videos  : ${channel.statistics.videoCount}`);
  console.log(`Next Slot ISO : ${getNextPublishSlotISO()} (${PUBLISH_LABEL})`);
  console.log('======================================================\n');
  return channel;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args[0] === '--set-thumb' && args[1] && args[2]) {
    uploadThumbnailWithFallback(args[1], path.resolve(args[2]))
      .then((r) => {
        if (!r.ok) process.exit(1);
        process.exit(0);
      })
      .catch((err) => {
        console.error('❌ Thumbnail set failed:', err.message);
        process.exit(1);
      });
  } else if (args.includes('--test') || args.length === 0) {
    testAuth()
      .then(() => process.exit(0))
      .catch((err) => {
        console.error('❌ Test failed:', err.message);
        process.exit(1);
      });
  }
}

module.exports = {
  DEFAULT_CHANNEL_TAGS,
  DEFAULT_HASHTAGS,
  FALLBACK_HASHTAGS,
  cleanVideoTitle,
  isQuestion,
  cleanVideoDescription,
  normalizeHashtag,
  buildDescriptionHashtags,
  stackTags,
  getOAuthClient,
  getYouTubeClient,
  getRecentChannelVideos,
  uploadThumbnailWithFallback,
  uploadScheduledShort,
  postFirstComments,
  testAuth
};
