#!/usr/bin/env python3
"""Search the bundled Stitch artifact library.

This script is intentionally offline. It never calls Stitch; it only searches
the packaged JSONL records in references/artifacts/stitch_artifact_library.jsonl.
"""

import argparse
import json
import re
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
LIBRARY = ROOT / "references" / "artifacts" / "stitch_artifact_library.jsonl"


def tokenize(text: str) -> set[str]:
    return {t for t in re.findall(r"[a-z0-9_#-]+", text.lower()) if len(t) > 1}


def iter_records():
    with LIBRARY.open() as f:
        for line in f:
            line = line.strip()
            if line:
                yield json.loads(line)


def score_record(record: dict, query_terms: set[str]) -> int:
    metadata = " ".join(
        [
            record.get("category", ""),
            record.get("source_set", ""),
            record.get("artifact_kind", ""),
            record.get("prompt_source", ""),
        ]
    )
    prompt = record.get("prompt", "")
    brief = record.get("design_brief", "")

    metadata_terms = tokenize(metadata)
    prompt_terms = tokenize(prompt)
    brief_terms = tokenize(brief)

    score = 0
    score += len(query_terms & metadata_terms) * 10
    score += len(query_terms & prompt_terms) * 6
    score += len(query_terms & brief_terms) * 2

    metadata_lower = metadata.lower()
    prompt_lower = prompt.lower()
    brief_lower = brief.lower()
    for term in query_terms:
        if term in metadata_lower:
            score += 4
        if term in prompt_lower:
            score += 2
        if term in brief_lower:
            score += 1
    return score


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("query", help="Search terms, e.g. 'racing hud neon minimap'")
    parser.add_argument("--limit", type=int, default=8)
    parser.add_argument("--source-set", default="", help="Optional source_set filter")
    parser.add_argument("--kind", default="", help="Optional artifact_kind filter")
    parser.add_argument("--json", action="store_true", help="Emit full JSON records")
    args = parser.parse_args()

    query_terms = tokenize(args.query)
    if not query_terms:
        raise SystemExit("Query has no searchable terms")

    ranked = []
    for record in iter_records():
        if args.source_set and record.get("source_set") != args.source_set:
            continue
        if args.kind and record.get("artifact_kind") != args.kind:
            continue
        score = score_record(record, query_terms)
        if score > 0:
            ranked.append((score, record))

    ranked.sort(key=lambda item: item[0], reverse=True)

    for score, record in ranked[: args.limit]:
        if args.json:
            out = dict(record)
            out["_score"] = score
            print(json.dumps(out, ensure_ascii=False))
            continue
        prompt = record.get("prompt", "").replace("\n", " ")
        brief = record.get("design_brief", "").replace("\n", " ")
        print(f"[score={score}] {record.get('source_set')} / {record.get('category') or record.get('artifact_kind')} / {record.get('uuid')}")
        if prompt:
            print(f"  prompt: {prompt[:220]}")
        print(f"  brief: {brief[:360]}")
        if record.get("image_url"):
            print(f"  image: {record['image_url']}")
        print()


if __name__ == "__main__":
    main()
