// 레마 노트 (모바일) - 화면 도우미 (알림·모달·시트·양식)
'use strict';

// v1.2.80: 수정·추가용 연필 아이콘 — 기존 연필 이모티콘을 좌우대칭(오른쪽 아래로 기운) 선형 연필 SVG로 통일
const PENCIL_ICON = '<svg class="ic-pencil" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 3.5a2.1 2.1 0 0 0-3 3L17 19l4 1-1-4Z"/><path d="M9.5 5.5l-4 4"/></svg>';
// v1.2.80: 하단 '오늘' 탭 연필 — v1.2.15 펜+밑줄 아이콘을 좌우대칭(x' = 24 - x)으로 거울 반전
const PENCIL_TAB_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 20h9"/><path d="M7.5 3.5a2.1 2.1 0 0 0-3 3L17 19l4 1-1-4Z"/><path d="M9.5 5.5l-4 4"/></svg>';

// ── 할 일 우선순위 A·B·C 커스텀 드롭다운 (v1.2.36) ──
// 크롬 기본 검정 <select> 대신 앱 테마(버튼색·다크)에 맞춘 팝오버 메뉴를 연다.
// 버튼에는 지금 우선순위를 간결히 `B`로 보여 주고, 누르면 `A · 매우중요` / `B · 중요` / `C · 보통`
// 세 항목이 열린다. v1.2.58: 드롭다운 버튼의 아래 삼각형(`▾` · .pri-caret · .sel-caret)을 전수 삭제 — 우선순위 버튼은 `B` 글자만, 공용 드롭다운은 고른 항목 이름만 보인다. 바깥 탭 · ESC · 항목 선택 시 닫히고, 위·아래 화살표 · Home/End · Enter/Space 키로도 고를 수 있다.
const PRI_DEFS = [
  { v: 'A', label: '매우중요' },
  { v: 'B', label: '중요' },
  { v: 'C', label: '보통' }
];
function priLabelOf(v) { const d = PRI_DEFS.find(x => x.v === v) || PRI_DEFS[1]; return `${d.v} · ${d.label}`; }
function priDropdownHTML(opts = {}) {
  const val = ['A', 'B', 'C'].includes(opts.value) ? opts.value : 'B';
  const lbl = opts.label || '우선순위';
  const idAttr = opts.id ? ` id="${esc(opts.id)}"` : '';
  const nameAttr = opts.name ? ` name="${esc(opts.name)}"` : '';
  return `<span class="pri-dd${opts.full ? ' full' : ''}" data-pri-dd data-value="${val}" data-label="${esc(lbl)}">
    <input type="hidden"${idAttr}${nameAttr} value="${val}">
    <button type="button" class="pri-btn" aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(lbl)}: ${priLabelOf(val)}" title="${priLabelOf(val)}"><span class="pri-btn-txt">${val}</span></button>
    <span class="pri-menu" role="listbox" aria-label="${esc(lbl)}" hidden>
      ${PRI_DEFS.map(d => `<button type="button" class="pri-opt${d.v === val ? ' on' : ''}" role="option" data-v="${d.v}" aria-selected="${d.v === val}"><span class="pri-opt-code ${d.v}">${d.v}</span> · ${d.label}</button>`).join('')}
    </span>
  </span>`;
}
const PriDrop = {
  bound: false,
  init() {
    if (this.bound) return; this.bound = true;
    document.addEventListener('click', (e) => {
      const opt = e.target.closest ? e.target.closest('.pri-opt') : null;
      if (opt) { const dd = opt.closest('[data-pri-dd]'); if (dd) { e.preventDefault(); this.set(dd, opt.dataset.v); } return; }
      const btn = e.target.closest ? e.target.closest('.pri-btn') : null;
      if (btn) { const dd = btn.closest('[data-pri-dd]'); if (dd) { e.preventDefault(); this.toggle(dd); } return; }
      if (!e.target.closest || !e.target.closest('.pri-dd')) this.closeAll();
    });
    document.addEventListener('keydown', (e) => {
      const open = document.querySelector('.pri-dd.open');
      if (!open) return;
      const opts = [...open.querySelectorAll('.pri-opt')];
      const cur = document.activeElement && document.activeElement.closest ? document.activeElement.closest('.pri-opt') : null;
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.close(open, true); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const curIdx = cur ? opts.indexOf(cur) : opts.findIndex(o => o.getAttribute('aria-selected') === 'true');
        const next = opts[(Math.max(0, curIdx) + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length];
        if (next) next.focus();
      }
      else if (e.key === 'Home') { e.preventDefault(); opts[0] && opts[0].focus(); }
      else if (e.key === 'End') { e.preventDefault(); opts[opts.length - 1] && opts[opts.length - 1].focus(); }
      else if (e.key === 'Tab') this.close(open);
    });
  },
  toggle(dd) {
    const wasOpen = dd.classList.contains('open');
    this.closeAll();
    if (wasOpen) return;
    dd.classList.add('open');
    const menu = dd.querySelector('.pri-menu'); if (menu) menu.hidden = false;
    const btn = dd.querySelector('.pri-btn'); if (btn) btn.setAttribute('aria-expanded', 'true');
    const sel = dd.querySelector('.pri-opt[aria-selected="true"]') || dd.querySelector('.pri-opt');
    if (sel) setTimeout(() => { try { sel.focus(); } catch { } }, 0);
  },
  close(dd, focusBtn) {
    if (!dd) return;
    dd.classList.remove('open');
    const menu = dd.querySelector('.pri-menu'); if (menu) menu.hidden = true;
    const btn = dd.querySelector('.pri-btn');
    if (btn) { btn.setAttribute('aria-expanded', 'false'); if (focusBtn) btn.focus(); }
  },
  closeAll(except) {
    document.querySelectorAll('.pri-dd.open').forEach(dd => { if (dd !== except) this.close(dd); });
  },
  set(dd, v) {
    if (!dd || !['A', 'B', 'C'].includes(v)) return;
    dd.dataset.value = v;
    const inp = dd.querySelector('input[type="hidden"]');
    if (inp) { inp.value = v; inp.dispatchEvent(new Event('change', { bubbles: true })); }
    const txt = dd.querySelector('.pri-btn-txt'); if (txt) txt.textContent = v; // v1.2.58: 아래 삼각형(▾) 삭제 — 우선순위 글자만
    const lbl = dd.dataset.label || '우선순위';
    const btn = dd.querySelector('.pri-btn'); if (btn) { btn.setAttribute('aria-label', `${lbl}: ${priLabelOf(v)}`); btn.title = priLabelOf(v); }
    dd.querySelectorAll('.pri-opt').forEach(o => { const on = o.dataset.v === v; o.classList.toggle('on', on); o.setAttribute('aria-selected', on ? 'true' : 'false'); });
    this.close(dd, true);
  }
};
PriDrop.init();

// ── 공용 커스텀 드롭다운 (v1.2.51) ──
// 앱에 남아 있던 브라우저 기본 <select> 4곳(모달 양식 · 수입·지출 구분 · 회의 종류 · 만다라트 고르기)을
// 모두 앱 테마에 맞는 팝오버 메뉴로 통일한다. 크롬 기본 선택 창처럼 화면을 꽉 채우는 짙은 회색 대신
// 밝은 테마는 흰색, 다크 테마는 어두운 카드색으로 내용 길이에 맞춰 좁게 열린다.
// 값은 안쪽 <input type="hidden" name="...">에 담기고, 고르면 그 input에서 change·input 이벤트가
// 위로(bubbles) 올라가 기존 <select>용 저장·핸들러(readForm · ldType.value · msel.onchange · data-f)가 그대로 동작한다.
// 래퍼(.sel-dd)에도 .value getter/setter 를 붙여 `$('#ldType').value`처럼 읽고 쓸 수 있다.
function selectDropdownHTML(opts = {}) {
  const options = (opts.options || []).map(o => Array.isArray(o) ? { v: String(o[0]), l: String(o[1]) } : { v: String(o), l: String(o) });
  let val = opts.value == null ? '' : String(opts.value);
  if (!options.some(o => o.v === val)) val = options.length ? options[0].v : '';
  const cur = options.find(o => o.v === val) || { v: val, l: '' };
  const label = opts.label || '';
  const aria = opts.ariaLabel || label || '선택';
  const cls = ['sel-dd', opts.full ? 'full' : '', opts.cls || ''].filter(Boolean).join(' ');
  const idAttr = opts.id ? ` id="${esc(opts.id)}"` : '';
  const nameAttr = opts.name ? ` name="${esc(opts.name)}"` : '';
  const dataFAttr = opts.dataF ? ` data-f="${esc(opts.dataF)}"` : '';
  return `<span class="${cls}"${idAttr} data-sel-dd data-value="${esc(val)}" data-label="${esc(label)}" data-aria="${esc(aria)}">
    <input type="hidden"${nameAttr}${dataFAttr} value="${esc(val)}">
    <button type="button" class="sel-btn" aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(aria)}: ${esc(cur.l)}"><span class="sel-btn-txt">${esc(cur.l)}</span></button>
    <span class="sel-dd-menu" role="listbox" aria-label="${esc(aria)}" hidden>
      ${options.map(o => `<button type="button" class="sel-opt${o.v === val ? ' on' : ''}" role="option" data-v="${esc(o.v)}" aria-selected="${o.v === val}">${esc(o.l)}</button>`).join('')}
    </span>
  </span>`;
}
const SelectDrop = {
  bound: false,
  openDd: null,
  services(dd) {
    const inp = dd.querySelector('input[type="hidden"]');
    const btn = dd.querySelector('.sel-btn');
    const menu = dd.querySelector('.sel-dd-menu');
    const txt = dd.querySelector('.sel-btn-txt');
    return { inp, btn, menu, txt };
  },
  enhance(root) {
    if (!root || typeof root.querySelectorAll !== 'function') return;
    root.querySelectorAll('.sel-dd').forEach(dd => this.enhanceOne(dd));
  },
  enhanceOne(dd) {
    if (!dd || dd._selEnhanced) return;
    dd._selEnhanced = true;
    // 래퍼에도 .value 를 붙여 기존 <select> 코드가 그대로 동작하게 한다
    if (!('value' in dd)) {
      Object.defineProperty(dd, 'value', {
        get() { const i = dd.querySelector('input[type="hidden"]'); return i ? i.value : ''; },
        set(v) { SelectDrop.set(dd, String(v), true); },
        configurable: true
      });
    }
  },
  init() {
    if (this.bound) return; this.bound = true;
    document.addEventListener('click', (e) => {
      const t = e.target;
      if (!t || !t.closest) { this.closeAll(); return; }
      const opt = t.closest('.sel-opt');
      if (opt) { const dd = opt.closest('.sel-dd'); if (dd) { e.preventDefault(); this.set(dd, opt.dataset.v); } return; }
      const btn = t.closest('.sel-btn');
      if (btn) { const dd = btn.closest('.sel-dd'); if (dd) { e.preventDefault(); this.toggle(dd); } return; }
      if (!t.closest('.sel-dd')) this.closeAll();
    });
    document.addEventListener('keydown', (e) => {
      const open = document.querySelector('.sel-dd.open');
      if (open) {
        const opts = [...open.querySelectorAll('.sel-opt')];
        const ae = document.activeElement;
        const cur = (ae && ae.closest) ? ae.closest('.sel-opt') : null;
        if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); this.close(open, true); return; }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          if (!opts.length) return;
          const selIdx = opts.findIndex(o => o.getAttribute('aria-selected') === 'true');
          const curIdx = cur ? opts.indexOf(cur) : selIdx;
          const base = curIdx < 0 ? (e.key === 'ArrowDown' ? -1 : 0) : curIdx;
          const next = opts[(base + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length];
          if (next) next.focus();
          return;
        }
        if (e.key === 'Home') { e.preventDefault(); opts[0] && opts[0].focus(); return; }
        if (e.key === 'End') { e.preventDefault(); opts[opts.length - 1] && opts[opts.length - 1].focus(); return; }
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const pick = cur || open.querySelector('.sel-opt.on') || opts[0];
          if (pick) this.set(open, pick.dataset.v);
          return;
        }
        if (e.key === 'Tab') { this.close(open); return; }
        return;
      }
      // 닫혀 있을 때: 버튼에 포커스가 있고 ↑/↓ 를 누르면 연다 (Enter·Space 는 버튼 기본 클릭)
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const btn = (e.target && e.target.closest) ? e.target.closest('.sel-btn') : null;
        if (btn) { const dd = btn.closest('.sel-dd'); if (dd) { e.preventDefault(); this.toggle(dd); } }
      }
    });
    window.addEventListener('resize', () => { if (this.openDd) this.position(this.openDd); });
    document.addEventListener('scroll', () => { if (this.openDd) this.position(this.openDd); }, true);
  },
  // 열린 메뉴를 버튼에 붙이고, 화면 밖으로 넘치면 좌우·위아래를 자동으로 맞춘다 (position: fixed — 모달 .mbody 스크롤·overflow에 잘리지 않음)
  position(dd) {
    const { btn, menu } = this.services(dd);
    if (!btn || !menu || menu.hidden) return;
    const r = btn.getBoundingClientRect();
    const vw = window.innerWidth || document.documentElement.clientWidth;
    const vh = window.innerHeight || document.documentElement.clientHeight;
    menu.style.maxHeight = '';
    menu.style.left = '8px'; menu.style.top = '8px';
    const mw = menu.offsetWidth, mh = menu.offsetHeight;
    const left = Math.max(8, Math.min(r.left, vw - mw - 8));
    const below = vh - r.bottom - 8, above = r.top - 8;
    const up = mh > below && above > below;
    const avail = Math.max(60, (up ? above : below) - 4);
    menu.style.maxHeight = Math.round(avail) + 'px';
    const h = Math.min(mh, avail);
    menu.style.left = Math.round(left) + 'px';
    menu.style.top = Math.round(up ? Math.max(8, r.top - 4 - h) : Math.min(vh - 8 - h, r.bottom + 4)) + 'px';
    menu.classList.toggle('up', up);
  },
  toggle(dd) {
    if (!dd) return;
    const wasOpen = dd.classList.contains('open');
    this.closeAll();
    if (wasOpen) return;
    this.enhanceOne(dd);
    const { btn, menu } = this.services(dd);
    dd.classList.add('open');
    if (menu) menu.hidden = false;
    if (btn) btn.setAttribute('aria-expanded', 'true');
    this.position(dd);
    this.openDd = dd;
    const sel = dd.querySelector('.sel-opt.on') || dd.querySelector('.sel-opt');
    if (sel) setTimeout(() => { try { sel.focus({ preventScroll: true }); } catch (e) { } }, 0);
  },
  close(dd, focusBtn) {
    if (!dd) return;
    dd.classList.remove('open');
    const { btn, menu } = this.services(dd);
    if (menu) { menu.hidden = true; menu.style.maxHeight = ''; }
    if (btn) { btn.setAttribute('aria-expanded', 'false'); if (focusBtn) { try { btn.focus({ preventScroll: true }); } catch (e) { } } }
    if (this.openDd === dd) this.openDd = null;
  },
  closeAll(except) {
    document.querySelectorAll('.sel-dd.open').forEach(dd => { if (dd !== except) this.close(dd); });
  },
  set(dd, v, silent) {
    if (!dd) return;
    v = String(v);
    const { inp, btn, txt } = this.services(dd);
    const opts = [...dd.querySelectorAll('.sel-opt')];
    const target = opts.find(o => o.dataset.v === v);
    if (!target) return;
    const label = target.textContent;
    dd.dataset.value = v;
    if (inp && inp.value !== v) inp.value = v;
    if (txt) txt.textContent = label;
    if (btn) btn.setAttribute('aria-label', `${dd.dataset.aria || dd.dataset.label || '선택'}: ${label}`);
    opts.forEach(o => { const on = o === target; o.classList.toggle('on', on); o.setAttribute('aria-selected', on ? 'true' : 'false'); });
    if (!silent) {
      if (inp) {
        inp.dispatchEvent(new Event('change', { bubbles: true }));
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      }
      this.close(dd, true);
    }
  }
};
SelectDrop.init();

const UI = (() => {
  function toast(msg, ms = 2200) {
    const t = $('#toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms);
  }
  function delegate(el, ev, sel, fn) {
    el.addEventListener(ev, (e) => { const t = e.target.closest(sel); if (t && el.contains(t)) fn(e, t); });
  }
  // v1.2.67: center 옵션 — 아래에서 올라오는 시트 대신 화면 정중앙(가로·세로 가운데) 둥근 팝업 카드로 띄운다(빠른 입력 전용).
  // v1.2.89: backdropClose 옵션 — false면 바깥 배경(딤)을 눌러도 닫히지 않는다(설교 편집 창처럼 적던 내용을 지키는 창). 기본값 true.
  function modal({ title = '', body = '', wide = false, center = false, backdropClose = true, actions = null, onOpen, onClose }) {
    const back = document.createElement('div'); back.className = 'modal-back' + (center ? ' center-modal' : '');
    const mcls = ['modal', wide ? 'wide' : '', center ? 'center-modal' : ''].filter(Boolean).join(' ');
    back.innerHTML = `<div class="${mcls}" role="dialog" aria-modal="true"><div class="modal-head"><h3>${title}</h3><button class="mclose" type="button" aria-label="닫기">✕</button></div><div class="mbody">${body}</div><div class="actions"></div></div>`;
    const el = back.querySelector('.modal');
    let closed = false;
    const close = () => { if (closed) return; closed = true; back.remove(); document.removeEventListener('keydown', key); onClose && onClose(); };
    back._rnClose = close; // v1.2.38: 뒤로가기(Back)로 맨 위 모달을 닫을 수 있게 공개
    el.querySelector('.mclose').onclick = close;
    const acts = actions || [{ label: '닫기' }];
    acts.forEach(a => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ' + (a.cls || ''); b.textContent = a.label;
      b.onclick = async () => { if (a.onClick) { const r = await a.onClick(el, close); if (r === false) return; } close(); };
      el.querySelector('.actions').appendChild(b);
    });
    const key = (e) => {
      // v1.2.96: 모달이 겹쳐 있을 때(설교 편집 창 위에 '성경 본문 불러오기' 창 등)는 맨 위 모달만 ESC·Ctrl+Enter에 반응한다
      const backs = document.querySelectorAll('#modalRoot > .modal-back');
      if (backs.length && backs[backs.length - 1] !== back) return;
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { const p = el.querySelector('.actions .btn.dark, .actions .btn.accent'); p && p.click(); }
    };
    document.addEventListener('keydown', key);
    if (backdropClose) back.addEventListener('mousedown', (e) => { if (e.target === back) close(); });
    $('#modalRoot').appendChild(back);
    SelectDrop.enhance(el);
    onOpen && onOpen(el, close);
    const f = el.querySelector('input:not([type=checkbox]):not([type=date]):not([type=time]):not([type=hidden]),textarea,select');
    f && setTimeout(() => f.focus(), 40);
    return { el, close };
  }
  function confirm(msg, ok = '확인') {
    return new Promise(res => {
      let done = false;
      const m = modal({ title: '확인', body: `<p style="line-height:1.65">${msg}</p>`, actions: [{ label: '취소' }, { label: ok, cls: 'dark', onClick: () => { done = true; res(true); } }], onClose: () => { if (!done) res(false); } });
      return m;
    });
  }
  function prompt(title, value = '', placeholder = '', { type = 'text', min, max, step, multiline = false } = {}) {
    return new Promise(res => {
      let done = false;
      const field = multiline
        ? `<textarea id="pv" rows="3" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`
        : `<input type="${type}" id="pv" value="${esc(value)}" placeholder="${esc(placeholder)}" ${min != null ? `min="${min}"` : ''} ${max != null ? `max="${max}"` : ''} ${step != null ? `step="${step}"` : ''}>`;
      const m = modal({
        title, body: field,
        actions: [{ label: '취소' }, { label: '확인', cls: 'dark', onClick: (el) => { done = true; const v = el.querySelector('#pv').value.trim(); res(v); } }],
        onClose: () => { if (!done) res(null); }
      });
      const inp = m.el.querySelector('#pv');
      inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && (!multiline || !e.shiftKey)) { e.preventDefault(); done = true; res(inp.value.trim()); m.close(); } });
    });
  }
  // 아래에서 올라오는 동작 시트
  function sheet(title, items) {
    const back = document.createElement('div'); back.className = 'modal-back sheet-back';
    const el = document.createElement('div'); el.className = 'sheet';
    el.innerHTML = `<div class="sheet-title">${title || ''}</div>`;
    items.filter(Boolean).forEach(it => {
      if (it === '-') { el.appendChild(document.createElement('hr')); return; }
      const b = document.createElement('button'); b.type = 'button'; b.className = 'sheet-item ' + (it.cls || ''); b.innerHTML = it.label;
      b.onclick = () => { close(); it.onClick && it.onClick(); };
      el.appendChild(b);
    });
    const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'sheet-item cancel'; cancel.textContent = '취소';
    el.appendChild(cancel);
    back.appendChild(el);
    const close = () => { back.remove(); };
    back._rnClose = close; // v1.2.38: 뒤로가기(Back)로 동작 시트를 닫을 수 있게 공개
    cancel.onclick = close;
    back.addEventListener('click', (e) => { if (e.target === back) close(); });
    $('#modalRoot').appendChild(back);
    return { el, close };
  }
  // 간단한 입력 양식
  function form(fields) {
    return fields.map(f => {
      const v = f.value == null ? '' : f.value;
      let input;
      if (f.type === 'textarea') input = `<textarea name="${f.key}" rows="${f.rows || 4}" placeholder="${esc(f.ph || '')}">${esc(v)}</textarea>`;
      else if (f.type === 'select') input = selectDropdownHTML({ name: f.key, value: v, options: f.options, label: f.label || '', full: true });
      else if (f.type === 'priority') input = priDropdownHTML({ name: f.key, value: v, label: f.label || '우선순위', full: true });
      else if (f.type === 'checkbox') input = `<label class="checkrow"><input type="checkbox" name="${f.key}" ${v ? 'checked' : ''}> <span>${esc(f.text || '')}</span></label>`;
      else input = `<input type="${f.type || 'text'}" name="${f.key}" value="${esc(v)}" placeholder="${esc(f.ph || '')}">`;
      return `<label class="f">${esc(f.label || '')}</label>${input}`;
    }).join('');
  }
  function readForm(el) {
    const o = {};
    el.querySelectorAll('[name]').forEach(i => { o[i.name] = i.type === 'checkbox' ? i.checked : i.value.trim(); });
    return o;
  }
  function download(name, text, mime = 'application/json') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: mime + ';charset=utf-8' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    return name;
  }
  function pickFile(accept) {
    return new Promise(res => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = accept || '.json,.ics';
      i.style.position = 'fixed'; i.style.left = '-9999px';
      i.onchange = () => {
        const f = i.files[0]; if (!f) { res(null); i.remove(); return; }
        const r = new FileReader(); r.onload = () => { res(r.result); i.remove(); }; r.onerror = () => { res(null); i.remove(); };
        r.readAsText(f, 'utf-8');
      };
      document.body.appendChild(i); i.click();
    });
  }
  // v1.2.33: 파일을 바이트 그대로 읽기 (성경 TXT 인코딩 자동 판별: UTF-8 → EUC-KR/CP949) — { name, buffer } 반환
  function pickFileBuffer(accept) {
    return new Promise(res => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = accept || '.txt,text/plain';
      i.style.position = 'fixed'; i.style.left = '-9999px';
      i.onchange = () => {
        const f = i.files[0]; if (!f) { res(null); i.remove(); return; }
        const r = new FileReader();
        r.onload = () => { res({ name: f.name, buffer: r.result }); i.remove(); };
        r.onerror = () => { res(null); i.remove(); };
        r.readAsArrayBuffer(f);
      };
      document.body.appendChild(i); i.click();
    });
  }
  return { toast, delegate, modal, confirm, prompt, sheet, form, readForm, download, pickFile, pickFileBuffer, priDropdown: priDropdownHTML, selectDrop: selectDropdownHTML };
})();
