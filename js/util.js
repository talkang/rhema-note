// 레마 노트 (모바일) - 날짜·음력·교회력·빠른입력·iCal 해석
'use strict';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const DOW = ['주', '월', '화', '수', '목', '금', '토']; // v1.2.67: 요일 표기 — 일요일은 '주일', 한 글자 '일'은 '주' (날짜 단위 '일'과 무관)

// ── 날짜 ──
const D = {
  key(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; },
  parse(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); },
  today() { return D.key(new Date()); },
  add(k, n) { const d = D.parse(k); d.setDate(d.getDate() + n); return D.key(d); },
  diff(a, b) { return Math.round((D.parse(a) - D.parse(b)) / 864e5); },
  dow(k) { return D.parse(k).getDay(); },
  dowName(i) { return i === 0 ? '주일' : DOW[i] + '요일'; }, // v1.2.67: 일요일 → 주일
  weekStart(k) { return D.add(k, -D.dow(k)); }, // 일요일 시작
  monthStart(k) { return k.slice(0, 8) + '01'; },
  daysInMonth(y, m) { return new Date(y, m, 0).getDate(); },
  dayOfYear(k) { const d = D.parse(k); return D.diff(k, `${d.getFullYear()}-01-01`) + 1; },
  daysInYear(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365; },
  label(k) { const d = D.parse(k); return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${DOW[d.getDay()]})`; },
  short(k) { const d = D.parse(k); return `${d.getMonth() + 1}/${d.getDate()}(${DOW[d.getDay()]})`; },
  isoWeek(k) { const d = D.parse(k); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return Math.ceil(((t - y0) / 864e5 + 1) / 7); } // v1.2.74: 주차 표시(미니 달력·달력 주간 머리·주간 체크표)는 교회력 기준 churchWeekNum(views-today.js · 매년 1월 첫째 주일 = 1주차 · 주일 기준)으로 통일 — isoWeek은 더 이상 쓰지 않는다(호환용 유지)
};

// ── 음력 (브라우저에 들어있는 한국 음력 달력 사용) ──
const Lunar = (() => {
  let fmt = null;
  try { fmt = new Intl.DateTimeFormat('ko-KR-u-ca-dangi', { month: 'numeric', day: 'numeric' }); } catch { }
  const cache = new Map();
  function of(k) {
    if (cache.has(k)) return cache.get(k);
    let r = null;
    if (fmt) {
      try {
        const parts = fmt.formatToParts(D.parse(k));
        const mp = parts.find(p => p.type === 'month'); const m = (mp && mp.value) || '';
        const dp = parts.find(p => p.type === 'day'); const d = (dp && dp.value) || '';
        const leap = /윤|bis|leap/i.test(m);
        r = { m: parseInt(m.replace(/\D/g, ''), 10), d: parseInt(d.replace(/\D/g, ''), 10), leap };
      } catch { r = null; }
    }
    cache.set(k, r); return r;
  }
  // 그 해 양력 날짜 가운데 음력 m월 d일인 날
  const yearMap = new Map();
  function toSolar(y, m, d) {
    const id = `${y}`;
    if (!yearMap.has(id)) {
      const map = {}; let k = `${y}-01-01`;
      for (let i = 0; i < D.daysInYear(y); i++) { const l = of(k); if (l && !l.leap) map[`${l.m}-${l.d}`] = map[`${l.m}-${l.d}`] || k; k = D.add(k, 1); }
      yearMap.set(id, map);
    }
    return yearMap.get(id)[`${m}-${d}`] || null;
  }
  return { of, toSolar, label(k) { const l = of(k); return l ? `음력 ${l.leap ? '윤' : ''}${l.m}월 ${l.d}일` : ''; } };
})();

// ── 공휴일·교회력 ──
const Calendar = (() => {
  const cache = new Map();
  function easter(y) { // 그레고리력 부활절 (Meeus)
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3),
      h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451),
      month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return `${y}-${pad(month)}-${pad(day)}`;
  }
  function nthSunday(y, m, n) { let k = `${y}-${pad(m)}-01`; while (D.dow(k) !== 0) k = D.add(k, 1); return D.add(k, 7 * (n - 1)); }
  function build(y) {
    const hol = {}, church = {};
    const H = (k, n) => { if (k) (hol[k] = hol[k] || []).push(n); };
    const C = (k, n) => { if (k) (church[k] = church[k] || []).push(n); };
    H(`${y}-01-01`, '신정'); H(`${y}-03-01`, '삼일절'); H(`${y}-05-05`, '어린이날'); H(`${y}-06-06`, '현충일');
    H(`${y}-08-15`, '광복절'); H(`${y}-10-03`, '개천절'); H(`${y}-10-09`, '한글날'); H(`${y}-12-25`, '성탄절');
    const seol = Lunar.toSolar(y, 1, 1); if (seol) { H(D.add(seol, -1), '설날 연휴'); H(seol, '설날'); H(D.add(seol, 1), '설날 연휴'); }
    const chu = Lunar.toSolar(y, 8, 15); if (chu) { H(D.add(chu, -1), '추석 연휴'); H(chu, '추석'); H(D.add(chu, 1), '추석 연휴'); }
    const bud = Lunar.toSolar(y, 4, 8); if (bud) H(bud, '부처님오신날');
    // 대체공휴일: 설·추석 연휴가 일요일과 겹치거나, 국경일·어린이날·부처님오신날·성탄절이 주말·다른 공휴일과 겹치면 다음 평일
    const isOff = (k) => D.dow(k) === 0 || D.dow(k) === 6 || hol[k];
    for (const base of [seol, chu]) {
      if (!base) continue;
      const days = [-1, 0, 1].map(o => D.add(base, o));
      if (days.some(k => D.dow(k) === 0 || hol[k].length > 1)) { let k = D.add(base, 2); while (isOff(k)) k = D.add(k, 1); H(k, '대체공휴일'); }
    }
    const done = new Set([seol, chu].filter(Boolean).flatMap(b => [-1, 0, 1].map(o => D.add(b, o)))); // 겹친 날은 대체공휴일 하루만
    for (const k of [`${y}-03-01`, `${y}-05-05`, `${y}-08-15`, `${y}-10-03`, `${y}-10-09`, `${y}-12-25`, bud]) {
      if (!k || done.has(k)) continue; done.add(k);
      if ((D.dow(k) === 0 || D.dow(k) === 6 || hol[k].length > 1)) H((() => { let n = D.add(k, 1); while (isOff(n)) n = D.add(n, 1); return n; })(), '대체공휴일');
    }
    // 교회력
    const e = easter(y);
    C(D.add(e, -46), '재의 수요일 (사순절 시작)'); C(D.add(e, -7), '종려주일'); C(D.add(e, -3), '세족 목요일'); C(D.add(e, -2), '성금요일');
    C(e, '부활주일'); C(D.add(e, 39), '주님 승천일'); C(D.add(e, 49), '성령강림주일'); C(D.add(e, 56), '삼위일체주일');
    C(`${y}-01-06`, '주현절'); C(nthSunday(y, 7, 1), '맥추감사주일'); C(nthSunday(y, 11, 3), '추수감사주일');
    const xmas = `${y}-12-25`; let adv = D.add(xmas, -1); while (D.dow(adv) !== 0) adv = D.add(adv, -1); adv = D.add(adv, -21);
    for (let i = 0; i < 4; i++) C(D.add(adv, 7 * i), `대림절 ${i + 1}주`);
    C(`${y}-12-24`, '성탄 전야'); C(xmas, '성탄절'); C(`${y}-12-31`, '송구영신예배');
    C(nthSunday(y, 5, 1), '어린이주일'); C(nthSunday(y, 5, 2), '어버이주일');
    C(`${y}-10-31`, '종교개혁기념일');
    return { hol, church, easter: e, adv };
  }
  function year(y) { if (!cache.has(y)) cache.set(y, build(y)); return cache.get(y); }
  function season(k) {
    const y = +k.slice(0, 4), cur = year(y);
    const e = cur.easter;
    if (k >= cur.adv && k < `${y}-12-25`) return '대림절';
    if (k >= `${y}-12-25` || k < `${y}-01-06`) return '성탄절';
    if (k >= D.add(e, -46) && k < D.add(e, -7)) return '사순절';
    if (k >= D.add(e, -7) && k < e) return '고난주간';
    if (k >= e && k < D.add(e, 49)) return '부활절';
    if (k >= D.add(e, 49) && k < `${y}-09-01`) return '성령강림절';
    if (k >= `${y}-09-01`) return '창조절';
    return '주현절';
  }
  return {
    holidays: (k) => year(+k.slice(0, 4)).hol[k] || [],
    // 총회 성서일과가 있는 해는 그 예배력 이름과 제정주일을 그대로 씀
    church: (k) => {
      const lx = typeof Lectionary !== 'undefined' && Lectionary.covers(k) ? Lectionary.on(k) : null;
      return lx ? Lectionary.names(lx) : (year(+k.slice(0, 4)).church[k] || []);
    },
    isHoliday: (k) => (year(+k.slice(0, 4)).hol[k] || []).length > 0,
    season, easter
  };
})();

// ── 빠른입력 해석: "내일 오후 3시 회의", "A 주보 원고", "금요일 B 서류 정리", 여러 개는 쉼표·'그리고' ──
const QuickParser = (() => {
  const dowMap = { '일': 0, '월': 1, '화': 2, '수': 3, '목': 4, '금': 5, '토': 6 };
  const numKo = { '한': 1, '두': 2, '세': 3, '네': 4, '다섯': 5, '여섯': 6, '일곱': 7, '여덟': 8, '아홉': 9, '열': 10, '열한': 11, '열두': 12 };
  function parseOne(src, base) {
    let s = ' ' + src.trim() + ' ';
    let date = null, start = null, end = null, pri = null, kind = null, explicitDate = false;
    const take = (re, fn) => { const m = s.match(re); if (m) { s = s.replace(m[0], ' '); fn(m); return true; } return false; };
    // 날짜
    take(/\s(오늘)\s/, () => { date = base; explicitDate = true; });
    take(/\s(내일)\s/, () => { date = D.add(base, 1); explicitDate = true; });
    take(/\s(모레)\s/, () => { date = D.add(base, 2); explicitDate = true; });
    take(/\s(글피)\s/, () => { date = D.add(base, 3); explicitDate = true; });
    take(/\s(\d+)\s*일\s*(뒤|후)\s/, m => { date = D.add(base, +m[1]); explicitDate = true; });
    take(/\s(?:(\d{4})[.\-/년]\s*)?(\d{1,2})\s*[월./-]\s*(\d{1,2})\s*일?\s/, m => {
      const y = m[1] ? +m[1] : +base.slice(0, 4); let k = `${y}-${pad(+m[2])}-${pad(+m[3])}`;
      if (!m[1] && k < base) k = `${y + 1}-${pad(+m[2])}-${pad(+m[3])}`; date = k; explicitDate = true;
    });
    take(/\s(다음\s*주|다다음\s*주|이번\s*주)?\s*([일월화수목금토])요일\s/, m => {
      const target = dowMap[m[2]]; const cur = D.dow(base);
      if (m[1] && m[1].startsWith('다다음')) date = D.add(D.weekStart(base), 14 + target);
      else if (m[1] && m[1].startsWith('다음')) date = D.add(D.weekStart(base), 7 + target);
      else if (m[1]) date = D.add(D.weekStart(base), target);
      else { const diff = (target - cur + 7) % 7; date = D.add(base, diff); }
      explicitDate = true;
    });
    take(/\s(다음\s*주)\s/, () => { date = D.add(D.weekStart(base), 8); explicitDate = true; });
    // 시간
    const timeRe = /\s(오전|오후|아침|저녁|밤|낮|새벽)?\s*(\d{1,2}|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|열한|열두)\s*(?:시\s*(반|(\d{1,2})\s*분)?|:(\d{2}))(?:\s*(?:~|-|부터)\s*(오전|오후)?\s*(\d{1,2})\s*(?:시\s*(반|(\d{1,2})\s*분)?|:(\d{2}))(?:까지)?)?\s/;
    take(timeRe, m => {
      const conv = (ap, h, half, mm, mm2) => {
        h = numKo[h] || +h; let min = half === '반' ? 30 : +(mm || mm2 || 0);
        if (ap === '오후' || ap === '저녁' || ap === '밤') { if (h < 12) h += 12; }
        else if (ap === '낮' && h < 7) h += 12;
        else if (!ap && h >= 1 && h <= 6) h += 12; // "3시" → 오후 3시로 봄
        return `${pad(h)}:${pad(min)}`;
      };
      start = conv(m[1], m[2], m[3], m[4], m[5]);
      if (m[7]) { end = conv(m[6] || (m[1] === '오후' ? '오후' : m[6]), m[7], m[8], m[9], m[10]); if (end <= start) end = conv('오후', m[7], m[8], m[9], m[10]); }
    });
    // 우선순위
    take(/\s([ABCabc])(\d*)\s/, m => { pri = m[1].toUpperCase(); });
    if (!pri) take(/\s(반드시|꼭)\s/, () => { pri = 'A'; });
    // 종류
    take(/\s(마스터|언젠가|나중에)\s/, () => { kind = 'master'; });
    const title = s.replace(/\s+/g, ' ').trim();
    if (!title) return null;
    if (kind === 'master') return { type: 'master', title, pri: pri || 'B' };
    if (start) return { type: 'event', title, date: date || base, start, end: end || addMin(start, 60) };
    return { type: 'task', title, date: date || base, pri: pri || 'B', explicitDate };
  }
  function addMin(t, n) { let [h, m] = t.split(':').map(Number); m += n; h += Math.floor(m / 60); m %= 60; if (h > 23) { h = 23; m = 59; } return `${pad(h)}:${pad(m)}`; }
  function parse(text, base = D.today()) {
    return text.split(/\s*(?:,|，|;|그리고)\s*/).map(p => p && parseOne(p, base)).filter(Boolean);
  }
  return { parse, addMin };
})();

// ── iCal(.ics) 해석 ──
function parseICS(text, sourceName) {
  const lines = text.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '').split(/\r?\n/);
  const out = []; let cur = null;
  const toLocal = (v, params) => {
    if (/VALUE=DATE/.test(params) || /^\d{8}$/.test(v)) return { date: `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}`, time: null };
    let dt;
    if (v.endsWith('Z')) dt = new Date(Date.UTC(+v.slice(0, 4), +v.slice(4, 6) - 1, +v.slice(6, 8), +v.slice(9, 11), +v.slice(11, 13)));
    else dt = new Date(+v.slice(0, 4), +v.slice(4, 6) - 1, +v.slice(6, 8), +v.slice(9, 11), +v.slice(11, 13));
    return { date: D.key(dt), time: `${pad(dt.getHours())}:${pad(dt.getMinutes())}` };
  };
  const unescape = (s) => s.replace(/\\n/gi, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');
  for (const ln of lines) {
    if (ln === 'BEGIN:VEVENT') cur = {};
    else if (ln === 'END:VEVENT') { if (cur && cur.date) out.push(cur); cur = null; }
    else if (cur) {
      const i = ln.indexOf(':'); if (i < 0) continue;
      const [name, ...ps] = ln.slice(0, i).split(';'); const params = ps.join(';'); const val = ln.slice(i + 1);
      if (name === 'SUMMARY') cur.title = unescape(val);
      else if (name === 'LOCATION') cur.place = unescape(val);
      else if (name === 'DESCRIPTION') cur.note = unescape(val); // v1.2.28: 내 구글 캘린더 .ics 가져오기 — 설명(메모)도 보존
      else if (name === 'UID') cur.uid = val;
      else if (name === 'RRULE') cur.rrule = val;
      else if (name === 'DTSTART') { const t = toLocal(val, params); cur.date = t.date; cur.start = t.time; cur.allDay = !t.time; }
      else if (name === 'DTEND') { const t = toLocal(val, params); cur.endDate = t.date; cur.end = t.time; }
    }
  }
  // 간단한 반복 일정 펼치기 (매주·매월·매년, 1년 앞까지)
  const expanded = [];
  const horizon = D.add(D.today(), 400), from = D.add(D.today(), -120);
  for (const e of out) {
    const base = { title: e.title || '(제목 없음)', place: e.place || '', note: e.note || '', start: e.start, end: e.end, allDay: e.allDay, source: sourceName, readonly: true };
    if (!e.rrule) { expanded.push({ ...base, id: 'ics-' + (e.uid || uid()) + e.date, date: e.date }); continue; }
    const r = Object.fromEntries(e.rrule.split(';').map(p => p.split('=')));
    const until = r.UNTIL ? `${r.UNTIL.slice(0, 4)}-${r.UNTIL.slice(4, 6)}-${r.UNTIL.slice(6, 8)}` : horizon;
    const count = r.COUNT ? +r.COUNT : 9999; const interval = +(r.INTERVAL || 1);
    let k = e.date, n = 0;
    while (k <= until && k <= horizon && n < count) {
      if (k >= from) expanded.push({ ...base, id: 'ics-' + (e.uid || '') + k, date: k });
      n++;
      if (r.FREQ === 'DAILY') k = D.add(k, interval);
      else if (r.FREQ === 'WEEKLY') k = D.add(k, 7 * interval);
      else if (r.FREQ === 'MONTHLY') { const d = D.parse(k); d.setMonth(d.getMonth() + interval); k = D.key(d); }
      else if (r.FREQ === 'YEARLY') { const d = D.parse(k); d.setFullYear(d.getFullYear() + interval); k = D.key(d); }
      else break;
    }
  }
  return expanded;
}

// 문자열 → 숫자 해시 (날짜마다 고정된 말씀·기도제목 고르기)
const hashStr = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
