const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
const fs = require('fs');

async function test() {
  const tts = new MsEdgeTTS();
  await tts.setMetadata("en-US-AndrewMultilingualNeural", OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  
  const text = "Cutting an onion makes you cry because the onion is fighting back. Sounds silly, but it's true.";
  
  const readable = tts.toStream(text);
  const writeStream = fs.createWriteStream("test_voice.mp3");
  readable.pipe(writeStream);
  
  writeStream.on('finish', () => {
    console.log("Audio file written successfully!");
  });
}

test().catch(console.error);
