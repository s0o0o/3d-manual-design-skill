# 콘텐츠 정리 · 데이터 구조

## 제품 설정 (제품마다 하나)
```js
export const PRODUCT = {
  brand: 'SLUSHY Lab', name: 'SLUSHY MAKER', model: 'N2J1-91',
  tagline: '집에서 즐기는 카페 슬러시,',
  archetypes: ['operate', 'maintain', 'troubleshoot', 'info'],   // archetypes.md
  theme: 'dark-stage',                                          // theming.md 프리셋
};
export const CATEGORIES = [ { id: 'all', label: 'ALL', icon: 'all' }, … ];  // 유형에서 만든 탭
```

## PDF → 기능 목록
1. 각 장을 유형(조작·조립·설치·유지관리·문제해결·안내)에 배정하고 카테고리 탭으로 묶는다
2. 순서가 있는 절차 = **3D 기능**, 표·주의사항·보증 = **안내 시트**(모달)
3. 기능 하나는 3~6단계. 더 길면 두 기능으로 나눈다
4. 구성품 번호 그림이 있으면 "구성품 살펴보기" 기능으로 만들고, 번호 라벨을 3D 좌표에 붙인다
5. 에러 코드 표가 있으면 코드마다 한 단계 (패널에 코드 표시 → 해결 동작)

## 기능 데이터
```js
{
  id: 'make', cat: 'use', icon: 'slush',
  sub: '원료를 넣고 모드를 골라 슬러시 완성',     // 카드 부제
  title: '슬러시 만들기',
  summary: '원료 투입 → 모드 선택 → … 순서로 진행해요.',  // 팝업 제목 + 음성
  advice: '원료는 MIN 이상, MAX 이하로 …',          // 주의 사항
  init: { power: 'standby' },                       // 기본 상태에 덮어쓸 시작 상태
  steps: [
    { id: 'n1', title: '원료 투입',
      instruction: '음료 투입구 뚜껑을 열고 …를 붓습니다.',  // 설명 듣기
      hint: '컨테이너 위쪽의 음료 투입구를 선택해 …',        // 직접 해보기
      target: ['lid'],            // 부품 키 배열 또는 'btn:start' (패널 버튼), 'btn:modes'(여러 버튼 중 아무거나)
      action: 'click',            // click | hold | drag
      camera: 'top',              // 카메라 프리셋 이름
      dur: 3.4,                   // 애니메이션 초
      // look: true,              // 누를 곳 없는 확인 단계: 손 가이드 없음, 음성 끝나면 자동 진행 (U23)
      set: { liquidKind: 'slush' }, to: { lid: 1, pour: 1, liquid: 0.72 }, after: { lid: 0, pour: 0 } },
  ],
}
```

### 유형별 추가 필드
```js
// 조립형 단계
{ …, action: 'insert', parts: [{ id: 'P3', name: '선반', qty: 1 }], tools: ['driver'], snapTo: [x, y, z] }
{ …, action: 'fasten', targets: ['screw1', 'screw2', 'screw3', 'screw4'] }   // 전부 클릭
// 조립형 기능의 첫 단계: 부품 확인
{ id: 'parts-check', action: 'check', set: { layout: 'inventory' } }
// 설치형
{ …, action: 'place', zone: { center: [x, y, z], radius: 0.2 }, dims: [{ from: [..], to: [..], label: '10cm 이상' }] }
// 유지관리형 기능
{ id: 'filter', cycle: '6개월마다', … }
// 문제해결형 기능
{ id: 'error', picker: [{ code: 'E1', title: '조립 불량', steps: ['n1'] }, …] }
```

## 안내 시트
```js
{ id: 'guide', cat: 'info', icon: 'guide', sub: '설탕 · 알코올 함량과 질감', title: '원재료 가이드' }
// 내용은 SHEET_HTML[id] (h3, table, ol/ul, .warn, .muted, .big 정도만 사용)
```

## 부품 라벨
```js
PART_LABELS = { top: [{ n: 1, name: '출수 손잡이', at: [x, y, z] }, …], inner: […], front: […], back: […] }
// 단계의 set: { labels: 'top' } 으로 표시
```

## 딥링크
`index.html#make` (설명 듣기), `index.html#make/try` (직접 해보기)

## 기능 종류 (design-rules U14~U16)
```js
{ id: 'parts', kind: 'tour', ... steps: [
  { title: '전원 터치부', instruction: '…', target: ['keyPower'], camera: 'touchP', dur: 2.0,
    label: { name: '전원 터치부', part: 'keyPower' } },   // 이름표: 부품 경계 상자 중심에 하나
] }
{ id: 'principle', kind: 'flow', ... steps: [{ title: '흡입', label: { name: '고정식 필터', part: 'filter' }, … }] }
// kind 없음 = 절차형(설명 듣기 + 직접 해보기)
// 안내 문서: SHEETS의 cat은 'doc' — 홈 패널 아래 '안내 문서'에만 나온다
```
엔진 구현 예: 헬로키티 공기청정기 매뉴얼 `js/app.js`(`renderSteps`의 tour/flow 분기, 둘러보기 모델 탭 이동, `#docs`), `viewer.partAnchor()`.

