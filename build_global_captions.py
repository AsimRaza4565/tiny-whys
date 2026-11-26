import json

SCENE_STARTS = {
    1: 0.0,
    2: 6.0,
    3: 13.5,
    4: 20.0,
    5: 26.5,
    6: 33.0,
    7: 41.5,
    8: 51.5
}

with open("all_scenes_captions.json", "r", encoding="utf-8") as f:
    scenes_data = json.load(f)

global_cards = []

for scene_id_str, cards in scenes_data.items():
    sc_id = int(scene_id_str)
    sc_offset = SCENE_STARTS[sc_id]
    
    for card in cards:
        card_start = card["start"] + sc_offset
        card_end = card["end"] + sc_offset
        
        global_words = []
        for w in card["words"]:
            global_words.append({
                "text": w["text"],
                "start": w["start"] + sc_offset,
                "end": w["end"] + sc_offset,
                "duration": w["duration"]
            })
            
        global_cards.append({
            "scene_id": sc_id,
            "lines": card["lines"],
            "words": global_words,
            "start": card_start,
            "end": card_end
        })

print(f"Total global caption cards: {len(global_cards)}")
for i, c in enumerate(global_cards):
    print(f"[{c['start']:5.2f}s - {c['end']:5.2f}s] Scene {c['scene_id']}: {' / '.join(c['lines'])}")

with open("global_captions.json", "w", encoding="utf-8") as f:
    json.dump(global_cards, f, indent=2)
