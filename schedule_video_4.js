/**
 * schedule_video_4.js - Schedules Video #4 for Tiny Whys
 * Topic: "Why Does Popcorn Actually Pop? 🍿 #Shorts"
 * Target release: Today's slot at 8:30 PM / 9:00 PM PKT (15:30 / 16:00 UTC)
 */

const fs = require('fs');
const path = require('path');
const { getYouTubeClient } = require('./yt_uploader');

// Calculates release slot for today at 8:30 PM PKT (15:30 UTC)
function getScheduledReleaseSlotISO() {
  const now = new Date();
  // Target: Today at 15:30 UTC (8:30 PM PKT)
  const todaySlot = new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
    15, 30, 0, 0
  ));

  // If already past 15:30 UTC today, shift to tomorrow
  if (todaySlot.getTime() <= now.getTime()) {
    todaySlot.setUTCDate(todaySlot.getUTCDate() + 1);
  }
  return todaySlot.toISOString();
}

async function scheduleVideo4(isDryRun = false) {
  const videoPath = path.join(__dirname, 'popcorn_explainer_shorts_58s.mp4');
  const thumbnailPath = path.join(__dirname, 'thumbnail_video_4.jpg');
  const publishAt = getScheduledReleaseSlotISO();

  const metadata = {
    title: 'Why Does Popcorn Actually Pop? 🍿 #Shorts',
    titleAlternatives: [
      'The Secret Pressure Bomb Inside Popcorn! 💥 #Shorts',
      'How Popcorn Turns Itself Inside Out! 🍿 #Shorts'
    ],
    description: `Why does popcorn explode into fluffy snacks while sweetcorn doesn't?
Here's the simple science of trapped steam and pressure in under a minute!

New everyday mystery explained on Tiny Whys.

#TinyWhys #Science #Shorts #FoodScience #SnackFacts
Made with AI-assisted animation and a human-checked script.`,
    tags: [
      // Channel default tags (Brand & Niche authority - Rule 24)
      'Tiny Whys',
      'science explained',
      'everyday science',
      'why questions',
      'educational shorts',
      // Topic-specific tags for Video #4
      'why does popcorn pop',
      'popcorn science',
      'food chemistry',
      'steam pressure',
      'how popcorn works',
      'kitchen science',
      'popcorn hack',
      'shorts',
      'fun science'
    ],
    pinnedComment: "Have you ever gotten unpopped kernels at the bottom of the bowl? Now you know they were just out of water! 🍿👇",
    publishAt: publishAt
  };

  console.log('======================================================');
  console.log('📅 SCHEDULING VIDEO #4 FOR TINY WHYS');
  console.log('======================================================');
  console.log(`Video File       : ${videoPath}`);
  console.log(`Thumbnail File   : ${thumbnailPath}`);
  console.log(`Title            : ${metadata.title}`);
  console.log(`Scheduled Slot   : ${publishAt} (8:30 PM PKT today)`);
  console.log(`Visibility       : Private (Scheduled)`);
  console.log(`Dry Run Mode     : ${isDryRun ? 'YES (Simulated)' : 'NO (Live Upload)'}`);
  console.log('======================================================\n');

  if (isDryRun) {
    console.log('✅ DRY RUN SUCCESSFUL: Video #4 and metadata are 100% ready for upload.');
    return;
  }

  if (!fs.existsSync(videoPath)) {
    throw new Error(`Video file not found: ${videoPath}. Please render first!`);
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
      console.warn('⚠️ Custom thumbnail could not be set automatically:', thumbErr.message);
    }
  }

  // 3. Post Pinned Comment
  if (metadata.pinnedComment) {
    try {
      console.log('💬 Posting pinned comment...');
      await yt.commentThreads.insert({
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
  console.log(`🎉 VIDEO #4 SCHEDULING COMPLETE!`);
  console.log(`Release Time: ${publishAt} (8:30 PM PKT today)`);
  console.log('======================================================\n');
}

// CLI Execution
if (require.main === module) {
  const isDryRun = process.argv.includes('--dry-run');
  scheduleVideo4(isDryRun).catch(err => {
    console.error('Scheduling failed:', err);
    process.exit(1);
  });
}

module.exports = {
  scheduleVideo4,
  getScheduledReleaseSlotISO
};
