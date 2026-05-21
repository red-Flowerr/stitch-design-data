---
name: stitch-design-data
description: Use a bundled library of existing Google Stitch-generated design artifacts as an offline UI aesthetic reference. Trigger when Codex needs Stitch-derived visual style, layout, color, typography, component, HUD, landing-page, animation, racing, or voxel design references from already-generated Stitch outputs; when improving frontend visual quality using curated Stitch briefs; or when selecting examples from the local Stitch artifact library. Do not use this skill to call the Stitch API or generate new Stitch outputs.
---

# Stitch Design Data

## Overview

Use this skill as an offline Stitch design reference library. It bundles successful Stitch-generated design briefs, screenshot URLs, experiment lessons, and a small visual preview set so Codex can borrow Stitch-like aesthetic decisions without contacting Stitch.

## First Step

Search the bundled artifact library for relevant examples:

```bash
python scripts/search_stitch_artifacts.py "landing hero glassmorphism parallax" --limit 5
```

Then read the matching records from `references/artifacts/stitch_artifact_library.jsonl` or open `references/artifact_index.md` for a compact inventory.

## How To Use The Artifacts

Use Stitch artifacts as design inspiration, not as a literal implementation spec:

1. Extract the useful visual decisions: palette, typography, spatial rhythm, layout skeleton, component treatment, HUD placement, and animation mood.
2. Translate those decisions into the target app's existing framework and design system.
3. Keep the user's original functional request dominant. Stitch references should improve visual quality without adding unrelated UI complexity.
4. For code generation, copy the style principles, not the generated HTML.

## Bundled Assets

- `references/artifacts/stitch_artifact_library.jsonl`: 484 successful Stitch design brief records.
- `references/artifacts/stitch_artifact_manifest.json`: schema and per-source counts.
- `references/artifact_index.md`: readable inventory and sample records.
- `references/data_curation.md`: how to treat these artifacts as a design library.
- `references/stitch_usage_lessons.md`: lessons from the Stitch + Intent experiments.
- `references/local_inventory.md`: mapping back to the original `stitch_workspace`.
- `assets/visual_previews/`: copied HTML/PNG previews from selected Stitch artifacts.

## Selection Guidance

Prefer these source sets:

- `ui_design_v2`: strongest general-purpose UI and landing-page design briefs.
- `intent_ui_experiment`: compact UI/animation prompts with experiment context.
- `voxel_sandbox`: game HUD, pixel/voxel style, hotbar, crosshair, and block-world UI.
- `racing_2d`: racing HUD, speedometer, minimap, neon track and cockpit-style overlays.
- `ui_animation`: usable but sparse after filtering; search it for particle, audio, scroll, and canvas effects.

## Guardrails

- Do not call Stitch from this skill.
- Do not treat every artifact as gold truth; the bundled library is a reference bank.
- Do not append large raw Stitch briefs blindly to prompts. Summarize the relevant design tokens and constraints.
- Avoid increasing implementation complexity just to mimic a Stitch reference.
- For training or distillation use, verify that service terms and project policy allow use of these generated artifacts.
