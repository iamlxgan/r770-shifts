import { React, run } from "uebersicht";

/* ══════════════════════════════════════════════════════════════════════
   r770-mac — macOS 네이티브 감성
   왼쪽 달력(가족 · 개인 · 근무) · 오른쪽 위 미리알림 · 오른쪽 아래 한 줄 입력
   입력한 문장은 AI(또는 로컬 규칙)가 분류해 Calendar.app / Reminders.app 에 넣는다.
   ══════════════════════════════════════════════════════════════════════ */

// 키를 넣은 모델만 쓰입니다. 설치 명령이 perl로 주입하며, 커밋할 때는 빈 문자열로 둡니다.
//   gemini  AIza…  gemini-2.5-flash
//   openai  sk-…   gpt-4o-mini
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

const AI_ORDER = ["gemini", "openai", "claude"];

/* ── 색 ─────────────────────────────────────────────────────────────── */
const C = {
  card: "rgba(250,250,252,0.96)",
  title: "#1d1d1f",
  body: "#3a3a3c",
  sub: "#8e8e93",
  faint: "#c7c7cc",
  line: "rgba(60,60,67,0.12)",
  soft: "rgba(120,120,128,0.10)",
  blue: "#0A84FF",
  orange: "#FF9F0A",
  green: "#34C759",
  red: "#FF3B30",
};

const SCOPE = {
  family: { dot: "#FF9F0A", label: "가족" },
  personal: { dot: "#0A84FF", label: "개인" },
  shift: { dot: "#34C759", label: "근무" },
  other: { dot: "#8e8e93", label: "일정" },
};

const DAY_KO = ["일", "월", "화", "수", "목", "금", "토"];

/* ══════════════════════════════════════════════════════════════════════
   셸 — Calendar.app 이벤트(4분 캐시) + Reminders.app 미완료 항목
   ══════════════════════════════════════════════════════════════════════ */
export const command = `
CACHE="/tmp/r770-mac-cal.json"
SEC=$(date +%s)
FRESH=0
if [ -s "$CACHE" ]; then
  MT=$(stat -f %m "$CACHE" 2>/dev/null || echo 0)
  [ $((SEC - MT)) -lt 240 ] && FRESH=1
fi

if [ "$FRESH" -eq 0 ]; then
  osascript -l JavaScript -e '
  var out = [];
  try {
    var now = new Date();
    var from = new Date(now.getFullYear(), now.getMonth() - 2, 1, 0, 0, 0);
    var to = new Date(now.getFullYear(), now.getMonth() + 3, 1, 0, 0, 0);
    var app = Application("Calendar");
    var cals = app.calendars();
    for (var i = 0; i < cals.length; i++) {
      var c = cals[i];
      var nm = "";
      try { nm = String(c.name()); } catch (e) { continue; }
      var sc = "";
      if (nm.indexOf("가족") >= 0) sc = "family";
      else if (nm.indexOf("근무") >= 0) sc = "shift";
      else if (nm.indexOf("개인") >= 0) sc = "personal";
      else continue;
      var evs = null;
      try {
        evs = c.events.whose({ startDate: { _greaterThanEquals: from, _lessThan: to } })();
      } catch (e) {
        evs = null;
      }
      if (!evs) {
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
        if (!st) continue;
        var en = null;
        try { en = ev.endDate(); } catch (e) { en = null; }
        var tt = "";
        try { tt = String(ev.summary()); } catch (e) { tt = ""; }
        var ad = false;
        try { ad = (ev.alldayEvent() === true); } catch (e) { ad = false; }
        out.push({ t: tt, s: st.toISOString(), e: en ? en.toISOString() : "", a: ad, c: nm, k: sc });
      }
    }
  } catch (e) {}
  JSON.stringify(out);
  ' > "$CACHE.tmp" 2>/dev/null
  if [ -s "$CACHE.tmp" ]; then mv "$CACHE.tmp" "$CACHE"; else rm -f "$CACHE.tmp"; fi
fi

CAL=$(cat "$CACHE" 2>/dev/null)
[ -z "$CAL" ] && CAL="[]"

REM=$(osascript -l JavaScript -e '
var out = { todo: [], personal: [] };
var BLOCK = ["민원", "과태료", "압류", "지방세", "체납", "국민신문고", "범칙금"];
function blocked(s) {
  var v = String(s || "");
  for (var i = 0; i < BLOCK.length; i++) { if (v.indexOf(BLOCK[i]) >= 0) return true; }
  return false;
}
try {
  var app = Application("Reminders");
  var lists = app.lists();
  for (var i = 0; i < lists.length; i++) {
    var l = lists[i];
    var nm = "";
    try { nm = String(l.name()); } catch (e) { continue; }
    var low = nm.trim().toLowerCase();
    var tag = "";
    if (low === "to do") tag = "todo";
    else if (low === "personal" || low === "to do personal") tag = "personal";
    if (!tag) continue;
    var items = [];
    try { items = l.reminders.whose({ completed: false })(); } catch (e) { items = []; }
    for (var j = 0; j < items.length && j < 40; j++) {
      var r = items[j];
      var name = "";
      try { name = String(r.name()); } catch (e) { continue; }
      if (blocked(name)) continue;
      var id = "";
      try { id = String(r.id()); } catch (e) { id = ""; }
      var due = null;
      try { due = r.dueDate(); } catch (e) { due = null; }
      out[tag].push({ id: id, name: name, list: nm, due: due ? due.toISOString() : "" });
    }
  }
} catch (e) {}
JSON.stringify(out);
' 2>/dev/null)
[ -z "$REM" ] && REM='{"todo":[],"personal":[]}'

printf '{"cal":%s,"rem":%s,"ts":%s}' "$CAL" "$REM" "$SEC"
`;

export const refreshFrequency = 60000;

export const className = `
  position: fixed;
  top: 64px;
  left: 50%;
  margin-left: -560px;
  width: 1120px;
  height: 660px;
  font-family: -apple-system, "SF Pro Display", "SF Pro Text", "Helvetica Neue", "Apple SD Gothic Neo", sans-serif;
  color: #1d1d1f;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

/* ══════════════════════════════════════════════════════════════════════
   작은 도구들
   ══════════════════════════════════════════════════════════════════════ */
function pad(n) { return String(n).padStart(2, "0"); }
function ymd(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
function mmdd(key) {
  const m = String(key || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${Number(m[2])}/${m[3]}` : "";
}
function hhmm(iso) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function escSingle(s) { return String(s).replace(/'/g, "'\\''"); }
function runOut(res) {
  if (typeof res === "string") return res;
  return String((res && res.output) || "");
}

/* ══════════════════════════════════════════════════════════════════════
   AI — 키가 있는 모델 중 Gemini 우선
   ══════════════════════════════════════════════════════════════════════ */
function aiKey(p) { return String((AI_CONFIG.keys || {})[p] || "").trim(); }
function aiModel(p) { return String((AI_CONFIG.models || {})[p] || "").trim(); }
function aiReady() {
  const demo = globalThis.__MAC_AI_READY__;
  if (Array.isArray(demo)) return demo.slice();
  return AI_ORDER.filter((p) => aiKey(p).length > 0);
}

function aiPrompt(raw, now) {
  const today = ymd(now);
  const dow = DAY_KO[now.getDay()];
  return [
    "너는 개인 일정 관리 도우미다. 사용자가 적은 한 문장을 캘린더 일정 또는 미리알림으로 분류해 JSON만 출력한다.",
    `오늘은 ${today} (${dow}요일, Asia/Seoul)이고 지금 시각은 ${pad(now.getHours())}:${pad(now.getMinutes())}이다.`,
    "규칙:",
    "- kind: 약속·모임·식사·방문·예약·병원·근무처럼 날짜나 시간이 있는 일은 \"calendar\". 사야 할 것·챙길 것·하기·제출 같은 할 일은 \"reminder\".",
    "- scope: 가족·아내(해인)·부모님·장모님·집안일·부부는 \"family\". 본인 혼자·개인·업무는 \"personal\".",
    "- date: YYYY-MM-DD. 날짜가 없으면 오늘.",
    "- time: HH:MM 24시간. 시각이 없으면 \"\".",
    "- title: 날짜·시간·조사를 뺀 짧은 제목.",
    "- notes: 원문에서 남는 부가 정보. 없으면 \"\".",
    "출력 예: {\"kind\":\"calendar\",\"scope\":\"family\",\"title\":\"해인이랑 저녁\",\"date\":\"2026-12-09\",\"time\":\"19:00\",\"notes\":\"\"}",
    `문장: ${raw}`,
  ].join("\n");
}

function aiRequest(provider, prompt) {
  const key = aiKey(provider);
  const model = aiModel(provider);
  if (provider === "gemini") {
    const body = JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.1, maxOutputTokens: 320, responseMimeType: "application/json" },
    });
    return `curl -sS -m 20 -X POST 'https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent' -H 'Content-Type: application/json' -H 'x-goog-api-key: ${escSingle(key)}' -d '${escSingle(body)}'`;
  }
  if (provider === "claude") {
    const body = JSON.stringify({
      model: model,
      max_tokens: 320,
      temperature: 0.1,
      messages: [{ role: "user", content: prompt }],
    });
    return `curl -sS -m 20 -X POST 'https://api.anthropic.com/v1/messages' -H 'content-type: application/json' -H 'x-api-key: ${escSingle(key)}' -H 'anthropic-version: 2023-06-01' -d '${escSingle(body)}'`;
  }
  const body = JSON.stringify({
    model: model,
    messages: [{ role: "user", content: prompt }],
    temperature: 0.1,
    max_tokens: 320,
    response_format: { type: "json_object" },
  });
  return `curl -sS -m 20 -X POST 'https://api.openai.com/v1/chat/completions' -H 'Content-Type: application/json' -H 'Authorization: Bearer ${escSingle(key)}' -d '${escSingle(body)}'`;
}

function aiText(provider, j) {
  if (provider === "gemini") {
    const cand = (j.candidates && j.candidates[0]) || {};
    return ((cand.content && cand.content.parts) || []).map((x) => x.text || "").join("").trim();
  }
  if (provider === "claude") {
    return (j.content || []).map((c) => c.text || "").join("").trim();
  }
  const ch = (j.choices && j.choices[0]) || {};
  const msg = ch.message || {};
  if (typeof msg.content === "string") return msg.content.trim();
  if (Array.isArray(msg.content)) return msg.content.map((c) => (typeof c === "string" ? c : (c && c.text) || "")).join("").trim();
  return "";
}

function jsonInside(txt) {
  let s = String(txt || "").trim();
  s = s.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const a = s.indexOf("{");
  const b = s.lastIndexOf("}");
  if (a >= 0 && b > a) s = s.slice(a, b + 1);
  return JSON.parse(s);
}

async function aiParse(raw, provider, now) {
  const res = await run(aiRequest(provider, aiPrompt(raw, now)));
  const txt = runOut(res);
  let j = null;
  try { j = JSON.parse(txt); } catch (e) { j = null; }
  if (!j) throw new Error("AI 응답을 읽지 못했어요");
  if (j.error) throw new Error(String(j.error.message || j.error));
  const body = aiText(provider, j);
  if (!body) throw new Error("AI가 빈 답을 보냈어요");
  return jsonInside(body);
}

/* ══════════════════════════════════════════════════════════════════════
   로컬 한국어 규칙 파서 — 입력 중 미리보기 + AI 실패 시 폴백
   ══════════════════════════════════════════════════════════════════════ */
const REM_WORDS = ["사기", "사야", "사올", "챙기기", "챙겨", "마감", "까지", "할일", "할 일", "투두", "하기", "제출", "보내기", "청소", "빨래", "수령", "준비물", "확인", "예약하기", "신청"];
const CAL_WORDS = ["약속", "모임", "미팅", "회의", "식사", "데이트", "방문", "치과", "병원", "생일", "기념일", "여행", "출발", "도착", "예약", "외식", "저녁", "점심", "근무", "출근"];
const FAM_WORDS = ["가족", "해인", "릴리", "아내", "와이프", "우리", "부모님", "장모님", "장인", "처남", "집", "엄마", "아빠", "어머니", "아버지", "신우", "부부"];
const WORK_WORDS = ["미팅", "회의", "업무", "매장", "회사", "출근", "스타필드", "리테일", "교육"];
const PRIV_WORDS = ["개인", "내꺼", "내 거", "혼자", "나만", "프라이빗"];

const DOW_KO = { "일": 0, "월": 1, "화": 2, "수": 3, "목": 4, "금": 5, "토": 6 };

function targetOf(kind, scope) {
  if (kind === "calendar") return scope === "personal" ? "개인" : "가족 일정";
  return scope === "personal" ? "Personal" : "To Do";
}

function parseNatural(raw, now) {
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const src = String(raw || "").replace(/\s+/g, " ").trim();
  let s = ` ${src} `;
  let day = null;
  let time = "";
  let hasTime = false;

  const takeDay = (dt) => { if (!day) day = dt; };

  // 2026-12-08 · 2026.12.8
  let m = s.match(/(20\d{2})\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})/);
  if (m) { takeDay(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))); s = s.replace(m[0], " "); }

  // 12월 8일
  if (!day) {
    m = s.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
    if (m) {
      const y = base.getFullYear();
      let dt = new Date(y, Number(m[1]) - 1, Number(m[2]));
      if (dt.getTime() < addDays(base, -30).getTime()) dt = new Date(y + 1, Number(m[1]) - 1, Number(m[2]));
      takeDay(dt);
      s = s.replace(m[0], " ");
    }
  }

  // 12/8 · 12.8
  if (!day) {
    m = s.match(/(\d{1,2})\s*[/.]\s*(\d{1,2})(?!\d)/);
    if (m) {
      const mm = Number(m[1]);
      const dd = Number(m[2]);
      if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
        const y = base.getFullYear();
        let dt = new Date(y, mm - 1, dd);
        if (dt.getTime() < addDays(base, -30).getTime()) dt = new Date(y + 1, mm - 1, dd);
        takeDay(dt);
        s = s.replace(m[0], " ");
      }
    }
  }

  // 9일 (이번 달)
  if (!day) {
    m = s.match(/(?:^|\s)(\d{1,2})\s*일(?:에|까지|부터)?(?=\s|$)/);
    if (m) {
      const dd = Number(m[1]);
      if (dd >= 1 && dd <= 31) {
        let dt = new Date(base.getFullYear(), base.getMonth(), dd);
        if (dt.getTime() < addDays(base, -14).getTime()) dt = new Date(base.getFullYear(), base.getMonth() + 1, dd);
        takeDay(dt);
        s = s.replace(m[0], " ");
      }
    }
  }

  // 상대 날짜
  if (!day) {
    const rel = [["글피", 3], ["모레", 2], ["내일", 1], ["오늘", 0], ["낼", 1]];
    for (let i = 0; i < rel.length; i++) {
      if (s.indexOf(rel[i][0]) >= 0) {
        takeDay(addDays(base, rel[i][1]));
        s = s.replace(rel[i][0], " ");
        break;
      }
    }
  }

  // 이번주/다음주 + 요일
  if (!day) {
    let dowCh = null;
    let scope = "";
    m = s.match(/(다다음\s*주|다음\s*주|이번\s*주|담주|다다음|다음|이번)\s*(월|화|수|목|금|토|일)\s*요일(?:까지|부터)?/);
    if (m) { scope = m[1].replace(/\s/g, ""); dowCh = m[2]; }
    else {
      const m2 = s.match(/(월|화|수|목|금|토|일)\s*요일(?:까지|부터)?/);
      if (m2) dowCh = m2[1];
    }
    if (dowCh) {
      let add = (DOW_KO[dowCh] - base.getDay() + 7) % 7;
      if (scope.indexOf("다다음") >= 0) add += 14;
      else if (scope.indexOf("다음") >= 0 || scope === "담주") add += 7;
      takeDay(addDays(base, add));
      if (m) s = s.replace(m[0], " ");
      else s = s.replace(/(월|화|수|목|금|토|일)\s*요일(?:까지|부터)?/, " ");
    }
  }

  // 시각 HH:MM
  m = s.match(/(\d{1,2})\s*:\s*(\d{2})/);
  if (m) {
    const h = Number(m[1]);
    const mi = Number(m[2]);
    if (h < 24 && mi < 60) { time = `${pad(h)}:${pad(mi)}`; hasTime = true; s = s.replace(m[0], " "); }
  }

  // 시각 N시 N분 / 오후 7시 / 저녁 7시 반
  if (!hasTime) {
    m = s.match(/(오전|오후|아침|점심|저녁|밤|새벽|낮)?\s*(\d{1,2})\s*시(?:\s*(반|\d{1,2})\s*분?)?/);
    if (m) {
      const mer = m[1] || "";
      let h = Number(m[2]);
      const mi = m[3] === "반" ? 30 : (m[3] ? Number(m[3]) : 0);
      if (mer === "오후" || mer === "저녁" || mer === "밤" || mer === "점심" || mer === "낮") { if (h < 12) h += 12; }
      else if (mer === "새벽") { if (h === 12) h = 0; }
      else if (!mer && h >= 1 && h <= 6) { h += 12; }
      if (h === 24) h = 0;
      if (h < 24 && mi < 60) { time = `${pad(h)}:${pad(mi)}`; hasTime = true; s = s.replace(m[0], " "); }
    }
  }

  let title = s
    .replace(/^\s*(add|추가|등록)\s+/i, " ")
    .replace(/^\s*(까지|부터|에|에서|쯤)\s+/, " ")
    .replace(/^\s*개인\s+/, " ")
    .replace(/\s+(에|에서|에는|까지|부터|쯤|정도|으로|로)$/, " ")
    .replace(/^[\s,.:;"'“”‘’]+|[\s,.:;"'“”‘’]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  const lowAll = `${title} ${src}`;
  const isRem = REM_WORDS.some((w) => lowAll.indexOf(w) >= 0);
  const fam = FAM_WORDS.some((w) => lowAll.indexOf(w) >= 0);
  const worky = WORK_WORDS.some((w) => lowAll.indexOf(w) >= 0);
  const priv = PRIV_WORDS.some((w) => lowAll.indexOf(w) >= 0);
  const scope = fam ? "family" : (priv || worky) ? "personal" : "family";
  const kind = isRem ? "reminder" : "calendar";

  if (!title) title = kind === "calendar" ? "새 일정" : "새 할 일";

  return {
    kind,
    scope,
    title,
    date: day ? ymd(day) : "",
    time: hasTime ? time : "",
    notes: "",
    raw: src,
    target: targetOf(kind, scope),
  };
}

function cleanTarget(kind, want, scope) {
  const t = String(want || "").trim();
  const cal = ["가족 일정", "개인", "근무일정 로건", "근무일정 릴리", "기본"];
  const rem = ["To Do", "Personal", "To Do Personal"];
  if (kind === "calendar" && cal.indexOf(t) >= 0) {
    if (t === "개인") return t;
    return t;
  }
  if (kind === "reminder" && rem.indexOf(t) >= 0) {
    if (t === "Personal" || t === "To Do Personal") return "Personal";
    return t;
  }
  return targetOf(kind, scope);
}

function mergeAi(rule, ai) {
  if (!ai || !ai.kind) return rule;
  const kind = ai.kind === "reminder" ? "reminder" : ai.kind === "calendar" ? "calendar" : rule.kind;
  const scope = ai.scope === "personal" ? "personal" : ai.scope === "family" ? "family" : rule.scope;
  const okDate = /^\d{4}-\d{2}-\d{2}$/.test(String(ai.date || ""));
  const okTime = /^\d{1,2}:\d{2}$/.test(String(ai.time || ""));
  const date = okDate ? ai.date : rule.date;
  const time = okTime ? ai.time : rule.time;
  const out = Object.assign({}, rule, {
    kind,
    scope,
    title: String(ai.title || "").trim() || rule.title,
    date,
    time,
    notes: String(ai.notes || "").trim(),
    ai: true,
  });
  out.target = cleanTarget(out.kind, ai.target, out.scope);
  return out;
}

/* ══════════════════════════════════════════════════════════════════════
   Calendar.app / Reminders.app 에 실제로 넣는다
   ══════════════════════════════════════════════════════════════════════ */
const ADD_SCRIPT = [
  "on run argv",
  "  set t to item 1 of argv",
  "  set dstr to item 2 of argv",
  "  set tstr to item 3 of argv",
  "  set mmode to item 4 of argv",
  "  set namelist to item 5 of argv",
  "  set noteStr to item 6 of argv",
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
  "    set time of d0 to 0",
  "  end if",
  '  if tstr is not "" then',
  "    set hh to (text 1 thru 2 of tstr) as integer",
  "    set mi to (text 4 thru 5 of tstr) as integer",
  "    set time of d0 to hh * 3600 + mi * 60",
  "  end if",
  '  if (not hasDay) and tstr is "" then set time of d0 to 32400',
  '  set AppleScript\'s text item delimiters to "|"',
  "  set cands to text items of namelist",
  '  set AppleScript\'s text item delimiters to ""',
  "  set chosen to missing value",
  '  if mmode is "cal" then',
  '    tell application "Calendar"',
  "      repeat with nm in cands",
  "        if chosen is missing value then",
  "          repeat with c in calendars",
  "            if name of c is (nm as text) then",
  "              set chosen to c",
  "              exit repeat",
  "            end if",
  "          end repeat",
  "        end if",
  "      end repeat",
  "      if chosen is missing value then set chosen to first calendar",
  '      set isAll to (hasDay and tstr is "")',
  "      if isAll then",
  "        set endD to d0 + 86400",
  "      else",
  "        set endD to d0 + 3600",
  "      end if",
  "      tell chosen",
  "        set newEv to make new event with properties {summary:t, start date:d0, end date:endD, allday event:isAll}",
  '        if noteStr is not "" then set description of newEv to noteStr',
  "      end tell",
  '      return "calendar:" & (name of chosen)',
  "    end tell",
  "  else",
  '    tell application "Reminders"',
  "      repeat with nm in cands",
  "        if chosen is missing value then",
  "          repeat with l in lists",
  "            if name of l is (nm as text) then",
  "              set chosen to l",
  "              exit repeat",
  "            end if",
  "          end repeat",
  "        end if",
  "      end repeat",
  "      if chosen is missing value then set chosen to default list",
  "      if hasDay then",
  "        tell chosen to make new reminder with properties {name:t, due date:d0, remind me date:d0, body:noteStr}",
  "      else",
  "        tell chosen to make new reminder with properties {name:t, body:noteStr}",
  "      end if",
  '      return "reminder:" & (name of chosen)',
  "    end tell",
  "  end if",
  "end run",
].join("\n");

function candidatesOf(p) {
  if (p.kind === "calendar") return p.scope === "personal" ? "개인" : "가족 일정";
  return p.scope === "personal" ? "To Do Personal|Personal" : "To Do";
}

function registerEntry(p) {
  const script = ADD_SCRIPT;
  const args = [
    `'${escSingle(p.title)}'`,
    `'${escSingle(p.date || "")}'`,
    `'${escSingle(p.time || "")}'`,
    `'${p.kind === "calendar" ? "cal" : "rem"}'`,
    `'${escSingle(candidatesOf(p))}'`,
    `'${escSingle(p.notes || "")}'`,
  ].join(" ");
  const cmd = `cat > /tmp/r770-mac-add.applescript <<'R770SCPT'\n${script}\nR770SCPT\nosascript /tmp/r770-mac-add.applescript ${args} 2>&1`;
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
  run('rm -f /tmp/r770-mac-cal.json; osascript -e \'tell application id "tracesOf.Uebersicht" to refresh\' 2>/dev/null || osascript -e \'tell application "Übersicht" to refresh\' 2>/dev/null');
}

function completeReminder(id) {
  const safe = String(id || "").replace(/["\\\n]/g, "");
  if (!safe) return;
  run(`osascript -l JavaScript -e 'Application("Reminders").reminders.byId("${safe}").completed = true;' 2>/dev/null`);
}

async function dialogInput(initial) {
  const init = String(initial || "").replace(/"/g, "'");
  const res = await run(`osascript -e 'tell application "System Events" to activate' -e 'set t to text returned of (display dialog "일정이나 할 일" default answer "${escSingle(init)}" with title "r770" buttons {"취소","추가"} default button "추가")' -e 'return t' 2>/dev/null`);
  return runOut(res).trim();
}

/* ══════════════════════════════════════════════════════════════════════
   화면
   ══════════════════════════════════════════════════════════════════════ */
export const render = ({ output }) => <MacView output={output} />;

function MacView({ output }) {
  const demoNow = globalThis.__MAC_NOW_DEMO__;
  const now = demoNow ? new Date(demoNow) : new Date();

  let data = null;
  if (globalThis.__MAC_DEMO__) data = globalThis.__MAC_DEMO__;
  else {
    try {
      const raw = typeof output === "string" ? output : JSON.stringify(output || {});
      data = JSON.parse(raw || "{}");
    } catch (e) { data = {}; }
  }
  if (!data || typeof data !== "object") data = {};

  const cal = (Array.isArray(data.cal) ? data.cal : [])
    .map((ev) => ({ t: ev.t || "", s: ev.s, e: ev.e || "", allDay: !!ev.a, cal: ev.c || "", scope: ev.k || "other" }))
    .filter((ev) => ev.s && !isNaN(new Date(ev.s).getTime()));

  const remSource = data.rem && typeof data.rem === "object" ? data.rem : {};
  const rems = []
    .concat((Array.isArray(remSource.todo) ? remSource.todo : []).map((r) => Object.assign({}, r, { tag: "todo" })))
    .concat((Array.isArray(remSource.personal) ? remSource.personal : []).map((r) => Object.assign({}, r, { tag: "personal" })));

  const todayK = ymd(now);
  const [monthOffset, setMonthOffset] = React.useState(0);
  const [selected, setSelected] = React.useState(globalThis.__MAC_SELECTED_DEMO__ || "");
  const [text, setText] = React.useState(globalThis.__MAC_INPUT_DEMO__ || "");
  const [busy, setBusy] = React.useState(false);
  const [toast, setToast] = React.useState(globalThis.__MAC_TOAST_DEMO__ || "");
  const [error, setError] = React.useState("");
  const [doneIds, setDoneIds] = React.useState([]);

  const selK = selected || todayK;

  const view = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const gridStart = new Date(view.getFullYear(), view.getMonth(), 1 - view.getDay());
  const cells = [];
  for (let i = 0; i < 42; i++) cells.push(addDays(gridStart, i));

  // 일정 → 날짜별 (여러 날 일정은 각 날에 점을 찍는다)
  const byDay = {};
  cal.forEach((ev) => {
    const s = new Date(ev.s);
    const e = ev.e ? new Date(ev.e) : new Date(s.getTime() + 3600000);
    const d0 = new Date(s.getFullYear(), s.getMonth(), s.getDate());
    let d1 = new Date(e.getFullYear(), e.getMonth(), e.getDate());
    if (ev.allDay) {
      const endDay = new Date(e.getFullYear(), e.getMonth(), e.getDate());
      if (e.getHours() === 0 && e.getMinutes() === 0 && endDay.getTime() > d0.getTime()) {
        d1 = addDays(endDay, -1);
      } else {
        d1 = endDay;
      }
    }
    if (d1.getTime() < d0.getTime()) d1 = d0;
    let guard = 0;
    for (let d = new Date(d0); d.getTime() <= d1.getTime() && guard < 21; d = addDays(d, 1), guard++) {
      const k = ymd(d);
      if (!byDay[k]) byDay[k] = [];
      byDay[k].push(ev);
    }
  });

  const dayList = (byDay[selK] || []).slice().sort((a, b) => {
    const av = a.allDay ? -1 : new Date(a.s).getTime();
    const bv = b.allDay ? -1 : new Date(b.s).getTime();
    return av - bv;
  });

  const remRows = rems
    .filter((r) => doneIds.indexOf(r.id) < 0)
    .map((r) => {
      const due = r.due ? new Date(r.due) : null;
      const dueKey = due && !isNaN(due.getTime()) ? ymd(due) : "";
      return Object.assign({}, r, {
        dueKey,
        dueTs: due && !isNaN(due.getTime()) ? due.getTime() : Number.MAX_SAFE_INTEGER,
        listLabel: /personal/i.test(String(r.list || "")) ? "Personal" : "To Do",
        dueLabel: !dueKey ? "" : dueKey === todayK ? "오늘" : mmdd(dueKey),
        overdue: dueKey !== "" && dueKey < todayK,
      });
    })
    .sort((a, b) => a.dueTs - b.dueTs)
    .slice(0, 8);

  const ready = aiReady();
  const aiLabel = ready.length ? (ready[0] === "gemini" ? "Gemini" : ready[0] === "openai" ? "GPT" : "Claude") : "로컬 분류";

  const rule = text.trim() ? parseNatural(text, now) : null;
  const preview = rule ? previewOf(rule) : null;

  async function submit(rawValue) {
    const raw = String(rawValue === undefined ? text : rawValue).trim();
    if (!raw || busy) return;
    if (!/[가-힣A-Za-z]/.test(raw)) {
      setError("무엇을 넣을지 같이 적어주세요");
      setTimeout(() => setError(""), 3000);
      return;
    }
    setBusy(true);
    setError("");
    setToast("");
    let parsed = parseNatural(raw, now);
    if (ready.length) {
      try {
        parsed = mergeAi(parsed, await aiParse(raw, ready[0], now));
      } catch (e) {
        parsed = parseNatural(raw, now);
      }
    }
    if (!parsed.date) parsed.date = todayK;
    const res = await registerEntry(parsed);
    setBusy(false);
    if (res.ok) {
      const t = shortTarget(res.target || parsed.target);
      setText("");
      setToast(`✓ ${t}${/^[A-Za-z ]+$/.test(t) ? " 목록에" : "에"} 추가했어요`);
      setTimeout(() => setToast(""), 1500);
      refreshWidget();
    } else {
      setError(res.err || "추가하지 못했어요");
      setTimeout(() => setError(""), 5000);
    }
  }

  function onEnter(e) {
    if (e.key === "Enter" && !e.nativeEvent?.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  function pickNumber(d) {
    const lead = `${d.getMonth() + 1}/${pad(d.getDate())} `;
    setText(lead);
    setSelected(ymd(d));
    if (monthOffset !== 0 && (d.getMonth() !== now.getMonth() + monthOffset || d.getFullYear() !== view.getFullYear())) {
      setMonthOffset((d.getFullYear() - now.getFullYear()) * 12 + d.getMonth() - now.getMonth());
    }
    setTimeout(() => {
      const el = document.getElementById("r770-mac-input");
      if (el) {
        el.focus();
        try { el.setSelectionRange(lead.length, lead.length); } catch (err) {}
      }
    }, 40);
  }

  function pickCell(d) {
    setSelected(ymd(d));
    if (d.getMonth() !== view.getMonth() || d.getFullYear() !== view.getFullYear()) {
      setMonthOffset((d.getFullYear() - now.getFullYear()) * 12 + d.getMonth() - now.getMonth());
    }
  }

  function goToday() {
    setMonthOffset(0);
    setSelected(todayK);
  }

  function doneRem(id) {
    setDoneIds(doneIds.concat([id]));
    completeReminder(id);
    setTimeout(() => refreshWidget(), 500);
  }

  async function viaDialog() {
    const got = await dialogInput(text);
    if (got) submit(got);
  }

  const selDate = selK ? new Date(`${selK}T12:00:00`) : now;
  const selLabel = `${selDate.getMonth() + 1}월 ${selDate.getDate()}일 ${DAY_KO[selDate.getDay()]}요일`;

  return (
    <div style={S.card}>
      {/* ── 왼쪽: 달력 ─────────────────────────────────────────── */}
      <div style={S.left}>
        <div style={S.calHead}>
          <div style={S.monthRow}>
            <span style={S.monthNum}>{view.getMonth() + 1}월</span>
            <span style={S.monthYear}>{view.getFullYear()}</span>
          </div>
          <div style={S.navGroup}>
            <div style={S.navBtn} onClick={() => setMonthOffset(monthOffset - 1)} title="이전 달">‹</div>
            <div style={S.todayBtn} onClick={goToday}>오늘</div>
            <div style={S.navBtn} onClick={() => setMonthOffset(monthOffset + 1)} title="다음 달">›</div>
          </div>
        </div>

        <div style={S.dowRow}>
          {DAY_KO.map((d, i) => (
            <div key={d} style={{ ...S.dow, color: i === 0 ? "#f0524b" : i === 6 ? "#3b87f7" : C.sub }}>{d}</div>
          ))}
        </div>

        <div style={S.grid}>
          {cells.map((d) => {
            const k = ymd(d);
            const out = d.getMonth() !== view.getMonth() || d.getFullYear() !== view.getFullYear();
            const isToday = k === todayK;
            const isSel = k === selK;
            const list = out ? [] : (byDay[k] || []);
            const dots = dotsOf(list);
            return (
              <div
                key={k}
                style={{ ...S.cell, borderRadius: 10 }}
                onClick={() => pickCell(d)}
              >
                <div style={S.numWrap}>
                  <span
                    style={{
                      ...S.num,
                      color: isToday ? "#fff" : isSel ? C.blue : out ? C.faint : (d.getDay() === 0 ? "#e0554d" : d.getDay() === 6 ? "#3b87f7" : C.title),
                      background: isToday ? C.blue : isSel ? "rgba(10,132,255,0.12)" : "transparent",
                      fontWeight: isToday || isSel ? 600 : 500,
                      ...(isToday ? S.todayBadge : null),
                    }}
                    onClick={(e) => { e.stopPropagation(); pickNumber(d); }}
                    title="이 날짜로 입력"
                  >
                    {d.getDate()}
                  </span>
                </div>
                <div style={S.dots}>
                  {dots.map((c, i) => <span key={i} style={{ ...S.dot, background: c }} />)}
                </div>
              </div>
            );
          })}
        </div>

        <div style={S.detail}>
          <div style={S.detailTop}>
            <div style={S.detailHead}>{selLabel}</div>
            <div style={S.legend}>
              <span style={S.legendItem}><span style={{ ...S.dot, background: C.orange }} />가족</span>
              <span style={S.legendItem}><span style={{ ...S.dot, background: C.blue }} />개인</span>
              <span style={S.legendItem}><span style={{ ...S.dot, background: C.green }} />근무</span>
            </div>
          </div>
          {dayList.length ? (
            <div style={S.detailList}>
              {dayList.slice(0, 3).map((ev, i) => (
                <div key={i} style={S.evRow}>
                  <span style={{ ...S.evDot, background: (SCOPE[ev.scope] || SCOPE.other).dot }} />
                  <span style={S.evTime}>{ev.allDay ? (ev.scope === "shift" ? "근무" : "종일") : hhmm(ev.s)}</span>
                  <span style={S.evTitle}>{ev.t || "제목 없음"}</span>
                </div>
              ))}
              {dayList.length > 3 ? <div style={S.moreRow}>외 {dayList.length - 3}개</div> : null}
            </div>
          ) : (
            <div style={S.emptySmall}>일정 없음</div>
          )}
        </div>
      </div>

      <div style={S.divider} />

      {/* ── 오른쪽: 미리알림 + 입력 ─────────────────────────────── */}
      <div style={S.right}>
        <div style={S.remHead}>
          <div style={S.sectionTitle}>미리알림</div>
          <div style={S.count}>{remRows.length || ""}</div>
        </div>

        <div style={S.remList}>
          {remRows.length ? remRows.map((r) => (
            <div key={r.id || r.name} style={S.remRow}>
              <div style={S.check} onClick={() => doneRem(r.id)} title="완료" />
              <div style={S.remName}>{r.name}</div>
              <div style={S.remListName}>{r.listLabel}</div>
              <div style={{ ...S.remDue, color: r.dueLabel === "오늘" ? C.blue : r.overdue ? "#e0554d" : C.sub }}>{r.dueLabel}</div>
            </div>
          )) : (
            <div style={S.emptyRem}>미리알림이 없어요</div>
          )}
        </div>

        <div style={S.aiBlock}>
          <div style={S.aiHead}>
            <div style={S.sectionTitle}>빠른 추가</div>
            <div style={S.aiStatus}>{aiLabel}</div>
          </div>

          <div style={S.fieldWrap}>
            <input
              id="r770-mac-input"
              style={S.input}
              value={text}
              placeholder="일정이나 할 일을 그냥 적어보세요"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onEnter}
              spellCheck={false}
              autoComplete="off"
            />
            <div style={S.enterHint} onClick={viaDialog} title="Enter로 추가 · 눌러서 직접 입력">↵</div>
          </div>

          <div style={S.lineRow}>
            {toast ? (
              <span style={S.toast}>{toast}</span>
            ) : error ? (
              <span style={S.errText}>{error}</span>
            ) : busy ? (
              <span style={S.hintText}>정리하는 중…</span>
            ) : preview ? (
              <span style={S.previewInner}>
                <span style={{ ...S.dot, background: preview.tone }} />
                <span style={S.previewText}>{preview.label}</span>
              </span>
            ) : (
              <span style={S.hintText}>날짜와 시간, 가족·개인은 알아서 정리해요</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function dotsOf(list) {
  const order = ["family", "personal", "shift", "other"];
  const seen = [];
  list.forEach((ev) => { if (seen.indexOf(ev.scope) < 0) seen.push(ev.scope); });
  return order.filter((s) => seen.indexOf(s) >= 0).slice(0, 3).map((s) => (SCOPE[s] || SCOPE.other).dot);
}

function previewOf(rule) {
  const fam = rule.scope !== "personal";
  const name = rule.kind === "calendar" ? (fam ? "가족 일정" : "개인 일정") : (fam ? "To Do" : "Personal");
  const bits = [];
  if (rule.date) bits.push(mmdd(rule.date));
  if (rule.time) bits.push(rule.time);
  return { label: [name].concat(bits.length ? [bits.join(" ")] : []).join(" · "), tone: fam ? C.orange : C.blue };
}

function shortTarget(t) {
  const s = String(t || "").trim();
  if (/personal/i.test(s)) return "Personal";
  return s || "일정";
}

/* ══════════════════════════════════════════════════════════════════════
   스타일
   ══════════════════════════════════════════════════════════════════════ */
const S = {
  card: {
    width: "100%",
    height: "100%",
    boxSizing: "border-box",
    display: "flex",
    padding: "24px 26px 22px 26px",
    background: C.card,
    border: "1px solid rgba(0,0,0,0.07)",
    borderRadius: 14,
    boxShadow: "0 10px 30px rgba(0,0,0,0.12), 0 1px 2px rgba(0,0,0,0.06), inset 0 1px 0 rgba(255,255,255,0.75)",
    backdropFilter: "blur(20px) saturate(180%)",
    WebkitBackdropFilter: "blur(20px) saturate(180%)",
  },
  left: { width: "55%", display: "flex", flexDirection: "column", paddingRight: 22 },
  divider: { width: 1, background: C.line, margin: "2px 0" },
  right: { flex: 1, display: "flex", flexDirection: "column", paddingLeft: 24, minWidth: 0 },

  calHead: { display: "flex", alignItems: "center", justifyContent: "space-between", height: 34, marginBottom: 8 },
  monthRow: { display: "flex", alignItems: "baseline", gap: 6 },
  monthNum: { fontSize: 21, fontWeight: 600, color: C.title, letterSpacing: "-0.02em" },
  monthYear: { fontSize: 15, fontWeight: 500, color: C.sub, letterSpacing: "-0.01em" },
  navGroup: { display: "flex", alignItems: "center", gap: 6 },
  navBtn: {
    width: 26, height: 26, borderRadius: 7, background: "transparent",
    display: "flex", alignItems: "center", justifyContent: "center",
    fontSize: 17, lineHeight: 1, color: C.sub, cursor: "pointer", paddingBottom: 2,
  },
  todayBtn: {
    height: 26, padding: "0 10px", borderRadius: 7, background: "transparent",
    display: "flex", alignItems: "center", fontSize: 12, fontWeight: 500, color: C.blue, cursor: "pointer",
  },

  dowRow: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", height: 22, marginBottom: 2 },
  dow: { fontSize: 11, fontWeight: 600, letterSpacing: "0.02em", textAlign: "center", lineHeight: "22px" },

  grid: { flex: 1, display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gridTemplateRows: "repeat(6, 1fr)", minHeight: 0 },
  cell: { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start", paddingTop: 7, gap: 3, cursor: "pointer", minHeight: 0 },
  numWrap: { display: "flex", alignItems: "center", justifyContent: "center" },
  num: { fontSize: 13.5, fontWeight: 500, lineHeight: "25px", width: 26, height: 26, borderRadius: 13, textAlign: "center", fontVariantNumeric: "tabular-nums", display: "inline-block" },
  todayBadge: { fontWeight: 600 },
  dots: { display: "flex", gap: 3, height: 5, alignItems: "center" },
  dot: { display: "inline-block", width: 5, height: 5, borderRadius: 3, flexShrink: 0 },

  detail: { borderTop: `1px solid ${C.line}`, marginTop: 8, paddingTop: 10, minHeight: 96 },
  detailTop: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 7 },
  detailHead: { fontSize: 12.5, fontWeight: 600, color: C.title },
  detailList: { display: "flex", flexDirection: "column", gap: 3 },
  evRow: { display: "flex", alignItems: "center", gap: 7, height: 20, minWidth: 0 },
  evDot: { width: 6, height: 6, borderRadius: 3, flexShrink: 0 },
  evTime: { fontSize: 11.5, color: C.sub, width: 34, fontVariantNumeric: "tabular-nums", flexShrink: 0 },
  evTitle: { fontSize: 12.5, color: C.body, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  moreRow: { fontSize: 11, color: C.sub, paddingLeft: 47, height: 18, lineHeight: "18px" },
  emptySmall: { fontSize: 12, color: C.sub, height: 20, lineHeight: "20px" },

  legend: { display: "flex", gap: 10, height: 16, alignItems: "center" },
  legendItem: { display: "flex", alignItems: "center", gap: 4, fontSize: 10.5, color: C.sub },

  remHead: { display: "flex", alignItems: "center", justifyContent: "space-between", height: 34, marginBottom: 6 },
  sectionTitle: { fontSize: 12, fontWeight: 600, color: C.sub, letterSpacing: "0.01em" },
  count: { fontSize: 11.5, color: C.sub, fontVariantNumeric: "tabular-nums" },

  remList: { flex: 1, display: "flex", flexDirection: "column", minHeight: 0, background: "rgba(120,120,128,0.055)", borderRadius: 12, padding: "6px 12px", overflow: "hidden" },
  remRow: { display: "flex", alignItems: "center", gap: 9, height: 40, minWidth: 0 },
  check: { width: 17, height: 17, borderRadius: 9, border: "1.3px solid rgba(60,60,67,0.28)", flexShrink: 0, cursor: "pointer", boxSizing: "border-box" },
  remName: { flex: 1, fontSize: 13.5, color: C.title, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  remListName: { fontSize: 10.5, color: C.sub, flexShrink: 0, width: 46, textAlign: "right" },
  remDue: { fontSize: 11, color: C.sub, width: 34, textAlign: "right", flexShrink: 0, fontVariantNumeric: "tabular-nums" },
  emptyRem: { fontSize: 12.5, color: C.sub, paddingTop: 6 },

  aiBlock: { paddingTop: 16, marginTop: 2 },
  aiHead: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 9 },
  aiStatus: { fontSize: 10.5, color: C.sub },
  fieldWrap: { position: "relative" },
  input: {
    width: "100%", height: 38, boxSizing: "border-box", border: "none", outline: "none",
    borderRadius: 10, background: "rgba(120,120,128,0.12)", padding: "0 32px 0 12px",
    fontSize: 13.5, color: C.title, fontFamily: "inherit",
  },
  enterHint: { position: "absolute", right: 11, top: 9, fontSize: 13, color: "#b0b0b6", cursor: "pointer", lineHeight: "20px" },
  lineRow: { display: "flex", alignItems: "center", height: 20, marginTop: 8 },
  previewInner: { display: "flex", alignItems: "center", gap: 6 },
  previewText: { fontSize: 12, color: C.body, fontWeight: 500 },
  hintText: { fontSize: 11.5, color: C.sub },
  toast: { fontSize: 12, color: "#248a3d", fontWeight: 500 },
  errText: { fontSize: 11.5, color: "#d70015" },
};
