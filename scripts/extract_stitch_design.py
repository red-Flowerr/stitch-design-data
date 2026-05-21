#!/usr/bin/env python3
"""
Extract compact design briefs from Stitch-generated HTML.

Reads stitch_results.jsonl (from batch_stitch_generate.mjs) and produces
stitch_designs.jsonl with {uuid, design_brief, image_url}.

Usage:
    python extract_stitch_design.py \
        --input stitch_results.jsonl \
        --output stitch_designs.jsonl
"""

import argparse
import json
import re
import sys
from html.parser import HTMLParser


def _js_obj_to_json(raw: str) -> str:
    """Convert a JavaScript object literal to valid JSON."""
    # Remove trailing commas
    raw = re.sub(r',\s*([}\]])', r'\1', raw)
    # Quote unquoted keys: word chars (possibly with hyphens) followed by ':'
    raw = re.sub(r'(?<=[{,\n])\s*([a-zA-Z_][\w-]*)\s*:', r' "\1":', raw)
    return raw


def extract_tailwind_config(html: str) -> dict:
    """Extract the tailwind.config JSON from <script id="tailwind-config">."""
    m = re.search(
        r'<script\s+id="tailwind-config">\s*tailwind\.config\s*=\s*(\{.*?\})\s*</script>',
        html,
        re.DOTALL,
    )
    if not m:
        return {}
    raw = _js_obj_to_json(m.group(1))
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {}


def extract_colors(tw_config: dict) -> dict:
    """Pick the most important color tokens from the tailwind theme."""
    colors = (
        tw_config.get("theme", {}).get("extend", {}).get("colors", {})
    )
    if not colors:
        return {}

    key_roles = [
        "primary", "secondary", "tertiary", "background", "surface",
        "on-surface", "on-primary", "on-secondary", "error",
        "primary-container", "secondary-container",
    ]
    picked = {}
    for role in key_roles:
        if role in colors:
            picked[role] = colors[role]
    return picked


def extract_fonts(html: str, tw_config: dict) -> list[str]:
    """Extract font families from Google Fonts links and tailwind config."""
    fonts = set()
    for m in re.finditer(r'family=([A-Za-z+]+)', html):
        name = m.group(1).replace("+", " ")
        if "Material" not in name and "Symbols" not in name:
            fonts.add(name)

    font_family = tw_config.get("theme", {}).get("extend", {}).get("fontFamily", {})
    for role, families in font_family.items():
        if isinstance(families, list):
            for f in families:
                if "Material" not in f:
                    fonts.add(f)

    return sorted(fonts)


def extract_border_radius(tw_config: dict) -> str:
    br = tw_config.get("theme", {}).get("extend", {}).get("borderRadius", {})
    if not br:
        return ""
    default = br.get("DEFAULT", "")
    if default == "0px":
        return "sharp corners (0px radius — blocky/retro)"
    elif "999" in default or "full" in str(br.get("full", "")):
        return "fully rounded"
    else:
        return f"border-radius: {default}"


def extract_custom_css(html: str) -> list[str]:
    """Extract meaningful custom CSS class names and their visual effect."""
    effects = []
    style_blocks = re.findall(r'<style[^>]*>(.*?)</style>', html, re.DOTALL)
    for block in style_blocks:
        classes = re.findall(r'\.([a-zA-Z_][\w-]*)\s*\{([^}]+)\}', block)
        for cls_name, body in classes:
            if cls_name == "material-symbols-outlined":
                continue
            body_clean = body.strip().replace("\n", " ").replace("  ", " ")
            if len(body_clean) > 200:
                body_clean = body_clean[:200] + "..."
            effects.append(f".{cls_name}: {body_clean}")
    return effects


def extract_layout_structure(html: str) -> str:
    """Infer high-level layout from HTML semantic tags and comments."""
    parts = []

    if re.search(r'<header\b', html):
        parts.append("top header bar")
    if re.search(r'<nav\b', html):
        if "w-64" in html or "sidebar" in html.lower():
            parts.append("left sidebar navigation")
        else:
            parts.append("navigation bar")
    if re.search(r'<main\b', html):
        grid_match = re.search(r'grid[- ]cols[- ](\d+)', html)
        if grid_match:
            parts.append(f"main content with {grid_match.group(1)}-column grid")
        else:
            parts.append("main content area")
    if re.search(r'<footer\b', html):
        parts.append("bottom bar (mobile)")

    comments = re.findall(r'<!--\s*(.+?)\s*-->', html)
    section_names = [c for c in comments if len(c) < 60 and "TODO" not in c]
    if section_names:
        parts.append(f"sections: {', '.join(section_names[:6])}")

    return " + ".join(parts) if parts else "single-page layout"


def extract_title(html: str) -> str:
    m = re.search(r'<title>(.+?)</title>', html)
    return m.group(1).strip() if m else ""


def build_design_brief(html: str, image_url: str = "") -> str:
    """Build a compact ~300-500 token design brief from Stitch HTML."""
    tw_config = extract_tailwind_config(html)
    colors = extract_colors(tw_config)
    fonts = extract_fonts(html, tw_config)
    radius = extract_border_radius(tw_config)
    css_effects = extract_custom_css(html)
    layout = extract_layout_structure(html)
    title = extract_title(html)

    lines = ["===== DESIGN REFERENCE (generated by Stitch) ====="]

    if title:
        lines.append(f"TITLE: {title}")

    if colors:
        color_str = ", ".join(f"{k}: {v}" for k, v in colors.items())
        lines.append(f"COLOR PALETTE: {color_str}")

    if fonts:
        lines.append(f"FONTS: {', '.join(fonts)}")

    if radius:
        lines.append(f"CORNERS: {radius}")

    lines.append(f"LAYOUT: {layout}")

    if css_effects:
        lines.append("CUSTOM CSS EFFECTS:")
        for eff in css_effects[:5]:
            lines.append(f"  {eff}")

    if image_url:
        lines.append(f"SCREENSHOT: {image_url}")

    lines.append(
        "\nUse this design reference for visual style inspiration "
        "(color palette, typography, layout structure, UI patterns). "
        "Adapt the aesthetic to the actual implementation technology "
        "(e.g., apply these colors in your Canvas/CSS code)."
    )
    lines.append("===== END DESIGN REFERENCE =====")

    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description="Extract design briefs from Stitch HTML")
    parser.add_argument("--input", required=True, help="stitch_results.jsonl")
    parser.add_argument("--output", default="stitch_designs.jsonl", help="Output JSONL")
    args = parser.parse_args()

    count = 0
    errors = 0
    with open(args.input, "r") as fin, open(args.output, "w") as fout:
        for line in fin:
            line = line.strip()
            if not line:
                continue
            row = json.loads(line)
            uuid = row.get("uuid", "")
            html = row.get("html_content", "")
            image_url = row.get("image_url", "")

            if not uuid:
                continue
            if row.get("error"):
                errors += 1
                fout.write(json.dumps({"uuid": uuid, "error": row["error"]}) + "\n")
                continue
            if not html:
                errors += 1
                fout.write(json.dumps({"uuid": uuid, "error": "no html_content"}) + "\n")
                continue
            if not html.strip().startswith("<!") and not html.strip().startswith("<html"):
                errors += 1
                fout.write(json.dumps({"uuid": uuid, "error": "not_html"}) + "\n")
                continue

            brief = build_design_brief(html, image_url)
            fout.write(json.dumps({
                "uuid": uuid,
                "design_brief": brief,
                "image_url": image_url,
            }, ensure_ascii=False) + "\n")
            count += 1

    print(f"Done: {count} designs extracted, {errors} errors")
    print(f"Output: {args.output}")


if __name__ == "__main__":
    main()
