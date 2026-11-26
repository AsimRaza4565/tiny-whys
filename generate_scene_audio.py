import asyncio
import json
import os
import subprocess
import edge_tts

# We test our voices:
# en-US-AndrewMultilingualNeural is warm, friendly, natural
VOICE = "en-US-AndrewMultilingualNeural"

SCENES = [
    {
        "scene_id": 1,
        "name": "Sam and Ollie",
        "text": "Cutting an onion makes you cry because the onion is fighting back. Sounds silly, but it's true.",
        "target_sec": 6.0
    },
    {
        "scene_id": 2,
        "name": "Cell cutaway",
        "text": "Inside an onion are tiny cells, and inside those cells are chemicals that are normally kept apart.",
        "target_sec": 9.0
    },
    {
        "scene_id": 3,
        "name": "Knife slices cells",
        "text": "When you slice through it, the cells break open and those chemicals mix.",
        "target_sec": 7.0
    },
    {
        "scene_id": 4,
        "name": "Gas drifts to eyes",
        "text": "That mixing makes a gas that drifts up toward your eyes.",
        "target_sec": 8.0
    },
    {
        "scene_id": 5,
        "name": "Eye alert to brain",
        "text": "Your eyes feel it and send a message to your brain: something's stinging!",
        "target_sec": 8.0
    },
    {
        "scene_id": 6,
        "name": "Tears wash gas away",
        "text": "So your brain tells your eyes to make tears, to wash the gas away. You're not sad. Your eyes are just doing their job.",
        "target_sec": 6.0
    },
    {
        "scene_id": 7,
        "name": "Three tips",
        "text": "Want to cry less? A sharp knife crushes fewer cells. A chilled onion can help too, and so can some fresh air nearby.",
        "target_sec": 10.0
    },
    {
        "scene_id": 8,
        "name": "Ollie smirks loop",
        "text": "It's not you. It's the onion's defense plan. So next time you're crying over an onion… remember:",
        "target_sec": 4.0
    }
]

async def generate_scene(scene, voice=VOICE):
    scene_id = scene["scene_id"]
    text = scene["text"]
    out_dir = "audio_scenes"
    os.makedirs(out_dir, exist_ok=True)
    audio_path = os.path.join(out_dir, f"scene_{scene_id}.mp3")
    
    print(f"Generating Scene {scene_id}...")
    communicate = edge_tts.Communicate(text, voice, boundary="WordBoundary")
    words = []
    
    with open(audio_path, "wb") as f:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                words.append({
                    "text": chunk["text"],
                    "start": chunk["offset"] / 1e7,
                    "duration": chunk["duration"] / 1e7,
                    "end": (chunk["offset"] + chunk["duration"]) / 1e7
                })
                
    json_path = os.path.join(out_dir, f"scene_{scene_id}_words.json")
    with open(json_path, "w", encoding="utf-8") as jf:
        json.dump(words, jf, indent=2)
        
    print(f"Scene {scene_id} generated. Words: {len(words)}, file: {audio_path}")
    return audio_path, words

async def main():
    for scene in SCENES:
        for attempt in range(3):
            try:
                await generate_scene(scene)
                break
            except Exception as e:
                print(f"Attempt {attempt+1} failed for scene {scene['scene_id']}: {e}")
                await asyncio.sleep(1)

if __name__ == "__main__":
    asyncio.run(main())
