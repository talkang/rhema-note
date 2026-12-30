// 레마 노트 (모바일) - 더보기 (돌아보기 · 테마 · 데이터 백업/복원 · .ics · 기본 정보)
'use strict';

function buildICS(events) {
  const f = (d, t) => d.replace(/-/g, '') + (t ? 'T' + t.replace(':', '') + '00' : '');
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Gang-Jeondosa-ui-Haru//KO', 'CALSCALE:GREGORIAN'];
  events.forEach(e => {
    lines.push('BEGIN:VEVENT', `UID:${e.id}@rhema-note`, `DTSTAMP:${stamp}`,
      e.allDay ? `DTSTART;VALUE=DATE:${f(e.date)}` : `DTSTART:${f(e.date, e.start || '00:00')}`,
      ...(e.end && !e.allDay ? [`DTEND:${f(e.date, e.end)}`] : []),
      `SUMMARY:${(e.title || '').replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n')}`,
      ...(e.place ? [`LOCATION:${e.place}`] : []),
      ...(e.note ? [`DESCRIPTION:${(e.note || '').replace(/\n/g, '\\n')}`] : []),
      'END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

const MoreView = {
  month: null,
  gratFilter: 'all', // v1.2.37: 감사 모아보기 기간 필터 — all(전체) | month(이번 달)
  gratQuery: '', // v1.2.37: 감사 모아보기 검색어

  // v1.2.37: 일자별 감사 모아보기 — Store.s.records에서 gratitude가 비어 있지 않은 날을 최신 날짜순으로
  gratitudeEntries() {
    const recs = Store.s.records || {};
    return Object.keys(recs)
      .filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k) && recs[k] && typeof recs[k].gratitude === 'string' && recs[k].gratitude.trim())
      .sort((a, b) => b.localeCompare(a))
      .map(k => ({ k, text: recs[k].gratitude.replace(/\r\n?/g, '\n').trim() }));
  },

  gratitudeHTML(entries) {
    const f = this.gratFilter === 'month' ? 'month' : 'all';
    const items = entries.map(e => `<button type="button" class="grat-item" data-act="grat-open" data-k="${e.k}" data-month="${e.k.slice(0, 7)}" data-search="${esc(e.text.toLowerCase().replace(/\s+/g, ' '))}" aria-label="${D.label(e.k)} 감사 기록 — 눌러서 이 날짜로 이동">
        <span class="grat-date"><b>${D.label(e.k)}</b><span class="grat-go">이 날 보기 ›</span></span>
        <span class="grat-text">${esc(e.text)}</span>
      </button>`).join('');
    const empty = entries.length ? '' : '<div class="empty small grat-empty" id="gratEmpty">오늘 화면의 감사 칸에 적은 기록이 날짜별로 모입니다.</div>';
    return `<section class="section card gratitude-card" id="gratitudeCard">
        <div class="section-head"><h3><span class="grat-head-ico" aria-hidden="true">🙏</span>감사 모아보기</h3><span class="hint" id="gratCount">총 ${entries.length}일</span></div>
        <div class="grat-tools">
          <div class="seg small grat-seg" role="group" aria-label="감사 기간 선택">
            <button type="button" class="seg-btn ${f === 'all' ? 'on' : ''}" data-act="grat-filter" data-v="all" aria-pressed="${f === 'all' ? 'true' : 'false'}">전체</button>
            <button type="button" class="seg-btn ${f === 'month' ? 'on' : ''}" data-act="grat-filter" data-v="month" aria-pressed="${f === 'month' ? 'true' : 'false'}">이번 달</button>
          </div>
          <input type="search" id="gratSearch" class="grat-search" value="${esc(this.gratQuery)}" placeholder="감사 내용 찾기" aria-label="감사 내용 찾기" autocomplete="off" enterkeyhint="search">
        </div>
        <div class="grat-list" id="gratList">${items || empty}</div>
        <div class="empty small grat-noresult" id="gratNoResult" hidden>조건에 맞는 감사 기록이 없습니다.</div>
      </section>`;
  },

  // v1.2.37: 감사 모아보기 기간·검색어 필터 — 화면을 다시 그리지 않고 항목만 보이거나 숨긴다
  applyGratFilter(root) {
    root = root || document;
    const list = root.querySelector('#gratList'); if (!list) return;
    const items = [...list.querySelectorAll('.grat-item')];
    const curMonth = D.today().slice(0, 7);
    const q = String(this.gratQuery || '').trim().toLowerCase().replace(/\s+/g, ' ');
    let shown = 0;
    items.forEach(it => {
      const okMonth = this.gratFilter !== 'month' || it.dataset.month === curMonth;
      const okQ = !q || (it.dataset.search || '').includes(q);
      const show = okMonth && okQ;
      it.hidden = !show;
      if (show) shown++;
    });
    const total = items.length;
    const countEl = root.querySelector('#gratCount');
    if (countEl) countEl.textContent = total === 0 ? '총 0일' : ((this.gratFilter === 'all' && !q) ? `총 ${total}일` : `${shown}일 · 총 ${total}일`);
    const empty = root.querySelector('#gratEmpty');
    if (empty) empty.hidden = total > 0;
    const nores = root.querySelector('#gratNoResult');
    if (nores) nores.hidden = !(total > 0 && shown === 0);
  },

  stats(from, to) {
    const days = []; let k = from;
    while (k <= to) { days.push(k); k = D.add(k, 1); }
    const tasks = Store.s.tasks.filter(t => t.date >= from && t.date <= to && !['forwarded', 'cancelled'].includes(t.status));
    const done = tasks.filter(t => t.status === 'done').length;
    const per = RoutineCfg.active().map(it => ({ it, n: days.filter(d => Routine.on(d, it.key)).length }));
    const sleepDays = days.filter(d => Routine.hours(d) > 0);
    const sleepAvg = sleepDays.length ? sleepDays.reduce((a, d) => a + Routine.hours(d), 0) / sleepDays.length : 0;
    const recs = days.map(d => Store.s.records[d]).filter(Boolean);
    const textDays = recs.filter(r => (r.text || '').trim()).length;
    const gratDays = recs.filter(r => (r.gratitude || '').trim()).length;
    // 수입·지출(ledger) 합계 — 옛 기록처럼 ledger가 없어도 빈 목록으로 건너뜀
    let income = 0, expense = 0, inN = 0, outN = 0;
    recs.forEach(r => (Array.isArray(r.ledger) ? r.ledger : []).forEach(l => {
      const amt = Math.abs(+l.amount || 0);
      if (l.type === 'income') { income += amt; inN++; } else { expense += amt; outN++; }
    }));
    // v1.2.29: 기간 안의 설교노트 — 편수와 적어 둔 날 수
    const sermons = (Store.s.sermons || []).filter(sv => sv && sv.date >= from && sv.date <= to);
    const sermonN = sermons.length;
    const sermonDays = new Set(sermons.map(sv => sv.date)).size;
    return { days: days.length, tasks: tasks.length, done, pct: tasks.length ? Math.round(done / tasks.length * 100) : 0, per, sleepAvg, sleepDays: sleepDays.length, textDays, gratDays, income, expense, inN, outN, sermonN, sermonDays };
  },

  // v1.2.34: 오늘 화면 '오늘의 체크' 헤더(✓ n/m) → 더보기 탭의 돌아보기 화면으로 바로 이동
  openReview() {
    this.month = null; // 이번 달 돌아보기부터 보여 준다
    App.go('more');
    const v = document.querySelector('#view'); if (v) v.scrollTop = 0;
  },

  render(root) {
    const s = Store.s; const today = D.today();
    const mk = this.month || today.slice(0, 7);
    const [y, m] = mk.split('-').map(Number);
    const mStart = `${mk}-01`; const mEnd = `${mk}-${pad(D.daysInMonth(y, m))}`;
    const thisMonth = today.slice(0, 7);
    const monthTo = mk === thisMonth ? today : (mk < thisMonth ? mEnd : null);
    const monthDays = monthTo ? D.diff(monthTo, mStart) + 1 : 0; // 이번 달은 오늘까지
    const ms = monthTo ? this.stats(mStart, monthTo) : null;
    const ws = D.weekStart(today), wTo = D.add(ws, 6);
    const wks = this.stats(ws, wTo);
    const nGoogle = (typeof GOOGLE_CALENDAR_RAW !== 'undefined') ? GOOGLE_CALENDAR_RAW.length : 0;
    const syncReady = (typeof Sync !== 'undefined' && Sync.available) ? Sync.available() : false;
    const nMyIcs = s.events.filter(e => e.importId).length; // v1.2.28: 내 구글 캘린더 .ics로 가져온 일정
    const showBuiltin = s.settings.showBuiltinGoogle !== false; // v1.2.28: 기본 내장 캘린더 표시 여부(기본 켜짐)
    const lk = LedgerLock.isUnlocked();
    const btnColor = (typeof BTN_COLORS !== 'undefined' && BTN_COLORS[s.settings.btnColor]) ? s.settings.btnColor : 'navy'; // v1.2.20: 버튼·포인트 색상
    const curScale = (typeof clampFontScale === 'function') ? clampFontScale(s.settings.fontScale) : 100; // v1.2.31: 글씨 크기(- 100% +)
    const torahTrans = (typeof TORAH_DATA !== 'undefined' && TORAH_DATA.translation) ? TORAH_DATA.translation : '개역한글'; // v1.2.33: 기본 내장 성경 본문 이름
    const gratEntries = this.gratitudeEntries(); // v1.2.37: 일자별 감사 모아보기

    root.innerHTML = `<div class="page more-page">
      <section class="section card review-card">
        <div class="section-head"><h3>돌아보기</h3><span class="hint">주간·월간 완료율과 루틴 통계</span></div>
        <div class="stat-grid">
          <div class="stat"><b>${wks.pct}%</b><span>이번 주 할 일 완료</span><small>${wks.done}/${wks.tasks} · ${D.short(ws)}~${D.short(wTo)}</small></div>
          <div class="stat"><b>${ms ? ms.pct + '%' : '—'}</b><span>이 달 할 일 완료</span><small>${ms ? `${ms.done}/${ms.tasks} · ${monthDays}일` : '아직 오지 않은 달'}</small></div>
        </div>

        <div class="m-nav">
          <button type="button" class="btn sm" data-act="more-mprev">‹ 이전 달</button>
          <b>${y}년 ${m}월 루틴</b>
          <button type="button" class="btn sm" data-act="more-mnext">다음 달 ›</button>
        </div>
        ${ms ? `<div class="rstat">
          ${RoutineCfg.active().map(it => {
            if (it.key === 'sleep') {
              return `<div class="rs-row"><span class="rs-name"><i style="--c:${it.color}">${routineIconHTML(it)}</i>${esc(it.label)}</span>
                <span class="rs-bar"><i style="width:${monthDays ? Math.min(100, ms.sleepDays / monthDays * 100) : 0}%"></i></span>
                <b>평균 ${ms.sleepAvg ? Routine.fmt(ms.sleepAvg) + '시간' : '—'}</b><small>${ms.sleepDays}일 기록</small></div>`;
            }
            const p = ms.per.find(x => x.it.key === it.key);
            return `<div class="rs-row"><span class="rs-name"><i style="--c:${it.color}">${routineIconHTML(it)}</i>${esc(it.label)}</span>
              <span class="rs-bar"><i style="width:${monthDays ? p.n / monthDays * 100 : 0}%"></i></span>
              <b>${p.n}/${monthDays}일</b><small>${monthDays ? Math.round(p.n / monthDays * 100) : 0}%</small></div>`;
          }).join('') || '<div class="empty small">표시할 체크 항목이 없습니다.</div>'}
        </div>
        <div class="daily-stat-label">이 달 일일 기록</div>
        <div class="rstat">
          <div class="rs-row"><span class="rs-name"><i style="--c:var(--accent)">📝</i>오늘의 기록</span>
            <span class="rs-bar"><i style="width:${monthDays ? ms.textDays / monthDays * 100 : 0}%"></i></span>
            <b>${ms.textDays}/${monthDays}일</b><small>${monthDays ? Math.round(ms.textDays / monthDays * 100) : 0}%</small></div>
          <button type="button" class="rs-row rs-link" data-act="grat-jump" aria-label="감사 모아보기로 이동 — 이 달 감사 ${ms.gratDays}일 기록"><span class="rs-name"><i style="--c:var(--B)">🙏</i>감사</span>
            <span class="rs-bar"><i style="width:${monthDays ? ms.gratDays / monthDays * 100 : 0}%"></i></span>
            <b>${ms.gratDays}/${monthDays}일</b><small>${monthDays ? Math.round(ms.gratDays / monthDays * 100) : 0}%</small></button>
          <div class="rs-row"><span class="rs-name"><i style="--c:var(--church)">📖</i>설교노트</span>
            <span class="rs-bar"><i style="width:${monthDays ? ms.sermonDays / monthDays * 100 : 0}%"></i></span>
            <b>${ms.sermonN}편</b><small>${ms.sermonDays}일</small></div>
        </div>
        <div class="daily-stat-label">이 달 수입·지출</div>
        ${lk ? `<div class="stat-grid">
          <div class="stat"><b class="amt">${wonFmt(ms.income)}원</b><span>이 달 수입</span><small>${ms.inN}건</small></div>
          <div class="stat"><b class="amt">${wonFmt(ms.expense)}원</b><span>이 달 지출</span><small>${ms.outN}건 · 차액 ${ms.income - ms.expense >= 0 ? '+' : '−'}${wonFmt(Math.abs(ms.income - ms.expense))}원</small></div>
        </div>` : `<button type="button" class="stat-locked" data-act="lock-unlock">내역·전체 보기 (비밀번호 입력)</button>`}` : '<div class="empty small">이 달의 통계는 아직 없습니다.</div>'}
        <div class="small muted" style="margin-top:10px;line-height:1.7">이번 주 루틴 달성: ${wks.per.length ? wks.per.map(x => `${esc(x.it.label)} ${x.n}/7`).join(' · ') : '표시할 체크 항목 없음'}<br>${RoutineCfg.isOn('sleep') ? `이번 주 수면: ${wks.sleepAvg ? '평균 ' + Routine.fmt(wks.sleepAvg) + '시간 (' + wks.sleepDays + '일 기록)' : '기록 없음'}<br>` : ''}이번 주 일일 기록: 오늘의 기록 ${wks.textDays}/7일 · 감사 ${wks.gratDays}/7일${wks.sermonN ? ` · 설교노트 ${wks.sermonN}편` : ''}<br>이번 주 수입·지출: ${lk ? `수입 ${wonFmt(wks.income)}원 (${wks.inN}건) · 지출 ${wonFmt(wks.expense)}원 (${wks.outN}건)` : '잠금 상태'}</div>
      </section>

      ${this.gratitudeHTML(gratEntries)}

      <section class="section card">
        <div class="section-head"><h3>테마</h3><span class="hint">밝게/어둡게 · 종이색 · 버튼색 · 글꼴 · 글씨 크기</span></div>
        <div class="seg small">
          <button type="button" class="seg-btn ${!s.settings.dark ? 'on' : ''}" data-act="theme-dark" data-v="0">밝게</button>
          <button type="button" class="seg-btn ${s.settings.dark ? 'on' : ''}" data-act="theme-dark" data-v="1">어둡게</button>
        </div>
        <div class="swatches">
          ${Object.entries(BG_THEMES).map(([name, th]) => `<button type="button" class="swatch ${s.settings.bg === name ? 'on' : ''}" data-act="theme-bg" data-bg="${name}"><i style="background:${th.paper};border-color:${th.frame};box-shadow:inset 0 0 0 3px ${th.soft}"></i><span>${name}</span></button>`).join('')}
        </div>
        <label class="f">버튼색</label>
        <div class="swatches btn-swatches" role="group" aria-label="버튼색 선택">
          ${Object.entries(BTN_COLORS).map(([key, c]) => `<button type="button" class="swatch btn-swatch ${btnColor === key ? 'on' : ''}" data-act="theme-btn" data-btn-color="${key}" aria-pressed="${btnColor === key ? 'true' : 'false'}" style="--ring:${c.accent}"><i style="background:${c.accent}"></i><span>${c.label}</span></button>`).join('')}
        </div>
        <p class="small muted" style="margin:6px 0 0;line-height:1.6">계절에 따라 버튼색을 고르면 버튼과 옅은 하이라이트(오늘 일정·내역 보기·백업·잠금·동기화 버튼)가 함께 바뀝니다. 어둡게 테마에서는 형광 노랑을 그대로 씁니다.</p>
        <label class="f">글꼴</label>
        <div class="seg small" role="group" aria-label="글꼴 선택">
          <button type="button" class="seg-btn ${s.settings.font !== 'system' && s.settings.font !== 'pencil' ? 'on' : ''}" data-act="font-set" data-v="serif">기본 서체</button>
          <button type="button" class="seg-btn ${s.settings.font === 'system' ? 'on' : ''}" data-act="font-set" data-v="system">시스템 폰트</button>
          <button type="button" class="seg-btn ${s.settings.font === 'pencil' ? 'on' : ''}" data-act="font-set" data-v="pencil">연필체</button>
        </div>
        <p class="small muted" style="margin:6px 0 0;line-height:1.6">기본 서체는 고운바탕·고운돋움 글꼴, 시스템 폰트는 이 기기의 기본 글꼴입니다. 연필체는 나눔바른펜(단정하고 또박또박한 정자 펜글씨) 글꼴입니다.</p>
        <label class="f">글씨 크기</label>
        <div class="font-scale-ctl" role="group" aria-label="글씨 크기 조절">
          <button type="button" class="fs-btn" data-act="font-scale-step" data-step="-1" aria-label="글씨 작게"${curScale <= FONT_SCALE_MIN ? ' disabled' : ''}>−</button>
          <button type="button" class="fs-val" data-act="font-scale-reset" title="누르면 기본 100%로" aria-label="글씨 크기 ${curScale}% — 누르면 기본 100%로">${curScale}%</button>
          <button type="button" class="fs-btn" data-act="font-scale-step" data-step="1" aria-label="글씨 크게"${curScale >= FONT_SCALE_MAX ? ' disabled' : ''}>＋</button>
        </div>
        <p class="small muted" style="margin:6px 0 0;line-height:1.6">− · ＋ 를 누를 때마다 5%씩 조절됩니다(최소 ${FONT_SCALE_MIN}% ~ 최대 ${FONT_SCALE_MAX}%). 가운데 <b>${curScale}%</b> 배지를 누르면 기본 100%로 돌아갑니다. 화면(또는 팝업) 위에서 <b>두 손가락을 벌리거나 오므려</b> 글씨를 키우고 줄일 수도 있습니다. 앱 전체 글씨(본문·입력창·설교노트·기도·꿈·일정·팝업)가 바로 바뀌고, 상단바·하단 탭바·날짜 카드는 자리를 지키도록 그대로 둡니다.</p>
      </section>

      ${this.torahBibleHTML()}

      <section class="section card" id="routineCfgCard">
        <div class="section-head"><h3><svg class="sec-check-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="체크"><path d="M5 12.5l4.5 4.5 9.5-10"/></svg>일일 체크 항목 관리</h3><span class="hint">${RoutineCfg.active().length}/${RoutineCfg.all().length} 표시 중</span></div>
        ${this.routineCfgHTML()}
      </section>

      <section class="section card" id="gcalConnectCard">
        <div class="section-head"><h3><svg class="sec-gcal-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/></svg>내 구글 캘린더 연결</h3><span class="hint">.ics 불러오기</span></div>
        <div class="gcal-status">내 .ics 일정 <b id="myIcsCount">${nMyIcs}개</b>${nMyIcs ? '' : ' · 아직 연결하지 않았습니다'}</div>
        <div class="gcal-actions">
          <button type="button" class="btn dark gcal-import" data-act="import-ics">내 구글 캘린더 .ics 불러오기</button>
          <button type="button" class="btn gcal-clear" data-act="clear-ics"${nMyIcs ? '' : ' disabled'}>내 .ics 일정 지우기</button>
        </div>
        <details class="gcal-guide">
          <summary>처음이신가요? 구글 캘린더 .ics 내보내기 3단계</summary>
          <ol>
            <li><b>PC·웹 Google 캘린더</b>(calendar.google.com)를 엽니다.</li>
            <li>오른쪽 위 <b>⚙ 설정</b> → 왼쪽 <b>내 캘린더</b>에서 연결할 캘린더를 고르고 <b>캘린더 내보내기(.ics)</b>를 누릅니다. (또는 설정 → <b>가져오기 및 내보내기 → 내보내기</b>)</li>
            <li>내려받은 <b>.ics</b> 파일을 위 <b>내 구글 캘린더 .ics 불러오기</b> 버튼으로 고릅니다.</li>
          </ol>
          <p class="small muted" style="margin:6px 0 0;line-height:1.65">스마트폰 Google 캘린더 앱에는 내보내기 메뉴가 없어 PC·웹에서 .ics 파일을 받아야 합니다. 파일을 휴대폰으로 옮긴 뒤 불러와도 되고, 이미 가져온 일정은 다시 불러와도 중복되지 않습니다.</p>
        </details>
        ${nGoogle ? `<label class="checkrow gcal-toggle"><input type="checkbox" data-act="builtin-google" ${showBuiltin ? 'checked' : ''}> <span>기본 내장 캘린더 ${nGoogle}개 표시</span></label>
        <p class="small muted" style="margin:2px 0 0;line-height:1.65">끄면 오늘 일정·달력·디데이에서 기본 내장 일정이 숨겨집니다.</p>` : ''}
      </section>

      ${syncReady ? `<section class="section card" id="syncCard">
        <div class="section-head"><h3>구글 드라이브 동기화</h3><span class="hint">폰 ↔ 태블릿 자동</span></div>
        <div class="sync-state"><span class="sync-dot" id="syncDot" data-state="${typeof Sync !== 'undefined' ? Sync.statusState() : 'idle'}"></span><span id="syncStatusText">${typeof Sync !== 'undefined' ? esc(Sync.statusText()) : '자동 동기화 꺼짐'}</span></div>
        <div class="btn-grid">
          <button type="button" class="btn" data-act="sync-now">지금 동기화</button>
          <button type="button" class="btn" data-act="sync-pull">드라이브에서 가져오기</button>
        </div>
        <p class="small muted" style="line-height:1.7;margin:10px 0 0">이 계정의 Google 드라이브에 <b>rhema-note-sync.json</b> 파일로 저장됩니다. 앱을 켜거나 화면으로 돌아올 때, 그리고 무엇이든 저장할 때마다 자동으로 폰과 태블릿이 같은 자료를 주고받습니다.</p>
      </section>` : ''}

      <section class="section card">
        <div class="section-head"><h3>데이터 백업 · 복원</h3><span class="hint">백업 파일 내보내기·불러오기</span></div>
        <div class="btn-grid">
          <button type="button" class="btn" data-act="export-json">JSON 내보내기</button>
          <button type="button" class="btn" data-act="import-json">JSON 불러오기</button>
          <button type="button" class="btn" data-act="import-ics">.ics 일정 가져오기</button>
          <button type="button" class="btn" data-act="export-ics">.ics 일정 내보내기</button>
        </div>
        <p class="small muted" style="line-height:1.7;margin:10px 0 0">JSON에는 할 일·일정·설교노트·기도(응답 날짜·응답 기록 포함)·회의록·만다라트·꿈 기록·매일 체크·일일 기록(오늘의 기록·감사·수입·지출·날씨)이 모두 담깁니다. <b>.ics</b>는 구글 캘린더에서 내보낸 일정 파일을 가져오거나, 내가 적은 일정을 다른 캘린더 앱으로 내보냅니다.</p>
      </section>

      <section class="section card lock-card">
        <div class="section-head"><h3>가계부 잠금</h3><span class="hint">수입·지출 비밀번호</span></div>
        <div class="small muted" style="line-height:1.7">수입·지출 내역·합계와 이 통계는 앱을 열 때마다 잠겨 있습니다. 비밀번호(4자리 숫자 또는 문자열)를 입력해야 내역·전체 보기를 볼 수 있습니다. 새 내역 1건 기록은 잠금 상태에서도 오늘 화면에서 바로 적을 수 있습니다.<br>지금 상태: <b>${lk ? '잠금 해제됨' : (LedgerLock.hasPin() ? '잠김' : '비밀번호 미설정 · 잠김')}</b>${LedgerLock.hint() ? ` · 힌트: ${esc(LedgerLock.hint())}` : ''}</div>
        <div class="btn-grid" style="margin-top:10px">
          <button type="button" class="btn" data-act="lock-setup">${LedgerLock.hasPin() ? '가계부 잠금 비밀번호 변경' : '가계부 잠금 비밀번호 설정'}</button>
          <button type="button" class="btn" data-act="lock-toggle">${lk ? '가계부 잠그기' : '가계부 잠금 풀기'}</button>
        </div>
      </section>

      <section class="section card">
        <div class="section-head"><h3>기본 정보</h3></div>
        <div class="set-row">
          <label class="f" for="setChurch">교회 이름</label>
          <input type="text" id="setChurch" value="${esc(s.settings.churchName || '')}" placeholder="예: 우리 교회" autocomplete="off">
        </div>
        <div class="set-row">
          <label class="f" for="setOwner">내 이름</label>
          <input type="text" id="setOwner" value="${esc(s.settings.ownerName || '')}" placeholder="예: 내 이름" autocomplete="off">
        </div>
      </section>

      <section class="section card about">
        <div class="section-head"><h3>앱 정보</h3></div>
        <div class="about-row"><img src="icons/icon-192.png?v=1.2.98" alt=""><div><b>레마 노트</b><div class="small muted">모바일 PWA · v${typeof APP_VERSION !== 'undefined' ? APP_VERSION : '1.2.98'} · 오프라인 사용 가능</div></div></div>
        <div class="small muted" style="line-height:1.8;margin-top:8px">
          ${nGoogle ? `· 구글 캘린더 일정 ${nGoogle}개 내장<br>` : ''}
          · 토라포션 54개(토라·하프타라·브릿 하다샤, ${esc(torahTrans)} 본문 내장) · 교회력 절기 · 대한민국 공휴일/음력<br>
          · 모든 자료는 이 기기의 브라우저(localStorage)에만 저장됩니다. JSON 백업으로 다른 기기에 옮길 수 있습니다.
        </div>
      </section>
    </div>`;

    this.bind(root);
  },

  // ✅ 일일 체크 항목 관리 (v1.2.11) — 기본 6종·직접 추가 항목 모두 표시/숨김 · 이름 수정(v1.2.15) · 추가·삭제
  routineCfgHTML() {
    const list = RoutineCfg.all();
    const rows = list.map(it => `<div class="rc-row ${it.hidden ? 'off' : ''}" data-key="${esc(it.key)}">
        <button type="button" class="rc-drag" data-key="${esc(it.key)}" aria-label="${esc(it.label)} 순서 바꾸기 — 잡고 위아래로 끌기" title="잡고 위아래로 끌어서 순서 바꾸기"><svg viewBox="0 0 16 20" width="16" height="20" fill="currentColor" aria-hidden="true"><circle cx="4.5" cy="4" r="1.6"/><circle cx="11.5" cy="4" r="1.6"/><circle cx="4.5" cy="10" r="1.6"/><circle cx="11.5" cy="10" r="1.6"/><circle cx="4.5" cy="16" r="1.6"/><circle cx="11.5" cy="16" r="1.6"/></svg></button>
        <label class="rc-toggle"><input type="checkbox" data-act="rtcfg-toggle" data-key="${esc(it.key)}" ${it.hidden ? '' : 'checked'} aria-label="${esc(it.label)} 표시">
          <span class="rc-ic" style="--c:${it.color}">${routineIconHTML(it)}</span>
          <span class="rc-name">${esc(it.label)}${it.builtin ? '' : ' <small class="muted">· 직접 추가</small>'}</span></label>
        <span class="rc-edit-wrap">
          <input type="text" class="rc-rename" maxlength="12" value="${esc(it.label)}" aria-label="${esc(it.label)} 새 이름" autocomplete="off" enterkeyhint="done">
          <button type="button" class="btn dark sm rc-save" data-act="rtcfg-save" data-key="${esc(it.key)}">저장</button>
          <button type="button" class="btn sm rc-cancel" data-act="rtcfg-cancel" data-key="${esc(it.key)}">취소</button>
        </span>
        <button type="button" class="rc-edit" data-act="rtcfg-edit" data-key="${esc(it.key)}" aria-label="${esc(it.label)} 이름 수정" title="이름 수정">${PENCIL_ICON}</button>
        ${it.builtin ? '' : `<button type="button" class="rc-del" data-act="rtcfg-del" data-key="${esc(it.key)}" aria-label="${esc(it.label)} 삭제">🗑</button>`}
      </div>`).join('');
    return `<div class="rc-list">${rows}</div>
      <div class="rc-add">
        <div class="rc-emoji-row">
          <input type="text" id="rcIcon" class="rc-icon" maxlength="8" placeholder="😀" aria-label="새 항목 이모지 (직접 입력하거나 고르기)" autocomplete="off">
          <div class="rc-presets">${ROUTINE_EMOJI_PRESETS.map(e => `<button type="button" class="rc-emo" data-act="rtcfg-emo" data-emo="${e}" aria-label="이모지 ${e}">${e}</button>`).join('')}</div>
        </div>
        <div class="rc-add-row">
          <input type="text" id="rcName" placeholder="새 체크 항목 이름 (예: 독서, 산책)" maxlength="12" aria-label="새 체크 항목 이름" autocomplete="off" enterkeyhint="done">
          <button type="button" class="btn dark sm" data-act="rtcfg-add">추가</button>
        </div>
      </div>
      <p class="small muted" style="line-height:1.7;margin:8px 0 0">체크를 끄면 오늘의 체크·주간 체크표·돌아보기 통계에서 숨겨집니다. 지난 기록은 그대로 남아 있어 다시 켜면 그대로 보입니다. 각 항목 오른쪽의 <b>${PENCIL_ICON}</b>를 누르면 기본 항목도 이름을 바꿀 수 있습니다. 왼쪽의 <b>⋮⋮</b> 핸들을 잡고 위아래로 끌면 항목 순서를 바꿀 수 있고, 바꾼 순서는 오늘 화면 체크 열·주간 체크표에도 바로 적용됩니다. 이모지는 직접 적거나 위에서 골라도 됩니다. 수면시간은 😴 아이콘이나 시간 배지를 누르면 시간 선택 창이 열립니다.</p>`;
  },

  async renameRoutineItem(key, value) {
    const r = RoutineCfg.rename(key, value);
    if (r.empty) { UI.toast('이름을 적어 주세요'); return; }
    if (r.dup) { UI.toast('이미 같은 이름의 항목이 있습니다'); return; }
    if (r.same) { UI.toast('이름이 그대로입니다'); return; }
    if (r.ok) UI.toast(`'${r.label}' 이름으로 바꿨습니다`);
  },

  async addRoutineItem(root) {
    const nameEl = $('#rcName', root), iconEl = $('#rcIcon', root);
    const label = nameEl ? nameEl.value.trim() : '';
    if (!label) { UI.toast('새 체크 항목 이름을 적어 주세요'); nameEl && nameEl.focus(); return; }
    const r = RoutineCfg.add(label, iconEl ? iconEl.value : '');
    if (!r) return;
    if (r.dup) { UI.toast('이미 같은 이름의 항목이 있습니다'); nameEl && nameEl.focus(); return; }
    if (r.full) { UI.toast(`항목은 최대 ${ROUTINE_MAX_ITEMS}개까지 넣을 수 있습니다`); return; }
    UI.toast(`'${r.label}' 항목을 추가했습니다`);
  },

  async delRoutineItem(key) {
    const it = RoutineCfg.byKey(key);
    if (!it || it.builtin) return;
    const ok = await UI.confirm(`'${esc(it.label)}' 항목을 삭제할까요?<br>지금까지 체크한 기록도 함께 지워집니다.`, '삭제');
    if (!ok) return;
    RoutineCfg.remove(key);
    UI.toast('항목을 삭제했습니다');
  },

  // ✅ v1.2.33: 더보기 → 📖 토라포션 성경 본문 — 기본 내장 본문 vs 내 성경 TXT 적용 상태 · 불러오기/되돌리기
  torahBibleHTML() {
    const ci = (typeof TorahBible !== 'undefined' && TorahBible.active()) ? TorahBible.info() : null;
    const total = (typeof TorahBible !== 'undefined') ? TorahBible.total() : ((typeof TORAH_DATA !== 'undefined' && TORAH_DATA.verses) ? Object.keys(TORAH_DATA.verses).length : 0);
    const def = (typeof TORAH_DATA !== 'undefined' && TORAH_DATA.translation) ? TORAH_DATA.translation : '개역한글';
    let when = '';
    try { when = ci && ci.savedAt ? new Date(ci.savedAt).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''; } catch (e) { when = ''; }
    return `<section class="section card" id="torahBibleCard">
        <div class="section-head"><h3>📖 토라포션 성경 본문</h3><span class="hint">내 성경 TXT 불러오기</span></div>
        ${ci
          ? `<div class="tbh-cur">현재 본문: 내 성경 TXT 적용 중 — <b>${esc(ci.name)}</b></div>
             <div class="tbh-meta">파일: <span class="tbh-file">${esc(ci.fileName)}</span> · <b>66권 전체 ${ci.count.toLocaleString('ko-KR')}절 저장</b> (토라포션 ${(ci.torahCount != null ? ci.torahCount : ci.count).toLocaleString('ko-KR')} / ${ci.total.toLocaleString('ko-KR')}절)${ci.encoding ? ` · ${esc(ci.encoding)}` : ''}${when ? ` · ${esc(when)} 저장` : ''}</div>
             <div class="tbh-meta">역본: <b>${esc(ci.name)}</b> — 토라포션 <b>본문 읽기</b> 창과 설교의 <b>성경 본문</b> 불러오기에서 기본 내장 본문(${esc(def)})보다 우선 표시하고, 파일에 없는 절은 기본 본문으로 채웁니다.</div>`
          : `<div class="tbh-cur">현재 본문: 기본 내장 — <b>${esc(def)}</b></div>
             <div class="tbh-meta">토라포션 ${total.toLocaleString('ko-KR')}절 내장 (토라·하프타라·브릿 하다샤)</div>`}
        <div class="tbh-actions">
          <button type="button" class="btn dark" data-act="torah-bible-import">내 성경 텍스트(.txt) 불러오기</button>
          <button type="button" class="btn" data-act="torah-bible-reset"${ci ? '' : ' disabled'}>기본 본문으로 되돌리기</button>
        </div>
        <p class="small muted" style="margin:10px 0 0;line-height:1.7">예: <b>"창 1:1 태초에..."</b> 또는 <b>"창세기 1:1 ..."</b> 형식의 .txt 파일(UTF-8 · EUC-KR 자동 인식 · <b>01|1:1</b> 책번호 형식도 가능). 66권 전체 절을 이 기기에만 저장하고(토라포션에 필요한 ${total.toLocaleString('ko-KR')}절 포함), 토라포션 <b>본문 읽기</b> 창과 설교의 <b>성경 본문</b> 불러오기에서 기본 본문(${esc(def)})보다 우선 보여 줍니다.</p>
      </section>`;
  },

  // v1.2.33: 내 성경 TXT 불러오기 — 파일을 바이트로 읽어 UTF-8 → EUC-KR 자동 판별 후 7,817절 매칭 저장
  async importTorahBible() {
    if (typeof TorahBible === 'undefined') { UI.toast('성경 본문 저장소를 불러오지 못했습니다'); return; }
    const picked = await UI.pickFileBuffer('.txt,text/plain');
    if (!picked) return;
    const prev = TorahBible.info();
    const newName = TorahBible.transName(picked.name);
    if (prev) {
      const ok = await UI.confirm(`지금 적용 중인 내 성경 <b>${esc(prev.name)}</b>(66권 ${prev.count.toLocaleString('ko-KR')}절)을 새 파일 <b>${esc(newName)}</b>(으)로 바꿀까요?`, '바꾸기');
      if (!ok) return;
    }
    UI.toast('성경 TXT를 읽는 중…');
    let res;
    try { res = await TorahBible.importBuffer(picked.name, picked.buffer); }
    catch (err) { UI.modal({ title: '불러오지 못했습니다', body: `<p>${esc((err && err.message) || String(err))}</p>` }); return; }
    if (res.zero) {
      UI.toast(`인식한 구절이 없습니다 — "창 1:1 …" 또는 "창세기 1:1 …" 형식의 .txt인지 확인해 주세요`, 3400);
      return;
    }
    App.refresh();
    UI.toast(`성경 ${res.count.toLocaleString('ko-KR')}절 저장 (토라포션 ${res.torahCount.toLocaleString('ko-KR')}/${res.total.toLocaleString('ko-KR')}절) — 내 성경 '${res.name}'`, 3000);
  },

  // v1.2.33: 기본 본문으로 되돌리기 — 저장한 내 성경 TXT를 지우고 기본 내장 본문으로 복귀
  async resetTorahBible() {
    const info = (typeof TorahBible !== 'undefined') ? TorahBible.info() : null;
    if (!info) { UI.toast('이미 기본 본문을 쓰고 있습니다'); return; }
    const def = (typeof TORAH_DATA !== 'undefined' && TORAH_DATA.translation) ? TORAH_DATA.translation : '기본'; 
    const ok = await UI.confirm(`내 성경 <b>${esc(info.name)}</b> 적용을 지우고 기본 본문(<b>${esc(def)}</b>)으로 되돌릴까요?<br>가진 TXT 파일은 그대로이고, 언제든 다시 불러올 수 있습니다.`, '되돌리기');
    if (!ok) return;
    try { await TorahBible.clear(); } catch (e) { }
    App.refresh();
    UI.toast(`기본 본문(${def})으로 되돌렸습니다`);
  },

  bind(root) {
    UI.delegate(root, 'click', '[data-act]', async (e, el) => {
      const a = el.dataset.act;
      if (a === 'grat-filter') {
        this.gratFilter = el.dataset.v === 'month' ? 'month' : 'all';
        root.querySelectorAll('.grat-seg .seg-btn').forEach(b => { const on = b.dataset.v === this.gratFilter; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
        this.applyGratFilter(root);
      }
      else if (a === 'grat-jump') {
        const mk = this.month || D.today().slice(0, 7);
        this.gratFilter = mk === D.today().slice(0, 7) ? 'month' : 'all';
        root.querySelectorAll('.grat-seg .seg-btn').forEach(b => { const on = b.dataset.v === this.gratFilter; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
        this.applyGratFilter(root);
        const card = root.querySelector('#gratitudeCard');
        if (card) {
          card.scrollIntoView({ behavior: 'smooth', block: 'start' });
          card.classList.remove('grat-flash'); void card.offsetWidth; card.classList.add('grat-flash');
          setTimeout(() => card.classList.remove('grat-flash'), 1100);
        }
      }
      else if (a === 'grat-open') {
        const k = el.dataset.k;
        if (k) {
          App.go('today', k); // v1.2.37: 감사 항목 → 오늘 탭의 해당 날짜로 이동해 이어서 쓰거나 수정
          setTimeout(() => {
            const g = document.querySelector('#grat'); if (!g) return;
            const card = g.closest('.daily-card') || g;
            card.scrollIntoView({ block: 'center' });
            try { g.focus({ preventScroll: true }); } catch (err) { g.focus(); }
            card.classList.remove('grat-target'); void card.offsetWidth; card.classList.add('grat-target');
            setTimeout(() => card.classList.remove('grat-target'), 1200);
          }, 60);
        }
      }
      else if (a === 'more-mprev') { this.shiftMonth(-1); }
      else if (a === 'more-mnext') { this.shiftMonth(1); }
      else if (a === 'theme-dark') { Store.change(st => { st.settings.dark = el.dataset.v === '1'; }); App.applyTheme(); }
      else if (a === 'theme-bg') { Store.change(st => { st.settings.bg = el.dataset.bg; }); App.applyTheme(); }
      else if (a === 'theme-btn') { Store.change(st => { st.settings.btnColor = el.dataset.btnColor; }); App.applyTheme(); } // v1.2.20: 버튼·포인트 색상 4종 — 누르는 즉시 저장·동기화
      else if (a === 'font-set') { Store.change(st => { const v = el.dataset.v; st.settings.font = (v === 'system' || v === 'pencil') ? v : 'serif'; }); App.applyFont(); } // v1.2.21: 'pencil' 연필체 추가 · v1.2.23: 개구체(Gaegu) · v1.2.24: 주소미체(Jusomi) · v1.2.46: 요르망(YorMang) · v1.2.56: 나눔손글씨 하나손글씨(NanumHana) · v1.2.57: 나눔바른펜(NanumBarunpen)
      else if (a === 'font-scale-step') { const d = Number(el.dataset.step) || 0; Store.change(st => { st.settings.fontScale = clampFontScale(Number(st.settings.fontScale) + d * FONT_SCALE_STEP); }); App.applyFont(); } // v1.2.31: 글씨 크기 −/＋ (5%씩, 85~200% · v1.2.32 최대 200%)
      else if (a === 'font-scale-reset') { Store.change(st => { st.settings.fontScale = FONT_SCALE_DEFAULT; }); App.applyFont(); UI.toast('글씨 크기를 기본 100%로 되돌렸습니다'); } // v1.2.31: 가운데 % 배지 — 누르면 100%로 복귀
      else if (a === 'torah-bible-import') this.importTorahBible(); // v1.2.33: 토라포션 성경 본문 — 내 성경 TXT 불러오기
      else if (a === 'torah-bible-reset') this.resetTorahBible(); // v1.2.33: 기본 내장 본문으로 되돌리기
      else if (a === 'export-json') this.exportJSON();
      else if (a === 'import-json') this.importJSON();
      else if (a === 'sync-now') this.syncNow();
      else if (a === 'sync-pull') this.syncPull();
      else if (a === 'import-ics') this.importICS();
      else if (a === 'clear-ics') this.clearICS();
      else if (a === 'export-ics') this.exportICS();
      else if (a === 'lock-unlock') LedgerLock.openUnlock();
      else if (a === 'lock-setup') LedgerLock.openChange();
      else if (a === 'lock-toggle') {
        if (LedgerLock.isUnlocked()) { LedgerLock.lock(); App.refresh(); UI.toast('가계부를 잠갔습니다'); }
        else LedgerLock.openUnlock();
      }
      else if (a === 'rtcfg-add') this.addRoutineItem(root);
      else if (a === 'rtcfg-del') this.delRoutineItem(el.dataset.key);
      else if (a === 'rtcfg-edit') {
        const row = el.closest('.rc-row'); if (!row) return;
        root.querySelectorAll('.rc-row.editing').forEach(r => { if (r !== row) r.classList.remove('editing'); });
        row.classList.add('editing');
        const inp = row.querySelector('.rc-rename');
        if (inp) { inp.value = (RoutineCfg.byKey(el.dataset.key) || {}).label || inp.value; inp.focus(); inp.select(); }
      }
      else if (a === 'rtcfg-save') {
        const row = el.closest('.rc-row'); const inp = row && row.querySelector('.rc-rename');
        if (inp) this.renameRoutineItem(el.dataset.key, inp.value);
      }
      else if (a === 'rtcfg-cancel') {
        const row = el.closest('.rc-row'); if (row) row.classList.remove('editing');
      }
      else if (a === 'rtcfg-emo') {
        const ic = $('#rcIcon', root); if (ic) ic.value = el.dataset.emo;
        const nm = $('#rcName', root); nm && nm.focus();
      }
    });
    // 항목 표시/숨김 체크박스 (change)
    UI.delegate(root, 'change', 'input[data-act="rtcfg-toggle"]', (e, el) => {
      RoutineCfg.toggle(el.dataset.key);
    });
    // 기본 내장 캘린더 표시 켜기/끄기
    UI.delegate(root, 'change', 'input[data-act="builtin-google"]', (e, el) => {
      Store.change(st => { st.settings.showBuiltinGoogle = !!el.checked; });
      UI.toast(el.checked ? '기본 내장 캘린더를 표시합니다' : '기본 내장 캘린더를 숨겼습니다 · 내 .ics 일정만 보입니다');
    });
    const rcName = $('#rcName', root);
    rcName && rcName.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); this.addRoutineItem(root); } });
    // 이름 수정 입력칸: Enter 저장 · Escape 취소 (v1.2.15)
    root.querySelectorAll('.rc-rename').forEach((inp) => {
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.isComposing) {
          e.preventDefault();
          const row = inp.closest('.rc-row');
          if (row) this.renameRoutineItem(row.dataset.key, inp.value);
        } else if (e.key === 'Escape') {
          const row = inp.closest('.rc-row'); if (row) row.classList.remove('editing');
        }
      });
    });

    // v1.2.24: 드래그 핸들로 일일 체크 항목 순서 바꾸기 (포인터 = 터치·마우스 겸용)
    this.bindRoutineDrag(root);

    const gratSearch = $('#gratSearch', root);
    gratSearch && gratSearch.addEventListener('input', (e) => { this.gratQuery = e.target.value || ''; this.applyGratFilter(root); });
    this.applyGratFilter(root);

    const church = $('#setChurch', root);
    church && church.addEventListener('input', (e) => { Store.s.settings.churchName = e.target.value; Store.save(); });
    const owner = $('#setOwner', root);
    owner && owner.addEventListener('input', (e) => { Store.s.settings.ownerName = e.target.value; Store.save(); });
  },

  // v1.2.24: 일일 체크 항목 드래그 핸들 — 잡고 위아래로 끌면 행이 따라 움직이고, 놓으면 settings.routineItems 순서를 저장한다
  //   · Pointer Events(터치·마우스 겸용) + setPointerCapture + CSS touch-action:none(핸들에서만)
  //   · 끌어 옮기는 동안은 DOM에서 행을 직접 옮겨(insertBefore) 삽입 위치를 바로 보여 주고, 놓을 때 한 번만 RoutineCfg.reorder()로 저장
  bindRoutineDrag(root) {
    const list = root.querySelector('.rc-list');
    if (!list) return;
    const finish = (row, handle, pointerId) => {
      try { handle.releasePointerCapture(pointerId); } catch (e) {}
      row.classList.remove('dragging'); list.classList.remove('dragging'); handle.classList.remove('active');
      const keys = [...list.querySelectorAll('.rc-row')].map(r => r.dataset.key);
      const cur = RoutineCfg.all().map(it => it && it.key);
      if (keys.join('|') === cur.join('|')) return;
      const r = RoutineCfg.reorder(keys);
      if (r && r.ok) UI.toast('일일 체크 항목 순서를 바꿨습니다');
    };
    list.addEventListener('pointerdown', (e) => {
      const handle = e.target.closest('.rc-drag');
      if (!handle || !list.contains(handle)) return;
      const row = handle.closest('.rc-row');
      if (!row) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      const pointerId = e.pointerId;
      try { handle.setPointerCapture(pointerId); } catch (err) {}
      row.classList.add('dragging'); list.classList.add('dragging'); handle.classList.add('active');
      const move = (ev) => {
        if (ev.pointerId !== pointerId) return;
        ev.preventDefault();
        const y = ev.clientY;
        const others = [...list.querySelectorAll('.rc-row:not(.dragging)')];
        let before = null;
        for (const r of others) {
          const rect = r.getBoundingClientRect();
          if (y < rect.top + rect.height / 2) { before = r; break; }
        }
        if (before) { if (row.nextElementSibling !== before) list.insertBefore(row, before); }
        else if (row !== list.lastElementChild) list.appendChild(row);
      };
      const end = (ev) => {
        if (ev.pointerId !== pointerId) return;
        // v1.2.24: 행을 DOM에서 옮기면(insertBefore) 핸들의 포인터 캡처가 풀릴 수 있어 window에서 듣는다
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', end);
        window.removeEventListener('pointercancel', end);
        finish(row, handle, pointerId);
      };
      window.addEventListener('pointermove', move, { passive: false });
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
    });
    // 키보드 접근성: 핸들에 포커스를 두고 ↑/↓ 를 누르면 한 칸씩 이동
    root.querySelectorAll('.rc-drag').forEach((h) => {
      h.addEventListener('keydown', (ev) => {
        if (ev.key !== 'ArrowUp' && ev.key !== 'ArrowDown') return;
        ev.preventDefault();
        const key = h.dataset.key;
        const r = RoutineCfg.move(key, ev.key === 'ArrowUp' ? -1 : 1);
        if (r && r.ok) {
          UI.toast('일일 체크 항목 순서를 바꿨습니다');
          const nh = root.querySelector(`.rc-drag[data-key="${(window.CSS && CSS.escape) ? CSS.escape(key) : key}"]`);
          if (nh) nh.focus();
        }
      });
    });
  },

  shiftMonth(dir) {
    const mk = this.month || D.today().slice(0, 7);
    const [y, m] = mk.split('-').map(Number);
    const d = new Date(y, m - 1 + dir, 1);
    this.month = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    App.refresh();
  },

  // v1.2.18: 지금 동기화 — 드라이브와 견주어 받거나 올린다
  async syncNow() {
    UI.toast('동기화하는 중…');
    const r = await Sync.pull();
    if (r.applied) UI.toast('드라이브의 최신 자료를 받았습니다');
    else if (r.pushed) UI.toast('드라이브에 저장했습니다');
    else if (r.checked) UI.toast('드라이브와 같은 상태입니다');
    else if (r.offline || r.error) UI.toast('지금은 연결할 수 없습니다 · 온라인이 되면 다시 시도합니다');
  },

  // v1.2.18: 드라이브에서 가져오기 — 드라이브에 저장된 자료로 이 기기를 바꾼다(확인 후)
  async syncPull() {
    const r = await Sync.fetchServer();
    if (r.error) { UI.toast('드라이브에 연결하지 못했습니다'); return; }
    if (!r.data) { UI.toast('드라이브에 저장된 자료가 없습니다'); return; }
    const d = r.data;
    const recDays = Object.values(d.records || {}).filter(rr => rr && ((rr.text || '').trim() || (rr.gratitude || '').trim() || (Array.isArray(rr.ledger) && rr.ledger.length))).length;
    const when = r.updatedAt ? new Date(r.updatedAt).toLocaleString('ko-KR') : '';
    const ok = await UI.confirm(`드라이브에 저장된 자료를 이 기기로 가져올까요?<br>할 일 ${(d.tasks || []).length}개 · 일정 ${(d.events || []).length}개 · 설교노트 ${(d.sermons || []).length}편 · 기도 ${(d.prayers || []).length}개 · 회의 ${(d.meetings || []).length}개 · 꿈 ${(d.dreams || []).length}개 · 일일 기록 ${recDays}일${when ? `<br><span class="small muted">마지막 동기화 ${esc(when)}</span>` : ''}<br><b>지금 이 기기의 자료가 드라이브 자료로 바뀝니다.</b>`, '가져오기');
    if (!ok) return;
    Store.applyRemote(d, r.updatedAt);
    App.applyTheme(); App.applyFont(); App.refresh();
    UI.toast('드라이브 자료를 가져왔습니다');
  },

  exportJSON() {
    const name = `레마-노트-백업-${D.today()}.json`;
    UI.download(name, JSON.stringify(Store.s, null, 1), 'application/json');
    UI.toast('JSON 백업 파일을 내려받았습니다');
  },

  async importJSON() {
    const txt = await UI.pickFile('.json,application/json'); if (!txt) return;
    try {
      const obj = JSON.parse(txt);
      if (!obj || !obj.settings || !Array.isArray(obj.tasks)) throw new Error('레마 노트 백업 파일이 아닙니다.');
      const recDays = Object.values(obj.records || {}).filter(r => r && ((r.text || '').trim() || (r.gratitude || '').trim() || (Array.isArray(r.ledger) && r.ledger.length))).length;
      const ok = await UI.confirm(`이 백업으로 되돌릴까요?<br>할 일 ${obj.tasks.length}개 · 일정 ${(obj.events || []).length}개 · 설교노트 ${(obj.sermons || []).length}편 · 기도 ${(obj.prayers || []).length}개 · 회의 ${(obj.meetings || []).length}개 · 꿈 ${(obj.dreams || []).length}개 · 일일 기록 ${recDays}일<br><b>지금 자료가 이 백업으로 바뀝니다.</b>`, '되돌리기');
      if (!ok) return;
      Store.replaceAll(obj); App.applyTheme(); App.applyFont(); App.refresh();
      UI.toast('백업으로 되돌렸습니다');
    } catch (err) {
      UI.modal({ title: '불러오지 못했습니다', body: `<p>${esc(err.message)}</p>` });
    }
  },

  // v1.2.28: 내 구글 캘린더 .ics 불러오기 — 기존 .ics 파서를 그대로 쓰고, 설명(메모) 보존·이미 가져온 일정 건너뜀 안내를 더했다
  async importICS() {
    const txt = await UI.pickFile('.ics,.ical,text/calendar'); if (!txt) return;
    if (!txt.trim()) { UI.toast('파일이 비어 있습니다'); return; }
    let evs;
    try { evs = parseICS(txt, 'ICS 파일'); } catch (err) { UI.modal({ title: '일정을 읽지 못했습니다', body: esc(err.message) }); return; }
    if (!evs.length) { UI.toast('가져올 일정을 찾지 못했습니다'); return; }
    const have = new Set(Store.s.events.filter(x => x.importId).map(x => x.importId));
    const addList = evs.filter(e => !have.has(e.id));
    const dup = evs.length - addList.length;
    if (!addList.length) { UI.toast(`이미 가져온 일정 ${dup}개뿐입니다 — 새로 가져올 일정이 없습니다`); return; }
    const ok = await UI.confirm(`내 구글 캘린더 .ics에서 일정 <b>${evs.length}개</b>를 찾았습니다.<br>${dup ? `이미 가져온 ${dup}개를 빼고 ` : ''}<b>${addList.length}개</b>를 가져올까요?`, '가져오기');
    if (!ok) return;
    let added = 0;
    Store.change(st => addList.forEach(e => {
      st.events.push({
        id: uid(), importId: e.id, date: e.date, start: e.start || null, end: e.end || null, allDay: !!e.allDay,
        title: e.title || '(제목 없음)', place: e.place || '', note: e.note || ''
      });
      added++;
    }));
    UI.toast(`내 .ics 일정 ${added}개를 가져왔습니다`);
  },

  // v1.2.28: 내 .ics 일정 지우기 — .ics로 가져온 일정(importId 있음)만 지우고 직접 적은 일정은 남긴다
  async clearICS() {
    const n = Store.s.events.filter(e => e.importId).length;
    if (!n) { UI.toast('지울 내 .ics 일정이 없습니다'); return; }
    const ok = await UI.confirm(`내 .ics 일정 <b>${n}개</b>를 지울까요?<br>직접 적은 일정과 기본 내장 캘린더는 그대로 남습니다.`, '지우기');
    if (!ok) return;
    Store.change(st => { st.events = st.events.filter(e => !e.importId); });
    UI.toast(`내 .ics 일정 ${n}개를 지웠습니다`);
  },

  exportICS() {
    const mine = Store.s.events;
    if (!mine.length) { UI.toast('내보낼 내 일정이 없습니다'); return; }
    const name = `레마-노트-일정-${D.today()}.ics`;
    UI.download(name, buildICS(mine), 'text/calendar');
    UI.toast(`내 일정 ${mine.length}개를 .ics로 내보냈습니다`);
  }
};
