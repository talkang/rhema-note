// 레마 노트 (모바일 PWA) — 서비스 워커: 오프라인 캐시
'use strict';

const VERSION = 'rhema-note-v1.2.98';
// 캐시 이름에 개정 번호를 붙인다 (같은 버전으로 다시 올릴 때 옛 캐시와 확실히 갈라 새로 받게)
// v1.2.18: 구글 드라이브 자동 동기화(js/sync.js 추가) · 주요 액션 버튼 #011337 · 기도 탭 활성 필터 #011337 — 새 버전이므로 r1
// v1.2.19: 오늘의 체크 헤더(✓·0/6)를 아이콘 타일 폭(36px)에 맞춰 가운데 정렬 — ✓ 왼쪽 끝이 이모티콘 박스 왼쪽 시작선과 일치
// v1.2.19: 같은 버전에 이어 넣은 수정(주간 체크표 색·하단 탭 색·체크 배지 제거·날씨 이모지 크기·만다라트 핵심 칸 색)이 캐시에 남지 않도록 r5로 올림
// v1.2.20: 버튼·포인트 색상 4종(계절별 네이비·그린·레드·브라운) + 연동 하이라이트(--sky-soft) · 구글 일정 칩/행 연동 · 동기화 반영 시 테마 즉시 적용 — 새 버전이므로 r1
// v1.2.21: 3번째 글꼴 '연필체'(나눔바른펜, jsDelivr CDN) 추가 · CSP style-src/font-src에 https://cdn.jsdelivr.net 허용 — 새 버전이므로 r1
// v1.2.22: 그린 테마 색 보정 — 진한 딥 그린 #004D33(누를 때 #003825) · 차분한 세이지 하이라이트 #e4ece8(누를 때 #d6e2dc) — 새 버전이므로 r1
// v1.2.23: '연필체'를 나눔바른펜 → 개구체(Gaegu, Google Fonts 400·700)로 교체 · CSP style-src/font-src를 fonts.googleapis.com·fonts.gstatic.com으로 변경 — 새 버전이므로 r1
// v1.2.24: '연필체'를 주소미체(Jusomi, 원작자 무료·상업적 이용 가능)로 교체하고 fonts/Jusomi.woff2를 앱에 내장(Google Fonts 링크 제거, CSP style-src/font-src는 'self'만) — ASSETS에 Jusomi.woff2 추가 · 새 버전이므로 r1
// v1.2.25: 미니 달력 오늘/선택 날짜 동그라미(.dm-day.sel) — 고정 형광 노랑(#f4e842·#c9a000) → 고른 버튼색(var(--btn-soft-accent)) 테두리·숫자로 연동(네이비·딥 그린·레드·브라운·다크 #f4e842) — 새 버전이므로 r1
// v1.2.26: 미니 달력 오늘 동그라미(.dm-day.sel) — v1.2.25의 버튼색 연동을 되돌려 형광 노랑 복원(라이트 #f4e842 테두리 + #c9a000 그림자, 다크 0 0 8px rgba(244,232,66,.35)). 주간 하이라이트 띠(.dm-week.this-week)는 var(--sky-soft) 연동 유지 — 새 버전이므로 r1
// v1.2.27: 오늘 화면 디데이 배지(.dday-badge) — 연베이지(#f7ecc8/#7a5600)·금색 today를 형광 노랑(#f4e842) 바탕 + 진한 글씨(#1c1a14, 다크 #171c18)로 강조(테두리 #e5d825). 지난 디데이(.past)는 은은하게 유지 — 새 버전이므로 r1
// v1.2.28: 미니 달력 탭 → 달력 → 월간 이동 · 날짜를 누르면 일정 추가(오늘 큰 날짜·주간 왼쪽 날짜·월간 선택 날짜 한 번 더·체크표 요일 헤더·상세 날짜 헤더) · 더보기 → 내 구글 캘린더 연결(.ics 불러오기·3단계 안내·기본 내장 캘린더 표시 켜기/끄기·내 .ics 일정 개수/지우기) — 새 버전이므로 r1
// v1.2.29: 하단 7탭(설교 탭 추가 · 펼친 성경 선 아이콘) · 설교노트 탭(일자·본문·설교자·제목·긴 내용·적용/깨달은 점 박스, 검색, 읽기/수정/삭제 창) · 달력 월간 점·상세·주간 행 & 오늘 화면 설교 카드 연동 · 꿈 기록도 날짜로 달력(월간 점·상세·주간 행)과 연결(Store.dreamsOn · DreamView.openView) · js/views-sermon.js 추가 · 빠른 입력 ＋ 설교노트 쓰기 — 새 버전이므로 r1
// v1.2.30: 태블릿·가로 화면 꽉 찬 레이아웃 — 760px 이상 앱 폭 제한(max-width 540px) 해제·종이색 전체 배경·탭바 100% + 아이콘 820px 가운데·날짜 카드 확대·오늘 체크 가로 타일 · 900px 이상 오늘 2단(일일 기록·체크 | 토라포션·일정·할 일)·설교/기도/꿈/회의록/더보기 2열 · 960px 이상 달력 왼쪽 달력 | 오른쪽 선택 날짜 상세 2단 — 모바일(390·360px) 레이아웃 변경 없음(display:contents) · 새 버전이므로 r1
// v1.2.31: 모든 팝업(모달) 입력창·강조 색상 테마 연동 — 모달 입력창 평소 옅은 테마 틴트(color-mix 45%)·포커스 var(--sky-soft) · 설교노트/꿈 읽기·쓰기 강조 박스(.sf-apply-box·.sv-apply·.sc-apply·.si-apply)와 절기 안내(.tp-fest) 금색 고정 → var(--sky-soft)·var(--btn-soft-accent) · 적용 textarea 포커스 덮어쓰기 수정 · input[type=password] 포함 · 다크 구글 배지 하드코딩 남청 제거 — 새 버전이므로 r1
// v1.2.31(추가): 글씨 크기 조절(− 100% ＋) — 더보기 → 테마 → 글씨 크기 · settings.fontScale(85~130, 5% 단위, 기본 100) · html data-font-scale·--font-scale · css 모든 font-size calc(Npx * var(--font-scale, 1)) (상단바·탭바·날짜 카드 고정) — 새 버전이므로 r1
// v1.2.33: 더보기 → 📖 토라포션 성경 본문 (내 성경 TXT 불러오기 · 기본 본문으로 되돌리기 · js/torah-bible.js 추가 · IndexedDB 저장) — 새 버전이므로 r1
// v1.2.32: 글씨 크기 최대 130% → 200% 확장 · 두 손가락 핀치 줌(어디서든 85~200% 실시간 조절·손 뗄 때 저장·토스트 1회) · 고배율(150~200%) 레이아웃 넘침 보정 · body touch-action pan-x pan-y로 브라우저 기본 핀치 확대 차단 — 새 버전이므로 r1
// v1.2.34: 설교노트 표시 순서 통일(오늘·설교 탭·달력 상세·주간 행·읽기 창 — 1줄 본문 → 2줄 제목 (설교자 이름)) · 돌아보기 진행 막대 테마색 통일 · 오늘의 체크 헤더(✓ n/m) → 돌아보기 이동 — 새 버전이므로 r1
// v1.2.36: 할 일 A·B·C 커스텀 드롭다운(A · 매우중요 / B · 중요 / C · 보통 · 테마 팝오버 · 바깥/ESC 닫힘 · 화살표 키) · A>B>C 배지·버튼을 테마 버튼색에 맞춤(다크 포함) · 오늘 큰 날짜 ＋ 힌트 삭제 · 달력 → 주간 날짜·빈 칸·요일 헤더 클릭 시 일정 추가(일정 칩은 상세/고치기) — 새 버전이므로 r1
// v1.2.37: 감사·오늘 기록 입력칸 공간 확보(최소 3~4줄 + auto-resize · 수입·지출과 여유 간격) · 더보기 → 🙏 감사 모아보기(일자별 감사 기록·전체/이번 달·검색·날짜로 이동) · 토라포션 '이번 주 안식일' 표기 삭제 — 새 버전이므로 r1
// v1.2.35: 수면시간 😴 아이콘·시간 배지 누르면 수면시간 선택 창(SleepPicker) — 7.0h 기본값 · 빠른 선택 칩 즉시 저장 · −/＋ 0.5시간 · '기록 지우기(체크 해제)' · 주간 체크표 수면 칸도 같은 창 · 오늘 화면 하단 여유(padding-bottom 56px) — 새 버전이므로 r1
// v1.2.38: 뒤로가기(Back) 종료 확인 — 루트 가드 히스토리(pushState·popstate) · 열린 모달/시트/드롭다운/토라포션 본문/날씨 팝오버는 먼저 닫고 가드 복원 · 기본 화면 뒤로가기는 '레마 노트를 종료할까요?' 확인 창(취소·바깥·ESC 닫기 · 종료 history.back()) — 새 버전이므로 r1
// v1.2.39: 구글 캘린더 일정 갱신 — 2026-12-19 ~ 2028-12-31 구간을 최신 조회 1,607건으로 교체(새벽예배 · 강현주전도사/ 김승연권사 · 담임목사님 부부 보바스팀 식사 3건 추가 · 변경/삭제 0) · 모두 1,695건 — 새 버전이므로 r1
// v1.2.40: 오늘 화면 토라포션 제목 옆 날짜('12월 26일 (토)' · '오늘 · …') 삭제 · 본문 읽기 창 헤더의 날짜 표기도 삭제(주차·포션·다음 주 정보는 유지) — 새 버전이므로 r1
// v1.2.41: 상단 머리글 '오늘' 버튼을 정중앙 형광 노랑 박스+검정 글씨로 배치 · 실행 중 날짜 변경 자동 추적(syncDayRollover — 매분·visibilitychange·focus) — 새 버전이므로 r1
// v1.2.42: 상단 중앙 형광 노랑 '오늘' 버튼을 오늘 탭·오늘 날짜를 포함한 7개 탭 전체에서 항상 표시 · 탭 성격에 맞게 이동(달력 탭 유지 → 오늘 날짜·오늘 주/월, 오늘 탭 → 오늘 날짜·맨 위 스크롤, 그 외 탭 → 오늘 탭) — 새 버전이므로 r1
// v1.2.44: 수면시간 모달 설명 문구 4곳 삭제·좌우 원형 핸들 숨김·세로 높이 슬림 / 일일 체크 아이콘 28px·stroke 2 확대 — 새 버전이므로 r1
// v1.2.45: 일일 체크 — 움직이기(move)를 걷는 사람(보행자) 선 아이콘으로 교체 · 수면을 뺀 5종 아이콘 38px로 확대(수면 28px 유지·커스텀 이모지 30px) — 새 버전이므로 r1
// v1.2.46: 일일 체크 — 미선택은 얇고 흐린 회색 선(#a1a1aa·stroke-width 1.35), 선택 시 배경 역상을 없애고 아이콘 선 자체만 두껍고 진한 회색(#27272a·stroke-width 2.5)·굵은 라벨·진한 회색 수면 배지 / 연필체 글꼴을 요르망(YorMang)으로 교체(fonts/YorMang.woff2 내장, Jusomi 삭제) — 새 버전이므로 r1
// v1.2.47: 일일 체크 선택(.rt-row.on) 색을 고정 회색(#27272a) 대신 고른 버튼색 테마의 진한 색(--btn-soft-accent: 네이비·그린·레드·브라운·다크 형광 노랑)으로 — 테두리 color-mix 40% · 라벨 var(--btn-soft-accent) · 수면 배지 바탕 var(--btn-soft-accent)+글씨 var(--btn-soft-accent-ink) — 새 버전이므로 r1
// v1.2.43: 수면시간 입력 창을 전날 20:00~다음날 12:00(30분 32칸) 가로 드래그 타임라인으로 개편(sleepRange 저장, 기존 sleep 숫자 호환) · 일일 체크 기본 6종을 심플 SVG 선 아이콘으로 바꾸고 미선택 흰 바탕 / 선택 진한 회색+흰 아이콘·굵은 라벨로 대비 강화 — 새 버전이므로 r1
// v1.2.48: 할 일 중요도 A·B·C 배지의 테두리 삭제 — .code·.pri-opt-code·.pri-btn(C)의 inset box-shadow 선(--pri-c-line) 제거·border: 0 명시, 배경색·글씨색·모서리 둥글기는 유지(밝게·다크 모두) — 새 버전이므로 r1
// v1.2.49: 토라포션 카드 하단 '▸ 다음 주 · …' 안내 줄(.tp-next) 삭제 · '12주차' 배지 앞뒤 < > 버튼으로 이전·다음 주차(1~52주차 순환) 넘겨 보기 · 본문 읽기는 보고 있는 주차 · 날짜 변경/오늘 버튼 시 기본 주차 복귀 — 새 버전이므로 r1
// v1.2.50: 토라포션 주차 넘기기 버튼(.tp-nav)을 날짜 옆 스텝퍼(.dc-step)와 같은 투명 텍스트 화살표 ‹ › 로 통일 — '12주차' 배지보다 크지 않게 15px·굵기 400·22×24px · 배경 박스/테두리/그림자 없음, 누를 때만 --sky-soft · 배지 사이 gap 2px — 새 버전이므로 r1
// v1.2.51: 남아 있던 브라우저 기본 <select> 4곳(모달 양식 · 수입·지출 구분 · 회의 종류 · 만다라트 고르기)을 공용 커스텀 드롭다운(SelectDrop · .sel-dd)으로 통일 — 밝은 테마 흰색·다크 테마 어두운 카드색 배경, 내용 길이에 맞춘 좁은 폭(width: max-content · 108~260px), 현재 항목 --sky-soft 강조, 모달 안에서도 잘리지 않는 fixed 위치·위/아래 자동 배치, 바깥탭·ESC·선택 시 닫힘, ↑↓·Home·End·Enter·Space 키, hidden input change/input·.value 호환, 뒤로가기 시 드롭다운 먼저 닫기 — 새 버전이므로 r1
// v1.2.52: 기도 탭 하단 안내 문구(.ptip) 삭제 — '응답 체크칸이나 응답 기록을 누르면 …' · '응답받은 기도제목은 응답일 최신순으로 …' 줄 제거, 전용 .ptip CSS 규칙 정리 — 새 버전이므로 r1
// v1.2.54: 오늘 화면 '이 날의 설교노트' 카드 제거(설교노트는 설교 탭·달력 상세에만) · 오늘 기록(#dayNote)·감사(#grat)·기도제목 추가칸(.prayer-add)·꿈 기록(.dream-entry)·회의록(.meeting-page 입력칸)의 입력 박스 배경을 평소에도 하이라이트(--sky-soft)로 상시 유지, 포커스 시 --sky-soft-active · 하이라이트 위 플레이스홀더 또렷하게 — 새 버전이므로 r1
// v1.2.55: 달력 → 주간 왼쪽 날짜·요일 칸 아래 작은 ＋ 힌트(.wr-add) 제거 — 날짜 칸 자체를 누르면 일정 추가 창이 열리는 기능은 그대로, .wr-add CSS 규칙 정리 — 새 버전이므로 r1
// v1.2.56: 연필체 글꼴을 나눔손글씨 하나손글씨(NanumHana)로 교체(fonts/NanumHana.woff2 내장, YorMang.woff2 삭제) — 더보기 → 테마 → 글꼴 설명 문구 갱신 — 새 버전이므로 r1
// v1.2.57: 연필체 글꼴을 사용자가 고른 나눔바른펜(NanumBarunpen)으로 교체(fonts/NanumBarunpen.woff2 내장, NanumHana.woff2·LICENSE-nanum-hana.txt 정리) · zoom 1.06 → 1.00 보정 제거 · 더보기 → 테마 → 글꼴 설명 문구 갱신 — 새 버전이므로 r1
// v1.2.58: 드롭다운 메뉴 버튼의 아래 삼각형(▾) 전수 삭제 — PriDrop(.pri-btn) `B ▾`→`B` · SelectDrop(.sel-btn) 고른 항목 이름만 · .pri-caret·.sel-caret CSS 정리 · 버튼 간격·정렬 조정 — 새 버전이므로 r1
// v1.2.59: 버튼·안내문 글자 앞뒤 ＋ 기호 전수 삭제 — '＋ 추가'→'추가' · '＋ 일정'→'일정' · '＋ 설교'→'설교' · '＋ 새 설교노트'→'새 설교노트' · '＋ 새 회의'→'새 회의' · '＋ 할 일로'→'할 일로' · '＋ 더하기'→'더하기' · '＋ 꿈 기록 저장'→'꿈 기록 저장' · '＋ 항목'→'항목' · '＋ 빠른 입력'→'빠른 입력' · '＋ 설교노트 쓰기'→'설교노트 쓰기' · '＋ 기도제목 쓰기'→'기도제목 쓰기' · 달력 선택 날짜 ＋ 힌트(.madd·.sd-plus) 삭제(CSS 정리) — 새 버전이므로 r1
// v1.2.61: 달력 화살표를 날짜 가까이(가운데 정렬 · gap 18px) · 주간에서 오늘 버튼·오늘이 있는 주를 볼 때 실제 오늘 날짜 행(.wrow[data-date])을 맨 위로 스크롤(scroll-margin-top 10px) · 설교노트 검색 범위(제목+내용·제목·내용)와 지우기 × · 일치 건수(N건) · 기도 중·응답 받음 공통 검색(#pSearch)과 빈 결과 안내 — 새 버전이므로 r1
// v1.2.62: 앱 안 모든 검색 입력칸(설교 #sermonQ · 회의록 #mq · 감사 #gratSearch)을 기도제목 찾기(#pSearch)와 같은 하이라이트 톤으로 통일 — 평소 --sky-soft · 포커스 --sky-soft-active — 새 버전이므로 r1
// v1.2.63: 설교노트 검색 범위에 '설교자' 추가 — 제목+내용·제목·내용 옆 4번째 칩(data-s="preacher") · 설교자(preacher) 필드만 토큰 AND·소문자·공백 정규화 매칭 · placeholder '설교자 검색' · 빈 결과 ‘설교자’에서 검색 결과가 없습니다. — 새 버전이므로 r1
// v1.2.64: 오늘 버튼 양옆에 날짜 이동 화살표(‹ ›)를 .top-nav 한 묶음으로 · 오늘 탭 큰 날짜 카드 화살표 삭제 · 큰 날짜 '22일' + 옆에 요일 · 윗줄 '2026년 12월' · 아랫줄 '22일 화요일 ☁' — 새 버전이므로 r1
// v1.2.65: 빠른 입력 바로가기 5개(오늘의 기록·설교노트·기도제목·중보기도·회의) · 기도 분류 '중보' 추가 · 날짜 카드 아랫줄 숫자·일·요일·날씨 바닥선 한 줄 정렬 — 새 버전이므로 r1
// v1.2.66: 오늘 미니 달력 윗줄(12월 2026) 누르면 연간 캘린더 모달(‹ 2026년 › 연도 이동 · 1~12월 12개 달력 · 날짜 누르면 그 날짜 오늘 화면) · 미니 달력 날짜 숫자 누르면 그 날짜 오늘 화면 · 전체 클릭 월간 이동은 제거 — 새 버전이므로 r1
// v1.2.67: 빠른 입력창(플로팅 +)을 아래 시트 대신 화면 정중앙(가로·세로 가운데) 둥근 팝업 카드로 — UI.modal center 옵션 · .modal-back.center-modal/.modal.center-modal(16px 라운드 · padding 16px · max-height calc(100dvh - 32px) · overflow-y auto · exitpop) · 요일 표기 전수조사(일요일→주일 · 한 글자 일→주 · DOW=/D.dowName · QuickParser의 일요일 인식은 유지) — 새 버전이므로 r1
// v1.2.68: 오늘 미니 달력 맨 왼쪽에 연중 주차 숫자 열(ISO-8601 · 일~토 행의 목요일 기준 · .dm-wk 18px · 헤더 첫 칸 빈칸) · 동행하기 십자가 가로 팔을 줄여 라틴 십자가 비율(세로 18.4 · 가로 10.4 · 위 1/3 지점)로 왼쪽 30도 기울임(ROUTINE_SVGS.prayer rotate(-30 12 12)) — 새 버전이므로 r1
// v1.2.69: 눈 날씨 아이콘(Weather.ICONS.snow)을 눈결정(❄)에서 구름 아래 눈송이 점 3개(r 1.2 채운 원 · 좌우 cy 19.4 · 가운데 cy 20.6)가 내리는 선형 날씨 아이콘으로 교체(rain과 같은 구름 패스 · viewBox 24 · stroke 1.75 · currentColor) — 새 버전이므로 r1
// v1.2.70: 눈 날씨 아이콘(Weather.ICONS.snow)을 구름 아래 눈송이에서 카톡 ❄️ 같은 6갈래 눈결정으로 교체(viewBox 24 · 60도 간격 주 가지 6 · V자 chevron 2쌍 · 가운데 모임 중심 · stroke-width 2 · 둥근 끝 · currentColor는 다른 날씨 아이콘과 동일) · 미니 달력 연중 주차 숫자(.dm-wk) opacity .55로 더 흐리게 — 새 버전이므로 r1
// v1.2.71: 눈 날씨 아이콘(Weather.ICONS.snow)을 첨부 확대본(scratch/v1270-ref-zoom.png)과 같은 각도·실루엣으로 교체(viewBox 24 · 좌우 수평 0°·180° + 대각선 60°·120°·240°·300° 6갈래 · stroke-width 2.42 통통한 막대 · 막대 끝마다 둥근 삼지창 끝[가운데 연장 + ±45° 두 갈래] · V자 chevron·가운데 구멍 없음 · currentColor) · 오늘 화면 요일 글자(.dc-dow) 색을 주일·공휴일·토요일·평일 모두 기본 먹색(var(--ink))으로 통일(큰 날짜 숫자 .dc-num.hol/.sat 색은 유지) — 새 버전이므로 r1
// v1.2.72: 공유·배포용 seed()의 기본 샘플 기도제목 3개를 삭제하고 빈 목록으로 시작 · 기존 기기에 남은 미응답 기본 샘플 기도제목만 1회 정리(cleanOldSamplePrayers · meta.samplePrayersCleanedV1272) — 새 버전이므로 r1
// v1.2.73: 공유·배포용 seed()의 기본 샘플 만다라트('2026 핵심 목표')를 삭제하고 빈 목록으로 시작 · 기존 기기에 완전히 초기 샘플 상태 그대로 남은 만다라트만 1회 정리(cleanOldSampleMandals · meta.sampleMandalsCleanedV1273) · 만다라트가 없을 때 빈 상태 안내와 '만다라트 만들기' 버튼(MandalView.renderEmpty · .mandal-empty) — 새 버전이므로 r1
// v1.2.74: 오늘 미니 달력 맨 왼쪽 연중 주차를 ISO-8601(목요일)에서 교회력 기준(매년 1월 첫째 주일 = 1주차 · 주일 기준 · churchWeekNum)으로 교체 · 주간 하이라이트 띠(.dm-week.this-week)에서 주차 숫자 칸(.dm-wk)은 빼고 주~토 날짜 7칸에만 — 새 버전이므로 r1
// v1.2.75: 토라포션 5787(2026–2027) 일정 전면 재작성 — 포션 51주(단독 48 + 합본 3: 39–40 후카트–발라크 · 42–43 마토트–마쎄이 · 51–52 니짜빔–바옐레흐) + 절기 12개 = 63행(Torah Club Korea v5) · 히브리 성경 번호(괄호)는 기독교 성경 번호로 반영 · 내장 본문 재추출(7,817절) · 본문 읽기 창 토라↔하프타라↔브릿 하다샤 한 줄씩 띄움 · 브리뜨→브릿 하다샤 표기 통일 — 새 버전이므로 r1
// v1.2.77: '계획' 탭 → '회의' 탭 · 회의록에서 회의 종류 드롭다운과 '안건' 입력칸 삭제 · '결의 사항' → '결정' (저장 데이터 kind·agenda 보존 · decisions 구조 그대로) — 새 버전이므로 r1
// v1.2.78: '결정' → '결정사항' · 결정사항 담당자 칸 삭제(기존 d.who는 저장 데이터에 보존) · 회의 시간(m.time) 입력·목록 표시 추가 — 새 버전이므로 r1
// v1.2.79: 회의록 '안건'(agenda) 데이터 완전 삭제 — 예전 저장 데이터·동기화·백업의 모든 회의에서 agenda 필드를 지운다(load·applyRemote·replaceAll · kind·who 보존) — 새 버전이므로 r1
// v1.2.80: 수정·추가용 연필 아이콘(이모티콘·하단 '오늘' 탭 펜)을 좌우대칭(오른쪽 아래로 기운) 선형 연필 SVG로 전수 통일(PENCIL_ICON·PENCIL_TAB_ICON) — 새 버전이므로 r1
// v1.2.81: 만다라트를 꿈 탭의 '만다라트' 세그먼트로 이동(회의 탭은 회의록 단독) · 회의 목록 미선택 행에 은은한 카드 배경·둥근 모서리·호버/누름 피드백 — 새 버전이므로 r1
// v1.2.82: 회의 탭 상단 세그먼트 '새 회의' · '이전 회의' — 이전 회의는 검색칸 + 날짜별 한 줄 목록(12/24(목) 제목 남음 N) · 행을 누르면 전체 폭 편집 · 새 회의는 초안에 적고 저장 · 빠른 입력 '회의'는 새 회의 탭으로 연결 — 새 버전이므로 r1
// v1.2.83: 할 일 · 회의 · 꿈 이미지 자동 압축 첨부 — 긴 변 1280px · WebP(0.78, 220KB 넘으면 0.62)/JPEG(0.80, 흰 바탕) · IndexedDB('rhema-note-media') 분리 저장(글 데이터에는 images:[id] 배열만) · 썸네일 줄 + 삭제 × + 크게 보기 라이트박스 · js/images.js 추가 — 새 버전이므로 r1
// v1.2.84: 오늘 화면 날짜 카드 디데이 버튼(.dday-badge) 테두리 삭제 — .dday-badge·.today·.past 및 다크 모드 규칙 border: 0 · border-color 제거, 배경색(#f4e842 · var(--sky-soft))·글씨색·모서리(4px)·패딩 그대로 — 새 버전이므로 r1
// v1.2.86: 오늘 기록 이미지 첨부 추가(오늘 탭 '오늘 기록' 입력칸 아래 · 꿈 탭과 같은 이미지 추가 버튼·썸네일·라이트박스 · records[날짜].images ID 배열 · 날짜별 ImageUI 키 'day:YYYY-MM-DD' 전환) · 할 일 이미지 첨부 UI·표시 제거(할 일 고치기 창 이미지 영역 · 행 t-img 배지) — 새 버전이므로 r1
// v1.2.87: 수면 기록 날짜별 리셋 — 기록 없는 날짜(cur 0)에서 SleepPicker를 빈 상태(막대 0% · '선택된 시간 없음 · 0시간' · 저장 버튼 비활성)로 열고, 타임라인 끌기·빠른 선택 칩(6·7·8h)·−/＋ 누르면 즉시 선택·막대 채움 · 기록 있는 날짜는 그대로 — 새 버전이므로 r1
// v1.2.88: '오늘 기록' → '오늘의 기록' 문구 전수 통일 · 오늘 탭 '일일 기록' 헤더 '검색' 버튼 → '오늘의 기록 찾기' 가운데 팝업(검색칸 #dayRecQ · 범위 칩 전체/오늘의 기록/감사 · 날짜별 한 줄 목록 최신순 · 검색어 <mark> 강조 · 사진 N 배지 · 수입·지출 ledger 는 검색·미리보기에서 제외 · 행 누르면 그 날짜 오늘 화면으로) — 새 버전이므로 r1
// v1.2.89: 설교·회의 자동 저장 — 새 설교는 입력 즉시 초안(localStorage · '-sermon-draft')으로 보존하고 다시 열면 '임시 저장됨 · 이어 쓰는 중' 안내 + '초기화' · 기존 설교는 입력 즉시 Store 저장(닫힘·화면 숨김 때 flush) · 설교 편집 창은 바깥(딤)을 터치해도 닫히지 않음(UI.modal backdropClose:false · '취소' → '닫기') · 새 회의 초안은 localStorage('-meeting-draft')에 적는 즉시 보존(결정사항 임시 입력칸 decText·decDue 포함 · '자동 임시 저장 중' 안내) · 저장된 회의의 결정사항 임시 입력칸도 보존 · Store.flush() 추가 — 새 버전이므로 r1
// v1.2.93: 설교 탭 개편 — 상단 세그먼트 '새 설교' · '이전 설교'(기본) · '새 설교'는 페이지 본문 카드에서 바로 적는 인라인 폼(v1.2.89 초안 localStorage 공유 · '임시 저장됨 · 이어 쓰는 중' 바+초기화 · 자동 높이 · 비우기/저장 · 저장하면 '이전 설교'로 전환해 맨 위 표시) · '이전 설교'는 검색 범위 칩(#sermonQ·#sermonCount·#sermonClear)과 최신순 .sermon-list 유지(헤더 '새 설교노트' 버튼 삭제) · 설교자 placeholder '설교자 이름' · 이전 회의 카드에 날짜·시간·사진 아이콘·배지 / 제목 / 회의 내용 150자 미리보기(3줄) / 결정사항 1줄 미리보기 — 새 버전이므로 r1
// v1.2.95: 설교 입력 커서 자동 추적 — 긴 설교 입력 시 화면이 앞부분에 머물러 커서 줄이 하단 탭바·가상 키보드 뒤로 가려지던 버그 수정 · 공용 Sermon.growTA(높이 재계산 중 scrollTop 보존) · Sermon.keepCaretVisible(mirror로 실제 커서 줄 y 좌표를 재서 .topbar 아래~하단 탭바/키보드 위·모달 .mbody 안으로만 스크롤) · 새 설교 인라인(#snContent·#snApplication)과 편집 모달(#sfContent·#sfApplication) 공용 · .sermon-form overflow-anchor: none — 새 버전이므로 r1
// v1.2.96: 설교 '성경 본문' 불러오기 — '설교 내용' 라벨 줄 오른쪽 '성경 본문' 버튼 · 가운데 팝업(역본 상태 · 이번 주 토라/하프타라/브릿 하다샤 칩 · 장절 직접 입력 파서 · 장절 제목/절 번호 토글 · 미리보기 · 복사/본문에 넣기) · 커서 위치(selectionStart~selectionEnd)에 줄바꿈 정리해 삽입 · 빈 '본문' 칸 자동 채움 · 겹친 모달 맨 위만 ESC/Ctrl+Enter · TorahBible 66권 전체 절 저장 — 새 버전이므로 r1
// v1.2.98: 성경 본문 미리보기 절 번호 수정 — .sb-pline.num의 text-indent:-1.9em이 절 번호 칸(.sb-pvn)에 상속돼 숫자가 왼쪽으로 밀려 안 보이던 버그 수정(.sb-pvn text-indent:0 · 오른쪽 정렬 · 내어쓰기 폭 1.7em 일치) — 새 버전이므로 r1
const CACHE = VERSION + '-r1';
const ASSETS = [
  './', './index.html', './manifest.json?v=1.2.98', './css/style.css?v=1.2.98',
  './js/data.js?v=1.2.98', './js/util.js?v=1.2.98', './js/lectionary.js?v=1.2.98', './js/torah-data.js?v=1.2.98', './js/torah-bible.js?v=1.2.98', './js/torah.js?v=1.2.98', './js/google-calendar.js?v=1.2.98', './js/store.js?v=1.2.98', './js/sync.js?v=1.2.98', './js/ui.js?v=1.2.98', './js/images.js?v=1.2.98',
  './js/views-shared.js?v=1.2.98', './js/views-sermon.js?v=1.2.98', './js/views-today.js?v=1.2.98', './js/views-calendar.js?v=1.2.98', './js/views-ministry.js?v=1.2.98', './js/views-more.js?v=1.2.98', './js/app.js?v=1.2.98',
  './fonts/GowunBatang-Regular.woff2', './fonts/GowunBatang-Bold.woff2', './fonts/GowunDodum.woff2', './fonts/NanumBarunpen.woff2',
  './icons/icon-192.png?v=1.2.98', './icons/icon-512.png?v=1.2.98', './icons/icon-maskable-192.png?v=1.2.98', './icons/icon-maskable-512.png?v=1.2.98', './icons/apple-touch-icon.png?v=1.2.98'
];

self.addEventListener('install', (e) => {
  // GitHub Pages의 HTTP 캐시(max-age=600)를 건너뛰고 새 파일을 받아 캐시에 넣는다
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(ASSETS.map((url) =>
        fetch(new Request(url, { cache: 'reload' })).then((res) => {
          if (!res.ok) throw new Error('캐시 실패: ' + url + ' (' + res.status + ')');
          return c.put(url, res);
        })
      )))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    const old = keys.filter((k) => k !== CACHE);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
    // v1.2.9: 새 서비스 워커가 활성화될 때 열려 있는 화면을 자동으로 새로고침(navigate)하던 코드를 뺐다.
    // 그 새로고침 때문에 메인 화면에 들어온 뒤 스플래시(아이콘+글씨)가 다시 짧게 떠 오르는 일이 생겼다.
    // 새 버전은 다음에 앱을 열 때 자연스럽게 적용된다.
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // v1.2.12: 같은 origin(우리 앱 파일)만 가로챈다 — 날씨 자동 조회(api.open-meteo.com) 같은 외부 요청은
  // 서비스 워커가 건드리지 않고 브라우저가 그대로 보낸다(오프라인·차단 시에도 SW 쪽 오류 없음).
  if (url.origin !== self.location.origin) return;

  // 화면(index.html)은 온라인이면 새로 받고, 오프라인이면 캐시로
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(new Request(req.url, { cache: 'no-store' })).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put('./index.html', copy));
        return res;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }

  // 정적 파일은 지금 버전 쿼리와 정확히 같은 캐시 먼저, 없으면 받아서 저장
  e.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
