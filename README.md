# 3D 매뉴얼 디자인 스킬 (`3d-manual-design`)

제품 3D 인터랙티브 웹 매뉴얼(three.js)의 UI/UX를 설계·제작할 때 쓰는 Claude 스킬입니다.
화면 구조, 디자인 토큰, 컴포넌트, 설명 듣기/직접 해보기 인터랙션, 3D 연출, 음성 안내, 검수 기준과
바로 쓸 수 있는 HTML/CSS/JS 템플릿을 담고 있습니다.

이 저장소 하나로 세 가지 방식의 배포를 관리합니다.

| 쓰는 곳 | 방법 |
|---|---|
| **Claude Code** | 플러그인 마켓플레이스로 설치 |
| **Claude 앱 (claude.ai / 데스크톱)** | GitHub Actions가 만든 `.skill` 파일을 업로드 |
| **직접 복사** | `plugins/3d-manual-design/skills/3d-manual-design/` 폴더를 `~/.claude/skills/`에 복사 |

---

## 저장소 구조

```
.
├── .claude-plugin/
│   └── marketplace.json          # Claude Code 마켓플레이스 정의
├── plugins/
│   └── 3d-manual-design/
│       ├── .claude-plugin/
│       │   └── plugin.json       # 플러그인 메타데이터 (버전의 기준)
│       └── skills/
│           └── 3d-manual-design/ # ← 스킬 원본 (여기만 고치면 됨)
│               ├── SKILL.md
│               ├── references/   # 단계별 상세 가이드 6종
│               └── assets/template/  # 시작 템플릿 (index.html, style.css, …)
├── scripts/
│   ├── validate.py               # 프론트매터·JSON·버전 검사
│   └── build-skill.sh            # dist/<name>.skill 빌드
├── .github/workflows/
│   └── build-skill.yml           # 검사 → 빌드 → 아티팩트/릴리스 업로드
└── README.md
```

---

## 설치

### Claude Code (플러그인 마켓플레이스)

```bash
# 마켓플레이스 추가 s0o0o 계정의 비공개 저장소
/plugin marketplace add s0o0o/3d-manual-design-skill

# 플러그인 설치
/plugin install 3d-manual-design@interual-design-skills
```

비공개 저장소라면 로컬에 GitHub 인증(`gh auth login` 또는 SSH 키)이 되어 있어야 합니다.
업데이트는 `/plugin marketplace update interual-design-skills`.

팀 전체에 자동으로 깔리게 하려면 프로젝트의 `.claude/settings.json`에 추가합니다.

```json
{
  "extraKnownMarketplaces": {
    "interual-design-skills": {
      "source": { "source": "github", "repo": "s0o0o/3d-manual-design-skill" }
    }
  },
  "enabledPlugins": {
    "3d-manual-design@interual-design-skills": true
  }
}
```

### Claude 앱 (`.skill` 파일)

1. 저장소의 **Releases**에서 최신 `3d-manual-design.skill`을 받습니다.
   (main 브랜치 빌드는 **Actions → 최근 실행 → Artifacts → `skill-packages`**에도 있습니다.)
2. Claude 앱의 스킬 설정에서 파일을 업로드합니다. 같은 이름의 스킬이 있으면 새 버전으로 바뀝니다.

---

## 수정 · 릴리스 흐름

1. `plugins/3d-manual-design/skills/3d-manual-design/` 안의 파일을 고칩니다.
2. 로컬에서 확인합니다.
   ```bash
   python3 scripts/validate.py
   bash scripts/build-skill.sh    # → dist/3d-manual-design.skill
   ```
3. PR을 올리면 Actions가 검사와 빌드를 돌립니다.
4. 릴리스할 때는 **버전 두 곳**을 같이 올립니다.
   - `plugins/3d-manual-design/.claude-plugin/plugin.json` → `version`
   - `.claude-plugin/marketplace.json` → `plugins[0].version`
5. 태그를 푸시하면 GitHub Release에 `.skill` 파일이 첨부됩니다.
   ```bash
   git tag v1.1.0 && git push origin v1.1.0
   ```
   태그와 `plugin.json` 버전이 다르면 빌드가 실패합니다.

### 검사 항목 (`validate.py`)

- `SKILL.md` 프론트매터의 `name`이 폴더명과 같고, 64자 이하 kebab-case인지
- `description`이 1~1024자이고 꺾쇠 괄호(`<`, `>`)가 없는지
- `plugin.json` / `marketplace.json`이 올바른 JSON이고 이름·버전이 일치하는지
- 태그 빌드일 때 태그 버전이 `plugin.json` 버전과 같은지

---

## 스킬 추가하기

같은 마켓플레이스에 다른 스킬을 더 넣으려면:

- **같은 플러그인에 묶기:** `plugins/3d-manual-design/skills/<새-스킬>/SKILL.md` 추가
- **별도 플러그인으로:** `plugins/<새-플러그인>/` 을 같은 구조로 만들고 `marketplace.json`의 `plugins` 배열에 항목 추가

빌드 스크립트는 `plugins/*/skills/*/`를 모두 찾아 각각 `.skill` 파일로 만듭니다.
