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
        <label class="f" for="${pre}Content">설교 내용</label>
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
