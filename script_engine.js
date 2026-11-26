/**
 * script_engine.js - Script & Scene Generation Engine for Tiny Whys
 * Handles standard 8-scene structure, mascot actions, caption safety validation,
 * and saves active script for audio and rendering pipelines.
 */

const fs = require('fs');
const path = require('path');
require('dotenv').config();

const { channelRules, validateCaption, validateHookScript } = require('./channel_config');

// Pre-scripted scenes for roadmap videos ensuring fact-checked quality & character voice
const CURATED_SCRIPTS = {
  2: {
    topic: "Why is the Sky Blue?",
    duration_target: 56.0,
    science_concept: "Rayleigh scattering: Blue light waves are short and small, bouncing off atmospheric gases in every direction.",
    scenes: [
      {
        scene_id: 1,
        name: "Hook: Space vs Sky",
        target_sec: 6.0,
        text: "Outer space is pitch black, but our sky is bright blue. Why isn't it green, violet, or clear?",
        mascot_action: "Ollie floats in dark space holding a question mark; Sam points up at the blue sky."
      },
      {
        scene_id: 2,
        name: "Sunlight is a Rainbow",
        target_sec: 7.0,
        text: "The secret starts with sunlight. It looks pure white, but it's actually packed with every color of the rainbow.",
        mascot_action: "Sam shines a flashlight through a glass prism, splitting white light into a rainbow beam."
      },
      {
        scene_id: 3,
        name: "Light Waves Comparison",
        target_sec: 7.0,
        text: "Each color travels in waves. Red and orange have long, lazy waves, while blue light travels in short, choppy waves.",
        mascot_action: "Ollie lazily surfs a giant slow red wave; then gets bounced rapidly on choppy blue waves."
      },
      {
        scene_id: 4,
        name: "Atmosphere Collision",
        target_sec: 7.0,
        text: "When sunlight hits Earth's atmosphere, it crashes into billions of tiny nitrogen and oxygen gas molecules.",
        mascot_action: "Air molecules float around like tiny billiard balls in the atmosphere."
      },
      {
        scene_id: 5,
        name: "Rayleigh Scattering Pinball",
        target_sec: 8.0,
        text: "Long red waves pass right through without hitting much. But short blue waves collide and scatter in every direction!",
        mascot_action: "Blue photon pinballs bounce madly between molecules, turning the whole sky blue."
      },
      {
        scene_id: 6,
        name: "Why Not Violet?",
        target_sec: 7.0,
        text: "Violet scatters even more! But our human eyes are much more sensitive to blue, and the sun gives off way more blue light.",
        mascot_action: "Ollie points to human eye cones squinting at violet and lighting up bright blue."
      },
      {
        scene_id: 7,
        name: "Try This Sunset Trick",
        target_sec: 8.0,
        text: "Try this tonight: watch a sunset. The sun is farther away, so the blue scatters out before reaching you, leaving glowing reds!",
        mascot_action: "Sam and Ollie sit on a bench watching a gorgeous red and orange sunset horizon."
      },
      {
        scene_id: 8,
        name: "Outro & Loop Hook",
        target_sec: 6.0,
        text: "So the blue sky is just scattered sunlight! Ever wondered why space is completely black? Subscribe to find out next!",
        mascot_action: "Ollie gives a playful thumbs-up with his boxing glove and points to the subscribe button."
      }
    ]
  },
  3: {
    topic: "Why Does Ice Float?",
    duration_target: 54.0,
    science_concept: "Water molecules form an open hexagonal crystal lattice via hydrogen bonding when frozen, creating empty space that makes ice ~9% less dense than liquid water.",
    scenes: [
      {
        scene_id: 1,
        name: "Hook: Solid Water Shouldn't Float",
        target_sec: 6.0,
        text: "Solid water should not float! Everything else sinks. So why does an ice cube bob right to the top?",
        mascot_action: "Frame 1 opens on a water tank where a dense rock plunges to the bottom, while an ice cube bobs to the surface."
      },
      {
        scene_id: 2,
        name: "The Normal Rule of Density",
        target_sec: 6.5,
        text: "Normally, when liquids freeze, molecules slow down and pack tighter. So most solids are heavier and denser.",
        mascot_action: "Diagram showing cooling liquid molecules packing tightly into a dense solid."
      },
      {
        scene_id: 3,
        name: "Liquid Water Molecules in Motion",
        target_sec: 6.5,
        text: "In liquid water, H2O molecules tumble freely past each other, staying packed tightly together.",
        mascot_action: "Close-up of liquid water molecules jiggling and gliding fluidly past one another."
      },
      {
        scene_id: 4,
        name: "Hydrogen Bonds Take Over",
        target_sec: 7.0,
        text: "Water has a superpower: hydrogen bonds! As temperature drops near freezing, these bonds push molecules into fixed angles.",
        mascot_action: "Glowing hydrogen bond lines connect molecules, pushing them into rigid alignments."
      },
      {
        scene_id: 5,
        name: "Hexagonal Crystal Lattice Cage",
        target_sec: 7.5,
        text: "Instead of packing tighter, they lock into an open hexagonal crystal lattice with empty pockets of space!",
        mascot_action: "Six water molecules lock into an open honeycomb hexagon with empty space in the center, expanding by 9%."
      },
      {
        scene_id: 6,
        name: "Density Comparison",
        target_sec: 7.0,
        text: "That open crystal cage makes ice about nine percent less dense than liquid water, pushing it to the top!",
        mascot_action: "Scale comparing heavy liquid water (1.0 g/cm3) with lighter solid ice (0.92 g/cm3)."
      },
      {
        scene_id: 7,
        name: "Life-Saving Blanket & Alcohol Trick",
        target_sec: 7.5,
        text: "This floating ice insulates lakes so fish survive winter! Try this: drop ice in rubbing alcohol, and it sinks!",
        mascot_action: "Cross-section of a frozen lake with happy fish swimming below, plus alcohol beaker where ice sinks."
      },
      {
        scene_id: 8,
        name: "Outro & Loop Hook",
        target_sec: 6.0,
        text: "Ice floats because frozen crystals hold empty space! Ever wonder why popcorn explodes into fluffy snacks? Subscribe to find out next!",
        mascot_action: "Sam in cozy winter hoodie smiling and pointing to subscribe button with next video teaser."
      }
    ]
  },
  4: {
    topic: "Why Does Popcorn Pop?",
    duration_target: 55.0,
    science_concept: "Steam pressure: Trapped water inside hard kernel turns to superheated steam, reaching 135 psi and exploding the hull into inside-out foamy starch.",
    scenes: [
      {
        scene_id: 1,
        name: "Anomaly: Mid-Pop Explosion",
        target_sec: 5.5,
        text: "Every kernel hides a tiny bomb! The bomb is water. And popcorn is the only food that turns itself inside out.",
        mascot_action: "Frame 1 opens on a golden corn kernel exploding into white fluff frozen mid-air with steam erupting, as Sam watches startled."
      },
      {
        scene_id: 2,
        name: "Sweetcorn Contrast",
        target_sec: 6.5,
        text: "Toss sweetcorn in a hot pan, and it burns to a crisp. So what makes popcorn kernels explode?",
        mascot_action: "Sam contrasts sweetcorn turning charred black on a skillet with a shiny unyielding popcorn kernel."
      },
      {
        scene_id: 3,
        name: "Pressure-Cooker Hull",
        target_sec: 6.5,
        text: "A popcorn kernel has a super-tough outer hull made of dense cellulose, acting like a sealed pressure cooker.",
        mascot_action: "Diagram showing kernel cross-section with an ultra-thick outer wall sealing everything inside."
      },
      {
        scene_id: 4,
        name: "Trapped Water Droplet",
        target_sec: 7.0,
        text: "Deep inside sits a tiny droplet of water surrounded by hard starch. As heat climbs, that water turns into pressurized steam.",
        mascot_action: "Microscopic view inside the kernel where a glowing blue water drop turns into high-pressure white steam vapor."
      },
      {
        scene_id: 5,
        name: "135 PSI Pressure Burst",
        target_sec: 7.5,
        text: "At three hundred fifty degrees and one hundred thirty-five PSI, the starch turns to molten jelly until the hull violently bursts!",
        mascot_action: "A circular pressure gauge hits 135 PSI in red! The tough hull fractures and ruptures violently."
      },
      {
        scene_id: 6,
        name: "Inside-Out Starch Foam",
        target_sec: 7.0,
        text: "As steam rushes out, the molten starch instantly expands into foamy bubbles and freezes solid into fluffy white popcorn!",
        mascot_action: "Molten starch erupts outward in mid-air, cooling instantly into the iconic fluffy cloud."
      },
      {
        scene_id: 7,
        name: "Try This Moisture Recharge",
        target_sec: 8.0,
        text: "Try this: got unpopped kernels? Soak them in water for ten minutes and dry them before popping to recharge their steam engine!",
        mascot_action: "Sam drops dried-out kernels into a glass of water, showing moisture absorbing into the hull."
      },
      {
        scene_id: 8,
        name: "Outro & Loop Hook",
        target_sec: 6.0,
        text: "Popcorn pops because trapped steam explodes! Ever wonder why cold air gives you goosebumps? Subscribe to find out next!",
        mascot_action: "Sam enjoys a big bowl of popcorn with the subscribe button cleanly anchored at the bottom."
      }
    ]
  },
  5: {
    topic: "Why Do We Get Goosebumps?",
    duration_target: 55.0,
    science_concept: "Vestigial piloerection: Arrector pili muscles contract from cold or adrenaline, pulling hairs upright to trap heat and puff fur like ancestral animals.",
    scenes: [
      {
        scene_id: 1,
        name: "Anomaly: Wolf Fur Reflex",
        target_sec: 5.5,
        text: "Your body still thinks you're a wolf! When you get cold or scared, your brain tries to raise thick fur you don't even have.",
        mascot_action: "Frame 1 macro close-up of skin where tiny hair follicles snap straight up into bumpy goosebumps, with a faint wolf silhouette."
      },
      {
        scene_id: 2,
        name: "Useless Bumps Today",
        target_sec: 6.5,
        text: "Look at your bare arm. Those tiny bumps do almost nothing to warm you up today. So why do they happen?",
        mascot_action: "Sam shivers in a cold breeze, looking puzzled at the bumpy goosebumps on his bare arms."
      },
      {
        scene_id: 3,
        name: "Arrector Pili Muscles",
        target_sec: 7.0,
        text: "At the root of every single body hair sits a microscopic ribbon of muscle called the arrector pili.",
        mascot_action: "Microscopic cross-section of skin showing the hair follicle and a tiny red muscle ribbon anchored beside it."
      },
      {
        scene_id: 4,
        name: "Adrenaline Trigger",
        target_sec: 7.0,
        text: "When you feel freezing cold or intense fear, adrenaline surges, commanding these tiny muscles to contract all at once.",
        mascot_action: "Electric adrenaline signal zaps down from the brain, pulling the arrector pili muscle taut like a tightrope."
      },
      {
        scene_id: 5,
        name: "Piloerection & Trapped Heat",
        target_sec: 7.5,
        text: "Each muscle pulls its hair upright, puckering the skin into a bump. In furry animals, this trapped a warm layer of insulating air.",
        mascot_action: "Diagram showing furry coat puffing upright to trap hot air pockets versus bare human skin puckering."
      },
      {
        scene_id: 6,
        name: "Scaring Off Predators",
        target_sec: 7.0,
        text: "Fluffing up fur also made our ancestors look twice as big and ferocious to scare off attacking predators!",
        mascot_action: "Furry ancestor animal puffs up huge and growls playfully to intimidate a lurking shadow."
      },
      {
        scene_id: 7,
        name: "Try This Music Chills Tip",
        target_sec: 8.0,
        text: "Try this tonight: listen to your favorite emotional song in a dark room. Peak dopamine will trigger instant musical goosebumps!",
        mascot_action: "Sam wears headphones with glowing music notes, smiling as musical chills sweep across."
      },
      {
        scene_id: 8,
        name: "Outro & Loop Hook",
        target_sec: 6.0,
        text: "Goosebumps are an ancient fur reflex! Ever wonder how simple soap destroys deadly germs? Subscribe to find out next!",
        mascot_action: "Sam smiling in cozy hoodie with the subscribe button cleanly anchored at the bottom."
      }
    ]
  },
  6: {
    topic: "Why Does Soap Kill Germs?",
    duration_target: 55.0,
    science_concept: "Amphiphilic chemistry: Soap molecules have water-loving heads and oil-loving tails that pry open the fatty lipid membranes of viruses and rinse them away.",
    scenes: [
      {
        scene_id: 1,
        name: "Anomaly: Soap Bullies Germs",
        target_sec: 5.5,
        text: "Soap doesn't kill germs. It bullies them off your hands, and literally rips them to pieces.",
        mascot_action: "Frame 1 opens on microscopic virus particles being pried and lifted off skin cells by tiny soap crowbars."
      },
      {
        scene_id: 2,
        name: "Water Alone Fails",
        target_sec: 6.5,
        text: "Wash dirty hands with plain water, and oily germs laugh and cling tightly. Water and oil never mix.",
        mascot_action: "Water droplets sliding right past greasy oil globs and clinging bacteria on skin."
      },
      {
        scene_id: 3,
        name: "Hybrid Soap Molecule",
        target_sec: 7.0,
        text: "Enter soap! Every soap molecule is shaped like a tiny pin with a water-loving head and an oil-hunting tail.",
        mascot_action: "Diagram of a hybrid soap molecule: blue hydrophilic head labeled 'loves water', yellow lipophilic tail labeled 'loves fat'."
      },
      {
        scene_id: 4,
        name: "Attacking Fatty Membranes",
        target_sec: 7.5,
        text: "Germs and viruses are wrapped in a protective layer of fat. The soap tails wedge right into this fatty membrane like crowbars.",
        mascot_action: "A swarm of soap tails stabbing into the lipid shell of a virus, prying its protective armor open."
      },
      {
        scene_id: 5,
        name: "Membrane Rupture & Micelles",
        target_sec: 7.5,
        text: "The soap wedges rip the virus apart! Then, soap molecules trap the broken pieces inside tiny bubbles called micelles.",
        mascot_action: "The virus membrane ruptures; soap molecules encapsulate the debris inside spherical micelle bubbles."
      },
      {
        scene_id: 6,
        name: "The 20-Second Lather Rule",
        target_sec: 7.0,
        text: "This chemical demolition takes twenty seconds of lathering to break through every stubborn germ on your skin.",
        mascot_action: "A 20-second timer countdown as Sam lathers foamy soap bubbles completely across fingers and palms."
      },
      {
        scene_id: 7,
        name: "Try This Pepper Trick",
        target_sec: 8.0,
        text: "Try this: sprinkle pepper on water, touch one soapy fingertip to the center, and watch surface tension scatter them instantly!",
        mascot_action: "Bowl of water with pepper flakes; a soapy fingertip touches the center and pepper violently flees to the rim."
      },
      {
        scene_id: 8,
        name: "Outro & Loop Hook",
        target_sec: 6.0,
        text: "Soap dismantles germs by ripping their fat! Ever wonder why bananas turn brown so fast? Subscribe to find out next!",
        mascot_action: "Sam washing hands sparkling clean with the subscribe button cleanly anchored at the bottom."
      }
    ]
  }
};

/**
 * Split text into caption chunks adhering to:
 * - Max 2 lines per display
 * - Max 22 chars per line
 */
function createSafeCaptionChunks(text) {
  const words = text.split(/\s+/);
  const chunks = [];
  let currentLines = [""];

  for (const word of words) {
    const lineIndex = currentLines.length - 1;
    const testLine = currentLines[lineIndex] ? `${currentLines[lineIndex]} ${word}` : word;

    if (testLine.length <= 22) {
      currentLines[lineIndex] = testLine;
    } else if (currentLines.length < 2) {
      currentLines.push(word);
    } else {
      chunks.push([...currentLines]);
      currentLines = [word];
    }
  }

  if (currentLines[0]) {
    chunks.push(currentLines);
  }

  return chunks;
}

/**
 * Validate all captions in a scene list
 */
function validateSceneCaptions(scenes) {
  let allValid = true;
  for (const scene of scenes) {
    const chunks = createSafeCaptionChunks(scene.text);
    for (const chunk of chunks) {
      const res = validateCaption(chunk);
      if (!res.valid) {
        console.warn(`[Caption Warning] Scene ${scene.scene_id}:`, res.errors);
        allValid = false;
      }
    }
  }
  return allValid;
}

/**
 * Prepare and save the active script for production
 */
function prepareScript(videoId = 2) {
  console.log(`\n======================================================`);
  console.log(`📜 PREPARING SCRIPT FOR VIDEO #${videoId}`);
  console.log(`======================================================`);

  let scriptData = CURATED_SCRIPTS[videoId];

  if (!scriptData) {
    // Look up in channel_rules.json
    const v = channelRules.video_queue.find(item => item.id === Number(videoId));
    if (!v) {
      throw new Error(`Video #${videoId} not found in queue or curated scripts.`);
    }
    console.log(`Loaded metadata from channel queue for: ${v.topic}`);
    scriptData = {
      topic: v.topic,
      duration_target: 56.0,
      science_concept: v.science_concept,
      scenes: [] // Can be filled via AI generator
    };
  }

  scriptData.id = Number(videoId);
  scriptData.video_id = Number(videoId);

  console.log(`Topic          : ${scriptData.topic}`);
  console.log(`Target Duration: ${scriptData.duration_target}s (8 scenes)`);
  console.log(`Science Concept: ${scriptData.science_concept}`);

  const totalWords = scriptData.scenes.reduce((sum, s) => sum + s.text.split(/\s+/).length, 0);
  console.log(`Total Wordcount: ${totalWords} words (~${(totalWords / 2.7).toFixed(1)}s speech at 160 WPM)`);

  // Validate captions
  const captionsValid = validateSceneCaptions(scriptData.scenes);
  console.log(`Caption Safety : ${captionsValid ? '✅ All chunks <= 22 chars & max 2 lines' : '⚠️ Minor formatting adjustments needed'}`);

  // Validate hook according to Rules 27, 28, 29 (Inverted Pyramid)
  const hookAudit = validateHookScript(scriptData.scenes);
  console.log(`Hook Wordcount : ${hookAudit.firstCardWords <= 8 ? '✅' : '⚠️'} ${hookAudit.firstCardWords} words in opening card (target <= 8 words)`);
  if (hookAudit.valid) {
    console.log(`Hook Integrity : ✅ Paradox-first & Frame 1 anomaly compliant (Zero throat-clearing)`);
  } else {
    console.warn(`Hook Integrity : ❌ Rule violation detected:`, hookAudit.errors);
  }
  if (hookAudit.warnings && hookAudit.warnings.length > 0) {
    console.warn(`Hook Warnings  :`, hookAudit.warnings);
  }

  // Save as current_script.json for next stages (audio & renderer)
  const scriptPath = path.join(__dirname, 'current_script.json');
  fs.writeFileSync(scriptPath, JSON.stringify(scriptData, null, 2), 'utf8');
  console.log(`Saved Script   : ${scriptPath}`);
  console.log(`======================================================\n`);

  return scriptData;
}

// CLI runner
if (require.main === module) {
  const vidArg = process.argv[2] || 2;
  prepareScript(vidArg);
}

module.exports = {
  prepareScript,
  createSafeCaptionChunks,
  validateSceneCaptions,
  CURATED_SCRIPTS
};
