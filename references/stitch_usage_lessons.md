# Stitch Usage Lessons

These lessons come from the local Stitch + Intent experiments.

## Main Finding

Stitch artifacts are useful as visual references, but raw Stitch briefs should not be blindly concatenated into implementation prompts. The strongest pattern is to compress Stitch output into a small set of design decisions, then combine it with clear task intent.

## Experiment Summary

Two local experiments compared:

- Baseline: no extra system prompt.
- Intent Only: structured intent recognition.
- Stitch Only: Stitch design reference.
- Sequential: Stitch reference plus intent template, simply concatenated.
- Merged: intent template that selectively references Stitch design.

In the UI/animation experiment:

- Intent Only was the most reliable overall.
- Stitch Only improved visual reference in some cases but sometimes increased implementation complexity.
- Sequential was slowest and often worse because the prompt became too long.
- Merged had promise for complex scenes like scroll/parallax and landing heroes, but needs selective compression.

## Recommended Pattern

When using the artifact library:

1. Search for relevant Stitch artifacts.
2. Extract only the matching design tokens.
3. Write a short "design reference" section with palette, typography, layout, and effects.
4. Keep the implementation request focused on the user's actual product.

## Template

```text
Design reference distilled from Stitch artifacts:
- Mood:
- Palette:
- Typography:
- Layout:
- Components:
- Motion/effects:
- Avoid:

Implement the user's requested functionality using this reference as style guidance only.
```

## Failure Mode To Avoid

Do not let the aesthetic reference create extra requirements. If the user asks for one dashboard, do not add a pricing page, carousel, or multi-screen flow just because a Stitch artifact contains those patterns.
