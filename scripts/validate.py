#!/usr/bin/env python3
"""스킬/플러그인/마켓플레이스 설정을 검사한다.

검사 항목
- 모든 skills/*/SKILL.md 프론트매터: name(폴더명과 일치, kebab-case, 64자 이하),
  description(1~1024자, 꺾쇠 괄호 금지)
- plugin.json, marketplace.json 이 올바른 JSON이고 버전이 서로 일치
- 태그 빌드일 때(GITHUB_REF_TYPE=tag) 태그 vX.Y.Z 가 plugin.json 버전과 일치
"""
import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
errors: list[str] = []


def err(msg: str) -> None:
    errors.append(msg)
    print(f"::error::{msg}")


def parse_frontmatter(text: str) -> dict:
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n", text, re.S)
    if not m:
        return {}
    data = {}
    for line in m.group(1).splitlines():
        if ":" in line and not line.startswith((" ", "\t")):
            k, v = line.split(":", 1)
            data[k.strip()] = v.strip().strip('"').strip("'")
    return data


def load_json(path: Path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception as e:  # noqa: BLE001
        err(f"{path.relative_to(ROOT)}: JSON 파싱 실패 ({e})")
        return None


market = load_json(ROOT / ".claude-plugin" / "marketplace.json")
if market is None:
    sys.exit(1)

for entry in market.get("plugins", []):
    pdir = (ROOT / entry["source"]).resolve()
    pjson = load_json(pdir / ".claude-plugin" / "plugin.json")
    if pjson is None:
        continue
    if pjson.get("name") != entry.get("name"):
        err(f"{entry['name']}: marketplace 이름과 plugin.json 이름이 다름")
    if entry.get("version") and pjson.get("version") != entry["version"]:
        err(f"{entry['name']}: 버전 불일치 (marketplace {entry['version']} / plugin {pjson.get('version')})")

    skills = sorted((pdir / "skills").glob("*/SKILL.md"))
    if not skills:
        err(f"{entry['name']}: skills/*/SKILL.md 가 없음")
    for sk in skills:
        rel = sk.relative_to(ROOT)
        fm = parse_frontmatter(sk.read_text(encoding="utf-8"))
        name, desc = fm.get("name", ""), fm.get("description", "")
        if not name:
            err(f"{rel}: name 없음")
        elif name != sk.parent.name:
            err(f"{rel}: name '{name}' 이 폴더명 '{sk.parent.name}' 과 다름")
        elif not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", name) or len(name) > 64:
            err(f"{rel}: name 은 64자 이하 kebab-case 여야 함")
        if not desc:
            err(f"{rel}: description 없음")
        elif len(desc) > 1024:
            err(f"{rel}: description 이 1024자를 넘음 ({len(desc)})")
        elif "<" in desc or ">" in desc:
            err(f"{rel}: description 에 꺾쇠 괄호(<, >)를 쓸 수 없음")
        print(f"OK  {rel}  (name={name}, description {len(desc)}자)")

    if os.environ.get("GITHUB_REF_TYPE") == "tag":
        tag = os.environ.get("GITHUB_REF_NAME", "")
        if tag.lstrip("v") != pjson.get("version"):
            err(f"태그 {tag} 와 plugin.json 버전 {pjson.get('version')} 이 다름")

if errors:
    print(f"\n검사 실패: {len(errors)}건")
    sys.exit(1)
print("\n검사 통과")
