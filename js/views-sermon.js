// 레마 노트 (모바일) - 설교노트 탭 (v1.2.29)
// 설교 1편: { id, date, passage, preacher, title, content, application, updatedAt }
// 일자(date)로 달력(월간 점·상세·주간 행)과 오늘 화면 카드가 이어진다 — Store.sermonsOn(date)
'use strict';

function sermonText(sv, key) { return (sv && typeof sv[key] === 'string') ? sv[key] : ''; }
function sermonPreview(text, n) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n).trimEnd() + '…' : t;
}
function sermonDateLabel(k) {
  if (!k) return '';
  const d = D.parse(k);
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} (${DOW[d.getDay()]})`;
}

// v1.2.34: 설교노트 표시 순서 통일 — 1줄 '본문', 2줄 '제목 (설교자 이름)'
function sermonPassageText(sv) { return sermonText(sv, 'passage').trim(); }
// 제목 줄 안쪽 HTML — 제목 + (설교자 이름). 설교자가 없으면 제목만, 제목이 없으면 (설교자 이름)만.
function sermonHeadingInner(sv, preacherCls) {
  const title = sermonText(sv, 'title').trim();
  const preacher = sermonText(sv, 'preacher').trim();
  if (!title && !preacher) return '';
  return (title ? esc(title) : '') + (preacher ? `${title ? ' ' : ''}<span class="${preacherCls}">(${esc(preacher)})</span>` : '');
}
// 한 줄 텍스트용 (달력 주간 행 등)
function sermonHeadingText(sv) {
  const title = sermonText(sv, 'title').trim();
  const preacher = sermonText(sv, 'preacher').trim();
  if (title && preacher) return `${title} (${preacher})`;
  if (title) return title;
  if (preacher) return `(${preacher})`;
  return '';
}
function sermonHeadingHTML(sv, titleCls, preacherCls) {
  const inner = sermonHeadingInner(sv, preacherCls);
  return inner ? `<span class="${titleCls}">${inner}</span>` : '';
}

// 달력 상세·주간·오늘 화면에서 쓰는 설교 항목 버튼 (누르면 설교 읽기/수정 창)
// v1.2.34: [설교] + 본문(1줄) → 제목 (설교자 이름)(2줄) 순서
function sermonItemHTML(sv) {
  const passage = sermonPassageText(sv);
  const heading = sermonHeadingHTML(sv, 'si-title', 'si-preacher');
  const prev = sermonPreview(sv.content, 90);
  const apply = sermonPreview(sv.application, 70);
  return `<button type="button" class="sermon-item" data-act="sermon-open" data-id="${esc(sv.id)}">
    <span class="si-top"><span class="si-badge">설교</span>${passage ? `<span class="si-passage">${esc(passage)}</span>` : ''}</span>
    ${heading}
    ${prev ? `<span class="si-prev">${esc(prev)}</span>` : ''}
    ${apply ? `<span class="si-apply"><b>적용·깨달은 점</b>${esc(apply)}</span>` : (!prev && !heading ? '<span class="si-prev muted">설교 내용을 적어 두세요…</span>' : '')}
  </button>`;
}

const Sermon = {
  byId(id) { return (Store.s.sermons || []).find(sv => sv && sv.id === id) || null; },

  // 설교 읽기/수정 창 — 전체 설교 내용과 적용·깨달은 점을 읽고, 수정(고치기)·삭제로 이어진다
  openView(id) {
    const s = this.byId(id);
    if (!s) { UI.toast('설교노트를 찾지 못했습니다'); return; }
    const title = sermonText(s, 'title').trim(), passage = sermonPassageText(s);
    const headInner = sermonHeadingInner(s, 'sv-preacher');
    const content = sermonText(s, 'content'), application = sermonText(s, 'application');
    UI.modal({
      title: '설교노트', // v1.2.34: 본문 줄 → 제목 (설교자 이름) 줄 순서 통일
      body: `<div class="sermon-view">
        ${(s.date || passage) ? `<div class="sv-meta">
          ${s.date ? `<span class="sc-date">${esc(sermonDateLabel(s.date))}</span>` : ''}
          ${passage ? `<span class="sv-passage">${esc(passage)}</span>` : ''}
        </div>` : ''}
        ${headInner ? `<div class="sv-title">${headInner}</div>` : ''}
        <div class="sv-label">설교 내용</div>
        <div class="sv-content">${content ? esc(content) : '<span class="muted">기록된 설교 내용이 없습니다.</span>'}</div>
        <div class="sv-apply-label">적용 · 깨달은 점</div>
        <div class="sv-apply">${application ? esc(application) : '<span class="muted">적용·깨달은 점을 적어 두지 않았습니다.</span>'}</div>
      </div>`,
      actions: [
        { label: '삭제', cls: 'danger', onClick: async () => {
            const ok = await UI.confirm(`이 설교노트를 지울까요?<br><b>${esc(title || passage || sermonDateLabel(s.date) || '설교노트')}</b>`, '삭제');
            if (!ok) return false;
            Store.change(st => { st.sermons = (st.sermons || []).filter(x => x.id !== s.id); });
            UI.toast('설교노트를 지웠습니다');
        } },
        { label: '닫기' },
        { label: '수정', cls: 'dark', onClick: () => { setTimeout(() => this.openEditor(s), 0); } }
      ]
    });
  },

  // ── v1.2.89: 설교 자동 저장 ──
  // 새 설교는 입력하는 즉시 초안(localStorage)으로 남는다 — 닫기 · × · 다른 탭 · 바깥 터치 · 새로고침 뒤에도 이어 쓴다.
  // 기존 설교는 입력하는 즉시 그 설교에 반영하고 저장한다 — 저장 버튼을 누르지 않아도 남는다.
  draftKey() { return Store.KEY + '-sermon-draft'; },
  readDraft() {
    try {
      const d = JSON.parse(localStorage.getItem(this.draftKey()) || 'null');
      if (!d || typeof d !== 'object') return null;
      return { date: d.date || '', preacher: d.preacher || '', passage: d.passage || '', title: d.title || '', content: d.content || '', application: d.application || '' };
    } catch (e) { return null; }
  },
  draftHasContent(d) { return !!d && [d.preacher, d.passage, d.title, d.content, d.application].some(v => String(v || '').trim()); },
  writeDraft(d) {
    try {
      if (!this.draftHasContent(d)) { localStorage.removeItem(this.draftKey()); return; }
      localStorage.setItem(this.draftKey(), JSON.stringify({
        date: d.date || '', preacher: d.preacher || '', passage: d.passage || '', title: d.title || '', content: d.content || '', application: d.application || '', savedAt: Date.now()
      }));
    } catch (e) { }
  },
  clearDraft() { try { localStorage.removeItem(this.draftKey()); } catch (e) { } },

  // 설교 입력/수정 폼 — 일자·본문·설교자·제목(선택)·설교 내용(길게)·적용/깨달은 점(별도 박스)
  openEditor(s, defDate) {
    const isNew = !s;
    const draft = isNew ? this.readDraft() : null;
    const hasDraft = isNew && this.draftHasContent(draft);
    const baseDate = defDate || App.date || D.today();
    const cur = s || {
      date: (hasDraft && draft.date) || baseDate,
      passage: hasDraft ? draft.passage : '', preacher: hasDraft ? draft.preacher : '',
      title: hasDraft ? draft.title : '', content: hasDraft ? draft.content : '', application: hasDraft ? draft.application : ''
    };
    let flushFn = null, visFn = null;
    UI.modal({
      title: isNew ? '새 설교노트' : '설교노트 고치기',
      backdropClose: false, // v1.2.89: 적다가 바깥(딤)을 실수로 터치해도 창이 닫히지 않는다
      body: `${isNew ? `<div class="draft-bar" id="sfDraftBar"${hasDraft ? '' : ' hidden'}><span class="draft-note">임시 저장됨 · 이어 쓰는 중</span><span class="spacer"></span><button type="button" class="draft-reset" id="sfDraftReset">초기화</button></div>` : ''}<div class="sermon-form">
        <div class="sf-grid2">
          <div><label class="f" for="sfDate">일자</label><input type="date" id="sfDate" name="date" value="${esc(cur.date || D.today())}"></div>
          <div><label class="f" for="sfPreacher">설교자</label><input type="text" id="sfPreacher" name="preacher" value="${esc(sermonText(cur, 'preacher'))}" placeholder="예: 담임목사" autocomplete="off"></div>
        </div>
        <label class="f" for="sfPassage">본문</label>
        <input type="text" id="sfPassage" name="passage" value="${esc(sermonText(cur, 'passage'))}" placeholder="예: 로마서 8:28" autocomplete="off">
        <label class="f" for="sfTitle">제목 <span class="muted">(선택)</span></label>
        <input type="text" id="sfTitle" name="title" value="${esc(sermonText(cur, 'title'))}" placeholder="설교 제목" autocomplete="off">
        <label class="f" for="sfContent">설교 내용</label>
        <textarea id="sfContent" name="content" rows="8" placeholder="설교 내용을 길게 적어 두세요…">${esc(sermonText(cur, 'content'))}</textarea>
        <div class="sf-apply-box">
          <label class="f sf-apply-label" for="sfApplication">적용 · 깨달은 점</label>
          <textarea id="sfApplication" name="application" rows="4" placeholder="나에게 적용할 점, 깨달은 점을 적어 두세요…">${esc(sermonText(cur, 'application'))}</textarea>
        </div>
      </div>`,
      actions: [
        ...(isNew ? [] : [{ label: '지우기', cls: 'danger', onClick: async () => {
            const ok = await UI.confirm(`이 설교노트를 지울까요?<br><b>${esc(sermonText(s, 'title') || sermonText(s, 'passage') || sermonDateLabel(s.date) || '설교노트')}</b>`, '삭제');
            if (!ok) return false;
            Store.change(st => { st.sermons = (st.sermons || []).filter(x => x.id !== s.id); });
            UI.toast('설교노트를 지웠습니다');
        } }]),
        { label: '닫기' }, // v1.2.89: '취소' → '닫기' — 닫아도 적은 내용은 자동 저장돼 있다
        { label: '저장', cls: 'dark', onClick: (el) => {
            const f = UI.readForm(el);
            const content = (f.content || '').trim();
            if (!f.date) { UI.toast('날짜를 정해 주세요'); return false; }
            if (!content && !f.passage && !f.application && !f.title) { UI.toast('설교 내용을 적어 주세요'); return false; }
            Store.change(st => {
              if (!Array.isArray(st.sermons)) st.sermons = [];
              const rec = { date: f.date, passage: f.passage || '', preacher: f.preacher || '', title: f.title || '', content, application: f.application || '', updatedAt: Date.now() };
              if (isNew) st.sermons.push({ id: uid(), ...rec });
              else { const t = st.sermons.find(x => x && x.id === s.id); if (t) Object.assign(t, rec); }
            });
            if (isNew) this.clearDraft(); // 정식 등록했으니 새 설교 초안은 지운다
            UI.toast(isNew ? '설교노트를 저장했습니다' : '설교노트를 고쳤습니다');
        } }
      ],
      onOpen: (el, close) => {
        // 긴 설교도 한눈에 보이도록 입력하는 만큼 textarea 높이를 늘려 준다 (최소 높이는 CSS)
        el.querySelectorAll('textarea').forEach(ta => {
          const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.max(ta.scrollHeight, 80) + 'px'; };
          ta.addEventListener('input', grow);
          grow();
        });
        const form = el.querySelector('.sermon-form');
        const bar = el.querySelector('#sfDraftBar');
        const grab = () => {
          const v = (id) => { const i = el.querySelector('#' + id); return i ? i.value : ''; };
          return { date: v('sfDate'), preacher: v('sfPreacher'), passage: v('sfPassage'), title: v('sfTitle'), content: v('sfContent'), application: v('sfApplication') };
        };
        const onEdit = () => {
          const val = grab();
          if (isNew) {
            this.writeDraft(val);
            if (bar) bar.hidden = !this.draftHasContent(val);
          } else {
            s.date = val.date || s.date || D.today();
            s.preacher = val.preacher; s.passage = val.passage; s.title = val.title;
            s.content = val.content; s.application = val.application;
            s.updatedAt = Date.now();
            Store.save(); // v1.2.89: 400ms 디바운스 저장 — 닫기·화면 숨김 때 바로 flush
          }
        };
        if (form) { form.addEventListener('input', onEdit); form.addEventListener('change', onEdit); }
        const reset = el.querySelector('#sfDraftReset');
        if (reset) reset.addEventListener('click', async () => {
          const ok = await UI.confirm('임시 저장한 새 설교노트 내용을 지울까요?', '초기화');
          if (!ok) return;
          this.clearDraft();
          const set = (id, v) => { const i = el.querySelector('#' + id); if (i) i.value = v; };
          set('sfDate', baseDate); set('sfPreacher', ''); set('sfPassage', ''); set('sfTitle', ''); set('sfContent', ''); set('sfApplication', '');
          el.querySelectorAll('textarea').forEach(ta => { ta.style.height = 'auto'; ta.style.height = Math.max(ta.scrollHeight, 80) + 'px'; });
          if (bar) bar.hidden = true;
        });
        // 화면을 떠나거나 앱이 닫히기 직전에 대기 중인 저장을 바로 기록한다
        flushFn = () => { if (!isNew) Store.flush(); };
        visFn = () => { if (document.visibilityState === 'hidden') flushFn(); };
        window.addEventListener('pagehide', flushFn);
        document.addEventListener('visibilitychange', visFn);
      },
      onClose: () => {
        if (flushFn) window.removeEventListener('pagehide', flushFn);
        if (visFn) document.removeEventListener('visibilitychange', visFn);
        if (!isNew) { Store.flush(); if (typeof App !== 'undefined' && App.refresh) App.refresh(); }
      }
    });
  }

};

const SermonView = {
  q: '',
  // v1.2.61: 검색 범위 — 제목+내용(기본) · 제목만 · 내용만 · v1.2.63: 설교자만
  scope: 'all',
  scopeDefs: [['all', '제목+내용'], ['title', '제목'], ['content', '내용'], ['preacher', '설교자']],

  scopeName() { return (this.scopeDefs.find(([k]) => k === this.scope) || this.scopeDefs[0])[1]; },
  placeholder() {
    if (this.scope === 'title') return '설교 제목 검색';
    if (this.scope === 'content') return '설교 내용 검색';
    if (this.scope === 'preacher') return '설교자 검색';
    return '제목 · 본문 · 설교자 · 내용 검색';
  },
  // 범위별 검색 대상 — 제목: title / 내용: content(설교 내용) + application(적용·깨달은 점) / 설교자: preacher / 제목+내용: title + passage + preacher + 내용 전체
  haystack(sv) {
    const title = sermonText(sv, 'title');
    const body = [sermonText(sv, 'content'), sermonText(sv, 'application')].filter(x => x.trim()).join(' ');
    if (this.scope === 'title') return title;
    if (this.scope === 'content') return body;
    if (this.scope === 'preacher') return sermonText(sv, 'preacher');
    return [title, sermonText(sv, 'passage'), sermonText(sv, 'preacher'), body].join(' ');
  },

  filtered() {
    const norm = (s) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
    const tokens = norm(this.q).split(' ').filter(Boolean);
    let list = (Store.s.sermons || []).slice();
    if (tokens.length) list = list.filter(sv => { const hay = norm(this.haystack(sv)); return tokens.every(t => hay.includes(t)); });
    return list.sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.updatedAt || 0) - (a.updatedAt || 0));
  },

  cardHTML(sv) {
    // v1.2.34: 일자 + 본문(1줄) → 제목 (설교자 이름)(2줄) 순서
    const date = sermonDateLabel(sv.date);
    const passage = sermonPassageText(sv);
    const heading = sermonHeadingHTML(sv, 'sc-title', 'sc-preacher');
    const prev = sermonPreview(sv.content, 150);
    const apply = sermonPreview(sv.application, 90);
    return `<button type="button" class="sermon-card" data-act="sermon-open" data-id="${esc(sv.id)}">
      ${(date || passage) ? `<span class="sc-top">
        ${date ? `<span class="sc-date">${esc(date)}</span>` : ''}
        ${passage ? `<span class="sc-passage">${esc(passage)}</span>` : ''}
      </span>` : ''}
      ${heading}
      ${prev ? `<span class="sc-content">${esc(prev)}</span>` : ''}
      ${apply ? `<span class="sc-apply"><b>적용·깨달은 점</b>${esc(apply)}</span>` : ''}
    </button>`;
  },

  listHTML() {
    const total = (Store.s.sermons || []).length;
    const list = this.filtered();
    if (!list.length) {
      const q = (this.q || '').trim();
      if (total && q) return `<div class="empty small">‘${esc(this.scopeName())}’에서 검색 결과가 없습니다.</div>`;
      return `<div class="empty small">${total ? '검색 결과가 없습니다.' : '설교노트가 없습니다. 새 설교노트로 첫 설교를 적어 보세요.'}</div>`;
    }
    return list.map(sv => this.cardHTML(sv)).join('');
  },

  // 입력 칸·범위 칩은 그대로 두고 목록·건수·지우기 버튼만 갱신한다 (한글 IME 조합이 끊기지 않게)
  applyFilter(root) {
    root = root || document;
    const list = $('#sermonList', root);
    if (list) list.innerHTML = this.listHTML();
    const q = (this.q || '').trim();
    const cnt = $('#sermonCount', root);
    if (cnt) { cnt.textContent = q ? `${this.filtered().length}건` : ''; cnt.hidden = !q; }
    const clr = $('#sermonClear', root);
    if (clr) clr.classList.toggle('hidden', !this.q);
    const qEl = $('#sermonQ', root);
    if (qEl) qEl.setAttribute('placeholder', this.placeholder());
  },

  render(root) {
    const total = (Store.s.sermons || []).length;
    const sc = this.scopeDefs.some(([k]) => k === this.scope) ? this.scope : 'all';
    root.innerHTML = `<div class="page sermon-page">
      <section class="section card sermon-head-card">
        <div class="section-head">
          <h3>설교노트</h3>
          <span class="hint">모두 ${total}편</span>
          <span class="spacer"></span>
          <button type="button" class="btn sm dark" data-act="sermon-add">새 설교노트</button>
        </div>
        <div class="sermon-tools">
          <div class="sermon-tools-row">
            <div class="chip-row sermon-scopes" role="group" aria-label="검색 범위">
              ${this.scopeDefs.map(([k, label]) => `<button type="button" class="chip ${sc === k ? 'on' : ''}" data-act="sermon-scope" data-s="${k}" aria-pressed="${sc === k}">${label}</button>`).join('')}
            </div>
            <span class="sermon-count small muted" id="sermonCount" aria-live="polite" hidden></span>
          </div>
          <div class="sermon-search-box">
            <input type="text" id="sermonQ" class="sermon-search" placeholder="${esc(this.placeholder())}" value="${esc(this.q)}" autocomplete="off" enterkeyhint="search" aria-label="설교노트 검색">
            <button type="button" class="sermon-clear ${this.q ? '' : 'hidden'}" id="sermonClear" data-act="sermon-clear" aria-label="검색어 지우기">×</button>
          </div>
        </div>
        <div class="sermon-list" id="sermonList">${this.listHTML()}</div>
        <p class="small muted sermon-tip">일자를 적으면 달력 월간·주간과 오늘 화면에도 함께 나타납니다. 카드를 누르면 설교 전체 내용과 적용·깨달은 점을 읽고 고치거나 지울 수 있습니다.</p>
      </section>
    </div>`;
    this.bind(root);
    this.applyFilter(root);
  },

  bind(root) {
    UI.delegate(root, 'click', '[data-act]', async (e, el) => {
      const a = el.dataset.act;
      if (a === 'sermon-add') { this.q = ''; Sermon.openEditor(null, el.dataset.k || App.date || D.today()); }
      else if (a === 'sermon-open') Sermon.openView(el.dataset.id);
      else if (a === 'sermon-scope') {
        const k = el.dataset.s;
        if (!this.scopeDefs.some(([x]) => x === k) || k === this.scope) return;
        this.scope = k;
        root.querySelectorAll('.sermon-scopes .chip').forEach(b => { const on = b.dataset.s === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
        this.applyFilter(root);
      }
      else if (a === 'sermon-clear') {
        this.q = '';
        const qEl = $('#sermonQ', root);
        if (qEl) { qEl.value = ''; qEl.focus(); }
        this.applyFilter(root);
      }
    });
    const qEl = $('#sermonQ', root);
    qEl && qEl.addEventListener('input', () => {
      this.q = qEl.value;
      this.applyFilter(root);
    });
  }
};
