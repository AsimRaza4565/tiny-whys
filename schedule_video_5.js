/**
 * schedule_video_5.js - Schedules Video #5 for Tiny Whys
 * Topic: "Why Do You Get Goosebumps?"
 * Target release: 27 Nov 2026 at 8:30 PM PKT (2026-11-27T15:30:00.000Z)
 * Uses yt_uploader.js uploadScheduledShort (60s processing wait + Everstoke thumbnail uploader + Rule 24/30/31).
 */

const fs = require('fs');
const path = require('path');
const { uploadScheduledShort, stackTags, cleanVideoTitle, cleanVideoDescription } = require('./yt_uploader');

function getScheduledReleaseSlotISO(targetDate = '2026-11-27') {
  const dateArg = process.argv.find((a) => a.startsWith('--date='));
  const dateStr = dateArg ? dateArg.split('=')[1] : targetDate;
  return `${dateStr}T15:30:00.000Z`;
}

async function scheduleVideo5(isDryRun = false) {
  const videoPath = path.join(__dirname, 'goosebumps_explainer_shorts_58s.mp4');
  const thumbnailPath = path.join(__dirname, 'thumbnail_video_5.jpg');
  const publishAt = getScheduledReleaseSlotISO('2026-11-27');

  const metadata = {
    title: cleanVideoTitle('Why Do You Get Goosebumps?'),
    description: cleanVideoDescription(`Your body still thinks you're a wolf!
Why does your skin break into tiny goosebumps when you're cold, scared, or listening to great music? Here's the simple evolution answer in under a minute.

New everyday mystery explained on Tiny Whys.

#TinyWhys #Science #Shorts #HumanBody #Biology`),
    tags: [
      'why do we get goosebumps',
      'goosebumps science',
      'piloerection',
      'arrector pili',
      'human body facts',
      'evolution science',
      'biology shorts',
      'shorts'
    ],
    pinnedComment: "Do you get goosebumps more from the cold or from epic music chills? Let me know below! 👇🎶",
    publishAt
  };

  const finalTags = stackTags(metadata.tags);

  console.log('======================================================');
  console.log('📅 SCHEDULING VIDEO #5 FOR TINY WHYS');
  console.log('======================================================');
  console.log(`Video File       : ${videoPath}`);
  console.log(`Thumbnail File   : ${thumbnailPath}`);
  console.log(`Title            : ${metadata.title}`);
  console.log(`Tag Char Length  : ${finalTags.join(',').length}/500`);
  console.log(`Scheduled Slot   : ${publishAt} (8:30 PM PKT on 27 Nov)`);
  console.log(`Visibility       : Private (Scheduled)`);
  console.log(`Dry Run Mode     : ${isDryRun ? 'YES (Simulated)' : 'NO (Live Upload)'}`);
  console.log('======================================================\n');

  if (!fs.existsSync(videoPath)) {
    throw new Error(`Video file not found: ${videoPath}`);
  }
  if (!fs.existsSync(thumbnailPath)) {
    throw new Error(`Thumbnail file not found: ${thumbnailPath}`);
  }

  if (isDryRun) {
    console.log('✅ DRY RUN SUCCESSFUL: Video #5 and metadata are 100% ready for 27 Nov.');
    return;
  }

  const res = await uploadScheduledShort({
    videoPath,
    thumbnailPath,
    title: metadata.title,
    description: metadata.description,
    tags: finalTags,
    pinnedComment: metadata.pinnedComment,
    publishAt
  });

  // Mark Video #5 scheduled in channel_rules.json so daily_autopilot skips it safely
  const rulesPath = path.join(__dirname, 'channel_rules.json');
  try {
    const rules = JSON.parse(fs.readFileSync(rulesPath, 'utf8'));
    const idx = rules.video_queue.findIndex((v) => v.id === 5);
    if (idx >= 0) {
      rules.video_queue[idx].status = 'scheduled';
      rules.video_queue[idx].video_id = res.videoId;
      rules.video_queue[idx].scheduled_slot = `${publishAt} (8:30 PM PKT on 27 Nov)`;
      fs.writeFileSync(rulesPath, JSON.stringify(rules, null, 2) + '\n', 'utf8');
    }
  } catch (e) {
    console.warn('Could not update channel_rules.json:', e.message);
  }

  console.log('\n======================================================');
  console.log(`🎉 VIDEO #5 SCHEDULING COMPLETE!`);
  console.log(`Short URL    : ${res.shortUrl}`);
  console.log(`Release Time : ${publishAt} (8:30 PM PKT on 27 Nov)`);
  console.log(`Thumbnail OK : ${res.thumbResult?.ok ? 'YES (' + res.thumbResult.method + ')' : 'NO (' + (res.thumbResult?.reason || 'unknown') + ')'}`);
  console.log('======================================================\n');
}

if (require.main === module) {
  const isDryRun = process.argv.includes('--dry-run');
  scheduleVideo5(isDryRun).catch((err) => {
    console.error('Scheduling failed:', err.message);
    process.exit(1);
  });
}

module.exports = {
  scheduleVideo5,
  getScheduledReleaseSlotISO
};
