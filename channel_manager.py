"""
channel_manager.py - Tiny Whys YouTube Automation & Channel Management Tool
Handles metadata generation, posting guidelines, style sheet injection,
caption validation, and upload checklists for the 'Tiny Whys' channel.
"""

import json
import os
import sys
import argparse
from typing import Dict, Any, List, Optional

CONFIG_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "channel_rules.json")

def load_config() -> Dict[str, Any]:
    """Load channel configuration from channel_rules.json."""
    if not os.path.exists(CONFIG_FILE):
        raise FileNotFoundError(f"Configuration file not found: {CONFIG_FILE}")
    with open(CONFIG_FILE, "r", encoding="utf-8") as f:
        return json.load(f)

def get_channel_info() -> Dict[str, Any]:
    """Return core channel details."""
    config = load_config()
    return config.get("channel", {})

def get_style_sheet() -> str:
    """Return the exact style sheet prompt injection string."""
    config = load_config()
    return config.get("visual_style_sheet", {}).get("prompt_injection_snippet", "")

def get_character_sheet_prompt() -> str:
    """Return character reference sheet generation prompt."""
    config = load_config()
    return config.get("branding_assets", {}).get("character_reference_sheet", {}).get("prompt", "")

def get_avatar_prompt() -> str:
    """Return profile picture prompt."""
    config = load_config()
    return config.get("branding_assets", {}).get("profile_picture", {}).get("prompt", "")

def get_banner_prompt() -> str:
    """Return banner prompt."""
    config = load_config()
    return config.get("branding_assets", {}).get("banner", {}).get("prompt", "")

def list_videos() -> List[Dict[str, Any]]:
    """Return list of all videos in the queue."""
    config = load_config()
    return config.get("video_queue", [])

def get_video(identifier: Any) -> Optional[Dict[str, Any]]:
    """Retrieve video by numeric ID or by search keyword matching topic/slug."""
    videos = list_videos()
    try:
        vid_id = int(identifier)
        for v in videos:
            if v.get("id") == vid_id:
                return v
    except ValueError:
        pass

    query = str(identifier).lower().strip()
    for v in videos:
        if query in v.get("slug", "").lower() or query in v.get("topic", "").lower():
            return v
    return None

def validate_caption_text(lines: List[str]) -> Dict[str, Any]:
    """
    Validate caption constraints according to channel style rules:
    - Max 2 lines per display
    - Max 22 characters per line
    """
    errors = []
    if len(lines) > 2:
        errors.append(f"Exceeds max 2 lines: received {len(lines)} lines")

    for i, line in enumerate(lines, 1):
        char_count = len(line)
        if char_count > 22:
            errors.append(f"Line {i} exceeds 22 chars ({char_count} chars): '{line}'")

    return {
        "valid": len(errors) == 0,
        "errors": errors,
        "line_count": len(lines),
        "lines": lines
    }

def generate_posting_package(identifier: Any) -> Dict[str, Any]:
    """
    Assemble the complete YouTube Studio upload package for a video:
    - Title & Alternatives
    - Complete Description with hashtags & AI disclosure
    - Pinned Comment
    - Recommended Tags (comma-separated string + list)
    - Schedule Timing (PKT, EST, GMT)
    - Category & Audience settings
    - Mascot roles and science premise
    """
    config = load_config()
    video = get_video(identifier)
    if not video:
        raise ValueError(f"Video '{identifier}' not found in video queue.")

    upload_defaults = config.get("upload_defaults", {})
    posting_schedule = config.get("posting_schedule", {})

    return {
        "video_id": video.get("id"),
        "topic": video.get("topic"),
        "status": video.get("status"),
        "primary_title": video.get("title"),
        "alternative_titles": video.get("title_alternatives", []),
        "description": video.get("description"),
        "pinned_comment": video.get("pinned_comment"),
        "tags_list": video.get("tags", []),
        "tags_csv": ", ".join(video.get("tags", [])),
        "category": upload_defaults.get("category", "Education (27)"),
        "audience": upload_defaults.get("audience_setting", "Not made for kids"),
        "playlist": upload_defaults.get("playlist_title", "Everyday Science in 60 Seconds"),
        "ai_disclosure": upload_defaults.get("ai_disclosure", ""),
        "optimal_publish_time": {
            "pkt": posting_schedule.get("optimal_time_pkt", "9:00 PM PKT"),
            "us_eastern": posting_schedule.get("optimal_time_counterparts", {}).get("us_eastern", "11:00 AM EST"),
            "uk_london": posting_schedule.get("optimal_time_counterparts", {}).get("uk_london", "4:00 PM GMT")
        },
        "try_this_tip": video.get("try_this_tip"),
        "science_concept": video.get("science_concept"),
        "mascot_roles": video.get("mascot_roles")
    }

def print_posting_guide(identifier: Any) -> None:
    """Print an exhaustive, copy-paste ready posting guide to the terminal."""
    pkg = generate_posting_package(identifier)
    separator = "=" * 70

    print(separator)
    print(f"🎬 YOUTUBE SHORTS POSTING GUIDE: Video #{pkg['video_id']} - {pkg['topic']}")
    print(separator)
    print(f"Status: {pkg['status'].upper()}\n")

    print("📌 1. PRIMARY TITLE (Copy & Paste):")
    print(f"   {pkg['primary_title']}\n")
    if pkg['alternative_titles']:
        print("   Alternative Titles:")
        for alt in pkg['alternative_titles']:
            print(f"   - {alt}")
        print()

    print("📝 2. DESCRIPTION (Copy & Paste):")
    print("-" * 50)
    print(pkg['description'])
    print("-" * 50 + "\n")

    print("💬 3. PINNED COMMENT (Post & Pin Immediately After Upload):")
    print(f"   {pkg['pinned_comment']}\n")

    print("🏷️  4. TAGS (Paste into Studio Tags box):")
    print(f"   {pkg['tags_csv']}\n")

    print("⚙️  5. STUDIO SETTINGS:")
    print(f"   • Category:          {pkg['category']}")
    print(f"   • Audience:          {pkg['audience']}")
    print(f"   • Playlist:          {pkg['playlist']}")
    print(f"   • Comments:          Hold potentially inappropriate comments for review")
    print(f"   • AI Disclosure:     {pkg['ai_disclosure']}")
    print()

    print("⏰ 6. SCHEDULE TIMING:")
    print(f"   • Pakistan (PKT):    {pkg['optimal_publish_time']['pkt']}")
    print(f"   • US Eastern (EST):  {pkg['optimal_publish_time']['us_eastern']}")
    print(f"   • UK London (GMT):   {pkg['optimal_publish_time']['uk_london']}")
    print("   * Use YouTube Studio 'Schedule' option to publish automatically.\n")

    print("💡 7. VIDEO DETAILS & PRODUCTION CONTEXT:")
    print(f"   • Science:           {pkg['science_concept']}")
    print(f"   • Actionable Tip:    {pkg['try_this_tip']}")
    print(f"   • Mascot Dynamic:    {pkg['mascot_roles']}")
    print()

    print("🚀 8. POST-UPLOAD ACTION CHECKLIST:")
    print("   [ ] Check first 60 minutes: actively reply to every comment.")
    print("   [ ] Pin the comment asking viewers to share their experience.")
    print("   [ ] 24-48 hours later: Check Analytics -> Engagement -> Viewed vs Swiped away (aim >70%).")
    print("   [ ] Check Average Percentage Viewed (aim >85%).")
    print(separator)

def print_quality_checklist() -> None:
    """Print the pre-flight quality checklist."""
    config = load_config()
    checklist = config.get("quality_checklist", [])
    print("\n✅ PRE-FLIGHT VIDEO QUALITY CHECKLIST:")
    print("=" * 60)
    for item in checklist:
        print(f"  {item}")
    print("=" * 60 + "\n")

def main():
    parser = argparse.ArgumentParser(description="Tiny Whys YouTube Automation & Management CLI")
    subparsers = parser.add_subparsers(dest="command", help="Available commands")

    # list
    subparsers.add_parser("list", help="List all videos in roadmap")

    # video
    video_p = subparsers.add_parser("video", help="Show full posting guide for a specific video")
    video_p.add_argument("id", help="Video ID (e.g. 1, 2) or topic slug/name")

    # style
    subparsers.add_parser("style", help="Print visual style sheet injection prompt")

    # prompts
    subparsers.add_parser("prompts", help="Print branding prompts (profile pic, banner, character sheet)")

    # checklist
    subparsers.add_parser("checklist", help="Print 9-point pre-flight quality checklist")

    # validate
    val_p = subparsers.add_parser("validate-caption", help="Validate caption text against channel constraints")
    val_p.add_argument("text", nargs="+", help="Caption lines (provide lines separated by quotes or spaces)")

    args = parser.parse_args()

    if args.command == "list":
        videos = list_videos()
        print("\n📋 TINY WHYS VIDEO QUEUE & ROADMAP:")
        print(f"{'ID':<4} | {'STATUS':<15} | {'TOPIC':<35} | {'PRIMARY TITLE'}")
        print("-" * 90)
        for v in videos:
            print(f"{v['id']:<4} | {v['status']:<15} | {v['topic']:<35} | {v['title']}")
        print()
    elif args.command == "video":
        try:
            print_posting_guide(args.id)
        except ValueError as e:
            print(f"Error: {e}", file=sys.stderr)
            sys.exit(1)
    elif args.command == "style":
        print("\n🎨 VISUAL STYLE SHEET (PASTE INTO VIDEO GENERATION PROMPTS):")
        print("=" * 70)
        print(get_style_sheet())
        print("=" * 70 + "\n")
    elif args.command == "prompts":
        print("\n🖼️ BRANDING ASSET PROMPTS:")
        print("=" * 70)
        print("1. CHARACTER REFERENCE SHEET PROMPT:")
        print(get_character_sheet_prompt())
        print("\n2. PROFILE PICTURE PROMPT (1024x1024 -> 800x800 circle):")
        print(get_avatar_prompt())
        print("\n3. CHANNEL BANNER PROMPT (2048x1152, safe area 1235x338):")
        print(get_banner_prompt())
        print("=" * 70 + "\n")
    elif args.command == "checklist":
        print_quality_checklist()
    elif args.command == "validate-caption":
        result = validate_caption_text(args.text)
        if result["valid"]:
            print(f"✅ Caption is valid! ({len(args.text)} lines, max chars <= 22)")
            for i, line in enumerate(args.text, 1):
                print(f"   Line {i}: '{line}' ({len(line)} chars)")
        else:
            print(f"❌ Caption failed validation:")
            for err in result["errors"]:
                print(f"   - {err}")
    else:
        parser.print_help()

if __name__ == "__main__":
    main()
