import { React, run } from "uebersicht";

/* ══════════════════════════════════════════════════════════════════════
   r770 — V10 minimal · single screen
   탭 없음 · 왼쪽 코드 에디터(달력 + 미리알림 + add) / 오른쪽 터미널(날씨 · 근무 · 다운로드 · sys · ai)
   ══════════════════════════════════════════════════════════════════════ */

// ── AI 설정 ───────────────────────────────────────────────────────────
// 키를 넣은 모델만 선택할 수 있습니다. 커밋할 때는 반드시 빈 문자열로 되돌리세요.
//   openai  sk-…      gpt-4o-mini
//   claude  sk-ant-…  claude-3-5-haiku-latest
//   gemini  AIza…     gemini-2.5-flash   (x-goog-api-key 헤더로만 전송)
const AI_CONFIG = {
  keys: {
    openai: "",
    claude: "",
    gemini: "",
  },
  models: {
    openai: "gpt-4o-mini",
    claude: "claude-3-5-haiku-latest",
    gemini: "gemini-2.5-flash",
  },
};

// 화면에 보이는 순서: All · ChatGPT · Gemini · Claude
const AI_ORDER = ["openai", "gemini", "claude"];

const AI_META = {
  openai: { label: "ChatGPT", name: "OpenAI ChatGPT", url: "https://api.openai.com/v1/chat/completions", keysUrl: "https://platform.openai.com/api-keys" },
  claude: { label: "Claude", name: "Anthropic Claude", url: "https://api.anthropic.com/v1/messages", keysUrl: "https://console.anthropic.com/settings/keys" },
  gemini: { label: "Gemini", name: "Google Gemini", url: "https://generativelanguage.googleapis.com/v1beta/models", keysUrl: "https://aistudio.google.com/apikey" },
};

function aiKeyOf(provider) {
  const keys = AI_CONFIG.keys || {};
  return String(keys[provider] || "").trim();
}

function aiModelOf(provider) {
  const models = AI_CONFIG.models || {};
  return String(models[provider] || "").trim() || defaultModelOf(provider);
}

function defaultModelOf(provider) {
  if (provider === "openai") return "gpt-4o-mini";
  if (provider === "claude") return "claude-3-5-haiku-latest";
  return "gemini-2.5-flash";
}

function aiReadyList() {
  const demo = globalThis.__V10_AI_DEMO_READY__;
  if (Array.isArray(demo) && demo.length) return demo.slice();
  return AI_ORDER.filter((p) => aiKeyOf(p).length > 0);
}

function buildAiCurl(provider, prompt, maxTokens, jsonMode) {
  const key = aiKeyOf(provider);
  const model = aiModelOf(provider);
  const meta = AI_META[provider] || {};
  if (provider === "claude") {
    const body = JSON.stringify({
      model: model,
      max_tokens: maxTokens || 600,
      temperature: jsonMode ? 0.1 : 0.4,
      messages: [{ role: "user", content: prompt }],
    });
    return `curl -sS -m 30 -X POST '${meta.url}' -H 'content-type: application/json' -H 'x-api-key: ${escSingle(key)}' -H 'anthropic-version: 2023-06-01' -d '${escSingle(body)}'`;
  }
  if (provider === "gemini") {
    const body = JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: jsonMode
        ? { temperature: 0.1, maxOutputTokens: maxTokens || 300, responseMimeType: "application/json" }
        : { temperature: 0.4, maxOutputTokens: maxTokens || 600 },
    });
    return `curl -sS -m 30 -X POST '${meta.url}/${model}:generateContent' -H 'Content-Type: application/json' -H 'x-goog-api-key: ${escSingle(key)}' -d '${escSingle(body)}'`;
  }
  const payload = {
    model: model,
    messages: [{ role: "user", content: prompt }],
    temperature: jsonMode ? 0.1 : 0.4,
    max_tokens: maxTokens || 600,
  };
  if (jsonMode) payload.response_format = { type: "json_object" };
  const body = JSON.stringify(payload);
  return `curl -sS -m 30 -X POST '${meta.url}' -H 'Content-Type: application/json' -H 'Authorization: Bearer ${escSingle(key)}' -d '${escSingle(body)}'`;
}

function aiTextOf(provider, j) {
  if (provider === "gemini") {
    const cand = (j.candidates && j.candidates[0]) || {};
    return ((cand.content && cand.content.parts) || []).map((x) => x.text || "").join("").trim();
  }
  if (provider === "claude") {
    return ((j.content || []).map((c) => c.text || "").join("")).trim();
  }
  const ch = (j.choices && j.choices[0]) || {};
  const msg = ch.message || {};
  if (typeof msg.content === "string") return msg.content.trim();
  if (Array.isArray(msg.content)) return msg.content.map((c) => (typeof c === "string" ? c : (c && c.text) || "")).join("").trim();
  return "";
}

// ── 셸: 느린 데이터(180초 캐시) + 미리알림 + 최근 다운로드 ────────────────
export const command = `
SLOW_CACHE="/tmp/r770-v10-slow.json"
SLOW_TMP="/tmp/r770-v10-slow.tmp"
SLOW_LOCK="/tmp/r770-v10-slow.lock"
NOW_SEC=$(date +%s)

NEED_SLOW=1
if [ -s "$SLOW_CACHE" ]; then
  MOD_SEC=$(stat -f %m "$SLOW_CACHE" 2>/dev/null || echo 0)
  [ $((NOW_SEC - MOD_SEC)) -lt 180 ] && NEED_SLOW=0
fi

if [ "$NEED_SLOW" -eq 1 ]; then
  LOCK_OK=1
  if [ -f "$SLOW_LOCK" ]; then
    L_SEC=$(stat -f %m "$SLOW_LOCK" 2>/dev/null || echo 0)
    [ $((NOW_SEC - L_SEC)) -lt 20 ] && LOCK_OK=0
  fi
  if [ "$LOCK_OK" -eq 1 ]; then
    touch "$SLOW_LOCK"
    fetch_slow() {
      SDIR="/tmp/r770-v10s"
      mkdir -p "$SDIR"
      curl -sf -m 4 "https://textdb.dev/api/data/4d0e3219-99c9-44c5-b3db-1ef72b88de12" > "$SDIR/shifts.json" 2>/dev/null &
      curl -sf -m 4 "https://textdb.dev/api/data/3fb19d8e-6756-4655-9827-39c0c27c7da9" > "$SDIR/fam.json" 2>/dev/null &
      curl -sf -m 4 "https://ipinfo.io/json" > "$SDIR/ip.json" 2>/dev/null &
      wait

      LOC=$(osascript -l JavaScript -e 'try{var j=JSON.parse($.NSString.alloc.initWithDataEncoding($.NSData.dataWithContentsOfFile("/tmp/r770-v10s/ip.json"),$.NSUTF8StringEncoding).js);j.loc||""}catch(e){""}' 2>/dev/null)
      LAT=$(echo "$LOC" | cut -d, -f1)
      LON=$(echo "$LOC" | cut -d, -f2)
      [ -z "$LAT" ] && LAT="37.5393"
      [ -z "$LON" ] && LON="127.2148"
      curl -sfL --max-time 6 -A "Mozilla/5.0" "https://wttr.in/$LAT,$LON?format=j1" -o "$SDIR/wttr.new" 2>/dev/null &
      curl -sfL --max-time 6 "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=$LAT&longitude=$LON&current=pm2_5" -o "$SDIR/aq.new" 2>/dev/null &
      wait

      WOK=0
      if [ -s "$SDIR/wttr.new" ] && grep -q "current_condition" "$SDIR/wttr.new" 2>/dev/null; then
        mv "$SDIR/wttr.new" "$SDIR/wttr.json"
        cp "$SDIR/wttr.json" /tmp/r770-v10-wttr-last.json 2>/dev/null
        WOK=1
      fi
      rm -f "$SDIR/wttr.new"
      if [ "$WOK" -eq 0 ]; then
        if [ -s /tmp/r770-v10-wttr-last.json ]; then
          cp /tmp/r770-v10-wttr-last.json "$SDIR/wttr.json" 2>/dev/null
        else
          curl -sfL --max-time 6 -A "Mozilla/5.0" "https://wttr.in/Hanam?format=j1" -o "$SDIR/wttr.new" 2>/dev/null
          if [ -s "$SDIR/wttr.new" ] && grep -q "current_condition" "$SDIR/wttr.new" 2>/dev/null; then
            mv "$SDIR/wttr.new" "$SDIR/wttr.json"
            cp "$SDIR/wttr.json" /tmp/r770-v10-wttr-last.json 2>/dev/null
          fi
          rm -f "$SDIR/wttr.new"
        fi
      fi
      if [ -s "$SDIR/aq.new" ] && grep -q '"current"' "$SDIR/aq.new" 2>/dev/null; then
        mv "$SDIR/aq.new" "$SDIR/aq.json"
        cp "$SDIR/aq.json" /tmp/r770-v10-aq-last.json 2>/dev/null
      else
        rm -f "$SDIR/aq.new"
        [ -s /tmp/r770-v10-aq-last.json ] && cp /tmp/r770-v10-aq-last.json "$SDIR/aq.json" 2>/dev/null
      fi

      osascript -l JavaScript -e '
      ObjC.import("Foundation");
      function readLocal(p) {
        try {
          var d = $.NSData.dataWithContentsOfFile(p);
          if (!d) return "";
          return $.NSString.alloc.initWithDataEncoding(d, $.NSUTF8StringEncoding).js || "";
        } catch (e) { return ""; }
      }
      function readJson(p, fb) {
        try { var s = readLocal(p); return s ? JSON.parse(s) : fb; } catch (e) { return fb; }
      }
      var shifts = readJson("/tmp/r770-v10s/shifts.json", {});
      var fam = readJson("/tmp/r770-v10s/fam.json", {});
      var ip = readJson("/tmp/r770-v10s/ip.json", {});
      var city = (ip && ip.city) ? String(ip.city).toUpperCase() : "HANAM";
      var wttr = readJson("/tmp/r770-v10s/wttr.json", null);
      var aq = readJson("/tmp/r770-v10s/aq.json", null);
      JSON.stringify({ shifts: shifts, fam: fam, wttr: wttr, aq: aq, city: city });
      ' > "$SLOW_TMP" 2>/dev/null && [ -s "$SLOW_TMP" ] && mv "$SLOW_TMP" "$SLOW_CACHE"
      rm -f "$SLOW_LOCK"
    }
    fetch_slow >/dev/null 2>&1 &
  fi
fi

SLOW_JSON=$(cat "$SLOW_CACHE" 2>/dev/null || echo "{}")
LOCAL_F="$HOME/Library/Application Support/Übersicht/family.json"
F_LOCAL=$([ -f "$LOCAL_F" ] && cat "$LOCAL_F" || echo "{}")

REM_JSON=$(osascript -l JavaScript -e '
var app = Application("Reminders");
var todoOut = [];
var personalOut = [];
var BLOCK = ["민원", "과태료", "압류", "지방세", "체납", "국민신문고", "범칙금"];
function blocked(n) {
  var s = String(n || "");
  for (var k = 0; k < BLOCK.length; k++) { if (s.indexOf(BLOCK[k]) >= 0) return true; }
  return false;
}
try {
  var lists = app.lists();
  for (var i = 0; i < lists.length; i++) {
    var l = lists[i]; var lname = l.name();
    var low = String(lname || "").trim().toLowerCase();
    var target = (low === "to do") ? todoOut : (low === "to do personal") ? personalOut : null;
    if (!target) continue;
    var items = l.reminders.whose({ completed: false })();
    for (var j = 0; j < items.length; j++) {
      var r = items[j]; var d = null;
      if (blocked(r.name())) continue;
      try { d = r.dueDate(); } catch (e) {}
      target.push({
        id: r.id(), name: r.name(), list: lname,
        dueTs: d ? d.getTime() : 9999999999999,
        dueStr: d ? (String(d.getMonth() + 1).padStart(2, "0") + "/" + String(d.getDate()).padStart(2, "0")) : ""
      });
    }
  }
  todoOut.sort(function(a, b) { return a.dueTs - b.dueTs; });
  personalOut.sort(function(a, b) { return a.dueTs - b.dueTs; });
} catch (e) {}
JSON.stringify({ todo: todoOut.slice(0, 12), personal: personalOut.slice(0, 12) });
' 2>/dev/null || echo '{"todo":[],"personal":[]}')

DL_JSON=$(cd "$HOME/Downloads" 2>/dev/null && ls -t 2>/dev/null | head -n 12 | while IFS= read -r f; do
  [ -f "$f" ] || continue
  SZ=$(stat -f %z "$f" 2>/dev/null || echo 0)
  printf '%s\\t%s\\n' "$f" "$SZ"
done | head -n 5 | osascript -l JavaScript -e '
ObjC.import("Foundation");
var fh = $.NSFileHandle.fileHandleWithStandardInput;
var d = fh.readDataToEndOfFile;
var s = $.NSString.alloc.initWithDataEncoding(d, $.NSUTF8StringEncoding).js || "";
function sz(b) {
  b = Number(b) || 0;
  if (b >= 1048576) return (b / 1048576).toFixed(1) + "M";
  if (b >= 1024) return Math.round(b / 1024) + "K";
  return b + "B";
}
var out = [];
String(s).split("\\n").forEach(function(line) {
  line = String(line || "");
  if (!line) return;
  var i = line.lastIndexOf("\\t");
  if (i < 0) return;
  var name = line.slice(0, i);
  if (!name) return;
  out.push({ name: name, size: sz(line.slice(i + 1)) });
});
JSON.stringify(out.slice(0, 5));
' 2>/dev/null || echo '[]')

[ -z "$SLOW_JSON" ] && SLOW_JSON="{}"
[ -z "$F_LOCAL" ] && F_LOCAL="{}"
[ -z "$REM_JSON" ] && REM_JSON='{"todo":[],"personal":[]}'
[ -z "$DL_JSON" ] && DL_JSON="[]"

# ── sys: CPU · GPU · RAM (V9 btop 수집 로직 그대로) ──
CORES=$(sysctl -n hw.ncpu 2>/dev/null || echo 8)
CPU=$(ps -A -o %cpu= 2>/dev/null | awk -v c="$CORES" '{s+=$1} END {printf "%.0f", s/c}')
GPU=$(ioreg -r -d 1 -w 0 -c "IOAccelerator" 2>/dev/null | grep -o '"Device Utilization %"=[0-9]*' | head -n1 | grep -o '[0-9]*$')
[ -z "$GPU" ] && GPU="0"
TOTAL_MEM=$(sysctl -n hw.memsize 2>/dev/null)
PSZ=$(pagesize 2>/dev/null || echo 16384)
MEM_INFO=$(vm_stat 2>/dev/null | awk -v total="$TOTAL_MEM" -v ps="$PSZ" '/Pages active:/{gsub(/[^0-9]/,"",$NF);a=$NF} /Pages wired down:/{gsub(/[^0-9]/,"",$NF);w=$NF} /Pages occupied by compressor:/{gsub(/[^0-9]/,"",$NF);c=$NF} END{used=(a+w+c)*ps/1073741824; tot=total/1073741824; pct=(tot>0)?(used/tot*100):0; printf "%.1f/%.0fG|%.0f", used, tot, pct}')
[ -z "$CPU" ] && CPU="0"
[ -z "$MEM_INFO" ] && MEM_INFO="--/--G|0"

printf '{"slow":%s,"localFam":%s,"rem":%s,"dl":%s,"sys":{"cpu":"%s","gpu":"%s","mem":"%s","cores":"%s"}}' "$SLOW_JSON" "$F_LOCAL" "$REM_JSON" "$DL_JSON" "$CPU" "$GPU" "$MEM_INFO" "$CORES"
`;

export const refreshFrequency = 5000;

export const className = `
  position: fixed;
  top: 56px;
  left: 64px;
  right: 64px;
  bottom: 56px;
  font-family: "SF Mono", "JetBrains Mono", Menlo, Monaco, "Courier New", monospace;
  color: #d4d4d4;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

/* ── 색 ─────────────────────────────────────────────────────────────── */
const C = {
  ed: "#1e1e20",
  term: "#121316",
  text: "#d4d4d4",
  body: "#b9c0cb",
  dim: "#6b7280",
  faint: "#4b5058",
  cmt: "#6a9955",
  kw: "#c586c0",
  key: "#9cdcfe",
  str: "#ce9178",
  fn: "#dcdcaa",
  type: "#4ec9b0",
  logan: "#79c0ff",
  lilly: "#ff7b72",
  ok: "#4ade80",
  err: "#f48771",
  line: "rgba(255,255,255,0.055)",
};

const DAYS_EN = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const MONTHS_SHORT = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const DOW_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DOW_KO = { "일": 0, "월": 1, "화": 2, "수": 3, "목": 4, "금": 5, "토": 6 };

function pad(n) { return String(n).padStart(2, "0"); }
function fmtKey(y, m, d) { return `${y}-${pad(m + 1)}-${pad(d)}`; }
function dueMMDD(r) {
  const m = String((r && r.dueStr) || "").match(/(\d{1,2})\s*\/\s*(\d{1,2})/);
  return m ? `${Number(m[1])}/${Number(m[2])}` : "";
}
function fmtD(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }

function escSingle(s) { return String(s).replace(/'/g, "'\\''"); }
function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

// Übersicht의 run()은 버전에 따라 문자열을 바로 돌려주고, 어떤 환경에서는 { output } 객체를 준다.
// 두 모양을 모두 같은 문자열로 받아낸다.
function runOut(res) {
  if (typeof res === "string") return res;
  return String((res && res.output) || "");
}

function rgbaOf(hex, alpha) {
  const h = String(hex || "#ffffff").replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const n = parseInt(full, 16) || 0;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function barParts(pct, len) {
  const n = Math.min(100, Math.max(0, Math.round(Number(pct) || 0)));
  const on = Math.round((n / 100) * len);
  return { on: "█".repeat(on), off: "░".repeat(Math.max(0, len - on)) };
}

function pctOf(pct) { return Math.min(100, Math.max(0, Math.round(Number(pct) || 0))); }

function reloadDash() {
  run('rm -f /tmp/r770-v10-slow.json; osascript -e \'tell application id "tracesOf.Uebersicht" to refresh\' 2>/dev/null || osascript -e \'tell application "Übersicht" to refresh\' 2>/dev/null');
}

function focusEl(id) {
  setTimeout(() => {
    const el = document.getElementById(id);
    if (el) el.focus();
  }, 60);
}

function completeReminder(id) {
  const safeId = String(id).replace(/'/g, "'\\''");
  run(`osascript -l JavaScript -e 'Application("Reminders").reminders.byId("${safeId}").completed = true;' 2>/dev/null`);
}

function reopenReminder(id) {
  const safeId = String(id).replace(/'/g, "");
  run(`osascript -l JavaScript -e 'try{Application("Reminders").reminders.byId("${safeId}").completed = false;}catch(e){}' 2>/dev/null`);
}

const DONE_KEY = "r770-v10-done";

function readDoneLog() {
  try {
    const j = JSON.parse(localStorage.getItem(DONE_KEY) || "{}");
    return j && typeof j === "object" ? j : {};
  } catch (e) { return {}; }
}

function writeDoneDay(list) {
  try {
    const all = readDoneLog();
    const today = fmtD(new Date());
    all[today] = list;
    const floor = fmtD(addDays(new Date(), -3));
    Object.keys(all).forEach((k) => { if (k < floor) delete all[k]; });
    localStorage.setItem(DONE_KEY, JSON.stringify(all));
  } catch (e) {}
}

function readDoneToday() {
  const demo = globalThis.__V10_DONE_DEMO__;
  if (Array.isArray(demo) && demo.length) return demo;
  const all = readDoneLog();
  const k = fmtD(new Date());
  return Array.isArray(all[k]) ? all[k] : [];
}

/* ═══════════════════════════════════════════════════════════
   자연어 파서 — 한국어 문장을 calendar / reminder 로 쪼갠다.
   ═══════════════════════════════════════════════════════════ */
const REM_STRONG = ["사기", "사야", "사올", "챙기기", "챙겨", "마감", "까지", "할일", "할 일", "투두", "하기", "제출", "보내기", "청소", "빨래", "수령", "준비물"];
const CAL_STRONG = ["약속", "모임", "미팅", "회의", "식사", "데이트", "방문", "치과", "병원", "생일", "기념일", "여행", "출발", "도착", "예약", "외식", "저녁", "점심"];
const FAM_WORDS = ["가족", "해인", "릴리", "아내", "와이프", "우리", "부모님", "장모님", "장인", "처남", "집", "엄마", "아빠", "어머니", "아버지", "신우"];
const PRIV_WORDS = ["개인", "내꺼", "내 거", "혼자", "나만", "프라이빗"];

function parseNatural(raw, now) {
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const src = String(raw || "").replace(/\s+/g, " ").trim();
  let s = " " + src + " ";
  let day = null;
  let hasDate = false;
  let time = "";
  let hasTime = false;

  const takeDay = (dt) => {
    if (day) return;
    day = dt;
    hasDate = true;
  };

  // 2026-12-08 · 2026.12.8
  let m = s.match(/(20\d{2})\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})/);
  if (m) {
    takeDay(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    s = s.replace(m[0], " ");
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
      s = s.replace(m[0], " ");
    }
  }
  // 12/8 · 12.8 (시각 19:00 과 헷갈리지 않게 / 와 . 만)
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
    if (m) {
      scope = m[1].replace(/\s/g, "");
      dowCh = m[2];
    } else {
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
  if (!hasTime) {
    m = s.match(/(\d{1,2})\s*:\s*(\d{2})/);
    if (m) {
      const h = Number(m[1]);
      const mi = Number(m[2]);
      if (h < 24 && mi < 60) {
        time = `${pad(h)}:${pad(mi)}`;
        hasTime = true;
        s = s.replace(m[0], " ");
      }
    }
  }
  // 시각 N시 N분 / 오후 7시 / 저녁 7시 반
  if (!hasTime) {
    m = s.match(/(오전|오후|아침|점심|저녁|밤|새벽|낮)?\s*(\d{1,2})\s*시(?:\s*(반|\d{1,2})\s*분?)?/);
    if (m) {
      const mer = m[1] || "";
      let h = Number(m[2]);
      const mi = m[3] === "반" ? 30 : (m[3] ? Number(m[3]) : 0);
      if (mer === "오후" || mer === "저녁" || mer === "밤") { if (h < 12) h += 12; }
      else if (mer === "점심" || mer === "낮") { if (h < 12) h += 12; }
      else if (mer === "새벽") { if (h === 12) h = 0; }
      else if (!mer && h >= 1 && h <= 6) { h += 12; } // 오전/오후 없는 1~6시는 저녁으로 본다
      if (h === 24) h = 0;
      if (h < 24 && mi < 60) {
        time = `${pad(h)}:${pad(mi)}`;
        hasTime = true;
        s = s.replace(m[0], " ");
      }
    }
  }

  // 제목: 날짜·시각 조각과 군더더기를 걷어낸다
  let title = s
    .replace(/^\s*(add|추가|등록)\s+/i, " ")
    .replace(/^\s*(까지|부터|에|에서|쯤)\s+/, " ")
    .replace(/^\s*개인\s+/, " ")
    .replace(/\s+(에|에서|에는|까지|부터|쯤|정도|으로|로)$/, " ")
    .replace(/^[\s,.:;"'“”‘’]+|[\s,.:;"'“”‘’]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  const lowAll = `${title} ${src}`;
  const isRem = REM_STRONG.some((w) => lowAll.indexOf(w) >= 0);
  const fam = FAM_WORDS.some((w) => lowAll.indexOf(w) >= 0);
  const priv = PRIV_WORDS.some((w) => lowAll.indexOf(w) >= 0);
  const scope = priv && !fam ? "personal" : "family";
  const kind = isRem ? "reminder" : "calendar";

  if (!title) title = kind === "calendar" ? "새 일정" : "새 할 일";

  return {
    kind,
    scope,
    title,
    date: day ? fmtD(day) : "",
    hasDate,
    time: hasTime ? time : "",
    hasTime,
    raw: src,
    target: targetOf(kind, scope),
  };
}

const CAL_TARGETS = ["가족 일정", "근무일정 로건", "개인", "기본"];
const REM_TARGETS = ["To Do", "To Do Personal", "Personal"];

function targetOf(kind, scope) {
  if (kind === "calendar") return scope === "personal" ? "개인" : "가족 일정";
  return scope === "personal" ? "To Do Personal" : "To Do";
}

function cleanTarget(kind, want, scope) {
  const t = String(want || "").trim();
  const list = kind === "calendar" ? CAL_TARGETS : REM_TARGETS;
  if (list.indexOf(t) >= 0) return t === "Personal" ? "To Do Personal" : t;
  return targetOf(kind, scope);
}

// AI가 돌려준 값으로 규칙 파서 결과를 덮어쓴다. AI가 아예 빼먹은 키만 규칙 결과를 쓴다.
function mergeAiParse(rule, ai) {
  if (!ai || !ai.kind) return rule;
  const has = (k) => Object.prototype.hasOwnProperty.call(ai, k);
  const kind = ai.kind === "reminder" ? "reminder" : ai.kind === "calendar" ? "calendar" : rule.kind;
  const scope = ai.scope === "personal" ? "personal" : ai.scope === "family" ? "family" : rule.scope;
  const okDate = /^\d{4}-\d{2}-\d{2}$/.test(String(ai.date || ""));
  const okTime = /^\d{1,2}:\d{2}$/.test(String(ai.time || ""));
  // AI가 비우거나 형식을 틀리면 규칙 파서가 찾은 값을 살린다 (날짜/시각을 잃지 않게).
  const date = okDate ? ai.date : rule.date;
  const time = okTime ? ai.time : rule.time;
  const out = Object.assign({}, rule, {
    kind,
    scope,
    title: String(ai.title || "").trim() || rule.title,
    date,
    time,
    hasDate: !!date,
    hasTime: !!time,
    ai: true,
  });
  out.target = has("target") ? cleanTarget(out.kind, ai.target, out.scope) : targetOf(out.kind, out.scope);
  // 대상 목록과 범위가 엇갈리면 목록을 기준으로 맞춘다 (예: To Do Personal 인데 family).
  if (out.kind === "reminder") {
    if (out.target.indexOf("Personal") >= 0) out.scope = "personal";
    else if (out.target === "To Do") out.scope = "family";
  } else if (out.target === "개인") {
    out.scope = "personal";
  } else if (CAL_TARGETS.indexOf(out.target) >= 0) {
    out.scope = "family";
  }
  return out;
}

/* macOS 실제 등록 — Calendar.app 이벤트 / Reminders.app 미리알림 */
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
  const cmd = `cat > /tmp/r770-v10-add.applescript <<'R770SCPT'\n${script}\nR770SCPT\nosascript /tmp/r770-v10-add.applescript '${escSingle(p.title)}' '${escSingle(p.date || "")}' '${escSingle(p.time || "")}' '${p.kind === "calendar" ? "cal" : "rem"}' '${escSingle(p.target || "")}' 2>&1`;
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

let lastGoodRoot = null;

/* ═══════════════════════════════════════════════════════════ */
function DashboardView({ output }) {
  const [monthOffset, setMonthOffset] = React.useState(0);
  const [selectedDay, setSelectedDay] = React.useState(globalThis.__V10_SELECTED_DEMO__ || "");
  const [remTab, setRemTab] = React.useState("todo");
  const [doneToday, setDoneToday] = React.useState(readDoneToday());
  const [nlInput, setNlInput] = React.useState(globalThis.__V10_INPUT_DEMO__ || "");
  const [nlLog, setNlLog] = React.useState(globalThis.__V10_NL_DEMO__ || []);
  const [nlBusy, setNlBusy] = React.useState(false);
  const [aiInput, setAiInput] = React.useState("");
  const [aiBusy, setAiBusy] = React.useState(false);
  const [aiLog, setAiLog] = React.useState(globalThis.__V10_AI_DEMO_LOG__ || []);
  const [aiTargets, setAiTargets] = React.useState(globalThis.__V10_AI_TARGETS__ || []);
  const [syncing, setSyncing] = React.useState(false);

  let root = {};
  try {
    const parsed = JSON.parse(output || "{}");
    if (parsed && parsed.slow && parsed.slow.shifts) {
      lastGoodRoot = parsed;
      root = parsed;
    } else if (lastGoodRoot) {
      root = {
        ...parsed,
        slow: (parsed && parsed.slow && parsed.slow.shifts) ? parsed.slow : lastGoodRoot.slow,
      };
    } else {
      root = parsed || {};
    }
  } catch (e) {
    if (lastGoodRoot) root = lastGoodRoot;
  }

  const slow = root.slow || {};
  const shiftsRoot = slow.shifts || {};
  const shiftsObj = shiftsRoot.shifts || {};
  const remoteEvs = (slow.fam && Array.isArray(slow.fam.events)) ? slow.fam.events : [];
  const localEvs = (root.localFam && Array.isArray(root.localFam.events)) ? root.localFam.events : [];
  const rem = root.rem || { todo: [], personal: [] };
  const dlList = Array.isArray(root.dl) ? root.dl : [];
  const sys = root.sys || {};
  const cpuPct = pctOf(sys.cpu);
  const gpuPct = pctOf(sys.gpu);
  const memBits = String(sys.mem || "--/--G|0").split("|");
  const memTxt = memBits[0] || "--/--G";
  const memPct = pctOf(memBits[1]);

  const doneIdSet = doneToday.map((d) => String(d.id));
  const todoList = Array.isArray(rem.todo) ? rem.todo.filter((r) => doneIdSet.indexOf(String(r.id)) < 0) : [];
  const personalList = Array.isArray(rem.personal) ? rem.personal.filter((r) => doneIdSet.indexOf(String(r.id)) < 0) : [];
  const todoCnt = todoList.length;
  const personalCnt = personalList.length;
  const isPersonalEntry = (d) => String(d.list || "").toLowerCase().indexOf("personal") >= 0;
  const doneTodo = doneToday.filter((d) => !isPersonalEntry(d));
  const donePersonal = doneToday.filter((d) => isPersonalEntry(d));
  const withDone = (open, done) => open.map((r) => ({ ...r, done: false })).concat(done.map((d) => ({ ...d, done: true })));
  const remList = remTab === "todo" ? withDone(todoList, doneTodo) : withDone(personalList, donePersonal);

  const wttr = slow.wttr || {};
  const aq = slow.aq || {};

  const now = new Date();
  const todayKey = fmtD(now);
  const view = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const year = view.getFullYear();
  const month = view.getMonth();
  const firstDow = (view.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const weeks = [];
  let row = new Array(firstDow).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    row.push(d);
    if (row.length === 7) { weeks.push(row); row = []; }
  }
  if (row.length > 0) {
    while (row.length < 7) row.push(null);
    weeks.push(row);
  }
  // 달력은 실제로 쓰는 주 수만큼만 그린다 (빈 여섯 번째 주 row = 아래 빈 공간이 되므로)
  while (weeks.length < 5) weeks.push(new Array(7).fill(null));

  /* ── 근무 (Logan / Lilly) ── */
  function coupleForDay(dk) {
    const lEntry = (shiftsObj.logan && shiftsObj.logan[dk]) || null;
    const rEntry = (shiftsObj.lilly && shiftsObj.lilly[dk]) || null;
    const lTime = lEntry && lEntry.type === "work" && lEntry.start ? lEntry.start.replace(":", "") : "";
    const rTime = rEntry && rEntry.type === "work" && rEntry.start ? rEntry.start.replace(":", "") : "";
    const list = [];
    if (lTime && rTime) {
      if (lTime <= rTime) {
        list.push({ who: "Logan", label: lTime, color: C.logan });
        list.push({ who: "Lilly", label: rTime, color: C.lilly });
      } else {
        list.push({ who: "Lilly", label: rTime, color: C.lilly });
        list.push({ who: "Logan", label: lTime, color: C.logan });
      }
    } else if (lTime) {
      list.push({ who: "Logan", label: lTime, color: C.logan });
    } else if (rTime) {
      list.push({ who: "Lilly", label: rTime, color: C.lilly });
    }
    return list;
  }

  /* ── 가족 일정 · 블로그 마감 ── */
  const baseRemote = localEvs.length > 0 ? remoteEvs.filter((ev) => ev && ev.type === "blog") : remoteEvs;
  const seenEv = {};
  const allEvents = [];
  localEvs.concat(baseRemote).forEach((ev) => {
    if (!ev || !ev.start || !ev.title) return;
    const k = `${ev.start}|${ev.title}`;
    if (seenEv[k]) return;
    seenEv[k] = true;
    allEvents.push(ev);
  });

  const familyByDay = {};
  const blogByDay = {};
  allEvents.forEach((ev) => {
    const s = ev.start;
    const e = ev.end || ev.start;
    const tp = ev.type || "family";
    if (tp === "family") {
      for (let d = 1; d <= daysInMonth; d++) {
        const k = fmtKey(year, month, d);
        if (k >= s && k <= e) familyByDay[k] = { title: ev.title, start: s };
      }
    } else if (tp === "blog") {
      if (s >= fmtKey(year, month, 1) && s <= fmtKey(year, month, daysInMonth)) blogByDay[s] = ev;
    }
  });

  const upcomingEvents = allEvents
    .filter((ev) => (ev.end || ev.start) >= todayKey)
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 3);

  const curW = (wttr.current_condition && wttr.current_condition[0]) || {};
  const dayW = (wttr.weather && wttr.weather[0]) || {};
  const pm25 = (aq.current && aq.current.pm2_5 !== undefined) ? Math.round(aq.current.pm2_5) : null;
  const city = slow.city || "HANAM";

  const shiftDays = [];
  for (let i = 0; i < 5; i++) {
    const dt = addDays(now, i);
    shiftDays.push({ dk: fmtD(dt), dow: DAYS_EN[(dt.getDay() + 6) % 7], num: dt.getDate(), isToday: i === 0, pair: coupleForDay(fmtD(dt)) });
  }

  const todayCouple = coupleForDay(todayKey);
  const todayShiftTxt = todayCouple.length
    ? todayCouple.map((p) => `${p.who} ${p.label}`).join(" · ")
    : "OFF";

  /* ── 달력 아래 한 줄: 오늘 또는 선택한 날 요약 ── */
  const noteKey = selectedDay || todayKey;
  const noteM = Number(noteKey.slice(5, 7));
  const noteD = Number(noteKey.slice(8, 10));
  const noteDow = DAYS_EN[(new Date(Number(noteKey.slice(0, 4)), noteM - 1, noteD).getDay() + 6) % 7];
  const notePairs = coupleForDay(noteKey);
  const noteFam = familyByDay[noteKey];
  const noteBlog = blogByDay[noteKey];
  const noteMmdd = `${noteM}/${noteD}`;
  const noteDue = (Array.isArray(rem.todo) ? rem.todo : [])
    .concat(Array.isArray(rem.personal) ? rem.personal : [])
    .filter((r) => dueMMDD(r) === noteMmdd).length;
  const noteSpans = [
    { t: "//\u00a0", c: C.cmt },
    { t: `${pad(noteM)}-${pad(noteD)} ${noteDow}`, c: selectedDay ? C.text : C.dim },
  ];
  if (notePairs.length) notePairs.forEach((p) => noteSpans.push({ t: `\u00a0\u00a0${p.who} ${p.label}`, c: p.color }));
  else noteSpans.push({ t: "\u00a0\u00a0OFF", c: "#4f555f" });
  if (noteFam) noteSpans.push({ t: `\u00a0\u00a0"${noteFam.title}"`, c: C.str });
  if (noteBlog) noteSpans.push({ t: `\u00a0\u00a0${noteBlog.title}`, c: C.cmt });
  if (noteDue) noteSpans.push({ t: `\u00a0\u00a0${noteDue} due`, c: C.faint });

  /* ── AI 상태 ── */
  const aiReady = aiReadyList();
  const aiKeySet = aiReady.length > 0;
  const aiFirst = aiReady.length ? aiReady[0] : "";
  const aiActive = (aiTargets.length ? aiTargets : (aiFirst ? [aiFirst] : [])).filter((p) => aiReady.indexOf(p) >= 0);
  const aiAllMode = aiReady.length > 1 && aiActive.length === aiReady.length;

  function toggleReminder(r) {
    const id = String(r.id || "");
    if (!id) return;
    const wasDone = doneIdSet.indexOf(id) >= 0;
    let next;
    if (wasDone) {
      next = doneToday.filter((d) => String(d.id) !== id);
      reopenReminder(id);
    } else {
      next = doneToday.concat([{
        id,
        name: r.name || "",
        list: r.list || (remTab === "personal" ? "To Do Personal" : "To Do"),
        dueStr: r.dueStr || "",
        at: Date.now(),
      }]);
      completeReminder(id);
    }
    setDoneToday(next);
    writeDoneDay(next);
  }

  function syncNow() {
    if (syncing) return;
    setSyncing(true);
    setTimeout(reloadDash, 420);
    setTimeout(() => setSyncing(false), 1600);
  }

  /* ── AI 호출 ── */
  async function callAi(provider, prompt, maxTokens, jsonMode) {
    if (!provider) throw new Error("no key — AI_CONFIG.keys");
    const res = await run(buildAiCurl(provider, prompt, maxTokens, jsonMode));
    const raw = runOut(res) || "{}";
    let j = null;
    try { j = JSON.parse(raw); } catch (e) { throw new Error(raw.slice(0, 160)); }
    if (j.error) throw new Error(j.error.message || "API error");
    const text = aiTextOf(provider, j);
    if (!text) {
      const fin = (j.choices && j.choices[0] && j.choices[0].finish_reason) || "empty response";
      throw new Error(fin);
    }
    return text;
  }

  function toggleAiTarget(p) {
    if (aiReady.indexOf(p) < 0) {
      run(`open "${AI_META[p].keysUrl}"`);
      setAiLog((l) => [...l.slice(-3), { q: "", parts: [{ p, err: true, text: `key not set — AI_CONFIG.keys.${p} · opened key page`, ms: 0 }], ms: 0 }]);
      return;
    }
    const on = aiActive.indexOf(p) >= 0;
    let next = on ? aiActive.filter((x) => x !== p) : aiActive.concat([p]);
    if (!next.length) next = [p];
    setAiTargets(AI_ORDER.filter((x) => next.indexOf(x) >= 0));
  }

  function toggleAiAll() {
    setAiTargets(aiAllMode ? [aiFirst || aiReady[0]] : aiReady.slice());
  }

  // AI 파싱은 gemini → openai → claude 순으로 있는 키를 쓴다.
  function parseAiProvider() {
    const prefer = ["gemini", "openai", "claude"];
    for (let i = 0; i < prefer.length; i++) {
      if (aiReady.indexOf(prefer[i]) >= 0) return prefer[i];
    }
    return "";
  }

  function providerSlug(p) {
    return p === "openai" ? "gpt" : p;
  }

  // AI에게 자연어 → 등록 값(JSON) 분석을 1순위로 맡긴다. 실패하면 호출부에서 규칙 파서로 폴백.
  async function parseWithAi(raw, provider) {
    const prompt = [
      "한국어 한 문장을 macOS 캘린더 이벤트/미리알림으로 등록할 값으로 바꾸는 도구다.",
      "설명·인사말 없이 JSON 객체 하나만 출력한다.",
      `오늘: ${todayKey} (${DOW_EN[now.getDay()]}) 지금: ${pad(now.getHours())}:${pad(now.getMinutes())}`,
      `문장: ${raw}`,
      '스키마: {"kind":"calendar"|"reminder","scope":"family"|"personal","title":"...","date":"YYYY-MM-DD"|"","time":"HH:MM"|"","target":"..."}',
      "규칙:",
      "1. title은 날짜·시각·조사(에/에서/까지 따위)를 떼어낸 짧은 명사구. 사용자가 쓴 말을 최대한 살린다.",
      '2. date는 오늘을 기준으로 풀어 절대 날짜로. 내일·모레·글피·이번주 금요일·다음주 월요일·12월 8일·12/8 을 모두 계산한다. 날짜가 없으면 빈 문자열.',
      '3. time은 24시간제 HH:MM. 저녁 7시는 19:00, 아침 9시 반은 09:30. 시각이 없으면 빈 문자열. 약속·식사인데 시간이 없으면 종일로 둔다.',
      "4. kind: 사기·챙기기·마감·까지·할일·제출·준비물·빌리기 같은 행동/할일은 reminder, 약속·모임·식사·예약·회의·병원·방문·출발은 calendar.",
      "5. scope: 가족·해인·릴리·아내·우리·부모님·장모님·장인·처남·집·신우가 나오면 family, 개인·혼자·내꺼·나만이면 personal. 그 밖에는 family.",
      '6. target: calendar는 "가족 일정" | "근무일정 로건" | "개인" | "기본" 중 하나(근무·스왑·출근이면 "근무일정 로건", personal이면 "개인"), reminder는 "To Do" | "To Do Personal" 중 하나(scope에 맞춰).',
      "7. 확실하지 않은 값을 지어내지 말고 빈 문자열로 둔다.",
      '출력 예: {"kind":"calendar","scope":"family","title":"해인이랑 저녁","date":"2026-12-08","time":"19:00","target":"가족 일정"}',
    ].join("\n");
    const text = await callAi(provider, prompt, 400, true);
    const cleaned = String(text).replace(/```json/gi, "").replace(/```/g, "").trim();
    const obj = JSON.parse(cleaned);
    if (!obj || typeof obj !== "object") throw new Error("no json");
    if (obj.kind !== "calendar" && obj.kind !== "reminder") throw new Error("no kind");
    return obj;
  }

  /* ── add 모드: 4단계 컴파일 로그 ── */
  const promptEcho = (txt) => [
    { t: "logan@mac", c: C.cmt },
    { t: " ~/cal", c: C.key },
    { t: " $", c: C.kw },
    { t: " add ", c: C.fn },
    { t: txt, c: "#ffffff" },
  ];

  async function runNl(raw) {
    const txt = String(raw || "").trim();
    if (!txt || nlBusy) return;
    const pushLine = (spans) => setNlLog((l) => [...l.slice(-8), spans]);
    setNlBusy(true);
    setNlInput("");
    pushLine(promptEcho(txt));
    await sleep(150);

    // 1) AI 파싱 1순위 — 키가 없거나 호출이 실패할 때만 로컬 규칙으로 폴백
    let p = parseNatural(txt, new Date());
    const aiProvider = aiKeySet ? parseAiProvider() : "";
    if (aiProvider) {
      pushLine([
        { t: "[1/4]", c: C.faint },
        { t: " parsing with AI ", c: C.body },
        { t: `(${providerSlug(aiProvider)})`, c: C.dim },
        { t: "...", c: C.body },
      ]);
      try {
        const ai = await parseWithAi(txt, aiProvider);
        p = mergeAiParse(p, ai);
        pushLine([
          { t: "      · ", c: C.faint },
          { t: "ok ", c: C.ok },
          { t: `${AI_META[aiProvider].label} ${aiModelOf(aiProvider)}`, c: C.dim },
        ]);
      } catch (e) {
        pushLine([
          { t: "      · ", c: C.faint },
          { t: "failed — local rules", c: C.dim },
          { t: ` (${String((e && e.message) || e).slice(0, 48)})`, c: C.faint },
        ]);
      }
    } else {
      pushLine([
        { t: "[1/4]", c: C.faint },
        { t: " parsing natural language", c: C.body },
        { t: " (local rules · no key)", c: C.faint },
      ]);
    }

    await sleep(190);
    const when = `${p.date ? p.date.slice(5) : "no date"}${p.time ? " " + p.time : (p.kind === "calendar" ? " all-day" : "")}`;
    pushLine([
      { t: "[2/4]", c: C.faint },
      { t: " classifying -> ", c: C.body },
      { t: p.kind, c: C.kw },
      { t: ": ", c: C.body },
      { t: `"${p.target}"`, c: C.str },
      { t: ` · ${when}`, c: C.dim },
    ]);

    await sleep(210);
    pushLine([
      { t: "[3/4]", c: C.faint },
      { t: " executing osascript -> ", c: C.body },
      { t: p.kind === "calendar" ? "Calendar.app..." : "Reminders.app...", c: C.body },
    ]);

    const res = await registerEntry(p);
    await sleep(200);
    if (res.ok) {
      pushLine([
        { t: "[4/4] ", c: C.faint },
        { t: "✓ committed ", c: C.ok },
        { t: `${p.date || "no date"}${p.time ? " " + p.time : ""} `, c: C.text },
        { t: `"${p.title}"`, c: C.str },
        { t: `  -> ${res.target}`, c: C.dim },
      ]);
      setTimeout(reloadDash, 2200);
    } else {
      pushLine([
        { t: "[4/4] ", c: C.faint },
        { t: "✗ failed ", c: C.err },
        { t: String(res.err || "unknown").slice(0, 120), c: C.err },
      ]);
    }
    setNlBusy(false);
  }

  /* ── ai 모드 ── */
  async function askAi(raw) {
    const q = String(raw || "").trim();
    if (!q || aiBusy) return;
    const started = Date.now();
    setAiInput("");
    const targets = aiActive;
    if (!targets.length) {
      setAiLog((l) => [...l.slice(-2), { q, parts: [{ p: "", err: true, text: "key not set — fill AI_CONFIG.keys", ms: 0 }], ms: 0 }]);
      return;
    }
    setAiBusy(true);
    const ctxParts = [
      `오늘은 ${todayKey} ${DOW_EN[now.getDay()]}요일.`,
      `오늘 근무 ${todayShiftTxt}.`,
      upcomingEvents.length ? `다가오는 일정: ${upcomingEvents.map((ev) => `${ev.start.slice(5)} ${ev.title}`).join(", ")}.` : "",
      "답은 한국어로, 짧게.",
    ].filter(Boolean);
    const prompt = `${ctxParts.join(" ")}\n\n${q}`;
    const runOne = async (p) => {
      const t0 = Date.now();
      try {
        const text = await callAi(p, prompt, 600, false);
        return { p, text, err: false, ms: Date.now() - t0 };
      } catch (e) {
        return { p, text: `[error] ${String((e && e.message) || e).slice(0, 180)}`, err: true, ms: Date.now() - t0 };
      }
    };
    try {
      const parts = await Promise.all(targets.map(runOne));
      setAiLog((l) => [...l.slice(-2), { q, parts, err: parts.every((x) => x.err), ms: Date.now() - started }]);
    } finally {
      setAiBusy(false);
    }
  }

  /* ── macOS 포커스가 막힐 때 쓰는 osascript 입력창 ── */
  async function dialogInput(title, initial) {
    const init = String(initial || "").replace(/["\\]/g, "").slice(0, 120);
    try {
      const res = await run(`osascript -e 'tell application "System Events" to activate' -e 'set t to text returned of (display dialog "${title}" default answer "${init}" with title "r770" buttons {"cancel", "ok"} default button "ok")' 2>/dev/null`);
      return runOut(res).trim();
    } catch (e) {
      return "";
    }
  }

  async function fallbackAdd() {
    const t = await dialogInput("add · cal / todo", nlInput);
    if (t) runNl(t);
  }

  async function fallbackAi() {
    const t = await dialogInput("ask ai", "");
    if (t) askAi(t);
  }

  /* ── 날짜 숫자 클릭: 그 날짜를 add 입력창에 채우고 포커스 ── */
  function seedDay(d) {
    setSelectedDay(fmtKey(year, month, d));
    setNlInput(`${pad(month + 1)}/${pad(d)} `);
    focusEl("r770-add-input");
  }

  function onAddKey(e) {
    if (e.key === "Enter") runNl(nlInput);
    if (e.key === "Escape") {
      if (nlInput) setNlInput("");
      else setNlLog([]);
    }
  }

  function onAiKey(e) {
    if (e.key === "Enter") askAi(aiInput);
    if (e.key === "Escape") {
      if (aiInput) setAiInput("");
      else setAiLog([]);
    }
  }

  /* ═══════════════════ 렌더 ═══════════════════ */
  const aiHint = aiKeySet ? "ask anything — Enter" : "fill AI_CONFIG.keys to ask";
  const nlLive = nlInput.trim() ? parseNatural(nlInput, now) : null;
  const liveWhen = nlLive ? [nlLive.date ? nlLive.date.slice(5) : "", nlLive.time].filter(Boolean).join(" ") : "";

  return (
    <div style={S.win}>
      <style>{"@keyframes r770blink{0%,49%{opacity:1}50%,100%{opacity:0}}" + ".r770-day:hover{background:rgba(255,255,255,0.04);border-radius:3px}" + ".r770-daynum:hover{text-decoration:underline;text-underline-offset:2px}"}</style>
      {/* ── title bar ── */}
      <div style={S.titleBar}>
        <div style={S.lights}>
          <span style={{ ...S.dot, background: "#ff5f56" }} />
          <span style={{ ...S.dot, background: "#ffbd2e" }} />
          <span style={{ ...S.dot, background: "#27c93f" }} />
        </div>
        <div style={S.titleLeft}>
          <span style={{ color: "#e6e9ee", fontWeight: 600 }}>logan@mac</span>
          <span style={{ color: C.faint }}> — </span>
          <span style={{ color: "#8e949e" }}>~</span>
          <span style={{ color: C.faint }}> — </span>
          <span style={{ color: "#5f6672" }}>zsh</span>
        </div>
        <div style={S.titleRight}>
          <span style={S.clock}>{pad(now.getMonth() + 1)}/{pad(now.getDate())} {DOW_EN[now.getDay()].toUpperCase()} {pad(now.getHours())}:{pad(now.getMinutes())}</span>
          <span onClick={syncNow} title="clear cache · refresh now" style={{ ...S.pill, borderColor: syncing ? "#2f6b4f" : "#2f3136", color: syncing ? C.type : "#8e949e", background: syncing ? "rgba(78,201,176,0.08)" : "transparent" }}>
            <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: syncing ? C.type : C.ok, flexShrink: 0 }} />
            {syncing ? "syncing" : "sync"}
          </span>
        </div>
      </div>

      <div style={S.body}>
        {/* ── 왼쪽: 코드 에디터 ── */}
        <div style={S.left}>
          <div style={S.calHead}>
            <span style={S.cmt}>/* calendar */</span>
            <span style={S.calMonth} onClick={() => { setSelectedDay(""); setMonthOffset(0); }} title="back to this month">{[MONTHS_SHORT[month], year].join(" ")}</span>
            <span style={{ flex: 1 }} />
            <span style={S.nav} onClick={() => { setSelectedDay(""); setMonthOffset((m) => m - 1); }} title="previous month">{"<"}</span>
            <span style={S.nav} onClick={() => { setSelectedDay(""); setMonthOffset((m) => m + 1); }} title="next month">{">"}</span>
          </div>

          <div style={S.calGrid}>
            <div style={S.dowRow}>
              {DAYS_EN.map((d, idx) => (
                <div key={d} style={{ color: idx === 5 ? "#8fb3c9" : idx === 6 ? "#c98b84" : C.dim, letterSpacing: "0.7px" }}>{d}</div>
              ))}
            </div>
            {weeks.map((wk, r) => (
              <div key={r} style={S.wkRow}>
                {wk.map((day, c) => {
                  if (!day) return <div key={c} style={S.dayCell} />;
                  const k = fmtKey(year, month, day);
                  const isToday = k === todayKey;
                  const isSel = k === selectedDay;
                  const fam = familyByDay[k];
                  const blog = blogByDay[k];
                  const pairs = coupleForDay(k);
                  const tip = [fam ? fam.title : "", blog ? `${blog.title} (blog)` : ""].filter(Boolean).join(" · ");
                  return (
                    <div
                      key={c}
                      className="r770-day"
                      style={{ ...S.dayCell, ...(isToday ? S.todayCell : {}), ...(isSel ? S.selCell : {}) }}
                      title={tip || k}
                      onClick={() => setSelectedDay(isSel ? "" : k)}
                    >
                      <div
                        className="r770-daynum"
                        onClick={(e) => { e.stopPropagation(); seedDay(day); }}
                        title={`add on ${k}`}
                        style={{ ...S.dayNum, ...(isToday ? S.todayNum : {}) }}
                      >{day}</div>
                      <div style={S.shiftMini}>
                        {pairs.map((p, i) => (
                          <div key={i} style={{ color: p.color }}>{p.who} {p.label}</div>
                        ))}
                      </div>
                      {(fam || blog) && (
                        <div style={S.deadLine}>
                          {fam && <span style={{ flex: 1, height: "2px", background: C.cmt, opacity: 0.75 }} />}
                          {blog && <span style={{ flex: 1, height: "2px", background: C.str, opacity: 0.8 }} />}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* ── 오늘/선택일 요약 한 줄 (누르면 Calendar.app) ── */}
          <div style={S.calNote} onClick={() => run("open -a Calendar")} title="open Calendar.app">
            {noteSpans.map((sp, i) => (
              <span key={i} style={{ color: sp.c }}>{sp.t}</span>
            ))}
          </div>

          {/* ── 미리알림 ── */}
          <div style={S.remBlock}>
            <div style={S.remHead}>
              <span style={S.cmt}>/* reminders */</span>
              <span
                onClick={() => setRemTab("todo")}
                style={{ ...S.remTab, color: remTab === "todo" ? C.fn : C.dim }}
                title="To Do list"
              >{remTab === "todo" ? `[To Do(${todoCnt})]` : `To Do(${todoCnt})`}</span>
              <span
                onClick={() => setRemTab("personal")}
                style={{ ...S.remTab, color: remTab === "personal" ? C.fn : C.dim }}
                title="To Do Personal list"
              >{remTab === "personal" ? `[Personal(${personalCnt})]` : `Personal(${personalCnt})`}</span>
            </div>

            <div style={S.codeBlock}>
              <div style={S.codeLine}>
                <span style={S.ln}>01</span>
                <span style={S.enumLine}>
                  <span style={{ color: C.kw }}>enum</span>
                  <span style={{ color: C.fn }}>{remTab}</span>
                  <span style={{ color: C.text }}>items[]</span>
                  <span style={{ color: C.text }}>=</span>
                  <span style={{ color: C.text }}>{"{"}</span>
                </span>
              </div>

              <div style={S.remBody}>
                {remList.length === 0 ? (
                  <div style={S.codeLine}>
                    <span style={S.ln}>02</span>
                    <span style={S.remRow}><span style={S.cmt}>/* all tasks clear */</span></span>
                  </div>
                ) : (
                  remList.map((r, i) => (
                    <div
                      key={r.id || i}
                      style={{ ...S.codeLine, cursor: "pointer" }}
                      onClick={() => toggleReminder(r)}
                      title={r.done ? "reopen" : "complete"}
                    >
                      <span style={S.ln}>{pad(i + 2)}</span>
                      <span style={{ ...S.remRow, flex: 1, minWidth: 0 }}>
                        <span style={{ color: r.done ? C.ok : C.kw, width: "22px", flexShrink: 0 }}>{r.done ? "[✓]" : "[ ]"}</span>
                        <span style={{ ...S.remStr, ...(r.done ? S.remDone : {}) }}>{`'${r.name}'`}</span>
                        {r.done ? (
                          <span style={{ color: C.cmt, opacity: 0.75, flexShrink: 0, marginLeft: "8px" }}>{"// done"}</span>
                        ) : (
                          r.dueStr ? <span style={{ color: C.cmt, opacity: 0.6, flexShrink: 0, marginLeft: "auto", paddingLeft: "10px" }}>{`// ${r.dueStr}`}</span> : null
                        )}
                      </span>
                    </div>
                  ))
                )}
              </div>

              <div style={S.codeLine}>
                <span style={S.ln} />
                <span style={{ ...S.enumLine, color: C.text }}>{"};"}</span>
              </div>
            </div>
          </div>

          {/* ── add 터미널 (달력 · 미리알림 등록) ── */}
          <div style={S.addBlock}>
            <div style={S.addHead}>
              <span style={S.cmt}>/* add */</span>
              <span style={S.addHint}>cal · todo</span>
              <span style={{ flex: 1 }} />
              {nlLive ? (
                <span style={S.addLive}>
                  <span style={{ color: C.faint }}>{"-> "}</span>
                  <span style={{ color: C.dim }}>{nlLive.kind === "calendar" ? "cal" : "todo"}</span>
                  <span style={{ color: C.faint }}>{" · "}</span>
                  <span style={{ color: "#a9b2be" }}>{nlLive.target}</span>
                  {liveWhen ? <span style={{ color: C.faint }}>{`\u00a0\u00a0${liveWhen}`}</span> : null}
                </span>
              ) : null}
            </div>
            <div style={S.addLog}>
              <div style={S.addLogInner}>
                {nlLog.map((spans, i) => (
                  <div key={i} style={S.addLogLine}>
                    {spans.map((sp, j) => (
                      <span key={j} style={{ color: sp.c }}>{sp.t}</span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
            <div style={S.promptLine} onClick={() => focusEl("r770-add-input")}>
              <span style={{ color: C.cmt }}>logan@mac</span>
              <span style={{ color: C.key }}>~/cal</span>
              <span style={{ color: C.kw }}>$</span>
              <span style={{ color: C.fn }}>add</span>
              <span style={S.inputWrap}>
                <span style={S.inputGhost}>{nlInput}</span>
                <input
                  id="r770-add-input"
                  value={nlInput}
                  spellCheck={false}
                  onChange={(e) => setNlInput(e.target.value)}
                  onKeyDown={onAddKey}
                  style={S.inputAbs}
                />
                <span style={S.caret} />
              </span>
              {nlBusy ? <span style={{ color: C.fn, fontSize: "11px", marginLeft: "8px", flexShrink: 0 }}>...</span> : null}
              <span
                onClick={(e) => { e.stopPropagation(); fallbackAdd(); }}
                title="osascript dialog — when the window cannot take focus"
                style={S.fallback}
              >[pop]</span>
            </div>
          </div>
        </div>

        {/* ── 오른쪽: 터미널 ── */}
        <div style={S.right}>
          <div style={S.weatherRow} onClick={() => run("open -a Weather")} title="Weather.app">
            <span style={S.weatherCity}>{city}</span>
            <span style={S.weatherTemp}>{curW.temp_C || "--"}°C</span>
            <span style={S.weatherDot}>·</span>
            <span style={S.weatherMeta}>L {dayW.mintempC || "--"} / H {dayW.maxtempC || "--"}</span>
            <span style={S.weatherDot}>·</span>
            <span style={S.weatherMeta}>PM2.5 {pm25 !== null ? pm25 : "--"}</span>
          </div>

          <div style={S.section}>
            <div style={S.secLabel}>{"// shifts.log"}</div>
            {shiftDays.map((sd, i) => (
              <div key={i} style={S.shiftRow}>
                <span style={{ ...S.shiftDate, color: sd.isToday ? C.text : C.dim }}>{pad(sd.num)} {sd.dow}</span>
                {sd.pair.length === 0 ? (
                  <span style={S.offTxt}>TIME AWAY / OFF</span>
                ) : (
                  sd.pair.map((p, j) => (
                    <span key={j} style={{ display: "flex", alignItems: "baseline", gap: "6px", whiteSpace: "nowrap" }}>
                      {j > 0 && <span style={{ color: C.faint }}>·</span>}
                      <span style={{ color: p.color, fontWeight: 600 }}>{p.who}</span>
                      <span style={{ color: p.color, fontVariantNumeric: "tabular-nums", opacity: 0.9 }}>{p.label}</span>
                    </span>
                  ))
                )}
              </div>
            ))}
          </div>

          <div style={S.section}>
            <div style={S.secLabel}>{"// ~/Downloads"}</div>
            {dlList.length === 0 ? (
              <div style={{ ...S.dlName, color: C.faint }}>{"// empty"}</div>
            ) : (
              dlList.slice(0, 5).map((f, i) => (
                <div
                  key={i}
                  style={{ ...S.dlRow, cursor: "pointer" }}
                  title={f.name}
                  onClick={() => run(`open "$HOME/Downloads/${String(f.name || "").replace(/"/g, '\\"')}"`)}
                >
                  <span style={S.dlName}>{`'${f.name}'`}</span>
                  <span style={S.dlSize}>{f.size}</span>
                </div>
              ))
            )}
          </div>

          {/* ── sys: CPU · GPU · RAM ── */}
          <div style={S.sysBlock} onClick={() => run('open -a "Activity Monitor"')} title="Activity Monitor">
            <div style={S.secLabel}>{"// sys"}</div>
            <div style={S.sysRow}>
              {[
                ["CPU", cpuPct, `${cpuPct}%`, C.cmt],
                ["GPU", gpuPct, `${gpuPct}%`, C.type],
                ["RAM", memPct, memTxt, C.logan],
              ].map(([lbl, pct, txt, col]) => {
                return (
                  <span key={lbl} style={S.sysItem}>
                    <span style={S.sysLabel}>{lbl}</span>
                    <span style={S.meter}>
                      <span style={{ width: `${pct}%`, height: "100%", background: col, opacity: 0.85 }} />
                    </span>
                    <span style={{ color: lbl === "RAM" ? "#9aa1ab" : col, fontVariantNumeric: "tabular-nums", opacity: 0.95 }}>{txt}</span>
                  </span>
                );
              })}
            </div>
          </div>

          {/* ── AI 출력 ── */}
          <div style={S.logArea}>
            <div style={S.logInner}>
              {aiLog.length === 0 && (
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  {aiKeySet ? (
                    <div style={{ ...S.dimLine, color: C.dim }}>{`// ${aiHint}`}</div>
                  ) : (
                    <>
                      <div style={{ ...S.dimLine, color: C.dim }}>{'// AI_CONFIG.keys { openai: "", gemini: "", claude: "" }'}</div>
                      <div style={{ ...S.dimLine, color: C.faint }}>{"// fill a key, then ask ChatGPT · Gemini · Claude here"}</div>
                    </>
                  )}
                </div>
              )}

              {aiLog.map((h, i) => {
                const multi = (h.parts || []).filter((x) => x.p).length > 1;
                return (
                  <div key={i} style={{ display: "flex", flexDirection: "column", gap: "2px", marginBottom: "8px" }}>
                    <div style={{ ...S.logLine, whiteSpace: "normal" }}>
                      <span style={{ color: C.cmt }}>logan@mac</span>
                      <span style={{ color: C.key }}> ~</span>
                      <span style={{ color: C.kw }}> $</span>
                      <span style={{ color: C.fn }}> ai </span>
                      <span style={{ color: "#ffffff" }}>{h.q}</span>
                    </div>
                    <div style={{ ...S.logMeta, color: C.faint }}>
                      {`· ${((h.ms || 0) / 1000).toFixed(2)}s${multi ? " · parallel" : ""}${h.q ? "" : ""}`}
                    </div>
                    {(h.parts || []).map((pt, j) => (
                      <div key={j} style={{ display: "flex", gap: "8px", alignItems: "flex-start" }}>
                        <span style={{ color: pt.err ? C.err : C.type, flexShrink: 0 }}>{"│"}</span>
                        {multi && pt.p && (
                          <span style={{ width: "46px", flexShrink: 0, fontSize: "10px", lineHeight: "1.55", color: pt.err ? C.err : AI_META[pt.p].color }}>
                            {`[${AI_META[pt.p].label}]`}
                          </span>
                        )}
                        <span style={{ color: pt.err ? C.err : C.text, whiteSpace: "pre-wrap", fontSize: "12px", lineHeight: 1.55, flex: 1 }}>{pt.text}</span>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>

          {/* ── AI 모델 선택 + 프롬프트 ── */}
          <div style={S.aiToolsRow}>
            <span style={S.aiToolsLabel}>{"// ai"}</span>
            {aiLog.length > 0 && (
              <span onClick={() => setAiLog([])} style={S.clearBtn}>[clear]</span>
            )}
            <span style={{ flex: 1 }} />
            <span
              onClick={toggleAiAll}
              title={aiReady.length > 1 ? `ask all ${aiReady.length} models in parallel` : "ask all models (needs 2+ keys)"}
              style={{ ...S.chip, ...(aiAllMode ? S.chipOn : {}) }}
            >All</span>
            {AI_ORDER.map((p) => {
              const ready = aiReady.indexOf(p) >= 0;
              const on = aiActive.indexOf(p) >= 0;
              return (
                <span
                  key={p}
                  onClick={() => toggleAiTarget(p)}
                  title={ready ? `${AI_META[p].name} · ${aiModelOf(p)}` : `AI_CONFIG.keys.${p} is empty — click for a key page`}
                  style={{ ...S.chip, ...(on ? S.chipOn : {}), ...(ready ? {} : S.chipOff) }}
                >
                  <span style={{ ...S.chipDot, opacity: on ? 1 : 0 }} />
                  {AI_META[p].label}
                </span>
              );
            })}
            <span style={{ width: "12px", flexShrink: 0 }} />
            <span
              onClick={() => run('open -a Siri')}
              title="open Siri — turn on Type to Siri in System Settings > Accessibility"
              style={S.chip}
            >Siri</span>
          </div>

          <div style={S.promptLine} onClick={() => focusEl("r770-input")}>
            <span style={{ color: C.cmt }}>logan@mac</span>
            <span style={{ color: C.key }}>~</span>
            <span style={{ color: C.kw }}>$</span>
            <span style={{ color: C.fn }}>ai</span>
            <span style={S.inputWrap}>
              <span style={S.inputGhost}>{aiInput}</span>
              <input
                id="r770-input"
                value={aiInput}
                spellCheck={false}
                onChange={(e) => setAiInput(e.target.value)}
                onKeyDown={onAiKey}
                style={S.inputAbs}
              />
              <span style={S.caret} />
            </span>
            {aiBusy ? <span style={{ color: C.fn, fontSize: "11px", marginLeft: "8px", flexShrink: 0 }}>...</span> : null}
            <span
              onClick={(e) => { e.stopPropagation(); fallbackAi(); }}
              title="osascript dialog — when the window cannot take focus"
              style={S.fallback}
            >[pop]</span>
          </div>
        </div>
      </div>

      {/* ── vim 상태바 ── */}
      <div style={S.statusBar}>
        <span style={S.mode}>NORMAL</span>
        <span style={S.statusItem}>main*</span>
        <span style={{ flex: 1 }} />
        <span style={S.statusItem}>utf-8</span>
        <span style={S.statusSep}>·</span>
        <span style={S.statusItem}>zsh</span>
      </div>
    </div>
  );
}

export const render = (props) => <DashboardView {...props} />;

const S = {
  win: { width: "100%", height: "100%", background: C.ed, borderRadius: "10px", border: "1px solid #303034", boxShadow: "0 30px 70px rgba(0,0,0,0.7)", display: "flex", flexDirection: "column", overflow: "hidden", boxSizing: "border-box" },
  titleBar: { height: "38px", flexShrink: 0, display: "flex", alignItems: "center", padding: "0 20px", borderBottom: "1px solid #2b2d31", background: C.ed, boxSizing: "border-box" },
  lights: { display: "flex", gap: "7px", alignItems: "center" },
  dot: { width: "10px", height: "10px", borderRadius: "50%", display: "inline-block" },
  titleLeft: { marginLeft: "18px", fontSize: "11.5px", letterSpacing: "0.2px", whiteSpace: "nowrap" },
  titleRight: { marginLeft: "auto", display: "flex", alignItems: "center", gap: "14px" },
  clock: { fontSize: "10.5px", color: "#8e949e", fontVariantNumeric: "tabular-nums", letterSpacing: "0.6px" },
  pill: { display: "inline-flex", alignItems: "center", gap: "6px", padding: "2px 9px", borderRadius: "9px", border: "1px solid #2f3136", fontSize: "9.5px", fontWeight: 600, letterSpacing: "0.4px", cursor: "pointer" },

  body: { flex: 1, display: "flex", minHeight: 0 },
  left: { width: "46%", flexShrink: 0, display: "flex", flexDirection: "column", padding: "16px 20px", borderRight: "1px solid #2b2d31", boxSizing: "border-box", minHeight: 0, overflow: "hidden" },
  right: { flex: 1, display: "flex", flexDirection: "column", padding: "16px 20px", background: C.term, boxSizing: "border-box", minHeight: 0 },

  calHead: { display: "flex", alignItems: "baseline", gap: "12px", flexShrink: 0, marginBottom: "10px" },
  cmt: { color: C.cmt, fontSize: "10.5px", whiteSpace: "nowrap" },
  calMonth: { color: C.text, fontSize: "11.5px", fontWeight: 700, letterSpacing: "0.8px", cursor: "pointer" },
  nav: { color: C.dim, fontSize: "13px", cursor: "pointer", padding: "0 4px", lineHeight: 1 },
  calGrid: { flexShrink: 1, display: "flex", flexDirection: "column", minHeight: 0 },
  dowRow: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", fontSize: "9px", padding: "0 0 4px 4px", flexShrink: 0 },
  wkRow: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", height: "60px", flexShrink: 1, minHeight: 0 },
  dayCell: { position: "relative", display: "flex", flexDirection: "column", alignItems: "flex-start", padding: "3px 4px 10px", minHeight: 0, overflow: "hidden", cursor: "pointer", boxSizing: "border-box" },
  todayCell: { background: "rgba(78,201,176,0.05)", borderRadius: "3px" },
  selCell: { background: "rgba(255,255,255,0.032)", borderRadius: "3px", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.1)" },
  dayNum: { fontSize: "11.5px", lineHeight: 1.25, color: C.text, fontWeight: 500, marginBottom: "1px" },
  todayNum: { color: C.term, background: C.type, fontWeight: 700, padding: "0 4px", borderRadius: "2px" },
  shiftMini: { display: "flex", flexDirection: "column", fontSize: "9.5px", lineHeight: 1.35, letterSpacing: "-0.1px" },
  deadLine: { position: "absolute", left: "6px", right: "6px", bottom: "5px", display: "flex", gap: "2px" },
  calNote: { display: "flex", alignItems: "baseline", flexShrink: 0, height: "17px", marginTop: "2px", fontSize: "10.5px", lineHeight: "17px", whiteSpace: "pre", overflow: "hidden", cursor: "pointer", letterSpacing: "0.1px" },

  remBlock: { flexShrink: 0, marginTop: "12px", display: "flex", flexDirection: "column" },
  remHead: { display: "flex", alignItems: "baseline", gap: "14px", flexShrink: 0, marginBottom: "2px" },
  remTab: { fontSize: "11px", fontWeight: 700, cursor: "pointer", letterSpacing: "0.2px" },
  codeBlock: { display: "flex", flexDirection: "column", flexShrink: 0 },
  codeLine: { display: "flex", alignItems: "center", height: "17px", flexShrink: 0 },
  ln: { width: "24px", flexShrink: 0, textAlign: "right", paddingRight: "9px", boxSizing: "border-box", color: "#3b4048", fontSize: "9.5px", lineHeight: "17px", fontVariantNumeric: "tabular-nums", letterSpacing: "0.2px", userSelect: "none" },
  enumLine: { display: "flex", gap: "6px", alignItems: "baseline", fontSize: "11.5px", lineHeight: "17px", flexShrink: 0 },
  remBody: { height: "85px", overflowY: "auto", overflowX: "hidden", display: "flex", flexDirection: "column" },
  remRow: { display: "flex", alignItems: "baseline", fontSize: "11.5px", lineHeight: "17px", whiteSpace: "nowrap", overflow: "hidden", minWidth: 0 },
  remStr: { color: C.str, overflow: "hidden", textOverflow: "ellipsis", minWidth: 0, flexShrink: 1 },
  remDone: { color: C.faint, textDecoration: "line-through" },

  addBlock: { flex: 1, minHeight: "96px", marginTop: "14px", paddingTop: "10px", display: "flex", flexDirection: "column", overflow: "hidden", borderTop: "1px solid #2b2d31", boxSizing: "border-box" },
  addHead: { display: "flex", alignItems: "baseline", gap: "8px", flexShrink: 0, marginBottom: "4px" },
  addHint: { fontSize: "9px", color: C.faint, letterSpacing: "0.2px" },
  addLive: { fontSize: "9.5px", letterSpacing: "0.1px", whiteSpace: "nowrap", flexShrink: 0 },
  addLog: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflowY: "auto", overflowX: "hidden" },
  addLogInner: { display: "flex", flexDirection: "column", marginTop: "auto" },
  addLogLine: { fontSize: "10.5px", lineHeight: "1.62", whiteSpace: "pre", overflow: "hidden", textOverflow: "ellipsis", flexShrink: 0 },

  weatherRow: { display: "flex", alignItems: "baseline", gap: "10px", cursor: "pointer", flexShrink: 0, marginBottom: "24px", lineHeight: "17px" },
  weatherCity: { fontSize: "10.5px", letterSpacing: "1.8px", color: "#9aa1ab", fontWeight: 600 },
  weatherTemp: { fontSize: "19px", fontWeight: 300, color: "#ffffff", letterSpacing: "-0.5px", fontVariantNumeric: "tabular-nums" },
  weatherMeta: { fontSize: "10.5px", color: "#7b818b", fontVariantNumeric: "tabular-nums" },
  weatherDot: { fontSize: "10.5px", color: C.faint },

  section: { flexShrink: 0, marginBottom: "22px" },
  secLabel: { fontSize: "9.5px", color: "#5c8a4f", letterSpacing: "0.5px", marginBottom: "7px" },
  shiftRow: { display: "flex", alignItems: "baseline", gap: "10px", fontSize: "11.5px", lineHeight: "19px" },
  shiftDate: { width: "52px", flexShrink: 0, fontVariantNumeric: "tabular-nums" },
  offTxt: { color: "#4f555f", fontSize: "10.5px", letterSpacing: "0.3px" },
  dlRow: { display: "flex", alignItems: "baseline", gap: "10px", fontSize: "11.5px", lineHeight: "19px" },
  dlName: { color: C.str, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  dlSize: { color: "#666c76", flexShrink: 0, fontVariantNumeric: "tabular-nums", paddingLeft: "10px" },

  sysBlock: { flexShrink: 0, marginBottom: "16px", cursor: "pointer" },
  sysRow: { display: "flex", alignItems: "baseline", gap: "20px", fontSize: "11.5px", whiteSpace: "nowrap" },
  sysItem: { display: "flex", alignItems: "baseline", gap: "7px" },
  meter: { width: "46px", height: "5px", flexShrink: 0, alignSelf: "center", background: "#26282d", borderRadius: "1px", overflow: "hidden", display: "flex" },
  sysLabel: { fontSize: "9.5px", color: C.dim, letterSpacing: "0.6px" },

  logArea: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflowY: "auto", overflowX: "hidden", paddingTop: "4px" },
  logInner: { display: "flex", flexDirection: "column", marginTop: "auto" },
  logLine: { fontSize: "11.5px", lineHeight: "1.6", whiteSpace: "pre", overflow: "hidden", textOverflow: "ellipsis" },
  logMeta: { fontSize: "9.5px", lineHeight: "1.5", paddingLeft: "2px" },
  dimLine: { fontSize: "11px", lineHeight: "1.7" },

  aiToolsRow: { display: "flex", alignItems: "center", gap: "6px", flexShrink: 0, marginTop: "10px", marginBottom: "8px" },
  aiToolsLabel: { fontSize: "10px", color: C.cmt, letterSpacing: "0.3px", marginRight: "2px" },
  clearBtn: { fontSize: "10px", color: C.faint, cursor: "pointer" },
  chip: { display: "inline-flex", alignItems: "center", gap: "5px", fontSize: "11.5px", lineHeight: 1.25, padding: "3px 8px", borderRadius: "4px", border: "1px solid #2a2c32", background: "transparent", color: "#6e7681", cursor: "pointer", letterSpacing: "0.2px", flexShrink: 0, userSelect: "none" },
  chipOn: { color: "#e6edf3", borderColor: "#525866", background: "rgba(255,255,255,0.04)" },
  chipOff: { color: "#4b5058", borderStyle: "dashed" },
  chipDot: { width: "4px", height: "4px", borderRadius: "50%", background: "#e6edf3", flexShrink: 0 },
  promptLine: { display: "flex", alignItems: "center", gap: "6px", fontSize: "12.5px", flexShrink: 0, minHeight: "22px", overflow: "hidden" },
  inputWrap: { position: "relative", display: "inline-flex", alignItems: "center", flex: "1 1 auto", minWidth: "0", height: "18px", overflow: "hidden" },
  inputGhost: { fontSize: "12.5px", lineHeight: "18px", whiteSpace: "pre", color: "transparent" },
  inputAbs: { position: "absolute", left: 0, top: 0, width: "100%", height: "100%", background: "transparent", border: "none", outline: "none", color: "#ffffff", fontFamily: "inherit", fontSize: "12.5px", lineHeight: "18px", caretColor: "transparent", padding: 0, margin: 0, boxSizing: "border-box", userSelect: "text", WebkitUserSelect: "text" },
  caret: { width: "7px", height: "14px", flexShrink: 0, borderRadius: "1px", background: C.ok, animation: "r770blink 1s step-end infinite" },
  fallback: { flexShrink: 0, marginLeft: "2px", fontSize: "10px", color: "#5f6672", cursor: "pointer" },

  statusBar: { height: "20px", flexShrink: 0, display: "flex", alignItems: "center", gap: "10px", padding: "0 20px", borderTop: "1px solid #2b2d31", background: "#191a1c", fontSize: "9.5px", letterSpacing: "0.7px", color: "#6b7280", boxSizing: "border-box" },
  mode: { color: "#c8d0da", fontWeight: 700, letterSpacing: "0.7px" },
  statusItem: { color: "#6b7280" },
  statusSep: { color: "#3b4048" },
};
