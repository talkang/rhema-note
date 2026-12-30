// 레마 노트 - 토라포션 (5787 / 2026–2027 · Torah Club Korea v5) 화면 조각 · 본문 읽기
// v1.2.75: 5787 독서 일정 표(총 63행 = 포션 51주[단독 48 + 합본 3] + 절기 12개)를 기준으로 전면 재작성.
//   - 합본: 39–40 후카트–발라크 · 42–43 마토트–마쎄이 · 51–52 니짜빔–바옐레흐 (기존의 잘못된 22+23 · 27+28 합본 제거)
//   - 절기 12개(페사크 I·II·VII·VIII · 샤부옷 I·II · 로쉬 하샤나 I·II · 욤 키푸르 · 수콧 I·II · 쉐미니 아쩨렛)는
//     TORAH_DATA.weeks 의 절기 행(토라·하프타라·브릿 하다샤 포함)에서 그대로 보여 줍니다.
//   - 절 번호는 모두 개역한글(기독교 성경) 장·절 번호이며, PDF의 히브리 성경 번호(괄호·별표)는 기독교 성경
//     번호로 옮겨 반영했습니다. PDF 원문 히브리 성경 표기는 haftNote에 남아 있습니다.
//   - 본문 읽기 창에서 토라 · 하프타라 · 브릿 하다샤 섹션 사이를 한 줄(넉넉한 여백 + 옅은 구분선)씩 띄웁니다.
// v1.2.33: 더보기 → 📖 토라포션 성경 본문에서 불러온 '내 성경 TXT'(TorahBible)가 있으면
// 본문 읽기 창에서 기본 내장 본문보다 우선 표시하고, 파일에 없는 절만 기본 본문으로 채웁니다.
// v1.2.40: 오늘 화면 토라포션 제목 옆 날짜('12월 26일 (토)' · '오늘 · …')와 본문 읽기 창 헤더의 날짜 표기를 삭제
//          (주차·포션 이름은 그대로 유지).
// v1.2.49: ① 오늘 화면 토라포션 카드 하단의 '▸ 다음 주 · …' 안내 줄(.tp-next)을 삭제 — 카드가 구절 범위(토라·하프타라·브릿 하다샤) 아래로 깔끔히 끝납니다.
//          ② '12주차' 배지 앞뒤에 < > 버튼을 두어 이전·다음 주차(1~52주차 순환)를 그 자리에서 넘겨 보고, '본문 읽기'는 보고 있는 주차의 본문을 엽니다.
//             날짜(App.date)가 바뀌거나 '오늘' 버튼을 누르면 수동으로 넘긴 주차(viewOffset)는 0으로 되돌아갑니다.
// v1.2.50: 주차 넘기기 버튼 글자를 날짜 옆 스텝퍼(.dc-step)와 같은 ‹ › 로 바꿔, 배지보다 크지 않은 투명 텍스트 화살표로 통일.
// v1.2.75: 브리뜨 하다샤 → 브릿 하다샤 표기 통일(PDF 표기) · 절기 행은 '절기' 배지와 그날의 토라·하프타라·브릿 하다샤를 보여 줌.
'use strict';

const Torah = (() => {
  const data = TORAH_DATA;
  const bookMap = {};
  (data.books || []).forEach(b => { bookMap[b[0]] = { abbr: b[1], name: b[2] }; });
  const byNum = {};
  (data.parashot || []).forEach(p => { byNum[p.n] = p; });
  const VERSES = data.verses || {};
  const maxVerse = {};
  Object.keys(VERSES).forEach(k => {
    const [bid, c, v] = k.split('|'); const ck = bid + '|' + c;
    if (!maxVerse[ck] || +v > maxVerse[ck]) maxVerse[ck] = +v;
  });

  // ── 5787 일정(63행) — 날짜순 ──
  const SCHEDULE = (data.weeks || []).slice().sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  const idxByDate = {};
  let weekCount = 0;
  SCHEDULE.forEach((w, i) => {
    w._i = i;
    if (w.p && w.p.length) { weekCount++; w._week = weekCount; } // 포션 주차 1~51 (절기 행은 주차 없음)
    idxByDate[w.d] = i;
  });
  // 합본 3쌍: 39–40 후카트–발라크 · 42–43 마토트–마쎄이 · 51–52 니짜빔–바옐레흐
  const MERGED_PAIRS = SCHEDULE.filter(w => w.p && w.p.length > 1).map(w => w.p.slice());
  const PORTION_WEEKS = weekCount;

  function dayNum(iso) {
    const p = iso.split('-');
    return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000);
  }

  // 히브리어 이름은 자음만 표시 (니쿠드 제거)
  function hePlain(he) { return String(he || '').replace(/[\u0591-\u05BD\u05BF-\u05C7]/g, '').replace(/\s+/g, ' ').trim(); }
  function bookAbbr(bid) { return (bookMap[bid] || {}).abbr || ''; }
  function bookName(bid) { return (bookMap[bid] || {}).name || ''; }

  // '01|1|1|6|8;…' → [{bid,c1,v1,c2,v2}, …]
  function refs(str) {
    if (!str) return [];
    return String(str).split(';').filter(Boolean).map(s => {
      const a = s.split('|');
      return { bid: a[0], c1: +a[1], v1: +a[2], c2: +a[3], v2: +a[4] };
    });
  }
  function fmtRef(r) {
    const ab = bookAbbr(r.bid);
    if (r.c1 === r.c2 && r.v1 === r.v2) return ab + ' ' + r.c1 + ':' + r.v1;
    if (r.c1 === r.c2) return ab + ' ' + r.c1 + ':' + r.v1 + '–' + r.v2;
    return ab + ' ' + r.c1 + ':' + r.v1 + '–' + r.c2 + ':' + r.v2;
  }
  function label(str) { return refs(str).map(fmtRef).join(' · '); }
  function portion(n) { return byNum[n] || null; }
  function uniqJoin(arr) { return [...new Set(arr.filter(Boolean))].join(' · '); }

  // ── 날짜 ↔ 5787 일정 행 ──
  // ① 그 날짜에 일정이 있으면 그 행(절기 포함) ② 없으면 그 주 안식일(토요일)의 행
  // ③ 그래도 없으면 7일 안의 다음 일정(절기 행 포함) — 일정 밖 날짜는 null(카드 없음)
  function baseSat(k) { return D.dow(k) === 6 ? k : D.add(k, 6 - D.dow(k)); }
  function nextWithin(k, days) {
    const kd = dayNum(k);
    for (let i = 0; i < SCHEDULE.length; i++) {
      const d = dayNum(SCHEDULE[i].d);
      if (d >= kd && d - kd <= days) return i;
    }
    return -1;
  }
  function entryIdxFor(k) {
    if (idxByDate[k] != null) return idxByDate[k];
    const sat = baseSat(k);
    if (idxByDate[sat] != null) return idxByDate[sat];
    let i = nextWithin(sat, 7);
    if (i < 0) i = nextWithin(k, 7);
    return i; // -1 이면 이 날짜 근처에 5787 일정이 없음
  }
  function entryView(e, bi) {
    if (!e) return null;
    if (e.f) {
      return {
        d: e.d, hd: e.hd || '', n: e.n || '절기', festival: true, week: null, p: [], portions: [],
        torah: e.torah, haft: e.haft, nt: e.nt, idx: e._i, baseIdx: bi, offset: e._i - bi
      };
    }
    const ps = (e.p || []).map(portion).filter(Boolean);
    return {
      d: e.d, hd: e.hd || '', n: '', festival: false, week: e._week, p: (e.p || []).slice(), portions: ps,
      idx: e._i, baseIdx: bi, offset: e._i - bi
    };
  }

  // v1.2.49: 오늘 화면 카드에서 < > 로 넘겨 보는 일정 오프셋(한 번에 한 주/절기 행씩)
  //  - 날짜(App.date)가 바뀌거나 '오늘' 버튼을 누르면 resetView()로 0으로 되돌린다.
  let viewOffset = 0;
  let viewDate = null;
  function resetView() { viewOffset = 0; }
  function stepView(delta) { viewOffset += delta; return viewOffset; }
  function viewWeek(k) {
    if (viewDate !== k) { viewDate = k; viewOffset = 0; } // 날짜가 바뀌면 기본 일정으로 복귀
    const bi = entryIdxFor(k);
    if (bi < 0) return null;
    const i = Math.max(0, Math.min(SCHEDULE.length - 1, bi + viewOffset));
    return entryView(SCHEDULE[i], bi);
  }

  function weekPortions(w) { return (w && w.portions) ? w.portions : ((!w || !w.p) ? [] : w.p.map(portion).filter(Boolean)); }
  function weekTitle(w) {
    if (!w) return '';
    if (w.festival) return w.n || '절기';
    const ps = weekPortions(w);
    if (!ps.length) return (w && w.n) ? w.n : '절기';
    return ps.map(p => p.ko).join('–');
  }
  function weekRange(w) {
    const ps = weekPortions(w); if (!ps.length) return '';
    const a = refs(ps[0].torah)[0], b = refs(ps[ps.length - 1].torah).slice(-1)[0];
    if (!a || !b) return '';
    return fmtRef({ bid: a.bid, c1: a.c1, v1: a.v1, c2: b.c2, v2: b.v2 });
  }
  function dateLabel(iso) {
    const p = iso.split('-');
    return (+p[1]) + '월 ' + (+p[2]) + '일 (' + DOW[new Date(+p[0], +p[1] - 1, +p[2]).getDay()] + ')';
  }

  // 주간 카드에 보여 줄 구절 범위 (토라 · 하프타라 · 브릿 하다샤/신약)
  //  - 합본(39–40 · 42–43 · 51–52)은 두 포션의 토라 범위를 이어 붙이고, 하프타라·브릿 하다샤는 합본 구절(첫 포션 값)을 씁니다.
  function weekRefs(w) {
    if (w && w.festival) {
      return { torah: label(w.torah), haft: label(w.haft), nt: label(w.nt) };
    }
    const ps = weekPortions(w);
    if (!ps.length) return null;
    const first = ps[0];
    return {
      torah: weekRange(w),
      haft: label(first.haft),
      nt: label(first.nt)
    };
  }

  // v1.2.96: 그 날짜에 연결된 토라포션 행(보기 오프셋과 무관한 순수 조회) — 설교 '성경 본문' 불러오기 창의 이번 주 칩이 쓴다
  function weekForDate(k) {
    const bi = entryIdxFor(k);
    if (bi < 0) return null;
    return entryView(SCHEDULE[bi], bi);
  }
  // v1.2.96: 한 주(절기 포함)의 토라·하프타라·브릿 하다샤 참조 문자열 ('01|1|1|6|8;…' 형식)
  function readingRefs(w) {
    if (!w) return null;
    if (w.festival) return { torah: w.torah || '', haft: w.haft || '', nt: w.nt || '' };
    const ps = weekPortions(w);
    if (!ps.length) return null;
    return { torah: ps.map(p => p.torah).join(';'), haft: ps[0].haft || '', nt: ps[0].nt || '' };
  }
  function maxVerseIn(bid, c) { return maxVerse[bid + '|' + c] || 0; }

  // v1.2.33: 사용자 지정 성경 TXT (더보기 → 📖 토라포션 성경 본문에서 불러온 본문)
  function customInfo() { return (typeof TorahBible !== 'undefined' && TorahBible.active()) ? TorahBible.info() : null; }
  function defaultTrans() { return data.translation || '개역한글'; }
  function transLabel() {
    const ci = customInfo();
    return ci ? ('내 성경 · ' + (ci.name || ci.fileName)) : defaultTrans();
  }
  function verseText(key) {
    if (typeof TorahBible !== 'undefined') {
      const t = TorahBible.verse(key);
      if (t != null) return t;
    }
    return VERSES[key];
  }

  // 한 범위의 구절을 [{bid,c,v,t}] 로
  function versesForRef(r) {
    const out = [];
    for (let c = r.c1; c <= r.c2; c++) {
      const a = c === r.c1 ? r.v1 : 1;
      const last = maxVerse[r.bid + '|' + c] || 0;
      const b = c === r.c2 ? r.v2 : last;
      for (let v = a; v <= b; v++) {
        const t = verseText(r.bid + '|' + c + '|' + v);
        if (t != null) out.push({ bid: r.bid, c, v, t });
      }
    }
    return out;
  }

  function versesHTML(refStr) {
    let html = '';
    refs(refStr).forEach(r => {
      const vs = versesForRef(r);
      let curC = null, curB = null;
      vs.forEach(x => {
        if (x.bid !== curB || x.c !== curC) {
          if (curC !== null) html += '</div>';
          curB = x.bid; curC = x.c;
          html += `<div class="tp-ch"><div class="tp-ch-head">${esc(bookName(x.bid))} ${x.c}장</div>`;
        }
        html += `<p class="tp-v"><span class="tp-vn">${x.v}</span>${esc(x.t)}</p>`;
      });
      if (curC !== null) html += '</div>';
    });
    return html;
  }

  // ── 오늘 화면 카드 (주일 성서일과 자리) ──
  // v1.2.49: '${w.week}주차' 배지 앞뒤 ‹ › 버튼으로 이전·다음 일정을 그 자리에서 넘겨 본다 (v1.2.50: 날짜 옆 스텝퍼와 같은 ‹ › 화살표)
  // v1.2.75: 절기 행은 '절기' 배지 · 5787 일정 양끝에서는 넘기기 버튼을 흐리게 둡니다.
  function navHTML(w) {
    const atStart = w.idx <= 0, atEnd = w.idx >= SCHEDULE.length - 1;
    const badge = w.festival ? '절기' : (w.week + '주차');
    return `<span class="tp-navgrp"><button type="button" class="tp-nav tp-nav-prev" data-act="torah-prev" aria-label="이전 주차"${atStart ? ' disabled' : ''}>‹</button><span class="tp-num">${badge}</span><button type="button" class="tp-nav tp-nav-next" data-act="torah-next" aria-label="다음 주차"${atEnd ? ' disabled' : ''}>›</button></span>`;
  }
  function torahCardHTML(k) {
    const w = viewWeek(k);
    if (!w) return '';
    const rf = weekRefs(w);
    if (!rf) return '';

    if (w.festival) {
      return `<section class="section card torah-card" data-week="fest">
        <div class="section-head"><h3>토라포션</h3></div>
        <div class="tp-title-row">
          <div class="tp-title">${navHTML(w)} ${esc(w.n || '절기')}</div>
          <button type="button" class="btn accent tp-read" data-act="torah-read" data-tp="fest">본문 읽기</button>
        </div>
        <div class="tp-sub">절기${w.hd ? ` · ${esc(w.hd)}` : ''}</div>
        <div class="tp-refs">
          <span class="tp-k">토라</span><span class="tp-v ref">${esc(rf.torah)}</span>
          <span class="tp-k">하프타라</span><span class="tp-v ref">${esc(rf.haft)}</span>
          <span class="tp-k">브릿 하다샤<small>(신약)</small></span><span class="tp-v ref">${esc(rf.nt || '—')}</span>
        </div>
      </section>`;
    }

    const ps = weekPortions(w);
    if (!ps.length) return '';
    const nums = w.p.join('·');
    const ko = ps.map(p => p.ko).join('–');
    const he = ps.map(p => hePlain(p.he)).join(' · ');
    const en = ps.map(p => p.en || p.tr || '').filter(Boolean).join(' – ');
    const mean = ps.map(p => p.mean || '').filter(Boolean).join(' · ');
    const theme = ps.map(p => p.theme || '').filter(Boolean).join(' / ');

    return `<section class="section card torah-card" data-week="${w.week}">
      <div class="section-head"><h3>토라포션</h3></div>
      <div class="tp-title-row">
        <div class="tp-title">${navHTML(w)} ${esc(ko)}</div>
        <button type="button" class="btn accent tp-read" data-act="torah-read" data-tp="${w.p.join(',')}">본문 읽기</button>
      </div>
      <div class="tp-sub">포션 ${esc(nums)}${ps.length > 1 ? ' · 합본' : ''} · <span class="tp-he">${esc(he)}</span>${en ? ` · <i>${esc(en)}</i>` : ''}${mean ? ` · ${esc(mean)}` : ''}</div>
      ${theme ? `<p class="tp-theme">${esc(theme)}</p>` : ''}
      <div class="tp-refs">
        <span class="tp-k">토라</span><span class="tp-v ref">${esc(rf.torah)}</span>
        <span class="tp-k">하프타라</span><span class="tp-v ref">${esc(rf.haft)}</span>
        <span class="tp-k">브릿 하다샤<small>(신약)</small></span><span class="tp-v ref">${esc(rf.nt || '—')}</span>
      </div>
    </section>`;
  }

  // ── 본문 읽기 모달 ──
  // v1.2.75: 토라 → 하프타라 → 브릿 하다샤 섹션을 한 줄씩 띄워 구분합니다(.tp-sec + .tp-sec).
  //          합본 주간은 두 포션의 토라 본문을 이어서 한 번에 펼치고, 합본 하프타라·브릿 하다샤를 함께 보여 줍니다.
  //          절기 행은 그 절기의 토라·하프타라·브릿 하다샤를 그대로 보여 줍니다.
  function openReading(k) {
    const w = viewWeek(k);
    if (!w) { UI.toast('이번 주 토라포션을 찾지 못했습니다'); return; }

    const ci = customInfo(); // v1.2.33: 내 성경 TXT 적용 중이면 안내
    const srcNote = ci ? `<div class="tp-src-note">내 성경 TXT <b>${esc(ci.name)}</b> (${esc(ci.fileName)}) · ${ci.count.toLocaleString('ko-KR')}/${ci.total.toLocaleString('ko-KR')}절 적용 중 — 파일에 없는 절은 기본 본문(${esc(defaultTrans())})으로 보여 줍니다.</div>` : '';
    const ext = '';
    const footNote = `<p class="tp-d-note">절 범위는 ${esc(defaultTrans())}(한글 성경) 기준입니다. 신약 연결은 대표적인 것을 골랐으며 자료에 따라 다를 수 있습니다.${ci ? ` 본문은 내 성경 TXT(${esc(ci.name)})에서 우선 표시하고, 없는 절은 ${esc(defaultTrans())}(으)로 채웁니다.` : ''}</p>`;
    const NT_TITLE = '브릿 하다샤 <small>(신약)</small>';

    const sec = (title, refStr) => {
      if (!refStr) return '';
      return `<div class="tp-sec">
        <div class="tp-sec-head"><b>${title}</b><span>${esc(label(refStr))}</span></div>
        <div class="tp-verses">${versesHTML(refStr)}</div>
      </div>`;
    };

    if (w.festival) {
      const body = `<div class="tp-modal">
        <div class="tp-modal-head">절기 · ${esc(w.n)}${w.hd ? ` · ${esc(w.hd)}` : ''} · ${esc(transLabel())}</div>
        ${srcNote}
        <div class="tp-d" data-portion="fest">
          ${sec('토라', w.torah)}
          ${sec('하프타라', w.haft)}
          ${sec(NT_TITLE, w.nt)}
        </div>
        ${footNote}
        ${ext}
      </div>`;
      UI.modal({
        title: `토라포션 · ${esc(w.n)}`,
        wide: true,
        body,
        actions: [{ label: '닫기', cls: 'dark' }]
      });
      return;
    }

    const ps = weekPortions(w);
    if (!ps.length) { UI.toast('이번 안식일은 절기라 토라포션이 따로 없습니다'); return; }

    const heads = ps.map(p => `<div class="tp-d-he">${esc(hePlain(p.he))}</div>
      <div class="tp-d-name">포션 ${p.n} · ${esc(p.ko)} <span class="tp-d-tr">${esc(p.en || p.tr || '')}</span></div>
      <div class="tp-d-mean">${esc(p.mean || '')}${p.theme ? ` · ${esc(p.theme)}` : ''}</div>`).join('');
    const torahRef = ps.map(p => p.torah).join(';');
    const first = ps[0];
    const noteText = uniqJoin(ps.map(p => p.haftNote));
    const merged = ps.length > 1 ? `<div class="tp-merged-note">이번 주는 합본 주간입니다 — ${ps.map(p => esc(p.ko)).join('–')} 두 포션의 토라 본문과 합본 하프타라·브릿 하다샤를 함께 펼칩니다.</div>` : '';

    const body = `<div class="tp-modal">
        <div class="tp-modal-head">${w.week}주차 · 포션 ${esc(w.p.join('·'))} · ${esc(transLabel())}</div>
        ${srcNote}${merged}
        <div class="tp-d" data-portion="${w.p.join(',')}">
          ${heads}
          ${sec('토라', torahRef)}
          ${sec('하프타라', first.haft)}
          ${sec(NT_TITLE, first.nt)}
        </div>
        ${noteText ? `<p class="tp-d-note">절 번호 안내 · ${esc(noteText)}</p>` : ''}
        ${footNote}
        ${ext}
      </div>`;

    UI.modal({
      title: `토라포션 · ${esc(weekTitle(w))}`,
      wide: true,
      body,
      actions: [{ label: '닫기', cls: 'dark' }]
    });
  }

  return {
    SCHEDULE, MERGED_PAIRS, PORTION_WEEKS,
    hePlain, refs, fmtRef, label, portion, weekPortions, weekTitle, weekRange,
    weekRefs, dateLabel, versesForRef, versesHTML, torahCardHTML, openReading,
    resetView, stepView, viewWeek, weekForDate, readingRefs, maxVerseIn,
    verseText, transLabel, defaultTrans, customInfo
  };
})();
