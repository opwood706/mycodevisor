"""MVC spoke -> hexagonal + clean architecture + DDD scaffold.

Usage (from project root):
    python .claude/skills/dowadream-refactoring/scripts/scaffold.py backend/spokes/workspace/seoul
    python .claude/skills/dowadream-refactoring/scripts/scaffold.py backend/spokes/workspace/seoul --dry-run

Creates the titanic-style layer tree with class skeletons (never overwrites a
file that already has content) and prints a move plan for legacy MVC files.
It does not move, rename or delete anything.
"""

import argparse
import re
import sys
from pathlib import Path

# Layer tree modeled on backend/spokes/workspace/titanic, with its quirks fixed
# (view_model spelling, PascalCase class names, output/repository ports under ports/output).
# "{n}" is replaced with the spoke name. Folders listed here get an empty __init__.py.
PACKAGES = [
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

STUB_FILES = [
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
    "domain/entities/{n}_entity.py",
    "use_cases/dtos/{n}_input_dto.py",
    "use_cases/dtos/{n}_output_dto.py",
    "use_cases/interactors/{n}_interactors.py",
    "use_cases/ports/{n}_use_case.py",
    "use_cases/ports/input/{n}_input_port.py",
    "use_cases/ports/output/{n}_output_port.py",
    "use_cases/ports/output/{n}_repository_port.py",
]

NEW_TOP_LEVEL = {"adapter", "domain", "use_cases", "data", "__pycache__"}
IO_PATTERN = re.compile(r"read_csv|read_excel|read_json|to_csv|open\(|requests|httpx|urllib|folium|savefig|supabase")


def pascal(snake: str) -> str:
    return "".join(part.capitalize() for part in snake.split("_") if part)


def stub(class_name: str) -> str:
    return f"class {class_name}:\n    def __init__(self):\n        pass\n"


def scaffold(root: Path, name: str, dry_run: bool) -> list[tuple[str, str]]:
    results: list[tuple[str, str]] = []
    targets = [Path(p) / "__init__.py" for p in PACKAGES] + [Path(f.format(n=name)) for f in STUB_FILES]
    for rel in targets:
        path = root / rel
        is_init = rel.name == "__init__.py"
        content = "" if is_init else stub(pascal(rel.stem))
        if path.exists() and (is_init or path.stat().st_size > 0):
            results.append(("kept", rel.as_posix()))
            continue
        status = "filled" if path.exists() else "created"
        if not dry_run:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(content, encoding="utf-8", newline="\n")
        results.append((status, rel.as_posix()))
    return results


def find_anomalies(root: Path, name: str) -> list[str]:
    notes: list[str] = []
    siblings = [d.name for d in root.parent.iterdir() if d.is_dir() and d.name != name and not d.name.startswith(("_", "."))]
    for layer in ("adapter", "domain", "use_cases"):
        base = root / layer
        if not base.is_dir():
            continue
        for path in base.rglob("*.py"):
            if path.name == "__init__.py" or "__pycache__" in path.parts:
                continue
            rel = path.relative_to(root).as_posix()
            text = path.read_text(encoding="utf-8", errors="replace")
            classes = re.findall(r"^class\s+(\w+)", text, re.MULTILINE)
            expected = pascal(path.stem)
            if classes and expected not in classes:
                notes.append(f"{rel}: 클래스명 {classes} ≠ 파일명 기준 {expected}")
            foreign = [s for s in siblings if s in path.stem.split("_")]
            if foreign:
                notes.append(f"{rel}: 다른 spoke 이름({foreign[0]})이 들어간 파일명")
    if (root / "domain" / "constans").is_dir():
        notes.append("domain/constans: 오타 폴더 (domain/constants로 통합 후 삭제 검토)")
    return notes


def suggest(rel: Path, text: str) -> tuple[str, str]:
    top = rel.parts[0]
    stem = rel.stem
    if not text.strip():
        return ("(삭제 후보)", "빈 파일")
    if top == "controller":
        return (f"adapter/inbound/api/v1/router/{stem.removesuffix('_controller')}_router.py", "HTTP 엔드포인트")
    if top == "model":
        if "BaseModel" in text:
            return (f"adapter/inbound/api/v1/schema/{stem.removesuffix('_model')}_schema.py", "Pydantic API 계약 (dtos 분리 검토)")
        return (f"domain/entities/{stem.removesuffix('_model')}_entity.py", "도메인 모델")
    if top == "service":
        target = f"use_cases/interactors/{stem.removesuffix('_service')}_interactors.py"
        if IO_PATTERN.search(text):
            return (target, "I/O 포함: 파일·외부 접근은 adapter/outbound/repositories + output port로 분리")
        return (target, "유스케이스 로직")
    if top in ("strategy", "strategies"):
        return (f"domain/strategies/{rel.name}", "도메인 전략")
    return ("(확인 필요)", f"titanic에 대응 계층 없음: {top}/")


def move_plan(root: Path) -> list[tuple[str, str, str, str]]:
    rows: list[tuple[str, str, str, str]] = []
    for path in sorted(root.rglob("*.py")):
        rel = path.relative_to(root)
        if len(rel.parts) < 2 or rel.parts[0] in NEW_TOP_LEVEL or path.name == "__init__.py" or "__pycache__" in rel.parts:
            continue
        target, reason = suggest(rel, path.read_text(encoding="utf-8", errors="replace"))
        conflict = "대상 존재" if not target.startswith("(") and (root / target).exists() and (root / target).stat().st_size > 70 else ""
        rows.append((rel.as_posix(), target, reason, conflict))
    return rows


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("spoke_dir", help="예: backend/spokes/workspace/seoul")
    parser.add_argument("--name", help="spoke 이름 (기본: 폴더명)")
    parser.add_argument("--dry-run", action="store_true", help="파일을 만들지 않고 결과만 출력")
    args = parser.parse_args()

    root = Path(args.spoke_dir)
    if not root.is_dir():
        print(f"ERROR: 폴더가 없습니다: {root}")
        return 1
    name = args.name or root.name
    if not re.fullmatch(r"[a-z][a-z0-9_]*", name):
        print(f"ERROR: spoke 이름은 snake_case 영문이어야 합니다: {name}")
        return 1

    print(f"# scaffold: {root.as_posix()} (name={name}){' [dry-run]' if args.dry_run else ''}\n")
    results = scaffold(root, name, args.dry_run)
    for status in ("created", "filled", "kept"):
        items = [p for s, p in results if s == status]
        print(f"## {status} ({len(items)})")
        for p in items if status != "kept" else []:
            print(f"  {p}")
    print()

    notes = find_anomalies(root, name)
    print(f"## 확인 필요 ({len(notes)})")
    for n in notes:
        print(f"  {n}")
    print()

    rows = move_plan(root)
    print(f"## 이동 계획 ({len(rows)}) — 실행하지 않음, 승인 후 진행")
    print("| 기존 파일 | 제안 위치 | 이유 | 비고 |")
    print("|---|---|---|---|")
    for row in rows:
        print("| " + " | ".join(row) + " |")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
