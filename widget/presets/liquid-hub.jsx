import { React, run } from "uebersicht";

/* ══════════════════════════════════════════════════════════════════════
   r770 — LIQUID / HUB   통합 단일 위젯   top: 24px · left: 24px · width: 420px
   WWDC25 Liquid Glass + macOS 터미널 프롬프트
   ① 상단 미니 캘린더 바 — 오늘 · 이번 주(일~토) 7칸 스트립 · Today N (클릭 시 월간 달력)
   ② `>` 한 줄 커맨드 입력 — 입력 중 livePreview · Esc / clear 로 접기
   ③ 하단 동적 결과 캔버스 — 명령한 것만 펼쳐지는 Structured Panel
      calendar(월간 그리드 + 일정/투두) · recent files(Files | Screenshots 2컬럼)
      · find / copy / reveal(Spotlight mdfind) · clipboard copy(최근 스크린샷·파일 N개)
      · ?질문(~/.local/bin/claude → gemini/gpt 폴백) · 일정 추가/삭제/변경
      · shift/swap · 맥 시스템 제어 · shell · clear
   기존 liquid-calendar.jsx · liquid-files.jsx · liquid-term.jsx 는 백업으로 보존한다.
   ══════════════════════════════════════════════════════════════════════ */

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
      if (nm.indexOf("근무") >= 0) continue;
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

FILES=$(/usr/bin/python3 -c '
import os, json, time, glob, subprocess

now = time.time()
IMG = ("png", "jpg", "jpeg", "heic", "tiff", "tif", "gif", "webp", "bmp")
SHOT_PREFIX = ("스크린샷", "screenshot", "screen shot", "screen_shot")

def is_shot_name(name):
  low = name.lower()
  ext = low.rsplit(".", 1)[-1] if "." in low else ""
  return ext in IMG and low.startswith(SHOT_PREFIX)

def ago_of(mtime):
  age = max(0, int(now - mtime))
  if age < 60: return "now"
  if age < 3600: return str(age // 60) + "m"
  if age < 86400: return str(age // 3600) + "h"
  return str(age // 86400) + "d"

def size_of(sz):
  if sz >= 1048576: return "%.1fMB" % (sz / 1048576.0)
  if sz >= 1024: return str(sz // 1024) + "KB"
  return str(sz) + "B"

def collect(d, pred):
  out = []
  try:
    entries = glob.glob(os.path.join(d, "*"))
  except Exception:
    return out
  for p in entries:
    name = os.path.basename(p)
    if name.startswith(".") or name.endswith((".crdownload", ".download", ".part")):
      continue
    try:
      if not os.path.isfile(p):
        continue
      if not pred(name):
        continue
      st = os.stat(p)
    except Exception:
      continue
    out.append({"src": "file", "name": name, "path": p, "mtime": st.st_mtime, "ago": ago_of(st.st_mtime), "size": size_of(st.st_size)})
  out.sort(key=lambda x: x["mtime"], reverse=True)
  return out

shot_dirs = []
try:
  r = subprocess.run(["defaults", "read", "com.apple.screencapture", "location"], capture_output=True, text=True, timeout=2)
  loc = (r.stdout or "").strip().strip(chr(34)).strip()
  if loc:
    loc = os.path.expanduser(loc)
    if os.path.isdir(loc):
      shot_dirs.append(loc)
except Exception:
  pass
desk = os.path.expanduser("~/Desktop")
if os.path.isdir(desk):
  shot_dirs.append(desk)

pool = {}
for d in shot_dirs:
  for it in collect(d, is_shot_name):
    it["src"] = "shot"
    pool[it["path"]] = it
shots = sorted(pool.values(), key=lambda x: x["mtime"], reverse=True)[:12]

files = collect(os.path.expanduser("~/Downloads"), lambda n: not is_shot_name(n))[:12]

print(json.dumps({"files": files, "shots": shots}, ensure_ascii=True))
' 2>/dev/null || echo '{"files":[],"shots":[]}')
printf '{"events":%s,"todos":%s,"ts":%s}\\n---FILES---\\n%s\\n' "$CAL" "$REM" "$SEC" "$FILES"
`;

export const refreshFrequency = 30000;

export const className = `
  position: fixed;
  top: 24px;
  left: 24px;
  width: 420px;
  box-sizing: border-box;
  transform: translateZ(0);
  -webkit-transform: translateZ(0);
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Apple SD Gothic Neo", "Helvetica Neue", sans-serif;
  color: #ffffff;
  letter-spacing: -0.01em;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

/* ── 상수 · 유틸 ─────────────────────────────────────────────────────── */

const ACCENT = "#0A84FF";
const CYAN = "#64D2FF";
const GREEN = "#30D158";
const ORANGE = "#FF9F0A";
const RED = "#FF453A";
const STRONG = "#FFFFFF";
const TITLE = "rgba(255,255,255,0.92)";
const BODY = "rgba(255,255,255,0.88)";
const META = "rgba(235,235,245,0.62)";
const GRAY = "rgba(235,235,245,0.55)";
const DIM = "rgba(235,235,245,0.42)";
const FAINT = "rgba(235,235,245,0.26)";
const SANS = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Apple SD Gothic Neo", "Helvetica Neue", sans-serif';
const MONO = 'ui-monospace, "SF Mono", "Menlo", "Monaco", monospace';
const GLASS_BG = "rgba(14, 16, 22, 0.44)";
const GLASS_FILTER = "blur(18px) saturate(150%)";
const REFRESH_CMD = 'osascript -e \'tell application id "tracesOf.Uebersicht" to refresh\' 2>/dev/null || osascript -e \'tell application "Übersicht" to refresh\' 2>/dev/null';

const pad = (n) => String(n).padStart(2, "0");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const escSingle = (s) => String(s || "").replace(/'/g, "'\\''");
const runOut = (res) => {
  if (typeof res === "string") return res;
  if (res && typeof res.output === "string") return res.output;
  return "";
};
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


/* ── liquid-term.jsx 에서 이식한 동작 함수들 ─────────────────────────── */

function isShellInput(raw) {
  const s = String(raw || "").trim();
  if (!s) return true;
  if (/^[$!/.~]/.test(s)) return true;
  const first = s.split(/\s+/)[0].toLowerCase();
  const cmds = new Set([
    "ls", "cd", "pwd", "cat", "echo", "printf", "git", "gh", "curl", "wget",
    "brew", "open", "killall", "pkill", "ps", "top", "htop", "df", "du",
    "python", "python3", "node", "npm", "npx", "bun", "pnpm", "yarn",
    "rm", "mv", "cp", "mkdir", "rmdir", "touch", "chmod", "chown", "ln",
    "grep", "rg", "find", "fd", "sed", "awk", "head", "tail", "wc", "sort",
    "which", "where", "whoami", "hostname", "uname", "uptime", "date", "cal",
    "osascript", "pbcopy", "pbpaste", "defaults", "launchctl", "zsh", "bash",
    "sh", "env", "export", "alias", "history", "clear", "ping", "ifconfig", "lsof",
  ]);
  if (cmds.has(first)) return true;
  if (/[|><;&]/.test(s)) return true;
  return false;
}

function askClaudeCli(question) {
  const qEsc = escSingle(question);
  const py = `
import json, os, shutil, subprocess, sys
from datetime import datetime, timedelta, timezone

q = sys.argv[1]
cands = [os.path.expanduser("~/.local/bin/claude"), shutil.which("claude"), "/opt/homebrew/bin/claude", "/usr/local/bin/claude"]
claude = next((c for c in cands if c and os.path.isfile(c) and os.access(c, os.X_OK)), None)
if not claude:
    print("NO_CLAUDE")
    raise SystemExit(0)

# Attach lightweight local context (upcoming calendar + recent downloads)
ctx = []
try:
    KST = timezone(timedelta(hours=9))
    now = datetime.now(KST)
    evs = json.load(open("/tmp/r770-tile-cal.json", encoding="utf-8"))
    up = []
    for e in evs:
        t = str(e.get("t") or "")
        st = str(e.get("s") or "")
        if not t or not st: continue
        dt = datetime.fromisoformat(st[:-1]).replace(tzinfo=timezone.utc).astimezone(KST) if st.endswith("Z") else datetime.fromisoformat(st[:19]).replace(tzinfo=KST)
        if dt.date() >= now.date():
            up.append((dt, t, bool(e.get("a"))))
    up.sort(key=lambda x: x[0])
    if up:
        ctx.append("Upcoming calendar: " + " | ".join(f"{d.strftime('%m/%d')} {'AllDay' if a else d.strftime('%H:%M')} {t}" for d, t, a in up[:6]))
except Exception:
    pass

prompt = (
    "You are a concise macOS desktop assistant. Answer in 1-4 short plain-text lines (no markdown headers/tables). "
    + ("\\n" + "\\n".join(ctx) if ctx else "")
    + "\\nUser: " + q
)
env = os.environ.copy()
env["PATH"] = "/opt/homebrew/bin:/usr/local/bin:" + os.path.expanduser("~/.local/bin") + ":" + env.get("PATH", "")
try:
    r = subprocess.run([claude, "-p", prompt], capture_output=True, text=True, timeout=45, env=env)
    if r.returncode == 0 and r.stdout.strip():
        print("OK:" + r.stdout.strip())
    else:
        print("ERR:" + (r.stderr.strip() or r.stdout.strip() or "claude cli error")[:200])
except Exception as ex:
    print("ERR:" + str(ex)[:200])
`;
  return Promise.resolve()
    .then(() => run(`/usr/bin/python3 -c '${escSingle(py)}' '${qEsc}' 2>&1`))
    .then((res) => {
      const out = runOut(res).trim();
      if (out.startsWith("OK:")) return { ok: true, provider: "claude-pro", text: out.slice(3).trim() };
      if (out === "NO_CLAUDE") return { ok: false, noCli: true };
      return { ok: false, err: out.replace(/^ERR:/, "").trim() || "claude cli error" };
    })
    .catch((e) => ({ ok: false, noCli: true, err: String(e && e.message || e) }));
}

function askAiQuery(question, preferProvider) {
  if (preferProvider !== "openai") {
    return askClaudeCli(question).then((cr) => {
      if (cr.ok) return cr;
      if (!cr.noCli && cr.err) return { ok: false, err: cr.err };
      return askAiQueryLegacy(question, preferProvider);
    });
  }
  return askAiQueryLegacy(question, preferProvider);
}

function askAiQueryLegacy(question, preferProvider) {
  const qB64 = btoa(unescape(encodeURIComponent(String(question || ""))));
  const pref = preferProvider === "openai" ? "openai" : "gemini";
  const py = `
import os, re, json, glob, base64, subprocess
q = base64.b64decode('${qB64}').decode('utf-8')
pref = '${pref}'
gem = os.environ.get('GEMINI_API_KEY', '').strip()
oai = os.environ.get('OPENAI_API_KEY', '').strip()
kf = os.path.expanduser('~/.r770-ai-keys.json')
if os.path.exists(kf):
  try:
    d = json.load(open(kf))
    gem = gem or str(d.get('gemini') or '').strip()
    oai = oai or str(d.get('openai') or '').strip()
  except Exception: pass
if not gem or not oai:
  for p in glob.glob(os.path.expanduser('~/Desktop/r770-backup/*v9*')) + glob.glob(os.path.expanduser('~/Desktop/r770-backup/*/*v9*')):
    try:
      txt = open(p, errors='ignore').read()
      if not gem:
        m = re.search(r'gemini\\s*:\\s*["\\x27]([^"\\x27]+)["\\x27]', txt)
        if m: gem = m.group(1).strip()
      if not oai:
        m = re.search(r'openai\\s*:\\s*["\\x27]([^"\\x27]+)["\\x27]', txt)
        if m: oai = m.group(1).strip()
    except Exception: pass
def call_curl(url, headers, payload):
  cmd = ['curl', '-sS', '-m', '25', '-X', 'POST', url]
  for k, v in headers.items():
    cmd += ['-H', f'{k}: {v}']
  cmd += ['-d', json.dumps(payload)]
  return json.loads(subprocess.check_output(cmd).decode('utf-8'))
def run_gem():
  if not gem: return None, ''
  try:
    res = call_curl(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
      {'Content-Type': 'application/json', 'x-goog-api-key': gem},
      {
        'tools': [{'google_search': {}}],
        'contents': [{'parts': [{'text': '간결하고 정확하게 한국어로 답해줘(최대 4줄): ' + q}]}]
      }
    )
    if 'candidates' in res:
      return ('gemini-2.5-flash+search', res['candidates'][0]['content']['parts'][0]['text'].strip()), ''
    return None, str((res.get('error') or {}).get('message') or res)[:120]
  except Exception as e:
    return None, str(e)[:120]
def run_oai():
  if not oai: return None, ''
  try:
    res = call_curl(
      'https://api.openai.com/v1/chat/completions',
      {'Content-Type': 'application/json', 'Authorization': 'Bearer ' + oai},
      {'model': 'gpt-4o-mini', 'messages': [{'role': 'system', 'content': '간결하고 정확하게 한국어로 답해줘(최대 4줄).'}, {'role': 'user', 'content': q}]}
    )
    if 'choices' in res:
      return ('gpt-4o-mini', res['choices'][0]['message']['content'].strip()), ''
    return None, str((res.get('error') or {}).get('message') or res)[:120]
  except Exception as e:
    return None, str(e)[:120]
order = [run_oai, run_gem] if pref == 'openai' else [run_gem, run_oai]
err_msg = ''
for fn in order:
  ok, err = fn()
  if ok:
    print('PROVIDER:' + ok[0])
    print(ok[1])
    raise SystemExit(0)
  if err: err_msg = err
print('ERR:' + (err_msg or 'no_key'))
`.trim();
  const cmd = `/usr/bin/python3 -c '${escSingle(py)}' 2>&1`;
  return Promise.resolve()
    .then(() => run(cmd))
    .then((res) => {
      const out = runOut(res).trim();
      if (out.startsWith("PROVIDER:")) {
        const lines = out.split(/\r?\n/);
        const provider = lines[0].slice(9).trim();
        const text = lines.slice(1).join("\n").trim();
        return { ok: true, provider, text };
      }
      if (out.includes("ERR:no_key")) {
        return { ok: false, err: "no API key (~/.r770-ai-keys.json or V9 backup)" };
      }
      if (out.startsWith("ERR:")) {
        return { ok: false, err: out.slice(4, 140) };
      }
      return { ok: false, err: out.slice(0, 140) || "ai request failed" };
    })
    .catch((e) => ({ ok: false, err: String((e && e.message) || e) }));
}

function targetOf(kind, scope) {
  if (kind === "reminder") return scope === "personal" ? "To Do Personal" : "To Do";
  return scope === "personal" ? "개인 일정" : "가족 일정";
}

function parseSystemAction(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;

  // 1. 화면 밝기: "밝기 50%", "맥 화면 밝기 50%로 해줘", "밝기 최대/최소"
  if (/(밝기|brightness)/i.test(s)) {
    const m = s.match(/(\d{1,3})\s*%?/);
    let pct = m ? Math.max(0, Math.min(100, parseInt(m[1], 10))) : null;
    if (pct === null) {
      if (/(최대|가장\s*밝|100|풀)/i.test(s)) pct = 100;
      else if (/(최소|가장\s*어둡|어둡|낮)/i.test(s)) pct = 20;
      else if (/(밝게|올려|높)/i.test(s)) pct = 80;
      else if (/(반|중간)/i.test(s)) pct = 50;
    }
    if (pct !== null) {
      return { kind: "brightness", pct, label: `brightness=${pct}%`, target: "Display" };
    }
  }

  // 2. 볼륨 / 음소거: "볼륨 30%", "소리 50", "음소거", "음소거 해제"
  if (/(음소거|뮤트|mute)/i.test(s)) {
    const off = /(해제|끄|켜|풀|unmute)/i.test(s) && !/음소거\s*켜/.test(s);
    return {
      kind: "mute",
      muted: !off,
      label: off ? "audio.unmute" : "audio.mute",
      target: "CoreAudio",
    };
  }
  if (/(볼륨|소리|음량|volume)/i.test(s)) {
    const m = s.match(/(\d{1,3})/);
    if (m) {
      const pct = Math.max(0, Math.min(100, parseInt(m[1], 10)));
      return { kind: "volume", pct, label: `volume=${pct}%`, target: "CoreAudio" };
    }
  }

  // 3. 다크모드 / 라이트모드
  if (/(다크\s*모드|라이트\s*모드|dark\s*mode|light\s*mode)/i.test(s)) {
    const dark = /(다크|dark)/i.test(s);
    return { kind: "darkmode", dark, label: dark ? "appearance=dark" : "appearance=light", target: "Appearance" };
  }

  // 4. 화면 잠금 / 디스플레이 끄기
  if (/(화면\s*꺼|화면\s*잠금|디스플레이\s*꺼|display\s*sleep)/i.test(s)) {
    return { kind: "displaysleep", label: "display.sleep", target: "PowerMgmt" };
  }

  // 5. 와이파이 켜기/끄기
  if (/(와이파이|wifi|wi-fi)/i.test(s) && /(켜|꺼|on|off)/i.test(s)) {
    const on = /(켜|on)/i.test(s);
    return { kind: "wifi", on, label: `wifi=${on ? "on" : "off"}`, target: "Network" };
  }

  // 6. 앱 실행/종료: "사파리 켜줘", "카톡 열어줘", "캘린더 꺼줘"
  const mApp = s.match(/^(.+?)\s*(?:앱)?\s*(켜줘|켜|열어줘|열어|실행해줘|실행|틀어줘|틀어|꺼줘|꺼|닫아줘|닫아|종료해줘|종료)$/);
  if (mApp) {
    const rawName = mApp[1].replace(/^(맥북|맥)\s*/, "").trim();
    const verb = mApp[2];
    const isClose = /(꺼|닫|종료)/.test(verb);
    const appMap = {
      사파리: "Safari", safari: "Safari",
      크롬: "Google Chrome", chrome: "Google Chrome",
      카톡: "KakaoTalk", 카카오톡: "KakaoTalk",
      슬랙: "Slack", slack: "Slack",
      노션: "Notion", notion: "Notion",
      캘린더: "Calendar", 달력: "Calendar",
      미리알림: "Reminders", 리마인더: "Reminders",
      메모: "Notes", 노트: "Notes",
      음악: "Music", 애플뮤직: "Music",
      터미널: "Terminal",
      파인더: "Finder",
      설정: "System Settings", 환경설정: "System Settings",
      피클: "Pickle",
      메시지: "Messages", 문자: "Messages",
      메일: "Mail",
      사진: "Photos",
      코드: "Visual Studio Code", vscode: "Visual Studio Code",
    };
    const urlMap = {
      유튜브: "https://www.youtube.com",
      네이버: "https://www.naver.com",
      구글: "https://www.google.com",
      지메일: "https://mail.google.com",
      깃허브: "https://github.com",
    };
    const key = rawName.toLowerCase();
    if (!isClose && urlMap[key]) {
      return { kind: "url", url: urlMap[key], label: `open(${key})`, target: "Browser" };
    }
    const appName = appMap[key] || rawName;
    if (appName && appName.length <= 30) {
      return {
        kind: isClose ? "app_quit" : "app_open",
        app: appName,
        label: `${isClose ? "quit" : "launch"}("${appName}")`,
        target: "LaunchServices",
      };
    }
  }

  // 7. 근무표 조회 / 스왑 멘트 복사: "shift", "근무", "swap 12/14", "스왑 1214"
  if (/^(shift|shifts|근무|근무표)$/i.test(s)) {
    return { kind: "shift_list", label: "shifts.next(3)", target: "MyShift" };
  }
  const mSwap = s.match(/^(?:swap|스왑)(?:\s+(\d{1,2})[./-]?(\d{1,2})|\s+(\d{4}))?$/i);
  if (mSwap) {
    let dk = "";
    const now = new Date();
    const yNow = now.getFullYear();
    if (mSwap[1] && mSwap[2]) {
      dk = `${yNow}-${pad(mSwap[1])}-${pad(mSwap[2])}`;
    } else if (mSwap[3]) {
      dk = `${yNow}-${mSwap[3].slice(0, 2)}-${mSwap[3].slice(2, 4)}`;
    }
    return { kind: "shift_swap", dateKey: dk, label: `swap(${dk || "next"})`, target: "MyShift" };
  }

  return null;
}

function parseClipboardAction(raw) {
  const s = String(raw || "").trim();
  if (!s || /^[?？]/.test(s)) return null;
  if (/^[$!/.~]/.test(s)) return null;
  const firstTok = s.split(/\s+/)[0].toLowerCase();
  if (["cp", "mv", "ls", "cd", "cat", "echo", "printf", "git", "curl", "open", "rm", "python", "python3", "node", "osascript", "pbcopy", "pbpaste", "find", "grep", "rg", "sed", "awk", "mkdir", "zip", "unzip", "tar"].indexOf(firstTok) >= 0) return null;
  const isCopy = /(복사|복붙|클립보드)/.test(s) || /\bcopy\b/i.test(s);
  if (!isCopy) return null;

  let kind = "";
  if (/(스크린\s*샷|스샷|스크린샷|screenshots?|screen\s*shots?|capture)/i.test(s)) kind = "shots";
  else if (/(다운로드|downloads?|최근\s*파일|파일|문서|자료|\bfiles?\b)/i.test(s)) kind = "files";
  if (!kind) return null;

  // "계약서 파일 복사해줘"·"스크린샷 2026-... .png 복사해줘"처럼 파일 이름이 들어가면 파일 검색 파서로 넘긴다.
  // "최근 스크린샷 5개 복사해줘"·"최근 파일 3개 복사"·"copy last 5 screenshots" 같은 제네릭 요청만 여기서 처리한다.
  const subject = s
    .replace(/(스크린\s*샷|스샷|스크린샷|screenshots?|screen\s*shots?|capture)/gi, " ")
    .replace(/(다운로드|downloads?|최근\s*파일|파일|문서|자료|\bfiles?\b|\bimages?\b|사진|이미지|항목)/gi, " ")
    .replace(/(클립보드에|클립보드로|클립보드|복붙해\s*줘|복붙|복사해\s*줘|복사해|복사|\bcopy\b)/gi, " ")
    .replace(/(\d{1,3})\s*(?:개|장|항목)/g, " ")
    .replace(/(^|\s)\d{1,3}(?=\s|$)/g, " ")
    .replace(/(한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*(?:개|장|항목)/g, " ")
    .replace(/(최근|최신|방금|전부|모두|전체|싹|last|recent|latest|the|my|to|from|in|of|좀|제발|빨리)/gi, " ")
    .replace(/[?？!.,~]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (subject) return null;

  let count = 0;
  const mNum =
    s.match(/(\d{1,3})\s*(?:개|장|항목)/) ||
    s.match(/(\d{1,3})\s*(?:screenshots?|files?|images?)\b/i) ||
    s.match(/(\d{1,3})\s+(?:recent|last|latest)\s+(?:files?|screenshots?|images?)/i) ||
    s.match(/(?:last|recent|latest|최근)\s*(\d{1,3})(?!\d)/i);
  if (mNum) count = parseInt(mNum[1], 10);
  if (!count) {
    const korMap = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };
    const mKor = s.match(/(한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*(?:개|장)/);
    if (mKor) count = korMap[mKor[1]];
  }
  if (!count && /(전부|모두|전체|싹)/.test(s)) count = 20;
  if (!count) count = 1;
  count = Math.max(1, Math.min(20, count));
  return {
    kind,
    count,
    label: kind === "shots" ? `screenshots x${count}` : `files x${count}`,
  };
}

function execClipboardAction(act) {
  const py = `
import json, os, sys, subprocess, glob

kind = sys.argv[1] if len(sys.argv) > 1 else "shots"
try:
  want = int(sys.argv[2])
except Exception:
  want = 1
want = max(1, min(20, want))

IMG = ("png", "jpg", "jpeg", "heic", "tiff", "tif", "gif", "webp", "bmp")
SHOT_PREFIX = ("스크린샷", "screenshot", "screen shot", "screen_shot")

def is_shot_name(name):
  low = name.lower()
  ext = low.rsplit(".", 1)[-1] if "." in low else ""
  return ext in IMG and low.startswith(SHOT_PREFIX)

def collect(d, pred):
  out = []
  try:
    entries = glob.glob(os.path.join(d, "*"))
  except Exception:
    return out
  for p in entries:
    name = os.path.basename(p)
    if name.startswith(".") or name.endswith((".crdownload", ".download", ".part")):
      continue
    try:
      if not os.path.isfile(p):
        continue
      if not pred(name):
        continue
      st = os.stat(p)
    except Exception:
      continue
    out.append({"name": name, "path": p, "mtime": st.st_mtime})
  out.sort(key=lambda x: x["mtime"], reverse=True)
  return out

if kind == "shots":
  label = "screenshots"
  dirs = []
  try:
    r = subprocess.run(["defaults", "read", "com.apple.screencapture", "location"], capture_output=True, text=True, timeout=3)
    loc = (r.stdout or "").strip().strip(chr(34)).strip()
    if loc:
      loc = os.path.expanduser(loc)
      if os.path.isdir(loc):
        dirs.append(loc)
  except Exception:
    pass
  desk = os.path.expanduser("~/Desktop")
  if os.path.isdir(desk) and os.path.realpath(desk) not in [os.path.realpath(x) for x in dirs]:
    dirs.append(desk)
  pool = {}
  for d in dirs:
    for it in collect(d, is_shot_name):
      pool[it["path"]] = it
  items = sorted(pool.values(), key=lambda x: x["mtime"], reverse=True)
else:
  label = "files"
  items = collect(os.path.expanduser("~/Downloads"), lambda n: not is_shot_name(n))

picked = items[:want]
if not picked:
  print("EMPTY:" + label)
  raise SystemExit(0)

paths = [it["path"] for it in picked]
names = [it["name"] for it in picked]
mode = "files"
ok = False

if len(paths) == 1 and kind == "shots":
  try:
    r = subprocess.run(["osascript", "-e", "on run argv", "-e", "set p to (item 1 of argv) as text", "-e", "set the clipboard to (read (POSIX file p) as «class PNGf»)", "-e", "end run", paths[0]], capture_output=True, text=True)
    if r.returncode == 0:
      ok = True
      mode = "png"
  except Exception:
    pass

if not ok and len(paths) == 1:
  try:
    r = subprocess.run(["osascript", "-e", "on run argv", "-e", "set p to (item 1 of argv) as text", "-e", "set the clipboard to (POSIX file p)", "-e", "end run", paths[0]], capture_output=True, text=True)
    if r.returncode == 0:
      ok = True
      mode = "file"
  except Exception:
    pass

if not ok and len(paths) > 1:
  jxa = """ObjC.import("AppKit");
function run(argv) {
  var pb = $.NSPasteboard.generalPasteboard;
  pb.clearContents;
  var urls = [];
  for (var i = 0; i < argv.length; i++) {
    urls.push($.NSURL.fileURLWithPath(argv[i]));
  }
  return pb.writeObjects($(urls)) ? "ok" : "fail";
}"""
  try:
    r = subprocess.run(["osascript", "-l", "JavaScript", "-e", jxa] + paths, capture_output=True, text=True)
    if (r.stdout or "").strip() == "ok":
      ok = True
      mode = "files"
  except Exception:
    pass

if not ok:
  print("ERR:clipboard write failed")
  raise SystemExit(0)

print("OK:" + json.dumps({"mode": mode, "count": len(paths), "names": names, "label": label, "found": len(items)}, ensure_ascii=True))
`;
  const cmd = `/usr/bin/python3 -c '${escSingle(py)}' '${act.kind}' '${act.count}' 2>&1`;
  return Promise.resolve()
    .then(() => run(cmd))
    .then((res) => {
      const out = runOut(res);
      const lines = String(out).split(/\r?\n/);
      for (const ln of lines) {
        if (ln.indexOf("OK:") === 0) {
          try {
            const j = JSON.parse(ln.slice(3));
            return { ok: true, mode: j.mode, count: j.count, names: j.names || [], label: j.label || "", found: j.found || 0 };
          } catch (e) {}
        }
      }
      for (const ln of lines) {
        if (ln.indexOf("EMPTY:") === 0) {
          return { ok: false, err: `no recent ${ln.slice(6).trim()} found` };
        }
      }
      const errLn = lines.find((x) => x.indexOf("ERR:") === 0);
      return { ok: false, err: errLn ? errLn.slice(4) : String(out).trim().slice(0, 120) || "clipboard copy failed" };
    })
    .catch((e) => ({ ok: false, err: String((e && e.message) || e) }));
}

function parseFileSearchAction(raw) {
  const orig = String(raw || "").trim();
  if (!orig || /^[?？]/.test(orig)) return null;
  if (/^[$!/.~]/.test(orig)) return null;
  const firstTok = orig.split(/\s+/)[0].toLowerCase();
  const blocked = ["cp", "mv", "ls", "cd", "cat", "echo", "printf", "git", "gh", "curl", "wget", "brew", "open", "rm", "python", "python3", "node", "npm", "npx", "osascript", "pbcopy", "pbpaste", "grep", "rg", "sed", "awk", "mkdir", "zip", "unzip", "tar", "killall", "pkill", "ps", "top", "df", "du", "mdfind"];
  if (blocked.indexOf(firstTok) >= 0) return null;
  if (firstTok === "find" && (/^find\s+[-./~$]/.test(orig) || /\s-[a-zA-Z]/.test(orig))) return null;

  const s = orig.replace(/[\s?？!~]+$/g, "").replace(/\.$/, "").trim();
  let mode = "";
  let body = "";
  let m;

  if ((m = s.match(/^(find|search|locate)\s+(.+)$/i))) {
    mode = "find";
    body = m[2];
  } else if ((m = s.match(/^reveal\s+(.+)$/i))) {
    mode = "reveal";
    body = m[1];
  } else if ((m = s.match(/^copy\s+(.+)$/i))) {
    mode = "copy";
    body = m[1];
  }

  if (!mode) {
    if ((m = s.match(/^(.+?)\s*(?:폴더|위치|파인더|finder)\s*(?:를|로|에서)?\s*(?:열어\s*줘|열어\s*봐|열어|열기|보여\s*줘|보여줘|보여)$/i))) {
      mode = "reveal";
      body = m[1];
    } else if ((m = s.match(/^(.+?)\s*(?:파인더|finder)\s*(?:열어\s*줘|열어|열기)$/i))) {
      mode = "reveal";
      body = m[1];
    } else if ((m = s.match(/^(.+?)\s+위치$/))) {
      mode = "reveal";
      body = m[1];
    } else if ((m = s.match(/^(.+?)\s*(?:파인더|finder)$/i))) {
      mode = "reveal";
      body = m[1];
    } else if ((m = s.match(/^(.+?)\s*(?:클립보드에|클립보드로|클립보드)?\s*(?:복붙|복사)\s*(?:해\s*줘|해\s*봐|해|줘)?$/))) {
      mode = "copy";
      body = m[1];
    } else if ((m = s.match(/^(.+?)\s+copy$/i))) {
      mode = "copy";
      body = m[1];
    } else if ((m = s.match(/^(.+?)\s*(?:찾아\s*줘|찾아\s*봐|찾아|검색\s*해\s*줘|검색\s*해|검색)$/))) {
      mode = "find";
      body = m[1];
    }
  }
  if (!mode) return null;

  let count = 1;
  if (mode === "copy") {
    let c = 0;
    let bm = body.match(/(\d{1,3})\s*(?:개|장|항목|files?)/i);
    if (bm) { c = parseInt(bm[1], 10); body = body.replace(bm[0], " "); }
    if (!c) {
      const korMap = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };
      const km = body.match(/(한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*(?:개|장|항목)/);
      if (km) { c = korMap[km[1]]; body = body.replace(km[0], " "); }
    }
    if (c) count = Math.max(1, Math.min(20, c));
  }

  let q = String(body || "")
    .replace(/^[\s"'“”‘’]+|[\s"'“”‘’]+$/g, "")
    .replace(/^(?:내\s*맥에서|내\s*맥\s*안에서|맥에서|맥\s*안에서|맥\s*전체에서|맥\s*전체|컴퓨터에서|여기서|다운로드에서|바탕화면에서|데스크탑에서|on\s+my\s+mac|from\s+my\s+mac)\s+/i, "")
    .replace(/^(?:좀|제발|빨리|최근|최신|방금)\s+/g, "")
    .trim();
  const FILLERS = new Set(["파일", "문서", "사진", "이미지", "pdf", "이거", "그거", "좀", "제발", "빨리", "파일명", "filename", "file", "files", "document", "documents", "image", "images", "photo", "photos", "있는", "들어있는", "a", "an", "the", "my"]);
  let toks = q
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => {
      if (!FILLERS.has(t.toLowerCase()) && !/\./.test(t) && t.length >= 2 && /(을|를|은|는)$/.test(t)) return t.replace(/(을|를|은|는)$/, "");
      return t;
    })
    .filter(Boolean);
  let tail = toks.length;
  while (tail > 1 && FILLERS.has(toks[tail - 1].toLowerCase())) tail--;
  let head = 0;
  while (head < tail - 1 && FILLERS.has(toks[head].toLowerCase())) head++;
  let kept = toks.slice(head, tail);
  if (!kept.length) kept = toks; // "사진 찾아줘"·"pdf 찾아줘"처럼 검색어 자체가 접미사인 경우는 그대로 검색
  const query = kept.join(" ").trim();
  if (!query || query.length > 80) return null;

  return { mode, query, count };
}

function execFileAction(act) {
  const py = `
import json, os, subprocess, sys, time, unicodedata

mode = sys.argv[1] if len(sys.argv) > 1 else "find"
query = sys.argv[2] if len(sys.argv) > 2 else ""
try:
    want = int(sys.argv[3])
except Exception:
    want = 1
want = max(1, min(20, want))
LIMIT = 8
IMG = ("png", "jpg", "jpeg", "heic", "tiff", "tif", "gif", "webp", "bmp")
SHOT_PREFIX = ("스크린샷", "screenshot", "screen shot", "screen_shot", "화면 기록")
BS = chr(92)
DQ = chr(34)

def nfc(s):
    try:
        return unicodedata.normalize("NFC", s or "")
    except Exception:
        return s or ""

q = nfc(query).strip()
terms = [nfc(t) for t in q.split() if t.strip()]
if not terms:
    print("EMPTY:empty query")
    raise SystemExit(0)

HOME = os.path.expanduser("~").rstrip(os.sep)
HOME_REAL = os.path.realpath(HOME)
TERMS_CF = [t.casefold() for t in terms]

def excluded(p):
    if not p:
        return True
    name = os.path.basename(p)
    if not name or name.startswith("."):
        return True
    if name.endswith((".crdownload", ".download", ".part", ".tmp")):
        return True
    try:
        rp = os.path.realpath(p)
    except Exception:
        rp = p
    if rp == HOME_REAL or not rp.startswith(HOME_REAL + os.sep):
        return True
    rel = rp[len(HOME_REAL) + 1:]
    parts = rel.split(os.sep)
    for pt in parts[:-1]:
        if pt.startswith(".") or pt in ("Library", "node_modules", "__pycache__", "Caches", "site-packages"):
            return True
    return False

def matches_all(name):
    nm = nfc(name).casefold()
    for t in TERMS_CF:
        if t not in nm:
            return False
    return True

def spotlight():
    conds = []
    for t in terms:
        esc = t.replace(BS, BS + BS).replace(DQ, BS + DQ)
        conds.append('kMDItemFSName == "*' + esc + '*"cd')
    mdq = " && ".join(conds)
    try:
        r = subprocess.run(["mdfind", "-onlyin", HOME, mdq], capture_output=True, text=True, timeout=6)
        lines = (r.stdout or "").splitlines()
    except Exception:
        lines = []
    out = []
    for p in lines[:4000]:
        p = p.strip()
        if not p or excluded(p):
            continue
        try:
            if not os.path.isfile(p):
                continue
            st = os.stat(p)
        except Exception:
            continue
        name = nfc(os.path.basename(p))
        if not matches_all(name):
            continue
        out.append({"name": name, "path": p, "mtime": st.st_mtime})
    return out

def scan_dir(root, max_depth=3, budget=2.0):
    out = []
    if not os.path.isdir(root):
        return out
    base = root.rstrip(os.sep).count(os.sep)
    t0 = time.time()
    seen = 0
    for dp, dn, fn in os.walk(root, followlinks=False):
        depth = dp.rstrip(os.sep).count(os.sep) - base
        if depth >= max_depth:
            dn[:] = []
        dn[:] = [d for d in dn if not d.startswith(".") and d not in ("node_modules", "__pycache__", "Caches", "Library")]
        if time.time() - t0 > budget or seen > 40000:
            break
        for f in fn:
            if f.startswith("."):
                continue
            seen += 1
            name = nfc(f)
            if not matches_all(name):
                continue
            p = os.path.join(dp, f)
            try:
                if not os.path.isfile(p):
                    continue
                st = os.stat(p)
            except Exception:
                continue
            out.append({"name": name, "path": p, "mtime": st.st_mtime})
    return out

primary = spotlight()
found = {}
for it in primary:
    found[os.path.realpath(it["path"])] = it
source = "spotlight" if found else ""
if len(found) < LIMIT:
    fb = []
    for sub in ("Downloads", "Desktop", "Documents"):
        fb.extend(scan_dir(os.path.join(HOME, sub), 3))
    added = 0
    for it in fb:
        rp = os.path.realpath(it["path"])
        if rp not in found:
            found[rp] = it
            added += 1
    if added:
        source = (source + "+fallback") if source else "fallback"

def score(it):
    nm = nfc(it["name"]).casefold()
    stem, ext = os.path.splitext(nm)
    ql = q.casefold()
    qext = os.path.splitext(ql)[1]
    qbase = ql[:-len(qext)] if qext else ql
    flat = nm.replace("_", " ").replace("-", " ")
    flatq = ql.replace("_", " ").replace("-", " ")
    sc = 0
    if nm == ql:
        sc += 100
    if stem == ql or (qbase and stem == qbase):
        sc += 90
    if nm.startswith(ql) or (qbase and stem.startswith(qbase)) or (flatq and flat.startswith(flatq)):
        sc += 50
    if ql in nm or (flatq and flatq in flat):
        sc += 25
    if qext and nm.endswith(qext):
        sc += 15
    for t in TERMS_CF:
        if nm.startswith(t) or stem.startswith(t):
            sc += 8
        elif t in nm:
            sc += 4
    return sc

items = list(found.values())
items.sort(key=lambda it: (score(it), it["mtime"]), reverse=True)

def short_dir(p):
    d = os.path.dirname(p)
    if d == HOME:
        return "~"
    if d.startswith(HOME + os.sep):
        return "~" + d[len(HOME):]
    return d

def ago_str(ts):
    d = max(0, time.time() - ts)
    if d < 60:
        return "now"
    if d < 3600:
        return str(int(d // 60)) + "m"
    if d < 86400:
        return str(int(d // 3600)) + "h"
    if d < 86400 * 7:
        return str(int(d // 86400)) + "d"
    return time.strftime("%m/%d", time.localtime(ts))

def finish(it):
    name = it["name"]
    low = name.casefold()
    ext = low.rsplit(".", 1)[-1] if "." in low else ""
    return {
        "name": name,
        "path": it["path"],
        "dir": short_dir(it["path"]),
        "ago": ago_str(it["mtime"]),
        "date": time.strftime("%Y-%m-%d", time.localtime(it["mtime"])),
        "img": ext in IMG,
        "shot": low.startswith(SHOT_PREFIX),
    }

if mode == "find":
    out_items = [finish(it) for it in items[:LIMIT]]
    if not out_items:
        print("EMPTY:no files matched")
        raise SystemExit(0)
    print("OK:" + json.dumps({"mode": "find", "query": q, "count": len(out_items), "total": len(items), "source": source, "items": out_items}, ensure_ascii=True))
    raise SystemExit(0)

if mode == "reveal":
    if not items:
        print("EMPTY:no files matched")
        raise SystemExit(0)
    target = finish(items[0])
    try:
        r = subprocess.run(["open", "-R", target["path"]], capture_output=True, text=True, timeout=6)
        if r.returncode != 0:
            print("ERR:" + (((r.stderr or "").strip() or "open -R failed")[:120]))
            raise SystemExit(0)
    except SystemExit:
        raise
    except Exception as ex:
        print("ERR:" + str(ex)[:120])
        raise SystemExit(0)
    print("OK:" + json.dumps({"mode": "reveal", "match": target, "found": len(items), "source": source}, ensure_ascii=True))
    raise SystemExit(0)

if mode == "copy":
    if not items:
        print("EMPTY:no files matched")
        raise SystemExit(0)
    picked = [finish(it) for it in items[:want]]
    paths = [x["path"] for x in picked]
    ok = False
    clip = "none"
    if len(paths) == 1 and picked[0]["img"]:
        try:
            r = subprocess.run(["osascript", "-e", "on run argv", "-e", "set p to (item 1 of argv) as text", "-e", "set the clipboard to (read (POSIX file p) as «class PNGf»)", "-e", "end run", paths[0]], capture_output=True, text=True)
            if r.returncode == 0:
                ok = True
                clip = "png"
        except Exception:
            pass
    if not ok and len(paths) == 1:
        try:
            r = subprocess.run(["osascript", "-e", "on run argv", "-e", "set p to (item 1 of argv) as text", "-e", "set the clipboard to (POSIX file p)", "-e", "end run", paths[0]], capture_output=True, text=True)
            if r.returncode == 0:
                ok = True
                clip = "file"
        except Exception:
            pass
    if not ok and len(paths) > 1:
        jxa = """ObjC.import("AppKit");
function run(argv) {
  var pb = $.NSPasteboard.generalPasteboard;
  pb.clearContents;
  var urls = [];
  for (var i = 0; i < argv.length; i++) {
    urls.push($.NSURL.fileURLWithPath(argv[i]));
  }
  return pb.writeObjects($(urls)) ? "ok" : "fail";
}"""
        try:
            r = subprocess.run(["osascript", "-l", "JavaScript", "-e", jxa] + paths, capture_output=True, text=True)
            if (r.stdout or "").strip() == "ok":
                ok = True
                clip = "files"
        except Exception:
            pass
    if not ok:
        print("ERR:clipboard write failed")
        raise SystemExit(0)
    print("OK:" + json.dumps({"mode": "copy", "clip": clip, "count": len(paths), "names": [x["name"] for x in picked], "items": picked, "found": len(items), "source": source}, ensure_ascii=True))
    raise SystemExit(0)

print("ERR:unknown mode")
`;
  const cmd = `/usr/bin/python3 -c '${escSingle(py)}' '${escSingle(act.mode)}' '${escSingle(act.query)}' '${act.count || 1}' 2>&1`;
  return Promise.resolve()
    .then(() => run(cmd))
    .then((res) => {
      const out = runOut(res);
      const lines = String(out).split(/\r?\n/);
      for (const ln of lines) {
        if (ln.indexOf("OK:") === 0) {
          try {
            const j = JSON.parse(ln.slice(3));
            j.ok = true;
            if (!j.items) j.items = [];
            return j;
          } catch (e) {}
        }
      }
      for (const ln of lines) {
        if (ln.indexOf("EMPTY:") === 0) {
          return { ok: false, empty: true, err: `no files matched "${act.query}"` };
        }
      }
      const errLn = lines.find((x) => x.indexOf("ERR:") === 0);
      return { ok: false, err: errLn ? errLn.slice(4) : String(out).trim().slice(0, 120) || "file search failed" };
    })
    .catch((e) => ({ ok: false, err: String((e && e.message) || e) }));
}

function copyFilePaths(paths, imageFirst) {
  const py = `
import json, subprocess, sys

flag = sys.argv[1] if len(sys.argv) > 1 else "file"
paths = [p for p in sys.argv[2:] if p]
if not paths:
    print("ERR:no path")
    raise SystemExit(0)
ok = False
clip = "none"
if len(paths) == 1 and flag == "img":
    try:
        r = subprocess.run(["osascript", "-e", "on run argv", "-e", "set p to (item 1 of argv) as text", "-e", "set the clipboard to (read (POSIX file p) as «class PNGf»)", "-e", "end run", paths[0]], capture_output=True, text=True)
        if r.returncode == 0:
            ok = True
            clip = "png"
    except Exception:
        pass
if not ok and len(paths) == 1:
    try:
        r = subprocess.run(["osascript", "-e", "on run argv", "-e", "set p to (item 1 of argv) as text", "-e", "set the clipboard to (POSIX file p)", "-e", "end run", paths[0]], capture_output=True, text=True)
        if r.returncode == 0:
            ok = True
            clip = "file"
    except Exception:
        pass
if not ok and len(paths) > 1:
    jxa = """ObjC.import("AppKit");
function run(argv) {
  var pb = $.NSPasteboard.generalPasteboard;
  pb.clearContents;
  var urls = [];
  for (var i = 0; i < argv.length; i++) {
    urls.push($.NSURL.fileURLWithPath(argv[i]));
  }
  return pb.writeObjects($(urls)) ? "ok" : "fail";
}"""
    try:
        r = subprocess.run(["osascript", "-l", "JavaScript", "-e", jxa] + paths, capture_output=True, text=True)
        if (r.stdout or "").strip() == "ok":
            ok = True
            clip = "files"
    except Exception:
        pass
if not ok:
    print("ERR:clipboard write failed")
    raise SystemExit(0)
print("OK:" + json.dumps({"mode": clip, "count": len(paths)}, ensure_ascii=True))
`;
  const argPaths = (paths || []).map((p) => `'${escSingle(p)}'`).join(" ");
  const cmd = `/usr/bin/python3 -c '${escSingle(py)}' '${imageFirst ? "img" : "file"}' ${argPaths} 2>&1`;
  return Promise.resolve()
    .then(() => run(cmd))
    .then((res) => {
      const out = runOut(res);
      const lines = String(out).split(/\r?\n/);
      for (const ln of lines) {
        if (ln.indexOf("OK:") === 0) {
          try {
            const j = JSON.parse(ln.slice(3));
            return { ok: true, mode: j.mode, count: j.count };
          } catch (e) {}
        }
      }
      const errLn = lines.find((x) => x.indexOf("ERR:") === 0);
      return { ok: false, err: errLn ? errLn.slice(4) : String(out).trim().slice(0, 120) || "clipboard copy failed" };
    })
    .catch((e) => ({ ok: false, err: String((e && e.message) || e) }));
}

function revealFilePath(path) {
  const py = `
import subprocess, sys
p = sys.argv[1] if len(sys.argv) > 1 else ""
if not p:
    print("ERR:no path")
    raise SystemExit(0)
try:
    r = subprocess.run(["open", "-R", p], capture_output=True, text=True, timeout=6)
    if r.returncode == 0:
        print("OK:revealed")
    else:
        print("ERR:" + (((r.stderr or "").strip() or "open -R failed")[:120]))
except Exception as ex:
    print("ERR:" + str(ex)[:120])
`;
  const cmd = `/usr/bin/python3 -c '${escSingle(py)}' '${escSingle(path)}' 2>&1`;
  return Promise.resolve()
    .then(() => run(cmd))
    .then((res) => {
      const out = runOut(res).trim();
      if (out.indexOf("OK:") === 0) return { ok: true };
      return { ok: false, err: out.replace(/^ERR:/, "").trim() || "reveal failed" };
    })
    .catch((e) => ({ ok: false, err: String((e && e.message) || e) }));
}

function execShiftAction(act) {
  const py =
    act.kind === "shift_list"
      ? `
import json, urllib.request, datetime, subprocess
raw = subprocess.check_output(['curl', '-sS', '-m', '6', 'https://textdb.dev/api/data/4d0e3219-99c9-44c5-b3db-1ef72b88de12']).decode('utf-8')
data = json.loads(raw or '{}').get('shifts', {})
logan = data.get('logan', {})
lilly = data.get('lilly', {})
dow = ['월','화','수','목','금','토','일']
today = datetime.date.today()
out = []
for i in range(14):
  d = today + datetime.timedelta(days=i)
  dk = d.strftime('%Y-%m-%d')
  lg = logan.get(dk, {})
  ll = lilly.get(dk, {})
  lg_s = lg.get('start', '-') if lg.get('type') == 'work' else ('휴가' if lg.get('type') == 'away' else '휴무')
  ll_s = ll.get('start', '-') if ll.get('type') == 'work' else ('휴가' if ll.get('type') == 'away' else '휴무')
  if lg.get('type') == 'work' or ll.get('type') == 'work':
    out.append(f"{d.month}/{d.day}({dow[d.weekday()]}) · 로건 {lg_s} / 릴리 {ll_s}")
  if len(out) >= 4: break
print('OK:' + ('\\n'.join(out) if out else 'no upcoming shifts'))
`.trim()
      : `
import json, datetime, subprocess
raw = subprocess.check_output(['curl', '-sS', '-m', '6', 'https://textdb.dev/api/data/4d0e3219-99c9-44c5-b3db-1ef72b88de12']).decode('utf-8')
data = json.loads(raw or '{}').get('shifts', {})
logan = data.get('logan', {})
lilly = data.get('lilly', {})
dow = ['월','화','수','목','금','토','일']
dk = '${act.dateKey || ""}'
today = datetime.date.today()
if not dk:
  for i in range(14):
    d = today + datetime.timedelta(days=i)
    k = d.strftime('%Y-%m-%d')
    lg, ll = logan.get(k, {}), lilly.get(k, {})
    if lg.get('type') == 'work' and ll.get('type') == 'work' and lg.get('start') != ll.get('start'):
      dk = k
      break
if not dk: dk = today.strftime('%Y-%m-%d')
d = datetime.date.fromisoformat(dk)
lg = logan.get(dk, {}).get('start', '00:00')
ll = lilly.get(dk, {}).get('start', '00:00')
msg = f"안녕하세요 로건입니다.\\n보유 근무 : {d.month}/{d.day}({dow[d.weekday()]}) {lg}\\n희망 근무 : {d.month}/{d.day}({dow[d.weekday()]}) {ll}\\n가능하신 분, 부탁 드립니다!"
p = subprocess.Popen(['pbcopy'], stdin=subprocess.PIPE)
p.communicate(msg.encode('utf-8'))
print('OK:' + msg)
`.trim();

  return Promise.resolve()
    .then(() => run(`/usr/bin/python3 -c '${escSingle(py)}' 2>&1`))
    .then((res) => {
      const out = runOut(res).trim();
      if (out.startsWith("OK:")) {
        return { ok: true, text: out.slice(3).trim() };
      }
      return { ok: false, err: out.slice(0, 140) || "shift fetch error" };
    })
    .catch((e) => ({ ok: false, err: String((e && e.message) || e) }));
}

function execSystemAction(act) {
  let sh = "";
  if (act.kind === "brightness") {
    const frac = (act.pct / 100).toFixed(2);
    const steps = Math.round((act.pct / 100) * 16);
    sh =
      `if command -v brightness >/dev/null 2>&1; then brightness ${frac} && echo "ok:brightness=${act.pct}%"; ` +
      `else osascript -e 'tell application "System Events" to repeat 16 times' -e 'key code 145' -e 'end repeat' ` +
      (steps > 0
        ? `-e 'tell application "System Events" to repeat ${steps} times' -e 'key code 144' -e 'end repeat' `
        : "") +
      `&& echo "ok:brightness=${act.pct}%"; fi`;
  } else if (act.kind === "volume") {
    sh = `osascript -e 'set volume output volume ${act.pct}' && echo "ok:volume=${act.pct}%"`;
  } else if (act.kind === "mute") {
    sh = `osascript -e 'set volume ${act.muted ? "with" : "without"} output muted' && echo "ok:${act.label}"`;
  } else if (act.kind === "darkmode") {
    sh = `osascript -e 'tell application "System Events" to tell appearance preferences to set dark mode to ${act.dark ? "true" : "false"}' && echo "ok:${act.label}"`;
  } else if (act.kind === "displaysleep") {
    sh = `pmset displaysleepnow && echo "ok:display.sleep"`;
  } else if (act.kind === "wifi") {
    sh = `networksetup -setairportpower en0 ${act.on ? "on" : "off"} && echo "ok:${act.label}"`;
  } else if (act.kind === "app_open") {
    const a = escSingle(act.app);
    sh = `open -a '${a}' && echo "ok:${act.label}"`;
  } else if (act.kind === "app_quit") {
    const a = escSingle(act.app);
    sh = `osascript -e 'tell application "${a.replace(/"/g, '\\"')}" to quit' && echo "ok:${act.label}"`;
  } else if (act.kind === "url") {
    sh = `open '${escSingle(act.url)}' && echo "ok:${act.label}"`;
  }
  return Promise.resolve()
    .then(() => run(sh))
    .then((res) => {
      const out = runOut(res).trim();
      const ok = out.includes("ok:");
      return { ok, err: ok ? "" : out.slice(0, 120) || "osascript error" };
    })
    .catch((e) => ({ ok: false, err: String((e && e.message) || e) }));
}

function parseNaturalEntry(raw) {
  let s = String(raw || "").trim();
  const now = new Date();
  const yNow = now.getFullYear();

  // 1. 슬래시 문법 우선: "개인 / 1219 / 0945 /큰이모댁 방문/"
  if (s.includes("/")) {
    const slashParts = s.split("/").map((x) => x.trim()).filter(Boolean);
    if (slashParts.length >= 2) {
      let scope = "personal";
      let kind = "calendar";
      let date = "";
      let time = "";
      const titleParts = [];
      for (const p of slashParts) {
        if (/^(개인|personal|내|혼자)$/i.test(p)) { scope = "personal"; continue; }
        if (/^(가족|family|우리|해인)$/i.test(p)) { scope = "family"; continue; }
        if (/^(투두|미리알림|todo|할일|rem)$/i.test(p)) { kind = "reminder"; continue; }
        if (/^\d{4}$/.test(p)) {
          const a = parseInt(p.slice(0, 2), 10);
          const b = parseInt(p.slice(2, 4), 10);
          if (!date && a >= 1 && a <= 12 && b >= 1 && b <= 31) {
            const yr = a < now.getMonth() + 1 - 2 ? yNow + 1 : yNow;
            date = `${yr}-${pad(a)}-${pad(b)}`;
            continue;
          }
          if (!time && a <= 23 && b <= 59) {
            time = `${pad(a)}:${pad(b)}`;
            continue;
          }
        }
        const mSep = /^(\d{1,2})[./-](\d{1,2})$/.exec(p);
        if (!date && mSep) {
          date = `${yNow}-${pad(mSep[1])}-${pad(mSep[2])}`;
          continue;
        }
        const tSep = /^(\d{1,2}):(\d{2})$/.exec(p);
        if (!time && tSep) {
          time = `${pad(tSep[1])}:${tSep[2]}`;
          continue;
        }
        titleParts.push(p);
      }
      if (titleParts.length) {
        return {
          kind,
          scope,
          date,
          time,
          title: titleParts.join(" "),
          target: targetOf(kind, scope),
        };
      }
    }
  }

  // 2. 자연어 파싱
  let kind = "calendar";
  if (/(투두|할\s*일|미리\s*알림|todo|리마인더|사기|챙기기)/i.test(s)) {
    kind = "reminder";
    s = s.replace(/(투두|미리\s*알림|todo|리마인더)/gi, " ");
  }

  let scope = "personal";
  if (/(가족\s*일정|가족|우리|해인|family)/i.test(s)) {
    scope = "family";
    s = s.replace(/(가족\s*일정|가족|우리|family)/gi, " ");
  } else if (/(개인\s*일정|개인|혼자|내\s*일정|personal)/i.test(s)) {
    scope = "personal";
    s = s.replace(/(개인\s*일정|개인|personal)/gi, " ");
  }

  let date = "";
  const mFull = s.match(/(\d{4})[./-](\d{1,2})[./-](\d{1,2})/);
  const mMD = s.match(/(\d{1,2})[./](\d{1,2})/);
  const mKor = s.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
  if (mFull) {
    date = `${mFull[1]}-${pad(mFull[2])}-${pad(mFull[3])}`;
    s = s.replace(mFull[0], " ");
  } else if (mMD) {
    date = `${yNow}-${pad(mMD[1])}-${pad(mMD[2])}`;
    s = s.replace(mMD[0], " ");
  } else if (mKor) {
    date = `${yNow}-${pad(mKor[1])}-${pad(mKor[2])}`;
    s = s.replace(mKor[0], " ");
  } else if (/오늘/.test(s)) {
    date = `${yNow}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    s = s.replace(/오늘/, " ");
  } else if (/내일/.test(s)) {
    const d = new Date(now.getTime() + 86400000);
    date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    s = s.replace(/내일/, " ");
  } else if (/모레/.test(s)) {
    const d = new Date(now.getTime() + 172800000);
    date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    s = s.replace(/모레/, " ");
  }

  let time = "";
  const mCol = s.match(/(오전|오후|am|pm)?\s*(\d{1,2}):(\d{2})/i);
  const mSi = s.match(/(오전|오후|저녁|밤|아침)?\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분|(\s*반))?/);
  if (mCol) {
    let hh = parseInt(mCol[2], 10);
    const mm = parseInt(mCol[3], 10);
    const ap = (mCol[1] || "").toLowerCase();
    if ((ap === "오후" || ap === "pm") && hh < 12) hh += 12;
    if ((ap === "오전" || ap === "am") && hh === 12) hh = 0;
    time = `${pad(hh)}:${pad(mm)}`;
    s = s.replace(mCol[0], " ");
  } else if (mSi) {
    let hh = parseInt(mSi[2], 10);
    const mm = mSi[4] ? 30 : mSi[3] ? parseInt(mSi[3], 10) : 0;
    const ap = mSi[1] || "";
    if ((ap === "오후" || ap === "저녁" || ap === "밤") && hh < 12) hh += 12;
    if (ap === "오전" && hh === 12) hh = 0;
    time = `${pad(hh)}:${pad(mm)}`;
    s = s.replace(mSi[0], " ");
  }

  // 4자리 숫자(예: 1219, 1100)도 자연어에서 날짜·시간으로 분리
  s = s.replace(/(^|\s)(\d{4})(?=\s|$)/g, (full, pre, num) => {
    const a = parseInt(num.slice(0, 2), 10);
    const b = parseInt(num.slice(2, 4), 10);
    if (!date && a >= 1 && a <= 12 && b >= 1 && b <= 31) {
      const yr = a < now.getMonth() + 1 - 2 ? yNow + 1 : yNow;
      date = `${yr}-${pad(a)}-${pad(b)}`;
      return pre;
    }
    if (!time && a <= 23 && b <= 59) {
      time = `${pad(a)}:${pad(b)}`;
      return pre;
    }
    return full;
  });

  if (!date && kind === "calendar") {
    date = `${yNow}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  }

  const title = s.replace(/\s+/g, " ").trim() || String(raw || "").trim();
  return { kind, scope, date, time, title, target: targetOf(kind, scope) };
}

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
        err: ok ? "" : out.slice(0, 140) || "osascript error",
      };
    })
    .catch((e) => ({ ok: false, target: "", err: String((e && e.message) || e) }));
}

const isAgendaQuery = (raw) => {
  const t = String(raw || "").trim();
  if (!t || /^[?？]/.test(t)) return false;
  if (/(추가|등록|넣어|잡아|만들어|add\b|create\b|book\b)/i.test(t)) return false;
  return /(다음\s*주|다다음\s*주|이번\s*주|담주|다음|담\s*일정|다가오는|이후|남은|앞으로|지금부터|upcoming|next|오늘|내일|모레|글피|월요일|화요일|수요일|목요일|금요일|토요일|일요일|(\d{1,2})\s*월\s*(\d{1,2})\s*일|(\d{1,2})[./](\d{1,2})).*(일정|약속|스케줄|뭐|있어|있나|알려|보여|확인|조회|[?？])|(일정|약속|스케줄)\s*([?？]|뭐|알려|보여|확인|조회|있어|있나|전체)?$|할\s*일|할일|투두|^(today|tomorrow|agenda|schedule|events?|todo|reminders?)\b/i.test(t);
};

const isEventMutateQuery = (raw) => {
  const t = String(raw || "").trim();
  if (!t || /^[?？]/.test(t)) return false;
  return /(삭제|지워|취소|없애|제거|\bdel\b|\bdelete\b|\bremove\b|\bcancel\b)/i.test(t) ||
         /(시간\s*변경|옮겨|미뤄|당겨|변경해|수정해|뒤로|앞으로|(\d{1,2}:\d{2}|\d{1,2}시)(?:으로|로)\s*(변경|수정|옮겨|바꿔))/.test(t);
};

const runEventMutate = async (raw) => {
  const qEsc = escSingle(raw);
  const py = `
import re, subprocess, sys
from datetime import datetime, timedelta

q = sys.argv[1].strip()
is_del = bool(re.search(r"(삭제|지워|취소|없애|제거|\bdel\b|\bdelete\b|\bremove\b|\bcancel\b)", q, re.I))

# Extract shift delta (e.g., "1시간 뒤로", "30분 앞으로")
delta_min = 0
m_delta = re.search(r"(\d+)\s*(시간|분)\s*(뒤로|미뤄|늦춰|앞으로|당겨)", q)
if m_delta:
    n = int(m_delta.group(1))
    delta_min = n * (60 if m_delta.group(2) == "시간" else 1)
    if m_delta.group(3) in ("앞으로", "당겨"):
        delta_min = -delta_min

# Extract target time HH:MM if given (e.g., "18:00으로", "오후 6시로", "19시로")
new_hhmm = ""
m_hm = re.search(r"(오전|오후|저녁|밤)?\s*(\d{1,2})\s*(?::(\d{2})|시(?:\s*(\d{1,2})분|\s*(반))?)", q)
if not m_delta and m_hm:
    ap = m_hm.group(1) or ""
    hh = int(m_hm.group(2))
    mm = int(m_hm.group(3) or m_hm.group(4) or (30 if m_hm.group(5) else 0))
    if ap in ("오후", "저녁", "밤") and hh < 12: hh += 12
    if ap == "오전" and hh == 12: hh = 0
    if 0 <= hh <= 23 and 0 <= mm <= 59:
        new_hhmm = f"{hh:02d}:{mm:02d}"

# Strip action words to isolate the event keyword
kw = re.sub(r"(일정|약속|삭제|지워줘|지워|취소해줘|취소|없애줘|없애|제거해줘|제거|시간\s*변경|변경해줘|변경|수정해줘|수정|옮겨줘|옮겨|미뤄줘|미뤄|당겨줘|당겨|바꿔줘|바꿔|뒤로|앞으로|오늘|내일|del|delete|remove|cancel)", " ", q, flags=re.I)
kw = re.sub(r"\d+\s*(시간|분)", " ", kw)
kw = re.sub(r"(오전|오후|저녁|밤)?\s*\d{1,2}\s*(?::\d{2}|시(?:\s*\d{1,2}분|\s*반)?)(?:으로|로)?", " ", kw)
kw = re.sub(r"\s+", " ", kw).strip()
if not kw:
    print("ERR:Specify event name (e.g. 아웃오브타임 삭제)")
    raise SystemExit(0)

mode_str = "delete" if is_del else ("delta" if delta_min != 0 else ("time" if new_hhmm else "none"))
if mode_str == "none":
    print("ERR:Specify delete or new time (e.g. 치과 1시간 뒤로 / 치과 15:00으로)")
    raise SystemExit(0)

jxa = """
ObjC.import("stdlib");
var args = $.NSProcessInfo.processInfo.arguments;
var kw = ObjC.unwrap(args.objectAtIndex(4)).toLowerCase();
var mode = ObjC.unwrap(args.objectAtIndex(5));
var param = ObjC.unwrap(args.objectAtIndex(6));
var app = Application("Calendar");
var now = new Date();
var from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0);
var to = new Date(now.getFullYear(), now.getMonth() + 6, 1, 0, 0, 0);
var cals = app.calendars();
var best = null;
var bestT = 1e18;
for (var i = 0; i < cals.length; i++) {
  var c = cals[i];
  var nm = ""; try { nm = String(c.name()); } catch(e) { continue; }
  if (nm.indexOf("근무") >= 0 || nm.indexOf("R770") >= 0) continue;
  if (nm.indexOf("가족") < 0 && nm.indexOf("개인") < 0) continue;
  var evs = [];
  try { evs = c.events.whose({ startDate: { _greaterThanEquals: from } })(); } catch(e) { continue; }
  for (var j = 0; j < evs.length; j++) {
    var ev = evs[j];
    var tt = ""; try { tt = String(ev.summary()); } catch(e) { continue; }
    if (tt.toLowerCase().indexOf(kw) < 0) continue;
    var sd = null; try { sd = ev.startDate(); } catch(e) { continue; }
    if (!sd || sd.getTime() > to.getTime()) continue;
    var dist = Math.abs(sd.getTime() - now.getTime());
    if (dist < bestT) { bestT = dist; best = { ev: ev, tt: tt, sd: sd, cal: nm }; }
  }
}
if (!best) {
  "NOT_FOUND:" + kw;
} else if (mode === "delete") {
  var info = best.tt + " (" + best.sd.getMonth()+1 + "/" + best.sd.getDate() + " " + String(best.sd.getHours()).padStart(2,"0") + ":" + String(best.sd.getMinutes()).padStart(2,"0") + ")";
  best.ev.delete();
  "DELETED:" + info;
} else {
  var sd = best.sd;
  var ed = null; try { ed = best.ev.endDate(); } catch(e) { ed = null; }
  var dur = ed ? (ed.getTime() - sd.getTime()) : 3600000;
  var ns = new Date(sd.getTime());
  if (mode === "delta") {
    ns = new Date(sd.getTime() + parseInt(param, 10) * 60000);
  } else if (mode === "time") {
    var p = param.split(":");
    ns.setHours(parseInt(p[0], 10), parseInt(p[1], 10), 0, 0);
  }
  var ne = new Date(ns.getTime() + dur);
  best.ev.startDate = ns;
  best.ev.endDate = ne;
  "UPDATED:" + best.tt + " -> " + (ns.getMonth()+1) + "/" + ns.getDate() + " " + String(ns.getHours()).padStart(2,"0") + ":" + String(ns.getMinutes()).padStart(2,"0");
}
"""
param_str = str(delta_min) if mode_str == "delta" else new_hhmm
r = subprocess.run(["osascript", "-l", "JavaScript", "-e", jxa, kw, mode_str, param_str], capture_output=True, text=True)
out = (r.stdout or "").strip() or (r.stderr or "").strip()
print(out)
`;
  const cmd = `rm -f /tmp/r770-tile-cal.json && /usr/bin/python3 -c '${escSingle(py)}' '${qEsc}' 2>&1`;
  try {
    const out = runOut(await run(cmd)).trim();
    if (out.startsWith("DELETED:")) return { ok: true, text: `Deleted · ${out.slice(8)}` };
    if (out.startsWith("UPDATED:")) return { ok: true, text: `Updated · ${out.slice(8)}` };
    if (out.startsWith("NOT_FOUND:")) return { ok: false, err: `No matching event: ${out.slice(10)}` };
    return { ok: false, err: out.replace(/^ERR:/, "").trim() || "calendar update error" };
  } catch (e) {
    return { ok: false, err: String(e && e.message || e) };
  }
};

/* ── Hub : 데이터 파싱 ───────────────────────────────────────────────── */

function normalizeEvents(raw) {
  const out = [];
  if (!Array.isArray(raw)) return out;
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

function normalizeTodos(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((t) => ({
      id: String(t && t.id != null ? t.id : ""),
      name: String((t && t.name) || ""),
      list: String((t && t.list) || ""),
      dueTs: Number(t && t.dueTs) || 0,
      dueStr: String((t && t.dueStr) || ""),
    }))
    .filter((t) => t.name);
}

function parseHubOutput(raw) {
  const s = String(raw || "");
  const MARK = "\n---FILES---\n";
  const idx = s.indexOf(MARK);
  const calPart = idx >= 0 ? s.slice(0, idx) : s;
  const filesPart = idx >= 0 ? s.slice(idx + MARK.length) : "";
  let evRaw = [];
  let tdRaw = [];
  try {
    const j = JSON.parse(String(calPart).trim() || "{}");
    evRaw = Array.isArray(j.events) ? j.events : [];
    tdRaw = Array.isArray(j.todos) ? j.todos : [];
  } catch (e) {}
  let files = [];
  let shots = [];
  try {
    const f = JSON.parse(String(filesPart).trim() || "{}");
    files = Array.isArray(f.files) ? f.files : [];
    shots = Array.isArray(f.shots) ? f.shots : [];
  } catch (e) {}
  return {
    events: normalizeEvents(evRaw),
    todos: normalizeTodos(tdRaw),
    files: files.filter((it) => it && it.path),
    shots: shots.filter((it) => it && it.path),
  };
}

/* ── Hub : 달력 인덱스 · 자연어 조회 ─────────────────────────────────── */

const WD_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MN_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DOW_INITIAL = ["S", "M", "T", "W", "T", "F", "S"];
const WK_HEAD = ["M", "T", "W", "T", "F", "S", "S"];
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

function buildEventKinds(events) {
  const map = {};
  events.forEach((ev) => {
    let cur = new Date(ev.s.getFullYear(), ev.s.getMonth(), ev.s.getDate());
    const ee = new Date(ev.end.getTime() - 1);
    const last = new Date(ee.getFullYear(), ee.getMonth(), ee.getDate());
    for (let i = 0; i < 31 && cur.getTime() <= last.getTime(); i++) {
      const k = ymd(cur);
      if (!map[k]) map[k] = { family: false, personal: false };
      map[k][ev.k === "personal" ? "personal" : "family"] = true;
      cur = addDays(cur, 1);
    }
  });
  return map;
}

function calDayResult(dateKey) {
  const d = new Date(Number(dateKey.slice(0, 4)), Number(dateKey.slice(5, 7)) - 1, Number(dateKey.slice(8, 10)));
  return {
    listMode: "day",
    tab: "events",
    focus: dateKey,
    rangeStart: "",
    rangeEnd: "",
    monthKey: dateKey.slice(0, 7),
    label: `${WD_EN[d.getDay()]} ${md(d)}`,
  };
}

function isHubCalendarQuery(raw) {
  const t = String(raw || "").trim();
  if (!t || /^[?？]/.test(t)) return false;
  if (/(추가|등록|넣어|잡아|만들어|add\b|create\b|book\b)/i.test(t)) return false;
  if (/(삭제|지워|취소|없애|제거|시간\s*변경|변경해|수정해|옮겨|미뤄|당겨|바꿔)/.test(t)) return false;
  if (isAgendaQuery(t)) return true;
  if (/^(캘린더|달력|calendar|스케줄|schedule|일정|agenda)\s*(목록|리스트|보여\s*줘|보여줘|열어\s*줘|열어|확인|조회)?[?？]?$/i.test(t)) return true;
  if (/^(투두|todo|to-do|할\s*일|할일|미리\s*알림|reminders?)\s*(목록|리스트|보여\s*줘|보여줘|열어\s*줘|열어|확인)?[?？]?$/i.test(t)) return true;
  if (/^(오늘|내일|모레|글피|today|tomorrow|이번\s*주|이번주|다음\s*주|다음주|담주|다다음\s*주|다다음주|this\s*week|next\s*week)\s*(일정|약속|스케줄|schedule|agenda|events?)?[?？]?$/i.test(t)) return true;
  if (/^(?:(이번\s*주|이번주|다음\s*주|다음주|담주|다다음\s*주|다다음주|this\s*week|next\s*week)\s*)?(월|화|수|목|금|토|일)\s*요일\s*(일정|약속|스케줄)?[?？]?$/.test(t)) return true;
  if (/^(?:(?:this|next|coming)\s+)?(sun|mon|tue|wed|thu|fri|sat)[a-z]*\s*(?:schedule|agenda|events?)?[?？]?$/i.test(t)) return true;
  if (/^(?:\d{4}\s*[-./]\s*)?\d{1,2}\s*(?:월\s*\d{1,2}\s*일|[-./]\s*\d{1,2})\s*(일정|약속|스케줄|schedule|agenda)?[?？]?$/.test(t)) return true;
  return false;
}

function resolveCalendarQuery(raw, now) {
  const t = String(raw || "").trim();
  const low = t.toLowerCase();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const mk = (d) => ymd(d).slice(0, 7);

  const isTodo = /(투두|할\s*일|할일|미리\s*알림|todo|to-do|reminders?)/i.test(t);
  if (isTodo) {
    return { listMode: "todo", tab: "todo", focus: "", rangeStart: "", rangeEnd: "", monthKey: mk(base), label: "To Do" };
  }

  const dayResult = (d) => ({
    listMode: "day",
    tab: "events",
    focus: ymd(d),
    rangeStart: "",
    rangeEnd: "",
    monthKey: mk(d),
    label: `${WD_EN[d.getDay()]} ${md(d)}`,
  });
  const rangeResult = (a, b) => ({
    listMode: "range",
    tab: "events",
    focus: ymd(a),
    rangeStart: ymd(a),
    rangeEnd: ymd(b),
    monthKey: mk(a),
    label: `${md(a)} – ${md(b)}`,
  });

  // 1. YYYY-MM-DD
  let m = t.match(/(20\d{2})\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})/);
  if (m) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (!isNaN(d.getTime())) return dayResult(d);
  }
  // 2. 12월 29일 · 12/29 · 12.29
  m = t.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/) || t.match(/(?:^|[^\d])(\d{1,2})\s*[./]\s*(\d{1,2})(?!\d)/);
  if (m) {
    const mm = Number(m[1]);
    const dd = Number(m[2]);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      let d = new Date(base.getFullYear(), mm - 1, dd);
      if (d.getTime() < addDays(base, -30).getTime()) d = new Date(base.getFullYear() + 1, mm - 1, dd);
      return dayResult(d);
    }
  }
  // 3. 상대 날짜
  if (/글피/.test(t)) return dayResult(addDays(base, 3));
  if (/모레/.test(t)) return dayResult(addDays(base, 2));
  if (/내일|tomorrow/.test(low)) return dayResult(addDays(base, 1));
  if (/오늘|today/.test(low)) return dayResult(base);

  // 4. 주 범위 + 요일 / 주 범위 (월요일 시작)
  const scM = t.match(/(다다음\s*주|다다음주|다음\s*주|다음주|담주|이번\s*주|이번주|this\s*week|next\s*week)/i);
  const scope = scM ? scM[1].replace(/\s/g, "").toLowerCase() : "";
  const monday = addDays(base, -((base.getDay() + 6) % 7));
  let wd = -1;
  const wmKo = t.match(/(월|화|수|목|금|토|일)\s*요일/);
  if (wmKo) wd = DOW_KO[wmKo[1]];
  if (wd < 0) {
    const wmEn = t.match(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b/i);
    if (wmEn) wd = DOW_EN[wmEn[1].toLowerCase()];
  }
  if (wd >= 0) {
    const wdIdx = (wd + 6) % 7; // Mon=0 … Sun=6
    if (scope.indexOf("다다음") >= 0) return dayResult(addDays(monday, 14 + wdIdx));
    if (scope.indexOf("다음") >= 0 || scope === "담주" || scope === "nextweek") return dayResult(addDays(monday, 7 + wdIdx));
    if (scope.indexOf("이번") >= 0 || scope === "thisweek") return dayResult(addDays(monday, wdIdx));
    const diff = (wd - base.getDay() + 7) % 7;
    return dayResult(addDays(base, diff));
  }
  if (scope) {
    if (scope.indexOf("다다음") >= 0) return rangeResult(addDays(monday, 14), addDays(monday, 20));
    if (scope.indexOf("다음") >= 0 || scope === "담주" || scope === "nextweek") return rangeResult(addDays(monday, 7), addDays(monday, 13));
    if (scope.indexOf("이번") >= 0 || scope === "thisweek") return rangeResult(monday, addDays(monday, 6));
  }
  return { listMode: "upcoming", tab: "events", focus: "", rangeStart: "", rangeEnd: "", monthKey: mk(base), label: "Upcoming" };
}

function calListOf(cal, events, nowMs) {
  if (!cal) return [];
  if (cal.listMode === "day" && cal.focus) return events.filter((ev) => ev.key <= cal.focus && cal.focus <= ev.lastKey);
  if (cal.listMode === "range" && cal.rangeStart && cal.rangeEnd) {
    const rs = new Date(cal.rangeStart + "T00:00:00").getTime();
    const re = addDays(new Date(cal.rangeEnd + "T00:00:00"), 1).getTime();
    return events.filter((ev) => ev.end.getTime() > rs && ev.s.getTime() < re);
  }
  return events.filter((ev) => ev.end.getTime() > nowMs);
}

function shiftMonthKey(mk, delta) {
  const parts = String(mk || "").split("-");
  const y = Number(parts[0]) || new Date().getFullYear();
  const m = Number(parts[1]) || new Date().getMonth() + 1;
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

/* ── Hub : 라우터 ───────────────────────────────────────────────────── */

function isFilesViewQuery(raw) {
  const t = String(raw || "").trim().toLowerCase();
  if (/복사|찾아|복붙|클립보드/.test(t)) return false;
  return /^(?:최근\s*)?(?:파일|다운로드|스크린\s*샷|스크린샷|스샷|파일\s*목록|파일\s*리스트|files?|downloads?|screenshots?|recent\s*files?|recent\s*screenshots?|recent\s*downloads?)(?:\s*(?:목록|리스트|보여\s*줘|보여줘|열어\s*줘|열어|확인))?[?？]?$/.test(t);
}

function routeCommand(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;
  if (s === "clear") return { type: "clear" };
  if (/^[?？]/.test(s)) return { type: "ask" };
  const clip = parseClipboardAction(s);
  if (clip) return { type: "clipboard", act: clip };
  if (isFilesViewQuery(s)) return { type: "files" };
  const fileAct = parseFileSearchAction(s);
  if (fileAct) return { type: "file", act: fileAct };
  if (isEventMutateQuery(s)) return { type: "calendar_edit" };
  if (isHubCalendarQuery(s)) return { type: "calendar" };
  const sys = parseSystemAction(s);
  if (sys) return { type: "system", act: sys };
  if (isShellInput(s)) return { type: "shell" };
  return { type: "add" };
}

function previewOf(raw, now) {
  const s = String(raw || "").trim();
  if (!s || s === "clear") return null;
  const route = routeCommand(s);
  if (!route) return null;
  if (route.type === "ask") {
    const isGpt = /^[?？]{2}/.test(s);
    const q = s.replace(/^[?？]+\s*/, "");
    return { color: isGpt ? ORANGE : GREEN, text: `AI · ${isGpt ? "gpt-4o-mini" : "claude -p"} · ${q}` };
  }
  if (route.type === "clipboard") {
    const a = route.act;
    return { color: CYAN, text: `Copy · ${a.kind === "shots" ? "screenshots" : "files"} x${a.count}` };
  }
  if (route.type === "files") return { color: CYAN, text: "Files · recent downloads & screenshots" };
  if (route.type === "file") {
    const a = route.act;
    if (a.mode === "find") return { color: CYAN, text: `Find · "${a.query}" · Spotlight` };
    if (a.mode === "copy") return { color: CYAN, text: `${a.count > 1 ? `Copy x${a.count}` : "Copy file"} · "${a.query}"` };
    return { color: CYAN, text: `Reveal · "${a.query}" · Finder` };
  }
  if (route.type === "calendar_edit") return { color: ACCENT, text: `Calendar edit · ${s}` };
  if (route.type === "calendar") {
    const cal = resolveCalendarQuery(s, now);
    return { color: ACCENT, text: `Calendar · ${cal.label}` };
  }
  if (route.type === "system") {
    const a = route.act;
    return { color: ORANGE, text: `System · ${a.target} → ${a.label}` };
  }
  if (route.type === "shell") return { color: ORANGE, text: `zsh · ${s.replace(/^[$!]\s*/, "")}` };
  const p = parseNaturalEntry(s);
  const when = p.date ? `${mdOf(p.date)}${p.time ? ` ${p.time}` : p.kind === "calendar" ? " All Day" : ""}` : p.time || "No date";
  return { color: ACCENT, text: `Event · ${p.target} · ${when} · ${p.title}` };
}

function resultMeta(r, data, doneIds, nowMs) {
  if (r.kind === "calendar") {
    const cal = r.cal || {};
    if (cal.tab === "todo") return `${cal.label || "To Do"} · ${data.todos.filter((t) => !doneIds[t.id]).length} reminders`;
    return `${cal.label || "Calendar"} · ${calListOf(cal, data.events, nowMs).length} events`;
  }
  if (r.kind === "files") return `${data.files.length} files · ${data.shots.length} screenshots`;
  if (r.kind === "find") return `${r.items.length}${r.total > r.items.length ? ` / ${r.total}` : ""} · ${r.ms}ms`;
  return r.meta || "";
}

/* ── Hub : 결과 뷰들 ─────────────────────────────────────────────────── */

function kindOf(name) {
  const m = /\.([a-z0-9]+)$/i.exec(String(name || ""));
  const ext = m ? m[1].toLowerCase() : "";
  if (["png", "jpg", "jpeg", "heic", "gif", "webp", "svg", "tif", "tiff", "bmp", "raw", "avif"].indexOf(ext) >= 0) return "img";
  if (ext === "pdf") return "pdf";
  if (["xls", "xlsx", "csv", "numbers", "ppt", "pptx", "key"].indexOf(ext) >= 0) return "sheet";
  if (["zip", "gz", "tgz", "tar", "7z", "rar", "dmg", "iso", "pkg"].indexOf(ext) >= 0) return "zip";
  if (["mp4", "mov", "m4v", "avi", "mkv", "webm"].indexOf(ext) >= 0) return "video";
  if (["js", "mjs", "ts", "tsx", "jsx", "py", "json", "html", "css", "sh", "zsh", "yml", "yaml", "xml", "swift"].indexOf(ext) >= 0) return "code";
  return "doc";
}

const FileIcon = ({ name }) => {
  const kind = kindOf(name);
  return (
    <span style={{ flex: "0 0 16px", width: 16, height: 16, display: "inline-flex" }}>
      <svg width="16" height="16" viewBox="0 0 18 18">
        <rect x="1" y="1" width="16" height="16" rx="5" fill="rgba(255,255,255,0.14)" />
        {kind === "img" ? (
          <g>
            <circle cx="11.7" cy="6.3" r="1.3" fill="#FFFFFF" opacity="0.95" />
            <path d="M4.4 12.6 L7.2 9.3 L9.2 11.3 L11 9.5 L13.6 12.6" fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ) : null}
        {kind === "video" ? <path d="M7 5.4 L11.6 8 L7 10.6 Z" fill="#FFFFFF" /> : null}
        {kind === "zip" ? (
          <g fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round">
            <path d="M8 4.2v1.4M8 6.8v1.4M8 9.4v1.4M8 12v1.4" />
            <path d="M10.4 4.6v1.2M10.4 7.2v1.2M10.4 9.8v1.2" />
          </g>
        ) : null}
        {kind === "sheet" ? (
          <g fill="none" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round">
            <path d="M4.6 6h8.8M4.6 9h8.8M4.6 12h8.8M9 4.6v8.8" />
          </g>
        ) : null}
        {kind === "code" ? (
          <g fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6.6 6 L4.4 9 L6.6 12" />
            <path d="M11.4 6 L13.6 9 L11.4 12" />
          </g>
        ) : null}
        {kind === "pdf" ? (
          <g fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round">
            <path d="M5.2 6.4h7.6M5.2 9h7.6M5.2 11.6h4.8" />
          </g>
        ) : null}
        {kind === "doc" ? (
          <g fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5.4 4.8h4.4l2.8 2.8v5.6H5.4z" />
          </g>
        ) : null}
      </svg>
    </span>
  );
};

const FOLDER_SVG = (
  <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
    <path d="M1.8 4.7c0-.75.6-1.35 1.35-1.35h3.05l1.45 1.55h5.4c.75 0 1.35.6 1.35 1.35v5.4c0 .75-.6 1.35-1.35 1.35H3.15c-.75 0-1.35-.6-1.35-1.35z" />
  </svg>
);

const FILE_SVG = (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5" />
  </svg>
);

const TextLines = ({ lines }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
    {(lines || []).map((ln, i) => {
      const tone = ln.tone || "body";
      const color = tone === "ok" ? GREEN : tone === "err" ? RED : tone === "dim" ? META : tone === "strong" ? STRONG : TITLE;
      const mono = tone === "mono" || tone === "ok" || tone === "err";
      const size = tone === "dim" ? 10.5 : tone === "strong" ? 11.5 : mono ? 11.5 : 12.5;
      return (
        <div
          key={i}
          style={{
            fontFamily: mono ? MONO : SANS,
            fontSize: size,
            lineHeight: tone === "dim" ? "15px" : "18px",
            fontWeight: tone === "ok" || tone === "err" || tone === "strong" ? 600 : 400,
            color,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            letterSpacing: "-0.01em",
          }}
        >
          {ln.t}
        </div>
      );
    })}
  </div>
);

const FilesView = ({ files, shots, copiedPath, onCopy, onReveal, onOpen }) => {
  const iconBtn = {
    position: "absolute",
    right: -1,
    top: "50%",
    transform: "translateY(-50%)",
    width: 22,
    height: 17,
    padding: 0,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    border: "none",
    borderRadius: 999,
    background: "transparent",
    color: "rgba(235,235,245,0.62)",
    cursor: "pointer",
    outline: "none",
  };

  const renderCol = (label, items, emptyText) => (
    <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div style={{ height: 14, lineHeight: "14px", marginBottom: 4, padding: "0 5px", fontSize: 9.5, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: DIM, whiteSpace: "nowrap" }}>
        {label}
      </div>
      {items.length === 0 ? (
        <div style={{ fontSize: 11, lineHeight: "18px", color: DIM, padding: "2px 5px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{emptyText}</div>
      ) : (
        items.map((it) => (
          <div
            key={it.path}
            className={`r770hb-flrow${copiedPath === it.path ? " is-copied" : ""}`}
            onDoubleClick={() => onOpen(it.path)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              height: 20.5,
              minHeight: 20.5,
              padding: "0 5px 0 4px",
              borderRadius: 7,
              boxSizing: "border-box",
              minWidth: 0,
              overflow: "hidden",
            }}
          >
            <span
              className="r770hb-flhit"
              onClick={() => onCopy(it.path)}
              title={`${it.path}\nClick name to copy · Double-click to open`}
              style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 6, height: "100%" }}
            >
              <FileIcon name={it.name} />
              <span className="r770hb-flname" style={{ flex: 1, minWidth: 0, fontSize: 11, lineHeight: "15px", color: TITLE, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", letterSpacing: "-0.01em" }}>
                {it.name}
              </span>
            </span>
            <span style={{ position: "relative", flex: "0 0 30px", width: 30, height: 17, display: "inline-flex", alignItems: "center", justifyContent: "flex-end" }}>
              <span className="r770hb-flago" style={{ position: "absolute", right: 1, top: "50%", transform: "translateY(-50%)", fontSize: 9.5, lineHeight: "15px", color: META, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{it.ago}</span>
              <span className="r770hb-flcopied" style={{ position: "absolute", right: 0, top: "50%", transform: "translateY(-50%)", fontSize: 9, lineHeight: "15px", fontWeight: 700, color: GREEN, whiteSpace: "nowrap" }}>Copied</span>
              <button onClick={(e) => onReveal(e, it.path)} onDoubleClick={(e) => e.stopPropagation()} className="r770hb-fliconbtn" title="Reveal in Finder" style={iconBtn}>
                {FOLDER_SVG}
              </button>
            </span>
          </div>
        ))
      )}
    </div>
  );

  return (
    <div style={{ display: "flex", alignItems: "stretch", gap: 8, overflow: "hidden" }}>
      {renderCol("Files", files.slice(0, 7), "No recent files")}
      <div style={{ flex: "0 0 1px", background: "rgba(255,255,255,0.10)", margin: "1px 0" }} />
      {renderCol("Screenshots", shots.slice(0, 7), "No screenshots")}
    </div>
  );
};

const FindView = ({ result, flash, onRowClick, onRowDoubleClick, onReveal }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 1, minWidth: 0 }}>
    {(result.items || []).map((it, i) => {
      const f = flash[it.path] || "";
      const cls = `r770hb-res${f === "copied" || f === "revealed" ? " is-copied" : ""}${f === "err" ? " is-err" : ""}`;
      const flashLabel = f === "err" ? "Failed" : f === "revealed" ? "Finder" : "Copied";
      return (
        <div
          key={`${it.path}-${i}`}
          className={cls}
          title={`${it.path}\nClick to copy · Double-click to open · Folder: reveal in Finder`}
          onClick={(e) => onRowClick(e, it)}
          onDoubleClick={(e) => onRowDoubleClick(e, it)}
          style={{ display: "flex", alignItems: "center", gap: 6, height: 22, minHeight: 22, padding: "0 4px", borderRadius: 7, boxSizing: "border-box", minWidth: 0, overflow: "hidden" }}
        >
          <span className="r770hb-reshit" style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 6, height: "100%" }}>
            <span className="r770hb-resicon" style={{ flex: "0 0 12px", display: "inline-flex", color: CYAN }}>{FILE_SVG}</span>
            <span className="r770hb-resname" style={{ flex: 1, minWidth: 0, fontSize: 12, lineHeight: "16px", fontWeight: 500, letterSpacing: "-0.01em", color: TITLE, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{it.name}</span>
          </span>
          <span style={{ position: "relative", flex: "0 0 150px", width: 150, height: 18, display: "inline-flex", alignItems: "center", justifyContent: "flex-end" }}>
            <span className="r770hb-resinfo" style={{ position: "absolute", right: 1, top: "50%", transform: "translateY(-50%)", maxWidth: 150, fontSize: 9.5, lineHeight: "15px", color: META, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {it.dir}{it.ago ? ` · ${it.ago}` : ""}
            </span>
            <span className="r770hb-rescopied" style={{ position: "absolute", right: 0, top: "50%", transform: "translateY(-50%)", fontSize: 9.5, lineHeight: "15px", fontWeight: 700, color: f === "err" ? RED : GREEN, whiteSpace: "nowrap" }}>{flashLabel}</span>
            <button
              className="r770hb-resbtn"
              onClick={(e) => onReveal(e, it)}
              onDoubleClick={(e) => e.stopPropagation()}
              title="Reveal in Finder"
              style={{ width: 22, height: 17, padding: 0, border: "none", borderRadius: 999, display: "inline-flex", alignItems: "center", justifyContent: "center", background: "transparent", color: "rgba(235,235,245,0.62)", cursor: "pointer", outline: "none" }}
            >
              {FOLDER_SVG}
            </button>
          </span>
        </div>
      );
    })}
  </div>
);

const CalendarView = ({ result, events, todos, nowMs, doneIds, onPickDay, onNavMonth, onPickMonthTitle, onToggleTodo, onOpenDay, onSetTab }) => {
  const cal = result.cal || {};
  const tab = cal.tab === "todo" ? "todo" : "events";
  const mk = String(cal.monthKey || ymd(new Date(nowMs))).slice(0, 7);
  const year = Number(mk.slice(0, 4));
  const month = Number(mk.slice(5, 7)) - 1;
  const todayKey = ymd(new Date(nowMs));
  const startDow = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length < 42) cells.push(null);
  const kinds = React.useMemo(() => buildEventKinds(events), [events]);

  const focus = cal.focus || "";
  const allEvents = calListOf(cal, events, nowMs);
  const todoOpen = todos.filter((t) => !doneIds[t.id]);
  const list = tab === "todo" ? todoOpen : allEvents;
  const shown = list.slice(0, 8);
  const more = list.length - shown.length;

  let caption = "Upcoming";
  if (tab === "todo") caption = `${todoOpen.length} Reminders`;
  else if (cal.listMode === "day" && focus) {
    const dd = new Date(Number(focus.slice(0, 4)), Number(focus.slice(5, 7)) - 1, Number(focus.slice(8, 10)));
    caption = `${WD_EN[dd.getDay()]}, ${MN_EN[dd.getMonth()]} ${dd.getDate()}`;
  } else if (cal.listMode === "range" && cal.rangeStart && cal.rangeEnd) {
    caption = `${mdOf(cal.rangeStart)} – ${mdOf(cal.rangeEnd)}`;
  }

  const rowStyle = { display: "flex", alignItems: "center", gap: 7, height: 19, minHeight: 19, padding: "0 4px", borderRadius: 10, minWidth: 0, cursor: "pointer", boxSizing: "border-box" };
  const ellipsis = { flex: 1, minWidth: 0, fontSize: 10.5, lineHeight: "14px", letterSpacing: "-0.01em", color: TITLE, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };
  const emptyStyle = { fontSize: 11, lineHeight: "18px", color: DIM, padding: "5px 6px" };

  return (
    <div style={{ display: "flex", alignItems: "stretch", minWidth: 0 }}>
      {/* 왼쪽: 월간 달력 */}
      <div style={{ flex: "0 0 178px", width: 178, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", height: 22, paddingLeft: 2 }}>
          <div className="r770hb-mtitle" onClick={onPickMonthTitle} title="Today & Refresh" style={{ display: "flex", alignItems: "baseline", gap: 5, cursor: "pointer" }}>
            <span style={{ fontSize: 14, lineHeight: "18px", fontWeight: 700, letterSpacing: "-0.02em", color: STRONG }}>{MN_EN[month]}</span>
            <span style={{ fontSize: 10.5, lineHeight: "14px", fontWeight: 500, color: META, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.01em" }}>{year}</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 1 }}>
            <button className="r770hb-nav" onClick={() => onNavMonth(-1)} title="Previous Month">
              <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M7.4 2.4 3.8 6l3.6 3.6" />
              </svg>
            </button>
            <button className="r770hb-nav" onClick={() => onNavMonth(1)} title="Next Month">
              <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4.6 2.4 8.2 6 4.6 9.6" />
              </svg>
            </button>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", marginTop: 4, height: 15 }}>
          {WK_HEAD.map((w, idx) => (
            <div key={`${w}-${idx}`} style={{ textAlign: "center", fontSize: 9.5, lineHeight: "15px", fontWeight: 600, color: META }}>{w}</div>
          ))}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gridTemplateRows: "repeat(6, 1fr)", marginTop: 2 }}>
          {cells.map((day, idx) => {
            if (!day) return <div key={`e${idx}`} />;
            const key = `${year}-${pad(month + 1)}-${pad(day)}`;
            const isToday = key === todayKey;
            const isSel = key === focus;
            const kd = kinds[key];
            return (
              <div key={key} className="r770hb-day" onClick={() => onPickDay(key)} onDoubleClick={() => onOpenDay(key)} style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 23 }}>
                <span className={`r770hb-cell${isToday ? " is-today" : ""}${isSel ? " is-sel" : ""}`}>
                  <span style={{ fontSize: 11.5, lineHeight: "14px", fontWeight: isToday || isSel ? 700 : 500, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.01em" }}>{day}</span>
                  <span style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 2, height: 3 }}>
                    {kd && kd.family ? <span style={{ width: 3, height: 3, borderRadius: 999, background: isToday || isSel ? "rgba(255,255,255,0.95)" : "rgba(255,255,255,0.58)" }} /> : null}
                    {kd && kd.personal ? <span style={{ width: 3, height: 3, borderRadius: 999, background: isToday || isSel ? "rgba(255,255,255,0.95)" : ACCENT }} /> : null}
                  </span>
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ flex: "0 0 1px", width: 1, alignSelf: "stretch", margin: "2px 10px", background: "linear-gradient(180deg, rgba(255,255,255,0.02), rgba(255,255,255,0.10) 12%, rgba(255,255,255,0.10) 88%, rgba(255,255,255,0.02))" }} />

      {/* 오른쪽: 일정 / 투두 */}
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", alignItems: "center", height: 24 }}>
          <div style={{ flex: 1, display: "flex", padding: 2, borderRadius: 999, background: "rgba(255,255,255,0.06)", boxSizing: "border-box" }}>
            <div className={`r770hb-seg${tab === "events" ? " is-on" : ""}`} onClick={() => onSetTab("events")}>Events</div>
            <div className={`r770hb-seg${tab === "todo" ? " is-on" : ""}`} onClick={() => onSetTab("todo")}>
              To Do
              {todoOpen.length > 0 ? <span style={{ marginLeft: 4, fontSize: 9.5, opacity: 0.62, fontVariantNumeric: "tabular-nums" }}>{todoOpen.length}</span> : null}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", height: 16, marginTop: 6, padding: "0 2px" }}>
          <span style={{ fontSize: 10.5, lineHeight: "16px", fontWeight: 600, color: META, letterSpacing: "-0.01em" }}>{caption}</span>
          {tab === "events" && focus ? (
            <span className="r770hb-clear" onClick={() => onPickDay(focus)} style={{ fontSize: 10, lineHeight: "16px", fontWeight: 600, color: ACCENT, cursor: "pointer" }}>All</span>
          ) : null}
        </div>

        <div style={{ flex: 1, minHeight: 0, marginTop: 3, display: "flex", flexDirection: "column", gap: 1 }}>
          {shown.length === 0 ? (
            <div style={emptyStyle}>{tab === "todo" ? "No Reminders" : "No Events"}</div>
          ) : tab === "todo" ? (
            shown.map((td) => (
              <div key={td.id} className="r770hb-row" onClick={() => onToggleTodo(td.id)} title="Mark as Complete" style={rowStyle}>
                <span style={{ flex: "0 0 13px", width: 13, height: 13, borderRadius: 999, boxSizing: "border-box", border: `1.5px solid ${td.list === "To Do Personal" ? "rgba(10,132,255,0.9)" : "rgba(235,235,245,0.45)"}` }} />
                <span style={ellipsis}>{td.name}</span>
                {td.dueStr ? (
                  <span style={{ flex: "0 0 auto", fontSize: 10, lineHeight: "15px", fontWeight: 600, color: td.dueTs < nowMs ? ORANGE : META, fontVariantNumeric: "tabular-nums" }}>{td.dueStr}</span>
                ) : null}
              </div>
            ))
          ) : (
            shown.map((ev, i) => (
              <div key={`${ev.key}-${i}`} className="r770hb-row" onClick={() => onOpenDay(ev.key)} title="Open in Calendar" style={rowStyle}>
                <span style={ellipsis}>{ev.title}</span>
                <span style={{ flex: "0 0 auto", fontSize: 9.5, lineHeight: "14px", fontWeight: 500, color: META, fontVariantNumeric: "tabular-nums" }}>
                  {cal.listMode === "day" ? (ev.a ? "All Day" : hhmm(ev.s)) : cal.listMode === "range" ? (ev.a ? md(ev.s) : `${md(ev.s)} ${hhmm(ev.s)}`) : md(ev.s)}
                </span>
              </div>
            ))
          )}
          {more > 0 ? <div style={{ fontSize: 10, lineHeight: "15px", color: DIM, padding: "2px 6px 0" }}>{`+${more} more`}</div> : null}
        </div>
      </div>
    </div>
  );
};

/* ── Hub : 메인 ──────────────────────────────────────────────────────── */

const LiquidHub = (props) => {
  const data = React.useMemo(() => parseHubOutput(props.output), [props.output]);
  const events = data.events;
  const todos = data.todos;
  const now = new Date();
  const nowMs = now.getTime();
  const todayKey = ymd(now);

  const [input, setInput] = React.useState("");
  const [focused, setFocused] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [results, setResults] = React.useState([]);
  const [activeId, setActiveId] = React.useState(null);
  const [histList, setHistList] = React.useState([]);
  const [histIdx, setHistIdx] = React.useState(-1);
  const [copied, setCopied] = React.useState({ p: "", n: 0 });
  const [flash, setFlash] = React.useState({});
  const [doneIds, setDoneIds] = React.useState({});
  const inputRef = React.useRef(null);
  const seq = React.useRef(0);
  const resTimers = React.useRef({});
  const resClickTimer = React.useRef(null);

  React.useEffect(() => {
    if (!copied.p) return;
    const t = setTimeout(() => setCopied((c) => ({ p: "", n: c.n })), 1600);
    return () => clearTimeout(t);
  }, [copied]);

  React.useEffect(() => {
    return () => {
      Object.keys(resTimers.current).forEach((k) => clearTimeout(resTimers.current[k]));
      if (resClickTimer.current) clearTimeout(resClickTimer.current);
    };
  }, []);

  const eventKinds = React.useMemo(() => buildEventKinds(events), [events]);
  const todayCount = events.filter((ev) => ev.key <= todayKey && todayKey <= ev.lastKey).length;
  const weekStart = addDays(now, -now.getDay());
  const weekDays = [];
  for (let i = 0; i < 7; i++) weekDays.push(addDays(weekStart, i));

  const activeResult = React.useMemo(() => {
    if (!results.length) return null;
    const hit = results.find((r) => r.id === activeId);
    return hit || results[0];
  }, [results, activeId]);

  const focusInput = () => {
    try {
      if (inputRef.current) inputRef.current.focus();
    } catch (e) {}
  };

  const pushResult = (entry) => {
    const id = ++seq.current;
    const item = Object.assign({ id, ts: Date.now() }, entry);
    setResults((prev) => [item, ...prev].slice(0, 3));
    setActiveId(id);
    return id;
  };

  const updateResult = (id, fn) => {
    setResults((prev) => prev.map((r) => (r.id === id ? fn(r) : r)));
  };

  const collapse = () => {
    setResults([]);
    setActiveId(null);
    setInput("");
    setHistIdx(-1);
    try {
      if (inputRef.current) inputRef.current.blur();
    } catch (e) {}
  };

  const doRefresh = () => {
    try {
      Promise.resolve().then(() => run(REFRESH_CMD)).catch(() => {});
    } catch (e) {}
  };

  /* ── 파일 행 동작 ── */
  const openFile = (p) => {
    try {
      Promise.resolve().then(() => run(`open '${escSingle(p)}' 2>/dev/null`)).catch(() => {});
    } catch (e) {}
  };

  const revealFile = (e, p) => {
    e.stopPropagation();
    try {
      Promise.resolve().then(() => run(`open -R '${escSingle(p)}' 2>/dev/null`)).catch(() => {});
    } catch (err) {}
  };

  const copyFileRow = (p) => {
    const aq = String(p || "").replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    const as = `set the clipboard to (POSIX file "${aq}")`;
    const cmd = `osascript -e '${escSingle(as)}' 2>/dev/null && echo r770ok || { printf '%s' '${escSingle(p)}' | pbcopy && echo r770ok; }`;
    try {
      Promise.resolve()
        .then(() => run(cmd))
        .then((out) => {
          if (runOut(out).indexOf("r770ok") >= 0) setCopied((c) => ({ p, n: c.n + 1 }));
        })
        .catch(() => {});
    } catch (err) {}
  };

  const flashRes = (path, kind) => {
    if (!path) return;
    setFlash((prev) => ({ ...prev, [path]: kind }));
    if (resTimers.current[path]) clearTimeout(resTimers.current[path]);
    resTimers.current[path] = setTimeout(() => {
      setFlash((prev) => {
        if (!prev[path]) return prev;
        const next = { ...prev };
        delete next[path];
        return next;
      });
    }, 1700);
  };

  const handleResClick = (e, it) => {
    e.stopPropagation();
    if (resClickTimer.current) clearTimeout(resClickTimer.current);
    resClickTimer.current = setTimeout(async () => {
      resClickTimer.current = null;
      const r = await copyFilePaths([it.path], !!it.img);
      flashRes(it.path, r.ok ? "copied" : "err");
    }, 220);
  };

  const handleResDoubleClick = (e, it) => {
    e.stopPropagation();
    if (resClickTimer.current) {
      clearTimeout(resClickTimer.current);
      resClickTimer.current = null;
    }
    openFile(it.path);
  };

  const handleResReveal = (e, it) => {
    e.stopPropagation();
    if (resClickTimer.current) {
      clearTimeout(resClickTimer.current);
      resClickTimer.current = null;
    }
    revealFilePath(it.path).then((r) => flashRes(it.path, r.ok ? "revealed" : "err"));
  };

  /* ── 달력 동작 ── */
  const openCalendarAt = (key) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || ""));
    if (!m) return;
    const lines = [
      "set d to current date",
      `set year of d to ${Number(m[1])}`,
      "set day of d to 1",
      `set month of d to ${Number(m[2])}`,
      `set day of d to ${Number(m[3])}`,
      "set time of d to 9 * 3600",
      'tell application "Calendar" to activate',
      'tell application "Calendar" to view calendar at d',
    ];
    const cmd = "osascript " + lines.map((l) => `-e '${escSingle(l)}'`).join(" ") + " 2>/dev/null";
    try {
      Promise.resolve().then(() => run(cmd)).catch(() => {});
    } catch (e) {}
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

  const calHandlers = (r) => ({
    onPickDay: (key) => {
      updateResult(r.id, (x) => {
        if (x.kind !== "calendar") return x;
        const c = x.cal || {};
        if (c.focus === key && c.listMode === "day") {
          return { ...x, cal: { ...c, focus: "", listMode: "upcoming", rangeStart: "", rangeEnd: "", label: "Upcoming" } };
        }
        return { ...x, cal: calDayResult(key) };
      });
    },
    onNavMonth: (delta) => {
      updateResult(r.id, (x) => (x.kind === "calendar" ? { ...x, cal: { ...(x.cal || {}), monthKey: shiftMonthKey((x.cal || {}).monthKey || todayKey.slice(0, 7), delta) } } : x));
    },
    onPickMonthTitle: () => {
      updateResult(r.id, (x) => (x.kind === "calendar" ? { ...x, cal: { ...(x.cal || {}), ...calDayResult(todayKey) } } : x));
      doRefresh();
    },
    onSetTab: (tab) => {
      updateResult(r.id, (x) => (x.kind === "calendar" ? { ...x, cal: { ...(x.cal || {}), tab } } : x));
    },
    onOpenDay: (key) => openCalendarAt(key),
    onToggleTodo: (id) => toggleTodoDone(id),
  });

  /* ── 상단 미니 캘린더 바 ── */
  const openTodayCalendar = () => {
    const active = activeResult;
    if (active && active.kind === "calendar" && active.source === "mini" && active.cal && active.cal.listMode === "day" && active.cal.focus === todayKey) {
      setResults((prev) => prev.filter((r) => r.id !== active.id));
      setActiveId((prev) => (prev === active.id ? null : prev));
      return;
    }
    if (active && active.kind === "calendar") {
      updateResult(active.id, (x) => ({ ...x, source: "mini", cal: calDayResult(todayKey) }));
      return;
    }
    pushResult({ kind: "calendar", raw: `calendar · ${md(now)}`, source: "mini", cal: calDayResult(todayKey) });
  };

  const openWeekDay = (key) => {
    const active = activeResult;
    if (active && active.kind === "calendar" && active.cal && active.cal.tab !== "todo") {
      updateResult(active.id, (x) => ({ ...x, source: "mini", cal: calDayResult(key) }));
    } else {
      pushResult({ kind: "calendar", raw: `calendar · ${mdOf(key)}`, source: "mini", cal: calDayResult(key) });
    }
  };

  const openFilesView = () => pushResult({ kind: "files", raw: "recent files" });

  /* ── 커맨드 실행 ── */
  const runInput = async (override) => {
    const raw = String(override != null ? override : input).trim();
    if (!raw || busy) return;
    const route = routeCommand(raw);
    if (!route) return;
    if (route.type === "clear") {
      collapse();
      return;
    }

    setInput("");
    setHistList((prev) => [...prev, raw].slice(-50));
    setHistIdx(-1);
    setBusy(true);
    const t0 = Date.now();

    try {
      if (route.type === "ask") {
        const isGpt = /^[?？]{2}/.test(raw);
        const q = raw.replace(/^[?？]+\s*/, "").trim();
        if (q) {
          const res = await askAiQuery(q, isGpt ? "openai" : "gemini");
          const ms = Date.now() - t0;
          if (res.ok) {
            const lines = String(res.text || "").split(/\r?\n/).filter((x) => x.trim()).map((t) => ({ t, tone: "body" }));
            pushResult({ kind: "text", raw, meta: `${res.provider} · ${ms}ms`, lines });
          } else {
            pushResult({ kind: "text", raw, meta: `error · ${ms}ms`, lines: [{ t: `✗ ${res.err}`, tone: "err" }] });
          }
        }
      } else if (route.type === "clipboard") {
        const act = route.act;
        const res = await execClipboardAction(act);
        const ms = Date.now() - t0;
        if (res.ok) {
          const lines = [];
          const names = res.names || [];
          names.slice(0, 8).forEach((n, i) => lines.push({ t: `${i + 1}. ${n}`, tone: "strong" }));
          if (names.length > 8) lines.push({ t: `… and ${names.length - 8} more`, tone: "dim" });
          lines.push({ t: `✓ clipboard · ${res.count} ${act.kind === "shots" ? "screenshots" : "files"} (${res.mode})`, tone: "ok" });
          pushResult({ kind: "text", raw, meta: `pbcopy · ${res.mode} x${res.count} · ${ms}ms`, lines });
        } else {
          pushResult({ kind: "text", raw, meta: `error · ${ms}ms`, lines: [{ t: `✗ ${res.err}`, tone: "err" }] });
        }
      } else if (route.type === "files") {
        pushResult({ kind: "files", raw });
      } else if (route.type === "file") {
        const act = route.act;
        const res = await execFileAction(act);
        const ms = Date.now() - t0;
        const missMsg = res && res.empty ? `no files matched "${act.query}"` : (res && res.err) || "file action failed";
        if (act.mode === "find" && res.ok && res.items && res.items.length) {
          pushResult({ kind: "find", raw, query: res.query || act.query, items: res.items, total: res.total || res.items.length, source: res.source || "", ms });
        } else if (act.mode === "copy" && res.ok) {
          const lines = [];
          const names = res.names || [];
          names.slice(0, 8).forEach((n, i) => lines.push({ t: `${i + 1}. ${n}`, tone: "strong" }));
          if (names.length > 8) lines.push({ t: `… and ${names.length - 8} more`, tone: "dim" });
          lines.push({ t: `✓ clipboard · ${res.count} file${res.count === 1 ? "" : "s"} (${res.clip || "file"})`, tone: "ok" });
          pushResult({ kind: "text", raw, meta: `pbcopy · ${res.clip || "file"} x${res.count} · ${ms}ms`, lines });
        } else if (act.mode === "reveal" && res.ok && res.match) {
          const mt = res.match;
          pushResult({
            kind: "text",
            raw,
            meta: `open -R · ${ms}ms`,
            lines: [{ t: mt.name, tone: "strong" }, { t: mt.dir, tone: "dim" }, { t: "✓ revealed in Finder", tone: "ok" }],
          });
        } else {
          pushResult({ kind: "text", raw, meta: `error · ${ms}ms`, lines: [{ t: `✗ ${missMsg}`, tone: "err" }] });
        }
      } else if (route.type === "calendar_edit") {
        const res = await runEventMutate(raw);
        const ms = Date.now() - t0;
        if (res.ok) {
          pushResult({ kind: "text", raw, meta: `Calendar.app · ${ms}ms`, lines: [{ t: `✓ ${res.text}`, tone: "ok" }] });
          setTimeout(doRefresh, 700);
        } else {
          pushResult({ kind: "text", raw, meta: `error · ${ms}ms`, lines: [{ t: `✗ ${res.err}`, tone: "err" }] });
        }
      } else if (route.type === "calendar") {
        const cal = resolveCalendarQuery(raw, new Date());
        pushResult({ kind: "calendar", raw, cal });
      } else if (route.type === "system") {
        const act = route.act;
        if (act.kind === "shift_list" || act.kind === "shift_swap") {
          const res = await execShiftAction(act);
          const ms = Date.now() - t0;
          if (res.ok) {
            const lines = String(res.text || "")
              .split(/\r?\n/)
              .filter((x) => x.trim())
              .map((t) => ({ t, tone: act.kind === "shift_swap" ? "mono" : "body" }));
            if (act.kind === "shift_swap") lines.push({ t: "✓ copied to clipboard", tone: "ok" });
            pushResult({ kind: "text", raw, meta: `MyShift · ${ms}ms`, lines });
          } else {
            pushResult({ kind: "text", raw, meta: `error · ${ms}ms`, lines: [{ t: `✗ ${res.err}`, tone: "err" }] });
          }
        } else {
          const res = await execSystemAction(act);
          const ms = Date.now() - t0;
          if (res.ok) pushResult({ kind: "text", raw, meta: `${act.target} · ${ms}ms`, lines: [{ t: `✓ ${act.label}`, tone: "ok" }] });
          else pushResult({ kind: "text", raw, meta: `error · ${ms}ms`, lines: [{ t: `✗ ${res.err}`, tone: "err" }] });
        }
      } else if (route.type === "shell") {
        const shCmd = raw.replace(/^[$!]\s*/, "");
        const escaped = shCmd.replace(/'/g, "'\\''");
        const execCmd = `printf ': %s:0;%s\\n' "$(date +%s)" '${escaped}' >> ~/.zsh_history 2>/dev/null; /bin/zsh -l -c '${escaped}' 2>&1 | head -n 18`;
        try {
          const out = await run(execCmd);
          const ms = Date.now() - t0;
          const outStr = runOut(out).replace(/\s+$/, "");
          const lines = outStr ? outStr.split(/\r?\n/).map((t) => ({ t, tone: "mono" })) : [];
          lines.push({ t: `✓ exit 0 · ${ms}ms`, tone: "ok" });
          pushResult({ kind: "text", raw, meta: `zsh · ${ms}ms`, lines });
        } catch (e) {
          const ms = Date.now() - t0;
          pushResult({ kind: "text", raw, meta: `error · ${ms}ms`, lines: [{ t: `✗ ${String((e && e.message) || "exec failed")}`, tone: "err" }] });
        }
      } else {
        const parsed = parseNaturalEntry(raw);
        const res = await registerEntry(parsed);
        const ms = Date.now() - t0;
        const when = [parsed.date ? mdOf(parsed.date) : "", parsed.time || (parsed.kind === "calendar" && parsed.date ? "All Day" : "")].filter(Boolean).join(" ");
        const lines = [
          { t: `${parsed.target} · ${when || "no date"}`, tone: "dim" },
          { t: parsed.title, tone: "strong" },
        ];
        if (res.ok) {
          lines.push({ t: `✓ committed → ${res.target || parsed.target}`, tone: "ok" });
          pushResult({ kind: "text", raw, meta: `Calendar.app · ${ms}ms`, lines });
          setTimeout(doRefresh, 900);
        } else {
          lines.push({ t: `✗ ${res.err}`, tone: "err" });
          pushResult({ kind: "text", raw, meta: `error · ${ms}ms`, lines });
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      runInput();
    } else if (e.key === "ArrowUp") {
      if (!histList.length) return;
      e.preventDefault();
      const nextIdx = histIdx < 0 ? histList.length - 1 : Math.max(0, histIdx - 1);
      setHistIdx(nextIdx);
      setInput(histList[nextIdx] || "");
    } else if (e.key === "ArrowDown") {
      if (histIdx < 0) return;
      e.preventDefault();
      const nextIdx = histIdx + 1;
      if (nextIdx >= histList.length) {
        setHistIdx(-1);
        setInput("");
      } else {
        setHistIdx(nextIdx);
        setInput(histList[nextIdx] || "");
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      collapse();
    }
  };

  const livePreview = React.useMemo(() => previewOf(input, now), [input]);
  const hasText = !!input.trim();
  const calActive = !!(activeResult && activeResult.kind === "calendar");

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        borderRadius: 22,
        background: GLASS_BG,
        border: "1px solid rgba(255,255,255,0.14)",
        boxShadow: "0 12px 32px rgba(0,0,0,0.26), inset 0 1px 0 rgba(255,255,255,0.26)",
        WebkitBackdropFilter: GLASS_FILTER,
        backdropFilter: GLASS_FILTER,
        padding: "12px 14px 12px",
        overflow: "hidden",
        fontFamily: SANS,
        textShadow: "none",
      }}
    >
      <style>{`
        @keyframes r770hb-slide { 0% { transform: translateX(-110%); } 100% { transform: translateX(310%); } }
        @keyframes r770hb-rot { to { transform: rotate(360deg); } }
        .r770hb-panel::-webkit-scrollbar { width: 0; height: 0; }
        .r770hb-inp::placeholder { color: rgba(235,235,245,0.36); }
        .r770hb-inp:focus { outline: none; }
        .r770hb-hint { cursor: pointer; transition: color 120ms ease; }
        .r770hb-hint:hover { color: #FFFFFF !important; }
        .r770hb-spin { animation: r770hb-rot 0.9s linear infinite; }
        .r770hb-wd { transition: background 120ms ease; }
        .r770hb-wd:hover { background: rgba(255,255,255,0.12) !important; }
        .r770hb-today { transition: background 120ms ease; }
        .r770hb-today:hover { background: rgba(255,255,255,0.12) !important; }
        .r770hb-date:hover span:first-child { color: rgba(255,255,255,0.8) !important; }
        .r770hb-old { transition: background 120ms ease; border-radius: 6px; }
        .r770hb-old:hover { background: rgba(255,255,255,0.08); }
        .r770hb-old:hover .r770hb-oldraw { color: #FFFFFF !important; }
        .r770hb-nav { cursor: pointer; width: 22px; height: 22px; padding: 0; display: flex; align-items: center; justify-content: center; border: none; border-radius: 999px; background: transparent; color: rgba(235,235,245,0.72); outline: none; transition: background 120ms ease, color 120ms ease; }
        .r770hb-nav:hover { background: rgba(255,255,255,0.16); color: #FFFFFF; }
        .r770hb-mtitle:hover span:first-child { color: #FFFFFF !important; }
        .r770hb-day { cursor: pointer; }
        .r770hb-cell { width: 25px; height: 23px; box-sizing: border-box; border-radius: 999px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; color: rgba(255,255,255,0.94); transition: background 120ms ease; }
        .r770hb-day:hover .r770hb-cell:not(.is-today):not(.is-sel) { background: rgba(255,255,255,0.16); }
        .r770hb-cell.is-today { background: #FF453A; color: #FFFFFF; box-shadow: 0 2px 8px rgba(255,69,58,0.45); }
        .r770hb-cell.is-sel:not(.is-today) { background: #0A84FF; color: #FFFFFF; box-shadow: 0 2px 8px rgba(10,132,255,0.45); }
        .r770hb-cell.is-sel.is-today { box-shadow: 0 0 0 2px rgba(255,255,255,0.9), 0 2px 8px rgba(255,69,58,0.45); }
        .r770hb-seg { flex: 1; height: 19px; display: flex; align-items: center; justify-content: center; border-radius: 999px; font-size: 11px; font-weight: 500; letter-spacing: -0.01em; color: rgba(235,235,245,0.62); cursor: pointer; user-select: none; transition: background 140ms ease, color 140ms ease; white-space: nowrap; }
        .r770hb-seg:hover { color: #FFFFFF; }
        .r770hb-seg.is-on { background: rgba(255,255,255,0.26); color: #FFFFFF; font-weight: 700; box-shadow: 0 1px 4px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.45); }
        .r770hb-row { cursor: pointer; transition: background 120ms ease; }
        .r770hb-row:hover { background: rgba(255,255,255,0.14); }
        .r770hb-clear:hover { color: #FFFFFF !important; }
        .r770hb-flrow { cursor: default; transition: background 120ms ease; }
        .r770hb-flrow:hover { background: rgba(255,255,255,0.09); }
        .r770hb-flhit { cursor: pointer; }
        .r770hb-flrow:hover .r770hb-flname { color: #FFFFFF !important; }
        .r770hb-flrow .r770hb-flago { opacity: 1; transition: opacity 120ms ease; }
        .r770hb-flrow .r770hb-flcopied { opacity: 0; transition: opacity 120ms ease; }
        .r770hb-flrow .r770hb-fliconbtn { opacity: 0; pointer-events: none; transition: opacity 120ms ease; }
        .r770hb-flrow:hover .r770hb-flago { opacity: 0; }
        .r770hb-flrow:hover .r770hb-fliconbtn { opacity: 1; pointer-events: auto; }
        .r770hb-flrow.is-copied { background: rgba(48,209,88,0.16) !important; }
        .r770hb-flrow.is-copied .r770hb-flago { opacity: 0 !important; }
        .r770hb-flrow.is-copied .r770hb-fliconbtn { opacity: 0 !important; pointer-events: none !important; }
        .r770hb-flrow.is-copied .r770hb-flcopied { opacity: 1 !important; }
        .r770hb-flrow.is-copied .r770hb-flname { color: #30D158 !important; }
        .r770hb-fliconbtn:hover { color: #FFFFFF !important; background: rgba(255,255,255,0.16) !important; }
        .r770hb-res { transition: background 120ms ease; }
        .r770hb-res:hover { background: rgba(255,255,255,0.09); }
        .r770hb-reshit { cursor: pointer; }
        .r770hb-res:hover .r770hb-resname { color: #FFFFFF !important; }
        .r770hb-res .r770hb-resinfo { opacity: 1; transition: opacity 120ms ease; }
        .r770hb-res .r770hb-rescopied { opacity: 0; transition: opacity 120ms ease; }
        .r770hb-res .r770hb-resbtn { opacity: 0; pointer-events: none; transition: opacity 120ms ease; }
        .r770hb-res:hover .r770hb-resinfo { opacity: 0; }
        .r770hb-res:hover .r770hb-resbtn { opacity: 1; pointer-events: auto; }
        .r770hb-res.is-copied { background: rgba(48,209,88,0.16) !important; }
        .r770hb-res.is-copied .r770hb-resinfo { opacity: 0 !important; }
        .r770hb-res.is-copied .r770hb-resbtn { opacity: 0 !important; pointer-events: none !important; }
        .r770hb-res.is-copied .r770hb-rescopied { opacity: 1 !important; }
        .r770hb-res.is-copied .r770hb-resname { color: #30D158 !important; }
        .r770hb-res.is-copied .r770hb-resicon { color: #30D158 !important; }
        .r770hb-res.is-err { background: rgba(255,69,58,0.18) !important; }
        .r770hb-res.is-err .r770hb-resinfo { opacity: 0 !important; }
        .r770hb-res.is-err .r770hb-resbtn { opacity: 0 !important; pointer-events: none !important; }
        .r770hb-res.is-err .r770hb-rescopied { opacity: 1 !important; }
        .r770hb-res.is-err .r770hb-resname { color: #FF453A !important; }
        .r770hb-resbtn:hover { color: #FFFFFF !important; background: rgba(255,255,255,0.16) !important; }
      `}</style>

      {/* liquid sheen */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          borderRadius: 22,
          pointerEvents: "none",
          background: "radial-gradient(120% 80% at 10% -15%, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0) 50%)",
        }}
      />

      {/* 처리 중 인디케이터 */}
      {busy ? (
        <div style={{ position: "absolute", top: 1, left: 30, right: 30, height: 2.5, borderRadius: 999, overflow: "hidden", background: "rgba(255,255,255,0.08)", zIndex: 4 }}>
          <div style={{ position: "absolute", top: 0, left: 0, width: "36%", height: "100%", borderRadius: 999, background: "linear-gradient(90deg, rgba(10,132,255,0), #0A84FF, rgba(10,132,255,0))", animation: "r770hb-slide 1.1s linear infinite" }} />
        </div>
      ) : null}

      {/* ① 상단 미니 캘린더 바 */}
      <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", gap: 8, height: 34 }}>
        <div className="r770hb-date" onClick={openTodayCalendar} title="Today's calendar" style={{ flex: "0 0 auto", display: "flex", alignItems: "baseline", gap: 5, cursor: "pointer" }}>
          <span style={{ fontSize: 12.5, lineHeight: "18px", fontWeight: 700, letterSpacing: "0.04em", color: STRONG }}>{WD_EN[now.getDay()].toUpperCase()}</span>
          <span style={{ fontSize: 11.5, lineHeight: "18px", fontWeight: 500, color: META, fontVariantNumeric: "tabular-nums", letterSpacing: "-0.01em" }}>· {md(now)}</span>
        </div>

        <div style={{ flex: 1, minWidth: 0, display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 1 }}>
          {weekDays.map((d) => {
            const key = ymd(d);
            const isToday = key === todayKey;
            const kd = eventKinds[key];
            const hasEv = !!(kd && (kd.family || kd.personal));
            return (
              <div
                key={key}
                className="r770hb-wd"
                onClick={() => openWeekDay(key)}
                title={`${WD_EN[d.getDay()]} ${md(d)}`}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  height: 32,
                  borderRadius: 9,
                  cursor: "pointer",
                  background: isToday ? "rgba(255,255,255,0.92)" : "transparent",
                }}
              >
                <span style={{ fontSize: 7.5, lineHeight: "9px", fontWeight: 700, letterSpacing: "0.06em", color: isToday ? "rgba(10,12,16,0.62)" : FAINT }}>{DOW_INITIAL[d.getDay()]}</span>
                <span style={{ fontSize: 10.5, lineHeight: "13px", fontWeight: isToday ? 700 : 500, color: isToday ? "#0E1016" : TITLE, fontVariantNumeric: "tabular-nums" }}>{d.getDate()}</span>
                <span style={{ width: 3, height: 3, borderRadius: 999, marginTop: 1, background: hasEv ? (isToday ? "rgba(10,12,16,0.75)" : "rgba(255,255,255,0.66)") : "transparent" }} />
              </div>
            );
          })}
        </div>

        <div
          className="r770hb-today"
          onClick={openTodayCalendar}
          title="Today's events — click to open calendar"
          style={{
            flex: "0 0 auto",
            display: "flex",
            alignItems: "baseline",
            gap: 4,
            cursor: "pointer",
            padding: "4px 8px",
            borderRadius: 999,
            background: calActive ? "rgba(255,255,255,0.16)" : "transparent",
          }}
        >
          <span style={{ fontSize: 10.5, lineHeight: "16px", fontWeight: 600, color: META }}>Today</span>
          <span style={{ fontSize: 12.5, lineHeight: "16px", fontWeight: 700, color: todayCount > 0 ? STRONG : DIM, fontVariantNumeric: "tabular-nums" }}>{todayCount}</span>
        </div>
      </div>

      <div style={{ position: "relative", zIndex: 1, height: 1, background: "rgba(255,255,255,0.10)", marginTop: 4 }} />

      {/* ② 커맨드 입력 바 */}
      <div
        onClick={focusInput}
        style={{
          position: "relative",
          zIndex: 1,
          display: "flex",
          alignItems: "center",
          gap: 8,
          height: 30,
          marginTop: 6,
          padding: "0 2px",
          borderBottom: focused ? "1px solid rgba(255,255,255,0.42)" : "1px solid rgba(255,255,255,0.14)",
          transition: "border-color 140ms ease",
          cursor: "text",
        }}
      >
        <span style={{ flex: "0 0 auto", fontFamily: MONO, fontSize: 13.5, lineHeight: "18px", fontWeight: 700, color: GREEN }}>{">"}</span>
        <input
          ref={inputRef}
          className="r770hb-inp"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          spellCheck={false}
          autoComplete="off"
          placeholder={'Type a command, "recent files", "find …", or ?question'}
          style={{
            flex: 1,
            minWidth: 0,
            background: "transparent",
            border: "none",
            outline: "none",
            padding: 0,
            margin: 0,
            color: STRONG,
            fontFamily: MONO,
            fontSize: 12,
            lineHeight: "18px",
            letterSpacing: "-0.01em",
            caretColor: ACCENT,
            textShadow: "none",
            userSelect: "text",
            WebkitUserSelect: "text",
          }}
        />
        {busy ? (
          <svg className="r770hb-spin" style={{ flex: "0 0 13px" }} width="13" height="13" viewBox="0 0 12 12">
            <circle cx="6" cy="6" r="4.2" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.6" />
            <path d="M6 1.8a4.2 4.2 0 0 1 4.2 4.2" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        ) : hasText ? (
          <span style={{ flex: "0 0 auto", fontFamily: MONO, fontSize: 8.5, fontWeight: 700, letterSpacing: "0.04em", color: DIM }}>ENTER</span>
        ) : null}
      </div>

      {/* livePreview — 입력창 바로 아래 은은한 한 줄 */}
      <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", height: 16, marginTop: 4, paddingLeft: 2, fontFamily: MONO, fontSize: 10, lineHeight: "16px", whiteSpace: "nowrap", overflow: "hidden" }}>
        {busy ? (
          <span style={{ color: META }}>Working…</span>
        ) : livePreview ? (
          <span style={{ color: livePreview.color, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis" }}>{livePreview.text}</span>
        ) : null}
      </div>

      {/* ③ 하단 동적 결과 캔버스 */}
      {results.length === 0 ? (
        <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", gap: 6, height: 20, marginTop: 8, paddingLeft: 2, fontFamily: MONO, fontSize: 10, lineHeight: "16px", color: DIM }}>
          <span className="r770hb-hint" onClick={openTodayCalendar}>calendar</span>
          <span style={{ color: FAINT }}>·</span>
          <span className="r770hb-hint" onClick={openFilesView}>files</span>
          <span style={{ color: FAINT }}>·</span>
          <span className="r770hb-hint" onClick={() => { setInput("find "); focusInput(); }}>find</span>
          <span style={{ color: FAINT }}>·</span>
          <span className="r770hb-hint" onClick={() => { setInput("?"); focusInput(); }}>?ask</span>
        </div>
      ) : (
        <div className="r770hb-panel" style={{ position: "relative", zIndex: 1, marginTop: 8, maxHeight: 560, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8, paddingRight: 2, cursor: "default" }}>
          {results.map((r) => {
            const isActive = activeResult && r.id === activeResult.id;
            const meta = resultMeta(r, data, doneIds, nowMs);
            if (!isActive) {
              return (
                <div key={r.id} className="r770hb-old" onClick={() => setActiveId(r.id)} title="Show result" style={{ display: "flex", alignItems: "baseline", gap: 8, height: 20, minHeight: 20, padding: "0 2px", cursor: "pointer", minWidth: 0, flex: "0 0 auto" }}>
                  <span className="r770hb-oldraw" style={{ flex: 1, minWidth: 0, fontFamily: MONO, fontSize: 10.5, lineHeight: "16px", color: META, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    <span style={{ color: GREEN }}>{"> "}</span>
                    {r.raw}
                  </span>
                  <span style={{ flex: "0 0 auto", fontFamily: MONO, fontSize: 9.5, lineHeight: "16px", color: DIM, whiteSpace: "nowrap" }}>{meta}</span>
                </div>
              );
            }
            return (
              <div key={r.id} style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 0, flex: "0 0 auto" }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 8, minWidth: 0 }}>
                  <span style={{ flex: 1, minWidth: 0, fontFamily: MONO, fontSize: 11.5, lineHeight: "16px", fontWeight: 500, color: TITLE, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    <span style={{ color: GREEN }}>{"> "}</span>
                    {r.raw}
                  </span>
                  <span style={{ flex: "0 0 auto", fontFamily: MONO, fontSize: 9.5, lineHeight: "16px", color: META, whiteSpace: "nowrap" }}>{meta}</span>
                </div>
                {r.kind === "calendar" ? (
                  <CalendarView result={r} events={events} todos={todos} nowMs={nowMs} doneIds={doneIds} {...calHandlers(r)} />
                ) : r.kind === "files" ? (
                  <FilesView files={data.files} shots={data.shots} copiedPath={copied.p} onCopy={copyFileRow} onReveal={revealFile} onOpen={openFile} />
                ) : r.kind === "find" ? (
                  <FindView result={r} flash={flash} onRowClick={handleResClick} onRowDoubleClick={handleResDoubleClick} onReveal={handleResReveal} />
                ) : (
                  <TextLines lines={r.lines || []} />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const render = (props) => <LiquidHub {...props} />;
