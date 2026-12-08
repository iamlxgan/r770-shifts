import { React, run } from "uebersicht";

/* ══════ V7-ai · 추가된 두 곳 ══════
   ① 왼쪽 창 미리알림 아래: 한 줄 등록 입력창 ($ add)
   ② 오른쪽 창 아래 여백: AI 창 (ask.c)
   V7의 레이아웃·색·폰트·여백·두 창 구조는 그대로 둡니다.
   ═════════════════════════════════ */

// ── AI 설정 — 키를 넣은 모델만 쓸 수 있습니다. 커밋할 때는 반드시 빈 문자열로 되돌리세요.
//   openai  sk-…      gpt-4o-mini
//   gemini  AIza…     gemini-2.5-flash
//   claude  sk-ant-…  claude-3-5-haiku-latest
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

const AI_ORDER = ["openai", "gemini", "claude"];

const AI_META = {
  openai: { label: "GPT", name: "OpenAI", url: "https://api.openai.com/v1/chat/completions" },
  gemini: { label: "Gemini", name: "Google Gemini", url: "https://generativelanguage.googleapis.com/v1beta/models" },
  claude: { label: "Claude", name: "Anthropic", url: "https://api.anthropic.com/v1/messages" },
};

export const command = `
SLOW_CACHE="/tmp/r770-dash-slow.json"
SLOW_TMP="/tmp/r770-dash-slow.tmp"
SLOW_LOCK="/tmp/r770-dash-slow.lock"
NOW_SEC=$(date +%s)
NEED_SLOW=1
HAS_CACHE=0
if [ -s "$SLOW_CACHE" ]; then
  HAS_CACHE=1
  MOD_SEC=$(stat -f %m "$SLOW_CACHE" 2>/dev/null || echo 0)
  DIFF=$((NOW_SEC - MOD_SEC))
  if [ "$DIFF" -lt 180 ]; then
    NEED_SLOW=0
  fi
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
      SDIR="/tmp/r770-s"
      mkdir -p "$SDIR"
      curl -sf -m 4 "https://textdb.dev/api/data/4d0e3219-99c9-44c5-b3db-1ef72b88de12" > "$SDIR/shifts.json" 2>/dev/null &
      curl -sf -m 4 "https://textdb.dev/api/data/86c4483f-52fc-4b2e-9254-b4c665ac32d0" > "$SDIR/prefs.json" 2>/dev/null &
      curl -sf -m 4 "https://textdb.dev/api/data/3fb19d8e-6756-4655-9827-39c0c27c7da9" > "$SDIR/fam.json" 2>/dev/null &
      curl -sf -m 4 "https://ipinfo.io/json" > "$SDIR/ip.json" 2>/dev/null &
      curl -sf -m 4 -A "Mozilla/5.0" "https://feeds.macrumors.com/MacRumors-All" > "$SDIR/mr.xml" 2>/dev/null &
      curl -sf -m 4 -A "Mozilla/5.0" "https://www.yna.co.kr/rss/news.xml" > "$SDIR/yna.xml" 2>/dev/null &
      curl -sfL -m 4 -A "Mozilla/5.0" "https://feeds.feedburner.com/geeknews-feed" > "$SDIR/comm.xml" 2>/dev/null &
      curl -sf -m 4 "https://hacker-news.firebaseio.com/v0/topstories.json" > "$SDIR/hn.json" 2>/dev/null &
      wait

      LOC=$(osascript -l JavaScript -e 'try{var j=JSON.parse($.NSString.alloc.initWithDataEncoding($.NSData.dataWithContentsOfFile("/tmp/r770-s/ip.json"),$.NSUTF8StringEncoding).js);j.loc||""}catch(e){""}' 2>/dev/null)
      LAT=$(echo "$LOC" | cut -d, -f1)
      LON=$(echo "$LOC" | cut -d, -f2)
      [ -z "$LAT" ] && LAT="37.5393"
      [ -z "$LON" ] && LON="127.2148"
      curl -sf -m 4 "https://wttr.in/$LAT,$LON?format=j1" > "$SDIR/wttr.json" 2>/dev/null &
      curl -sf -m 4 "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=$LAT&longitude=$LON&current=pm2_5" > "$SDIR/aq.json" 2>/dev/null &
      HN_IDS=$(osascript -l JavaScript -e 'try{JSON.parse($.NSString.alloc.initWithDataEncoding($.NSData.dataWithContentsOfFile("/tmp/r770-s/hn.json"),$.NSUTF8StringEncoding).js).slice(0,4).join(" ")}catch(e){""}' 2>/dev/null)
      rm -f "$SDIR"/hn_*.json
      for hid in $HN_IDS; do
        curl -sf -m 3 "https://hacker-news.firebaseio.com/v0/item/$hid.json" > "$SDIR/hn_$hid.json" 2>/dev/null &
      done
      wait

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
      function decodeHtml(s) {
        return String(s || "")
          .replace(/&#039;|&#39;|&apos;/g, String.fromCharCode(39))
          .replace(/&quot;/g, String.fromCharCode(34))
          .replace(/&#36;/g, "$")
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">");
      }
      var shifts = readJson("/tmp/r770-s/shifts.json", {});
      var prefs = readJson("/tmp/r770-s/prefs.json", {});
      var fam = readJson("/tmp/r770-s/fam.json", {});
      var ipInfo = readJson("/tmp/r770-s/ip.json", {});
      var curCity = (ipInfo && ipInfo.city) ? String(ipInfo.city).toUpperCase() : "HANAM";
      var wttr = readJson("/tmp/r770-s/wttr.json", null);
      var aq = readJson("/tmp/r770-s/aq.json", null);
      var feed = [];
      try {
        var rss = readLocal("/tmp/r770-s/mr.xml");
        rss.split("<item>").slice(1, 6).forEach(function(it) {
          var t = (it.match(/<title><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/title>/) || it.match(/<title>([\\s\\S]*?)<\\/title>/) || [])[1] || "";
          var l = (it.match(/<link>([\\s\\S]*?)<\\/link>/) || [])[1] || "";
          t = decodeHtml(t.replace(/<[^>]+>/g, "").replace(/\\s+/g, " ").trim());
          if (t) feed.push({ tag: "APPLE", title: t, url: l.trim() });
        });
      } catch (e) {}
      try {
        var ids = readJson("/tmp/r770-s/hn.json", []).slice(0, 5);
        ids.forEach(function(id) {
          var obj = readJson("/tmp/r770-s/hn_" + id + ".json", null);
          if (obj && obj.title) feed.push({ tag: "HN " + (obj.score ? "▲" + obj.score : ""), title: decodeHtml(obj.title), url: obj.url || ("https://news.ycombinator.com/item?id=" + id) });
        });
      } catch (e) {}
      try {
        var yna = readLocal("/tmp/r770-s/yna.xml");
        yna.split("<item>").slice(1, 6).forEach(function(it) {
          var t = (it.match(/<title><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/title>/) || it.match(/<title>([\\s\\S]*?)<\\/title>/) || [])[1] || "";
          var l = (it.match(/<link>([\\s\\S]*?)<\\/link>/) || [])[1] || "";
          t = decodeHtml(t.replace(/<[^>]+>/g, "").replace(/\\s+/g, " ").trim());
          if (t) feed.push({ tag: "KR", title: t, url: l.trim() });
        });
      } catch (e) {}
      try {
        var cm = readLocal("/tmp/r770-s/comm.xml");
        cm.split("<entry>").slice(1, 6).forEach(function(it) {
          var t = (it.match(/<title><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/title>/) || it.match(/<title[^>]*>([\\s\\S]*?)<\\/title>/) || [])[1] || "";
          var l = (it.match(/<link[^>]*href=([^\\s>]+)/) || [])[1] || "";
          if (l.length > 2) l = l.slice(1, -1);
          t = decodeHtml(t.replace(/<[^>]+>/g, "").replace(/\\s+/g, " ").trim());
          if (t) feed.push({ tag: "COMM", title: t, url: l.trim() });
        });
      } catch (e) {}
      JSON.stringify({ shifts: shifts, prefs: prefs, fam: fam, wttr: wttr, aq: aq, city: curCity, feed: feed });
      ' > "$SLOW_TMP" 2>/dev/null && [ -s "$SLOW_TMP" ] && mv "$SLOW_TMP" "$SLOW_CACHE"
      rm -f "$SLOW_LOCK"
    }
    fetch_slow >/dev/null 2>&1 &
  fi
fi

SLOW_JSON=$(cat "$SLOW_CACHE" 2>/dev/null || echo "{}")
LOCAL_F="$HOME/Library/Application Support/Übersicht/family.json"
F_LOCAL=$([ -f "$LOCAL_F" ] && cat "$LOCAL_F" || echo "{}")
OFF=$(cat /tmp/r770-cal-offset 2>/dev/null || echo "0")
REM_TAB=$(cat /tmp/r770-rem-tab 2>/dev/null || echo "todo")

REM_JSON=$(osascript -l JavaScript -e '
var app = Application("Reminders");
var todoOut = [];
var personalOut = [];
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
JSON.stringify({ todo: todoOut.slice(0, 6), personal: personalOut.slice(0, 6) });
' 2>/dev/null || echo '{"todo":[],"personal":[]}')

CORES=$(sysctl -n hw.ncpu 2>/dev/null || echo 8)
CPU=$(ps -A -o %cpu= 2>/dev/null | awk -v c="$CORES" '{s+=$1} END {printf "%.0f", s/c}')
GPU=$(ioreg -r -d 1 -w 0 -c "IOAccelerator" 2>/dev/null | tr ',' '\n' | grep '"Device Utilization %"' | head -n1 | awk -F= '{print $2}' | tr -d ' ')
[ -z "$GPU" ] && GPU="0"
TOTAL_MEM=$(sysctl -n hw.memsize 2>/dev/null)
PSZ=$(pagesize 2>/dev/null || echo 16384)
MEM_INFO=$(vm_stat 2>/dev/null | awk -v total="$TOTAL_MEM" -v ps="$PSZ" '/Pages active:/{gsub(/[^0-9]/,"",$NF);a=$NF} /Pages wired down:/{gsub(/[^0-9]/,"",$NF);w=$NF} /Pages occupied by compressor:/{gsub(/[^0-9]/,"",$NF);c=$NF} END{used=(a+w+c)*ps/1073741824; tot=total/1073741824; pct=(tot>0)?(used/tot*100):0; printf "%.1f/%.0fG|%.0f", used, tot, pct}')
DISK_INFO=$(df -H /System/Volumes/Data 2>/dev/null | awk 'NR==2 {gsub(/%/,"",$5); printf "%s/%s|%s", $3, $2, $5}')
[ -z "$DISK_INFO" ] && DISK_INFO=$(df -H / 2>/dev/null | awk 'NR==2 {gsub(/%/,"",$5); printf "%s/%s|%s", $3, $2, $5}')
SWAP=$(sysctl -n vm.swapusage 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i=="used") print $(i+2)}')
BATT=$(pmset -g batt 2>/dev/null | grep -Eo '[0-9]+%' | head -n1 | tr -d '%')
CHRG=$(pmset -g batt 2>/dev/null | grep -q 'AC Power' && echo 1 || echo 0)
CYCLES=$(ioreg -r -c AppleSmartBattery 2>/dev/null | awk '/"CycleCount" =/{print $3; exit}')
UP=$(uptime 2>/dev/null | sed -E 's/.*up ([^,]+).*/\\1/' | xargs)
LOAD=$(sysctl -n vm.loadavg 2>/dev/null | awk '{print $2}')
IFACE=$(route -n get default 2>/dev/null | awk '/interface:/{print $2; exit}')
[ -z "$IFACE" ] && IFACE="en0"
LIP=$(ipconfig getifaddr "$IFACE" 2>/dev/null || echo "-")
PING=$(ping -c 1 -W 800 8.8.8.8 2>/dev/null | awk -F'time=' '/time=/{print $2}' | awk '{print $1}')
[ -z "$PING" ] && PING="--"

DL_JSON=$(ls -t "$HOME/Downloads" 2>/dev/null | head -n 5 | osascript -l JavaScript -e '
ObjC.import("Foundation");
var stdin = $.NSFileHandle.fileHandleWithStandardInput.readDataToEndOfFile;
var txt = $.NSString.alloc.initWithDataEncoding(stdin, $.NSUTF8StringEncoding).js || "";
var fm = $.NSFileManager.defaultManager;
var dlDir = $.NSHomeDirectory().js + "/Downloads/";
var out = [];
txt.split("\n").forEach(function(n) {
  n = n.trim();
  if (!n || n.charAt(0) === ".") return;
  try {
    var attr = fm.attributesOfItemAtPathError(dlDir + n, null);
    var sz = attr ? Number(attr.objectForKey("NSFileSize")) : 0;
    var szStr = sz >= 1048576 ? (sz/1048576).toFixed(1) + "M" : sz >= 1024 ? Math.round(sz/1024) + "K" : sz + "B";
    out.push({ name: n, size: szStr });
  } catch (e) { out.push({ name: n, size: "" }); }
});
JSON.stringify(out.slice(0, 5));
' 2>/dev/null || echo '[]')

NET_LINE=$(netstat -ibn 2>/dev/null | awk -v iface="$IFACE" '$1==iface && $7~/^[0-9]+$/ && $10~/^[0-9]+$/ {print $7, $10; exit}')
RX_B=$(echo "$NET_LINE" | awk '{print $1}')
TX_B=$(echo "$NET_LINE" | awk '{print $2}')
NET_SPD="↓0K ↑0K"
if [ -n "$RX_B" ] && [ -n "$TX_B" ]; then
  if [ -f /tmp/r770-net-prev ]; then
    PREV_NET=$(cat /tmp/r770-net-prev 2>/dev/null)
    P_TS=$(echo "$PREV_NET" | awk '{print $1}')
    P_RX=$(echo "$PREV_NET" | awk '{print $2}')
    P_TX=$(echo "$PREV_NET" | awk '{print $3}')
    DT=$((NOW_SEC - P_TS))
    if [ "$DT" -gt 0 ] && [ "$DT" -lt 30 ] && [ -n "$P_RX" ] && [ -n "$P_TX" ]; then
      DRX=$(( (RX_B - P_RX) / DT / 1024 ))
      DTX=$(( (TX_B - P_TX) / DT / 1024 ))
      [ "$DRX" -lt 0 ] && DRX=0
      [ "$DTX" -lt 0 ] && DTX=0
      NET_SPD=$(printf "↓%sK ↑%sK" "$DRX" "$DTX")
    fi
  fi
  echo "$NOW_SEC $RX_B $TX_B" > /tmp/r770-net-prev 2>/dev/null
fi
NOW_CLK=$(date "+%m/%d %a %H:%M KST")
TS=$(date "+%H:%M:%S")
HIST=$(tail -n 8 "$HOME/.zsh_history" 2>/dev/null | sed -E 's/^: [0-9]+:[0-9]+;//' | tail -n 4 | osascript -l JavaScript -e '
ObjC.import("Foundation");
var fh = $.NSFileHandle.fileHandleWithStandardInput;
var d = fh.readDataToEndOfFile;
var s = $.NSString.alloc.initWithDataEncoding(d, $.NSUTF8StringEncoding).js || "";
JSON.stringify(s.split("\\n").map(function(x){return x.trim();}).filter(Boolean));
' 2>/dev/null || echo "[]")
SOCKS=$(lsof -iTCP -sTCP:ESTABLISHED -n -P 2>/dev/null | awk 'NR>1 && $1!="identitys" && $1!="mDNSResponder" {print $1 " " $9}' | head -n 7 | osascript -l JavaScript -e '
ObjC.import("Foundation");
var fh = $.NSFileHandle.fileHandleWithStandardInput;
var d = fh.readDataToEndOfFile;
var s = $.NSString.alloc.initWithDataEncoding(d, $.NSUTF8StringEncoding).js || "";
JSON.stringify(s.split("\\n").map(function(x){return x.trim();}).filter(Boolean));
' 2>/dev/null || echo "[]")
BGPROCS=$(ps -Arco pid=,pcpu=,comm= -r 2>/dev/null | sed -n '5,9p' | osascript -l JavaScript -e '
ObjC.import("Foundation");
var fh = $.NSFileHandle.fileHandleWithStandardInput;
var d = fh.readDataToEndOfFile;
var s = $.NSString.alloc.initWithDataEncoding(d, $.NSUTF8StringEncoding).js || "";
JSON.stringify(s.split("\\n").map(function(x){return x.trim();}).filter(Boolean));
' 2>/dev/null || echo "[]")
HIST_C=$( (cat /tmp/r770-cpu-hist 2>/dev/null; echo "$CPU") | tail -n 14 | tr "\n" "," | sed "s/,$//" ); printf "%s\n" "$HIST_C" | tr "," "\n" > /tmp/r770-cpu-hist 2>/dev/null
TOPS=$(ps -Arco pid=,pcpu=,pmem=,comm= -r 2>/dev/null | head -n 4 | osascript -l JavaScript -e '
ObjC.import("Foundation");
var fh = $.NSFileHandle.fileHandleWithStandardInput;
var d = fh.readDataToEndOfFile;
var s = $.NSString.alloc.initWithDataEncoding(d, $.NSUTF8StringEncoding).js || "";
JSON.stringify(s.split("\\n").map(function(x){return x.trim();}).filter(Boolean));
' 2>/dev/null || echo "[]")

[ -z "$SLOW_JSON" ] && SLOW_JSON="{}"
[ -z "$F_LOCAL" ] && F_LOCAL="{}"
[ -z "$OFF" ] && OFF="0"
[ -z "$REM_TAB" ] && REM_TAB="todo"
[ -z "$REM_JSON" ] && REM_JSON='{"todo":[],"personal":[]}'
[ -z "$HIST" ] && HIST="[]"
[ -z "$SOCKS" ] && SOCKS="[]"
[ -z "$TOPS" ] && TOPS="[]"
[ -z "$BGPROCS" ] && BGPROCS="[]"

printf '{"slow":%s,"localFam":%s,"off":%s,"remTab":"%s","rem":%s,"sys":{"cpu":"%s","chist":"%s","cores":"%s","gpu":"%s","mem":"%s","disk":"%s","swap":"%s","batt":"%s","chrg":"%s","cycles":"%s","up":"%s","load":"%s","lip":"%s","ping":"%s","net":"%s","clk":"%s","ts":"%s"},"hist":%s,"socks":%s,"tops":%s,"bg":%s}' \
  "$SLOW_JSON" "$F_LOCAL" "$OFF" "$REM_TAB" "$REM_JSON" \
  "$CPU" "$HIST_C" "$CORES" "$GPU" "$MEM_INFO" "$DISK_INFO" "$SWAP" "$BATT" "$CHRG" "$CYCLES" "$UP" "$LOAD" "$LIP" "$PING" "$NET_SPD" "$NOW_CLK" "$TS" \
  "$HIST" "$SOCKS" "$TOPS" "$BGPROCS"
`;

export const refreshFrequency = 5000;

export const className = `
  position: fixed;
  top: 52px;
  left: 56px;
  right: 56px;
  bottom: 104px;
  font-family: "SF Mono", "JetBrains Mono", Menlo, Monaco, "Courier New", monospace;
  color: #d8dee9;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

const DAYS_EN = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOW_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DEFAULT_COLORS = {
  logan: "#79c0ff",
  lilly: "#ff7b72",
  hanna: "#4ade80",
  cindy: "#e3b341",
  boris: "#d2a8ff",
  mia: "#ffa657",
  scarlett: "#a5d6ff",
};

function findGroup(name, myGroups) {
  const low = String(name || "").toLowerCase();
  for (const g of Object.keys(myGroups || {})) {
    const arr = Array.isArray(myGroups[g]) ? myGroups[g] : [];
    if (arr.some((x) => String(x || "").toLowerCase() === low)) return g;
  }
  return low || "other";
}

function pad(n) { return String(n).padStart(2, "0"); }
function fmtKey(y, m, d) { return `${y}-${pad(m + 1)}-${pad(d)}`; }
function fmtD(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }

function dDayStr(todayKey, targetKey) {
  const t0 = new Date(todayKey + "T00:00:00").getTime();
  const t1 = new Date(targetKey + "T00:00:00").getTime();
  const diff = Math.round((t1 - t0) / 86400000);
  if (diff === 0) return "D-DAY";
  if (diff > 0) return `D-${diff}`;
  return "";
}

function SparkSvg({ arr, up }) {
  const stroke = up ? "#4ade80" : "#ff8a80";
  const fill = up ? "rgba(74, 222, 128, 0.16)" : "rgba(255, 138, 128, 0.16)";
  if (!Array.isArray(arr) || arr.length < 2) {
    return (
      <svg width="64" height="16" viewBox="0 0 64 16" style={{ flexShrink: 0, display: "block" }}>
        <line x1="2" y1="8" x2="62" y2="8" stroke="rgba(255,255,255,0.25)" strokeWidth="1" strokeDasharray="2 2" />
      </svg>
    );
  }
  const w = 64, h = 16, px = 2, py = 2.5;
  const min = Math.min(...arr);
  const max = Math.max(...arr);
  const span = max - min || 1;
  const pts = arr.map((v, idx) => {
    const x = px + (idx / (arr.length - 1)) * (w - px * 2);
    const y = py + (1 - (v - min) / span) * (h - py * 2);
    return [Number(x.toFixed(1)), Number(y.toFixed(1))];
  });
  const linePts = pts.map(([x, y]) => `${x},${y}`).join(" ");
  const areaPts = `${pts[0][0]},${h} ${linePts} ${pts[pts.length - 1][0]},${h}`;
  const [lx, ly] = pts[pts.length - 1];
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ flexShrink: 0, display: "block" }}>
      <polygon points={areaPts} fill={fill} />
      <polyline points={linePts} fill="none" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={lx} cy={ly} r="2" fill={stroke} />
    </svg>
  );
}

function asciiBar(pct, len = 10) {
  const c = Math.min(100, Math.max(0, Math.round(Number(pct) || 0)));
  const on = Math.round((c / 100) * len);
  return `${"█".repeat(on)}${"░".repeat(Math.max(0, len - on))}`;
}

function reloadDash() {
  run('echo 0 > /tmp/r770-cal-offset && rm -f /tmp/r770-dash-slow.json && touch "$HOME/Library/Application Support/Übersicht/widgets/r770-dashboard.jsx"');
}

function completeReminder(id) {
  const safeId = String(id).replace(/'/g, "'\\''");
  run(`osascript -l JavaScript -e 'Application("Reminders").reminders.byId("${safeId}").completed = true;' 2>/dev/null; touch "$HOME/Library/Application Support/Übersicht/widgets/r770-dashboard.jsx"`);
}

function addReminder(listName) {
  const ln = listName || "To Do";
  run(`osascript -e 'tell application "System Events"' -e 'activate' -e 'set t to text returned of (display dialog "새 미리알림 (${ln})" default answer "" with title "Reminders" buttons {"취소", "추가"} default button "추가")' -e 'end tell' -e 'if t is not "" then' -e 'tell application "Reminders"' -e 'try' -e 'tell list "${ln}" to make new reminder with properties {name:t}' -e 'on error' -e 'try' -e 'tell default list to make new reminder with properties {name:t}' -e 'on error' -e 'tell list 1 to make new reminder with properties {name:t}' -e 'end try' -e 'end try' -e 'end tell' -e 'end if' 2>/dev/null && sleep 0.3 && touch "$HOME/Library/Application Support/Übersicht/widgets/r770-dashboard.jsx"`);
}

function openCalDate(y, m, d) {
  const ds = `${y}-${pad(m + 1)}-${pad(d)}`;
  const sec = Math.floor((new Date(y, m, d, 9, 0, 0).getTime() - new Date(2001, 0, 1, 0, 0, 0).getTime()) / 1000);
  run(`osascript -e 'tell application "System Events"' -e 'activate' -e 'set res to display dialog "${ds} 일정 추가" default answer "" with title "Calendar" buttons {"취소", "캘린더 열기", "추가"} default button "추가"' -e 'end tell' -e 'set btn to button returned of res' -e 'set t to text returned of res' -e 'if btn is "캘린더 열기" then' -e 'do shell script "open calshow:${sec}"' -e 'else if btn is "추가" and t is not "" then' -e 'set d0 to current date' -e 'set year of d0 to ${y}' -e 'set month of d0 to ${m + 1}' -e 'set day of d0 to ${d}' -e 'set time of d0 to 32400' -e 'set d1 to d0 + 3600' -e 'tell application "Calendar"' -e 'try' -e 'tell calendar "가족 일정" to make new event with properties {summary:t, start date:d0, end date:d1, allday event:true}' -e 'on error' -e 'tell calendar 1 to make new event with properties {summary:t, start date:d0, end date:d1, allday event:true}' -e 'end try' -e 'end tell' -e 'end if' 2>/dev/null`);
}

/* ════════════════════════════════════════════════════════════════
   추가 1 · 자연어 등록 — 한국어 한 줄을 calendar / reminder 로 쪼갠다
   ════════════════════════════════════════════════════════════════ */
const DOW_KO = { "일": 0, "월": 1, "화": 2, "수": 3, "목": 4, "금": 5, "토": 6 };
const REM_STRONG = ["사기", "사야", "사올", "챙기기", "챙겨", "마감", "까지", "할일", "할 일", "투두", "하기", "제출", "보내기", "청소", "빨래", "수령", "준비물"];
const CAL_STRONG = ["약속", "모임", "미팅", "회의", "식사", "데이트", "방문", "치과", "병원", "생일", "기념일", "여행", "출발", "도착", "예약", "외식", "저녁", "점심"];
const FAM_WORDS = ["가족", "해인", "릴리", "아내", "와이프", "우리", "부모님", "장모님", "장인", "처남", "집", "엄마", "아빠", "어머니", "아버지", "신우"];
const PRIV_WORDS = ["개인", "내꺼", "내 거", "혼자", "나만", "프라이빗"];
const WORK_WORDS = ["팀 미팅", "팀미팅", "업무", "회의", "출근", "근무", "스왑", "매장", "교육", "오픈"];

function escSingle(s) { return String(s).replace(/'/g, "'\\''"); }
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

// run()은 버전에 따라 문자열을 주거나 { output } 을 준다. 둘 다 같은 문자열로 받는다.
function runOut(res) {
  if (typeof res === "string") return res;
  return String((res && res.output) || "");
}

function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }

function focusEl(id) {
  setTimeout(() => {
    try { const el = document.getElementById(id); if (el) el.focus(); } catch (e) {}
  }, 50);
}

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
function aiReadyList() { return AI_ORDER.filter((p) => aiKeyOf(p).length > 0); }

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

async function callAi(provider, prompt, maxTokens, jsonMode) {
  if (!provider) throw new Error("key not set — AI_CONFIG.keys");
  const res = await run(buildAiCurl(provider, prompt, maxTokens, jsonMode));
  const raw = runOut(res) || "{}";
  let j = null;
  try { j = JSON.parse(raw); } catch (e) { throw new Error(raw.slice(0, 160) || "no response"); }
  if (j.error) throw new Error((j.error && j.error.message) || "API error");
  const text = aiTextOf(provider, j);
  if (!text) throw new Error("empty response");
  return text;
}

function parseNatural(raw, now) {
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const src = String(raw || "").replace(/\s+/g, " ").trim();
  let s = " " + src + " ";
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
      const y = base.getFullYear(), mm = Number(m[1]), dd = Number(m[2]);
      let dt = new Date(y, mm - 1, dd);
      if (dt.getTime() < addDays(base, -30).getTime()) dt = new Date(y + 1, mm - 1, dd);
      takeDay(dt); s = s.replace(m[0], " ");
    }
  }
  // 12/8 · 12.8
  if (!day) {
    m = s.match(/(\d{1,2})\s*[/.]\s*(\d{1,2})(?!\d)/);
    if (m) {
      const y = base.getFullYear(), mm = Number(m[1]), dd = Number(m[2]);
      if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
        let dt = new Date(y, mm - 1, dd);
        if (dt.getTime() < addDays(base, -30).getTime()) dt = new Date(y + 1, mm - 1, dd);
        takeDay(dt); s = s.replace(m[0], " ");
      }
    }
  }
  // 상대 날짜
  if (!day) {
    const rel = [["글피", 3], ["모레", 2], ["내일", 1], ["오늘", 0], ["낼", 1]];
    for (let i = 0; i < rel.length; i++) {
      if (s.indexOf(rel[i][0]) >= 0) { takeDay(addDays(base, rel[i][1])); s = s.replace(rel[i][0], " "); break; }
    }
  }
  // 이번주/다음주 + 요일
  if (!day) {
    let dowCh = null, scope = "";
    m = s.match(/(다다음\s*주|다음\s*주|이번\s*주|담주|다다음|다음|이번)\s*(월|화|수|목|금|토|일)\s*요일(?:까지|부터)?/);
    if (m) { scope = m[1].replace(/\s/g, ""); dowCh = m[2]; }
    else { const m2 = s.match(/(월|화|수|목|금|토|일)\s*요일(?:까지|부터)?/); if (m2) dowCh = m2[1]; }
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
      const h = Number(m[1]), mi = Number(m[2]);
      if (h < 24 && mi < 60) { time = `${pad(h)}:${pad(mi)}`; hasTime = true; s = s.replace(m[0], " "); }
    }
  }
  // 오후 7시 · 저녁 7시 반 · 19시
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
    .replace(/\s+(에|에서는|에는|까지|부터|쯤|정도|으로|로)$/, " ")
    .replace(/^[\s,.:;"'“”‘’]+|[\s,.:;"'“”‘’]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  const lowAll = `${title} ${src}`;
  const isRem = REM_STRONG.some((w) => lowAll.indexOf(w) >= 0);
  const fam = FAM_WORDS.some((w) => lowAll.indexOf(w) >= 0);
  const priv = PRIV_WORDS.some((w) => lowAll.indexOf(w) >= 0);
  const work = WORK_WORDS.some((w) => lowAll.indexOf(w) >= 0);
  const scope = fam ? "family" : (priv || work ? "personal" : "family");
  const kind = isRem ? "reminder" : "calendar";
  const empty = !title;
  if (!title) title = kind === "calendar" ? "새 일정" : "새 할 일";

  return { kind, scope, title, date: day ? fmtD(day) : "", time: hasTime ? time : "", hasTime, empty, raw: src, target: targetOf(kind, scope) };
}

const CAL_TARGETS = ["가족 일정", "개인"];
const REM_TARGETS = ["To Do", "To Do Personal"];

function targetOf(kind, scope) {
  if (kind === "calendar") return scope === "personal" ? "개인" : "가족 일정";
  return scope === "personal" ? "To Do Personal" : "To Do";
}

function cleanTarget(kind, want, scope) {
  const t = String(want || "").trim();
  const list = kind === "calendar" ? CAL_TARGETS : REM_TARGETS;
  if (list.indexOf(t) >= 0) return t;
  if (t === "Personal") return "To Do Personal";
  return targetOf(kind, scope);
}

// AI가 돌려준 값으로 규칙 결과를 덮어쓴다. AI가 빼먹은 칸은 규칙 값을 살린다.
function mergeAiParse(rule, ai) {
  if (!ai || !ai.kind) return rule;
  const kind = ai.kind === "reminder" ? "reminder" : ai.kind === "calendar" ? "calendar" : rule.kind;
  const scope = ai.scope === "personal" ? "personal" : ai.scope === "family" ? "family" : rule.scope;
  const okDate = /^\d{4}-\d{2}-\d{2}$/.test(String(ai.date || ""));
  const okTime = /^\d{1,2}:\d{2}$/.test(String(ai.time || ""));
  const date = okDate ? ai.date : rule.date;
  const time = okTime ? ai.time : rule.time;
  const out = Object.assign({}, rule, {
    kind, scope,
    title: String(ai.title || "").trim() || rule.title,
    date, time,
    hasDate: !!date,
    hasTime: !!time,
    ai: true,
    empty: false,
  });
  out.target = cleanTarget(out.kind, ai.target, out.scope);
  if (out.kind === "reminder") {
    if (out.target.indexOf("Personal") >= 0) out.scope = "personal";
    else if (out.target === "To Do") out.scope = "family";
  } else if (out.target === "개인") out.scope = "personal";
  else out.scope = "family";
  return out;
}

async function parseWithAi(raw, provider, todayKey, now) {
  const prompt = [
    "한국어 한 문장을 macOS 캘린더 이벤트/미리알림으로 등록할 값으로 바꾸는 도구다.",
    "설명·인사말 없이 JSON 객체 하나만 출력한다.",
    `오늘: ${todayKey} (${DOW_EN[now.getDay()]}) 지금: ${pad(now.getHours())}:${pad(now.getMinutes())}`,
    `문장: ${raw}`,
    '스키마: {"kind":"calendar"|"reminder","scope":"family"|"personal","title":"...","date":"YYYY-MM-DD"|"","time":"HH:MM"|""}',
    "규칙:",
    "1. title은 날짜·시각·조사(에/에서/까지 따위)를 떼어낸 짧은 명사구. 사용자가 쓴 말을 최대한 살린다.",
    "2. date는 오늘을 기준으로 풀어 절대 날짜로. 내일·모레·글피·이번주 금요일·다음주 월요일·12월 8일·12/8 을 모두 계산한다. 날짜가 없으면 빈 문자열.",
    "3. time은 24시간제 HH:MM. 저녁 7시는 19:00, 아침 9시 반은 09:30. 시각이 없으면 빈 문자열.",
    "4. kind: 사기·챙기기·마감·까지·할일·제출·준비물 같은 행동/할일은 reminder, 약속·모임·식사·예약·회의·병원·방문·출발은 calendar.",
    "5. scope: 가족·해인·릴리·아내·우리·부모님·장모님·장인·처남·집·신우가 나오면 family, 개인·혼자·내꺼·나만·업무·회의·팀·출근·매장·교육·스왑이면 personal. 그 밖에는 family.",
    "6. 확실하지 않은 값을 지어내지 말고 빈 문자열로 둔다.",
    '출력 예: {"kind":"calendar","scope":"family","title":"해인이랑 저녁","date":"2026-12-08","time":"19:00"}',
  ].join("\n");
  const text = await callAi(provider, prompt, 400, true);
  const cleaned = String(text).replace(/```json/gi, "").replace(/```/g, "").trim();
  const obj = JSON.parse(cleaned);
  if (!obj || typeof obj !== "object") throw new Error("no json");
  if (obj.kind !== "calendar" && obj.kind !== "reminder") throw new Error("no kind");
  return obj;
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
  const cmd = `cat > /tmp/r770-v7-ai-add.applescript <<'R770SCPT'\n${script}\nR770SCPT\nosascript /tmp/r770-v7-ai-add.applescript '${escSingle(p.title)}' '${escSingle(p.date || "")}' '${escSingle(p.time || "")}' '${p.kind === "calendar" ? "cal" : "rem"}' '${escSingle(p.target || "")}' 2>&1`;
  return Promise.resolve()
    .then(() => run(cmd))
    .then((res) => {
      const out = runOut(res).trim();
      const lines = out.split("\n").filter((x) => String(x).trim());
      const last = lines.length ? lines[lines.length - 1].trim() : "";
      const ok = /^(calendar|reminder):/.test(last);
      return { ok, target: ok ? last.split(":").slice(1).join(":") : "", err: ok ? "" : (out.slice(0, 140) || "osascript error") };
    })
    .catch((e) => ({ ok: false, target: "", err: String((e && e.message) || e) }));
}

function reloadWidget() {
  run('osascript -e \'tell application id "tracesOf.Uebersicht" to refresh\' 2>/dev/null || osascript -e \'tell application "Übersicht" to refresh\' 2>/dev/null');
}

let lastGoodRoot = null;

function DashboardView({ output }) {
  const [monthOffset, setMonthOffset] = React.useState(0);
  const [remTab, setRemTab] = React.useState("todo");
  const [feedFilter, setFeedFilter] = React.useState("TOP5");
  const [dimMode, setDimMode] = React.useState(false);
  // 추가 1 · 왼쪽 등록 입력창
  const [nlInput, setNlInput] = React.useState("");
  const [nlLog, setNlLog] = React.useState([]);
  const [nlBusy, setNlBusy] = React.useState(false);
  // 추가 2 · 오른쪽 AI 창
  const [aiInput, setAiInput] = React.useState("");
  const [aiLines, setAiLines] = React.useState([]);
  const [aiBusy, setAiBusy] = React.useState(false);
  const [aiPick, setAiPick] = React.useState([]);
  const [aiFocused, setAiFocused] = React.useState(false);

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
  const membersArr = Array.isArray(shiftsRoot.members) ? shiftsRoot.members : [];
  const prefs = slow.prefs || {};
  const remoteEvs = (slow.fam && Array.isArray(slow.fam.events)) ? slow.fam.events : [];
  const localEvs = (root.localFam && Array.isArray(root.localFam.events)) ? root.localFam.events : [];
  const rem = root.rem || { todo: [], personal: [] };
  const todoCnt = Array.isArray(rem.todo) ? rem.todo.length : 0;
  const personalCnt = Array.isArray(rem.personal) ? rem.personal.length : 0;
  const remList = Array.isArray(rem[remTab]) ? rem[remTab] : [];
  const dlList = Array.isArray(root.dl) ? root.dl : [];
  const sys = root.sys || {};
  const wttr = slow.wttr || {};
  const aq = slow.aq || {};
  const feed = Array.isArray(slow.feed) ? slow.feed : [];

  const myGroups = prefs.myGroups || {};
  const myColors = prefs.myColors || {};

  const now = new Date();
  const todayKey = fmtD(now);
  const view = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const year = view.getFullYear();
  const month = view.getMonth();
  const monthPrefix = `${year}-${pad(month + 1)}-`;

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

  const memberMeta = {};
  membersArr.forEach((m) => { if (m && m.id) memberMeta[m.id] = m; });

  function dayShifts(dk) {
    const out = [];
    Object.keys(shiftsObj).forEach((mid) => {
      const mMap = shiftsObj[mid] || {};
      const s = mMap[dk];
      if (!s || s.type !== "work" || !s.start) return;
      const meta = memberMeta[mid] || {};
      const name = meta.name || (mid.charAt(0).toUpperCase() + mid.slice(1));
      const g = findGroup(name, myGroups);
      out.push({ name, time: s.start, g, color: myColors[g] || meta.color || DEFAULT_COLORS[g] || "#cbd5e1" });
    });
    out.sort((a, b) => a.time.localeCompare(b.time) || a.name.localeCompare(b.name));
    return out;
  }

  function coupleForDay(dk) {
    const lEntry = (shiftsObj.logan && shiftsObj.logan[dk]) || null;
    const rEntry = (shiftsObj.lilly && shiftsObj.lilly[dk]) || null;
    const lTime = lEntry && lEntry.type === "work" && lEntry.start ? lEntry.start.replace(":", "") : "";
    const rTime = rEntry && rEntry.type === "work" && rEntry.start ? rEntry.start.replace(":", "") : "";
    const list = [];
    if (lTime && rTime) {
      if (lTime <= rTime) {
        list.push({ label: lTime, color: "#79c0ff" });
        list.push({ label: rTime, color: "#ff7b72" });
      } else {
        list.push({ label: rTime, color: "#ff7b72" });
        list.push({ label: lTime, color: "#79c0ff" });
      }
    } else if (lTime) {
      list.push({ label: lTime, color: "#79c0ff" });
    } else if (rTime) {
      list.push({ label: rTime, color: "#ff7b72" });
    }
    return list;
  }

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
  const dotByDay = {};
  allEvents.forEach((ev) => {
    const s = ev.start;
    const e = ev.end || ev.start;
    const tp = ev.type || "family";
    if (tp !== "family") {
      if (s.startsWith(monthPrefix)) {
        if (!dotByDay[s]) dotByDay[s] = {};
        dotByDay[s][tp] = true;
      }
      return;
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const k = fmtKey(year, month, d);
      if (k >= s && k <= e) familyByDay[k] = ev.title;
    }
  });

  const upcomingEvents = allEvents
    .filter((ev) => (ev.end || ev.start) >= todayKey)
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 4);

  const shiftDays = [];
  for (let i = 0; i < 5; i++) {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const dk = fmtD(dt);
    shiftDays.push({ dow: DAYS_EN[(dt.getDay() + 6) % 7], dateNum: dt.getDate(), list: dayShifts(dk) });
  }

  const curW = (wttr.current_condition && wttr.current_condition[0]) || {};
  const dayW = (wttr.weather && wttr.weather[0]) || {};
  const pm25 = (aq.current && aq.current.pm2_5 !== undefined) ? Math.round(aq.current.pm2_5) : null;
  const pmLabel = pm25 === null ? "" : pm25 <= 15 ? "[GOOD]" : pm25 <= 35 ? "[OK]" : "[BAD]";

  const [memTxt, memPct] = (sys.mem || "0/0G|0").split("|");
  const [diskTxt, diskPct] = (sys.disk || "0/0G|0").split("|");
  const cpuPct = Number(sys.cpu || 0);
  const gpuPct = Number(sys.gpu || 0);
  const procs = Array.isArray(sys.procs) ? sys.procs : [];
  const filteredFeed = feedFilter === "TOP5"
    ? feed.slice(0, 5)
    : feed.filter((f) => String(f.tag || "").startsWith(feedFilter)).slice(0, 5);
  const cpuHistArr = String(sys.chist || "").split(",").filter(Boolean).map(Number);
  const todayCouple = coupleForDay(todayKey);
  const todayShiftTxt = todayCouple.length
    ? todayCouple.map((p) => `${p.color === "#79c0ff" ? "L" : "R"}:${p.label}`).join(" · ")
    : "OFF";
  const edBg = dimMode ? "rgba(30, 30, 32, 0.84)" : "rgba(30, 30, 32, 0.96)";
  const termBg = dimMode ? "rgba(18, 19, 22, 0.88)" : "rgba(18, 19, 22, 0.98)";

  /* ══════ 추가 1 · 왼쪽 등록 입력창 ══════ */
  const aiReady = aiReadyList();
  const aiKeySet = aiReady.length > 0;
  const aiDefault = aiReady.length ? (aiReady.indexOf("gemini") >= 0 ? "gemini" : aiReady[0]) : "";
  const aiTargets = aiPick.length ? aiPick.filter((p) => aiReady.indexOf(p) >= 0) : (aiDefault ? [aiDefault] : []);
  const aiAllOn = aiReady.length > 0 && aiTargets.length === aiReady.length;

  function pushNl(spans) { setNlLog((l) => [...l.slice(-3), spans]); }
  function pushAsk(spans) { setAiLines((l) => [...l.slice(-59), spans]); }
  function setLastNl(spans) { setNlLog((l) => (l.length ? l.slice(0, -1).concat([spans]) : [spans])); }

  // 등록 파싱은 gemini → openai → claude 순으로 키가 있는 모델.
  function nlProvider() {
    for (let i = 0; i < ["gemini", "openai", "claude"].length; i++) {
      const p = ["gemini", "openai", "claude"][i];
      if (aiReady.indexOf(p) >= 0) return p;
    }
    return "";
  }

  async function runNl(raw) {
    const txt = String(raw || "").trim();
    if (!txt || nlBusy) return;
    setNlBusy(true);
    setNlInput("");
    let p = parseNatural(txt, new Date());
    pushNl([{ t: "[1/4]", c: "#5a5a5a" }, { t: " parse", c: "#8e8e93" }]);

    // 키가 있으면 AI가 먼저 판정하고, 없거나 실패하면 규칙 파서 결과를 그대로 쓴다.
    const provider = nlProvider();
    let used = "";
    if (provider) {
      try {
        const ai = await parseWithAi(txt, provider, todayKey, now);
        p = mergeAiParse(p, ai);
        used = aiModelOf(provider);
      } catch (e) { used = ""; }
    }
    if (p.empty) {
      setLastNl([{ t: "[1/4]", c: "#5a5a5a" }, { t: " parse · ", c: "#8e8e93" }, { t: "nothing to add", c: "#5a5a5a" }]);
      pushNl([{ t: "[2/4]", c: "#5a5a5a" }, { t: " skip · ", c: "#8e8e93" }, { t: "날짜나 할 일을 같이 적어주세요", c: "#8e8e93" }]);
      setNlBusy(false);
      return;
    }
    setLastNl([
      { t: "[1/4]", c: "#5a5a5a" },
      { t: " parse · ", c: "#8e8e93" },
      { t: used || "(local rules · no key)", c: used ? "#8e8e93" : "#5a5a5a" },
    ]);

    const when = `${p.date ? p.date.slice(5) : "no date"}${p.time ? " " + p.time : (p.kind === "calendar" ? " all-day" : "")}`;
    await sleep(240);
    pushNl([
      { t: "[2/4]", c: "#5a5a5a" },
      { t: " classify → ", c: "#8e8e93" },
      { t: p.kind, c: "#c586c0" },
      { t: ` · ${p.scope} · ${when}`, c: "#8e8e93" },
    ]);
    await sleep(270);
    pushNl([
      { t: "[3/4]", c: "#5a5a5a" },
      { t: " apply · ", c: "#8e8e93" },
      { t: p.kind === "calendar" ? "Calendar.app" : "Reminders.app", c: "#9cdcfe" },
      { t: ` › ${p.target}`, c: "#6a9955" },
    ]);
    await sleep(230);
    const res = await registerEntry(p);
    await sleep(250);
    if (res.ok) {
      pushNl([
        { t: "[4/4] ", c: "#5a5a5a" },
        { t: "✓ committed ", c: "#6a9955" },
        { t: `${when} "${p.title}"`, c: "#8e8e93" },
      ]);
      setTimeout(reloadWidget, 3000);
    } else {
      pushNl([
        { t: "[4/4] ", c: "#5a5a5a" },
        { t: "✗ failed ", c: "#f44747" },
        { t: String(res.err || "unknown").slice(0, 90), c: "#8e8e93" },
      ]);
    }
    setNlBusy(false);
  }

  function onAddKey(e) {
    if (e.key === "Enter") { e.preventDefault(); runNl(nlInput); }
    if (e.key === "Escape" && !nlInput) setNlLog([]);
  }

  /* ══════ 추가 2 · 오른쪽 AI 창 ══════ */
  function pickAi(p) {
    if (aiReady.indexOf(p) < 0) { pushAsk([{ t: "key not set — AI_CONFIG.keys", c: "#6e7681" }]); return; }
    setAiPick([p]);
  }
  function pickAll() {
    if (!aiReady.length) { pushAsk([{ t: "key not set — AI_CONFIG.keys", c: "#6e7681" }]); return; }
    setAiPick(aiAllOn ? [aiDefault] : aiReady.slice());
  }

  async function askAi(raw) {
    const q = String(raw || "").trim();
    if (!q || aiBusy) return;
    setAiInput("");
    if (!aiKeySet) { setAiLines([{ t: "key not set — AI_CONFIG.keys", c: "#6e7681" }]); return; }
    const targets = aiTargets.length ? aiTargets : (aiDefault ? [aiDefault] : []);
    if (!targets.length) return;
    setAiBusy(true);
    pushAsk([{ t: "> ", c: "#6a9955" }, { t: q, c: "#d4d4d4" }]);
    const ctx = [
      `오늘은 ${todayKey} ${DOW_EN[now.getDay()]}요일.`,
      `오늘 근무 ${todayShiftTxt}.`,
      upcomingEvents.length ? `다가오는 일정: ${upcomingEvents.map((ev) => `${ev.start.slice(5)} ${ev.title}`).join(", ")}.` : "",
      "답은 한국어로 짧게, 서너 줄 이내로.",
    ].filter(Boolean).join(" ");
    const prompt = `${ctx}\n\n${q}`;
    const parts = await Promise.all(targets.map(async (p) => {
      try {
        const text = await callAi(p, prompt, 500, false);
        return { p, text, err: false };
      } catch (e) {
        return { p, text: `✗ ${String((e && e.message) || e).slice(0, 140)}`, err: true };
      }
    }));
    setAiBusy(false);
    for (let k = 0; k < parts.length; k++) {
      const pt = parts[k];
      pushAsk([{ t: `· ${aiModelOf(pt.p)}`, c: "#6e7681" }]);
      const lines = String(pt.text || "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 8);
      for (let i = 0; i < lines.length; i++) {
        await sleep(110);
        pushAsk([{ t: lines[i], c: pt.err ? "#f44747" : "#b3b9c4" }]);
      }
    }
  }

  function onAiKey(e) {
    if (e.key === "Enter") { e.preventDefault(); askAi(aiInput); }
    if (e.key === "Escape" && !aiInput) setAiLines([]);
  }

  const askChip = (label, on, fn, title) => (
    <span style={{ ...S.askChip, ...(on ? S.askChipOn : {}) }} title={title} onClick={fn}>{`[${label}]`}</span>
  );

  return (
    <div style={{ ...S.win, background: edBg }}>
      <style>{".r770-addin::placeholder,.r770-askin::placeholder{color:#565a60;opacity:1}.r770-addin:focus{border-bottom-color:#8e8e93}"}</style>
      {/* VS Code Title Bar */}
      <div style={S.titleBar}>
        <div style={S.lights}>
          <span style={{ ...S.dot, background: "#ff5f56" }} />
          <span style={{ ...S.dot, background: "#ffbd2e" }} />
          <span style={{ ...S.dot, background: "#27c93f" }} />
        </div>
        <div style={S.winTitle}>r770.config.js — iamlxgan@mac</div>
        <div style={S.titleRight}>
          <span style={{ color: "#8e8e93", fontSize: "10.5px" }}>{pad(now.getMonth() + 1)}/{pad(now.getDate())} {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][now.getDay()]} {pad(now.getHours())}:{pad(now.getMinutes())}</span>
          <span style={{ cursor: "pointer", color: dimMode ? "#99c794" : "#8e8e93" }} onClick={() => setDimMode((d) => !d)}>[dim]</span>
          <span style={{ color: "#8e8e93", cursor: "pointer" }} onClick={() => run('open -a Terminal')}>⌘3</span>
        </div>
      </div>

      {/* Main Split: Activity Bar + Editor Pane + Terminal Pane */}
      <div style={S.mainRow}>
        {/* VS Code Activity Bar */}
        <div style={S.actBar}>
          <div style={S.actTop}>
            <span style={{ ...S.actIcon, color: "#d4d4d4", borderLeft: "2px solid #c586c0" }} title="Downloads" onClick={() => run('open "$HOME/Downloads"')}>❐</span>
            <span style={S.actIcon} title="Spotlight" onClick={() => run('osascript -e \'tell application "System Events" to keystroke space using command down\'')}>⌕</span>
            <span style={S.actIcon} title="GitHub" onClick={() => run('open "https://github.com/iamlxgan"')}>⎇</span>
            <span style={S.actIcon} title="Terminal" onClick={() => run('open -a Terminal')}>▷</span>
            <span style={S.actIcon} title="My Shift" onClick={() => run('open "https://iamlxgan.github.io/r770-shifts/?my=logan"')}>⊞</span>
          </div>
          <span style={S.actIcon} title="Settings" onClick={() => run('open "x-apple.systempreferences:"')}>⚙</span>
        </div>

        {/* LEFT PANE: VS CODE JS EDITOR */}
        <div style={S.leftPane}>
          {/* Editor Tab */}
          <div style={S.edTabBar}>
            <div style={S.edTabActive} onClick={() => run('open -a Calendar')}>
              <span style={{ color: "#f1e05a", fontWeight: 700, fontSize: "10px" }}>JS</span>
              <span>r770.config.js</span>
              <span style={{ color: "#6e7681", marginLeft: "4px" }}>×</span>
            </div>
            <div style={S.edTabRight} onClick={() => run('open "https://iamlxgan.github.io/r770-shifts/?my=logan"')}>
              <span style={{ color: "#c586c0" }}>'my-shift' ↗</span>
            </div>
          </div>

          <div style={S.edContent}>
            {/* JS module.exports + ~/Downloads top 5 */}
            <div style={S.jsBlock}>
              <div style={S.codeLine}>
                <span style={S.ln}> 1</span>
                <span style={S.jsCmt}>// ~/Downloads (recent 5 · click to open)</span>
              </div>
              <div style={S.codeLine}>
                <span style={S.ln}> 2</span>
                <span><span style={S.jsKw}>module.exports</span> <span style={{ color: "#d4d4d4" }}>=</span> <span style={S.jsBr}>&#123;</span></span>
              </div>
              <div style={S.codeLine}>
                <span style={S.ln}> 3</span>
                <span style={S.indent1}><span style={S.jsKey}>recentDownloads</span><span style={{ color: "#d4d4d4" }}>: [</span></span>
              </div>
              {dlList.length === 0 ? (
                <div style={S.codeLine}>
                  <span style={S.ln}> 4</span>
                  <span style={S.indent2}><span style={S.jsCmt}>// empty ~/Downloads</span></span>
                </div>
              ) : (
                dlList.slice(0, 5).map((f, i) => (
                  <div key={i} style={S.codeRow} onClick={() => run(`open "$HOME/Downloads/${String(f.name || "").replace(/"/g, '\\"')}"`)}>
                    <span style={S.ln}>{String(i + 4).padStart(2, " ")}</span>
                    <span style={{ ...S.indent2, flex: 1, display: "flex", justifyContent: "space-between", overflow: "hidden" }}>
                      <span style={{ ...S.jsStr, overflow: "hidden", textOverflow: "ellipsis" }}>'{f.name}'<span style={{ color: "#d4d4d4" }}>,</span></span>
                      {f.size && <span style={{ ...S.jsCmt, marginLeft: "8px", flexShrink: 0 }}>// {f.size}</span>}
                    </span>
                  </div>
                ))
              )}
              <div style={S.codeLine}>
                <span style={S.ln}>{String(Math.max(1, dlList.length) + 4).padStart(2, " ")}</span>
                <span style={S.indent1}><span style={{ color: "#d4d4d4" }}>],</span></span>
              </div>
            </div>

            {/* Calendar Header & Grid */}
            <div style={S.calHead}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={S.jsKey}>calendar</span><span style={{ color: "#d4d4d4" }}>: &#123;</span>
                <span style={S.vimMonth}>{MONTHS_EN[month].slice(0, 3).toUpperCase()} {year}</span>
                <span style={S.navBtn} onClick={() => setMonthOffset((m) => m - 1)}>[&lt;]</span>
                <span style={S.navBtn} onClick={() => setMonthOffset((m) => m + 1)}>[&gt;]</span>
                <span style={{ ...S.navBtn, color: "#c586c0" }} onClick={() => { setMonthOffset(0); reloadDash(); }}>[sync]</span>
              </div>
              <span style={{ color: "#6a9955", fontSize: "11px" }}>// {todayShiftTxt}</span>
            </div>

            <div style={S.calGrid}>
              <div style={S.dowRow}>{DAYS_EN.map((d, idx) => <div key={d} style={{ color: idx === ((now.getDay() + 6) % 7) ? "#c586c0" : idx === 5 ? "#569cd6" : idx === 6 ? "#f44747" : "#6b7280", fontWeight: idx === ((now.getDay() + 6) % 7) ? 700 : 400 }}>{d}</div>)}</div>
              {weeks.map((wk, r) => (
                <div key={r} style={S.wkRow}>
                  {wk.map((day, c) => {
                    if (!day) return <div key={c} style={S.dayCell} />;
                    const k = fmtKey(year, month, day);
                    const isToday = k === todayKey;
                    const fam = familyByDay[k];
                    const dt = dotByDay[k] || {};
                    const pairs = coupleForDay(k);
                    return (
                      <div key={c} style={{ ...S.dayCell, ...(isToday ? S.todayCell : {}) }} onClick={() => openCalDate(year, month, day)}>
                        <div style={{ ...S.dayNumRow, ...(fam ? S.famMark : {}), ...(isToday ? S.todayMark : {}) }}>
                          <span style={{ color: isToday ? "#1e1e1e" : c === 5 ? "#9cdcfe" : c === 6 ? "#f48771" : "#d4d4d4", fontWeight: isToday ? 700 : 500 }}>{day}</span>
                          {dt.todo && <span style={{ width: "3px", height: "3px", borderRadius: "50%", background: "#6a9955" }} />}
                          {dt.blog && <span style={{ width: "3px", height: "3px", borderRadius: "50%", background: "#ce9178" }} />}
                        </div>
                        <div style={S.shiftMini}>
                          {pairs.map((p, idx) => (
                            <span key={idx} style={{ color: p.color === "#79c0ff" ? "#569cd6" : "#f48771" }}>{p.label}</span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Upcoming Events */}
            <div style={S.codeBlock}>
              <div style={S.codeLine}>
                <span style={S.ln}>10</span>
                <span style={S.indent1}><span style={S.jsKey}>schedule</span><span style={{ color: "#d4d4d4" }}>: [</span></span>
              </div>
              {upcomingEvents.length === 0 ? (
                <div style={S.codeLine}><span style={S.ln}>11</span><span style={S.indent2}><span style={S.jsCmt}>// no upcoming events</span></span></div>
              ) : (
                upcomingEvents.slice(0, 3).map((ev, i) => {
                  const dDiff = Math.round((new Date(ev.start + "T00:00:00") - new Date(todayKey + "T00:00:00")) / 86400000);
                  const isBlog = ev.type === "blog";
                  const dTag = isBlog ? "BLOG" : dDiff === 0 ? "D-DAY" : dDiff > 0 ? `D-${dDiff}` : "RUN";
                  return (
                    <div key={i} style={S.codeRow} onClick={() => run('open -a Calendar')}>
                      <span style={S.ln}>{11 + i}</span>
                      <span style={{ ...S.indent2, color: isBlog ? "#dcdcaa" : dDiff <= 1 ? "#6a9955" : "#c586c0", width: "52px", flexShrink: 0 }}>{dTag}:</span>
                      <span style={{ ...S.jsStr, flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>'{ev.title}'</span>
                      <span style={{ ...S.jsCmt, width: "42px", textAlign: "right", flexShrink: 0 }}>{ev.start.slice(5)}</span>
                    </div>
                  );
                })
              )}
              <div style={S.codeLine}><span style={S.ln}>14</span><span style={S.indent1}><span style={{ color: "#d4d4d4" }}>],</span></span></div>
            </div>

            {/* Reminders */}
            <div style={{ ...S.codeBlock, flex: 1 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span style={S.ln}>15</span>
                  <span style={S.indent1}><span style={S.jsKey}>reminders</span><span style={{ color: "#d4d4d4" }}>: [</span></span>
                  <span style={{ cursor: "pointer", color: remTab === "todo" ? "#c586c0" : "#6b7280", fontWeight: 700 }} onClick={() => setRemTab("todo")}>
                    {remTab === "todo" ? `'ToDo(${todoCnt})'` : `ToDo(${todoCnt})`}
                  </span>
                  <span style={{ cursor: "pointer", color: remTab === "personal" ? "#c586c0" : "#6b7280", fontWeight: 700 }} onClick={() => setRemTab("personal")}>
                    {remTab === "personal" ? `'Personal(${personalCnt})'` : `Personal(${personalCnt})`}
                  </span>
                </div>
                <span style={{ color: "#c586c0", cursor: "pointer" }} onClick={() => addReminder(remTab === "personal" ? "To Do Personal" : "To Do")}>[+ add]</span>
              </div>
              {remList.length === 0 ? (
                <div style={S.codeLine}><span style={S.ln}>16</span><span style={S.indent2}><span style={S.jsCmt}>// all tasks clear</span></span></div>
              ) : (
                remList.slice(0, 3).map((r, i) => (
                  <div key={r.id || i} style={S.codeRow} onClick={() => r.id && completeReminder(r.id)}>
                    <span style={S.ln}>{16 + i}</span>
                    <span style={{ ...S.indent2, color: "#c586c0", width: "52px", flexShrink: 0 }}>[ ],</span>
                    <span style={{ ...S.jsStr, flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>'{r.name}'</span>
                    {r.dueStr && <span style={{ ...S.jsCmt, width: "42px", textAlign: "right", flexShrink: 0 }}>{r.dueStr}</span>}
                  </div>
                ))
              )}
              <div style={S.codeLine}><span style={S.ln}>19</span><span style={S.indent1}><span style={{ color: "#d4d4d4" }}>]</span></span></div>
              <div style={S.codeLine}><span style={S.ln}>20</span><span style={S.jsBr}>&#125;;</span></div>
            </div>

            {/* 추가 1 — 미리알림 아래 한 줄 등록 입력창 */}
            <div style={S.addBlock}>
              {nlLog.length > 0 && (
                <div style={S.addLog}>
                  <div style={S.addLogInner}>
                    {nlLog.map((spans, i) => (
                      <div key={i} style={S.addLogLine}>
                        {spans.map((sp, j) => <span key={j} style={{ color: sp.c }}>{sp.t}</span>)}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <div style={S.addRow} onClick={() => focusEl("r770-add")}>
                <span style={S.ln}>21</span>
                <span style={{ color: "#c586c0" }}>$</span>
                <span style={{ color: "#dcdcaa" }}>add</span>
                <input
                  id="r770-add"
                  className="r770-addin"
                  value={nlInput}
                  spellCheck={false}
                  placeholder="내일 저녁 7시 해인이랑 저녁"
                  onChange={(e) => setNlInput(e.target.value)}
                  onKeyDown={onAddKey}
                  style={S.addInput}
                />
              </div>
            </div>
          </div>

          {/* VS Code Bottom Status Bar */}
          <div style={S.vsBar}>
            <span>⎇ main*  ·  {year}/{pad(month + 1)}/{pad(now.getDate())} ({todayShiftTxt})</span>
            <span>UTF-8  ·  JavaScript</span>
          </div>
        </div>

        {/* RIGHT PANE: INTEGRATED TERMINAL (1: zsh) */}
        <div style={{ ...S.rightPane, background: termBg }}>
          {/* Integrated Terminal Header */}
          <div style={S.termHeader}>
            <div style={{ display: "flex", gap: "14px", fontSize: "10.5px" }}>
              <span style={{ color: "#6e7681" }}>PROBLEMS</span>
              <span style={{ color: "#6e7681" }}>OUTPUT</span>
              <span style={{ color: "#e1e6f0", borderBottom: "1px solid #c586c0", paddingBottom: "2px", fontWeight: 700 }}>TERMINAL</span>
            </div>
            <div style={{ display: "flex", gap: "10px", fontSize: "10.5px", color: "#8e8e93" }}>
              <span>1: zsh ▾</span>
              <span style={{ cursor: "pointer" }} onClick={() => run('open -a Terminal')}>+</span>
            </div>
          </div>

          {/* Weather */}
          <div style={S.termSec}>
            <div style={S.termLine}>
              <span style={S.termFile}>weather.js:</span>{" "}
              <span style={{ color: "#d4d4d4", fontWeight: 700 }}>{slow.city || "HANAM"} {curW.temp_C || "--"}°C</span>{" "}
              <span style={{ color: "#8e8e93" }}>(L:{dayW.mintempC || "--"}° H:{dayW.maxtempC || "--"}° PM2.5:{pm25 !== null ? pm25 : "--"} {pmLabel})</span>
            </div>
            <div style={S.termSubLinks}>
              <span style={{ color: "#4ec9b0", cursor: "pointer" }} onClick={() => run('open "https://www.apple.com/kr/"')}>apple.com</span>
              <span style={{ color: "#4ec9b0", cursor: "pointer" }} onClick={() => run('open "https://www.apple.com/kr/newsroom/"')}>newsroom</span>
              <span style={{ color: "#4ec9b0", cursor: "pointer" }} onClick={() => run('open "https://cafe.naver.com/appleiphone"')}>asamo</span>
              <span style={{ color: "#4ec9b0", cursor: "pointer" }} onClick={() => run('open "https://github.com/iamlxgan"')}>github</span>
            </div>
          </div>

          {/* 5-Day Roster */}
          <div style={S.termSec}>
            <div style={S.termLine}>
              <span style={S.termFile}>./shifts.log:</span>{" "}
              <span style={{ color: "#8e8e93" }}>5-day roster (R770 Hanam)</span>
            </div>
            {shiftDays.map((sd, idx) => (
              <div key={idx} style={S.termLine}>
                <span style={{ color: idx === 0 ? "#6a9955" : "#8e8e93", fontWeight: 700, display: "inline-block", width: "48px" }}>
                  {sd.dow} {pad(sd.dateNum)}
                </span>
                {sd.list.length === 0 ? (
                  <span style={{ color: "#636366" }}>TIME AWAY / OFF</span>
                ) : (
                  <span>
                    {sd.list.slice(0, 6).map((it, j) => {
                      const lowN = String(it.name || "").toLowerCase();
                      const c = lowN === "logan" ? "#569cd6" : lowN === "lilly" ? "#f48771" : "#a7adba";
                      return (
                        <span key={j} style={{ color: c, marginRight: "8px", fontWeight: (lowN === "logan" || lowN === "lilly") ? 700 : 400 }}>
                          {it.time.replace(":", "")} {it.name}
                        </span>
                      );
                    })}
                  </span>
                )}
              </div>
            ))}
          </div>

          {/* Tech Feed */}
          <div style={S.termSec}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "3px" }}>
              <span style={S.termFile}>tech.log: <span style={{ color: "#8e8e93", fontWeight: 400 }}>top 5</span></span>
              <div style={{ display: "flex", gap: "6px", fontSize: "10.5px" }}>
                {["TOP5", "APPLE", "HN", "KR", "COMM"].map((tf) => (
                  <span key={tf} style={{ cursor: "pointer", color: feedFilter === tf ? "#6a9955" : "#636366", fontWeight: 700 }} onClick={() => setFeedFilter(tf)}>[{tf}]</span>
                ))}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "3px", overflow: "hidden" }}>
              {filteredFeed.slice(0, 5).map((f, i) => (
                <div key={i} style={{ ...S.termLine, cursor: "pointer" }} onClick={() => f.url && run(`open "${f.url.replace(/"/g, '\"')}"`)}>
                  <span style={{ color: f.tag === "APPLE" ? "#569cd6" : f.tag === "KR" ? "#ce9178" : f.tag === "COMM" ? "#c586c0" : "#6a9955", minWidth: "78px", display: "inline-block" }}>[{f.tag}]</span>
                  <span style={{ color: "#d4d4d4" }}>{f.title}</span>
                </div>
              ))}
            </div>
          </div>

          {/* btop */}
          <div style={{ ...S.termSec, flex: 1, justifyContent: "flex-start", gap: "8px", minHeight: 0 }} onClick={() => run('open -a "Activity Monitor"')}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <span style={S.termFile}>btop:</span>{" "}
                <span style={{ color: "#8e8e93" }}>{sys.lip || "-"} · {sys.ping !== "--" ? `${sys.ping}ms` : "OFF"} · {sys.net || "↓0K ↑0K"} · BAT {sys.batt || "--"}%</span>
              </div>
              <SparkSvg arr={cpuHistArr.length >= 2 ? cpuHistArr : [10, 22, 18, 28, cpuPct]} up={cpuPct < 70} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px 14px", fontSize: "11.5px" }}>
              {[
                ["CPU", `${cpuPct}%`, cpuPct, "#6a9955"],
                ["GPU", `${gpuPct}%`, gpuPct, "#4ec9b0"],
                ["RAM", memTxt, Number(memPct) || 0, "#569cd6"],
                ["SSD", diskTxt, Number(diskPct) || 0, "#dcdcaa"],
              ].map(([lbl, val, pct, col]) => (
                <div key={lbl} style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ color: "#8e8e93", width: "28px" }}>{lbl}</span>
                  <span style={{ color: col, letterSpacing: "-0.5px" }}>{asciiBar(pct, 10)}</span>
                  <span style={{ color: "#d4d4d4", marginLeft: "auto", fontVariantNumeric: "tabular-nums" }}>{val}</span>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10.5px", color: "#8e8e93" }}>
              <span>SWAP {sys.swap || "0M"}</span>
              <span>LOAD <b style={{ color: "#6a9955" }}>{sys.load || "0.00"}</b></span>
              <span>CORES {sys.cores || "8"}C</span>
              <span>UP {sys.up || "--"}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px", borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "4px" }}>
              {procs.slice(0, 3).map((p, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#8e8e93" }}>
                  <span style={{ color: "#d4d4d4", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "240px" }}>{p.pid} {p.cmd}</span>
                  <span style={{ fontVariantNumeric: "tabular-nums" }}>{p.cpu}% · {p.mem}%</span>
                </div>
              ))}
            </div>
          </div>

          {/* 추가 2 — AI 창 */}
          <div style={S.askBlock}>
            <div style={S.askHead}>
              <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", flexShrink: 1 }}>
                <span style={S.termFile}>ask.c:1:1:</span>{" "}
                <span style={{ color: "#6a9955", fontWeight: 700 }}>note:</span>{" "}
                <span style={{ color: "#8e8e93" }}>AI</span>
              </span>
              <div style={S.askChips}>
                {askChip("All", aiAllOn, pickAll, aiReady.length > 1 ? "ask every model in parallel" : "needs 2+ keys")}
                {AI_ORDER.map((p) => askChip(
                  AI_META[p].label,
                  aiTargets.length === 1 && aiTargets[0] === p,
                  () => pickAi(p),
                  aiReady.indexOf(p) >= 0 ? `${AI_META[p].name} · ${aiModelOf(p)}` : `AI_CONFIG.keys.${p} is empty`
                ))}
              </div>
            </div>
            <div style={S.askLog}>
              <div style={S.askLogInner}>
                {!aiKeySet ? (
                  <div style={{ ...S.askLine, color: "#6e7681" }}>key not set — AI_CONFIG.keys</div>
                ) : (
                  aiLines.map((spans, i) => (
                    <div key={i} style={S.askLine}>
                      {spans.map((sp, j) => <span key={j} style={{ color: sp.c }}>{sp.t}</span>)}
                    </div>
                  ))
                )}
              </div>
            </div>
            <div style={S.askRow} onClick={() => focusEl("r770-ask")}>
              <span style={{ color: "#6a9955", fontWeight: 700 }}>&gt;</span>
              <input
                id="r770-ask"
                className="r770-askin"
                value={aiInput}
                spellCheck={false}
                placeholder="이번 주 준비물 정리해줘"
                onChange={(e) => setAiInput(e.target.value)}
                onKeyDown={onAiKey}
                onFocus={() => setAiFocused(true)}
                onBlur={() => setAiFocused(false)}
                style={{ ...S.askInput, borderBottom: aiFocused ? "1px solid #6e7681" : "1px solid transparent" }}
              />
              {aiBusy && <span style={{ color: "#8e8e93", fontSize: "10.5px", flexShrink: 0 }}>···</span>}
            </div>
          </div>

          {/* ~/bin & prompt */}
          <div style={{ display: "flex", flexDirection: "column", gap: "3px", flexShrink: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "11.5px" }}>
              <span style={{ color: "#6b7280" }}>~/bin:</span>
              <span style={{ color: "#c586c0", cursor: "pointer", fontWeight: 700 }} title="macOS 26: 타이핑 모드는 시스템 설정 > 손쉬운 사용 > Siri > Type to Siri" onClick={() => run('open -a Siri')}>./siri</span>
              <span style={{ color: "#6a9955", cursor: "pointer", fontWeight: 700 }} onClick={() => run('open -a "피클" 2>/dev/null || open -a "Pickle"')}>./pickle</span>
              <span style={{ color: "#4ec9b0", cursor: "pointer" }} onClick={() => run('if pgrep -x caffeinate >/dev/null; then pkill -x caffeinate; osascript -e \'display notification "잠자기 방지 OFF" with title "caffeinate"\'; else caffeinate -d >/dev/null 2>&1 & osascript -e \'display notification "화면 켜짐 유지 ON" with title "caffeinate"\'; fi')}>./caffeinate</span>
              <span style={{ color: "#dcdcaa", cursor: "pointer" }} onClick={() => run('open "x-apple.systempreferences:"')}>./settings</span>
              <span style={{ color: "#8e8e93", cursor: "pointer", marginLeft: "auto" }} onClick={() => run('open -a Terminal')}>./tty0</span>
            </div>
            <div style={S.promptLine} onClick={() => run('open -a Terminal')}>
              <span style={{ color: "#6a9955", fontWeight: 700 }}>iamlxgan@MacBook</span>
              <span style={{ color: "#d4d4d4" }}>:/Users/iamlxgan/r770% </span>
              <span style={S.cursor}> </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export const render = (props) => <DashboardView {...props} />;

const S = {
  win: { width: "100%", height: "100%", borderRadius: "8px", border: "1px solid #3c3c3e", boxShadow: "0 24px 60px rgba(0,0,0,0.68)", display: "flex", flexDirection: "column", overflow: "hidden", boxSizing: "border-box" },
  titleBar: { height: "26px", background: "#323233", borderBottom: "1px solid #1b1b1d", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 12px", flexShrink: 0 },
  lights: { display: "flex", gap: "7px", alignItems: "center", flex: 1 },
  dot: { width: "11px", height: "11px", borderRadius: "50%", display: "inline-block" },
  winTitle: { color: "#cccccc", fontSize: "11.5px", fontWeight: 600, textAlign: "center" },
  titleRight: { display: "flex", gap: "10px", fontSize: "11px", flex: 1, justifyContent: "flex-end", alignItems: "center" },
  mainRow: { flex: 1, display: "flex", minHeight: 0 },
  actBar: { width: "34px", background: "#333333", borderRight: "1px solid #252526", display: "flex", flexDirection: "column", justifyContent: "space-between", alignItems: "center", padding: "8px 0", flexShrink: 0 },
  actTop: { display: "flex", flexDirection: "column", gap: "10px", width: "100%", alignItems: "center" },
  actIcon: { color: "#858585", fontSize: "15px", cursor: "pointer", width: "100%", textAlign: "center", padding: "3px 0" },
  leftPane: { width: "49%", display: "flex", flexDirection: "column", borderRight: "1px solid #2d2d30", boxSizing: "border-box", minHeight: 0 },
  edTabBar: { height: "26px", background: "#252526", display: "flex", justifyContent: "space-between", alignItems: "center", paddingRight: "12px", borderBottom: "1px solid #1e1e1e", flexShrink: 0 },
  edTabActive: { height: "100%", background: "#1e1e1e", color: "#ffffff", fontSize: "11.5px", display: "flex", alignItems: "center", gap: "6px", padding: "0 12px", borderTop: "2px solid #c586c0", cursor: "pointer" },
  edTabRight: { fontSize: "11px", cursor: "pointer" },
  edContent: { flex: 1, display: "flex", flexDirection: "column", padding: "8px 12px 0", minHeight: 0, overflow: "hidden" },
  jsBlock: { fontSize: "11.5px", lineHeight: 1.38, marginBottom: "6px", flexShrink: 0 },
  jsCmt: { color: "#6a9955", fontSize: "11px" },
  jsKw: { color: "#c586c0" },
  jsBr: { color: "#ffd700" },
  jsKey: { color: "#9cdcfe" },
  jsStr: { color: "#ce9178" },
  indent1: { borderLeft: "1px solid #333338", paddingLeft: "10px", marginLeft: "4px" },
  indent2: { borderLeft: "1px solid #333338", paddingLeft: "10px", marginLeft: "16px" },
  calHead: { display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px", marginBottom: "4px", borderTop: "1px solid #2d2d30", paddingTop: "6px", flexShrink: 0 },
  vimMonth: { color: "#d4d4d4", fontWeight: 700, width: "70px", display: "inline-block" },
  navBtn: { color: "#8e8e93", cursor: "pointer" },
  calGrid: { display: "flex", flexDirection: "column", flex: 1.15, minHeight: 0, marginBottom: "6px" },
  dowRow: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", textAlign: "center", fontSize: "10px", color: "#6b7280", paddingBottom: "2px" },
  wkRow: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", flex: 1, borderTop: "1px solid rgba(255,255,255,0.06)" },
  dayCell: { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start", padding: "1px 0", cursor: "pointer" },
  todayCell: { border: "1px solid rgba(106, 153, 85, 0.55)", borderRadius: "2px", background: "rgba(106, 153, 85, 0.08)" },
  dayNumRow: { display: "inline-flex", alignItems: "center", gap: "2px", padding: "0 4px", borderRadius: "2px", fontSize: "11.5px" },
  famMark: { background: "rgba(106, 153, 85, 0.25)" },
  todayMark: { background: "#6a9955" },
  shiftMini: { display: "flex", flexDirection: "column", alignItems: "center", fontSize: "9.5px", lineHeight: 1.1, marginTop: "1px" },
  codeBlock: { fontSize: "11.5px", lineHeight: 1.38, borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: "5px", overflow: "hidden" },
  codeLine: { display: "flex", alignItems: "center", gap: "6px" },
  ln: { color: "#5a5a5a", fontSize: "10.5px", width: "16px", textAlign: "right", flexShrink: 0, userSelect: "none" },
  codeRow: { display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", whiteSpace: "nowrap", overflow: "hidden" },
  vsBar: { height: "20px", background: "#252526", borderTop: "1px solid #333336", color: "#9cdcfe", fontSize: "10.5px", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 10px", flexShrink: 0 },
  rightPane: { flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "0 14px 16px", boxSizing: "border-box", minHeight: 0, gap: "7px" },
  termHeader: { height: "26px", borderBottom: "1px solid #252526", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 },
  termSec: { display: "flex", flexDirection: "column", gap: "2px", fontSize: "12px", lineHeight: 1.38, borderBottom: "1px solid rgba(255,255,255,0.06)", paddingBottom: "6px" },
  termLine: { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: "#d4d4d4" },
  termFile: { color: "#c586c0", fontWeight: 700 },
  termSubLinks: { display: "flex", gap: "12px", paddingLeft: "12px", fontSize: "11.5px", marginTop: "1px" },
  promptLine: { display: "flex", alignItems: "center", fontSize: "12px", paddingTop: "2px", cursor: "pointer", flexShrink: 0 },
  cursor: { display: "inline-block", width: "7px", height: "13px", background: "#d4d4d4", marginLeft: "2px" },

  /* 추가 1 — 등록 입력창 */
  addBlock: { flexShrink: 0, display: "flex", flexDirection: "column", marginTop: "4px", borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: "4px", minHeight: 0 },
  addLog: { display: "flex", flexDirection: "column", overflow: "hidden", maxHeight: "70px" },
  addLogInner: { display: "flex", flexDirection: "column", marginTop: "auto" },
  addLogLine: { fontSize: "10.5px", lineHeight: "1.55", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", flexShrink: 0 },
  addRow: { display: "flex", alignItems: "center", gap: "6px", fontSize: "11.5px", lineHeight: "17px", cursor: "text", flexShrink: 0 },
  addInput: { flex: 1, minWidth: 0, background: "transparent", border: "none", borderBottom: "1px solid #3c3c3e", outline: "none", color: "#d4d4d4", fontFamily: "inherit", fontSize: "11.5px", lineHeight: "17px", padding: "0 1px 1px", margin: 0, boxSizing: "border-box", caretColor: "#d4d4d4", userSelect: "text", WebkitUserSelect: "text" },

  /* 추가 2 — AI 창 */
  askBlock: { flexShrink: 0, display: "flex", flexDirection: "column", gap: "4px", borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "5px", minHeight: 0 },
  askHead: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px", fontSize: "11.5px", lineHeight: "1.38", overflow: "hidden" },
  askChips: { display: "flex", gap: "7px", fontSize: "10.5px", flexShrink: 0, userSelect: "none" },
  askChip: { color: "#636366", cursor: "pointer", letterSpacing: "0.2px" },
  askChipOn: { color: "#e1e6f0" },
  askLog: { height: "66px", display: "flex", flexDirection: "column", overflow: "hidden" },
  askLogInner: { display: "flex", flexDirection: "column", marginTop: "auto" },
  askLine: { fontSize: "11.5px", lineHeight: "1.45", color: "#b3b9c4", whiteSpace: "pre-wrap", wordBreak: "break-word", flexShrink: 0 },
  askRow: { display: "flex", alignItems: "center", gap: "6px", fontSize: "11.5px", lineHeight: "17px", cursor: "text", flexShrink: 0 },
  askInput: { flex: 1, minWidth: 0, background: "transparent", border: "none", borderBottom: "1px solid transparent", outline: "none", color: "#d4d4d4", fontFamily: "inherit", fontSize: "11.5px", lineHeight: "17px", padding: "0 1px 1px", margin: 0, boxSizing: "border-box", caretColor: "transparent", userSelect: "text", WebkitUserSelect: "text" },
};
