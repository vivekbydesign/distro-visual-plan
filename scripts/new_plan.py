#!/usr/bin/env python3
"""Generate a local Distro Visual Plan folder from JSON content."""

import argparse
import json
import re
import shutil
import sys
from pathlib import Path


SKILL_DIR = Path(__file__).resolve().parent.parent
RENDERER_DIST = SKILL_DIR / "renderer" / "dist"
REQUIRED = ("title", "status", "objective", "sample_data")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--slug", required=True)
    parser.add_argument("--content", required=True)
    parser.add_argument("--out-dir", default="plans")
    args = parser.parse_args()

    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", args.slug):
        sys.exit("error: slug must contain lowercase letters, numbers, and hyphens")

    content_path = Path(args.content).expanduser().resolve()
    if not content_path.is_file():
        sys.exit(f"error: content file not found: {content_path}")

    try:
        plan = json.loads(content_path.read_text())
    except json.JSONDecodeError as error:
        sys.exit(f"error: invalid JSON: {error}")

    missing = [field for field in REQUIRED if not plan.get(field)]
    if missing:
        sys.exit(f"error: missing required fields: {', '.join(missing)}")
    sample_data = plan["sample_data"]
    if (
        not isinstance(sample_data, dict)
        or sample_data.get("source") not in {"Synthetic", "Anonymized", "User-provided"}
        or not sample_data.get("summary")
        or not isinstance(sample_data.get("records"), list)
        or not sample_data["records"]
    ):
        sys.exit(
            "error: sample_data requires source, summary, and at least one "
            "representative record"
        )

    if not (RENDERER_DIST / "index.html").is_file():
        sys.exit(
            "error: renderer is not built; run "
            f"'cd {SKILL_DIR / 'renderer'} && npm install && npm run build'"
        )

    output = Path(args.out_dir).expanduser().resolve() / args.slug
    output.mkdir(parents=True, exist_ok=True)
    for child in RENDERER_DIST.iterdir():
        target = output / child.name
        if child.is_dir():
            shutil.copytree(child, target, dirs_exist_ok=True)
        else:
            shutil.copyfile(child, target)
    (output / "plan.json").write_text(json.dumps(plan, indent=2) + "\n")
    context = {
        "plan_dir": str(output),
        "plan_file": str(output / "plan.json"),
        "comments_file": str(output / "comments.json"),
        "source_content": str(content_path),
        "slug": args.slug,
        "out_dir": str(Path(args.out_dir).expanduser().resolve()),
        "generator": str(SKILL_DIR / "scripts" / "new_plan.py"),
    }
    (output / "plan-context.json").write_text(json.dumps(context, indent=2) + "\n")

    comments = output / "comments.json"
    if not comments.exists():
        comments.write_text("[]\n")

    print(f"Plan written to {output}")
    print(f"Serve with: python3 {SKILL_DIR / 'scripts' / 'server.py'} {output}")


if __name__ == "__main__":
    main()
