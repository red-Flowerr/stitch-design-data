# Local Stitch Inventory

This reference summarizes the local `stitch_workspace` organization that existed when the skill was created.

## Main Folders

- `stitch_workspace/00_keep_essential/`: compact, reusable source material. Includes scripts, prompt/design JSONL, parquet inputs, reports, and summaries.
- `stitch_workspace/10_review_before_delete/`: large raw material. Includes raw roll outputs, raw Stitch API results, and visual previews. Review before deleting.
- `stitch_workspace/90_delete_candidates/`: scratch tests, no-stitch outputs, and caches that can usually be removed after confirming no active dependency.

## High-Value Files

- `00_keep_essential/scripts/root/batch_stitch_generate.mjs`: original batch generator.
- `00_keep_essential/scripts/root/extract_stitch_design.py`: original design-brief extractor.
- `00_keep_essential/inputs_and_designs/precompute/stitch_precompute/all_ui_animation_prompts.jsonl`: 1336 UI/animation prompts.
- `00_keep_essential/inputs_and_designs/precompute/stitch_precompute/stitch_designs_anim.jsonl`: 1336 extracted design rows, but many were error rows in the first pass.
- `00_keep_essential/inputs_and_designs/precompute/stitch_precompute/stitch_designs_ui_v2.jsonl`: 344 UI design rows with substantially better success rate.
- `10_review_before_delete/raw_stitch_api_results/precompute/stitch_precompute/stitch_results_ui_final.jsonl`: curated UI raw results with 197 successful rows at creation time.

## Observed Failure Modes

- SDK singleton transport conflict: `Already connected to a transport`.
- Stitch quota exhaustion: `Resource has been exhausted`.
- Temporary service failures: `service is currently unavailable`.
- Malformed JSON or transport parse errors.

These failures should not be interpreted as design-model weakness. They are generation-pipeline issues and should be filtered or retried with backoff.
