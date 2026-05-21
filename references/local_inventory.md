# Local Stitch Inventory

This reference maps the bundled skill artifacts back to the original local `stitch_workspace` organization.

## Main Folders

- `stitch_workspace/00_keep_essential/`: compact, reusable source material. Includes scripts, prompt/design JSONL, parquet inputs, reports, and summaries.
- `stitch_workspace/10_review_before_delete/`: large raw material. Includes raw roll outputs, raw Stitch API results, and visual previews. Review before deleting.
- `stitch_workspace/90_delete_candidates/`: scratch tests, no-stitch outputs, and caches that can usually be removed after confirming no active dependency.

## High-Value Files

- `00_keep_essential/inputs_and_designs/precompute/stitch_precompute/all_ui_animation_prompts.jsonl`: 1336 UI/animation prompts.
- `00_keep_essential/inputs_and_designs/precompute/stitch_precompute/stitch_designs_anim.jsonl`: 1336 extracted design rows, but many were error rows in the first pass.
- `00_keep_essential/inputs_and_designs/precompute/stitch_precompute/stitch_designs_ui_v2.jsonl`: 344 UI design rows with substantially better success rate.
- `10_review_before_delete/raw_stitch_api_results/precompute/stitch_precompute/stitch_results_ui_final.jsonl`: curated UI raw results with 197 successful rows at creation time.

## Bundled Into This Skill

- `references/artifacts/stitch_artifact_library.jsonl`: successful design briefs selected from the high-value files.
- `references/artifacts/stitch_artifact_manifest.json`: counts and field schema.
- `assets/visual_previews/`: selected PNG/HTML previews copied from `10_review_before_delete/visual_previews`.

The large raw rollout folders and raw API response folders are intentionally not bundled.

## Observed Failure Modes

- SDK singleton transport conflict: `Already connected to a transport`.
- Stitch quota exhaustion: `Resource has been exhausted`.
- Temporary service failures: `service is currently unavailable`.
- Malformed JSON or transport parse errors.

These failures should not be interpreted as design-model weakness. They are generation-pipeline issues. This skill avoids them by packaging only successful existing artifacts.
