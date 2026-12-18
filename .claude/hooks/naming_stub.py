"""Write naming-convention class stubs into new, empty .py files under backend/.

Follows .claude/rules/naming-convention.md. A file counts as new when git
reports it as untracked, so files that already existed are never touched.

Run without arguments (as a Claude Code hook) to check once.
Run with --watch to keep checking every 0.5 seconds, so a file created in the
editor is filled in right away.
"""
import json
import os
import subprocess
import sys
import time
from pathlib import Path

PROJECT_DIR = Path(os.environ.get("CLAUDE_PROJECT_DIR") or Path(__file__).resolve().parents[2])
WATCH_INTERVAL_SECONDS = 0.5


def stub_new_files():
    git_result = subprocess.run(
        ["git", "status", "--porcelain=v1", "-z", "--untracked-files=all", "--", "backend"],
        cwd=PROJECT_DIR,
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    if git_result.returncode != 0:
        return []

    stubbed_files = []
    for entry in git_result.stdout.split("\0"):
        if not entry.startswith("?? "):
            continue
        relative_path = entry[3:]
        file_path = PROJECT_DIR / relative_path
        file_name = file_path.name
        if not file_name.endswith(".py") or file_name == "__init__.py" or file_name.endswith("_controller.py"):
            continue
        if not file_path.is_file() or file_path.stat().st_size != 0:
            continue
        class_name = "".join(part[:1].upper() + part[1:] for part in file_path.stem.split("_") if part)
        if not class_name.isidentifier():
            continue
        file_path.write_text(f"class {class_name}:\n    def __init__(self):\n        pass\n", encoding="utf-8")
        stubbed_files.append(f"{relative_path} -> {class_name}")
    return stubbed_files


if __name__ == "__main__":
    if "--watch" in sys.argv:
        print(f"naming-convention watcher: watching {PROJECT_DIR / 'backend'}", flush=True)
        while True:
            for stubbed_file in stub_new_files():
                print(f"stubbed {stubbed_file}", flush=True)
            time.sleep(WATCH_INTERVAL_SECONDS)
    else:
        stubbed_files = stub_new_files()
        if stubbed_files:
            print(json.dumps({"systemMessage": "naming-convention stub: " + ", ".join(stubbed_files)}, ensure_ascii=False))
