import asyncio
import json
import os
import edge_tts

VOICE = "en-US-AndrewMultilingualNeural"

# Scenes defined in user request:
SCENES = [
    {
        "id": 1,
        "name": "Sam and Ollie at cutting board",
        "script": "Cutting an onion makes you cry because the onion is fighting back. Sounds silly, but it's true.",
        "target_time": "0:00-0:06"
    },
    {
        "id": 2,
        "name": "Cutaway of onion cells with blue and orange dots",
        "script": "Inside an onion are tiny cells, and inside those cells are chemicals that are normally kept apart.",
        "target_time": "0:06-0:15"
    },
    {
        "id": 3,
        "name": "Knife slices onion, cells pop open, dots mix with spark",
        "script": "When you slice through it, the cells break open and those chemicals mix.",
        "target_time": "0:15-0:22"
    },
    {
        "id": 4,
        "name": "Soft green wisps of gas rise toward Sam's face",
        "script": "That mixing makes a gas that drifts up toward your eyes.",
        "target_time": "0:22-0:30"
    },
    {
        "id": 5,
        "name": "Sam's eye close-up, alert arrow to brain with exclamation mark",
        "script": "Your eyes feel it and send a message to your brain: something's stinging!",
        "target_time": "0:30-0:38"
    },
    {
        "id": 6,
        "name": "Tears wash gas away, Sam wipes eyes and smiles",
        "script": "So your brain tells your eyes to make tears, to wash the gas away. You're not sad. Your eyes are just doing their job.",
        "target_time": "0:38-0:44"
    },
    {
        "id": 7,
        "name": "Three tips: sharp knife, fridge onion, fan",
        "script": "Want to cry less? A sharp knife crushes fewer cells. A chilled onion can help too, and so can some fresh air nearby.",
        "target_time": "0:44-0:54"
    },
    {
        "id": 8,
        "name": "Ollie smirks and waves, seamless loop",
        "script": "It's not you. It's the onion's defense plan. So next time you're crying over an onion… remember:",
        "target_time": "0:54-1:00"
    }
]

async def test_full_script():
    full_text = " ".join([s["script"] for s in SCENES])
    print(f"Full text length: {len(full_text)} chars, {len(full_text.split())} words")
    
    # Let's test with slightly relaxed rate (-4%) for warm friendly storytelling
    communicate = edge_tts.Communicate(full_text, VOICE, rate="-4%", boundary="WordBoundary")
    words = []
    audio_path = "full_narration.mp3"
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
    
    print(f"Generated full narration! Total words: {len(words)}")
    if words:
        print(f"Start: {words[0]['start']:.2f}s, End: {words[-1]['end']:.2f}s")
    
    with open("words_timing.json", "w") as f:
        json.dump(words, f, indent=2)

if __name__ == "__main__":
    asyncio.run(test_full_script())
