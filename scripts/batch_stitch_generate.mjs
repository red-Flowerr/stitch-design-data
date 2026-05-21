#!/usr/bin/env node
/**
 * Batch Stitch generation: reads prompts from a JSONL file,
 * calls the Stitch SDK for each, and writes results to stitch_results.jsonl.
 *
 * Usage:
 *   export STITCH_API_KEY="..."
 *   node batch_stitch_generate.mjs \
 *     --input tos_deploy_results/webdev_2d_race_arenap_0407/uuid_prompt_url.jsonl \
 *     --output stitch_results.jsonl \
 *     --limit 5 \
 *     --concurrency 2
 */

import { Stitch, StitchToolClient } from "@google/stitch-sdk";
import fs from "fs";
import readline from "readline";
import path from "path";

// ── Stitch prompt translation ───────────────────────────────────────
// Game task prompts describe *what to build*; Stitch needs *what to design*.
// This translates a game prompt into a UI-design prompt so Stitch generates
// useful visual references (color palette, HUD layout, atmosphere).

const SCENARIO_DESIGN_HINTS = {
  // Derived from voxel_sandbox.py SP rules VXL-7, VXL-8, VXL-4, VXL-9 + BLOCK_COLORS snippet
  VoxelSandbox: {
    theme: "immersive voxel / pixel-art Minecraft-style gaming",
    palette: [
      "Block colors — grass: #4caf50, dirt: #8b5e3c, stone: #9e9e9e, wood: #6d4c2e, leaves: #2e7d32, sand: #e8d48a, water: #42a5f5 (semi-transparent 60%), bedrock: #424242, cobblestone: #757575, planks: #bca06a, glass: #bbdefb",
      "UI chrome — dark semi-transparent overlay (#000000 @ 50% opacity) for HUD panels",
      "Sky — bright blue (#87ceeb) gradient to white at horizon for day, deep dark (#0b0c1f) for night",
      "Fog — linear, fade starts at 40 blocks, full at 80 blocks (adds atmosphere and hides chunk edges)",
    ].join("\n    "),
    hudElements: [
      "centered crosshair: white '+' made of two thin bars (2px wide × 20px long, with 1px black outline for contrast)",
      "bottom-center hotbar: 9 square slots (48–56px each), show block color swatch per slot, selected slot has 3px gold/white border, block name text below",
      "top-left info: player X/Y/Z coordinates in monospace font (1 decimal precision) + current biome name",
      "top-right badge: 'Creative' or 'Survival' game mode label",
      "health + hunger bars (survival mode): red hearts row + brown drumstick row, 10 icons each",
      "pointer-lock overlay: when mouse not locked, show dark semi-transparent fullscreen overlay with centered 'Click to Play' text",
    ],
    uiScreens: [
      "in-game first-person HUD overlay — crosshair + hotbar + coordinates over a voxel landscape with grass hills, trees (4-5 wood trunk + 3×5×3 leaf crown), scattered flowers, water pools",
      "main menu: 'Singleplayer / Multiplayer / Settings' buttons stacked vertically over a blurred/bokeh voxel world panorama",
      "inventory modal: 4 rows × 9 columns item grid (36 slots) + 9-slot hotbar at bottom + 3×3 crafting grid on the right, dark semi-transparent background",
    ],
    atmosphere: "blocky pixel-art aesthetic with NearestFilter (sharp pixelated edges, no smoothing), ambient light (intensity 0.4) + directional sun light (intensity 0.8) casting shadows, linear fog for depth — the lighting alone adds huge depth to flat-colored voxel worlds",
    fonts: "monospace or pixel-style font (e.g. 'Press Start 2P', 'VT323') for coordinates and debug info; clean sans-serif (e.g. 'Inter', 'Roboto') for menu buttons and labels",
  },
  Racing: {
    theme: "high-speed futuristic racing",
    palette: "neon cyan, warning orange, deep space dark backgrounds",
    hudElements: [
      "large speedometer (digital or gauge)",
      "lap counter and timer",
      "minimap showing track layout",
      "position indicator (1st/2nd/3rd)",
    ],
    uiScreens: [
      "track selection screen with 3 track thumbnails",
      "in-race HUD overlay on a 3D racing view",
      "race results / leaderboard screen",
    ],
    atmosphere: "neon glow effects, motion blur aesthetic, dark immersive",
    fonts: "Orbitron or Space Grotesk for sci-fi feel",
  },
  FPS: {
    theme: "tactical first-person shooter",
    palette: "military dark olive, red for damage, amber for ammo, dark UI backgrounds",
    hudElements: [
      "centered crosshair / scope reticle",
      "bottom-right ammo counter",
      "health bar or numeric indicator",
      "minimap with enemy dots",
      "kill feed in top-right corner",
    ],
    uiScreens: [
      "in-game HUD overlay on a 3D FPS view",
      "weapon loadout / class selection screen",
      "scoreboard / match results",
    ],
    atmosphere: "gritty, high-contrast, military tactical aesthetic",
    fonts: "condensed sans-serif, monospace for numbers",
  },
  LandingPage: {
    theme: "modern, conversion-focused landing page with bold hero section",
    palette: [
      "Primary — deep navy (#1a1a2e) or rich black (#0d0d0d) for hero backgrounds",
      "Accent — vibrant gradient (e.g. #6366f1 → #a855f7 or #3b82f6 → #06b6d4) for CTAs and highlights",
      "Surface — clean white (#ffffff) or light gray (#f8fafc) for content sections",
      "Text — high-contrast: white on dark, #1e293b on light",
      "Success/trust signals — emerald (#10b981) for testimonials, badges",
    ].join("\n    "),
    hudElements: [
      "sticky navigation bar with logo, nav links, and CTA button",
      "hero headline with animated gradient text or typewriter effect",
      "social proof bar: logos of partner brands or client count",
      "floating CTA button or scroll-progress indicator",
    ],
    uiScreens: [
      "full-viewport hero with headline, subtext, CTA button, and background visual (gradient mesh, 3D element, or video)",
      "features grid (3-4 columns) with icons, titles, and descriptions",
      "testimonial carousel or card grid with avatar, quote, and name",
      "pricing table with 2-3 tiers, highlighted recommended plan",
      "footer with links, newsletter signup, and social icons",
    ],
    atmosphere: "premium, trustworthy, high-conversion — bold typography hierarchy, generous whitespace, smooth scroll-reveal animations",
    fonts: "display font for headlines (e.g. 'Cal Sans', 'Plus Jakarta Sans', 'Clash Display'); clean body font (e.g. 'Inter', 'DM Sans'); monospace for code snippets if tech-focused",
  },
  Hover_Click: {
    theme: "interactive showcase emphasizing micro-interactions and state transitions",
    palette: [
      "Base — dark canvas (#0f172a or #18181b) to make hover effects pop",
      "Interactive — bright accent (#f59e0b, #ec4899, #22d3ee) for hover/active states",
      "Glow — matching accent at 20-40% opacity for box-shadow and backdrop effects",
      "Transition — subtle gradients between rest and hover states",
    ].join("\n    "),
    hudElements: [
      "interactive element grid or gallery with visible hover zones",
      "state indicator showing current interaction (rest → hover → active → focus)",
      "cursor trail or custom cursor effect",
      "tooltip or info panel that appears on hover",
    ],
    uiScreens: [
      "gallery of interactive cards: each card transforms on hover (scale, rotate, reveal hidden content, glow border)",
      "button showcase: multiple button styles with distinct hover animations (ripple, fill, slide, outline morph)",
      "image reveal grid: grayscale-to-color on hover, or overlay text slide-in",
      "3D tilt card effect with perspective and mouse-position-based lighting",
    ],
    atmosphere: "playful, tactile, responsive — every element should feel alive when touched; dark background enhances luminous hover effects",
    fonts: "geometric sans-serif (e.g. 'Space Grotesk', 'Outfit') for labels; monospace for interaction state display",
  },
  Scroll_Parallax: {
    theme: "cinematic scroll-driven storytelling with parallax depth layers",
    palette: [
      "Deep background — dark gradient (#0c0a20 → #1a0a3e) or rich atmospheric color",
      "Mid-layer — desaturated tones (#2d2b55, #3b3478) for parallax depth",
      "Foreground/text — bright white or cream (#faf5ff) for readability",
      "Accent — single vivid color (#c084fc, #f472b6) for scroll-triggered highlights",
      "Section transitions — gradient blends between sections for seamless flow",
    ].join("\n    "),
    hudElements: [
      "scroll progress indicator (thin bar at top or dot navigation on side)",
      "section counter or chapter markers",
      "parallax depth layers (background, midground, foreground)",
      "scroll-triggered text reveals and counter animations",
    ],
    uiScreens: [
      "multi-section vertical scroll page with parallax background layers that move at different speeds",
      "sticky section with horizontal scroll gallery triggered by vertical scroll",
      "text reveal section: lines or words animate in as user scrolls into view",
      "full-bleed image section with parallax zoom or Ken Burns effect",
      "data/stats section with number counters that animate when scrolled into view",
    ],
    atmosphere: "cinematic, immersive, editorial — each scroll position tells part of a visual story; smooth easing creates a premium feel",
    fonts: "elegant serif for headlines (e.g. 'Playfair Display', 'Fraunces'); clean sans for body (e.g. 'Inter'); optional handwritten accent font",
  },
  Particle_Firework: {
    theme: "canvas-based particle systems and generative visual effects",
    palette: [
      "Background — pure black (#000000) or deep space (#0a0a0a) for maximum particle visibility",
      "Particles — multi-hue vibrant: hot pink (#ff006e), electric cyan (#00f5d4), golden (#ffd166), violet (#9b5de5)",
      "Trails — same hues at 30-50% opacity with blur for motion trails",
      "Glow — additive blending creates natural light accumulation",
    ].join("\n    "),
    hudElements: [
      "canvas element filling the viewport as main visual surface",
      "minimal overlay controls (play/pause, color mode toggle, particle count)",
      "FPS counter or particle count display (debug mode)",
      "mouse position indicator or click ripple feedback",
    ],
    uiScreens: [
      "full-screen canvas with particle explosion on click/tap — multiple burst patterns (radial, fountain, spiral)",
      "mouse-follow particle trail with fluid dynamics or spring physics",
      "ambient floating particles with gentle drift, connecting lines between nearby particles (constellation effect)",
      "firework launch sequence: rocket trail → apex burst → cascading sparks with gravity",
    ],
    atmosphere: "magical, celebratory, hypnotic — dark void filled with vibrant light; additive blending makes overlapping particles glow brighter; smooth 60fps physics",
    fonts: "thin sans-serif (e.g. 'Quicksand', 'Poppins Light') for any overlay text; keep text minimal to not distract from particles",
  },
  UI_Design: {
    theme: "polished, professional web application or portfolio with modern design system",
    palette: [
      "Primary — brand color (e.g. indigo #4f46e5, blue #2563eb, or emerald #059669)",
      "Neutral — slate scale (#f8fafc → #0f172a) for backgrounds, cards, text",
      "Surface — white (#ffffff) cards on light gray (#f1f5f9) background, or dark mode inverse",
      "Semantic — success #22c55e, warning #f59e0b, error #ef4444, info #3b82f6",
      "Border/divider — subtle gray (#e2e8f0) for card edges and separators",
    ].join("\n    "),
    hudElements: [
      "responsive navigation with logo, links, and user avatar/auth button",
      "sidebar navigation with icons and labels (collapsible on mobile)",
      "breadcrumb trail or page title bar",
      "toast/notification system in corner",
    ],
    uiScreens: [
      "dashboard with stat cards, chart/graph area, and recent activity list",
      "portfolio grid with project thumbnails, hover overlay with title and tags, filter/category tabs",
      "profile/about page with hero image, bio text, skills grid, and contact form",
      "responsive card layout with image, title, description, tags, and action buttons",
    ],
    atmosphere: "clean, professional, trustworthy — consistent spacing rhythm (4px/8px grid), subtle shadows for depth, smooth 200-300ms transitions on all interactive elements",
    fonts: "system-native or clean sans-serif stack (e.g. 'Inter', 'DM Sans', 'Geist') for everything; semibold for headings, regular for body; 16px base size",
  },
  Landing_Hero: {
    theme: "high-impact hero section with bold visual storytelling and animated elements",
    palette: [
      "Hero background — dramatic gradient or solid dark (#0f0f0f, #1a0533, or brand-tinted dark)",
      "Primary accent — bold, saturated color for CTAs and key text (#7c3aed, #f43f5e, #0ea5e9)",
      "Text — high-contrast white or near-white (#f8fafc) on dark backgrounds",
      "Secondary — muted complement for supporting elements",
      "Gradient — multi-stop gradient for background or text fills (e.g. #667eea → #764ba2)",
    ].join("\n    "),
    hudElements: [
      "hero headline with animated text (gradient fill, typewriter, or word-by-word reveal)",
      "animated background element (particles, gradient mesh, 3D object, or video)",
      "primary CTA button with hover animation (glow, scale, gradient shift)",
      "scroll-down indicator (animated chevron or mouse icon)",
      "trust badges or social proof below the fold",
    ],
    uiScreens: [
      "full-viewport hero with oversized headline, animated subtext, glowing CTA button, and dynamic background",
      "split hero: left side text content with staggered fade-in, right side 3D/animated visual",
      "video background hero with dark overlay, centered text, and floating UI elements",
    ],
    atmosphere: "bold, immersive, premium — the hero section should feel like a movie opening; large typography, cinematic spacing, smooth entrance animations",
    fonts: "bold display font for headline (e.g. 'Cal Sans', 'Clash Display', 'Satoshi Bold'); clean sans for subtext; generous letter-spacing on headlines",
  },
  _default: {
    theme: "immersive 3D game",
    palette: "dark gaming-friendly background, vibrant accent colors for interactive elements",
    hudElements: [
      "score or stats display",
      "health/status indicators",
      "minimap or navigation aid",
      "action buttons or hotbar",
    ],
    uiScreens: [
      "main menu with game title and play/settings buttons",
      "in-game HUD overlay on a 3D scene",
      "pause menu or settings screen",
    ],
    atmosphere: "immersive, high-contrast gaming aesthetic with clear visual hierarchy",
    fonts: "clean sans-serif for UI, bold display font for titles",
  },
};

const WEB_UI_SCENARIOS = new Set([
  "LandingPage", "Hover_Click", "Scroll_Parallax", "Particle_Firework",
  "UI_Design", "Landing_Hero",
]);

function detectScenario(prompt, leafCategory) {
  if (leafCategory && SCENARIO_DESIGN_HINTS[leafCategory]) return leafCategory;
  const lower = prompt.toLowerCase();
  if (/voxel|minecraft|block.?craft|sandbox.*block|block.*sandbox|mine.?craft|roblox/i.test(lower)) return "VoxelSandbox";
  if (/racing|race\b|kart|drift|track.*speed|speed.*track/i.test(lower)) return "Racing";
  if (/fps|shoot|gun|first.person.*shoot|combat.*first/i.test(lower)) return "FPS";
  if (/landing.?page|hero.?section|above.?the.?fold|saas.*page|startup.*page/i.test(lower)) return "LandingPage";
  if (/hover|click.*effect|button.*anim|micro.?interaction|interactive.*card/i.test(lower)) return "Hover_Click";
  if (/scroll|parallax|scroll.?driven|scroll.*reveal|sticky.*section/i.test(lower)) return "Scroll_Parallax";
  if (/particle|firework|canvas.*trail|mouse.*trail|confetti|spark/i.test(lower)) return "Particle_Firework";
  if (/portfolio|dashboard|web.*app|agency|club.*website|digital.*market/i.test(lower)) return "UI_Design";
  if (/hero|awwards|award|motion.*design|animation.*landing/i.test(lower)) return "Landing_Hero";
  return "_default";
}

function truncatePrompt(prompt, maxLen = 300) {
  if (prompt.length <= maxLen) return prompt;
  return prompt.slice(0, maxLen) + "…";
}

function toStitchDesignPrompt(gamePrompt, scenario) {
  const hints = SCENARIO_DESIGN_HINTS[scenario] || SCENARIO_DESIGN_HINTS._default;
  const briefGameDesc = truncatePrompt(gamePrompt);
  const isWebUI = WEB_UI_SCENARIOS.has(scenario);

  if (isWebUI) {
    return `Design a desktop web UI for the following concept:
"${briefGameDesc}"

DESIGN REQUIREMENTS:
- Theme: ${hints.theme}
- Color palette: ${hints.palette}
- Typography: ${hints.fonts}
- Overall atmosphere: ${hints.atmosphere}

KEY UI ELEMENTS to include:
${hints.hudElements.map(e => `  • ${e}`).join("\n")}

SCREENS / SECTIONS TO DESIGN (pick the most representative):
${hints.uiScreens.map(e => `  • ${e}`).join("\n")}

IMPORTANT: This is a WEB UI design — focus on modern web aesthetics, \
clean layout, responsive structure, and polished visual details. \
Prioritize the most visually impactful section or view.`;
  }

  return `Design a desktop game UI for the following game concept:
"${briefGameDesc}"

DESIGN REQUIREMENTS:
- Theme: ${hints.theme}
- Color palette: ${hints.palette}
- Typography: ${hints.fonts}
- Overall atmosphere: ${hints.atmosphere}

HUD ELEMENTS to include:
${hints.hudElements.map(e => `  • ${e}`).join("\n")}

SCREEN TO DESIGN (pick the most representative one):
${hints.uiScreens.map(e => `  • ${e}`).join("\n")}

IMPORTANT: This is a GAME UI design, not a business app or website.
Make it feel like an actual playable game interface with immersive visual styling.
Focus on the in-game HUD overlay view with game-appropriate visual elements.`;
}

// ── CLI argument parsing ────────────────────────────────────────────

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = {
    input: "",
    output: "stitch_results.jsonl",
    limit: 0,
    concurrency: 1,
    offset: 0,
    device: "DESKTOP",
    scenario: "",  // auto-detect if empty; override with --scenario VoxelSandbox
    delayMs: 0,
  };
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i].replace(/^--/, "");
    const val = args[i + 1];
    if (key in opts) {
      opts[key] = typeof opts[key] === "number" ? parseInt(val, 10) : val;
    }
  }
  return opts;
}

function loadDone(outputPath) {
  const done = new Set();
  if (fs.existsSync(outputPath)) {
    const lines = fs.readFileSync(outputPath, "utf-8").trim().split("\n");
    for (const line of lines) {
      if (!line) continue;
      try {
        const obj = JSON.parse(line);
        if (obj.uuid) done.add(obj.uuid);
      } catch {}
    }
  }
  return done;
}

async function readInput(inputPath, limit, offset) {
  const rows = [];
  const rl = readline.createInterface({
    input: fs.createReadStream(inputPath),
    crlfDelay: Infinity,
  });
  let idx = 0;
  for await (const line of rl) {
    if (!line.trim()) continue;
    idx++;
    if (idx <= offset) continue;
    try {
      const obj = JSON.parse(line);
      const uuid = obj.uuid || obj.instance_id || obj.id || "";
      const prompt = obj.task_prompt || obj.prompt || obj.raw_problem || obj.user_prompt || "";
      const leafCategory = obj.leaf_category || obj.prompt_leaf_category || "";
      if (uuid && prompt) rows.push({ uuid, prompt, leafCategory });
    } catch {}
    if (limit > 0 && rows.length >= limit) break;
  }
  return rows;
}

async function generateOne(stitch, uuid, prompt, device, scenario, leafCategory) {
  const detectedScenario = scenario || detectScenario(prompt, leafCategory);
  const designPrompt = toStitchDesignPrompt(prompt, detectedScenario);

  const project = await stitch.createProject(`stitch-${uuid.slice(0, 12)}`);
  const projectId = project.id;
  if (!projectId) throw new Error("No projectId returned by createProject");

  // Retry with exponential backoff for transient failures
  let screen;
  const MAX_RETRIES = 3;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      screen = await project.generate(designPrompt, device);
      break;
    } catch (err) {
      const isTransient = /unavailable|timeout|rate|quota|exhausted|429|503/i.test(err.message);
      if (!isTransient || attempt === MAX_RETRIES) throw err;
      const wait = Math.pow(2, attempt + 1) * 1000 + Math.random() * 1000;
      console.warn(`  [${uuid}] Retry ${attempt + 1}/${MAX_RETRIES} after ${(wait/1000).toFixed(1)}s: ${err.message}`);
      await new Promise(r => setTimeout(r, wait));
    }
  }

  const htmlUrl = await screen.getHtml();
  const imageUrl = await screen.getImage();

  let htmlContent = "";
  if (htmlUrl) {
    try {
      const resp = await fetch(htmlUrl);
      htmlContent = await resp.text();
    } catch (e) {
      console.error(`  [${uuid}] Failed to download HTML: ${e.message}`);
    }
  }

  return {
    uuid, projectId, screenId: screen.id,
    htmlUrl, imageUrl, htmlContent,
    scenario: detectedScenario, designPrompt,
  };
}

async function runBatch(rows, concurrency, outputPath, device, scenario, delayMs) {
  const outStream = fs.createWriteStream(outputPath, { flags: "a" });
  let completed = 0;
  const total = rows.length;

  async function worker(queue) {
    const toolClient = new StitchToolClient();
    const stitch = new Stitch(toolClient);
    try {
      while (queue.length > 0) {
        const { uuid, prompt, leafCategory } = queue.shift();
        const t0 = Date.now();
        try {
          const result = await generateOne(stitch, uuid, prompt, device, scenario, leafCategory);
          const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
          completed++;
          console.log(`[${completed}/${total}] ${uuid} OK (${elapsed}s, scenario=${result.scenario}, html=${result.htmlContent.length} chars)`);
          outStream.write(JSON.stringify({
            uuid,
            scenario: result.scenario,
            html_url: result.htmlUrl,
            image_url: result.imageUrl,
            html_content: result.htmlContent,
            design_prompt: result.designPrompt,
            project_id: result.projectId,
            screen_id: result.screenId,
          }) + "\n");
        } catch (err) {
          const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
          completed++;
          console.error(`[${completed}/${total}] ${uuid} FAIL (${elapsed}s): ${err.message}`);
          outStream.write(JSON.stringify({ uuid, error: err.message }) + "\n");
        }
        if (delayMs > 0) {
          await new Promise(r => setTimeout(r, delayMs));
        }
      }
    } finally {
      await toolClient.close().catch(() => {});
    }
  }

  const queue = [...rows];
  const workers = [];
  for (let i = 0; i < Math.min(concurrency, rows.length); i++) {
    workers.push(worker(queue));
  }
  await Promise.all(workers);
  outStream.end();
}

async function main() {
  const opts = parseArgs();
  if (!opts.input) {
    console.error("Usage: node batch_stitch_generate.mjs --input <file.jsonl> [--output <out.jsonl>] [--limit N] [--concurrency N] [--offset N] [--device DESKTOP|MOBILE] [--scenario VoxelSandbox|Racing|FPS] [--delayMs N]");
    process.exit(1);
  }
  if (!process.env.STITCH_API_KEY) {
    console.error("Error: STITCH_API_KEY environment variable not set");
    process.exit(1);
  }

  console.log(`=== Batch Stitch Generation ===`);
  console.log(`Input:       ${opts.input}`);
  console.log(`Output:      ${opts.output}`);
  console.log(`Limit:       ${opts.limit || "all"}`);
  console.log(`Concurrency: ${opts.concurrency}`);
  console.log(`Offset:      ${opts.offset}`);
  console.log(`Device:      ${opts.device}`);
  console.log(`Scenario:    ${opts.scenario || "(auto-detect per prompt)"}\n`);
  console.log(`Delay:       ${opts.delayMs}ms between requests per worker\n`);

  const done = loadDone(opts.output);
  console.log(`Already completed: ${done.size} UUIDs (will skip)\n`);

  let rows = await readInput(opts.input, opts.limit, opts.offset);
  rows = rows.filter((r) => !done.has(r.uuid));
  console.log(`Rows to process: ${rows.length}\n`);

  if (rows.length === 0) {
    console.log("Nothing to do.");
    return;
  }

  const t0 = Date.now();
  await runBatch(rows, opts.concurrency, opts.output, opts.device, opts.scenario, opts.delayMs);
  const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
  console.log(`\nDone. ${rows.length} prompts processed in ${elapsed}s`);
}

main().catch((err) => {
  console.error("Fatal:", err);
  process.exit(1);
});
