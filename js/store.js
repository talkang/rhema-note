// 레마 노트 (모바일) - 자료 저장소 (localStorage 자동 저장)
'use strict';

const Store = (() => {
  const KEY = 'rhema-note-v1';
  // v1.2.18: 구글 드라이브 자동 동기화용 메타 저장 키 — { updatedAt: 마지막 수정 시각(ms), dirty: 아직 서버에 안 올린 변경 여부 }
  const SYNC_KEY = 'rhema-note-v1-sync';
  // v1.2.6까지 첫 설치 때 넣던 기본 샘플 할 일 (공유·배포용에는 없음)
  const OLD_SAMPLE_TASKS = [];

  const blank = () => ({
    version: 1,
    settings: {
      bg: '아이보리', dark: false,
      // v1.2.13: 글꼴 — 'serif'(기본 서체: 고운바탕·고운돋움) | 'system'(기기 시스템 폰트) · v1.2.21: 'pencil'(연필체) · v1.2.24: 주소미체(Jusomi) · v1.2.46: 요르망(YorMang) · v1.2.56: 나눔손글씨 하나손글씨(NanumHana) · v1.2.57: 나눔바른펜(NanumBarunpen) · v1.2.58: 드롭다운 아래 삼각형(▾) 전수 삭제(PriDrop · SelectDrop 버튼 글자만) · v1.2.59: 버튼·안내문 글자 앞뒤 ＋ 기호 전수 삭제(추가·일정·설교·새 회의·할 일로·더하기·꿈 기록 저장·항목·빠른 입력) · v1.2.61: 달력 화살표 날짜 가까이 · 주간 오늘 행 맨 위 스크롤 · 설교 검색 범위(제목+내용·제목·내용) · 기도 중·응답 받음 공통 검색(#pSearch) · v1.2.62: 검색 입력칸 색상을 기도제목 찾기(#pSearch)와 같은 --sky-soft/--sky-soft-active 톤으로 통일(설교 #sermonQ · 회의록 #mq · 감사 #gratSearch) · v1.2.63: 설교노트 검색 범위에 '설교자' 추가(제목+내용·제목·내용·설교자) · v1.2.64: 상단 오늘 버튼 양옆 ‹ › 날짜 화살표(.top-nav) · 오늘 카드 화살표 삭제 · 큰 날짜 '22일'·요일 옆 · 윗줄 년월 · 아랫줄 끝 날씨 · v1.2.65: 빠른 입력 바로가기(오늘의 기록·설교노트·기도제목·중보기도·회의) · 기도 분류 '중보' 추가 · 날짜 카드 아랫줄 숫자·일·요일·날씨 바닥선 정렬 · v1.2.66: 오늘 미니 달력 윗줄(12월 2026)→연간 캘린더 모달(‹ 2026년 › 연도 이동·1~12월 12개 달력·날짜 누르면 그 날짜 오늘 화면)·날짜 숫자→그 날짜 오늘 화면 · v1.2.67: 빠른 입력창을 화면 정중앙 팝업 카드로(UI.modal center 옵션·.center-modal 16px 라운드·max-height calc(100dvh - 32px) 스크롤) · v1.2.68: 오늘 미니 달력 맨 왼쪽 연중 주차 열(ISO-8601 목요일 기준 · .dm-wk) · 동행하기 십자가 가로 축소(라틴 십자가 비율)·왼쪽 30도 기울임(rotate(-30 12 12)) · v1.2.69: 눈 날씨 아이콘 — 눈결정(❄)에서 구름 아래 눈송이 3개(r 1.2 채운 원)가 내리는 선형 날씨 아이콘으로 교체(rain과 같은 구름 패스·viewBox 24·stroke 1.75·currentColor) · v1.2.70: 눈 날씨 아이콘 — 구름 아래 눈송이에서 6갈래 눈결정(주 가지 6·V자 chevron 2쌍·stroke 2·둥근 끝·currentColor)으로 교체 · v1.2.70: 미니 달력 연중 주차 숫자(.dm-wk) opacity .55로 더 흐리게 · v1.2.71: 눈 날씨 아이콘을 참조 확대본과 같은 방향·실루엣(좌우 수평 + 대각선 4개 6갈래 · 굵고 통통한 막대 stroke 2.42 · 막대 끝마다 동그란 삼지창 끝 · V자 chevron 없음 · currentColor)으로 교체 · v1.2.71: 오늘 화면 요일 글자(.dc-dow) 색을 공휴일·주일·토요일·평일 모두 기본 먹색(var(--ink))으로 통일(.dc-dow.hol 빨강 규칙 삭제 · 큰 날짜 숫자 .dc-num.hol/.sat 색은 유지) · v1.2.72: 공유·배포용 seed() 기본 샘플 기도제목 3개 삭제(빈 목록으로 시작) · 기존 기기의 미응답 샘플 기도제목만 1회 정리(cleanOldSamplePrayers · meta.samplePrayersCleanedV1272) · v1.2.73: 공유·배포용 seed() 기본 샘플 만다라트('2026 핵심 목표') 삭제(빈 목록으로 시작) · 기존 기기의 완전 초기 샘플 상태 만다라트만 1회 정리(cleanOldSampleMandals · meta.sampleMandalsCleanedV1273) · v1.2.74: 미니 달력 연중 주차를 ISO-8601에서 교회력 기준(매년 1월 첫째 주일 = 1주차 · 주일 기준 · churchWeekNum)으로 교체 · 주간 하이라이트 띠(.dm-week.this-week)에서 주차 숫자 칸(.dm-wk) 제외 · v1.2.75: 토라포션 5787 일정(포션 51주 + 절기 12개 = 63행 · 합본 39–40·42–43·51–52) · 본문 읽기 창 토라·하프타라·브릿 하다샤 섹션 사이 한 줄 띄움 · 브릿 하다샤 표기 통일
      font: 'serif',
      // v1.2.20: 버튼·포인트 색상 — 'navy'(기본 딥 네이비) | 'green' | 'red' | 'brown'
      btnColor: 'navy',
      // v1.2.31: 글씨 크기 — 85~200(5% 단위, 기본 100) · 더보기 → 테마 → 글씨 크기(− 100% ＋·두 손가락 핀치 줌, v1.2.32 최대 200%)
      fontScale: 100,
      churchName: '', ownerName: '',
      // 기본 내장 구글 캘린더 표시 여부 (공유·배포용은 내장 일정이 없음)
      showBuiltinGoogle: false,
      // v1.2.11: 일일 체크 항목 목록 [{ key, label, short, icon, color, type?, hint?, builtin, hidden }] — 더보기에서 숨김·추가·삭제
      routineItems: ROUTINE_ITEMS.map(it => ({ ...it, builtin: true, hidden: false }))
    },
    tasks: [],        // { id, date(YYYY-MM-DD|null), pri(A|B|C), title, status(todo|done|doing|cancelled|forwarded), order, note }
    events: [],       // { id, date, start, end, allDay, title, place, repeat, repeatId, note, dday(디데이로 표시) }
    ddayGoogle: {},   // 구글 캘린더 일정 id → true (이 기기에서 디데이로 표시한 구글 일정 · 읽기 전용 일정은 여기에만 기록)
    records: {},      // 'YYYY-MM-DD': { text: '', gratitude: '', ledger: [{ id, type('expense'|'income'), desc, amount }], weather: '', images: ['img_…'] } — 오늘 기록(text) · 감사 · 수입·지출(옛 기록에는 ledger가 없을 수 있음) · 날씨(v1.2.12 이모지 → v1.2.23 sun/partly/cloud/rain/snow/thunder/fog 키) · 첨부 이미지 ID 배열(v1.2.86 · Blob은 IndexedDB)
    routines: {},     // 'YYYY-MM-DD': { move, bible, prayer, vitamin, diet, sleep(시간, 0=미체크), sleepRange([시작, 종료] 슬롯 · 0=전날 20:00, 32=다음날 12:00, 1슬롯=30분), 직접 추가 항목 key: true }
    prayers: [],      // { id, title, category, created, answered, answer }
    meetings: [],     // { id, date, time, title, attendees, minutes, decisions: [{ id, text, due, done, taskId }] } — v1.2.79: 예전 회의에 남아 있던 agenda(안건) 필드를 load·applyRemote·replaceAll 때 완전히 삭제(기존 kind·who는 그대로 보존) · v1.2.78: 회의 시간(time, 'HH:MM'|'') 추가 · 결정사항 담당자 칸 삭제(예전 결정의 who는 그대로 보존) · v1.2.77: 새 회의는 kind·agenda 없이 저장
    mandals: [],      // { id, name, center, subs: [{ title, items: [{ text, done }] }] } — v1.2.73: 기본 샘플 없음(빈 목록으로 시작)
    dreams: [],       // { id, date, title, content, note, createdAt } — 꿈 기록
    sermons: [],      // v1.2.29: { id, date, passage, preacher, title, content, application, updatedAt } — 설교노트
    meta: {}
  });

  let state = blank();
  const listeners = [];
  let saveTimer = null;
  let syncMeta = { updatedAt: 0, dirty: false }; // v1.2.18: 드라이브 동기화 메타

  function loadSyncMeta() {
    try {
      const m = JSON.parse(localStorage.getItem(SYNC_KEY) || 'null');
      syncMeta = { updatedAt: (m && Number(m.updatedAt)) || 0, dirty: !!(m && m.dirty) };
    } catch (e) { syncMeta = { updatedAt: 0, dirty: false }; }
  }
  function saveSyncMeta() { try { localStorage.setItem(SYNC_KEY, JSON.stringify(syncMeta)); } catch (e) { } }
  // 사용자가 저장할 때마다 마지막 수정 시각을 새로 찍고, 서버에 아직 안 올린 변경(dirty)으로 표시 → Sync가 1.5초 디바운스로 올린다
  function markLocalDirty() {
    syncMeta.updatedAt = Date.now();
    syncMeta.dirty = true;
    saveSyncMeta();
    if (typeof Sync !== 'undefined' && Sync.schedulePush) Sync.schedulePush();
  }

  function merge(base, saved) {
    for (const k of Object.keys(saved || {})) {
      if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) && saved[k] && typeof saved[k] === 'object' && !Array.isArray(saved[k])) merge(base[k], saved[k]);
      else base[k] = saved[k];
    }
    return base;
  }

  // v1.2.12: 일일 체크 기본 항목 이름 변경 — '성경' → '말씀먹기', '기도' → '동행하기'
  // v1.2.11까지 기기에 저장된 settings.routineItems와 옛 JSON 백업에도 자동 적용한다 (key는 그대로 둔다).
  const ROUTINE_RENAMES = {
    bible: { from: '성경', to: '말씀먹기' },
    prayer: { from: '기도', to: '동행하기' },
    pray: { from: '기도', to: '동행하기' }
  };
  function migrateRoutineNames(st) {
    const items = st && st.settings && st.settings.routineItems;
    if (!Array.isArray(items)) return false;
    let changed = false;
    items.forEach(it => {
      if (!it) return;
      const r = ROUTINE_RENAMES[it.key];
      if (!r) return;
      if (it.label === r.from) { it.label = r.to; changed = true; }
      if (it.short === r.from) { it.short = r.to; changed = true; }
    });
    return changed;
  }

  // v1.2.29: 설교노트 목록 호환 — 옛 저장값·백업에 sermons가 없거나 항목이 비어 있어도 안전하게 채운다
  function normalizeSermons(st) {
    if (!Array.isArray(st.sermons)) { st.sermons = []; return; }
    st.sermons = st.sermons.filter(x => x && typeof x === 'object').map(sv => ({
      id: sv.id || uid(), date: sv.date || '', passage: sv.passage || '', preacher: sv.preacher || '',
      title: sv.title || '', content: sv.content || '', application: sv.application || '',
      updatedAt: Number(sv.updatedAt) || 0
    }));
  }

  // v1.2.31: 글씨 크기 설정값 정리 — 옛 저장값·백업·동기화 자료에 없거나 잘못된 값이면 기본 100(보통),
  // 85~200 범위를 벗어나면 범위 안쪽·5% 단위로 맞춘다 (data.js의 clampFontScale · v1.2.32 최대 200%)
  function normalizeFontScale(st) {
    if (!st.settings || typeof st.settings !== 'object') st.settings = {};
    st.settings.fontScale = (typeof clampFontScale === 'function') ? clampFontScale(st.settings.fontScale) : 100;
  }

  function newMandal(name) {
    return { id: uid(), name, center: '', subs: [...Array(8)].map(() => ({ title: '', items: [...Array(8)].map(() => ({ text: '', done: false })) })) };
  }

  // v1.2.7 최초 로드 1회: 예전 기기에 남아 있는 기본 샘플 할 일(정확히 그 제목 3개 중 미완료 · 사용자가 적은 적 없는 항목)만 정리
  function cleanOldSampleTasks() {
    if (state.meta && state.meta.sampleTasksCleanedV127) return false;
    state.tasks = (state.tasks || []).filter(t => !(t && OLD_SAMPLE_TASKS.includes(t.title) && ['todo', 'doing'].includes(t.status) && !t.created));
    if (!state.meta || typeof state.meta !== 'object') state.meta = {};
    state.meta.sampleTasksCleanedV127 = true;
    return true;
  }

  // v1.2.72 최초 로드 1회: 예전 기기에 남아 있는 기본 샘플 기도제목(정확히 그 제목 3개 중 미응답 · 응답 내용 없음)만 정리 (공유·배포용)
  function cleanOldSamplePrayers() {
    if (state.meta && state.meta.samplePrayersCleanedV1272) return false;
    state.prayers = (state.prayers || []).filter(p => !(p && SEED_PRAYER_TITLES.includes(p.title) && !p.answered && !((p.answer || '').trim())));
    if (!state.meta || typeof state.meta !== 'object') state.meta = {};
    state.meta.samplePrayersCleanedV1272 = true;
    return true;
  }

  // v1.2.73 최초 로드 1회: 예전 기기에 남아 있는 기본 샘플 만다라트 (v1.2.72까지 seed()가 넣던 것과 이름·핵심 목표·세부 목표·항목·완료 표시까지 전부 똑같은 경우에만)
  function isOldSampleMandal(m) {
    const { name, center, subs } = OLD_SAMPLE_MANDAL;
    if (!m || typeof m !== 'object' || m.name !== name || m.center !== center) return false;
    if (!Array.isArray(m.subs) || m.subs.length !== subs.length) return false;
    for (let i = 0; i < subs.length; i++) {
      const [title, items, doneIdx] = subs[i];
      const sb = m.subs[i];
      if (!sb || typeof sb !== 'object' || sb.title !== title) return false;
      if (!Array.isArray(sb.items) || sb.items.length !== items.length) return false;
      for (let j = 0; j < items.length; j++) {
        const it = sb.items[j];
        if (!it || typeof it !== 'object' || it.text !== items[j]) return false;
        if (!!it.done !== (j === doneIdx)) return false;
      }
    }
    return true;
  }
  function cleanOldSampleMandals() {
    if (state.meta && state.meta.sampleMandalsCleanedV1273) return false;
    state.mandals = (state.mandals || []).filter(m => !isOldSampleMandal(m));
    if (!state.meta || typeof state.meta !== 'object') state.meta = {};
    state.meta.sampleMandalsCleanedV1273 = true;
    return true;
  }

  // v1.2.79: 회의록에서 없앤 '안건'(agenda) 필드 — 예전 저장 데이터·백업·동기화 자료의 모든 회의에서 agenda 프로퍼티를 지운다 (지운 것이 있었으면 true)
  function stripMeetingAgenda(st) {
    let removed = false;
    (st && Array.isArray(st.meetings) ? st.meetings : []).forEach(m => {
      if (m && typeof m === 'object' && Object.prototype.hasOwnProperty.call(m, 'agenda')) { delete m.agenda; removed = true; }
    });
    return removed;
  }

  function seed() {
    state.tasks = []; // v1.2.7: 기본 샘플 할 일 없음 — 빈 목록으로 시작
    state.prayers = []; // v1.2.72: 기본 샘플 기도제목 없음 — 빈 목록으로 시작
    state.mandals = []; // v1.2.73: 기본 샘플 만다라트 없음 — 빈 목록으로 시작
  }

  function load() {
    let migrated = false;
    loadSyncMeta();
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { state = merge(blank(), JSON.parse(raw)); normalizeSermons(state); migrated = cleanOldSampleTasks(); if (cleanOldSamplePrayers()) migrated = true; if (cleanOldSampleMandals()) migrated = true; if (stripMeetingAgenda(state)) migrated = true; if (migrateRoutineNames(state)) migrated = true; }
      else { seed(); save(true, { quiet: true }); }
    } catch (e) { console.warn('불러오기 실패', e); }
    if (!BG_THEMES[state.settings.bg]) state.settings.bg = '아이보리';
    if (state.settings.font !== 'system' && state.settings.font !== 'pencil') state.settings.font = 'serif'; // v1.2.13: 글꼴 (기본 'serif', 옛 저장값·백업에 없으면 기본 서체) · v1.2.21: 'pencil' 허용
    if (typeof BTN_COLORS === 'undefined' || !BTN_COLORS[state.settings.btnColor]) state.settings.btnColor = 'navy'; // v1.2.20: 버튼색 (옛 저장값·백업에 없으면 기본 딥 네이비)
    if (typeof state.settings.showBuiltinGoogle !== 'boolean') state.settings.showBuiltinGoogle = true; // v1.2.28: 기본 내장 구글 캘린더 표시 (옛 저장값·백업은 켜짐)
    normalizeFontScale(state); // v1.2.31: 글씨 크기 (옛 저장값·백업에 없으면 보통 100)
    if (migrated) save(true, { quiet: true });
  }

  function save(immediate, opts) {
    clearTimeout(saveTimer);
    saveTimer = null;
    const quiet = !!(opts && opts.quiet); // 첫 설치·옛 자료 이전 저장은 동기화 변경으로 치지 않는다
    const run = () => {
      try { localStorage.setItem(KEY, JSON.stringify(state)); setStatus('저장됨 ' + new Date().toTimeString().slice(0, 5)); }
      catch (e) { setStatus('저장 실패'); console.warn(e); }
      if (!quiet) markLocalDirty();
    };
    if (immediate) return run();
    setStatus('저장 중…');
    saveTimer = setTimeout(() => { saveTimer = null; run(); }, 400);
  }
  // v1.2.89: 400ms 저장 대기 중인 변경을 기다리지 않고 바로 기록한다 (창 닫힘 · 화면 숨김 · 앱 종료 직전)
  function flush() { if (!saveTimer) return; clearTimeout(saveTimer); saveTimer = null; save(true); }
  function setStatus(t) { const el = $('#saveStatus'); if (el) el.textContent = t; }

  function change(fn) { fn(state); save(); listeners.forEach(l => l()); }
  const onChange = (l) => listeners.push(l);

  // ── 자주 쓰는 조회 ──
  const tasksOn = (k) => state.tasks.filter(t => t.date === k).sort((a, b) => a.pri.localeCompare(b.pri) || (a.order || 0) - (b.order || 0));
  // 그날 일정: 구글 캘린더(기본 내장, 읽기 전용 · settings.showBuiltinGoogle이 false면 숨김) + 내가 적은 일정(.ics 가져온 일정 포함)
  const eventsOn = (k) => [
    ...(typeof GoogleCalendar !== 'undefined' && state.settings.showBuiltinGoogle !== false ? GoogleCalendar.on(k) : []),
    ...state.events.filter(e => e.date === k)
  ].sort((a, b) => (a.allDay ? '00' : a.start || '99').localeCompare(b.allDay ? '00' : b.start || '99'));
  const record = (k) => {
    const r = state.records[k] || (state.records[k] = { text: '', gratitude: '', ledger: [] });
    if (typeof r.gratitude !== 'string') r.gratitude = '';
    if (typeof r.text !== 'string') r.text = '';
    if (!Array.isArray(r.ledger)) r.ledger = []; // 옛 백업·옛 기록 호환 (수입·지출 목록 없으면 빈 배열)
    if (typeof r.weather !== 'string') r.weather = ''; // v1.2.12: 날씨 ('' = 직접 고르지 않음 → 자동 표시) · v1.2.23: 키 저장(옛 이모지 값도 Weather.normalize로 호환)
    if (!Array.isArray(r.images)) r.images = []; // v1.2.86: 오늘 기록 첨부 이미지 — IndexedDB(rhema-note-media) Blob 을 가리키는 짧은 ID 배열만
    return r;
  };
  // v1.2.29: 그날의 설교노트 — 최근에 고친 것 먼저
  const sermonsOn = (k) => (state.sermons || []).filter(sv => sv && sv.date === k).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  // v1.2.29(추가): 그날의 꿈 기록 — 최근에 적은 것 먼저 (달력 월간·주간·상세 연동)
  const dreamsOn = (k) => (state.dreams || []).filter(d => d && d.date === k).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const routinePeek = (k) => state.routines[k] || {};
  const routine = (k) => {
    if (!state.routines[k]) state.routines[k] = {};
    const r = state.routines[k];
    if (typeof r.sleep !== 'number') r.sleep = 0;
    // v1.2.43: 수면 시간대 [시작, 종료] 슬롯 정리 — 0=전날 20:00 · 32=다음날 12:00 · 1슬롯=30분 · 항상 시작 < 종료
    if (Array.isArray(r.sleepRange)) {
      const a = Math.round(+r.sleepRange[0]), b = Math.round(+r.sleepRange[1]);
      if (Number.isFinite(a) && Number.isFinite(b) && a >= 0 && b <= 32 && b > a) r.sleepRange = [a, b];
      else delete r.sleepRange;
    } else if (r.sleepRange !== undefined) delete r.sleepRange;
    if (!(r.sleep > 0) && r.sleepRange !== undefined) delete r.sleepRange;
    return r;
  };
  const nextOrder = (date, pri) => Math.max(0, ...state.tasks.filter(t => t.date === date && t.pri === pri).map(t => t.order || 0)) + 1;
  function addTask(o) {
    const t = { id: uid(), status: 'todo', pri: 'B', title: '', created: Date.now(), ...o };
    t.order = t.order || nextOrder(t.date, t.pri);
    state.tasks.push(t); return t;
  }

  // v1.2.18: 드라이브에 있는 최신 자료를 이 기기에 안전하게 반영 (사용자 변경으로 기록하지 않고 dirty=false)
  function applyRemote(obj, updatedAt) {
    try {
      state = merge(blank(), JSON.parse(JSON.stringify(obj || {})));
      normalizeSermons(state);
      stripMeetingAgenda(state); // v1.2.79: 동기화 자료에 남은 agenda(안건) 필드 삭제
      migrateRoutineNames(state);
      if (!BG_THEMES[state.settings.bg]) state.settings.bg = '아이보리';
      if (state.settings.font !== 'system' && state.settings.font !== 'pencil') state.settings.font = 'serif'; // v1.2.21: 'pencil' 허용
      if (typeof BTN_COLORS === 'undefined' || !BTN_COLORS[state.settings.btnColor]) state.settings.btnColor = 'navy'; // v1.2.20: 버튼색
      if (typeof state.settings.showBuiltinGoogle !== 'boolean') state.settings.showBuiltinGoogle = true; // v1.2.28: 기본 내장 구글 캘린더 표시
      normalizeFontScale(state); // v1.2.31: 글씨 크기 (동기화 자료에 없으면 보통 100)
      localStorage.setItem(KEY, JSON.stringify(state));
      syncMeta.updatedAt = Number(updatedAt) || Date.now();
      syncMeta.dirty = false;
      saveSyncMeta();
    } catch (e) { console.warn('동기화 반영 실패', e); return false; }
    // v1.2.20: 원격 자료를 적용할 때도 테마와 버튼색을 즉시 반영 (새 기기·동기화 직후 새로고침 없이)
    if (typeof App !== 'undefined' && App.applyTheme) { App.applyTheme(); if (App.applyFont) App.applyFont(); }
    listeners.forEach(l => l());
    return true;
  }
  // 이 기기에 사용자가 남긴 기록이 있는지 — 처음 설치 직후의 기본 샘플(기도제목 3개·만다라트 1개)은 세지 않는다
  const SEED_PRAYER_TITLES = ['담임목사님과 교역자들의 건강과 사역', '주일 예배에 함께하는 성도들의 마음', '가정의 평안과 감사'];
  // v1.2.72까지 seed()가 넣던 기본 샘플 만다라트 — [세부 목표, 실천 항목 8개, 완료 표시된 항목 번호(-1 없음)]
  const OLD_SAMPLE_MANDAL = {
    name: '2026 핵심 목표',
    center: '2026 핵심 목표',
    subs: [
      ['말씀·기도', ['매일 성경 읽기', '새벽 기도', '주일 성경공부 준비', '기도 노트 쓰기', 'QT 나눔', '', '', ''], 0],
      ['건강', ['아침 산책 30분', '물 2L 마시기', '영양제 챙겨 먹기', '11시 전에 자기', '주 3회 운동', '', '', ''], 2],
      ['가정', ['주말 함께 식사', '부모님께 전화', '감사 표현하기', '', '', '', '', ''], -1],
      ['사역', ['주보 원고 목요일 마감', '성서일과 묵상', '교역자 회의 준비', '새가족 인사', '', '', '', ''], 0],
      ['공부', ['월 1권 읽기', '묵상 노트 정리', '', '', '', '', '', ''], -1],
      ['관계', ['한 달에 한 번 만남', '문자로 안부 전하기', '', '', '', '', '', ''], -1],
      ['재정', ['가계부 쓰기', '저축 10%', '', '', '', '', '', ''], -1],
      ['쉼', ['주 1회 쉼의 날', '취미 시간 갖기', '', '', '', '', '', ''], -1]
    ]
  };
  function userRecordCount() {
    let n = 0;
    n += (state.tasks || []).length + (state.events || []).length + (state.meetings || []).length + (state.dreams || []).length + (state.sermons || []).length;
    Object.values(state.records || {}).forEach(r => { if (r && ((r.text || '').trim() || (r.gratitude || '').trim() || (Array.isArray(r.ledger) && r.ledger.length) || (r.weather || '').trim())) n++; });
    Object.values(state.routines || {}).forEach(r => { if (r && Object.keys(r).some(k => k === 'sleep' ? Number(r[k]) > 0 : k === 'sleepRange' ? false : !!r[k])) n++; });
    (state.prayers || []).forEach(p => { if (p && (!SEED_PRAYER_TITLES.includes(p.title) || p.answered || (p.answer || '').trim())) n++; });
    (state.mandals || []).forEach(m => { if (m && m.name !== '2026 핵심 목표') n++; });
    return n;
  }
  function getSyncMeta() { return { updatedAt: syncMeta.updatedAt, dirty: syncMeta.dirty }; }
  function beginPush() { if (!syncMeta.updatedAt) { syncMeta.updatedAt = Date.now(); saveSyncMeta(); } return syncMeta.updatedAt; }
  function markSynced(serverUpdatedAt, sentUpdatedAt) {
    if (sentUpdatedAt != null && syncMeta.updatedAt !== sentUpdatedAt) return; // 올리는 사이 새로 바뀐 내용이 있으면 dirty 유지
    syncMeta.updatedAt = Number(serverUpdatedAt) || syncMeta.updatedAt;
    syncMeta.dirty = false;
    saveSyncMeta();
  }

  return {
    get s() { return state; }, KEY, SYNC_KEY,
    load, save, change, onChange, flush,
    tasksOn, eventsOn, sermonsOn, dreamsOn, record, routine, routinePeek, nextOrder, addTask, newMandal, seed,
    replaceAll(obj) { state = merge(blank(), obj); normalizeSermons(state); stripMeetingAgenda(state); migrateRoutineNames(state); if (state.settings.font !== 'system' && state.settings.font !== 'pencil') state.settings.font = 'serif'; /* v1.2.21: 'pencil' 허용 */ if (typeof BTN_COLORS === 'undefined' || !BTN_COLORS[state.settings.btnColor]) state.settings.btnColor = 'navy'; if (typeof state.settings.showBuiltinGoogle !== 'boolean') state.settings.showBuiltinGoogle = true; normalizeFontScale(state); /* v1.2.31: 글씨 크기 (백업에 없으면 보통 100) */ save(true); listeners.forEach(l => l()); },
    migrateRoutineNames,
    applyRemote, userRecordCount, getSyncMeta, beginPush, markSynced
  };
})();
