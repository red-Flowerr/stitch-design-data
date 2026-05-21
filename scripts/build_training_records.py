#!/usr/bin/env python3
"""Join Stitch prompts, raw outputs, and extracted briefs into JSONL records.

The output is intentionally neutral: it preserves prompt, generated design
prompt, raw URLs, compact brief, and optional HTML, without pretending every
Stitch sample is automatically a gold positive.
"""

import argparse
import json
from pathlib import Path


def iter_jsonl(path: Path):
    if not path.exists():
        return
    with path.open() as f:
        for line_no, line in enumerate(f, 1):
            line = line.strip()
            if not line:
                continue
            try:
                yield json.loads(line)
            except json.JSONDecodeError as exc:
                raise SystemExit(f"{path}:{line_no}: invalid JSONL: {exc}") from exc


def index_by_uuid(path: Path) -> dict:
    rows = {}
    for row in iter_jsonl(path):
        uuid = row.get("uuid") or row.get("instance_id") or row.get("id")
        if uuid:
            rows[uuid] = row
    return rows


def get_prompt(row: dict) -> str:
    return (
        row.get("task_prompt")
        or row.get("prompt")
        or row.get("raw_problem")
        or row.get("user_prompt")
        or ""
    )


def is_usable(raw: dict, brief: dict) -> tuple[bool, str]:
    if raw.get("error"):
        return False, "raw_error"
    if brief.get("error"):
        return False, "brief_error"
    if not raw.get("html_content"):
        return False, "missing_html"
    if not raw.get("image_url"):
        return False, "missing_image_url"
    if not brief.get("design_brief"):
        return False, "missing_design_brief"
    return True, "ok"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--prompts", required=True, help="Input prompt JSONL")
    parser.add_argument("--raw", required=True, help="Raw Stitch result JSONL")
    parser.add_argument("--briefs", required=True, help="Extracted design brief JSONL")
    parser.add_argument("--output", required=True, help="Output training JSONL")
    parser.add_argument(
        "--include-html",
        action="store_true",
        help="Include full HTML content. Default stores only URLs and compact brief.",
    )
    parser.add_argument(
        "--include-rejected",
        action="store_true",
        help="Also emit rejected rows with quality_status/reject_reason.",
    )
    args = parser.parse_args()

    prompts = index_by_uuid(Path(args.prompts))
    raw_rows = index_by_uuid(Path(args.raw))
    brief_rows = index_by_uuid(Path(args.briefs))

    written = 0
    rejected = 0
    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)

    with out_path.open("w") as out:
        for uuid, prompt_row in prompts.items():
            raw = raw_rows.get(uuid, {})
            brief = brief_rows.get(uuid, {})
            ok, reason = is_usable(raw, brief)
            if not ok and not args.include_rejected:
                rejected += 1
                continue

            record = {
                "uuid": uuid,
                "prompt": get_prompt(prompt_row),
                "leaf_category": prompt_row.get("leaf_category")
                or prompt_row.get("prompt_leaf_category")
                or "",
                "scenario": raw.get("scenario", ""),
                "quality_status": "candidate_positive" if ok else "rejected",
                "reject_reason": "" if ok else reason,
                "design_prompt": raw.get("design_prompt", ""),
                "design_brief": brief.get("design_brief", ""),
                "html_url": raw.get("html_url", ""),
                "image_url": raw.get("image_url") or brief.get("image_url", ""),
                "project_id": raw.get("project_id", ""),
                "screen_id": raw.get("screen_id", ""),
            }
            if args.include_html:
                record["html_content"] = raw.get("html_content", "")

            out.write(json.dumps(record, ensure_ascii=False) + "\n")
            written += 1

    print(f"Wrote {written} records to {out_path}")
    print(f"Skipped {rejected} rejected records")


if __name__ == "__main__":
    main()
