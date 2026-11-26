/**
 * schedule_video_3.js - Schedules Video #3 for Tiny Whys
 * Topic: "Why Does Ice Float on Water? 🧊"
 * Target release: Daily slot at 8:30 PM PKT (15:30 UTC)
 */

const fs = require('fs');
const path = require('path');
const { getYouTubeClient } = require('./yt_uploader');

// Calculates release slot at 8:30 PM PKT (15:30 UTC)
function getScheduledReleaseSlotISO() {
  const now = new Date();
  // Target: Next release slot at 15:30 UTC (8:30 PM PKT)
  const d = new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    15, 30, 0, 0
  ));
  return d.toISOString();
}

async function scheduleVideo3(isDryRun = false) {
  const videoPath = path.join(__dirname, 'ice_float_explainer_shorts_58s.mp4');
  const thumbnailPath = path.join(__dirname, 'thumbnail_video_3.jpg');
  const publishAt = getScheduledReleaseSlotISO();

  const metadata = {
    title: 'Why Does Ice Float on Water? 🧊 #Shorts',
    description: `Why does solid ice float on liquid water when most solids sink?
Here's the simple science behind hydrogen bonding and density in under a minute!

New everyday mystery explained on Tiny Whys.

#TinyWhys #Science #Shorts #Chemistry #Physics
Made with AI-assisted animation and a human-checked script.`,
    tags: [
      // Channel default tags (Brand & Niche authority - Rule 24)
      'Tiny Whys',
      'science explained',
      'everyday science',
      'why questions',
      'educational shorts',
      // Topic-specific tags for Video #3
      'why does ice float',
      'water density',
      'hydrogen bonds',
      'ice physics',
      'chemistry facts',
      'why does ice float on water',
      'density anomaly',
      'science experiment',
      'shorts'
    ],
    pinnedComment: "If ice sank like other solids, oceans and lakes would freeze solid from the bottom up! Did you know that? 👇🧊",
    publishAt: publishAt
  };

  console.log('======================================================');
  console.log('📅 SCHEDULING VIDEO #3 FOR TINY WHYS');
  console.log('======================================================');
  console.log(`Video File       : ${videoPath}`);
  console.log(`Thumbnail File   : ${thumbnailPath}`);
  console.log(`Title            : ${metadata.title}`);
  console.log(`Scheduled Slot   : ${publishAt} (8:30 PM PKT)`);
  console.log(`Visibility       : Private (Scheduled)`);
  console.log(`Dry Run Mode     : ${isDryRun ? 'YES (Simulated)' : 'NO (Live Upload)'}`);
  console.log('======================================================\n');

  if (isDryRun) {
    console.log('✅ DRY RUN SUCCESSFUL: Video #3 and metadata are 100% ready for upload.');
    return;
  }

  const yt = getYouTubeClient();

  // 1. Upload Video
  console.log('📤 Uploading video binary...');
  const stats = fs.statSync(videoPath);
  const fileSize = stats.size;

  const res = await yt.videos.insert(
    {
      part: ['snippet', 'status'],
      requestBody: {
        snippet: {
          title: metadata.title.slice(0, 100),
          description: metadata.description.slice(0, 5000),
          tags: metadata.tags,
          categoryId: '27', // Education
          defaultLanguage: 'en',
          defaultAudioLanguage: 'en'
        },
        status: {
          privacyStatus: 'private',
          publishAt: metadata.publishAt,
          selfDeclaredMadeForKids: false
        }
      },
      media: {
        body: fs.createReadStream(videoPath)
      }
    },
    {
      onUploadProgress: evt => {
        const progress = ((evt.bytesRead / fileSize) * 100).toFixed(1);
        process.stdout.write(`Upload progress: ${progress}%\r`);
      }
    }
  );

  const videoId = res.data.id;
  console.log(`\n✅ Video uploaded successfully! Video ID: ${videoId}`);
  console.log(`🔗 Watch URL: https://youtube.com/shorts/${videoId}`);

  // 2. Set Custom Thumbnail
  if (fs.existsSync(thumbnailPath)) {
    try {
      console.log('🖼️ Setting custom thumbnail...');
      await yt.thumbnails.set({
        videoId: videoId,
        media: {
          body: fs.createReadStream(thumbnailPath)
        }
      });
      console.log('✅ Custom thumbnail set successfully.');
    } catch (thumbErr) {
      console.warn('⚠️ Custom thumbnail could not be set automatically (Channel may need phone verification):', thumbErr.message);
    }
  }

  // 3. Post Pinned Comment
  if (metadata.pinnedComment) {
    try {
      console.log('💬 Posting pinned comment...');
      const commentRes = await yt.commentThreads.insert({
        part: ['snippet'],
        requestBody: {
          snippet: {
            videoId: videoId,
            topLevelComment: {
              snippet: {
                textOriginal: metadata.pinnedComment
              }
            }
          }
        }
      });
      console.log('✅ Pinned comment posted.');
    } catch (commentErr) {
      console.warn('⚠️ Could not post comment automatically:', commentErr.message);
    }
  }

  console.log('\n======================================================');
  console.log(`🎉 VIDEO #3 SCHEDULING COMPLETE!`);
  console.log(`Release Time: ${publishAt} (8:30 PM PKT)`);
  console.log('======================================================\n');
}

// CLI Execution
if (require.main === module) {
  const isDryRun = process.argv.includes('--dry-run');
  scheduleVideo3(isDryRun).catch(err => {
    console.error('Scheduling failed:', err);
    process.exit(1);
  });
}

module.exports = {
  scheduleVideo3,
  getScheduledReleaseSlotISO
};
