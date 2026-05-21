# Stitch API Workflow

Use the official SDK entrypoint from `@google/stitch-sdk`.

Core pattern:

```js
import { Stitch, StitchToolClient } from "@google/stitch-sdk";

const toolClient = new StitchToolClient(); // reads STITCH_API_KEY
const stitch = new Stitch(toolClient);
const project = await stitch.createProject("stitch-example");
const screen = await project.generate(prompt, "DESKTOP");
const htmlUrl = await screen.getHtml();
const imageUrl = await screen.getImage();
await toolClient.close();
```

The generated data worth preserving:

- `uuid`: source prompt ID.
- `scenario`: detected prompt category, such as `LandingPage`, `UI_Design`, `Particle_Firework`, `VoxelSandbox`, or `Racing`.
- `design_prompt`: translated prompt sent to Stitch.
- `html_url` and `image_url`: downloadable artifacts.
- `html_content`: downloaded HTML for extraction and offline inspection.
- `project_id` and `screen_id`: Stitch object handles for follow-up edits or variants.

Concurrency notes:

- Prefer low concurrency first: `--concurrency 1` or `2`.
- Use separate `StitchToolClient` instances per worker. Reusing the SDK singleton across concurrent workers has previously triggered `Already connected to a transport` failures.
- Treat `quota`, `resource exhausted`, `429`, `503`, `timeout`, and `unavailable` as transient. Backoff and resume from the output JSONL instead of restarting from scratch.

Generation strategy:

- For broad dataset creation, generate 3-5 variants per strong prompt when quota allows.
- For early experiments, generate 50-100 prompts first and inspect screenshots before scaling.
- Keep raw API results even if later extracting design briefs; they are useful for debugging extraction errors and visual regressions.
