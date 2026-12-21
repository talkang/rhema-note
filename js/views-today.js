// 레마 노트 (모바일) - 오늘 화면
'use strict';

function addTaskFromInput(root, k) {
  const inp = $('#newTask', root); if (!inp) return;
  const title = inp.value.trim(); if (!title) { inp.focus(); return; }
  const pri = ($('#newPri', root) || {}).value || 'B';
  TaskUI.add(k, title, pri);
  setTimeout(() => { const n = $('#newTask'); if (n) n.focus(); }, 30);
}

function wonFmt(n) { return Math.round(+n || 0).toLocaleString('ko-KR'); }

// ── 날짜 카드 미니 달력 (v1.2.12 · v1.2.13 다듬기 · v1.2.28 월간 달력 바로가기) ──
// 오늘 화면 날짜 카드 왼쪽에 보고 있는 날짜(k)가 속한 달을 7열(일~토)로 담는다.
// v1.2.13: 외곽선·배경 박스 없이 종이 위에 바로 얹고, k가 속한 한 주(일~토 7칸 전체)는
// 끝이 네모난 형광펜 띠(테두리 없음)로 칠한다. k는 진한 원, 오늘은 작은 점으로 짚어 준다.
// v1.2.28: 미니 달력 전체가 버튼이다(role="button" · tabindex="0") — 누르면 보고 있던 날짜(App.date)가
// 속한 달의 `달력 → 월간` 보기로 바로 이동한다(data-act="mc-month"). 날짜 칸은 표시용 span.
function miniCalendarHTML(k) {
  const d = D.parse(k);
  const y = d.getFullYear(), m = d.getMonth();
  const first = new Date(y, m, 1);
  const today = D.today();
  const weeks = Math.ceil((first.getDay() + D.daysInMonth(y, m + 1)) / 7);
  const start = new Date(y, m, 1 - first.getDay()); // 첫 주 일요일
  const rows = [];
  for (let w = 0; w < weeks; w++) {
    const cells = [];
    let hasSel = false;
    for (let i = 0; i < 7; i++) {
      const cur = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + i);
      const ck = D.key(cur);
      const out = cur.getMonth() !== m;
      const sel = ck === k, isToday = ck === today;
      if (sel) hasSel = true;
      const cls = ['dm-day', i === 0 ? 'sun' : i === 6 ? 'sat' : '', out ? 'out' : '', isToday ? 'today' : '', sel ? 'sel' : ''].filter(Boolean).join(' ');
      cells.push(`<span class="${cls}">${cur.getDate()}</span>`);
    }
    rows.push(`<div class="dm-week${hasSel ? ' this-week' : ''}">${cells.join('')}</div>`);
  }
  return `<div class="dc-mini" role="button" tabindex="0" data-act="mc-month" aria-label="${y}년 ${m + 1}월 미니 달력 · 눌러서 월간 달력 열기" title="눌러서 월간 달력 열기">
    <div class="dm-head"><span class="dm-month">${m + 1}월</span><span class="dm-year">${y}</span></div>
    <div class="dm-dow" aria-hidden="true">${DOW.map(x => `<span>${x}</span>`).join('')}</div>
    <div class="dm-weeks">${rows.join('')}</div>
  </div>`;
}

// ── 날씨 아이콘 (v1.2.12 · 선 아이콘 SVG v1.2.23) ──
// 직접 고른 날씨는 records[k].weather 에 저장하고(JSON 백업·복원 자동 포함),
// 고른 적 없는 날(오늘~앞으로 7일)은 Open-Meteo 무료 API(서울 기본값 · 키 불필요)의 WMO weather_code 를
// sun/partly/cloud/rain/snow/thunder/fog 키로 바꿔 세션 캐시에 담아 보여 준다. 실패하거나 오프라인이면 조용히 선택 버튼만.
const Weather = (() => {
  const API = 'https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.9780&daily=weather_code&timezone=Asia/Seoul&forecast_days=8';
  const OPTIONS = [
    { key: 'sun',     label: '맑음',     short: '맑음' },
    { key: 'partly',  label: '구름조금', short: '구름' },
    { key: 'cloud',   label: '흐림',     short: '흐림' },
    { key: 'rain',    label: '비',       short: '비' },
    { key: 'snow',    label: '눈',       short: '눈' },
    { key: 'thunder', label: '천둥',     short: '천둥' },
    { key: 'fog',     label: '안개',     short: '안개' }
  ];
  // v1.2.23: v1.2.12~v1.2.22에 저장된 이모지 값을 그대로 키로 읽어 들인다(백업·동기화 호환)
  const LEGACY = { '☀️': 'sun', '⛅': 'partly', '☁️': 'cloud', '🌧️': 'rain', '❄️': 'snow', '⛈️': 'thunder', '🌫️': 'fog', '🌤️': 'partly' };
  // 하단 탭 아이콘과 같은 결의 미니멀 선 아이콘(viewBox 24, stroke currentColor 1.75, 둥근 끝)
  const SV = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  const ICONS = {
    sun: `<svg class="wx-ico" ${SV}><circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.2M12 19v2.2M2.8 12H5M19 12h2.2M5.5 5.5l1.6 1.6M16.9 16.9l1.6 1.6M18.5 5.5l-1.6 1.6M7.1 16.9l-1.6 1.6"/></svg>`,
    partly: `<svg class="wx-ico" ${SV}><circle cx="8.6" cy="8.8" r="2.8"/><path d="M8.6 3.4v1.5M3.4 8.8h1.5M4.9 5.1l1.1 1.1M12.3 5.1l-1.1 1.1"/><path d="M9.8 19.4h7.8a3.25 3.25 0 0 0 .45-6.46 4.65 4.65 0 0 0-8.85-1.38A3.75 3.75 0 0 0 9.8 19.4z"/></svg>`,
    cloud: `<svg class="wx-ico" ${SV}><path d="M7.4 18.8h9.9a3.7 3.7 0 0 0 .5-7.37 5.2 5.2 0 0 0-9.95-1.55A4.3 4.3 0 0 0 7.4 18.8z"/></svg>`,
    rain: `<svg class="wx-ico" ${SV}><path d="M7.4 16.4h9.9a3.7 3.7 0 0 0 .5-7.37 5.2 5.2 0 0 0-9.95-1.55A4.3 4.3 0 0 0 7.4 16.4z"/><path d="M8.8 18.4l-1 2.4M12.2 18.4l-1 2.4M15.6 18.4l-1 2.4"/></svg>`,
    snow: `<svg class="wx-ico" ${SV}><path d="M12 3.2v17.6M4.4 7.8l15.2 8.4M19.6 7.8L4.4 16.2"/><path d="M9.5 4.7 12 6.5l2.5-1.8M9.5 19.3 12 17.5l2.5 1.8M5 10.5l2.5.5-.5 2.5M19 13.5l-2.5-.5.5-2.5M5.3 14.3l2.1-1.4 1.4 2.1M18.7 9.7l-2.1 1.4-1.4-2.1"/></svg>`,
    thunder: `<svg class="wx-ico" ${SV}><path d="M7.4 15.8h9.9a3.7 3.7 0 0 0 .5-7.37 5.2 5.2 0 0 0-9.95-1.55A4.3 4.3 0 0 0 7.4 15.8z"/><path d="M13.1 15.9l-2.4 3.5h2.4l-1.3 3.1 3.9-4.4h-2.4l1.3-2.2z"/></svg>`,
    fog: `<svg class="wx-ico" ${SV}><path d="M4 8.4c1.3-.9 2.7-.9 4 0s2.7.9 4 0 2.7-.9 4 0 2.7.9 4 0M4 12.2c1.3-.9 2.7-.9 4 0s2.7.9 4 0 2.7-.9 4 0 2.7.9 4 0M5.5 16c1.3-.9 2.7-.9 4 0s2.7.9 4 0 2.7-.9 4 0 2.7.9 4 0"/></svg>`
  };
  const NONE = 'partly';
  const auto = new Map(); // 'YYYY-MM-DD' → 날씨 키 (세션 캐시)
  const SS_KEY = 'rhema-note-weather-v1';
  let pending = false, tried = false;
  // 탭 세션 동안은 다시 받지 않는다 (같은 날 sessionStorage 캐시가 있으면 그대로 사용)
  try {
    const saved = JSON.parse(sessionStorage.getItem(SS_KEY) || 'null');
    if (saved && saved.today === D.today() && saved.map) { Object.keys(saved.map).forEach(k => auto.set(k, saved.map[k])); tried = true; }
  } catch { }
  function normalize(v) {
    if (!v || typeof v !== 'string') return '';
    if (ICONS[v]) return v;
    return LEGACY[v] || '';
  }
  function fromWmo(c) {
    if (c == null) return null;
    if (c === 0) return 'sun';
    if (c === 1 || c === 2) return 'partly';
    if (c === 3) return 'cloud';
    if (c === 45 || c === 48) return 'fog';
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return 'snow';
    if (c >= 95) return 'thunder';
    if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82)) return 'rain';
    return null;
  }
  function inAutoRange(k) { const t = D.today(); return k >= t && k <= D.add(t, 7); }
  function manual(k) { const r = Store.s.records && Store.s.records[k]; return (r && typeof r.weather === 'string') ? normalize(r.weather) : ''; }
  function display(k) {
    const m = manual(k);
    if (m) return { key: m, kind: 'manual' };
    if (inAutoRange(k) && auto.has(k)) { const a = normalize(auto.get(k)); if (a) return { key: a, kind: 'auto' }; }
    return { key: NONE, kind: 'none' };
  }
  function labelOf(key) { const o = OPTIONS.find(x => x.key === key); return o ? o.label : key; }
  function iconOf(key) { return ICONS[key] || ICONS[NONE]; }
  function ariaOf(s) {
    if (s.kind === 'manual') return `날씨: ${labelOf(s.key)} (직접 고름) · 눌러서 바꾸기`;
    if (s.kind === 'auto') return `날씨: ${labelOf(s.key)} (자동) · 눌러서 고르기`;
    return '날씨 고르기';
  }
  function load() {
    if (tried || pending) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return; // 오프라인: 요청 없이 조용히 선택 버튼만
    pending = true;
    fetch(API).then(r => r.ok ? r.json() : null).then(j => {
      const d = j && j.daily, ts = (d && d.time) || [], cs = (d && d.weather_code) || [];
      for (let i = 0; i < ts.length; i++) { const e = fromWmo(cs[i]); if (e) auto.set(ts[i], e); }
      if (auto.size) { try { sessionStorage.setItem(SS_KEY, JSON.stringify({ today: D.today(), map: Object.fromEntries(auto) })); } catch { } }
    }).catch(() => { /* 조용히 무시 — 실패 시 선택 버튼만 */ }).finally(() => { tried = true; pending = false; sync(); });
  }
  function sync() {
    $$('.wx-btn').forEach(b => {
      const k = b.dataset.k; if (!k) return;
      const s = display(k);
      const emo = b.querySelector('.wx-emo'); if (emo) emo.innerHTML = iconOf(s.key);
      b.classList.toggle('manual', s.kind === 'manual');
      b.classList.toggle('auto', s.kind === 'auto');
      b.classList.toggle('none', s.kind === 'none');
      const al = ariaOf(s);
      b.setAttribute('aria-label', al); b.title = al;
    });
  }
  function buttonHTML(k) {
    const s = display(k);
    if (s.kind === 'none' && inAutoRange(k)) load();
    const al = ariaOf(s);
    return `<button type="button" class="wx-btn ${s.kind}" data-act="wx-pick" data-k="${k}" aria-label="${al}" title="${al}"><span class="wx-emo" aria-hidden="true">${iconOf(s.key)}</span></button>`;
  }
  function pickerHTML(k) {
    const cur = manual(k);
    return `<div class="wx-pop" role="dialog" aria-label="날씨 선택">
      ${OPTIONS.map(o => `<button type="button" class="wx-opt ${cur === o.key ? 'on' : ''}" data-act="wx-set" data-k="${k}" data-w="${o.key}" aria-label="${o.label}" title="${o.label}"><span class="wx-emo" aria-hidden="true">${ICONS[o.key]}</span><span class="wx-lb">${o.short}</span></button>`).join('')}
      <button type="button" class="wx-clear" data-act="wx-set" data-k="${k}" data-w="" aria-label="날씨 지우기">지우기</button>
    </div>`;
  }
  function set(k, e) {
    Store.change(() => { const r = Store.record(k); if (e) r.weather = e; else delete r.weather; });
  }
  return { OPTIONS, buttonHTML, pickerHTML, set, load, sync, display };
})();

// 수입·지출 구분 (현금 수입·지출 + 받은 선물·나눔)
const LEDGER_TYPES = [
  { v: 'expense', label: '지출', short: '지출' },
  { v: 'income', label: '수입', short: '수입' },
  { v: 'gift', label: '선물(받음)', short: '선물' }, // v1.2.43: 배지 이모티콘 삭제 — '나눔'처럼 텍스트만
  { v: 'give', label: '나눔(드림)', short: '나눔' }
];
function ledgerType(v) { return LEDGER_TYPES.find(t => t.v === v) || LEDGER_TYPES[0]; }

// 수입·지출: 그날의 ledger 목록과 오늘 합계 (합계는 금액이 있는 수입·지출만 · 선물·나눔은 별도 배지)
function ledgerHTML(rec) {
  const led = Array.isArray(rec.ledger) ? rec.ledger : [];
  const inc = led.filter(l => l.type === 'income').reduce((a, l) => a + Math.abs(+l.amount || 0), 0);
  const exp = led.filter(l => l.type === 'expense').reduce((a, l) => a + Math.abs(+l.amount || 0), 0);
  return `<div class="ld-sum">
      <span class="ld-t in">수입 <b>${wonFmt(inc)}원</b></span>
      <span class="ld-t out">지출 <b>${wonFmt(exp)}원</b></span>
    </div>
    <div class="ld-list">${led.length ? led.map(l => {
      const t = ledgerType(l.type); const amt = Math.abs(+l.amount || 0);
      const sign = l.type === 'income' ? '+' : l.type === 'expense' ? '−' : '';
      return `<div class="ld-item ${t.v}" data-id="${esc(l.id)}">
        <span class="ld-badge">${t.short}</span>
        <span class="ld-text">${esc(l.desc || t.label)}</span>
        ${amt > 0 ? `<b class="ld-num">${sign}${wonFmt(amt)}원</b>` : ''}
        <button type="button" class="ld-del" data-act="ld-del" data-id="${esc(l.id)}" aria-label="${esc(l.desc || t.label)} 삭제">✕</button>
      </div>`;
    }).join('') : '<div class="ld-empty">오늘 적은 수입·지출이 없습니다.</div>'}</div>`;
}

// 오늘의 체크: 아이콘 타일 자체를 누르면 체크/해제, 수면은 😴 아이콘·시간 배지 어디를 눌러도 시간 선택 창(v1.2.35)
// v1.2.7: 좁은 열(74px)에 맞춰 아이콘 타일 + 아주 작은 라벨을 세로 가운데 정렬
// v1.2.11: 더보기 → 일일 체크 항목 관리에서 고른 활성 항목(RoutineCfg.active())만 그린다
function routineRowsHTML(k) {
  const items = RoutineCfg.active();
  if (!items.length) return `<div class="rt-empty">체크 항목이 없습니다<br><button type="button" class="btn sm" data-act="rt-manage">＋ 항목</button></div>`;
  return items.map(it => {
    if (it.key === 'sleep') {
      const h = Routine.hours(k); const on = h > 0;
      return `<div class="rt-row rt-sleep ${on ? 'on' : ''}">
        <button type="button" class="rt-btn" data-act="rt-sleep-pick" aria-haspopup="dialog" aria-label="수면시간 고르기${on ? ' (지금 ' + Routine.fmt(h) + '시간)' : ''}" title="눌러서 수면시간 고르기">
          <span class="rt-ic" style="--c:${it.color}"><span class="rt-emo" aria-hidden="true">${routineIconHTML(it)}</span></span>
        </button>
        <button type="button" class="rt-time ${on ? 'on' : ''}" data-act="rt-sleep-pick" aria-haspopup="dialog" aria-label="수면시간 고르기${on ? ' (지금 ' + Routine.fmt(h) + '시간)' : ''}">${on ? Routine.fmt(h) + 'h' : '0h'}</button>
      </div>`;
    }
    const on = Routine.on(k, it.key);
    return `<div class="rt-row ${on ? 'on' : ''}">
      <button type="button" class="rt-btn" data-act="rt-toggle" data-key="${it.key}" aria-pressed="${on}" aria-label="${esc(it.label)}${it.hint ? ' (' + esc(it.hint) + ')' : ''} ${on ? '체크 해제' : '체크'}" title="${esc(it.label)}${it.hint ? ' · ' + esc(it.hint) : ''}">
        <span class="rt-ic" style="--c:${it.color}"><span class="rt-emo" aria-hidden="true">${routineIconHTML(it)}</span></span>
        <span class="rt-lb">${esc(it.label)}</span>
      </button>
    </div>`;
  }).join('');
}

const TodayView = {
  render(root, k) {
    this.closeWeatherPicker();
    const d = D.parse(k); const dow = d.getDay(); const today = D.today();
    const hol = Calendar.holidays(k);
    const church = Calendar.church(k).filter(c => !hol.includes(c));
    const season = Calendar.season(k);
    const rDone = Routine.done(k);
    const tasks = Store.tasksOn(k);
    const counters = { A: 0, B: 0, C: 0 };
    const done = tasks.filter(t => t.status === 'done').length;
    const active = tasks.filter(t => !['cancelled', 'forwarded'].includes(t.status)).length;
    const leftover = Store.s.tasks.filter(t => t.date && t.date < k && t.date >= D.add(k, -14) && ['todo', 'doing'].includes(t.status));
    const events = Store.eventsOn(k);
    const gcnt = events.filter(e => e.google).length;
    const serms = Store.sermonsOn(k); // v1.2.29: 이 날의 설교노트
    const rec = Store.record(k);
    const lun = Lunar.label(k);
    const doy = D.dayOfYear(k), diy = D.daysInYear(k);
    const rTotal = RoutineCfg.active().length;

    root.innerHTML = `<div class="page today-page">
      <section class="datecard">
        <div class="dc-top">
          ${miniCalendarHTML(k)}
          <div class="dc-info">
            <div class="dc-head">
              <div class="dc-stepper">
                <button type="button" class="btn sm icon dc-step" data-act="prev" aria-label="이전 날짜">‹</button>
                <button type="button" class="dc-num ${dow === 0 || hol.length ? 'hol' : ''}" data-act="ev-add" data-k="${k}" title="${D.label(k)} · 일정 추가" aria-label="${D.label(k)} 일정 추가">${d.getDate()}</button>
                <button type="button" class="btn sm icon dc-step" data-act="next" aria-label="다음 날짜">›</button>
              </div>
              <div class="dc-ymd">${d.getFullYear()}년 ${d.getMonth() + 1}월 · ${DOW[dow]}요일${Weather.buttonHTML(k)}</div>
            </div>
            ${Dday.badgesHTML(k)}
            <div class="dc-meta">${lun ? esc(lun) + ' · ' : ''}올해 ${doy}번째 날 · ${diy - doy}일 남음</div>
            <div class="dc-foot">
              <div class="dc-chips">
                <span class="season-chip" style="background:${SEASON_COLORS[season] || '#2e7d4f'}">${season}</span>
                ${hol.map(h => `<span class="holiday-chip">${esc(h)}</span>`).join('')}
                ${church.map(c => `<span class="church-chip">✝ ${esc(c)}</span>`).join('')}
              </div>
            </div>
          </div>
        </div>
      </section>

      ${serms.length ? `<section class="section card today-sermon-card">
        <div class="section-head"><h3>이 날의 설교노트</h3><span class="hint">${serms.length}편</span><span class="spacer"></span><button type="button" class="btn sm" data-act="sermon-add" data-k="${k}">＋ 설교</button></div>
        <div class="ev-list">${serms.map(sv => sermonItemHTML(sv)).join('')}</div>
      </section>` : ''}

      <div class="today-cols"><!-- v1.2.30: 태블릿·가로 화면 2단(모바일은 display:contents로 기존 그대로) -->
      <div class="today-col-main">
      <div class="today-top">
        <section class="card daily-card">
          <div class="section-head"><h3>일일 기록</h3></div>
          <div class="daily-field df-main">
            <label class="daily-label" for="dayNote">오늘 기록</label>
            <textarea id="dayNote" rows="3" placeholder="오늘 하루를 자유롭게 적어 보세요…">${esc(rec.text || '')}</textarea>
          </div>
          <div class="daily-field df-grat">
            <label class="daily-label grat" for="grat">감사</label>
            <textarea id="grat" rows="2" placeholder="오늘 감사한 일을 적어 보세요…">${esc(rec.gratitude || '')}</textarea>
          </div>
          <div class="daily-field df-ledger">
            <label class="daily-label fin">수입·지출</label>
            <div class="ld-form">
              <select id="ldType" class="ld-type" aria-label="수입·지출 구분">
                ${LEDGER_TYPES.map(t => `<option value="${t.v}" ${this.ledgerType === t.v ? 'selected' : ''}>${t.label}</option>`).join('')}
              </select>
              <input type="number" id="ldAmt" class="ld-amt" inputmode="numeric" min="0" step="1" placeholder="금액(선택)" aria-label="금액 (선택)">
              <input type="text" id="ldDesc" class="ld-desc" placeholder="내역 (예: 점심)" autocomplete="off" enterkeyhint="done" aria-label="내역">
              <button type="button" class="btn dark sm ld-add" data-act="ld-add">＋ 추가</button>
            </div>
            ${LedgerLock.isUnlocked() ? `<div class="ld-bar"><span class="ld-state">잠금 해제됨</span><span class="spacer"></span><button type="button" class="btn sm ld-lock" data-act="ld-lock">잠그기</button></div>
            ${ledgerHTML(rec)}` : `<button type="button" class="ld-lockbtn" data-act="ld-unlock">내역·전체 보기 (비밀번호 입력)</button>
            <div class="ld-locknote">${LedgerLock.hasPin() ? '내역과 합계는 비밀번호를 입력하면 보입니다. 새 내역은 위에서 바로 적을 수 있습니다.' : '아직 비밀번호가 없습니다 · 누르면 새 비밀번호를 정합니다.'}</div>`}
          </div>
        </section>

        <section class="card routine-card" aria-label="오늘의 체크">
          <div class="section-head check-head-link" role="button" tabindex="0" data-act="rt-review" aria-label="오늘의 체크 돌아보기 — 완료 ${rDone}/${rTotal}" title="돌아보기 열기"><h3 class="check-head"><svg class="check-head-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="체크"><path d="M5 12.5l4.5 4.5 9.5-10"/></svg></h3><span class="spacer"></span><span class="pill ${rTotal && rDone === rTotal ? 'gold' : ''}">${rDone}/${rTotal}</span></div>
          <div class="routine-list">${routineRowsHTML(k)}</div>
          <div class="routine-bar"><i style="width:${rTotal ? rDone / rTotal * 100 : 0}%"></i></div>
          <button type="button" class="btn sm wk-toggle ${App.showWeekly ? 'dark' : ''}" data-act="weekly-toggle" aria-label="주간 보기" aria-expanded="${App.showWeekly ? 'true' : 'false'}">주간</button>
        </section>

        ${App.showWeekly ? `<section class="card weekly-card">
          <div class="section-head"><h3>주간 보기</h3><span class="hint">${RoutineWeek.rangeLabel()}</span><span class="spacer"></span><button type="button" class="btn sm" data-act="weekly-toggle">접기</button></div>
          ${RoutineWeek.render(undefined, k)}
        </section>` : ''}
      </div>
      </div><!-- /today-col-main -->

      <div class="today-col-side">
      ${Torah.torahCardHTML(k)}

      <div class="today-bottom">
        <section class="card ev-card">
          <div class="section-head"><h3>오늘 일정</h3><span class="hint">${events.length ? events.length + '개' : '없음'}${gcnt ? (events.length ? ' · ' : '') + '구글 ' + gcnt : ''}</span></div>
          <div class="ev-list">${eventListHTML(events)}</div>
          <button type="button" class="btn sm add-btn" data-act="new-event">＋ 일정</button>
        </section>

        <section class="card task-card">
          <div class="section-head"><h3>할 일</h3><span class="hint" title="A 매우중요 · B 중요 · C 보통">A·B·C</span><span class="spacer"></span><span class="pill" title="완료/전체">${done}/${active}</span></div>
          ${leftover.length && k === today ? `<div class="leftover"><span>📌 지난날 못한 일 <b>${leftover.length}개</b></span><button type="button" class="btn sm accent" data-act="bring">오늘로 가져오기</button></div>` : ''}
          <div class="addbar">
            ${UI.priDropdown({ id: 'newPri', value: 'B' })}
            <input type="text" id="newTask" placeholder="할 일 적기" enterkeyhint="done" autocomplete="off">
            <button type="button" class="btn dark sm" data-act="t-add">추가</button>
          </div>
          <div id="taskList" class="task-list">${tasks.length ? tasks.map(t => TaskUI.row(t, ++counters[t.pri])).join('') : '<div class="empty small">할 일을 적어 보세요. 가장 소중한 일부터.</div>'}</div>
        </section>
      </div>
      </div><!-- /today-col-side -->
      </div><!-- /today-cols -->
    </div>`;

    this.bind(root, k);
  },

  // 수면시간 빠른 선택 (v1.2.35: 공용 SleepPicker — 오늘 화면 아이콘·배지, 주간 체크표에서 함께 연다)
  openSleepPicker(k) { SleepPicker.open(k); },

  openWeatherPicker(root, k) {
    const card = root && root.querySelector('.datecard'); if (!card) return;
    if (this.wxOpen === k) { this.closeWeatherPicker(); return; }
    this.closeWeatherPicker();
    card.insertAdjacentHTML('beforeend', Weather.pickerHTML(k));
    this.wxOpen = k;
    // 바깥을 누르면 닫는다 (여는 클릭 뒤 다음 클릭부터)
    this._wxOff = (e) => {
      if (e.target && e.target.closest && (e.target.closest('.wx-pop') || e.target.closest('.wx-btn'))) return;
      this.closeWeatherPicker();
    };
    setTimeout(() => { if (this._wxOff) document.addEventListener('click', this._wxOff, true); }, 0);
  },

  closeWeatherPicker() {
    this.wxOpen = null;
    if (this._wxOff) { document.removeEventListener('click', this._wxOff, true); this._wxOff = null; }
    document.querySelectorAll('.wx-pop').forEach(p => p.remove());
  },

  bind(root, k) {
    UI.delegate(root, 'click', '[data-act]', async (e, el) => {
      const a = el.dataset.act;
      if (a === 'prev') App.go('today', D.add(k, -1));
      else if (a === 'next') App.go('today', D.add(k, 1));
      else if (a === 'mc-month') { App.calMode = 'month'; App.go('calendar', App.date); } // v1.2.28: 미니 달력 → 달력 → 월간
      else if (a === 'ev-add') openEventAdd(el.dataset.k || k); // v1.2.28: 날짜를 누르면 그 날짜로 일정 추가
      else if (a === 'sermon-open') Sermon.openView(el.dataset.id); // v1.2.29: 이 날의 설교노트 → 읽기/수정 창
      else if (a === 'sermon-add') Sermon.openEditor(null, el.dataset.k || k);
      else if (a === 'wx-pick') this.openWeatherPicker(root, k);
      else if (a === 'wx-set') { const w = el.dataset.w || ''; this.closeWeatherPicker(); Weather.set(k, w); UI.toast(w ? '날씨를 기록했습니다' : '날씨를 지웠습니다'); }
      else if (a === 'weekly-toggle') { App.showWeekly = !App.showWeekly; App.refresh(); }
      else if (a === 'rt-toggle') { if (el.dataset.key === 'sleep') SleepPicker.open(k); else Routine.toggle(k, el.dataset.key); }
      else if (a === 'rt-manage') App.go('more');
      else if (a === 'rt-review') MoreView.openReview(); // v1.2.34: 오늘의 체크 헤더 → 돌아보기
      else if (a === 'rt-sleep-pick') SleepPicker.open(k);
      else if (a === 'dday-go') App.go('today', el.dataset.k);
      else if (a === 'dday-all') Dday.openAll(k);
      else if (a === 'ld-unlock') LedgerLock.openUnlock();
      else if (a === 'ld-lock') { LedgerLock.lock(); App.refresh(); UI.toast('가계부를 잠갔습니다'); }
      else if (a === 'ld-add') this.addLedger(root, k);
      else if (a === 'ld-del') this.removeLedger(k, el.dataset.id);
      else if (a === 't-toggle') { const t = TaskUI.byId(el.closest('.task').dataset.id); t && TaskUI.toggle(t); }
      else if (a === 't-edit') { const t = TaskUI.byId(el.closest('.task').dataset.id); t && TaskUI.edit(t); }
      else if (a === 't-menu') { const t = TaskUI.byId(el.closest('.task').dataset.id); t && TaskUI.menu(t); }
      else if (a === 't-del') { const t = TaskUI.byId(el.closest('.task').dataset.id); t && TaskUI.remove(t); }
      else if (a === 't-add') addTaskFromInput(root, k);
      else if (a === 'bring') TaskUI.bringLeftovers(k);
      else if (a === 'new-event') openEventAdd(el.dataset.k || k);
      else if (a === 'ev-open') handleEventOpen(el.dataset.id);
      else if (a === 'torah-read') Torah.openReading(k);
      else if (a === 'torah-prev') { Torah.stepView(-1); App.refresh(); } // v1.2.49: < 이전 주차
      else if (a === 'torah-next') { Torah.stepView(1); App.refresh(); } // v1.2.49: > 다음 주차
    });
    // v1.2.28: role="button" 미니 달력 — Enter·Space 키로도 월간 달력 열기
    root.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const el = e.target && e.target.closest ? e.target.closest('[role="button"][data-act]') : null;
      if (!el || !root.contains(el)) return;
      e.preventDefault();
      el.click();
    });
    // v1.2.28: 주간 체크표 날짜 헤더 — 다른 날은 그 날로 이동, 이미 보고 있는 날은 한 번 더 누르면 일정 추가
    RoutineWeek.bindActions(root, (day) => {
      if (day === App.date) openEventAdd(day);
      else App.go('today', day);
    });

    const inp = $('#newTask', root);
    inp && inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addTaskFromInput(root, k); } });
    // v1.2.37: 오늘 기록·감사 입력칸 auto-resize — 한 줄만 써도 CSS min-height(3~4줄)를 유지하고, 여러 줄을 쓰면 그만큼 늘어난다
    const autoGrow = (ta) => {
      if (!ta) return;
      const min = parseFloat(getComputedStyle(ta).minHeight) || 0;
      const max = Math.max(min, Math.round((window.innerHeight || 844) * 0.45));
      ta.style.height = 'auto';
      const h = Math.min(Math.max(ta.scrollHeight, min), max);
      ta.style.height = h + 'px';
      ta.style.overflowY = ta.scrollHeight > h + 1 ? 'auto' : 'hidden';
    };
    const dayNote = $('#dayNote', root);
    dayNote && dayNote.addEventListener('input', (e) => { Store.record(k).text = e.target.value; Store.save(); autoGrow(dayNote); });
    const grat = $('#grat', root);
    grat && grat.addEventListener('input', (e) => { Store.record(k).gratitude = e.target.value; Store.save(); autoGrow(grat); });
    autoGrow(dayNote); autoGrow(grat);
    const ldType = $('#ldType', root);
    ldType && ldType.addEventListener('change', () => { this.ledgerType = ledgerType(ldType.value).v; });
    const ldEnter = (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); this.addLedger(root, k); } };
    const ldAmt = $('#ldAmt', root); ldAmt && ldAmt.addEventListener('keydown', ldEnter);
    const ldDesc = $('#ldDesc', root); ldDesc && ldDesc.addEventListener('keydown', ldEnter);
  },

  ledgerType: 'expense',
  wxOpen: null,

  // 수입·지출 한 건 추가 (구분·금액(선택)·내역) — 잠금 상태에서도 비밀번호 없이 바로 기록할 수 있고, 잠긴 동안에는 저장됐다는 토스트만 보여 준다
  addLedger(root, k) {
    const typeEl = $('#ldType', root), amtEl = $('#ldAmt', root), descEl = $('#ldDesc', root);
    if (!amtEl || !descEl) return;
    const rawAmt = String(amtEl.value).replace(/[^0-9.]/g, '');
    const amount = rawAmt ? Math.round(Math.abs(Number(rawAmt))) : 0;
    const desc = descEl.value.trim();
    if (!desc && !(Number.isFinite(amount) && amount > 0)) { descEl.focus(); UI.toast('내역이나 금액을 적어 주세요'); return; }
    const type = ledgerType(typeEl && typeEl.value).v;
    this.ledgerType = type;
    Store.change(() => { Store.record(k).ledger.push({ id: uid(), type, desc, amount: Number.isFinite(amount) ? amount : 0 }); });
    UI.toast('수입·지출을 기록했습니다');
    setTimeout(() => { const d = $('#ldDesc'); if (d) d.focus(); }, 40);
  },

  removeLedger(k, id) {
    if (!LedgerLock.isUnlocked()) { UI.toast('가계부 잠금을 먼저 풀어 주세요'); return; }
    Store.change(() => { const rec = Store.record(k); rec.ledger = rec.ledger.filter(l => l.id !== id); });
  }
};
