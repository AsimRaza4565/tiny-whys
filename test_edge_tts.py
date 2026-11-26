import asyncio
import json
import edge_tts

VOICE = "en-US-AndrewMultilingualNeural"
TEXT = "Cutting an onion makes you cry because the onion is fighting back."

async def main():
    communicate = edge_tts.Communicate(TEXT, VOICE, rate="-2%")
    words = []
    with open("test_py_audio.mp3", "wb") as f:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                words.append({
                    "offset": chunk["offset"],
                    "duration": chunk["duration"],
                    "text": chunk["text"]
                })
    print(f"Done! Words count: {len(words)}")
    print("First 3 words:", json.dumps(words[:3], indent=2))

if __name__ == "__main__":
    asyncio.run(main())
