import { React, run } from "uebersicht";

// ── AI 설정 (탭3 프롬프트 + 탭2 자연어 분류 공용) ─────────────
// 키를 가진 모델만 탭3 상단 [GPT] [Claude] [Grok] [Gemini] 토글에서 켜집니다.
//   openai  sk-…       gpt-4o-mini
//   claude  sk-ant-…   claude-3-5-haiku-latest
//   gemini  AIza… / AQ.…  gemini-2.5-flash  (x-goog-api-key 헤더로만 전송)
// model 을 비우면 위 기본 모델을 씁니다.
// 키가 하나도 없으면 탭2 는 내장 한국어 규칙 파서로, 탭3 는 안내 화면으로 동작합니다.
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

const AI_ORDER = ["openai", "claude", "gemini"];

const AI_META = {
  openai: { label: "GPT", name: "OpenAI GPT", color: "#4ade80", url: "https://api.openai.com/v1/chat/completions", keysUrl: "https://platform.openai.com/api-keys", prefix: "sk-" },
  claude: { label: "Claude", name: "Anthropic Claude", color: "#e3b341", url: "https://api.anthropic.com/v1/messages", keysUrl: "https://console.anthropic.com/settings/keys", prefix: "sk-ant-" },
  gemini: { label: "Gemini", name: "Google Gemini", color: "#c586c0", url: "https://generativelanguage.googleapis.com/v1beta/models", keysUrl: "https://aistudio.google.com/apikey", prefix: "AIza / AQ." },
};

const AI_KEY_HINT = "GPT(sk-) · Claude(sk-ant-) · Gemini(AIza / AQ.) 키를 AI_CONFIG.keys 에 넣으면 자동으로 켜집니다";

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
  const demo = globalThis.__V9_AI_DEMO_READY__;
  if (Array.isArray(demo) && demo.length) return demo.slice();
  return AI_ORDER.filter((p) => aiKeyOf(p).length > 0);
}

function aiFirstReady() {
  const ready = aiReadyList();
  return ready.length ? ready[0] : "";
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

// ── 확인 필요한 일정 (탭1 오른쪽 아래 · 여기만 고치면 됩니다) ──
const WATCHES = [
  { date: "2026-12-08", title: "호반써밋 위례 접수", url: "https://zipdal.com/apt/2026950100" },
  { date: "2026-12-11", title: "토레스 냉각팬 리콜", url: "https://www.car.go.kr" },
  { date: "2026-12-14", title: "속초 마리비스타" },
  { date: "2026-12-16", title: "무대인사 응모", url: "https://x.com/ktstudiogenie/status/2129705191671017959" },
  { date: "2026-12-30", title: "신병 더 무비 개봉" },
];
export const command = `
SLOW_CACHE="/tmp/r770-v9-slow.json"
SLOW_TMP="/tmp/r770-v9-slow.tmp"
SLOW_LOCK="/tmp/r770-v9-slow.lock"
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
      SDIR="/tmp/r770-v9s"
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

      LOC=$(osascript -l JavaScript -e 'try{var j=JSON.parse($.NSString.alloc.initWithDataEncoding($.NSData.dataWithContentsOfFile("/tmp/r770-v9s/ip.json"),$.NSUTF8StringEncoding).js);j.loc||""}catch(e){""}' 2>/dev/null)
      LAT=$(echo "$LOC" | cut -d, -f1)
      LON=$(echo "$LOC" | cut -d, -f2)
      [ -z "$LAT" ] && LAT="37.5393"
      [ -z "$LON" ] && LON="127.2148"
      curl -sfL --max-time 6 -A "Mozilla/5.0" "https://wttr.in/$LAT,$LON?format=j1" -o "$SDIR/wttr.new" 2>/dev/null &
      curl -sfL --max-time 6 "https://air-quality-api.open-meteo.com/v1/air-quality?latitude=$LAT&longitude=$LON&current=pm2_5" -o "$SDIR/aq.new" 2>/dev/null &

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

      WOK=0
      if [ -s "$SDIR/wttr.new" ] && grep -q "current_condition" "$SDIR/wttr.new" 2>/dev/null; then
        mv "$SDIR/wttr.new" "$SDIR/wttr.json"
        cp "$SDIR/wttr.json" /tmp/r770-v9-wttr-last.json 2>/dev/null
        WOK=1
      fi
      rm -f "$SDIR/wttr.new"
      if [ "$WOK" -eq 0 ]; then
        if [ -s /tmp/r770-v9-wttr-last.json ]; then
          cp /tmp/r770-v9-wttr-last.json "$SDIR/wttr.json" 2>/dev/null
        else
          curl -sfL --max-time 6 -A "Mozilla/5.0" "https://wttr.in/Hanam?format=j1" -o "$SDIR/wttr.new" 2>/dev/null
          if [ -s "$SDIR/wttr.new" ] && grep -q "current_condition" "$SDIR/wttr.new" 2>/dev/null; then
            mv "$SDIR/wttr.new" "$SDIR/wttr.json"
            cp "$SDIR/wttr.json" /tmp/r770-v9-wttr-last.json 2>/dev/null
          fi
          rm -f "$SDIR/wttr.new"
        fi
      fi
      if [ -s "$SDIR/aq.new" ] && grep -q '"current"' "$SDIR/aq.new" 2>/dev/null; then
        mv "$SDIR/aq.new" "$SDIR/aq.json"
        cp "$SDIR/aq.json" /tmp/r770-v9-aq-last.json 2>/dev/null
      else
        rm -f "$SDIR/aq.new"
        [ -s /tmp/r770-v9-aq-last.json ] && cp /tmp/r770-v9-aq-last.json "$SDIR/aq.json" 2>/dev/null
      fi

      HN_IDS=$(osascript -l JavaScript -e 'try{JSON.parse($.NSString.alloc.initWithDataEncoding($.NSData.dataWithContentsOfFile("/tmp/r770-v9s/hn.json"),$.NSUTF8StringEncoding).js).slice(0,4).join(" ")}catch(e){""}' 2>/dev/null)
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
      var shifts = readJson("/tmp/r770-v9s/shifts.json", {});
      var prefs = readJson("/tmp/r770-v9s/prefs.json", {});
      var fam = readJson("/tmp/r770-v9s/fam.json", {});
      var ipInfo = readJson("/tmp/r770-v9s/ip.json", {});
      var curCity = (ipInfo && ipInfo.city) ? String(ipInfo.city).toUpperCase() : "HANAM";
      var wttr = readJson("/tmp/r770-v9s/wttr.json", null);
      var aq = readJson("/tmp/r770-v9s/aq.json", null);
      var feed = [];
      try {
        var rss = readLocal("/tmp/r770-v9s/mr.xml");
        rss.split("<item>").slice(1, 6).forEach(function(it) {
          var t = (it.match(/<title><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/title>/) || it.match(/<title>([\\s\\S]*?)<\\/title>/) || [])[1] || "";
          var l = (it.match(/<link>([\\s\\S]*?)<\\/link>/) || [])[1] || "";
          t = decodeHtml(t.replace(/<[^>]+>/g, "").replace(/\\s+/g, " ").trim());
          if (t) feed.push({ tag: "APPLE", title: t, url: l.trim() });
        });
      } catch (e) {}
      try {
        var ids = readJson("/tmp/r770-v9s/hn.json", []).slice(0, 5);
        ids.forEach(function(id) {
          var obj = readJson("/tmp/r770-v9s/hn_" + id + ".json", null);
          if (obj && obj.title) feed.push({ tag: "HN " + (obj.score ? "\\u25b2" + obj.score : ""), title: decodeHtml(obj.title), url: obj.url || ("https://news.ycombinator.com/item?id=" + id) });
        });
      } catch (e) {}
      try {
        var yna = readLocal("/tmp/r770-v9s/yna.xml");
        yna.split("<item>").slice(1, 6).forEach(function(it) {
          var t = (it.match(/<title><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/title>/) || it.match(/<title>([\\s\\S]*?)<\\/title>/) || [])[1] || "";
          var l = (it.match(/<link>([\\s\\S]*?)<\\/link>/) || [])[1] || "";
          t = decodeHtml(t.replace(/<[^>]+>/g, "").replace(/\\s+/g, " ").trim());
          if (t) feed.push({ tag: "KR", title: t, url: l.trim() });
        });
      } catch (e) {}
      try {
        var cm = readLocal("/tmp/r770-v9s/comm.xml");
        cm.split("<entry>").slice(1, 6).forEach(function(it) {
          var t = (it.match(/<title><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/title>/) || it.match(/<title[^>]*>([\\s\\S]*?)<\\/title>/) || [])[1] || "";
          var l = (it.match(/<link[^>]*href=([^\\s>]+)/) || [])[1] || "";
          if (l.length > 2) l = l.slice(1, -1);
          t = decodeHtml(t.replace(/<[^>]+>/g, "").replace(/\\s+/g, " ").trim());
          if (t) feed.push({ tag: "COMM", title: t, url: l.trim() });
        });
      } catch (e) {}

      /* ── HEALTH : 같이어트 ── */
      var fastRaw = readJson("/tmp/r770-v9s/fast.json", null);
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
        var repoInfo = readJson("/tmp/r770-v9s/gh_repo.json", null);
        var rawC = readJson("/tmp/r770-v9s/gh_commits.json", null);
        var rawP = readJson("/tmp/r770-v9s/gh_pulls.json", null);
        var rawI = readJson("/tmp/r770-v9s/gh_issues.json", null);
        var rawR = readJson("/tmp/r770-v9s/gh_runs.json", null);
        var rawG = readJson("/tmp/r770-v9s/gh_contrib.json", null);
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
    var raw = attr ? attr.objectForKey("NSFileSize") : null;
    var sz = 0;
    if (raw) {
      var rj = null;
      try { rj = raw.js; } catch (e1) { rj = null; }
      if (rj === undefined || rj === null) { try { rj = String(raw); } catch (e2) { rj = ""; } }
      sz = Number(rj);
    }
    if (!isFinite(sz) || sz < 0) sz = 0;
    var szStr = "";
    if (sz > 0) szStr = sz >= 1048576 ? (sz / 1048576).toFixed(1) + "M" : sz >= 1024 ? Math.round(sz / 1024) + "K" : sz + "B";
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
  if [ -f /tmp/r770-v9-net-prev ]; then
    PREV_NET=$(cat /tmp/r770-v9-net-prev 2>/dev/null)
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
  echo "$NOW_SEC $RX_B $TX_B" > /tmp/r770-v9-net-prev 2>/dev/null
fi
NOW_CLK=$(date "+%m/%d %a %H:%M KST")
TS=$(date "+%H:%M:%S")
HIST=$(tail -n 8 "$HOME/.zsh_history" 2>/dev/null | sed -E 's/^: [0-9]+:[0-9]+;//' | tail -n 4 | osascript -l JavaScript -e '
ObjC.import("Foundation");
function fx(s) {
  s = String(s === null || s === undefined ? "" : s);
  var BS = String.fromCharCode(92);
  if (s.indexOf(BS + "x") < 0) return s;
  var out = "";
  for (var i = 0; i < s.length; i++) {
    var c = s.charAt(i);
    if (c === BS && s.charAt(i + 1) === "x") {
      var hx = s.substr(i + 2, 2);
      var n = parseInt(hx, 16);
      if (!isNaN(n)) { out += "%" + hx.toUpperCase(); i += 3; continue; }
    }
    if (c === "%") out += "%25";
    else if (c.charCodeAt(0) < 128) out += c;
    else out += encodeURIComponent(c);
  }
  try { return decodeURIComponent(out); } catch (e) { return s; }
}
var fh = $.NSFileHandle.fileHandleWithStandardInput;
var d = fh.readDataToEndOfFile;
var s = $.NSString.alloc.initWithDataEncoding(d, $.NSUTF8StringEncoding).js || "";
JSON.stringify(s.split("\\n").map(function(x){return fx(x.trim());}).filter(Boolean));
' 2>/dev/null || echo "[]")
SOCKS=$(lsof -iTCP -sTCP:ESTABLISHED -n -P 2>/dev/null | awk 'NR>1 && $1!="identitys" && $1!="mDNSResponder" {print $1 " " $9}' | head -n 7 | osascript -l JavaScript -e '
ObjC.import("Foundation");
function fx(s) {
  s = String(s === null || s === undefined ? "" : s);
  var BS = String.fromCharCode(92);
  if (s.indexOf(BS + "x") < 0) return s;
  var out = "";
  for (var i = 0; i < s.length; i++) {
    var c = s.charAt(i);
    if (c === BS && s.charAt(i + 1) === "x") {
      var hx = s.substr(i + 2, 2);
      var n = parseInt(hx, 16);
      if (!isNaN(n)) { out += "%" + hx.toUpperCase(); i += 3; continue; }
    }
    if (c === "%") out += "%25";
    else if (c.charCodeAt(0) < 128) out += c;
    else out += encodeURIComponent(c);
  }
  try { return decodeURIComponent(out); } catch (e) { return s; }
}
var fh = $.NSFileHandle.fileHandleWithStandardInput;
var d = fh.readDataToEndOfFile;
var s = $.NSString.alloc.initWithDataEncoding(d, $.NSUTF8StringEncoding).js || "";
JSON.stringify(s.split("\\n").map(function(x){return fx(x.trim());}).filter(Boolean));
' 2>/dev/null || echo "[]")
BGPROCS=$(LC_ALL=en_US.UTF-8 ps -Aco pid=,pcpu=,comm= -r 2>/dev/null | sed -n '5,9p' | osascript -l JavaScript -e '
ObjC.import("Foundation");
function fx(s) {
  s = String(s === null || s === undefined ? "" : s);
  var BS = String.fromCharCode(92);
  if (s.indexOf(BS + "x") < 0) return s;
  var out = "";
  for (var i = 0; i < s.length; i++) {
    var c = s.charAt(i);
    if (c === BS && s.charAt(i + 1) === "x") {
      var hx = s.substr(i + 2, 2);
      var n = parseInt(hx, 16);
      if (!isNaN(n)) { out += "%" + hx.toUpperCase(); i += 3; continue; }
    }
    if (c === "%") out += "%25";
    else if (c.charCodeAt(0) < 128) out += c;
    else out += encodeURIComponent(c);
  }
  try { return decodeURIComponent(out); } catch (e) { return s; }
}
var fh = $.NSFileHandle.fileHandleWithStandardInput;
var d = fh.readDataToEndOfFile;
var s = $.NSString.alloc.initWithDataEncoding(d, $.NSUTF8StringEncoding).js || "";
JSON.stringify(s.split("\\n").map(function(x){return fx(x.trim());}).filter(Boolean));
' 2>/dev/null || echo "[]")
HIST_C=$( (cat /tmp/r770-v9-cpu-hist 2>/dev/null; echo "$CPU") | tail -n 14 | tr "\\n" "," | sed "s/,$//" ); printf "%s\\n" "$HIST_C" | tr "," "\\n" > /tmp/r770-v9-cpu-hist 2>/dev/null
TOPS=$(LC_ALL=en_US.UTF-8 ps -Aco pid=,pcpu=,pmem=,comm= -r 2>/dev/null | head -n 4 | osascript -l JavaScript -e '
ObjC.import("Foundation");
function fx(s) {
  s = String(s === null || s === undefined ? "" : s);
  var BS = String.fromCharCode(92);
  if (s.indexOf(BS + "x") < 0) return s;
  var out = "";
  for (var i = 0; i < s.length; i++) {
    var c = s.charAt(i);
    if (c === BS && s.charAt(i + 1) === "x") {
      var hx = s.substr(i + 2, 2);
      var n = parseInt(hx, 16);
      if (!isNaN(n)) { out += "%" + hx.toUpperCase(); i += 3; continue; }
    }
    if (c === "%") out += "%25";
    else if (c.charCodeAt(0) < 128) out += c;
    else out += encodeURIComponent(c);
  }
  try { return decodeURIComponent(out); } catch (e) { return s; }
}
var fh = $.NSFileHandle.fileHandleWithStandardInput;
var d = fh.readDataToEndOfFile;
var s = $.NSString.alloc.initWithDataEncoding(d, $.NSUTF8StringEncoding).js || "";
JSON.stringify(s.split("\\n").map(function(x){return fx(x.trim());}).filter(Boolean));
' 2>/dev/null || echo "[]")

UTIL_HIDDEN="off"
HV=$(defaults read com.apple.finder AppleShowAllFiles 2>/dev/null | tr -d '\n')
case "$HV" in 1|true|TRUE|yes) UTIL_HIDDEN="on";; esac
TRASH_CACHE="/tmp/r770-v9-trash-size"
TRASH_AGE=999999
if [ -f "$TRASH_CACHE" ]; then
  TRASH_AGE=$((NOW_SEC - $(stat -f %m "$TRASH_CACHE" 2>/dev/null || echo 0)))
fi
if [ "$TRASH_AGE" -gt 45 ]; then
  TRASH_NEW=$(du -sh "$HOME/.Trash" 2>/dev/null | awk '{print $1}')
  [ -n "$TRASH_NEW" ] && printf '%s' "$TRASH_NEW" > "$TRASH_CACHE" 2>/dev/null
fi
UTIL_TRASH=$(cat "$TRASH_CACHE" 2>/dev/null)
[ -z "$UTIL_TRASH" ] && UTIL_TRASH="--"
UTIL_TRASH_N=$(ls -A "$HOME/.Trash" 2>/dev/null | wc -l | tr -d ' ')
[ -z "$UTIL_TRASH_N" ] && UTIL_TRASH_N="0"
UTIL_DNS=$(cat /tmp/r770-v9-dns-flush 2>/dev/null | tr -d '\n')
[ -z "$UTIL_DNS" ] && UTIL_DNS="never"
UTIL_CAFF=0
pgrep -x caffeinate >/dev/null 2>&1 && UTIL_CAFF=$(pgrep -x caffeinate 2>/dev/null | wc -l | tr -d ' ')
[ -z "$UTIL_CAFF" ] && UTIL_CAFF=0
UTIL_JSON=$(printf '{"hidden":"%s","trash":"%s","trashN":%s,"dns":"%s","caff":%s}' "$UTIL_HIDDEN" "$UTIL_TRASH" "$UTIL_TRASH_N" "$UTIL_DNS" "$UTIL_CAFF")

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

printf '{"slow":%s,"localFam":%s,"off":%s,"remTab":"%s","rem":%s,"dl":%s,"sys":{"cpu":"%s","chist":"%s","cores":"%s","gpu":"%s","mem":"%s","disk":"%s","swap":"%s","batt":"%s","chrg":"%s","cycles":"%s","up":"%s","load":"%s","lip":"%s","ping":"%s","net":"%s","clk":"%s","ts":"%s"},"util":%s,"hist":%s,"socks":%s,"tops":%s,"bg":%s}' \\
  "$SLOW_JSON" "$F_LOCAL" "$OFF" "$REM_TAB" "$REM_JSON" "$DL_JSON" \\
  "$CPU" "$HIST_C" "$CORES" "$GPU" "$MEM_INFO" "$DISK_INFO" "$SWAP" "$BATT" "$CHRG" "$CYCLES" "$UP" "$LOAD" "$LIP" "$PING" "$NET_SPD" "$NOW_CLK" "$TS" \\
  "$UTIL_JSON" "$HIST" "$SOCKS" "$TOPS" "$BGPROCS"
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

const TABS = [
  { id: "MAIN", tag: "JS", file: "01_main.js", glyph: "▤", tip: "01 main — 다운로드 · 캘린더 · 미리알림 · 확인 일정" },
  { id: "CAL", tag: "TS", file: "02_calendar.ts", glyph: "▦", tip: "02 calendar — 월간 전체 + 미리알림 + 자연어 등록" },
  { id: "AI", tag: "SH", file: "03_ai.sh", glyph: ">_", tip: "03 ai — 프롬프트 셸" },
];

const DAYS_EN = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_SHORT = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const DOW_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DOW_KO = { "일": 0, "월": 1, "화": 2, "수": 3, "목": 4, "금": 5, "토": 6 };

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
function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }

function dayDiff(todayKey, targetKey) {
  const t0 = new Date(todayKey + "T00:00:00").getTime();
  const t1 = new Date(targetKey + "T00:00:00").getTime();
  return Math.round((t1 - t0) / 86400000);
}

function dDayStr(todayKey, targetKey) {
  const diff = dayDiff(todayKey, targetKey);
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
  run('rm -f /tmp/r770-v9-slow.json /tmp/r770-v9-trash-size; osascript -e \'tell application id "tracesOf.Uebersicht" to refresh\' 2>/dev/null || osascript -e \'tell application "Übersicht" to refresh\' 2>/dev/null');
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

function addReminder(listName) {
  const ln = listName || "To Do";
  const p = run(`osascript -e 'tell application "System Events"' -e 'activate' -e 'set t to text returned of (display dialog "새 미리알림 (${ln})" default answer "" with title "Reminders" buttons {"취소", "추가"} default button "추가")' -e 'end tell' -e 'if t is not "" then' -e 'tell application "Reminders"' -e 'try' -e 'tell list "${ln}" to make new reminder with properties {name:t}' -e 'on error' -e 'tell default list to make new reminder with properties {name:t}' -e 'on error' -e 'tell list 1 to make new reminder with properties {name:t}' -e 'end try' -e 'end try' -e 'end tell' -e 'end if' 2>/dev/null`);
  // 추가/취소 후 즉시 다시 그린다 — 새 미리알림이 바로 목록에 보이도록
  if (p && p.then) p.then(() => setTimeout(reloadDash, 400)).catch(() => {});
}

const DONE_KEY = "r770-v9-done";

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
  const demo = globalThis.__V9_DONE_DEMO__;
  if (Array.isArray(demo) && demo.length) return demo;
  const all = readDoneLog();
  const k = fmtD(new Date());
  return Array.isArray(all[k]) ? all[k] : [];
}

function reopenReminder(id) {
  const safeId = String(id).replace(/'/g, "");
  run(`osascript -l JavaScript -e 'try{Application("Reminders").reminders.byId("${safeId}").completed = false;}catch(e){}' 2>/dev/null`);
}

function copyText(text) {
  const t = String(text || "");
  if (!t) return;
  run(`printf '%s' '${escSingle(t)}' | pbcopy`);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/* ═══════════════════════════════════════════════════════════
   자연어 파서 — 한국어 문장을 calendar / reminder 로 쪼갠다.
   API 키가 없어도 이 규칙만으로 바로 등록된다.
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
  const isCalWord = CAL_STRONG.some((w) => lowAll.indexOf(w) >= 0);
  const kind = isRem ? "reminder" : "calendar";
  const fam = FAM_WORDS.some((w) => lowAll.indexOf(w) >= 0);
  const priv = PRIV_WORDS.some((w) => lowAll.indexOf(w) >= 0);
  const scope = priv && !fam ? "personal" : "family";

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
    calTarget: scope === "personal" ? "개인" : "가족 일정",
    listTarget: scope === "personal" ? "To Do Personal" : "To Do",
    target: kind === "calendar"
      ? (scope === "personal" ? "개인" : "가족 일정")
      : (scope === "personal" ? "To Do Personal" : "To Do"),
  };
}

function mergeAiParse(rule, ai) {
  if (!ai || !ai.kind) return rule;
  const kind = ai.kind === "reminder" ? "reminder" : ai.kind === "calendar" ? "calendar" : rule.kind;
  const scope = ai.scope === "personal" ? "personal" : ai.scope === "family" ? "family" : rule.scope;
  const out = Object.assign({}, rule, {
    kind,
    scope,
    title: String(ai.title || "").trim() || rule.title,
    date: /^\d{4}-\d{2}-\d{2}$/.test(String(ai.date || "")) ? ai.date : rule.date,
    time: /^\d{1,2}:\d{2}$/.test(String(ai.time || "")) ? ai.time : rule.time,
    hasDate: !!(String(ai.date || "").match(/^\d{4}-\d{2}-\d{2}$/) || rule.hasDate),
    hasTime: !!(String(ai.time || "").match(/^\d{1,2}:\d{2}$/) || rule.hasTime),
    ai: true,
  });
  out.target = out.kind === "calendar"
    ? (out.scope === "personal" ? "개인" : "가족 일정")
    : (out.scope === "personal" ? "To Do Personal" : "To Do");
  return out;
}

/* macOS 실제 등록 — Calendar.app 이벤트 / Reminders.app 미리알림 */
function registerEntry(p) {
  const script = [
    'on run argv',
    '  set t to item 1 of argv',
    '  set dstr to item 2 of argv',
    '  set tstr to item 3 of argv',
    '  set mmode to item 4 of argv',
    '  set tgt to item 5 of argv',
    '  set hasDay to (dstr is not "")',
    '  set d0 to current date',
    '  if hasDay then',
    '    set y to (text 1 thru 4 of dstr) as integer',
    '    set mo to (text 6 thru 7 of dstr) as integer',
    '    set da to (text 9 thru 10 of dstr) as integer',
    '    set day of d0 to 1',
    '    set year of d0 to y',
    '    set month of d0 to mo',
    '    set day of d0 to da',
    '  end if',
    '  if tstr is not "" then',
    '    set hh to (text 1 thru 2 of tstr) as integer',
    '    set mi to (text 4 thru 5 of tstr) as integer',
    '    set time of d0 to hh * 3600 + mi * 60',
    '  else',
    '    set time of d0 to 32400',
    '  end if',
    '  if mmode is "cal" then',
    '    tell application "Calendar"',
    '      set chosen to missing value',
    '      repeat with c in calendars',
    '        if name of c is tgt then set chosen to c',
    '      end repeat',
    '      if chosen is missing value then set chosen to first calendar',
    '      set endD to d0 + 3600',
    '      set isAll to (tstr is "")',
    '      tell chosen',
    '        make new event with properties {summary:t, start date:d0, end date:endD, allday event:isAll}',
    '      end tell',
    '      return "calendar:" & (name of chosen)',
    '    end tell',
    '  else',
    '    tell application "Reminders"',
    '      set chosen to missing value',
    '      repeat with l in lists',
    '        if name of l is tgt then set chosen to l',
    '      end repeat',
    '      if chosen is missing value then set chosen to default list',
    '      if hasDay then',
    '        tell chosen to make new reminder with properties {name:t, due date:d0, remind me date:d0}',
    '      else',
    '        tell chosen to make new reminder with properties {name:t}',
    '      end if',
    '      return "reminder:" & (name of chosen)',
    '    end tell',
    '  end if',
    'end run',
  ].join("\n");
  const cmd = `cat > /tmp/r770-v9-add.applescript <<'R770SCPT'
${script}
R770SCPT
osascript /tmp/r770-v9-add.applescript '${escSingle(p.title)}' '${escSingle(p.date || "")}' '${escSingle(p.time || "")}' '${p.kind === "calendar" ? "cal" : "rem"}' '${escSingle(p.target || "")}' 2>&1`;
  return run(cmd).then((res) => {
    const out = String((res && res.output) || "").trim();
    const lines = out.split("\n").filter((x) => String(x).trim());
    const last = lines.length ? lines[lines.length - 1].trim() : "";
    const ok = /^(calendar|reminder):/.test(last);
    return {
      ok,
      target: ok ? last.split(":").slice(1).join(":") : "",
      err: ok ? "" : (out.slice(0, 160) || "osascript error"),
    };
  }).catch((e) => ({ ok: false, target: "", err: String((e && e.message) || e) }));
}

const AI_ALIASES = [
  { id: "ai-en", label: "매장 영어 3~4단어", prompt: "애플스토어에서 외국인 고객에게 쓸 짧은 영어(3~4단어) 표현 5개를 상황별로 알려줘. 한국어 뜻도 한 줄씩." },
  { id: "ai-blog", label: "뚱슐랭가이드 초안", prompt: "맛집 블로그 '뚱슐랭가이드' 초안을 써줘. 담백한 1인칭, 과장 없이, 소제목 3개와 600자 분량으로." },
  { id: "ai-mac", label: "맥 터미널 명령", prompt: "맥 터미널에서 자주 쓰는 명령을 상황 설명과 함께 한 줄씩 알려줘. 초보자도 바로 복붙할 수 있게." },
  { id: "ai-clip", label: "클립보드 요약", prompt: "방금 복사한 내용을 3줄로 요약하고, 필요한 다음 행동을 한 줄로 알려줘." },
];

const AI_TOOLS = [
  { flag: "--clip", desc: "pbpaste → 번역·요약", mode: "clip" },
  { flag: "--shift", desc: "오늘 근무 컨텍스트 첨부", mode: "shift" },
  { flag: "--cal", desc: "이번 주 일정 컨텍스트 첨부", mode: "cal" },
];

// 섹션 라벨 — VS Code 패널처럼 작은 대문자 + 자간. '#', '$' 접두 기호는 쓰지 않는다.
const SEC = { fontSize: "9px", letterSpacing: "0.9px", color: "#6b7280", fontWeight: 700, textTransform: "uppercase" };

let lastGoodRoot = null;

function DashboardView({ output }) {
  const [tab, setTab] = React.useState(globalThis.__TAB || "MAIN");
  const [monthOffset, setMonthOffset] = React.useState(0);
  const [remTab, setRemTab] = React.useState("todo");
  const [doneToday, setDoneToday] = React.useState(readDoneToday());
  const [nlInput, setNlInput] = React.useState("");
  const [nlLog, setNlLog] = React.useState(globalThis.__V9_NL_DEMO__ || []);
  const [nlBusy, setNlBusy] = React.useState(false);
  const [aiInput, setAiInput] = React.useState("");
  const [aiBusy, setAiBusy] = React.useState(false);
  const [aiLog, setAiLog] = React.useState(globalThis.__V9_AI_DEMO_LOG__ || []);
  const [aiQueries, setAiQueries] = React.useState(globalThis.__V9_AI_DEMO_LOG__ ? globalThis.__V9_AI_DEMO_LOG__.reduce((n, h) => n + ((h.parts || []).length), 0) : 0);
  const [aiPipe, setAiPipe] = React.useState("");
  const [aiTargetsState, setAiTargetsState] = React.useState(globalThis.__V9_AI_TARGETS__ || []);
  const [aiCopied, setAiCopied] = React.useState(false);
  const [utilMsg, setUtilMsg] = React.useState({});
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
  const membersArr = Array.isArray(shiftsRoot.members) ? shiftsRoot.members : [];
  const prefs = slow.prefs || {};
  const remoteEvs = (slow.fam && Array.isArray(slow.fam.events)) ? slow.fam.events : [];
  const localEvs = (root.localFam && Array.isArray(root.localFam.events)) ? root.localFam.events : [];
  const rem = root.rem || { todo: [], personal: [] };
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
  const dlList = Array.isArray(root.dl) ? root.dl : [];
  const sys = root.sys || {};
  const wttr = slow.wttr || {};
  const health = slow.health || null;
  const aq = slow.aq || {};
  const feed = Array.isArray(slow.feed) ? slow.feed : [];
  const util = root.util || {};
  const utilHidden = String(util.hidden || "") === "on";
  const utilTrash = String(util.trash || "--");
  const utilTrashN = Number(util.trashN) || 0;
  const utilDns = String(util.dns || "never");
  const utilCaff = Number(util.caff) > 0;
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
  const weeks6 = weeks.slice();
  while (weeks6.length < 6) weeks6.push(new Array(7).fill(null));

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
        list.push({ who: "Logan", label: lTime, color: "#79c0ff" });
        list.push({ who: "Lilly", label: rTime, color: "#ff7b72" });
      } else {
        list.push({ who: "Lilly", label: rTime, color: "#ff7b72" });
        list.push({ who: "Logan", label: lTime, color: "#79c0ff" });
      }
    } else if (lTime) {
      list.push({ who: "Logan", label: lTime, color: "#79c0ff" });
    } else if (rTime) {
      list.push({ who: "Lilly", label: rTime, color: "#ff7b72" });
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
      if (k >= s && k <= e) familyByDay[k] = { title: ev.title, start: s };
    }
  });

  const upcomingEvents = allEvents
    .filter((ev) => (ev.end || ev.start) >= todayKey)
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 4);

  const monthEvents = allEvents
    .filter((ev) => (ev.end || ev.start) >= monthPrefix && ev.start <= `${year}-${pad(month + 1)}-${pad(daysInMonth)}`)
    .sort((a, b) => a.start.localeCompare(b.start));

  const curW = (wttr.current_condition && wttr.current_condition[0]) || {};
  const dayW = (wttr.weather && wttr.weather[0]) || {};
  const pm25 = (aq.current && aq.current.pm2_5 !== undefined) ? Math.round(aq.current.pm2_5) : null;
  const pmLabel = pm25 === null ? "" : pm25 <= 15 ? "[GOOD]" : pm25 <= 35 ? "[OK]" : "[BAD]";

  const [memTxt, memPct] = (sys.mem || "0/0G|0").split("|");
  const [diskTxt, diskPct] = (sys.disk || "0/0G|0").split("|");
  const cpuPct = Number(sys.cpu || 0);
  const gpuPct = Number(sys.gpu || 0);
  const cpuHistArr = String(sys.chist || "").split(",").filter(Boolean).map(Number);
  const krFeed = feed.filter((f) => String(f.tag || "") === "KR").slice(0, 3);
  const techFeed = feed.filter((f) => String(f.tag || "") !== "KR").slice(0, 3);
  const todayCouple = coupleForDay(todayKey);
  const todayShiftTxt = todayCouple.length
    ? todayCouple.map((p) => `${p.color === "#79c0ff" ? "Lo" : "Li"}:${p.label}`).join(" · ")
    : "OFF";
  // 배경은 완전 불투명 고정 — 뒤 바탕화면이 비치지 않는다.
  const edBg = "#1e1e20";
  const termBg = "#121316";

  /* ── 단식 상태 한 줄 (같이어트 세션) ── */
  const hSessions = (health && health.sessions) || {};
  const hEntries = (health && Array.isArray(health.entries)) ? health.entries : [];
  const hWater = (health && health.water) || {};
  const hWorkouts = (health && health.workouts) || {};
  const hSettings = (health && health.settings) || {};

  function fastLine(who, label) {
    const sess = hSessions[who];
    if (!sess || !sess.endAt) return { who: label, txt: "기록 없음", pct: 0, color: "#636366" };
    const endAt = Number(sess.endAt);
    const eatMin = Number(sess.eatMin) || 480;
    const startAt = Number(sess.startAt) || (endAt - eatMin * 60000);
    if (now.getTime() < endAt) {
      return { who: label, txt: `식사창 ${fmtStamp(startAt).slice(6)}–${fmtStamp(endAt).slice(6)} · ${fmtDur(endAt - now.getTime())} 남음`, pct: Math.min(100, Math.max(0, ((now.getTime() - startAt) / (eatMin * 60000)) * 100)), color: "#4ade80" };
    }
    const eatStart = String((hSettings[who] || {}).eatStart || "12:00").split(":");
    const nextStart = new Date(now);
    nextStart.setHours(Number(eatStart[0]) || 12, Number(eatStart[1]) || 0, 0, 0);
    if (nextStart.getTime() <= now.getTime()) nextStart.setDate(nextStart.getDate() + 1);
    const total = nextStart.getTime() - endAt;
    return { who: label, txt: `단식 중 · 다음 식사 ${pad(nextStart.getHours())}:${pad(nextStart.getMinutes())}`, pct: Math.min(100, Math.max(0, ((now.getTime() - endAt) / (total || 1)) * 100)), color: "#e3b341" };
  }
  const fastL = fastLine("logan", "로건");
  const fastR = fastLine("lily", "해인");
  const todayKcal = hEntries.filter((e) => e.who === "logan" && e.date === todayKey && !e.del).reduce((a, e) => a + (Number(e.kcal) || 0), 0);
  const todayWater = Number(((hWater[`logan|${todayKey}`] || {}).ml) || 0);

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

  /* ── 탭1 5일 근무 스트립 ── */
  const shiftDays = [];
  for (let i = 0; i < 5; i++) {
    const dt = addDays(now, i);
    shiftDays.push({ dow: DAYS_EN[(dt.getDay() + 6) % 7], num: dt.getDate(), isToday: i === 0, pair: coupleForDay(fmtD(dt)) });
  }

  /* ── 탭1 확인 필요 일정 ── */
  const watchRows = WATCHES
    .map((w) => ({ ...w, diff: dayDiff(todayKey, w.date), dow: DOW_EN[new Date(w.date + "T00:00:00").getDay()] }))
    .filter((w) => w.diff >= -1)
    .sort((a, b) => a.diff - b.diff)
    .slice(0, 4);

  /* ── AI 공통 ── */
  const aiReady = aiReadyList();
  const aiKeySet = aiReady.length > 0;
  const aiFirst = aiReady.length ? aiReady[0] : "";
  const aiTargets = (globalThis.__V9_AI_TARGETS__ && globalThis.__V9_AI_TARGETS__.length ? globalThis.__V9_AI_TARGETS__ : aiTargetsState)
    .filter((p) => aiReady.indexOf(p) >= 0);
  const aiActive = aiTargets.length ? aiTargets : (aiFirst ? [aiFirst] : []);
  const aiAllMode = aiReady.length > 1 && aiActive.length === aiReady.length;
  const aiKeyMask = aiFirst ? (aiKeyOf(aiFirst) ? `••••${aiKeyOf(aiFirst).slice(-4)}` : "••••demo") : "not set";
  const aiKeyDisplay = (p) => {
    const k = aiKeyOf(p);
    if (k) return `••••${k.slice(-4)}`;
    if (aiReady.indexOf(p) >= 0) return "••••demo";
    return "not set";
  };

  async function callAi(provider, prompt, maxTokens, jsonMode) {
    if (!provider) throw new Error("no key — AI_CONFIG.keys");
    const res = await run(buildAiCurl(provider, prompt, maxTokens, jsonMode));
    const raw = String((res && res.output) || "{}");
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
      setAiLog((l) => [...l.slice(-2), { q: `[${AI_META[p].label}]`, parts: [{ p, err: true, text: `key not set — AI_CONFIG.keys.${p} · 발급 페이지를 열었습니다`, ms: 0 }], err: true, ms: 0 }]);
      return;
    }
    if (globalThis.__V9_AI_TARGETS__) globalThis.__V9_AI_TARGETS__ = null;
    const on = aiActive.indexOf(p) >= 0;
    let next = on ? aiActive.filter((x) => x !== p) : aiActive.concat([p]);
    if (!next.length) next = [p];
    setAiTargetsState(AI_ORDER.filter((x) => next.indexOf(x) >= 0));
  }

  function toggleAiAll() {
    if (globalThis.__V9_AI_TARGETS__) globalThis.__V9_AI_TARGETS__ = null;
    setAiTargetsState(aiAllMode ? [aiFirst || aiReady[0]] : aiReady.slice());
  }

  async function classifyWithAi(raw) {
    if (!aiKeySet) return null;
    const prompt = [
      "한국어 문장을 캘린더/미리알림으로 분류하는 도구다. 설명 없이 JSON만 출력한다.",
      `오늘: ${todayKey} (${DOW_EN[now.getDay()]})`,
      `문장: ${raw}`,
      '스키마: {"kind":"calendar"|"reminder","scope":"family"|"personal","title":string,"date":"YYYY-MM-DD"|"","time":"HH:MM"|""}',
      "규칙: 가족·해인·릴리·우리·부모님·장모님·집 이면 family, 개인·혼자·내꺼 이면 personal.",
      "사기·챙기기·마감·까지·할일 이면 reminder, 약속·모임·식사·예약·시간이 있으면 calendar.",
      "날짜나 시각이 문장에 없으면 빈 문자열로 둔다.",
    ].join("\n");
    try {
      const text = await callAi(aiFirst, prompt, 300, true);
      const obj = JSON.parse(String(text).replace(/```json/gi, "").replace(/```/g, "").trim());
      return obj && obj.kind ? obj : null;
    } catch (e) {
      return null;
    }
  }

  async function runNl(raw) {
    const txt = String(raw || "").trim();
    if (!txt || nlBusy) return;
    const push = (line) => setNlLog((l) => [...l.slice(-6), line]);
    setNlBusy(true);
    setNlInput("");
    push({ k: "cmd", text: txt });
    await sleep(170);
    push({ k: "step", text: "[1/4] parsing natural language..." });
    let p = parseNatural(txt, new Date());
    if (aiKeySet) {
      await sleep(120);
      const ai = await classifyWithAi(txt);
      p = mergeAiParse(p, ai);
      push({ k: "dim", text: `      · ${AI_META[aiFirst].label} ${ai ? "classified" : "skipped (rules used)"}` });
    }
    await sleep(190);
    const when = `${p.date ? p.date.slice(5) : "날짜 없음"}${p.time ? " " + p.time : (p.kind === "calendar" ? " 종일" : "")}`;
    push({ k: "step", text: `[2/4] classifying target -> ${p.kind}: "${p.target}" · ${when}` });
    await sleep(210);
    push({ k: "step", text: p.kind === "calendar" ? "[3/4] executing osascript -> Calendar.app..." : "[3/4] executing osascript -> Reminders.app..." });
    const res = await registerEntry(p);
    await sleep(200);
    if (res.ok) {
      push({ k: "ok", text: `[4/4] ✓ committed: ${p.date || "no date"}${p.time ? " " + p.time : ""} "${p.title}" -> ${res.target}` });
      reloadDash();
    } else {
      push({ k: "err", text: `[4/4] ✗ failed: ${String(res.err || "unknown").slice(0, 120)}` });
    }
    setNlBusy(false);
  }

  function nlHelp() {
    setNlLog([
      { k: "dim", text: "사용 예)" },
      { k: "step", text: '  add "내일 저녁 7시 해인이랑 저녁"      -> 가족 일정 19:00' },
      { k: "step", text: '  add "12/11 오후 3시 토레스 리콜 전화"   -> 가족 일정 15:00' },
      { k: "step", text: '  add "금요일까지 우유 사기"              -> To Do (마감 12/11)' },
      { k: "step", text: '  add "개인 치과 12/10 14:30"             -> 개인 14:30' },
    ]);
  }

  async function askAi(raw) {
    const q = String(raw || "").trim();
    if (!q || aiBusy) return;
    const started = Date.now();
    setAiInput("");
    setAiCopied(false);
    const targets = aiActive;
    if (!targets.length) {
      setAiLog((l) => [...l.slice(-2), { q, parts: [{ p: "", err: true, text: `[key not set] ${AI_KEY_HINT}`, ms: 0 }], err: true, ms: 0 }]);
      return;
    }
    setAiBusy(true);
    const ctxParts = [
      `오늘은 ${todayKey} ${DOW_EN[now.getDay()]}요일.`,
      `오늘 근무 ${todayShiftTxt}.`,
      upcomingEvents.length ? `다가오는 일정: ${upcomingEvents.slice(0, 3).map((ev) => `${ev.start.slice(5)} ${ev.title}`).join(", ")}.` : "",
      `단식: 로건 ${fastL.txt} / 해인 ${fastR.txt}.`,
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
      const failed = parts.every((x) => x.err);
      setAiLog((l) => [...l.slice(-2), {
        q,
        parts,
        a: parts.map((x) => `[${x.p ? AI_META[x.p].label : "AI"}] ${x.text}`).join("\n"),
        err: failed,
        ms: Date.now() - started,
      }]);
      if (!failed) setAiQueries((n) => n + targets.length);
    } finally {
      setAiBusy(false);
    }
  }

  async function runClip() {
    if (aiBusy) return;
    setAiPipe("clip");
    let clip = "";
    try {
      const res = await run('pbpaste | head -c 1600');
      clip = String((res && res.output) || "").trim();
    } catch (e) { clip = ""; }
    if (!clip) {
      setAiLog((l) => [...l.slice(-2), { q: "--clip", a: "[clip] 클립보드가 비어 있습니다. 맥에서 글자를 복사한 뒤 다시 눌러 주세요.", err: true, ms: 0 }]);
      return;
    }
    await askAi(`아래 복사한 내용을 한국어로 번역하고 핵심 3줄로 요약해줘. 필요하면 다음 행동 한 줄도.\n\n---\n${clip}`);
  }

  function pipeShift() {
    setAiPipe("shift");
    setAiInput(`오늘 근무(${todayShiftTxt}) 기준으로 지금 챙길 것만 3줄로.`);
    focusEl("r770-ai-input");
  }

  function pipeCal() {
    setAiPipe("cal");
    const list = upcomingEvents.slice(0, 3).map((ev) => `${ev.start.slice(5)} ${ev.title}`).join(", ");
    setAiInput(`이번 주 일정(${list || "없음"})과 근무를 겹쳐서 놓치면 안 되는 것만 3줄로.`);
    focusEl("r770-ai-input");
  }
  function syncNow() {
    if (syncing) return;
    setSyncing(true);
    run('rm -f /tmp/r770-v9-slow.json /tmp/r770-v9-trash-size; osascript -e \'tell application id "tracesOf.Uebersicht" to refresh\' 2>/dev/null || osascript -e \'tell application "Übersicht" to refresh\' 2>/dev/null');
    setTimeout(() => setSyncing(false), 1600);
  }

  function utilFlash(id, msg) {
    setUtilMsg((m) => ({ ...m, [id]: { msg, at: Date.now() } }));
  }

  function toggleHiddenFiles() {
    const next = !utilHidden;
    run(`defaults write com.apple.finder AppleShowAllFiles -bool ${next ? "true" : "false"}; killall Finder 2>/dev/null`);
    utilFlash("hidden", next ? "ON" : "OFF");
    setTimeout(reloadDash, 1600);
  }

  function emptyTrashNow() {
    run(`rm -f /tmp/r770-v9-trash-size; osascript -e 'tell application "Finder" to empty trash'`);
    utilFlash("trash", "비우는 중");
    setTimeout(reloadDash, 2800);
  }

  function flushDnsCache() {
    run(`osascript -e 'do shell script "dscacheutil -flushcache; killall -HUP mDNSResponder" with administrator privileges' && date "+%H:%M" > /tmp/r770-v9-dns-flush && rm -f /tmp/r770-v9-slow.json`);
    utilFlash("dns", "승인 대기");
    setTimeout(reloadDash, 4000);
  }

  function toggleCaffeinate() {
    if (utilCaff) run('killall caffeinate 2>/dev/null');
    else run('nohup caffeinate -dims >/dev/null 2>&1 &');
    utilFlash("caff", utilCaff ? "OFF" : "ON");
    setTimeout(reloadDash, 1600);
  }

  /* ═══════════════════ TAB 01: 01_main.js ═══════════════════ */
  const renderMain = () => (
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
              <span style={S.ln}>{String(Math.max(1, Math.min(5, dlList.length)) + 4).padStart(2, " ")}</span>
              <span style={S.indent1}><span style={{ color: "#d4d4d4" }}>],</span></span>
            </div>
          </div>

          <div style={S.calHead}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span style={S.ln}>10</span>
              <span style={S.indent1}><span style={S.jsKey}>calendar</span><span style={{ color: "#d4d4d4" }}>: &#123;</span></span>
              <span style={{ ...S.vimMonth, cursor: "pointer" }} title="Calendar.app 열기" onClick={() => run('open -a Calendar')}>{MONTHS_SHORT[month]} {year}</span>
              <span style={S.navBtn} onClick={() => setMonthOffset((m) => m - 1)}>{"[<]"}</span>
              <span style={S.navBtn} onClick={() => setMonthOffset((m) => m + 1)}>{"[>]"}</span>
              <span style={S.navBtn} onClick={() => { setMonthOffset(0); syncNow(); }} title="지금 새로고침">[sync]</span>
            </div>
            <span style={{ color: "#6a9955", fontSize: "11px", cursor: "pointer" }} title="Calendar.app 열기" onClick={() => run('open -a Calendar')}>// {todayShiftTxt}</span>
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
                    <div key={c} style={{ ...S.dayCell, ...(isToday ? S.todayCell : {}) }} title="Calendar.app 열기" onClick={() => run('open -a Calendar')}>
                      {(dt.todo || dt.blog) && (
                        <span style={{ position: "absolute", top: "2px", right: "3px", display: "flex", gap: "2px" }}>
                          {dt.todo && <span style={{ width: "3px", height: "3px", borderRadius: "50%", background: "#6a9955", opacity: 0.9 }} />}
                          {dt.blog && <span style={{ width: "3px", height: "3px", borderRadius: "50%", background: "#ce9178", opacity: 0.9 }} />}
                        </span>
                      )}
                      <div style={{ ...S.dayNumRow, ...(fam ? S.famMark : {}), ...(isToday ? S.todayMark : {}) }}>
                        <span style={{ color: isToday ? "#1e1e1e" : c === 5 ? "#9cdcfe" : c === 6 ? "#f48771" : "#d4d4d4", fontWeight: isToday ? 700 : 500 }}>{day}</span>
                      </div>
                      <div style={S.shiftMini}>
                        {pairs.map((p, idx) => (
                          <span key={idx} style={{ color: p.color === "#79c0ff" ? "#569cd6" : "#f48771" }}>{p.label}</span>
                        ))}
                      </div>
                      {fam && fam.start === k && (
                        <span style={{ fontSize: "8px", lineHeight: 1.05, color: "#7fb069", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginTop: 0 }}>{fam.title}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          <div style={{ ...S.codeBlock, height: "122px", flexShrink: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexShrink: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span style={S.ln}>17</span>
                <span style={{ ...S.indent1, cursor: "pointer" }} title="Reminders.app 열기" onClick={() => run('open -a Reminders')}><span style={S.jsKey}>reminders</span><span style={{ color: "#d4d4d4" }}>: [</span></span>
                <span style={{ cursor: "pointer", color: remTab === "todo" ? "#c586c0" : "#6b7280", fontWeight: 700 }} onClick={() => setRemTab("todo")}>
                  {remTab === "todo" ? `'ToDo(${todoCnt})'` : `ToDo(${todoCnt})`}
                </span>
                <span style={{ cursor: "pointer", color: remTab === "personal" ? "#c586c0" : "#6b7280", fontWeight: 700 }} onClick={() => setRemTab("personal")}>
                  {remTab === "personal" ? `'Personal(${personalCnt})'` : `Personal(${personalCnt})`}
                </span>
              </div>
              <span style={{ color: "#c586c0", cursor: "pointer", fontSize: "10.5px" }} onClick={() => addReminder(remTab === "personal" ? "To Do Personal" : "To Do")}>[+ add]</span>
            </div>
            <div style={{ flex: 1, minHeight: 0, overflowY: "auto", overflowX: "hidden" }}>
              {remList.length === 0 ? (
                <div style={S.codeLine}><span style={S.ln}>18</span><span style={S.indent2}><span style={S.jsCmt}>// all tasks clear</span></span></div>
              ) : (
                remList.slice(0, 8).map((r, i) => (
                  <div key={r.id || i} style={{ ...S.codeRow, opacity: r.done ? 0.8 : 1 }} onClick={() => toggleReminder(r)}>
                    <span style={S.ln}>{18 + i}</span>
                    <span style={{ ...S.indent2, color: r.done ? "#4ade80" : "#c586c0", width: "30px", flexShrink: 0 }}>{r.done ? "[✓]" : "[ ]"}</span>
                    <span style={{ ...S.jsStr, flex: 1, overflow: "hidden", textOverflow: "ellipsis", ...(r.done ? { color: "#6e7681", textDecoration: "line-through" } : {}) }}>'{r.name}'</span>
                    {r.done ? (
                      <span style={{ color: "#4ea36e", fontSize: "10px", flexShrink: 0 }}>{"// done"}</span>
                    ) : (
                      r.dueStr && <span style={{ ...S.jsCmt, width: "42px", textAlign: "right", flexShrink: 0 }}>{r.dueStr}</span>
                    )}
                  </div>
                ))
              )}
            </div>
            <div style={{ ...S.codeLine, flexShrink: 0 }}><span style={S.ln}>{18 + Math.max(1, remList.length)}</span><span style={S.indent1}><span style={{ color: "#d4d4d4" }}>],</span></span></div>
          </div>

          <div style={{ ...S.codeBlock, flexShrink: 0 }}>
            <div style={S.codeLine}>
              <span style={S.ln}>22</span>
              <span style={S.indent1}><span style={S.jsKey}>watch</span><span style={{ color: "#d4d4d4" }}>: [</span><span style={S.jsCmt}>  // 확인 필요</span></span>
            </div>
            {watchRows.length === 0 ? (
              <div style={S.codeLine}><span style={S.ln}>23</span><span style={S.indent2}><span style={S.jsCmt}>// 예정된 항목 없음</span></span></div>
            ) : (
              watchRows.map((w, i) => (
                <div key={i} style={S.codeRow} title={w.url || "Calendar.app 열기"} onClick={() => run(w.url ? `open "${w.url}"` : 'open -a Calendar')}>
                  <span style={S.ln}>{23 + i}</span>
                  <span style={{ ...S.indent2, color: w.diff <= 1 ? "#f48771" : w.diff <= 7 ? "#dcdcaa" : "#8e9aa7", width: "58px", flexShrink: 0, fontSize: "10.5px" }}>
                    {w.diff === 0 ? "D-DAY" : `D-${w.diff}`}
                  </span>
                  <span style={{ ...S.jsStr, flex: 1, overflow: "hidden", textOverflow: "ellipsis" }}>{w.title}</span>
                  <span style={{ ...S.jsCmt, width: "54px", textAlign: "right", flexShrink: 0 }}>{w.date.slice(5)}</span>
                </div>
              ))
            )}
            <div style={S.codeLine}><span style={S.ln}>{23 + Math.max(1, watchRows.length)}</span><span style={S.indent1}><span style={{ color: "#d4d4d4" }}>],</span></span></div>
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
          <div style={{ ...S.termLine, cursor: "pointer" }} title="Weather.app 열기" onClick={() => run('open -a Weather')}>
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
            <span style={S.termFile}>news.log:</span>{" "}
            <span style={{ color: "#8e8e93", cursor: "pointer" }} title="연합뉴스 열기" onClick={() => run('open "https://www.yna.co.kr"')}>대한민국 헤드라인 · 연합뉴스 ↗</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "3px", overflow: "hidden" }}>
            {krFeed.length === 0 ? (
              <span style={{ color: "#636366", fontSize: "11.5px" }}>수집 대기…</span>
            ) : krFeed.map((f, i) => (
              <div key={i} style={{ ...S.termLine, cursor: "pointer", paddingLeft: "10px" }} onClick={() => f.url && run(`open "${String(f.url).replace(/"/g, '\\"')}"`)}>
                <span style={{ color: "#ce9178" }}>{"┃ "}</span>
                <span style={{ color: "#c9ced6" }}>{f.title}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={S.termSec}>
          <div style={S.termLine}>
            <span style={S.termFile}>tech.log:</span>{" "}
            <span style={{ color: "#8e8e93", cursor: "pointer" }} title="MacRumors 열기" onClick={() => run('open "https://www.macrumors.com"')}>Apple · HN · 커뮤니티 ↗</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "3px", overflow: "hidden" }}>
            {techFeed.length === 0 ? (
              <span style={{ color: "#636366", fontSize: "11.5px" }}>수집 대기…</span>
            ) : techFeed.map((f, i) => (
              <div key={i} style={{ ...S.termLine, cursor: "pointer", paddingLeft: "10px" }} onClick={() => f.url && run(`open "${String(f.url).replace(/"/g, '\\"')}"`)}>
                <span style={{ color: String(f.tag).indexOf("APPLE") === 0 ? "#569cd6" : String(f.tag).indexOf("HN") === 0 ? "#6a9955" : "#c586c0", flexShrink: 0 }}>{"┃ "}</span>
                <span style={{ color: "#c9ced6", overflow: "hidden", textOverflow: "ellipsis" }}>{f.title}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={S.termSec}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <span style={S.termLine}><span style={S.termFile}>shifts.log:</span>{" "}<span style={{ color: "#8e8e93" }}>R770 Hanam · 5일</span></span>
            <span style={{ color: "#4ec9b0", cursor: "pointer", fontSize: "10.5px" }} onClick={() => setTab("CAL")}>[full]</span>
          </div>
          {shiftDays.map((sd, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "11px", lineHeight: 1.45 }}>
              <span style={{ color: sd.isToday ? "#c586c0" : "#6e7681", width: "52px", flexShrink: 0, fontWeight: sd.isToday ? 700 : 400 }}>{sd.dow} {pad(sd.num)}</span>
              {sd.pair.length === 0 ? (
                <span style={{ color: "#525862" }}>TIME AWAY / OFF</span>
              ) : (
                sd.pair.map((pr, j) => (
                  <span key={j} style={{ display: "flex", alignItems: "baseline", gap: "5px", whiteSpace: "nowrap" }}>
                    {j > 0 && <span style={{ color: "#4f555f" }}>·</span>}
                    <span style={{ color: pr.color === "#79c0ff" ? "#569cd6" : "#f48771", fontWeight: 600 }}>
                      {pr.who} {pr.label}
                    </span>
                  </span>
                ))
              )}
              {sd.isToday && <span style={{ color: "#3b4048", fontSize: "10px", marginLeft: "auto" }}>today</span>}
            </div>
          ))}
        </div>

        <div style={{ ...S.termSec, flex: "0 0 auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ cursor: "pointer" }} title="활성 상태 보기 열기" onClick={() => run('open -a "Activity Monitor"')}>
              <span style={S.termFile}>btop:</span>{" "}
              <span style={{ color: "#8e8e93" }}>{sys.lip || "-"} · {sys.ping !== "--" ? `${sys.ping}ms` : "OFF"} · {sys.net || "↓0K ↑0K"} · BAT {sys.batt || "--"}%{sys.chrg === "1" ? " ⚡" : ""}</span>
            </div>
            <SparkSvg arr={cpuHistArr.length >= 2 ? cpuHistArr : [10, 22, 18, 28, cpuPct]} up={cpuPct < 70} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "5px 14px", fontSize: "11.5px", marginTop: "2px" }}>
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
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10.5px", color: "#8e8e93", marginTop: "2px" }}>
            <span>SWAP {sys.swap || "0M"}</span>
            <span>LOAD <b style={{ color: "#6a9955" }}>{sys.load || "0.00"}</b></span>
            <span>CORES {sys.cores || "8"}C</span>
            <span>UP {sys.up || "--"}</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "2px", borderTop: "1px solid rgba(255,255,255,0.06)", paddingTop: "5px", marginTop: "3px", overflow: "hidden" }}>
            {(Array.isArray(root.tops) ? root.tops : []).slice(0, 3).map((ln, i) => {
              const parts = String(ln).trim().split(/\s+/);
              return (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#8e8e93", gap: "10px" }}>
                  <span style={{ color: "#d4d4d4", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{parts[0]} {parts[3]}</span>
                  <span style={{ fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>{parts[1]}% · {parts[2]}%</span>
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
            <span style={{ color: "#8e8e93", cursor: "pointer", marginLeft: "auto" }} onClick={() => run('open "x-apple.systempreferences:"')}>./settings</span>
          </div>
          <div style={S.promptLine} onClick={() => setTab("AI")}>
            <span style={{ color: "#6a9955", fontWeight: 700 }}>logan@mac</span>
            <span style={{ color: "#d4d4d4" }}> ~/r770% </span>
            <span style={S.cursor}> </span>
            <span style={{ color: "#6e7681", marginLeft: "8px", fontSize: "10.5px" }}>ai [tab]</span>
          </div>
        </div>
      </div>
    </div>
  );

  /* ═══════════════════ TAB 02: 02_calendar.ts ═══════════════════ */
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
        if (k >= s && k <= e) (evByDay[k] = evByDay[k] || []).push({ title: ev.title, type: "family", start: s });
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
    const parsePreview = nlInput.trim() ? parseNatural(nlInput, now) : null;
    const railRem = remTab === "todo" ? withDone(todoList, doneTodo) : withDone(personalList, donePersonal);
    return (
      <div style={{ ...S.pane, background: "#1e1e1e" }}>
        <div style={S.docHead}>
          <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
            <span style={S.docTitle}>02_calendar.ts</span>
            <span style={{ ...S.docMeta, cursor: "pointer" }} title="Calendar.app 열기" onClick={() => run('open -a Calendar')}>// {MONTHS_EN[month]} {year} · 오늘 {todayShiftTxt}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", fontSize: "11.5px" }}>
            <span style={S.navBtn} onClick={() => setMonthOffset((m) => m - 1)}>{"[<]"}</span>
            <span style={S.navBtn} onClick={() => setMonthOffset((m) => m + 1)}>{"[>]"}</span>
            <span style={{ color: "#c586c0", cursor: "pointer" }} onClick={() => { setMonthOffset(0); syncNow(); }} title="지금 새로고침">[today · sync]</span>
          </div>
        </div>

        <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "8px 14px 6px", minWidth: 0 }}>
            <div style={S.calDowRow}>
              {DAYS_EN.map((d, idx) => (
                <div key={d} style={{ color: idx === 5 ? "#9cdcfe" : idx === 6 ? "#f48771" : "#8e9aa7", fontSize: "10px", letterSpacing: "0.5px", paddingLeft: "5px" }}>{d}</div>
              ))}
            </div>
            {weeks6.map((wk, r) => (
              <div key={r} style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", flex: "1 1 0%", height: "0px", minHeight: 0, borderTop: "1px solid rgba(255,255,255,0.06)" }}>
                {wk.map((day, c) => {
                  if (!day) return <div key={c} style={{ borderRight: "1px solid rgba(255,255,255,0.03)" }} />;
                  const k = fmtKey(year, month, day);
                  const isToday = k === todayKey;
                  const dt = dotByDay[k] || {};
                  const pairs = coupleForDay(k);
                  const evs = evByDay[k] || [];
                  return (
                    <div key={c} style={{ ...S.calCell, borderRight: "1px solid rgba(255,255,255,0.03)", background: isToday ? "rgba(197,134,192,0.07)" : "transparent" }} title="Calendar.app 열기" onClick={() => run('open -a Calendar')}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 }}>
                        <span style={{ fontSize: "12px", fontWeight: isToday ? 700 : 500, color: isToday ? "#c586c0" : c === 5 ? "#9cdcfe" : c === 6 ? "#f48771" : "#c9ced6" }}>{day}</span>
                        <span style={{ display: "flex", gap: "3px", paddingRight: "1px", marginLeft: "auto" }}>
                          {dt.blog && <span style={{ width: "4px", height: "4px", borderRadius: "50%", background: "#ce9178", opacity: 0.85 }} />}
                          {dt.todo && <span style={{ width: "4px", height: "4px", borderRadius: "50%", background: "#6a9955", opacity: 0.85 }} />}
                        </span>
                      </div>
                      <div style={{ display: "flex", gap: "3px", marginTop: "2px", flexWrap: "wrap", flexShrink: 0 }}>
                        {pairs.map((p, idx) => (
                          <span key={idx} style={{ fontSize: "9px", lineHeight: "12px", padding: "0 3px", borderRadius: "2px", color: p.color === "#79c0ff" ? "#a8d4ff" : "#ffb3ad", background: p.color === "#79c0ff" ? "rgba(86,156,214,0.20)" : "rgba(244,135,113,0.18)" }}>{p.label}</span>
                        ))}
                      </div>
                      <div style={{ display: "flex", flexDirection: "column", gap: "1px", marginTop: "2px", overflow: "hidden", flex: "0 1 auto", minHeight: 0 }}>
                        {evs.slice(0, 2).map((ev, idx) => (
                          ev.type === "family" && ev.start && ev.start !== k ? (
                            <span key={idx} style={{ height: "3px", marginTop: "5px", width: "78%", background: "rgba(127,176,105,0.42)", borderRadius: "1px" }} />
                          ) : (
                            <span key={idx} style={{ fontSize: "9.5px", lineHeight: "12px", color: ev.type === "blog" ? "#dcdcaa" : ev.type === "family" ? "#7fb069" : "#8e9aa7", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ev.title}</span>
                          )
                        ))}
                        {evs.length > 2 && <span style={{ fontSize: "9px", color: "#6e7681" }}>+{evs.length - 2}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
            <div style={{ display: "flex", alignItems: "center", gap: "16px", paddingTop: "6px", marginTop: "2px", borderTop: "1px solid rgba(255,255,255,0.07)", fontSize: "10.5px", color: "#8e9aa7" }}>
              <span><b style={{ color: "#d4d4d4" }}>{shiftDayCnt}</b> 근무일</span>
              <span><b style={{ color: "#7fb069" }}>{famCnt}</b> 가족일정</span>
              <span><b style={{ color: "#dcdcaa" }}>{blogCnt}</b> 블로그 마감</span>
              <span style={{ marginLeft: "auto", color: "#6e7681" }}>셀 클릭 → 일정 추가 / 캘린더 열기</span>
            </div>
          </div>

          <div style={S.calRail}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "5px" }}>
              <span style={{ fontSize: "10px", color: "#6a9955", cursor: "pointer" }} title="Reminders.app 열기" onClick={() => run('open -a Reminders')}>// 미리알림 {todoCnt + personalCnt}</span>
              <span style={{ fontSize: "10px", color: "#c586c0", cursor: "pointer" }} onClick={() => addReminder(remTab === "personal" ? "To Do Personal" : "To Do")}>[+ add]</span>
            </div>
            <div style={{ display: "flex", gap: "10px", fontSize: "10.5px", marginBottom: "4px" }}>
              <span style={{ cursor: "pointer", color: remTab === "todo" ? "#c586c0" : "#6b7280", fontWeight: remTab === "todo" ? 700 : 400 }} onClick={() => setRemTab("todo")}>To Do {todoCnt}</span>
              <span style={{ cursor: "pointer", color: remTab === "personal" ? "#4ec9b0" : "#6b7280", fontWeight: remTab === "personal" ? 700 : 400 }} onClick={() => setRemTab("personal")}>Personal {personalCnt}</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "0", maxHeight: "142px", overflow: "hidden", marginBottom: "6px" }}>
              {railRem.length === 0 ? (
                <span style={{ fontSize: "11px", color: "#4b5058" }}>// 비어 있음</span>
              ) : railRem.slice(0, 6).map((r) => (
                <div key={r.id} style={{ display: "flex", alignItems: "center", gap: "7px", fontSize: "11.5px", lineHeight: "1.95", cursor: "pointer", opacity: r.done ? 0.8 : 1 }} onClick={() => toggleReminder(r)}>
                  <span style={{ color: r.done ? "#4ade80" : "#c586c0", flexShrink: 0 }}>{r.done ? "[✓]" : "[ ]"}</span>
                  <span style={{ color: r.done ? "#6e7681" : "#c9ced6", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", ...(r.done ? { textDecoration: "line-through" } : {}) }}>{r.name}</span>
                  {r.done ? (
                    <span style={{ color: "#4ea36e", fontSize: "9.5px", flexShrink: 0 }}>{"// done"}</span>
                  ) : (
                    r.dueStr && <span style={{ color: "#6a9955", fontSize: "10px", flexShrink: 0 }}>{r.dueStr}</span>
                  )}
                </div>
              ))}
            </div>
            <div style={{ borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: "6px", marginBottom: "6px" }}>
              <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "3px" }}>// 이번 달 근무</div>
              {[
                ["로건", "#569cd6", monthWork.loganDays, monthWork.loganHours],
                ["해인", "#f48771", monthWork.lillyDays, monthWork.lillyHours],
              ].map(([nm, col, dd, hh]) => (
                <div key={nm} style={{ display: "flex", fontSize: "10.5px", lineHeight: 1.7 }}>
                  <span style={{ color: col, width: "44px" }}>{nm}</span>
                  <span style={{ color: "#8e9aa7", width: "44px" }}>{dd}일</span>
                  <span style={{ color: "#d4d4d4" }}>{hh}h</span>
                </div>
              ))}
              <div style={{ display: "flex", fontSize: "10.5px", lineHeight: 1.7 }}>
                <span style={{ color: "#6e7681", width: "88px" }}>공동 휴무</span>
                <span style={{ color: "#d4d4d4" }}>{monthWork.bothOff}일</span>
              </div>
            </div>
            <div style={{ fontSize: "10px", color: "#6a9955", marginBottom: "5px", borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: "6px" }}>// 이 달 일정 {monthEvents.length}건</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "3px", overflow: "hidden", flex: 1 }}>
              {monthEvents.length === 0 ? (
                <div style={{ fontSize: "11px", color: "#636366" }}>일정 없음</div>
              ) : monthEvents.slice(0, 9).map((ev, i) => {
                const t0 = new Date(todayKey + "T00:00:00").getTime();
                const s = new Date(ev.start + "T00:00:00").getTime();
                const e = new Date((ev.end || ev.start) + "T00:00:00").getTime();
                const ongoing = s <= t0 && e >= t0;
                const dDiff = Math.round((s - t0) / 86400000);
                const tag = ongoing ? "진행" : dDiff < 0 ? "지남" : dDiff === 0 ? "오늘" : `D-${dDiff}`;
                const isBlog = ev.type === "blog";
                return (
                  <div key={i} title="Calendar.app 열기" style={{ display: "flex", alignItems: "baseline", gap: "7px", fontSize: "11px", cursor: "pointer", opacity: dDiff < 0 && !ongoing ? 0.45 : 1 }} onClick={() => run('open -a Calendar')}>
                    <span style={{ color: "#8e8e93", width: "40px", flexShrink: 0, fontVariantNumeric: "tabular-nums" }}>{ev.start.slice(5)}</span>
                    <span style={{ color: isBlog ? "#dcdcaa" : "#d4d4d4", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ev.title}</span>
                    <span style={{ color: ongoing ? "#6a9955" : dDiff <= 2 ? "#c586c0" : "#6e7681", fontSize: "10px", flexShrink: 0 }}>{tag}</span>
                  </div>
                );
              })}
            </div>

          </div>
        </div>

        <div style={S.nlBox}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #252526", paddingBottom: "3px", marginBottom: "4px" }}>
            <div style={{ display: "flex", gap: "14px", fontSize: "10px" }}>
              <span style={{ color: "#6e7681" }}>PROBLEMS</span>
              <span style={{ color: "#6e7681" }}>OUTPUT</span>
              <span style={{ color: "#e1e6f0", borderBottom: "1px solid #c586c0", paddingBottom: "1px", fontWeight: 700 }}>TERMINAL</span>
              <span style={{ color: "#6e7681", cursor: "pointer" }} title="Terminal 열기" onClick={() => run('open -a Terminal')}>zsh · ~/cal ↗</span>
            </div>
            <span style={{ fontSize: "10px", color: "#6e7681" }}>{aiKeySet ? `${AI_META[aiFirst].label} ${aiKeyMask}` : "rules parser (key not set)"}</span>
          </div>
          <div style={{ flex: 1, minHeight: 0, overflow: "hidden", fontSize: "11.5px", lineHeight: "1.55" }}>
            {nlLog.length === 0 ? (
              <div style={{ color: "#4b5058", fontSize: "11px", lineHeight: 1.8 }}>
                <div>// 자연어로 쓰면 캘린더/미리알림에 바로 등록됩니다. 예)</div>
                <div style={{ color: "#6e7681" }}>{'  add "내일 저녁 7시 해인이랑 저녁"'}</div>
                <div style={{ color: "#6e7681" }}>{'  add "금요일까지 우유 사기"'}</div>
                <div style={{ color: "#6a9955" }}>// help 를 치면 예시가 다시 나옵니다</div>
              </div>
            ) : nlLog.map((ln, i) => {
              if (ln.k === "cmd") {
                return (
                  <div key={i} style={{ fontSize: "11.5px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    <span style={{ color: "#6a9955" }}>logan@mac</span>
                    <span style={{ color: "#569cd6" }}> ~/cal</span>
                    <span style={{ color: "#c586c0" }}> $</span>{" "}
                    <span style={{ color: "#d4d4d4" }}>add "{ln.text}"</span>
                  </div>
                );
              }
              const col = ln.k === "ok" ? "#4ade80" : ln.k === "err" ? "#f48771" : ln.k === "dim" ? "#6e7681" : "#8e9aa7";
              return <div key={i} style={{ color: col, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{ln.text}</div>;
            })}
          </div>
          <div style={{ display: "flex", alignItems: "center", fontSize: "12px", marginTop: "2px" }} onClick={() => focusEl("r770-nl-input")}>
            <span style={{ color: "#6a9955" }}>logan@mac</span>
            <span style={{ color: "#569cd6", marginLeft: "6px" }}>~/cal</span>
            <span style={{ color: "#c586c0", marginLeft: "6px" }}>$</span>
            <span style={{ color: "#8e9aa7", margin: "0 3px 0 7px" }}>add</span>
            <input
              id="r770-nl-input"
              value={nlInput}
              spellCheck={false}
              placeholder={nlBusy ? "처리 중…" : ""}
              onChange={(e) => setNlInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  const v = nlInput.trim();
                  if (v === "help" || v === "?") { nlHelp(); setNlInput(""); return; }
                  runNl(v);
                }
                if (e.key === "Escape") setNlInput("");
              }}
              style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "#ffffff", fontFamily: "inherit", fontSize: "12px", caretColor: "#4ec9b0", padding: 0 }}
            />
            <span style={S.blockCursor}> </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", marginTop: "3px", color: "#6e7681" }}>
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {parsePreview
                ? `→ ${parsePreview.kind} · "${parsePreview.target}" · ${parsePreview.date ? parsePreview.date.slice(5) : "날짜 없음"}${parsePreview.time ? " " + parsePreview.time : ""} · "${parsePreview.title}"`
                : "[Enter] 등록 · [Esc] 지우기 · help = 예시"}
            </span>
            <span style={{ flexShrink: 0, marginLeft: "10px" }}>{nlBusy ? "running…" : "ready"}</span>
          </div>
        </div>
      </div>
    );
  };

  /* ═══════════════════ TAB 03: 03_ai.sh ═══════════════════ */
  const renderAi = () => {
    const log = aiLog.slice(-2);
    return (
      <div style={{ ...S.pane, background: "#141518" }}>
        <div style={S.docHead}>
          <div style={{ display: "flex", alignItems: "baseline", gap: "10px" }}>
            <span style={S.docTitle}>03_ai.sh</span>
            <span style={S.docMeta}>// r770-ai v1.2 · keys {aiReady.length}/3 · {aiActive.map((p) => AI_META[p].label).join(" + ") || "none"}</span>
          </div>
          <span style={{ fontSize: "11px", color: aiBusy ? "#dcdcaa" : "#8e9aa3" }}>{aiBusy ? "waiting for response..." : "[Enter] run · [Esc] clear"}</span>
        </div>
        <div style={S.aiBar}>
          <span style={{ fontSize: "10px", color: "#6e7681", letterSpacing: "0.5px" }}>TARGET</span>
          {AI_ORDER.map((p) => {
            const on = aiActive.indexOf(p) >= 0;
            const ready = aiReady.indexOf(p) >= 0;
            return (
              <span
                key={p}
                onClick={() => toggleAiTarget(p)}
                title={ready ? `${AI_META[p].name} · ${aiModelOf(p)}` : `AI_CONFIG.keys.${p} 가 비어 있습니다`}
                style={{
                  display: "flex", alignItems: "center", gap: "6px", cursor: "pointer",
                  padding: "2px 9px", borderRadius: "2px", fontSize: "11px",
                  border: "1px solid " + (on ? AI_META[p].color + "88" : "#2b2e35"),
                  background: on ? "rgba(255,255,255,0.045)" : "transparent",
                  color: on ? AI_META[p].color : ready ? "#8e9aa7" : "#4b5058",
                  fontWeight: on ? 700 : 400,
                }}
              >
                <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: ready ? AI_META[p].color : "#3b4048", flexShrink: 0 }} />
                {AI_META[p].label}
              </span>
            );
          })}
          <span
            onClick={toggleAiAll}
            title="키가 있는 모델 모두에게 동시에 묻습니다"
            style={{
              cursor: "pointer", padding: "2px 9px", borderRadius: "2px", fontSize: "11px", fontWeight: 700,
              border: "1px solid " + (aiAllMode ? "#c586c088" : "#2b2e35"),
              background: aiAllMode ? "rgba(197,134,192,0.10)" : "transparent",
              color: aiAllMode ? "#c586c0" : "#8e9aa7",
            }}
          >ALL</span>
          <span style={{ marginLeft: "auto", fontSize: "10px", color: "#4b5058" }}>
            keys {aiReady.length}/{AI_ORDER.length}{aiAllMode ? " · parallel" : ""}
          </span>
        </div>
        <div style={{ flex: 1, display: "flex", minHeight: 0 }}>
          <div style={{ flex: 1, padding: "10px 18px", display: "flex", flexDirection: "column", minWidth: 0 }}>
            <div style={{ fontSize: "10.5px", color: "#6e7681", lineHeight: 1.6 }}>Last login: {now.toLocaleDateString("en-US", { month: "short", day: "numeric" })} on ttys003 — r770-ai v1.2</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: "7px", fontSize: "10.5px", color: "#6e7681", lineHeight: 1.6, marginBottom: "8px" }}>
              <span style={SEC}>models</span>
              <span style={{ color: "#c9ced6", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{aiActive.map((p) => `${AI_META[p].label}:${aiModelOf(p)}`).join(" · ") || "none"} · 근무·일정·단식 문맥을 자동으로 붙입니다</span>
            </div>

            {log.length === 0 && !aiKeySet && (
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <div style={{ display: "flex", gap: "8px", fontSize: "12.5px", alignItems: "baseline" }}>
                  <span style={{ color: "#f48771", fontWeight: 700 }}>[key not set]</span>
                  <span style={{ color: "#d4d4d4" }}>{AI_KEY_HINT}</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "3px", fontSize: "11.5px", color: "#c9ced6" }}>
                  <div><span style={{ color: "#6e7681", width: "18px", display: "inline-block" }}>1</span>키 발급 — OpenAI platform.openai.com · Claude console.anthropic.com · Gemini aistudio.google.com <span style={{ color: "#6e7681" }}>(AIza… / AQ.… 둘 다)</span></div>
                  <div><span style={{ color: "#6e7681", width: "18px", display: "inline-block" }}>2</span>위젯 파일 맨 위 <span style={{ color: "#9cdcfe" }}>AI_CONFIG.keys</span> &#123; openai: "", claude: "", gemini: "" &#125; 중 쓰는 칸에 붙여넣기</div>
                  <div><span style={{ color: "#6e7681", width: "18px", display: "inline-block" }}>3</span>저장 → 5초 뒤 위 TARGET 바에 점이 켜지고, 여러 개 켜면 [ALL] 로 동시 질문됩니다</div>
                </div>
                <div style={{ display: "flex", gap: "8px", fontSize: "10.5px", marginTop: "1px" }}>
                  {AI_ORDER.map((p) => (
                    <span key={p} style={{ color: AI_META[p].color, cursor: "pointer" }} onClick={() => run(`open "${AI_META[p].keysUrl}"`)}>[{AI_META[p].label} 키 ↗]</span>
                  ))}
                </div>
                <div style={{ fontSize: "10.5px", color: "#6e7681", marginTop: "1px" }}>키가 없어도 레이아웃은 그대로 · 오른쪽 --clip / --shift / --cal 은 클릭 한 번으로 프롬프트를 세팅합니다</div>

                <div style={{ display: "flex", flexDirection: "column", gap: "3px", opacity: 0.62, marginTop: "4px" }}>
                  <div style={{ ...SEC, color: "#5f6672", marginBottom: "2px" }}>example</div>
                  <div style={{ fontSize: "12px" }}>
                    <span style={{ color: "#6a9955" }}>logan@mac</span>
                    <span style={{ color: "#569cd6" }}> ~/r770</span>
                    <span style={{ color: "#c586c0" }}> $</span>
                    <span style={{ color: "#d4d4d4" }}> ai --shift 오늘 챙길 것</span>
                  </div>
                  <div style={{ fontSize: "10px", color: "#6e7681", paddingLeft: "12px" }}>... [0.42s · ctx: 근무 {todayShiftTxt} · 일정 2 · 단식]</div>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <span style={{ color: "#4ec9b0" }}>│</span>
                    <span style={{ fontSize: "12px", color: "#d4d4d4", lineHeight: 1.55, whiteSpace: "pre-wrap" }}>{"1) 13:30 출근 전에 점심 먼저, 식사창은 21:00 에 닫힘\n2) 12/08 호반써밋 접수 서류 — 오늘 밤에 준비\n3) 해인 코감기 약 — 퇴근길에 약국"}</span>
                  </div>
                  <div style={{ fontSize: "12px", marginTop: "4px" }}>
                    <span style={{ color: "#6a9955" }}>logan@mac</span>
                    <span style={{ color: "#569cd6" }}> ~/r770</span>
                    <span style={{ color: "#c586c0" }}> $</span>
                    <span style={{ color: "#d4d4d4" }}> ai-en 환불 문의</span>
                  </div>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <span style={{ color: "#4ec9b0" }}>│</span>
                    <span style={{ fontSize: "12px", color: "#d4d4d4", lineHeight: 1.55, whiteSpace: "pre-wrap" }}>{"\"I can help with that. Do you have your receipt?\"  (영수증 있으세요?)\n\"No worries — let me check that for you.\"  (제가 확인해 드릴게요)"}</span>
                  </div>

                </div>
              </div>
            )}

            {log.length === 0 && aiKeySet && (
              <div style={{ fontSize: "11.5px", color: "#6e7681", display: "flex", flexDirection: "column", gap: "4px" }}>
                <span style={{ display: "flex", gap: "6px", alignItems: "baseline" }}>
                  <span style={SEC}>connected</span>
                  <span>ask anything (Enter)</span>
                </span>
                <span>오른쪽 도구를 누르면 프롬프트가 채워지고, Enter 로 보냅니다.</span>
              </div>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: "8px", overflow: "hidden" }}>
              {log.map((h, i) => {
                const parts = Array.isArray(h.parts) && h.parts.length ? h.parts : [{ p: "", text: h.a || "", err: !!h.err, ms: h.ms || 0 }];
                const multi = parts.filter((x) => x.p).length > 1;
                return (
                  <div key={i} style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                    <div style={{ fontSize: "12px", display: "flex", alignItems: "baseline", gap: "6px" }}>
                      <span style={{ color: "#6a9955" }}>logan@mac</span>
                      <span style={{ color: "#569cd6" }}>~/r770</span>
                      <span style={{ color: "#c586c0" }}>$</span>
                      <span style={{ color: "#ffffff", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{h.q.indexOf("ai ") === 0 ? h.q : `ai "${String(h.q).slice(0, 90)}"`}</span>
                      {multi && (
                        <span style={{ display: "flex", gap: "4px", marginLeft: "2px" }}>
                          {parts.map((x, j) => (
                            <span key={j} style={{ fontSize: "9.5px", color: x.err ? "#f48771" : AI_META[x.p] ? AI_META[x.p].color : "#8e9aa7", border: "1px solid #2b2e35", borderRadius: "2px", padding: "0 3px" }}>
                              {AI_META[x.p] ? AI_META[x.p].label : "AI"}
                            </span>
                          ))}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: "10px", color: "#6e7681", paddingLeft: "12px" }}>
                      ... [{((h.ms || 0) / 1000).toFixed(2)}s{aiPipe ? ` · ctx: ${aiPipe}` : ""}{multi ? " · parallel" : ""}]
                    </div>
                    {parts.map((pt, j) => (
                      <div key={j} style={{ display: "flex", gap: "6px", paddingLeft: "2px", alignItems: "flex-start" }}>
                        <span style={{ color: pt.err ? "#f48771" : "#4ec9b0" }}>│</span>
                        {pt.p && (
                          <span style={{ width: "46px", flexShrink: 0, fontSize: "10px", paddingTop: "2px", color: pt.err ? "#f48771" : AI_META[pt.p] ? AI_META[pt.p].color : "#8e9aa7" }}>
                            [{AI_META[pt.p] ? AI_META[pt.p].label : "AI"}]
                          </span>
                        )}
                        <span style={{ fontSize: "12px", color: pt.err ? "#f48771" : "#d4d4d4", whiteSpace: "pre-wrap", lineHeight: 1.55, flex: 1 }}>{pt.text}</span>
                        {!pt.err && i === log.length - 1 && j === parts.length - 1 && (
                          <span style={{ color: aiCopied ? "#4ade80" : "#c586c0", cursor: "pointer", fontSize: "10.5px", flexShrink: 0, border: "1px solid #2f3138", padding: "0 4px", borderRadius: "2px" }} onClick={() => { copyText(h.a || parts.map((x) => x.text).join("\n")); setAiCopied(true); }}>
                            {aiCopied ? "copied" : "[copy]"}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>

            <div style={{ marginTop: "auto" }} />
            <div style={{ borderTop: "1px solid #23252a", paddingTop: "8px", display: "flex", flexDirection: "column", gap: "2px", fontSize: "10.5px", color: "#8e9aa7" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span style={SEC}>context</span>
                <span style={{ fontSize: "9px", color: "#4b5058" }}>auto-attached</span>
              </div>
              <div><span style={{ color: "#6e7681", display: "inline-block", width: "34px" }}>근무</span>{todayShiftTxt}</div>
              <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}><span style={{ color: "#6e7681", display: "inline-block", width: "34px" }}>일정</span>{upcomingEvents.slice(0, 2).map((ev) => `${ev.start.slice(5)} ${ev.title}`).join(" / ") || "-"}</div>
              <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}><span style={{ color: "#6e7681", display: "inline-block", width: "34px" }}>단식</span>로건 {fastL.txt} / 해인 {fastR.txt}</div>
            </div>
            <div style={{ marginTop: "7px", display: "flex", flexDirection: "column", gap: "2px", fontSize: "10.5px", color: "#6e7681" }}>
              <div style={SEC}>usage</div>
              <div>· 위 <span style={{ color: "#8e9aa7" }}>[GPT] [Claude] [Gemini]</span> 를 눌러 대상 선택 — 여러 개면 나란히 답합니다</div>
              <div>· <span style={{ color: "#c586c0" }}>[ALL]</span> 은 키가 있는 모델 모두에게 <span style={{ color: "#8e9aa7" }}>동시(parallel)</span> 질문</div>
              <div>· 오른쪽 <span style={{ color: "#9cdcfe" }}>--clip</span> 은 클립보드 1,600자까지, <span style={{ color: "#9cdcfe" }}>--shift</span>·<span style={{ color: "#9cdcfe" }}>--cal</span> 은 근무·일정 문맥을 붙입니다</div>
              <div>· Enter 실행 · Esc 지움 · 5초마다 다시 그려져도 대화는 세션 동안 유지</div>
            </div>

            <div style={{ marginTop: "9px", borderTop: "1px solid #23252a", paddingTop: "9px" }}>
              <div style={{ display: "flex", alignItems: "center", fontSize: "13px" }} onClick={() => focusEl("r770-ai-input")}>
                <span style={{ color: "#6a9955" }}>logan@mac</span>
                <span style={{ color: "#569cd6", marginLeft: "8px" }}>~/r770</span>
                <span style={{ color: "#c586c0", marginLeft: "6px" }}>${aiBusy ? " ..." : ""}</span>
                <span style={{ color: "#8e9aa7", margin: "0 8px" }}>ai</span>
                <input
                  id="r770-ai-input"
                  value={aiInput}
                  spellCheck={false}
                  placeholder={aiKeySet ? (aiAllMode ? "Enter — 선택한 모델 모두에게 동시 질문" : `${aiActive.map((p) => AI_META[p].label).join(" + ")} 에게 질문 후 Enter`) : "키를 넣으면 여기서 바로 질문"}
                  onChange={(e) => setAiInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") askAi(aiInput);
                    if (e.key === "Escape") setAiInput("");
                  }}
                  style={{ flex: 1, background: "transparent", border: "none", outline: "none", color: "#ffffff", fontFamily: "inherit", fontSize: "13px", caretColor: "#4ec9b0", padding: 0 }}
                />
                <span style={S.blockCursor}> </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "10px", color: "#6e7681", marginTop: "6px" }}>
                <span>[Enter] run · [Esc] clear · {aiKeySet ? "Gemini API" : "key not set"}{aiPipe ? ` · ctx: ${aiPipe}` : ""}</span>
                <span>{aiBusy ? "..." : `queries ${aiQueries}`}</span>
              </div>
            </div>
          </div>

          <div style={{ width: "286px", borderLeft: "1px solid #2b2d31", padding: "12px 14px 10px", display: "flex", flexDirection: "column", gap: "10px", minWidth: 0, overflow: "hidden" }}>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "5px" }}>
                <span style={SEC}>tools</span>
                <span style={{ fontSize: "9px", color: "#4b5058" }}>click to run</span>
              </div>
              {AI_TOOLS.map((t) => (
                <div key={t.flag} style={{ cursor: "pointer", padding: "2px 0" }} onClick={() => { if (t.mode === "clip") runClip(); else if (t.mode === "shift") pipeShift(); else pipeCal(); }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "7px", fontSize: "11px" }}>
                    <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: aiPipe === t.mode ? "#4ade80" : "#3b4048", flexShrink: 0 }} />
                    <span style={{ color: aiPipe === t.mode ? "#4ade80" : "#9cdcfe", fontWeight: 600 }}>{t.flag}</span>
                    {aiPipe === t.mode && <span style={{ marginLeft: "auto", fontSize: "9px", color: "#4ade80" }}>ctx</span>}
                  </div>
                  <div style={{ fontSize: "9.5px", color: "#5f6672", paddingLeft: "12px", marginTop: "1px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{t.desc}</div>
                </div>
              ))}
            </div>

            <div style={{ borderTop: "1px solid #2b2d31", paddingTop: "9px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "5px" }}>
                <span style={SEC}>mac utils</span>
                <span style={{ fontSize: "9px", color: "#4b5058" }}>click to run</span>
              </div>
              {[
                { id: "hidden", name: "숨김파일", cmd: "defaults write com.apple.finder AppleShowAllFiles", on: utilHidden, state: utilHidden ? "ON" : "OFF", act: toggleHiddenFiles },
                { id: "trash", name: "휴지통", cmd: "du -sh ~/.Trash", on: utilTrashN > 0, state: utilTrash, act: emptyTrashNow },
                { id: "dns", name: "DNS 캐시", cmd: "dscacheutil -flushcache", on: utilDns !== "never", state: utilDns === "never" ? "never" : utilDns, act: flushDnsCache },
                { id: "caff", name: "절전 방지", cmd: "caffeinate -dims", on: utilCaff, state: utilCaff ? "running" : "off", act: toggleCaffeinate },
              ].map((u) => {
                const flash = utilMsg[u.id] && Date.now() - utilMsg[u.id].at < 4000 ? utilMsg[u.id].msg : "";
                return (
                  <div key={u.id} style={{ cursor: "pointer", padding: "3px 0" }} onClick={u.act} title={u.cmd}>
                    <div style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                      <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: u.on ? "#4ade80" : "#3b4048", flexShrink: 0 }} />
                      <span style={{ fontSize: "11px", color: "#c9ced6" }}>{u.name}</span>
                      <span style={{ marginLeft: "auto", fontSize: "9px", padding: "0 4px", borderRadius: "2px", border: "1px solid " + (flash ? "#2f6b4f" : u.on ? "#2c4436" : "#2b2d31"), color: flash ? "#4ade80" : u.on ? "#7fd18a" : "#5f6672", fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>{flash || u.state}</span>
                    </div>
                    <div style={{ fontSize: "9px", color: "#4f555f", paddingLeft: "12px", marginTop: "1px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{u.cmd}</div>
                  </div>
                );
              })}
            </div>

            <div style={{ borderTop: "1px solid #2b2d31", paddingTop: "9px" }}>
              <div style={{ ...SEC, marginBottom: "4px" }}>session</div>
              {[
                ["openai", aiKeyDisplay("openai"), aiReady.indexOf("openai") >= 0 ? AI_META.openai.color : "#4b5058", AI_META.openai.keysUrl],
                ["claude", aiKeyDisplay("claude"), aiReady.indexOf("claude") >= 0 ? AI_META.claude.color : "#4b5058", AI_META.claude.keysUrl],
                ["gemini", aiKeyDisplay("gemini"), aiReady.indexOf("gemini") >= 0 ? AI_META.gemini.color : "#4b5058", AI_META.gemini.keysUrl],
                ["target", aiActive.map((p) => AI_META[p].label).join(", ") || "-", "#d4d4d4", ""],
                ["queries", String(aiQueries), "#dcdcaa", ""],
              ].map(([k, v, c, u]) => (
                <div key={k} style={{ display: "flex", alignItems: "baseline", fontSize: "10.5px", lineHeight: 1.85 }}>
                  <span style={{ color: "#6e7681", width: "58px", flexShrink: 0 }}>{k}</span>
                  <span style={{ marginLeft: "auto", color: c, textAlign: "right", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v}</span>
                  {u && <span style={{ marginLeft: "6px", color: "#c586c0", cursor: "pointer", fontSize: "9px", flexShrink: 0 }} title={u} onClick={() => run(`open "${u}"`)}>↗</span>}
                </div>
              ))}
            </div>

            <div style={{ borderTop: "1px solid #2b2d31", paddingTop: "9px", flex: 1, minHeight: 0, overflow: "hidden" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "4px" }}>
                <span style={SEC}>history</span>
                <span style={{ fontSize: "9px", color: "#4b5058" }}>{aiLog.length ? `${aiLog.length}` : ""}</span>
              </div>
              {aiLog.length === 0 ? (
                <div style={{ fontSize: "10.5px", color: "#4b5058", lineHeight: 1.9 }}>
                  이번 세션 기록 없음
                  <div style={{ color: "#3b4048" }}>Enter 로 보낸 질문만 여기 쌓입니다</div>
                </div>
              ) : (
                aiLog.slice().reverse().map((h, i) => (
                  <div key={i} style={{ display: "flex", gap: "6px", fontSize: "10.5px", color: "#8e9aa7", lineHeight: 1.9, overflow: "hidden" }}>
                    <span style={{ color: h.err ? "#f48771" : "#6a9955", flexShrink: 0 }}>{h.err ? "✗" : "✓"}</span>
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{String(h.q).slice(0, 44)}</span>
                  </div>
                ))
              )}

            </div>
            <div style={{ fontSize: "10px", color: "#6e7681", borderTop: "1px solid #2b2d31", paddingTop: "7px" }}>~/bin: ./siri  ./pickle  ./key</div>
          </div>
        </div>
      </div>
    );
  };

  const tabViews = { MAIN: renderMain, CAL: renderCal, AI: renderAi };
  const activeTab = TABS.find((t) => t.id === tab) || TABS[0];

  return (
    <div style={{ ...S.win, background: edBg }}>
      <div style={S.titleBar}>
        <div style={S.lights}>
          <span style={{ ...S.dot, background: "#ff5f56" }} />
          <span style={{ ...S.dot, background: "#ffbd2e" }} />
          <span style={{ ...S.dot, background: "#27c93f" }} />
        </div>
        <div style={S.winTitle}>r770 — iamlxgan@mac · v9</div>
        <div style={S.titleRight}>
          <span style={{ color: "#8e8e93", fontSize: "10.5px" }}>{pad(now.getMonth() + 1)}/{pad(now.getDate())} {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][now.getDay()]} {pad(now.getHours())}:{pad(now.getMinutes())}</span>
          <span
            onClick={syncNow}
            title="지금 새로고침 — 방금 넣은 일정·미리알림 반영"
            style={{
              display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "5px",
              padding: "1px 8px", borderRadius: "9px", cursor: "pointer", minWidth: "54px", boxSizing: "border-box",
              border: "1px solid " + (syncing ? "#2f6b4f" : "#33363c"),
              background: syncing ? "rgba(78,201,176,0.10)" : "transparent",
              color: syncing ? "#4ec9b0" : "#9aa0aa", fontSize: "9.5px", fontWeight: 600, letterSpacing: "0.3px",
            }}
          >
            <span style={{ width: "5px", height: "5px", borderRadius: "50%", background: syncing ? "#4ec9b0" : "#4ade80", boxShadow: syncing ? "0 0 0 2px rgba(78,201,176,0.18)" : "none" }} />
            {syncing ? "syncing" : "sync"}
          </span>
          <span style={{ color: "#8e8e93", cursor: "pointer" }} onClick={() => run('open -a Terminal')}>⌘3</span>
        </div>
      </div>

      <div style={S.tabBar}>
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <div key={t.id} onClick={() => setTab(t.id)} style={{ ...S.tabItem, ...(active ? S.tabItemActive : {}) }} title={t.tip}>
              <span style={{ ...S.tabTag, color: active ? (t.id === "CAL" ? "#519aba" : t.id === "AI" ? "#4ec9b0" : "#f1e05a") : t.id === "AI" ? "#3f7f6d" : "#565b63" }}>{t.tag}</span>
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
            {TABS.map((ic) => (
              <span
                key={ic.id}
                title={ic.tip}
                style={{ ...S.actIcon, color: tab === ic.id ? "#ffffff" : "#858585", borderLeft: tab === ic.id ? "2px solid #c586c0" : "2px solid transparent", fontSize: ic.id === "AI" ? "12px" : "15px", letterSpacing: ic.id === "AI" ? "-0.5px" : 0 }}
                onClick={() => setTab(ic.id)}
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
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <span style={{ color: "#c586c0" }}>⎇ main*</span>
          <span style={{ color: "#6e7681" }}>↻</span>
          <span style={{ color: "#8e8e93" }}>0↓ 0↑</span>
          <span style={{ color: "#8e8e93" }}>⊘ 0<span style={{ marginLeft: "8px" }}>⚠ 0</span></span>
          <span style={{ color: "#6e7681" }}>│</span>
          <span style={{ color: "#9cdcfe" }}>{pad(now.getMonth() + 1)}/{pad(now.getDate())} {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][now.getDay()]}</span>
          <span style={{ color: todayCouple.length ? "#4ec9b0" : "#6e7681" }}>{todayShiftTxt}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", color: "#8e8e93" }}>
          <span>Ln 1, Col 1</span>
          <span style={{ color: "#6e7681" }}>Spaces: 2</span>
          <span style={{ color: "#6e7681" }}>UTF-8</span>
          <span style={{ color: "#6e7681" }}>LF</span>
          <span style={{ color: "#c586c0" }}>{activeTab.tag === "JS" ? "JavaScript" : activeTab.tag === "TS" ? "TypeScript" : "Shell"}</span>
          <span style={{ color: "#6e7681" }}>v9</span>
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
  tabBar: { height: "28px", background: "#252526", borderBottom: "1px solid #17171a", display: "flex", alignItems: "stretch", flexShrink: 0, overflow: "hidden" },
  tabItem: { display: "flex", alignItems: "center", gap: "6px", padding: "0 11px", borderRight: "1px solid #1e1e1e", borderTop: "2px solid transparent", cursor: "pointer", minWidth: 0, flex: "0 1 auto", maxWidth: "200px", boxSizing: "border-box", background: "transparent" },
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
  edContent: { flex: 1, display: "flex", flexDirection: "column", padding: "8px 12px 4px", minHeight: 0, overflow: "hidden" },
  jsBlock: { fontSize: "11.5px", lineHeight: 1.42, marginBottom: "2px", flexShrink: 0 },
  jsCmt: { color: "#6a9955", fontSize: "11px" },
  jsKw: { color: "#c586c0" },
  jsBr: { color: "#ffd700" },
  jsKey: { color: "#9cdcfe" },
  jsStr: { color: "#ce9178" },
  indent1: { borderLeft: "1px solid #333338", paddingLeft: "10px", marginLeft: "4px" },
  indent2: { borderLeft: "1px solid #333338", paddingLeft: "10px", marginLeft: "16px" },
  calHead: { display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "12px", marginBottom: "2px", borderTop: "1px solid #2d2d30", paddingTop: "3px", flexShrink: 0 },
  vimMonth: { color: "#d4d4d4", fontWeight: 700, width: "70px", display: "inline-block" },
  navBtn: { color: "#8e8e93", cursor: "pointer" },
  calGrid: { display: "flex", flexDirection: "column", flex: "1 1 auto", minHeight: 0, overflow: "hidden", marginBottom: "3px" },
  dowRow: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", textAlign: "center", fontSize: "9.5px", color: "#6b7280", paddingBottom: "1px", flexShrink: 0 },
  wkRow: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", flex: "1 1 0%", maxHeight: "46px", minHeight: 0, borderTop: "1px solid rgba(255,255,255,0.06)", overflow: "hidden" },
  dayCell: { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start", padding: 0, cursor: "pointer", minHeight: 0, overflow: "hidden", position: "relative" },
  todayCell: { border: "1px solid rgba(106, 153, 85, 0.55)", borderRadius: "2px", background: "rgba(106, 153, 85, 0.08)" },
  dayNumRow: { display: "inline-flex", alignItems: "center", gap: "2px", padding: "0 4px", borderRadius: "2px", fontSize: "11px", lineHeight: 1.15 },
  famMark: { background: "rgba(106, 153, 85, 0.25)" },
  todayMark: { background: "#6a9955" },
  shiftMini: { display: "flex", flexDirection: "column", alignItems: "center", fontSize: "9px", lineHeight: 1.05, marginTop: 0 },
  codeBlock: { fontSize: "11.5px", lineHeight: 1.42, borderTop: "1px solid rgba(255,255,255,0.07)", paddingTop: "4px", overflow: "hidden", marginBottom: "2px" },
  codeLine: { display: "flex", alignItems: "center", gap: "6px" },
  ln: { color: "#5a5a5a", fontSize: "10.5px", width: "18px", textAlign: "right", flexShrink: 0, userSelect: "none" },
  codeRow: { display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", whiteSpace: "nowrap", overflow: "hidden" },
  rightPane: { flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "0 14px 12px", boxSizing: "border-box", minHeight: 0, gap: "6px", overflow: "hidden" },
  termHeader: { height: "26px", borderBottom: "1px solid #252526", display: "flex", alignItems: "center", justifyContent: "space-between", flexShrink: 0 },
  termSec: { display: "flex", flexDirection: "column", gap: "3px", fontSize: "12px", lineHeight: 1.42, borderBottom: "1px solid rgba(255,255,255,0.06)", paddingBottom: "6px", flexShrink: 0, minHeight: 0, overflow: "hidden" },
  termLine: { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: "#d4d4d4" },
  termFile: { color: "#c586c0", fontWeight: 700 },
  termSubLinks: { display: "flex", gap: "12px", paddingLeft: "12px", fontSize: "11.5px", marginTop: "1px" },
  promptLine: { display: "flex", alignItems: "center", fontSize: "12px", paddingTop: "2px", cursor: "pointer", flexShrink: 0 },
  cursor: { display: "inline-block", width: "7px", height: "13px", background: "#d4d4d4", marginLeft: "2px" },
  blockCursor: { display: "inline-block", width: "8px", height: "13px", background: "#d4d4d4", marginLeft: "3px", flexShrink: 0 },
  docHead: { display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 16px 6px", borderBottom: "1px solid #2d2d30", flexShrink: 0 },
  docTitle: { fontSize: "13px", color: "#c586c0", fontWeight: 700 },
  docMeta: { fontSize: "10.5px", color: "#8e9aa7" },
  calDowRow: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", fontSize: "10px", paddingBottom: "4px" },
  calCell: { display: "flex", flexDirection: "column", padding: "4px 5px", cursor: "pointer", overflow: "hidden", minHeight: 0 },
  calRail: { width: "268px", borderLeft: "1px solid #2d2d30", padding: "8px 14px", display: "flex", flexDirection: "column", minHeight: 0 },
  aiBar: { display: "flex", alignItems: "center", gap: "8px", height: "32px", padding: "0 16px", borderBottom: "1px solid #23252a", background: "#17181c", flexShrink: 0 },
  nlBox: { flexShrink: 0, height: "176px", display: "flex", flexDirection: "column", borderTop: "1px solid #2d2d30", background: "#141518", padding: "6px 14px 7px", boxSizing: "border-box" },
  statusBar: { height: "20px", background: "#252526", borderTop: "1px solid #333336", color: "#9cdcfe", fontSize: "10.5px", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 10px", flexShrink: 0 },
};
