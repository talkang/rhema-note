// 레마 노트 (모바일) - 기도 탭 · 꿈 탭(꿈 기록 · 만다라트) · 회의(새 회의 · 이전 회의) 탭
'use strict';

// v1.2.65: '중보' 분류 추가 — 빠른 입력 '중보기도'는 새 기도제목 모달을 이 분류로 열고, 기도 탭 추가 줄에서도 고를 수 있다
const PREVAIL_CAT = '중보';
const PRAYER_CATS = ['개인', '가정', '교회', '성도', '선교', '나라·민족', PREVAIL_CAT];

// ── 기도 (하단 기도 탭) ──
// 각 항목: [응답 체크칸] [일자] [기도내용] — 체크칸을 누르면 응답 날짜·응답 내용을 적는 응답 기록 시트가 열린다.
const PrayerView = {
  tab: 'active', // v1.2.15: 기본 필터 '기도 중'(active) — '전체' 필터 삭제, 옛 'all' 상태도 'active'로 처리
  draftDate: null,
  draftCat: '개인', // v1.2.51: 인라인 추가 줄 분류 선택(#pCat) 기본값 · 마지막에 고른 분류 유지
  doneCat: 'all', // v1.2.51: 응답 받음 몰아보기 분류 필터
  query: '', // v1.2.61: 기도 중·응답 받음 공통 검색어 (#pSearch) — 기도 중은 기도제목, 응답 받음은 기도제목·응답 내용
  md(k) { const d = D.parse(k); return `${d.getMonth() + 1}/${d.getDate()}`; },

  rowHTML(p) {
    const created = p.created || '';
    const answered = !!p.answered;
    const meta = [];
    if (p.category) meta.push(`<span class="pcat">${esc(p.category)}</span>`);
    if (answered) {
      // v1.2.51: 응답 받음 목록 — 분류 · 기도 시작일 · 응답까지 걸린 날을 한눈에
      if (created) meta.push(`<span>기도 시작 ${this.md(created)}</span>`);
      const dd = created ? D.diff(p.answered, created) : -1;
      meta.push(dd === 0 ? '같은 날 응답' : dd === 1 ? '하루 만에 응답' : dd > 1 ? `${dd}일 만에 응답` : '응답 받음');
    } else if (created) {
      const dd = D.diff(D.today(), created);
      meta.push(dd <= 0 ? '오늘 시작' : `${dd + 1}일째`);
    }
    const search = [p.title, p.category || '', p.answer || ''].join(' ').toLowerCase().replace(/\s+/g, ' ');
    return `<div class="pitem ${answered ? 'answered' : ''}" data-id="${p.id}" data-cat="${esc(p.category || '개인')}" data-search="${esc(search)}">
      <button type="button" class="pcheck ${answered ? 'on' : ''}" data-act="p-toggle" role="checkbox" aria-checked="${answered}" aria-label="응답 ${answered ? '기록 고치기' : '체크'}">${answered ? '✓' : ''}</button>
      <span class="pdate" title="${answered ? '응답 날짜' : '기도 시작일'}">${answered ? this.md(p.answered) : (created ? this.md(created) : '—')}</span>
      <div class="pbody">
        <div class="ptitle">${esc(p.title)}</div>
        <div class="pmeta">${meta.join(' · ')}${answered ? '' : ' · <button type="button" class="plink" data-act="p-answer">응답 기록</button>'}</div>
        ${answered ? `<button type="button" class="panswer ${p.answer ? '' : 'empty'}" data-act="p-answer"><b>✓ 응답(${this.md(p.answered)})</b>: ${p.answer ? esc(p.answer) : '응답 내용을 적어 보세요 ›'}</button>` : ''}
      </div>
      <button type="button" class="icon-btn p-editbtn" data-act="p-edit" aria-label="기도제목 고치기">${PENCIL_ICON}</button>
    </div>`;
  },

  // v1.2.51: 응답 받은 기도제목 몰아보기 분류 필터 (v1.2.61: 검색은 기도 중·응답 받음 공통 #pSearch로)
  doneToolsHTML(done, cats, cur) {
    return `<div class="prayer-done-tools" id="pDoneTools">
        <div class="chip-row p-done-cats" role="group" aria-label="응답받은 기도제목 분류별 보기">
          ${cats.map(c => `<button type="button" class="chip ${c === cur ? 'on' : ''}" data-act="p-dcat" data-c="${esc(c)}">${c === 'all' ? '전체' : esc(c)}</button>`).join('')}
        </div>
      </div>`;
  },

  // v1.2.61: 두 탭 공통 실시간 필터링 — 화면을 다시 그리지 않고 항목만 보이거나 숨겨 한글 입력이 끊기지 않게
  applyFilter(root) {
    root = root || document;
    const list = root.querySelector('#prayerList'); if (!list) return;
    const items = [...list.querySelectorAll('.pitem')];
    const q = String(this.query || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const isDone = this.tab === 'done';
    const cat = isDone ? (this.doneCat || 'all') : 'all';
    let shown = 0;
    items.forEach(it => {
      const okC = cat === 'all' || (it.dataset.cat || '개인') === cat;
      const okQ = !q || (it.dataset.search || '').includes(q);
      const show = okC && okQ;
      it.hidden = !show;
      if (show) shown++;
    });
    const total = items.length;
    const hint = root.querySelector('#prayerHint');
    if (hint) {
      const openN = hint.dataset.open || '0';
      const doneN = hint.dataset.done || '0';
      if (isDone) hint.textContent = (cat === 'all' && !q) ? `기도 중 ${openN} · 응답 ${total}` : `${shown}건 표시 · 응답 ${total}`;
      else hint.textContent = q ? `${shown}건 표시 · 기도 중 ${total}` : `기도 중 ${openN} · 응답 ${doneN}`;
    }
    const nores = root.querySelector('#prayerNoResult');
    if (nores) nores.hidden = !(total > 0 && shown === 0);
  },

  render(root) {
    const s = Store.s;
    const open = s.prayers.filter(p => !p.answered);
    const done = s.prayers.filter(p => p.answered);
    const openSorted = [...open].sort((a, b) => (b.created || '').localeCompare(a.created || ''));
    const doneSorted = [...done].sort((a, b) => (b.answered || '').localeCompare(a.answered || '') || (b.created || '').localeCompare(a.created || ''));
    const tab = ['active', 'done'].includes(this.tab) ? this.tab : 'active';
    const list = tab === 'done' ? doneSorted : openSorted;
    // v1.2.51: 맨 위 '오늘 기도할 제목' 카드 삭제 — 기도제목 카드가 화면 맨 위부터 넉넉하게 (응답 체크 안 된 제목을 한 화면에 쭉)
    const doneCats = ['all', ...PRAYER_CATS.filter(c => done.some(p => (p.category || '개인') === c))];
    const doneCat = doneCats.includes(this.doneCat) ? this.doneCat : 'all';
    this.doneCat = doneCat; // v1.2.61: 응답 받음에서 고른 분류가 사라지면(응답 해제 등) 필터도 '전체'로 되돌린다
    root.innerHTML = `<div class="page prayer-page ${tab === 'done' ? 'tab-done' : 'tab-active'}">
      <section class="section card prayer-card">
        <div class="section-head"><h3>기도제목</h3><span class="hint" id="prayerHint" data-open="${open.length}" data-done="${done.length}">기도 중 ${open.length} · 응답 ${done.length}</span></div>
        ${tab === 'active' ? `<div class="prayer-add">
          <input type="date" id="pDate" value="${this.draftDate || D.today()}" aria-label="기도 날짜">
          ${UI.selectDrop({ id: 'pCat', cls: 'p-cat', value: this.draftCat || '개인', options: PRAYER_CATS, ariaLabel: '기도 분류' })}
          <input type="text" id="pTitle" placeholder="기도제목을 적어 주세요" enterkeyhint="done" autocomplete="off">
          <button type="button" class="btn dark sm" data-act="p-add">추가</button>
        </div>` : ''}
        <div class="chip-row prayer-tabs">
          <button type="button" class="chip ${tab === 'active' ? 'on' : ''}" data-act="p-tab" data-t="active">기도 중 ${open.length}</button>
          <button type="button" class="chip ${tab === 'done' ? 'on' : ''}" data-act="p-tab" data-t="done">응답 받음 ${done.length}</button>
        </div>
        ${tab === 'done' && done.length ? this.doneToolsHTML(done, doneCats, doneCat) : ''}
        ${list.length ? `<input type="search" id="pSearch" class="prayer-search" value="${esc(this.query)}" placeholder="${tab === 'done' ? '기도제목·응답 내용 찾기' : '기도제목 찾기'}" aria-label="${tab === 'done' ? '응답받은 기도제목 찾기' : '기도제목 찾기'}" autocomplete="off" enterkeyhint="search">` : ''}
        <div class="prayer-list" id="prayerList">
          ${list.length ? list.map(p => this.rowHTML(p)).join('') : `<div class="empty small">${tab === 'done' ? '응답 받은 기도제목이 아직 없습니다. 체크칸을 눌러 응답을 기록해 보세요.' : '기도제목이 없습니다. 위에 날짜와 기도제목을 적고 추가해 보세요.'}</div>`}
        </div>
        <div class="empty small p-done-noresult" id="prayerNoResult" hidden>${tab === 'done' ? '조건에 맞는 응답받은 기도제목이 없습니다.' : '조건에 맞는 기도제목이 없습니다.'}</div>
      </section>
    </div>`;
    this.bind(root);
    this.applyFilter(root);
  },

  bind(root) {
    UI.delegate(root, 'click', '[data-act]', async (e, el) => {
      const a = el.dataset.act;
      if (a === 'p-tab') { this.tab = el.dataset.t; App.refresh(); }
      else if (a === 'p-add') this.addFromInline(root);
      else if (a === 'p-dcat') {
        this.doneCat = el.dataset.c || 'all';
        root.querySelectorAll('.p-done-cats .chip').forEach(b => b.classList.toggle('on', (b.dataset.c || 'all') === this.doneCat));
        this.applyFilter(root);
      }
      else if (a === 'p-toggle' || a === 'p-answer') {
        const p = Store.s.prayers.find(x => x.id === el.closest('[data-id]').dataset.id); if (p) this.recordAnswer(p);
      }
      else if (a === 'p-edit') {
        const p = Store.s.prayers.find(x => x.id === el.closest('[data-id]').dataset.id); p && this.edit(p);
      }
    });
    const dateEl = $('#pDate', root);
    dateEl && dateEl.addEventListener('change', () => { this.draftDate = dateEl.value || null; });
    const catEl = $('#pCat', root);
    catEl && catEl.addEventListener('change', () => { this.draftCat = catEl.value || '개인'; });
    const titleEl = $('#pTitle', root);
    titleEl && titleEl.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); this.addFromInline(root); } });
    const dsearch = $('#pSearch', root);
    dsearch && dsearch.addEventListener('input', (e) => { this.query = e.target.value; this.applyFilter(root); });
  },

  // 새 기도: 위 입력 칸에서 날짜 + 내용을 적고 [추가]
  addFromInline(root) {
    const t = $('#pTitle', root); if (!t) return;
    const title = t.value.trim();
    if (!title) { t.focus(); UI.toast('기도제목을 적어 주세요'); return; }
    const created = ($('#pDate', root) || {}).value || D.today();
    const category = ($('#pCat', root) || {}).value || '개인';
    this.draftDate = null;
    this.draftCat = category;
    if (this.query) this.query = ''; // v1.2.61: 새 기도제목을 더하면 검색어를 비워 방금 더한 제목이 목록에 바로 보이게
    Store.change(s => s.prayers.push({ id: uid(), title, category, created, answered: '', answer: '' }));
    UI.toast('기도제목을 더했습니다');
    setTimeout(() => { const n = $('#pTitle'); if (n) n.focus(); }, 40);
  },

  // 응답 기록 시트: 응답 날짜 · 응답 내용(어떻게 응답했는지 감사 메모) 입력·저장, 응답 해제
  recordAnswer(p) {
    const on = !!p.answered;
    UI.modal({
      title: on ? '응답 기록' : '응답 받았어요',
      body: `<div class="ans-sheet">
        <div class="ans-prayer">${esc(p.title)}</div>
        <label class="f" for="ansDate">응답 날짜</label>
        <input type="date" id="ansDate" value="${p.answered || D.today()}">
        <label class="f" for="ansText">응답 내용 <span class="muted small">— 어떻게 응답하셨는지 감사 메모</span></label>
        <textarea id="ansText" rows="3" placeholder="응답 받은 내용을 적어 두세요">${esc(p.answer || '')}</textarea>
      </div>`,
      actions: [
        ...(on ? [{ label: '응답 해제', cls: 'danger', onClick: () => { Store.change(() => { p.answered = ''; }); UI.toast('응답 체크를 풀었습니다 (내용은 남아 있어요)'); } }] : []),
        { label: '취소' },
        {
          label: '응답 저장', cls: 'dark', onClick: (el) => {
            const date = el.querySelector('#ansDate').value || D.today();
            const txt = el.querySelector('#ansText').value.trim();
            Store.change(() => { p.answered = date; p.answer = txt; });
            UI.toast(on ? '응답 기록을 고쳤습니다' : `✓ 응답(${this.md(date)})으로 기록했습니다`);
          }
        }]
    });
  },

  edit(p, preset) {
    const isNew = !p;
    // v1.2.65: 빠른 입력 '중보기도'에서 부르면 새 기도제목의 분류를 중보로 미리 골라 둔다
    const preCat = isNew && preset && PRAYER_CATS.includes(preset.category) ? preset.category : '개인';
    p = p || { id: uid(), title: '', category: preCat, created: D.today(), answered: '', answer: '' };
    UI.modal({
      title: isNew ? '새 기도제목' : '기도제목 고치기',
      body: UI.form([
        { key: 'title', label: '기도내용', type: 'textarea', rows: 3, value: p.title },
        { key: 'created', label: '기도 날짜', type: 'date', value: p.created || D.today() },
        { key: 'category', label: '분류', type: 'select', options: PRAYER_CATS, value: p.category || '개인' },
        { key: 'answered', label: '응답 날짜 (비워 두면 기도 중)', type: 'date', value: p.answered || '' },
        { key: 'answer', label: '응답 내용 (어떻게 응답하셨는지)', type: 'textarea', rows: 2, value: p.answer || '' }
      ]),
      actions: [
        ...(isNew ? [] : [{ label: '지우기', cls: 'danger', onClick: async () => { if (await UI.confirm(`“${esc(p.title)}” 기도제목을 지울까요?`, '지우기')) Store.change(s => { s.prayers = s.prayers.filter(x => x.id !== p.id); }); } }]),
        { label: '취소' },
        {
          label: '저장', cls: 'dark', onClick: (el) => {
            const f = UI.readForm(el);
            if (!f.title) { UI.toast('기도제목을 적어 주세요'); return false; }
            Store.change(s => {
              Object.assign(p, { title: f.title, category: f.category, created: f.created || D.today(), answered: f.answered || '', answer: f.answer || '' });
              if (isNew) s.prayers.push(p);
            });
            UI.toast(isNew ? '기도제목을 더했습니다' : '기도제목을 고쳤습니다');
          }
        }]
    });
  }
};

// ── 회의록 ──
// v1.2.77: '계획' 탭 → '회의' 탭 · 회의 종류 드롭다운과 '안건' 입력칸 삭제 · '결의 사항' → '결정' (기존 저장 데이터의 kind는 그대로 보존)
// v1.2.78: '결정' → '결정사항' · 결정사항 담당자 칸 삭제(기존 d.who는 저장 데이터에 그대로 보존) · 회의 시간(m.time) 입력·목록 표시 추가
// v1.2.79: 예전 저장 데이터·백업·동기화 자료에 남아 있던 agenda(안건) 필드는 Store.load · applyRemote · replaceAll에서 완전히 삭제(kind·who는 그대로 보존)
// v1.2.82: 회의 탭 상단 세그먼트 '새 회의' · '이전 회의' — 이전 회의는 검색칸 + 날짜별 한 줄 목록(12/24(목) 제목 남음 N),
//   행을 누르면 전체 폭 편집(← 목록으로) · 새 회의는 초안(draft)에 적고 [저장]해야만 Store.s.meetings에 들어간다(빈 회의가 쌓이지 않음)
//   · 빠른 입력 '회의'는 새 회의 탭으로 바로.

// v1.2.93: 회의 카드 미리보기 — 줄바꿈·연속 공백을 한 칸으로 정리하고 n자 넘으면 말줄임
function meetingPreview(text, n) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n).trimEnd() + '…' : t;
}

const MeetingsView = {
  sel: null, q: '', draft: null,
  decDone(d) {
    if (d.done) return true;
    const t = d.taskId && Store.s.tasks.find(x => x.id === d.taskId);
    return !!(t && t.status === 'done');
  },
  linkedTask(d) { return d.taskId ? Store.s.tasks.find(x => x.id === d.taskId) : null; },

  blankDraft() { return { id: uid(), date: D.today(), time: '', title: '', attendees: '', minutes: '', decisions: [], images: [], decText: '', decDue: '' }; }, // v1.2.83: 이미지 첨부 · v1.2.89: 결정사항 임시 입력칸(decText·decDue)

  // ── v1.2.89: 새 회의 초안 자동 저장 (localStorage) ──
  // 적는 즉시 초안을 기기에 남겨 탭을 옮기거나 새로고침·앱을 꺼도 이어 쓴다. [저장]을 누르면 정식 회의록이 되고 초안은 지운다.
  draftKey() { return Store.KEY + '-meeting-draft'; },
  decDraftKey(id) { return Store.KEY + '-meeting-dec-draft:' + id; },
  readSavedDraft() {
    try {
      const d = JSON.parse(localStorage.getItem(this.draftKey()) || 'null');
      if (!d || typeof d !== 'object') return null;
      return {
        id: d.id || uid(), date: d.date || '', time: d.time || '', title: d.title || '', attendees: d.attendees || '', minutes: d.minutes || '',
        decisions: Array.isArray(d.decisions) ? d.decisions.filter(x => x && typeof x === 'object').map(x => ({ id: x.id || uid(), text: x.text || '', due: x.due || '', done: !!x.done, taskId: x.taskId || null })) : [],
        images: Array.isArray(d.images) ? d.images.slice() : [],
        decText: d.decText || '', decDue: d.decDue || ''
      };
    } catch (e) { return null; }
  },
  saveDraftStorage() {
    const d = this.draft;
    try {
      if (!d || !this.draftHasContent(d)) { localStorage.removeItem(this.draftKey()); return; }
      localStorage.setItem(this.draftKey(), JSON.stringify({
        id: d.id || '', date: d.date || '', time: d.time || '', title: d.title || '', attendees: d.attendees || '', minutes: d.minutes || '',
        decisions: (d.decisions || []).map(x => ({ id: x.id, text: x.text || '', due: x.due || '', done: !!x.done, taskId: x.taskId || null })),
        images: (d.images || []).slice(), decText: d.decText || '', decDue: d.decDue || '', savedAt: Date.now()
      }));
    } catch (e) { }
  },
  clearDraftStorage() { try { localStorage.removeItem(this.draftKey()); } catch (e) { } },
  // 저장된 회의의 결정사항 임시 입력칸(#decText·#decDue)도 기기에 남겨 새로고침 뒤 그대로 이어 쓴다
  readDecDraft(id) {
    try { const d = JSON.parse(localStorage.getItem(this.decDraftKey(id)) || 'null'); return { text: (d && d.text) || '', due: (d && d.due) || '' }; } catch (e) { return { text: '', due: '' }; }
  },
  saveDecDraft(id, text, due) {
    if (!id) return;
    try {
      if (String(text || '').trim() || due) localStorage.setItem(this.decDraftKey(id), JSON.stringify({ text: text || '', due: due || '' }));
      else localStorage.removeItem(this.decDraftKey(id));
    } catch (e) { }
  },
  clearDecDraft(id) { if (!id) return; try { localStorage.removeItem(this.decDraftKey(id)); } catch (e) { } },

  draftNow() {
    if (!this.draft) this.draft = this.readSavedDraft() || this.blankDraft();
    if (!this.draft.date) this.draft.date = D.today();
    if (!Array.isArray(this.draft.images)) this.draft.images = []; // v1.2.83: 이미지 첨부
    if (typeof this.draft.decText !== 'string') this.draft.decText = ''; // v1.2.89
    if (typeof this.draft.decDue !== 'string') this.draft.decDue = '';
    return this.draft;
  },
  // 아무것도 안 적은 빈 초안이면 날짜를 오늘로 맞춘다 (날이 바뀌었을 때 대비)
  ensureDraft() {
    if (!this.draft) this.draft = this.readSavedDraft() || this.blankDraft();
    const d = this.draft;
    if (!Array.isArray(d.images)) d.images = [];
    if (typeof d.decText !== 'string') d.decText = '';
    if (typeof d.decDue !== 'string') d.decDue = '';
    const empty = !d.title && !d.attendees && !d.minutes && !String(d.decText || '').trim() && !(d.decisions || []).length && !d.images.length;
    if (empty) d.date = D.today();
    if (!d.date) d.date = D.today();
    return d;
  },
  isDraft(m) { return !!m && m === this.draft; },
  find(id) { return (Store.s.meetings || []).find(x => x.id === id) || null; },
  draftHasContent(d) {
    return !!d && ([d.title, d.attendees, d.minutes, d.decText].some(v => String(v || '').trim()) || (d.decisions || []).some(x => String(x.text || '').trim()) || (d.images || []).length > 0);
  },

  // 최신순: 날짜 내림차순 · 같은 날은 시간 내림차순 · 그래도 같으면 나중에 만든 것부터
  sorted() {
    return (Store.s.meetings || []).map((x, i) => ({ x, i })).sort((a, b) =>
      (b.x.date || '').localeCompare(a.x.date || '') ||
      (b.x.time || '').localeCompare(a.x.time || '') ||
      (b.i - a.i)).map(o => o.x);
  },
  filtered() {
    const list = this.sorted();
    const q = String(this.q || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (!q) return list;
    return list.filter(m => [m.title, m.attendees, m.minutes, m.date ? D.short(m.date) : '', ...(m.decisions || []).map(d => d.text)].join(' ').toLowerCase().includes(q));
  },
  // v1.2.93: 이전 회의 카드 — 설교노트 카드처럼 내용이 한눈에 보이는 여러 줄 카드
  //  1줄: 날짜·시간 · 오른쪽에 사진 첨부 아이콘과 남음 N/완료 배지
  //  2줄: 회의 제목(굵게) / 3줄: 회의 내용 미리보기(150자 내외 · 3줄까지) / 4줄: 결정사항 미리보기 1줄(은은한 강조)
  rowHTML(x) {
    const decs = x.decisions || [];
    const left = decs.filter(d => !this.decDone(d)).length;
    const title = x.title || '이름 없는 회의';
    const tip = `${x.date ? D.label(x.date) : '날짜 없음'}${x.time ? ' ' + x.time : ''} · ${title}`;
    const prev = meetingPreview(x.minutes, 150);
    const decPick = decs.find(d => !this.decDone(d)) || decs[0] || null;
    const decPrev = decPick ? meetingPreview(decPick.text, 80) : '';
    return `<button type="button" class="meeting-row ${x.id === this.sel ? 'sel' : ''}" data-act="m-pick" data-id="${esc(x.id)}" title="${esc(tip)}" aria-label="${esc(tip)}">
      <span class="m-top">
        <span class="m-date">${x.date ? esc(D.short(x.date)) : '—'}</span>
        ${x.time ? `<span class="m-time">${esc(x.time)}</span>` : ''}
        <span class="spacer"></span>
        ${(x.images && x.images.length) ? `<span class="m-img-ic" aria-hidden="true" title="사진 ${x.images.length}장">${PHOTO_SVG}</span>` : ''}
        ${left ? `<span class="pill gold">남음 ${left}</span>` : (decs.length ? '<span class="pill">완료</span>' : '')}
      </span>
      <b class="m-name">${esc(title)}</b>
      ${prev ? `<span class="m-prev">${esc(prev)}</span>` : ''}
      ${decPrev ? `<span class="m-dec"><b>결정사항</b>${esc(decPrev)}</span>` : ''}
    </button>`;
  },
  listHTML() {
    const all = Store.s.meetings || [];
    const list = this.filtered();
    if (list.length) return list.map(x => this.rowHTML(x)).join('');
    return `<div class="empty small">${all.length ? '조건에 맞는 회의가 없습니다.' : '아직 회의록이 없습니다. 위의 새 회의 탭에서 새 회의를 적어 보세요.'}</div>`;
  },

  // ── 이전 회의: 검색칸 + 한 줄 목록 · 행을 누르면 편집(모바일 전체 폭 / 넓은 화면은 오른쪽 칸) ──
  renderPrev(root) {
    const m = this.sel ? this.find(this.sel) : null;
    if (this.sel && !m) this.sel = null;
    const all = Store.s.meetings || [];
    const openN = all.reduce((a, x) => a + (x.decisions || []).filter(d => !this.decDone(d)).length, 0);
    root.innerHTML = `<div class="meeting-page ${m ? 'is-open' : ''}">
      <section class="section card meeting-list-card">
        <div class="section-head"><h3>이전 회의</h3><span class="hint">모두 ${all.length}회 · 남은 결정사항 ${openN}건</span></div>
        <input type="text" id="mq" placeholder="회의·결정사항 찾기" value="${esc(this.q)}" autocomplete="off" aria-label="회의·결정사항 찾기">
        <div class="meeting-list" id="mList">${this.listHTML()}</div>
      </section>
      ${m ? this.editorHTML(m, { isNew: false }) : '<div class="section card empty-card meeting-empty"><div class="empty small">회의를 고르면 이곳에서 내용을 보고 고칠 수 있습니다.<br>새 회의를 쓰려면 위의 <b>새 회의</b> 탭을 누르세요.</div></div>'}
    </div>`;

    UI.delegate(root, 'click', '[data-act]', async (e, el) => {
      const a = el.dataset.act;
      if (a === 'm-pick') { this.sel = el.dataset.id; App.refresh(true); return; }
      if (a === 'm-back') { this.sel = null; App.refresh(true); return; }
      await this.handleEditorAct(a, el, root, m, false);
    });
    if (m) this.bindEditor(root, m, false);
    // 찾기: 화면을 다시 그리지 않고 목록만 바꿔 한글 입력이 끊기지 않게
    const mq = $('#mq', root);
    if (mq) mq.addEventListener('input', (e) => { this.q = e.target.value; const box = $('#mList', root); if (box) box.innerHTML = this.listHTML(); });
  },

  // ── 새 회의: 초안에 적고 [저장]해야 실제 회의록이 된다 (빈 회의가 실수로 쌓이지 않도록) ──
  renderNew(root) {
    const d = this.ensureDraft();
    root.innerHTML = `<div class="meeting-page meeting-new-page">${this.editorHTML(d, { isNew: true })}</div>`;
    UI.delegate(root, 'click', '[data-act]', async (e, el) => {
      await this.handleEditorAct(el.dataset.act, el, root, d, true);
    });
    this.bindEditor(root, d, true);
  },

  async handleEditorAct(a, el, root, m, isDraft) {
    const cardEl = el.closest('[data-did]');
    let dec = (cardEl && m && m.decisions) ? (m.decisions || []).find(d => d.id === cardEl.dataset.did) : null;
    if (a === 'm-save' && isDraft) { this.saveDraft(true); return; }
    if (a === 'm-del' && m) {
      if (isDraft) {
        if (!this.draftHasContent(m)) return;
        if (await UI.confirm('적고 있던 새 회의 내용을 비울까요?', '비우기')) {
          if (m.images && m.images.length) ImageStore.delMany(m.images); // v1.2.83: 초안에 붙인 이미지 정리
          ImageUI.unbind('meeting:' + m.id);
          this.draft = this.blankDraft();
          this.clearDraftStorage(); // v1.2.89: 비우기를 눌렀을 때만 저장된 초안을 지운다
          App.refresh(true);
        }
        return;
      }
      if (await UI.confirm(`“${esc(m.title || '이름 없는 회의')}”을(를) 지울까요?`, '지우기')) {
        const imgs = (m.images || []).slice();
        Store.change(st => { st.meetings = st.meetings.filter(x => x !== m); });
        if (imgs.length) ImageStore.delMany(imgs); // v1.2.83: 회의에 붙인 이미지 정리
        ImageUI.unbind('meeting:' + m.id);
        this.clearDecDraft(m.id);
        this.sel = null; App.refresh(true);
      }
      return;
    }
    if (a === 'dec-add') { this.addDecision(root, m, isDraft); return; }
    if (a === 'dec-done' && dec) {
      const flip = () => { const now = !this.decDone(dec); dec.done = now; const t = this.linkedTask(dec); if (t) t.status = now ? 'done' : 'todo'; };
      if (isDraft) { flip(); this.saveDraftStorage(); App.refresh(); } else Store.change(flip);
      return;
    }
    if (a === 'dec-del' && dec) {
      if (isDraft) { m.decisions = (m.decisions || []).filter(d => d !== dec); this.saveDraftStorage(); App.refresh(); }
      else Store.change(() => { m.decisions = (m.decisions || []).filter(d => d !== dec); });
      return;
    }
    if (a === 'dec-task' && dec) {
      const t = this.linkedTask(dec);
      if (t) { App.go('today', t.date || D.today()); return; }
      if (isDraft) {
        // 초안이면 먼저 저장한 뒤 '이전 회의'의 그 회의 편집에서 이어 간다
        const target = this.saveDraft(false, { quiet: true });
        if (!target) return;
        m = target; isDraft = false;
        dec = (target.decisions || []).find(d => d.id === dec.id) || null;
        if (!dec) return;
      }
      let nt;
      Store.change(() => {
        nt = Store.addTask({ date: dec.due || D.today(), pri: 'B', title: `[회의 결정사항] ${dec.text}` });
        dec.taskId = nt.id;
      });
      UI.toast(`${D.short(dec.due || D.today())} 할 일로 보냈습니다`);
    }
  },

  // 글자 입력은 화면을 다시 그리지 않고 바로 저장
  //  - 새 회의 초안(isDraft): 적는 즉시 localStorage 초안에 보존 — 탭 이동 · 새로고침 · 앱 종료 뒤에도 남는다 (v1.2.89)
  //  - 저장된 회의: 입력·변경 즉시 Store.save() (400ms 디바운스 · 창 닫힘·화면 숨김 때 flush)
  bindEditor(root, m, isDraft) {
    // v1.2.83: 회의 편집 이미지 첨부 — 저장된 회의는 바로 저장(Store.save), 새 회의 초안은 초안에 보존
    if (!Array.isArray(m.images)) m.images = [];
    ImageUI.bind('meeting:' + m.id, m.images, {
      del: (id) => { const i = m.images.indexOf(id); if (i >= 0) m.images.splice(i, 1); ImageStore.del(id); },
      changed: () => { if (isDraft) this.saveDraftStorage(); else Store.save(); }
    });
    const noteEl = $('#mDraftNote', root);
    const decTextEl = $('#decText', root), decDueEl = $('#decDue', root);
    const onEdit = (e) => {
      const t = e.target;
      const f = t.dataset ? t.dataset.f : '';
      if (f) {
        m[f] = t.value;
        if (isDraft) { this.saveDraftStorage(); if (noteEl) noteEl.hidden = !this.draftHasContent(m); }
        else Store.save();
        return;
      }
      const df = t.dataset ? t.dataset.df : '';
      if (df) {
        const host = t.closest('[data-did]'); if (!host) return;
        const d = (m.decisions || []).find(x => x.id === host.dataset.did);
        if (d) { d[df] = t.value; if (isDraft) this.saveDraftStorage(); else Store.save(); }
        return;
      }
      if (t.id === 'decText' || t.id === 'decDue') {
        const text = decTextEl ? decTextEl.value : '', due = decDueEl ? decDueEl.value : '';
        if (isDraft) { m.decText = text; m.decDue = due; this.saveDraftStorage(); if (noteEl) noteEl.hidden = !this.draftHasContent(m); }
        else this.saveDecDraft(m.id, text, due);
      }
    };
    root.addEventListener('input', onEdit);
    root.addEventListener('change', onEdit);
    const dt = decTextEl;
    dt && dt.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); this.addDecision(root, m, isDraft); } });
  },

  addDecision(root, m, isDraft) {
    if (!m) return;
    const t = $('#decText', root); const text = t ? t.value.trim() : '';
    if (!text) { UI.toast('결정사항 내용을 적어 주세요'); t && t.focus(); return; }
    const due = ($('#decDue', root) || {}).value || '';
    const add = () => { m.decisions = m.decisions || []; m.decisions.push({ id: uid(), text, due, done: false, taskId: null }); };
    if (isDraft) {
      add();
      m.decText = ''; m.decDue = '';
      this.saveDraftStorage(); // v1.2.89: 결정사항이 더해진 초안을 바로 보존
      App.refresh();
    } else {
      this.clearDecDraft(m.id); // 결정사항으로 옮겼으니 임시 입력칸 글은 지운다 (Store.change가 화면을 다시 그리기 전에)
      Store.change(add);
    }
    setTimeout(() => { const n = $('#decText'); n && n.focus(); }, 30);
  },

  // 새 회의 초안을 실제 회의록으로 저장 — goPrev면 '이전 회의' 목록으로, 아니면 그 회의 편집을 연 채로
  saveDraft(goPrev = true, opts = {}) {
    const d = this.draftNow();
    // v1.2.89: 결정사항 입력칸에 적어 두고 [더하기]·Enter를 누르지 않은 글도 저장할 때 함께 담는다
    if (String(d.decText || '').trim()) {
      d.decisions = d.decisions || [];
      d.decisions.push({ id: uid(), text: String(d.decText).trim(), due: d.decDue || '', done: false, taskId: null });
      d.decText = ''; d.decDue = '';
    }
    const decisions = (d.decisions || []).filter(x => String(x.text || '').trim()).map(x => ({
      id: x.id || uid(), text: String(x.text || '').trim(), due: x.due || '', done: !!x.done, taskId: x.taskId || null
    }));
    const images = Array.isArray(d.images) ? d.images.slice() : [];
    const hasContent = [d.title, d.attendees, d.minutes].some(v => String(v || '').trim()) || decisions.length > 0 || images.length > 0;
    if (!hasContent) {
      UI.toast('회의 내용을 적어 주세요');
      const t = $('.meeting-editor .m-title'); if (t) t.focus();
      return null;
    }
    const m = {
      id: d.id || uid(), date: d.date || D.today(), time: d.time || '',
      title: String(d.title || '').trim(), attendees: String(d.attendees || '').trim(), minutes: String(d.minutes || '').trim(),
      decisions, images, createdAt: Date.now()
    };
    this.draft = null;
    this.clearDraftStorage(); // v1.2.89: 정식 회의록이 됐으니 기기에 남은 초안을 지운다
    this.q = '';
    this.sel = goPrev ? null : m.id;
    App.meetingSeg = 'prev';
    Store.change(st => { if (!Array.isArray(st.meetings)) st.meetings = []; st.meetings.push(m); });
    const v = $('#view'); if (v) v.scrollTop = 0;
    if (!opts.quiet) UI.toast('새 회의를 저장했습니다');
    return m;
  },

  // v1.2.82: 빠른 입력 '회의' — 회의 탭의 '새 회의'로 바로
  // v1.2.89: 작성 중이던 초안이 있으면 덮어쓰지 않고 그대로 이어 쓴다 (비우기는 초안 편집창의 휴지통 버튼으로만)
  openNew() {
    this.ensureDraft();
    App.meetingSeg = 'new';
    this.sel = null;
    if (App.tab !== 'ministry') App.go('ministry');
    else App.refresh(true);
    setTimeout(() => this.focusTitle(), 90);
  },
  focusTitle() {
    const t = $('.meeting-editor .m-title');
    if (t) { try { t.focus({ preventScroll: true }); } catch (e) { t.focus(); } }
  },

  editorHTML(m, opts) {
    const isNew = !!(opts && opts.isNew);
    if (!Array.isArray(m.images)) m.images = [];
    const decs = m.decisions || [];
    const decTmp = isNew ? { text: m.decText || '', due: m.decDue || '' } : this.readDecDraft(m.id); // v1.2.89: 결정사항 임시 입력칸 보존
    return `<section class="section card meeting-editor ${isNew ? 'new-meeting' : ''}">
      ${isNew
        ? `<div class="section-head"><h3>새 회의</h3><span class="hint">적고 저장하면 이전 회의에 남습니다</span><span class="spacer"></span><button type="button" class="btn sm dark" data-act="m-save">저장</button></div>
          <div class="draft-note" id="mDraftNote"${this.draftHasContent(m) ? '' : ' hidden'}>자동 임시 저장 중</div>`
        : `<div class="m-editor-head"><button type="button" class="btn sm m-back" data-act="m-back">← 목록으로</button></div>`}
      <div class="m-row">
        <input type="date" data-f="date" value="${esc(m.date || D.today())}" aria-label="회의 날짜">
        <input type="time" data-f="time" value="${esc(m.time || '')}" aria-label="회의 시간">
        <span class="spacer"></span>
        <button type="button" class="icon-btn danger" data-act="m-del" title="${isNew ? '적고 있던 내용 비우기' : '회의록 지우기'}" aria-label="${isNew ? '새 회의 내용 비우기' : '회의록 지우기'}">🗑</button>
      </div>
      <input type="text" class="m-title" data-f="title" value="${esc(m.title || '')}" placeholder="회의 이름 (예: 12월 정기 당회)" autocomplete="off">
      <label class="f">참석</label>
      <textarea class="m-attendees" data-f="attendees" rows="2" placeholder="예: 담임목사, 김장로, 이장로 (5명 중 4명)">${esc(m.attendees || '')}</textarea>
      <label class="f">회의 내용</label>
      <textarea data-f="minutes" rows="4" placeholder="나눈 이야기를 적어 두세요">${esc(m.minutes || '')}</textarea>
      <label class="f">이미지</label>
      ${ImageUI.stripHtml(m.images, 'meeting:' + m.id)}

      <div class="section-head" style="margin-top:14px"><h3>결정사항</h3><span class="hint">기한을 정해 ‘할 일로’</span><span class="spacer"></span><span class="pill ${decs.some(d => !this.decDone(d)) ? 'gold' : ''}">남음 ${decs.filter(d => !this.decDone(d)).length}</span></div>
      <div class="dec-list">
        ${decs.map(d => {
          const done = this.decDone(d); const t = this.linkedTask(d);
          return `<div class="dec-card ${done ? 'done' : ''}" data-did="${d.id}">
            <div class="dec-top">
              <button type="button" class="dec-check ${done ? 'on' : ''}" data-act="dec-done" data-did="${d.id}" aria-label="끝남 표시">${done ? '✓' : ''}</button>
              <input type="text" class="dec-text" data-df="text" value="${esc(d.text || '')}" placeholder="결정사항 내용" autocomplete="off">
              <button type="button" class="icon-btn" data-act="dec-del" data-did="${d.id}" aria-label="결정사항 지우기">✕</button>
            </div>
            <div class="dec-bottom">
              <input type="date" data-df="due" value="${esc(d.due || '')}" aria-label="기한">
              <button type="button" class="btn sm ${t ? '' : 'accent'}" data-act="dec-task" data-did="${d.id}">${t ? (t.status === 'done' ? '✓ 할 일 완료' : '↗ 할 일 보기') : '할 일로'}</button>
            </div>
          </div>`;
        }).join('') || '<div class="empty small">아직 결정사항이 없습니다.</div>'}
      </div>
      <div class="dec-add">
        <input type="text" id="decText" value="${esc(decTmp.text)}" placeholder="결정사항 내용을 적고 Enter" autocomplete="off">
        <div class="dec-add-row">
          <input type="date" id="decDue" value="${esc(decTmp.due)}" aria-label="기한">
          <button type="button" class="btn sm dark" data-act="dec-add">더하기</button>
        </div>
      </div>
      ${isNew ? '<div class="m-save-row"><button type="button" class="btn dark" data-act="m-save">회의 저장</button></div>' : ''}
    </section>`;
  }
};

// ── 만다라트 (9×9 미니맵 + 선택한 3×3 확대) ──
const MandalView = {
  cur: null, block: 4, sel: null, lastTap: 0, lpFired: false,
  POS: [0, 1, 2, 3, 5, 6, 7, 8],
  COLORS: ['#c0392b', '#d68910', '#b7950b', '#2e7d4f', '#17a589', '#2471a3', '#7d3c98', '#a04000'],
  ORDER: [4, 0, 1, 2, 3, 5, 6, 7, 8],

  current() {
    const s = Store.s;
    if (!Array.isArray(s.mandals) || !s.mandals.length) return null; // v1.2.73: 기본 샘플 없음 — 빈 목록이면 빈 상태 안내를 보여 준다
    const m = s.mandals.find(x => x.id === this.cur) || s.mandals[0];
    this.cur = m.id; return m;
  },
  subIndex(block) { return this.POS.indexOf(block); },
  // v1.2.19: 가운데 블록(핵심 목표)은 주요 버튼 색(--btn-soft-accent: 라이트 #011337 · 다크 #f4e842)으로 통일
  color(block) { return block === 4 ? 'var(--btn-soft-accent)' : this.COLORS[this.POS.indexOf(block)]; },
  // 칸 하나의 자료: { kind: 'core'|'sub'|'item', obj, key, text, done }
  cell(block, c) {
    const m = this.current();
    if (block === 4) {
      if (c === 4) return { kind: 'core', obj: m, key: 'center', text: m.center || '', done: false };
      const si = this.POS.indexOf(c); const sb = m.subs[si];
      return { kind: 'sub', obj: sb, key: 'title', text: sb.title || '', done: false, si };
    }
    const si = this.POS.indexOf(block); const sb = m.subs[si];
    if (c === 4) return { kind: 'sub', obj: sb, key: 'title', text: sb.title || '', done: false, si };
    const ii = this.POS.indexOf(c); const it = sb.items[ii];
    return { kind: 'item', obj: it, key: 'text', text: it.text || '', done: !!it.done, si, ii };
  },
  kindLabel(kind) { return kind === 'core' ? '핵심 목표' : kind === 'sub' ? '세부 목표' : '실천 항목'; },

  // v1.2.73: 만다라트가 하나도 없을 때 (새 설치·모두 지운 뒤) — 깔끔한 빈 상태 안내와 만들기 버튼
  renderEmpty(root) {
    root.innerHTML = `<section class="section card mandal-card mandal-empty">
      <div class="section-head"><h3>만다라트</h3><span class="hint">0개</span></div>
      <div class="empty small">아직 만든 만다라트가 없습니다.<br>가운데 핵심 목표를 중심으로 8개 세부 목표와 실천 항목을 9×9 칸에 담아 보세요.</div>
      <div class="mandal-empty-btn"><button type="button" class="btn dark" data-act="md-new">만다라트 만들기</button></div>
    </section>`;
    UI.delegate(root, 'click', '[data-act="md-new"]', () => this.createNew());
  },
  async createNew() {
    const n = await UI.prompt('새 만다라트 이름', `${new Date().getFullYear()} `, '예: 2027 핵심 목표');
    if (!n) return;
    const x = Store.newMandal(n);
    Store.change(s => { if (!Array.isArray(s.mandals)) s.mandals = []; s.mandals.push(x); });
    this.cur = x.id; this.block = 4; this.sel = null; App.refresh();
  },

  render(root) {
    const s = Store.s;
    if (!Array.isArray(s.mandals) || !s.mandals.length) { this.renderEmpty(root); return; }
    const m = this.current();
    const block = (this.block >= 0 && this.block <= 8) ? this.block : 4;
    const sel = this.sel && this.sel.block === block ? this.sel : null;
    const total = m.subs.reduce((a, sb) => a + sb.items.filter(i => i.text).length, 0);
    const done = m.subs.reduce((a, sb) => a + sb.items.filter(i => i.text && i.done).length, 0);
    const si = this.subIndex(block);
    const color = this.color(block);
    const zoomTitle = block === 4 ? (m.center || '핵심 목표') : (m.subs[si].title || `세부 목표 ${si + 1}`);

    // 9×9 미니맵: 3×3 블록 아홉 개, 각 블록 안에 3×3 칸
    const mmap = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(b => {
      let cells = '';
      for (let c = 0; c < 9; c++) {
        const info = this.cell(b, c);
        const cls = ['mm-cell', info.text ? 'filled' : 'blank', info.kind, info.done ? 'done' : '', (sel && b === block && c === sel.cell) ? 'cur' : ''].join(' ');
        cells += `<span class="${cls}"></span>`;
      }
      return `<button type="button" class="mm-block ${b === block ? 'sel' : ''}" data-act="md-block" data-b="${b}" style="--c:${this.color(b)}" aria-label="${b === 4 ? '가운데 블록' : '세부 목표 ' + (this.POS.indexOf(b) + 1)} 확대 보기">${cells}</button>`;
    }).join('');

    // 확대한 3×3
    let zoom = '';
    for (let c = 0; c < 9; c++) {
      const info = this.cell(block, c);
      const isSel = sel && sel.cell === c;
      const cls = ['zcell', info.kind, info.done ? 'done' : '', isSel ? 'sel' : '', c === 4 ? 'center' : ''].join(' ');
      const empty = !info.text;
      zoom += `<button type="button" class="${cls}" data-act="md-cell" data-b="${block}" data-c="${c}">
        <span class="zc-kind">${info.kind === 'item' ? '' : this.kindLabel(info.kind)}</span>
        <span class="zc-text">${empty ? (info.kind === 'item' ? '＋' : this.kindLabel(info.kind)) : esc(info.text)}</span>
        ${info.kind === 'item' && info.done ? '<span class="zc-done">✓</span>' : ''}
      </button>`;
    }

    const selInfo = sel ? this.cell(block, sel.cell) : null;
    const actBar = selInfo ? `<div class="ma">
        <div class="ma-label"><span class="pill ${selInfo.done ? 'gold' : 'soft'}">${this.kindLabel(selInfo.kind)}</span> <b>${selInfo.text ? esc(selInfo.text) : '빈 칸'}</b></div>
        <div class="ma-btns">
          <button type="button" class="btn sm dark" data-act="md-edit">${PENCIL_ICON} 적기</button>
          ${selInfo.kind === 'item' ? `<button type="button" class="btn sm accent" data-act="md-done">${selInfo.done ? '↺ 완료 취소' : '✓ 완료'}</button>` : ''}
          ${selInfo.text ? '<button type="button" class="btn sm" data-act="md-today">📌 오늘 할 일로</button>' : ''}
          ${selInfo.text ? '<button type="button" class="btn sm danger" data-act="md-clear">비우기</button>' : ''}
        </div>
      </div>` : '<div class="ma-hint small muted">칸을 누르면 고르고, 같은 칸을 두 번 누르면 완료 · 길게 누르면 메뉴가 열립니다.</div>';

    root.innerHTML = `<section class="section card mandal-card">
      <div class="section-head">
        <h3>만다라트</h3><span class="hint">실천 ${done}/${total}</span><span class="spacer"></span>
        ${UI.selectDrop({ id: 'msel', value: m.id, options: s.mandals.map(x => [x.id, x.name || '이름 없음']), ariaLabel: '만다라트 고르기' })}
        <button type="button" class="btn sm" data-act="md-new" title="새 만다라트">＋</button>
        <button type="button" class="icon-btn" data-act="md-menu" aria-label="만다라트 메뉴">⋯</button>
      </div>
      <div class="routine-bar"><i style="width:${total ? done / total * 100 : 0}%"></i></div>

      <div class="mmap-wrap">
        <div class="mini-title"><b>전체 9×9 미니맵</b><span class="small muted">블록을 누르면 아래 3×3이 그 영역으로 바뀝니다</span></div>
        <div class="mmap">${mmap}</div>
      </div>

      <div class="zoom-head">
        <button type="button" class="btn sm icon" data-act="md-prevb" aria-label="이전 블록">‹</button>
        <div class="zoom-title"><span class="small muted">${block === 4 ? '가운데 블록' : '세부 목표 ' + (si + 1)} · 3×3 확대</span><b style="color:${color}">${esc(zoomTitle)}</b></div>
        <button type="button" class="btn sm icon" data-act="md-nextb" aria-label="다음 블록">›</button>
      </div>
      <div class="zoom-grid" style="--c:${color}">${zoom}</div>
      ${actBar}
    </section>`;

    this.bind(root);
  },

  bind(root) {
    const m = this.current();
    $('#msel', root).onchange = (e) => { this.cur = e.target.value; this.sel = null; App.refresh(); };

    UI.delegate(root, 'click', '[data-act]', async (e, el) => {
      const a = el.dataset.act;
      if (a === 'md-block') { this.block = +el.dataset.b; this.sel = null; this.lastTap = 0; App.refresh(); }
      else if (a === 'md-prevb') { const i = this.ORDER.indexOf(this.block); this.block = this.ORDER[(i + this.ORDER.length - 1) % this.ORDER.length]; this.sel = null; App.refresh(); }
      else if (a === 'md-nextb') { const i = this.ORDER.indexOf(this.block); this.block = this.ORDER[(i + 1) % this.ORDER.length]; this.sel = null; App.refresh(); }
      else if (a === 'md-cell') {
        if (this.lpFired) { this.lpFired = false; return; }
        const b = +el.dataset.b, c = +el.dataset.c;
        const wasSel = this.sel && this.sel.block === b && this.sel.cell === c;
        const now = Date.now();
        if (wasSel && now - (this.lastTap || 0) < 480) {
          this.lastTap = 0;
          const info = this.cell(b, c);
          if (info.kind === 'item' && info.text) { this.toggleDone(b, c); return; }
        }
        this.lastTap = now; this.sel = { block: b, cell: c }; App.refresh();
      }
      else if (a === 'md-edit') this.editSel();
      else if (a === 'md-done') { if (this.sel) this.toggleDone(this.sel.block, this.sel.cell); }
      else if (a === 'md-today') this.sendToday();
      else if (a === 'md-clear') this.clearSel();
      else if (a === 'md-new') this.createNew();
      else if (a === 'md-menu') {
        UI.sheet(esc(m.name), [
          { label: `${PENCIL_ICON} 이름 바꾸기`, onClick: async () => { const n = await UI.prompt('만다라트 이름 바꾸기', m.name); if (n) Store.change(() => { m.name = n; }); } },
          { label: '🗑 이 만다라트 지우기', cls: 'danger', onClick: async () => { if (await UI.confirm(`“${esc(m.name)}” 만다라트를 지울까요?`, '지우기')) { Store.change(s => { s.mandals = s.mandals.filter(x => x.id !== m.id); }); this.cur = null; this.sel = null; App.refresh(); } } }
        ]);
      }
    });

    // 길게 누르기 → 동작 시트
    let lpTimer = null;
    const clearLp = () => { clearTimeout(lpTimer); lpTimer = null; };
    root.addEventListener('pointerdown', (e) => {
      const el = e.target.closest('.zcell'); if (!el) return;
      const b = +el.dataset.b, c = +el.dataset.c;
      clearLp();
      lpTimer = setTimeout(() => {
        lpTimer = null; this.lpFired = true; this.sel = { block: b, cell: c }; App.refresh();
        setTimeout(() => this.actionSheet(), 50);
      }, 550);
    });
    root.addEventListener('pointerup', clearLp);
    root.addEventListener('pointercancel', clearLp);
    root.addEventListener('pointerleave', clearLp);
    root.addEventListener('pointermove', (e) => { if (lpTimer && (e.movementX || e.movementY)) clearLp(); });
  },

  toggleDone(block, c) {
    const info = this.cell(block, c); if (info.kind !== 'item' || !info.text) return;
    Store.change(() => { info.obj.done = !info.obj.done; });
  },
  editSel() {
    if (!this.sel) return;
    const info = this.cell(this.sel.block, this.sel.cell);
    const titles = { core: '핵심 목표 적기', sub: '세부 목표 적기', item: '실천 항목 적기' };
    UI.prompt(titles[info.kind], info.text, info.kind === 'item' ? '예: 아침 산책 30분' : '예: 건강', { multiline: true }).then(v => {
      if (v === null) return;
      Store.change(() => { info.obj[info.key] = v.trim(); if (info.kind === 'item' && !v.trim()) info.obj.done = false; });
      if (info.kind === 'item' && v.trim()) UI.toast('적었습니다');
    });
  },
  sendToday() {
    if (!this.sel) return;
    const info = this.cell(this.sel.block, this.sel.cell); if (!info.text) return;
    Store.change(() => { Store.addTask({ date: D.today(), pri: 'B', title: info.text }); });
    UI.toast(`오늘 할 일에 넣었습니다: ${info.text.length > 16 ? info.text.slice(0, 16) + '…' : info.text}`);
  },
  clearSel() {
    if (!this.sel) return;
    const info = this.cell(this.sel.block, this.sel.cell); if (!info.text) return;
    UI.confirm(`“${esc(info.text)}” 칸을 비울까요?`, '비우기').then(ok => {
      if (!ok) return;
      Store.change(() => { info.obj[info.key] = ''; if (info.kind === 'item') info.obj.done = false; });
    });
  },
  actionSheet() {
    if (!this.sel) return;
    const info = this.cell(this.sel.block, this.sel.cell);
    UI.sheet(info.text ? esc(info.text) : this.kindLabel(info.kind) + ' (빈 칸)', [
      { label: `${PENCIL_ICON} 적기`, onClick: () => this.editSel() },
      info.kind === 'item' && info.text ? { label: info.done ? '↺ 완료 취소' : '✓ 완료 표시', onClick: () => this.toggleDone(this.sel.block, this.sel.cell) } : null,
      info.text ? { label: '📌 오늘 할 일로 보내기', onClick: () => this.sendToday() } : null,
      info.text ? { label: '🗑 비우기', cls: 'danger', onClick: () => this.clearSel() } : null
    ]);
  }
};

// ── 꿈 기록 ──
// v1.2.29: 달력 상세·주간에서 쓰는 꿈 기록 항목 버튼 (누르면 꿈 읽기/수정 창이 열린다)
function dreamPreview(text, n) { const t = String(text || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n).trimEnd() + '…' : t; }
function dreamItemHTML(d) {
  const title = d.title || '';
  const prev = dreamPreview(d.content, 90);
  const note = dreamPreview(d.note, 60);
  return `<button type="button" class="sermon-item dream-item-cal" data-act="dream-open" data-id="${esc(d.id)}">
    <span class="si-top"><span class="si-badge dream-badge">꿈</span>${title ? `<b class="si-preacher">${esc(title)}</b>` : ''}</span>
    ${prev ? `<span class="si-prev">${esc(prev)}</span>` : ''}
    ${note ? `<span class="si-apply dream-note"><b>메모·묵상</b>${esc(note)}</span>` : (!prev && !title ? '<span class="si-prev muted">꿈 내용을 적어 두세요…</span>' : '')}
  </button>`;
}

const DreamView = {
  draft: null,
  blankDraft() { return { date: D.today(), title: '', content: '', note: '', images: [] }; }, // v1.2.83: 이미지 첨부
  draftNow() {
    if (!this.draft) this.draft = this.blankDraft();
    if (!this.draft.date) this.draft.date = D.today();
    if (!Array.isArray(this.draft.images)) this.draft.images = []; // v1.2.83: 이미지 첨부
    return this.draft;
  },
  // 아직 아무것도 안 적은 빈 초안이면 날짜를 오늘로 맞춘다 (날이 바뀌었을 때 대비)
  prepareToday() {
    if (!this.draft) { this.draft = this.blankDraft(); return; }
    if (!this.draft.title && !this.draft.content && !this.draft.note && !(this.draft.images || []).length) this.draft.date = D.today();
    if (!this.draft.date) this.draft.date = D.today();
  },
  sorted() {
    return [...(Store.s.dreams || [])].sort((a, b) =>
      (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0));
  },

  // v1.2.29: 꿈 읽기/수정 창 — 달력 월간 상세·주간 행에서 꿈 기록을 누르면 열린다 (전체 내용·메모를 읽고 수정·삭제)
  openView(id) {
    const x = (Store.s.dreams || []).find(d => d && d.id === id);
    if (!x) { UI.toast('꿈 기록을 찾지 못했습니다'); return; }
    UI.modal({
      title: x.title || '꿈 기록',
      body: `<div class="sermon-view dream-view">
        <div class="sv-meta">${x.date ? `<span class="sc-date">${esc(D.label(x.date))}</span>` : ''}</div>
        <div class="sv-label">꿈 내용</div>
        <div class="sv-content">${x.content ? esc(x.content) : '<span class="muted">기록된 꿈 내용이 없습니다.</span>'}</div>
        ${x.note ? `<div class="sv-apply-label">메모 · 묵상</div><div class="sv-apply">${esc(x.note)}</div>` : ''}
        ${(x.images && x.images.length) ? `<div class="sv-label">사진</div><div class="di-imgs">${ImageUI.galleryHtml(x.images, 'dream:' + x.id)}</div>` : ''}
      </div>`,
      actions: [
        { label: '삭제', cls: 'danger', onClick: async () => {
            const ok = await UI.confirm(`이 꿈 기록을 지울까요?<br><b>${esc(x.title || D.short(x.date) + ' 꿈')}</b>`, '삭제');
            if (!ok) return false;
            const imgs = (x.images || []).slice();
            Store.change(s => { s.dreams = (s.dreams || []).filter(d => d.id !== x.id); });
            if (imgs.length) ImageStore.delMany(imgs); // v1.2.83: 꿈에 붙은 이미지 정리
            UI.toast('꿈 기록을 지웠습니다');
        } },
        { label: '닫기' },
        { label: '수정', cls: 'dark', onClick: () => { setTimeout(() => this.edit(x), 0); } }
      ]
    });
  },

  // v1.2.81: 꿈 탭 상단 세그먼트 — '꿈 기록' · '만다라트' (기본 꿈 기록, 만다라트는 회의 탭에서 옮겨 옴)
  render(root) {
    const seg = App.dreamSeg === 'mandal' ? 'mandal' : 'record';
    root.innerHTML = `<div class="page dream-tab-page">
      <div class="seg small min-seg" role="tablist" aria-label="꿈 기록·만다라트">
        <button type="button" class="seg-btn ${seg === 'record' ? 'on' : ''}" data-act="dream-seg" data-s="record">꿈 기록</button>
        <button type="button" class="seg-btn ${seg === 'mandal' ? 'on' : ''}" data-act="dream-seg" data-s="mandal">만다라트</button>
      </div>
      <div id="dreamSegBody"></div>
    </div>`;
    UI.delegate(root, 'click', '[data-act="dream-seg"]', (e, el) => { App.dreamSeg = el.dataset.s === 'mandal' ? 'mandal' : 'record'; App.refresh(); });
    const body = $('#dreamSegBody', root);
    if (seg === 'mandal') MandalView.render(body);
    else this.renderRecord(body);
  },

  renderRecord(root) {
    const dr = this.draftNow();
    const list = this.sorted();
    const today = D.today();
    // v1.2.83: 꿈 기록 초안 이미지 첨부 — 지우면 IndexedDB에서도 정리
    ImageUI.bind('dream-draft', dr.images, {
      del: (id) => { const i = dr.images.indexOf(id); if (i >= 0) dr.images.splice(i, 1); ImageStore.del(id); }
    });

    root.innerHTML = `<div class="dream-page">
      <section class="section card dream-entry">
        <div class="section-head"><h3>꿈 기록</h3><span class="hint">오늘 꾼 꿈을 적어 두세요</span></div>
        <div class="dream-date-row">
          <label class="f" for="dreamDate">날짜</label>
          <input type="date" id="dreamDate" value="${esc(dr.date || today)}" aria-label="꿈 날짜">
          <button type="button" class="btn sm" data-act="dr-today">오늘</button>
        </div>
        <label class="f" for="dreamTitle">제목 · 키워드 <span class="muted">(선택)</span></label>
        <input type="text" id="dreamTitle" value="${esc(dr.title || '')}" placeholder="예: 하늘의 문, 강가에서" autocomplete="off">
        <label class="f" for="dreamContent">꿈 내용</label>
        <textarea id="dreamContent" rows="4" placeholder="꿈에서 본 것, 들은 것, 느낀 것을 적어 보세요…">${esc(dr.content || '')}</textarea>
        <label class="f" for="dreamNote">메모 · 묵상 <span class="muted">(선택)</span></label>
        <input type="text" id="dreamNote" value="${esc(dr.note || '')}" placeholder="나중에 덧붙일 메모 (선택)" autocomplete="off">
        <label class="f">이미지</label>
        ${ImageUI.stripHtml(dr.images, 'dream-draft')}
        <div class="dream-actions">
          <span class="small muted">Ctrl/⌘+Enter 로도 저장</span><span class="spacer"></span>
          <button type="button" class="btn dark sm" data-act="dr-save">꿈 기록 저장</button>
        </div>
      </section>

      <section class="section card">
        <div class="section-head"><h3>모은 꿈</h3><span class="hint">${list.length}개 · 최신순</span></div>
        <div class="dream-list">
          ${list.map(x => `<div class="dream-item" data-id="${x.id}">
            <div class="di-head">
              <span class="di-date">${D.short(x.date)}</span>
              ${x.title ? `<b class="di-title">${esc(x.title)}</b>` : ''}
              <span class="spacer"></span>
              <button type="button" class="icon-btn" data-act="dr-edit" aria-label="꿈 기록 고치기">${PENCIL_ICON}</button>
              <button type="button" class="icon-btn danger" data-act="dr-del" aria-label="꿈 기록 지우기">🗑</button>
            </div>
            <div class="di-content">${esc(x.content || '')}</div>
            ${(x.images && x.images.length) ? `<div class="di-imgs">${ImageUI.galleryHtml(x.images, 'dream:' + x.id)}</div>` : ''}
            ${x.note ? `<div class="di-note">📝 ${esc(x.note)}</div>` : ''}
          </div>`).join('') || '<div class="empty small">아직 적어 둔 꿈이 없습니다. 위에서 오늘 꿈을 적어 보세요.</div>'}
        </div>
      </section>
    </div>`;

    // 입력은 화면을 다시 그리지 않고 초안에만 담아 둔다
    const bind = (id, key) => { const el = $('#' + id, root); if (el) el.addEventListener('input', () => { this.draftNow()[key] = el.value; }); };
    bind('dreamDate', 'date'); bind('dreamTitle', 'title'); bind('dreamContent', 'content'); bind('dreamNote', 'note');
    const ta = $('#dreamContent', root);
    ta && ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.save(root); } });

    UI.delegate(root, 'click', '[data-act]', async (e, el) => {
      const a = el.dataset.act;
      if (a === 'dr-today') {
        const d = $('#dreamDate', root); if (d) d.value = D.today();
        this.draftNow().date = D.today();
      }
      else if (a === 'dr-save') this.save(root);
      else if (a === 'dr-edit') { const x = (Store.s.dreams || []).find(d => d.id === el.closest('[data-id]').dataset.id); x && this.edit(x); }
      else if (a === 'dr-del') {
        const x = (Store.s.dreams || []).find(d => d.id === el.closest('[data-id]').dataset.id); if (!x) return;
        if (await UI.confirm(`“${esc(x.title || D.short(x.date) + ' 꿈')}” 기록을 지울까요?`, '지우기')) {
          const imgs = (x.images || []).slice();
          Store.change(s => { s.dreams = s.dreams.filter(d => d.id !== x.id); });
          if (imgs.length) ImageStore.delMany(imgs); // v1.2.83: 꿈에 붙은 이미지 정리
        }
      }
    });
  },

  save(root) {
    const dr = this.draftNow();
    const dateEl = $('#dreamDate', root), titleEl = $('#dreamTitle', root), contentEl = $('#dreamContent', root), noteEl = $('#dreamNote', root);
    const date = (dateEl && dateEl.value) || dr.date || D.today();
    const title = ((titleEl ? titleEl.value : dr.title) || '').trim();
    const content = ((contentEl ? contentEl.value : dr.content) || '').trim();
    const note = ((noteEl ? noteEl.value : dr.note) || '').trim();
    const images = Array.isArray(dr.images) ? dr.images.slice() : [];
    if (!content && !title && !images.length) { UI.toast('꿈 내용을 적어 주세요'); contentEl && contentEl.focus(); return; }
    this.draft = this.blankDraft();
    Store.change(s => {
      if (!Array.isArray(s.dreams)) s.dreams = [];
      s.dreams.push({ id: uid(), date, title, content, note, images, createdAt: Date.now() });
    });
    UI.toast('꿈 기록을 저장했습니다');
    setTimeout(() => { const n = $('#dreamContent'); if (n) n.focus(); }, 60);
  },

  // v1.2.83: 꿈 기록 고치기 창에 이미지 첨부 — 저장할 때 반영 · 취소하면 새 이미지 정리 (v1.2.86: 할 일 첨부는 없앰)
  edit(x) {
    const imgKey = 'dream-edit:' + x.id;
    const ids = Array.isArray(x.images) ? x.images.slice() : [];
    const removed = [], added = [];
    let saved = false;
    ImageUI.bind(imgKey, ids, {
      added: (id) => added.push(id),
      del: (id) => {
        const i = ids.indexOf(id); if (i >= 0) ids.splice(i, 1);
        if (added.includes(id)) { added.splice(added.indexOf(id), 1); ImageStore.del(id); }
        else if (Array.isArray(x.images) && x.images.includes(id)) { if (!removed.includes(id)) removed.push(id); }
        else ImageStore.del(id);
      }
    });
    UI.modal({
      title: '꿈 기록 고치기',
      body: UI.form([
        { key: 'date', label: '날짜', type: 'date', value: x.date || D.today() },
        { key: 'title', label: '제목 · 키워드 (선택)', value: x.title || '', ph: '예: 하늘의 문' },
        { key: 'content', label: '꿈 내용', type: 'textarea', rows: 5, value: x.content || '' },
        { key: 'note', label: '메모 · 묵상 (선택)', value: x.note || '', ph: '나중에 덧붙일 메모 (선택)' }
      ]) + `<label class="f">이미지</label>${ImageUI.stripHtml(ids, imgKey)}`,
      onClose: () => {
        if (!saved && added.length) ImageStore.delMany(added);
        ImageUI.unbind(imgKey);
      },
      actions: [
        { label: '지우기', cls: 'danger', onClick: async () => {
            if (await UI.confirm('이 꿈 기록을 지울까요?', '지우기')) {
              const imgs = [...(x.images || []), ...added].slice();
              Store.change(s => { s.dreams = s.dreams.filter(d => d.id !== x.id); });
              if (imgs.length) ImageStore.delMany(imgs);
              saved = true;
            }
        } },
        { label: '취소' },
        { label: '저장', cls: 'dark', onClick: (el) => {
          const f = UI.readForm(el);
          if (!f.content && !f.title && !ids.length) { UI.toast('꿈 내용을 적어 주세요'); return false; }
          Store.change(() => { x.date = f.date || x.date || D.today(); x.title = f.title; x.content = f.content; x.note = f.note; x.images = ids; });
          saved = true;
          if (removed.length) ImageStore.delMany(removed);
        } }
      ]
    });
  }
};

// ── 회의 탭 — v1.2.82: 상단 세그먼트 '새 회의' · '이전 회의' (기본 이전 회의 · 새 회의는 초안 작성 후 저장) ──
const MinistryView = {
  render(root) {
    const seg = App.meetingSeg === 'new' ? 'new' : 'prev';
    root.innerHTML = `<div class="page meeting-tab-page ${seg === 'new' ? 'is-new' : 'is-prev'}">
      <div class="seg small min-seg" role="tablist" aria-label="새 회의·이전 회의">
        <button type="button" class="seg-btn ${seg === 'new' ? 'on' : ''}" data-act="meet-seg" data-s="new" role="tab" aria-selected="${seg === 'new'}">새 회의</button>
        <button type="button" class="seg-btn ${seg === 'prev' ? 'on' : ''}" data-act="meet-seg" data-s="prev" role="tab" aria-selected="${seg === 'prev'}">이전 회의</button>
      </div>
      <div id="meetSegBody"></div>
    </div>`;
    UI.delegate(root, 'click', '[data-act="meet-seg"]', (e, el) => this.setSeg(el.dataset.s));
    const body = $('#meetSegBody', root);
    if (seg === 'new') MeetingsView.renderNew(body);
    else MeetingsView.renderPrev(body);
  },
  setSeg(s) {
    const seg = s === 'new' ? 'new' : 'prev';
    App.meetingSeg = seg;
    if (seg === 'new') MeetingsView.ensureDraft();
    else MeetingsView.sel = null;
    App.refresh(true);
    if (seg === 'new') setTimeout(() => MeetingsView.focusTitle(), 70);
  }
};
