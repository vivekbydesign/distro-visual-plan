#!/usr/bin/env python3
"""Merge a Distro Visual Plan extension into an existing plan.json."""

import argparse
import json
import re
import sys
from pathlib import Path


ALLOWED_BLOCKS = {"prose", "metrics", "cards", "checklist", "table", "ui"}
ALLOWED_PLACEMENTS = {
    "after:problem",
    "after:evidence",
    "after:success",
    "after:solution",
    "after:screens",
    "after:architecture",
    "after:steps",
    "after:evals",
    "before:questions",
    "end",
}


def load_json(path):
    try:
        return json.loads(path.read_text())
    except (OSError, json.JSONDecodeError) as error:
        sys.exit(f"error: could not read {path}: {error}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--plan", required=True)
    parser.add_argument("--extension", required=True)
    args = parser.parse_args()

    plan_path = Path(args.plan).expanduser().resolve()
    extension_path = Path(args.extension).expanduser().resolve()
    plan = load_json(plan_path)
    extension = load_json(extension_path)

    extension_id = extension.get("id", "")
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", extension_id):
        sys.exit("error: extension id must contain lowercase letters, numbers, and hyphens")
    if not extension.get("title"):
        sys.exit("error: extension title is required")
    if extension.get("placement", "end") not in ALLOWED_PLACEMENTS:
        sys.exit("error: unsupported extension placement")
    blocks = extension.get("blocks")
    if not isinstance(blocks, list) or not blocks:
        sys.exit("error: extension blocks must be a non-empty array")
    invalid = [block.get("type") for block in blocks if block.get("type") not in ALLOWED_BLOCKS]
    if invalid:
        sys.exit(f"error: unsupported extension block types: {', '.join(map(str, invalid))}")

    extensions = plan.setdefault("extensions", [])
    extensions[:] = [item for item in extensions if item.get("id") != extension_id]
    extensions.append(extension)
    plan_path.write_text(json.dumps(plan, indent=2) + "\n")
    print(f"Added extension '{extension_id}' to {plan_path}")


if __name__ == "__main__":
    main()
