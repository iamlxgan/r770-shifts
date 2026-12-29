import { React, run } from "uebersicht";

/* ══════════════════════════════════════════════════════════════════════
   r770 — TERMINAL / MINIMAL RESET
   Pure macOS Terminal window. top: 24px · left: 24px · 460 × 740px
   ① title bar   — traffic lights · `<user> — -zsh`
   ② week strip  — `TUE 12/29 · S 27 M 28 T 29 W 30 T 31 F 1 S 2` (click = open Calendar.app)
   ③ scrollback  — `Last login: … on console` + plain command lines (no cards, no boxes)
   ④ prompt      — `<user>@<host> ~ % ` + input + blinking block cursor
   Routing: 일정 추가 / 미리알림 추가 / 일정·할일 조회 / 최근 파일 / 파일 찾기 /
            시스템 제어(다크모드·볼륨·밝기·와이파이·앱) / 셸 / 그 외 전부 `claude -p`
   ══════════════════════════════════════════════════════════════════════ */

export const command = `
HOST="$(scutil --get LocalHostName 2>/dev/null || hostname -s 2>/dev/null)"
[ -z "$HOST" ] && HOST="mac"
USR="$(whoami 2>/dev/null)"
[ -z "$USR" ] && USR="mac"
CLAUDE_BIN=""
for c in "$HOME/.local/bin/claude" "/opt/homebrew/bin/claude" "/usr/local/bin/claude"; do
  if [ -x "$c" ]; then CLAUDE_BIN="$c"; break; fi
done
[ -z "$CLAUDE_BIN" ] && CLAUDE_BIN="$(command -v claude 2>/dev/null)"
if [ -n "$CLAUDE_BIN" ]; then CLAUDE_OK=true; else CLAUDE_OK=false; fi
printf '{"host":"%s","user":"%s","claude":%s,"claudePath":"%s"}' "$HOST" "$USR" "$CLAUDE_OK" "$CLAUDE_BIN"
`;

export const refreshFrequency = 300000;

export const className = `
  position: fixed;
  top: 24px;
  left: 24px;
  width: 460px;
  height: 740px;
  max-height: calc(100vh - 110px);
  box-sizing: border-box;
  transform: translateZ(0);
  -webkit-transform: translateZ(0);
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  font-family: "SF Mono", Menlo, Monaco, "Apple SD Gothic Neo", "Noto Sans Mono CJK KR", monospace;
  color: #D6D8DE;
  letter-spacing: 0;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

/* ── 상수 ─────────────────────────────────────────────────────────────── */

const MONO = '"SF Mono", Menlo, Monaco, "Apple SD Gothic Neo", "Noto Sans Mono CJK KR", monospace';
const C = {
  text: "#D6D8DE",
  bright: "#F3F4F6",
  dim: "#8B8F98",
  faint: "rgba(156,163,175,0.55)",
  green: "#7EE787",
  blue: "#7CB7FF",
  cyan: "#67E8F9",
  red: "#FF6B61",
  amber: "#F8CC6A",
};
const TONE = {
  body: C.text,
  dim: C.dim,
  faint: C.faint,
  strong: C.bright,
  ok: C.green,
  err: C.red,
  cyan: C.cyan,
  amber: C.amber,
};
const SPIN = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
const DOW_KO = ["일", "월", "화", "수", "목", "금", "토"];
const DOW_1 = ["S", "M", "T", "W", "T", "F", "S"];
const DOW_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MON_EN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/* ── 유틸 ─────────────────────────────────────────────────────────────── */

const pad = (n) => String(n).padStart(2, "0");
const escSingle = (s) => String(s || "").replace(/'/g, "'\\''");
const runOut = (res) => {
  if (typeof res === "string") return res;
  if (res && typeof res.output === "string") return res.output;
  return "";
};
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const md = (d) => `${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
const mdOf = (key) => `${key.slice(5, 7)}/${key.slice(8, 10)}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const fmtMs = (ms) => (ms < 1000 ? `${Math.max(0, Math.round(ms))}ms` : `${(ms / 1000).toFixed(1)}s`);
const dot = (bg) => ({ display: "block", width: 12, height: 12, borderRadius: 999, background: bg, boxShadow: "inset 0 0 0 0.5px rgba(0,0,0,0.28)" });

function fmtLogin(d) {
  return `${DOW_EN[d.getDay()]} ${MON_EN[d.getMonth()]} ${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function parseBoot(out) {
  const s = String(out || "").trim();
  try {
    const j = JSON.parse(s.split("\n")[0]);
    return { host: j.host || "mac", user: j.user || "mac", claude: !!j.claude, claudePath: j.claudePath || "" };
  } catch (e) {
    return { host: "mac", user: "mac", claude: false, claudePath: "" };
  }
}

/* ── 날짜 클릭 → Apple Calendar.app ───────────────────────────────────── */

function openCalendarAt(d) {
  const lines = [
    "set d to current date",
    "set day of d to 1",
    `set year of d to ${d.getFullYear()}`,
    `set month of d to ${d.getMonth() + 1}`,
    `set day of d to ${d.getDate()}`,
    "set time of d to 9 * 3600",
    'tell application "Calendar" to activate',
    'tell application "Calendar" to view calendar at d',
  ];
  const cmd = `(osascript ${lines.map((l) => `-e '${escSingle(l)}'`).join(" ")} >/dev/null 2>&1) || open -a Calendar`;
  try {
    Promise.resolve().then(() => run(cmd)).catch(() => {});
  } catch (e) {}
}

/* ── 일정 · 미리알림 추가 ─────────────────────────────────────────────── */

function targetOf(kind, scope) {
  if (kind === "reminder") return scope === "personal" ? "To Do Personal" : "To Do";
  return scope === "personal" ? "개인 일정" : "가족 일정";
}

function whenLabel(p) {
  if (!p.date) return p.time || "";
  const d = new Date(`${p.date}T00:00:00`);
  const dow = isNaN(d.getTime()) ? "" : ` (${DOW_KO[d.getDay()]})`;
  return `${mdOf(p.date)}${dow}${p.time ? ` ${p.time}` : p.kind === "calendar" ? " All Day" : ""}`;
}

function parseNaturalEntry(raw) {
  let s = String(raw || "").trim();
  const now = new Date();
  const yNow = now.getFullYear();
  const base = new Date(yNow, now.getMonth(), now.getDate());
  const fixYear = (m, d) => {
    const c = new Date(yNow, m - 1, d);
    return (base - c) / 86400000 > 45 ? yNow + 1 : yNow;
  };

  let kind = "calendar";
  let scope = "personal";
  let date = "";
  let time = "";

  // 1) 슬래시 문법: "개인 / 1219 / 0945 / 치과"
  if (s.includes("/") && s.split("/").length >= 3 && !/(^|\s)\d{1,2}\s*\/\s*\d{1,2}(\s|$)/.test(s)) {
    const parts = s.split("/").map((x) => x.trim()).filter(Boolean);
    const titleParts = [];
    for (const p of parts) {
      if (/^(개인|personal|내|혼자)$/i.test(p)) { scope = "personal"; continue; }
      if (/^(가족|family|우리|해인)$/i.test(p)) { scope = "family"; continue; }
      if (/^(투두|미리\s*알림|todo|할일|rem)$/i.test(p)) { kind = "reminder"; continue; }
      if (/^\d{4}$/.test(p)) {
        const a = parseInt(p.slice(0, 2), 10);
        const b = parseInt(p.slice(2, 4), 10);
        if (!date && a >= 1 && a <= 12 && b >= 1 && b <= 31) { date = `${fixYear(a, b)}-${pad(a)}-${pad(b)}`; continue; }
        if (!time && a <= 23 && b <= 59) { time = `${pad(a)}:${pad(b)}`; continue; }
      }
      const mSep = /^(\d{1,2})[./-](\d{1,2})$/.exec(p);
      if (!date && mSep) { date = `${fixYear(+mSep[1], +mSep[2])}-${pad(+mSep[1])}-${pad(+mSep[2])}`; continue; }
      const tSep = /^(\d{1,2}):(\d{2})$/.exec(p);
      if (!time && tSep) { time = `${pad(+tSep[1])}:${tSep[2]}`; continue; }
      titleParts.push(p);
    }
    if (titleParts.length) {
      return { kind, scope, date, time, title: titleParts.join(" "), target: targetOf(kind, scope) };
    }
  }

  // 2) 자연어: 미리알림 / 가족·개인
  if (/(투두|할\s*일|할일|미리\s*알림|미리알림|todo|to-do|리마인더|reminder)/i.test(s)) {
    kind = "reminder";
    s = s.replace(/(투두|미리\s*알림|미리알림|todo|to-do|리마인더|reminder)/gi, " ");
  } else if (/(사기|사야|챙기기|챙겨)/.test(s)) {
    kind = "reminder";
  }

  if (/(가족\s*일정|가족|family)/i.test(s)) {
    scope = "family";
    s = s.replace(/(가족\s*일정|가족|family)/gi, " ");
  } else if (/(개인\s*일정|개인|personal)/i.test(s)) {
    scope = "personal";
    s = s.replace(/(개인\s*일정|개인|personal)/gi, " ");
  }

  // 3) 날짜
  const mFull = s.match(/(\d{4})[./-](\d{1,2})[./-](\d{1,2})/);
  const mMD = s.match(/(\d{1,2})[./](\d{1,2})/);
  const mKor = s.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
  if (mFull) {
    date = `${mFull[1]}-${pad(+mFull[2])}-${pad(+mFull[3])}`;
    s = s.replace(mFull[0], " ");
  } else if (mMD) {
    date = `${fixYear(+mMD[1], +mMD[2])}-${pad(+mMD[1])}-${pad(+mMD[2])}`;
    s = s.replace(mMD[0], " ");
  } else if (mKor) {
    date = `${fixYear(+mKor[1], +mKor[2])}-${pad(+mKor[1])}-${pad(+mKor[2])}`;
    s = s.replace(mKor[0], " ");
  } else {
    const wd = /(?:(다음\s*주|담주|다음주|이번\s*주|이번주)\s*)?(월|화|수|목|금|토|일)요일/.exec(s);
    if (wd) {
      const idx = DOW_KO.indexOf(wd[2]);
      if (wd[1] && /(다음|담)/.test(wd[1])) {
        const nextSun = addDays(base, -base.getDay() + 7);
        date = ymd(addDays(nextSun, idx));
      } else {
        date = ymd(addDays(base, (idx - base.getDay() + 7) % 7));
      }
      s = s.replace(wd[0], " ");
    } else if (/글피/.test(s)) {
      date = ymd(addDays(base, 3));
      s = s.replace(/글피/, " ");
    } else if (/모레/.test(s)) {
      date = ymd(addDays(base, 2));
      s = s.replace(/모레/, " ");
    } else if (/내일/.test(s)) {
      date = ymd(addDays(base, 1));
      s = s.replace(/내일/, " ");
    } else if (/오늘/.test(s)) {
      date = ymd(base);
      s = s.replace(/오늘/, " ");
    }
  }

  // 4) 시간 — 오전/오후 표기가 없는 1~7시는 오후로 본다 (3시 → 15:00)
  const mCol = s.match(/(오전|오후|아침|저녁|밤|새벽|am|pm)?\s*(\d{1,2}):(\d{2})/i);
  const mSi = s.match(/(오전|오후|아침|저녁|밤|새벽)?\s*(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분|\s*(반))?/);
  if (mCol) {
    let hh = parseInt(mCol[2], 10);
    const mm = parseInt(mCol[3], 10);
    const ap = (mCol[1] || "").toLowerCase();
    if (/(오후|저녁|밤|pm)/.test(ap) && hh < 12) hh += 12;
    if (/(오전|아침|새벽|am)/.test(ap) && hh === 12) hh = 0;
    if (!ap && hh >= 1 && hh <= 7) hh += 12;
    time = `${pad(hh)}:${pad(mm)}`;
    s = s.replace(mCol[0], " ");
  } else if (mSi) {
    let hh = parseInt(mSi[2], 10);
    const mm = mSi[4] ? 30 : mSi[3] ? parseInt(mSi[3], 10) : 0;
    const ap = mSi[1] || "";
    if (/(오후|저녁|밤)/.test(ap) && hh < 12) hh += 12;
    if (/(오전|아침|새벽)/.test(ap) && hh === 12) hh = 0;
    if (!ap && hh >= 1 && hh <= 7) hh += 12;
    time = `${pad(hh)}:${pad(mm)}`;
    s = s.replace(mSi[0], " ");
  }

  // 5) 4자리 토큰 (1219, 0945)
  s = s.replace(/(^|\s)(\d{4})(?=\s|$)/g, (full, pre, num) => {
    const a = parseInt(num.slice(0, 2), 10);
    const b = parseInt(num.slice(2, 4), 10);
    if (!date && a >= 1 && a <= 12 && b >= 1 && b <= 31) { date = `${fixYear(a, b)}-${pad(a)}-${pad(b)}`; return pre; }
    if (!time && a <= 23 && b <= 59) { time = `${pad(a)}:${pad(b)}`; return pre; }
    return full;
  });

  if (!date && kind === "calendar") date = ymd(base);

  let title = s
    .replace(/(추가해\s*줘|추가\s*해\s*줘|추가해|추가|등록해\s*줘|등록해|등록|저장해\s*줘|저장해|저장|넣어\s*줘|넣어|넣기|잡아\s*줘|잡아|만들어\s*줘|만들어|만들기|기록해\s*줘|기록해|기록|알림해\s*줘|알림해|챙겨\s*줘|챙겨)/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(에|으로|로)\s+/, "")
    .trim();
  if (!title) title = String(raw || "").trim();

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
  const cmd = `cat > /tmp/r770-term-add.applescript <<'R770SCPT'\n${script}\nR770SCPT\nosascript /tmp/r770-term-add.applescript '${escSingle(p.title)}' '${escSingle(p.date || "")}' '${escSingle(p.time || "")}' '${p.kind === "calendar" ? "cal" : "rem"}' '${escSingle(p.target || "")}' 2>&1`;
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

/* ── 맥 시스템 제어 ───────────────────────────────────────────────────── */

function parseSystem(s) {
  if (/(다크\s*모드|라이트\s*모드|다크모드|라이트모드|dark\s*mode|light\s*mode)/i.test(s)) {
    if (/(토글|전환|반전|toggle|바꿔|스위치)/i.test(s)) return { kind: "darkmode_toggle", label: "appearance = toggle", target: "Appearance" };
    const off = /(꺼|꺼줘|끄|끄기|해제|off|disable|false)/i.test(s);
    const isDark = /(다크|dark)/i.test(s);
    const isLight = /(라이트|light)/i.test(s);
    let dark = isDark;
    if (isDark && off) dark = false;
    else if (isLight && off) dark = true;
    else if (isLight && !isDark) dark = false;
    return { kind: "darkmode", dark, label: `appearance = ${dark ? "dark" : "light"}`, target: "Appearance" };
  }
  if (/(음소거|뮤트|mute)/i.test(s) || /(소리|음량|볼륨)\s*(꺼|꺼줘|끄|끄기|off|켜|켜줘|켜기|on)/i.test(s)) {
    const off = /(해제|풀|unmute|without)/i.test(s) || /(소리|음량|볼륨)\s*(켜|켜줘|켜기|on)/i.test(s);
    return { kind: "mute", muted: !off, label: off ? "audio = unmuted" : "audio = muted", target: "CoreAudio" };
  }
  if (/(볼륨|소리|음량|volume)/i.test(s)) {
    const m = s.match(/(\d{1,3})/);
    if (m) {
      const pct = Math.max(0, Math.min(100, parseInt(m[1], 10)));
      return { kind: "volume", pct, label: `volume = ${pct}%`, target: "CoreAudio" };
    }
    if (/(올려|올리|키워|키우|높여|높이|크게|up)/i.test(s)) return { kind: "volume_rel", dir: "up", step: 10, label: "volume +10", target: "CoreAudio" };
    if (/(줄여|줄여줘|내려|내리|낮춰|낮추|작게|down)/i.test(s)) return { kind: "volume_rel", dir: "down", step: 10, label: "volume -10", target: "CoreAudio" };
  }
  if (/(밝기|brightness)/i.test(s)) {
    const m = s.match(/(\d{1,3})\s*%?/);
    if (m) {
      const pct = Math.max(0, Math.min(100, parseInt(m[1], 10)));
      return { kind: "brightness", pct, label: `brightness = ${pct}%`, target: "Display" };
    }
    if (/(최대|가장\s*밝|풀)/i.test(s)) return { kind: "brightness", pct: 100, label: "brightness = 100%", target: "Display" };
    if (/(최소|가장\s*어둡)/i.test(s)) return { kind: "brightness", pct: 20, label: "brightness = 20%", target: "Display" };
    if (/(반|중간)/i.test(s)) return { kind: "brightness", pct: 50, label: "brightness = 50%", target: "Display" };
    if (/(올려|올리|높여|높이|밝게|밝아|키워|up)/i.test(s)) return { kind: "brightness_rel", dir: "up", step: 4, label: "brightness +4", target: "Display" };
    if (/(낮춰|낮추|줄여|내려|내리|어둡게|어둡|down)/i.test(s)) return { kind: "brightness_rel", dir: "down", step: 4, label: "brightness -4", target: "Display" };
  }
  if (/(화면\s*꺼|화면\s*잠금|디스플레이\s*꺼|display\s*sleep)/i.test(s)) {
    return { kind: "displaysleep", label: "display sleep", target: "PowerMgmt" };
  }
  if (/(와이파이|wifi|wi-fi)/i.test(s)) {
    const off = /(꺼|꺼줘|끄|끄기|끊|off|disable)/i.test(s);
    const on = /(켜|켜줘|켜기|on|enable)/i.test(s);
    if (on || off) {
      const isOn = on && !off;
      return { kind: "wifi", on: isOn, label: `wifi = ${isOn ? "on" : "off"}`, target: "Network" };
    }
  }
  const mApp = s.match(/^(.+?)\s*(?:앱)?\s*(켜줘|켜|열어줘|열어|실행해줘|실행|실행시켜줘|실행시켜|틀어줘|틀어|띄워줘|띄워|꺼줘|꺼|닫아줘|닫아|종료해줘|종료|종료시켜줘)$/);
  if (mApp) {
    const rawName = mApp[1].replace(/^(맥북|맥)\s*/, "").trim();
    const verb = mApp[2];
    const isClose = /(꺼|닫|종료)/.test(verb);
    const key = rawName.toLowerCase();
    const urls = { 유튜브: "https://www.youtube.com", 네이버: "https://www.naver.com", 구글: "https://www.google.com", 지메일: "https://mail.google.com", 깃허브: "https://github.com" };
    const apps = {
      사파리: "Safari", safari: "Safari", 크롬: "Google Chrome", chrome: "Google Chrome",
      카톡: "KakaoTalk", 카카오톡: "KakaoTalk", 슬랙: "Slack", slack: "Slack", 노션: "Notion", notion: "Notion",
      캘린더: "Calendar", 달력: "Calendar", 미리알림: "Reminders", 리마인더: "Reminders",
      메모: "Notes", 노트: "Notes", 음악: "Music", 애플뮤직: "Music", 터미널: "Terminal",
      파인더: "Finder", 설정: "System Settings", 환경설정: "System Settings", 피클: "Pickle",
      메일: "Mail", 사진: "Photos", 코드: "Visual Studio Code", vscode: "Visual Studio Code",
    };
    if (!isClose && urls[key]) return { kind: "url", url: urls[key], label: `open ${urls[key]}`, target: "Browser" };
    const appName = apps[key] || rawName;
    if (appName && appName.length <= 30) {
      return { kind: isClose ? "app_quit" : "app_open", app: appName, label: `${isClose ? "quit" : "open"} "${appName}"`, target: "LaunchServices" };
    }
  }
  return null;
}

function execSystem(act) {
  let sh = "";
  if (act.kind === "darkmode") {
    sh = `osascript -e 'tell application "System Events" to tell appearance preferences to set dark mode to ${act.dark ? "true" : "false"}' >/dev/null 2>&1 && echo ok:done`;
  } else if (act.kind === "darkmode_toggle") {
    sh = `osascript -e 'tell application "System Events" to tell appearance preferences to set dark mode to (not dark mode)' >/dev/null 2>&1 && echo ok:done`;
  } else if (act.kind === "volume") {
    sh = `osascript -e 'set volume output volume ${act.pct}' >/dev/null 2>&1 && echo ok:done`;
  } else if (act.kind === "volume_rel") {
    sh = `osascript -e 'set volume output volume ((output volume of (get volume settings)) ${act.dir === "up" ? "+" : "-"} ${act.step})' >/dev/null 2>&1 && echo ok:done`;
  } else if (act.kind === "mute") {
    sh = `osascript -e 'set volume ${act.muted ? "with" : "without"} output muted' >/dev/null 2>&1 && echo ok:done`;
  } else if (act.kind === "brightness") {
    const frac = (act.pct / 100).toFixed(2);
    const steps = Math.round((act.pct / 100) * 16);
    sh =
      `if command -v brightness >/dev/null 2>&1; then brightness ${frac} >/dev/null 2>&1 && echo ok:done; ` +
      `else osascript -e 'tell application "System Events" to repeat 16 times' -e 'key code 145' -e 'end repeat' ` +
      (steps > 0 ? `-e 'tell application "System Events" to repeat ${steps} times' -e 'key code 144' -e 'end repeat' ` : "") +
      `>/dev/null 2>&1 && echo ok:done; fi`;
  } else if (act.kind === "brightness_rel") {
    const key = act.dir === "up" ? 144 : 145;
    sh = `osascript -e 'tell application "System Events" to repeat ${act.step || 4} times' -e 'key code ${key}' -e 'end repeat' >/dev/null 2>&1 && echo ok:done`;
  } else if (act.kind === "displaysleep") {
    sh = `pmset displaysleepnow >/dev/null 2>&1 && echo ok:done`;
  } else if (act.kind === "wifi") {
    sh = `networksetup -setairportpower en0 ${act.on ? "on" : "off"} >/dev/null 2>&1 && echo ok:done`;
  } else if (act.kind === "app_open") {
    sh = `open -a '${escSingle(act.app)}' >/dev/null 2>&1 && echo ok:done`;
  } else if (act.kind === "app_quit") {
    const a = String(act.app || "").replace(/"/g, '\\"');
    sh = `osascript -e 'tell application "${a}" to quit' >/dev/null 2>&1 && echo ok:done`;
  } else if (act.kind === "url") {
    sh = `open '${escSingle(act.url)}' >/dev/null 2>&1 && echo ok:done`;
  }
  if (!sh) return Promise.resolve({ ok: false, err: "unsupported control" });
  return Promise.resolve()
    .then(() => run(sh))
    .then((res) => {
      const out = runOut(res).trim();
      const ok = out.indexOf("ok:") >= 0;
      return { ok, err: ok ? "" : out.slice(0, 120) || "command failed" };
    })
    .catch((e) => ({ ok: false, err: String((e && e.message) || e) }));
}

/* ── 셸 ──────────────────────────────────────────────────────────────── */

const SHELL_CMDS = new Set([
  "ls", "cd", "pwd", "cat", "echo", "printf", "git", "gh", "curl", "wget", "brew", "open",
  "killall", "pkill", "ps", "top", "htop", "df", "du", "python", "python3", "node", "npm", "npx",
  "bun", "rm", "mv", "cp", "mkdir", "rmdir", "touch", "chmod", "chown", "ln", "grep", "rg",
  "find", "fd", "sed", "awk", "head", "tail", "wc", "sort", "which", "whoami", "hostname",
  "uname", "uptime", "date", "cal", "osascript", "pbcopy", "pbpaste", "defaults", "launchctl",
  "zsh", "bash", "env", "export", "alias", "history", "ping", "ifconfig", "lsof", "mdfind",
  "man", "sudo", "tar", "zip", "unzip", "ssh",
]);

function isShellInput(raw) {
  const s = String(raw || "").trim();
  if (!s) return false;
  if (/^[$!]\s*/.test(s)) return true;
  if ((/[|;&]/.test(s) || />/.test(s)) && !/[가-힣]/.test(s)) return true;
  const first = s.split(/\s+/)[0];
  if (!/^[A-Za-z0-9_./~-]+$/.test(first)) return false;
  return SHELL_CMDS.has(first);
}

function execShell(raw) {
  const shCmd = String(raw || "").replace(/^[$!]\s*/, "");
  const escaped = escSingle(shCmd);
  const cmd = `printf ': %s:0;%s\\n' "$(date +%s)" '${escaped}' >> ~/.zsh_history 2>/dev/null; __o=$(/bin/zsh -l -c '${escaped}' 2>&1); __rc=$?; printf '%s\\n__R770RC__%s\\n' "$__o" "$__rc"`;
  return Promise.resolve()
    .then(() => run(cmd))
    .then((res) => {
      const rawLines = runOut(res).split(/\r?\n/);
      let rc = 0;
      if (rawLines.length && /^__R770RC__\d+$/.test(rawLines[rawLines.length - 1].trim())) {
        rc = parseInt(rawLines.pop().trim().slice(10), 10);
      }
      while (rawLines.length && rawLines[rawLines.length - 1] === "") rawLines.pop();
      const lines = rawLines.slice(0, 24).map((t) => ({ t, tone: "body" }));
      if (rawLines.length > 24) lines.push({ t: `… ${rawLines.length - 24} more lines`, tone: "dim" });
      lines.push({ t: `${rc === 0 ? "✓" : "✗"} exit ${rc}`, tone: rc === 0 ? "ok" : "err" });
      return lines;
    })
    .catch((e) => [{ t: `✗ ${String((e && e.message) || e)}`, tone: "err" }]);
}

/* ── 일정 조회 (Calendar.app) ─────────────────────────────────────────── */

function resolveAgenda(raw, now) {
  const s = String(raw || "");
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const mkDay = (d) => ({
    start: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(),
    end: new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(),
    label: `${md(d)} (${DOW_KO[d.getDay()]})`,
    multi: false,
  });

  const weekWord = /다다음\s*주/.test(s) ? 2 : /(다음\s*주|담주|다음주)/.test(s) ? 1 : /(이번\s*주|이번주|금주)/.test(s) ? 0 : null;
  if (weekWord !== null) {
    const sunday = addDays(base, -base.getDay() + weekWord * 7);
    const wd = /(일|월|화|수|목|금|토)요일/.exec(s);
    if (wd) return mkDay(addDays(sunday, DOW_KO.indexOf(wd[1])));
    return {
      start: new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate()).getTime(),
      end: new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + 7).getTime(),
      label: weekWord === 0 ? "이번 주" : weekWord === 1 ? "다음 주" : "다다음 주",
      multi: true,
    };
  }
  const wd = /(일|월|화|수|목|금|토)요일/.exec(s);
  if (wd) {
    const idx = DOW_KO.indexOf(wd[1]);
    return mkDay(addDays(base, (idx - base.getDay() + 7) % 7));
  }
  let m = /(\d{4})[./-](\d{1,2})[./-](\d{1,2})/.exec(s);
  if (m) return mkDay(new Date(+m[1], +m[2] - 1, +m[3]));
  m = /(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(s);
  if (m) {
    let d = new Date(now.getFullYear(), +m[1] - 1, +m[2]);
    if (d < base) d = new Date(now.getFullYear() + 1, +m[1] - 1, +m[2]);
    return mkDay(d);
  }
  m = /(\d{1,2})\s*[./]\s*(\d{1,2})/.exec(s);
  if (m) {
    let d = new Date(now.getFullYear(), +m[1] - 1, +m[2]);
    if (d < base) d = new Date(now.getFullYear() + 1, +m[1] - 1, +m[2]);
    return mkDay(d);
  }
  if (/글피/.test(s)) return mkDay(addDays(base, 3));
  if (/모레/.test(s)) return mkDay(addDays(base, 2));
  if (/내일/.test(s)) return mkDay(addDays(base, 1));
  if (/(이번\s*달|이번달)/.test(s)) {
    return {
      start: new Date(now.getFullYear(), now.getMonth(), 1).getTime(),
      end: new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime(),
      label: "이번 달",
      multi: true,
    };
  }
  return mkDay(base);
}

function fetchAgenda(startMs, endMs) {
  const js = [
    "function run(argv) {",
    "  var lo = Number(argv[0]), hi = Number(argv[1]);",
    "  var out = [];",
    "  try {",
    "    var app = Application('Calendar');",
    "    var cals = app.calendars();",
    "    for (var i = 0; i < cals.length; i++) {",
    "      var c = cals[i], nm = '';",
    "      try { nm = String(c.name()); } catch (e) { continue; }",
    "      if (nm.indexOf('근무') >= 0) continue;",
    "      if (nm.indexOf('개인') < 0 && nm.indexOf('가족') < 0) continue;",
    "      var k = nm.indexOf('가족') >= 0 ? 'family' : 'personal';",
    "      var evs = null;",
    "      try { evs = c.events.whose({ startDate: { _greaterThanEquals: new Date(lo - 86400000) } })(); } catch (e1) { evs = null; }",
    "      if (evs) {",
    "        var pick = [];",
    "        for (var v = 0; v < evs.length; v++) {",
    "          var sd = null;",
    "          try { sd = evs[v].startDate(); } catch (e2) { continue; }",
    "          if (sd && sd.getTime() < hi) pick.push(evs[v]);",
    "        }",
    "        evs = pick;",
    "      } else {",
    "        try { evs = c.events(); } catch (e3) { continue; }",
    "      }",
    "      for (var j = 0; j < evs.length && j < 300; j++) {",
    "        var ev = evs[j], st = null, en = null, tt = '', ad = false;",
    "        try { st = ev.startDate(); } catch (e4) { continue; }",
    "        try { en = ev.endDate(); } catch (e5) { en = null; }",
    "        try { tt = String(ev.summary()); } catch (e6) { tt = ''; }",
    "        try { ad = (ev.alldayEvent() === true); } catch (e7) { ad = false; }",
    "        if (!st || !tt) continue;",
    "        var s = st.getTime(), e = en ? en.getTime() : s + 3600000;",
    "        if (e <= lo || s >= hi) continue;",
    "        out.push({ t: tt, s: s, e: e, a: ad, k: k });",
    "      }",
    "    }",
    "  } catch (e) {}",
    "  out.sort(function (a, b) { return a.s - b.s; });",
    "  return JSON.stringify(out);",
    "}",
  ].join("\n");
  const cmd = `osascript -l JavaScript -e '${escSingle(js)}' '${Number(startMs)}' '${Number(endMs)}' 2>/dev/null`;
  return Promise.resolve()
    .then(() => run(cmd))
    .then((res) => {
      try {
        const arr = JSON.parse(runOut(res).trim());
        return Array.isArray(arr) ? arr : [];
      } catch (e) {
        return [];
      }
    })
    .catch(() => []);
}

function formatEvent(ev) {
  const d = new Date(ev.s);
  const time = ev.a ? "All Day" : `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const tag = ev.k === "family" ? "가족" : "개인";
  return {
    parts: [
      { t: time.padEnd(8, " "), tone: "dim" },
      { t: ` ${ev.t}`, tone: "body" },
      { t: `  ${tag}`, tone: "faint" },
    ],
  };
}

function execAgenda(raw) {
  const q = resolveAgenda(raw, new Date());
  return fetchAgenda(q.start, q.end).then((evs) => {
    if (!evs.length) return [{ t: `${q.label} · no events`, tone: "dim" }];
    const lines = [];
    if (!q.multi) {
      lines.push({ t: q.label, tone: "dim" });
      evs.forEach((ev) => lines.push(formatEvent(ev)));
      return lines;
    }
    let cur = "";
    evs.forEach((ev) => {
      const d = new Date(ev.s);
      const dk = ymd(d);
      if (dk !== cur) {
        cur = dk;
        lines.push({ t: `${md(d)} (${DOW_KO[d.getDay()]})`, tone: "dim" });
      }
      lines.push(formatEvent(ev));
    });
    return lines;
  });
}

/* ── 미리알림 목록 ────────────────────────────────────────────────────── */

function fetchReminders() {
  const js = [
    "function run() {",
    "  var out = [];",
    "  try {",
    "    var app = Application('Reminders');",
    "    var lists = app.lists();",
    "    for (var i = 0; i < lists.length; i++) {",
    "      var l = lists[i], ln = '';",
    "      try { ln = String(l.name()); } catch (e) { continue; }",
    "      if (ln !== 'To Do' && ln !== 'To Do Personal') continue;",
    "      var items = l.reminders.whose({ completed: false })();",
    "      for (var j = 0; j < items.length; j++) {",
    "        var r = items[j], d = null;",
    "        try { d = r.dueDate(); } catch (e2) {}",
    "        out.push({ name: String(r.name()), list: ln, due: d ? d.getTime() : 0 });",
    "      }",
    "    }",
    "  } catch (e) {}",
    "  out.sort(function (a, b) { return (a.due || 9e15) - (b.due || 9e15); });",
    "  return JSON.stringify(out.slice(0, 12));",
    "}",
  ].join("\n");
  const cmd = `osascript -l JavaScript -e '${escSingle(js)}' 2>/dev/null`;
  return Promise.resolve()
    .then(() => run(cmd))
    .then((res) => {
      try {
        const arr = JSON.parse(runOut(res).trim());
        return Array.isArray(arr) ? arr : [];
      } catch (e) {
        return [];
      }
    })
    .catch(() => []);
}

function execReminders() {
  return fetchReminders().then((items) => {
    if (!items.length) return [{ t: "no reminders", tone: "dim" }];
    return items.map((it) => {
      const parts = [
        { t: "○ ", tone: "dim" },
        { t: it.name, tone: "body" },
      ];
      if (it.due) {
        const d = new Date(it.due);
        parts.push({ t: `  ${md(d)}`, tone: "dim" });
      }
      return { parts };
    });
  });
}

/* ── 최근 파일 · 파일 찾기 ────────────────────────────────────────────── */

function fetchRecentFiles() {
  const py = [
    "import os, json, time, glob, subprocess",
    "now = time.time()",
    "home = os.path.expanduser('~')",
    "IMG = ('png','jpg','jpeg','heic','tiff','tif','gif','webp','bmp')",
    "def is_shot(name):",
    "    low = name.lower()",
    "    ext = low.rsplit('.', 1)[-1] if '.' in low else ''",
    "    return ext in IMG and low.startswith(('스크린샷','screenshot','screen shot','screen_shot'))",
    "def ago(m):",
    "    age = max(0, int(now - m))",
    "    if age < 60: return 'now'",
    "    if age < 3600: return str(age // 60) + 'm'",
    "    if age < 86400: return str(age // 3600) + 'h'",
    "    return str(age // 86400) + 'd'",
    "def collect(d, pred, limit):",
    "    out = []",
    "    try: entries = glob.glob(os.path.join(d, '*'))",
    "    except Exception: return out",
    "    for p in entries:",
    "        name = os.path.basename(p)",
    "        if name.startswith('.') or name.endswith(('.crdownload','.download','.part')): continue",
    "        try:",
    "            if not os.path.isfile(p) or not pred(name): continue",
    "            st = os.stat(p)",
    "        except Exception: continue",
    "        disp = d.replace(home, '~', 1) if d.startswith(home) else d",
    "        out.append({'name': name, 'ago': ago(st.st_mtime), 'mtime': st.st_mtime, 'dir': disp})",
    "    out.sort(key=lambda x: x['mtime'], reverse=True)",
    "    return out[:limit]",
    "shot_dirs = [os.path.expanduser('~/Desktop')]",
    "try:",
    "    r = subprocess.run(['defaults','read','com.apple.screencapture','location'], capture_output=True, text=True, timeout=2)",
    "    loc = (r.stdout or '').strip().strip(chr(34)).strip()",
    "    if loc:",
    "        loc = os.path.expanduser(loc)",
    "        if os.path.isdir(loc) and loc not in shot_dirs: shot_dirs.insert(0, loc)",
    "except Exception: pass",
    "shots, seen = [], set()",
    "for d in shot_dirs:",
    "    for it in collect(d, is_shot, 12):",
    "        if it['name'] not in seen:",
    "            seen.add(it['name']); shots.append(it)",
    "shots.sort(key=lambda x: x['mtime'], reverse=True)",
    "files = collect(os.path.expanduser('~/Downloads'), lambda n: not is_shot(n), 10)",
    "print(json.dumps({'files': files[:8], 'shots': shots[:5]}, ensure_ascii=True))",
  ].join("\n");
  const cmd = `/usr/bin/python3 -c '${escSingle(py)}' 2>/dev/null`;
  return Promise.resolve()
    .then(() => run(cmd))
    .then((res) => {
      try {
        return JSON.parse(runOut(res).trim());
      } catch (e) {
        return { files: [], shots: [] };
      }
    })
    .catch(() => ({ files: [], shots: [] }));
}

function execRecentFiles() {
  return fetchRecentFiles().then((data) => {
    const files = (data && data.files) || [];
    const shots = (data && data.shots) || [];
    if (!files.length && !shots.length) return [{ t: "no recent files", tone: "dim" }];
    const lines = [];
    if (files.length) {
      lines.push({ t: files[0].dir || "~/Downloads", tone: "dim" });
      files.forEach((f) => lines.push({
        parts: [
          { t: `  ${String(f.ago).padEnd(4, " ")}`, tone: "dim" },
          { t: ` ${f.name}`, tone: "body" },
        ],
      }));
    }
    if (shots.length) {
      lines.push({ t: `${shots[0].dir || "~/Desktop"} · screenshots`, tone: "dim" });
      shots.forEach((f) => lines.push({
        parts: [
          { t: `  ${String(f.ago).padEnd(4, " ")}`, tone: "dim" },
          { t: ` ${f.name}`, tone: "body" },
        ],
      }));
    }
    return lines;
  });
}

function findFiles(query) {
  const py = [
    "import json, os, subprocess, sys",
    "q = sys.argv[1]",
    "ql = q.lower()",
    "items = []",
    "seen = set()",
    "home = os.path.expanduser('~')",
    "def add(p):",
    "    if not p or len(items) >= 8: return",
    "    p = p.strip()",
    "    if p in seen or not os.path.isfile(p): return",
    "    seen.add(p)",
    "    disp = p.replace(home, '~', 1) if p.startswith(home) else p",
    "    items.append({'name': os.path.basename(p), 'disp': disp})",
    "try:",
    "    r = subprocess.run(['mdfind', '-name', q], capture_output=True, text=True, timeout=4)",
    "    for line in (r.stdout or '').splitlines():",
    "        if len(items) >= 8: break",
    "        add(line)",
    "except Exception: pass",
    "if len(items) < 8:",
    "    for root in ('Downloads', 'Desktop', 'Documents'):",
    "        d = os.path.join(home, root)",
    "        if not os.path.isdir(d): continue",
    "        for dp, dn, fn in os.walk(d):",
    "            dn[:] = [x for x in dn if not x.startswith('.')]",
    "            for f in fn:",
    "                if ql in f.lower():",
    "                    add(os.path.join(dp, f))",
    "                    if len(items) >= 8: break",
    "            if len(items) >= 8: break",
    "        if len(items) >= 8: break",
    "print(json.dumps({'items': items}, ensure_ascii=True))",
  ].join("\n");
  const cmd = `/usr/bin/python3 -c '${escSingle(py)}' '${escSingle(query)}' 2>/dev/null`;
  return Promise.resolve()
    .then(() => run(cmd))
    .then((res) => {
      try {
        const j = JSON.parse(runOut(res).trim());
        return (j && j.items) || [];
      } catch (e) {
        return [];
      }
    })
    .catch(() => []);
}

function execFind(q) {
  return findFiles(q).then((items) => {
    if (!items.length) return [{ t: `no files matched "${q}"`, tone: "dim" }];
    return items.map((it) => ({
      parts: [
        { t: it.name, tone: "body" },
        { t: `  ${it.disp}`, tone: "dim" },
      ],
    }));
  });
}

/* ── AI (claude -p) ───────────────────────────────────────────────────── */

function askClaude(question, claudePath) {
  const qEsc = escSingle(question);
  const bin = String(claudePath || "").replace(/[\r\n]/g, "");
  const py = [
    "import os, shutil, subprocess, sys",
    "from datetime import datetime",
    "q = sys.argv[1]",
    `cands = [${JSON.stringify(bin)}, os.path.expanduser("~/.local/bin/claude"), shutil.which("claude"), "/opt/homebrew/bin/claude", "/usr/local/bin/claude"]`,
    "claude = next((c for c in cands if c and os.path.isfile(c) and os.access(c, os.X_OK)), None)",
    "if not claude:",
    "    print('NO_CLAUDE')",
    "    raise SystemExit(0)",
    "prompt = 'You are a concise macOS desktop assistant. Answer in 1-4 short plain-text lines in Korean, no markdown.' + chr(10) + 'Now: ' + datetime.now().strftime('%Y-%m-%d %H:%M %a') + chr(10) + 'User: ' + q",
    "env = os.environ.copy()",
    "env['PATH'] = '/opt/homebrew/bin:/usr/local/bin:' + os.path.expanduser('~/.local/bin') + ':' + env.get('PATH', '')",
    "try:",
    "    r = subprocess.run([claude, '-p', prompt], capture_output=True, text=True, timeout=60, env=env)",
    "    if r.returncode == 0 and r.stdout.strip():",
    "        print('OK:' + r.stdout.strip())",
    "    else:",
    "        print('ERR:' + (r.stderr.strip() or r.stdout.strip() or 'claude cli error')[:200])",
    "except Exception as ex:",
    "    print('ERR:' + str(ex)[:200])",
  ].join("\n");
  return Promise.resolve()
    .then(() => run(`/usr/bin/python3 -c '${escSingle(py)}' '${qEsc}' 2>&1`))
    .then((res) => {
      const out = runOut(res).trim();
      if (out.startsWith("OK:")) return { ok: true, text: out.slice(3).trim() };
      if (out === "NO_CLAUDE") return { ok: false, err: "claude cli not found" };
      return { ok: false, err: out.replace(/^ERR:/, "").trim() || "claude cli error" };
    })
    .catch((e) => ({ ok: false, err: String((e && e.message) || e) }));
}

function execAi(q, meta) {
  return askClaude(q, meta && meta.claudePath).then((res) => {
    if (res.ok) {
      const lines = String(res.text || "").split(/\r?\n/).filter((x) => x.trim());
      return lines.length ? lines.map((t) => ({ t: t.trim(), tone: "body" })) : [{ t: "(empty)", tone: "dim" }];
    }
    return [{ t: `✗ ${res.err || "ai error"}`, tone: "err" }];
  });
}

/* ── 라우팅 ──────────────────────────────────────────────────────────── */

const AGENDA_NOUN = /(일정|약속|스케줄|캘린더|agenda|schedule|calendar)/i;
const ADD_VERB = /(추가|등록|저장|넣어|넣기|잡아|만들어|만들기|기록해|알림해|일정해|추가해)/;

function isAgendaQuery(raw) {
  const t = String(raw || "").trim();
  if (!t || /^[?？]/.test(t)) return false;
  if (ADD_VERB.test(t)) return false;
  if (/(날씨|기온|미세먼지|비\s*와|비\s*오|환율|주가|뉴스)/.test(t)) return false;
  const hasClock = /(\d{1,2}\s*시|\d{1,2}\s*:\s*\d{2})/.test(t);
  const askWords = /(있어|있나|있어요|알려|보여|확인|조회|목록|리스트|무슨\s*일)/;
  const endsQ = /[?？]\s*$/.test(t);
  if (AGENDA_NOUN.test(t)) {
    if (hasClock && !askWords.test(t) && !endsQ) return false;
    return true;
  }
  if (hasClock && (askWords.test(t) || endsQ)) return true;
  if (/^(오늘|내일|모레|글피|이번\s*주|이번주|다음\s*주|다음주|담주|다다음\s*주)(\s*뭐\s*있어)?[?？\s]*$/.test(t)) return true;
  if (/(오늘|내일|모레|이번\s*주|이번주|다음\s*주|다음주|담주|다다음\s*주).*(있어|있나|있어요|무슨\s*일|뭐야|뭐지)/.test(t)) return true;
  if (/^(이번\s*주|이번주|다음\s*주|다음주|담주|다다음\s*주)?\s*(일|월|화|수|목|금|토)요일[?？\s]*$/.test(t)) return true;
  if (/^(\d{4}[./-])?\d{1,2}[./]\d{1,2}[?？\s]*$/.test(t)) return true;
  if (/^\d{1,2}\s*월\s*\d{1,2}\s*일[?？\s]*$/.test(t)) return true;
  return false;
}

function isRemindersListQuery(raw) {
  const t = String(raw || "").trim().toLowerCase();
  return /^(오늘|내일|이번\s*주|이번주|다음\s*주|다음주|담주)?\s*(할\s*일|할일|투두|todo|미리\s*알림|미리알림|리마인더|reminders?)(\s*(목록|리스트|보여\s*줘|보여줘|보여|확인|조회))?[?？]?\s*$/.test(t);
}

function isFilesViewQuery(raw) {
  const t = String(raw || "").trim().toLowerCase();
  return /^(?:최근\s*)?(?:파일|다운로드|스크린\s*샷|스크린샷|스샷|파일\s*목록|파일\s*리스트|files?|downloads?|screenshots?|recent\s*files?)(?:\s*(?:목록|리스트|보여\s*줘|보여줘|열어\s*줘|열어|확인))?[?？]?$/.test(t);
}

function parseFindQuery(raw) {
  const orig = String(raw || "").trim();
  if (!orig || /^[?？]/.test(orig) || /^[$!]/.test(orig)) return null;
  const s = orig.replace(/[\s?？!~]+$/g, "").replace(/\.$/, "").trim();
  let m = s.match(/^(?:find|search|locate)\s+(.+)$/i);
  let body = "";
  if (m) body = m[1];
  else if ((m = s.match(/^(.+?)\s*(?:찾아\s*줘|찾아\s*봐|찾아|찾기|검색\s*해\s*줘|검색\s*해|검색)$/))) body = m[1];
  if (!body) return null;
  let q = body.trim().replace(/^(?:내\s*맥에서|맥에서|컴퓨터에서|여기서|좀|최근|방금)\s+/g, "").trim();
  q = q.replace(/["'“”‘’]/g, "").trim();
  if (q.length > 1) q = q.replace(/(을|를|은|는)$/, "").trim();
  const q2 = q.replace(/(파일|문서|사진|이미지)\s*$/, "").trim();
  if (q2) q = q2;
  if (!q || q.length > 60) return null;
  if (/(맛집|카페|식당|호텔|항공|뉴스|날씨|환율|주가|가격|추천|여행|숙소|블로그|병원|약국|영화|노래|음악)/.test(q)) return null;
  return q;
}

function looksLikeScheduleEntry(raw) {
  const s = String(raw || "").trim();
  if (!s || /^[?？]/.test(s)) return false;
  if (s.includes("/")) return true;
  if (/(투두|할\s*일|할일|미리\s*알림|미리알림|리마인더|todo|to-do|reminder)/i.test(s)) return true;
  if (/(추가|등록|저장|넣어|넣기|잡아|기록|만들어|만들기|챙겨|챙기기|사야|사기|알림해|일정해)/.test(s)) return true;
  const dateTime = /(오늘|내일|모레|글피|이번\s*주|다음\s*주|담주|다다음\s*주|다음\s*달|이번\s*달|\d{1,4}\s*[./-]\s*\d{1,2}|\d{1,2}\s*월\s*\d{1,2}\s*일|(월|화|수|목|금|토|일)요일|\d{1,2}\s*시(\s*\d{1,2}\s*분|\s*반)?|\d{1,2}\s*:\s*\d{2}|(오전|오후|저녁|밤|아침)\s*\d{1,2}|(^|\s)\d{4}(\s|$))/;
  const questiony = /([?？]\s*$|어때|어떻|뭐야|뭐지|뭐가|뭐\s|무엇|왜|어디|누구|하는\s*법|방법|추천|날씨|환율|주가|시세|뉴스|설명|요약|번역|인기|가격|최신|알려줘|검색|찾아|정리해|비교|차이|있어|있나)/;
  if (dateTime.test(s) && !questiony.test(s)) return true;
  return false;
}

function routeCommand(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;
  if (/^(clear|cls)$/i.test(s)) return { type: "clear", label: "clear" };
  if (/^[?？]/.test(s)) return { type: "ai", q: s.replace(/^[?？]+\s*/, ""), label: "claude -p" };
  const sys = parseSystem(s);
  if (sys) return { type: "system", act: sys, label: `system.${sys.kind}` };
  if (isShellInput(s)) return { type: "shell", label: "zsh" };
  if (isRemindersListQuery(s)) return { type: "reminders", label: "reminders.list" };
  if (isAgendaQuery(s)) return { type: "agenda", label: "calendar.list" };
  if (isFilesViewQuery(s)) return { type: "files", label: "files.recent" };
  const fq = parseFindQuery(s);
  if (fq) return { type: "find", q: fq, label: "files.find" };
  if (looksLikeScheduleEntry(s)) {
    const p = parseNaturalEntry(s);
    return { type: "add", parsed: p, label: p.kind === "reminder" ? "reminders.add" : "calendar.add" };
  }
  return { type: "ai", q: s, label: "claude -p" };
}

/* ── 실행 ────────────────────────────────────────────────────────────── */

function execAdd(p) {
  return registerEntry(p).then((res) => {
    if (!res.ok) return [{ t: `✗ ${res.err}`, tone: "err" }];
    const when = whenLabel(p);
    const parts = [
      { t: "✓ ", tone: "ok" },
      { t: `${res.target || p.target}`, tone: "body" },
    ];
    if (when) parts.push({ t: ` · ${when}`, tone: "dim" });
    parts.push({ t: ` · ${p.title}`, tone: "strong" });
    return [{ parts }];
  });
}

function execute(r, raw, meta) {
  if (r.type === "add") return execAdd(r.parsed);
  if (r.type === "agenda") return execAgenda(raw);
  if (r.type === "reminders") return execReminders();
  if (r.type === "files") return execRecentFiles();
  if (r.type === "find") return execFind(r.q);
  if (r.type === "system") {
    return execSystem(r.act).then((res) => (
      res.ok
        ? [{ parts: [{ t: "✓ ", tone: "ok" }, { t: r.act.label, tone: "body" }] }]
        : [{ t: `✗ ${res.err}`, tone: "err" }]
    ));
  }
  if (r.type === "shell") return execShell(raw);
  if (r.type === "ai") return execAi(r.q, meta);
  return Promise.resolve([]);
}

/* ── 화면 ────────────────────────────────────────────────────────────── */

const Line = ({ ln }) => {
  if (ln.parts) {
    return (
      <div className="r770tm-out">
        {ln.parts.map((p, i) => (
          <span key={i} style={{ color: TONE[p.tone || "body"] }}>{p.t}</span>
        ))}
      </div>
    );
  }
  return <div className="r770tm-out" style={{ color: TONE[ln.tone || "body"] }}>{ln.t}</div>;
};

const LiquidHub = (props) => {
  const bootMeta = React.useMemo(() => parseBoot(props.output), [props.output]);
  const host = bootMeta.host || "mac";
  const user = bootMeta.user || "mac";

  const [entries, setEntries] = React.useState([]);
  const [input, setInput] = React.useState("");
  const [busyId, setBusyId] = React.useState(null);
  const [hist, setHist] = React.useState([]);
  const [histIdx, setHistIdx] = React.useState(-1);
  const [clock, setClock] = React.useState(() => Date.now());
  const [spin, setSpin] = React.useState(0);
  const [login] = React.useState(() => `Last login: ${fmtLogin(new Date())} on console`);
  const inputRef = React.useRef(null);
  const bodyRef = React.useRef(null);
  const seq = React.useRef(0);
  const busyRef = React.useRef(false);

  const focusInput = () => {
    try {
      if (inputRef.current) inputRef.current.focus();
    } catch (e) {}
  };

  React.useEffect(() => {
    if (!busyId) return;
    const iv = setInterval(() => {
      setClock(Date.now());
      setSpin((v) => (v + 1) % SPIN.length);
    }, 90);
    return () => clearInterval(iv);
  }, [busyId]);

  React.useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries, clock]);

  React.useEffect(() => {
    const t = setTimeout(() => focusInput(), 300);
    return () => clearTimeout(t);
  }, []);

  const runInput = async (override) => {
    const raw = String(override != null ? override : input).trim();
    if (!raw || busyRef.current) return;
    const r = routeCommand(raw);
    if (!r) return;
    if (r.type === "clear") {
      setEntries([]);
      setInput("");
      setHistIdx(-1);
      return;
    }
    setInput("");
    setHistIdx(-1);
    setHist((h) => [...h, raw].slice(-40));
    const id = ++seq.current;
    const startedAt = Date.now();
    busyRef.current = true;
    setBusyId(id);
    setClock(startedAt);
    setEntries((prev) => [...prev, { id, raw, label: r.label, state: "run", startedAt }].slice(-40));
    let lines = [];
    try {
      lines = await execute(r, raw, bootMeta);
    } catch (e) {
      lines = [{ t: `✗ ${String((e && e.message) || e)}`, tone: "err" }];
    }
    const ms = Date.now() - startedAt;
    setEntries((prev) => prev.map((x) => (x.id === id ? { ...x, state: "done", ms, lines } : x)));
    busyRef.current = false;
    setBusyId(null);
    focusInput();
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      runInput();
    } else if (e.key === "ArrowUp") {
      if (!hist.length) return;
      e.preventDefault();
      const next = histIdx < 0 ? hist.length - 1 : Math.max(0, histIdx - 1);
      setHistIdx(next);
      setInput(hist[next] || "");
    } else if (e.key === "ArrowDown") {
      if (histIdx < 0) return;
      e.preventDefault();
      const next = histIdx + 1;
      if (next >= hist.length) {
        setHistIdx(-1);
        setInput("");
      } else {
        setHistIdx(next);
        setInput(hist[next] || "");
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setInput("");
      setHistIdx(-1);
    }
  };

  const now = new Date();
  const todayKey = ymd(now);
  const weekStart = addDays(now, -now.getDay());
  const weekDays = [];
  for (let i = 0; i < 7; i++) weekDays.push(addDays(weekStart, i));

  const psPrefix = (
    <>
      <span style={{ color: C.green }}>{user}@{host}</span>
      <span style={{ color: C.blue }}> ~ </span>
      <span style={{ color: C.dim }}>% </span>
    </>
  );

  return (
    <div
      className="r770tm-win"
      onClick={focusInput}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        borderRadius: 10,
        background: "rgba(18, 19, 23, 0.96)",
        border: "1px solid rgba(255,255,255,0.10)",
        boxShadow: "0 24px 64px rgba(0,0,0,0.55), 0 8px 20px rgba(0,0,0,0.35)",
        overflow: "hidden",
        fontFamily: MONO,
        color: C.text,
        fontSize: 12.5,
        lineHeight: 1.6,
        letterSpacing: 0,
      }}
    >
      <style>{`
        @keyframes r770tm-blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
        .r770tm-body::-webkit-scrollbar { width: 0; height: 0; }
        .r770tm-inp { background: transparent; border: none; outline: none; padding: 0; margin: 0; width: 100%; height: 20px; font-family: inherit; font-size: inherit; line-height: 20px; color: #F3F4F6; caret-color: #E5E7EB; letter-spacing: 0; }
        .r770tm-inp::placeholder { color: transparent; }
        .r770tm-day { background: transparent; border: none; border-bottom: 1px solid transparent; padding: 0 0 1px; margin: 0; font-family: inherit; font-size: 11.5px; line-height: 15px; letter-spacing: 0.02em; color: #8B8F98; cursor: pointer; outline: none; transition: color 120ms ease; white-space: nowrap; }
        .r770tm-day:hover { color: #E5E7EB; }
        .r770tm-day.is-today { color: #FFFFFF; font-weight: 600; border-bottom-color: rgba(126,231,135,0.9); }
        .r770tm-head { background: transparent; border: none; padding: 0; margin: 0; font-family: inherit; font-size: 11.5px; line-height: 15px; letter-spacing: 0.04em; color: #C9CCD3; cursor: pointer; outline: none; transition: color 120ms ease; white-space: nowrap; }
        .r770tm-head:hover { color: #FFFFFF; }
        .r770tm-day:focus, .r770tm-head:focus, .r770tm-inp:focus { outline: none; }
        .r770tm-out { white-space: pre-wrap; word-break: break-word; }
      `}</style>

      {/* ① title bar */}
      <div
        className="r770tm-title"
        style={{
          position: "relative",
          flex: "0 0 28px",
          height: 28,
          display: "flex",
          alignItems: "center",
          padding: "0 12px",
          boxSizing: "border-box",
          background: "rgba(255,255,255,0.035)",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 7, position: "relative", zIndex: 1 }}>
          <span style={dot("#FF5F57")} />
          <span style={dot("#FEBC2E")} />
          <span style={dot("#28C840")} />
        </div>
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            textAlign: "center",
            fontFamily: MONO,
            fontSize: 11.5,
            lineHeight: "28px",
            color: "#9CA3AF",
            letterSpacing: "0.01em",
            pointerEvents: "none",
            whiteSpace: "nowrap",
            overflow: "hidden",
          }}
        >
          {`${user} — -zsh`}
        </div>
      </div>

      {/* ② 1-week calendar strip */}
      <div
        className="r770tm-strip"
        style={{
          flex: "0 0 auto",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "9px 16px 9px",
          boxSizing: "border-box",
          borderBottom: "1px solid rgba(255,255,255,0.07)",
          whiteSpace: "nowrap",
        }}
      >
        <button
          type="button"
          className="r770tm-head"
          onClick={() => openCalendarAt(now)}
          title="Open Calendar"
        >
          {`${DOW_EN[now.getDay()].toUpperCase()} ${md(now)}`}
        </button>
        <span style={{ color: "rgba(156,163,175,0.45)", fontSize: 11.5, lineHeight: "15px" }}>·</span>
        <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
          {weekDays.map((d) => {
            const key = ymd(d);
            const isToday = key === todayKey;
            return (
              <button
                type="button"
                key={key}
                className={"r770tm-day" + (isToday ? " is-today" : "")}
                onClick={() => openCalendarAt(d)}
                title={`Open Calendar · ${md(d)}`}
              >
                {`${DOW_1[d.getDay()]} ${d.getDate()}`}
              </button>
            );
          })}
        </div>
      </div>

      {/* ③ scrollback */}
      <div
        className="r770tm-body"
        ref={bodyRef}
        style={{
          flex: "1 1 auto",
          minHeight: 0,
          overflowY: "auto",
          overflowX: "hidden",
          padding: "10px 16px 8px",
          boxSizing: "border-box",
        }}
      >
        <div className="r770tm-out" style={{ color: C.dim, marginBottom: entries.length ? 10 : 0 }}>{login}</div>
        {entries.map((en) => (
          <div key={en.id} style={{ marginTop: 7 }}>
            <div style={{ display: "flex", alignItems: "baseline", minWidth: 0, whiteSpace: "nowrap" }}>
              <span style={{ flex: "0 0 auto" }}>{psPrefix}</span>
              <span style={{ flex: "0 1 auto", minWidth: 0, color: C.bright, overflow: "hidden", textOverflow: "ellipsis" }}>{en.raw}</span>
              {en.state === "done" ? (
                <span
                  style={{
                    flex: "0 0 auto",
                    marginLeft: "auto",
                    paddingLeft: 10,
                    color: "rgba(156,163,175,0.42)",
                    fontSize: 10.5,
                    lineHeight: "14px",
                    whiteSpace: "nowrap",
                  }}
                >
                  {`${en.label} · ${fmtMs(en.ms)}`}
                </span>
              ) : null}
            </div>
            {en.state === "run" ? (
              <div style={{ color: C.dim, display: "flex", alignItems: "baseline", gap: 6, lineHeight: 1.6 }}>
                <span style={{ color: C.cyan }}>{SPIN[spin % SPIN.length]}</span>
                <span>{en.label} · {fmtMs(Math.max(0, clock - en.startedAt))}</span>
              </div>
            ) : null}
            {en.state === "done" ? en.lines.map((ln, i) => <Line key={i} ln={ln} />) : null}
          </div>
        ))}
      </div>

      {/* ④ prompt */}
      <div
        style={{
          flex: "0 0 auto",
          display: "flex",
          alignItems: "center",
          height: 38,
          padding: "0 16px",
          boxSizing: "border-box",
          borderTop: "1px solid rgba(255,255,255,0.07)",
          whiteSpace: "nowrap",
        }}
      >
        <span style={{ flex: "0 0 auto" }}>{psPrefix}</span>
        <div style={{ position: "relative", flex: "1 1 auto", minWidth: 0, display: "flex", alignItems: "center", height: 20 }}>
          {input === "" ? (
            <span
              style={{
                position: "absolute",
                left: 0,
                top: "50%",
                transform: "translateY(-50%)",
                width: 7,
                height: 14.5,
                background: "rgba(229,231,235,0.9)",
                animation: "r770tm-blink 1.06s step-end infinite",
                pointerEvents: "none",
              }}
            />
          ) : null}
          <input
            ref={inputRef}
            className="r770tm-inp"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            placeholder=""
            style={{
              caretColor: input === "" ? "transparent" : "#E5E7EB",
              userSelect: "text",
              WebkitUserSelect: "text",
            }}
          />
        </div>
      </div>
    </div>
  );
};

export const render = (props) => <LiquidHub {...props} />;
