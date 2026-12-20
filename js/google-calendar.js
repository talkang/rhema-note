// 레마 노트 - 구글 캘린더 일정 (공유·배포용: 내장 일정 없음)
// 사용자가 '더보기 → 내 구글 캘린더 연결'에서 자기 Google 캘린더 .ics 파일을 불러와 자기 일정으로 쓸 수 있습니다.
'use strict';

const GOOGLE_CALENDAR_SOURCE = '구글 캘린더';
const GOOGLE_CALENDAR_RANGE = { first: '2000-01-01', last: '2099-12-31' };
const GOOGLE_CALENDAR_RAW = [];

// 구글 캘린더 일정을 앱 일정 형식으로 바꿈 (내장 일정이 없으므로 빈 목록)
const GoogleCalendar = (() => {
  const events = [];
  const byDate = {};
  return { all: events, on: (k) => byDate[k] || [], covers: (k) => k >= GOOGLE_CALENDAR_RANGE.first && k <= GOOGLE_CALENDAR_RANGE.last };
})();
