import { React, run } from "uebersicht";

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
        rss.split("<item>").slice(1, 5).forEach(function(it) {
          var t = (it.match(/<title><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/title>/) || it.match(/<title>([\\s\\S]*?)<\\/title>/) || [])[1] || "";
          var l = (it.match(/<link>([\\s\\S]*?)<\\/link>/) || [])[1] || "";
          t = decodeHtml(t.replace(/<[^>]+>/g, "").replace(/\\s+/g, " ").trim());
          if (t) feed.push({ tag: "APPLE", title: t, url: l.trim() });
        });
      } catch (e) {}
      try {
        var ids = readJson("/tmp/r770-s/hn.json", []).slice(0, 4);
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
      JSON.stringify({ shifts: shifts, prefs: prefs, fam: fam, wttr: wttr, aq: aq, city: curCity, feed: feed });
      ' > "$SLOW_TMP" 2>/dev/null && [ -s "$SLOW_TMP" ] && mv "$SLOW_TMP" "$SLOW_CACHE"
      rm -f "$SLOW_LOCK"
    }
    if [ "$HAS_CACHE" -eq 0 ]; then
      fetch_slow
    else
      fetch_slow >/dev/null 2>&1 &
    fi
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
  top: 46px;
  left: 44px;
  right: 44px;
  bottom: 102px;
  font-family: "SF Mono", "JetBrains Mono", Menlo, Monaco, "Courier New", monospace;
  color: #f1f5f9;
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

function asciiBar(pct, len = 14) {
  const c = Math.min(100, Math.max(0, Math.round(Number(pct) || 0)));
  const on = Math.round((c / 100) * len);
  return `[${"|".repeat(on)}${".".repeat(Math.max(0, len - on))}]`;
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

let lastGoodRoot = null;

function DashboardView({ output, error }) {
  const [remTab, setRemTab] = React.useState("todo");
  const [monthOffset, setMonthOffset] = React.useState(0);
  const [feedFilter, setFeedFilter] = React.useState("ALL");
  const [dimMode, setDimMode] = React.useState(false);

  if (error) {
    return (
      <div style={{ padding: "12px", background: "#06080b", border: "1px solid #f85149", color: "#f85149", fontSize: "12px" }}>
        [ERR] {String(error)}
      </div>
    );
  }
  let root = {};
  try {
    const parsed = JSON.parse(output || "{}");
    if (parsed && parsed.slow && parsed.slow.shifts && parsed.slow.shifts.shifts) {
      lastGoodRoot = parsed;
      root = parsed;
    } else if (lastGoodRoot) {
      root = {
        ...lastGoodRoot,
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
  const panelStyle = {
    ...S.panel,
    background: dimMode ? "rgba(10, 14, 20, 0.74)" : "rgba(10, 14, 20, 0.94)",
  };
  const sys = root.sys || {};
  const wttr = slow.wttr || {};
  const aq = slow.aq || {};
  const feed = Array.isArray(slow.feed) ? slow.feed : [];
  const hist = Array.isArray(root.hist) ? root.hist : [];
  const socks = Array.isArray(root.socks) ? root.socks : [];
  const bg = Array.isArray(root.bg) ? root.bg : [];

  const myGroups = prefs.myGroups || {};
  const myColors = prefs.myColors || {};
  const loganG = myGroups.logan || ["Logan"];
  const lillyG = myGroups.lilly || ["Lilly"];
  const visible = (prefs.visibleGroups && prefs.visibleGroups.length)
    ? prefs.visibleGroups
    : ["logan", "lilly", "hanna", "cindy", "boris", "mia", "scarlett"];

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
        dotByDay[s][tp === "blog" ? "blog" : "todo"] = true;
      }
      return;
    }
    const cur = new Date(s + "T00:00:00");
    const endD = new Date(e + "T00:00:00");
    while (cur <= endD && cur.getFullYear() <= year + 1) {
      const dk = fmtD(cur);
      if (dk.startsWith(monthPrefix)) familyByDay[dk] = true;
      cur.setDate(cur.getDate() + 1);
    }
  });

  const upcomingEvents = allEvents
    .filter((ev) => (ev.end || ev.start) >= todayKey)
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 5);

  const shiftDays = [];
  for (let i = 0; i < 5; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    const dk = fmtD(d);
    shiftDays.push({ dk, dow: ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][d.getDay()], dateNum: d.getDate(), list: dayShifts(dk) });
  }

  // Weather
  const curW = (wttr.current_condition && wttr.current_condition[0]) || {};
  const dayW = (wttr.weather && wttr.weather[0]) || {};
  const pm25 = aq.current && typeof aq.current.pm2_5 === "number" ? Math.round(aq.current.pm2_5) : null;
  const pmLabel = pm25 === null ? "--" : pm25 <= 15 ? "[GOOD]" : pm25 <= 35 ? "[MOD]" : "[BAD]";
  const pmColor = pm25 === null ? "#9da7b3" : pm25 <= 15 ? "#4ade80" : pm25 <= 35 ? "#e3b341" : "#ff7b72";

  // Metrics
  const [memTxt, memPct] = String(sys.mem || "0/16G|0").split("|");
  const [diskTxt, diskPct] = String(sys.disk || "0/0G|0").split("|");
  const cpuPct = Math.min(100, Number(sys.cpu) || 0);
  const gpuPct = Math.min(100, Number(sys.gpu) || 0);
  const procs = (Array.isArray(root.tops) ? root.tops : []).map((line) => {
    const parts = String(line || "").trim().split(/\s+/);
    return { pid: parts[0] || "", cpu: parts[1] || "0", mem: parts[2] || "0", cmd: parts.slice(3).join(" ") || "" };
  }).filter((p) => p.cmd);

  const filteredFeed = feedFilter === "ALL"
    ? feed
    : feed.filter((f) => (feedFilter === "HN" ? String(f.tag || "").startsWith("HN") : f.tag === feedFilter));
  const todayCouple = coupleForDay(todayKey);
  const todayShiftTxt = todayCouple.length
    ? todayCouple.map((p) => `${p.color === "#79c0ff" ? "L" : "R"}:${p.label}`).join(" · ")
    : "TODAY: OFF";
  const tmuxTime = `${pad(now.getHours())}:${pad(now.getMinutes())} · ${pad(now.getMonth() + 1)}/${pad(now.getDate())} ${["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][now.getDay()]}`;

  return (
    <div style={S.shell}>
      <div style={S.grid}>
        {/* LEFT TOP: [00] CAL + SCHEDULE / REMINDERS SPLIT */}
        <div style={{ ...panelStyle, gridColumn: 1, gridRow: 1 }}>
          <div style={S.pHead}>
            <div style={S.pLeft}>
              <span style={S.idx}>┌─[00]</span>
              <span style={S.pTitle}>cal</span>
              <span style={S.monthTxt}>{MONTHS_EN[month].toUpperCase()} {year}</span>
              <span style={S.nav} onClick={() => setMonthOffset((m) => m - 1)}>[&lt;]</span>
              <span style={S.nav} onClick={() => setMonthOffset((m) => m + 1)}>[&gt;]</span>
              <span style={S.nav} onClick={() => { setMonthOffset(0); reloadDash(); }}>[SYNC]</span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={{ ...S.nav, color: dimMode ? "#4ade80" : "#9da7b3" }} onClick={() => setDimMode((d) => !d)}>[DIM]</span>
              <span style={S.link} onClick={() => run('open "https://iamlxgan.github.io/r770-shifts/?my=logan"')}>[WEB ↗]</span>
            </div>
          </div>

          <div style={S.calSplit}>
            <div style={S.calGridWrap}>
              <div style={S.dowRow}>{DAYS_EN.map((d) => <div key={d}>{d}</div>)}</div>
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
                      <div key={c} style={{ ...S.dayCell, ...(isToday ? { border: "1px solid rgba(74, 222, 128, 0.5)", background: "rgba(74, 222, 128, 0.05)", borderRadius: "2px" } : {}) }} onClick={() => openCalDate(year, month, day)}>
                        <div style={{ ...S.dayBadge, ...(fam ? S.famBg : {}), ...(isToday ? S.todayBg : {}) }}>
                          <span style={{ fontSize: "11px", fontWeight: 700, color: isToday ? "#06080b" : "#f0f6fc" }}>{day}</span>
                          {dt.todo && <span style={{ width: "4px", height: "4px", borderRadius: "50%", background: "#4ade80" }} />}
                          {dt.blog && <span style={{ width: "4px", height: "4px", borderRadius: "50%", background: "#f0883e" }} />}
                        </div>
                        <div style={S.shiftBox}>
                          {pairs.map((p, idx) => <span key={idx} style={{ color: p.color }}>{p.label}</span>)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            <div style={S.rightCol}>
              <div style={S.halfCol}>
                <div style={S.subHead}>
                  <span style={S.techTag} onClick={() => run('open -a Calendar')}>[SCHEDULE]</span>
                  <span style={S.muted}>{upcomingEvents.length} ITEMS</span>
                </div>
                <div style={S.halfList}>
                  {upcomingEvents.length === 0 ? (
                    <div style={S.muted}>no upcoming events</div>
                  ) : (
                    upcomingEvents.slice(0, 4).map((ev, i) => {
                      const dDiff = Math.round((new Date(ev.start + "T00:00:00") - new Date(todayKey + "T00:00:00")) / 86400000);
                      const isBlog = ev.type === "blog";
                      const dTag = isBlog ? "BLOG" : dDiff === 0 ? "D-DAY" : dDiff > 0 ? `D-${dDiff}` : "RUN";
                      return (
                        <div key={i} style={S.evRow} onClick={() => run('open -a Calendar')}>
                          <span style={{ color: isBlog ? "#f0883e" : dDiff <= 1 ? "#4ade80" : "#9da7b3", fontWeight: 700, minWidth: "48px", flexShrink: 0 }}>[{dTag}]</span>
                          <span style={S.evTitle}>{ev.title}</span>
                          <span style={S.muted}>{ev.start.slice(5)}</span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div style={S.cleanDiv} />

              <div style={S.halfCol}>
                <div style={S.subHead}>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <span style={S.techTag} onClick={() => run('open -a "Reminders"')}>[REMINDERS]</span>
                    <span style={{ cursor: "pointer", color: remTab === "todo" ? "#06080b" : "#9da7b3", background: remTab === "todo" ? "#4ade80" : "transparent", padding: "0 4px", borderRadius: "2px", fontWeight: 700 }} onClick={() => setRemTab("todo")}>To Do({todoCnt})</span>
                    <span style={{ cursor: "pointer", color: remTab === "personal" ? "#06080b" : "#9da7b3", background: remTab === "personal" ? "#4ade80" : "transparent", padding: "0 4px", borderRadius: "2px", fontWeight: 700 }} onClick={() => setRemTab("personal")}>Personal({personalCnt})</span>
                  </div>
                  <span style={S.addBtn} onClick={() => addReminder(remTab === "personal" ? "To Do Personal" : "To Do")}>[+ ADD]</span>
                </div>
                <div style={S.halfList}>
                  {remList.length === 0 ? (
                    <div style={S.muted}>all tasks clear</div>
                  ) : (
                    remList.slice(0, 5).map((r, i) => (
                      <div key={r.id || i} style={S.evRow} onClick={() => r.id && completeReminder(r.id)}>
                        <span style={{ color: "#4ade80", flexShrink: 0 }}>[ ]</span>
                        <span style={S.evTitle}>{r.name}</span>
                        {r.dueStr && <span style={S.muted}>{r.dueStr}</span>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* LEFT BOTTOM: [01] SHIFTS */}
        <div style={{ ...panelStyle, gridColumn: 1, gridRow: 2 }}>
          <div style={S.pHead}>
            <div style={S.pLeft}>
              <span style={S.idx}>┌─[01]</span>
              <span style={S.pTitle}>shifts</span>
            </div>
            <span style={S.muted}>5-DAY ROSTER</span>
          </div>
          <div style={S.shiftCols}>
            {shiftDays.map((sd, idx) => (
              <div key={idx} style={{ ...S.shiftDayBox, ...(idx === 0 ? S.shiftToday : {}) }}>
                <div style={S.sdHead}>
                  <span style={{ color: idx === 0 ? "#4ade80" : "#9da7b3" }}>{sd.dow}</span>
                  <span style={{ color: "#f0f6fc", fontWeight: 700 }}>{sd.dateNum}</span>
                </div>
                <div style={S.sdList}>
                  {sd.list.length === 0 ? (
                    <div style={{ color: "#6e7681", fontSize: "10px", marginTop: "6px" }}>TIME AWAY / OFF</div>
                  ) : (
                    sd.list.slice(0, 8).map((item, j) => {
                      const lowN = String(item.name || "").toLowerCase();
                      const nameCol = lowN === "logan" ? "#79c0ff" : lowN === "lilly" ? "#ff7b72" : "#f0f6fc";
                      return (
                        <div key={j} style={S.sdItem}>
                          <span style={{ color: "#9da7b3" }}>{item.time.replace(":", "")}</span>
                          <span style={{ color: nameCol, fontWeight: (lowN === "logan" || lowN === "lilly") ? 700 : 500, overflow: "hidden", textOverflow: "ellipsis" }}>{item.name}</span>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT TOP: [02] WEATHER + [03] TECH.LOG */}
        <div style={{ ...S.colStack, gridColumn: 2, gridRow: 1 }}>
          <div style={{ ...panelStyle, flex: "0 0 92px" }}>
            <div style={S.pHead}>
              <div style={S.pLeft}><span style={S.idx}>┌─[02]</span><span style={S.pTitle}>weather</span></div>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "10px" }}>
                <span style={{ color: "#79c0ff", cursor: "pointer", fontWeight: 700 }} onClick={() => run('open "https://www.apple.com/kr/"')}>[APPLE]</span>
                <span style={{ color: "#9da7b3", cursor: "pointer" }} onClick={() => run('open "https://www.apple.com/kr/newsroom/"')}>[NEWS]</span>
                <span style={{ color: "#9da7b3", cursor: "pointer" }} onClick={() => run('open "https://cafe.naver.com/appleiphone"')}>[ASMO]</span>
                <span style={S.muted}>{slow.city || "HANAM"}</span>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <div>
                <span style={{ fontSize: "24px", fontWeight: 700, color: "#f0f6fc" }}>{curW.temp_C || "--"}°C</span>
                <span style={{ fontSize: "11px", color: "#9da7b3", marginLeft: "8px" }}>
                  L {dayW.mintempC || "--"}° / H {dayW.maxtempC || "--"}°
                </span>
              </div>
              <div style={{ textAlign: "right", fontSize: "11px" }}>
                <div style={{ color: pmColor, fontWeight: 700 }}>PM2.5 {pm25 !== null ? `${pm25}` : "--"} {pmLabel}</div>
                <div style={{ color: "#9da7b3", marginTop: "2px" }}>HUM {curW.humidity || "--"}% · FEELS {curW.FeelsLikeC || "--"}°</div>
              </div>
            </div>
          </div>

          <div style={{ ...panelStyle, flex: "1 1 0px" }}>
            <div style={S.pHead}>
              <div style={S.pLeft}><span style={S.idx}>┌─[03]</span><span style={S.pTitle}>tech.log</span></div>
              <div style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "10px" }}>
                {["ALL", "APPLE", "HN", "KR"].map((tf) => (
                  <span key={tf} style={{ cursor: "pointer", fontWeight: 700, color: feedFilter === tf ? "#4ade80" : "#6e7681" }} onClick={() => setFeedFilter(tf)}>[{tf}]</span>
                ))}
              </div>
            </div>
            <div style={S.listBody}>
              {filteredFeed.slice(0, 10).map((f, i) => (
                <div key={i} style={{ ...S.lineRow, gap: "8px", paddingBottom: "3px", borderBottom: "1px solid rgba(255,255,255,0.05)" }} onClick={() => f.url && run(`open "${f.url.replace(/"/g, '\"')}"`)}>
                  <span style={{ color: f.tag === "APPLE" ? "#79c0ff" : f.tag === "KR" ? "#f0883e" : "#4ade80", fontWeight: 700, width: "80px", flexShrink: 0, whiteSpace: "nowrap", overflow: "hidden", fontVariantNumeric: "tabular-nums" }}>[{f.tag}]</span>
                  <span style={S.lineTxt}>{f.title}</span>
                  <span style={S.muted}>{f.meta}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT BOTTOM: [04] BTOP+NET + [05] TTY0 */}
        <div style={{ ...S.colStack, gridColumn: 2, gridRow: 2 }}>
          <div style={{ ...panelStyle, flex: "1.28 1 0px" }} onClick={() => run('open -a "Activity Monitor"')}>
            <div style={S.pHead}>
              <div style={S.pLeft}>
                <span style={S.idx}>┌─[04]</span>
                <span style={S.pTitle}>btop+net</span>
                <span style={{ color: "#4ade80", fontSize: "11px", letterSpacing: "1px", marginLeft: "4px" }}>
                  {(String(sys.chist || "").split(",").filter(Boolean).map((v) => {
                    const b = ["▁","▂","▃","▄","▅","▆","▇","█"];
                    return b[Math.min(7, Math.floor((Number(v) || 0) / 13))];
                  }).join("")) || "▁▂▃▂▁"}
                </span>
              </div>
              <span style={S.muted}>{sys.lip || "-"} · {sys.ping !== "--" ? `${sys.ping}ms` : "OFF"} · {sys.net || "↓0K ↑0K"}</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "5px 14px" }}>
              {[
                ["CPU", `${cpuPct}%`, cpuPct],
                ["GPU", `${gpuPct}%`, gpuPct],
                ["RAM", memTxt, Number(memPct) || 0],
                ["SSD", diskTxt, Number(diskPct) || 0],
              ].map(([lbl, val, pct]) => (
                <div key={lbl} style={S.statRow}>
                  <span style={S.statLbl}>{lbl}</span>
                  <span style={S.statBar}>{asciiBar(pct, 9)}</span>
                  <span style={S.statVal}>{val}</span>
                </div>
              ))}
            </div>
            <div style={S.metaStrip}>
              <span>SWAP <b style={{ color: "#f0f6fc" }}>{sys.swap || "0M"}</b></span>
              <span>LOAD <b style={{ color: "#4ade80" }}>{sys.load || "0.00"}</b></span>
              <span>CORES <b style={{ color: "#f0f6fc" }}>{sys.cores || "8"}C</b></span>
              <span>UP <b style={{ color: "#f0f6fc" }}>{sys.up || "--"}</b></span>
            </div>
            <div style={S.procList}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9.5px", color: "#4ade80", fontWeight: 700, marginBottom: "1px" }}>
                <span>PID · PROCESS</span>
                <span>CPU · MEM</span>
              </div>
              {procs.slice(0, 3).map((p, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: "10.5px", color: "#9da7b3" }}>
                  <span style={{ color: "#e6edf3", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "230px" }}>{p.pid ? `${p.pid} ` : ""}{p.cmd}</span>
                  <span style={{ fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", flexShrink: 0 }}>{p.cpu}% · {p.mem}%</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ ...panelStyle, flex: "0.72 1 0px" }}>
            <div style={S.pHead}>
              <div style={S.pLeft} onClick={() => run('open -a Terminal')}><span style={S.idx}>┌─[05]</span><span style={S.pTitle}>tty0</span></div>
              <div style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "10px" }}>
                <span style={{ color: "#79c0ff", cursor: "pointer" }} onClick={() => run('dscacheutil -flushcache && killall -HUP mDNSResponder 2>/dev/null')}>[DNS]</span>
                <span style={{ color: "#9da7b3", cursor: "pointer" }} onClick={() => run('printf "%s" "$(ipconfig getifaddr en0 2>/dev/null || echo 127.0.0.1)" | pbcopy')}>[IP]</span>
                <span style={{ color: "#9da7b3", cursor: "pointer" }} onClick={() => run('open "https://github.com/iamlxgan"')}>[GIT]</span>
                <span style={S.muted}>BAT {sys.chrg === "1" ? "AC:" : ""}{sys.batt || "--"}%</span>
              </div>
            </div>
            <div style={S.listBody}>
              {hist.slice(-2).reverse().map((h, i) => (
                <div key={`h-${i}`} style={S.lineRow}>
                  <span style={{ color: "#4ade80", fontWeight: 700 }}>~ $</span>
                  <span style={S.lineTxt}>{h}</span>
                </div>
              ))}
              {socks.slice(0, 2).map((s, i) => (
                <div key={`s-${i}`} style={S.lineRow}>
                  <span style={{ color: "#79c0ff", fontWeight: 700 }}>[TCP]</span>
                  <span style={S.lineTxt}>{s}</span>
                </div>
              ))}
              {bg.slice(0, 1).map((p, i) => (
                <div key={`p-${i}`} style={S.lineRow}>
                  <span style={{ color: "#9da7b3", fontWeight: 700 }}>[SYS]</span>
                  <span style={S.lineTxt}>{p}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* BOTTOM: TMUX STATUS BAR */}
        <div style={{ ...S.tmuxBar, background: dimMode ? "rgba(10, 14, 20, 0.74)" : "rgba(10, 14, 20, 0.94)", gridColumn: "1 / -1", gridRow: 3 }}>
          <div style={S.tmuxLeft}>
            <span style={{ ...S.tmuxSess, cursor: "pointer" }} onClick={() => run('open -a Terminal')}>iamlxgan@mac</span>
            <span style={S.tmuxAct} onClick={() => run('open -a Calendar')}>0:cal*</span>
            <span style={S.tmuxTab} onClick={() => run('open "https://iamlxgan.github.io/r770-shifts/?my=logan"')}>1:shifts</span>
            <span style={S.tmuxTab} onClick={() => run('open "https://weather.naver.com"')}>2:weather</span>
            <span style={S.tmuxTab} onClick={() => run('open "https://news.ycombinator.com"')}>3:tech.log</span>
            <span style={S.tmuxTab} onClick={() => run('open -a "Activity Monitor"')}>4:btop</span>
            <span style={S.tmuxTab} onClick={() => run('open -a Terminal')}>5:tty0</span>
            <span style={S.tmuxTab} onClick={() => run('open -a "Reminders"')}>6:rem</span>
            <span style={S.tmuxTab} onClick={() => run('open -a Finder')}>7:finder</span>
            <span style={S.tmuxTab} onClick={() => run('open "x-apple.systempreferences:"')}>8:settings</span>
            <span style={S.tmuxTab} onClick={() => run('open "https://www.apple.com/kr/"')}>9:apple</span>
          </div>
          <div style={S.tmuxRight}>
            <span style={{ color: "#79c0ff", fontSize: "10.5px", marginRight: "8px" }}>{todayShiftTxt}</span>
            <span style={{ color: "#4ade80" }}>●</span>
            <span>{tmuxTime}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export const render = (props) => <DashboardView {...props} />;

const S = {
  shell: { width: "100%", height: "100%", boxSizing: "border-box", fontWeight: 500 },
  grid: { display: "grid", gridTemplateColumns: "minmax(0, 1.55fr) minmax(0, 0.90fr)", gridTemplateRows: "minmax(0, 1.55fr) minmax(0, 1fr) 30px", gap: "14px", width: "100%", height: "100%" },
  colStack: { display: "flex", flexDirection: "column", gap: "14px", minHeight: 0, minWidth: 0 },
  panel: { background: "rgba(10, 14, 20, 0.92)", border: "1px solid rgba(74, 222, 128, 0.34)", borderRadius: "4px", padding: "12px 15px", boxShadow: "0 12px 32px rgba(0, 0, 0, 0.45)", display: "flex", flexDirection: "column", justifyContent: "space-between", overflow: "hidden", minHeight: 0, boxSizing: "border-box" },
  pHead: { display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid rgba(255,255,255,0.12)", paddingBottom: "5px", marginBottom: "6px", flexShrink: 0 },
  pLeft: { display: "flex", alignItems: "center", gap: "6px" },
  idx: { color: "#4ade80", fontWeight: 700, fontSize: "12px" },
  pTitle: { color: "#f0f6fc", fontWeight: 700, fontSize: "12px" },
  monthTxt: { color: "#e6edf3", fontSize: "11.5px", marginLeft: "4px", width: "116px", display: "inline-block", flexShrink: 0 },
  nav: { color: "#9da7b3", fontSize: "11.5px", cursor: "pointer", padding: "0 2px" },
  link: { color: "#9da7b3", fontSize: "11px", cursor: "pointer" },
  muted: { color: "#9da7b3", fontSize: "10.5px", flexShrink: 0 },
  calSplit: { display: "flex", gap: "14px", flex: 1, minHeight: 0 },
  calGridWrap: { flex: 1.38, display: "flex", flexDirection: "column", minHeight: 0 },
  dowRow: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", textAlign: "center", fontSize: "10px", color: "#9da7b3", paddingBottom: "3px" },
  wkRow: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", flex: 1, borderTop: "1px solid rgba(255,255,255,0.08)" },
  dayCell: { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start", cursor: "pointer", padding: "4px 0 2px" },
  dayBadge: { display: "inline-flex", alignItems: "center", gap: "2px", padding: "1px 6px", borderRadius: "2px" },
  famBg: { background: "rgba(74, 222, 128, 0.28)" },
  todayBg: { background: "#4ade80" },
  shiftBox: { display: "flex", flexDirection: "column", alignItems: "center", fontSize: "9.5px", lineHeight: 1.15, marginTop: "2px", minHeight: "22px" },
  rightCol: { flex: 0.92, borderLeft: "1px solid rgba(255,255,255,0.12)", paddingLeft: "12px", display: "flex", flexDirection: "column", minHeight: 0, overflow: "hidden" },
  halfCol: { flex: 1, display: "flex", flexDirection: "column", minHeight: 0, overflow: "hidden" },
  subHead: { display: "flex", justifyContent: "space-between", fontSize: "10.5px", color: "#4ade80", fontWeight: 700, marginBottom: "5px", flexShrink: 0 },
  halfList: { flex: 1, display: "flex", flexDirection: "column", gap: "5px", overflow: "hidden" },
  evRow: { display: "flex", alignItems: "center", gap: "6px", fontSize: "11px", cursor: "pointer", whiteSpace: "nowrap", overflow: "hidden" },
  evTitle: { color: "#f0f6fc", flex: 1, overflow: "hidden", textOverflow: "ellipsis" },
  cleanDiv: { borderTop: "1px dashed rgba(74, 222, 128, 0.38)", margin: "7px 0", flexShrink: 0 },
  techLine: { color: "rgba(74, 222, 128, 0.45)", overflow: "hidden", whiteSpace: "nowrap" },
  techTag: { color: "#4ade80", fontWeight: 700, cursor: "pointer", flexShrink: 0 },
  addBtn: { color: "#f0f6fc", fontWeight: 700, cursor: "pointer", flexShrink: 0, padding: "0 2px" },
  shiftCols: { display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "7px", flex: 1, minHeight: 0 },
  shiftDayBox: { background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.10)", borderRadius: "2px", padding: "6px 8px", display: "flex", flexDirection: "column", gap: "4px", overflow: "hidden" },
  shiftToday: { borderColor: "rgba(74, 222, 128, 0.55)", background: "rgba(74, 222, 128, 0.08)" },
  sdHead: { display: "flex", justifyContent: "space-between", fontSize: "11px", borderBottom: "1px solid rgba(255,255,255,0.08)", paddingBottom: "3px" },
  sdList: { display: "flex", flexDirection: "column", gap: "3px" },
  sdItem: { display: "flex", gap: "5px", fontSize: "11px", whiteSpace: "nowrap", overflow: "hidden" },
  listBody: { flex: 1, display: "flex", flexDirection: "column", gap: "4px", overflow: "hidden" },
  lineRow: { display: "flex", alignItems: "center", gap: "6px", fontSize: "11px", whiteSpace: "nowrap", overflow: "hidden", cursor: "pointer" },
  lineTxt: { color: "#f0f6fc", flex: 1, overflow: "hidden", textOverflow: "ellipsis" },
  statRow: { display: "flex", alignItems: "center", gap: "5px", fontSize: "10.5px" },
  statLbl: { color: "#9da7b3", width: "26px" },
  statBar: { color: "#4ade80", letterSpacing: "-0.5px" },
  statVal: { color: "#f0f6fc", marginLeft: "auto", fontVariantNumeric: "tabular-nums" },
  metaStrip: { display: "flex", justifyContent: "space-between", fontSize: "10px", color: "#9da7b3", borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: "4px" },
  procList: { display: "flex", flexDirection: "column", gap: "2px", borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: "4px" },
  tmuxBar: { height: "30px", background: "rgba(10, 14, 20, 0.94)", border: "1px solid rgba(74, 222, 128, 0.34)", borderRadius: "2px", padding: "0 12px", display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "11px" },
  tmuxLeft: { display: "flex", alignItems: "center", gap: "10px" },
  tmuxSess: { color: "#06080b", background: "#4ade80", padding: "1px 7px", fontWeight: 700 },
  tmuxAct: { color: "#4ade80", fontWeight: 700, cursor: "pointer" },
  tmuxTab: { color: "#9da7b3", cursor: "pointer" },
  tmuxRight: { display: "flex", alignItems: "center", gap: "6px", color: "#f0f6fc" },
};
