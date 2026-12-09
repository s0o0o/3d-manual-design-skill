// 슬러시메이커 N2J1-91 · 3D 매뉴얼 데이터
// 기능(function) → 단계(step) 구조. 각 단계는 target(조작 대상), action(click|hold|drag),
// camera(프리셋), dur(설명 듣기 재생 시간), set(시작 시 즉시 적용), to(애니메이션 목표 상태)를 가진다.

export const PRODUCT = {
  brand: 'SLUSHY Lab',
  name: 'SLUSHY MAKER',
  model: 'N2J1-91',
  tagline: '집에서 즐기는 카페 슬러시,',
};

export const CATEGORIES = [
  { id: 'all', label: 'ALL', icon: 'all' },
  { id: 'use', label: '사용', icon: 'use' },
  { id: 'care', label: '관리', icon: 'care' },
  { id: 'info', label: '안내', icon: 'info' },
];

// 기본 상태 (완전 조립, 전원 꺼짐)
export const BASE_STATE = {
  tray: 1, screw: 1, container: 1, latch: 1, lid: 0, handle: 0,
  liquid: 0, frost: 0, liquidKind: 'slush', pour: 0, cup: 0, cupFill: 0,
  plug: 1, power: 'off', mode: null, hard: 6, lock: false, temp: 24, err: null,
  spin: 0, wipe: 0, cloth: 0, explode: 0, labels: null,
};

export const FUNCTIONS = [
  {
    id: 'assembly', cat: 'use', icon: 'assembly',
    sub: '처음 사용 전, 부품을 순서대로 끼워요',
    title: '제품 조립하기',
    summary: '물받이 · 회전 스큐류 · 컨테이너를 순서대로 조립해요.',
    advice: '회전 스큐류 없이 작동하면 조작 패널에 E1 오류가 표시되고\n기기가 보호 모드로 작동하지 않아요.',
    init: { tray: 0, screw: 0, container: 0, latch: 0, plug: 0 },
    steps: [
      { id: 'n1', title: '물받이 설치', instruction: '물받이를 본체 앞쪽 하단에 밀어 넣어 설치합니다.',
        hint: '물받이를 선택해 본체 쪽으로 밀어 넣어 주세요.', target: ['trayBase', 'trayGrate'], action: 'click',
        camera: 'tray', dur: 1.6, to: { tray: 1 } },
      { id: 'n2', title: '스큐류 설치', instruction: '회전 스큐류를 냉각 드럼에 끼워 끝까지 밀어 넣습니다.',
        hint: '회전 스큐류를 선택해 냉각 드럼에 끼워 주세요.', target: ['screw'], action: 'click',
        camera: 'drum', dur: 2.0, to: { screw: 1 } },
      { id: 'n3', title: '컨테이너 장착', instruction: '잠금 래치를 올린 상태에서 음료 컨테이너를 본체에 밀어 장착합니다.',
        hint: '컨테이너를 선택해 본체에 끼워 주세요.', target: ['container', 'containerSeal', 'lid', 'spout', 'handle'], action: 'click',
        camera: 'side', dur: 2.2, to: { container: 1 } },
      { id: 'n4', title: '잠금 래치 고정', instruction: '양쪽 잠금 래치를 다시 돌려 내려서 컨테이너를 단단히 고정합니다.',
        hint: '잠금 래치를 선택해 아래로 내려 주세요.', target: ['latchL', 'latchR'], action: 'click',
        camera: 'latch', dur: 1.6, to: { latch: 1 } },
    ],
  },
  {
    id: 'power', cat: 'use', icon: 'power',
    sub: '전원을 연결하고 대기 모드로 진입해요',
    title: '전원 켜기 & 대기 모드',
    summary: '전원 버튼을 누르면 모든 기능 키가 켜지는 대기 모드가 돼요.',
    advice: '양쪽 측면과 후면은 벽에서 최소 10cm 이상 떨어뜨려\n통풍구가 막히지 않게 설치해 주세요.',
    init: { plug: 0 },
    steps: [
      { id: 'n1', title: '플러그 연결', instruction: '전원 플러그를 콘센트에 꽂으면 우측 상단 전원 스위치가 깜빡입니다.',
        hint: '본체 뒤쪽의 전원선을 선택해 연결해 주세요.', target: ['cord'], action: 'click',
        camera: 'back', dur: 1.4, to: { plug: 1 }, after: { power: 'blink' } },
      { id: 'n2', title: '전원 켜기', instruction: '전원 스위치를 터치하면 기능 키와 경도 표시등이 켜지며 대기 모드로 진입합니다.',
        hint: '조작 패널의 전원 버튼을 눌러 주세요.', target: 'btn:power', action: 'click',
        camera: 'panel', dur: 1.2, set: { power: 'blink' }, after: { power: 'standby' } },
      { id: 'n3', title: '대기 모드 확인', instruction: '대기 모드에서는 모든 스위치가 켜지고, 원하는 음료와 경도를 선택할 수 있습니다.',
        hint: '켜진 기능 버튼 중 아무 음료 버튼이나 눌러 보세요.', target: 'btn:modes', action: 'click',
        camera: 'panel', dur: 1.6, set: { power: 'standby' }, after: { power: 'ready', mode: 'slush' } },
    ],
  },
  {
    id: 'make', cat: 'use', icon: 'slush',
    sub: '원료를 넣고 모드를 골라 슬러시 완성',
    title: '슬러시 만들기',
    summary: '원료 투입 → 모드 선택 → 경도 조절 → 시작 → 출수 순서로 진행해요.',
    advice: '원료는 최소(MIN) 표시선 이상, 최대(MAX) 표시선 이하로 넣어 주세요.\n설탕 함량이 부족하면 부드러운 슬러시 대신 거친 얼음이 돼요.',
    init: { power: 'standby' },
    steps: [
      { id: 'n1', title: '원료 투입', instruction: '음료 투입구 뚜껑을 열고 준비한 원료를 MIN~MAX 표시선 사이까지 붓습니다.',
        hint: '컨테이너 위쪽의 음료 투입구를 선택해 원료를 부어 주세요.', target: ['lid'], action: 'click',
        camera: 'top', dur: 3.4, set: { liquidKind: 'slush' }, to: { lid: 1, pour: 1, liquid: 0.72 }, after: { lid: 0, pour: 0 } },
      { id: 'n2', title: '모드 선택', instruction: '원하는 음료 버튼을 누르면 선택한 버튼과 동작 버튼이 깜빡이며 동작 대기 상태가 됩니다.',
        hint: '조작 패널에서 Slush 버튼을 눌러 주세요.', target: 'btn:slush', action: 'click',
        camera: 'panel', dur: 1.2, after: { power: 'ready', mode: 'slush' } },
      { id: 'n3', title: '경도 조절', instruction: '질감(경도) 조절 버튼으로 부드러움을 조절합니다. 조절하지 않으면 기본 경도로 작동합니다.',
        hint: '아래쪽 눈꽃(경도 증가) 버튼을 눌러 주세요.', target: 'btn:hardUp', action: 'click',
        camera: 'panel', dur: 1.2, after: { hard: 7 } },
      { id: 'n4', title: '제조 시작', instruction: '시작 버튼을 터치하면 냉각과 교반이 시작되고, 5초 후 어린이 보호 잠금이 자동으로 켜집니다.',
        hint: '시작/일시정지 버튼을 눌러 주세요.', target: 'btn:start', action: 'click',
        camera: 'run', dur: 5.0, set: { power: 'run', spin: 1 }, to: { frost: 1, temp: -2 }, after: { lock: true } },
      { id: 'n5', title: '슬러시 출수', instruction: '컵을 물받이 위에 놓고 출수 손잡이를 아래로 당기면 슬러시가 나옵니다.',
        hint: '출수 손잡이를 아래로 끌어 당겨 주세요.', target: ['handle'], action: 'drag',
        camera: 'dispense', dur: 3.2, set: { cup: 1 }, to: { handle: 1, cupFill: 1, liquid: 0.55 }, after: { handle: 0 } },
    ],
  },
  {
    id: 'lock', cat: 'use', icon: 'lock',
    sub: '작동 중 모드를 바꾸고 싶을 때',
    title: '어린이 잠금 & 모드 변경',
    summary: '작동 5초 후 켜지는 어린이 보호 잠금을 해제하고 모드를 바꿔요.',
    advice: '보호자 없이 어린이 혼자 사용하지 않도록 해 주세요.',
    init: { power: 'run', mode: 'slush', lock: true, liquid: 0.7, frost: 0.6, temp: 1, spin: 1 },
    steps: [
      { id: 'n1', title: '잠금 해제', instruction: '잠금 버튼을 약 1.5초 동안 길게 터치하면 어린이 보호 잠금이 해제됩니다.',
        hint: '잠금 버튼을 1.5초 동안 길게 눌러 주세요.', target: 'btn:lock', action: 'hold',
        camera: 'panel', dur: 1.8, after: { lock: false } },
      { id: 'n2', title: '일시 정지', instruction: '시작/일시정지 버튼을 터치해 현재 모드를 일시 정지합니다.',
        hint: '시작/일시정지 버튼을 눌러 주세요.', target: 'btn:start', action: 'click',
        camera: 'panel', dur: 1.2, after: { power: 'paused', spin: 0 } },
      { id: 'n3', title: '다른 모드 선택', instruction: '바꾸고 싶은 기능 버튼을 터치합니다. 각 모드마다 경도를 다시 조절할 수 있습니다.',
        hint: 'Milk shake 버튼을 눌러 주세요.', target: 'btn:milkshake', action: 'click',
        camera: 'panel', dur: 1.2, after: { power: 'ready', mode: 'milkshake' } },
      { id: 'n4', title: '다시 시작', instruction: '시작 버튼을 터치하면 선택한 모드로 다시 작동합니다.',
        hint: '시작/일시정지 버튼을 눌러 주세요.', target: 'btn:start', action: 'click',
        camera: 'panel', dur: 1.2, after: { power: 'run', spin: 1 } },
    ],
  },
  {
    id: 'rinse', cat: 'care', icon: 'rinse',
    sub: '사용 후 자동 세척 기능으로 헹궈요',
    title: '자동 세척 (Rinse)',
    summary: '세척 기능은 냉각 없이 교반하며 컨테이너 내부를 헹궈요.',
    advice: '냉각 드럼에 얼음이 남아 있다면, 얼음이 모두 없어질 때까지\n세척 과정을 반복해 주세요.',
    init: { power: 'standby', liquid: 0.3, frost: 0.8, temp: 2 },
    steps: [
      { id: 'n1', title: '남은 음료 배출', instruction: '컵을 물받이에 놓고 출수 손잡이를 당겨 컨테이너에 남은 음료를 모두 빼냅니다.',
        hint: '출수 손잡이를 아래로 끌어 당겨 주세요.', target: ['handle'], action: 'drag',
        camera: 'dispense', dur: 2.6, set: { cup: 1, cupFill: 0 }, to: { handle: 1, liquid: 0, cupFill: 0.7 }, after: { handle: 0, cup: 0, cupFill: 0 } },
      { id: 'n2', title: '따뜻한 물 채우기', instruction: '컨테이너 최대 수위선(MAX)까지 따뜻한 물을 채웁니다.',
        hint: '음료 투입구를 선택해 물을 부어 주세요.', target: ['lid'], action: 'click',
        camera: 'top', dur: 3.0, set: { liquidKind: 'water', frost: 0 }, to: { lid: 1, pour: 1, liquid: 0.95, temp: 24 }, after: { lid: 0, pour: 0 } },
      { id: 'n3', title: '세척 시작', instruction: '대기 모드에서 Rinse(청소) 버튼을 누르면 교반기가 회전하며 내부를 세척합니다. 20분 후 자동으로 멈춥니다.',
        hint: '조작 패널의 Rinse 버튼을 눌러 주세요.', target: 'btn:rinse', action: 'click',
        camera: 'run', dur: 3.0, set: { power: 'run', mode: 'rinse', spin: 1 }, after: { spin: 0, power: 'standby', mode: null } },
      { id: 'n4', title: '물 배출', instruction: '컵을 놓고 물을 천천히 배출합니다. 이 과정을 두 번 반복합니다.',
        hint: '출수 손잡이를 아래로 끌어 당겨 주세요.', target: ['handle'], action: 'drag',
        camera: 'dispense', dur: 2.6, set: { cup: 1, cupFill: 0 }, to: { handle: 1, liquid: 0, cupFill: 0.85 }, after: { handle: 0, cup: 0, cupFill: 0 } },
      { id: 'n5', title: '전원 끄기', instruction: '전원 버튼을 터치해 기기를 OFF 상태로 전환합니다.',
        hint: '전원 버튼을 눌러 주세요.', target: 'btn:power', action: 'click',
        camera: 'panel', dur: 1.0, after: { power: 'off' } },
    ],
  },
  {
    id: 'clean', cat: 'care', icon: 'clean',
    sub: '부품을 분리해 구석구석 세척해요',
    title: '분해 및 세척',
    summary: '자동 세척 후 부품을 분리해 물로 세척하고 잘 말려 주세요.',
    advice: '80℃ 이상의 뜨거운 물로 세척하는 것은 피해 주세요.\n분리가 불가능한 본체는 물 세척하지 마세요.',
    init: { power: 'off' },
    steps: [
      { id: 'n1', title: '잠금 해제', instruction: '양쪽 면의 잠금 핸들을 위로 올려 컨테이너 고정을 풉니다.',
        hint: '잠금 래치를 선택해 위로 올려 주세요.', target: ['latchL', 'latchR'], action: 'click',
        camera: 'latch', dur: 1.6, to: { latch: 0 } },
      { id: 'n2', title: '컨테이너 분리', instruction: '음료 컨테이너를 앞쪽으로 당겨 본체에서 분리합니다.',
        hint: '컨테이너를 선택해 앞으로 빼 주세요.', target: ['container', 'containerSeal', 'lid', 'spout', 'handle'], action: 'click',
        camera: 'side', dur: 2.0, to: { container: 0 } },
      { id: 'n3', title: '스큐류 분리', instruction: '회전 스큐류를 앞으로 당겨 냉각 드럼에서 빼냅니다.',
        hint: '회전 스큐류를 선택해 빼 주세요.', target: ['screw'], action: 'click',
        camera: 'drum', dur: 1.8, to: { screw: 0 } },
      { id: 'n4', title: '물받이 분리', instruction: '물받이를 앞으로 당겨 분리합니다. 분리한 부품은 모두 물로 세척할 수 있습니다.',
        hint: '물받이를 선택해 빼 주세요.', target: ['trayBase', 'trayGrate'], action: 'click',
        camera: 'tray', dur: 1.4, to: { tray: 0 } },
      { id: 'n5', title: '냉각 드럼 닦기', instruction: '냉각 드럼과 본체는 부드러운 천으로 닦은 뒤 마른 상태로 유지합니다.',
        hint: '냉각 드럼 위를 좌우로 문질러 닦아 주세요.', target: ['drum'], action: 'drag',
        camera: 'drum', dur: 3.0, set: { cloth: 1 }, to: { wipe: 1 }, after: { cloth: 0 } },
    ],
  },
  {
    id: 'parts', cat: 'info', icon: 'parts',
    sub: '각 부분의 이름과 역할을 알아봐요',
    title: '구성품 살펴보기',
    summary: '슬러시메이커의 12가지 구성 요소를 3D로 확인해요.',
    advice: '제품에 포함된 액세서리와 부품만 사용해 주세요.',
    init: { power: 'off' },
    steps: [
      { id: 'n1', title: '컨테이너', instruction: '출수 손잡이 · 음료 투입구 · 외부 컨테이너로 이루어진 상부입니다.',
        hint: '빛나는 컨테이너를 선택해 보세요.', target: ['container', 'containerSeal', 'lid', 'spout', 'handle'], action: 'click',
        camera: 'side', dur: 2.0, set: { labels: 'top' } },
      { id: 'n2', title: '조작 패널 · 물받이', instruction: '앞면에는 조작 패널과 분리형 물받이, 측면에는 공기 흡입구가 있습니다.',
        hint: '물받이를 선택해 보세요.', target: ['trayBase', 'trayGrate'], action: 'click',
        camera: 'front', dur: 2.0, set: { labels: 'front' }, to: { tray: 0.55 }, after: { tray: 1 } },
      { id: 'n3', title: '후면', instruction: '후면에는 공기 배출구와 전원선이 있습니다. 벽에서 10cm 이상 띄워 통풍구가 막히지 않게 해 주세요.',
        hint: '전원선을 선택해 보세요.', target: ['cord'], action: 'click',
        camera: 'back', dur: 1.6, set: { labels: 'back' } },
      { id: 'n4', title: '내부 구조', instruction: '잠금 장치를 풀고 컨테이너를 분리하면 회전 스큐류와 냉각 드럼이 보입니다.',
        hint: '컨테이너를 선택해 분리해 보세요.', target: ['container', 'containerSeal', 'lid', 'spout', 'handle'], action: 'click',
        camera: 'drum', dur: 2.4, set: { labels: 'inner' }, to: { latch: 0, container: 0 } },
    ],
  },
  {
    id: 'error', cat: 'info', icon: 'error',
    sub: 'E1 · E2 · E3 표시가 나타났을 때',
    title: '에러 코드 해결',
    summary: '조작 패널에 표시되는 에러 코드별 원인과 해결 방법이에요.',
    advice: '혼합물이 너무 단단해져 모터가 멈추는 것은 모터 보호 기능에 의한\n정상 현상이에요. 경도를 낮추거나 원료를 확인해 주세요.',
    init: { power: 'standby', err: 'E1', latch: 0, container: 0.82 },
    steps: [
      { id: 'n1', title: 'E1 · 조립 불량', instruction: 'E1은 컨테이너 버킷이 완전히 조립되지 않았을 때 표시됩니다. 컨테이너를 제대로 조립해 주세요.',
        hint: '컨테이너를 선택해 끝까지 밀어 넣어 주세요.', target: ['container', 'containerSeal', 'lid', 'spout', 'handle'], action: 'click',
        camera: 'side', dur: 2.0, to: { container: 1, latch: 1 }, after: { err: null } },
      { id: 'n2', title: 'E2 · 모터 이상', instruction: 'E2는 모터 이상 작동 시 표시됩니다. 전원을 끄고 다시 켜서 재동작해 주세요.',
        hint: '전원 버튼을 눌러 전원을 꺼 주세요.', target: 'btn:power', action: 'click',
        camera: 'panel', dur: 1.4, set: { err: 'E2' }, after: { err: null, power: 'off' } },
      { id: 'n3', title: 'E3 · 온도 센서', instruction: 'E3는 냉각 온도 센서 이상입니다. 사용을 멈추고 고객센터(070-7589-7675)로 A/S를 요청해 주세요.',
        hint: '전원 버튼을 눌러 전원을 꺼 주세요.', target: 'btn:power', action: 'click',
        camera: 'panel', dur: 1.4, set: { err: 'E3', power: 'standby' }, after: { err: null, power: 'off' } },
    ],
  },
];

// 3D와 연결되지 않은 안내 시트 (홈 목록 '안내' 탭 + 더보기 메뉴)
export const SHEETS = [
  { id: 'guide', cat: 'info', icon: 'guide', sub: '설탕 · 알코올 함량과 질감', title: '원재료 가이드' },
  { id: 'safety', cat: 'info', icon: 'safety', sub: '사용 전 꼭 읽어 주세요', title: '안전 주의사항' },
  { id: 'warranty', cat: 'info', icon: 'warranty', sub: '무상 보증 · 고객센터', title: '제품 보증' },
];

export const SHEET_HTML = {
  guide: `
    <h3>원재료에 따른 질감</h3>
    <table>
      <tr><th>질감</th><th>경도</th><th>사용 원재료</th></tr>
      <tr><td>얼음 음료</td><td>30% 슬러시</td><td>설탕 가미 음료 · 탄산 · 알코올 음료</td></tr>
      <tr><td>소프트 아이스크림</td><td>60% 슬러시</td><td>설탕 가미 음료 · 탄산 · 알코올 음료</td></tr>
      <tr><td>스무디</td><td>100% 슬러시</td><td>유제품 또는 크림 베이스 음료</td></tr>
    </table>
    <h3>설탕 함량 기준</h3>
    <p>설탕 함량이 부족하면 부드럽고 크리미한 슬러시가 아닌 거친 얼음 상태로 만들어집니다. 음료의 영양 성분표에서 아래 최소 함량을 확인해 주세요.</p>
    <table>
      <tr><th>투입 원재료</th><th>최소 설탕 함량</th></tr>
      <tr><td>240 ml</td><td>14.5 g</td></tr>
      <tr><td>355 ml</td><td>21.5 g</td></tr>
      <tr><td>590 ml</td><td>35.5 g</td></tr>
    </table>
    <ul>
      <li>아이스크림을 만들 때는 최소 6%의 설탕이 포함되어야 합니다.</li>
      <li>설탕 대체 감미료는 슬러시 제조에 도움이 되지 않을 수 있습니다.</li>
    </ul>
    <h3>알코올 함량 기준</h3>
    <p>아이스와인, 각종 주류와 맥주 등은 알코올 함량이 <b>2.8% ~ 16%</b> 사이여야 합니다. 영양 성분표에서 알코올 함량을 확인해 주세요.</p>
    <h3>사용 가능한 레시피</h3>
    <p>슬러시 · 슬러시 주스 · 알코올 첨가 슬러시 · 프라페 · 밀크셰이크 · 차가운 음료 · 탄산음료</p>`,
  safety: `
    <div class="warn"><b>경고</b> 가연성 냉매가 사용되었으니 화구와 멀리 두세요. 냉매 배관을 뚫거나 충격을 가하지 마세요. 손상된 냉매 배관은 폐기하거나 A/S를 요청해 주세요.</div>
    <ol>
      <li>모든 구성품 목록을 확인하고 장비가 안전하게 작동하는지 확인합니다.</li>
      <li>전원 코드는 음식물과 닿을 수 있으니 항상 청결하게 유지합니다.</li>
      <li>전선이나 플러그가 손상되었거나 기기가 오작동 · 파손된 경우 작동하지 말고 서비스 센터에 수리를 요청하세요.</li>
      <li>장비나 전선이 난방 기기 및 주방 화구에 닿지 않도록 합니다.</li>
      <li>보호자 없이 어린이 혼자 사용하지 마세요.</li>
      <li>제품에 포함된 액세서리와 부품만 사용하고, 작동 중에는 손 · 머리카락 · 옷이 용기에 닿지 않게 하세요.</li>
      <li>측면 · 후면 통풍구가 막히지 않도록 벽에서 최소 10cm 이상 떨어뜨려 설치합니다.</li>
      <li>냉매 회로를 손상시키지 마세요.</li>
      <li>작동 중인 기계에 냉동 과일, 냉동 채소, 얼음을 넣지 마세요.</li>
      <li>뜨거운 재료를 넣지 마세요.</li>
      <li>직사광선을 피하고, 평평하며 열원에서 멀리 떨어진 곳에 설치합니다.</li>
    </ol>
    <p class="muted">실내 · 가정용으로만 사용하세요. 가스레인지 등 화구와 가까이 두지 마세요.</p>`,
  warranty: `
    <h3>보증 기간</h3>
    <table>
      <tr><td>제품 전체</td><td>구입일로부터 1년 무상 보증</td></tr>
      <tr><td>압축기(컴프레서)</td><td>3년 무상 수리</td></tr>
    </table>
    <h3>유상 수리 대상</h3>
    <ol>
      <li>소비자의 부적절한 사용 · 유지 관리 · 보관으로 인한 손상</li>
      <li>당사 지정 서비스 센터가 아닌 곳에서 분해하여 발생한 손상</li>
      <li>제품 · 보증서 · 송장 내용의 불일치 또는 변경</li>
      <li>불가항력으로 인한 손상</li>
      <li>보증 기간 만료</li>
    </ol>
    <h3>고객 센터</h3>
    <p class="big">070-7589-7675</p>
    <p class="muted">수입원 (주)웨이트론코리아 · 경기도 안양시 동안구 학의로 282 금강펜테리움 IT타워 A동 205호<br>제조사 ZHEJIANG AIDEWO ELECTRONIC TECHNOLOGY CO.,LTD.</p>`,
};

// 구성품 라벨 (PDF 4페이지 번호 체계)
export const PART_LABELS = {
  top: [
    { n: 1, name: '출수 손잡이', at: [0, 1.75, 2.05] },
    { n: 2, name: '음료 투입구', at: [0, 1.95, 0.1] },
    { n: 3, name: '외부 컨테이너', at: [0.72, 1.2, 1.2] },
  ],
  inner: [
    { n: 4, name: '회전 스큐류', at: [0.5, 1.05, 1.1] },
    { n: 5, name: '냉각 드럼', at: [0.3, 1.1, -0.2] },
    { n: 6, name: '잠금 장치', at: [0.86, 1.35, -0.5] },
  ],
  front: [
    { n: 8, name: '조작 패널', at: [0.45, -0.55, 1.22] },
    { n: 9, name: '물받이', at: [0.6, -1.86, 1.9] },
    { n: 10, name: '공기 흡입구', at: [0.86, -1.0, -0.5] },
  ],
  back: [
    { n: 7, name: '공기 배출구 (상단)', at: [0, 1.0, -2.05] },
    { n: 11, name: '전원선', at: [0.15, -1.75, -2.6] },
    { n: 12, name: '공기 배출구 (하단)', at: [-0.3, -1.0, -2.05] },
  ],
};
