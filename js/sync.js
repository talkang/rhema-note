// 레마 노트 (모바일) - 구글 드라이브 자동 동기화 (공유·배포용: 동기화 서버 연결 없음)
// 이 배포판에는 개인 동기화 서버 주소와 토큰이 비어 있어, 어떤 동기화 요청도 보내지 않는다.
// 모든 자료는 이 기기의 브라우저(localStorage)에만 저장되며 JSON 백업으로 옮길 수 있다.
'use strict';

const Sync = (() => {
  const URL = '';
  const TOKEN = '';
  const PUSH_DELAY = 1500;   // 저장 후 1.5초 디바운스로 자동 올리기
  const TIMEOUT = 25000;

  let pushTimer = null, busy = false, pendingPush = false;
  // 상태: 'idle'(아직 확인 전) | 'syncing' | 'ok' | 'offline' | 'error'
  const st = { status: 'idle', lastAt: 0, error: '' };
  const subs = [];
  const onChange = (fn) => subs.push(fn);
  const emit = () => subs.forEach(fn => { try { fn(); } catch (e) { } });
  const online = () => navigator.onLine !== false;
  const clock2 = (n) => String(n).padStart(2, '0');

  // Apps Script 웹 앱 요청 — CORS preflight를 피하려고 POST 본문은 text/plain으로 보낸다
  function request(body) {
    if (!URL || !TOKEN) return Promise.reject(new Error('동기화가 설정되지 않았습니다'));
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT);
    const init = { method: body ? 'POST' : 'GET', cache: 'no-store', redirect: 'follow', signal: ctrl.signal };
    if (body) { init.headers = { 'Content-Type': 'text/plain;charset=utf-8' }; init.body = JSON.stringify(body); }
    const url = body ? URL : URL + '?token=' + encodeURIComponent(TOKEN) + '&_=' + Date.now();
    return fetch(url, init)
      .then((res) => { if (!res.ok) throw new Error('HTTP ' + res.status); return res.text(); })
      .then((text) => {
        let obj = null;
        try { obj = JSON.parse(text); } catch (e) { throw new Error('응답을 읽지 못했습니다'); }
        if (!obj || obj.ok === false) throw new Error((obj && obj.error) || 'server error');
        return obj;
      })
      .finally(() => clearTimeout(timer));
  }

  function fail(err) {
    st.status = online() ? 'error' : 'offline';
    st.error = online() ? String((err && err.message) || err || '') : '';
  }

  // 올리기: 로컬 자료를 드라이브에 저장. 서버가 더 새로우면 덮어쓰지 않고 그 자료를 받아들인다.
  async function doPush(force) {
    if (!URL || !TOKEN) return { disabled: true };
    if (busy) { pendingPush = true; return { skipped: true }; }
    if (!online()) { st.status = 'offline'; st.error = ''; emit(); return { offline: true }; }
    busy = true; st.status = 'syncing'; st.error = ''; emit();
    const sentAt = Store.beginPush();
    try {
      const res = await request({ token: TOKEN, updatedAt: sentAt, data: Store.s, force: !!force });
      if (res.conflict && res.data) {
        Store.applyRemote(res.data, res.updatedAt);
        st.status = 'ok'; st.lastAt = Date.now(); st.error = '';
        return { applied: true, updatedAt: res.updatedAt };
      }
      Store.markSynced(Number(res.updatedAt) || sentAt, sentAt);
      st.status = 'ok'; st.lastAt = Date.now(); st.error = '';
      return { pushed: true, updatedAt: Number(res.updatedAt) || sentAt };
    } catch (err) {
      fail(err);
      return { error: st.error || 'offline' };
    } finally {
      busy = false; emit();
      if (pendingPush) {
        pendingPush = false;
        if (Store.getSyncMeta().dirty) schedulePush();
      }
    }
  }

  // 당겨오기(자동): 서버와 견주어 — 이 기기가 비었거나 서버가 더 새로우면 서버 자료를 반영,
  // 로컬에 기록이 있고 서버가 비었거나 로컬이 더 새로우면(또는 아직 못 올린 변경이 있으면) 올린다.
  async function pull() {
    if (!URL || !TOKEN) return { disabled: true };
    if (busy) return { skipped: true };
    if (!online()) { st.status = 'offline'; st.error = ''; emit(); return { offline: true }; }
    busy = true; st.status = 'syncing'; st.error = ''; emit();
    let needPush = false;
    try {
      const server = await request(null);
      const serverAt = Number(server.updatedAt) || 0;
      const hasServer = !!server.data;
      const meta = Store.getSyncMeta();
      const count = Store.userRecordCount();

      // 1) 서버에 자료가 있고 → 이 기기가 초기 상태(사용자 기록 0건)이거나, 서버가 더 새롭고 로컬에 안 올린 변경이 없으면 서버 자료를 반영
      if (hasServer && (count === 0 || (serverAt > meta.updatedAt && !meta.dirty && meta.updatedAt > 0))) {
        Store.applyRemote(server.data, serverAt);
        st.status = 'ok'; st.lastAt = Date.now(); st.error = '';
        return { applied: true, updatedAt: serverAt };
      }
      // 2) 로컬에 사용자 기록이 있고 → 서버가 비었거나, 로컬이 더 새롭거나, 아직 못 올린 변경(dirty)이 있으면 올린다
      if (count > 0 && (serverAt === 0 || !meta.updatedAt || meta.updatedAt > serverAt || meta.dirty)) {
        needPush = true;
      } else {
        st.status = 'ok'; st.lastAt = Date.now(); st.error = '';
        return { checked: true, updatedAt: serverAt };
      }
    } catch (err) {
      fail(err);
      return { error: st.error || 'offline' };
    } finally {
      busy = false; emit();
    }
    if (needPush) return doPush(false);
    return { checked: true };
  }

  async function fetchServer() {
    if (!URL || !TOKEN) return { error: '동기화가 설정되지 않았습니다' };
    if (!online()) return { error: 'offline' };
    try {
      const server = await request(null);
      return { data: server.data || null, updatedAt: Number(server.updatedAt) || 0 };
    } catch (err) { return { error: String((err && err.message) || err) }; }
  }

  function schedulePush() {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => { pushTimer = null; doPush(false); }, PUSH_DELAY);
  }

  function relTime(ts) {
    const sec = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (sec < 60) return '방금 동기화됨';
    if (sec < 3600) return (sec < 120 ? 1 : Math.round(sec / 60)) + '분 전 동기화됨';
    const d = new Date(ts), now = new Date();
    const hm = clock2(d.getHours()) + ':' + clock2(d.getMinutes());
    if (d.toDateString() === now.toDateString()) return hm + ' 동기화됨';
    return `${d.getMonth() + 1}/${d.getDate()} ${hm} 동기화됨`;
  }

  function statusState() {
    if (!URL || !TOKEN) return 'idle';
    if (!online() || st.status === 'offline') return 'offline';
    if (st.status === 'syncing') return 'syncing';
    if (st.status === 'error') return 'error';
    if (st.status === 'ok') return 'ok';
    return 'idle';
  }

  function statusText() {
    if (!URL || !TOKEN) return '자동 동기화 꺼짐';
    const meta = Store.getSyncMeta();
    const s = statusState();
    if (s === 'offline') return meta.dirty ? '오프라인 대기 · 온라인이 되면 올립니다' : '오프라인 대기';
    if (s === 'syncing') return '동기화 중...';
    if (s === 'error') return '자동 동기화 켜짐 · 연결을 다시 시도합니다';
    if (s === 'ok' && st.lastAt) return '자동 동기화 켜짐 · ' + relTime(st.lastAt) + (meta.dirty ? ' · 변경 사항 올리는 중…' : '');
    return meta.dirty ? '자동 동기화 켜짐 · 변경 사항 올리는 중…' : '자동 동기화 켜짐';
  }

  function init() {
    if (!URL || !TOKEN) return;
    window.addEventListener('online', () => { pull(); });
    window.addEventListener('offline', () => { st.status = 'offline'; emit(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pull(); });
    pull();
    // '방금 동기화됨' 같은 상대 시간 표시를 1분마다 갱신
    setInterval(() => { if (st.status === 'ok') emit(); }, 60000);
  }

  const available = () => !!(URL && TOKEN);
  return { init, pull, schedulePush, fetchServer, statusText, statusState, onChange, available };
})();
