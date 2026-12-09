#!/usr/bin/env bash
# plugins/*/skills/<name>/ 폴더를 각각 dist/<name>.skill (zip) 로 묶는다.
# zip 안에는 <name>/SKILL.md 형태로 폴더 하나가 최상위에 들어간다.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DIST="$ROOT/dist"
rm -rf "$DIST" && mkdir -p "$DIST"

shopt -s nullglob
for skill_dir in "$ROOT"/plugins/*/skills/*/; do
  name="$(basename "$skill_dir")"
  [ -f "$skill_dir/SKILL.md" ] || { echo "skip $name (SKILL.md 없음)"; continue; }
  (
    cd "$(dirname "$skill_dir")"
    # 재현 가능한 빌드: 정렬된 파일 목록, 타임스탬프 고정, OS 잡파일 제외
    find "$name" -type f ! -name '.DS_Store' ! -name 'Thumbs.db' -print0 \
      | sort -z \
      | xargs -0 touch -d '2020-01-01 00:00:00'
    find "$name" -type f ! -name '.DS_Store' ! -name 'Thumbs.db' | sort \
      | zip -X -q "$DIST/$name.skill" -@
  )
  echo "built dist/$name.skill ($(du -h "$DIST/$name.skill" | cut -f1))"
done
