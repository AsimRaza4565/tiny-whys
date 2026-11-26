const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
const fs = require('fs');
const path = require('path');

const voicesToTest = [
  'en-US-AndrewMultilingualNeural',
  'en-US-ChristopherNeural',
  'en-US-BrianMultilingualNeural',
  'en-US-AvaMultilingualNeural'
];

// Exact script from prompt:
const sentences = [
  "Cutting an onion makes you cry because the onion is fighting back.",
  "Sounds silly, but it's true.",
  "Inside an onion are tiny cells, and inside those cells are chemicals that are normally kept apart.",
  "When you slice through it, the cells break open and those chemicals mix.",
  "That mixing makes a gas that drifts up toward your eyes.",
  "Your eyes feel it and send a message to your brain: something's stinging!",
  "So your brain tells your eyes to make tears, to wash the gas away.",
  "You're not sad. Your eyes are just doing their job.",
  "Want to cry less? A sharp knife crushes fewer cells.",
  "A chilled onion can help too, and so can some fresh air nearby.",
  "It's not you. It's the onion's defense plan.",
  "So next time you're crying over an onion… remember:"
];

async function generateVoice(voiceName) {
  const dir = path.join(__dirname, 'voice_test_' + voiceName);
  fs.mkdirSync(dir, { recursive: true });
  
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voiceName, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3, {
    wordBoundaryEnabled: true,
    sentenceBoundaryEnabled: true
  });
  
  // Format SSML with natural conversational pacing, relaxed pauses
  const fullText = sentences.join(" ");
  
  const res = await tts.toFile(dir, fullText);
  console.log(`Generated for ${voiceName}:`, res);
}

async function run() {
  for (const v of voicesToTest) {
    try {
      await generateVoice(v);
    } catch (e) {
      console.error(`Error for ${v}:`, e.message);
    }
  }
}

run();
