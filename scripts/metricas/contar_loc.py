#!/usr/bin/env python3
"""
Conteo reproducible de lineas logicas de codigo fuente (MET-009: Cleanroom vs resto).
Excluye lineas vacias, comentarios de linea (//) y bloques (/* ... */).
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path


def count_logical_lines(file_path: Path) -> int:
    count = 0
    in_block = False
    for raw in file_path.read_text(encoding="utf-8", errors="ignore").splitlines():
        line = raw.strip()
        if not line:
            continue
        if in_block:
            if "*/" in line:
                in_block = False
            continue
        if line.startswith("/*"):
            if "*/" not in line:
                in_block = True
            continue
        if line.startswith("//") or line.startswith("*"):
            continue
        count += 1
    return count


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--repo-root", type=Path, default=Path("."))
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()

    root = args.repo_root.resolve()
    cleanroom_dir = root / "apps" / "api" / "src" / "administrations" / "cleanroom"
    source_roots = [
        root / "packages" / "shared" / "src",
        root / "apps" / "api" / "src",
        root / "apps" / "mobile" / "src",
        root / "apps" / "web" / "src",
    ]

    cleanroom_loc = 0
    rest_loc = 0
    exts = {".ts", ".tsx", ".js", ".mjs"}

    for base in source_roots:
        if not base.exists():
            continue
        for f in base.rglob("*"):
            if not f.is_file() or f.suffix not in exts:
                continue
            if "__tests__" in f.parts or ".spec." in f.name or ".test." in f.name:
                continue
            loc = count_logical_lines(f)
            if cleanroom_dir in f.parents:
                cleanroom_loc += loc
            else:
                rest_loc += loc

    mobile_app = root / "apps" / "mobile" / "App.tsx"
    if mobile_app.is_file():
        rest_loc += count_logical_lines(mobile_app)

    result = {
        "cleanroom_scope": "apps/api/src/administrations/cleanroom/",
        "cleanroom_loc": cleanroom_loc,
        "rest_loc": rest_loc,
        "total_loc": cleanroom_loc + rest_loc,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
