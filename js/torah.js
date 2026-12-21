// 레마 노트 - 토라포션 (52주 주기 · 1~52주차) 화면 조각 · 본문 읽기
// freshlook-bible-pwa의 torah.js 계산 방식(주간 안식일 포션·하프타라·신약 연결)을 따르되,
// 54개 포션을 52주에 맞추기 위해 바야켈+페쿠데이(22+23), 타즈리아+메초라(27+28) 두 쌍을
// 각각 한 주(합본)로 묶어 1~52주차 주기로 순환합니다.
// 절 범위는 모두 개역한글(한글 성경) 장·절 번호입니다.
// v1.2.33: 더보기 → 📖 토라포션 성경 본문에서 불러온 '내 성경 TXT'(TorahBible)가 있으면
// 본문 읽기 창에서 기본 내장 본문보다 우선 표시하고, 파일에 없는 절만 기본 본문으로 채웁니다.
// v1.2.40: 오늘 화면 토라포션 제목 옆 날짜('12월 26일 (토)' · '오늘 · …')와 본문 읽기 창 헤더의 날짜 표기를 삭제
//          (주차·포션 이름은 그대로 유지).
// v1.2.49: ① 오늘 화면 토라포션 카드 하단의 '▸ 다음 주 · …' 안내 줄(.tp-next)을 삭제 — 카드가 구절 범위(토라·하프타라·브리뜨 하다샤) 아래로 깔끔히 끝납니다.
//          ② '12주차' 배지 앞뒤에 < > 버튼을 두어 이전·다음 주차(1~52주차 순환)를 그 자리에서 넘겨 보고, '본문 읽기'는 보고 있는 주차의 본문을 엽니다.
//             날짜(App.date)가 바뀌거나 '오늘' 버튼을 누르면 수동으로 넘긴 주차(viewOffset)는 0으로 되돌아갑니다.
// v1.2.50: 주차 넘기기 버튼 글자를 날짜 옆 스텝퍼(.dc-step)와 같은 ‹ › 로 바꿔, 배지보다 크지 않은 투명 텍스트 화살표로 통일.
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

  // ── 52주 편성표: 두 쌍을 합본으로 묶어 54개 포션 → 52주 ──
  const MERGED_PAIRS = [[22, 23], [27, 28]]; // 바야켈-페쿠데이, 타즈리아-메초라
  const WEEKS52 = (() => {
    const out = [];
    for (let n = 1; n <= 54; n++) {
      const pair = MERGED_PAIRS.find(p => p[0] === n);
      if (pair) { out.push(pair.slice()); n = pair[1]; }
      else out.push([n]);
    }
    return out; // 52개 (1주차 ~ 52주차)
  })();

  // 한 해의 시작(베레쉬트를 읽는 안식일) 날짜들 — 실제 주간 일정 자료에서 뽑음
  const ANCHORS = (data.weeks || []).filter(w => (w.p || []).includes(1)).map(w => w.d).sort();
  const byDate = {};
  (data.weeks || []).forEach(w => { byDate[w.d] = w; });

  function dayNum(iso) {
    const p = iso.split('-');
    return Math.round(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000);
  }
  function anchorFor(s) {
    let a = null;
    for (let i = 0; i < ANCHORS.length; i++) { if (ANCHORS[i] <= s) a = ANCHORS[i]; else break; }
    return a;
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

  // 안식일 날짜(s) 하나의 주차·포션 묶음
  function slotFor(s) {
    const dated = byDate[s] || null;
    const anchor = anchorFor(s);
    let week = 1;
    if (anchor) {
      const idx = Math.round((dayNum(s) - dayNum(anchor)) / 7);
      week = (((idx % 52) + 52) % 52) + 1;
    }
    const nums = WEEKS52[week - 1].slice();
    const out = { d: s, week, p: nums, portions: nums.map(portion).filter(Boolean), n: '', h: '' };
    // 실제 안식일 자료에 절기 하프타라가 있으면 그 주에만 바꿔 씀 (포션이 있는 주)
    if (dated && dated.h && dated.p && dated.p.length) { out.h = dated.h; out.n = dated.n || '절기'; }
    return out;
  }

  // 선택한 날짜(k) 기준: 이번 주 안식일(토요일이면 오늘)과 다음 주·지난 주
  function baseSat(k) { return D.dow(k) === 6 ? k : D.add(k, 6 - D.dow(k)); }
  function weekFor(k) {
    const isSat = D.dow(k) === 6;
    const s = isSat ? k : D.add(k, 6 - D.dow(k));
    const cur = slotFor(s);
    const next = slotFor(D.add(s, 7));
    const prev = slotFor(D.add(s, -7));
    return { cur, next, prev, today: k, isSat };
  }
  // v1.2.49: 오늘 화면 카드에서 < > 로 넘겨 보는 주차 오프셋(주 단위).
  //  - 날짜(App.date)가 바뀌거나 '오늘' 버튼을 누르면 resetView()로 0으로 되돌린다.
  let viewOffset = 0;
  let viewDate = null;
  function resetView() { viewOffset = 0; }
  function stepView(delta) { viewOffset += delta; return viewOffset; }
  function viewWeek(k) {
    if (viewDate !== k) { viewDate = k; viewOffset = 0; } // 날짜가 바뀌면 기본 주차로 복귀
    const s = baseSat(k);
    if (!viewOffset) return slotFor(s);
    const base = slotFor(s);
    const week = (((base.week - 1 + viewOffset) % 52) + 52) % 52 + 1; // 1~52주차 순환 (1주차 이전 → 52주차)
    const sat = D.add(s, 7 * viewOffset);
    const nums = WEEKS52[week - 1].slice();
    const out = { d: sat, week, p: nums, portions: nums.map(portion).filter(Boolean), n: '', h: '' };
    const dated = byDate[sat] || null;
    if (dated && dated.h && dated.p && dated.p.length) { out.h = dated.h; out.n = dated.n || '절기'; }
    return out;
  }
  function weekPortions(w) { return (w && w.portions) ? w.portions : ((!w || !w.p) ? [] : w.p.map(portion).filter(Boolean)); }
  function weekTitle(w) {
    const ps = weekPortions(w);
    if (!ps.length) return (w && w.n) ? w.n : '절기';
    return ps.map(p => p.ko).join('-');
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

  // 주간 카드에 보여 줄 구절 범위 (토라 · 하프타라 · 브리뜨 하다샤/신약)
  function weekRefs(w) {
    const ps = weekPortions(w);
    if (!ps.length) return null;
    return {
      torah: weekRange(w),
      haft: w.h ? label(w.h) : uniqJoin(ps.map(p => label(p.haft))),
      haftAlt: !!w.h,
      nt: uniqJoin(ps.map(p => label(p.nt)))
    };
  }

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
  // v1.2.49: '${w.week}주차' 배지 앞뒤 ‹ › 버튼으로 이전·다음 주차를 그 자리에서 넘겨 본다 (v1.2.50: 날짜 옆 스텝퍼와 같은 ‹ › 화살표)
  function navHTML(w) {
    return `<span class="tp-navgrp"><button type="button" class="tp-nav tp-nav-prev" data-act="torah-prev" aria-label="이전 주차">‹</button><span class="tp-num">${w.week}주차</span><button type="button" class="tp-nav tp-nav-next" data-act="torah-next" aria-label="다음 주차">›</button></span>`;
  }
  function torahCardHTML(k) {
    const w = viewWeek(k);
    if (!w) return '';
    const ps = weekPortions(w);

    if (!ps.length) {
      return `<section class="section card torah-card" data-week="${w.week}">
        <div class="section-head"><h3>토라포션</h3></div>
        <div class="tp-title">${navHTML(w)} ${esc(w.n || '절기')}</div>
        <div class="tp-theme">이번 안식일은 절기라 토라포션이 따로 없습니다.</div>
      </section>`;
    }

    const nums = w.p.join('·');
    const ko = ps.map(p => p.ko).join('-');
    const he = ps.map(p => hePlain(p.he)).join(' · ');
    const en = ps.map(p => p.en || p.tr || '').filter(Boolean).join(' – ');
    const mean = ps.map(p => p.mean || '').filter(Boolean).join(' · ');
    const theme = ps.map(p => p.theme || '').filter(Boolean).join(' / ');
    const rf = weekRefs(w);
    const festNote = w.h ? `<div class="tp-fest">${esc(w.n || '절기')}이라 하프타라가 <b>${esc(label(w.h))}</b>(으)로 바뀝니다</div>` : '';

    return `<section class="section card torah-card" data-week="${w.week}">
      <div class="section-head"><h3>토라포션</h3></div>
      <div class="tp-title-row">
        <div class="tp-title">${navHTML(w)} ${esc(ko)}</div>
        <button type="button" class="btn accent tp-read" data-act="torah-read" data-tp="${w.p.join(',')}">본문 읽기</button>
      </div>
      <div class="tp-sub">포션 ${esc(nums)} · <span class="tp-he">${esc(he)}</span>${en ? ` · <i>${esc(en)}</i>` : ''}${mean ? ` · ${esc(mean)}` : ''}</div>
      ${theme ? `<p class="tp-theme">${esc(theme)}</p>` : ''}
      <div class="tp-refs">
        <span class="tp-k">토라</span><span class="tp-v ref">${esc(rf.torah)}</span>
        <span class="tp-k">하프타라</span><span class="tp-v ref">${esc(rf.haft)}</span>
        <span class="tp-k">브리뜨 하다샤<small>(신약)</small></span><span class="tp-v ref">${esc(rf.nt || '—')}</span>
      </div>
      ${festNote}
    </section>`;
  }

  // ── 본문 읽기 모달 (합본 주간은 두 포션 본문을 모두 펼침) ──
  // v1.2.49: 카드에서 < > 로 넘겨 보고 있는 주차(viewWeek)의 본문을 연다
  function openReading(k) {
    const w = viewWeek(k);
    if (!w) { UI.toast('이번 주 토라포션을 찾지 못했습니다'); return; }
    const ps = weekPortions(w);
    if (!ps.length) { UI.toast('이번 안식일은 절기라 토라포션이 따로 없습니다'); return; }

    const sec = (title, refStr, note) => {
      if (!refStr) return '';
      return `<div class="tp-sec">
        <div class="tp-sec-head"><b>${title}</b><span>${esc(label(refStr))}</span></div>
        ${note ? `<div class="tp-fest">${note}</div>` : ''}
        <div class="tp-verses">${versesHTML(refStr)}</div>
      </div>`;
    };

    const parts = ps.map(p => `<div class="tp-d" data-portion="${p.n}">
      <div class="tp-d-he">${esc(hePlain(p.he))}</div>
      <div class="tp-d-name">포션 ${p.n} · ${esc(p.ko)} <span class="tp-d-tr">${esc(p.en || p.tr || '')}</span></div>
      <div class="tp-d-mean">${esc(p.mean || '')}</div>
      ${p.theme ? `<p class="tp-d-theme">${esc(p.theme)}</p>` : ''}
      ${sec('토라', p.torah)}
      ${sec('하프타라', p.haft)}
      ${sec('브리뜨 하다샤 <small>(신약)</small>', p.nt)}
      ${p.haftNote ? `<p class="tp-d-note">하프타라 절 번호 · ${esc(p.haftNote)}</p>` : ''}
    </div>`).join('');

    const fest = w.h ? `<div class="tp-sec">
      <div class="tp-sec-head"><b>절기 하프타라</b><span>${esc(label(w.h))}</span></div>
      <div class="tp-fest">${esc(w.n || '절기')}이라 하프타라가 이 구절로 바뀝니다</div>
      <div class="tp-verses">${versesHTML(w.h)}</div>
    </div>` : '';

    const merged = ps.length > 1 ? `<div class="tp-merged-note">이번 주는 합본 주간입니다 — 두 포션의 토라·하프타라·브리뜨 하다샤 본문을 모두 펼칩니다.</div>` : '';
    const ci = customInfo(); // v1.2.33: 내 성경 TXT 적용 중이면 안내
    const srcNote = ci ? `<div class="tp-src-note">내 성경 TXT <b>${esc(ci.name)}</b> (${esc(ci.fileName)}) · ${ci.count.toLocaleString('ko-KR')}/${ci.total.toLocaleString('ko-KR')}절 적용 중 — 파일에 없는 절은 기본 본문(${esc(defaultTrans())})으로 보여 줍니다.</div>` : '';

    UI.modal({
      title: `토라포션 · ${esc(weekTitle(w))}`,
      wide: true,
      body: `<div class="tp-modal">
        <div class="tp-modal-head">${w.week}주차 · 포션 ${esc(w.p.join('·'))} · ${esc(transLabel())}</div>
        ${srcNote}${merged}${parts}${fest}
        <p class="tp-d-note">절 범위는 ${esc(defaultTrans())}(한글 성경) 기준입니다. 신약 연결은 대표적인 것을 골랐으며 자료에 따라 다를 수 있습니다.${ci ? ` 본문은 내 성경 TXT(${esc(ci.name)})에서 우선 표시하고, 없는 절은 ${esc(defaultTrans())}(으)로 채웁니다.` : ''}</p>
      </div>`,
      actions: [{ label: '닫기', cls: 'dark' }]
    });
  }

  return {
    WEEKS52, MERGED_PAIRS, ANCHORS,
    hePlain, refs, fmtRef, label, portion, weekFor, weekPortions, weekTitle, weekRange,
    weekRefs, dateLabel, versesForRef, versesHTML, torahCardHTML, openReading,
    resetView, stepView, viewWeek,
    verseText, transLabel, defaultTrans, customInfo
  };
})();
