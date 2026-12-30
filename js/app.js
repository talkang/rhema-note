// 레마 노트 (모바일) - 앱 본체 (하단 7탭 · 빠른 입력 · 테마 · 시작)
'use strict';

// 화면 오류 조용히 모아 두기 (문제 생겼을 때 확인용)
window.__appErrors = [];
window.addEventListener('error', (e) => { window.__appErrors.push(String(e.message || e.error)); console.error(e.error || e.message); });
window.addEventListener('unhandledrejection', (e) => { window.__appErrors.push('rejection: ' + String(e.reason)); });

const APP_VERSION = '1.2.96';

const App = {
  tab: 'today',
  date: D.today(),
  calMode: 'week',
  calDate: D.weekStart(D.today()),
  calSel: D.today(),
  dreamSeg: 'record', // v1.2.81: 꿈 탭 세그먼트 — 'record'(꿈 기록) · 'mandal'(만다라트)
  meetingSeg: 'prev', // v1.2.82: 회의 탭 세그먼트 — 'new'(새 회의) · 'prev'(이전 회의) · 기본 'prev'
  sermonSeg: 'prev', // v1.2.93: 설교 탭 세그먼트 — 'new'(새 설교 · 페이지 본문에서 바로 적기) · 'prev'(이전 설교 검색·목록) · 기본 'prev'
  showWeekly: false,
  views: { today: TodayView, calendar: CalendarView, sermon: SermonView, prayer: PrayerView, dreams: DreamView, ministry: MinistryView, more: MoreView },
  tabDefs: [
    ['today', '오늘', PENCIL_TAB_ICON], // v1.2.15: 햇살 → 기록 펜(만년필 + 밑줄) 선 아이콘 · v1.2.80: 좌우대칭(x' = 24 - x)으로 거울 반전
    ['calendar', '달력', '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.2" y="5" width="17.6" height="16" rx="3"/><path d="M8 2.8v4M16 2.8v4M3.2 10h17.6"/><path d="M8 14h2M12 14h2M16 14h.5M8 17.5h2M12 17.5h2"/></svg>'],
    // v1.2.29: 설교노트 탭 — 펼친 성경(설교) 선 아이콘
    ['sermon', '설교', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6.8C10.2 5.4 7.8 4.8 4.8 4.8v12.4c3 0 5.4.6 7.2 2 1.8-1.4 4.2-2 7.2-2V4.8c-3 0-5.4.6-7.2 2Z"/><path d="M12 6.8v12.4"/><path d="M7.4 8.9c1.1 0 2.2.2 3.1.6M13.5 9.5c.9-.4 2-.6 3.1-.6"/></svg>'],
    ['prayer', '기도', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5v17"/><path d="M6.5 9h11"/></svg>'], // v1.2.15: 하트+십자가 → 십자가 선 아이콘
    ['dreams', '꿈', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.4 18.8h9.9a3.7 3.7 0 0 0 .5-7.37 5.2 5.2 0 0 0-9.95-1.55A4.3 4.3 0 0 0 7.4 18.8z"/><path d="M19.2 2.0 20.0 3.7 21.9 3.9 20.5 5.2 20.8 7.1 19.2 6.2 17.6 7.1 17.9 5.2 16.5 3.9 18.4 3.7 Z"/></svg>'],
    ['ministry', '회의', '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3.5" width="16" height="17" rx="3"/><path d="M8 8.5h8M8 12.5h8M8 16.5h5"/></svg>'], // v1.2.77: '계획' → '회의' (내부 키 'ministry' 유지)
    ['more', '더보기', '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>']
  ],

  renderTabbar() {
    const bar = $('#tabbar');
    bar.innerHTML = this.tabDefs.map(([k, label, icon]) =>
      `<button type="button" class="tab-btn ${this.tab === k ? 'on' : ''}" data-tab="${k}" ${this.tab === k ? 'aria-current="page"' : ''}>${icon}<span>${label}</span></button>`).join('');
  },

  renderTopbar() {
    const el = $('#topDate');
    if (el) el.textContent = D.short(this.tab === 'today' ? this.date : this.tab === 'calendar' ? this.calSel : D.today());
    // v1.2.42: 오늘 버튼은 모든 탭(오늘 탭·오늘 날짜 포함)에서 항상 보인다 — 숨김 처리 없음
    const btn = $('#btnToday');
    if (btn) btn.classList.remove('hidden');
  },

  // v1.2.42: 상단 중앙 오늘 버튼 — 탭 성격에 맞게 이동
  //  - 달력 탭: 달력 탭을 유지한 채 오늘 날짜 선택 + 오늘이 속한 주/월로 이동
  //  - 오늘 탭: 오늘 날짜로 이동(이미 오늘이면 맨 위로 스크롤)
  //  - 설교·기도·꿈·회의·더보기: 1번째 화면(오늘 탭 · 오늘 날짜)으로 이동
  goToday() {
    // v1.2.49: '오늘' 버튼을 누르면 토라포션에서 수동으로 넘긴 주차를 기본 주차로 되돌린다
    if (typeof Torah !== 'undefined' && Torah.resetView) Torah.resetView();
    if (this.tab === 'calendar') this.go('calendar', D.today());
    else this.go('today', D.today());
    const v = $('#view'); if (v) v.scrollTop = 0;
  },

  // v1.2.64: 상단 오늘 버튼 양옆 화살표(‹ ›) — 보이는 날짜를 하루 앞/뒤로
  //  - 오늘 탭: 그 날짜의 오늘 화면으로 · 달력 탭: 선택 날짜를 하루 옮기고 주/월도 따라 이동
  //  - 날짜가 없는 다른 탭(설교·기도·꿈·회의·더보기): 상단에 보이던 오늘 날짜 기준으로 하루 옮겨 오늘 화면에 보여 준다
  stepDay(delta) {
    if (typeof Torah !== 'undefined' && Torah.resetView) Torah.resetView();
    if (this.tab === 'calendar') { this.go('calendar', D.add(this.calSel || D.today(), delta)); return; }
    const base = this.tab === 'today' ? this.date : D.today();
    this.go('today', D.add(base, delta));
  },

  go(tab, date) {
    const tabChanged = tab !== this.tab;
    if (tab === 'today' && date) {
      if (date !== this.date && typeof Torah !== 'undefined' && Torah.resetView) Torah.resetView(); // v1.2.49: 날짜가 바뀌면 토라포션 주차 넘김 초기화
      this.date = date;
    }
    if (tab === 'calendar') {
      if (date) { this.calSel = date; this.calDate = this.calMode === 'month' ? D.monthStart(date) : D.weekStart(date); }
      RoutineWeek.reset(D.weekStart(this.calSel));
      // v1.2.61: 주간에서 오늘 버튼을 누르거나 오늘이 포함된 주를 볼 때 실제 오늘 날짜 행을 맨 위로
      if (typeof CalendarView !== 'undefined') CalendarView.wantTodayScroll = (this.calMode === 'week' && CalendarView.weekHasToday(this.calDate || this.calSel));
    }
    if (tab === 'dreams') DreamView.prepareToday();
    this.tab = tab;
    this.renderTabbar();
    this.refresh(tabChanged);
    if (tabChanged) { const v = $('#view'); if (v) v.scrollTop = 0; }
  },

  refresh(resetScroll) {
    const view = $('#view'); if (!view) return;
    const top = resetScroll ? 0 : view.scrollTop;
    const root = document.createElement('div'); root.className = 'view-inner';
    const v = this.views[this.tab] || TodayView;
    try { v.render(root, this.date); }
    catch (e) { console.error(e); root.innerHTML = `<div class="page"><div class="card empty">화면을 그리다 문제가 생겼습니다: ${esc(e.message)}</div></div>`; }
    view.replaceChildren(root);
    view.scrollTop = top;
    if (typeof SelectDrop !== 'undefined') SelectDrop.enhance(view); // v1.2.51: 공용 커스텀 드롭다운(.sel-dd) .value 연결
    this.renderTopbar();
  },

  applyTheme() {
    const s = Store.s.settings; const r = document.documentElement;
    const th = BG_THEMES[s.bg] || BG_THEMES['아이보리'];
    r.dataset.dark = s.dark ? '1' : '';
    // v1.2.20: 버튼·포인트 색상 (navy|green|red|brown) — CSS 변수 --btn-soft-accent·--sky-soft를 함께 바꾼다
    r.dataset.btnColor = (typeof BTN_COLORS !== 'undefined' && BTN_COLORS[s.btnColor]) ? s.btnColor : 'navy';
    if (!s.dark) {
      r.style.setProperty('--paper', th.paper); r.style.setProperty('--grid', th.grid);
      r.style.setProperty('--frame', th.frame); r.style.setProperty('--accent', th.accent);
      r.style.setProperty('--accent-soft', th.soft);
    } else {
      ['--paper', '--grid', '--frame', '--accent', '--accent-soft'].forEach(p => r.style.removeProperty(p));
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    // v1.2.9: 안드로이드 하단 시스템 내비게이션 바가 종이색(황토색)으로 물들지 않도록 항상 검정 바탕
    if (meta) meta.setAttribute('content', '#000000');
  },

  // v1.2.13: 글꼴 전환 — 'serif'(기본 서체: 고운바탕·고운돋움) / 'system'(기기 시스템 폰트)
  // v1.2.21: 'pencil'(연필체) 추가 · v1.2.23: 개구체(Gaegu) · v1.2.24: 주소미체(Jusomi, 내장 폰트)로 교체 · v1.2.46: 요르망(YorMang)으로 교체 · v1.2.56: 나눔손글씨 하나손글씨(NanumHana)로 교체 · v1.2.57: 나눔바른펜(NanumBarunpen)으로 교체 — :root[data-font="..."]에서 --title-font · --body-font를 바꿔
  // 앱 전체(스플래시·본문·입력창·버튼)에 적용한다.
  applyFont() {
    const cur = Store.s.settings.font;
    const f = (cur === 'system' || cur === 'pencil') ? cur : 'serif';
    document.documentElement.dataset.font = f;
    // v1.2.31: 글씨 크기 — settings.fontScale(85~200, 5% 단위, 기본 100)을 html의 data-font-scale·--font-scale에 반영 (v1.2.32: 최대 200%)
    // (css/style.css의 모든 font-size가 calc(Npx * var(--font-scale, 1))라 앱 전체 글씨가 함께 조절된다)
    const fs = (typeof clampFontScale === 'function') ? clampFontScale(Store.s.settings.fontScale) : 100;
    document.documentElement.dataset.fontScale = String(fs);
    document.documentElement.style.setProperty('--font-scale', String(fs / 100));
  }
};

// ── 두 손가락 핀치 줌 (v1.2.32) ──
// 어디서든(메인 화면·설교 읽기 창 등 팝업 포함) 두 손가락을 벌리거나 오므리면 글씨 크기(85~200%)를
// 실시간으로 조절한다. 1손가락 스크롤은 그대로 두고, 두 손가락이 닿아 있는 동안에만(touches.length === 2)
// touchmove의 기본 동작(브라우저 화면 확대)을 막는다. 터치를 떼면 settings.fontScale에 저장한다.
const PinchZoom = {
  active: false, dist0: 0, scale0: 100, cur: 100, changed: false, badge: null, hideTimer: 0,
  dist(t) { return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY) || 1; },
  badgeEl() {
    if (this.badge) return this.badge;
    const b = document.createElement('div');
    b.id = 'pinchBadge'; b.className = 'pinch-badge'; b.setAttribute('aria-live', 'polite');
    document.body.appendChild(b); this.badge = b; return b;
  },
  showBadge(hold) {
    const b = this.badgeEl();
    b.textContent = `글씨 크기 ${this.cur}%`;
    b.classList.add('show');
    clearTimeout(this.hideTimer);
    if (!hold) this.hideTimer = setTimeout(() => b.classList.remove('show'), 700);
  },
  preview(scale) {
    this.cur = scale;
    document.documentElement.dataset.fontScale = String(scale);
    document.documentElement.style.setProperty('--font-scale', String(scale / 100));
  },
  start(t) {
    this.active = true; this.changed = false;
    this.dist0 = this.dist(t);
    this.scale0 = this.cur = (typeof clampFontScale === 'function') ? clampFontScale(Store.s.settings.fontScale) : 100;
    this.showBadge(true);
  },
  move(t) {
    if (!this.active || !this.dist0) return;
    const next = clampFontScale(this.scale0 * (this.dist(t) / this.dist0));
    if (next !== this.cur) { this.changed = true; this.preview(next); this.showBadge(true); }
  },
  finish() {
    if (!this.active) return;
    this.active = false; this.dist0 = 0;
    if (this.changed) {
      const scale = this.cur;
      Store.change(st => { st.settings.fontScale = scale; });
      App.applyFont();
      UI.toast(`글씨 크기 ${scale}%`);
    } else {
      App.applyFont();
    }
    this.showBadge(false);
  },
  init() {
    document.addEventListener('touchstart', (e) => {
      if (e.touches.length === 2) this.start(e.touches);
    }, { passive: true });
    document.addEventListener('touchmove', (e) => {
      if (!this.active || e.touches.length !== 2) return;
      e.preventDefault(); // 브라우저 기본 핀치 확대(화면 줌) 막기
      this.move(e.touches);
    }, { passive: false });
    const end = (e) => {
      if (!this.active) return;
      if (e.touches && e.touches.length > 0) return; // 아직 손가락이 남아 있으면 기다린다
      this.finish();
    };
    document.addEventListener('touchend', end, { passive: true });
    document.addEventListener('touchcancel', end, { passive: true });
    // iOS Safari의 기본 화면 확대(gesture 이벤트)도 막는다
    ['gesturestart', 'gesturechange', 'gestureend'].forEach(ev => document.addEventListener(ev, (e) => e.preventDefault(), { passive: false }));
  }
};

// ── 빠른 입력 (플로팅 +) ──
const QuickInput = {
  open() {
    const base = App.tab === 'today' ? App.date : D.today();
    const m = UI.modal({
      title: '빠른 입력',
      center: true, // v1.2.67: 화면 정중앙 팝업 카드(.center-modal)
      body: `<input type="text" id="qi" placeholder="내일 오후 3시 회의, A 주보 원고" style="font-size:calc(16px * var(--font-scale, 1));padding:11px 12px" autocomplete="off" enterkeyhint="done">
        <div class="quick-preview" id="qp"></div>
        <div class="qi-more"><button type="button" class="btn sm" id="qiToday">오늘의 기록</button><button type="button" class="btn sm" id="qiSermon">설교노트</button><button type="button" class="btn sm" id="qiPrayer">기도제목</button><button type="button" class="btn sm" id="qiPrevail">중보기도</button><button type="button" class="btn sm" id="qiMeeting">회의</button></div>
        <p class="small muted" style="margin-top:12px;line-height:1.75">
          • <b>시간</b>이 있으면 일정: <i>내일 오후 3시 회의</i> · <i>다음 주 수요일 10시~12시 교역자 회의</i><br>
          • 없으면 할 일: <i>A 주보 원고</i> · <i>금요일 B 회의 자료</i><br>
          • 우선순위: <b>A · 매우중요</b> / <b>B · 중요</b> / <b>C · 보통</b><br>
          • 여러 개는 쉼표나 ‘그리고’로 나눠 적습니다</p>`,
      actions: [{ label: '취소' }, { label: '넣기', cls: 'dark', onClick: (el) => this.commit($('#qi', el).value, base) }]
    });
    const qi = $('#qi', m.el), qp = $('#qp', m.el);
    // v1.2.29: 빠른 입력 ＋에서도 설교노트 추가 · v1.2.51: ＋ 기도제목 쓰기(새 기도제목 모달 — 분류 커스텀 드롭다운)
    // v1.2.65: 바로가기 3개 더하기 — 오늘의 기록 · 중보기도 · 회의
    const qDay = $('#qiToday', m.el);
    if (qDay) qDay.addEventListener('click', () => {
      m.close();
      App.go('today', base);
      setTimeout(() => {
        const el = $('#dayNote'); if (!el) return;
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
      }, 60);
    });
    const qs = $('#qiSermon', m.el);
    if (qs) qs.addEventListener('click', () => { m.close(); Sermon.openEditor(null, base); });
    const qpBtn = $('#qiPrayer', m.el);
    if (qpBtn) qpBtn.addEventListener('click', () => { m.close(); PrayerView.edit(null); });
    // 중보기도: 새 기도제목 모달의 분류를 '중보'로 미리 골라 둔다
    const qPrev = $('#qiPrevail', m.el);
    if (qPrev) qPrev.addEventListener('click', () => { m.close(); PrayerView.edit(null, { category: PREVAIL_CAT }); });
    // 회의: 회의 탭의 '새 회의' 탭으로 바로 (v1.2.82)
    const qMeet = $('#qiMeeting', m.el);
    if (qMeet) qMeet.addEventListener('click', () => { m.close(); MeetingsView.openNew(); });
    const preview = () => {
      const items = QuickParser.parse(qi.value, base);
      qp.innerHTML = items.map(it => it.type === 'event'
        ? `<div class="qp-item ev">일정 · ${D.short(it.date)} ${it.start}~${it.end} · <b>${esc(it.title)}</b></div>`
        : `<div class="qp-item tk">✓ 할 일 · ${it.date ? D.short(it.date) : '오늘'} · <b class="pri-txt ${it.pri}">${priLabelOf(it.pri)}</b> ${esc(it.title)}</div>`).join('');
    };
    qi.addEventListener('input', preview);
    qi.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (this.commit(qi.value, base) !== false) m.close(); }
    });
  },
  commit(text, base) {
    const items = QuickParser.parse(text || '', base);
    if (!items.length) { UI.toast('내용을 적어 주세요'); return false; }
    Store.change(s => items.forEach(it => {
      if (it.type === 'event') s.events.push({ id: uid(), date: it.date, start: it.start, end: it.end, title: it.title });
      else Store.addTask({ date: it.date || base, pri: it.pri, title: it.title });
    }));
    UI.toast(`${items.length}개를 넣었습니다`);
  }
};

// ── 뒤로가기 종료 확인 (v1.2.38) ──
// 안드로이드 폰·태블릿 PWA나 브라우저에서 뒤로가기(Back)를 눌러 앱이 곧바로 닫히지 않도록,
// 처음에 루트 가드 히스토리 항목을 하나 쌓아 두고(pushState) popstate를 붙잡는다.
//  ① 열려 있는 창(우선순위 드롭다운 · 모달 · 동작 시트 · 토라포션 본문 읽기 창 · 날씨 선택 팝오버)이 있으면
//     그것부터 닫고 가드를 다시 쌓는다.
//  ② 열린 창이 없는 기본 화면에서 뒤로가기를 누르면 '레마 노트를 종료할까요?' 확인 창을 띄운다.
//     · 취소 · 바깥 · ESC → 창만 닫고 가드를 다시 쌓아 앱에 그대로 머문다(다음 뒤로가기에도 또 묻는다)
//     · 종료 → history.back()으로 실제로 앱에서 빠져나간다
const BackExit = {
  GUARD: 'rhemaNoteGuard',
  exiting: false,
  dialog: null,
  timer: 0,
  isGuard(state) { return !!(state && state[this.GUARD]); },
  // 루트 가드 히스토리 항목을 하나 쌓아 둔다 — 같은 주소라 화면·주소 표시는 그대로다
  pushGuard() {
    try { history.pushState({ [this.GUARD]: true }, ''); return true; } catch (e) { return false; }
  },
  init() {
    if (!window.history || typeof history.pushState !== 'function' || !window.addEventListener) return;
    // 새로고침으로 이미 가드 항목 위에 서 있으면 또 쌓지 않는다(뒤로가기를 두 번 눌러야 하는 일 방지)
    if (!this.isGuard(history.state)) this.pushGuard();
    window.addEventListener('popstate', (e) => this.onPop(e));
    // 뒤로 빠져나갔다가 '앞으로' 되돌아온(bfcache 복원 포함) 경우에도 종료 대기 상태를 풀어 둔다
    window.addEventListener('pageshow', (e) => { if (e.persisted) { this.exiting = false; clearTimeout(this.timer); } });
  },
  onPop(e) {
    // '앞으로' 가드 항목에 다시 올라온 경우 — 가드는 그대로이고, 종료 대기 중이었다면 풀어 둔다
    if (this.isGuard(e && e.state)) { this.exiting = false; clearTimeout(this.timer); return; }
    if (this.exiting) return;
    // ① 열려 있는 창이 있으면 그것부터 닫고 가드를 복원한다
    if (this.closeTopOverlay()) { this.pushGuard(); return; }
    // ② 기본 화면 — 종료 확인 창을 띄운다. 이 순간 가드는 이미 소비됐으므로
    //    '종료'를 누르면 history.back() 한 번으로 이전 화면(앱 밖)으로 나간다.
    this.openConfirm();
  },
  closeTopOverlay() {
    // 공용 커스텀 드롭다운(분류·수입지출 구분·만다라트 등 — v1.2.51) — 모달 안에 있어도 가장 위에 떠 있는 팝오버
    const sdd = document.querySelector('.sel-dd.open');
    if (sdd) { if (typeof SelectDrop !== 'undefined') SelectDrop.close(sdd); else sdd.classList.remove('open'); return true; }
    // 우선순위 드롭다운(A·B·C) — 모달 안에 있어도 가장 위에 떠 있는 팝오버
    const dd = document.querySelector('.pri-dd.open');
    if (dd) { if (typeof PriDrop !== 'undefined') PriDrop.close(dd); else dd.classList.remove('open'); return true; }
    // v1.2.83: 이미지 크게 보기(라이트박스) — 모달 위에 떠 있으면 먼저 닫는다
    const lbx = document.querySelector('.img-lightbox');
    if (lbx) { if (typeof lbx._rnClose === 'function') lbx._rnClose(); else lbx.remove(); return true; }
    // 모달 · 동작 시트 (겹쳐 있으면 맨 위의 것부터 — 토라포션 본문 읽기 창도 UI.modal)
    const backs = document.querySelectorAll('#modalRoot > .modal-back');
    if (backs.length) {
      const top = backs[backs.length - 1];
      if (typeof top._rnClose === 'function') top._rnClose(); else top.remove();
      return true;
    }
    // 날씨 선택 팝오버 (오늘 화면 날짜 카드)
    if (document.querySelector('.wx-pop') && typeof TodayView !== 'undefined' && typeof TodayView.closeWeatherPicker === 'function') {
      TodayView.closeWeatherPicker(); return true;
    }
    return false;
  },
  openConfirm() {
    if (this.dialog) return;
    const back = document.createElement('div');
    back.className = 'modal-back exit-back';
    back.innerHTML = `<div class="exit-dialog" role="alertdialog" aria-modal="true" aria-labelledby="exitTitle" aria-describedby="exitDesc">
      <div class="exit-icon" aria-hidden="true"><img src="icons/icon-192.png?v=${typeof APP_VERSION !== 'undefined' ? APP_VERSION : '1.2.96'}" alt=""></div>
      <h3 class="exit-title" id="exitTitle">레마 노트를 종료할까요?</h3>
      <p class="exit-desc" id="exitDesc">적어 둔 기록과 체크는 이 기기에 그대로 저장되어 있어요.<br>다음에 다시 열면 이어서 쓸 수 있어요.</p>
      <div class="exit-actions">
        <button type="button" class="exit-btn cancel" data-exit="cancel">취소</button>
        <button type="button" class="exit-btn ok" data-exit="ok">종료</button>
      </div>
    </div>`;
    const dialog = back.querySelector('.exit-dialog');
    const prevFocus = document.activeElement;
    const finish = () => {
      document.removeEventListener('keydown', onKey, true);
      back.remove();
      this.dialog = null;
      if (prevFocus && typeof prevFocus.focus === 'function') { try { prevFocus.focus({ preventScroll: true }); } catch (e) { } }
    };
    const onKey = (e) => {
      if (!this.dialog) return;
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.cancel(); return; }
      if (e.key === 'Tab') {
        // 두 버튼 안에서만 포커스가 돌게 한다
        const btns = [...dialog.querySelectorAll('.exit-btn')];
        const i = btns.indexOf(document.activeElement);
        e.preventDefault();
        const next = e.shiftKey ? btns[(i <= 0 ? btns.length : i) - 1] : btns[(i + 1) % btns.length];
        if (next) next.focus();
      }
    };
    back.addEventListener('mousedown', (e) => { if (e.target === back) this.cancel(); });
    dialog.addEventListener('click', (e) => {
      const b = e.target.closest ? e.target.closest('[data-exit]') : null;
      if (!b) return;
      if (b.dataset.exit === 'ok') this.exit(); else this.cancel();
    });
    $('#modalRoot').appendChild(back);
    document.addEventListener('keydown', onKey, true);
    const cancelBtn = dialog.querySelector('[data-exit="cancel"]');
    if (cancelBtn) setTimeout(() => { try { cancelBtn.focus({ preventScroll: true }); } catch (e) { } }, 30);
    this.dialog = { back, dialog, close: finish };
  },
  closeConfirm() { if (this.dialog) this.dialog.close(); },
  // 취소 · 바깥 · ESC — 창만 닫고 가드를 다시 쌓아 앱에 그대로 머문다
  cancel() {
    if (!this.dialog) return;
    this.closeConfirm();
    if (!this.isGuard(history.state)) this.pushGuard();
  },
  // 종료 — 가드가 소비된 지금 자리에서 history.back()을 한 번 더 해 앱에서 빠져나간다
  exit() {
    if (this.exiting) return;
    this.exiting = true;
    this.closeConfirm();
    clearTimeout(this.timer);
    try { history.back(); } catch (e) { }
    // history.back()이 아무 일도 하지 않았을 때(첫 히스토리 항목 — 설치형 PWA 첫 실행 · 새 탭 첫 페이지)를 위한 마무리
    this.timer = setTimeout(() => this.afterExitBack(), 500);
  },
  afterExitBack() {
    if (!this.exiting) return;
    if (document.visibilityState === 'hidden') return;
    // 설치형(PWA) 창이면 창 닫기를 한 번 시도한다 (브라우저가 허용하면 바로 닫힌다)
    const standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
    if (standalone) { try { window.close(); } catch (e) { } }
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (!this.exiting) return;
      if (document.visibilityState === 'hidden') return;
      // 여기까지 왔다는 것은 history.back()이 통하지 않았다는 뜻 — 지금은 뒤로 갈 히스토리가 없으므로
      // 뒤로가기를 한 번 더 누르면 브라우저·설치형 앱이 기본 동작으로 앱을 닫는다.
      // 가드를 잠시 비워 둔 채 한 번 더 뒤로가기를 기다리고, 누르지 않으면 가드를 되살린다.
      UI.toast('뒤로가기를 한 번 더 누르면 앱이 닫힙니다', 2600);
      this.timer = setTimeout(() => this.finishExitWait(), 2800);
    }, standalone ? 350 : 0);
  },
  finishExitWait() {
    if (!this.exiting) return;
    this.exiting = false;
    if (document.visibilityState === 'hidden') return;
    if (!this.isGuard(history.state)) this.pushGuard();
  }
};

// ── 시작 ──
(function boot() {
  Store.load();
  App.applyTheme();
  App.applyFont();
  PinchZoom.init();
  BackExit.init(); // v1.2.38: 뒤로가기 종료 확인 + 열린 창 먼저 닫기
  App.renderTabbar();
  App.refresh(true);
  Store.onChange(() => App.refresh());
  // v1.2.33: 기기에 저장한 내 성경 TXT(IndexedDB)가 있으면 불러와 토라포션 본문에 적용하고 화면을 다시 그린다
  if (typeof TorahBible !== 'undefined') {
    TorahBible.init().then((ok) => { if (ok) App.refresh(); }).catch(() => { });
  }

  // v1.2.18: 구글 드라이브 자동 동기화 — 더보기 상태 표시를 갱신하고, 앱을 켜면 바로 한 번 맞춰 본다
  if (typeof Sync !== 'undefined') {
    Sync.onChange(() => {
      const dot = $('#syncDot'), txt = $('#syncStatusText');
      if (dot) dot.dataset.state = Sync.statusState();
      if (txt) txt.textContent = Sync.statusText();
    });
    Sync.init();
  }

  $('#tabbar').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tab]'); if (!b) return;
    // v1.2.82: 회의 탭은 늘 '이전 회의' 목록부터 (새 회의 초안은 메모리에 남아 있다)
    if (b.dataset.tab === 'ministry') { App.meetingSeg = 'prev'; MeetingsView.sel = null; }
    // v1.2.93: 설교 탭은 늘 '이전 설교' 목록부터 (새 설교 초안은 localStorage에 남아 있다)
    if (b.dataset.tab === 'sermon') App.sermonSeg = 'prev';
    App.go(b.dataset.tab);
  });
  $('#fab').addEventListener('click', () => QuickInput.open());
  $('#btnToday').addEventListener('click', () => App.goToday());
  $('#btnPrevDay').addEventListener('click', () => App.stepDay(-1)); // v1.2.64: 상단 날짜 화살표 — 이전 날
  $('#btnNextDay').addEventListener('click', () => App.stepDay(1)); // v1.2.64: 상단 날짜 화살표 — 다음 날

  // v1.2.41: 실행 중 날짜가 바뀌면(자정 통과 · 백그라운드에서 다시 열기 · 창 포커스) 오늘 날짜를 자동으로 따라간다
  //  - 매분 확인 + 화면 복귀(visibilitychange) + 창 포커스(focus) 시 즉시 확인 — 이틀 이상 지났거나 달력 탭에 있어도 반영
  let lastDay = D.today();
  function syncDayRollover() {
    const k = D.today();
    if (k === lastDay) return;
    const prevDay = lastDay;
    lastDay = k;
    // 이전 오늘 날짜를 보고 있던 상태였다면 새 오늘 날짜로 따라간다
    if (App.date === prevDay) App.date = k;
    if (App.calSel === prevDay) {
      App.calSel = k;
      App.calDate = App.calMode === 'month' ? D.monthStart(k) : D.weekStart(k);
      RoutineWeek.reset(D.weekStart(App.calSel));
    }
    App.refresh();
  }
  setInterval(syncDayRollover, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncDayRollover(); });
  window.addEventListener('focus', syncDayRollover);
  // v1.2.89: 자동 저장 — 화면을 떠나거나 앱이 닫히기 직전에 아직 기록하지 못한 변경(400ms 저장 대기)을 바로 기록한다
  const flushStore = () => { try { Store.flush(); } catch (e) { } };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushStore(); });
  window.addEventListener('pagehide', flushStore);

  // 서비스 워커 (오프라인 캐시) — sw.js는 HTTP 캐시를 거치지 않고 늘 새로 확인한다
  // 새 버전이 준비되어도 화면을 자동으로 새로고침하지 않는다 (메인 화면에 들어온 뒤 스플래시가 다시 뜨는 것 방지) — 다음에 열 때 적용
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch((err) => console.warn('서비스 워커 등록 실패', err));
    });
  }

  // 처음 화면(스플래시): 최소 1.6초 머문 뒤 부드럽게 걷는다 · 화면을 한 번 누르면 바로 닫힌다
  {
    const wait = (ms) => new Promise(r => setTimeout(r, ms));
    const fontsReady = (document.fonts && document.fonts.ready) || Promise.resolve();
    const sp = $('#splash');
    const hideSplash = () => { if (sp && !sp.classList.contains('off')) sp.classList.add('off'); };
    Promise.all([Promise.race([fontsReady, wait(1600)]), wait(1600)]).then(hideSplash);
    if (sp) sp.addEventListener('click', hideSplash);
  }
})();
