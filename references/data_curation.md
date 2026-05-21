# Using The Stitch Artifact Library

This skill packages already-generated Stitch artifacts as a design reference library. It is not a Stitch API wrapper.

## What Is Included

- Successful Stitch design briefs extracted from previous runs.
- Original prompt text where available.
- Source set and artifact kind metadata.
- Screenshot URLs from Stitch outputs.
- A small local preview set under `assets/visual_previews/`.

The main library is `references/artifacts/stitch_artifact_library.jsonl`.

## How To Use Records

Use each record as a compact design precedent:

- Palette: choose 2-4 transferable colors and semantic roles.
- Typography: copy font mood and hierarchy, not necessarily exact font files.
- Layout: translate the described structure into the current app's framework.
- Components: reuse ideas such as glass HUD panels, minimaps, hotbars, CTA treatments, or parallax sections.
- Effects: apply one or two effects that match the requested experience; avoid piling on every Stitch detail.

## Good Use

For a user asking for a neon racing UI:

1. Search `racing hud neon minimap speedometer`.
2. Pull 2-3 records from `racing_2d`.
3. Extract shared design tokens: dark canvas, cyan/orange accents, angled glass panels, high-contrast speed readout, compact lap/minimap HUD.
4. Implement those tokens in the target codebase.

## Bad Use

- Calling Stitch again.
- Pasting a full Stitch brief into the prompt without compression.
- Adding unrelated UI screens just because a Stitch reference mentions them.
- Treating the reference HTML or screenshot as a required design spec.

## Training Use

For model training, these artifacts can provide `prompt -> design planning` demonstrations or preference references. Confirm service terms and internal policy before using generated Stitch outputs for model training or distillation.
