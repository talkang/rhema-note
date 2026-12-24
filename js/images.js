// 레마 노트 (모바일) — 이미지 자동 압축 첨부 (IndexedDB 분리 저장 · 썸네일 줄 · 라이트박스)
// v1.2.83: 할 일 · 회의 · 꿈에 사진·스크린샷·문서·그림을 붙일 수 있다.
// v1.2.86: 오늘 기록 · 회의 · 꿈에 사진을 붙인다 (할 일 첨부는 없앰 · 오늘 기록은 records[날짜].images).
//  - 실제 이미지 바이너리(Blob)는 글 데이터(localStorage · Google Drive 동기화 JSON)에 넣지 않고
//    IndexedDB('rhema-note-media' / object store 'images')에 따로 보관한다.
//    글 데이터에는 짧은 ID 배열(['img_...', ...])만 남긴다 (동기화 용량 폭증 방지).
//  - 붙일 때 긴 변 1280px 이하로 줄이고(원본이 작으면 확대하지 않음)
//    WebP(품질 0.78 → 220KB 넘으면 0.62로 한 번 더) → 지원 안 되면 JPEG(품질 0.80 · 흰 바탕)로 압축한다.
//  - GIF(움직임 보존)·작은 SVG·150KB 미만의 작은 PNG(글씨·도표)는 과하게 뭉개지지 않게 원본 그대로 둔다.
'use strict';

const PHOTO_SVG = '<svg class="ic-photo" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="8.7" cy="9.9" r="1.4"/><path d="M4.3 17.4l4.5-4.3 3.4 3.1 2.6-2.2 4.8 4.1"/></svg>';

const ImageStore = (() => {
  const DB_NAME = 'rhema-note-media';
  const DB_VERSION = 1;
  const STORE = 'images';
  const MAX_SIDE = 1280;          // 긴 변 최대 px
  const WEBP_Q = 0.78, WEBP_Q_LOW = 0.62, JPEG_Q = 0.80, JPEG_Q_LOW = 0.62;
  const TARGET_BYTES = 220 * 1024; // 220KB 넘으면 한 번 더 압축
  const KEEP_PNG_BYTES = 150 * 1024; // 작은 PNG(글씨·도표)는 원본 유지
  const KEEP_GIF_BYTES = 2 * 1024 * 1024;
  const KEEP_SVG_BYTES = 150 * 1024;

  let dbPromise = null;
  const urlCache = new Map();   // id -> ObjectURL
  const urlPending = new Map(); // id -> Promise<ObjectURL>
  const metaCache = new Map();  // id -> record

  function fmtBytes(n) {
    n = Math.max(0, Number(n) || 0);
    if (n < 1024) return n + 'B';
    if (n < 1024 * 1024) return Math.round(n / 1024) + 'KB';
    return (Math.round(n / 1024 / 102.4) / 10).toFixed(1) + 'MB';
  }

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB를 쓸 수 없습니다')); return; }
      let req;
      try { req = indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { reject(e); return; }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IndexedDB 열기 실패'));
    });
    dbPromise.catch(() => { dbPromise = null; });
    return dbPromise;
  }

  async function putRec(rec) {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction(STORE, 'readwrite');
      t.objectStore(STORE).put(rec);
      t.oncomplete = () => res(rec);
      t.onerror = () => rej(t.error || new Error('IndexedDB 저장 실패'));
      t.onabort = () => rej(t.error || new Error('IndexedDB 저장 중단'));
    });
  }
  async function getRec(id) {
    if (!id) return null;
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction(STORE, 'readonly');
      const r = t.objectStore(STORE).get(id);
      t.oncomplete = () => res(r.result || null);
      t.onerror = () => rej(t.error || new Error('IndexedDB 읽기 실패'));
    });
  }
  async function delRec(id) {
    const db = await open();
    return new Promise((res) => {
      const t = db.transaction(STORE, 'readwrite');
      t.objectStore(STORE).delete(id);
      t.oncomplete = () => res(true);
      t.onerror = () => res(false);
    });
  }
  async function allRecs() {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction(STORE, 'readonly');
      const r = t.objectStore(STORE).getAll();
      t.oncomplete = () => res(r.result || []);
      t.onerror = () => rej(t.error || new Error('IndexedDB 목록 실패'));
    });
  }

  // ── 자동 압축 ──
  let webpOk = null;
  function supportsWebp() {
    if (webpOk !== null) return webpOk;
    try {
      const c = document.createElement('canvas'); c.width = 2; c.height = 2;
      webpOk = c.toDataURL('image/webp').indexOf('data:image/webp') === 0;
    } catch (e) { webpOk = false; }
    return webpOk;
  }

  async function loadSource(file) {
    if (typeof createImageBitmap === 'function') {
      try {
        let bmp;
        try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
        catch (e1) { bmp = await createImageBitmap(file); }
        if (bmp && bmp.width && bmp.height) {
          return { src: bmp, w: bmp.width, h: bmp.height, close() { try { bmp.close && bmp.close(); } catch (e) { } } };
        }
      } catch (e) { /* <img> 로 다시 시도 */ }
    }
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = () => rej(new Error('이미지를 열 수 없습니다'));
        im.src = url;
      });
      const w = img.naturalWidth || img.width || 0, h = img.naturalHeight || img.height || 0;
      if (!w || !h) throw new Error('이미지 크기를 읽을 수 없습니다');
      return { src: img, w, h, close() { URL.revokeObjectURL(url); } };
    } catch (e) { URL.revokeObjectURL(url); throw e; }
  }

  async function keepOriginal(file, bytes, mime) {
    let w = 0, h = 0;
    try { const s = await loadSource(file); w = Math.round(s.w || 0); h = Math.round(s.h || 0); s.close(); } catch (e) { }
    return { blob: file, w, h, mime, bytes, origBytes: bytes, origW: w, origH: h };
  }

  async function compress(file) {
    const origBytes = file.size || 0;
    const type = String(file.type || '').toLowerCase();
    const name = String(file.name || '').toLowerCase();
    const isGif = type === 'image/gif' || /\.gif$/.test(name);
    const isSvg = type === 'image/svg+xml' || /\.svg$/.test(name);
    const isPng = type === 'image/png' || /\.png$/.test(name);

    // 움직이는 GIF·작은 벡터 SVG는 다시 그리면 특성이 사라지므로 원본 그대로
    if (isGif && origBytes <= KEEP_GIF_BYTES) return keepOriginal(file, origBytes, 'image/gif');
    if (isSvg && origBytes <= KEEP_SVG_BYTES) return keepOriginal(file, origBytes, 'image/svg+xml');

    const src = await loadSource(file);
    const ow = Math.max(0, Math.round(src.w || 0)), oh = Math.max(0, Math.round(src.h || 0));
    if (!ow || !oh) { src.close(); throw new Error('이미지 크기를 읽을 수 없습니다'); }
    const scale = Math.min(1, MAX_SIDE / Math.max(ow, oh));
    const w = Math.max(1, Math.round(ow * scale)), h = Math.max(1, Math.round(oh * scale));

    // 이미 작은 PNG(글씨·도표·스크린샷, 150KB 미만 · 크기 제한 안)는 글자가 뭉개지지 않게 원본 그대로
    if (isPng && origBytes < KEEP_PNG_BYTES && scale === 1) {
      src.close();
      return { blob: file, w: ow, h: oh, mime: 'image/png', bytes: origBytes, origBytes, origW: ow, origH: oh };
    }

    const encode = async (mime, q, bg) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) return null;
      if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h); } // 투명 PNG가 JPEG에서 까맣게 되지 않게 흰 바탕
      ctx.imageSmoothingEnabled = true;
      try { ctx.imageSmoothingQuality = 'high'; } catch (e) { }
      ctx.drawImage(src.src, 0, 0, w, h);
      const blob = await new Promise(res => { try { c.toBlob(b => res(b), mime, q); } catch (e) { res(null); } });
      if (!blob) return null;
      if (mime === 'image/webp' && blob.type && blob.type !== 'image/webp') return null; // WebP 인코딩 미지원
      return blob;
    };

    let best = null, bestMime = '';
    if (supportsWebp()) {
      let b = await encode('image/webp', WEBP_Q, null);
      if (b) {
        if (b.size > TARGET_BYTES) { const low = await encode('image/webp', WEBP_Q_LOW, null); if (low && low.size < b.size) b = low; }
        best = b; bestMime = 'image/webp';
      }
    }
    if (!best) {
      let b = await encode('image/jpeg', JPEG_Q, '#ffffff');
      if (b) {
        if (b.size > TARGET_BYTES) { const low = await encode('image/jpeg', JPEG_Q_LOW, '#ffffff'); if (low && low.size < b.size) b = low; }
        best = b; bestMime = 'image/jpeg';
      }
    }
    src.close();
    if (!best) throw new Error('이미지를 압축하지 못했습니다');

    // 원본이 이미 더 작고 크기 제한 안이면 원본 유지 (브라우저가 보여 줄 수 있는 일반 형식만)
    if (scale === 1 && origBytes > 0 && origBytes <= best.size && /^image\/(jpeg|png|webp|gif|bmp)$/.test(type)) {
      return { blob: file, w: ow, h: oh, mime: type, bytes: origBytes, origBytes, origW: ow, origH: oh };
    }
    return { blob: best, w, h, mime: bestMime, bytes: best.size, origBytes, origW: ow, origH: oh };
  }

  // 파일 1장 → 자동 압축 → IndexedDB 저장 → { id, w, h, bytes, mime, origBytes, origW, origH }
  async function add(file) {
    if (!file) throw new Error('파일이 없습니다');
    const okType = /^image\//.test(String(file.type || '').toLowerCase()) || /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(String(file.name || ''));
    if (!okType) throw new Error('이미지 파일이 아닙니다');
    const out = await compress(file);
    const id = 'img_' + uid();
    const rec = { id, blob: out.blob, w: out.w, h: out.h, mime: out.mime, bytes: out.bytes, createdAt: Date.now() };
    await putRec(rec);
    metaCache.set(id, rec);
    return { id, w: out.w, h: out.h, bytes: out.bytes, mime: out.mime, origBytes: out.origBytes, origW: out.origW, origH: out.origH };
  }

  // ObjectURL 캐시 (메모리 누수 방지 — 같은 이미지는 같은 URL 재사용)
  function getUrl(id) {
    if (!id) return Promise.resolve(null);
    if (urlCache.has(id)) return Promise.resolve(urlCache.get(id));
    if (urlPending.has(id)) return urlPending.get(id);
    const p = (async () => {
      const rec = await getRec(id);
      if (!rec || !rec.blob) return null;
      metaCache.set(id, rec);
      let url = urlCache.get(id);
      if (!url) { url = URL.createObjectURL(rec.blob); urlCache.set(id, url); }
      return url;
    })().catch(() => null).finally(() => urlPending.delete(id));
    urlPending.set(id, p);
    return p;
  }
  function revoke(id) {
    if (urlCache.has(id)) { try { URL.revokeObjectURL(urlCache.get(id)); } catch (e) { } urlCache.delete(id); }
    metaCache.delete(id);
  }
  async function meta(id) {
    if (!id) return null;
    if (metaCache.has(id)) return metaCache.get(id);
    try { const rec = await getRec(id); if (rec) metaCache.set(id, rec); return rec; } catch (e) { return null; }
  }
  async function del(id) {
    if (!id) return;
    revoke(id);
    try { await delRec(id); } catch (e) { }
  }
  async function delMany(ids) {
    const list = [...new Set((ids || []).filter(Boolean))];
    if (!list.length) return;
    list.forEach(revoke);
    try {
      const db = await open();
      await new Promise((res) => {
        const t = db.transaction(STORE, 'readwrite');
        const st = t.objectStore(STORE);
        list.forEach(id => st.delete(id));
        t.oncomplete = () => res(true);
        t.onerror = () => res(false);
        t.onabort = () => res(false);
      });
    } catch (e) { }
  }
  async function stats() {
    try {
      const all = await allRecs();
      return { count: all.length, totalBytes: all.reduce((a, r) => a + (Number(r.bytes) || (r.blob && r.blob.size) || 0), 0) };
    } catch (e) { return { count: 0, totalBytes: 0 }; }
  }

  return { DB_NAME, DB_VERSION, STORE, MAX_SIDE, add, getUrl, getRecord: getRec, meta, del, delMany, stats, formatBytes: fmtBytes, _compress: compress };
})();

// ── 이미지 UI (썸네일 가로 줄 · 추가 버튼 · 크게 보기 라이트박스) ──
// ownerKey 하나가 이미지 ID 배열 하나(예: day:YYYY-MM-DD[records[날짜].images] · meeting.images · dream.images · 꿈 초안)를 가리킨다.
// 이미지 추가/삭제는 그 배열을 제자리에서 바꾸고 화면의 썸네일 줄을 다시 그린다.
const ImageUI = (() => {
  const reg = new Map(); // ownerKey -> { ids, hooks, edit }
  const FMT = ImageStore.formatBytes;

  function bind(key, ids, hooks) {
    const prev = reg.get(key);
    reg.set(key, { ids: Array.isArray(ids) ? ids : [], hooks: hooks || (prev ? prev.hooks : {}), edit: prev ? prev.edit !== false : true });
    return key;
  }
  function unbind(key) { reg.delete(key); }

  function thumbHtml(ids, key, edit) {
    return ids.map(id => `<span class="img-thumb" data-img-id="${esc(id)}" title="눌러서 크게 보기"><img data-img-id="${esc(id)}" alt="첨부 이미지" draggable="false">${edit ? `<button type="button" class="img-x" data-img-del="${esc(id)}" data-owner="${esc(key)}" aria-label="이미지 지우기">×</button>` : ''}</span>`).join('');
  }
  function innerHtml(key) {
    const e = reg.get(key); if (!e) return '';
    const edit = e.edit !== false;
    return thumbHtml(e.ids, key, edit) + (edit
      ? `<button type="button" class="img-add" data-img-add data-owner="${esc(key)}" aria-label="이미지 추가">${PHOTO_SVG}<span>이미지 추가</span></button><input type="file" class="img-file" accept="image/*" multiple aria-label="이미지 추가" tabindex="-1">`
      : '');
  }

  // 편집 가능한 썸네일 줄 (썸네일 + 삭제 × + '이미지 추가' 버튼)
  function stripHtml(ids, ownerKey, opts) {
    const prev = reg.get(ownerKey);
    reg.set(ownerKey, { ids: Array.isArray(ids) ? ids : [], hooks: (opts && opts.hooks) || (prev ? prev.hooks : {}), edit: true });
    return `<div class="img-strip" data-img-owner="${esc(ownerKey)}">${innerHtml(ownerKey)}</div>`;
  }
  // 보기 전용 썸네일 줄 (꿈 목록 카드 · 읽기 창 — 누르면 크게 보기)
  function galleryHtml(ids, ownerKey) {
    reg.set(ownerKey, { ids: Array.isArray(ids) ? ids : [], hooks: {}, edit: false });
    return `<div class="img-gallery" data-img-owner="${esc(ownerKey)}">${innerHtml(ownerKey)}</div>`;
  }

  function fillOne(img) {
    if (!img || img.dataset.imgReady) return;
    img.dataset.imgReady = '1';
    const id = img.dataset.imgId;
    ImageStore.getUrl(id).then(url => {
      if (url) img.src = url;
      else { const t = img.closest('.img-thumb'); if (t) t.classList.add('missing'); }
    }).catch(() => { const t = img.closest('.img-thumb'); if (t) t.classList.add('missing'); });
  }
  function fill(root) {
    if (!root) return;
    if (root.matches && root.matches('img[data-img-id]')) { fillOne(root); return; }
    if (!root.querySelectorAll) return;
    root.querySelectorAll('img[data-img-id]:not([data-img-ready])').forEach(fillOne);
  }
  if (typeof MutationObserver !== 'undefined') {
    const mo = new MutationObserver((muts) => {
      for (const m of muts) for (const n of m.addedNodes) {
        if (!n || n.nodeType !== 1) continue;
        if (n.matches && n.matches('img[data-img-id]')) fillOne(n);
        else if (n.querySelectorAll) n.querySelectorAll('img[data-img-id]:not([data-img-ready])').forEach(fillOne);
      }
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }

  function refresh(key) {
    document.querySelectorAll('.img-strip, .img-gallery').forEach(box => {
      if (box.dataset.imgOwner === key) { box.innerHTML = innerHtml(key); fill(box); }
    });
  }

  async function removeId(key, id) {
    const e = reg.get(key); if (!e) return;
    if (e.hooks.del) await e.hooks.del(id);
    else { const i = e.ids.indexOf(id); if (i >= 0) e.ids.splice(i, 1); await ImageStore.del(id); }
    refresh(key);
    if (e.hooks.changed) e.hooks.changed();
  }

  async function handleFiles(key, files) {
    const e = reg.get(key); if (!e) return 0;
    const list = [...(files || [])].filter(f => f && (/^image\//.test(String(f.type || '').toLowerCase()) || /\.(png|jpe?g|gif|webp|svg|bmp)$/i.test(String(f.name || ''))));
    if (!list.length) { if (typeof UI !== 'undefined') UI.toast('이미지 파일을 골라 주세요'); return 0; }
    if (typeof UI !== 'undefined') UI.toast('이미지를 줄이는 중…', 1500);
    let ok = 0, fail = 0, from = 0, to = 0, last = null;
    for (const f of list) {
      try {
        const r = await ImageStore.add(f);
        e.ids.push(r.id);
        if (e.hooks.added) e.hooks.added(r.id, r);
        ok++; from += r.origBytes || 0; to += r.bytes || 0; last = r;
      } catch (err) { fail++; console.warn('이미지 추가 실패', err); }
    }
    refresh(key);
    if (e.hooks.changed) e.hooks.changed();
    if (typeof UI !== 'undefined') {
      if (ok) {
        const dim = (ok === 1 && last) ? ` · ${last.w}×${last.h}` : '';
        UI.toast(`사진 ${ok}장 추가 (${FMT(from)} → ${FMT(to)})${dim}`, 2800);
      }
      if (fail) UI.toast(`이미지 ${fail}개는 추가하지 못했습니다`, 2800);
    }
    return ok;
  }

  // 크게 보기 — 어두운 오버레이 정중앙, 원본 비율 그대로 · 우상단 ✕ · 배경 누르면 닫기 · 크기/용량 표시
  let lb = null;
  function closeLightbox() {
    if (lb && typeof lb._rnClose === 'function') lb._rnClose();
    else { document.querySelectorAll('.img-lightbox').forEach(x => x.remove()); lb = null; }
  }
  async function openLightbox(ids, startId) {
    ids = (ids || []).filter(Boolean);
    if (!ids.length) return;
    closeLightbox();
    let idx = Math.max(0, ids.indexOf(startId));
    const back = document.createElement('div');
    back.className = 'img-lightbox';
    back.setAttribute('role', 'dialog'); back.setAttribute('aria-modal', 'true'); back.setAttribute('aria-label', '이미지 크게 보기');
    back.innerHTML = `<button type="button" class="img-lb-x" aria-label="닫기">✕</button>
      <div class="img-lb-stage"><img class="img-lb-img" alt="첨부 이미지"></div>
      <div class="img-lb-cap"></div>`;
    const img = back.querySelector('.img-lb-img');
    const cap = back.querySelector('.img-lb-cap');
    const stage = back.querySelector('.img-lb-stage');
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      else if (e.key === 'ArrowRight' && ids.length > 1) { idx = (idx + 1) % ids.length; show(); }
      else if (e.key === 'ArrowLeft' && ids.length > 1) { idx = (idx - 1 + ids.length) % ids.length; show(); }
    };
    const close = () => { if (lb === back) lb = null; document.removeEventListener('keydown', onKey); back.remove(); };
    back._rnClose = close;
    const show = async () => {
      const id = ids[idx];
      const url = await ImageStore.getUrl(id).catch(() => null);
      const rec = await ImageStore.meta(id).catch(() => null);
      if (url) img.src = url;
      const parts = [];
      if (rec) {
        if (rec.w && rec.h) parts.push(`${rec.w}×${rec.h}`);
        parts.push(FMT(rec.bytes || (rec.blob && rec.blob.size) || 0));
      }
      if (ids.length > 1) parts.push(`${idx + 1} / ${ids.length}`);
      cap.textContent = parts.join(' · ');
    };
    back.querySelector('.img-lb-x').addEventListener('click', close);
    back.addEventListener('click', (e) => { if (e.target === back || e.target === stage) close(); });
    document.addEventListener('keydown', onKey);
    const host = document.getElementById('modalRoot') || document.body;
    host.appendChild(back);
    lb = back;
    show();
  }

  // 위임 이벤트 — 썸네일 누르면 크게 보기 · × 누르면 삭제 · '이미지 추가' 누르면 파일 고르기
  document.addEventListener('change', (e) => {
    const inp = e.target && e.target.closest ? e.target.closest('.img-file') : null;
    if (!inp) return;
    const box = inp.closest('[data-img-owner]'); if (!box) return;
    const files = inp.files ? [...inp.files] : [];
    inp.value = '';
    if (files.length) handleFiles(box.dataset.imgOwner, files);
  });
  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    const delBtn = t.closest('[data-img-del]');
    if (delBtn) { e.preventDefault(); e.stopPropagation(); removeId(delBtn.dataset.owner, delBtn.dataset.imgDel); return; }
    if (t.closest('[data-img-add]')) {
      e.preventDefault();
      const box = t.closest('[data-img-owner]');
      const inp = box && box.querySelector('.img-file');
      if (inp) inp.click();
      return;
    }
    const th = t.closest('.img-thumb');
    if (th) {
      e.preventDefault();
      const box = th.closest('[data-img-owner]'); if (!box) return;
      const entry = reg.get(box.dataset.imgOwner);
      openLightbox(entry ? entry.ids : [th.dataset.imgId], th.dataset.imgId);
    }
  });

  return { bind, unbind, stripHtml, galleryHtml, refresh, fill, openLightbox, closeLightbox, handleFiles, removeId, _reg: reg };
})();
