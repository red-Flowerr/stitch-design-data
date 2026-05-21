# Data Curation

Stitch output should be curated before training. The useful dataset is not just `prompt -> HTML`; it is a bundle of prompt intent, visual reference, extracted style tokens, and quality metadata.

## Keep

- Successful raw rows with non-empty `html_content`, `html_url`, `image_url`, `project_id`, and `screen_id`.
- Compact `design_brief` rows extracted from HTML that include palette, typography, layout, CSS effects, and screenshot URL.
- Prompt metadata such as `leaf_category`, `source`, and scenario classification.
- A small visual preview set for manual calibration.
- Rejected rows if they are needed for classifier, reward, or preference training.

## Delete Or Downrank

- API rows with `error`, empty HTML, missing screenshot URL, or service quota failures.
- HTML that renders blank, uses generic placeholder content, or does not match the prompt.
- Design briefs that only echo the prompt without concrete style, layout, or token information.
- Scratch tests and duplicate retries after their successful replacement is confirmed.

## Training Views

Use multiple derived views from the same Stitch artifact:

- `prompt -> design_brief`: teaches visual planning and style-token extraction.
- `prompt + design_brief -> implementation`: teaches how to transfer a design reference into code.
- `good_design vs bad_design`: trains a design critic or DPO preference model.
- `prompt + screenshot_url + critique -> revised_design_brief`: teaches multimodal review when screenshots are available.

## Suggested Quality Scores

Score each candidate on a 1-5 scale:

- Prompt fit: does the visual concept match the user request?
- Hierarchy: is there clear reading order and emphasis?
- Layout: is spacing coherent and responsive-looking?
- Visual polish: typography, palette, depth, component detail, and motion affordances.
- Transferability: can another model reproduce the design from the brief?

Only treat rows with consistently high scores as positive demonstrations. Medium rows are still useful as comparison or repair data.
