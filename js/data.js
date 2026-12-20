// 레마 노트 (모바일) - 기본 자료: 전례색·종이색·매일 체크 6종
'use strict';

// 교회력 절기색 (전례색) — 대림절·사순절·고난주간 보라, 성탄·부활 금색, 주현·성령강림·창조 초록
const SEASON_COLORS = {
  '대림절': '#5b3f8c',
  '성탄절': '#c9a227',
  '주현절': '#2e7d4f',
  '사순절': '#5b3f8c',
  '고난주간': '#8b1e2d',
  '부활절': '#c9a227',
  '성령강림절': '#c0392b',
  '창조절': '#2e7d4f',
  '평상절': '#2e7d4f'
};

// 종이색 (바탕 테마) — paper: 속지, grid: 모눈/줄, frame: 장정, accent: 강조, soft: 옅은 강조
const BG_THEMES = {
  '아이보리': { paper: '#fbf8f1', grid: '#e6ddcc', frame: '#6b4a34', accent: '#2f6b4f', soft: '#e2efe6' },
  '크림': { paper: '#fbf6e9', grid: '#ece3cc', frame: '#4a3b2a', accent: '#8a5a2b', soft: '#f1e6d4' },
  '하늘': { paper: '#eef5fa', grid: '#d4e4ef', frame: '#23415a', accent: '#2f6f9f', soft: '#dbe8f2' },
  '벚꽃': { paper: '#fcf1f3', grid: '#f0d8de', frame: '#5a2f3d', accent: '#a2405a', soft: '#f5dde3' },
  '흰종이': { paper: '#ffffff', grid: '#ececec', frame: '#2b2b2b', accent: '#3b4a5c', soft: '#e8ecf0' },
  '회색': { paper: '#f1f1ef', grid: '#dddcd7', frame: '#3a3a38', accent: '#4a5a6a', soft: '#e5e8ea' },
  '연두': { paper: '#f4f7ec', grid: '#dfe8cf', frame: '#2f4a3a', accent: '#2e7d4f', soft: '#dcebd9' }
};

// v1.2.20: 버튼·포인트 색상 4종 — 계절에 따라 고른다 (settings.btnColor, 기본 'navy')
// accent: 진한 버튼색(--btn-soft-accent) · active: 누를 때 · ink: 버튼 글씨 · soft: 연동 하이라이트(--sky-soft) · softActive: 하이라이트 누를 때
const BTN_COLORS = {
  navy:  { label: '네이비', accent: '#011337', active: '#0b2558', ink: '#ffffff', soft: '#e4effb', softActive: '#d3e5f8' },
  green: { label: '그린',   accent: '#004D33', active: '#003825', ink: '#ffffff', soft: '#e4ece8', softActive: '#d6e2dc' }, // v1.2.22: 더 진한 딥 그린·차분한 세이지 하이라이트
  red:   { label: '레드',   accent: '#7E1924', active: '#65131c', ink: '#ffffff', soft: '#f7e7e9', softActive: '#efd5d9' },
  brown: { label: '브라운', accent: '#5A3E36', active: '#47302a', ink: '#ffffff', soft: '#f2ebe5', softActive: '#e6dcd3' }
};

// v1.2.31: 글씨 크기 조절(- 100% +) — settings.fontScale: 5%씩, 최소 85% ~ 최대 200%, 기본 100%
// v1.2.32: 최대 상한 130% → 200% 확장 (두 손가락 핀치 줌으로도 85~200% 조절)
// 더보기 → 테마 → 글씨 크기에서 -/+ 버튼으로 조절하고 가운데 % 배지를 누르면 100%로 돌아온다.
// html의 data-font-scale·--font-scale로 앱 전체 글씨(본문·입력창·설교노트·기도·꿈·일정·팝업)를 조절한다.
const FONT_SCALE_MIN = 85, FONT_SCALE_MAX = 200, FONT_SCALE_STEP = 5, FONT_SCALE_DEFAULT = 100;
function clampFontScale(v) {
  if (v == null || v === '' || !isFinite(Number(v))) return FONT_SCALE_DEFAULT;
  const snapped = Math.round(Number(v) / FONT_SCALE_STEP) * FONT_SCALE_STEP;
  return Math.max(FONT_SCALE_MIN, Math.min(FONT_SCALE_MAX, snapped));
}

// 매일 체크 6종 — 앞의 다섯은 원탭 체크, 마지막 수면시간은 시간(0.5시간 단위)까지 기록
// v1.2.9: 여섯째 '다이어트' 추가 (18시 이후 금식 — hint는 툴팁·읽어주기용)
// v1.2.11: 더보기 → 일일 체크 항목 관리에서 기본 항목을 숨기거나 새 항목을 추가할 수 있다 (기본값은 그대로)
const ROUTINE_ITEMS = [
  { key: 'move', label: '움직이기', short: '움직', icon: '🏃', color: '#c0392b' },
  { key: 'bible', label: '말씀먹기', short: '말씀먹기', icon: '📖', color: '#2471a3' }, // v1.2.12: '성경' → '말씀먹기'
  { key: 'prayer', label: '동행하기', short: '동행하기', icon: '🙏', color: '#6b3fa0' }, // v1.2.12: '기도' → '동행하기'
  { key: 'vitamin', label: '영양제', short: '영양', icon: '💊', color: '#d68910' },
  { key: 'sleep', label: '수면시간', short: '수면', icon: '😴', color: '#17a589', type: 'sleep' },
  { key: 'diet', label: '다이어트', short: '다이어트', icon: '🥗', color: '#2e8b57', hint: '18시 이후 금식' }
];

// v1.2.11: 직접 추가하는 체크 항목에 돌아가며 쓸 색과 이모지 프리셋
const ROUTINE_COLORS = ['#b3372b', '#2f6f9f', '#6b3fa0', '#c07a12', '#17a589', '#2e8b57', '#a2405a', '#8e44ad', '#d35400', '#16a085', '#7a5600', '#3b4a5c'];
const ROUTINE_EMOJI_PRESETS = ['📚', '🚶', '💧', '✍️', '☕', '🧹', '🎵', '🌱', '🧘', '📝', '🍎', '🙏'];
const ROUTINE_MAX_ITEMS = 20;
