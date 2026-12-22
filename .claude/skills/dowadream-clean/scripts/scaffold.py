"""Hexagonal + clean architecture + DDD scaffold for a new feature folder.

Usage (from project root, after creating the feature folder yourself):
    python .claude/skills/dowadream-clean/scripts/scaffold.py backend/spokes/abc
    python .claude/skills/dowadream-clean/scripts/scaffold.py backend/spokes/abc --dry-run

Pattern taken from backend/spokes/workspace/titanic and seoul (the folders both share).
Every folder gets an __init__.py. Every other file gets a class named after the file
(abc_input_dto.py -> class AbcInputDto) with a default __init__.
Files that already have content are never overwritten.
"""

import argparse
import re
import sys
from pathlib import Path

# Folders shared by titanic and seoul. Each one gets an __init__.py.
FOLDERS = [
    "",
    "adapter",
    "adapter/inbound",
    "adapter/inbound/agent",
    "adapter/inbound/api",
    "adapter/inbound/api/v1",
    "adapter/inbound/api/v1/presenter",
    "adapter/inbound/api/v1/router",
    "adapter/inbound/api/v1/schema",
    "adapter/inbound/api/v1/view_model",
    "adapter/outbound",
    "adapter/outbound/mappers",
    "adapter/outbound/orm",
    "adapter/outbound/repositories",
    "domain",
    "domain/constants",
    "domain/entities",
    "domain/strategies",
    "domain/vos",
    "use_cases",
    "use_cases/dtos",
    "use_cases/interactors",
    "use_cases/ports",
    "use_cases/ports/input",
    "use_cases/ports/output",
]

# "{n}" is replaced with the feature name.
FILES = [
    "adapter/inbound/agent/{n}_agent_controller.py",
    "adapter/inbound/agent/{n}_agent_presenter.py",
    "adapter/inbound/agent/{n}_intent_keywords.py",
    "adapter/inbound/api/v1/presenter/{n}_presenter.py",
    "adapter/inbound/api/v1/router/{n}_router.py",
    "adapter/inbound/api/v1/schema/{n}_schema.py",
    "adapter/inbound/api/v1/view_model/{n}_view_model.py",
    "adapter/outbound/mappers/{n}_mapper.py",
    "adapter/outbound/orm/{n}_orm.py",
    "adapter/outbound/repositories/supabase_{n}_repository.py",
    "domain/constants/{n}_constants.py",
    "domain/entities/{n}_entity.py",
    "domain/strategies/{n}_strategy.py",
    "domain/vos/{n}_vo.py",
    "use_cases/dtos/{n}_input_dto.py",
    "use_cases/dtos/{n}_output_dto.py",
    "use_cases/interactors/{n}_interactors.py",
    "use_cases/ports/{n}_use_case.py",
    "use_cases/ports/input/{n}_input_port.py",
    "use_cases/ports/output/{n}_output_port.py",
    "use_cases/ports/output/{n}_repository_port.py",
]


def pascal(snake: str) -> str:
    return "".join(part.capitalize() for part in snake.split("_") if part)


def class_stub(file_stem: str) -> str:
    return f"class {pascal(file_stem)}:\n    def __init__(self):\n        pass\n"


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("feature_dir", help="예: backend/spokes/abc (미리 만들어 둔 폴더)")
    parser.add_argument("--dry-run", action="store_true", help="파일을 만들지 않고 결과만 출력")
    args = parser.parse_args()

    root = Path(args.feature_dir)
    if not root.is_dir():
        print(f"ERROR: 폴더가 없습니다. 먼저 기능 폴더를 만드세요: {root}")
        return 1
    name = root.resolve().name
    if not re.fullmatch(r"[a-z][a-z0-9_]*", name):
        print(f"ERROR: 폴더 이름은 snake_case 영문이어야 합니다: {name}")
        return 1

    targets: list[tuple[Path, str]] = [(Path(f) / "__init__.py", "") for f in FOLDERS]
    targets += [(Path(f.format(n=name)), class_stub(Path(f.format(n=name)).stem)) for f in FILES]

    created: list[str] = []
    filled: list[str] = []
    kept: list[str] = []
    for rel, content in targets:
        path = root / rel
        if path.exists() and (not content or path.stat().st_size > 0):
            kept.append(rel.as_posix())
            continue
        (filled if path.exists() else created).append(rel.as_posix())
        if not args.dry_run:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(content, encoding="utf-8", newline="\n")

    print(f"# scaffold: {root.as_posix()} (name={name}){' [dry-run]' if args.dry_run else ''}")
    for label, items in (("created", created), ("filled", filled), ("kept", kept)):
        print(f"\n## {label} ({len(items)})")
        for item in items:
            print(f"  {item}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
