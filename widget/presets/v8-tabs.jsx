import { React, run } from "uebersicht";

// ── AI 탭 설정 ─────────────────────────────────────────────
// Gemini 무료 키 발급: https://aistudio.google.com/apikey → Create API key
// 아래 apiKey 의 빈 따옴표 안에 키를 붙여넣고 저장하면 AI 탭이 바로 연결됩니다.
const AI_CONFIG = {
  provider: "gemini",
  apiKey: "",
  model: "gemini-2.5-flash",
};
const AI_KEY_HINT = "Gemini 무료 키를 AI_CONFIG.apiKey 에 넣어 주세요";

// ── WATCH 탭 (여기만 고치면 됩니다) ────────────────────────
const WATCHES = [
  { date: "2026-12-08", title: "호반써밋 위례 접수" },
  { date: "2026-12-11", title: "토레스 냉각팬 리콜" },
  { date: "2026-12-14", title: "속초 마리비스타" },
  { date: "2026-12-16", title: "무대인사 응모" },
  { date: "2026-12-30", title: "신병 더 무비 개봉" },
];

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
      curl -sf -m 4 "https://textdb.dev/api/data/4ccae21c-6cb1-453f-aa64-637a3b1152e6" > "$SDIR/fast.json" 2>/dev/null &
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

      GHBIN=$(command -v gh 2>/dev/null)
      [ -z "$GHBIN" ] && [ -x /opt/homebrew/bin/gh ] && GHBIN=/opt/homebrew/bin/gh
      [ -z "$GHBIN" ] && [ -x /usr/local/bin/gh ] && GHBIN=/usr/local/bin/gh
      if [ -n "$GHBIN" ]; then
        GHREL="repos/iamlxgan/r770-shifts"
        perl -e 'alarm shift; exec @ARGV' 8 "$GHBIN" api "$GHREL" > "$SDIR/gh_repo.json" 2>/dev/null &
        perl -e 'alarm shift; exec @ARGV' 8 "$GHBIN" api "$GHREL/commits?per_page=8" > "$SDIR/gh_commits.json" 2>/dev/null &
        perl -e 'alarm shift; exec @ARGV' 8 "$GHBIN" api "$GHREL/pulls?state=open&per_page=5" > "$SDIR/gh_pulls.json" 2>/dev/null &
        perl -e 'alarm shift; exec @ARGV' 8 "$GHBIN" api "$GHREL/issues?state=open&per_page=8" > "$SDIR/gh_issues.json" 2>/dev/null &
        perl -e 'alarm shift; exec @ARGV' 8 "$GHBIN" api "$GHREL/actions/runs?per_page=5" > "$SDIR/gh_runs.json" 2>/dev/null &
        perl -e 'alarm shift; exec @ARGV' 12 "$GHBIN" api graphql -f query='{viewer{contributionsCollection{contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}}}}' > "$SDIR/gh_contrib.json" 2>/dev/null &
      else
        rm -f "$SDIR"/gh_*.json
      fi
      wait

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
      function two(n) { return (n < 10 ? "0" : "") + n; }
      function dayKey(ms) { var d = new Date(ms); return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()); }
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
          if (obj && obj.title) feed.push({ tag: "HN " + (obj.score ? "\\u25b2" + obj.score : ""), title: decodeHtml(obj.title), url: obj.url || ("https://news.ycombinator.com/item?id=" + id) });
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

      /* ── HEALTH : 같이어트 ── */
      var fastRaw = readJson("/tmp/r770-s/fast.json", null);
      var health = null;
      try {
        if (fastRaw && fastRaw.entries) {
          var cutoff = dayKey(Date.now() - 20 * 86400000);
          var es = [];
          Object.keys(fastRaw.entries).forEach(function(k) {
            var e = fastRaw.entries[k];
            if (!e || e.del) return;
            if (String(e.date || "") < cutoff) return;
            es.push({ date: e.date, who: e.who, meal: e.meal, name: e.name, kcal: Number(e.kcal) || 0, at: e.at });
          });
          es.sort(function(a, b) { return (a.at || 0) - (b.at || 0); });
          var fd = {};
          try {
            Object.keys(fastRaw.fastDays || {}).forEach(function(k) {
              var f = fastRaw.fastDays[k];
              if (f && !f.del && String(f.date || "") >= cutoff) fd[k] = f.date;
            });
          } catch (e) {}
          health = {
            entries: es.slice(-40),
            settings: fastRaw.settings || {},
            sessions: fastRaw.sessions || {},
            water: fastRaw.water || {},
            workouts: fastRaw.workouts || {},
            fastDays: fd,
            updatedAt: fastRaw.updatedAt || 0
          };
        }
      } catch (e) { health = null; }

      /* ── GIT : gh api ── */
      var git = null;
      try {
        var repoInfo = readJson("/tmp/r770-s/gh_repo.json", null);
        var rawC = readJson("/tmp/r770-s/gh_commits.json", null);
        var rawP = readJson("/tmp/r770-s/gh_pulls.json", null);
        var rawI = readJson("/tmp/r770-s/gh_issues.json", null);
        var rawR = readJson("/tmp/r770-s/gh_runs.json", null);
        var rawG = readJson("/tmp/r770-s/gh_contrib.json", null);
        var commits = [];
        if (Array.isArray(rawC)) {
          rawC.forEach(function(c) {
            if (!c || !c.commit) return;
            commits.push({
              sha: String(c.sha || "").slice(0, 7),
              msg: String(c.commit.message || "").split("\\n")[0],
              date: (c.commit.author && c.commit.author.date) || ""
            });
          });
        }
        var pulls = [];
        if (Array.isArray(rawP)) {
          rawP.forEach(function(p) {
            pulls.push({ num: p.number, title: p.title, branch: (p.head && p.head.ref) || "", updated: p.updated_at || "", user: (p.user && p.user.login) || "" });
          });
        }
        var issues = [];
        if (Array.isArray(rawI)) {
          rawI.forEach(function(i) {
            if (!i || i.pull_request) return;
            issues.push({ num: i.number, title: i.title, comments: i.comments || 0, updated: i.updated_at || "", labels: (i.labels || []).map(function(l) { return l.name; }).slice(0, 2) });
          });
        }
        var runs = [];
        if (rawR && Array.isArray(rawR.workflow_runs)) {
          rawR.workflow_runs.forEach(function(r) {
            runs.push({ name: r.name || "", status: r.status || "", concl: r.conclusion || "", updated: r.updated_at || "", event: r.event || "" });
          });
        }
        var contrib = null;
        try {
          var cal = rawG.data.viewer.contributionsCollection.contributionCalendar;
          contrib = {
            total: cal.totalContributions || 0,
            weeks: (cal.weeks || []).slice(-40).map(function(w) {
              return {
                d: w.contributionDays.map(function(x) { return x.contributionCount || 0; }),
                s: w.contributionDays.map(function(x) { return x.date; })
              };
            })
          };
        } catch (e) { contrib = null; }
        git = {
          stars: (repoInfo && repoInfo.stargazers_count) || 0,
          forks: (repoInfo && repoInfo.forks_count) || 0,
          lang: (repoInfo && repoInfo.language) || "",
          branch: (repoInfo && repoInfo.default_branch) || "main",
          pushedAt: (repoInfo && repoInfo.pushed_at) || "",
          commits: commits, pulls: pulls, issues: issues, runs: runs, contrib: contrib,
          ok: (Array.isArray(rawC) || contrib !== null)
        };
      } catch (e) { git = null; }

      JSON.stringify({ shifts: shifts, prefs: prefs, fam: fam, wttr: wttr, aq: aq, city: curCity, feed: feed, health: health, git: git });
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
JSON.stringify({ todo: todoOut.slice(0, 10), personal: personalOut.slice(0, 10) });
' 2>/dev/null || echo '{"todo":[],"personal":[]}')

CORES=$(sysctl -n hw.ncpu 2>/dev/null || echo 8)
CPU=$(ps -A -o %cpu= 2>/dev/null | awk -v c="$CORES" '{s+=$1} END {printf "%.0f", s/c}')
GPU=$(ioreg -r -d 1 -w 0 -c "IOAccelerator" 2>/dev/null | tr ',' '\\n' | grep '"Device Utilization %"' | head -n1 | awk -F= '{print $2}' | tr -d ' ')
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
txt.split("\\n").forEach(function(n) {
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
HIST_C=$( (cat /tmp/r770-cpu-hist 2>/dev/null; echo "$CPU") | tail -n 14 | tr "\\n" "," | sed "s/,$//" ); printf "%s\\n" "$HIST_C" | tr "," "\\n" > /tmp/r770-cpu-hist 2>/dev/null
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
[ -z "$DL_JSON" ] && DL_JSON="[]"

printf '{"slow":%s,"localFam":%s,"off":%s,"remTab":"%s","rem":%s,"dl":%s,"sys":{"cpu":"%s","chist":"%s","cores":"%s","gpu":"%s","mem":"%s","disk":"%s","swap":"%s","batt":"%s","chrg":"%s","cycles":"%s","up":"%s","load":"%s","lip":"%s","ping":"%s","net":"%s","clk":"%s","ts":"%s"},"hist":%s,"socks":%s,"tops":%s,"bg":%s}' \\
  "$SLOW_JSON" "$F_LOCAL" "$OFF" "$REM_TAB" "$REM_JSON" "$DL_JSON" \\
  "$CPU" "$HIST_C" "$CORES" "$GPU" "$MEM_INFO" "$DISK_INFO" "$SWAP" "$BATT" "$CHRG" "$CYCLES" "$UP" "$LOAD" "$LIP" "$PING" "$NET_SPD" "$NOW_CLK" "$TS" \\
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
const MONTHS_SHORT = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const DOW_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const TAB_LIST = [
  { id: "JS", file: "r770.config.js" },
  { id: "CAL", file: "calendar.full" },
  { id: "TODO", file: "reminders.json" },
  { id: "SHIFT", file: "my-shift.tsv" },
  { id: "HEALTH", file: "fast.log" },
  { id: "GIT", file: "github.md" },
  { id: "WATCH", file: "watchlist.json" },
  { id: "AI", file: "prompt.sh" },
];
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

function escSingle(s) { return String(s).replace(/'/g, "'\\''"); }

function hhmm(t) { return String(t || "").replace(":", ""); }

function minutesOf(t) {
  const m = String(t || "").match(/^(\d{1,2}):(\d{2})$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

function spanMin(a, b) {
  const s = minutesOf(a);
  const e = minutesOf(b);
  if (s === null || e === null) return 0;
  return e >= s ? e - s : 1440 - s + e;
}

function fmtDur(ms) {
  const total = Math.max(0, Math.floor(ms / 60000));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h}h ${pad(m)}m` : `${m}m`;
}

function fmtStamp(ms) {
  if (!ms) return "-";
  const d = new Date(ms);
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fmtAgo(iso) {
  if (!iso) return "";
  const t = new Date(iso).getTime();
  if (!t) return "";
  const diff = Date.now() - t;
  if (diff < 60000) return "now";
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h`;
  return `${Math.floor(diff / 86400000)}d`;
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

function Bar({ pct, color, height }) {
  const w = Math.min(100, Math.max(0, Number(pct) || 0));
  return (
    <div style={{ height: height || "5px", background: "rgba(255,255,255,0.07)", borderRadius: "1px", overflow: "hidden", flex: 1 }}>
      <div style={{ width: `${w}%`, height: "100%", background: color }} />
    </div>
  );
}

function reloadDash() {
  run('echo 0 > /tmp/r770-cal-offset && rm -f /tmp/r770-dash-slow.json');
}

function focusAi() {
  setTimeout(() => {
    const el = document.getElementById("r770-ai-input");
    if (el) el.focus();
  }, 60);
}

function completeReminder(id) {
  const safeId = String(id).replace(/'/g, "'\\''");
  run(`osascript -l JavaScript -e 'Application("Reminders").reminders.byId("${safeId}").completed = true;' 2>/dev/null`);
}

function addReminder(listName) {
  const ln = listName || "To Do";
  run(`osascript -e 'tell application "System Events"' -e 'activate' -e 'set t to text returned of (display dialog "새 미리알림 (${ln})" default answer "" with title "Reminders" buttons {"취소", "추가"} default button "추가")' -e 'end tell' -e 'if t is not "" then' -e 'tell application "Reminders"' -e 'try' -e 'tell list "${ln}" to make new reminder with properties {name:t}' -e 'on error' -e 'try' -e 'tell default list to make new reminder with properties {name:t}' -e 'on error' -e 'tell list 1 to make new reminder with properties {name:t}' -e 'end try' -e 'end try' -e 'end tell' -e 'end if' 2>/dev/null`);
}

function openCalDate(y, m, d) {
  const ds = `${y}-${pad(m + 1)}-${pad(d)}`;
  const sec = Math.floor((new Date(y, m, d, 9, 0, 0).getTime() - new Date(2001, 0, 1, 0, 0, 0).getTime()) / 1000);
  run(`osascript -e 'tell application "System Events"' -e 'activate' -e 'set res to display dialog "${ds} 일정 추가" default answer "" with title "Calendar" buttons {"취소", "캘린더 열기", "추가"} default button "추가"' -e 'end tell' -e 'set btn to button returned of res' -e 'set t to text returned of res' -e 'if btn is "캘린더 열기" then' -e 'do shell script "open calshow:${sec}"' -e 'else if btn is "추가" and t is not "" then' -e 'set d0 to current date' -e 'set year of d0 to ${y}' -e 'set month of d0 to ${m + 1}' -e 'set day of d0 to ${d}' -e 'set time of d0 to 32400' -e 'set d1 to d0 + 3600' -e 'tell application "Calendar"' -e 'try' -e 'tell calendar "가족 일정" to make new event with properties {summary:t, start date:d0, end date:d1, allday event:true}' -e 'on error' -e 'tell calendar 1 to make new event with properties {summary:t, start date:d0, end date:d1, allday event:true}' -e 'end try' -e 'end tell' -e 'end if' 2>/dev/null`);
}

let lastGoodRoot = null;

function DashboardView({ output }) {
  const [tab, setTab] = React.useState("JS");
  const [monthOffset, setMonthOffset] = React.useState(0);
  const [remTab, setRemTab] = React.useState("todo");
  const [feedFilter, setFeedFilter] = React.useState("TOP5");
  const [dimMode, setDimMode] = React.useState(false);
  const [weekOffset, setWeekOffset] = React.useState(0);
  const [doneIds, setDoneIds] = React.useState([]);
  const [aiInput, setAiInput] = React.useState("");
  const [aiBusy, setAiBusy] = React.useState(false);
  const [aiLog, setAiLog] = React.useState([]);
  const [aiQueries, setAiQueries] = React.useState(0);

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
  const todoList = Array.isArray(rem.todo) ? rem.todo.filter((r) => doneIds.indexOf(r.id) < 0) : [];
  const personalList = Array.isArray(rem.personal) ? rem.personal.filter((r) => doneIds.indexOf(r.id) < 0) : [];
  const todoCnt = todoList.length;
  const personalCnt = personalList.length;
  const remList = tab === "TODO" ? (remTab === "todo" ? todoList : personalList) : (remTab === "todo" ? todoList : personalList);
  const dlList = Array.isArray(root.dl) ? root.dl : [];
  const sys = root.sys || {};
  const wttr = slow.wttr || {};
  const health = slow.health || null;
  const git = slow.git || null;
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

  const monthEvents = allEvents
    .filter((ev) => (ev.end || ev.start) >= monthPrefix && ev.start <= `${year}-${pad(month + 1)}-${pad(daysInMonth)}`)
    .sort((a, b) => a.start.localeCompare(b.start));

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

  /* ── SHIFT tab data ── */
  const weekStart = (() => {
    const base = new Date(now.getFullYear(), now.getMonth(), now.getDate() + weekOffset * 7);
    const mon = new Date(base.getFullYear(), base.getMonth(), base.getDate() - ((base.getDay() + 6) % 7));
    return mon;
  })();
  const weekDays = [];
  for (let i = 0; i < 7; i++) {
    const dt = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i);
    weekDays.push({ key: fmtD(dt), dow: DAYS_EN[i], num: dt.getDate(), isToday: fmtD(dt) === todayKey, weekend: i >= 5 });
  }
  const order = Array.isArray(prefs.memberOrder) && prefs.memberOrder.length
    ? prefs.memberOrder.filter((id) => shiftsObj[id] || memberMeta[id])
    : membersArr.map((m) => m.id);
  const rosterRows = order.slice(0, 8).map((mid) => {
    const meta = memberMeta[mid] || {};
    const g = findGroup(meta.name || mid, myGroups);
    const color = myColors[g] || meta.color || DEFAULT_COLORS[mid] || "#a7adba";
    let mins = 0;
    const cells = weekDays.map((wd) => {
      const s = (shiftsObj[mid] || {})[wd.key];
      if (!s) return { kind: "none" };
      if (s.type === "work" && s.start) {
        mins += spanMin(s.start, s.end);
        return { kind: "work", start: s.start, end: s.end || "" };
      }
      if (s.type === "away") return { kind: "away", label: s.label || "TIME AWAY" };
      if (s.type === "off") return { kind: "off" };
      return { kind: "none" };
    });
    return { id: mid, name: meta.name || mid, color, cells, hours: Math.round((mins / 60) * 10) / 10 };
  });

  const myNextShifts = [];
  for (let i = 0; i < 21 && myNextShifts.length < 4; i++) {
    const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const dk = fmtD(dt);
    [["logan", "L"], ["lilly", "R"]].forEach(([mid, tag]) => {
      const s = (shiftsObj[mid] || {})[dk];
      if (s && s.type === "work" && s.start && myNextShifts.length < 4) {
        myNextShifts.push({ dk, tag, start: s.start, end: s.end || "", dow: DOW_EN[dt.getDay()] });
      }
    });
  }

  /* ── HEALTH tab data ── */
  const whoMeta = [
    { id: "logan", label: "LOGAN", color: "#79c0ff", buddy: "나" },
    { id: "lily", label: "LILLY", color: "#ff7b72", buddy: "해인" },
  ];
  const hEntries = (health && Array.isArray(health.entries)) ? health.entries : [];
  const hSettings = (health && health.settings) || {};
  const hSessions = (health && health.sessions) || {};
  const hWater = (health && health.water) || {};
  const hFastDays = (health && health.fastDays) || {};
  const hWorkouts = (health && health.workouts) || {};

  function dayKcal(who, dateKey) {
    return hEntries
      .filter((e) => e.who === who && e.date === dateKey && !e.del)
      .reduce((s, e) => s + (Number(e.kcal) || 0), 0);
  }

  function healthCard(who) {
    const s = hSettings[who] || {};
    const goal = Number(s.goal) || 2000;
    const waterGoal = Number(s.waterGoal) || 2000;
    const meals = hEntries.filter((e) => e.who === who && e.date === todayKey && !e.del);
    const kcal = meals.reduce((a, e) => a + (Number(e.kcal) || 0), 0);
    const water = Number(((hWater[`${who}|${todayKey}`] || {}).ml) || 0);
    const worked = !!((hWorkouts[`${who}|${todayKey}`] || {}).done);
    const sess = hSessions[who];
    let fastLabel = "기록 없음";
    let fastDetail = "앱에서 식사 시작을 누르면 채워집니다";
    let fastPct = 0;
    let fastColor = "#8e8e93";
    const staleSession = sess && sess.endAt && now.getTime() - Number(sess.endAt) > 86400000;
    fastLabel = staleSession ? "기록 멈춤" : "기록 없음";
    if (staleSession) {
      fastDetail = `마지막 기록 ${fmtStamp(Number(sess.endAt))} · 앱에서 식사 시작을 눌러 주세요`;
      fastColor = "#8e8e93";
    } else if (sess && sess.endAt) {
      const eatMin = Number(sess.eatMin) || 480;
      const endAt = Number(sess.endAt);
      const startAt = Number(sess.startAt) || (endAt - eatMin * 60000);
      if (now.getTime() < endAt) {
        fastLabel = "식사창 진행 중";
        fastDetail = `식사 종료 ${fmtStamp(endAt)} · ${fmtDur(endAt - now.getTime())} 남음`;
        fastPct = Math.min(100, Math.max(0, ((now.getTime() - startAt) / (eatMin * 60000)) * 100));
        fastColor = "#4ade80";
      } else {
        const eatStart = String(s.eatStart || "12:00").split(":");
        const nextStart = new Date(now);
        nextStart.setHours(Number(eatStart[0]) || 12, Number(eatStart[1]) || 0, 0, 0);
        if (nextStart.getTime() <= now.getTime()) nextStart.setDate(nextStart.getDate() + 1);
        const fastTotal = nextStart.getTime() - endAt;
        fastLabel = "단식 중";
        fastDetail = `단식 종료까지 ${fmtDur(nextStart.getTime() - now.getTime())} · 다음 식사 ${pad(nextStart.getHours())}:${pad(nextStart.getMinutes())}`;
        fastPct = Math.min(100, Math.max(0, ((now.getTime() - endAt) / (fastTotal || 1)) * 100));
        fastColor = "#e3b341";
      }
    }
    const last7 = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      last7.push(dayKcal(who, fmtD(dt)));
    }
    return { s, goal, waterGoal, meals, kcal, water, worked, fastLabel, fastDetail, fastPct, fastColor, last7 };
  }
  const hLogan = healthCard("logan");
  const hLily = healthCard("lily");
  const healthStamp = health && health.updatedAt ? fmtStamp(health.updatedAt) : "";

  /* ── GIT tab data ── */
  const gCommits = (git && git.commits) || [];
  const gPulls = (git && git.pulls) || [];
  const gIssues = (git && git.issues) || [];
  const gRuns = (git && git.runs) || [];
  const gWeeks = (git && git.contrib && git.contrib.weeks) || [];
  const gTotal = (git && git.contrib && git.contrib.total) || 0;
  const gWeekSum = gWeeks.length ? gWeeks[gWeeks.length - 1].d.reduce((a, b) => a + b, 0) : 0;
  const gLast7 = gWeeks.reduce((acc, wk) => acc.concat(wk.d), []).slice(-7).reduce((a, b) => a + b, 0);
  let gStreak = 0;
  for (let wi = gWeeks.length - 1; wi >= 0 && gStreak === 0; wi--) {
    const days = gWeeks[wi].d;
    for (let di = days.length - 1; di >= 0; di--) {
      if (days[di] > 0) gStreak++;
      else if (gStreak > 0) break;
    }
  }
  const gLastPush = gCommits.length ? gCommits[0].date : "";

  /* ── AI tab ── */
  const aiKeySet = String(AI_CONFIG.apiKey || "").trim().length > 0;
  const aiKeyMask = aiKeySet ? `••••${String(AI_CONFIG.apiKey).slice(-4)}` : "not set";
  const aiAliases = [
    { cmd: "매장 응대 영어 1문장", prompt: "매장에서 외국인 고객에게 쓸 자연스러운 영어 한 문장으로, 짧고 쉽게 알려줘: " },
    { cmd: "오늘 남은 단식·식사", prompt: "오늘 단식·식사 시간 기준으로 지금 무엇을 해야 하는지 3줄로 정리해줘." },
    { cmd: "이번 주 스왑", prompt: "이번 주 로건·릴리 근무를 비교해서 스왑이 필요한 날이 있는지 3줄로 알려줘." },
    { cmd: "커밋 메시지", prompt: "아래 작업을 커밋 메시지 한 줄로 만들어줘(conventional commits): " },
    { cmd: "일정 정리", prompt: "이번 주 가족 일정과 근무를 겹쳐서 놓치면 안 되는 것만 3줄로 알려줘." },
  ];

  async function askAi(raw) {
    const q = String(raw || "").trim();
    if (!q || aiBusy) return;
    const started = Date.now();
    setAiInput("");
    if (!aiKeySet) {
      setAiLog((l) => [...l.slice(-3), { q, a: `[key not set] ${AI_KEY_HINT}`, err: true, ms: 0 }]);
      return;
    }
    setAiBusy(true);
    try {
      const ctx = `오늘은 ${todayKey} ${DOW_EN[now.getDay()]}요일, 오늘 근무 ${todayShiftTxt}. 답은 한국어로, 짧게.`;
      const body = JSON.stringify({
        contents: [{ parts: [{ text: `${ctx}\n\n${q}` }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 600 },
      });
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${AI_CONFIG.model}:generateContent?key=${AI_CONFIG.apiKey}`;
      const res = await run(`curl -sS -m 30 -X POST '${url}' -H 'Content-Type: application/json' -d '${escSingle(body)}'`);
      let text = "";
      let failed = false;
      try {
        const j = JSON.parse((res && res.output) || "{}");
        if (j.error) {
          text = `[error] ${j.error.message || "API error"}`;
          failed = true;
        } else {
          const cand = (j.candidates && j.candidates[0]) || {};
          text = ((cand.content && cand.content.parts) || []).map((p) => p.text || "").join("").trim();
          if (!text) {
            text = `[empty] ${cand.finishReason || "no text"}`;
            failed = true;
          }
        }
      } catch (e) {
        text = `[error] ${String((res && res.output) || e).slice(0, 200)}`;
        failed = true;
      }
      setAiLog((l) => [...l.slice(-3), { q, a: text, err: failed, ms: Date.now() - started }]);
      if (!failed) setAiQueries((n) => n + 1);
    } catch (e) {
      setAiLog((l) => [...l.slice(-3), { q, a: `[error] ${String((e && e.message) || e)}`, err: true, ms: Date.now() - started }]);
    } finally {
      setAiBusy(false);
    }
  }

  function selectTab(id) {
    setTab(id);
    if (id === "AI") focusAi();
  }

  /* ═══════════════════ TAB: JS ═══════════════════ */
  const renderJs = () => (
    <div style={S.splitRow}>
      <div style={S.leftPane}>
        <div style={S.edContent}>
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
                <div key={r.id || i} style={S.codeRow} onClick={() => { if (r.id) { setDoneIds((d) => [...d, r.id]); completeReminder(r.id); } }}>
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
        </div>
      </div>

      <div style={{ ...S.rightPane, background: termBg }}>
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
              <div key={i} style={{ ...S.termLine, cursor: "pointer" }} onClick={() => f.url && run(`open "${f.url.replace(/"/g, '\\"')}"`)}>
                <span style={{ color: f.tag === "APPLE" ? "#569cd6" : f.tag === "KR" ? "#ce9178" : f.tag === "COMM" ? "#c586c0" : "#6a9955", minWidth: "78px", display: "inline-block" }}>[{f.tag}]</span>
                <span style={{ color: "#d4d4d4" }}>{f.title}</span>
              </div>
            ))}
          </div>
        </div>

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
            {(Array.isArray(root.socks) ? root.socks : []).slice(0, 4).map((ln, i) => {
              const parts = String(ln).trim().split(/\s+/);
              return (
                <div key={"s" + i} style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", color: "#5f6672", gap: "10px" }}>
                  <span style={{ color: "#6a9955", flexShrink: 0 }}>{parts[0]}</span>
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{parts.slice(1).join(" ")}</span>
                </div>
              );
            })}
            {(Array.isArray(root.tops) ? root.tops : []).slice(0, 3).map((ln, i) => {
              const parts = String(ln).trim().split(/\s+/);
              return (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#8e8e93" }}>
                  <span style={{ color: "#d4d4d4", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "240px" }}>{parts[0]} {parts[3]}</span>
                  <span style={{ fontVariantNumeric: "tabular-nums" }}>{parts[1]}% · {parts[2]}%</span>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "3px", flexShrink: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "11.5px" }}>
            <span style={{ color: "#6b7280" }}>~/bin:</span>
            {/* macOS 26(Tahoe): 옛 defaults write TypeToSiriEnabled -bool true 는 더 이상 먹지 않는다(사용자 확인).
                타이핑 모드 설정 경로: 시스템 설정 > 손쉬운 사용 > Siri > Type to Siri. */}
            <span style={{ color: "#c586c0", cursor: "pointer", fontWeight: 700 }} title="Siri 열기 (macOS 26은 열린 뒤 타이핑으로 입력 가능)" onClick={() => run('open -a Siri')}>./siri</span>
            <span style={{ color: "#c586c0", cursor: "pointer" }} title="시스템 설정 열기 · 손쉬운 사용 > Siri 에서 Type to Siri 켜기" onClick={() => run('open -b com.apple.systempreferences')}>./siri-setup</span>
            <span style={{ color: "#6a9955", cursor: "pointer", fontWeight: 700 }} onClick={() => run('open -a "피클" 2>/dev/null || open -a "Pickle"')}>./pickle</span>
            <span style={{ color: "#4ec9b0", cursor: "pointer" }} onClick={() => run('if pgrep -x caffeinate >/dev/null; then pkill -x caffeinate; osascript -e \'display notification "잠자기 방지 OFF" with title "caffeinate"\'; else caffeinate -d >/dev/null 2>&1 & osascript -e \'display notification "화면 켜짐 유지 ON" with title "caffeinate"\'; fi')}>./caffeinate</span>
            <span style={{ color: "#dcdcaa", cursor: "pointer" }} onClick={() => run('open "x-apple.systempreferences:"')}>./settings</span>
            <span style={{ color: "#8e8e93", cursor: "pointer", marginLeft: "auto" }} onClick={() => run('open -a Terminal')}>./tty0</span>
          </div>
          <div style={S.promptLine} onClick={() => selectTab("AI")}>
            <span style={{ color: "#6a9955", fontWeight: 700 }}>iamlxgan@MacBook</span>
            <span style={{ color: "#d4d4d4" }}>:/Users/iamlxgan/r770% </span>
            <span style={S.cursor}> </span>
            <span style={{ color: "#6e7681", marginLeft: "8px", fontSize: "10.5px" }}>ai [tab]</span>
          </div>
        </div>
      </div>
    </div>
  );

  /* ═══════════════════ TAB: CAL ═══════════════════ */
  const renderCal = () => {
    const evByDay = {};
    allEvents.forEach((ev) => {
      const tp = ev.type || "family";
      const s = ev.start;
      const e = ev.end || ev.start;
      if (tp !== "family") {
        if (s.startsWith(monthPrefix)) (evByDay[s] = evByDay[s] || []).push({ title: ev.title, type: tp });
        return;
      }
      for (let d = 1; d <= daysInMonth; d++) {
        const k = fmtKey(year, month, d);
        if (k >= s && k <= e) (evByDay[k] = evByDay[k] || []).push({ title: ev.title, type: "family" });
      }
    });
    let shiftDayCnt = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      if (coupleForDay(fmtKey(year, month, d)).length) shiftDayCnt++;
    }
    const monthWork = (() => {
      let loganDays = 0, lillyDays = 0, loganMin = 0, lillyMin = 0, bothOff = 0;
      for (let d = 1; d <= daysInMonth; d++) {
        const k = fmtKey(year, month, d);
        const l = (shiftsObj.logan || {})[k];
        const r = (shiftsObj.lilly || {})[k];
        const lw = l && l.type === "work" && l.start;
        const rw = r && r.type === "work" && r.start;
        if (lw) { loganDays++; loganMin += spanMin(l.start, l.end); }
        if (rw) { lillyDays++; lillyMin += spanMin(r.start, r.end); }
        if (!lw && !rw && (l || r)) bothOff++;
      }
      return { loganDays, lillyDays, loganHours: Math.round(loganMin / 60), lillyHours: Math.round(lillyMin / 60), bothOff };
    })();
    const blogCnt = monthEvents.filter((ev) => ev.type === "blog").length;
    const famCnt = monthEvents.filter((ev) => (ev.type || "family") === "family").length;
    return (
      <div style={{ ...S.pane, background: "#1e1e1e" }}>
        <div style={S.docHead}>
          <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
            <span style={S.docTitle}>calendar.full</span>
            <span style={S.docMeta}>// {MONTHS_EN[month]} {year} · 오늘 {todayShiftTxt}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", fontSize: "11.5px" }}>
            <span style={S.navBtn} onClick={() => setMonthOffset((m) => m - 1)}>[&lt;]</span>
            <span style={S.navBtn} onClick={() => setMonthOffset((m) => m + 1)}>[&gt;]</span>
            <span style={{ color: "#c586c0", cursor: "pointer" }} onClick={() => { setMonthOffset(0); reloadDash(); }}>[today · sync]</span>
          </div>
        </div>
        <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "8px 14px 8px", minWidth: 0 }}>
            <div style={S.calDowRow}>
              {DAYS_EN.map((d, idx) => (
                <div key={d} style={{ color: idx === 5 ? "#9cdcfe" : idx === 6 ? "#f48771" : "#8e9aa7", fontSize: "10px", letterSpacing: "0.5px", paddingLeft: "5px" }}>{d}</div>
              ))}
            </div>
            {weeks.map((wk, r) => (
              <div key={r} style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", flex: "1 1 0", minHeight: 0, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                {wk.map((day, c) => {
                  if (!day) return <div key={c} style={{ borderRight: "1px solid rgba(255,255,255,0.03)" }} />;
                  const k = fmtKey(year, month, day);
                  const isToday = k === todayKey;
                  const dt = dotByDay[k] || {};
                  const pairs = coupleForDay(k);
                  const evs = evByDay[k] || [];
                  return (
                    <div key={c} style={{ ...S.calCell, borderRight: "1px solid rgba(255,255,255,0.03)", background: isToday ? "rgba(197,134,192,0.07)" : "transparent" }} onClick={() => openCalDate(year, month, day)}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <span style={{ fontSize: "12px", fontWeight: isToday ? 700 : 500, color: isToday ? "#c586c0" : c === 5 ? "#9cdcfe" : c === 6 ? "#f48771" : "#c9ced6" }}>{day}</span>
                        <span style={{ display: "flex", gap: "3px", paddingRight: "2px" }}>
                          {dt.todo && <span style={{ width: "4px", height: "4px", borderRadius: "50%", background: "#6a9955" }} />}
                          {dt.blog && <span style={{ width: "4px", height: "4px", borderRadius: "50%", background: "#ce9178" }} />}
                        </span>
                      </div>
                      <div style={{ display: "flex", gap: "3px", marginTop: "2px", flexWrap: "wrap" }}>
                        {pairs.map((p, idx) => (
                          <span key={idx} style={{ fontSize: "9px", lineHeight: "12px", padding: "0 3px", borderRadius: "2px", color: p.color === "#79c0ff" ? "#a8d4ff" : "#ffb3ad", background: p.color === "#79c0ff" ? "rgba(86,156,214,0.20)" : "rgba(244,135,113,0.18)" }}>{p.label}</span>
                        ))}
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "1px", marginTop: "2px", overflow: "hidden" }}>
                        {evs.slice(0, 2).map((ev, idx) => (
                          <span key={idx} style={{ fontSize: "9.5px", lineHeight: "12px", color: ev.type === "blog" ? "#dcdcaa" : ev.type === "family" ? "#7fb069" : "#8e9aa7", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ev.title}</span>
                        ))}
                        {evs.length > 2 && <span style={{ fontSize: "9px", color: "#6e7681" }}>+{evs.length - 2}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
            <div style={{ display: "flex", alignItems: "center", gap: "16px", paddingTop: "7px", marginTop: "2px", borderTop: "1px solid rgba(255,255,255,0.07)", fontSize: "10.5px", color: "#8e9aa7" }}>
              <span><b style={{ color: "#d4d4d4" }}>{shiftDayCnt}</b> 근무일</span>
              <span><b style={{ color: "#7fb069" }}>{famCnt}</b> 가족일정</span>
              <span><b style={{ color: "#dcdcaa" }}>{blogCnt}</b> 블로그 마감</span>
              <span style={{ marginLeft: "auto", color: "#6e7681" }}>셀 클릭 → 일정 추가 / 캘린더 열기</span>
            </div>
          </div>
          <div style={S.calRail}>
            <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "6px" }}>// 이 달 일정 {monthEvents.length}건</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "5px", overflow: "hidden", flex: 1 }}>
              {monthEvents.length === 0 ? (
                <div style={{ fontSize: "11px", color: "#636366" }}>일정 없음</div>
              ) : monthEvents.slice(0, 14).map((ev, i) => {
                const t0 = new Date(todayKey + "T00:00:00").getTime();
                const s = new Date(ev.start + "T00:00:00").getTime();
                const e = new Date((ev.end || ev.start) + "T00:00:00").getTime();
                const ongoing = s <= t0 && e >= t0;
                const dDiff = Math.round((s - t0) / 86400000);
                const tag = ongoing ? "진행" : dDiff < 0 ? "지남" : dDiff === 0 ? "오늘" : `D-${dDiff}`;
                const isBlog = ev.type === "blog";
                return (
                  <div key={i} style={{ display: "flex", alignItems: "baseline", gap: "7px", fontSize: "11px", opacity: dDiff < 0 && !ongoing ? 0.45 : 1 }}>
                    <span style={{ color: "#8e8e93", width: "42px", flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>{ev.start.slice(5)}</span>
                    <span style={{ color: isBlog ? "#dcdcaa" : "#d4d4d4", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ev.title}</span>
                    <span style={{ color: ongoing ? "#6a9955" : dDiff <= 2 ? "#c586c0" : "#6e7681", fontSize: "10px", flexShrink: 0 }}>{tag}</span>
                  </div>
                );
              })}
            </div>
            <div style={{ borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: "7px", marginBottom: "7px" }}>
              <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "4px" }}>// 이번 달 근무</div>
              {[
                ["로건", "#569cd6", monthWork.loganDays, monthWork.loganHours],
                ["해인", "#f48771", monthWork.lillyDays, monthWork.lillyHours],
              ].map(([nm, col, dd, hh]) => (
                <div key={nm} style={{ display: "flex", fontSize: "10.5px", lineHeight: 1.9 }}>
                  <span style={{ color: col, width: "44px" }}>{nm}</span>
                  <span style={{ color: "#8e9aa7", width: "46px" }}>{dd}일</span>
                  <span style={{ color: "#d4d4d4" }}>{hh}h</span>
                </div>
              ))}
              <div style={{ display: "flex", fontSize: "10.5px", lineHeight: 1.9 }}>
                <span style={{ color: "#6e7681", width: "90px" }}>공동 휴무</span>
                <span style={{ color: "#d4d4d4" }}>{monthWork.bothOff}일</span>
              </div>
            </div>
            <div style={{ borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: "7px", display: "flex", flexDirection: "column", gap: "3px", fontSize: "10.5px", color: "#8e8e93" }}>
              <span><span style={{ color: "#569cd6" }}>{`L`}</span> 로건 · <span style={{ color: "#f48771" }}>R</span> 해인 출근시간</span>
              <span><span style={{ color: "#7fb069" }}>●</span> 가족일정　<span style={{ color: "#ce9178" }}>●</span> 블로그　<span style={{ color: "#6a9955" }}>●</span> 투두</span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  /* ═══════════════════ TAB: TODO ═══════════════════ */
  const renderTodo = () => {
    const t0 = new Date(todayKey + "T00:00:00").getTime();
    const parseDue = (r) => {
      if (!r.dueStr) return null;
      const parts = r.dueStr.split("/").map(Number);
      if (!parts[0] || !parts[1]) return null;
      const dt = new Date(now.getFullYear(), parts[0] - 1, parts[1]);
      if (dt.getTime() < t0 - 60 * 86400000) dt.setFullYear(now.getFullYear() + 1);
      return dt;
    };
    const all = todoList.concat(personalList);
    const dueSoon = [];
    all.forEach((r) => {
      const dt = parseDue(r);
      if (!dt) return;
      const diff = Math.round((dt.getTime() - t0) / 86400000);
      if (diff >= -1 && diff <= 14) dueSoon.push({ r, diff });
    });
    dueSoon.sort((a, b) => a.diff - b.diff);
    const noDue = all.filter((r) => !r.dueStr).length;
    const next7 = allEvents
      .filter((ev) => (ev.end || ev.start) >= todayKey && ev.start <= fmtD(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7)))
      .sort((a, b) => a.start.localeCompare(b.start))
      .slice(0, 7);
    const dDayOf = (k) => Math.round((new Date(k + "T00:00:00").getTime() - t0) / 86400000);
    const weekStrip = [];
    for (let i = 0; i < 7; i++) {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      const key = fmtD(dt);
      const dueCnt = all.filter((r) => r.dueStr === `${pad(dt.getMonth() + 1)}/${pad(dt.getDate())}`).length;
      weekStrip.push({ key, dow: DOW_EN[dt.getDay()], num: dt.getDate(), isToday: key === todayKey, dueCnt, pair: coupleForDay(key), fam: familyByDay[key] || "" });
    }
    return (
      <div style={{ ...S.pane, background: "#1e1e1e" }}>
        <div style={S.docHead}>
          <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
            <span style={S.docTitle}>reminders.json</span>
            <span style={S.docMeta}>// Apple 미리알림 · 완료는 클릭</span>
          </div>
          <span style={{ fontSize: "11px", color: "#8e8e93" }}>To Do {todoCnt} · Personal {personalCnt}</span>
        </div>
        <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
            <div style={{ flex: 1, display: "flex", background: "#2d2d30", gap: "1px", minHeight: 0 }}>
              {[
                { key: "todo", label: "TO DO", list: todoList, count: todoCnt, listName: "To Do", color: "#c586c0" },
                { key: "personal", label: "TO DO PERSONAL", list: personalList, count: personalCnt, listName: "To Do Personal", color: "#4ec9b0" },
              ].map((col) => (
                <div key={col.key} style={{ flex: 1, background: "#1e1e1e", display: "flex", flexDirection: "column", padding: "10px 14px", minWidth: 0 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid rgba(255,255,255,0.08)", paddingBottom: "6px", marginBottom: "6px" }}>
                    <span style={{ fontSize: "10.5px", letterSpacing: "1px", color: col.color, fontWeight: 700 }}>{col.label} <span style={{ color: "#6e7681", fontWeight: 400 }}>{col.count}</span></span>
                    <span style={{ fontSize: "11px", color: "#c586c0", cursor: "pointer" }} onClick={() => addReminder(col.listName)}>[+ add]</span>
                  </div>
                  {col.list.length === 0 ? (
                    <div style={{ fontSize: "11.5px", color: "#4b5058" }}>// 비어 있음</div>
                  ) : (
                    col.list.map((r) => (
                      <div
                        key={r.id}
                        style={{ display: "flex", alignItems: "center", gap: "9px", fontSize: "12.5px", padding: "7px 0", borderBottom: "1px solid rgba(255,255,255,0.035)", cursor: "pointer" }}
                        onClick={() => { setDoneIds((d) => [...d, r.id]); completeReminder(r.id); }}
                      >
                        <span style={{ color: "#c586c0", flexShrink: 0 }}>[ ]</span>
                        <span style={{ color: "#d4d4d4", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.name}</span>
                        {r.dueStr && <span style={{ color: "#6a9955", fontSize: "11px", flexShrink: 0 }}>{r.dueStr}</span>}
                      </div>
                    ))
                  )}
                </div>
              ))}
            </div>
            <div style={{ borderTop: "1px solid #2d2d30", padding: "8px 14px 0", flex: 1, minHeight: 0, overflow: "hidden" }}>
              <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "4px" }}>// 다음 7일 일정</div>
              {next7.length === 0 ? (
                <div style={{ fontSize: "11px", color: "#4b5058" }}>일정 없음</div>
              ) : (
                next7.map((ev, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "baseline", gap: "10px", fontSize: "11.5px", height: "24px" }}>
                    <span style={{ color: "#8e9aa7", width: "58px", flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>{ev.start.slice(5)}</span>
                    <span style={{ color: ev.type === "blog" ? "#dcdcaa" : ev.type === "family" ? "#7fb069" : "#c9ced6", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ev.title}</span>
                    <span style={{ color: "#6e7681", fontSize: "10px", width: "64px", textAlign: "right" }}>{DOW_EN[new Date(ev.start + "T00:00:00").getDay()]}</span>
                    <span style={{ color: dDayOf(ev.start) <= 1 ? "#f48771" : "#6e7681", fontSize: "10px", width: "40px", textAlign: "right" }}>{dDayStr(todayKey, ev.start) || "지남"}</span>
                  </div>
                ))
              )}
            </div>
            <div style={{ borderTop: "1px solid #2d2d30", padding: "9px 14px 10px", display: "flex", gap: "8px", flexShrink: 0 }}>
              {weekStrip.map((d) => (
                <div key={d.key} style={{ flex: 1, border: "1px solid " + (d.isToday ? "rgba(197,134,192,0.45)" : "rgba(255,255,255,0.06)"), background: d.isToday ? "rgba(197,134,192,0.06)" : "transparent", borderRadius: "3px", padding: "5px 8px", minWidth: 0 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                    <span style={{ fontSize: "9px", color: d.isToday ? "#c586c0" : "#6e7681" }}>{d.dow}</span>
                    <span style={{ fontSize: "12px", color: d.isToday ? "#c586c0" : "#c9ced6", fontWeight: d.isToday ? 700 : 400 }}>{d.num}</span>
                  </div>
                  <div style={{ fontSize: "9.5px", color: "#8e9aa7", marginTop: "3px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {d.pair.length ? d.pair.map((p) => p.label).join(" ") : "OFF"}
                  </div>
                  <div style={{ fontSize: "9px", color: "#7fb069", marginTop: "2px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", height: "12px" }}>{d.fam || ""}</div>
                  <div style={{ fontSize: "9px", color: d.dueCnt ? "#dcdcaa" : "#3b4048", marginTop: "1px" }}>{d.dueCnt ? `마감 ${d.dueCnt}` : "-"}</div>
                </div>
              ))}
            </div>
          </div>
          <div style={{ width: "300px", background: "#1e1e1e", borderLeft: "1px solid #2d2d30", padding: "10px 14px", display: "flex", flexDirection: "column", gap: "10px", minWidth: 0 }}>
            <div>
              <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "5px" }}>// 2주 안 마감</div>
              {dueSoon.length === 0 ? (
                <div style={{ fontSize: "11px", color: "#4b5058" }}>마감 임박 항목 없음</div>
              ) : (
                dueSoon.slice(0, 7).map(({ r, diff }, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "baseline", gap: "7px", fontSize: "11px", lineHeight: 2 }}>
                    <span style={{ color: diff <= 1 ? "#f48771" : diff <= 3 ? "#dcdcaa" : "#8e9aa7", width: "40px", flexShrink: 0 }}>{r.dueStr}</span>
                    <span style={{ color: "#c9ced6", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.name}</span>
                  </div>
                ))
              )}
            </div>
            <div style={{ borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: "8px" }}>
              <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "4px" }}>// 요약</div>
              {[
                ["전체", String(all.length)],
                ["마감 있음", String(all.length - noDue)],
                ["마감 없음", String(noDue)],
              ].map(([k, v]) => (
                <div key={k} style={{ display: "flex", fontSize: "11px", lineHeight: 2 }}>
                  <span style={{ color: "#6e7681", width: "72px" }}>{k}</span>
                  <span style={{ color: "#d4d4d4" }}>{v}</span>
                </div>
              ))}
            </div>
            <div style={{ borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: "8px", marginTop: "auto", fontSize: "10.5px", color: "#6e7681", display: "flex", flexDirection: "column", gap: "3px" }}>
              <span>[ ] 클릭 → 완료 처리</span>
              <span>[+ add] → 새 미리알림</span>
              <span>민원·과태료 성격 항목은 화면 공유 대비 표시하지 않음</span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  /* ═══════════════════ TAB: SHIFT ═══════════════════ */
  const renderShift = () => {
    const coverage = weekDays.map((wd, i) => rosterRows.filter((rw) => rw.cells[i] && rw.cells[i].kind === "work").length);
    const maxCover = Math.max(1, ...coverage);
    const awayList = [];
    rosterRows.forEach((rw) => {
      rw.cells.forEach((cell, i) => {
        if (cell.kind === "away") awayList.push({ name: rw.name, color: rw.color, key: weekDays[i].key, label: cell.label });
      });
    });
    const memberStats = rosterRows.map((rw) => ({
      name: rw.name, color: rw.color, hours: rw.hours,
      work: rw.cells.filter((c) => c.kind === "work").length,
      away: rw.cells.filter((c) => c.kind === "away").length,
      off: rw.cells.filter((c) => c.kind === "off").length,
    }));
    const coupleOff = weekDays.filter((wd) => {
      const l = (shiftsObj.logan || {})[wd.key];
      const r = (shiftsObj.lilly || {})[wd.key];
      const lOff = !l || l.type !== "work";
      const rOff = !r || r.type !== "work";
      return lOff && rOff && (l || r);
    });
    return (
      <div style={{ ...S.pane, background: "#1e1e1e" }}>
        <div style={S.docHead}>
          <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
            <span style={S.docTitle}>my-shift.tsv</span>
            <span style={S.docMeta}>// R770 Hanam · {fmtKey(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate())} ~</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", fontSize: "11.5px" }}>
            <span style={S.navBtn} onClick={() => setWeekOffset((w) => w - 1)}>[&lt;]</span>
            <span style={S.navBtn} onClick={() => setWeekOffset((w) => w + 1)}>[&gt;]</span>
            <span style={{ color: "#c586c0", cursor: "pointer" }} onClick={() => { setWeekOffset(0); reloadDash(); }}>[이번 주 · sync]</span>
          </div>
        </div>
        <div style={{ padding: "9px 16px 6px", flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
          <div style={{ display: "grid", gridTemplateColumns: "112px repeat(7, 1fr) 56px", fontSize: "10px", color: "#8e9aa7", borderBottom: "1px solid rgba(255,255,255,0.1)", paddingBottom: "5px" }}>
            <span>MEMBER</span>
            {weekDays.map((wd) => (
              <span key={wd.key} style={{ textAlign: "center", color: wd.isToday ? "#c586c0" : wd.weekend ? (wd.dow === "SAT" ? "#9cdcfe" : "#f48771") : "#8e9aa7", fontWeight: wd.isToday ? 700 : 400 }}>
                {wd.dow} {pad(wd.num)}
              </span>
            ))}
            <span style={{ textAlign: "right" }}>HRS</span>
          </div>
          {rosterRows.map((rw) => (
            <div key={rw.id} style={{ display: "grid", gridTemplateColumns: "112px repeat(7, 1fr) 56px", alignItems: "center", borderBottom: "1px solid rgba(255,255,255,0.045)", height: "46px", fontSize: "11.5px" }}>
              <span style={{ color: rw.color, fontWeight: rw.id === "logan" || rw.id === "lilly" ? 700 : 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{rw.name}</span>
              {rw.cells.map((cell, i) => (
                <span key={i} style={{ textAlign: "center", background: weekDays[i].isToday ? "rgba(197,134,192,0.07)" : "transparent", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: "3px" }}>
                  {cell.kind === "work" ? (
                    <span>
                      <span style={{ color: rw.id === "logan" || rw.id === "lilly" ? rw.color : "#c9ced6" }}>{hhmm(cell.start)}</span>
                      {cell.end && <span style={{ color: "#5f6672", fontSize: "9.5px" }}>–{hhmm(cell.end)}</span>}
                    </span>
                  ) : cell.kind === "away" ? (
                    <span style={{ color: "#e3b341", fontSize: "10px" }}>{cell.label}</span>
                  ) : cell.kind === "off" ? (
                    <span style={{ color: "#525862", fontSize: "10px" }}>OFF</span>
                  ) : (
                    <span style={{ color: "#3b4048" }}>·</span>
                  )}
                </span>
              ))}
              <span style={{ textAlign: "right", color: rw.hours > 0 ? "#8e9aa7" : "#3b4048", fontSize: "10.5px" }}>{rw.hours > 0 ? rw.hours.toFixed(1) : "-"}</span>
            </div>
          ))}
          <div style={{ display: "flex", gap: "18px", padding: "9px 0 4px", fontSize: "10.5px", color: "#8e8e93" }}>
            <span><span style={{ color: "#e3b341" }}>연차</span> = Time Away</span>
            <span><span style={{ color: "#525862" }}>OFF</span> = 휴무</span>
            <span><span style={{ color: "#3b4048" }}>·</span> = 근무표 없음</span>
            <span style={{ color: "#6e7681" }}>읽기 전용</span>
          </div>
          <div style={{ display: "flex", gap: "22px", height: "200px", flexShrink: 0, borderTop: "1px solid rgba(255,255,255,0.08)", marginTop: "4px", paddingTop: "9px", overflow: "hidden" }}>
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
              <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "6px" }}>// 일별 근무 인원</div>
              <div style={{ display: "flex", alignItems: "flex-end", gap: "10px", height: "150px" }}>
                {weekDays.map((wd, i) => (
                  <div key={wd.key} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "3px" }}>
                    <span style={{ fontSize: "10px", color: wd.isToday ? "#c586c0" : "#8e9aa7" }}>{coverage[i]}명</span>
                    <div style={{ width: "100%", maxWidth: "46px", height: `${Math.round((coverage[i] / maxCover) * 84) + 6}px`, background: wd.isToday ? "rgba(197,134,192,0.5)" : "rgba(255,255,255,0.18)", borderRadius: "1px" }} />
                    <span style={{ fontSize: "9px", color: "#6e7681" }}>{wd.dow.slice(0, 3)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div style={{ width: "336px", minWidth: 0 }}>
              <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "5px" }}>## 멤버별 합계</div>
              <div style={{ display: "grid", gridTemplateColumns: "104px 1fr 1fr 1fr 1fr", fontSize: "9.5px", color: "#8e9aa7", borderBottom: "1px solid rgba(255,255,255,0.09)", paddingBottom: "4px" }}>
                <span>MEMBER</span><span style={{ textAlign: "right" }}>근무</span><span style={{ textAlign: "right" }}>시간</span><span style={{ textAlign: "right" }}>연차</span><span style={{ textAlign: "right" }}>OFF</span>
              </div>
              {memberStats.map((m) => (
                <div key={m.name} style={{ display: "grid", gridTemplateColumns: "104px 1fr 1fr 1fr 1fr", alignItems: "center", fontSize: "11px", height: "23px", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                  <span style={{ color: m.color, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name}</span>
                  <span style={{ textAlign: "right", color: m.work ? "#d4d4d4" : "#4b5058", fontVariantNumeric: "tabular-nums" }}>{m.work}</span>
                  <span style={{ textAlign: "right", color: m.hours ? "#8e9aa7" : "#4b5058", fontVariantNumeric: "tabular-nums" }}>{m.hours ? m.hours.toFixed(1) : "-"}</span>
                  <span style={{ textAlign: "right", color: m.away ? "#e3b341" : "#4b5058" }}>{m.away || "-"}</span>
                  <span style={{ textAlign: "right", color: m.off ? "#8e9aa7" : "#4b5058" }}>{m.off || "-"}</span>
                </div>
              ))}
            </div>
            <div style={{ width: "196px", minWidth: 0 }}>
              <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "6px" }}>// Time Away</div>
              {awayList.length === 0 ? (
                <div style={{ fontSize: "11px", color: "#4b5058" }}>없음</div>
              ) : (
                awayList.map((a, i) => (
                  <div key={i} style={{ display: "flex", gap: "6px", fontSize: "10.5px", lineHeight: 1.9 }}>
                    <span style={{ color: a.color, width: "52px", flexShrink: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.name}</span>
                    <span style={{ color: "#8e9aa7" }}>{a.key.slice(5)}</span>
                    <span style={{ color: "#e3b341" }}>{a.label}</span>
                  </div>
                ))
              )}
              <div style={{ fontSize: "10px", color: "#6a9955", margin: "8px 0 4px" }}>// 부부 공동 휴무</div>
              {coupleOff.length === 0 ? (
                <div style={{ fontSize: "11px", color: "#4b5058" }}>없음</div>
              ) : (
                <div style={{ display: "flex", gap: "5px", flexWrap: "wrap" }}>
                  {coupleOff.map((wd, i) => (
                    <span key={i} style={{ fontSize: "10px", color: "#d4d4d4", border: "1px solid #3c3c40", borderRadius: "2px", padding: "0 5px" }}>{wd.dow} {pad(wd.num)}</span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  /* ═══════════════════ TAB: HEALTH ═══════════════════ */
  const renderHealthCard = (who, card) => (
    <div key={who.id} style={{ flex: 1, background: "#1a1b1f", border: "1px solid #2d2d30", borderRadius: "4px", padding: "11px 14px", display: "flex", flexDirection: "column", gap: "8px", minWidth: 0 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span style={{ color: who.color, fontWeight: 700, fontSize: "12px", letterSpacing: "0.6px" }}>{who.label}</span>
        <span style={{ color: "#6e7681", fontSize: "10.5px" }}>목표 {card.goal.toLocaleString()} kcal</span>
      </div>
      <div>
        <div style={{ display: "flex", alignItems: "baseline", gap: "8px" }}>
          <span style={{ color: "#e6e9ee", fontSize: "22px", fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{card.kcal.toLocaleString()}</span>
          <span style={{ color: "#8e9aa7", fontSize: "10.5px" }}>kcal · 잔여 {Math.max(0, card.goal - card.kcal).toLocaleString()}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "4px" }}>
          <Bar pct={(card.kcal / card.goal) * 100} color={who.color} />
          <span style={{ color: card.kcal > card.goal ? "#f48771" : "#8e9aa7", fontSize: "10.5px", width: "34px", textAlign: "right" }}>{Math.round((card.kcal / card.goal) * 100)}%</span>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "5px", fontSize: "11.5px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ color: "#8e9aa7", width: "46px" }}>water</span>
          <Bar pct={(card.water / card.waterGoal) * 100} color="#4ec9b0" height="4px" />
          <span style={{ color: "#d4d4d4", width: "86px", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{card.water}/{card.waterGoal}ml</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ color: "#8e9aa7", width: "46px" }}>workout</span>
          <span style={{ color: card.worked ? "#6a9955" : "#525862" }}>{card.worked ? "[done]" : "[  ]"}</span>
          <span style={{ color: "#8e9aa7", fontSize: "10.5px" }}>{card.worked ? "오늘 운동 완료" : "오늘 기록 없음"}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <span style={{ color: "#8e9aa7", width: "46px" }}>fast</span>
          <span style={{ color: card.fastColor }}>{card.fastLabel}</span>
          <Bar pct={card.fastPct} color={card.fastColor} height="4px" />
        </div>
        <div style={{ color: "#8e9aa7", fontSize: "10.5px", paddingLeft: "54px" }}>{card.fastDetail}</div>
      </div>
      <div style={{ borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: "6px" }}>
        <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "3px" }}>// 오늘 식단</div>
        {card.meals.length === 0 ? (
          <div style={{ fontSize: "11px", color: "#4b5058" }}>기록 없음 · 앱에서 추가</div>
        ) : (
          card.meals.slice(-4).map((m, i) => (
            <div key={i} style={{ display: "flex", gap: "7px", fontSize: "11px", color: "#c9ced6", lineHeight: 1.55 }}>
              <span style={{ color: "#6e7681", width: "52px", flexShrink: 0 }}>{m.meal}</span>
              <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.name}</span>
              <span style={{ color: "#8e9aa7", flexShrink: 0 }}>{m.kcal}</span>
            </div>
          ))
        )}
      </div>
      <div style={{ fontSize: "10px", color: "#6a9955", marginTop: "2px", marginBottom: "2px" }}>// 최근 7일</div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: "3px", height: "34px" }}>
        {card.last7.map((v, i) => (
          <div key={i} style={{ flex: 1, height: `${Math.min(100, (v / Math.max(card.goal, 1)) * 100)}%`, minHeight: "2px", background: i === 6 ? who.color : "rgba(255,255,255,0.18)" }} title={`${v} kcal`} />
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "9px", color: "#525862" }}>
        <span>7일 전</span>
        <span>오늘</span>
      </div>
    </div>
  );

  const renderHealth = () => {
    const weekKeys = [];
    for (let i = 6; i >= 0; i--) {
      const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      weekKeys.push({ key: fmtD(dt), dow: DOW_EN[dt.getDay()], num: dt.getDate() });
    }
    const recent = hEntries.slice().sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 12);
    const summaryRows = whoMeta.map((w) => {
      const card = w.id === "logan" ? hLogan : hLily;
      const nonZero = card.last7.filter((v) => v > 0);
      const avg = nonZero.length ? Math.round(nonZero.reduce((a, b) => a + b, 0) / nonZero.length) : 0;
      const fastOk = weekKeys.filter((d) => hFastDays[`${w.id}|${d.key}`]).length;
      const under = card.last7.filter((v) => v > 0 && v <= card.goal).length;
      return { w, avg, fastOk, under, goal: card.goal };
    });
    return (
      <div style={{ ...S.pane, background: "#1e1e1e" }}>
        <div style={S.docHead}>
          <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
            <span style={S.docTitle}>fast.log</span>
            <span style={S.docMeta}>// 같이어트 · 부부 기록 {healthStamp ? `· 마지막 ${healthStamp}` : ""}</span>
          </div>
          <span style={{ fontSize: "11px", color: "#c586c0", cursor: "pointer" }} onClick={() => run('open "https://iamlxgan.github.io/24-7/"')}>[open app ↗]</span>
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "12px 16px 8px", gap: "10px", minHeight: 0 }}>
          <div style={{ display: "flex", gap: "12px", flex: "0 0 auto" }}>
            {renderHealthCard(whoMeta[0], hLogan)}
            {renderHealthCard(whoMeta[1], hLily)}
          </div>
          <div style={{ flex: 1, minHeight: 0, display: "flex", gap: "12px" }}>
            <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "6px" }}>## 최근 기록</div>
              <div style={{ display: "grid", gridTemplateColumns: "58px 48px 1fr 44px", fontSize: "10px", color: "#8e9aa7", borderBottom: "1px solid rgba(255,255,255,0.09)", paddingBottom: "4px" }}>
                <span>DATE</span><span>WHO</span><span>ITEM</span><span style={{ textAlign: "right" }}>KCAL</span>
              </div>
              {recent.length === 0 ? (
                <div style={{ fontSize: "11px", color: "#4b5058", paddingTop: "6px" }}>기록 없음</div>
              ) : (
                recent.map((e, i) => (
                  <div key={i} style={{ display: "grid", gridTemplateColumns: "58px 48px 1fr 44px", alignItems: "center", fontSize: "11px", height: "27px", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                    <span style={{ color: "#8e9aa7", fontVariantNumeric: "tabular-nums" }}>{String(e.date || "").slice(5)}</span>
                    <span style={{ color: e.who === "logan" ? "#79c0ff" : "#ff7b72" }}>{e.who === "logan" ? "로건" : "해인"}</span>
                    <span style={{ color: "#c9ced6", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      <span style={{ color: "#6e7681", marginRight: "6px" }}>{e.meal}</span>{e.name}
                    </span>
                    <span style={{ color: "#d4d4d4", textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{e.kcal}</span>
                  </div>
                ))
              )}
            </div>
            <div style={{ width: "310px", minWidth: 0, display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "6px" }}>## 이번 주</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "3px", marginBottom: "8px" }}>
                {weekKeys.map((d) => (
                  <div key={d.key} style={{ border: "1px solid " + (d.key === todayKey ? "#3c3c40" : "transparent"), background: "rgba(255,255,255,0.03)", padding: "3px 2px", textAlign: "center" }}>
                    <div style={{ fontSize: "8.5px", color: "#6e7681" }}>{d.dow}</div>
                    <div style={{ fontSize: "10px", color: d.key === todayKey ? "#c586c0" : "#8e9aa7" }}>{d.num}</div>
                  </div>
                ))}
              </div>
              {summaryRows.map(({ w, avg, fastOk, under, goal }) => (
                <div key={w.id} style={{ marginBottom: "8px" }}>
                  <div style={{ fontSize: "10px", color: w.color, marginBottom: "2px" }}>{w.label}</div>
                  <div style={{ display: "flex", fontSize: "10.5px", lineHeight: 1.85, color: "#8e9aa7" }}>
                    <span style={{ width: "76px" }}>단식 성공</span>
                    <span style={{ color: fastOk > 0 ? "#6a9955" : "#525862" }}>{fastOk}일 / 7일</span>
                  </div>
                  <div style={{ display: "flex", fontSize: "10.5px", lineHeight: 1.85, color: "#8e9aa7" }}>
                    <span style={{ width: "76px" }}>평균 섭취</span>
                    <span style={{ color: avg > goal ? "#f48771" : "#d4d4d4" }}>{avg ? `${avg.toLocaleString()} kcal` : "-"}</span>
                  </div>
                  <div style={{ display: "flex", fontSize: "10.5px", lineHeight: 1.85, color: "#8e9aa7" }}>
                    <span style={{ width: "76px" }}>목표 이내</span>
                    <span style={{ color: "#d4d4d4" }}>{under}일</span>
                  </div>
                </div>
              ))}
              <div style={{ marginTop: "auto", fontSize: "10px", color: "#6e7681", borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: "6px", lineHeight: 1.6 }}>
                앱이 꺼져 있어도 이 탭은 textdb 기록을 3분마다 읽습니다
              </div>
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: "7px", fontSize: "10.5px", color: "#8e8e93", flexShrink: 0 }}>
            <span>식사창 {hSettings.logan && hSettings.logan.eatStart ? `${hSettings.logan.eatStart}–${hSettings.logan.eatEnd} (로건)` : "로건 -"} · {hSettings.lily && hSettings.lily.eatStart ? `${hSettings.lily.eatStart}–${hSettings.lily.eatEnd} (해인)` : "해인 -"}</span>
            <span style={{ color: health ? "#6e7681" : "#8e8e93" }}>{health ? "textdb 동기화 · 3분 캐시" : "데이터 없음"}</span>
          </div>
        </div>
      </div>
    );
  };

  /* ═══════════════════ TAB: GIT ═══════════════════ */
  const contribColor = (n) => {
    if (!n) return "rgba(255,255,255,0.09)";
    if (n <= 2) return "#0e4429";
    if (n <= 5) return "#006d32";
    if (n <= 8) return "#26a641";
    return "#39d353";
  };
  const renderGit = () => {
    const monthMarks = [];
    let lastMonth = "";
    gWeeks.forEach((wk, i) => {
      const first = (wk.s && wk.s[0]) || "";
      const m = first.slice(5, 7);
      if (m && m !== lastMonth) {
        monthMarks.push({ i, label: MONTHS_SHORT[Number(m) - 1] || "" });
        lastMonth = m;
      }
    });
    const last7 = gWeeks.length ? gWeeks.reduce((acc, wk) => acc.concat(wk.d), []).slice(-7) : [];
    const monthTotals = [];
    try {
      const by = {};
      gWeeks.forEach((wk) => wk.d.forEach((n, i) => {
        const m = String((wk.s && wk.s[i]) || "").slice(0, 7);
        if (m) by[m] = (by[m] || 0) + n;
      }));
      Object.keys(by).sort().forEach((m) => monthTotals.push({ label: MONTHS_SHORT[Number(m.slice(5, 7)) - 1], n: by[m] }));
    } catch (e) {}
    const gActivity = [];
    gCommits.forEach((c) => gActivity.push({ kind: "commit", text: `${c.sha} ${c.msg}`, date: c.date, ok: true }));
    gRuns.forEach((r) => gActivity.push({ kind: "ci", text: `${r.name} ${r.concl === "success" ? "success" : r.concl || r.status}`, date: r.updated, ok: r.concl === "success" }));
    gActivity.sort((a, b) => String(b.date).localeCompare(String(a.date)));
    return (
      <div style={{ ...S.pane, background: "#1e1e1e" }}>
        <div style={S.docHead}>
          <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
            <span style={S.docTitle}>github.md</span>
            <span style={S.docMeta}>// @iamlxgan · iamlxgan/r770-shifts</span>
          </div>
          <div style={{ display: "flex", gap: "14px", fontSize: "11px" }}>
            <span style={{ color: "#c586c0", cursor: "pointer" }} onClick={() => { run("rm -f /tmp/r770-dash-slow.json"); reloadDash(); }}>[refresh]</span>
            <span style={{ color: "#4ec9b0", cursor: "pointer" }} onClick={() => run('open "https://github.com/iamlxgan/r770-shifts"')}>[gh: open]</span>
          </div>
        </div>
        <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
          <div style={{ flex: 1, padding: "10px 16px", minWidth: 0, display: "flex", flexDirection: "column", gap: "10px" }}>
            <div>
              <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
                <span style={{ fontSize: "10px", color: "#6a9955" }}>## contributions</span>
                <span style={{ fontSize: "10.5px", color: "#8e9aa7" }}>last 40 weeks · {gTotal} commits</span>
              </div>
              <div style={{ position: "relative", marginTop: "4px", paddingTop: "12px" }}>
                <div style={{ position: "absolute", top: "0", left: "0", right: "0", height: "11px", fontSize: "8.5px", color: "#6e7681" }}>
                  {monthMarks.map((mm, i) => (
                    <span key={i} style={{ position: "absolute", left: `${(mm.i / Math.max(1, gWeeks.length)) * 100}%` }}>{mm.label}</span>
                  ))}
                </div>
                <div style={{ display: "flex", gap: "2px" }}>
                  {gWeeks.length === 0 ? (
                    <span style={{ fontSize: "11px", color: "#4b5058" }}>gh 데이터 없음 · {git ? "기록 없음" : "gh 설치/로그인 필요"}</span>
                  ) : (
                    gWeeks.map((wk, wi) => (
                      <div key={wi} style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                        {wk.d.map((n, di) => (
                          <div key={di} style={{ width: "11px", height: "11px", borderRadius: "2px", background: contribColor(n) }} title={`${wk.s[di]} · ${n}`} />
                        ))}
                      </div>
                    ))
                  )}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "4px", marginTop: "6px", fontSize: "9.5px", color: "#6e7681" }}>
                  <span>less</span>
                  {[0, 1, 3, 6, 10].map((n) => (
                    <span key={n} style={{ width: "9px", height: "9px", borderRadius: "2px", background: contribColor(n), display: "inline-block" }} />
                  ))}
                  <span>more</span>
                  <span style={{ marginLeft: "auto", color: "#dcdcaa" }}>이번 주 {gWeekSum} · 연속 {gStreak}일</span>
                </div>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "flex-end", gap: "4px", height: "34px" }}>
              {last7.map((n, i) => (
                <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center", gap: "2px", height: "100%" }}>
                  <div style={{ width: "100%", height: `${Math.max(3, (n / Math.max(1, Math.max(...last7))) * 22)}px`, background: contribColor(n) }} />
                  <span style={{ fontSize: "8px", color: "#525862" }}>{["F", "S", "S", "M", "T", "W", "T"][i] || ""}</span>
                </div>
              ))}
              <span style={{ fontSize: "9.5px", color: "#6e7681", marginLeft: "6px" }}>최근 7일 커밋</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: "6px" }}>
              {[
                ["commit 7d", String(gLast7), "#6a9955"],
                ["PR open", String(gPulls.length), "#4ec9b0"],
                ["issues", String(gIssues.length), "#dcdcaa"],
                ["stars", String((git && git.stars) || 0), "#c586c0"],
                ["last push", fmtAgo(gLastPush) || "-", "#569cd6"],
              ].map(([lbl, val, col]) => (
                <div key={lbl} style={{ background: "#1a1b1f", border: "1px solid #2d2d30", borderRadius: "3px", padding: "5px 8px" }}>
                  <div style={{ fontSize: "9px", color: "#6e7681", letterSpacing: "0.4px" }}>{lbl}</div>
                  <div style={{ fontSize: "14px", color: col, fontWeight: 700 }}>{val}</div>
                </div>
              ))}
            </div>
            <div>
              <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "4px" }}>## commits</div>
              {gCommits.length === 0 ? (
                <span style={{ fontSize: "11px", color: "#4b5058" }}>-</span>
              ) : (
                gCommits.slice(0, 6).map((c, i) => (
                  <div key={i} style={{ display: "flex", gap: "8px", fontSize: "11px", lineHeight: 1.7, cursor: "pointer" }} onClick={() => run('open "https://github.com/iamlxgan/r770-shifts/commits/main"')}>
                    <span style={{ color: "#e3b341", flexShrink: 0 }}>{c.sha}</span>
                    <span style={{ color: "#d4d4d4", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.msg}</span>
                    <span style={{ color: "#6e7681", flexShrink: 0 }}>{fmtAgo(c.date)}</span>
                  </div>
                ))
              )}
            </div>
            <div style={{ borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: "8px", flex: 1, minHeight: 0, overflow: "hidden" }}>
              <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "4px" }}>## activity</div>
              {gActivity.slice(0, 9).map((a, i) => (
                <div key={i} style={{ display: "flex", gap: "8px", fontSize: "10.5px", lineHeight: 1.85, color: "#8e9aa7" }}>
                  <span style={{ color: a.kind === "ci" ? (a.ok ? "#6a9955" : "#f48771") : "#e3b341", width: "52px", flexShrink: 0 }}>{a.kind === "ci" ? (a.ok ? "ci ok" : "ci ng") : "commit"}</span>
                  <span style={{ color: "#c9ced6", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.text}</span>
                  <span style={{ color: "#6e7681", flexShrink: 0 }}>{fmtAgo(a.date)}</span>
                </div>
              ))}
            </div>
          </div>
          <div style={{ width: "38%", borderLeft: "1px solid #2d2d30", padding: "10px 14px", display: "flex", flexDirection: "column", gap: "9px", minWidth: 0 }}>
            <div>
              <div style={{ fontSize: "10px", color: "#6a9955" }}>$ gh pr list --limit 5</div>
              {gPulls.length === 0 ? (
                <div style={{ fontSize: "11px", color: "#4b5058", marginTop: "2px" }}>no open pull requests</div>
              ) : (
                gPulls.slice(0, 3).map((p) => (
                  <div key={p.num} style={{ display: "flex", gap: "7px", fontSize: "11px", marginTop: "2px" }}>
                    <span style={{ color: "#c586c0" }}>#{p.num}</span>
                    <span style={{ color: "#d4d4d4", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.title}</span>
                    <span style={{ color: "#6e7681" }}>{p.branch}</span>
                  </div>
                ))
              )}
            </div>
            <div>
              <div style={{ fontSize: "10px", color: "#6a9955" }}>$ gh issue list</div>
              {gIssues.length === 0 ? (
                <div style={{ fontSize: "11px", color: "#4b5058", marginTop: "2px" }}>no open issues</div>
              ) : (
                gIssues.slice(0, 4).map((it) => (
                  <div key={it.num} style={{ display: "flex", gap: "7px", fontSize: "11px", marginTop: "2px" }}>
                    <span style={{ color: "#e3b341" }}>#{it.num}</span>
                    <span style={{ color: "#d4d4d4", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{it.title}</span>
                    <span style={{ color: "#6e7681" }}>{it.comments ? `${it.comments}c` : fmtAgo(it.updated)}</span>
                  </div>
                ))
              )}
            </div>
            <div>
              <div style={{ fontSize: "10px", color: "#6a9955" }}>$ gh run list --limit 5</div>
              {gRuns.length === 0 ? (
                <div style={{ fontSize: "11px", color: "#4b5058", marginTop: "2px" }}>-</div>
              ) : (
                gRuns.slice(0, 5).map((r, i) => (
                  <div key={i} style={{ display: "flex", gap: "7px", fontSize: "11px", marginTop: "2px" }}>
                    <span style={{ color: r.concl === "success" ? "#6a9955" : r.status === "in_progress" ? "#dcdcaa" : "#f48771" }}>{r.concl === "success" ? "OK" : r.status === "in_progress" ? ".." : "NG"}</span>
                    <span style={{ color: "#d4d4d4", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.name}</span>
                    <span style={{ color: "#6e7681" }}>{fmtAgo(r.updated)}</span>
                  </div>
                ))
              )}
            </div>
            <div style={{ borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: "7px" }}>
              <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "4px" }}>## 요약</div>
              {[
                ["이번 주", String(gWeekSum)],
                ["최근 7일", String(gLast7)],
                ["40주 합계", String(gTotal)],
                ["연속", `${gStreak}일`],
              ].map(([k, v]) => (
                <div key={k} style={{ display: "flex", fontSize: "10.5px", lineHeight: 1.9 }}>
                  <span style={{ color: "#6e7681", width: "76px" }}>{k}</span>
                  <span style={{ color: "#d4d4d4" }}>{v}</span>
                </div>
              ))}
            </div>
            <div style={{ marginTop: "auto", borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: "7px", fontSize: "10px", color: "#6e7681", lineHeight: 1.7 }}>
              <div>$ gh repo view</div>
              <div style={{ color: "#8e9aa7" }}>
                {(git && git.lang) || "JavaScript"} · [{(git && git.branch) || "main"}] · forks {(git && git.forks) || 0}
              </div>
              <div style={{ marginTop: "3px" }}>{git && git.ok ? "3분 캐시 · gh api" : "gh 미연결: 터미널에서 gh auth login"}</div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  /* ═══════════════════ TAB: WATCH ═══════════════════ */
  const watchSorted = WATCHES.slice().sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const renderWatch = () => {
    const t0 = new Date(todayKey + "T00:00:00").getTime();
    const withDiff = watchSorted.map((w) => {
      const dt = new Date(w.date + "T00:00:00");
      return { ...w, dt, diff: Math.round((dt.getTime() - t0) / 86400000) };
    });
    const next = withDiff.find((w) => w.diff >= 0) || null;
    const upcoming = withDiff.filter((w) => w.diff >= 0);
    const span = 30;
    return (
      <div style={{ ...S.pane, background: "#1e1e1e" }}>
        <div style={S.docHead}>
          <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
            <span style={S.docTitle}>watchlist.json</span>
            <span style={S.docMeta}>// D-day · 지난 항목은 흐리게</span>
          </div>
          <span style={{ fontSize: "11px", color: "#8e8e93" }}>{upcoming.length} open</span>
        </div>
        <div style={{ flex: 1, padding: "12px 18px 10px", display: "flex", flexDirection: "column", minHeight: 0 }}>
          <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", paddingBottom: "12px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
            <div>
              <div style={{ fontSize: "10px", color: "#6a9955", letterSpacing: "0.6px" }}>NEXT</div>
              {next ? (
                <>
                  <div style={{ fontSize: "22px", color: "#e6e9ee", fontWeight: 700, marginTop: "3px" }}>{next.title}</div>
                  <div style={{ fontSize: "11.5px", color: "#8e9aa7", marginTop: "3px" }}>
                    {next.date} {DOW_EN[next.dt.getDay()]} · {next.diff === 0 ? "오늘" : `${next.diff}일 남음`}
                  </div>
                </>
              ) : (
                <div style={{ fontSize: "18px", color: "#6b7280", marginTop: "3px" }}>예정된 항목 없음</div>
              )}
            </div>
            <div style={{ display: "flex", alignItems: "baseline", gap: "14px" }}>
              {next && (
                <span style={{ fontSize: "34px", fontWeight: 700, color: next.diff <= 1 ? "#f48771" : next.diff <= 7 ? "#dcdcaa" : "#8e9aa7", fontVariantNumeric: "tabular-nums" }}>
                  {next.diff === 0 ? "D-DAY" : `D-${next.diff}`}
                </span>
              )}
              <span style={{ fontSize: "11px", color: "#c586c0", cursor: "pointer" }} onClick={() => run('open -a Calendar')}>[calendar]</span>
            </div>
          </div>
          <div style={{ padding: "16px 0 6px" }}>
            <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "18px" }}>## next 30 days</div>
            <div style={{ position: "relative", height: "54px", margin: "0 34px" }}>
              <div style={{ position: "absolute", top: "26px", left: 0, right: 0, height: "1px", background: "rgba(255,255,255,0.12)" }} />
              {[0, 7, 14, 21, 30].map((d) => (
                <span key={d} style={{ position: "absolute", top: "30px", left: `${(d / span) * 100}%`, transform: "translateX(-50%)", fontSize: "9px", color: "#525862" }}>+{d}d</span>
              ))}
              <span style={{ position: "absolute", top: "18px", left: "0", transform: "translateX(-50%)", width: "1px", height: "16px", background: "#c586c0" }} />
              {withDiff.filter((w) => w.diff >= 0 && w.diff <= span).map((w, i) => {
                const pct = (w.diff / span) * 100;
                const shift = pct < 10 ? "translateX(0)" : pct > 88 ? "translateX(-100%)" : "translateX(-50%)";
                return (
                <div key={i} style={{ position: "absolute", top: "0", left: `${pct}%`, transform: shift, textAlign: "center", width: "96px" }}>
                  <div style={{ fontSize: "9px", color: w.diff <= 1 ? "#f48771" : w.diff <= 7 ? "#dcdcaa" : "#8e9aa7", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{w.title}</div>
                  <div style={{ width: "7px", height: "7px", borderRadius: "50%", background: w.diff <= 1 ? "#f48771" : w.diff <= 7 ? "#dcdcaa" : "#8e9aa7", margin: "2px auto 0" }} />
                </div>
                );
              })}
            </div>
          </div>
          <div style={{ flex: 1, minHeight: 0, marginTop: "6px", borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: "8px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "64px 1fr 104px 90px", fontSize: "10px", color: "#8e9aa7", borderBottom: "1px solid rgba(255,255,255,0.08)", paddingBottom: "5px" }}>
              <span>D-DAY</span>
              <span>TITLE</span>
              <span style={{ textAlign: "right" }}>DATE</span>
              <span style={{ textAlign: "right" }}>남은 날</span>
            </div>
            {withDiff.map((w, i) => {
              const past = w.diff < 0;
              const badge = w.diff === 0 ? "D-DAY" : w.diff > 0 ? `D-${w.diff}` : "지남";
              const col = past ? "#4b5058" : w.diff <= 1 ? "#f48771" : w.diff <= 7 ? "#dcdcaa" : "#8e9aa7";
              return (
                <div key={i} style={{ display: "grid", gridTemplateColumns: "64px 1fr 104px 90px", alignItems: "center", fontSize: "12px", height: "52px", borderBottom: "1px solid rgba(255,255,255,0.045)", cursor: "pointer", opacity: past ? 0.5 : 1 }} onClick={() => run('open -a Calendar')}>
                  <span>
                    <span style={{ color: past ? "#4b5058" : "#1e1e1e", background: past ? "transparent" : col, padding: "1px 5px", borderRadius: "2px", fontSize: "10px", fontWeight: past ? 400 : 700 }}>{badge}</span>
                  </span>
                  <span style={{ color: past ? "#6b7280" : "#d4d4d4", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{w.title}</span>
                  <span style={{ textAlign: "right", color: "#8e9aa7", fontVariantNumeric: "tabular-nums" }}>{w.date.slice(5)} {DOW_EN[w.dt.getDay()]}</span>
                  <span style={{ textAlign: "right", color: col, fontVariantNumeric: "tabular-nums" }}>{w.diff === 0 ? "오늘" : past ? `${-w.diff}일 전` : `${w.diff}일`}</span>
                </div>
              );
            })}
            <div style={{ marginTop: "10px", borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: "8px" }}>
              <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "3px" }}>## 지난 항목</div>
              {withDiff.filter((w) => w.diff < 0).length === 0 ? (
                <div style={{ fontSize: "10.5px", color: "#4b5058" }}>없음 · 지나면 지우지 않아도 여기에 흐리게 남습니다</div>
              ) : (
                withDiff.filter((w) => w.diff < 0).map((w, i) => (
                  <div key={i} style={{ display: "flex", gap: "8px", fontSize: "10.5px", color: "#525862", lineHeight: 1.8, opacity: 0.6 }}>
                    <span style={{ width: "44px" }}>{w.date.slice(5)}</span>
                    <span>{w.title}</span>
                    <span style={{ marginLeft: "auto" }}>{-w.diff}일 전</span>
                  </div>
                ))
              )}
            </div>
            <div style={{ marginTop: "auto", paddingTop: "10px", fontSize: "10.5px", color: "#6e7681", display: "flex", flexDirection: "column", gap: "3px", borderTop: "1px solid rgba(255,255,255,0.07)" }}>
              <span style={{ color: "#6a9955" }}>// 항목 추가·수정: 이 파일 위쪽 const WATCHES = [ ... ] 만 고치면 됩니다</span>
              <span>{`{ date: "2026-12-08", title: "호반써밋 위례 접수" },`}</span>
              <span>저장하면 5초 안에 반영 · 날짜가 지나면 흐리게 남고 NEXT 는 다음 항목으로 넘어갑니다</span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  /* ═══════════════════ TAB: AI ═══════════════════ */
  const aiHistory = aiLog;
  const renderAi = () => (
    <div style={{ ...S.pane, background: "#141518" }}>
      <div style={S.docHead}>
        <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
          <span style={S.docTitle}>prompt.sh</span>
          <span style={S.docMeta}>// r770-ai v1.0 · {aiKeySet ? `key ${aiKeyMask}` : "key not set"}</span>
        </div>
        <span style={{ fontSize: "11px", color: aiBusy ? "#dcdcaa" : "#8e9aa3" }}>{aiBusy ? "waiting for response..." : "[Enter] run · [Esc] clear"}</span>
      </div>
      <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
        <div style={{ flex: 1, padding: "12px 18px", display: "flex", flexDirection: "column", minWidth: 0 }}>
          <div style={{ fontSize: "10.5px", color: "#6e7681", lineHeight: 1.6 }}>Last login: {now.toLocaleDateString("en-US", { month: "short", day: "numeric" })} on ttys002 — r770-ai v1.0</div>
          <div style={{ fontSize: "10.5px", color: "#6a9955", lineHeight: 1.6, marginBottom: "10px" }}>
            # model {AI_CONFIG.model} · free tier · 공동 일정·근무를 문맥으로 넣습니다
          </div>

          {aiHistory.length === 0 && !aiKeySet && (
            <div style={{ display: "flex", flexDirection: "column", gap: "9px" }}>
              <div style={{ border: "1px solid #3c3c40", borderLeft: "2px solid #f48771", background: "rgba(244,135,113,0.05)", padding: "9px 12px", fontSize: "12px", borderRadius: "2px" }}>
                <span style={{ color: "#f48771", fontWeight: 700 }}>[key not set]</span>{" "}
                <span style={{ color: "#d4d4d4" }}>{AI_KEY_HINT}</span>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "11.5px", color: "#c9ced6", paddingLeft: "2px" }}>
                <div><span style={{ color: "#6e7681", width: "18px", display: "inline-block" }}>1</span>aistudio.google.com → Get API key → Create API key <span style={{ color: "#6e7681" }}>(무료)</span></div>
                <div><span style={{ color: "#6e7681", width: "18px", display: "inline-block" }}>2</span>이 위젯 파일 위쪽 <span style={{ color: "#9cdcfe" }}>const AI_CONFIG</span> = &#123; provider: "gemini", apiKey: "" &#125;</div>
                <div><span style={{ color: "#6e7681", width: "18px", display: "inline-block" }}>3</span>apiKey 의 빈 따옴표 안에 키를 붙여넣고 저장 → 5초 뒤 이 탭이 연결됩니다</div>
              </div>
              <div style={{ fontSize: "10.5px", color: "#6e7681" }}>키가 없어도 레이아웃은 그대로 · 오른쪽 별칭을 누르면 프롬프트가 채워집니다</div>
              <div style={{ marginTop: "6px", display: "flex", flexDirection: "column", gap: "3px", opacity: 0.55 }}>
                <div style={{ fontSize: "10px", color: "#6a9955" }}># 예시 (키를 넣으면 이렇게 답합니다)</div>
                <div style={{ fontSize: "12px" }}><span style={{ color: "#6a9955" }}>logan@mac</span> <span style={{ color: "#569cd6" }}>~/r770</span> <span style={{ color: "#c586c0" }}>$</span> <span style={{ color: "#d4d4d4" }}>ai "이번 주 로건·해인 근무에서 스왑 필요한 날만"</span></div>
                <div style={{ fontSize: "10px", color: "#6e7681", paddingLeft: "12px" }}>... [0.42s · ctx: 근무 {todayShiftTxt}]</div>
                <div style={{ display: "flex", gap: "6px" }}>
                  <span style={{ color: "#4ec9b0" }}>│</span>
                  <span style={{ fontSize: "12px", color: "#d4d4d4", lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{"1) 12/09 11:00-20:00 / 12:00-21:00 — 1시간 차이, 스왑 불필요\n2) 12/11 둘 다 오프 · 12/12 12:00 동일\n3) 12/13 11:00 / 12:00 — 시간만 다르고 겹침"}</span>
                </div>
                <div style={{ fontSize: "12px", marginTop: "4px" }}><span style={{ color: "#6a9955" }}>logan@mac</span> <span style={{ color: "#569cd6" }}>~/r770</span> <span style={{ color: "#c586c0" }}>$</span> <span style={{ color: "#d4d4d4" }}>ai "매장에서 아이폰 17 프로 카메라 한 줄 멘트"</span></div>
                <div style={{ display: "flex", gap: "6px" }}>
                  <span style={{ color: "#4ec9b0" }}>│</span>
                  <span style={{ fontSize: "12px", color: "#d4d4d4", lineHeight: 1.5 }}>"스펙보다 결과물입니다. 어떤 조명에서도 피부 톤과 색감이 그대로 잡혀서, 찍고 바로 쓰는 시간이 가장 짧습니다."</span>
                </div>
                <div style={{ fontSize: "12px", marginTop: "4px" }}><span style={{ color: "#6a9955" }}>logan@mac</span> <span style={{ color: "#569cd6" }}>~/r770</span> <span style={{ color: "#c586c0" }}>$</span> <span style={{ color: "#d4d4d4" }}>ai 오늘 남은 단식·식사 시간</span></div>
                <div style={{ fontSize: "10px", color: "#6e7681", paddingLeft: "12px" }}>... [0.29s · ctx: 같이어트 오늘 기록]</div>
                <div style={{ display: "flex", gap: "6px" }}>
                  <span style={{ color: "#4ec9b0" }}>│</span>
                  <span style={{ fontSize: "12px", color: "#d4d4d4", lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{"1) 식사창 13:00-21:00 · 지금 790 kcal, 1,210 남음\n2) 21:00 이후 단식 · 내일 13:00까지 물만\n3) 물 750ml, 2,000ml까지 1,250ml 더"}</span>
                </div>
              </div>
            </div>
          )}

          {aiHistory.length === 0 && aiKeySet && (
            <div style={{ fontSize: "11.5px", color: "#6e7681", display: "flex", flexDirection: "column", gap: "4px" }}>
              <span style={{ color: "#6a9955" }}># connected · ask anything (Enter)</span>
              <span>오른쪽 별칭을 누르면 프롬프트가 채워지고, Enter로 보냅니다.</span>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: "10px", overflow: "hidden" }}>
            {aiHistory.slice(-3).map((h, i) => (
              <div key={i} style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <div style={{ fontSize: "12px" }}>
                  <span style={{ color: "#6a9955" }}>logan@mac</span> <span style={{ color: "#569cd6" }}>~/r770</span> <span style={{ color: "#c586c0" }}>$</span>{" "}
                  <span style={{ color: "#ffffff" }}>ai "{h.q}"</span>
                </div>
                <div style={{ fontSize: "10px", color: "#6e7681", paddingLeft: "12px" }}>
                  ... [{((h.ms || 0) / 1000).toFixed(2)}s · ctx: 근무 {todayShiftTxt}]
                </div>
                <div style={{ display: "flex", gap: "6px", paddingLeft: "2px" }}>
                  <span style={{ color: h.err ? "#f48771" : "#4ec9b0" }}>│</span>
                  <span style={{ fontSize: "12px", color: h.err ? "#f48771" : "#d4d4d4", whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{h.a}</span>
                </div>
              </div>
            ))}
          </div>

          <div style={{ marginTop: "14px", paddingTop: "10px", borderTop: "1px solid #23252a", display: "flex", flexDirection: "column", gap: "2px", fontSize: "10.5px", color: "#8e9aa7" }}>
            <div style={{ fontSize: "10px", color: "#6a9955" }}># 함께 보낼 문맥</div>
            <div>근무 · {todayShiftTxt}</div>
            <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>일정 · {upcomingEvents.slice(0, 2).map((ev) => `${ev.start.slice(5)} ${ev.title}`).join(" / ") || "-"}</div>
            <div>단식 · 로건 {hLogan.fastLabel} / 해인 {hLily.fastLabel}</div>
          </div>
          <div style={{ marginTop: "14px", display: "flex", flexDirection: "column", gap: "2px", fontSize: "10.5px", color: "#6e7681" }}>
            <div style={{ fontSize: "10px", color: "#6a9955" }}># 알아둘 것</div>
            <div>· 위젯이 5초마다 새로 그려져도 이 대화는 유지됩니다</div>
            <div>· 답변은 최대 600 토큰, 오늘 근무·일정·단식만 문맥으로 보냅니다</div>
            <div>· 민원·과태료 같은 기록은 이 탭 문맥에 넣지 않습니다</div>
          </div>

          <div style={{ marginTop: "10px", borderTop: "1px solid #2a2c31", paddingTop: "9px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0", fontSize: "13px" }} onClick={focusAi}>
              <span style={{ color: "#6a9955" }}>logan@mac</span>
              <span style={{ color: "#569cd6", marginLeft: "8px" }}>~/r770</span>
              <span style={{ color: "#c586c0", marginLeft: "6px" }}>${aiBusy ? " ..." : ""}</span>
              <span style={{ color: "#8e9aa7", margin: "0 8px 0 8px" }}>ai</span>
              <input
                id="r770-ai-input"
                value={aiInput}
                spellCheck={false}
                placeholder={aiKeySet ? "질문 입력 후 Enter" : "키를 넣으면 여기서 바로 질문"}
                onChange={(e) => setAiInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") askAi(aiInput);
                  if (e.key === "Escape") setAiInput("");
                }}
                style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "#ffffff", fontFamily: "inherit", fontSize: "13px", caretColor: "#4ec9b0", padding: 0 }}
              />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", color: "#6e7681", marginTop: "6px" }}>
              <span>[Enter] run · [Esc] clear · {aiKeySet ? "Gemini API" : "key not set"}</span>
              <span>{aiBusy ? "..." : "ready"}</span>
            </div>
          </div>
        </div>

        <div style={{ width: "298px", borderLeft: "1px solid #2a2c31", padding: "12px 14px", display: "flex", flexDirection: "column", gap: "10px", minWidth: 0 }}>
          <div>
            <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "6px" }}># QUICK ALIASES (click to fill)</div>
            {aiAliases.map((a) => (
              <div key={a.cmd} style={{ display: "flex", gap: "7px", fontSize: "11px", lineHeight: 2, cursor: "pointer" }} onClick={() => { setAiInput(a.prompt); focusAi(); }}>
                <span style={{ color: "#6e7681" }}>$</span>
                <span style={{ color: "#9cdcfe", flexShrink: 0 }}>ai</span>
                <span style={{ color: "#c9ced6", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.cmd}</span>
              </div>
            ))}
          </div>
          <div style={{ borderTop: "1px solid #2a2c31", paddingTop: "8px" }}>
            <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "5px" }}># SESSION</div>
            {[
              ["key", aiKeyMask, aiKeySet ? "#6a9955" : "#f48771"],
              ["model", AI_CONFIG.model, "#d4d4d4"],
              ["provider", AI_CONFIG.provider, "#8e9aa7"],
              ["queries", String(aiQueries), "#dcdcaa"],
            ].map(([k, v, c]) => (
              <div key={k} style={{ display: "flex", fontSize: "11px", lineHeight: 1.9 }}>
                <span style={{ color: "#6e7681", width: "72px" }}>{k}</span>
                <span style={{ color: c, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v}</span>
              </div>
            ))}
          </div>
          <div style={{ borderTop: "1px solid #2a2c31", paddingTop: "8px", flex: 1, minHeight: 0 }}>
            <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "5px" }}># HISTORY</div>
            {aiHistory.length === 0 ? (
              <div style={{ fontSize: "10.5px", color: "#4b5058" }}>이번 세션 기록 없음</div>
            ) : (
              aiHistory.slice().reverse().map((h, i) => (
                <div key={i} style={{ fontSize: "10.5px", color: "#8e9aa7", lineHeight: 1.9, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  <span style={{ color: "#6e7681" }}>{new Date().getHours()}:{pad(new Date().getMinutes())}</span>  {h.q}
                </div>
              ))
            )}
          </div>
          <div style={{ borderTop: "1px solid #2a2c31", paddingTop: "7px", fontSize: "10px", color: "#6e7681", lineHeight: 1.8 }}>
            <div style={{ color: "#6a9955", marginBottom: "3px" }}># NOTE</div>
            <div>· Enter 실행 · Esc 입력 지움</div>
            <div>· 대화는 저장하지 않음(세션 한정)</div>
            <div>· 무료 한도 15 req/min</div>
            <div>· 키는 이 파일 위쪽 AI_CONFIG 한 곳에만</div>
          </div>
          <div style={{ fontSize: "10px", color: "#6e7681", borderTop: "1px solid #2a2c31", paddingTop: "7px" }}>~/bin: ./siri  ./pickle  ./key</div>
        </div>
      </div>
    </div>
  );

  const tabViews = {
    JS: renderJs,
    CAL: renderCal,
    TODO: renderTodo,
    SHIFT: renderShift,
    HEALTH: renderHealth,
    GIT: renderGit,
    WATCH: renderWatch,
    AI: renderAi,
  };

  return (
    <div style={{ ...S.win, background: edBg }}>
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

      <div style={S.tabBar}>
        {TAB_LIST.map((t) => {
          const active = tab === t.id;
          return (
            <div
              key={t.id}
              onClick={() => selectTab(t.id)}
              style={{ ...S.tabItem, ...(active ? S.tabItemActive : {}) }}
              title={`${t.id} · ${t.file}`}
            >
              <span style={{ ...S.tabTag, color: active ? "#f1e05a" : t.id === "AI" ? "#4ec9b0" : "#6e7681" }}>{t.id}</span>
              <span style={{ ...S.tabFile, color: active ? "#ffffff" : "#9aa0aa" }}>{t.file}</span>
            </div>
          );
        })}
        <div style={{ flex: 1 }} />
        <span style={{ alignSelf: "center", paddingRight: "12px", fontSize: "10.5px", color: "#c586c0", cursor: "pointer", whiteSpace: "nowrap" }} onClick={() => run('open "https://iamlxgan.github.io/r770-shifts/?my=logan"')}>'my-shift' ↗</span>
      </div>

      <div style={S.body}>
        <div style={S.actBar}>
          <div style={S.actTop}>
            {[
              { id: "JS", glyph: "▤", tip: "JS — config" },
              { id: "CAL", glyph: "▦", tip: "CAL — calendar" },
              { id: "TODO", glyph: "✓", tip: "TODO — reminders" },
              { id: "SHIFT", glyph: "≡", tip: "SHIFT — roster" },
              { id: "HEALTH", glyph: "◔", tip: "HEALTH — 같이어트" },
              { id: "GIT", glyph: "⎇", tip: "GIT — github" },
              { id: "WATCH", glyph: "◆", tip: "WATCH — D-day" },
              { id: "AI", glyph: ">_", tip: "AI — prompt" },
            ].map((ic) => (
              <span
                key={ic.id}
                title={ic.tip}
                style={{ ...S.actIcon, color: tab === ic.id ? "#ffffff" : "#858585", borderLeft: tab === ic.id ? "2px solid #c586c0" : "2px solid transparent", fontSize: ic.id === "AI" ? "12px" : "15px", letterSpacing: ic.id === "AI" ? "-0.5px" : 0 }}
                onClick={() => selectTab(ic.id)}
              >
                {ic.glyph}
              </span>
            ))}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "6px", width: "100%", alignItems: "center" }}>
            <span style={S.actIcon} title="Downloads" onClick={() => run('open "$HOME/Downloads"')}>❐</span>
            <span style={S.actIcon} title="Spotlight" onClick={() => run('osascript -e \'tell application "System Events" to keystroke space using command down\'')}>⌕</span>
            <span style={S.actIcon} title="Terminal" onClick={() => run('open -a Terminal')}>▷</span>
            <span style={S.actIcon} title="Settings" onClick={() => run('open "x-apple.systempreferences:"')}>⚙</span>
          </div>
        </div>

        <div style={S.tabPane}>{tabViews[tab]()}</div>
      </div>

      <div style={S.statusBar}>
        <span>⎇ main* · {pad(now.getMonth() + 1)}/{pad(now.getDate())} ({todayShiftTxt}) · {tab}</span>
        <span>UTF-8 · JavaScript · v8 {dimMode ? "dim" : "std"}</span>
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
  tabBar: { height: "28px", background: "#252526", borderBottom: "1px solid #17171a", display: "flex", alignItems: "stretch", flexShrink: 0, overflow: "hidden" },
  tabItem: { display: "flex", alignItems: "center", gap: "6px", padding: "0 9px", borderRight: "1px solid #1e1e1e", borderTop: "2px solid transparent", cursor: "pointer", minWidth: 0, flex: "0 1 auto", maxWidth: "176px", boxSizing: "border-box", background: "transparent" },
  tabItemActive: { background: "#1e1e1e", borderTop: "2px solid #c586c0" },
  tabTag: { fontSize: "9.5px", fontWeight: 700, letterSpacing: "0.3px", flexShrink: 0 },
  tabFile: { fontSize: "11px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  body: { flex: 1, display: "flex", minHeight: 0 },
  actBar: { width: "34px", background: "#333333", borderRight: "1px solid #252526", display: "flex", flexDirection: "column", justifyContent: "space-between", alignItems: "center", padding: "6px 0", flexShrink: 0 },
  actTop: { display: "flex", flexDirection: "column", gap: "4px", width: "100%", alignItems: "center" },
  actIcon: { color: "#858585", fontSize: "15px", cursor: "pointer", width: "100%", textAlign: "center", padding: "3px 0", boxSizing: "border-box", lineHeight: 1.35 },
  tabPane: { flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" },
  pane: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column", overflow: "hidden" },
  splitRow: { flex: 1, display: "flex", minHeight: 0 },
  leftPane: { width: "49%", display: "flex", flexDirection: "column", borderRight: "1px solid #2d2d30", boxSizing: "border-box", minHeight: 0 },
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
  rightPane: { flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "0 14px 12px", boxSizing: "border-box", minHeight: 0, gap: "7px" },
  termHeader: { height: "26px", borderBottom: "1px solid #252526", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 },
  termSec: { display: "flex", flexDirection: "column", gap: "2px", fontSize: "12px", lineHeight: 1.38, borderBottom: "1px solid rgba(255,255,255,0.06)", paddingBottom: "6px" },
  termLine: { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: "#d4d4d4" },
  termFile: { color: "#c586c0", fontWeight: 700 },
  termSubLinks: { display: "flex", gap: "12px", paddingLeft: "12px", fontSize: "11.5px", marginTop: "1px" },
  promptLine: { display: "flex", alignItems: "center", fontSize: "12px", paddingTop: "2px", cursor: "pointer", flexShrink: 0 },
  cursor: { display: "inline-block", width: "7px", height: "13px", background: "#d4d4d4", marginLeft: "2px" },
  docHead: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 16px 6px", borderBottom: "1px solid #2d2d30", flexShrink: 0 },
  docTitle: { fontSize: "13px", color: "#c586c0", fontWeight: 700 },
  docMeta: { fontSize: "10.5px", color: "#8e9aa7" },
  docFoot: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "5px 16px", borderTop: "1px solid #2d2d30", fontSize: "10.5px", color: "#8e9aa7", flexShrink: 0 },
  calDowRow: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", fontSize: "10px", paddingBottom: "4px" },
  calCell: { display: "flex", flexDirection: "column", padding: "4px 5px", cursor: "pointer", overflow: "hidden", minHeight: 0 },
  calRail: { width: "268px", borderLeft: "1px solid #2d2d30", padding: "10px 14px", display: "flex", flexDirection: "column", minHeight: 0 },
  statusBar: { height: "20px", background: "#252526", borderTop: "1px solid #333336", color: "#9cdcfe", fontSize: "10.5px", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 10px", flexShrink: 0 },
};
