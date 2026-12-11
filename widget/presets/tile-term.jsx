import { React, run } from "uebersicht";

/* ══════════════════════════════════════════════════════════════════════
   r770 — TILE / term   460 × 424   (좌상단 24,427 기준 타일 — wx 바로 아래, sys 통합 확장)
   통합 터미널 : zsh 명령어 실행 + 자연어/슬래시 캘린더·미리알림 자동 파싱 등록
   모드 : auto (자동 판별) · sh (셸 강제) · ai (일정/투두 강제) — 헤더 클릭 전환
   프로세스 : [1/4] tokenize → [2/4] classify → [3/4] dispatch → [4/4] committed
   ══════════════════════════════════════════════════════════════════════ */

export const command = `
USR=$(whoami 2>/dev/null || echo mac)
HST=$(hostname -s 2>/dev/null || echo MacBookPro)
HIST=$(tail -n 60 ~/.zsh_history 2>/dev/null | sed -E 's/^: [0-9]+:[0-9]+;//' | grep -v '^$' | tail -n 8)
LOGS=$(tail -n 32 /tmp/r770-term-log.jsonl 2>/dev/null)
printf "HOST=%s@%s\\n---HIST---\\n%s\\n---LOGS---\\n%s\\n" "$USR" "$HST" "$HIST" "$LOGS"
`;

export const refreshFrequency = 15000;

export const className = `
  top: 427px;
  left: 24px;
  width: 460px;
  height: 424px;
  font-family: "Share Tech Mono", "Galmuri11", "Menlo", monospace;
  color: #c9cdd4;
  user-select: none;
  -webkit-font-smoothing: antialiased;
  box-sizing: border-box;
`;

const GREEN = "#4ade80";
const STRONG = "#f3f4f6";
const TITLE = "#d8dee9";
const GRAY = "#8b949e";
const META = "#7d8590";
const DIM = "#6e7681";
const WARN = "#f59e0b";
const ERR = "#f87171";

const pad = (n) => String(n).padStart(2, "0");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const escSingle = (s) => String(s || "").replace(/'/g, "'\\''");
const runOut = (res) => {
  if (typeof res === "string") return res;
  if (res && typeof res.output === "string") return res.output;
  return "";
};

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

function askAiQuery(question, preferProvider) {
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

function parseTerm(raw) {
  const lines = String(raw || "").split(/\r?\n/);
  let host = "mac@MacBookPro";
  const cmds = [];
  const logs = [];
  let sec = "";
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (!ln.trim()) continue;
    if (ln === "---HIST---") { sec = "hist"; continue; }
    if (ln === "---LOGS---") { sec = "logs"; continue; }
    if (!sec && ln.indexOf("HOST=") === 0) {
      host = ln.slice(5).trim() || host;
      continue;
    }
    if (sec === "hist") cmds.push(ln.trim());
    else if (sec === "logs") {
      try {
        const obj = JSON.parse(ln);
        if (obj && typeof obj.text === "string") logs.push(obj);
      } catch (e) {}
    }
  }
  return { host, cmds, logs };
}

const TileTerm = (props) => {
  const [syncFlash, setSyncFlash] = React.useState(false);
  const [mode, setMode] = React.useState("auto"); // auto | sh | ai
  const [cmdText, setCmdText] = React.useState("");
  const [focused, setFocused] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [sessionLines, setSessionLines] = React.useState(null);
  const [histList, setHistList] = React.useState([]);
  const [histIdx, setHistIdx] = React.useState(-1);
  const inputRef = React.useRef(null);
  const bodyRef = React.useRef(null);

  React.useEffect(() => {
    if (!syncFlash) return;
    const t = setTimeout(() => setSyncFlash(false), 320);
    return () => clearTimeout(t);
  }, [syncFlash]);

  const term = React.useMemo(() => parseTerm(props.output), [props.output]);

  React.useEffect(() => {
    setHistList((prev) => (prev.length ? prev : term.cmds));
  }, [term.cmds]);

  const savedLines = React.useMemo(() => {
    if (term.logs && term.logs.length) return term.logs;
    return term.cmds.map((c) => ({ tag: "❯", tagColor: GREEN, text: c, textColor: TITLE }));
  }, [term.logs, term.cmds]);

  React.useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [sessionLines, savedLines.length]);

  const appendLogFile = (ln) => {
    try {
      const payload = escSingle(JSON.stringify(ln));
      run(`printf '%s\\n' '${payload}' >> /tmp/r770-term-log.jsonl && tail -n 40 /tmp/r770-term-log.jsonl > /tmp/r770-term-log.tmp && mv /tmp/r770-term-log.tmp /tmp/r770-term-log.jsonl`);
    } catch (e) {}
  };

  const pushLine = (ln) => {
    setSessionLines((prev) => {
      const base = prev !== null ? prev : savedLines;
      return [...base, ln].slice(-40);
    });
    appendLogFile(ln);
  };

  const doSync = () => {
    setSyncFlash(true);
    setSessionLines(null);
    const cmd =
      'osascript -e \'tell application id "tracesOf.Uebersicht" to refresh\' 2>/dev/null || ' +
      'osascript -e \'tell application "Übersicht" to refresh\' 2>/dev/null';
    try {
      Promise.resolve()
        .then(() => run(cmd))
        .catch(() => {});
    } catch (e) {}
  };

  const cycleMode = (e) => {
    e.stopPropagation();
    setMode((m) => (m === "auto" ? "sh" : m === "sh" ? "ai" : m === "ai" ? "ask" : "auto"));
  };

  const openTerminal = () => {
    try {
      Promise.resolve()
        .then(() => run('open -a "Terminal" 2>/dev/null'))
        .catch(() => {});
    } catch (e) {}
  };

  const focusInput = () => {
    if (inputRef.current) {
      try {
        inputRef.current.focus();
      } catch (e) {}
    }
  };

  const runInput = async () => {
    const raw = cmdText.trim();
    if (!raw || busy) return;
    if (raw === "clear") {
      setSessionLines([]);
      setCmdText("");
      try { run("rm -f /tmp/r770-term-log.jsonl"); } catch (e) {}
      return;
    }

    setCmdText("");
    setHistList((prev) => [...prev, raw].slice(-50));
    setHistIdx(-1);
    setBusy(true);
    const t0 = Date.now();
    const isAsk = mode === "ask" || (mode === "auto" && /^[?？]/.test(raw));
    if (isAsk) {
      const isGpt = /^[?？]{2}/.test(raw);
      const q = raw.replace(/^[?？]+\s*/, "").trim();
      if (!q) { setBusy(false); return; }
      pushLine({ tag: "❯", tagColor: "#67e8f9", text: `${isGpt ? "??" : "?"} ${q}`, textColor: STRONG });
      await sleep(70);
      pushLine({ tag: "[1/3]", tagColor: DIM, text: `auth.resolve(${isGpt ? "openai" : "gemini+search"}) -> checking...`, textColor: META });
      const res = await askAiQuery(q, isGpt ? "openai" : "gemini");
      const ms = Date.now() - t0;
      if (res.ok) {
        pushLine({ tag: "[2/3]", tagColor: DIM, text: `llm.stream(${res.provider}) -> 200 OK`, textColor: WARN });
        const ansLines = res.text.split(/\r?\n/).filter((x) => x.trim());
        for (const al of ansLines) {
          pushLine({ tag: "│", tagColor: "#67e8f9", text: al, textColor: STRONG });
          await sleep(25);
        }
        pushLine({ tag: "[3/3]", tagColor: GREEN, text: `✓ ai.done (${ms}ms)`, textColor: GREEN });
      } else {
        pushLine({ tag: "[err]", tagColor: ERR, text: `✗ ${res.err} (${ms}ms)`, textColor: ERR });
      }
      setBusy(false);
      return;
    }

    const useShell = mode === "sh" || (mode === "auto" && isShellInput(raw));

    if (useShell) {
      const shCmd = raw.replace(/^[$!]\s*/, "");
      pushLine({ tag: "❯", tagColor: GREEN, text: shCmd, textColor: STRONG });
      await sleep(75);
      pushLine({ tag: "[init]", tagColor: DIM, text: "spawning /bin/zsh -l (utf-8)", textColor: META });
      await sleep(85);
      pushLine({ tag: "[exec]", tagColor: DIM, text: `dispatching "${shCmd.slice(0, 36)}"...`, textColor: META });
      const escaped = shCmd.replace(/'/g, "'\\''");
      const execCmd = `printf ': %s:0;%s\\n' "$(date +%s)" '${escaped}' >> ~/.zsh_history 2>/dev/null; /bin/zsh -l -c '${escaped}' 2>&1 | head -n 18`;
      try {
        const out = await run(execCmd);
        const outStr = runOut(out).replace(/\s+$/, "");
        if (outStr) {
          const linesOut = outStr.split(/\r?\n/);
          for (const l of linesOut) {
            pushLine({ tag: "│", tagColor: DIM, text: l, textColor: TITLE });
            await sleep(25);
          }
        }
        const ms = Date.now() - t0;
        pushLine({ tag: "[done]", tagColor: GREEN, text: `✓ process exited 0 · elapsed=${ms}ms`, textColor: GREEN });
      } catch (e) {
        pushLine({
          tag: "[err]",
          tagColor: ERR,
          text: `✗ ${String((e && e.message) || "exec failed")}`,
          textColor: ERR,
        });
      } finally {
        setBusy(false);
      }
      return;
    }

    const sysAct = mode === "auto" ? parseSystemAction(raw) : null;
    if (sysAct) {
      if (sysAct.kind === "shift_list" || sysAct.kind === "shift_swap") {
        pushLine({ tag: "❯", tagColor: GREEN, text: raw, textColor: STRONG });
        await sleep(70);
        pushLine({ tag: "[1/3]", tagColor: DIM, text: `fetch.textdb("MyShift") -> ${sysAct.label}`, textColor: META });
        const res = await execShiftAction(sysAct);
        const ms = Date.now() - t0;
        if (res.ok) {
          pushLine({ tag: "[2/3]", tagColor: DIM, text: sysAct.kind === "shift_swap" ? "pbcopy.write() -> clipboard ready" : "shifts.resolved -> 200 OK", textColor: WARN });
          for (const ln of res.text.split(/\r?\n/)) {
            pushLine({ tag: "│", tagColor: GREEN, text: ln, textColor: STRONG });
            await sleep(25);
          }
          pushLine({ tag: "[3/3]", tagColor: GREEN, text: `✓ shift.ok (${ms}ms)`, textColor: GREEN });
        } else {
          pushLine({ tag: "[err]", tagColor: ERR, text: `✗ ${res.err} (${ms}ms)`, textColor: ERR });
        }
        setBusy(false);
        return;
      }
      pushLine({ tag: "❯", tagColor: GREEN, text: raw, textColor: STRONG });
      await sleep(75);
      pushLine({ tag: "[1/4]", tagColor: DIM, text: `lex.tokenize(len=${raw.length}) -> ok`, textColor: META });
      await sleep(85);
      pushLine({ tag: "[2/4]", tagColor: DIM, text: `sys.intent() -> ${sysAct.label}`, textColor: WARN });
      await sleep(85);
      pushLine({ tag: "[3/4]", tagColor: DIM, text: `macos.ipc("${sysAct.target}") -> applying...`, textColor: META });
      const res = await execSystemAction(sysAct);
      await sleep(70);
      const ms = Date.now() - t0;
      if (res.ok) {
        pushLine({ tag: "[4/4]", tagColor: GREEN, text: `✓ sys.ok -> ${sysAct.label} (${ms}ms)`, textColor: GREEN });
      } else {
        pushLine({ tag: "[4/4]", tagColor: ERR, text: `✗ sys.fail -> ${res.err} (${ms}ms)`, textColor: ERR });
      }
      setBusy(false);
      return;
    }

    // AI / 자연어 캘린더·미리알림 등록 파이프라인
    pushLine({ tag: "❯", tagColor: GREEN, text: raw, textColor: STRONG });
    await sleep(80);
    pushLine({ tag: "[1/5]", tagColor: DIM, text: `lex.tokenize(len=${raw.length}) -> ok`, textColor: META });
    await sleep(90);

    const parsed = parseNaturalEntry(raw);
    const whenStr = [parsed.date, parsed.time].filter(Boolean).join(" ") || "unscheduled";
    pushLine({
      tag: "[2/5]",
      tagColor: DIM,
      text: `nlp.classify() -> kind=${parsed.kind} scope=${parsed.scope}`,
      textColor: WARN,
    });
    await sleep(90);

    pushLine({
      tag: "[3/5]",
      tagColor: DIM,
      text: `dt.resolve() -> ${whenStr} · title="${parsed.title}"`,
      textColor: META,
    });
    await sleep(90);

    pushLine({
      tag: "[4/5]",
      tagColor: DIM,
      text: `ipc.osascript("${parsed.kind === "calendar" ? "Calendar.app" : "Reminders.app"}") -> writing...`,
      textColor: META,
    });
    const res = await registerEntry(parsed);
    await sleep(80);

    const ms = Date.now() - t0;
    if (res.ok) {
      pushLine({
        tag: "[5/5]",
        tagColor: GREEN,
        text: `✓ commit.ok -> target="${res.target || parsed.target}" (${ms}ms)`,
        textColor: GREEN,
      });
      try {
        run('osascript -e \'tell application id "tracesOf.Uebersicht" to refresh\' 2>/dev/null');
      } catch (e) {}
    } else {
      pushLine({
        tag: "[5/5]",
        tagColor: ERR,
        text: `✗ commit.fail -> ${res.err} (${ms}ms)`,
        textColor: ERR,
      });
    }
    setBusy(false);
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
      setCmdText(histList[nextIdx] || "");
    } else if (e.key === "ArrowDown") {
      if (histIdx < 0) return;
      e.preventDefault();
      const nextIdx = histIdx + 1;
      if (nextIdx >= histList.length) {
        setHistIdx(-1);
        setCmdText("");
      } else {
        setHistIdx(nextIdx);
        setCmdText(histList[nextIdx] || "");
      }
    } else if (e.key === "Escape") {
      setCmdText("");
      setHistIdx(-1);
      if (inputRef.current) inputRef.current.blur();
    }
  };

  const displayLines = sessionLines !== null ? sessionLines : savedLines;

  const livePreview = React.useMemo(() => {
    const raw = cmdText.trim();
    if (!raw || raw === "clear") return null;
    if (mode === "ask" || (mode === "auto" && /^[?？]/.test(raw))) {
      const isGpt = /^[?？]{2}/.test(raw);
      return {
        isShell: true,
        text: `${isGpt ? "gpt-4o-mini" : "gemini+search"} · ${raw.replace(/^[?？]+\s*/, "")}`,
      };
    }
    const useShell = mode === "sh" || (mode === "auto" && isShellInput(raw));
    if (useShell) {
      return { isShell: true, text: `zsh · ${raw}` };
    }
    const sysAct = mode === "auto" ? parseSystemAction(raw) : null;
    if (sysAct) {
      return { isShell: true, text: `sys · ${sysAct.target} -> ${sysAct.label}` };
    }
    const p = parseNaturalEntry(raw);
    const mdStr = p.date ? `${p.date.slice(5, 7)}/${p.date.slice(8, 10)}` : "날짜 미지정";
    const tmStr = p.time || (p.kind === "calendar" ? "종일" : "");
    const when = [mdStr, tmStr].filter(Boolean).join(" ");
    return {
      isShell: false,
      target: p.target,
      when,
      title: p.title,
    };
  }, [cmdText, mode]);

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        background: "rgba(20,22,26,0.84)",
        border: "1px solid rgba(255,255,255,0.07)",
        borderRadius: 16,
        boxShadow: "0 12px 32px rgba(0,0,0,0.35)",
        WebkitBackdropFilter: "blur(20px)",
        backdropFilter: "blur(20px)",
        padding: "13px 16px",
        overflow: "hidden",
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap');
        @import url('https://cdn.jsdelivr.net/npm/galmuri/dist/galmuri.css');
        @keyframes r770tm-blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
        @keyframes r770tm-pulse { 0%, 100% { opacity: 0.35; } 50% { opacity: 1; } }
        @keyframes r770tm-scan { 0% { transform: translateX(-100%); } 100% { transform: translateX(350%); } }
        .r770tm-sync:hover { color: #ffffff !important; }
        .r770tm-open { cursor: pointer; }
        .r770tm-open:hover { color: #ffffff !important; }
        .r770tm-mode { cursor: pointer; }
        .r770tm-mode:hover { color: #ffffff !important; border-color: rgba(255,255,255,0.25) !important; }
        .r770tm-chip { cursor: pointer; transition: color 120ms ease, border-color 120ms ease, background 120ms ease; }
        .r770tm-chip:hover { color: #ffffff !important; border-color: rgba(74,222,128,0.45) !important; background: rgba(74,222,128,0.08) !important; }
        .r770tm-line:hover { background: rgba(255,255,255,0.03); }
        .r770tm-inp:focus { outline: none; }
      `}</style>

      {/* 오른쪽 위 모서리 : ● sync */}
      <span
        onClick={doSync}
        title="새로고침"
        className="r770tm-sync"
        style={{
          position: "absolute",
          top: 13,
          right: 16,
          height: 16,
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
          fontSize: 11.5,
          lineHeight: "16px",
          letterSpacing: 0.2,
          color: syncFlash ? STRONG : GRAY,
          cursor: "pointer",
          transition: "color 120ms ease",
          zIndex: 2,
        }}
      >
        <span
          style={{
            width: 6,
            height: 6,
            borderRadius: "50%",
            background: GREEN,
            boxShadow: syncFlash ? `0 0 6px ${GREEN}` : "none",
            opacity: syncFlash ? 1 : 0.9,
          }}
        />
        sync
      </span>

      {/* 헤더 */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 7,
          height: 15,
          paddingRight: 48,
        }}
      >
        <span
          onClick={openTerminal}
          className="r770tm-open"
          title="Terminal 앱 열기"
          style={{ fontSize: 10, color: GRAY, letterSpacing: 0.2 }}
        >
          term
        </span>
        <span
          onClick={openTerminal}
          className="r770tm-open"
          title="Terminal 앱 열기"
          style={{ fontSize: 12, color: STRONG, letterSpacing: 1, fontWeight: 600 }}
        >
          ZSH
        </span>
        <span
          onClick={cycleMode}
          className="r770tm-mode"
          title="모드 전환 (auto / sh / ai)"
          style={{
            fontSize: 9,
            lineHeight: "12px",
            padding: "0 5px",
            borderRadius: 4,
            border: "1px solid rgba(255,255,255,0.12)",
            color: mode === "ai" ? GREEN : mode === "sh" ? WARN : META,
            marginLeft: 2,
          }}
        >
          {mode}
        </span>
        <span
          style={{
            fontSize: 10,
            color: DIM,
            marginLeft: 2,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {busy ? "processing..." : term.host}
        </span>
      </div>

      {/* 히스토리 / 프로세스 로그 */}
      <div
        ref={bodyRef}
        onClick={focusInput}
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          marginTop: 8,
          marginBottom: 6,
          overflowY: "auto",
          cursor: "text",
          WebkitMaskImage: "linear-gradient(to bottom, transparent 0px, black 16px)",
          maskImage: "linear-gradient(to bottom, transparent 0px, black 16px)",
        }}
      >
        <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 3 }}>
          {displayLines.length === 0 ? (
            <div style={{ fontSize: 10.5, color: DIM }}>ready</div>
          ) : (
            displayLines.map((ln, idx) => (
              <div
                key={`${idx}-${ln.text.slice(0, 10)}`}
                className="r770tm-line"
                onClick={(e) => {
                  if (ln.tag === "$" || ln.tag === ">" || ln.tag === "❯") {
                    e.stopPropagation();
                    setCmdText(ln.text);
                    focusInput();
                  }
                }}
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 6,
                  fontSize: 10.5,
                  lineHeight: "14px",
                  minWidth: 0,
                  borderRadius: 3,
                  padding: "0 2px",
                  cursor: ln.tag === "$" || ln.tag === ">" || ln.tag === "❯" ? "pointer" : "text",
                }}
              >
                <span
                  style={{
                    flex: "0 0 auto",
                    color: ln.tagColor || GREEN,
                    fontSize: 10,
                    minWidth: ln.tag.length > 1 ? 36 : 10,
                  }}
                >
                  {ln.tag}
                </span>
                <span
                  style={{
                    flex: 1,
                    minWidth: 0,
                    color: ln.textColor || TITLE,
                    whiteSpace: "pre-wrap",
                    wordBreak: "break-all",
                  }}
                >
                  {ln.text}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 인터렉티브 프로세싱 · 실시간 파싱 · 퀵 액션 바 */}
      <div
        style={{
          position: "relative",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          height: 22,
          padding: "3px 0 4px 0",
          borderTop: "1px solid rgba(255,255,255,0.06)",
          overflow: "hidden",
        }}
      >
        {busy ? (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "30%",
              height: 1,
              background: `linear-gradient(90deg, transparent, ${GREEN}, transparent)`,
              animation: "r770tm-scan 1.1s linear infinite",
            }}
          />
        ) : null}

        <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 6, fontSize: 10, lineHeight: "14px" }}>
          <span
            style={{
              width: 5,
              height: 5,
              borderRadius: "50%",
              flex: "0 0 auto",
              background: busy ? GREEN : livePreview ? (livePreview.isShell ? WARN : GREEN) : "rgba(74,222,128,0.55)",
              animation: busy ? "r770tm-pulse 0.7s ease-in-out infinite" : "none",
            }}
          />
          {busy ? (
            <span style={{ color: GREEN, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {`processing · ${mode === "sh" ? "zsh exec" : "tokenize → dispatch"}`}
            </span>
          ) : livePreview ? (
            livePreview.isShell ? (
              <span style={{ color: WARN, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {livePreview.text}
              </span>
            ) : (
              <span style={{ color: META, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                <span style={{ color: GREEN }}>{livePreview.target}</span>
                <span style={{ color: DIM }}> · </span>
                <span style={{ color: TITLE }}>{livePreview.when}</span>
                <span style={{ color: DIM }}> · </span>
                <span style={{ color: STRONG }}>{`"${livePreview.title}"`}</span>
              </span>
            )
          ) : (
            <span style={{ color: DIM, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {`pipeline ready · ${mode} · click log to reuse`}
            </span>
          )}
        </div>
      </div>

      {/* 하단 입력 프롬프트 */}
      <div
        onClick={focusInput}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 5,
          fontSize: 10.5,
          lineHeight: "15px",
          paddingTop: 6,
          borderTop: "1px solid rgba(255,255,255,0.06)",
          cursor: "text",
        }}
      >
        <span style={{ flex: "0 0 auto", color: GRAY }}>{`${term.host} ~ %`}</span>
        <div style={{ position: "relative", flex: 1, minWidth: 0, display: "flex", alignItems: "center" }}>
          <input
            ref={inputRef}
            className="r770tm-inp"
            type="text"
            value={cmdText}
            onChange={(e) => setCmdText(e.target.value)}
            onKeyDown={onKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            spellCheck={false}
            autoComplete="off"
            style={{
              width: "100%",
              background: "transparent",
              border: "none",
              color: STRONG,
              fontFamily: "inherit",
              fontSize: 10.5,
              lineHeight: "15px",
              padding: 0,
              margin: 0,
              caretColor: GREEN,
              userSelect: "text",
              WebkitUserSelect: "text",
            }}
          />
          {!focused && !cmdText ? (
            <span
              style={{
                position: "absolute",
                left: 0,
                width: 2,
                height: 12,
                background: GREEN,
                pointerEvents: "none",
                animation: "r770tm-blink 1.1s steps(1) infinite",
              }}
            />
          ) : null}
        </div>
        {busy ? <span style={{ fontSize: 9.5, color: GREEN }}>run</span> : null}
      </div>
    </div>
  );
};

export const render = (props) => <TileTerm {...props} />;
