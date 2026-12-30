// 레마 노트 (모바일) - 토라포션 성경 본문: 내 성경 TXT 불러오기 (v1.2.33)
// 더보기 → 📖 토라포션 성경 본문에서 사용자가 가진 성경 TXT(.txt) 파일을 불러오면
// TORAH_DATA에 필요한 절(토라·하프타라·브릿 하다샤, 7,817절)만 골라 기기에 저장하고
// (IndexedDB 우선 · 안 되면 localStorage 'rhema-custom-torah-v1'),
// 토라포션 '본문 읽기' 창에서 기본 내장 본문보다 우선 표시한다. 파일에 없는 절은 기본 본문으로 채운다.
'use strict';

const TorahBible = (() => {
  const DB_NAME = 'rhema-note-torah-bible';
  const DB_STORE = 'custom';
  const DB_KEY = 'current';
  const LS_KEY = 'rhema-custom-torah-v1';
  const baseVerses = (typeof TORAH_DATA !== 'undefined' && TORAH_DATA && TORAH_DATA.verses) ? TORAH_DATA.verses : {};
  const TOTAL = Object.keys(baseVerses).length;
  const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  // 66권 책 이름·약어 (한글·영문) — 레마 바이블 TXT 파서와 같은 표
  const BOOK_TABLE = [
    ['01', '창세기', '창', ['창','창세','창세기'], ['gen','ge','gn','genesis']],
    ['02', '출애굽기', '출', ['출','출애굽','출애굽기','탈출'], ['ex','exo','exod','exodus']],
    ['03', '레위기', '레', ['레','레위','레위기'], ['lev','le','lv','leviticus']],
    ['04', '민수기', '민', ['민','민수','민수기'], ['num','nu','nm','numbers']],
    ['05', '신명기', '신', ['신','신명','신명기'], ['deu','deut','dt','deuteronomy']],
    ['06', '여호수아', '수', ['수','여호수아'], ['jos','josh','joshua']],
    ['07', '사사기', '삿', ['삿','사사','사사기'], ['jdg','judg','jg','judges']],
    ['08', '룻기', '룻', ['룻','룻기'], ['rut','ruth','ru']],
    ['09', '사무엘상', '삼상', ['삼상','사무엘상'], ['1sa','1sam','1samuel','1s']],
    ['10', '사무엘하', '삼하', ['삼하','사무엘하'], ['2sa','2sam','2samuel','2s']],
    ['11', '열왕기상', '왕상', ['왕상','열왕기상'], ['1ki','1kgs','1king','1kings']],
    ['12', '열왕기하', '왕하', ['왕하','열왕기하'], ['2ki','2kgs','2king','2kings']],
    ['13', '역대상', '대상', ['대상','역대상'], ['1ch','1chr','1chronicles']],
    ['14', '역대하', '대하', ['대하','역대하'], ['2ch','2chr','2chronicles']],
    ['15', '에스라', '스', ['스','라','에스라'], ['ezr','ezra']],
    ['16', '느헤미야', '느', ['느','느헤미야'], ['neh','nehemiah']],
    ['17', '에스더', '에', ['에','더','에스더'], ['est','esth','esther']],
    ['18', '욥기', '욥', ['욥','욥기'], ['job','jb']],
    ['19', '시편', '시', ['시','시편'], ['psa','ps','psalm','psalms']],
    ['20', '잠언', '잠', ['잠','잠언'], ['pro','prov','pr','proverbs']],
    ['21', '전도서', '전', ['전','전도','전도서'], ['ecc','eccl','eccles','ecclesiastes','qoh']],
    ['22', '아가', '아', ['아','아가'], ['sng','song','sos','songofsongs','songofsolomon']],
    ['23', '이사야', '사', ['사','이사야'], ['isa','is','isaiah']],
    ['24', '예레미야', '렘', ['렘','예레미야'], ['jer','je','jeremiah']],
    ['25', '예레미야애가', '애', ['애','애가','예레미야애가'], ['lam','la','lamentations']],
    ['26', '에스겔', '겔', ['겔','에스겔'], ['eze','ezek','ezk','ezekiel']],
    ['27', '다니엘', '단', ['단','다니엘'], ['dan','da','dn','daniel']],
    ['28', '호세아', '호', ['호','호세아'], ['hos','ho','hosea']],
    ['29', '요엘', '욜', ['욜','요엘'], ['joe','joel','jl']],
    ['30', '아모스', '암', ['암','아모스'], ['amo','am','amos']],
    ['31', '오바댜', '옵', ['옵','오바댜','오바디야'], ['oba','ob','obad','obadiah']],
    ['32', '요나', '욘', ['욘','요나'], ['jon','jonah']],
    ['33', '미가', '미', ['미','미가'], ['mic','mi','micah']],
    ['34', '나훔', '나', ['나','나훔'], ['nah','na','nahum']],
    ['35', '하박국', '합', ['합','하박국'], ['hab','hb','habakkuk']],
    ['36', '스바냐', '습', ['습','스바냐'], ['zep','zeph','zp','zephaniah']],
    ['37', '학개', '학', ['학','학개'], ['hag','hg','haggai']],
    ['38', '스가랴', '슥', ['슥','스가랴','즈가리야'], ['zec','zech','zc','zechariah']],
    ['39', '말라기', '말', ['말','말라기'], ['mal','ml','malachi']],
    ['40', '마태복음', '마', ['마','마태','마태복음'], ['mat','matt','mt','matthew']],
    ['41', '마가복음', '막', ['막','마가','마가복음'], ['mar','mark','mk','mr']],
    ['42', '누가복음', '눅', ['눅','누가','누가복음'], ['luk','luke','lk']],
    ['43', '요한복음', '요', ['요','요한','요한복음'], ['joh','john','jn']],
    ['44', '사도행전', '행', ['행','사도행전'], ['act','acts','ac']],
    ['45', '로마서', '롬', ['롬','로마','로마서'], ['rom','ro','rm','romans']],
    ['46', '고린도전서', '고전', ['고전','고린도전서'], ['1co','1cor','1corinthians']],
    ['47', '고린도후서', '고후', ['고후','고린도후서'], ['2co','2cor','2corinthians']],
    ['48', '갈라디아서', '갈', ['갈','갈라디아','갈라디아서'], ['gal','ga','galatians']],
    ['49', '에베소서', '엡', ['엡','에베소','에베소서'], ['eph','ep','ephesians']],
    ['50', '빌립보서', '빌', ['빌','빌립보','빌립보서'], ['php','phil','philippians']],
    ['51', '골로새서', '골', ['골','골로새','골로새서'], ['col','co','colossians']],
    ['52', '데살로니가전서', '살전', ['살전','데살로니가전서'], ['1th','1thess','1thessalonians']],
    ['53', '데살로니가후서', '살후', ['살후','데살로니가후서'], ['2th','2thess','2thessalonians']],
    ['54', '디모데전서', '딤전', ['딤전','디모데전서'], ['1ti','1tim','1timothy']],
    ['55', '디모데후서', '딤후', ['딤후','디모데후서'], ['2ti','2tim','2timothy']],
    ['56', '디도서', '딛', ['딛','디도','디도서'], ['tit','ti','titus']],
    ['57', '빌레몬서', '몬', ['몬','빌레몬','빌레몬서'], ['phm','philem','philemon']],
    ['58', '히브리서', '히', ['히','히브리','히브리서'], ['heb','he','hebrews']],
    ['59', '야고보서', '약', ['약','야고보','야고보서'], ['jas','jam','ja','james']],
    ['60', '베드로전서', '벧전', ['벧전','베드로전서'], ['1pe','1pet','1peter']],
    ['61', '베드로후서', '벧후', ['벧후','베드로후서'], ['2pe','2pet','2peter']],
    ['62', '요한일서', '요일', ['요일','요한일서','요한1서'], ['1jn','1john']],
    ['63', '요한이서', '요이', ['요이','요한이서','요한2서'], ['2jn','2john']],
    ['64', '요한삼서', '요삼', ['요삼','요한삼서','요한3서'], ['3jn','3john']],
    ['65', '유다서', '유', ['유','유다','유다서'], ['jud','jude']],
    ['66', '요한계시록', '계', ['계','요한계시록','계시록','묵시록'], ['rev','re','revelation','revelations','apocalypse']]
  ];
  const KO_MAP = new Map(), EN_MAP = new Map();
  BOOK_TABLE.forEach(([bid, name, abbr, ko, en]) => {
    ko.forEach(a => KO_MAP.set(a, bid));
    en.forEach(a => EN_MAP.set(a, bid));
  });
  const enKey = (s) => s.toLowerCase().replace(/\./g, '').replace(/[\s'’]+/g, '');

  // 줄 모양: 01|1:1 · 01 1:1 · 창 1:1 / 창1:1 / 창세기 1:1 / 01창 1:1 · Gen 1:1
  const RE_BOOK_HDR = /^\d{1,2}\s+0:0\s+/; // 책 머리말 '01 0:0 창세기,창,50' 은 건너뜀
  const RE_PIPE = /^(\d{1,2})\s*\|\s*(\d{1,3})\s*[:|]\s*(\d{1,3})\s+(.+)$/;
  const RE_NUM = /^(\d{1,2})\s+(\d{1,3}):(\d{1,3})\s+(.+)$/;
  const RE_KO = /^(?:\d{2}\s*)?([\uac00-\ud7a3]{1,7})\s*(\d{1,3})\s*:\s*(\d{1,3})(?:\s*[-–—~]\s*\d{1,3})?\s+(.*)$/;
  const RE_EN = /^([0-9]?\s*[A-Za-z][A-Za-z.'’]*(?:\s+(?:of\s+)?[A-Za-z][A-Za-z.'’]*){0,2})\s+(\d{1,3}):(\d{1,3})\s+(.+)$/;

  let current = null;
  let readyPromise = null;

  // ── 파일 이름에서 역본 이름 짓기 (개역개정-58571f32….txt → 개역개정) ──
  function transName(fileName) {
    const raw = String(fileName || '').replace(/\.[^.\\/]+$/, '').trim();
    const n = raw.replace(/[-_][0-9a-f]{16,}$/i, '').trim();
    return n || raw || '내 성경';
  }

  // ── 인코딩: UTF-8 먼저, 깨짐(ufffd)이 있으면 EUC-KR(CP949)로 ──
  function decode(buffer) {
    const u8 = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    if (u8.length > 1 && u8[0] === 0xFF && u8[1] === 0xFE) {
      try { return { text: new TextDecoder('utf-16le').decode(u8.subarray(2)), encoding: 'UTF-16LE' }; } catch (e) { }
    }
    if (u8.length > 1 && u8[0] === 0xFE && u8[1] === 0xFF) {
      try { return { text: new TextDecoder('utf-16be').decode(u8.subarray(2)), encoding: 'UTF-16BE' }; } catch (e) { }
    }
    let t = '';
    try { t = new TextDecoder('utf-8').decode(u8); } catch (e) { t = ''; }
    if (t && t.indexOf('\ufffd') < 0) return { text: t.replace(/^\uFEFF/, ''), encoding: 'UTF-8' };
    try {
      const k = new TextDecoder('euc-kr').decode(u8);
      if (k && k.indexOf('\ufffd') < 0) return { text: k.replace(/^\uFEFF/, ''), encoding: 'EUC-KR(CP949)' };
    } catch (e) { }
    try {
      const c = new TextDecoder('cp949').decode(u8);
      return { text: c.replace(/^\uFEFF/, ''), encoding: 'CP949' };
    } catch (e) { }
    return { text: t.replace(/^\uFEFF/, ''), encoding: 'UTF-8' };
  }

  // ── 성경 TXT → 66권 전체 절을 읽는다 (v1.2.96: 토라포션 절만이 아니라 모든 장절을 저장) ──
  // parsed.torahCount — 그중 토라포션 내장 7,817절에 해당하는 절 수 (더보기 화면의 '토라포션 N/7,817절')
  function parse(text) {
    const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r\n|\r|\n/);
    const verses = {};
    const formats = {};
    let count = 0, torahCount = 0;
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i].trim();
      if (!ln || RE_BOOK_HDR.test(ln)) continue;
      let bid = null, c = 0, v = 0, t = '', fm = '';
      let m = RE_PIPE.exec(ln);
      if (m) { bid = String(+m[1]).padStart(2, '0'); c = +m[2]; v = +m[3]; t = m[4]; fm = '01|1:1'; }
      if (!fm) { m = RE_NUM.exec(ln); if (m) { bid = String(+m[1]).padStart(2, '0'); c = +m[2]; v = +m[3]; t = m[4]; fm = '01 1:1'; } }
      if (!fm) { m = RE_KO.exec(ln); if (m) { bid = KO_MAP.get(m[1]) || null; c = +m[2]; v = +m[3]; t = m[4]; fm = '창 1:1'; } }
      if (!fm) { m = RE_EN.exec(ln); if (m) { bid = EN_MAP.get(enKey(m[1])) || null; c = +m[2]; v = +m[3]; t = m[4]; fm = 'Gen 1:1'; } }
      if (!bid || !c || !v || +bid < 1 || +bid > 66) continue;
      const key = bid + '|' + c + '|' + v;
      if (hasOwn(verses, key)) continue;
      const clean = String(t || '').replace(/\s+/g, ' ').trim();
      if (!clean) continue;
      verses[key] = clean;
      count++;
      if (hasOwn(baseVerses, key)) torahCount++;
      formats[fm] = (formats[fm] || 0) + 1;
    }
    const format = Object.keys(formats).sort((a, b) => formats[b] - formats[a])[0] || '';
    return { verses, count, torahCount, format };
  }

  // ── IndexedDB 저장 (용량 걱정 없음) · 실패하면 localStorage ──
  function idbOpen() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB 없음')); return; }
      let req;
      try { req = indexedDB.open(DB_NAME, 1); } catch (e) { reject(e); return; }
      req.onupgradeneeded = () => { const db = req.result; if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IndexedDB 열기 실패'));
      req.onblocked = () => reject(new Error('IndexedDB 차단'));
    });
  }
  function idbDo(mode, fn) {
    return idbOpen().then(db => new Promise((resolve, reject) => {
      let out;
      try {
        const tx = db.transaction(DB_STORE, mode);
        const req = fn(tx.objectStore(DB_STORE));
        req.onsuccess = () => { out = req.result; };
        req.onerror = () => reject(req.error || new Error('IndexedDB 오류'));
        tx.oncomplete = () => { try { db.close(); } catch (e) { } resolve(out); };
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error('IndexedDB 중단'));
      } catch (e) { try { db.close(); } catch (e2) { } reject(e); }
    }));
  }
  const idbGet = () => idbDo('readonly', s => s.get(DB_KEY));
  const idbPut = (obj) => idbDo('readwrite', s => s.put(obj, DB_KEY));
  const idbDel = () => idbDo('readwrite', s => s.delete(DB_KEY));

  function normalize(obj) {
    if (!obj || typeof obj !== 'object' || !obj.verses || typeof obj.verses !== 'object') return null;
    const verses = {};
    let n = 0, torahCount = 0;
    Object.keys(obj.verses).forEach(k => {
      if (!/^\d{2}\|\d{1,3}\|\d{1,3}$/.test(k)) return;
      const t = String(obj.verses[k] == null ? '' : obj.verses[k]).trim();
      if (!t) return;
      verses[k] = t; n++;
      if (hasOwn(baseVerses, k)) torahCount++;
    });
    if (!n) return null;
    return {
      fileName: String(obj.fileName || '내 성경.txt'),
      name: String(obj.name || transName(obj.fileName)),
      count: n, torahCount: torahCount, total: TOTAL,
      encoding: String(obj.encoding || ''), format: String(obj.format || ''),
      savedAt: Number(obj.savedAt) || 0,
      verses
    };
  }
  let maxCache = null;
  function apply(obj) { current = normalize(obj); maxCache = null; return !!current; }

  function load() {
    const fromLS = () => {
      try { const raw = localStorage.getItem(LS_KEY); if (raw) return apply(JSON.parse(raw)); } catch (e) { }
      current = null; return false;
    };
    return idbGet().then(v => (v ? apply(v) : fromLS())).catch(fromLS);
  }
  async function persist(obj) {
    try { await idbPut(obj); try { localStorage.removeItem(LS_KEY); } catch (e) { } return 'IndexedDB'; }
    catch (e) { localStorage.setItem(LS_KEY, JSON.stringify(obj)); return 'localStorage'; }
  }
  async function clear() {
    current = null; maxCache = null;
    try { await idbDel(); } catch (e) { }
    try { localStorage.removeItem(LS_KEY); } catch (e) { }
  }

  function init() { if (!readyPromise) readyPromise = load(); return readyPromise; }

  async function importBuffer(fileName, buffer) {
    const u8 = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer || 0);
    if (!u8.length) return { zero: true, total: TOTAL };
    const dec = decode(u8);
    const parsed = parse(dec.text);
    if (!parsed.count) return { zero: true, total: TOTAL, encoding: dec.encoding };
    const obj = normalize({
      fileName: fileName || '내 성경.txt', name: transName(fileName),
      encoding: dec.encoding, format: parsed.format,
      savedAt: Date.now(), verses: parsed.verses
    });
    if (!obj) return { zero: true, total: TOTAL, encoding: dec.encoding };
    const stored = await persist(obj);
    current = obj; maxCache = null;
    return { ok: true, count: obj.count, torahCount: obj.torahCount, total: TOTAL, name: obj.name, fileName: obj.fileName, encoding: obj.encoding, format: obj.format, stored };
  }

  const active = () => !!(current && current.count > 0);
  const verse = (key) => (active() && hasOwn(current.verses, key)) ? current.verses[key] : null;
  const info = () => active() ? { fileName: current.fileName, name: current.name, count: current.count, torahCount: current.torahCount, total: TOTAL, encoding: current.encoding, format: current.format, savedAt: current.savedAt } : null;
  const total = () => TOTAL;
  // v1.2.96: 불러온 성경에 있는 (책|장)의 가장 큰 절 번호 — 장을 넘어가는 범위의 끝을 알 때 쓴다
  function maxVerse(bid, c) {
    if (!active()) return 0;
    if (!maxCache) {
      const m = {};
      Object.keys(current.verses).forEach(k => {
        const a = k.split('|'); const ck = a[0] + '|' + a[1]; const v = +a[2];
        if (!m[ck] || v > m[ck]) m[ck] = v;
      });
      maxCache = m;
    }
    return maxCache[bid + '|' + c] || 0;
  }

  return { init, active, verse, info, total, maxVerse, importBuffer, clear, parse, decode, transName, DB_NAME, LS_KEY };
})();
