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

  // v1.2.93: 설교 입력 폼 HTML — 편집 모달(pre='sf')과 '새 설교' 인라인 탭(pre='sn')이 함께 쓴다.
  // 일자·설교자·본문·제목(선택)·설교 내용(길게)·적용/깨달은 점(별도 박스) · 설교자 칸은 '설교자 이름' 안내만 둔다
  formHTML(cur, pre) {
    pre = pre || 'sf';
    return `<div class="sermon-form">
        <div class="sf-grid2">
          <div><label class="f" for="${pre}Date">일자</label><input type="date" id="${pre}Date" name="date" data-sf="date" value="${esc(cur.date || D.today())}"></div>
          <div><label class="f" for="${pre}Preacher">설교자</label><input type="text" id="${pre}Preacher" name="preacher" data-sf="preacher" value="${esc(sermonText(cur, 'preacher'))}" placeholder="설교자 이름" autocomplete="off"></div>
        </div>
        <label class="f" for="${pre}Passage">본문</label>
        <input type="text" id="${pre}Passage" name="passage" data-sf="passage" value="${esc(sermonText(cur, 'passage'))}" placeholder="예: 로마서 8:28" autocomplete="off">
        <label class="f" for="${pre}Title">제목 <span class="muted">(선택)</span></label>
        <input type="text" id="${pre}Title" name="title" data-sf="title" value="${esc(sermonText(cur, 'title'))}" placeholder="설교 제목" autocomplete="off">
        <div class="sf-label-row"><label class="f" for="${pre}Content">설교 내용</label><button type="button" class="sf-bible-btn" data-sf-bible aria-label="성경 본문 불러오기">성경 본문</button></div>
        <textarea id="${pre}Content" name="content" data-sf="content" rows="8" placeholder="설교 내용을 길게 적어 두세요…">${esc(sermonText(cur, 'content'))}</textarea>
        <div class="sf-apply-box">
          <label class="f sf-apply-label" for="${pre}Application">적용 · 깨달은 점</label>
          <textarea id="${pre}Application" name="application" data-sf="application" rows="4" placeholder="나에게 적용할 점, 깨달은 점을 적어 두세요…">${esc(sermonText(cur, 'application'))}</textarea>
        </div>
      </div>`;
  },

  // ── v1.2.95: 설교 입력창 자동 높이 · 현재 입력 위치(커서) 자동 추적 ──
  // 긴 설교를 적을 때 화면이 앞부분에 머물러 현재 입력 줄이 하단 탭바·가상 키보드 뒤로 가려지던 문제를 고친다.
  //  ① growTA: 높이를 다시 재는 동안(style.height='auto' → scrollHeight) 스크롤 컨테이너의 scrollTop을 저장했다가 그대로 복원 — 앞부분으로 튕기지 않는다.
  //  ② keepCaretVisible: textarea와 글꼴·폭·패딩이 같은 화면 밖 mirror로 실제 커서(selectionEnd) 줄의 y 좌표를 재서,
  //     보이는 영역(.topbar 아래 ~ 하단 탭바·키보드 위 · 모달 .mbody 안) 밖이면 그만큼만 스크롤한다. 실제 커서 줄 기준이라 위쪽 줄을 고칠 때는 맨 아래로 튀지 않는다.
  caretScroller(ta) {
    if (!ta || !ta.closest) return null;
    return ta.closest('.mbody') || ta.closest('.view') || document.scrollingElement || document.documentElement;
  },
  growTA(ta) {
    if (!ta) return;
    const sc = this.caretScroller(ta);
    const scTop = sc ? sc.scrollTop : 0;
    const taTop = ta.scrollTop;
    ta.style.height = 'auto';
    ta.style.height = Math.max(ta.scrollHeight, 80) + 'px';
    if (ta.scrollTop !== taTop) ta.scrollTop = taTop;
    if (sc && sc.scrollTop !== scTop) sc.scrollTop = scTop; // 높이 재계산 때 화면이 앞으로 튕기지 않게
  },
  caretMirror() {
    let m = this._mirrorNode;
    if (m && m.isConnected) return m;
    m = document.createElement('div');
    m.className = 'ta-mirror';
    m.setAttribute('aria-hidden', 'true');
    document.body.appendChild(m);
    this._mirrorNode = m;
    return m;
  },
  caretPoint(ta) {
    const val = ta.value || '';
    const pos = Math.max(0, Math.min(val.length, (typeof ta.selectionEnd === 'number' ? ta.selectionEnd : val.length)));
    const cs = getComputedStyle(ta);
    const m = this.caretMirror();
    const copy = ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'fontVariant', 'letterSpacing', 'lineHeight', 'wordSpacing', 'textTransform', 'textIndent', 'textAlign', 'tabSize', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'boxSizing'];
    copy.forEach(p => { m.style[p] = cs[p]; });
    m.style.width = ta.offsetWidth + 'px';
    m.style.whiteSpace = 'pre-wrap';
    m.style.wordWrap = 'break-word';
    m.style.overflowWrap = cs.overflowWrap && cs.overflowWrap !== 'normal' ? cs.overflowWrap : 'break-word';
    m.style.wordBreak = cs.wordBreak || 'normal';
    m.style.overflow = 'hidden';
    m.style.height = 'auto';
    m.textContent = val.slice(0, pos);
    const lh = parseFloat(cs.lineHeight) || Math.round((parseFloat(cs.fontSize) || 14) * 1.65);
    const mark = document.createElement('span');
    mark.className = 'ta-mirror-caret';
    mark.textContent = '\u200b';
    mark.style.display = 'inline-block';
    mark.style.width = '0';
    mark.style.height = lh + 'px';
    mark.style.verticalAlign = 'top';
    m.appendChild(mark);
    const mr = m.getBoundingClientRect();
    const kr = mark.getBoundingClientRect();
    const tr = ta.getBoundingClientRect();
    const top = tr.top + (kr.top - mr.top) - ta.scrollTop;
    m.textContent = ''; // 다음 측정을 위해 비워 둔다 (노드는 재사용)
    return { top, bottom: top + lh, pos };
  },
  caretLimits(sc) {
    const vv = window.visualViewport;
    const vvBottom = vv ? (vv.offsetTop + vv.height) : window.innerHeight; // 가상 키보드가 올라오면 줄어드는 보이는 영역의 아래 끝
    const r = sc.getBoundingClientRect();
    if (sc.classList.contains('mbody')) return { top: r.top + 16, bottom: Math.min(r.bottom, vvBottom) - 40 };
    const tb = document.querySelector('.topbar');
    const nav = document.querySelector('.tabbar') || document.querySelector('.bottom-nav');
    const topEdge = tb ? tb.getBoundingClientRect().bottom : r.top;
    const navTop = nav ? nav.getBoundingClientRect().top : vvBottom;
    return { top: Math.max(r.top, topEdge + 16), bottom: Math.min(r.bottom, vvBottom, navTop) - 44 };
  },
  keepCaretVisible(ta) {
    if (!ta || !ta.isConnected || document.activeElement !== ta) return;
    const sc = this.caretScroller(ta);
    if (!sc) return;
    const lim = this.caretLimits(sc);
    if (lim.bottom - lim.top < 24) return; // 보이는 영역이 너무 좁으면(키보드가 화면을 거의 덮은 경우 등) 건드리지 않는다
    const pt = this.caretPoint(ta);
    let delta = 0;
    if (pt.bottom > lim.bottom) delta = pt.bottom - lim.bottom;
    else if (pt.top < lim.top) delta = pt.top - lim.top;
    if (Math.abs(delta) < 0.5) return;
    const before = sc.scrollTop;
    const want = before + delta;
    sc.scrollTop = want;
    const short = delta - (sc.scrollTop - before); // 스크롤 끝에 막혀 덜 움직인 양
    if (delta > 0 && short > 0.5) {
      // 여유 공간이 모자라면(모달 끝·키보드가 올라온 경우) 폼 끝에 임시 여백을 두어 마지막 줄까지 보이는 영역 위로 올린다
      this.growTail(ta, short);
      sc.scrollTop = want;
    }
  },
  growTail(ta, add) {
    const form = ta.closest ? ta.closest('.sermon-form') : null;
    if (!form) return;
    let tail = form.querySelector('.caret-tail');
    if (!tail) { tail = document.createElement('div'); tail.className = 'caret-tail'; tail.setAttribute('aria-hidden', 'true'); tail.style.height = '0px'; form.appendChild(tail); }
    tail.style.height = Math.ceil((parseFloat(tail.style.height) || 0) + add + 4) + 'px';
  },
  clearTail(ta) {
    const form = ta && ta.closest ? ta.closest('.sermon-form') : null;
    const tail = form ? form.querySelector('.caret-tail') : null;
    if (tail) tail.remove();
  },
  _pend: null,
  _raf: 0,
  scheduleUpdate(ta, grow) {
    if (!ta) return;
    if (grow) ta._sermonNeedGrow = true;
    if (!this._pend) this._pend = new Set();
    this._pend.add(ta);
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => {
      this._raf = 0;
      const list = this._pend; this._pend = null;
      if (!list) return;
      list.forEach(t => {
        if (!t || !t.isConnected) return;
        if (t._sermonNeedGrow) { t._sermonNeedGrow = false; this.growTA(t); }
        this.keepCaretVisible(t);
      });
    });
  },
  bindTA(ta) {
    if (!ta || ta._sermonBound) return;
    ta._sermonBound = true;
    const grow = () => this.scheduleUpdate(ta, true);
    const caret = () => this.scheduleUpdate(ta, false);
    ['input', 'compositionupdate', 'compositionend'].forEach(ev => ta.addEventListener(ev, grow)); // 한글 조합 중에도 높이·커서를 따라간다
    ['keyup', 'focus', 'click'].forEach(ev => ta.addEventListener(ev, caret));
    ta.addEventListener('blur', () => this.clearTail(ta));
  },

  // 설교 입력/수정 폼 — 일자·본문·설교자·제목(선택)·설교 내용(길게)·적용/깨달은 점(별도 박스)
  // v1.2.96: 설교 폼 '설교 내용' 라벨 줄 오른쪽의 '성경 본문' 버튼 — 인라인 새 설교와 편집 모달 공용
  bindBibleBtns(scope) {
    if (!scope || !scope.querySelectorAll) return;
    scope.querySelectorAll('.sf-bible-btn').forEach(b => {
      if (b._bibleBound) return;
      b._bibleBound = true;
      b.addEventListener('click', (e) => { e.preventDefault(); SermonBible.open(b); });
    });
  },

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
      body: `${isNew ? `<div class="draft-bar" id="sfDraftBar"${hasDraft ? '' : ' hidden'}><span class="draft-note">임시 저장됨 · 이어 쓰는 중</span><span class="spacer"></span><button type="button" class="draft-reset" id="sfDraftReset">초기화</button></div>` : ''}${this.formHTML(cur, 'sf')}`,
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
        // 긴 설교도 한눈에 보이도록 입력하는 만큼 textarea 높이를 늘려 주고, 현재 입력 줄이 항상 보이게 따라간다 (v1.2.95)
        el.querySelectorAll('textarea').forEach(ta => { this.bindTA(ta); this.growTA(ta); });
        this.bindBibleBtns(el); // v1.2.96: '성경 본문' 불러오기 버튼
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
          el.querySelectorAll('textarea').forEach(ta => this.growTA(ta));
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

// v1.2.95: 가상 키보드가 올라오거나 내려가는 등 보이는 영역(visualViewport)이 바뀌어도 현재 입력 줄을 다시 맞춘다
(function bindSermonCaretViewport() {
  const relayout = () => {
    const t = document.activeElement;
    if (t && t.tagName === 'TEXTAREA' && t.closest && t.closest('.sermon-form')) Sermon.scheduleUpdate(t, false);
  };
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', relayout);
    window.visualViewport.addEventListener('scroll', relayout);
  }
  window.addEventListener('resize', relayout);
  document.addEventListener('selectionchange', relayout);
})();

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
      return `<div class="empty small">${total ? '검색 결과가 없습니다.' : '설교노트가 없습니다. 위의 새 설교 탭에서 첫 설교를 적어 보세요.'}</div>`;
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

  // v1.2.93: 설교 탭 상단 세그먼트 — '새 설교'(페이지 본문에서 바로 적기) · '이전 설교'(검색 · 최신순 목록). 기본은 '이전 설교'
  render(root) {
    const seg = App.sermonSeg === 'new' ? 'new' : 'prev';
    root.innerHTML = `<div class="page sermon-page ${seg === 'new' ? 'sermon-new-page' : 'sermon-prev-page'}">
      <div class="seg small min-seg" role="tablist" aria-label="새 설교·이전 설교">
        <button type="button" class="seg-btn ${seg === 'new' ? 'on' : ''}" data-act="sermon-seg" data-s="new" role="tab" aria-selected="${seg === 'new'}">새 설교</button>
        <button type="button" class="seg-btn ${seg === 'prev' ? 'on' : ''}" data-act="sermon-seg" data-s="prev" role="tab" aria-selected="${seg === 'prev'}">이전 설교</button>
      </div>
      <div id="sermonSegBody"></div>
    </div>`;
    UI.delegate(root, 'click', '[data-act="sermon-seg"]', (e, el) => this.setSeg(el.dataset.s));
    const body = $('#sermonSegBody', root);
    if (seg === 'new') this.renderNew(body);
    else this.renderPrev(body);
  },

  setSeg(s) {
    const seg = s === 'new' ? 'new' : 'prev';
    if ((App.sermonSeg === 'new' ? 'new' : 'prev') === seg) return;
    App.sermonSeg = seg;
    App.refresh(true);
  },

  // ── '새 설교' 탭: 모달 대신 페이지 본문 카드에서 바로 적는다 ──
  // v1.2.89의 임시 저장(localStorage · Sermon.draftKey())을 모달 새 설교와 그대로 함께 쓴다.
  newValues(root) {
    const v = (k) => { const i = root.querySelector(`[data-sf="${k}"]`); return i ? i.value : ''; };
    return { date: v('date'), preacher: v('preacher'), passage: v('passage'), title: v('title'), content: v('content'), application: v('application') };
  },

  renderNew(root) {
    const draft = Sermon.readDraft();
    const hasDraft = Sermon.draftHasContent(draft);
    const cur = {
      date: (hasDraft && draft.date) || D.today(),
      preacher: hasDraft ? draft.preacher : '', passage: hasDraft ? draft.passage : '',
      title: hasDraft ? draft.title : '', content: hasDraft ? draft.content : '', application: hasDraft ? draft.application : ''
    };
    root.innerHTML = `<section class="section card sermon-new-card">
        <div class="section-head">
          <h3>새 설교</h3>
          <span class="hint">적는 즉시 이 기기에 임시 저장</span>
        </div>
        <div class="draft-bar" id="snDraftBar"${hasDraft ? '' : ' hidden'}><span class="draft-note">임시 저장됨 · 이어 쓰는 중</span><span class="spacer"></span><button type="button" class="draft-reset" data-act="sn-draft-reset">초기화</button></div>
        ${Sermon.formHTML(cur, 'sn')}
        <div class="sermon-save-row">
          <span class="small muted">Ctrl/⌘+Enter 로도 저장</span><span class="spacer"></span>
          <button type="button" class="btn sm" data-act="sn-clear">비우기</button>
          <button type="button" class="btn sm dark" data-act="sn-save">저장</button>
        </div>
      </section>`;
    UI.delegate(root, 'click', '[data-act]', async (e, el) => {
      const a = el.dataset.act;
      if (a === 'sn-save') this.saveNew(root);
      else if (a === 'sn-clear' || a === 'sn-draft-reset') {
        const val = this.newValues(root);
        if (!Sermon.draftHasContent(val)) return;
        const msg = a === 'sn-draft-reset' ? '임시 저장한 새 설교노트 내용을 지울까요?' : '적고 있던 새 설교 내용을 비울까요?';
        const ok = await UI.confirm(msg, a === 'sn-draft-reset' ? '초기화' : '비우기');
        if (!ok) return;
        this.resetNew(root);
      }
    });
    this.bindNew(root);
  },

  bindNew(root) {
    const form = $('.sermon-form', root);
    const bar = $('#snDraftBar', root);
    const onEdit = () => {
      const val = this.newValues(root);
      Sermon.writeDraft(val);
      if (bar) bar.hidden = !Sermon.draftHasContent(val);
    };
    if (form) {
      form.addEventListener('input', onEdit);
      form.addEventListener('change', onEdit);
    }
    root.querySelectorAll('.sermon-form textarea').forEach(ta => {
      ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); this.saveNew(root); } });
      Sermon.bindTA(ta); // v1.2.95: 자동 높이 + 현재 입력 줄 자동 추적 (모달 설교 편집 창과 같은 공용 도우미)
      Sermon.growTA(ta);
    });
    Sermon.bindBibleBtns(root); // v1.2.96: '성경 본문' 불러오기 버튼
  },

  resetNew(root) {
    Sermon.clearDraft();
    const set = (k, v) => { const i = root.querySelector(`[data-sf="${k}"]`); if (i) i.value = v; };
    set('date', D.today()); set('preacher', ''); set('passage', ''); set('title', ''); set('content', ''); set('application', '');
    root.querySelectorAll('.sermon-form textarea').forEach(ta => Sermon.growTA(ta));
    const bar = $('#snDraftBar', root); if (bar) bar.hidden = true;
  },

  saveNew(root) {
    const v = this.newValues(root);
    const rec = {
      date: (v.date || '').trim(), passage: (v.passage || '').trim(), preacher: (v.preacher || '').trim(),
      title: (v.title || '').trim(), content: (v.content || '').trim(), application: (v.application || '').trim(), updatedAt: Date.now()
    };
    if (!rec.date) { UI.toast('날짜를 정해 주세요'); return; }
    if (!rec.content && !rec.passage && !rec.application && !rec.title) { UI.toast('설교 내용을 적어 주세요'); return; }
    Sermon.clearDraft(); // 정식 등록했으니 새 설교 초안은 지운다
    this.q = ''; // 방금 저장한 설교가 맨 위에 바로 보이게 검색어를 비운다
    App.sermonSeg = 'prev'; // 저장하면 '이전 설교' 탭으로 전환
    Store.change(st => { if (!Array.isArray(st.sermons)) st.sermons = []; st.sermons.push({ id: uid(), ...rec }); });
    const vw = $('#view'); if (vw) vw.scrollTop = 0;
    UI.toast('설교노트를 저장했습니다');
  },

  // ── '이전 설교' 탭: 검색 범위 칩 · 검색칸 · 건수 · 지우기 · 최신순 카드 목록 ──
  renderPrev(root) {
    const total = (Store.s.sermons || []).length;
    const sc = this.scopeDefs.some(([k]) => k === this.scope) ? this.scope : 'all';
    root.innerHTML = `<section class="section card sermon-head-card">
        <div class="section-head">
          <h3>이전 설교</h3>
          <span class="hint">모두 ${total}편</span>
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
        <p class="small muted sermon-tip">일자를 적으면 달력 월간·주간에도 함께 나타납니다. 카드를 누르면 설교 전체 내용과 적용·깨달은 점을 읽고 고치거나 지울 수 있습니다.</p>
      </section>`;
    this.bind(root);
    this.applyFilter(root);
  },

  bind(root) {
    UI.delegate(root, 'click', '[data-act]', async (e, el) => {
      const a = el.dataset.act;
      if (a === 'sermon-open') Sermon.openView(el.dataset.id);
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

// ── v1.2.96: 설교 '성경 본문' 불러오기 ──
// 설교를 쓰다가 장절이 필요할 때, 토라포션에 연결된 성경 본문(내장 표준새번역/개역한글 · 더보기에서 불러온 내 성경 TXT)을
// 장절 직접 입력이나 이번 주 토라포션(토라 · 하프타라 · 브릿 하다샤)으로 찾아 미리 보고,
// '설교 내용' textarea의 현재 커서 위치(selectionStart~selectionEnd)에 장절 제목·절 번호와 함께 깔끔한 줄바꿈으로 넣는다.
const SermonBible = {
  includeTitle: true, // '장절 제목 포함' — 기본 ON
  includeNums: true,  // '절 번호 포함' — 기본 ON
  state: null,        // { mode: 'empty' | 'bad' | 'ok', refs, res, chip }
  ctx: null,          // { ta, passage, start, end }
  _el: null, _wk: null,

  // 책 이름 찾기 — TORAH_DATA.books의 약어·전체 이름 + 자주 쓰는 다른 표기(띄어쓰기는 빼고 비교)
  books() {
    if (this._books) return this._books;
    const m = {};
    const add = (name, bid) => { const k = String(name || '').replace(/\s+/g, '').toLowerCase(); if (k && !m[k]) m[k] = bid; };
    ((typeof TORAH_DATA !== 'undefined' && TORAH_DATA.books) || []).forEach(b => { add(b[0], b[0]); add(b[1], b[0]); add(b[2], b[0]); });
    const extra = {
      '창세': '01', '출애굽': '02', '탈출': '02', '레위': '03', '민수': '04', '신명': '05',
      '삿': '07', '사사': '07', '스': '15', '에': '17', '에스': '17', '시': '19', '시편': '19',
      '전도': '21', '아가서': '22', '이사야서': '23', '예레': '24', '예레미야서': '24',
      '애가': '25', '에스겔서': '26', '단': '27', '다니엘서': '27', '호': '28', '요엘서': '29',
      '암': '30', '아모스서': '30', '옵': '31', '오바댜서': '31', '욘': '32', '요나서': '32',
      '미': '33', '미가서': '33', '나': '34', '나훔서': '34', '합': '35', '하박국서': '35',
      '습': '36', '스바냐서': '36', '학': '37', '학개서': '37', '슥': '38', '스가랴서': '38',
      '말': '39', '말라기서': '39', '마태': '40', '마가': '41', '마가복음': '41', '누가': '42',
      '요한': '43', '요한복음': '43', '행전': '44', '로마': '45', '롬': '45', '고린도': '46',
      '갈라디아': '48', '에베소': '49', '빌립보': '50', '골로새': '51',
      '데살로니가전': '52', '데살로니가후': '53', '디모데전': '54', '디모데후': '55', '디도': '56',
      '빌레몬': '57', '히브리': '58', '야고보': '59', '베드로전': '60', '베드로후': '61',
      '요한1서': '62', '1요한': '62', '요한2서': '63', '2요한': '63', '요한3서': '64', '3요한': '64',
      '유다': '65', '계시록': '66', '묵시록': '66', '요한계시': '66'
    };
    Object.keys(extra).forEach(k => add(k, extra[k]));
    this._books = m;
    return m;
  },

  norm(s) {
    return String(s || '').replace(/[\u00a0\u2000-\u200b]/g, ' ').replace(/[–—−~～]/g, '-').replace(/：/g, ':').trim();
  },

  // '히 4:12-13 · 창 1:1-5 · 요 3:16, 18' → [{bid,c1,v1,c2,v2}, …] (알아보지 못하면 null)
  parse(input) {
    const raw = this.norm(input);
    if (!raw) return [];
    const out = [];
    const map = this.books();
    const parts = raw.split(/[;\n]+/).map(x => x.trim()).filter(Boolean);
    for (let part of parts) {
      part = part.replace(/요한\s*([123])\s*서/g, (m0, d) => ['', '요일', '요이', '요삼'][+d])
                 .replace(/고린도\s*([12])\s*서/g, (m0, d) => d === '1' ? '고전' : '고후');
      const m = /^(\d?\s*[가-힣A-Za-z]+(?:\s*[가-힣A-Za-z]+)*)\s*(\d{1,3})\s*[:.]\s*(.+)$/.exec(part);
      if (!m) return null;
      const bid = map[m[1].replace(/\s+/g, '').toLowerCase()];
      if (!bid) return null;
      const ch = +m[2];
      const rest = m[3].replace(/\s+/g, ' ').trim();
      if (!ch || !rest) return null;
      // '12-5:3' 처럼 장을 넘어가는 범위
      const cross = /^(\d+)\s*-\s*(\d+)\s*[:.]\s*(\d+)$/.exec(rest);
      if (cross) {
        const v1 = +cross[1], c2 = +cross[2], v2 = +cross[3];
        if (!v1 || !c2 || !v2 || c2 < ch || (c2 === ch && v2 < v1)) return null;
        out.push({ bid, c1: ch, v1, c2, v2 });
        continue;
      }
      let curCh = ch;
      const tokens = rest.split(',').map(x => x.trim()).filter(Boolean);
      if (!tokens.length) return null;
      for (const tk of tokens) {
        const hasCh = /^(\d{1,3})\s*[:.]\s*(\d+)(?:\s*-\s*(\d+))?$/.exec(tk);
        if (hasCh) {
          const c = +hasCh[1], a = +hasCh[2], b = hasCh[3] ? +hasCh[3] : a;
          if (!c || !a || !b || b < a) return null;
          curCh = c;
          out.push({ bid, c1: c, v1: a, c2: c, v2: b });
          continue;
        }
        const rng = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(tk);
        if (!rng) return null;
        const a = +rng[1], b = rng[2] ? +rng[2] : a;
        if (!a || !b || b < a) return null;
        out.push({ bid, c1: curCh, v1: a, c2: curCh, v2: b });
      }
    }
    return out.length ? out : null;
  },

  maxVerse(bid, c) {
    let m = (typeof Torah !== 'undefined' && Torah.maxVerseIn) ? Torah.maxVerseIn(bid, c) : 0;
    if (typeof TorahBible !== 'undefined' && TorahBible.maxVerse) m = Math.max(m, TorahBible.maxVerse(bid, c));
    return m;
  },

  // 참조 목록 → 찾은 절·빠진 절·제목 라벨·넣을 본문 텍스트
  build(refs) {
    const verses = [], missing = [], seen = {};
    refs.forEach(r => {
      for (let c = r.c1; c <= r.c2; c++) {
        const a = c === r.c1 ? r.v1 : 1;
        const b = c === r.c2 ? r.v2 : this.maxVerse(r.bid, c);
        if (!b) continue;
        for (let v = a; v <= b; v++) {
          const key = r.bid + '|' + c + '|' + v;
          if (seen[key]) continue;
          seen[key] = 1;
          const t = (typeof Torah !== 'undefined' && Torah.verseText) ? Torah.verseText(key) : null;
          if (t != null) verses.push({ bid: r.bid, c, v, t });
          else missing.push({ bid: r.bid, c, v });
        }
      }
    });
    const label = this.refsLabel(refs);
    const res = { refs, label, verses, missing, missingText: this.missLabel(missing), text: '' };
    res.text = this.compose(label, verses);
    return res;
  },

  // 제목 라벨 — 같은 책·같은 장의 한 절짜리 참조는 '요 3:16, 18'처럼 묶어 짧게
  refsLabel(refs) {
    const groups = [];
    refs.forEach(r => {
      const g = groups[groups.length - 1];
      if (g && g.singleOnly && g.bid === r.bid && g.c === r.c1 && r.c1 === r.c2) g.items.push(r);
      else groups.push({ bid: r.bid, c: r.c1, singleOnly: r.c1 === r.c2, items: [r] });
    });
    return groups.map(g => {
      let t = Torah.fmtRef(g.items[0]);
      for (let i = 1; i < g.items.length; i++) {
        const x = g.items[i];
        t += x.v1 === x.v2 ? `, ${x.v1}` : `, ${x.v1}–${x.v2}`;
      }
      return t;
    }).join(' · ');
  },

  // 넣기 형식 — 제목 줄(선택) + 절마다 한 줄(절 번호 선택), 장이 바뀌면 한 줄 띄움
  compose(label, verses) {
    const lines = [];
    if (this.includeTitle && label) lines.push(label);
    let prev = null;
    verses.forEach(x => {
      if (prev && (x.bid !== prev.bid || x.c !== prev.c)) lines.push('');
      lines.push(this.includeNums ? `${x.v} ${x.t}` : x.t);
      prev = x;
    });
    return lines.join('\n');
  },

  // 빠진 절을 '히 4:12–13' 처럼 짧게 묶어 보여 준다
  missLabel(missing) {
    const out = [];
    let i = 0;
    while (i < missing.length) {
      const s0 = missing[i];
      let j = i;
      while (j + 1 < missing.length && missing[j + 1].bid === s0.bid && missing[j + 1].c === s0.c && missing[j + 1].v === missing[j].v + 1) j++;
      const e0 = missing[j];
      out.push(Torah.fmtRef({ bid: s0.bid, c1: s0.c, v1: s0.v, c2: e0.c, v2: e0.v }));
      i = j + 1;
    }
    return out.length > 3 ? out.slice(0, 3).join(' · ') + ` 외 ${out.length - 3}곳` : out.join(' · ');
  },

  // 그 날짜의 토라포션 주차(읽기 순서와 무관) — 토라·하프타라·브릿 하다샤 참조
  weekInfo(date) {
    if (typeof Torah === 'undefined' || !Torah.weekForDate) return null;
    const w = Torah.weekForDate(date);
    if (!w) return null;
    const rr = Torah.readingRefs ? Torah.readingRefs(w) : null;
    if (!rr) return null;
    return { w, rr, badge: w.festival ? '절기' : (w.week + '주차'), title: Torah.weekTitle(w) };
  },

  sourceHTML() {
    const ci = (typeof Torah.customInfo === 'function') ? Torah.customInfo() : null;
    const def = Torah.defaultTrans();
    const total = (typeof TorahBible !== 'undefined' && TorahBible.total) ? TorahBible.total() : Object.keys((TORAH_DATA.verses) || {}).length;
    if (ci) {
      const cnt = ci.count || 0, tc = (ci.torahCount != null ? ci.torahCount : cnt);
      return `<div class="sb-src"><span class="sb-src-k">역본</span><b>내 성경 · ${esc(ci.name)}</b><span class="sb-src-d">66권 전체 ${cnt.toLocaleString('ko-KR')}절 · 토라포션 ${tc.toLocaleString('ko-KR')}/${total.toLocaleString('ko-KR')}절</span></div>`;
    }
    return `<div class="sb-src"><span class="sb-src-k">역본</span><b>${esc(def)}</b><span class="sb-src-d">토라포션 내장 본문 ${total.toLocaleString('ko-KR')}절</span></div>`;
  },

  bodyHTML() {
    const wk = this._wk;
    let quick;
    if (wk) {
      const chip = (k, label) => `<button type="button" class="chip sb-chip" data-sb-chip="${k}" aria-pressed="false"${wk.rr[k] ? '' : ' disabled'}>${label}</button>`;
      quick = `<div class="sb-quick">
          <div class="sb-lbl"><span>이번 주 토라포션</span><span class="sb-wk">${esc(wk.badge)} · ${esc(wk.title)}</span></div>
          <div class="chip-row sb-chips">${chip('torah', '토라')}${chip('haft', '하프타라')}${chip('nt', '브릿 하다샤')}</div>
        </div>`;
    } else {
      quick = `<div class="sb-quick"><div class="sb-lbl"><span>이번 주 토라포션</span></div><div class="small muted">이 설교 일자에 연결된 토라포션이 없어요.</div></div>`;
    }
    return `${this.sourceHTML()}
      ${quick}
      <label class="f sb-ref-label" for="sbRef">장절 입력</label>
      <input type="text" id="sbRef" class="sb-ref" placeholder="예: 히 4:12-13 · 창 1:1-5 · 요 3:16, 18" autocomplete="off" enterkeyhint="search" aria-label="성경 장절">
      <div class="sb-opts" role="group" aria-label="넣기 형식">
        <button type="button" class="chip sb-opt${this.includeTitle ? ' on' : ''}" data-sb-opt="title" aria-pressed="${this.includeTitle}">장절 제목 포함</button>
        <button type="button" class="chip sb-opt${this.includeNums ? ' on' : ''}" data-sb-opt="nums" aria-pressed="${this.includeNums}">절 번호 포함</button>
      </div>
      <div class="sb-prev" id="sbPrev" aria-live="polite"></div>`;
  },

  prevBox() { return this._el ? this._el.querySelector('#sbPrev') : null; },

  prevHTML() {
    const box = this.prevBox();
    if (!box) return;
    const st = this.state;
    if (!st || st.mode === 'empty') {
      box.innerHTML = `<div class="sb-empty">성경 장절을 적거나 위의 토라포션 버튼을 눌러 주세요.</div>`;
      return;
    }
    if (st.mode === 'bad') {
      box.innerHTML = `<div class="sb-err">장절을 알아보지 못했어요.<br>예: 히 4:12-13 · 창 1:1-5 · 요 3:16, 18</div>`;
      return;
    }
    const res = st.res;
    let html = '';
    if (res.verses.length) {
      if (this.includeTitle) html += `<div class="sb-ptitle">${esc(res.label)}</div>`;
      let prev = null;
      res.verses.forEach(x => {
        if (prev && (x.bid !== prev.bid || x.c !== prev.c)) html += `<div class="sb-pgap"></div>`;
        html += `<div class="sb-pline${this.includeNums ? ' num' : ''}">${this.includeNums ? `<span class="sb-pvn">${x.v}</span>` : ''}${esc(x.t)}</div>`;
        prev = x;
      });
    }
    if (res.missing.length) {
      const ci = (typeof Torah.customInfo === 'function') ? Torah.customInfo() : null;
      const why = ci
        ? `불러온 내 성경 <b>${esc(ci.name)}</b>에도 없는 절이에요.`
        : `내장 토라포션 외 장절은 <b>더보기 → 토라포션 성경 본문</b>에서 성경 TXT를 불러오면 쓸 수 있어요.`;
      html += `<div class="sb-note"><b>찾지 못한 절</b> · ${esc(res.missingText)}<br>${why}</div>`;
    }
    if (!html) html = `<div class="sb-empty">보여 줄 본문이 없어요.</div>`;
    box.innerHTML = html;
    box.scrollTop = 0;
  },

  syncPreview() {
    const el = this._el;
    if (el) {
      const chip = (this.state && this.state.chip) || '';
      el.querySelectorAll('[data-sb-chip]').forEach(b => {
        const on = b.dataset.sbChip === chip;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      el.querySelectorAll('[data-sb-opt]').forEach(b => {
        const on = b.dataset.sbOpt === 'title' ? this.includeTitle : this.includeNums;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    this.prevHTML();
  },

  evalText(txt) {
    const t = this.norm(txt);
    if (!t) { this.state = { mode: 'empty' }; this.syncPreview(); return; }
    const refs = this.parse(t);
    if (!refs || !refs.length) { this.state = { mode: 'bad' }; this.syncPreview(); return; }
    this.state = { mode: 'ok', refs, res: this.build(refs), chip: '' };
    this.syncPreview();
  },

  pickChip(key) {
    const wk = this._wk;
    if (!wk) return;
    const refStr = wk.rr[key];
    const refs = refStr ? Torah.refs(refStr) : [];
    if (!refs.length) { UI.toast('이 주에는 본문이 없어요'); return; }
    const input = this._el ? this._el.querySelector('#sbRef') : null;
    if (input) input.value = Torah.label(refStr);
    this.state = { mode: 'ok', refs, res: this.build(refs), chip: key };
    this.syncPreview();
  },

  toggleOpt(kind) {
    if (kind === 'title') this.includeTitle = !this.includeTitle;
    else this.includeNums = !this.includeNums;
    if (this.state && this.state.mode === 'ok') this.state.res.text = this.compose(this.state.res.label, this.state.res.verses);
    this.syncPreview();
  },

  resultText() {
    const st = this.state;
    return (st && st.mode === 'ok' && st.res && st.res.text && st.res.verses.length) ? st.res.text : '';
  },

  copy() {
    const text = this.resultText();
    if (!text) { UI.toast('복사할 본문이 없어요'); return false; }
    const done = () => UI.toast('본문을 복사했습니다');
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.left = '-9999px'; ta.style.top = '0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      if (ok) done(); else UI.toast('복사하지 못했습니다');
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(fallback);
    else fallback();
    return false;
  },

  // '본문에 넣기' — textarea의 실제 커서 위치(selectionStart~selectionEnd)에 넣는다. 넣을 수 없으면 false(창을 닫지 않음)
  insert() {
    const c = this.ctx;
    const res = (this.state && this.state.mode === 'ok') ? this.state.res : null;
    if (!c || !c.ta || !c.ta.isConnected) { UI.toast('설교 입력칸을 찾지 못했어요'); return false; }
    if (!res || !res.text || !res.verses.length) { UI.toast('넣을 본문이 없어요'); return false; }
    const ta = c.ta;
    const val = ta.value || '';
    const start = Math.max(0, Math.min(val.length, c.start));
    const end = Math.max(start, Math.min(val.length, c.end));
    let b = val.slice(0, start).replace(/[ \t]+$/, '');
    let a = val.slice(end).replace(/^[ \t]+/, '');
    if (!b.trim()) b = '';
    if (!a.trim()) a = '';
    let sepBefore = '';
    if (b) sepBefore = /\n\s*\n$/.test(b) ? '' : (/\n$/.test(b) ? '\n' : '\n\n');
    let sepAfter = '';
    if (a) sepAfter = /^\n\s*\n/.test(a) ? '' : (/^\n/.test(a) ? '\n' : '\n\n');
    const block = res.text;
    const before = b + sepBefore + block;
    ta.value = before + sepAfter + a;
    const caret = before.length;
    try { ta.setSelectionRange(caret, caret); } catch (e) { }
    ta.dispatchEvent(new Event('input', { bubbles: true })); // 임시 저장·자동 저장·높이 갱신(onEdit·bindTA)을 그대로 태운다
    // '본문' 칸이 비어 있을 때만 찾은 장절로 채운다 — 이미 적어 둔 본문은 그대로 둔다
    if (c.passage && !c.passage.value.trim() && res.label) {
      c.passage.value = res.label;
      c.passage.dispatchEvent(new Event('input', { bubbles: true }));
      c.passage.dispatchEvent(new Event('change', { bubbles: true }));
    }
    setTimeout(() => {
      if (!ta.isConnected) return;
      try { ta.focus({ preventScroll: true }); } catch (e) { try { ta.focus(); } catch (e2) { } }
      try { ta.setSelectionRange(caret, caret); } catch (e) { }
      if (typeof Sermon !== 'undefined') {
        Sermon.growTA(ta);
        Sermon.scheduleUpdate(ta, false);
      }
    }, 30);
    UI.toast('설교 내용에 넣었습니다');
    return true;
  },

  open(btn) {
    if (typeof Torah === 'undefined' || typeof TORAH_DATA === 'undefined') { UI.toast('성경 본문을 불러오지 못했어요'); return; }
    const form = btn && btn.closest ? btn.closest('.sermon-form') : null;
    if (!form) return;
    const ta = form.querySelector('textarea[data-sf="content"]');
    if (!ta) return;
    const passage = form.querySelector('input[data-sf="passage"]');
    const dateEl = form.querySelector('input[data-sf="date"]');
    const date = (dateEl && dateEl.value) || (typeof App !== 'undefined' && App.date) || D.today();
    this.ctx = {
      ta, passage,
      start: typeof ta.selectionStart === 'number' ? ta.selectionStart : (ta.value || '').length,
      end: typeof ta.selectionEnd === 'number' ? ta.selectionEnd : (ta.value || '').length
    };
    this._wk = this.weekInfo(date);
    this._el = null;
    const initial = passage ? passage.value.trim() : '';
    UI.modal({
      title: '성경 본문 불러오기',
      center: true, // 가운데 팝업 — 편집 창 위에 겹쳐 열려도 뒤의 입력 내용은 그대로 남는다
      body: this.bodyHTML(),
      actions: [
        { label: '닫기' },
        { label: '복사', onClick: () => this.copy() },
        { label: '본문에 넣기', cls: 'dark', onClick: () => this.insert() }
      ],
      onOpen: (el) => {
        this._el = el;
        const input = el.querySelector('#sbRef');
        if (input) {
          input.value = initial || '';
          let timer = 0;
          input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => this.evalText(input.value), 140); });
          input.addEventListener('change', () => { clearTimeout(timer); this.evalText(input.value); });
          input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); clearTimeout(timer); this.evalText(input.value); }
          });
        }
        el.querySelectorAll('[data-sb-chip]').forEach(b => b.addEventListener('click', () => this.pickChip(b.dataset.sbChip)));
        el.querySelectorAll('[data-sb-opt]').forEach(b => b.addEventListener('click', () => this.toggleOpt(b.dataset.sbOpt)));
        if (initial) this.evalText(initial); else { this.state = { mode: 'empty' }; this.syncPreview(); }
      },
      onClose: () => { this._el = null; }
    });
  }
};
