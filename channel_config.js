/**
 * channel_config.js
 * JavaScript configuration module for Tiny Whys video generation engine.
 * Provides shared palettes, safe zones, video queue, and validation helpers.
 */

const fs = require('fs');
const path = require('path');

const CONFIG_PATH = path.join(__dirname, 'channel_rules.json');
const channelRules = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));

// Screen Dimensions
const CANVAS_WIDTH = 1080;
const CANVAS_HEIGHT = 1920;

// Shared Color Palette for 2D Flat Vector Engine
const BRAND_PALETTE = {
  creamBg: channelRules.visual_style_sheet.palette.cream_bg,       // #FFF4DC
  warmYellow: channelRules.visual_style_sheet.palette.warm_yellow, // #FFC93C
  teal: channelRules.visual_style_sheet.palette.teal,             // #2BB3A3
  coral: channelRules.visual_style_sheet.palette.coral,           // #FF6F59
  darkNavy: channelRules.visual_style_sheet.palette.dark_navy_outline, // #1F2A44
  
  // Mascot Specifics
  ollieBody: channelRules.mascots.ollie.color_hex.body,
  ollieShadow: channelRules.mascots.ollie.color_hex.body_shadow,
  ollieSprout: channelRules.mascots.ollie.color_hex.sprout,
  ollieGlove: channelRules.mascots.ollie.color_hex.gloves,
  ollieGloveShade: channelRules.mascots.ollie.color_hex.gloves_shade,

  samSkin: channelRules.mascots.sam.color_hex.skin,
  samSkinShade: channelRules.mascots.sam.color_hex.skin_shade,
  samShirt: channelRules.mascots.sam.color_hex.shirt,
  samApron: channelRules.mascots.sam.color_hex.apron,
  samApronShade: channelRules.mascots.sam.color_hex.apron_shade,
  samCheeks: channelRules.mascots.sam.color_hex.cheeks
};

// Safe Zones (Shorts UI overlay protection)
const SAFE_ZONES = {
  sidePercent: channelRules.visual_style_sheet.safe_zones.sides_margin_percent,   // 8%
  topPercent: channelRules.visual_style_sheet.safe_zones.top_margin_percent,       // 12%
  bottomPercent: channelRules.visual_style_sheet.safe_zones.bottom_margin_percent, // 22%
  
  // Computed pixel coordinates for 1080x1920
  getBounds(width = CANVAS_WIDTH, height = CANVAS_HEIGHT) {
    const marginX = width * (this.sidePercent / 100);
    const marginTop = height * (this.topPercent / 100);
    const marginBottom = height * (this.bottomPercent / 100);
    return {
      left: marginX,
      right: width - marginX,
      top: marginTop,
      bottom: height - marginBottom,
      usableWidth: width - (marginX * 2),
      usableHeight: height - marginTop - marginBottom
    };
  }
};

/**
 * Validate caption lines according to style guide:
 * - Max 2 lines
 * - Max 22 characters per line
 */
function validateCaption(lines) {
  const errors = [];
  if (!Array.isArray(lines)) {
    return { valid: false, errors: ['Input must be an array of string lines'] };
  }
  if (lines.length > 2) {
    errors.push(`Exceeds max 2 lines (received ${lines.length})`);
  }
  lines.forEach((line, idx) => {
    if (line.length > 22) {
      errors.push(`Line ${idx + 1} exceeds 22 chars (${line.length} chars): "${line}"`);
    }
  });
  return {
    valid: errors.length === 0,
    errors,
    lineCount: lines.length,
    lines
  };
}

const BANNED_THROAT_CLEARING = [
  /have you ever/i,
  /did you know/i,
  /the secret starts with/i,
  /normally,? when/i,
  /we all know/i,
  /in this video/i,
  /let's talk about/i,
  /today we are going to/i,
  /welcome back/i,
  /hello everyone/i
];

/**
 * Validate hook structure according to Rules 27, 28, and 29:
 * - Rule 27: Frame 1 must show anomaly/paradox, no walk-ins or generic greetings
 * - Rule 28: First caption card <= 8 words
 * - Rule 29: Zero throat-clearing, paradox-first spoken opening
 */
function validateHookScript(scenes) {
  const errors = [];
  if (!Array.isArray(scenes) || scenes.length === 0) {
    return { valid: false, errors: ['Script must contain scenes array'] };
  }
  const s1 = scenes[0];
  if (!s1 || !s1.text) {
    return { valid: false, errors: ['Scene 1 is missing narration text'] };
  }

  // Rule 29: Spoken audio check for throat-clearing
  for (const pattern of BANNED_THROAT_CLEARING) {
    if (pattern.test(s1.text)) {
      errors.push(`Rule 29 Violation (Throat-Clearing): Scene 1 contains banned preamble phrase "${s1.text.match(pattern)[0]}". Paradox must come first.`);
    }
  }

  // Rule 27: Mascot & Visual Frame 1 Action
  const actionText = s1.mascot_action || '';
  if (/walks in|waves hello|standing still|greets the viewer/i.test(actionText)) {
    errors.push(`Rule 27 Violation (Frame 1 Inaction): Scene 1 visual action contains walk-in/greeting. Anomaly must be active on Frame 1.`);
  }

  // Rule 28: First caption card word count check
  // Take first clause/sentence or first 8-word chunk
  const firstSentence = s1.text.split(/[.!?]/).filter(Boolean)[0] || s1.text;
  const firstCardWords = firstSentence.trim().split(/\s+/);
  if (firstCardWords.length > 8) {
    errors.push(`Rule 28 Warning: Scene 1 opening phrase has ${firstCardWords.length} words (target <= 8 words for 0-2s glance retention): "${firstSentence.trim()}"`);
  }

  return {
    valid: errors.filter(e => !e.includes('Warning')).length === 0,
    warnings: errors.filter(e => e.includes('Warning')),
    errors: errors.filter(e => !e.includes('Warning')),
    firstCardWords: firstCardWords.length,
    firstSentence: firstSentence.trim()
  };
}

/**
 * Fetch video by numeric ID or topic keyword
 */
function getVideo(identifier) {
  const queue = channelRules.video_queue;
  if (typeof identifier === 'number' || !isNaN(Number(identifier))) {
    const id = Number(identifier);
    return queue.find(v => v.id === id) || null;
  }
  const query = String(identifier).toLowerCase().trim();
  return queue.find(v => v.slug.toLowerCase().includes(query) || v.topic.toLowerCase().includes(query)) || null;
}

/**
 * Return style sheet prompt snippet for AI generation
 */
function getStyleSheetPrompt() {
  return channelRules.visual_style_sheet.prompt_injection_snippet;
}

module.exports = {
  channelRules,
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  BRAND_PALETTE,
  SAFE_ZONES,
  validateCaption,
  validateHookScript,
  BANNED_THROAT_CLEARING,
  getVideo,
  getStyleSheetPrompt
};
