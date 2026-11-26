/**
 * yt_uploader.js - YouTube Data API v3 Upload, Scheduling & Audit Engine for Tiny Whys
 * Modeled after Everstoke's yt-daily.mjs publishing & verification modules.
 */

const fs = require('fs');
const path = require('path');
const { google } = require('googleapis');
require('dotenv').config();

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

/**
 * Initialize authenticated YouTube client using stored refresh token
 * Supports YOUTUBE_REFRESH_TOKEN env, YT_TOKEN_TINY_WHYS JSON env, or local youtube_token.json.
 */
function getYouTubeClient() {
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
  return google.youtube({ version: 'v3', auth: oauth2Client });
}

/**
 * Calculate the next upcoming 8:30 PM PKT (Pakistan Standard Time, UTC+5) in UTC ISO format.
 * 8:30 PM PKT (20:30) corresponds to 15:30:00Z.
 * Ensures the release is scheduled at least minMinutesAhead in the future.
 */
function getNextPublishSlotISO(targetHourPKT = 20, targetMinutePKT = 30, minMinutesAhead = 45) {
  const now = new Date();
  // PKT is UTC+5. 20:30 PKT = 15:30 UTC.
  const totalMinutesPKT = targetHourPKT * 60 + targetMinutePKT;
  const totalMinutesUTC = (totalMinutesPKT - 300 + 1440) % 1440;
  const targetUtcHour = Math.floor(totalMinutesUTC / 60);
  const targetUtcMinute = totalMinutesUTC % 60;

  const candidate = new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
    targetUtcHour, targetUtcMinute, 0, 0
  ));

  const minFutureTime = new Date(now.getTime() + minMinutesAhead * 60 * 1000);
  if (candidate.getTime() <= minFutureTime.getTime()) {
    candidate.setUTCDate(candidate.getUTCDate() + 1);
  }

  return candidate.toISOString();
}

/**
 * Wait briefly for YouTube initial processing before setting custom thumbnail
 */
async function waitForVideoProcessing(yt, videoId, maxWaitMs = 45000) {
  const deadline = Date.now() + maxWaitMs;
  while (Date.now() < deadline) {
    try {
      const r = await yt.videos.list({ part: ['processingDetails'], id: [videoId] });
      const status = r.data.items?.[0]?.processingDetails?.processingStatus;
      if (status && status !== 'processing') return status;
    } catch {
      return null;
    }
    await new Promise((r) => setTimeout(r, 4000));
  }
  return null;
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
 * Upload a YouTube Short as private with scheduled publishAt release, optional thumbnail & pinned comment
 */
async function uploadScheduledShort(options) {
  const {
    videoPath,
    thumbnailPath,
    title,
    description,
    tags = [],
    pinnedComment,
    publishAt = getNextPublishSlotISO(20, 30)
  } = options;

  if (!fs.existsSync(videoPath)) {
    throw new Error(`Video file not found at: ${videoPath}`);
  }

  const finalTags = stackTags(tags);
  const stats = fs.statSync(videoPath);
  const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);
  console.log(`\n======================================================`);
  console.log(`📤 UPLOADING SHORT TO YOUTUBE`);
  console.log(`======================================================`);
  console.log(`File             : ${videoPath} (${sizeMB} MB)`);
  console.log(`Title            : ${title}`);
  console.log(`Tags (${finalTags.length})        : ${finalTags.join(',').length}/500 chars`);
  console.log(`Scheduled Release: ${publishAt} (8:30 PM PKT)`);
  console.log(`Category         : Education (27) | MadeForKids: false`);

  const yt = getYouTubeClient();

  const fileSize = stats.size;
  const res = await yt.videos.insert(
    {
      part: ['snippet', 'status'],
      requestBody: {
        snippet: {
          title: title.slice(0, 100),
          description: description.slice(0, 5000),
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

  if (thumbnailPath && fs.existsSync(thumbnailPath)) {
    try {
      await waitForVideoProcessing(yt, videoId, 20000);
      console.log(`🖼️ Setting custom thumbnail...`);
      await yt.thumbnails.set({
        videoId,
        media: { body: fs.createReadStream(thumbnailPath) }
      });
      console.log(`✓ Custom thumbnail set`);
    } catch (thumbErr) {
      console.warn(`⚠ Thumbnail upload skipped/failed:`, thumbErr.message);
    }
  }

  if (pinnedComment && videoId) {
    try {
      console.log(`💬 Posting engagement comment...`);
      await yt.commentThreads.insert({
        part: ['snippet'],
        requestBody: {
          snippet: {
            videoId: videoId,
            topLevelComment: {
              snippet: {
                textOriginal: pinnedComment
              }
            }
          }
        }
      });
      console.log(`✓ Comment posted: "${pinnedComment}"`);
    } catch (commentErr) {
      console.warn(`⚠ Could not post comment (comments might be disabled until video processes):`, commentErr.message);
    }
  }

  return {
    videoId,
    shortUrl: `https://youtube.com/shorts/${videoId}`,
    publishAt,
    title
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
  console.log(`Next Slot ISO : ${getNextPublishSlotISO(20, 30)} (8:30 PM PKT)`);
  console.log('======================================================\n');
  return channel;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  if (args.includes('--test') || args.length === 0) {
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
  stackTags,
  getYouTubeClient,
  getNextPublishSlotISO,
  getRecentChannelVideos,
  uploadScheduledShort,
  testAuth
};
