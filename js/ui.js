// 레마 노트 (모바일) - 화면 도우미 (알림·모달·시트·양식)
'use strict';

// ── 할 일 우선순위 A·B·C 커스텀 드롭다운 (v1.2.36) ──
// 크롬 기본 검정 <select> 대신 앱 테마(버튼색·다크)에 맞춘 팝오버 메뉴를 연다.
// 버튼에는 지금 우선순위를 간결히 `B ▾`로 보여 주고, 누르면 `A · 매우중요` / `B · 중요` / `C · 보통`
// 세 항목이 열린다. 바깥 탭 · ESC · 항목 선택 시 닫히고, 위·아래 화살표 · Home/End · Enter/Space 키로도 고를 수 있다.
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
    <button type="button" class="pri-btn" aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(lbl)}: ${priLabelOf(val)}" title="${priLabelOf(val)}"><span class="pri-btn-txt">${val} <i class="pri-caret" aria-hidden="true">▾</i></span></button>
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
    const txt = dd.querySelector('.pri-btn-txt'); if (txt) txt.innerHTML = `${v} <i class="pri-caret" aria-hidden="true">▾</i>`;
    const lbl = dd.dataset.label || '우선순위';
    const btn = dd.querySelector('.pri-btn'); if (btn) { btn.setAttribute('aria-label', `${lbl}: ${priLabelOf(v)}`); btn.title = priLabelOf(v); }
    dd.querySelectorAll('.pri-opt').forEach(o => { const on = o.dataset.v === v; o.classList.toggle('on', on); o.setAttribute('aria-selected', on ? 'true' : 'false'); });
    this.close(dd, true);
  }
};
PriDrop.init();

const UI = (() => {
  function toast(msg, ms = 2200) {
    const t = $('#toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), ms);
  }
  function delegate(el, ev, sel, fn) {
    el.addEventListener(ev, (e) => { const t = e.target.closest(sel); if (t && el.contains(t)) fn(e, t); });
  }
  function modal({ title = '', body = '', wide = false, actions = null, onOpen, onClose }) {
    const back = document.createElement('div'); back.className = 'modal-back';
    back.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><div class="modal-head"><h3>${title}</h3><button class="mclose" type="button" aria-label="닫기">✕</button></div><div class="mbody">${body}</div><div class="actions"></div></div>`;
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
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { const p = el.querySelector('.actions .btn.dark, .actions .btn.accent'); p && p.click(); }
    };
    document.addEventListener('keydown', key);
    back.addEventListener('mousedown', (e) => { if (e.target === back) close(); });
    $('#modalRoot').appendChild(back);
    onOpen && onOpen(el, close);
    const f = el.querySelector('input:not([type=checkbox]):not([type=date]):not([type=time]),textarea,select');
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
      else if (f.type === 'select') input = `<select name="${f.key}">${f.options.map(o => { const [ov, ol] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(ov)}" ${String(ov) === String(v) ? 'selected' : ''}>${esc(ol)}</option>`; }).join('')}</select>`;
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
  return { toast, delegate, modal, confirm, prompt, sheet, form, readForm, download, pickFile, pickFileBuffer, priDropdown: priDropdownHTML };
})();
