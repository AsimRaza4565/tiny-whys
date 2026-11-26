import json
import os

def chunk_words(words, max_words=5, max_chars_per_line=22):
    """
    Chunks word list into caption cards satisfying:
    - at most 5-6 words per card
    - at most 2 lines
    - at most 22 chars per line
    """
    chunks = []
    current_chunk = []
    
    for w in words:
        current_chunk.append(w)
        # Check if adding this word violates word count
        if len(current_chunk) >= max_words:
            chunks.append(current_chunk)
            current_chunk = []
            
    if current_chunk:
        chunks.append(current_chunk)
        
    formatted_cards = []
    for chunk in chunks:
        # Format into 1 or 2 lines
        # Try to balance lines
        card_words = [w["text"] for w in chunk]
        total_chars = sum(len(w) for w in card_words) + len(card_words) - 1
        
        lines = []
        if total_chars <= max_chars_per_line:
            lines = [" ".join(card_words)]
        else:
            # Split into 2 lines
            mid = len(card_words) // 2
            # Try split at mid
            best_split = mid
            best_diff = 999
            for s in range(1, len(card_words)):
                l1 = " ".join(card_words[:s])
                l2 = " ".join(card_words[s:])
                if len(l1) <= max_chars_per_line and len(l2) <= max_chars_per_line:
                    diff = abs(len(l1) - len(l2))
                    if diff < best_diff:
                        best_diff = diff
                        best_split = s
            l1 = " ".join(card_words[:best_split])
            l2 = " ".join(card_words[best_split:])
            lines = [l1, l2]
            
        start_time = chunk[0]["start"]
        end_time = chunk[-1]["end"]
        
        formatted_cards.append({
            "words": chunk,
            "lines": lines,
            "start": start_time,
            "end": end_time
        })
        
    return formatted_cards

def main():
    all_scenes_captions = {}
    total_violations = 0
    for scene_id in range(1, 9):
        json_path = f"audio_scenes/scene_{scene_id}_words.json"
        with open(json_path, "r", encoding="utf-8") as f:
            words = json.load(f)
            
        cards = chunk_words(words)
        all_scenes_captions[scene_id] = cards
        print(f"\n--- Scene {scene_id} ({len(cards)} caption cards) ---")
        for idx, card in enumerate(cards):
            w_count = len(card["words"])
            line_strs = " / ".join(card["lines"])
            max_l_len = max(len(l) for l in card["lines"])
            status = "OK"
            if w_count > 6 or len(card["lines"]) > 2 or max_l_len > 22:
                status = "VIOLATION"
                total_violations += 1
            print(f"Card {idx+1} [{card['start']:.2f}s - {card['end']:.2f}s] ({w_count}w, max {max_l_len}ch): \"{line_strs}\" [{status}]")
            
    print(f"\nTotal violations: {total_violations}")
    with open("all_scenes_captions.json", "w", encoding="utf-8") as f:
        json.dump(all_scenes_captions, f, indent=2)

if __name__ == "__main__":
    main()
