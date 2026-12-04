import { run } from "uebersicht";

export const command = `
SLOW_CACHE="/tmp/r770-dash-slow.json"
SLOW_TMP="/tmp/r770-dash-slow.tmp"
NOW_SEC=$(date +%s)
NEED_SLOW=1
if [ -f "$SLOW_CACHE" ]; then
  MOD_SEC=$(stat -f %m "$SLOW_CACHE" 2>/dev/null || echo 0)
  DIFF=$((NOW_SEC - MOD_SEC))
  if [ "$DIFF" -lt 180 ] && [ -s "$SLOW_CACHE" ]; then
    NEED_SLOW=0
  fi
fi

if [ "$NEED_SLOW" -eq 1 ]; then
  (
    MKT_DIR="/tmp/r770-mkt"
    mkdir -p "$MKT_DIR"
    for sym in AAPL TSLA NVDA 005930.KS 000660.KS KRW=X; do
      curl -sf -m 4 -A "Mozilla/5.0" "https://query1.finance.yahoo.com/v8/finance/chart/$sym?interval=1d&range=1mo" > "$MKT_DIR/$sym.json" 2>/dev/null &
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
    function fetchStr(url) {
      try {
        var nsUrl = $.NSURL.URLWithString(url);
        var data = $.NSData.dataWithContentsOfURL(nsUrl);
        if (!data) return "";
        return $.NSString.alloc.initWithDataEncoding(data, $.NSUTF8StringEncoding).js;
      } catch (e) { return ""; }
    }
    function fetchJson(url, fb) {
      try { var s = fetchStr(url); return s ? JSON.parse(s) : fb; } catch (e) { return fb; }
    }
    function decodeHtml(s) {
      return String(s || "")
        .replace(/&#039;|&#39;|&apos;/g, "\\x27")
        .replace(/&quot;/g, "\\"")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">");
    }
    var shifts = fetchJson("https://textdb.dev/api/data/4d0e3219-99c9-44c5-b3db-1ef72b88de12", {});
    var prefs = fetchJson("https://textdb.dev/api/data/86c4483f-52fc-4b2e-9254-b4c665ac32d0", {});
    var fam = fetchJson("https://textdb.dev/api/data/3fb19d8e-6756-4655-9827-39c0c27c7da9", {});
    var fast = fetchJson("https://textdb.dev/api/data/4ccae21c-6cb1-453f-aa64-637a3b1152e6", {});
    var wttr = fetchJson("https://wttr.in/Hanam?format=j1", null);
    var aq = fetchJson("https://air-quality-api.open-meteo.com/v1/air-quality?latitude=37.5393&longitude=127.2148&current=pm2_5", null);
    var tickers = [
      ["AAPL", "AAPL", "$"],
      ["TSLA", "TSLA", "$"],
      ["NVDA", "NVDA", "$"],
      ["005930.KS", "005930.KS", "₩"],
      ["000660.KS", "000660.KS", "₩"],
      ["KRW=X", "USD/KRW", "₩"]
    ];
    var markets = [];
    tickers.forEach(function(tk) {
      try {
        var raw = readLocal("/tmp/r770-mkt/" + tk[0] + ".json");
        if (!raw) return;
        var j = JSON.parse(raw);
        var res0 = j.chart && j.chart.result && j.chart.result[0];
        var m = res0 && res0.meta;
        var closes = (res0 && res0.indicators && res0.indicators.quote && res0.indicators.quote[0] && res0.indicators.quote[0].close) || [];
        closes = closes.filter(function(v) { return typeof v === "number" && isFinite(v); });
        if (m && m.regularMarketPrice) {
          var p = Number(m.regularMarketPrice);
          var prev = closes.length >= 2 ? closes[closes.length - 2] : Number(m.chartPreviousClose || p);
          var chg = prev ? ((p - prev) / prev) * 100 : 0;
          markets.push({ sym: tk[0], name: tk[1], cur: tk[2], price: p, chg: chg, hist: closes.slice(-14) });
        }
      } catch (e) {}
    });
    var feed = [];
    try {
      var rss = fetchStr("https://feeds.macrumors.com/MacRumors-All");
      rss.split("<item>").slice(1, 4).forEach(function(it) {
        var t = (it.match(/<title><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/title>/) || it.match(/<title>([\\s\\S]*?)<\\/title>/) || [])[1] || "";
        var l = (it.match(/<link>([\\s\\S]*?)<\\/link>/) || [])[1] || "";
        t = decodeHtml(t.replace(/<[^>]+>/g, "").replace(/\\s+/g, " ").trim());
        if (t) feed.push({ tag: "APPLE", title: t, url: l.trim() });
      });
    } catch (e) {}
    try {
      var ids = fetchJson("https://hacker-news.firebaseio.com/v0/topstories.json", []).slice(0, 3);
      ids.forEach(function(id) {
        var obj = fetchJson("https://hacker-news.firebaseio.com/v0/item/" + id + ".json", null);
        if (obj && obj.title) feed.push({ tag: "HN " + (obj.score ? "▲" + obj.score : ""), title: decodeHtml(obj.title), url: obj.url || ("https://news.ycombinator.com/item?id=" + id) });
      });
    } catch (e) {}
    try {
      var yna = fetchStr("https://www.yna.co.kr/rss/news.xml");
      yna.split("<item>").slice(1, 4).forEach(function(it) {
        var t = (it.match(/<title><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/title>/) || it.match(/<title>([\\s\\S]*?)<\\/title>/) || [])[1] || "";
        var l = (it.match(/<link>([\\s\\S]*?)<\\/link>/) || [])[1] || "";
        t = decodeHtml(t.replace(/<[^>]+>/g, "").replace(/\\s+/g, " ").trim());
        if (t) feed.push({ tag: "KR", title: t, url: l.trim() });
      });
    } catch (e) {}
    JSON.stringify({ shifts: shifts, prefs: prefs, fam: fam, fast: fast, wttr: wttr, aq: aq, markets: markets, feed: feed });
    ' > "$SLOW_TMP" 2>/dev/null && mv "$SLOW_TMP" "$SLOW_CACHE"
  ) >/dev/null 2>&1 &
fi

SLOW_JSON=$(cat "$SLOW_CACHE" 2>/dev/null || echo "{}")
LOCAL_F="$HOME/Library/Application Support/Übersicht/family.json"
F_LOCAL=$([ -f "$LOCAL_F" ] && cat "$LOCAL_F" || echo "{}")
OFF=$(cat /tmp/r770-cal-offset 2>/dev/null || echo "0")

REM_JSON=$(osascript -l JavaScript -e '
var app = Application("Reminders");
var out = [];
try {
  var lists = app.lists();
  for (var i = 0; i < lists.length; i++) {
    var l = lists[i]; var lname = l.name();
    var items = l.reminders.whose({ completed: false })();
    for (var j = 0; j < items.length; j++) {
      var r = items[j]; var d = null;
      try { d = r.dueDate(); } catch (e) {}
      out.push({
        id: r.id(), name: r.name(), list: lname,
        dueTs: d ? d.getTime() : 9999999999999,
        dueStr: d ? (String(d.getMonth() + 1).padStart(2, "0") + "/" + String(d.getDate()).padStart(2, "0")) : ""
      });
    }
  }
  out.sort(function(a, b) { return a.dueTs - b.dueTs; });
} catch (e) {}
JSON.stringify({ total: out.length, items: out.slice(0, 5) });
' 2>/dev/null || echo '{"total":0,"items":[]}')

CORES=$(sysctl -n hw.ncpu 2>/dev/null || echo 8)
CPU=$(ps -A -o %cpu= 2>/dev/null | awk -v c="$CORES" '{s+=$1} END {printf "%.0f", s/c}')
GPU=$(ioreg -r -d 1 -w 0 -c "IOAccelerator" 2>/dev/null | tr ',' '\n' | grep '"Device Utilization %"' | head -n1 | awk -F= '{print $2}' | tr -d ' ')
[ -z "$GPU" ] && GPU="0"
TOTAL_MEM=$(sysctl -n hw.memsize 2>/dev/null)
MEM_INFO=$(vm_stat 2>/dev/null | awk -v total="$TOTAL_MEM" '/page size of/{ps=$(NF-1)} /Pages active:/{gsub(/\./,"",$NF);a=$NF} /Pages wired down:/{gsub(/\./,"",$NF);w=$NF} /Pages occupied by compressor:/{gsub(/\./,"",$NF);c=$NF} END{used=(a+w+c)*ps/1073741824; tot=total/1073741824; pct=(tot>0)?(used/tot*100):0; printf "%.1f/%.0fG|%.0f", used, tot, pct}')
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
TOPS=$(ps -Arco pcpu=,comm= -r 2>/dev/null | head -n 4 | osascript -l JavaScript -e '
ObjC.import("Foundation");
var fh = $.NSFileHandle.fileHandleWithStandardInput;
var d = fh.readDataToEndOfFile;
var s = $.NSString.alloc.initWithDataEncoding(d, $.NSUTF8StringEncoding).js || "";
JSON.stringify(s.split("\\n").map(function(x){return x.trim();}).filter(Boolean));
' 2>/dev/null || echo "[]")

[ -z "$SLOW_JSON" ] && SLOW_JSON="{}"
[ -z "$F_LOCAL" ] && F_LOCAL="{}"
[ -z "$OFF" ] && OFF="0"
[ -z "$REM_JSON" ] && REM_JSON='{"total":0,"items":[]}'
[ -z "$HIST" ] && HIST="[]"
[ -z "$SOCKS" ] && SOCKS="[]"
[ -z "$TOPS" ] && TOPS="[]"
[ -z "$BGPROCS" ] && BGPROCS="[]"

printf '{"slow":%s,"localFam":%s,"off":%s,"rem":%s,"sys":{"cpu":"%s","gpu":"%s","mem":"%s","disk":"%s","swap":"%s","batt":"%s","chrg":"%s","cycles":"%s","up":"%s","load":"%s","lip":"%s","ping":"%s","clk":"%s","ts":"%s"},"hist":%s,"socks":%s,"tops":%s,"bg":%s}' \
  "$SLOW_JSON" "$F_LOCAL" "$OFF" "$REM_JSON" \
  "$CPU" "$GPU" "$MEM_INFO" "$DISK_INFO" "$SWAP" "$BATT" "$CHRG" "$CYCLES" "$UP" "$LOAD" "$LIP" "$PING" "$NOW_CLK" "$TS" \
  "$HIST" "$SOCKS" "$TOPS" "$BGPROCS"
`;

export const refreshFrequency = 5000;

export const className = `
  position: fixed;
  top: 28px;
  left: 16px;
  right: 16px;
  bottom: 82px;
  pointer-events: none;
  font-family: "SF Mono", "JetBrains Mono", Menlo, Monaco, "Courier New", monospace;
  color: #f1f5f9;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

const DAYS_EN = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DOW_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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
  run('rm -f /tmp/r770-dash-slow.json && touch "$HOME/Library/Application Support/Übersicht/widgets/r770-dashboard.jsx"');
}

function completeReminder(id) {
  const safeId = String(id).replace(/'/g, "'\\''");
  run(`osascript -l JavaScript -e 'Application("Reminders").reminders.byId("${safeId}").completed = true;' 2>/dev/null; touch "$HOME/Library/Application Support/Übersicht/widgets/r770-dashboard.jsx"`);
}

function addReminder() {
  run(`osascript -e 'tell application "System Events"' -e 'activate' -e 'set t to text returned of (display dialog "새 미리알림 (To Do)" default answer "" with title "Reminders" buttons {"취소", "추가"} default button "추가")' -e 'end tell' -e 'if t is not "" then' -e 'tell application "Reminders"' -e 'try' -e 'tell list "To Do" to make new reminder with properties {name:t}' -e 'on error' -e 'try' -e 'tell default list to make new reminder with properties {name:t}' -e 'on error' -e 'tell list 1 to make new reminder with properties {name:t}' -e 'end try' -e 'end try' -e 'end tell' -e 'end if' 2>/dev/null && sleep 0.3 && touch "$HOME/Library/Application Support/Übersicht/widgets/r770-dashboard.jsx"`);
}

function openCalDate(y, m, d) {
  const sec = Math.floor((new Date(y, m, d, 9, 0, 0).getTime() - new Date(2001, 0, 1, 0, 0, 0).getTime()) / 1000);
  run(`open "calshow:${sec}"`);
}

let lastGoodRoot = null;

export const render = ({ output, error }) => {
  if (error) {
    return (
      <div style={{ padding: "16px", background: "rgba(15,19,28,0.92)", color: "#ff8a80", borderRadius: "14px", border: "1px solid #ff8a80", fontSize: "12px", pointerEvents: "auto" }}>
        ERR: {String(error)}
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
      root = { ...lastGoodRoot, ...parsed, slow: (parsed && parsed.slow && parsed.slow.shifts) ? parsed.slow : lastGoodRoot.slow };
    } else {
      root = parsed || {};
    }
  } catch (e) {
    if (lastGoodRoot) root = lastGoodRoot;
  }

  const slow = root.slow || {};
  const shiftsObj = (slow.shifts && slow.shifts.shifts) || {};
  const prefs = slow.prefs || {};
  const famObj = { ...(slow.fam || {}), ...(root.localFam || {}) };
  const rem = root.rem || { total: 0, items: [] };
  const sys = root.sys || {};
  const fast = slow.fast || {};
  const wttr = slow.wttr || {};
  const aq = slow.aq || {};
  const stocks = Array.isArray(slow.markets) ? slow.markets : [];
  const feed = Array.isArray(slow.feed) ? slow.feed : [];
  const hist = Array.isArray(root.hist) ? root.hist : [];
  const socks = Array.isArray(root.socks) ? root.socks : [];
  const bg = Array.isArray(root.bg) ? root.bg : [];
  const monthOffset = Number(root.off || 0) || 0;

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

  function dayShifts(dk) {
    const dayMap = shiftsObj[dk] || {};
    const out = [];
    Object.keys(dayMap).forEach((name) => {
      const s = dayMap[name];
      if (!s || !s.start) return;
      const g = findGroup(name, myGroups);
      if (!visible.includes(g)) return;
      out.push({ name, time: s.start, g, color: myColors[g] || DEFAULT_COLORS[g] || "#cbd5e1" });
    });
    out.sort((a, b) => a.time.localeCompare(b.time) || a.name.localeCompare(b.name));
    return out;
  }

  function coupleForDay(dk) {
    const dayMap = shiftsObj[dk] || {};
    let l1 = "", l2 = "";
    Object.keys(dayMap).forEach((n) => {
      const s = dayMap[n];
      if (!s || !s.start) return;
      if (!l1 && loganG.some((x) => x.toLowerCase() === n.toLowerCase())) l1 = s.start.replace(":", "");
      if (!l2 && lillyG.some((x) => x.toLowerCase() === n.toLowerCase())) l2 = s.start.replace(":", "");
    });
    const list = [];
    if (l1) list.push({ label: l1, color: "#ffffff" });
    if (l2) list.push({ label: l2, color: "#a8b3c2" });
    return list;
  }

  const allEvents = [];
  Object.keys(famObj).forEach((id) => {
    const ev = famObj[id];
    if (ev && ev.start && ev.title) allEvents.push(ev);
  });
  const familyByDay = {};
  const dotByDay = {};
  allEvents.forEach((ev) => {
    const s = ev.start;
    const e = ev.end || ev.start;
    const cur = new Date(s + "T00:00:00");
    const endD = new Date(e + "T00:00:00");
    while (cur <= endD && cur.getFullYear() <= year + 1) {
      const dk = fmtD(cur);
      if (dk.startsWith(monthPrefix)) {
        if (ev.kind === "family") familyByDay[dk] = true;
        else {
          if (!dotByDay[dk]) dotByDay[dk] = {};
          dotByDay[dk][ev.kind === "todo" ? "todo" : "blog"] = true;
        }
      }
      cur.setDate(cur.getDate() + 1);
    }
  });

  const upcomingEvents = allEvents
    .filter((ev) => (ev.end || ev.start) >= todayKey)
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 3);

  const shiftDays = [];
  for (let i = 0; i < 5; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    const dk = fmtD(d);
    shiftDays.push({ dk, dow: ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][d.getDay()], dateNum: d.getDate(), list: dayShifts(dk) });
  }

  // Fasting 17:7
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const isEating = nowMin >= 12 * 60 && nowMin < 19 * 60;
  const remMin = isEating ? (19 * 60 - nowMin) : (nowMin < 12 * 60 ? 12 * 60 - nowMin : 24 * 60 - nowMin + 12 * 60);
  const remH = Math.floor(remMin / 60);
  const remM = remMin % 60;
  const fastPct = isEating ? ((nowMin - 12 * 60) / (7 * 60)) * 100 : (((17 * 60 - remMin) / (17 * 60)) * 100);
  const loganKcal = (fast.records && fast.records[todayKey] && fast.records[todayKey].logan && fast.records[todayKey].logan.kcal) || 0;

  // Weather
  const curW = (wttr.current_condition && wttr.current_condition[0]) || {};
  const pm25 = aq.current && typeof aq.current.pm2_5 === "number" ? Math.round(aq.current.pm2_5) : null;
  const pmColor = pm25 === null ? "#a8b3c2" : pm25 <= 15 ? "#4ade80" : pm25 <= 35 ? "#d29922" : "#ff8a80";

  // Markets
  const fx = stocks.find((s) => s.sym === "KRW=X");
  const eqStocks = stocks.filter((s) => s.sym !== "KRW=X");

  // Metrics
  const [memTxt, memPct] = String(sys.mem || "0/16G|0").split("|");
  const [diskTxt, diskPct] = String(sys.disk || "0/0G|0").split("|");
  const cpuPct = Math.min(100, Number(sys.cpu) || 0);
  const gpuPct = Math.min(100, Number(sys.gpu) || 0);

  // Clock split
  const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const dateLabel = `${["SUN","MON","TUE","WED","THU","FRI","SAT"][now.getDay()]} · ${MONTHS_EN[now.getMonth()].slice(0,3).toUpperCase()} ${now.getDate()}`;

  // Unified log stream for Left Bottom
  const logItems = [
    ...feed.slice(0, 5).map((f) => ({ tag: f.tag, color: f.tag === "APPLE" ? "#60a5fa" : f.tag === "KR" ? "#fb923c" : "#4ade80", text: f.title, url: f.url })),
    ...hist.slice(-2).reverse().map((h) => ({ tag: sys.ts || "CMD", color: "#4ade80", text: `$ ${h}`, url: "" })),
    ...socks.slice(0, 2).map((s) => ({ tag: "TCP", color: "#60a5fa", text: s, url: "" })),
    ...bg.slice(0, 2).map((p) => ({ tag: "SYS", color: "#a8b3c2", text: p, url: "" })),
  ];

  return (
    <div style={G.shell}>
      <div style={G.grid}>
        {/* LEFT WING (33fr) */}
        <div style={G.wing}>
          {/* L1: COMPACT CAL + 5-DAY SHIFTS + UPCOMING */}
          <div style={{ ...G.card, flex: "1.45 1 0px" }}>
            <div style={G.cHead}>
              <div style={G.cLeft}>
                <span style={G.cTitle}>{MONTHS_EN[month].toUpperCase()} {year}</span>
                <span style={G.nav} onClick={() => run(`echo ${monthOffset - 1} > /tmp/r770-cal-offset && touch "$HOME/Library/Application Support/Übersicht/widgets/r770-dashboard.jsx"`)}>[&lt;]</span>
                <span style={G.nav} onClick={() => run(`echo ${monthOffset + 1} > /tmp/r770-cal-offset && touch "$HOME/Library/Application Support/Übersicht/widgets/r770-dashboard.jsx"`)}>[&gt;]</span>
              </div>
              <span style={G.pillBtn} onClick={() => run('open "https://iamlxgan.github.io/r770-shifts/?my=logan"')}>MY SHIFT ↗</span>
            </div>

            <div style={G.calWrap}>
              <div style={G.dowRow}>{DAYS_EN.map((d) => <div key={d}>{d}</div>)}</div>
              {weeks.map((wk, r) => (
                <div key={r} style={G.wkRow}>
                  {wk.map((day, c) => {
                    if (!day) return <div key={c} style={G.dayCell} />;
                    const k = fmtKey(year, month, day);
                    const isToday = k === todayKey;
                    const fam = familyByDay[k];
                    const dt = dotByDay[k] || {};
                    const pairs = coupleForDay(k);
                    return (
                      <div key={c} style={G.dayCell} onClick={() => openCalDate(year, month, day)}>
                        <div style={{ ...G.dayBadge, ...(fam ? G.famBg : {}), ...(isToday ? G.todayBg : {}) }}>
                          <span style={{ fontSize: "11px", fontWeight: 700, color: isToday ? "#0b1116" : "#ffffff" }}>{day}</span>
                          {dt.todo && <span style={{ width: "4px", height: "4px", borderRadius: "50%", background: "#4ade80" }} />}
                          {dt.blog && <span style={{ width: "4px", height: "4px", borderRadius: "50%", background: "#fb923c" }} />}
                        </div>
                        <div style={G.shiftTiny}>
                          {pairs.map((p, idx) => <span key={idx} style={{ color: p.color }}>{p.label}</span>)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* 5-DAY SHIFTS STRIP */}
            <div style={G.subDiv}>
              <span style={G.secTag}>TEAM SHIFTS · 5 DAYS</span>
              <span style={G.linkBtn} onClick={reloadDash}>SYNC</span>
            </div>
            <div style={G.shiftStrip}>
              {shiftDays.map((sd, idx) => (
                <div key={idx} style={{ ...G.sBox, ...(idx === 0 ? G.sBoxToday : {}) }}>
                  <div style={G.sBoxHead}>
                    <span style={{ color: idx === 0 ? "#4ade80" : "#a8b3c2" }}>{sd.dow}</span>
                    <span style={{ color: "#ffffff", fontWeight: 700 }}>{sd.dateNum}</span>
                  </div>
                  <div style={G.sList}>
                    {sd.list.slice(0, 5).map((item, j) => (
                      <div key={j} style={G.sItem}>
                        <span style={{ color: "#a8b3c2" }}>{item.time.replace(":", "")}</span>
                        <span style={{ color: "#f1f5f9", overflow: "hidden", textOverflow: "ellipsis" }}>{item.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {upcomingEvents.length > 0 && (
              <div style={G.upRow}>
                {upcomingEvents.slice(0, 2).map((ev, i) => (
                  <div key={i} style={G.upItem}>
                    <span style={{ color: "#4ade80", fontWeight: 700 }}>●</span>
                    <span style={{ color: "#e2e8f0", overflow: "hidden", textOverflow: "ellipsis" }}>{ev.start.slice(5)} {ev.title}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* L2: LIVE LOGS STREAM */}
          <div style={{ ...G.card, flex: "1 1 0px" }}>
            <div style={G.cHead}>
              <span style={G.cTitle}>LIVE LOGS · TECH &amp; TTY0</span>
              <span style={G.livePill}>● STREAMING</span>
            </div>
            <div style={G.listBody}>
              {logItems.slice(0, 10).map((it, i) => (
                <div key={i} style={G.lineRow} onClick={() => it.url && run(`open "${it.url.replace(/"/g, '\"')}"`)}>
                  <span style={{ color: it.color, fontWeight: 700, width: "64px", flexShrink: 0, fontSize: "10.5px" }}>[{it.tag}]</span>
                  <span style={G.lineTxt}>{it.text}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* CENTER OPEN SPACE (38fr) — WALLPAPER BREATHING ROOM */}
        <div style={{ pointerEvents: "none" }} />

        {/* RIGHT WING (29fr) */}
        <div style={G.wing}>
          {/* R1: CLOCK + WEATHER + FASTING */}
          <div style={{ ...G.card, flex: "0 0 154px" }} onClick={() => run('open "https://iamlxgan.github.io/24-7/"')}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <span style={{ fontSize: "34px", fontWeight: 700, color: "#ffffff", lineHeight: 1, letterSpacing: "-1px" }}>{hhmm}</span>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontSize: "11px", fontWeight: 700, color: "#a8b3c2" }}>{dateLabel}</div>
                <div style={{ fontSize: "11.5px", color: "#e2e8f0", marginTop: "3px" }}>
                  하남 {curW.temp_C || "--"}°C · <span style={{ color: pmColor, fontWeight: 700 }}>PM2.5 {pm25 !== null ? pm25 : "--"}</span>
                </div>
              </div>
            </div>
            <div style={{ borderTop: "1px solid rgba(255,255,255,0.10)", paddingTop: "8px", marginTop: "6px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
                <span style={{ fontSize: "11px", fontWeight: 700, color: isEating ? "#60a5fa" : "#4ade80" }}>
                  ● 17:7 {isEating ? "식사창" : "단식중"} · {remH}h {pad(remM)}m 남음
                </span>
                <span style={{ fontSize: "10.5px", color: "#a8b3c2" }}>{loganKcal} kcal</span>
              </div>
              <div style={G.barTrack}>
                <div style={{ width: `${Math.min(100, Math.max(4, Math.round(fastPct)))}%`, height: "100%", borderRadius: "4px", background: isEating ? "#60a5fa" : "#4ade80" }} />
              </div>
            </div>
          </div>

          {/* R2: MARKETS + SVG SPARKLINE */}
          <div style={{ ...G.card, flex: "0 0 206px" }}>
            <div style={G.cHead}>
              <span style={G.cTitle}>MARKETS</span>
              <span style={G.muted}>{fx ? `USD/KRW ₩${Math.round(fx.price).toLocaleString()}` : "FX --"}</span>
            </div>
            <div style={G.listBody}>
              {eqStocks.length === 0 ? (
                <div style={G.lineRow}><span style={G.muted}>fetching tickers...</span></div>
              ) : (
                eqStocks.map((st, i) => {
                  const up = st.chg >= 0;
                  const pStr = st.cur === "₩" ? `₩${Math.round(st.price).toLocaleString()}` : `$${st.price.toFixed(2)}`;
                  const cStr = `${up ? "+" : ""}${st.chg.toFixed(2)}%`;
                  return (
                    <div key={i} style={G.lineRow} onClick={() => run(`open "https://finance.yahoo.com/quote/${st.sym}"`)}>
                      <span style={{ color: "#ffffff", fontWeight: 600, width: "64px", flexShrink: 0 }}>{st.name}</span>
                      <SparkSvg arr={st.hist} up={up} />
                      <span style={{ color: "#f1f5f9", flex: 1, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{pStr}</span>
                      <span style={{ color: up ? "#4ade80" : "#ff8a80", fontWeight: 700, width: "58px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{cStr}</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* R3: REMINDERS */}
          <div style={{ ...G.card, flex: "1 1 0px" }}>
            <div style={G.cHead}>
              <span style={G.cTitle} onClick={() => run('open -a "Reminders"')}>REMINDERS</span>
              <span style={G.pillBtn} onClick={addReminder}>+ ADD</span>
            </div>
            <div style={G.listBody}>
              {(rem.items || []).slice(0, 4).map((r, i) => (
                <div key={r.id || i} style={G.lineRow} onClick={() => r.id && completeReminder(r.id)}>
                  <span style={{ color: "#a8b3c2", flexShrink: 0 }}>○</span>
                  <span style={G.lineTxt}>{r.name}</span>
                  <span style={G.muted}>{r.dueStr || r.list}</span>
                </div>
              ))}
            </div>
          </div>

          {/* R4: LIVE SYSTEM MONITOR */}
          <div style={{ ...G.card, flex: "0 0 182px" }} onClick={() => run('open -a "Activity Monitor"')}>
            <div style={G.cHead}>
              <span style={G.cTitle}>SYSTEM LIVE</span>
              <span style={G.muted}>{sys.lip || "-"} · {sys.ping !== "--" ? `${sys.ping}ms` : "OFF"}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {[
                ["CPU", `${cpuPct}%`, cpuPct, "#4ade80"],
                ["GPU", `${gpuPct}%`, gpuPct, "#60a5fa"],
                ["RAM", memTxt, Number(memPct) || 0, "#a78bfa"],
                ["SSD", diskTxt, Number(diskPct) || 0, "#fb923c"],
              ].map(([lbl, val, pct, col]) => (
                <div key={lbl} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "11px" }}>
                  <span style={{ color: "#a8b3c2", width: "30px", fontWeight: 700 }}>{lbl}</span>
                  <div style={{ flex: 1, height: "6px", background: "rgba(255,255,255,0.10)", borderRadius: "3px", overflow: "hidden" }}>
                    <div style={{ width: `${Math.min(100, Math.max(2, pct))}%`, height: "100%", background: col, borderRadius: "3px" }} />
                  </div>
                  <span style={{ color: "#f1f5f9", width: "74px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{val}</span>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: "6px", fontSize: "10.5px", color: "#a8b3c2" }}>
              <span>BAT {sys.chrg === "1" ? "⚡" : ""}{sys.batt || "--"}%</span>
              <span>LOAD {sys.load || "0.00"}</span>
              <span>UP {sys.up || "--"}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const G = {
  shell: { width: "100%", height: "100%", boxSizing: "border-box", fontWeight: 500 },
  grid: { display: "grid", gridTemplateColumns: "33fr 38fr 29fr", gap: "12px", width: "100%", height: "100%" },
  wing: { display: "flex", flexDirection: "column", gap: "10px", minHeight: 0, minWidth: 0 },
  card: {
    background: "rgba(15, 19, 28, 0.82)",
    backdropFilter: "blur(16px)",
    WebkitBackdropFilter: "blur(16px)",
    border: "1px solid rgba(255, 255, 255, 0.14)",
    borderRadius: "14px",
    padding: "12px 15px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    overflow: "hidden",
    minHeight: 0,
    boxSizing: "border-box",
    pointerEvents: "auto",
  },
  cHead: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px", flexShrink: 0 },
  cLeft: { display: "flex", alignItems: "center", gap: "6px" },
  cTitle: { fontSize: "11.5px", fontWeight: 700, color: "#ffffff", letterSpacing: "0.4px", cursor: "pointer" },
  nav: { fontSize: "12px", color: "#a8b3c2", cursor: "pointer", padding: "0 3px" },
  pillBtn: { fontSize: "10px", fontWeight: 700, color: "#e2e8f0", background: "rgba(255,255,255,0.09)", border: "1px solid rgba(255,255,255,0.16)", padding: "2px 8px", borderRadius: "10px", cursor: "pointer" },
  livePill: { fontSize: "10px", fontWeight: 700, color: "#4ade80", background: "rgba(74,222,128,0.14)", border: "1px solid rgba(74,222,128,0.35)", padding: "2px 8px", borderRadius: "10px" },
  calWrap: { display: "flex", flexDirection: "column", flex: 1.15, minHeight: 0 },
  dowRow: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", textAlign: "center", fontSize: "10px", color: "#a8b3c2", paddingBottom: "3px" },
  wkRow: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", flex: 1, borderTop: "1px solid rgba(255,255,255,0.07)" },
  dayCell: { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start", cursor: "pointer", padding: "3px 0 1px" },
  dayBadge: { display: "inline-flex", alignItems: "center", gap: "2px", padding: "1px 6px", borderRadius: "5px" },
  famBg: { background: "rgba(74, 222, 128, 0.25)" },
  todayBg: { background: "#ffffff" },
  shiftTiny: { display: "flex", flexDirection: "column", alignItems: "center", fontSize: "9.5px", lineHeight: 1.1, marginTop: "1px" },
  subDiv: { display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid rgba(255,255,255,0.09)", paddingTop: "7px", marginTop: "4px", marginBottom: "5px", flexShrink: 0 },
  secTag: { fontSize: "10px", fontWeight: 700, color: "#a8b3c2" },
  linkBtn: { fontSize: "10px", color: "#cbd5e1", cursor: "pointer" },
  shiftStrip: { display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "5px", flex: 0.72, minHeight: 0 },
  sBox: { background: "rgba(255,255,255,0.04)", borderRadius: "8px", padding: "5px 6px", display: "flex", flexDirection: "column", gap: "3px", overflow: "hidden" },
  sBoxToday: { border: "1px solid rgba(74,222,128,0.45)", background: "rgba(74,222,128,0.08)" },
  sBoxHead: { display: "flex", justifyContent: "space-between", fontSize: "10.5px", borderBottom: "1px solid rgba(255,255,255,0.07)", paddingBottom: "2px" },
  sList: { display: "flex", flexDirection: "column", gap: "2px" },
  sItem: { display: "flex", gap: "4px", fontSize: "10.5px", whiteSpace: "nowrap", overflow: "hidden" },
  upRow: { display: "flex", gap: "10px", marginTop: "6px", paddingTop: "6px", borderTop: "1px solid rgba(255,255,255,0.07)", fontSize: "11px", flexShrink: 0 },
  upItem: { display: "flex", alignItems: "center", gap: "5px", flex: 1, overflow: "hidden", whiteSpace: "nowrap" },
  listBody: { flex: 1, display: "flex", flexDirection: "column", gap: "6px", overflow: "hidden" },
  lineRow: { display: "flex", alignItems: "center", gap: "8px", fontSize: "11.5px", whiteSpace: "nowrap", overflow: "hidden", cursor: "pointer" },
  lineTxt: { color: "#f1f5f9", flex: 1, overflow: "hidden", textOverflow: "ellipsis" },
  muted: { color: "#a8b3c2", fontSize: "10.5px", flexShrink: 0 },
  barTrack: { width: "100%", height: "6px", borderRadius: "4px", background: "rgba(255,255,255,0.12)", overflow: "hidden" },
};
