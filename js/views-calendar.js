// 레마 노트 (모바일) - 달력 화면 (월간·주간 + 선택한 날 일정/할 일 + 주간 루틴)
'use strict';

const CalendarView = {
  // v1.2.61: 주간 달력에서 오늘 버튼을 누르거나 오늘이 포함된 주를 볼 때 실제 오늘 날짜 행이 화면 맨 위에 바로 보이도록 스크롤
  wantTodayScroll: false,
  weekHasToday(anchor) {
    const ws = D.weekStart(anchor || App.calDate || App.calSel);
    const n = D.diff(D.today(), ws);
    return n >= 0 && n < 7;
  },
  revealToday() {
    if (App.tab !== 'calendar' || App.calMode !== 'week') return false;
    const view = $('#view');
    const row = view && view.querySelector(`.wrow[data-date="${D.today()}"]`);
    if (!row) return false;
    row.scrollIntoView({ block: 'start' });
    return true;
  },
  // App.refresh() 뒤에 go()/goToday()가 scrollTop을 다시 0으로 맞추므로, 그다음 틱에 오늘 행으로 스크롤한다
  revealTodaySoon() {
    if (!this.wantTodayScroll) return;
    this.wantTodayScroll = false;
    setTimeout(() => { this.revealToday(); }, 0);
  },
  selectDate(k) {
    App.calSel = k;
    if (App.calMode === 'month') App.calDate = D.monthStart(k);
    RoutineWeek.reset(D.weekStart(k));
    App.refresh();
  },
  setMode(m) {
    App.calMode = m;
    App.calDate = m === 'month' ? D.monthStart(App.calSel) : D.weekStart(App.calSel);
    RoutineWeek.reset(D.weekStart(App.calSel));
    this.wantTodayScroll = (m === 'week' && this.weekHasToday(App.calDate)); // v1.2.61: 주간으로 바꿨을 때 오늘이 이 주에 있으면 오늘 행부터
    App.refresh();
  },
  shiftMonth(dir) {
    const d = D.parse(D.monthStart(App.calDate));
    App.calDate = D.key(new Date(d.getFullYear(), d.getMonth() + dir, 1));
    App.refresh();
  },
  shiftWeek(dir) {
    App.calDate = D.add(D.weekStart(App.calDate || App.calSel), 7 * dir);
    this.wantTodayScroll = this.weekHasToday(App.calDate); // v1.2.61: 다른 주에서는 넘긴 그대로, 오늘이 있는 주로 돌아오면 오늘 행부터
    App.refresh();
  },
  shortChurch(list) {
    return list.map(x => x.replace(/\s*\(.*?\)\s*/g, '').replace('대림절 ', '대림 ').replace('성령강림후 ', '성령후 ').replace('성령강림', '성령').replace('첫째주일', '1주').replace('둘째주일', '2주').replace('셋째주일', '3주').replace('넷째주일', '4주').replace('다섯째주일', '5주').replace('주일', ''));
  },

  monthHTML(anchor, sel) {
    const d0 = D.parse(anchor); const y = d0.getFullYear(), m = d0.getMonth() + 1;
    const first = `${y}-${pad(m)}-01`; const start = D.add(first, -D.dow(first));
    const today = D.today();
    const cells = [...Array(42)].map((_, i) => D.add(start, i));
    const weeks = cells[35].slice(5, 7) === pad(m) ? 6 : 5;
    const evCount = (k) => Store.eventsOn(k).length;
    const taskCount = (k) => Store.tasksOn(k).filter(t => !['cancelled', 'forwarded'].includes(t.status)).length;
    const sermonCount = (k) => Store.sermonsOn(k).length; // v1.2.29: 설교노트 표시 점
    const dreamCount = (k) => Store.dreamsOn(k).length; // v1.2.29(추가): 꿈 기록 표시 점

    return `<div class="cal-head">
        <button type="button" class="btn sm icon" data-act="cal-prev" aria-label="이전 달">‹</button>
        <div class="cal-title">${y}년 ${m}월</div>
        <button type="button" class="btn sm icon" data-act="cal-next" aria-label="다음 달">›</button>
        <button type="button" class="btn sm" data-act="cal-today">오늘</button>
      </div>
      <div class="month-grid">
        ${DOW.map((d, i) => `<div class="mg-head ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${d}</div>`).join('')}
        ${cells.slice(0, weeks * 7).map(c => {
          const dd = D.parse(c); const w = dd.getDay();
          const hol = Calendar.holidays(c);
          const ch = Calendar.church(c).filter(x => !hol.includes(x));
          const lun = Lunar.of(c);
          const lunTxt = lun && (lun.d === 1 || lun.d === 15) ? `${lun.m}.${lun.d}` : '';
          const season = Calendar.season(c);
          const evs = evCount(c), tks = taskCount(c), sns = sermonCount(c), drs = dreamCount(c);
          const dots = [
            ...Store.eventsOn(c).slice(0, 3).map(e => `<i class="d ${e.google ? 'g' : 'u'}"></i>`),
            evs > 3 ? `<i class="d more">+</i>` : '',
            tks ? `<i class="d t"></i>` : '',
            sns ? `<i class="d s"></i>` : '', // v1.2.29: 그날의 설교 기록 표시 점
            drs ? `<i class="d dr"></i>` : '', // v1.2.29: 그날의 꿈 기록 표시 점
          ].join('');
          return `<button type="button" class="mcell ${c.slice(5, 7) !== pad(m) ? 'out' : ''} ${c === sel ? 'sel' : ''} ${c === today ? 'today' : ''} ${w === 0 ? 'sun' : w === 6 ? 'sat' : ''} ${hol.length ? 'hol' : ''}"
            data-act="cal-sel" data-k="${c}" title="${D.label(c)} · ${Calendar.season(c)}${hol.length ? ' · ' + esc(hol.join(', ')) : ''}${ch.length ? ' · ' + esc(ch.join(', ')) : ''}${sns ? ' · 설교 ' + sns + '편' : ''}${drs ? ' · 꿈 ' + drs + '개' : ''}${c === sel ? ' · 한 번 더 누르면 일정 추가' : ''}">
            <span class="mc-top"><span class="dn">${dd.getDate()}</span><i class="sdot" style="background:${SEASON_COLORS[season] || '#2e7d4f'}"></i></span>
            ${lunTxt ? `<span class="lun">${lunTxt}</span>` : ''}
            ${hol.length ? `<span class="hn">${esc(hol[0])}</span>` : ''}
            ${ch.length ? `<span class="cn">✝ ${esc(this.shortChurch(ch)[0])}</span>` : ''}
            <span class="mdots">${dots}</span>
          </button>`;
        }).join('')}
      </div>
      <div class="cal-legend small muted"><span><i class="sdot" style="background:#5b3f8c"></i> 절기색</span><span><i class="d g"></i> 구글 일정</span><span><i class="d u"></i> 내 일정</span><span><i class="d t"></i> 할 일</span><span><i class="d s"></i> 설교</span><span><i class="d dr"></i> 꿈</span><span>✝ 교회력 · 음력 1·15일</span></div>`;
  },

  weekHTML(anchor, sel) {
    const ws = D.weekStart(anchor || sel);
    const days = [...Array(7)].map((_, i) => D.add(ws, i));
    const today = D.today();
    const end = D.parse(days[6]);
    const rows = days.map(k => {
      const dd = D.parse(k); const w = dd.getDay();
      const hol = Calendar.holidays(k);
      const ch = Calendar.church(k).filter(x => !hol.includes(x));
      const season = Calendar.season(k);
      const evs = Store.eventsOn(k); const tasks = Store.tasksOn(k).filter(t => !['cancelled', 'forwarded'].includes(t.status));
      const serms = Store.sermonsOn(k); // v1.2.29: 그날의 설교 기록 — 누르면 설교 읽기/수정 창
      const drms = Store.dreamsOn(k); // v1.2.29(추가): 그날의 꿈 기록 — 누르면 꿈 읽기/수정 창
      const items = [
        ...serms.slice(0, 2).map(sv => {
          // v1.2.34: 주간 행도 본문 → 제목 (설교자 이름) 순서
          const label = [sermonPassageText(sv), sermonHeadingText(sv)].filter(Boolean).join(' · ') || '설교노트';
          return `<span class="wr-ev wr-sermon" data-sermon-id="${esc(sv.id)}"><i>설교</i>${esc(label)}</span>`;
        }),
        ...(serms.length > 2 ? [`<span class="wr-more">설교 +${serms.length - 2}</span>`] : []),
        ...drms.slice(0, 2).map(d => `<span class="wr-ev wr-dream" data-dream-id="${esc(d.id)}"><i>꿈</i>${esc(d.title || dreamPreview(d.content, 24) || '꿈 기록')}</span>`),
        ...(drms.length > 2 ? [`<span class="wr-more">꿈 +${drms.length - 2}</span>`] : []),
        ...evs.slice(0, 4).map(e => `<span class="wr-ev ${e.google ? 'g' : ''}" data-ev-id="${esc(e.id)}"><i>${e.allDay ? '종일' : e.start}</i>${Dday.isOn(e) ? '⭐ ' : ''}${esc(e.title)}</span>`),
        ...(evs.length > 4 ? [`<span class="wr-more">일정 +${evs.length - 4}</span>`] : []),
        ...tasks.slice(0, 3).map(t => `<span class="wr-task ${t.status === 'done' ? 'done' : ''}"><b class="pri-txt ${t.pri}">${t.pri}</b> ${esc(t.title)}</span>`),
        ...(tasks.length > 3 ? [`<span class="wr-more">할 일 +${tasks.length - 3}</span>`] : [])
      ].join('');
      // v1.2.28: 행 전체가 버튼이던 것을 날짜(일정 추가 버튼)와 내용(그 날 보기 버튼)으로 나눈다
      //  — 왼쪽 날짜/요일(.wr-date.wday)을 누르면 그 날짜로 일정 추가 모달, 오른쪽 내용(.wr-body)을 누르면 그 날 선택
      // v1.2.36: 달력 → 주간에서는 오른쪽 내용 영역(빈 칸·메타·할 일)을 눌러도 그 날짜를 선택하고 일정 추가 창을 연다
      //  — 설교·꿈·일정 항목(data-sermon-id·data-dream-id·data-ev-id)을 누르면 각각의 상세/보기 창이 열린다
      return `<div class="wrow ${k === sel ? 'sel' : ''} ${k === today ? 'today' : ''} ${w === 0 ? 'sun' : w === 6 ? 'sat' : ''} ${hol.length ? 'hol' : ''}" data-date="${k}">
        <button type="button" class="wr-date wday" data-act="ev-add" data-k="${k}" title="${D.label(k)} · 일정 추가" aria-label="${D.label(k)} 일정 추가"><b>${dd.getDate()}</b><span class="wr-dow">${DOW[w]}</span></button>
        <button type="button" class="wr-body" data-act="cal-sel" data-k="${k}" title="${D.label(k)} · 이 날 보기" aria-label="${D.label(k)} 보기">
          <span class="wr-meta"><i class="sdot" style="background:${SEASON_COLORS[season] || '#2e7d4f'}"></i>${Calendar.season(k)}${hol.length ? ` · <b class="hn">${esc(hol[0])}</b>` : ''}${ch.length ? ` · <b class="cn">✝ ${esc(ch[0])}</b>` : ''}${k === today ? ' · <b class="today-tag">오늘</b>' : ''}</span>
          ${items || '<span class="wr-empty">일정 없음</span>'}
        </button>
      </div>`;
    }).join('');
    return `<div class="cal-head">
        <button type="button" class="btn sm icon" data-act="cal-prev" aria-label="이전 주">‹</button>
        <div class="cal-title">${D.parse(ws).getMonth() + 1}/${D.parse(ws).getDate()} ~ ${end.getMonth() + 1}/${end.getDate()} <span class="muted small">${churchWeekNum(D.parse(ws))/* v1.2.74: ISO-8601 → 교회력 기준(매년 1월 첫째 주일 = 1주차 · 주일 기준) */}주차</span></div>
        <button type="button" class="btn sm icon" data-act="cal-next" aria-label="다음 주">›</button>
      </div>
      <div class="week-list">${rows}</div>`;
  },

  render(root) {
    const mode = App.calMode; const sel = App.calSel; const anchor = App.calDate;
    const today = D.today();
    const hol = Calendar.holidays(sel);
    const ch = Calendar.church(sel).filter(x => !hol.includes(x));
    const season = Calendar.season(sel);
    const events = Store.eventsOn(sel);
    const tasks = Store.tasksOn(sel);
    const sermons = Store.sermonsOn(sel);
    const dreams = Store.dreamsOn(sel);
    const counters = { A: 0, B: 0, C: 0 };

    root.innerHTML = `<div class="page calendar-page">
      <div class="seg" role="tablist" aria-label="달력 보기">
        <button type="button" class="seg-btn ${mode === 'month' ? 'on' : ''}" data-act="cal-mode" data-m="month">월간</button>
        <button type="button" class="seg-btn ${mode === 'week' ? 'on' : ''}" data-act="cal-mode" data-m="week">주간</button>
      </div>

      <div class="cal-layout"><!-- v1.2.30: 넓은 화면에서 달력 | 선택 날짜 상세 2단(모바일은 display:contents) -->
      <section class="card cal-card">${mode === 'month' ? this.monthHTML(anchor, sel) : this.weekHTML(anchor, sel)}</section>

      <section class="section card selday-card">
        <div class="section-head">
          <h3><button type="button" class="selday-date" data-act="ev-add" data-k="${sel}" title="${D.label(sel)} · 일정 추가" aria-label="${D.label(sel)} 일정 추가">${D.short(sel)}</button></h3>
          <span class="season-chip" style="background:${SEASON_COLORS[season] || '#2e7d4f'}">${season}</span>
          <span class="spacer"></span>
          <button type="button" class="btn sm" data-act="goto-day">오늘 화면 ›</button>
        </div>
        <div class="sel-meta small muted">${D.label(sel)}${sel === today ? ' · 오늘' : ''}${Lunar.label(sel) ? ' · ' + esc(Lunar.label(sel)) : ''}</div>
        ${(hol.length || ch.length) ? `<div class="dc-chips" style="margin-top:6px">${hol.map(h => `<span class="holiday-chip">${esc(h)}</span>`).join('')}${ch.map(c => `<span class="church-chip">✝ ${esc(c)}</span>`).join('')}</div>` : ''}

        <div class="detail-sub"><b>일정</b> <span class="hint">${events.length}</span><span class="spacer"></span><button type="button" class="btn sm" data-act="new-event">일정</button></div>
        <div class="ev-list">${eventListHTML(events)}</div>

        <div class="detail-sub"><b>설교노트</b> <span class="hint">${sermons.length}편</span><span class="spacer"></span><button type="button" class="btn sm" data-act="sermon-add" data-k="${sel}">설교</button></div>
        <div class="ev-list sermon-list-cal">${sermons.length ? sermons.map(sv => sermonItemHTML(sv)).join('') : '<div class="empty small">설교 기록이 없습니다.</div>'}</div>

        <div class="detail-sub"><b>꿈 기록</b> <span class="hint">${dreams.length}개</span></div>
        <div class="ev-list sermon-list-cal">${dreams.length ? dreams.map(d => dreamItemHTML(d)).join('') : '<div class="empty small">꿈 기록이 없습니다.</div>'}</div>

        <div class="detail-sub"><b>할 일</b> <span class="hint">${tasks.filter(t => t.status === 'done').length}/${tasks.filter(t => !['cancelled', 'forwarded'].includes(t.status)).length} 완료</span></div>
        <div class="task-list">${tasks.length ? tasks.map(t => TaskUI.row(t, ++counters[t.pri])).join('') : '<div class="empty small">할 일이 없습니다.</div>'}</div>
        <div class="addbar" style="margin-top:8px">
          ${UI.priDropdown({ id: 'calNewPri', value: 'B' })}
          <input type="text" id="calNewTask" placeholder="이 날에 할 일 추가 (Enter)" enterkeyhint="done" autocomplete="off">
          <button type="button" class="btn dark sm" data-act="cal-t-add">추가</button>
        </div>
      </section>
      </div><!-- /cal-layout -->

      <section class="section card" id="routineWeekCard">
        <div class="section-head"><h3>주간 루틴 체크표</h3><span class="hint">매일 체크 ${RoutineCfg.active().length}종 · 일~토</span></div>
        <div class="weekly-box">${RoutineWeek.render(undefined, sel, true)}</div>
      </section>
    </div>`;

    this.bind(root);
    this.revealTodaySoon(); // v1.2.61: 오늘 날짜 행이 맨 위에 바로 보이도록
  },

  // v1.2.36: 달력에서 날짜를 택해 일정 추가 창 열기 — 아직 선택 전인 날이면 먼저 그 날을 선택(상세 카드·선택 강조 갱신)한 뒤 연다
  addEventFromDay(k) {
    k = k || App.calSel;
    if (App.calSel !== k) this.selectDate(k);
    openEventAdd(k);
  },
  bind(root) {
    const mode = App.calMode;
    UI.delegate(root, 'click', '[data-act]', async (e, el) => {
      const a = el.dataset.act;
      if (a === 'cal-mode') this.setMode(el.dataset.m);
      else if (a === 'cal-prev') { if (mode === 'month') this.shiftMonth(-1); else this.shiftWeek(-1); }
      else if (a === 'cal-next') { if (mode === 'month') this.shiftMonth(1); else this.shiftWeek(1); }
      else if (a === 'cal-today') this.selectDate(D.today());
      else if (a === 'cal-sel') {
        const k = el.dataset.k;
        const sm = e.target && e.target.closest ? e.target.closest('[data-sermon-id]') : null;
        if (sm) { Sermon.openView(sm.dataset.sermonId); return; } // v1.2.29: 주간 행의 설교 기록을 누르면 설교 읽기/수정 창
        const dm = e.target && e.target.closest ? e.target.closest('[data-dream-id]') : null;
        if (dm) { DreamView.openView(dm.dataset.dreamId); return; } // v1.2.29(추가): 주간 행의 꿈 기록을 누르면 꿈 읽기/수정 창
        const em = e.target && e.target.closest ? e.target.closest('[data-ev-id]') : null;
        if (em) { handleEventOpen(em.dataset.evId); return; } // v1.2.36: 주간 행의 일정 항목 → 그 일정의 상세/고치기 창
        // v1.2.28: 월간 보기에서 이미 선택된 날짜를 한 번 더 누르면 그 날짜로 일정 추가 모달
        // v1.2.36: 주간 보기에서는 날짜 영역(날짜·빈 칸·메타·할 일) 어디를 눌러도 그 날짜로 일정 추가 창이 열린다
        if (mode === 'month') { if (k === App.calSel) openEventAdd(k); else this.selectDate(k); }
        else this.addEventFromDay(k);
      }
      else if (a === 'sermon-open') Sermon.openView(el.dataset.id); // v1.2.29: 달력 상세의 설교 기록 → 읽기/수정 창
      else if (a === 'dream-open') DreamView.openView(el.dataset.id); // v1.2.29(추가): 달력 상세의 꿈 기록 → 읽기/수정 창
      else if (a === 'sermon-add') Sermon.openEditor(null, el.dataset.k || App.calSel);
      else if (a === 'ev-add') this.addEventFromDay(el.dataset.k || App.calSel); // v1.2.28: 주간 날짜·상세 날짜 헤더 → 그 날짜로 일정 추가 (v1.2.36: 누른 날짜를 먼저 선택)
      else if (a === 'goto-day') App.go('today', App.calSel);
      else if (a === 'new-event') openEventAdd(el.dataset.k || App.calSel);
      else if (a === 'ev-open') handleEventOpen(el.dataset.id);
      else if (a === 't-toggle') { const t = TaskUI.byId(el.closest('.task').dataset.id); t && TaskUI.toggle(t); }
      else if (a === 't-edit') { const t = TaskUI.byId(el.closest('.task').dataset.id); t && TaskUI.edit(t); }
      else if (a === 't-img') { const t = TaskUI.byId(el.closest('.task').dataset.id); t && ImageUI.openLightbox(t.images, t.images && t.images[0]); } // v1.2.83: 할 일 첨부 이미지 크게 보기
      else if (a === 't-menu') { const t = TaskUI.byId(el.closest('.task').dataset.id); t && TaskUI.menu(t); }
      else if (a === 't-del') { const t = TaskUI.byId(el.closest('.task').dataset.id); t && TaskUI.remove(t); }
      else if (a === 'cal-t-add') this.addTask(root);
    });
    // v1.2.36: 달력 → 주간 체크표의 요일 헤더도 누르면 그 날짜로 일정 추가 창을 연다 (v1.2.28: 선택된 날 한 번 더 누르기)
    RoutineWeek.bindActions(root, (day) => { this.addEventFromDay(day); });
    const inp = $('#calNewTask', root);
    inp && inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); this.addTask(root); } });
  },

  addTask(root) {
    const inp = $('#calNewTask', root); if (!inp) return;
    const title = inp.value.trim(); if (!title) { inp.focus(); return; }
    const pri = ($('#calNewPri', root) || {}).value || 'B';
    TaskUI.add(App.calSel, title, pri);
    setTimeout(() => { const n = $('#calNewTask'); if (n) n.focus(); }, 30);
  }
};
