import json

for i in range(1, 9):
    with open(f"audio_scenes/scene_{i}_words.json", "r", encoding="utf-8") as f:
        words = json.load(f)
    print(f"Scene {i}: {len(words)} words, starts at {words[0]['start']:.2f}s, ends at {words[-1]['end']:.2f}s")
    print("   First words:", " ".join([w["text"] for w in words[:4]]))
    print("   Last words:", " ".join([w["text"] for w in words[-4:]]))
