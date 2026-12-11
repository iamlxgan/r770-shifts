import { React, run } from "uebersicht";

/* ══════════════════════════════════════════════════════════════════════
   r770 — TILE / calendar   460 × 250   (좌상단 24,24 기준 타일)
   왼쪽 : 미니 달력  ·  오른쪽 : 다가오는 일정 한 줄씩
   오른쪽 위 모서리 : ● sync (캐시 삭제 + 새로고침)
   입력창(`$ add …`) UI 는 제거 — 파서·osascript 등록 함수는 내부에 남겨 둔다(미사용)
   날짜 클릭 → 그날 일정 + Calendar.app 새 일정 창, 같은 날짜 다시 클릭 → 다가오는 일정
   `cal` 클릭 → 오늘로 복귀
   데이터 : Calendar.app 의 '가족 일정' · '개인' 만 (3분 캐시)
   톤    : 짙은 불투명 카드 + 전체 모노스페이스 + 딱 떨어지는 정렬
   ══════════════════════════════════════════════════════════════════════ */

// ── AI 설정 ───────────────────────────────────────────────────────────
// 키를 넣은 모델만 씁니다. 커밋할 때는 반드시 빈 문자열로 되돌립니다.
//   gemini  AIza…    gemini-2.5-flash     (x-goog-api-key 헤더로만 전송)
//   openai  sk-…     gpt-4o-mini
//   claude  sk-ant-… claude-3-5-haiku-latest
const AI_CONFIG = {
  keys: {
    openai: "",
    gemini: "",
    claude: "",
  },
  models: {
    openai: "gpt-4o-mini",
    gemini: "gemini-2.5-flash",
    claude: "claude-3-5-haiku-latest",
  },
};

export const command = `
CACHE="/tmp/r770-tile-cal.json"
SEC=$(date +%s)
FRESH=0
if [ -s "$CACHE" ]; then
  MT=$(stat -f %m "$CACHE" 2>/dev/null || echo 0)
  [ $((SEC - MT)) -lt 180 ] && FRESH=1
fi

if [ "$FRESH" -eq 0 ]; then
  osascript -l JavaScript -e '
  var out = [];
  try {
    var now = new Date();
    var from = new Date(now.getFullYear(), now.getMonth() - 2, 1, 0, 0, 0);
    var to = new Date(now.getFullYear(), now.getMonth() + 6, 1, 0, 0, 0);
    var app = Application("Calendar");
    var cals = app.calendars();
    for (var i = 0; i < cals.length; i++) {
      var c = cals[i];
      var nm = "";
      try { nm = String(c.name()); } catch (e) { continue; }
      var sc = "";
      if (nm.indexOf("가족") >= 0) sc = "family";
      else if (nm.indexOf("개인") >= 0) sc = "personal";
      else continue;
      var evs = null;
      try {
        evs = c.events.whose({ startDate: { _greaterThanEquals: from } })();
      } catch (e) { evs = null; }
      if (evs) {
        var pick = [];
        for (var v = 0; v < evs.length; v++) {
          var sd = null;
          try { sd = evs[v].startDate(); } catch (er) { continue; }
          if (sd && sd.getTime() < to.getTime()) pick.push(evs[v]);
        }
        evs = pick;
      } else {
        try {
          var all = c.events();
          evs = [];
          for (var q = 0; q < all.length; q++) {
            var d = null;
            try { d = all[q].startDate(); } catch (er) { continue; }
            if (d && d.getTime() >= from.getTime() && d.getTime() < to.getTime()) evs.push(all[q]);
          }
        } catch (e2) { evs = null; }
      }
      if (!evs) continue;
      for (var j = 0; j < evs.length && j < 400; j++) {
        var ev = evs[j];
        var st = null;
        try { st = ev.startDate(); } catch (e) { continue; }
        var en = null;
        try { en = ev.endDate(); } catch (e) { en = null; }
        var tt = "";
        try { tt = String(ev.summary()); } catch (e) { tt = ""; }
        var ad = false;
        try { ad = (ev.alldayEvent() === true); } catch (e) { ad = false; }
        if (!st || !tt) continue;
        out.push({ t: tt, s: st.toISOString(), e: en ? en.toISOString() : "", a: ad, k: sc });
      }
    }
  } catch (e) {}
  JSON.stringify(out);
  ' > "$CACHE.tmp" 2>/dev/null
  if [ -s "$CACHE.tmp" ]; then mv "$CACHE.tmp" "$CACHE"; else rm -f "$CACHE.tmp"; fi
fi

CAL=$(cat "$CACHE" 2>/dev/null)
[ -z "$CAL" ] && CAL="[]"

RCACHE="/tmp/r770-tile-rem.json"
RFRESH=0
if [ -s "$RCACHE" ]; then
  RMT=$(stat -f %m "$RCACHE" 2>/dev/null || echo 0)
  [ $((SEC - RMT)) -lt 60 ] && RFRESH=1
fi
if [ "$RFRESH" -eq 0 ]; then
  osascript -l JavaScript -e '
  var out = [];
  try {
    var app = Application("Reminders");
    var lists = app.lists();
    for (var i = 0; i < lists.length; i++) {
      var l = lists[i];
      var ln = l.name();
      if (ln !== "To Do" && ln !== "To Do Personal") continue;
      var items = l.reminders.whose({ completed: false })();
      for (var j = 0; j < items.length; j++) {
        var r = items[j];
        var d = null;
        try { d = r.dueDate(); } catch (e) {}
        var dueTs = d ? d.getTime() : 9999999999999;
        var dueStr = d ? (String(d.getMonth() + 1).padStart(2, "0") + "/" + String(d.getDate()).padStart(2, "0")) : "";
        out.push({ id: r.id(), name: r.name(), list: ln, dueTs: dueTs, dueStr: dueStr });
      }
    }
    out.sort(function(a, b) { return a.dueTs - b.dueTs; });
  } catch (e) {}
  JSON.stringify(out.slice(0, 15));
  ' > "$RCACHE.tmp" 2>/dev/null && mv "$RCACHE.tmp" "$RCACHE"
fi
REM=$(cat "$RCACHE" 2>/dev/null)
[ -z "$REM" ] && REM="[]"

printf '{"events":%s,"todos":%s,"ts":%s}' "$CAL" "$REM" "$SEC"
`;

export const refreshFrequency = 60000;

const MONO = `"Share Tech Mono", "Galmuri11", "Menlo", monospace`;

export const className = `
  position: fixed;
  top: 24px;
  left: 24px;
  width: 460px;
  height: 250px;
  box-sizing: border-box;
  font-family: ${MONO};
  color: #f2f4f7;
  letter-spacing: 0.2px;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

/* ── 상수 · 유틸 ─────────────────────────────────────────────────────── */

const WEEK = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const MON3 = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const GREEN = "#4ade80"; // 오늘·선택일 — 입력창 프롬프트와 같은 그린
const TITLE = "#c9d1d9"; // 목록 제목 — 중립
const META = "#8b949e";  // 목록 날짜·시각 — 중립
const HINT = "#6e7681";  // 분류 힌트 · add 라벨
const GRAY = "#7b828d";
const DIM = "#646b76";
const BODY = "#d5dbe3";
const STRONG = "#e6edf3";
const OK = "#6ddba0";
const ERR = "#e88080";

function pad(n) {
  return String(n).padStart(2, "0");
}
function ymd(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function md(d) {
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
}
function mdOf(key) {
  return `${key.slice(5, 7)}/${key.slice(8, 10)}`;
}
function hhmm(d) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function addDays(d, n) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
}
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
function escSingle(s) {
  return String(s).replace(/'/g, "'\\''");
}
function runOut(res) {
  if (typeof res === "string") return res;
  return String((res && res.output) || "");
}

function readEvents(res) {
  let raw = [];
  try {
    const parsed = JSON.parse(runOut(res) || "{}");
    raw = (parsed && parsed.events) || [];
  } catch (e) {
    raw = [];
  }
  if (!Array.isArray(raw)) return [];
  const out = [];
  raw.forEach((ev) => {
    if (!ev || !ev.s) return;
    const s = new Date(ev.s);
    if (isNaN(s.getTime())) return;
    const e = ev.e ? new Date(ev.e) : null;
    const end = e && !isNaN(e.getTime()) ? e : new Date(s.getTime() + 1);
    const title = String(ev.t || "").replace(/\s+/g, " ").trim();
    if (!title) return;
    out.push({
      title,
      s,
      end,
      a: ev.a === true,
      k: ev.k === "personal" ? "personal" : "family",
      key: ymd(s),
      lastKey: ymd(new Date(end.getTime() - 1)),
    });
  });
  out.sort((a, b) => a.s - b.s);
  return out;
}

function readTodos(res) {
  try {
    const parsed = JSON.parse(runOut(res) || "{}");
    return Array.isArray(parsed && parsed.todos) ? parsed.todos : [];
  } catch (e) {
    return [];
  }
}

/* ── 파서 (로컬 규칙 · 한국어 + 영어) ───────────────────────────────── */

const DOW_KO = { 일: 0, 월: 1, 화: 2, 수: 3, 목: 4, 금: 5, 토: 6 };
const DOW_EN = {
  sun: 0, sunday: 0,
  mon: 1, monday: 1,
  tue: 2, tues: 2, tuesday: 2,
  wed: 3, weds: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
};
const MON_EN = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

const REM_STRONG = ["사기", "사야", "사올", "챙기기", "챙겨", "마감", "까지", "할일", "할 일", "투두", "하기", "제출", "보내기", "청소", "빨래", "수령", "준비물", "예약하기", "buy", "pick up", "pickup", "grab", "return", "pay ", "send ", "submit", "deadline", "due ", "remind", "todo", "to-do", "clean", "laundry", "renew", "order "];
const CAL_STRONG = ["약속", "모임", "미팅", "회의", "식사", "데이트", "방문", "치과", "병원", "생일", "기념일", "여행", "출발", "도착", "외식", "저녁", "점심", "meeting", "dinner", "lunch", "breakfast", "appointment", "dentist", "doctor", "date", "party", "flight", "trip", "reservation", "birthday", "anniversary", "standup", "sync", "visit", "coffee"];
const FAM_WORDS = ["가족", "해인", "릴리", "아내", "와이프", "우리", "부모님", "장모님", "장인", "처남", "집", "엄마", "아빠", "어머니", "아버지", "신우", "family", "wife", "mom", "dad", "parents", "home", "haein", "brother"];
const PRIV_WORDS = ["개인", "내꺼", "내 거", "혼자", "나만", "프라이빗", "personal", "alone", "myself", "private", "solo"];

function targetOf(kind, scope) {
  if (kind === "calendar") return scope === "personal" ? "개인" : "가족 일정";
  return scope === "personal" ? "To Do Personal" : "To Do";
}

function parseNatural(raw, now) {
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const src = String(raw || "").replace(/\s+/g, " ").trim();
  let s = " " + src + " ";
  let day = null;
  let time = "";
  const takeDay = (d) => {
    if (day) return;
    if (!d || isNaN(d.getTime())) return;
    day = d;
  };
  const cut = (txt) => {
    if (txt) s = s.replace(txt, " ");
  };

  // 2026-12-08 · 2026.12.8 · 2026/12/8
  let m = s.match(/(20\d{2})\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})/);
  if (m) {
    takeDay(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    cut(m[0]);
  }
  // 12월 8일
  if (!day) {
    m = s.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
    if (m) {
      const y = base.getFullYear();
      const mm = Number(m[1]);
      const dd = Number(m[2]);
      let dt = new Date(y, mm - 1, dd);
      if (dt.getTime() < addDays(base, -30).getTime()) dt = new Date(y + 1, mm - 1, dd);
      takeDay(dt);
      cut(m[0]);
    }
  }
  // dec 9 · december 9
  if (!day) {
    m = s.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*(\d{1,2})(?!\d)/i);
    if (m) {
      const y = base.getFullYear();
      const mm = MON_EN[m[1].toLowerCase()] || 1;
      const dd = Number(m[2]);
      let dt = new Date(y, mm - 1, dd);
      if (dt.getTime() < addDays(base, -30).getTime()) dt = new Date(y + 1, mm - 1, dd);
      takeDay(dt);
      cut(m[0]);
    }
  }
  // 12/8 · 12.8  (시각 19:00 과 헷갈리지 않게 / 와 . 만)
  if (!day) {
    m = s.match(/(\d{1,2})\s*[/.]\s*(\d{1,2})(?!\d)/);
    if (m) {
      const y = base.getFullYear();
      const mm = Number(m[1]);
      const dd = Number(m[2]);
      if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
        let dt = new Date(y, mm - 1, dd);
        if (dt.getTime() < addDays(base, -30).getTime()) dt = new Date(y + 1, mm - 1, dd);
        takeDay(dt);
        cut(m[0]);
      }
    }
  }
  // 상대 날짜
  if (!day) {
    const rel = [
      ["day after tomorrow", 2],
      ["글피", 3],
      ["tomorrow", 1],
      ["tmr", 1],
      ["모레", 2],
      ["내일", 1],
      ["낼", 1],
      ["tonight", 0],
      ["today", 0],
      ["오늘", 0],
    ];
    for (let i = 0; i < rel.length; i++) {
      const hit = s.toLowerCase().indexOf(rel[i][0].toLowerCase());
      if (hit >= 0) {
        takeDay(addDays(base, rel[i][1]));
        s = s.slice(0, hit) + " " + s.slice(hit + rel[i][0].length);
        break;
      }
    }
  }
  // 이번주/다음주 + 요일 · this/next monday
  if (!day) {
    let dowCh = null;
    let scope = "";
    m = s.match(/(다다음\s*주|다음\s*주|이번\s*주|담주|다다음|다음|이번)\s*(월|화|수|목|금|토|일)\s*요일(?:까지|부터)?/);
    if (m) {
      scope = m[1].replace(/\s/g, "");
      dowCh = m[2];
    } else {
      const m2 = s.match(/(월|화|수|목|금|토|일)\s*요일(?:까지|부터)?/);
      if (m2) dowCh = m2[1];
    }
    let en = null;
    if (!dowCh) {
      const m3 = s.match(/\b(this|next|coming|on)\s+(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b/i);
      const m4 = m3 ? null : s.match(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b/i);
      if (m3) en = { all: m3[0], word: m3[2], mod: m3[1] };
      else if (m4) en = { all: m4[0], word: m4[1], mod: "" };
    }
    if (dowCh) {
      let add = (DOW_KO[dowCh] - base.getDay() + 7) % 7;
      if (scope.indexOf("다다음") >= 0) add += 14;
      else if (scope.indexOf("다음") >= 0 || scope === "담주") add += 7;
      takeDay(addDays(base, add));
      if (m) cut(m[0]);
      else cut(new RegExp("(월|화|수|목|금|토|일)\\s*요일(?:까지|부터)?"));
    } else if (en) {
      const target = DOW_EN[String(en.word || "").toLowerCase()];
      if (typeof target === "number") {
        let add = (target - base.getDay() + 7) % 7;
        if (String(en.mod || "").toLowerCase() === "next") add += 7;
        takeDay(addDays(base, add));
        cut(en.all);
      }
    }
  }

  // 시각 — 오전/오후 포함 (7pm · 7:30 pm)
  if (!time) {
    m = s.match(/(\d{1,2})(?:\s*:\s*(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)/i);
    if (m) {
      let h = Number(m[1]);
      const mi = m[2] ? Number(m[2]) : 0;
      const pm = m[3].toLowerCase().indexOf("p") === 0;
      if (pm && h < 12) h += 12;
      if (!pm && h === 12) h = 0;
      if (h < 24 && mi < 60) {
        time = `${pad(h)}:${pad(mi)}`;
        cut(m[0]);
      }
    }
  }
  // noon / midnight
  if (!time) {
    if (/\bnoon\b/i.test(s)) {
      time = "12:00";
      s = s.replace(/\bnoon\b/i, " ");
    } else if (/\bmidnight\b/i.test(s)) {
      time = "00:00";
      s = s.replace(/\bmidnight\b/i, " ");
    }
  }
  // 시각 HH:MM
  if (!time) {
    m = s.match(/(\d{1,2})\s*:\s*(\d{2})(?!\d)/);
    if (m) {
      const h = Number(m[1]);
      const mi = Number(m[2]);
      if (h < 24 && mi < 60) {
        time = `${pad(h)}:${pad(mi)}`;
        cut(m[0]);
      }
    }
  }
  // 시각 N시 N분 / 오후 7시 / 저녁 7시 반
  if (!time) {
    m = s.match(/(오전|오후|아침|점심|저녁|밤|새벽|낮)?\s*(\d{1,2})\s*시(?:간)?(?:\s*(반|\d{1,2})\s*분?)?/);
    if (m) {
      const mer = m[1] || "";
      let h = Number(m[2]);
      const mi = m[3] === "반" ? 30 : m[3] ? Number(m[3]) : 0;
      if (mer === "오후" || mer === "저녁" || mer === "밤" || mer === "점심" || mer === "낮") {
        if (h < 12) h += 12;
      } else if (mer === "새벽") {
        if (h === 12) h = 0;
      } else if (!mer && h >= 1 && h <= 6) {
        h += 12; // 오전/오후 없는 1~6시는 저녁으로 본다
      }
      if (h === 24) h = 0;
      if (h < 24 && mi < 60) {
        time = `${pad(h)}:${pad(mi)}`;
        cut(m[0]);
      }
    }
  }
  // at 7 · at 7:30
  if (!time) {
    m = s.match(/\bat\s+(\d{1,2})(?:\s*:\s*(\d{2}))?\b/i);
    if (m) {
      let h = Number(m[1]);
      const mi = m[2] ? Number(m[2]) : 0;
      if (h >= 1 && h <= 6) h += 12;
      if (h < 24 && mi < 60) {
        time = `${pad(h)}:${pad(mi)}`;
        cut(m[0]);
      }
    }
  }

  // 제목: 날짜·시각 조각과 군더더기를 걷어낸다
  let title = s
    .replace(/^\s*(add|remind me to|remind me|추가|등록)\s+/i, " ")
    .replace(/^\s*(개인|personal)\s+/i, " ")
    .replace(/^\s*(까지|부터|에|에서|쯤)\s+/, " ")
    .replace(/\s+(에|에서|에는|까지|부터|쯤|정도|으로|로)$/, " ")
    .replace(/^\s*(at|on|in|by|until)\s+/i, " ")
    .replace(/^[\s,.:;"'“”‘’\-–—]+|[\s,.:;"'“”‘’\-–—]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  const lowAll = `${title} ${src}`.toLowerCase();
  const isRem = REM_STRONG.some((w) => lowAll.indexOf(w) >= 0);
  const fam = FAM_WORDS.some((w) => lowAll.indexOf(w) >= 0);
  const priv = PRIV_WORDS.some((w) => lowAll.indexOf(w) >= 0);
  const scope = priv && !fam ? "personal" : "family";
  const kind = isRem ? "reminder" : "calendar";

  if (!title) title = kind === "calendar" ? "new event" : "new todo";

  return {
    kind,
    scope,
    title,
    date: day ? ymd(day) : "",
    hasDate: !!day,
    time,
    hasTime: !!time,
    target: targetOf(kind, scope),
    raw: src,
  };
}

/* ── 슬래시 파서 (개인 / 1219 / 0945 /큰이모댁 방문/) ──────────────────
   `/` 가 2개 이상이면 슬래시 형식. 조각 순서와 무관하게 판별한다.
   AI 를 부르지 않고 즉시 결정론적으로 해석한다. */

const SLASH_SCOPE = {
  개인: ["calendar", "personal"],
  personal: ["calendar", "personal"],
  가족: ["calendar", "family"],
  family: ["calendar", "family"],
  투두: ["reminder", "personal"],
  todo: ["reminder", "personal"],
  투두개인: ["reminder", "personal"],
  투두가족: ["reminder", "family"],
  todopersonal: ["reminder", "personal"],
  todofamily: ["reminder", "family"],
};

// 2026/12/19 처럼 연도가 붙은 날짜의 `/` 는 슬래시 구분자로 세지 않는다
function isSlashForm(src) {
  const t = String(src || "").replace(/\d{4}\s*[-/.]\s*\d{1,2}\s*[-/.]\s*\d{1,2}/g, " ");
  return (t.match(/\//g) || []).length >= 2;
}

function mmddOf(y, mm, dd) {
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return null;
  const d = new Date(y, mm - 1, dd);
  if (d.getMonth() !== mm - 1 || d.getDate() !== dd) return null;
  return { y, mm, dd };
}

function hhmmOf(h, mi) {
  if (h < 0 || h > 23 || mi < 0 || mi > 59) return null;
  return `${pad(h)}:${pad(mi)}`;
}

const MER = "(오전|오후|아침|점심|저녁|밤|새벽|낮)";

function merHour(mer, h) {
  if (mer === "오후" || mer === "저녁" || mer === "밤" || mer === "점심" || mer === "낮") {
    if (h < 12) h += 12;
  } else if (mer === "새벽") {
    if (h === 12) h = 0;
  }
  return h;
}

// 12-19 · 12.19 · 12월 19일 · 2026-12-19
function slashDateOf(frag, year) {
  let m = frag.match(/^(20\d{2})\s*[-.]\s*(\d{1,2})\s*[-.]\s*(\d{1,2})$/);
  if (m) return mmddOf(Number(m[1]), Number(m[2]), Number(m[3]));
  m = frag.match(/^(\d{1,2})\s*[-.]\s*(\d{1,2})$/);
  if (m) return mmddOf(year, Number(m[1]), Number(m[2]));
  m = frag.match(/^(\d{1,2})\s*월\s*(\d{1,2})\s*일?$/);
  if (m) return mmddOf(year, Number(m[1]), Number(m[2]));
  return null;
}

// 9:45 · 오후 3:30 · 오전 11시 · 저녁 7시 반
function slashTimeOf(frag) {
  let m = frag.match(new RegExp(`^${MER}?\\s*(\\d{1,2})\\s*:\\s*(\\d{2})$`));
  if (m) {
    const h = merHour(m[1] || "", Number(m[2]));
    return hhmmOf(h === 24 ? 0 : h, Number(m[3]));
  }
  m = frag.match(new RegExp(`^${MER}?\\s*(\\d{1,2})\\s*시(?:\\s*(반|\\d{1,2})\\s*분?)?$`));
  if (m) {
    const mer = m[1] || "";
    let h = Number(m[2]);
    const mi = m[3] === "반" ? 30 : m[3] ? Number(m[3]) : 0;
    if (!mer && h >= 1 && h <= 6) h += 12;
    h = merHour(mer, h);
    if (h === 24) h = 0;
    return hhmmOf(h, mi);
  }
  return null;
}

// 1219(날짜) · 0945(시각) · 1230(둘 다) — 네 자리 숫자
function fourDigitOf(frag, year) {
  const m = frag.match(/^(\d{4})$/);
  if (!m) return null;
  const v = m[1];
  const asDate = mmddOf(year, Number(v.slice(0, 2)), Number(v.slice(2)));
  const asTime = hhmmOf(Number(v.slice(0, 2)), Number(v.slice(2)));
  if (!asDate && !asTime) return null;
  return { asDate, asTime };
}

function parseSlash(src, now) {
  const year = now.getFullYear();
  const frags = String(src || "")
    .split("/")
    .map((f) => f.replace(/\s+/g, " ").trim())
    .filter((f) => f.length > 0);
  const used = frags.map(() => false);

  let kind = "calendar";
  let scope = "personal";
  let day = null;
  let time = "";

  // 1) 범위 · 종류
  frags.forEach((f, i) => {
    const hit = SLASH_SCOPE[f.replace(/\s/g, "").toLowerCase()];
    if (hit) {
      kind = hit[0];
      scope = hit[1];
      used[i] = true;
    }
  });

  // 2) 명시적 날짜 · 시각 (12-19 · 12월 19일 · 9:45 · 오전 11시)
  frags.forEach((f, i) => {
    if (used[i]) return;
    if (!day) {
      const d = slashDateOf(f, year);
      if (d) {
        day = d;
        used[i] = true;
        return;
      }
    }
    if (!time) {
      const t = slashTimeOf(f);
      if (t) {
        time = t;
        used[i] = true;
      }
    }
  });

  // 3) 네 자리 숫자 — 앞자리가 날짜로 읽히면 날짜, 아니면 시각.
  //    둘 다 되는 값(1230)은 날짜가 비어 있으면 날짜, 이미 날짜가 있으면 시각.
  frags.forEach((f, i) => {
    if (used[i]) return;
    const four = fourDigitOf(f, year);
    if (!four) return;
    if (!day && four.asDate) {
      day = four.asDate;
      used[i] = true;
    } else if (!time && four.asTime) {
      time = four.asTime;
      used[i] = true;
    }
  });

  // 4) `12 / 19` 처럼 잘린 날짜 — 붙어 있는 한두 자리 숫자 두 조각
  if (!day) {
    const nums = [];
    frags.forEach((f, i) => {
      if (!used[i] && /^\d{1,2}$/.test(f)) nums.push(i);
    });
    for (let k = 0; k + 1 < nums.length; k++) {
      if (nums[k + 1] !== nums[k] + 1) continue;
      const d = mmddOf(year, Number(frags[nums[k]]), Number(frags[nums[k + 1]]));
      if (d) {
        day = d;
        used[nums[k]] = true;
        used[nums[k + 1]] = true;
        break;
      }
    }
  }

  // 5) 남은 조각 = 제목
  const title = frags
    .filter((f, i) => !used[i])
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  const date = day ? `${day.y}-${pad(day.mm)}-${pad(day.dd)}` : "";

  return {
    kind,
    scope,
    title,
    date,
    hasDate: !!date,
    time,
    hasTime: !!time,
    target: targetOf(kind, scope),
    raw: String(src || "").trim(),
    mode: "slash",
  };
}

// 입력 진입점 — 슬래시 형식이면 결정론 파서, 아니면 기존 자유 문장 파서
function parseInput(raw, now) {
  const src = String(raw || "").replace(/\s+/g, " ").trim();
  return isSlashForm(src) ? parseSlash(src, now) : parseNatural(src, now);
}

/* ── AI (gemini → openai → claude) ──────────────────────────────────── */

function aiKeyOf(p) {
  return String((AI_CONFIG.keys || {})[p] || "").trim();
}
function aiModelOf(p) {
  return String((AI_CONFIG.models || {})[p] || "").trim();
}
function aiProvider() {
  const order = ["gemini", "openai", "claude"];
  for (let i = 0; i < order.length; i++) {
    if (aiKeyOf(order[i])) return order[i];
  }
  return "";
}
function aiTextOf(p, j) {
  if (!j) return "";
  if (p === "gemini") {
    const c = j.candidates && j.candidates[0];
    return (c && c.content && c.content.parts && c.content.parts[0] && c.content.parts[0].text) || "";
  }
  if (p === "claude") {
    const c = j.content && j.content[0];
    return (c && c.text) || "";
  }
  const c = j.choices && j.choices[0];
  return (c && c.message && c.message.content) || "";
}

function aiCurl(p, prompt, maxTokens) {
  const key = aiKeyOf(p);
  const model = aiModelOf(p);
  if (p === "gemini") {
    const body = JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.1, maxOutputTokens: maxTokens || 300, responseMimeType: "application/json" },
    });
    return `curl -sS -m 25 -X POST 'https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent' -H 'Content-Type: application/json' -H 'x-goog-api-key: ${escSingle(key)}' -d '${escSingle(body)}'`;
  }
  if (p === "claude") {
    const body = JSON.stringify({
      model,
      max_tokens: maxTokens || 300,
      temperature: 0.1,
      messages: [{ role: "user", content: prompt }],
    });
    return `curl -sS -m 25 -X POST 'https://api.anthropic.com/v1/messages' -H 'content-type: application/json' -H 'x-api-key: ${escSingle(key)}' -H 'anthropic-version: 2023-06-01' -d '${escSingle(body)}'`;
  }
  const body = JSON.stringify({
    model,
    temperature: 0.1,
    max_tokens: maxTokens || 300,
    response_format: { type: "json_object" },
    messages: [{ role: "user", content: prompt }],
  });
  return `curl -sS -m 25 -X POST 'https://api.openai.com/v1/chat/completions' -H 'content-type: application/json' -H 'authorization: Bearer ${escSingle(key)}' -d '${escSingle(body)}'`;
}

async function parseWithAi(raw, provider, now) {
  const prompt = [
    "한국어 또는 영어 한 문장을 macOS 캘린더 이벤트/미리알림 등록 값으로 바꾸는 도구다.",
    "설명 없이 JSON 객체 하나만 출력한다.",
    `오늘: ${ymd(now)} · 지금: ${pad(now.getHours())}:${pad(now.getMinutes())}`,
    `문장: ${raw}`,
    '스키마: {"kind":"calendar"|"reminder","scope":"family"|"personal","title":"...","date":"YYYY-MM-DD"|"","time":"HH:MM"|""}',
    "규칙:",
    "1. title은 날짜·시각·조사(에/에서/까지 따위)를 떼어낸 짧은 명사구. 사용자가 쓴 말을 최대한 살린다.",
    "2. date는 오늘 기준 절대 날짜. tomorrow·내일·모레·이번주 금요일·다음주 월요일·12월 8일·12/8·dec 9 을 계산한다. 없으면 빈 문자열.",
    "3. time은 24시간제 HH:MM. 7pm·저녁 7시는 19:00, 9시 반은 09:30. 없으면 빈 문자열(약속인데 시각이 없으면 종일).",
    "4. kind: 사기·챙기기·마감·까지·할일·제출·준비물·buy·pick up·pay 같은 행동은 reminder, 약속·모임·식사·예약·회의·병원·방문·출발은 calendar.",
    "5. scope: 가족·해인·릴리·아내·우리·부모님·장모님·집·family·wife·home 이면 family, 개인·혼자·내꺼·나만·personal·alone 이면 personal. 그 밖에는 family.",
    "6. 확실하지 않은 값은 지어내지 말고 빈 문자열로 둔다.",
    '출력 예: {"kind":"calendar","scope":"family","title":"dinner with haein","date":"2026-12-09","time":"19:00"}',
  ].join("\n");
  const res = await run(aiCurl(provider, prompt, 300));
  const rawOut = runOut(res) || "{}";
  let j = null;
  try {
    j = JSON.parse(rawOut);
  } catch (e) {
    throw new Error(rawOut.slice(0, 60) || "bad response");
  }
  if (j.error) throw new Error((j.error && j.error.message) || "api error");
  const text = aiTextOf(provider, j);
  if (!text) throw new Error("empty response");
  const cleaned = String(text).replace(/```json/gi, "").replace(/```/g, "").trim();
  const obj = JSON.parse(cleaned);
  if (!obj || (obj.kind !== "calendar" && obj.kind !== "reminder")) throw new Error("no kind");
  return obj;
}

function mergeAi(rule, ai) {
  if (!ai || !ai.kind) return rule;
  const kind = ai.kind === "reminder" ? "reminder" : "calendar";
  const scope = ai.scope === "personal" ? "personal" : "family";
  const okDate = /^\d{4}-\d{2}-\d{2}$/.test(String(ai.date || ""));
  const okTime = /^\d{1,2}:\d{2}$/.test(String(ai.time || ""));
  const out = Object.assign({}, rule, {
    kind,
    scope,
    title: String(ai.title || "").trim() || rule.title,
    date: okDate ? ai.date : rule.date,
    time: okTime ? pad(Number(String(ai.time).split(":")[0])) + ":" + String(ai.time).split(":")[1] : rule.time,
  });
  out.hasDate = !!out.date;
  out.hasTime = !!out.time;
  out.target = targetOf(out.kind, out.scope);
  return out;
}

/* ── 실제 등록 (osascript · argv) ────────────────────────────────────── */

function registerEntry(p) {
  const script = [
    "on run argv",
    "  set t to item 1 of argv",
    "  set dstr to item 2 of argv",
    "  set tstr to item 3 of argv",
    "  set mmode to item 4 of argv",
    "  set tgt to item 5 of argv",
    '  set hasDay to (dstr is not "")',
    "  set d0 to current date",
    "  if hasDay then",
    "    set y to (text 1 thru 4 of dstr) as integer",
    "    set mo to (text 6 thru 7 of dstr) as integer",
    "    set da to (text 9 thru 10 of dstr) as integer",
    "    set day of d0 to 1",
    "    set year of d0 to y",
    "    set month of d0 to mo",
    "    set day of d0 to da",
    "  end if",
    '  if tstr is not "" then',
    "    set hh to (text 1 thru 2 of tstr) as integer",
    "    set mi to (text 4 thru 5 of tstr) as integer",
    "    set time of d0 to hh * 3600 + mi * 60",
    "  else",
    "    set time of d0 to 32400",
    "  end if",
    '  if mmode is "cal" then',
    '    tell application "Calendar"',
    "      set chosen to missing value",
    "      repeat with c in calendars",
    "        if name of c is tgt then set chosen to c",
    "      end repeat",
    "      if chosen is missing value then set chosen to first calendar",
    "      set endD to d0 + 3600",
    '      set isAll to (tstr is "")',
    "      tell chosen",
    "        make new event with properties {summary:t, start date:d0, end date:endD, allday event:isAll}",
    "      end tell",
    '      return "calendar:" & (name of chosen)',
    "    end tell",
    "  else",
    '    tell application "Reminders"',
    "      set chosen to missing value",
    "      repeat with l in lists",
    "        if name of l is tgt then set chosen to l",
    "      end repeat",
    "      if chosen is missing value then set chosen to default list",
    "      if hasDay then",
    "        tell chosen to make new reminder with properties {name:t, due date:d0, remind me date:d0}",
    "      else",
    "        tell chosen to make new reminder with properties {name:t}",
    "      end if",
    '      return "reminder:" & (name of chosen)',
    "    end tell",
    "  end if",
    "end run",
  ].join("\n");
  const cmd = `cat > /tmp/r770-tile-add.applescript <<'R770SCPT'\n${script}\nR770SCPT\nrm -f /tmp/r770-tile-cal.json\nosascript /tmp/r770-tile-add.applescript '${escSingle(p.title)}' '${escSingle(p.date || "")}' '${escSingle(p.time || "")}' '${p.kind === "calendar" ? "cal" : "rem"}' '${escSingle(p.target || "")}' 2>&1`;
  return Promise.resolve()
    .then(() => run(cmd))
    .then((res) => {
      const out = runOut(res).trim();
      const lines = out.split("\n").filter((x) => String(x).trim());
      const last = lines.length ? lines[lines.length - 1].trim() : "";
      const ok = /^(calendar|reminder):/.test(last);
      return {
        ok,
        target: ok ? last.split(":").slice(1).join(":") : "",
        err: ok ? "" : (out.slice(0, 160) || "osascript error"),
      };
    })
    .catch((e) => ({ ok: false, target: "", err: String((e && e.message) || e) }));
}

function refreshWidget() {
  run('osascript -e \'tell application id "tracesOf.Uebersicht" to refresh\' 2>/dev/null || osascript -e \'tell application "Übersicht" to refresh\' 2>/dev/null');
}

/* ── 화면 ────────────────────────────────────────────────────────────── */

let logSeq = 0;

const TileCalendar = (props) => {
  const [sel, setSel] = React.useState(null);
  const [monthOff, setMonthOff] = React.useState(0);
  const [input, setInput] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [log, setLog] = React.useState([]);
  const [showLog, setShowLog] = React.useState(false);
  const inputRef = React.useRef(null);
  const hideTimer = React.useRef(null);
  const [focusOn, setFocusOn] = React.useState(false);
  const [syncFlash, setSyncFlash] = React.useState(false);
  const [rightTab, setRightTab] = React.useState("events"); // events | todo
  const [doneIds, setDoneIds] = React.useState({});

  const events = readEvents(props);
  const todos = readTodos(props).filter((t) => !doneIds[t.id]);
  const now = new Date();
  const nowMs = now.getTime();
  const todayKey = ymd(now);

  const base = new Date(now.getFullYear(), now.getMonth() + monthOff, 1);
  const year = base.getFullYear();
  const month = base.getMonth();

  const startDow = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length < 42) cells.push(null);

  const upcoming = events.filter((ev) => ev.end.getTime() > nowMs);
  const dayEvents = sel ? events.filter((ev) => ev.key <= sel && sel <= ev.lastKey) : null;
  const all = dayEvents || upcoming;
  const shown = all.slice(0, 5);
  const more = all.length - shown.length;
  const famN = dayEvents ? dayEvents.filter((ev) => ev.k === "family").length : 0;
  const perN = dayEvents ? dayEvents.filter((ev) => ev.k === "personal").length : 0;

  // 입력 중 실시간 분류 힌트 (색 없이 텍스트만)
  const hint = (() => {
    const txt = String(input || "").trim();
    if (!txt) return "";
    try {
      const p = parseInput(txt, now);
      if (p.mode === "slash") {
        const ttl = p.title ? ` · "${p.title}"` : " · no title";
        if (p.kind === "reminder") {
          return `→ ${p.scope} · todo${p.date ? ` ${mdOf(p.date)}` : ""}${p.time ? ` ${p.time}` : ""}${ttl}`;
        }
        const w = p.date ? `${mdOf(p.date)}${p.time ? ` ${p.time}` : " all-day"}` : "no date";
        return `→ ${p.scope} · ${w}${ttl}`;
      }
      if (p.kind === "reminder") {
        return `→ ${p.scope} · todo${p.date ? ` ${mdOf(p.date)}` : ""}${p.time ? ` ${p.time}` : ""}`;
      }
      const when = p.date ? `${mdOf(p.date)}${p.time ? ` ${p.time}` : " all-day"}` : "no date";
      return `→ ${p.scope} · ${when}`;
    } catch (e) {
      return "";
    }
  })();

  const pick = (day) => {
    if (!day) return;
    const key = `${year}-${pad(month + 1)}-${pad(day)}`;
    setSel((prev) => (prev === key ? null : key));
  };

  const focusInput = (pre) => {
    if (typeof pre === "string") setInput(pre);
    setTimeout(() => {
      const el = inputRef.current;
      if (!el) return;
      try {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      } catch (e) {}
    }, 60);
  };

  // Calendar.app 을 그 날짜(09:00) 화면으로 바로 이동시킨다.
  // 렌더를 막지 않게 비동기로 던지고, 실패는 조용히 삼킨다.
  const openCalendarAt = (y, mo, da) => {
    const lines = [
      "set d to current date",
      `set year of d to ${y}`,
      "set day of d to 1",
      `set month of d to ${mo}`,
      `set day of d to ${da}`,
      "set time of d to 9 * 3600",
      'tell application "Calendar" to activate',
      'tell application "Calendar" to view calendar at d',
    ];
    const cmd = "osascript " + lines.map((l) => `-e '${escSingle(l)}'`).join(" ") + " 2>/dev/null";
    try {
      Promise.resolve()
        .then(() => run(cmd))
        .catch(() => {});
    } catch (e) {}
  };

  const openEventDay = (ev) => {
    const k = String((ev && (ev.key || (ev.s || "").slice(0, 10))) || "");
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k);
    if (!m) return;
    openCalendarAt(Number(m[1]), Number(m[2]), Number(m[3]));
  };

  const pickDay = (day) => {
    if (!day) return;
    const key = `${year}-${pad(month + 1)}-${pad(day)}`;
    const same = sel === key;
    pick(day);
    if (!same) {
      focusInput(`${mdOf(key)} `);
      openCalendarAt(year, month + 1, day);
    }
  };

  const backToday = () => {
    setMonthOff(0);
    setSel(null);
  };

  const toggleTodoDone = (id) => {
    setDoneIds((prev) => ({ ...prev, [id]: true }));
    const safe = escSingle(id).replace(/"/g, '\\"');
    const cmd =
      `rm -f /tmp/r770-tile-rem.json; ` +
      `osascript -l JavaScript -e 'var app = Application("Reminders"); var r = app.reminders.byId("${safe}"); r.completed = true;' 2>/dev/null; ` +
      `osascript -e 'tell application id "tracesOf.Uebersicht" to refresh' 2>/dev/null`;
    try {
      Promise.resolve().then(() => run(cmd)).catch(() => {});
    } catch (e) {}
  };

  // ● sync — 캐시를 지우고 Übersicht 새로고침, 0.3초 밝게 깜박인다
  const doSync = () => {
    setSyncFlash(true);
    const cmd =
      "rm -f /tmp/r770-tile-cal.json /tmp/r770-tile-rem.json; " +
      "osascript -e 'tell application id \"tracesOf.Uebersicht\" to refresh' 2>/dev/null || " +
      "osascript -e 'tell application \"Übersicht\" to refresh' 2>/dev/null";
    try {
      Promise.resolve()
        .then(() => run(cmd))
        .catch(() => {});
    } catch (e) {}
    setTimeout(() => setSyncFlash(false), 300);
  };

  /* ── 등록 파이프라인 ── */
  const pushLog = (spans) => {
    const id = ++logSeq;
    setLog((prev) => prev.concat([{ id, spans }]));
    return id;
  };
  const patchLog = (id, spans) => {
    setLog((prev) => prev.map((l) => (l.id === id ? { id, spans } : l)));
  };

  async function runAdd(raw) {
    const txt = String(raw || "").trim();
    if (!txt || busy) return;
    if (hideTimer.current) clearTimeout(hideTimer.current);
    setBusy(true);
    setShowLog(true);
    setLog([]);
    setInput("");
    pushLog([
      { t: "❯", c: GREEN },
      { t: " add ", c: GRAY },
      { t: txt, c: STRONG },
    ]);
    await sleep(130);

    // [1/4] parse — 슬래시 형식은 결정론 파싱(즉시), 그 외는 규칙 파서 → 키가 있으면 AI 보정
    const provider = aiProvider();
    let p = parseInput(txt, new Date());
    const slash = p.mode === "slash";
    const id1 = pushLog([
      { t: "[1/4]", c: DIM },
      { t: " parse", c: BODY },
    ]);
    await sleep(220);
    if (slash) {
      patchLog(id1, [
        { t: "[1/4]", c: DIM },
        { t: " parse", c: BODY },
        { t: "  (slash)", c: DIM },
      ]);
      if (!p.title) {
        await sleep(180);
        pushLog([
          { t: "[!]", c: DIM },
          { t: " no title", c: ERR },
        ]);
        setBusy(false);
        hideTimer.current = setTimeout(() => setShowLog(false), 2600);
        return;
      }
    } else if (provider) {
      try {
        const ai = await parseWithAi(txt, provider, new Date());
        p = mergeAi(p, ai);
        patchLog(id1, [
          { t: "[1/4]", c: DIM },
          { t: " parse", c: BODY },
          { t: `  (${provider})`, c: DIM },
        ]);
      } catch (e) {
        patchLog(id1, [
          { t: "[1/4]", c: DIM },
          { t: " parse", c: BODY },
          { t: "  (local rules · ai failed)", c: DIM },
        ]);
      }
    } else {
      patchLog(id1, [
        { t: "[1/4]", c: DIM },
        { t: " parse", c: BODY },
        { t: "  (local rules · no key)", c: DIM },
      ]);
      await sleep(240);
    }

    // [2/4] classify
    const when = p.date ? mdOf(p.date) : "no date";
    const whenFull = when + (p.time ? ` ${p.time}` : p.kind === "calendar" ? " all-day" : "");
    await sleep(240);
    pushLog([
      { t: "[2/4]", c: DIM },
      { t: " classify → ", c: BODY },
      { t: p.scope, c: TITLE },
      { t: ` · ${whenFull}`, c: DIM },
    ]);

    // [3/4] apply
    await sleep(260);
    pushLog([
      { t: "[3/4]", c: DIM },
      { t: " apply", c: BODY },
      { t: p.kind === "calendar" ? "  · Calendar.app" : "  · Reminders.app", c: DIM },
    ]);
    const res = await registerEntry(p);
    await sleep(220);

    // [4/4] result
    if (res.ok) {
      pushLog([
        { t: "[4/4]", c: DIM },
        { t: " ✓ committed", c: OK },
        { t: `  → ${res.target}`, c: DIM },
      ]);
      if (p.date) {
        const d = new Date(p.date + "T00:00:00");
        setMonthOff((d.getFullYear() - now.getFullYear()) * 12 + (d.getMonth() - now.getMonth()));
        setSel(p.date);
      }
      setTimeout(refreshWidget, 900);
    } else {
      pushLog([
        { t: "[4/4]", c: DIM },
        { t: " ✗ failed", c: ERR },
        { t: `  ${String(res.err || "unknown").slice(0, 120)}`, c: ERR },
      ]);
    }
    setBusy(false);
    hideTimer.current = setTimeout(() => setShowLog(false), res.ok ? 2000 : 3200);
  }

  const onKey = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      runAdd(input);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setInput("");
    }
  };

  const navStyle = {
    background: "transparent",
    border: 0,
    color: GRAY,
    fontSize: 13,
    lineHeight: "14px",
    padding: "0px 4px",
    borderRadius: 4,
    cursor: "pointer",
    fontFamily: "inherit",
    letterSpacing: 0,
  };

  const inputStyle = {
    flex: 1,
    minWidth: 0,
    background: "transparent",
    border: 0,
    borderBottom: "1px solid rgba(255,255,255,0.16)",
    outline: "none",
    boxShadow: "none",
    color: STRONG,
    fontSize: 12,
    fontFamily: "inherit",
    letterSpacing: 0.2,
    padding: "0 0 3px 0",
    caretColor: "#4ade80",
    borderRadius: 0,
    userSelect: "text",
    WebkitUserSelect: "text",
  };

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        background: "rgba(20,22,26,0.84)",
        border: "1px solid rgba(255,255,255,0.07)",
        borderRadius: 16,
        boxShadow: "0 12px 32px rgba(0,0,0,0.35)",
        WebkitBackdropFilter: "blur(20px)",
        backdropFilter: "blur(20px)",
        padding: "13px 16px",
        overflow: "hidden",
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap');
        @import url('https://cdn.jsdelivr.net/npm/galmuri/dist/galmuri.css');
        .r770tc-nav:hover { color: #ffffff !important; background: rgba(255,255,255,0.07) !important; }
        .r770tc-sync:hover { color: #ffffff !important; }
        .r770tc-cal { cursor: pointer; }
        .r770tc-cal:hover { color: #ffffff !important; }
        .r770tc-day { cursor: pointer; }
        .r770tc-day:hover .r770tc-num { background: rgba(255,255,255,0.07); }
        .r770tc-day:hover .r770tc-num.is-today { background: transparent; }
        .r770tc-num.is-sel, .r770tc-num.is-sel.is-today { background: ${GREEN}; color: #0f1116; border-color: transparent; }
        .r770tc-day:hover .r770tc-num.is-sel { background: ${GREEN}; }
        .r770tc-tab { cursor: pointer; transition: color 120ms ease; }
        .r770tc-tab:hover { color: #ffffff !important; }
        .r770tc-add::placeholder { color: #4f5663; }
        .r770tc-add:focus { border-bottom-color: rgba(255,255,255,0.28) !important; }
      `}</style>

      {showLog ? (
        /* ── 파이프라인 로그 (전체 폭) ── */
        <div
          style={{
            flex: 1,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            gap: 5,
            padding: "0 2px",
            overflow: "hidden",
          }}
        >
          {log.map((l) => (
            <div
              key={l.id}
              style={{
                display: "flex",
                alignItems: "baseline",
                minWidth: 0,
                fontSize: 12,
                lineHeight: "16px",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {l.spans.map((sp, i) => (
                <span key={i} style={{ color: sp.c, flex: "0 0 auto" }}>
                  {sp.t}
                </span>
              ))}
            </div>
          ))}
        </div>
      ) : (
        /* ── 달력 + 일정 ── */
        <div style={{ flex: 1, minHeight: 0, display: "flex" }}>
          {/* 카드 기준 절대 배치 — ● sync */}
          <span
            className="r770tc-sync"
            onClick={doSync}
            title="refresh"
            style={{
              position: "absolute",
              top: 13,
              right: 16,
              height: 16,
              zIndex: 2,
              display: "flex",
              alignItems: "center",
              gap: 5,
              fontSize: 11.5,
              lineHeight: "16px",
              color: syncFlash ? STRONG : GRAY,
              letterSpacing: 0.2,
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: "50%",
                background: GREEN,
                opacity: syncFlash ? 1 : busy ? 0.4 : 0.9,
                boxShadow: syncFlash ? `0 0 6px ${GREEN}` : "none",
                transition: "opacity 120ms ease-out, box-shadow 120ms ease-out",
              }}
            />
            sync
          </span>
          {/* 왼쪽 : 미니 달력 */}
          <div style={{ flex: "1 1 55%", minWidth: 0, display: "flex", flexDirection: "column" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                height: 15,
                paddingLeft: 1,
              }}
            >
              <div style={{ display: "flex", alignItems: "baseline", gap: 7 }}>
                <span
                  className="r770tc-cal"
                  onClick={backToday}
                  title="today"
                  style={{ fontSize: 10, color: GRAY, letterSpacing: 0.2 }}
                >
                  cal
                </span>
                <span style={{ fontSize: 12, color: STRONG, letterSpacing: 1, fontWeight: 600 }}>
                  {MON3[month]}
                </span>
                <span style={{ fontSize: 11, color: "#8b949e", letterSpacing: 0.2 }}>{year}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                {/* sync 는 카드 오른쪽 위 모서리로 이동 — 여기 자리(약 44px)만큼 네비를 왼쪽으로 비킨다 */}
                <div style={{ display: "flex", gap: 0, marginRight: 44 }}>
                  <button className="r770tc-nav" style={navStyle} onClick={() => setMonthOff((v) => v - 1)}>
                    ‹
                  </button>
                  <button className="r770tc-nav" style={navStyle} onClick={() => setMonthOff((v) => v + 1)}>
                    ›
                  </button>
                </div>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(7, 1fr)",
                marginTop: 9,
                marginBottom: 2,
              }}
            >
              {WEEK.map((w, i) => (
                <div
                  key={w}
                  style={{
                    textAlign: "center",
                    fontSize: 10,
                    letterSpacing: 0.2,
                    color: w === "sun" ? "rgba(232,128,128,0.82)" : DIM,
                  }}
                >
                  {w}
                </div>
              ))}
            </div>

            <div
              style={{
                flex: 1,
                display: "grid",
                gridTemplateColumns: "repeat(7, 1fr)",
                gridTemplateRows: "repeat(6, 1fr)",
              }}
            >
              {cells.map((day, idx) => {
                if (!day) return <div key={`e${idx}`} />;
                const key = `${year}-${pad(month + 1)}-${pad(day)}`;
                const isToday = key === todayKey;
                const isSel = key === sel;
                return (
                  <div
                    key={key}
                    className="r770tc-day"
                    onClick={() => pickDay(day)}
                    style={{ display: "flex", alignItems: "center", justifyContent: "center" }}
                  >
                    <span
                      className={`r770tc-num${isToday ? " is-today" : ""}${isSel ? " is-sel" : ""}`}
                      style={{
                        width: 24,
                        height: 20,
                        boxSizing: "border-box",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        borderRadius: 4,
                        fontSize: 12,
                        fontVariantNumeric: "tabular-nums",
                        letterSpacing: 0.2,
                        color: isSel ? "#0f1116" : isToday ? "#e6edf3" : "#c9cdd4",
                        border: isToday ? `1px solid ${GREEN}` : "1px solid transparent",
                        fontWeight: isSel ? 600 : 400,
                      }}
                    >
                      {day}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 가운데 : 세로 구분선 */}
          <div style={{ flex: "0 0 1px", background: "rgba(255,255,255,0.08)", margin: "14px 12px 18px 12px" }} />

          {/* 오른쪽 : 일정 / 리마인더 전환 목록 */}
          <div
            style={{
              flex: "0 0 45%",
              maxWidth: "45%",
              minWidth: 0,
              display: "flex",
              flexDirection: "column",
              minHeight: 0,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                height: 15,
                paddingLeft: 1,
                paddingRight: 44,
                gap: 6,
              }}
            >
              <span
                onClick={() => setRightTab("events")}
                className="r770tc-tab"
                style={{
                  fontSize: 10,
                  color: rightTab === "events" ? GREEN : "#9ca3af",
                  letterSpacing: 0.2,
                }}
              >
                {sel ? `// ${mdOf(sel)}` : "// cal"}
              </span>
              <span style={{ fontSize: 9, color: DIM }}>·</span>
              <span
                onClick={() => setRightTab("todo")}
                className="r770tc-tab"
                style={{
                  fontSize: 10,
                  color: rightTab === "todo" ? GREEN : todos.length > 0 ? "#b0b7c3" : GRAY,
                  letterSpacing: 0.2,
                }}
              >
                {`todo(${todos.length})`}
              </span>
            </div>

            {rightTab === "todo" ? (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  marginTop: 8,
                  minHeight: 0,
                  overflow: "hidden",
                }}
              >
                {todos.length === 0 ? (
                  <div style={{ fontSize: 10.5, color: DIM, letterSpacing: 0.2 }}>no open tasks</div>
                ) : (
                  todos.slice(0, 6).map((td) => (
                    <div
                      key={td.id}
                      onClick={() => toggleTodoDone(td.id)}
                      title="클릭하면 완료 처리됩니다"
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        minWidth: 0,
                        height: 14,
                        cursor: "pointer",
                      }}
                    >
                      <span
                        style={{
                          flex: "0 0 8px",
                          height: 8,
                          borderRadius: 2,
                          border: `1px solid ${td.list === "To Do Personal" ? "rgba(103,232,249,0.5)" : "rgba(255,255,255,0.28)"}`,
                        }}
                      />
                      <span
                        style={{
                          flex: 1,
                          minWidth: 0,
                          fontSize: 9.5,
                          lineHeight: "14px",
                          letterSpacing: 0.1,
                          color: TITLE,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          transform: "translateY(1.4px)",
                        }}
                      >
                        {td.name}
                      </span>
                      {td.dueStr ? (
                        <span
                          style={{
                            flex: "0 0 auto",
                            fontSize: 9.5,
                            color: td.dueTs < nowMs ? "#f59e0b" : META,
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {td.dueStr}
                        </span>
                      ) : null}
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                  marginTop: 8,
                  minHeight: 0,
                  overflow: "hidden",
                }}
              >
                {all.length === 0 ? (
                  <div style={{ fontSize: 10.5, color: DIM, letterSpacing: 0.2 }}>no events</div>
                ) : (
                  shown.map((ev, i) => (
                    <div
                      key={`${ev.key}-${i}`}
                      onClick={() => openEventDay(ev)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 7,
                        minWidth: 0,
                        height: 14,
                        cursor: "pointer",
                      }}
                    >
                      <span
                        style={{
                          flex: "0 0 32px",
                          fontSize: 10,
                          lineHeight: "14px",
                          color: META,
                          fontVariantNumeric: "tabular-nums",
                          letterSpacing: 0.2,
                        }}
                      >
                        {dayEvents ? (ev.a ? "all" : hhmm(ev.s)) : md(ev.s)}
                      </span>
                      <span
                        style={{
                          flex: 1,
                          minWidth: 0,
                          fontSize: 9.5,
                          lineHeight: "14px",
                          letterSpacing: 0.1,
                          color: TITLE,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          transform: "translateY(1.4px)",
                        }}
                      >
                        {ev.title}
                      </span>
                    </div>
                  ))
                )}
                {more > 0 ? (
                  <div style={{ fontSize: 10, color: DIM, letterSpacing: 0.2 }}>{`+${more} more`}</div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── 아래 : `$ add` 입력창 블록은 화면에서 제거 (파서·등록 함수는 내부에 유지) ── */}
    </div>
  );
};

export const render = (props) => <TileCalendar {...props} />;
