// 레마 노트 (모바일) - 여러 화면이 함께 쓰는 조각 (매일 체크·주간 보기·할 일·일정)
'use strict';

// ── 가계부 잠금 (수입·지출 비밀번호) ──
// 잠금 해제 상태는 이 세션 메모리에만 둔다 — 새로고침하거나 앱을 다시 열면 다시 잠긴다.
// 비밀번호는 Store.s.settings.ledgerPinHash 에 해시(SHA-256, salt 포함)로만 저장하고 JSON 백업에도 함께 담긴다.
const LedgerLock = (() => {
  let unlocked = false;
  const storedHash = () => (Store.s.settings && Store.s.settings.ledgerPinHash) || '';
  const hasPin = () => !!storedHash();
  const isUnlocked = () => unlocked && hasPin();
  const hint = () => (Store.s.settings && Store.s.settings.ledgerPinHint) || '';

  function newSalt() {
    try {
      const b = new Uint8Array(8); crypto.getRandomValues(b);
      return [...b].map(x => x.toString(16).padStart(2, '0')).join('');
    } catch (e) { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); }
  }
  async function digest(algo, data) {
    if (algo === 'sha256') {
      if (typeof crypto !== 'undefined' && crypto.subtle && crypto.subtle.digest) {
        try {
          const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(data));
          return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
        } catch (e) { /* 아래 대체 해시로 */ }
      }
      return null;
    }
    // crypto.subtle 을 못 쓰는 환경(예: file://)을 위한 대체 해시
    let a = 0x811c9dc5, b = 0x01000193;
    for (let r = 0; r < 64; r++) for (let i = 0; i < data.length; i++) { a = Math.imul(a ^ data.charCodeAt(i), 16777619) >>> 0; b = Math.imul(b + a + i, 2654435761) >>> 0; }
    return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
  }
  async function makeHash(pin, salt) {
    const hex = await digest('sha256', salt + ':' + pin);
    if (hex) return 'sha256$' + salt + '$' + hex;
    return 'fnv$' + salt + '$' + (await digest('fnv', salt + ':' + pin));
  }
  async function verify(pin) {
    const stored = storedHash(); if (!stored) return false;
    const parts = stored.split('$'); const algo = parts[0] || 'fnv', salt = parts[1] || '';
    const got = await digest(algo, salt + ':' + pin);
    return !!got && (algo + '$' + salt + '$' + got) === stored;
  }
  async function setPin(pin, h) {
    const salt = newSalt();
    const hash = await makeHash(pin, salt);
    Store.change(s => { s.settings.ledgerPinHash = hash; s.settings.ledgerPinHint = (h || '').trim(); });
  }

  // 비밀번호가 아직 없으면 설정, 있으면 비밀번호 확인
  function openUnlock() {
    if (!hasPin()) return openSetup();
    const m = UI.modal({
      title: '가계부 잠금 해제',
      body: `<label class="f" for="lockPin">비밀번호</label>
        <input type="password" id="lockPin" autocomplete="off" placeholder="비밀번호 입력" enterkeyhint="done">
        ${hint() ? `<p class="small muted" style="margin-top:8px">힌트: ${esc(hint())}</p>` : '<p class="small muted" style="margin-top:8px">앱을 새로 열면 다시 잠깁니다.</p>'}`,
      actions: [
        { label: '취소' },
        { label: '잠금 해제', cls: 'dark', onClick: async (el) => {
            const pin = (el.querySelector('#lockPin') || {}).value || '';
            if (!pin) { UI.toast('비밀번호를 입력해 주세요'); return false; }
            if (!(await verify(pin))) { UI.toast('비밀번호가 맞지 않습니다'); return false; }
            unlocked = true; UI.toast('가계부 잠금을 풀었습니다'); App.refresh();
        } }
      ]
    });
    const inp = m.el.querySelector('#lockPin');
    inp && inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); const b = m.el.querySelector('.actions .btn.dark'); b && b.click(); } });
  }

  // 새 비밀번호 설정 (4자리 숫자 또는 문자열 + 확인 + 선택 힌트)
  function openSetup({ changing = false } = {}) {
    UI.modal({
      title: changing ? '가계부 잠금 비밀번호 변경' : '가계부 잠금 비밀번호 설정',
      body: `<label class="f" for="lockPin1">새 비밀번호</label>
        <input type="password" id="lockPin1" autocomplete="new-password" placeholder="4자리 숫자 또는 문자열">
        <label class="f" for="lockPin2">비밀번호 확인</label>
        <input type="password" id="lockPin2" autocomplete="new-password" placeholder="한 번 더 입력">
        <label class="f" for="lockPinHint">힌트 <span class="muted">(선택)</span></label>
        <input type="text" id="lockPinHint" value="${esc(hint())}" placeholder="예: 생일 네 자리" autocomplete="off">
        <p class="small muted" style="margin-top:8px;line-height:1.6">비밀번호는 SHA-256 해시로만 이 기기에 저장되고 어디로도 보내지 않습니다. 앱을 새로 열면 다시 잠깁니다.</p>`,
      actions: [
        { label: '취소' },
        { label: '설정', cls: 'dark', onClick: async (el) => {
            const p1 = (el.querySelector('#lockPin1') || {}).value || '';
            const p2 = (el.querySelector('#lockPin2') || {}).value || '';
            const h = (el.querySelector('#lockPinHint') || {}).value || '';
            if (p1.length < 4) { UI.toast('비밀번호는 4자 이상으로 정해 주세요'); return false; }
            if (p1 !== p2) { UI.toast('비밀번호 확인이 서로 다릅니다'); return false; }
            await setPin(p1, h);
            unlocked = true; UI.toast(changing ? '가계부 잠금 비밀번호를 바꿨습니다' : '가계부 잠금 비밀번호를 설정했습니다'); App.refresh();
        } }
      ]
    });
  }

  // 비밀번호 변경: 잠겨 있으면 현재 비밀번호를 먼저 확인한다
  function openChange() {
    if (!hasPin()) return openSetup();
    if (isUnlocked()) return openSetup({ changing: true });
    const m = UI.modal({
      title: '현재 비밀번호 확인',
      body: `<label class="f" for="lockPin">현재 비밀번호</label><input type="password" id="lockPin" autocomplete="off" placeholder="현재 비밀번호" enterkeyhint="done">`,
      actions: [
        { label: '취소' },
        { label: '확인', cls: 'dark', onClick: async (el) => {
            const pin = (el.querySelector('#lockPin') || {}).value || '';
            if (!(await verify(pin))) { UI.toast('비밀번호가 맞지 않습니다'); return false; }
            openSetup({ changing: true });
        } }
      ]
    });
    const inp = m.el.querySelector('#lockPin');
    inp && inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); const b = m.el.querySelector('.actions .btn.dark'); b && b.click(); } });
  }

  return { hasPin, isUnlocked, hint, verify, openUnlock, openSetup, openChange, lock() { unlocked = false; }, unlock() { unlocked = true; } };
})();

// ── 디데이 (v1.2.9) ──
// 일정에 '디데이로 표시'(ev.dday = true / 구글 일정은 Store.s.ddayGoogle[id])를 켠 것만
// 오늘 화면 날짜 카드에 `D-3 · 성탄절` / `D-Day · …` / `D+2 · …` 배지로 나타난다. 켠 일정이 없으면 아무것도 그리지 않는다.
// 기준일은 오늘 화면에서 보고 있는 날짜(base) — 기본은 오늘. 다가오는 디데이(오늘 포함)를 가까운 순으로 먼저, 지난 것은 그 뒤에.
const Dday = {
  isOn(e) { return !!(e && (e.dday || (e.google && Store.s.ddayGoogle && Store.s.ddayGoogle[e.id]))); },
  setGoogle(e, on) {
    if (!Store.s.ddayGoogle) Store.s.ddayGoogle = {};
    if (on) Store.s.ddayGoogle[e.id] = true; else delete Store.s.ddayGoogle[e.id];
  },
  // 반복 일정(같은 repeatId)은 기준일에 가장 가까운 인스턴스 하나만 남긴다
  list(base) {
    const groups = new Map();
    const consider = (ev, key) => {
      if (!ev || !ev.date) return;
      const diff = D.diff(ev.date, base);
      const cur = groups.get(key);
      if (!cur) { groups.set(key, { ev, diff }); return; }
      const better = (a, b) => (a >= 0 && b >= 0) ? a < b : a >= 0 ? true : b >= 0 ? false : a > b;
      if (better(diff, cur.diff)) groups.set(key, { ev, diff });
    };
    (Store.s.events || []).forEach(e => { if (e.dday) consider(e, e.repeatId ? 'r:' + e.repeatId : 'e:' + e.id); });
    if (typeof GoogleCalendar !== 'undefined' && Store.s.settings.showBuiltinGoogle !== false) { // v1.2.28: 기본 내장 캘린더를 숨기면 디데이에서도 제외
      const map = Store.s.ddayGoogle || {};
      GoogleCalendar.all.forEach(e => { if (map[e.id]) consider(e, 'g:' + e.id); });
    }
    return [...groups.values()].sort((a, b) => {
      const ap = a.diff < 0, bp = b.diff < 0;
      if (ap !== bp) return ap ? 1 : -1;
      return ap ? b.diff - a.diff : a.diff - b.diff;
    });
  },
  label(diff) { return diff > 0 ? `D-${diff}` : diff === 0 ? 'D-Day' : `D+${-diff}`; },
  // 오늘 화면 날짜 카드에 넣을 배지 (디데이가 없으면 빈 문자열 → 아무것도 안 보임)
  badgesHTML(base, max = 2) {
    const all = this.list(base);
    if (!all.length) return '';
    const shown = all.slice(0, max); const more = all.length - shown.length;
    return `<div class="dc-ddays" aria-label="디데이">${shown.map(it => `<button type="button" class="dday-badge ${it.diff === 0 ? 'today' : it.diff < 0 ? 'past' : ''}" data-act="dday-go" data-k="${it.ev.date}" title="${esc(D.label(base))} 기준 · ${esc(D.label(it.ev.date))} ${esc(it.ev.title)}"><b>${this.label(it.diff)}</b> · <span class="t">${esc(it.ev.title)}</span></button>`).join('')}${more > 0 ? `<button type="button" class="dday-more" data-act="dday-all" aria-label="디데이 ${all.length}개 모두 보기">+${more}</button>` : ''}</div>`;
  },
  openAll(base) {
    const all = this.list(base);
    if (!all.length) return;
    UI.sheet('디데이', all.map(it => ({
      label: `<span class="dday-sheet-row"><b>${this.label(it.diff)}</b> · ${esc(it.ev.title)} <small class="muted">${D.short(it.ev.date)}</small></span>`,
      onClick: () => App.go('today', it.ev.date)
    })));
  }
};

// ── 일일 체크 항목 설정 (v1.2.11: 더보기 → ✅ 일일 체크 항목 관리) ──
// Store.s.settings.routineItems = [{ key, label, short, icon, color, type?, hint?, builtin, hidden }]
//  - 기본 6종(움직이기·말씀먹기·동행하기·영양제·수면시간·다이어트)은 hidden만 바꿔 표시/숨김 (삭제 불가)
//  - 직접 추가한 항목(builtin:false)은 뒤에 붙고 삭제할 수 있다 (삭제 시 그동안의 체크 기록도 함께 지움)
const RoutineCfg = {
  defaults() { return ROUTINE_ITEMS.map(it => ({ ...it, builtin: true, hidden: false })); },
  ensure() {
    const st = Store.s.settings;
    if (!Array.isArray(st.routineItems) || !st.routineItems.length) st.routineItems = this.defaults();
    // v1.2.12: 옛 이름('성경'·'기도')으로 남아 있으면 새 이름('말씀먹기'·'동행하기')으로 바꾼다 (store.js 와 같은 규칙)
    if (Store.migrateRoutineNames) Store.migrateRoutineNames(Store.s);
    // 옛 백업이나 부분 복원으로 빠진 기본 항목이 있으면 숨김 상태로 뒤에 넣어 둔다
    ROUTINE_ITEMS.forEach(d => {
      if (!st.routineItems.some(it => it && it.key === d.key)) st.routineItems.push({ ...d, builtin: true, hidden: true });
    });
    st.routineItems.forEach(it => { if (it && typeof it.builtin !== 'boolean') it.builtin = ROUTINE_ITEMS.some(d => d.key === it.key); });
    return st.routineItems;
  },
  all() { return this.ensure(); },
  active() { return this.ensure().filter(it => it && !it.hidden); },
  byKey(key) { return this.ensure().find(it => it && it.key === key) || null; },
  isOn(key) { return this.active().some(it => it.key === key); },
  toggle(key) {
    Store.change(() => {
      const it = this.ensure().find(x => x.key === key);
      if (it) it.hidden = !it.hidden;
    });
  },
  add(label, icon) {
    const name = String(label || '').trim();
    if (!name) return null;
    const clean = name.replace(/\s+/g, ' ').slice(0, 12);
    const list = this.ensure();
    if (list.some(it => it.label === clean)) return { dup: true };
    if (list.length >= ROUTINE_MAX_ITEMS) return { full: true };
    const emo = String(icon || '').trim().slice(0, 8) || '✅';
    const usedColors = list.length;
    const item = {
      key: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      label: clean, short: clean.slice(0, 5), icon: emo,
      color: ROUTINE_COLORS[usedColors % ROUTINE_COLORS.length], builtin: false, hidden: false
    };
    Store.change(st => { this.ensure().push(item); });
    return item;
  },
  remove(key) {
    const it = this.byKey(key);
    if (!it || it.builtin) return false;
    Store.change(st => {
      st.settings.routineItems = this.ensure().filter(x => x.key !== key);
      // 이 항목의 지난 체크 기록도 함께 지운다
      Object.keys(st.routines || {}).forEach(d => { if (st.routines[d] && key in st.routines[d]) delete st.routines[d][key]; });
    });
    return true;
  },
  // v1.2.15: 기본 6종·직접 추가 항목 모두 이름 수정 — key·아이콘·색·체크 기록은 그대로 두고 label·short만 바꾼다
  rename(key, label) {
    const it = this.byKey(key);
    if (!it) return { missing: true };
    const clean = String(label || '').replace(/\s+/g, ' ').trim().slice(0, 12);
    if (!clean) return { empty: true };
    if (clean === it.label) return { same: true, label: clean };
    if (this.ensure().some(x => x && x.key !== key && x.label === clean)) return { dup: true, label: clean };
    Store.change(() => {
      const cur = this.ensure().find(x => x && x.key === key);
      if (!cur) return;
      cur.label = clean;
      cur.short = clean.slice(0, 5);
    });
    return { ok: true, label: clean };
  },
  // v1.2.24: 드래그 핸들로 순서 바꾸기 — 넘긴 key 순서대로 routineItems를 다시 세운다. key·아이콘·색·체크 기록·표시/숨김은 그대로.
  reorder(keys) {
    const list = this.ensure();
    if (!Array.isArray(keys) || keys.length !== list.length) return { bad: true };
    const map = new Map(list.map(it => [it && it.key, it]));
    const seen = new Set();
    const next = [];
    for (const k of keys) {
      if (!map.has(k) || seen.has(k)) return { bad: true };
      seen.add(k); next.push(map.get(k));
    }
    if (next.length !== list.length) return { bad: true };
    if (next.every((it, i) => it === list[i])) return { same: true };
    Store.change(st => { st.settings.routineItems = next; });
    return { ok: true, order: next.map(it => it.key) };
  },
  // v1.2.24: 키보드(핸들에서 ↑/↓)로 한 칸씩 옮기기 — 내부적으로 reorder를 쓴다
  move(key, dir) {
    const list = this.ensure().slice();
    const i = list.findIndex(it => it && it.key === key);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return { edge: true };
    const keys = list.map(it => it.key);
    const t = keys[i]; keys[i] = keys[j]; keys[j] = t;
    return this.reorder(keys);
  }
};

// ── 매일 체크 (기본 6종 + 더보기에서 추가한 항목 — 활성 항목 목록을 따른다) ──
const Routine = {
  get items() { return RoutineCfg.active(); },
  on(k, key) {
    const r = Store.routinePeek(k);
    return key === 'sleep' ? (r.sleep || 0) > 0 : !!r[key];
  },
  done(k) { return RoutineCfg.active().reduce((a, it) => a + (this.on(k, it.key) ? 1 : 0), 0); },
  hours(k) { return Store.routinePeek(k).sleep || 0; },
  fmt(h) { return (Math.round(h * 2) / 2).toFixed(1); },
  toggle(k, key) {
    Store.change(() => {
      const r = Store.routine(k);
      if (key === 'sleep') {
        // v1.2.43: 수면 토글 — 끄면 sleepRange 도 함께 지운다 (기본 7.0시간은 23:00~06:00 구간으로)
        if ((r.sleep || 0) > 0) { r.sleep = 0; delete r.sleepRange; }
        else { r.sleep = 7; r.sleepRange = [6, 20]; }
      }
      else r[key] = !r[key];
    });
  },
  stepSleep(k, delta) {
    Store.change(() => {
      const r = Store.routine(k); let v = r.sleep || 0;
      if (delta > 0 && v <= 0) { v = 7; r.sleepRange = [6, 20]; }
      else v = v + delta * 0.5; // 0.5시간씩
      v = Math.max(0, Math.min(16, Math.round(v * 2) / 2));
      r.sleep = v;
      if (v <= 0) delete r.sleepRange;
      else {
        // 시간만 조절했을 때는 종료 시각을 기준으로 구간을 함께 맞춘다
        const slots = Math.max(1, Math.round(v * 2));
        let end = Array.isArray(r.sleepRange) ? r.sleepRange[1] : Math.min(32, 7 + slots);
        let start = end - slots;
        if (start < 0) { start = 0; end = Math.min(32, slots); }
        r.sleepRange = [start, end];
      }
    });
  },
  // v1.2.43: 저장된 수면 구간 [시작, 종료] 슬롯 — 없으면 null (0=전날 20:00 · 32=다음날 12:00 · 1슬롯=30분)
  range(k) {
    const r = Store.routinePeek(k);
    if (!Array.isArray(r.sleepRange)) return null;
    const a = Math.round(+r.sleepRange[0]), b = Math.round(+r.sleepRange[1]);
    return (Number.isFinite(a) && Number.isFinite(b) && a >= 0 && b <= 32 && b > a) ? [a, b] : null;
  },
  // v1.2.43: sleep(시간) 과 sleepRange([시작, 종료] 슬롯) 를 함께 저장 — hours <= 0 이면 둘 다 해제
  setSleep(k, h, range) {
    const v = Math.max(0, Math.min(16, Math.round((+h || 0) * 2) / 2));
    Store.change(() => {
      const r = Store.routine(k);
      if (v <= 0) { r.sleep = 0; delete r.sleepRange; return; }
      r.sleep = v;
      if (Array.isArray(range) && range.length === 2) {
        const a = Math.max(0, Math.min(31, Math.round(+range[0])));
        const b = Math.max(1, Math.min(32, Math.round(+range[1])));
        if (b > a) r.sleepRange = [a, b];
      }
    });
  }
};

// ── 수면시간 선택 창 (v1.2.35 → v1.2.43 가로 드래그 타임라인 → v1.2.44 설명 문구·원형 핸들 숨김·슬림) ──
// 전날 밤 8시(20:00) ~ 다음날 낮 12시(12:00) 16시간을 30분 단위 32칸으로 나눈 가로 타임라인.
// 트랙의 아무 곳이나 눌러 좌우로 끌면 그 범위가 채워지고, 이미 고른 구간의 양끝(보이지 않는 히트 영역)을 잡으면
// 그쪽 끝만 늘리거나 줄일 수 있다. 기존 sleep(숫자) 기록은 23:30(슬롯 7) 기준으로 구간을 자연스럽게 잡는다.
// 0=전날 20:00 · 8=자정 00:00 · 16=04:00 · 24=08:00 · 32=다음날 12:00
const SleepPicker = {
  SLOTS: 32,
  TICKS: [[0, '밤 8'], [4, '10'], [8, '0'], [12, '2'], [16, '4'], [20, '6'], [24, '8'], [28, '10'], [32, '낮 12']],
  MIDNIGHT_SLOT: 8,
  slotTime(slot) {
    const m = (20 * 60 + slot * 30) % 1440;
    const h = Math.floor(m / 60), mm = m % 60;
    return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  },
  startLabel(slot) { return `${slot < this.MIDNIGHT_SLOT ? '전날 ' : '오늘 '}${this.slotTime(slot)}`; },
  endLabel(slot) { return `${slot < this.MIDNIGHT_SLOT ? '전날 ' : ''}${this.slotTime(slot)}`; },
  rangeText(s, e) { return `${this.startLabel(s)} ~ ${this.endLabel(e)} · ${Routine.fmt((e - s) * 0.5)}시간`; },
  // 시간(0.5 단위) → 기본 구간 [시작, 종료]: 기록 없음(0h)은 23:00~06:00(7.0h),
  // 기존 숫자 기록은 23:30(슬롯 7)에서 시작해 그 시간만큼 뒤로 끝을 잡고, 12시를 넘으면 시작을 앞으로 당긴다.
  deriveRange(hours) {
    const h = Math.max(0, Math.min(16, Math.round((+hours || 0) * 2) / 2));
    if (!(h > 0)) return [6, 20];
    const slots = Math.max(1, Math.min(this.SLOTS, Math.round(h * 2)));
    let end = Math.min(this.SLOTS, 7 + slots);
    let start = end - slots;
    if (start < 0) { start = 0; end = slots; }
    return [start, end];
  },
  // v1.2.87: 기록이 없는 날짜(cur === 0)는 빈(리셋) 상태로 연다 — 전날 기록·기본 7.0시간이 미리 채워지지 않는다.
  initRange(k) {
    const cur = Routine.hours(k);
    if (!(cur > 0)) return { cur: 0, s: 0, e: 0, empty: true };
    const stored = Routine.range(k);
    if (stored) return { cur, s: stored[0], e: stored[1], empty: false };
    const [s, e] = this.deriveRange(cur);
    return { cur, s, e, empty: false };
  },
  open(k) {
    const init = this.initRange(k);
    const cur = init.cur;
    let empty = !!init.empty; // v1.2.87: 기록 없는 날짜 — 선택 전 빈 상태
    let s = init.s, e = init.e;
    const dur = () => empty ? 0 : Math.round((e - s)) * 0.5;
    const saveLabel = () => empty ? '✓ 시간을 고르세요' : `✓ ${Routine.fmt(dur())}시간으로 저장`;
    const defaultRange = [6, 20]; // v1.2.87: 빈 상태에서 처음 고를 때 기준 — 23:00~06:00 · 7.0시간 (deriveRange(0)과 같은 기본 구간)
    const chips = [6, 7, 8];
    const ticks = this.TICKS.map(([slot, label], i) => {
      const side = i === 0 ? ' first' : i === this.TICKS.length - 1 ? ' last' : '';
      return `<span class="sp-tick${side}" style="left:${(slot / this.SLOTS * 100).toFixed(4)}%">${label}</span>`;
    }).join('');
    const m = UI.modal({
      title: `${D.short(k)} 수면시간`,
      // v1.2.44: 설명 문구(sp-cur·sp-tl-foot·sp-ctrl-note·sp-note) 삭제 — 요약·막대·버튼만 슬림하게
      body: `<div class="sleep-pick">
        <div class="sp-live" aria-live="polite"><span id="spRange"></span> · <b id="spDur"></b></div>
        <div class="sp-tl" id="spTrack" role="slider" tabindex="0" aria-label="수면 시간대 — 좌우로 끌어 잠든 때부터 깬 때까지 고르세요" aria-valuemin="0" aria-valuemax="32">
          <div class="sp-ticks" aria-hidden="true">${ticks}</div>
          <div class="sp-bar" id="spBar">
            <div class="sp-fill" id="spFill"></div>
            <span class="sp-handle start" data-h="start" aria-hidden="true"></span>
            <span class="sp-handle end" data-h="end" aria-hidden="true"></span>
          </div>
        </div>
        <div class="sp-ctrl">
          <button type="button" class="sp-step" data-sp="-1" aria-label="종료 시각 30분 줄이기">−</button>
          <span class="sp-ctrl-val" id="spCtrlVal" aria-hidden="true"></span>
          <button type="button" class="sp-step" data-sp="1" aria-label="종료 시각 30분 늘리기">＋</button>
        </div>
        <div class="sp-quick">
          <span class="sp-quick-lb">빠른 선택</span>
          <div class="sp-chips">${chips.map(h => `<button type="button" class="sp-chip" data-sp-chip="${h}" aria-label="${h.toFixed(1)}시간으로 맞추기">${h.toFixed(1)}h</button>`).join('')}</div>
        </div>
        <button type="button" class="sp-clear" data-sp-clear ${cur > 0 ? '' : 'disabled'}>기록 지우기(체크 해제)</button>
      </div>`,
      actions: [{ label: '닫기' }, {
        label: saveLabel(), cls: 'dark',
        onClick: () => {
          if (empty) return false; // v1.2.87: 아무것도 고르지 않은 빈 상태에서는 저장하지 않는다
          const h = dur();
          Routine.setSleep(k, h, [s, e]);
          UI.toast(`${Routine.fmt(h)}시간으로 저장했습니다`);
        }
      }]
    });
    const el = m.el;
    el.classList.add('sleep-modal'); // v1.2.44: 수면시간 창만 더 슬림한 여백
    const track = el.querySelector('#spTrack');
    const bar = el.querySelector('#spBar');
    const fill = el.querySelector('#spFill');
    const hStart = el.querySelector('.sp-handle.start');
    const hEnd = el.querySelector('.sp-handle.end');
    const rangeEl = el.querySelector('#spRange');
    const durEl = el.querySelector('#spDur');
    const ctrlVal = el.querySelector('#spCtrlVal');
    const saveBtn = el.querySelector('.actions .btn.dark');
    const pick = el.querySelector('.sleep-pick');
    const paint = () => {
      if (pick) pick.classList.toggle('is-empty', empty);
      if (empty) {
        // v1.2.87: 빈(리셋) 상태 — 막대 채움 0% · 시간 없음 · 저장 버튼 비활성
        fill.style.left = '0%';
        fill.style.width = '0%';
        hStart.style.left = '0%';
        hEnd.style.left = '0%';
        rangeEl.textContent = '선택된 시간 없음';
        durEl.textContent = '0시간';
        if (ctrlVal) ctrlVal.textContent = '0h';
        if (saveBtn) { saveBtn.textContent = saveLabel(); saveBtn.disabled = true; }
        track.setAttribute('aria-valuetext', '선택된 시간 없음 — 시간대를 끌어 고르세요');
        el.querySelectorAll('.sp-chip').forEach(c => c.classList.remove('on'));
        return;
      }
      const left = s / this.SLOTS * 100, width = (e - s) / this.SLOTS * 100;
      fill.style.left = left + '%';
      fill.style.width = width + '%';
      hStart.style.left = left + '%';
      hEnd.style.left = (e / this.SLOTS * 100) + '%';
      rangeEl.textContent = `${this.startLabel(s)} ~ ${this.endLabel(e)}`;
      durEl.textContent = `${Routine.fmt(dur())}시간`;
      if (ctrlVal) ctrlVal.textContent = `${Routine.fmt(dur())}h`;
      if (saveBtn) { saveBtn.textContent = saveLabel(); saveBtn.disabled = false; }
      track.setAttribute('aria-valuetext', this.rangeText(s, e));
      el.querySelectorAll('.sp-chip').forEach(c => c.classList.toggle('on', Math.abs(+c.dataset.spChip - dur()) < 0.01));
    };
    // 포인터 위치 → 가장 가까운 30분 경계 슬롯(0~32) 과 그 칸(0~31)
    const posInfo = (ev) => {
      const rect = bar.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / Math.max(1, rect.width)));
      const posSlots = ratio * this.SLOTS;
      return {
        b: Math.max(0, Math.min(this.SLOTS, Math.round(posSlots))),
        slot: Math.min(this.SLOTS - 1, Math.floor(posSlots)),
        posSlots
      };
    };
    let drag = null;
    track.addEventListener('pointerdown', (ev) => {
      if (ev.pointerType === 'mouse' && ev.button !== 0) return;
      ev.preventDefault();
      const info = posInfo(ev);
      const handleEl = ev.target && ev.target.closest ? ev.target.closest('[data-h]') : null;
      let mode = 'new';
      let inside = false;
      if (!empty) {
        if (handleEl) mode = handleEl.dataset.h;
        else {
          // 양끝 핸들 근처(±0.8칸)를 잡으면 그쪽 끝만 조정
          const dS = Math.abs(info.posSlots - s), dE = Math.abs(info.posSlots - e);
          if (Math.min(dS, dE) <= 0.8) mode = dS <= dE ? 'start' : 'end';
        }
        inside = info.posSlots >= s && info.posSlots <= e;
      }
      drag = {
        mode, anchor: info.b, origS: s, origE: e, before: [s, e],
        slot: info.slot, startX: ev.clientX, moved: false,
        inside, wasEmpty: empty
      };
      try { track.setPointerCapture(ev.pointerId); } catch (err) { /* noop */ }
      track.classList.add('dragging');
    });
    const applyDrag = (b) => {
      if (drag.mode === 'start') {
        if (b < e) { s = Math.max(0, Math.min(e - 1, b)); }
        else { s = Math.min(drag.origS, b); e = Math.min(this.SLOTS, Math.max(b, drag.origS + 1)); }
      } else if (drag.mode === 'end') {
        if (b > s) { e = Math.max(s + 1, Math.min(this.SLOTS, b)); }
        else { e = Math.max(drag.origE, b + 1); s = Math.max(0, Math.min(b, drag.origE - 1)); }
      } else {
        const a = drag.anchor;
        if (b > a) { s = a; e = Math.min(this.SLOTS, b); }
        else if (b < a) { s = Math.max(0, b); e = a; }
        else { s = Math.min(this.SLOTS - 1, a); e = Math.min(this.SLOTS, a + 1); }
        empty = false; // v1.2.87: 빈 상태에서 끌기 시작하면 선택이 생긴다
      }
    };
    track.addEventListener('pointermove', (ev) => {
      if (!drag) return;
      ev.preventDefault();
      const info = posInfo(ev);
      if (!drag.moved) {
        if (Math.abs(ev.clientX - drag.startX) < 3 && info.b === drag.anchor) return;
        drag.moved = true;
      }
      applyDrag(info.b);
      paint();
    });
    const finishDrag = (ev) => {
      if (!drag) return;
      const d = drag; drag = null;
      track.classList.remove('dragging');
      try { track.releasePointerCapture(ev.pointerId); } catch (err) { /* noop */ }
      if (d.mode === 'new' && !d.moved) {
        if (!d.wasEmpty && d.inside) { s = d.before[0]; e = d.before[1]; } // 이미 고른 구간 안을 살짝 눌렀을 때는 그대로
        else { empty = false; s = Math.min(this.SLOTS - 1, d.slot); e = Math.min(this.SLOTS, s + 1); }
      }
      paint();
    };
    track.addEventListener('pointerup', finishDrag);
    track.addEventListener('pointercancel', finishDrag);
    // 키보드: ←/→ 종료 시각 ±30분, Shift+←/→ 시작 시각 ±30분
    track.addEventListener('keydown', (ev) => {
      if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
      ev.preventDefault();
      const d = ev.key === 'ArrowRight' ? 1 : -1;
      if (empty) { s = defaultRange[0]; e = defaultRange[1]; empty = false; } // 빈 상태: 7.0시간에서 시작
      if (ev.shiftKey) s = Math.max(0, Math.min(e - 1, s + d));
      else e = Math.max(s + 1, Math.min(this.SLOTS, e + d));
      paint();
    });
    // − / ＋ : 종료 시각 30분 미세 조절 (최소 0.5시간 · 최대 다음 날 12:00)
    el.querySelectorAll('[data-sp]').forEach(b => b.addEventListener('click', () => {
      const d = +b.dataset.sp;
      if (empty) { s = defaultRange[0]; e = defaultRange[1]; empty = false; } // 빈 상태: 23:00~06:00(7.0h)에서 시작해 ±30분
      if (d < 0) { if (e - s > 1) e -= 1; }
      else if (e < this.SLOTS) e += 1;
      paint();
    }));
    // 빠른 선택 칩: 지금 종료(기상) 시각은 그대로 두고 전체 시간만 맞춘다 (종료 시각이 먼저라면 시작을 앞으로 당김)
    el.querySelectorAll('.sp-chip').forEach(b => b.addEventListener('click', () => {
      const slots = Math.round((+b.dataset.spChip) * 2);
      if (empty) { s = defaultRange[0]; e = defaultRange[1]; empty = false; } // 빈 상태: 기상 06:00 기준
      let end = e;
      let start = end - slots;
      if (start < 0) { start = 0; end = Math.min(this.SLOTS, slots); }
      s = start; e = end;
      paint();
    }));
    const clear = el.querySelector('[data-sp-clear]');
    if (clear) clear.addEventListener('click', () => {
      if (clear.disabled) return;
      Routine.setSleep(k, 0);
      m.close();
      UI.toast('수면 체크를 해제했습니다');
    });
    paint();
  }
};

// ── 주간 루틴 체크표 (일~토 7일 × 6종) ──
const RoutineWeek = {
  ws: D.weekStart(D.today()),
  reset(ws) { this.ws = D.weekStart(ws || D.today()); },
  shift(n) { this.ws = D.add(this.ws, 7 * n); },
  days(ws = this.ws) { return [...Array(7)].map((_, i) => D.add(ws, i)); },
  rangeLabel(ws = this.ws) {
    const a = D.parse(ws), b = D.parse(D.add(ws, 6));
    return `${a.getMonth() + 1}/${a.getDate()}(주) ~ ${b.getMonth() + 1}/${b.getDate()}(토)`; // v1.2.67: 일요일 → 주일(주)
  },
  // v1.2.28: sel(선택한 날짜)을 넘기면 그 요일 헤더를 .sel로 강조하고 '한 번 더 누르면 일정 추가' 안내를 붙인다
  // v1.2.36: dayAdd=true(달력 → 주간)이면 요일 헤더 어느 날을 눌러도 그 날짜로 일정 추가 창이 열리므로 안내도 '일정 추가'로
  render(ws = this.ws, sel = '', dayAdd = false) {
    const days = this.days(ws); const today = D.today();
    const head = days.map(d => {
      const dd = D.parse(d); const w = dd.getDay(); const isSel = d === sel;
      const dayTitle = dayAdd ? `${D.label(d)} · 일정 추가` : `${D.label(d)}${isSel ? ' · 한 번 더 누르면 일정 추가' : ' 열기'}`;
      return `<th class="wk-day ${w === 0 ? 'sun' : w === 6 ? 'sat' : ''} ${d === today ? 'today' : '' } ${isSel ? 'sel' : ''}"><button type="button" data-act="wk-day" data-k="${d}" title="${dayTitle}"><span class="wk-dow">${DOW[w]}</span><b>${dd.getDate()}</b></button></th>`;
    }).join('');
    const active = RoutineCfg.active();
    const rows = active.map(it => {
      const cells = days.map(d => {
        if (it.key === 'sleep') {
          const h = Routine.hours(d);
          return `<td class="wk-cell ${h > 0 ? 'on' : 'off'}"><button type="button" data-act="wk-sleep" data-k="${d}" title="${D.label(d)} 수면시간 · 눌러서 시간 고르기" aria-label="${D.label(d)} 수면시간 ${h > 0 ? Routine.fmt(h) + '시간' : '고르기'}">${h > 0 ? Routine.fmt(h) : '·'}</button></td>`;
        }
        const on = Routine.on(d, it.key);
        return `<td class="wk-cell ${on ? 'on' : 'off'}"><button type="button" data-act="wk-toggle" data-k="${d}" data-key="${it.key}" aria-label="${D.label(d)} ${it.label}">${on ? '✓' : '·'}</button></td>`;
      }).join('');
      const count = days.filter(d => Routine.on(d, it.key)).length;
      const slept = days.map(d => Routine.hours(d)).filter(h => h > 0);
      const sum = it.key === 'sleep' ? (slept.length ? `${Routine.fmt(slept.reduce((a, h) => a + h, 0) / slept.length)}h` : '—') : `${count}/7`;
      return `<tr><th class="wk-item"><span class="wk-ic" style="--c:${it.color}">${routineIconHTML(it)}</span><span class="wk-label">${esc(it.short || it.label)}</span></th>${cells}<td class="wk-sum">${sum}</td></tr>`;
    }).join('');
    const hasSleep = active.some(it => it.key === 'sleep');
    return `<div class="wk-nav">
        <button type="button" class="btn sm" data-act="wk-prev">‹ 지난주</button>
        <div class="wk-range">${this.rangeLabel(ws)}<br><span class="muted small">${churchWeekNum(D.parse(ws))/* v1.2.74: ISO-8601 → 교회력 기준(매년 1월 첫째 주일 = 1주차 · 주일 기준) */}주차</span></div>
        <button type="button" class="btn sm" data-act="wk-next">다음주 ›</button>
        <button type="button" class="btn sm ghost" data-act="wk-this">이번 주</button>
      </div>
      <div class="wk-wrap"><table class="wk-grid"><thead><tr><th class="wk-item wk-corner">종목</th>${head}<th class="wk-sum wk-corner">합계</th></tr></thead><tbody>${rows || '<tr><td colspan="9" class="empty small">표시할 체크 항목이 없습니다 — 더보기 → 일일 체크 항목 관리에서 항목을 켜거나 추가하세요.</td></tr>'}</tbody></table></div>
      <div class="wk-legend"><span><i class="lg on">✓</i> 했어요</span><span><i class="lg">·</i> 안 함</span>${hasSleep ? '<span>수면 칸은 시간(0.5시간 단위)</span>' : ''}</div>`;
  },
  // 주간 체크표 안의 버튼 처리 (어느 화면에서든 같이 씀)
  bindActions(root, onDay) {
    UI.delegate(root, 'click', '[data-act]', async (e, el) => {
      const a = el.dataset.act;
      if (a === 'wk-prev') { this.shift(-1); App.refresh(); }
      else if (a === 'wk-next') { this.shift(1); App.refresh(); }
      else if (a === 'wk-this') { this.reset(D.today()); App.refresh(); }
      else if (a === 'wk-toggle') Routine.toggle(el.dataset.k, el.dataset.key);
      else if (a === 'wk-sleep') SleepPicker.open(el.dataset.k); // v1.2.35: 주간 체크표도 같은 수면시간 선택 창
      else if (a === 'wk-day') {
        if (onDay) onDay(el.dataset.k);
      }
    });
  }
};

// ── 할 일 ──
const TaskUI = {
  byId(id) { return Store.s.tasks.find(t => t.id === id); },
  toggle(t) { Store.change(() => { t.status = t.status === 'done' ? 'todo' : 'done'; t.doneAt = Date.now(); }); },
  forward(t, to) {
    Store.change(() => {
      t.status = 'forwarded';
      Store.addTask({ date: to, pri: t.pri, title: t.title, note: t.note, from: t.id });
    });
    UI.toast(`${D.short(to)}로 옮겼습니다`);
  },
  remove(t) {
    UI.confirm(`“${esc(t.title)}” 할 일을 지울까요?`, '삭제').then(ok => {
      if (ok) {
        const imgs = (t.images || []).slice();
        Store.change(s => { s.tasks = s.tasks.filter(x => x.id !== t.id); });
        if (imgs.length) ImageStore.delMany(imgs); // v1.2.83: 할 일에 붙은 이미지 정리 (v1.2.86: 할 일 첨부는 없앴지만 예전 자료 정리는 유지)
      }
    });
  },
  menu(t) {
    const isDone = t.status === 'done';
    UI.sheet(`${t.title ? esc(t.title) : '할 일'}`, [
      { label: isDone ? '↺ 할 일로 되돌리기' : '✓ 했어요 (완료)', onClick: () => Store.change(() => { t.status = isDone ? 'todo' : 'done'; t.doneAt = Date.now(); }) },
      { label: '• 진행 중으로', onClick: () => Store.change(() => { t.status = 'doing'; }) },
      { label: '🗓 다른 날로 옮기기', onClick: async () => { const d = await UI.prompt('어느 날로 옮길까요?', t.date || D.today(), 'YYYY-MM-DD', { type: 'date' }); if (d) Store.change(() => { t.date = d; t.order = Store.nextOrder(d, t.pri); if (t.status === 'forwarded') t.status = 'todo'; }); } },
      { label: '→ 내일로 미루기', onClick: () => { TaskUI.forward(t, D.add(t.date || D.today(), 1)); } },
      { label: `${PENCIL_ICON} 고치기`, onClick: () => TaskUI.edit(t) },
      '-',
      { label: '🗑 삭제', cls: 'danger', onClick: async () => {
          if (await UI.confirm(`“${esc(t.title)}” 할 일을 지울까요?`, '삭제')) {
            const imgs = (t.images || []).slice();
            Store.change(s => { s.tasks = s.tasks.filter(x => x.id !== t.id); });
            if (imgs.length) ImageStore.delMany(imgs); // v1.2.83: 할 일에 붙은 이미지 정리 (v1.2.86: 할 일 첨부는 없앴지만 예전 자료 정리는 유지)
          }
        } }
    ]);
  },
  // v1.2.86: 할 일 이미지 첨부 제거 — 고치기 창은 글 항목만 (이미지는 오늘 기록 · 회의 · 꿈에만)
  edit(t) {
    UI.modal({
      title: '할 일 고치기',
      body: UI.form([
        { key: 'title', label: '할 일', value: t.title },
        { key: 'pri', label: '우선순위', type: 'priority', value: t.pri },
        { key: 'date', label: '날짜 (비우면 날짜 없음)', type: 'date', value: t.date || '' },
        { key: 'note', label: '메모', type: 'textarea', rows: 2, value: t.note || '' }
      ]),
      actions: [{ label: '취소' }, {
        label: '저장', cls: 'dark', onClick: (el) => {
          const f = UI.readForm(el);
          if (!f.title) { UI.toast('할 일을 적어 주세요'); return false; }
          Store.change(() => {
            const moved = f.pri !== t.pri || (f.date || null) !== t.date;
            Object.assign(t, { title: f.title, pri: f.pri, date: f.date || null, note: f.note });
            if (moved && t.date) t.order = Store.nextOrder(t.date, t.pri);
          });
        }
      }]
    });
  },
  add(k, title, pri) {
    title = (title || '').trim(); if (!title) return null;
    const m = title.match(/^([ABCabc])\s+(.+)$/); if (m) { pri = m[1].toUpperCase(); title = m[2].trim(); }
    let t;
    Store.change(() => { t = Store.addTask({ date: k, pri: pri || 'B', title }); });
    return t;
  },
  bringLeftovers(k) {
    const left = Store.s.tasks.filter(t => t.date && t.date < k && t.date >= D.add(k, -14) && ['todo', 'doing'].includes(t.status));
    if (!left.length) { UI.toast('가져올 지난날 할 일이 없습니다'); return; }
    Store.change(() => left.forEach(t => {
      t.status = 'forwarded';
      Store.addTask({ date: k, pri: t.pri, title: t.title, note: t.note, from: t.id });
    }));
    UI.toast(`${left.length}개를 ${D.short(k)}로 가져왔습니다`);
  },
  row(t, idx) {
    const st = t.status;
    return `<div class="task ${st}" data-id="${t.id}">
      <button type="button" class="task-box" data-act="t-toggle" aria-label="완료 표시">${st === 'done' ? '✓' : st === 'doing' ? '•' : st === 'cancelled' ? '✕' : ''}</button>
      <span class="code ${t.pri}">${t.pri}${idx}</span>
      <button type="button" class="task-title" data-act="t-edit"><span>${esc(t.title)}</span>${t.note ? `<small>${esc(t.note.split('\n')[0])}</small>` : ''}</button>
      <button type="button" class="icon-btn task-del" data-act="t-del" aria-label="할 일 삭제" title="삭제">✕</button>
      <button type="button" class="icon-btn" data-act="t-menu" aria-label="할 일 메뉴">⋯</button>
    </div>`;
  }
};

// ── 일정 ──
function findEvent(id) {
  return Store.s.events.find(x => x.id === id) || (typeof GoogleCalendar !== 'undefined' ? GoogleCalendar.all.find(x => x.id === id) : null);
}

function evSourceChip(e) {
  return e.google ? '<span class="src-chip google">구글</span>' : '';
}

function openEventDetail(e) {
  const when = e.allDay ? `${D.label(e.date)} · 종일` : `${D.label(e.date)} · ${e.start}${e.end ? ' ~ ' + e.end : ''}`;
  const desc = (e.note || '').trim();
  const on = Dday.isOn(e);
  UI.modal({
    title: esc(e.title),
    body: `<div class="ev-detail">
      <div class="ev-when">🗓 ${when}</div>
      ${e.place ? `<div class="ev-place">📍 ${esc(e.place)}</div>` : ''}
      <div class="row" style="margin:8px 0"><span class="src-chip google">구글 캘린더</span><span class="small muted">기본으로 들어 있는 구글 캘린더 일정</span></div>
      ${desc ? `<div class="ev-desc">${esc(desc).replace(/\n/g, '<br>')}</div>` : ''}
      <label class="checkrow" style="margin-top:12px"><input type="checkbox" id="evDday" ${on ? 'checked' : ''}> <span>⭐ 디데이로 표시</span></label>
      <p class="small muted" style="margin-top:2px;line-height:1.6">켜 두면 오늘 화면 날짜 옆에 <b>D-…</b> 배지가 나타납니다.</p>
      <p class="small muted" style="margin-top:8px">구글 캘린더에서 가져온 일정이라 제목·날짜는 여기서 고칠 수 없습니다. 바꾸려면 구글 캘린더에서 고쳐 주세요.</p>
    </div>`,
    actions: [
      { label: '닫기' },
      { label: '저장', cls: 'dark', onClick: (el) => {
          const v = !!(el.querySelector('#evDday') || {}).checked;
          Store.change(s => {
            if (!s.ddayGoogle || typeof s.ddayGoogle !== 'object') s.ddayGoogle = {};
            if (v) s.ddayGoogle[e.id] = true; else delete s.ddayGoogle[e.id];
          });
          UI.toast(v ? '디데이로 표시했습니다' : '디데이 표시를 껐습니다');
      } }
    ]
  });
}

function openEventDialog(e, isNew = !e.id) {
  if (e.readonly) { openEventDetail(e); return; }
  UI.modal({
    title: isNew ? '새 일정' : '일정 고치기',
    body: UI.form([
      { key: 'title', label: '제목', value: e.title || '' },
      { key: 'date', label: '날짜', type: 'date', value: e.date || D.today() },
      { key: 'start', label: '시작', type: 'time', value: e.start || '' },
      { key: 'end', label: '끝', type: 'time', value: e.end || '' },
      { key: 'allDay', label: '', type: 'checkbox', text: '종일 일정', value: !!e.allDay },
      { key: 'dday', label: '', type: 'checkbox', text: '⭐ 디데이로 표시 (날짜 옆 D-day 배지)', value: !!e.dday },
      { key: 'place', label: '장소', value: e.place || '' },
      { key: 'repeat', label: '반복', type: 'select', options: [['', '반복 안 함'], ['weekly', '매주'], ['monthly', '매월'], ['yearly', '매년']], value: e.repeat || '' },
      { key: 'note', label: '메모', type: 'textarea', value: e.note || '', rows: 2 }
    ]),
    actions: [
      ...(isNew ? [] : [{ label: '지우기', cls: 'danger', onClick: async () => { if (await UI.confirm('이 일정을 지울까요?' + (e.repeatId ? '<br>(반복 일정 전체가 지워집니다)' : ''), '지우기')) Store.change(s => { s.events = s.events.filter(x => x.id !== e.id && (!e.repeatId || x.repeatId !== e.repeatId)); }); } }]),
      { label: '취소' },
      {
        label: '저장', cls: 'dark', onClick: (el) => {
          const f = UI.readForm(el);
          if (!f.title) { UI.toast('제목을 적어 주세요'); return false; }
          if (!f.date) { UI.toast('날짜를 정해 주세요'); return false; }
          Store.change(s => {
            const base = { title: f.title, start: f.allDay ? null : (f.start || null), end: f.allDay ? null : (f.end || null), allDay: f.allDay, dday: !!f.dday, place: f.place, note: f.note };
            if (isNew) {
              if (f.repeat) {
                const rid = uid(); let k = f.date;
                for (let i = 0; i < (f.repeat === 'weekly' ? 104 : f.repeat === 'monthly' ? 24 : 5); i++) {
                  s.events.push({ id: uid(), ...base, date: k, repeat: f.repeat, repeatId: rid });
                  const d = D.parse(k); if (f.repeat === 'weekly') d.setDate(d.getDate() + 7); else if (f.repeat === 'monthly') d.setMonth(d.getMonth() + 1); else d.setFullYear(d.getFullYear() + 1); k = D.key(d);
                }
              } else s.events.push({ id: uid(), ...base, date: f.date });
            } else {
              const ev = s.events.find(x => x.id === e.id); if (ev) Object.assign(ev, base, { date: f.date });
            }
          });
          UI.toast(isNew ? '일정을 넣었습니다' : '일정을 고쳤습니다');
        }
      }]
  });
}

// v1.2.28: 날짜(YYYY-MM-DD)를 받아 그 날짜로 새 일정 모달을 연다 — 날짜·시작(09:00)·끝(10:00)이 미리 채워진다
function openEventAdd(k) {
  openEventDialog({ date: k || D.today(), start: '09:00', end: '10:00' }, true);
}

// 일정 한 줄 (오늘·달력 선택 날짜 목록에서 같이 씀)
function eventRowHTML(e) {
  const label = e.allDay ? '종일' : `${e.start || ''}${e.end ? '–' + e.end : ''}`;
  return `<button type="button" class="ev-row ${e.google ? 'g' : ''}" data-act="ev-open" data-id="${esc(e.id)}">
    <span class="ev-time">${label}</span>
    <span class="ev-title">${Dday.isOn(e) ? '<span class="ev-dday" aria-label="디데이">⭐</span> ' : ''}${esc(e.title)}</span>
    ${evSourceChip(e)}
  </button>`;
}

// 일정 목록 (종일 먼저, 시간 순)
function eventListHTML(events) {
  if (!events.length) return '<div class="empty small">일정이 없습니다.</div>';
  const allday = events.filter(e => e.allDay);
  const timed = events.filter(e => !e.allDay);
  return (allday.length ? `<div class="allday-row">${allday.map(e => `<button type="button" class="allday-chip ${e.google ? 'g' : ''}" data-act="ev-open" data-id="${esc(e.id)}">${Dday.isOn(e) ? '⭐ ' : ''}${esc(e.title)}</button>`).join('')}</div>` : '')
    + timed.map(eventRowHTML).join('');
}

// 이벤트 id로 열기 (읽기 전용 구글 일정은 상세만)
function handleEventOpen(id) {
  const ev = findEvent(id);
  if (!ev) return;
  if (ev.readonly) openEventDetail(ev); else openEventDialog(ev, false);
}
