---
name: stitch-design-data
description: Generate and curate Google Stitch UI design data for model-training workflows. Use when Codex needs to call the Stitch SDK/API, batch-generate UI HTML and screenshots from prompts, extract compact design briefs, clean failed or low-quality Stitch outputs, build training JSONL records, compare Stitch-enriched prompts, or analyze existing stitch_workspace artifacts.
---

# Stitch Design Data

## Overview

Use this skill to turn product, UI, animation, or game-interface prompts into curated Stitch design artifacts: raw HTML, screenshot URLs, compact design briefs, and training records. Treat Stitch output as high-quality candidates, not automatically as ground truth.

## Workflow

1. Inspect existing data before generating more:

```bash
find stitch_workspace/00_keep_essential -maxdepth 4 -type f | sort
find stitch_workspace/10_review_before_delete/raw_stitch_api_results -maxdepth 4 -type f | sort
```

2. Generate raw Stitch outputs only when `STITCH_API_KEY` is available:

```bash
export STITCH_API_KEY="..."
node scripts/batch_stitch_generate.mjs \
  --input prompts.jsonl \
  --output stitch_raw.jsonl \
  --limit 100 \
  --concurrency 1 \
  --device DESKTOP
```

3. Extract compact design references from generated HTML:

```bash
python scripts/extract_stitch_design.py \
  --input stitch_raw.jsonl \
  --output stitch_design_briefs.jsonl
```

4. Build training records after quality filtering:

```bash
python scripts/build_training_records.py \
  --prompts prompts.jsonl \
  --raw stitch_raw.jsonl \
  --briefs stitch_design_briefs.jsonl \
  --output stitch_training_records.jsonl
```

## Data Policy

Do not label every Stitch output as excellent. First remove records with API errors, empty HTML, inaccessible screenshot URLs, malformed HTML, or obvious visual mismatch. Prefer keeping `prompt`, `design_prompt`, `scenario`, `html_url`, `image_url`, `design_brief`, and quality metadata so later SFT, DPO, or critic training can use different views of the same artifact.

When using Stitch outputs for training, verify that the service terms and project policy allow model training or distillation. The SDK being open source does not automatically grant unrestricted rights to service-generated outputs.

## Quality Gates

Use a staged filter:

- API validity: no `error`, non-empty `html_content`, valid `project_id` and `screen_id`.
- Renderability: HTML starts as a document, uses coherent layout, no blank screenshot.
- Design value: strong hierarchy, spacing rhythm, palette, typography, component fidelity, and task fit.
- Training usefulness: the design brief is compact, structured, and transferable instead of overfitted to one screenshot.

For larger runs, generate 3-5 variants per prompt when quota allows, then keep the best candidate or form preference pairs.

## References

- Read `references/stitch_api_workflow.md` before changing SDK calls.
- Read `references/data_curation.md` when deciding what to keep, delete, or turn into training data.
- Read `references/local_inventory.md` when working inside the original `stitch_workspace` folder.

## Scripts

- `scripts/batch_stitch_generate.mjs`: batch calls Stitch and writes raw JSONL.
- `scripts/extract_stitch_design.py`: extracts palettes, fonts, layout hints, CSS effects, and screenshot URL into compact briefs.
- `scripts/build_training_records.py`: joins prompts, raw outputs, and briefs into model-training JSONL.
