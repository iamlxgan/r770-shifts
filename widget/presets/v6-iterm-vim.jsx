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
MEMO_TXT=$(cat /tmp/r770-memo.txt 2>/dev/null | head -n 1 | tr '"' ' ')
POMO_END=$(cat /tmp/r770-pomo-end 2>/dev/null || echo 0)
POMO_REM=$((POMO_END - NOW_SEC))
[ "$POMO_REM" -lt 0 ] && POMO_REM=0
CMD_OUT=$(cat /tmp/r770-cmd-out 2>/dev/null | head -n 1 | tr '"' ' ')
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

printf '{"slow":%s,"localFam":%s,"off":%s,"remTab":"%s","rem":%s,"memo":"%s","pomo":%s,"cmdOut":"%s","sys":{"cpu":"%s","chist":"%s","cores":"%s","gpu":"%s","mem":"%s","disk":"%s","swap":"%s","batt":"%s","chrg":"%s","cycles":"%s","up":"%s","load":"%s","lip":"%s","ping":"%s","net":"%s","clk":"%s","ts":"%s"},"hist":%s,"socks":%s,"tops":%s,"bg":%s}' \
  "$SLOW_JSON" "$F_LOCAL" "$OFF" "$REM_TAB" "$REM_JSON" "$MEMO_TXT" "$POMO_REM" "$CMD_OUT" \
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

function editMemo(cur) {
  const safe = String(cur || "").replace(/'/g, "");
  run(`osascript -e 'tell application "System Events"' -e 'activate' -e 'set t to text returned of (display dialog "빠른 메모 (비우면 삭제)" default answer "${safe}" with title "Scratchpad" buttons {"취소", "저장"} default button "저장")' -e 'end tell' -e 'do shell script "printf %s " & quoted form of t & " > /tmp/r770-memo.txt"' 2>/dev/null`);
}

function togglePomo(remSec) {
  if (Number(remSec) > 0) {
    run('rm -f /tmp/r770-pomo-end');
  } else {
    run('echo $(( $(date +%s) + 1500 )) > /tmp/r770-pomo-end');
  }
}

function runPromptCmd() {
  run(`osascript -e 'tell application "System Events"' -e 'activate' -e 'set res to display dialog "터미널 명령어 실행 (비우면 Terminal 열기)" default answer "" with title "iamlxgan@MacBook" buttons {"취소", "Terminal 열기", "실행"} default button "실행"' -e 'end tell' -e 'set btn to button returned of res' -e 'set c to text returned of res' -e 'if btn is "Terminal 열기" or c is "" then' -e 'tell application "Terminal" to activate' -e 'else' -e 'set out to do shell script c & " 2>&1 | head -n 1"' -e 'do shell script "printf %s " & quoted form of out & " > /tmp/r770-cmd-out"' -e 'end if' 2>/dev/null`);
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
  const [feedFilter, setFeedFilter] = React.useState("TOP5");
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

  const filteredFeed = (() => {
    if (feedFilter === "TOP5") {
      const pick = (tag, n) => feed.filter((f) => (tag === "HN" ? String(f.tag || "").startsWith("HN") : f.tag === tag)).slice(0, n);
      return [...pick("HN", 2), ...pick("APPLE", 1), ...pick("KR", 1), ...pick("COMM", 1)];
    }
    return feed.filter((f) => (feedFilter === "HN" ? String(f.tag || "").startsWith("HN") : f.tag === feedFilter));
  })();
  const cpuHistArr = String(sys.chist || "").split(",").filter(Boolean).map(Number);
  const todayCouple = coupleForDay(todayKey);
  const todayShiftTxt = todayCouple.length
    ? todayCouple.map((p) => `${p.color === "#79c0ff" ? "L" : "R"}:${p.label}`).join(" · ")
    : "TODAY: OFF";
  const winBg = dimMode ? "rgba(28, 28, 30, 0.80)" : "rgba(30, 30, 32, 0.95)";
  const rightBg = dimMode ? "rgba(18, 18, 20, 0.82)" : "rgba(20, 20, 22, 0.96)";

  return (
    <div style={{ ...S.win, background: winBg }}>
      <style>{`@keyframes r770blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }`}</style>
      {/* macOS iTerm2 Title Bar */}
      <div style={S.titleBar}>
        <div style={S.lights}>
          <span style={{ ...S.dot, background: "#ff5f56" }} />
          <span style={{ ...S.dot, background: "#ffbd2e" }} />
          <span style={{ ...S.dot, background: "#27c93f" }} />
        </div>
        <div style={S.winTitle}>-zsh — iamlxgan@mac</div>
        <div style={{ ...S.titleRight, width: "auto", alignItems: "center" }}>
          <span style={{ color: "#8e8e93", fontSize: "10.5px" }}>{pad(now.getMonth() + 1)}/{pad(now.getDate())} {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][now.getDay()]} {pad(now.getHours())}:{pad(now.getMinutes())}</span>
          <span style={{ cursor: "pointer", color: dimMode ? "#99c794" : "#8e8e93" }} onClick={() => setDimMode((d) => !d)}>[dim]</span>
          <span style={{ color: "#8e8e93", cursor: "pointer" }} onClick={() => run('open -a Terminal')}>⌘3</span>
        </div>
      </div>

      {/* iTerm2 Tab Bar */}
      <div style={S.tabBar}>
        <div style={S.tabActive} onClick={() => run('open -a Calendar')}>
          <span style={{ color: "#8e8e93" }}>×</span>
          <span>vim · schedule.c</span>
        </div>
        <div style={S.tabInactive} onClick={() => run('open -a Terminal')}>
          <span style={{ color: "#636366" }}>×</span>
          <span>-zsh · r770-live</span>
        </div>
      </div>

      {/* Split Panes */}
      <div style={S.panes}>
        {/* LEFT PANE: VIM EDITOR (CALENDAR + C-STRUCT SCHEDULE & REMINDERS) */}
        <div style={S.leftPane}>
          {/* Simple Calendar Header */}
          <div style={S.calHead}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={S.cmt}>/*</span>
              <span style={S.vimMonth}>{MONTHS_EN[month].slice(0, 3).toUpperCase()} {year}</span>
              <span style={S.cmt}>*/</span>
              <span style={S.navBtn} onClick={() => setMonthOffset((m) => m - 1)}>[&lt;]</span>
              <span style={S.navBtn} onClick={() => setMonthOffset((m) => m + 1)}>[&gt;]</span>
              <span style={S.navBtn} onClick={() => { setMonthOffset(0); reloadDash(); }}>[sync]</span>
            </div>
            <span style={S.linkTxt} onClick={() => run('open "https://iamlxgan.github.io/r770-shifts/?my=logan"')}>"my-shift" ↗</span>
          </div>

          {/* Simple Minimal Calendar Grid */}
          <div style={S.calGrid}>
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
                    <div key={c} style={{ ...S.dayCell, ...(isToday ? S.todayCell : {}) }} onClick={() => openCalDate(year, month, day)}>
                      <div style={{ ...S.dayNumRow, ...(fam ? S.famMark : {}), ...(isToday ? S.todayMark : {}) }}>
                        <span style={{ color: isToday ? "#1e1e20" : "#d8dee9", fontWeight: isToday ? 700 : 500 }}>{day}</span>
                        {dt.todo && <span style={{ width: "3px", height: "3px", borderRadius: "50%", background: "#99c794" }} />}
                        {dt.blog && <span style={{ width: "3px", height: "3px", borderRadius: "50%", background: "#f99157" }} />}
                      </div>
                      <div style={S.shiftMini}>
                        {pairs.map((p, idx) => (
                          <span key={idx} style={{ color: p.color === "#79c0ff" ? "#6699cc" : "#ec5f67" }}>{p.label}</span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* C-Struct Style Upcoming Events */}
          <div style={S.codeBlock}>
            <div style={S.codeLine}><span style={S.ln}> 1</span><span style={S.cmt}>/* upcoming_schedule */</span></div>
            <div style={S.codeLine}><span style={S.ln}> 2</span><span><span style={S.kw}>struct</span> <span style={S.tp}>event</span> fam[] = &#123;</span></div>
            {upcomingEvents.length === 0 ? (
              <div style={S.codeLine}><span style={S.ln}> 3</span><span style={S.cmt}>    /* no upcoming events */</span></div>
            ) : (
              upcomingEvents.slice(0, 4).map((ev, i) => {
                const dDiff = Math.round((new Date(ev.start + "T00:00:00") - new Date(todayKey + "T00:00:00")) / 86400000);
                const isBlog = ev.type === "blog";
                const dTag = isBlog ? "BLOG" : dDiff === 0 ? "D-DAY" : dDiff > 0 ? `D-${dDiff}` : "RUN";
                return (
                  <div key={i} style={S.codeRow} onClick={() => run('open -a Calendar')}>
                    <span style={S.ln}>{String(i + 3).padStart(2, " ")}</span>
                    <span style={{ color: isBlog ? "#f99157" : dDiff <= 1 ? "#99c794" : "#5fb3b3", minWidth: "52px", flexShrink: 0 }}>{"  "}{dTag},</span>
                    <span style={S.codeStr}>"{ev.title}"</span>
                    <span style={S.cmt}>{ev.start.slice(5)}</span>
                  </div>
                );
              })
            )}
            <div style={S.codeLine}><span style={S.ln}>{String(Math.max(1, upcomingEvents.slice(0, 4).length) + 3).padStart(2, " ")}</span><span>&#125;;</span></div>
          </div>

          {/* C-Struct Style Reminders */}
          <div style={{ ...S.codeBlock, marginTop: "6px", flex: 1 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={S.ln}> 8</span>
                <span style={S.cmt}>/* reminders */</span>
                <span style={{ cursor: "pointer", color: remTab === "todo" ? "#99c794" : "#6b7280", fontWeight: 700 }} onClick={() => setRemTab("todo")}>
                  {remTab === "todo" ? `[To Do(${todoCnt})]` : `To Do(${todoCnt})`}
                </span>
                <span style={{ cursor: "pointer", color: remTab === "personal" ? "#99c794" : "#6b7280", fontWeight: 700 }} onClick={() => setRemTab("personal")}>
                  {remTab === "personal" ? `[Personal(${personalCnt})]` : `Personal(${personalCnt})`}
                </span>
              </div>
              <span style={{ color: "#5fb3b3", cursor: "pointer" }} onClick={() => addReminder(remTab === "personal" ? "To Do Personal" : "To Do")}>[+ add]</span>
            </div>
            <div style={S.codeLine}><span style={S.ln}> 9</span><span><span style={S.kw}>enum</span> <span style={S.tp}>todo</span> items[] = &#123;</span></div>
            {remList.length === 0 ? (
              <div style={S.codeLine}><span style={S.ln}>10</span><span style={S.cmt}>    /* all tasks clear */</span></div>
            ) : (
              remList.slice(0, 4).map((r, i) => (
                <div key={r.id || i} style={S.codeRow} onClick={() => r.id && completeReminder(r.id)}>
                  <span style={S.ln}>{i + 10}</span>
                  <span style={{ color: "#99c794", flexShrink: 0 }}>{"  "}[ ],</span>
                  <span style={S.codeStr}>"{r.name}"</span>
                  {r.dueStr && <span style={S.cmt}>{r.dueStr}</span>}
                </div>
              ))
            )}
            <div style={S.codeLine}><span style={S.ln}>{Math.max(1, remList.slice(0, 4).length) + 10}</span><span>&#125;;</span></div>
          </div>

          {/* Vim Status Bar */}
          <div style={S.vimBar}>
            <span>1 schedule.c</span>
            <span>{year}/{pad(month + 1)}/{pad(now.getDate())} · {todayShiftTxt}</span>
            <span>(-1 )</span>
          </div>
        </div>

        {/* RIGHT PANE: -ZSH COMPILER / TERMINAL LOG STREAM */}
        <div style={{ ...S.rightPane, background: rightBg }}>
          {/* Weather & Quick Links as compiler note */}
          <div style={S.termSec}>
            <div style={S.termLine}>
              <span style={S.termFile}>weather.c:1:1:</span>{" "}
              <span style={S.termNote}>note:</span>{" "}
              <span style={{ color: "#d8dee9", fontWeight: 700 }}>{slow.city || "HANAM"} {curW.temp_C || "--"}°C</span>{" "}
              <span style={{ color: "#8e8e93" }}>(L:{dayW.mintempC || "--"}° H:{dayW.maxtempC || "--"}° PM2.5:{pm25 !== null ? pm25 : "--"} {pmLabel})</span>
            </div>
            <div style={S.termSubLinks}>
              <span style={{ color: "#5fb3b3", cursor: "pointer" }} onClick={() => run('open "https://www.apple.com/kr/"')}>apple.com</span>
              <span style={{ color: "#5fb3b3", cursor: "pointer" }} onClick={() => run('open "https://www.apple.com/kr/newsroom/"')}>newsroom</span>
              <span style={{ color: "#5fb3b3", cursor: "pointer" }} onClick={() => run('open "https://cafe.naver.com/appleiphone"')}>asamo</span>
              <span style={{ color: "#5fb3b3", cursor: "pointer" }} onClick={() => run('open "https://github.com/iamlxgan"')}>github</span>
              <span style={{ color: "#99c794", marginLeft: "auto" }}>^~~~</span>
            </div>
          </div>

          {/* 5-Day Roster as terminal log lines */}
          <div style={S.termSec}>
            <div style={S.termLine}>
              <span style={S.termFile}>./shifts.log:</span>{" "}
              <span style={S.termNote}>note:</span>{" "}
              <span style={{ color: "#8e8e93" }}>5-day roster (R770 Hanam)</span>
            </div>
            {shiftDays.map((sd, idx) => (
              <div key={idx} style={S.termLine}>
                <span style={{ color: idx === 0 ? "#99c794" : "#8e8e93", fontWeight: 700, display: "inline-block", width: "48px" }}>
                  {sd.dow} {pad(sd.dateNum)}
                </span>
                {sd.list.length === 0 ? (
                  <span style={{ color: "#636366" }}>TIME AWAY / OFF</span>
                ) : (
                  <span style={{ color: "#d8dee9" }}>
                    {sd.list.slice(0, 6).map((it, j) => {
                      const lowN = String(it.name || "").toLowerCase();
                      const c = lowN === "logan" ? "#6699cc" : lowN === "lilly" ? "#ec5f67" : "#a7adba";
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

          {/* Tech Feed as compiler warnings/notes (Top 5) */}
          <div style={S.termSec}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "3px" }}>
              <div>
                <span style={S.termFile}>tech.c:</span>{" "}
                <span style={S.termWarn}>warning:</span>{" "}
                <span style={{ color: "#8e8e93" }}>top 5</span>
              </div>
              <div style={{ display: "flex", gap: "6px", fontSize: "11px" }}>
                {["TOP5", "APPLE", "HN", "KR", "COMM"].map((tf) => (
                  <span key={tf} style={{ cursor: "pointer", color: feedFilter === tf ? "#99c794" : "#636366", fontWeight: 700 }} onClick={() => setFeedFilter(tf)}>[{tf}]</span>
                ))}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "3px", overflow: "hidden" }}>
              {filteredFeed.slice(0, 5).map((f, i) => (
                <div key={i} style={{ ...S.termLine, cursor: "pointer" }} onClick={() => f.url && run(`open "${f.url.replace(/"/g, '\"')}"`)}>
                  <span style={{ color: f.tag === "APPLE" ? "#6699cc" : f.tag === "KR" ? "#f99157" : f.tag === "COMM" ? "#c594c5" : "#99c794", minWidth: "78px", display: "inline-block" }}>[{f.tag}]</span>
                  <span style={{ color: "#d8dee9" }}>{f.title}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Expanded btop + live CPU SVG graph */}
          <div style={{ ...S.termSec, flex: 1, justifyContent: "space-between", minHeight: 0 }} onClick={() => run('open -a "Activity Monitor"')}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <span style={S.termFile}>btop.c:</span>{" "}
                <span style={S.termNote}>note:</span>{" "}
                <span style={{ color: "#8e8e93" }}>{sys.lip || "-"} · {sys.ping !== "--" ? `${sys.ping}ms` : "OFF"} · {sys.net || "↓0K ↑0K"} · BAT {sys.batt || "--"}%</span>
              </div>
              <SparkSvg arr={cpuHistArr.length >= 2 ? cpuHistArr : [10, 22, 18, 28, cpuPct]} up={cpuPct < 70} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px 14px", fontSize: "11.5px", margin: "4px 0" }}>
              {[
                ["CPU", `${cpuPct}%`, cpuPct, "#99c794"],
                ["GPU", `${gpuPct}%`, gpuPct, "#5fb3b3"],
                ["RAM", memTxt, Number(memPct) || 0, "#6699cc"],
                ["SSD", diskTxt, Number(diskPct) || 0, "#fac863"],
              ].map(([lbl, val, pct, col]) => (
                <div key={lbl} style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <span style={{ color: "#8e8e93", width: "28px" }}>{lbl}</span>
                  <span style={{ color: col, letterSpacing: "-0.5px" }}>{asciiBar(pct, 10)}</span>
                  <span style={{ color: "#d8dee9", marginLeft: "auto", fontVariantNumeric: "tabular-nums" }}>{val}</span>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10.5px", color: "#8e8e93" }}>
              <span>SWAP {sys.swap || "0M"}</span>
              <span>LOAD <b style={{ color: "#99c794" }}>{sys.load || "0.00"}</b></span>
              <span>CORES {sys.cores || "8"}C</span>
              <span>UP {sys.up || "--"}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "2px", borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "4px" }}>
              {procs.slice(0, 3).map((p, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#8e8e93" }}>
                  <span style={{ color: "#d8dee9", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "240px" }}>{p.pid} {p.cmd}</span>
                  <span style={{ fontVariantNumeric: "tabular-nums" }}>{p.cpu}% · {p.mem}%</span>
                </div>
              ))}
            </div>
          </div>

          {/* Terminal-style ~/bin app launcher + memo/cmd/pomo + prompt */}
          <div style={{ display: "flex", flexDirection: "column", gap: "3px", flexShrink: 0 }}>
            {root.memo && (
              <div style={{ ...S.termLine, color: "#fac863", fontSize: "11px", cursor: "pointer" }} onClick={() => editMemo(root.memo)}>
                # memo: {root.memo}
              </div>
            )}
            {root.cmdOut && (
              <div style={{ ...S.termLine, color: "#5fb3b3", fontSize: "11px" }}>
                &gt; {root.cmdOut}
              </div>
            )}
            <div style={{ display: "flex", alignItems: "center", gap: "9px", fontSize: "11px", flexWrap: "nowrap", overflow: "hidden" }}>
              <span style={{ color: "#6b7280" }}>~/bin:</span>
              <span style={{ color: "#c594c5", cursor: "pointer", fontWeight: 700 }} onClick={() => run('open -a Siri')}>./siri</span>
              <span style={{ color: "#99c794", cursor: "pointer", fontWeight: 700 }} onClick={() => run('open -a "피클" 2>/dev/null || open -a "Pickle"')}>./pickle</span>
              <span style={{ color: "#5fb3b3", cursor: "pointer" }} onClick={() => run('open -a Finder')}>./finder</span>
              <span style={{ color: "#5fb3b3", cursor: "pointer" }} onClick={() => run('open "x-apple.systempreferences:"')}>./settings</span>
              <span style={{ color: "#fac863", cursor: "pointer" }} onClick={() => editMemo(root.memo)}>./memo</span>
              <span style={{ color: Number(root.pomo) > 0 ? "#ec5f67" : "#8e8e93", cursor: "pointer", marginLeft: "auto", fontVariantNumeric: "tabular-nums" }} onClick={() => togglePomo(root.pomo)}>
                [{Number(root.pomo) > 0 ? `${pad(Math.floor(Number(root.pomo) / 60))}:${pad(Number(root.pomo) % 60)}` : "25:00"}]
              </span>
            </div>
            <div style={S.promptLine} onClick={runPromptCmd}>
              <span style={{ color: "#99c794", fontWeight: 700 }}>iamlxgan@MacBook</span>
              <span style={{ color: "#d8dee9" }}>:/Users/iamlxgan/r770% </span>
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
  titleBar: { height: "26px", background: "#2d2d2f", borderBottom: "1px solid #1b1b1d", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 12px", flexShrink: 0 },
  lights: { display: "flex", gap: "7px", alignItems: "center", width: "60px" },
  dot: { width: "11px", height: "11px", borderRadius: "50%", display: "inline-block" },
  winTitle: { color: "#b5b5b8", fontSize: "11.5px", fontWeight: 600 },
  titleRight: { display: "flex", gap: "10px", fontSize: "11px", width: "60px", justifyContent: "flex-end" },
  tabBar: { height: "24px", background: "#232325", borderBottom: "1px solid #141416", display: "flex", fontSize: "11px", flexShrink: 0 },
  tabActive: { flex: 1, background: "#1e1e20", color: "#d8dee9", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", borderRight: "1px solid #38383a", cursor: "pointer" },
  tabInactive: { flex: 1, background: "#2a2a2c", color: "#8e8e93", display: "flex", alignItems: "center", justifyContent: "center", gap: "6px", cursor: "pointer" },
  panes: { flex: 1, display: "flex", minHeight: 0 },
  leftPane: { width: "51%", display: "flex", flexDirection: "column", borderRight: "1px solid #38383a", padding: "10px 14px 0", boxSizing: "border-box", minHeight: 0 },
  rightPane: { width: "49%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "10px 14px 8px", boxSizing: "border-box", minHeight: 0, gap: "8px" },
  calHead: { display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12.5px", marginBottom: "6px", flexShrink: 0 },
  cmt: { color: "#6b7280", fontSize: "11.5px" },
  kw: { color: "#c594c5" },
  tp: { color: "#fac863" },
  vimMonth: { color: "#d8dee9", fontWeight: 700, width: "74px", display: "inline-block" },
  navBtn: { color: "#8e8e93", cursor: "pointer" },
  linkTxt: { color: "#99c794", cursor: "pointer", fontSize: "12px" },
  calGrid: { display: "flex", flexDirection: "column", flex: 1.25, minHeight: 0, marginBottom: "8px" },
  dowRow: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", textAlign: "center", fontSize: "10.5px", color: "#6b7280", paddingBottom: "3px" },
  wkRow: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", flex: 1, borderTop: "1px solid rgba(255,255,255,0.06)" },
  dayCell: { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start", padding: "2px 0", cursor: "pointer" },
  todayCell: { border: "1px solid rgba(153, 199, 148, 0.45)", borderRadius: "2px", background: "rgba(153, 199, 148, 0.06)" },
  dayNumRow: { display: "inline-flex", alignItems: "center", gap: "2px", padding: "0 5px", borderRadius: "2px", fontSize: "12px" },
  famMark: { background: "rgba(153, 199, 148, 0.22)" },
  todayMark: { background: "#99c794" },
  shiftMini: { display: "flex", flexDirection: "column", alignItems: "center", fontSize: "10px", lineHeight: 1.15, marginTop: "1px" },
  codeBlock: { fontSize: "12px", lineHeight: 1.42, borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: "6px", overflow: "hidden" },
  codeLine: { display: "flex", alignItems: "center", gap: "6px" },
  ln: { color: "#4b5263", fontSize: "10.5px", width: "16px", textAlign: "right", flexShrink: 0, userSelect: "none" },
  codeRow: { display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", whiteSpace: "nowrap", overflow: "hidden" },
  codeStr: { color: "#99c794", flex: 1, overflow: "hidden", textOverflow: "ellipsis" },
  vimBar: { margin: "4px -14px 0", height: "22px", background: "#c5c8c6", color: "#1d1f21", fontSize: "11.5px", fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 10px", flexShrink: 0 },
  termSec: { display: "flex", flexDirection: "column", gap: "2px", fontSize: "12px", lineHeight: 1.4, borderBottom: "1px solid rgba(255,255,255,0.06)", paddingBottom: "6px" },
  termLine: { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: "#d8dee9" },
  termFile: { color: "#d8dee9", fontWeight: 700 },
  termNote: { color: "#5fb3b3", fontWeight: 700 },
  termWarn: { color: "#fac863", fontWeight: 700 },
  termSubLinks: { display: "flex", gap: "12px", paddingLeft: "12px", fontSize: "11.5px", marginTop: "1px" },
  promptLine: { display: "flex", alignItems: "center", fontSize: "12.5px", paddingTop: "2px", cursor: "pointer", flexShrink: 0 },
  cursor: { display: "inline-block", width: "7px", height: "13px", background: "#d8dee9", marginLeft: "2px", animation: "r770blink 1.1s infinite" },
};
