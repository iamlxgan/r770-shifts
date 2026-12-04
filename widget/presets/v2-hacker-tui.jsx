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
  bottom: 84px;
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
      <div style={{ padding: "16px", background: "rgba(10,14,20,0.9)", color: "#ff8a80", borderRadius: "8px", border: "1px solid #ff8a80", fontSize: "12px" }}>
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
    root = lastGoodRoot || {};
  }

  const slow = root.slow || {};
  const shiftsData = slow.shifts || {};
  const prefs = slow.prefs || {};
  const remoteFam = slow.fam || {};
  const localFam = root.localFam || {};
  const fastData = slow.fast || {};
  const wttr = slow.wttr || null;
  const aq = slow.aq || null;
  const markets = slow.markets || [];
  const fx = markets.find((m) => m.sym === "KRW=X");
  const stocks = markets.filter((m) => m.sym !== "KRW=X");
  const feed = slow.feed || [];
  const rem = root.rem || { total: 0, items: [] };
  const sys = root.sys || {};
  const hist = root.hist || [];
  const socks = root.socks || [];
  const tops = root.tops || [];
  const bg = root.bg || [];
  const monthOffset = Number(root.off) || 0;

  // --- Calendar & Shifts ---
  const now = new Date();
  const todayKey = fmtD(now);
  const viewDate = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const monthPrefix = `${year}-${pad(month + 1)}-`;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDow = (new Date(year, month, 1).getDay() + 6) % 7;

  const shiftsObj = shiftsData.shifts || {};
  const loganShifts = shiftsObj.logan || {};
  const lillyShifts = shiftsObj.lilly || {};

  const localEvents = Array.isArray(localFam.events) ? localFam.events : [];
  const remoteEvents = Array.isArray(remoteFam.events) ? remoteFam.events : [];
  const events = localEvents.length > 0
    ? localEvents.concat(remoteEvents.filter((e) => e.type === "blog"))
    : remoteEvents;

  const familyByDay = {};
  const dotByDay = {};
  events.forEach((ev) => {
    const start = ev.start;
    const end = ev.end || ev.start;
    if (!start) return;
    let cur = new Date(start + "T00:00:00");
    const endD = new Date(end + "T00:00:00");
    const isMulti = start !== end;
    while (cur <= endD) {
      const k = fmtD(cur);
      if (ev.type === "family" || !ev.type) {
        if (isMulti) {
          let st = "mid";
          if (k === start) st = "start";
          else if (k === end) st = "end";
          familyByDay[k] = { spanType: st };
        } else {
          dotByDay[k] = { ...(dotByDay[k] || {}), fam: true };
        }
      } else if (ev.type === "personal") dotByDay[k] = { ...(dotByDay[k] || {}), per: true };
      else if (ev.type === "work") dotByDay[k] = { ...(dotByDay[k] || {}), wrk: true };
      else if (ev.type === "blog") dotByDay[k] = { ...(dotByDay[k] || {}), blg: true };
      cur.setDate(cur.getDate() + 1);
    }
  });

  const cells = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  const monthEvs = events
    .filter((ev) => (ev.end || ev.start) >= monthPrefix && ev.start <= `${monthPrefix}31`)
    .sort((a, b) => a.start.localeCompare(b.start));
  const doneEvs = monthEvs.filter((ev) => (ev.end || ev.start) < todayKey).slice(-3);
  const upEvs = monthEvs.filter((ev) => (ev.end || ev.start) >= todayKey).slice(0, 10);

  // --- 7-day Team Shifts ---
  const members = shiftsData.members || [];
  const memberMap = {};
  members.forEach((m) => { memberMap[m.id] = m; });
  const hidden = new Set(Array.isArray(prefs.hiddenMembers) ? prefs.hiddenMembers : []);
  const visIds = (Array.isArray(prefs.memberOrder) ? prefs.memberOrder : members.map((m) => m.id))
    .filter((id) => memberMap[id] && !hidden.has(id));
  const shiftDays = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const k = fmtD(d);
    const list = [];
    visIds.forEach((id) => {
      const e = (shiftsObj[id] || {})[k];
      if (e && e.type === "work" && e.start) list.push({ name: memberMap[id].name, time: e.start });
    });
    list.sort((a, b) => a.time.localeCompare(b.time));
    shiftDays.push({ dow: DOW_EN[d.getDay()], dateNum: d.getDate(), list });
  }

  // --- Fasting 17:7 ---
  const nowH = now.getHours() + now.getMinutes() / 60;
  const isEating = nowH >= 12 && nowH < 19;
  const fastPct = isEating ? ((nowH - 12) / 7) * 100 : (((nowH >= 19 ? nowH - 19 : nowH + 5) / 17) * 100);
  const remHrs = isEating ? (19 - nowH) : (nowH >= 19 ? 36 - nowH : 12 - nowH);
  const remH = Math.floor(Math.max(0, remHrs));
  const remM = Math.round((Math.max(0, remHrs) - remH) * 60);
  const todayEntries = ((fastData.entries || {})[todayKey]) || {};
  let loganKcal = 0;
  if (Array.isArray(todayEntries.logan)) todayEntries.logan.forEach((x) => { loganKcal += Number(x.kcal || 0); });

  // --- Weather & PM2.5 ---
  const curW = (wttr && wttr.current_condition && wttr.current_condition[0]) || {};
  const wDays = (wttr && wttr.weather) || [];
  const pm25 = aq && aq.current && aq.current.pm2_5 !== undefined ? Math.round(Number(aq.current.pm2_5)) : null;
  const pmColor = pm25 === null ? "#a8b3c2" : pm25 <= 15 ? "#4ade80" : pm25 <= 35 ? "#60a5fa" : "#ff8a80";

  const memParts = (sys.mem || "0/0G|0").split("|");
  const diskParts = (sys.disk || "0/0|0").split("|");

  return (
    <div style={S.shell}>
      <div style={S.grid}>
        {/* LEFT COL -> DIRECT GRID CELLS */}
          {/* [00] CAL */}
          <div style={{ ...S.panel, gridColumn: 1, gridRow: 1 }}>
            <div style={S.pHead}>
              <div style={S.pLeft}>
                <span style={S.idx}>┌─[00]</span>
                <span style={S.pTitle}>cal</span>
                <span style={S.nav} onClick={() => run(`echo ${monthOffset - 1} > /tmp/r770-cal-offset && touch "$HOME/Library/Application Support/Übersicht/widgets/r770-dashboard.jsx"`)}>[&lt;]</span>
                <span style={S.monthTxt}>{MONTHS_EN[month]} {year}</span>
                <span style={S.nav} onClick={() => run(`echo ${monthOffset + 1} > /tmp/r770-cal-offset && touch "$HOME/Library/Application Support/Übersicht/widgets/r770-dashboard.jsx"`)}>[&gt;]</span>
              </div>
              <span style={S.btn} onClick={() => run('bash "$HOME/Library/Application Support/Übersicht/sync-cal.sh" >/dev/null 2>&1; echo 0 > /tmp/r770-cal-offset && touch "$HOME/Library/Application Support/Übersicht/widgets/r770-dashboard.jsx"')}>[SYNC]</span>
            </div>
            <div style={S.calSplit}>
              <div style={S.calGridWrap}>
                <div style={S.dowRow}>
                  {DAYS_EN.map((d) => <div key={d} style={S.dowCell}>{d}</div>)}
                </div>
                {weeks.map((wk, r) => (
                  <div key={r} style={S.wkRow}>
                    {wk.map((day, c) => {
                      if (!day) return <div key={c} style={S.dayCell} />;
                      const k = fmtKey(year, month, day);
                      const isToday = k === todayKey;
                      const fam = familyByDay[k];
                      const dt = dotByDay[k] || {};
                      const lS = loganShifts[k];
                      const rS = lillyShifts[k];
                      const lT = lS && lS.type === "work" ? lS.start.replace(":", "") : "";
                      const rT = rS && rS.type === "work" ? rS.start.replace(":", "") : "";
                      const sRows = [];
                      if (lT && rT) {
                        if (lT <= rT) { sRows.push({ t: lT, c: "#60a5fa" }); sRows.push({ t: rT, c: "#ff8a80" }); }
                        else { sRows.push({ t: rT, c: "#ff8a80" }); sRows.push({ t: lT, c: "#60a5fa" }); }
                      } else if (lT) sRows.push({ t: lT, c: "#60a5fa" });
                      else if (rT) sRows.push({ t: rT, c: "#ff8a80" });
                      return (
                        <div key={c} style={S.dayCell} onClick={() => openCalDate(year, month, day)}>
                          <div style={{ ...S.dayNumWrap, ...(fam ? S.famBg : {}), ...(isToday ? S.todayBg : {}) }}>
                            <span style={{ ...S.dayNum, color: isToday ? "#0b1116" : "#ffffff" }}>{day}</span>
                            {(dt.per || dt.wrk || dt.fam || dt.blg) && <span style={S.miniDot} />}
                          </div>
                          <div style={S.shiftBox}>
                            {sRows.map((sr, si) => <span key={si} style={{ color: sr.c }}>{sr.t}</span>)}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
              <div style={S.agendaCol}>
                <div style={S.secLabel}>SCHEDULE</div>
                {doneEvs.map((ev, i) => (
                  <div key={`d-${i}`} style={S.evDone}>✓ {ev.start.slice(5)} {ev.title}</div>
                ))}
                {upEvs.map((ev, i) => {
                  const dd = dDayStr(todayKey, ev.start);
                  return (
                    <div key={`u-${i}`} style={S.evRow}>
                      <span style={S.evDate}>{ev.start.slice(5)}</span>
                      <span style={S.evTitle}>{ev.title}</span>
                      {dd && <span style={S.dBadge}>{dd}</span>}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* [01] SHIFTS */}
          <div style={{ ...S.panel, gridColumn: 1, gridRow: 2 }}>
            <div style={S.pHead}>
              <div style={S.pLeft}>
                <span style={S.idx}>┌─[01]</span>
                <span style={S.pTitle} onClick={() => run('open "https://iamlxgan.github.io/r770-shifts/?my=logan"')}>shifts</span>
                <span style={S.badge}>TODAY {shiftDays[0] ? shiftDays[0].list.length : 0}</span>
              </div>
              <span style={S.btn} onClick={reloadDash}>[SYNC]</span>
            </div>
            <div style={S.shiftGrid}>
              {shiftDays.map((sd, idx) => (
                <div key={idx} style={{ ...S.sCol, ...(idx === 0 ? S.sColToday : {}) }}>
                  <div style={S.sHead}>
                    <span style={{ color: idx === 0 ? "#4ade80" : "#a8b3c2" }}>{sd.dow}</span>
                    <span style={{ color: "#ffffff", fontWeight: 700 }}>{sd.dateNum}</span>
                  </div>
                  <div style={S.sList}>
                    {sd.list.slice(0, 8).map((item, j) => (
                      <div key={j} style={S.sItem}>
                        <span style={{ color: "#a8b3c2" }}>{item.time.replace(":", "")}</span>
                        <span style={{ color: "#f1f5f9", overflow: "hidden", textOverflow: "ellipsis" }}>{item.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

        {/* CENTER COL -> DIRECT GRID CELLS */}
          <div style={{ gridColumn: 2, gridRow: 1, display: "flex", flexDirection: "column", gap: "8px", minHeight: 0, overflow: "hidden" }}>
          {/* [02] FASTING */}
          <div style={{ ...S.panel, flex: "1.05 1 0px" }} onClick={() => run('open "https://iamlxgan.github.io/24-7/"')}>
            <div style={S.pHead}>
              <div style={S.pLeft}>
                <span style={S.idx}>┌─[02]</span>
                <span style={S.pTitle}>fasting · 17:7</span>
              </div>
              <span style={S.badge}>STATE:{isEating ? "EATING" : "FASTING"}</span>
            </div>
            <div style={S.fastRow}>
              <span style={{ color: isEating ? "#60a5fa" : "#4ade80", fontWeight: 700, fontSize: "14px" }}>
                {remH}h {pad(remM)}m left
              </span>
              <span style={S.muted}>WINDOW 12:00~19:00 · {loganKcal} kcal</span>
            </div>
            <div style={S.monoBar}>
              <span style={{ color: isEating ? "#60a5fa" : "#4ade80" }}>{asciiBar(fastPct, 26)}</span>
              <span style={S.muted}> {Math.round(fastPct)}%</span>
            </div>
          </div>

          {/* [03] MARKETS */}
          <div style={{ ...S.panel, flex: "1.75 1 0px" }}>
            <div style={S.pHead}>
              <div style={S.pLeft}>
                <span style={S.idx}>┌─[03]</span>
                <span style={S.pTitle}>markets</span>
              </div>
              <span style={S.badge}>{fx ? `FX ₩${Math.round(fx.price).toLocaleString()}` : "FX --"}</span>
            </div>
            <div style={S.listBody}>
              {stocks.length === 0 ? (
                <div style={S.lineRow}><span style={S.muted}>fetching tickers...</span></div>
              ) : (
                stocks.map((st, i) => {
                  const up = st.chg >= 0;
                  const pStr = st.cur === "₩" ? `₩${Math.round(st.price).toLocaleString()}` : `$${st.price.toFixed(2)}`;
                  const cStr = `${up ? "+" : ""}${st.chg.toFixed(2)}%`;
                  return (
                    <div key={i} style={S.lineRow} onClick={() => run(`open "https://finance.yahoo.com/quote/${st.sym}"`)}>
                      <span style={{ color: "#ffffff", fontWeight: 600, width: "68px", flexShrink: 0 }}>{st.name}</span>
                      <SparkSvg arr={st.hist} up={up} />
                      <span style={{ color: "#f1f5f9", flex: 1, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{pStr}</span>
                      <span style={{ color: up ? "#4ade80" : "#ff8a80", fontWeight: 700, width: "60px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{cStr}</span>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* [04] REMINDERS */}
          <div style={{ ...S.panel, flex: "1.45 1 0px" }}>
            <div style={S.pHead}>
              <div style={S.pLeft}>
                <span style={S.idx}>┌─[04]</span>
                <span style={S.pTitle} onClick={() => run('open -a "Reminders"')}>reminders</span>
              </div>
              <span style={S.badge}>{rem.total} OPEN</span>
            </div>
            <div style={S.listBody}>
              {(rem.items || []).map((r, i) => (
                <div key={r.id || i} style={S.lineRow} onClick={() => r.id && completeReminder(r.id)}>
                  <span style={S.idx}>[ ]</span>
                  <span style={S.lineTxt}>{r.name}</span>
                  <span style={S.muted}>{r.dueStr || r.list}</span>
                </div>
              ))}
            </div>
            <div style={S.promptFoot} onClick={addReminder}>
              <span style={S.idx}>iamlxgan@mac</span>:<span style={{ color: "#60a5fa" }}>~/todo</span>$ + add █
            </div>
          </div>
          </div>

          {/* [05] TECH.LOG */}
          <div style={{ ...S.panel, gridColumn: 2, gridRow: 2 }}>
            <div style={S.pHead}>
              <div style={S.pLeft}>
                <span style={S.idx}>┌─[05]</span>
                <span style={S.pTitle}>tech.log</span>
              </div>
              <span style={S.badge}>200 OK</span>
            </div>
            <div style={S.listBody}>
              {feed.slice(0, 8).map((f, i) => (
                <div key={i} style={S.lineRow} onClick={() => f.url && run(`open "${f.url.replace(/"/g, '\\"')}"`)}>
                  <span style={{ color: f.tag === "APPLE" ? "#60a5fa" : f.tag === "KR" ? "#d29922" : "#4ade80", fontWeight: 700, flexShrink: 0 }}>[{f.tag}]</span>
                  <span style={S.lineTxt}>{f.title}</span>
                </div>
              ))}
            </div>
          </div>

        {/* RIGHT COL */}
        <div style={{ ...S.col, gridColumn: 3, gridRow: "1 / 3" }}>
          {/* [06] WEATHER */}
          <div style={{ ...S.panel, flex: "0 0 172px" }} onClick={() => run('open "https://weather.naver.com/"')}>
            <div style={S.pHead}>
              <div style={S.pLeft}>
                <span style={S.idx}>┌─[06]</span>
                <span style={S.pTitle}>weather</span>
              </div>
              <span style={S.badge}>HANAM</span>
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
              <span style={{ fontSize: "26px", fontWeight: 700, color: "#ffffff" }}>{curW.temp_C || "--"}°C</span>
              <span style={S.muted}>FEELS {curW.FeelsLikeC || "--"}° · HUM {curW.humidity || "--"}%</span>
            </div>
            <div style={S.listBody}>
              {wDays.slice(0, 3).map((wd, i) => (
                <div key={i} style={S.lineRow}>
                  <span style={{ ...S.muted, width: "36px" }}>{["D+0", "D+1", "D+2"][i]}</span>
                  <span style={{ color: "#f1f5f9", flex: 1 }}>{wd.mintempC}°C / {wd.maxtempC}°C</span>
                </div>
              ))}
            </div>
            <div style={S.footLine}>
              <span style={S.muted}>PM2.5 {pm25 !== null ? pm25 : "--"}</span>
              <span style={{ color: pmColor, fontWeight: 700, fontSize: "11.5px" }}>{pm25 === null ? "[--]" : pm25 <= 15 ? "[GOOD]" : pm25 <= 35 ? "[MOD]" : "[BAD]"}</span>
            </div>
          </div>

          {/* [07] BTOP + NET */}
          <div style={{ ...S.panel, flex: 1.25 }} onClick={() => run('open -a "Activity Monitor"')}>
            <div style={S.pHead}>
              <div style={S.pLeft}>
                <span style={S.idx}>┌─[07]</span>
                <span style={S.pTitle}>btop · net</span>
              </div>
              <span style={S.muted}>{sys.lip || "-"}</span>
            </div>
            <div style={S.listBody}>
              <div style={S.lineRow}><span style={S.muted}>CPU</span><span style={S.idx}>{asciiBar(sys.cpu, 15)}</span><span>{sys.cpu || 0}%</span></div>
              <div style={S.lineRow}><span style={S.muted}>GPU</span><span style={{ color: "#60a5fa" }}>{asciiBar(sys.gpu, 15)}</span><span>{sys.gpu || 0}%</span></div>
              <div style={S.lineRow}><span style={S.muted}>RAM</span><span style={{ color: "#f1f5f9" }}>{asciiBar(memParts[1], 15)}</span><span>{memParts[0]}</span></div>
              <div style={S.lineRow}><span style={S.muted}>SSD</span><span style={{ color: "#cbd5e1" }}>{asciiBar(diskParts[1], 15)}</span><span>{diskParts[0]}</span></div>
              <div style={S.secMini}>── top.proc</div>
              {tops.slice(0, 4).map((t, i) => (
                <div key={i} style={S.lineRow}><span style={S.muted}>PROC</span><span style={S.lineTxt}>{t}</span></div>
              ))}
              <div style={S.secMini}>── sys.meta</div>
              <div style={S.lineRow}><span style={S.muted}>SWAP</span><span style={S.lineTxt}>{sys.swap || "0M"}</span><span style={S.muted}>UP {sys.up || "-"}</span></div>
              <div style={S.lineRow}><span style={S.muted}>BATT</span><span style={S.lineTxt}>{sys.chrg === "1" ? "AC:" : ""}{sys.batt || "--"}% ({sys.cycles || "-"}cy)</span></div>
            </div>
            <div style={S.footLine}>
              <span style={S.muted}>PING 8.8.8.8</span>
              <span style={S.idx}>{sys.ping !== "--" ? `${sys.ping}ms` : "DOWN"}</span>
            </div>
          </div>

          {/* [08] TTY0 */}
          <div style={{ ...S.panel, flex: 1 }} onClick={() => run('open -a "Terminal"')}>
            <div style={S.pHead}>
              <div style={S.pLeft}>
                <span style={S.idx}>┌─[08]</span>
                <span style={S.pTitle}>tty0</span>
              </div>
              <span style={S.badge}>LIVE</span>
            </div>
            <div style={S.listBody}>
              {hist.slice(-4).map((h, i) => (
                <div key={`h-${i}`} style={S.lineRow}><span style={S.idx}>{sys.ts || "--"} $</span><span style={S.lineTxt}>{h}</span></div>
              ))}
              {bg.slice(0, 4).map((p, i) => (
                <div key={`p-${i}`} style={S.lineRow}><span style={S.muted}>[SYS]</span><span style={S.lineTxt}>{p}</span></div>
              ))}
              {socks.slice(0, 6).map((s, i) => (
                <div key={`s-${i}`} style={S.lineRow}><span style={{ color: "#60a5fa" }}>[TCP]</span><span style={S.lineTxt}>{s}</span></div>
              ))}
            </div>
            <div style={S.footLine}>
              <span style={S.muted}>LOAD {sys.load || "0.00"}</span>
              <span style={S.idx}>{sys.ts || "--:--:--"}</span>
            </div>
          </div>
        </div>

        {/* BOTTOM TMUX BAR */}
        <div style={S.tmuxBar}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={S.tmuxSess} onClick={() => run('open -a "Terminal"')}>[iamlxgan@mac]</span>
            {[
              ["0:cal*", 'open -a "Calendar"'],
              ["1:shifts", 'open "https://iamlxgan.github.io/r770-shifts/?my=logan"'],
              ["2:fasting", 'open "https://iamlxgan.github.io/24-7/"'],
              ["3:markets", 'open "https://finance.yahoo.com/"'],
              ["4:todo", 'open -a "Reminders"'],
              ["5:techlog", 'open -a "Terminal"'],
              ["6:weather", 'open "https://weather.naver.com/"'],
              ["7:btop", 'open -a "Activity Monitor"'],
              ["8:tty0", 'open -a "Terminal"'],
              ["9:finder", 'open -a "Finder"'],
              ["10:settings", 'open -a "System Settings"'],
            ].map(([label, cmd], i) => (
              <span key={label} style={i === 0 ? S.tActive : S.tIdle} onClick={() => run(cmd)}>{label}</span>
            ))}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "11.5px" }}>
            <span style={S.muted}>LOAD {sys.load || "0.00"}</span>
            <span style={S.muted}>│</span>
            <span style={S.muted}>BAT {sys.chrg === "1" ? "⚡" : ""}{sys.batt || "--"}%</span>
            <span style={S.muted}>│</span>
            <span style={S.idx}>{sys.clk || ""}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

const S = {
  shell: { width: "100%", height: "100%", boxSizing: "border-box", fontWeight: 500 },
  grid: {
    display: "grid",
    gridTemplateColumns: "44fr 30fr 26fr",
    gridTemplateRows: "minmax(0, 1.55fr) minmax(0, 1fr) 30px",
    gap: "8px",
    width: "100%",
    height: "100%",
  },
  col: { display: "flex", flexDirection: "column", gap: "8px", minHeight: 0, minWidth: 0 },
  panel: {
    background: "#05080d",
    border: "1px solid rgba(74, 222, 128, 0.42)",
    borderRadius: "2px",
    padding: "10px 13px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    overflow: "hidden",
    minHeight: 0,
    boxSizing: "border-box",
  },
  pHead: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: "6px",
    marginBottom: "6px",
    borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
    flexShrink: 0,
  },
  pLeft: { display: "flex", alignItems: "center", gap: "6px" },
  idx: { fontSize: "12px", fontWeight: 700, color: "#4ade80" },
  pTitle: { fontSize: "12px", fontWeight: 700, color: "#ffffff", cursor: "pointer" },
  badge: {
    fontSize: "11.5px", fontWeight: 700, color: "#4ade80",
    background: "rgba(74, 222, 128, 0.16)", border: "1px solid rgba(74, 222, 128, 0.45)",
    padding: "1px 6px", borderRadius: "4px",
  },
  btn: { fontSize: "12px", color: "#cbd5e1", cursor: "pointer", padding: "0 4px" },
  nav: { fontSize: "13px", color: "#cbd5e1", cursor: "pointer", padding: "0 4px" },
  monthTxt: { fontSize: "12px", fontWeight: 700, color: "#ffffff" },
  calSplit: { display: "flex", gap: "12px", flex: 1, minHeight: 0 },
  calGridWrap: { flex: 1.5, display: "flex", flexDirection: "column", justifyContent: "space-between" },
  dowRow: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", textAlign: "center", fontSize: "11.5px", color: "#a8b3c2", paddingBottom: "4px" },
  dowCell: { fontWeight: 600 },
  wkRow: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", flex: 1, borderTop: "1px solid rgba(255,255,255,0.06)" },
  dayCell: { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start", cursor: "pointer", padding: "4px 0 2px" },
  dayNumWrap: { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "2px", padding: "1px 6px", borderRadius: "4px" },
  famBg: { background: "rgba(63, 185, 80, 0.25)" },
  todayBg: { background: "#4ade80" },
  dayNum: { fontSize: "12px", fontWeight: 700 },
  miniDot: { width: "4px", height: "4px", borderRadius: "50%", background: "#4ade80" },
  shiftBox: { display: "flex", flexDirection: "column", alignItems: "center", gap: "1px", fontSize: "12px", lineHeight: 1.15, marginTop: "3px", minHeight: "20px" },
  agendaCol: { flex: 1, borderLeft: "1px solid rgba(255,255,255,0.08)", paddingLeft: "10px", display: "flex", flexDirection: "column", gap: "5px", overflow: "hidden" },
  secLabel: { fontSize: "11.5px", fontWeight: 700, color: "#4ade80", marginBottom: "2px" },
  evDone: { fontSize: "12px", color: "#a8b3c2", textDecoration: "line-through", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  evRow: { display: "flex", alignItems: "center", gap: "6px", fontSize: "11.5px", whiteSpace: "nowrap", overflow: "hidden" },
  evDate: { color: "#4ade80", fontWeight: 600, flexShrink: 0 },
  evTitle: { color: "#ffffff", flex: 1, overflow: "hidden", textOverflow: "ellipsis" },
  dBadge: { fontSize: "12px", color: "#cbd5e1", background: "rgba(255,255,255,0.06)", padding: "0 4px", borderRadius: "3px", flexShrink: 0 },
  shiftGrid: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "5px", flex: 1, minHeight: 0 },
  sCol: { background: "rgba(255,255,255,0.03)", borderRadius: "5px", padding: "5px 6px", display: "flex", flexDirection: "column", gap: "4px", overflow: "hidden" },
  sColToday: { border: "1px solid rgba(74, 222, 128, 0.50)", background: "rgba(63, 185, 80, 0.06)" },
  sHead: { display: "flex", justifyContent: "space-between", fontSize: "12px", borderBottom: "1px solid rgba(255,255,255,0.06)", paddingBottom: "3px" },
  sList: { display: "flex", flexDirection: "column", gap: "3px" },
  sItem: { display: "flex", gap: "4px", fontSize: "12px", whiteSpace: "nowrap", overflow: "hidden" },
  fastRow: { display: "flex", justifyContent: "space-between", alignItems: "baseline" },
  monoBar: { fontSize: "12px", letterSpacing: "-0.3px" },
  listBody: { flex: 1, display: "flex", flexDirection: "column", gap: "5px", overflow: "hidden" },
  lineRow: { display: "flex", alignItems: "center", gap: "7px", fontSize: "11.5px", whiteSpace: "nowrap", overflow: "hidden", cursor: "pointer" },
  lineTxt: { color: "#ffffff", flex: 1, overflow: "hidden", textOverflow: "ellipsis" },
  muted: { color: "#a8b3c2", fontSize: "12px", flexShrink: 0 },
  secMini: { fontSize: "11.5px", color: "#a8b3c2", marginTop: "3px" },
  footLine: { display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "5px", borderTop: "1px solid rgba(255,255,255,0.07)", fontSize: "12px" },
  promptFoot: { fontSize: "11.5px", color: "#cbd5e1", cursor: "pointer", paddingTop: "4px" },
  tmuxBar: {
    gridColumn: "1 / -1",
    gridRow: 3,
    background: "#05080d",
    border: "1px solid rgba(74, 222, 128, 0.42)",
    borderRadius: "2px",
    padding: "0 12px 0 0",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    overflow: "hidden",
  },
  tmuxSess: { background: "#4ade80", color: "#0b1116", fontWeight: 700, fontSize: "11.5px", padding: "0 12px", height: "30px", display: "inline-flex", alignItems: "center", cursor: "pointer" },
  tActive: { color: "#ffffff", fontWeight: 700, fontSize: "11.5px", cursor: "pointer" },
  tIdle: { color: "#a8b3c2", fontSize: "11.5px", cursor: "pointer" },
};
