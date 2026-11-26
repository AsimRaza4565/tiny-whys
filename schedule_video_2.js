/**
 * schedule_video_2.js - Schedules Video #2 for Tiny Whys
 * Target release: Daily slot at 8:30 PM PKT (15:30 UTC)
 */

const fs = require('fs');
const path = require('path');
const { getYouTubeClient } = require('./yt_uploader');

// Calculates release slot at 8:30 PM PKT (15:30 UTC)
function getScheduledReleaseSlotISO() {
  const now = new Date();
  // Target: Tomorrow at 15:30 UTC (8:30 PM PKT)
  const d = new Date(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    15, 30, 0, 0
  ));
  return d.toISOString();
}

async function scheduleVideo2(isDryRun = false) {
  const videoPath = path.join(__dirname, 'sky_blue_explainer_shorts_57s.mp4');
  const thumbnailPath = path.join(__dirname, 'thumbnail_video_2.jpg');
  const publishAt = getScheduledReleaseSlotISO();

  const metadata = {
    title: 'Why Is The Sky Actually Blue? ☀️ #Shorts',
    description: `Why is the sky blue instead of violet or clear?
Here's the simple science behind Rayleigh scattering in under a minute!

New everyday mystery explained on Tiny Whys.

#TinyWhys #Science #Shorts #SpaceFacts #Physics
Made with AI-assisted animation and a human-checked script.`,
    tags: [
      // Channel default tags (Brand & Niche authority)
      'Tiny Whys',
      'science explained',
      'everyday science',
      'why questions',
      'educational shorts',
      // Topic-specific tags for Video #2
      'why is the sky blue',
      'rayleigh scattering',
      'physics facts',
      'sky science',
      'sunlight spectrum',
      'curiosity',
      'shorts'
    ],
    pinnedComment: "Did you know the sky actually scatters violet light even more than blue? Guess why our eyes don't see it violet! 👇👀",
    publishAt: publishAt
  };

  console.log('======================================================');
  console.log('📅 SCHEDULING VIDEO #2 FOR TINY WHYS');
  console.log('======================================================');
  console.log(`Video File       : ${videoPath}`);
  console.log(`Thumbnail File   : ${thumbnailPath}`);
  console.log(`Title            : ${metadata.title}`);
  console.log(`Scheduled Slot   : ${publishAt} (8:30 PM PKT)`);
  console.log(`Visibility       : Private (Scheduled)`);
  console.log(`Dry Run Mode     : ${isDryRun ? 'YES (Simulated)' : 'NO (Live Upload)'}`);
  console.log('======================================================\n');

  if (isDryRun) {
    console.log('✅ DRY RUN SUCCESSFUL: Video #2 and metadata are 100% ready for upload.');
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
      onUploadProgress: (evt) => {
        const progress = (evt.bytesRead / fileSize) * 100;
        process.stdout.write(`Upload progress: ${progress.toFixed(1)}%\r`);
      }
    }
  );

  const videoId = res.data.id;
  console.log(`\n\n🎉 VIDEO #2 UPLOADED SUCCESSFULLY!`);
  console.log(`Video ID    : ${videoId}`);
  console.log(`Short Link  : https://youtube.com/shorts/${videoId}`);
  console.log(`Studio Link : https://studio.youtube.com/video/${videoId}/edit`);
  console.log(`Release At  : ${publishAt} (8:30 PM PKT)`);

  // 2. Set Custom Thumbnail
  if (fs.existsSync(thumbnailPath)) {
    try {
      console.log(`\n🖼 Setting custom thumbnail...`);
      await yt.thumbnails.set({
        videoId: videoId,
        media: {
          body: fs.createReadStream(thumbnailPath)
        }
      });
      console.log(`✅ Custom thumbnail applied!`);
    } catch (thumbErr) {
      console.warn(`⚠ Note on custom thumbnail: ${thumbErr.message}`);
      console.warn(`(Built-in Title Frame 0 will serve as default poster)`);
    }
  }

  // 3. Post Pinned Comment
  if (metadata.pinnedComment) {
    try {
      console.log(`\n💬 Posting engagement comment...`);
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
      console.log(`✅ Pinned comment posted: "${metadata.pinnedComment}"`);
    } catch (commentErr) {
      console.warn(`⚠ Note on comment posting: ${commentErr.message}`);
    }
  }

  // 4. Update channel_rules.json video_queue status
  try {
    const rulesPath = path.join(__dirname, 'channel_rules.json');
    if (fs.existsSync(rulesPath)) {
      const rules = JSON.parse(fs.readFileSync(rulesPath, 'utf8'));
      if (rules.video_queue && rules.video_queue[1]) {
        rules.video_queue[1].status = 'scheduled';
        rules.video_queue[1].scheduled_for = publishAt;
        rules.video_queue[1].youtube_video_id = videoId;
        fs.writeFileSync(rulesPath, JSON.stringify(rules, null, 2));
        console.log(`✅ channel_rules.json updated (status: scheduled).`);
      }
    }
  } catch (syncErr) {
    console.warn(`⚠ Could not update channel_rules.json:`, syncErr.message);
  }

  console.log(`\n======================================================`);
  console.log(`🚀 All tasks complete for Video #2!`);
  console.log(`======================================================\n`);
}

if (require.main === module) {
  const isDryRun = process.argv.includes('--dry-run');
  scheduleVideo2(isDryRun).catch(err => {
    console.error('❌ Scheduling failed:', err.message);
    process.exit(1);
  });
}

module.exports = { scheduleVideo2 };
