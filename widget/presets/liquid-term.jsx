import { React, run } from "uebersicht";

/* ══════════════════════════════════════════════════════════════════════
   r770 — LIQUID / term   460 × 284   (top 568, left 24)
   WWDC25 Liquid Glass (macOS Tahoe · iOS 26) — Apple Spotlight / Apple Intelligence 감성
   캡슐 입력창 + 모드 필(자동 · 일정 · AI · 명령) + 결과 카드 목록
   자연어 일정·투두 등록 · ?질문(Claude CLI → Gemini/OpenAI 키 폴백) / ??질문(GPT) · 맥 제어 · shift/swap · 최근 스크린샷/파일 N개 복사 · 셸 명령
   단축 명령(대소문자 무관): cal 일정 · todo 미리알림 · sche 근무표 7일 · set 맥 상태 · help 목록 (결과는 앰비언트 토큰 팔레트·타이포)
   파일 이름 검색(Spotlight mdfind + 폴더 폴백) · 특정 파일 클립보드 복사 · Finder에서 위치 열기
   로그 : /tmp/r770-term-log.jsonl · 앰비언트 개인 정보 블록은 개발 블록 8–10개마다 한 번 · 입력 후 1분 일시정지
   헤더 일시정지 표시는 6칸 ASCII 미터 [||||--] + 남은 시간 (마지막 10초 amber, 클릭하면 재개)
   새 스크린샷·다운로드를 4초 폴의 FS|dl·FS|shot 으로 감지해 [dl]/[shot] 알림 줄로 보여 준다 ([copy]·[open]·[dir], 첫 폴은 조용히 시드)
   ══════════════════════════════════════════════════════════════════════ */

export const command = `
USR=$(whoami 2>/dev/null || echo mac)
HST=$(hostname -s 2>/dev/null || echo MacBookPro)
HIST=$(tail -n 60 ~/.zsh_history 2>/dev/null | sed -E 's/^: [0-9]+:[0-9]+;//' | grep -v '^$' | tail -n 8)
LOGS=$(tail -n 32 /tmp/r770-term-log.jsonl 2>/dev/null)
printf "HOST=%s@%s\\n---HIST---\\n%s\\n---LOGS---\\n%s\\n" "$USR" "$HST" "$HIST" "$LOGS"
`;

export const refreshFrequency = 60000;

export const className = `
  position: fixed;
  top: 488px;
  bottom: 88px;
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

const ACCENT = "#0A84FF";
const CYAN = "#64D2FF";
const GREEN = "#30D158";
const STRONG = "#FFFFFF";
const TITLE = "rgba(255,255,255,0.92)";
const GRAY = "rgba(235,235,245,0.55)";
const META = "rgba(235,235,245,0.62)";
const DIM = "rgba(235,235,245,0.40)";
const WARN = "#FF9F0A";
const ERR = "#FF453A";
const SANS = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Apple SD Gothic Neo", "Helvetica Neue", sans-serif';
const MONO = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, Monaco, "Apple SD Gothic Neo", monospace';
const SPIN = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
const GLASS_BG = "rgba(14, 16, 22, 0.44)";
const GLASS_FILTER = "blur(18px) saturate(140%)";

const pad = (n) => String(n).padStart(2, "0");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const escSingle = (s) => String(s || "").replace(/'/g, "'\\''");
const runOut = (res) => {
  if (typeof res === "string") return res;
  if (res && typeof res.output === "string") return res.output;
  return "";
};

/* ── 날짜 도우미 ─────────────────────────────────────────────────────────── */
const WEEK_KO = ["일", "월", "화", "수", "목", "금", "토"];
const safeYmd = (y, m, d) => {
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
};
const ymdOf = (dt) => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
const todayStartOf = (now) => new Date(now.getFullYear(), now.getMonth(), now.getDate());
const normYear = (y) => {
  const n = parseInt(String(y), 10);
  if (!isFinite(n)) return NaN;
  return n < 100 ? 2000 + n : n;
};
// 연도 생략: 올해 날짜로 보고, 오늘 00:00보다 과거면 내년으로 — 12월에 "1월 28일" → 내년 1월 28일
const resolveMD = (mo, da, now) => {
  const t0 = todayStartOf(now);
  let dt = safeYmd(now.getFullYear(), mo, da);
  if (!dt) return null;
  if (dt.getTime() < t0.getTime()) {
    const nx = safeYmd(now.getFullYear() + 1, mo, da);
    if (nx) dt = nx;
  }
  return dt;
};
const addDays = (dt, n) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + n);
const weekdayKo = (ymd) => {
  const p = String(ymd || "").split("-").map(Number);
  const dt = safeYmd(p[0], p[1], p[2]);
  return dt ? WEEK_KO[dt.getDay()] : "";
};
// 확인 문구·미리보기용: "2027/1/28(목) 종일" · "2027/1/4(월)~1/5(화) 종일" (오늘 연도와 다르면 연도 표시)
const fmtWhenLabel = (p, now) => {
  const baseYear = (now || new Date()).getFullYear();
  if (!p || !p.date) return p && p.kind === "calendar" ? "종일" : "";
  const isRange = !!(p.endDate && p.endDate !== p.date);
  const sY = Number(String(p.date).slice(0, 4));
  const showS = sY !== baseYear;
  const tm = p.time || (p.kind === "calendar" ? "종일" : "");
  const lab = (ymd, withYear) => {
    const mo = Number(String(ymd).slice(5, 7));
    const da = Number(String(ymd).slice(8, 10));
    return `${withYear ? String(ymd).slice(0, 4) + "/" : ""}${mo}/${da}(${weekdayKo(ymd)})`;
  };
  if (!isRange) return `${lab(p.date, showS)}${tm ? " " + tm : ""}`;
  const eY = Number(String(p.endDate).slice(0, 4));
  const showE = eY !== baseYear && eY !== sY;
  return `${lab(p.date, showS)}~${lab(p.endDate, showE)}${tm ? " " + tm : ""}`;
};

/* ── 라우팅 가드 ─────────────────────────────────────────────────────────── */
// 일정 추가는 진짜 날짜·시간 단서가 있을 때만, 파일/이미지 의도가 있으면 금지 (파일 명령은 그 전에 처리)
const FILE_INTENT_RE = /(파일|이미지|사진|스크린\s*샷|스샷|캡처|캡쳐|다운로드|폴더|문서|pdf|png|jpe?g|heic|webp|gif)/i;
const CAL_WORD_RE = /(일정|캘린더|달력|약속|예약|회의|스케줄)/;
const DATE_CUE_RE = /(\d{1,2}\s*월\s*\d{1,2}\s*일?|\d{1,2}\s*월|\d{1,2}\s*일|\d{1,2}[./]\d{1,2}|내일|모레|글피|(?:월|화|수|목|금|토|일)요일|다음\s*주|다다음\s*주|이번\s*주|담주|\d{1,2}\s*시(?!간)(?:\s*\d{1,2}\s*분|\s*반)?|\d{1,2}:\d{2}|\b\d{4}\b|today|tomorrow|next\s*week)/i;
const ADD_CUE_RE = /(추가|등록|넣어|잡아|만들어|저장|기록|add|create|book)/i;
const TODO_CUE_RE = /(투두|할\s*일|미리\s*알림|todo|리마인더|(?:사기|챙기기)\s*$)/i;

function isCalendarAddQuery(raw) {
  const t = String(raw || "").trim();
  if (!t || /^[?？]/.test(t)) return false;
  if (/^[$!/.~]/.test(t)) return false;
  const hasFileIntent = FILE_INTENT_RE.test(t);
  const hasCalWord = CAL_WORD_RE.test(t);
  if (hasFileIntent && !hasCalWord) return false;
  if (/\s\/\s/.test(t) || /\/\s*$/.test(t)) return true; // "개인 / 1219 / 0945 / 제목 /"
  if (DATE_CUE_RE.test(t)) return true;
  if (TODO_CUE_RE.test(t)) return true;
  if (ADD_CUE_RE.test(t) && hasCalWord) return true;
  return false;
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

// 실행 라우팅 순서를 한 곳에서 판정 — runInput·미리보기·단위 테스트가 같은 순서를 쓴다
function classifyIntent(raw, mode) {
  const m = mode || "auto";
  const t = String(raw || "").trim();
  if (!t) return "empty";
  if (t === "clear") return "shell.clear";
  const shortAct = parseShortcutAction(t, m);
  if (shortAct) return `shortcut.${shortAct}`;
  const clipAct = m === "auto" || m === "sh" ? parseClipboardAction(t) : null;
  if (clipAct) return `clipboard.copy(${clipAct.kind})`;
  const fileAct = m === "auto" || m === "sh" ? parseFileSearchAction(t) : null;
  if (fileAct) {
    if (fileAct.mode === "open_latest") return `file.open_latest(${fileAct.latestKind})`;
    return `file.${fileAct.mode}`;
  }
  if (isEventMutateQuery(t)) return "calendar.edit";
  if (isAgendaQuery(t)) return "calendar.query";
  if (m === "ask" || (m === "auto" && /^[?？]/.test(t))) return "ai.ask";
  const sysAct = m === "auto" || m === "sh" ? parseSystemAction(t) : null;
  if (sysAct) return `system.${sysAct.kind}`;
  if (m === "sh" || (m === "auto" && isShellInput(t))) return "shell.exec";
  if (isCalendarAddQuery(t)) return "calendar.add";
  return "unmatched";
}

/* ── live ambient telemetry — 실제 맥 지표·배터리·와이파이·다음 일정·근무표를 4초마다 읽어,
      `$ ...` 프롬프트 줄은 한 글자씩 타이핑(38–68ms/char, 공백 18–34ms) → 엔터 비트(280–450ms) →
      결과 줄은 글자 타자 없이 110–260ms 간격으로 촤르륵 캐스케이드 → 블록이 끝나면 1.8–3.0초 쉬는 하이브리드 터미널 로그 ── */
const AMBIENT_INTERVAL = 4000;
const AMBIENT_MAX = 40;
const STREAM_MAX = 76;
/* 개인 정보 블록(배터리·와이파이·일정·근무표) 사이에 끼우는 개발 블록 수 — 8–10개마다 한 번만 조용히 보여 준다 */
const AMB_INFO_GAP_MIN = 8;
const AMB_INFO_GAP_MAX = 10;
const AMB_MAX_COLS = 54;            // 한 줄 최대 표시 폭(반각 1칸, 한글 2칸)
/* 하이브리드 타이핑·캐스케이드 페이싱 */
const AMB_TYPE_CHAR_MIN = 40;       // 일반 타이핑 글자당 ms
const AMB_TYPE_CHAR_MAX = 78;
const AMB_TYPE_SPACE_MIN = 20;
const AMB_TYPE_SPACE_MAX = 36;
const AMB_TYPE_CRISP_MIN = 38;      // `$` 프롬프트 명령줄 — 또렷하게 한 글자씩
const AMB_TYPE_CRISP_MAX = 68;
const AMB_TYPE_CRISP_SPACE_MIN = 18;
const AMB_TYPE_CRISP_SPACE_MAX = 34;
const AMB_TYPE_START_DELAY = 50;
const AMB_ENTER_BEAT_MIN = 280;     // `$ ...` 타이핑 끝 → 엔터 치고 결과가 나오기까지의 짧은 비트
const AMB_ENTER_BEAT_MAX = 450;
const AMB_OUT_LINE_MIN = 110;       // 결과 줄 캐스케이드 간격(타자 없이 한 줄씩 촤르륵)
const AMB_OUT_LINE_MAX = 260;
const AMB_CHUNK_MIN = 5;            // 진행바·배터리 바 줄은 5–9글자 덩어리로 빠르게
const AMB_CHUNK_MAX = 9;
const AMB_CHUNK_MS_MIN = 18;
const AMB_CHUNK_MS_MAX = 32;
const AMB_BLOCK_PAUSE_MIN = 1800;   // 블록이 끝나고 다음 `$ ...` 까지의 숨 고르기
const AMB_BLOCK_PAUSE_MAX = 3000;
const AMBIENT_PAUSE_MS = 60 * 1000;  // 사용자 명령을 보내면 앰비언트를 1분간 조용히 멈춤

const AMBIENT_CMD = `/usr/bin/python3 - <<'R770PY'
import os, subprocess, json, time, datetime
def _out(args, to=3):
    try:
        return subprocess.run(args, capture_output=True, text=True, timeout=to).stdout
    except Exception:
        return ""
sysv = _out(["sysctl", "-n", "hw.ncpu", "hw.memsize", "vm.loadavg", "kern.boottime"]).splitlines()
def _pick(i, d=""):
    return sysv[i].strip() if i < len(sysv) else d
try:
    ncpu = max(1, int(_pick(0, "8") or "8"))
except Exception:
    ncpu = 8
try:
    mem_total = int(_pick(1, "0") or "0")
except Exception:
    mem_total = 0
load = _pick(2, "{ 0 0 0 }").replace("{", "").replace("}", "").split()
if len(load) < 3:
    load = (load + ["0", "0", "0"])[:3]
boot = 0
try:
    boot = int(_pick(3).split("sec =")[1].split(",")[0].strip())
except Exception:
    boot = 0
mem = {"pagesize": 16384, "active": 0, "wired": 0, "comp": 0, "free": 0, "pageins": 0, "pageouts": 0}
def _int(s):
    s = s.strip().rstrip(".")
    return int(s) if s.isdigit() else 0
for ln in _out(["vm_stat"]).splitlines():
    if "page size of" in ln:
        try:
            mem["pagesize"] = int(ln.split("page size of")[1].split("bytes")[0].strip())
        except Exception:
            pass
    elif ":" in ln:
        k, v = ln.split(":", 1)
        k = k.strip()
        if k == "Pages active": mem["active"] = _int(v)
        elif k == "Pages wired down": mem["wired"] = _int(v)
        elif k == "Pages occupied by compressor": mem["comp"] = _int(v)
        elif k == "Pages free": mem["free"] = _int(v)
        elif k == "Pageins": mem["pageins"] = _int(v)
        elif k == "Pageouts": mem["pageouts"] = _int(v)
try:
    st = os.statvfs("/")
    disk_total = st.f_blocks * st.f_frsize
    disk_free = st.f_bavail * st.f_frsize
except Exception:
    disk_total = 0
    disk_free = 0
rows = []
tot = 0.0
nproc = 0
for ln in _out(["ps", "-arcx", "-o", "%cpu,rss,pid"]).splitlines()[1:]:
    parts = ln.split()
    if len(parts) < 3:
        continue
    try:
        pc = float(parts[0])
        rss = int(parts[1])
        pid = int(parts[2])
    except Exception:
        continue
    tot += pc
    nproc += 1
    if len(rows) < 3:
        rows.append((pid, pc, rss))
cpu = int(round(max(0.0, min(100.0, tot / ncpu))))
print("SYS|%d|%s|%s|%s|%d|%d|%d|%d" % (cpu, load[0], load[1], load[2], boot, mem_total, ncpu, nproc))
print("MEM|%d|%d|%d|%d|%d|%d|%d" % (mem["pagesize"], mem["active"], mem["wired"], mem["comp"], mem["free"], mem["pageins"], mem["pageouts"]))
print("DISK|%d|%d" % (disk_total, disk_free))
for row in rows:
    print("P|%d|%.1f|%d" % row)
# ── battery: pmset -g batt ──
try:
    pb = _out(["pmset", "-g", "batt"], 2)
    src_ac = "AC Power" in pb
    bpct = None
    bstate = ""
    brem = ""
    for ln in pb.splitlines():
        if "%" not in ln or ";" not in ln:
            continue
        seg = ln.split(";")
        try:
            bpct = int(seg[0].split("%")[0].split()[-1])
        except Exception:
            bpct = None
        if len(seg) > 1:
            bstate = seg[1].strip().lower()
        if len(seg) > 2:
            for tok in seg[2].split():
                if ":" in tok and tok.replace(":", "").isdigit():
                    brem = tok
                    break
    if bpct is not None:
        if "discharg" in bstate:
            bnorm = "discharging"
        elif "charged" in bstate:
            bnorm = "charged"
        elif "not charging" in bstate:
            bnorm = "ac"
        elif "charg" in bstate:
            bnorm = "charging"
        elif "ac" in bstate:
            bnorm = "ac"
        else:
            bnorm = "unknown"
        if brem == "0:00":
            brem = ""
        bac = 1 if (src_ac or bnorm in ("charging", "charged", "ac")) else 0
        print("BAT|%d|%s|%s|%d" % (bpct, bnorm, brem, bac))
except Exception:
    pass

# ── wifi: networksetup + system_profiler (cached 45s in /tmp/r770-term-wifi.json) ──
def _wifi_probe():
    res = {"state": "none", "ssid": "", "band": "", "ch": "", "rssi": "", "rate": ""}
    pw = _out(["networksetup", "-getairportpower", "en0"], 2).lower()
    if "off" in pw:
        res["state"] = "off"
        return res
    nm = _out(["networksetup", "-getairportnetwork", "en0"], 2)
    if ":" in nm:
        cand = nm.split(":", 1)[1].strip()
        low = cand.lower()
        if cand and "not authorized" not in low and "redacted" not in low and "could not" not in low and "error" not in low:
            res["ssid"] = cand
    sp = _out(["system_profiler", "SPAirPortDataType"], 4)
    cur = False
    connected = False
    for ln in sp.splitlines():
        s = ln.strip()
        if not s:
            continue
        if "Current Network Information" in s:
            cur = True
            continue
        if not cur:
            if s.startswith("Status:") and "connected" in s.lower():
                connected = True
            continue
        if "Other Local Wi-Fi Networks" in s:
            break
        if s.startswith("Status:"):
            if "connected" in s.lower():
                connected = True
            continue
        if s.endswith(":") and "PHY" not in s and "Channel" not in s and "Country" not in s and "Security" not in s and "Network Type" not in s and "Signal" not in s and "Transmit" not in s and "MCS" not in s:
            cand = s[:-1].strip()
            low = cand.lower()
            if cand and "redacted" not in low and not res["ssid"]:
                res["ssid"] = cand
            continue
        if s.startswith("Channel:"):
            v = s.split(":", 1)[1].strip()
            parts = v.split()
            if parts:
                res["ch"] = parts[0]
            for p2 in v.replace("(", " ").replace(")", " ").replace(",", " ").split():
                if p2.endswith("GHz"):
                    res["band"] = p2
        elif s.startswith("Signal / Noise:"):
            first = s.split(":", 1)[1].split("/")[0].strip()
            if "dBm" in first:
                res["rssi"] = first.replace("dBm", "").strip()
        elif s.startswith("Transmit Rate:"):
            v = s.split(":", 1)[1].strip()
            if v and v.lower() != "unknown":
                res["rate"] = v.split()[0]
    if connected or res["ssid"] or res["band"] or res["ch"] or res["rssi"] or res["rate"]:
        res["state"] = "connected"
    return res

try:
    wifi_cache = "/tmp/r770-term-wifi.json"
    wifi = None
    if os.path.exists(wifi_cache) and (time.time() - os.path.getmtime(wifi_cache)) < 45:
        try:
            wifi = json.load(open(wifi_cache, encoding="utf-8"))
        except Exception:
            wifi = None
    if wifi is None:
        wifi = _wifi_probe()
        try:
            tmp = wifi_cache + ".tmp"
            open(tmp, "w", encoding="utf-8").write(json.dumps(wifi, ensure_ascii=False))
            os.replace(tmp, wifi_cache)
        except Exception:
            pass
    if wifi and wifi.get("state") == "connected":
        print("WIFI|" + json.dumps(wifi, ensure_ascii=False))
except Exception:
    pass

# ── calendar: next 5 events from /tmp/r770-tile-cal.json ──
def _kst_dt(v, tz):
    s = str(v or "").strip()
    if not s:
        return None
    try:
        if s.endswith("Z"):
            return datetime.datetime.fromisoformat(s[:-1]).replace(tzinfo=datetime.timezone.utc).astimezone(tz)
        if "T" in s:
            return datetime.datetime.fromisoformat(s[:19]).replace(tzinfo=tz)
        return datetime.datetime.fromisoformat(s[:10] + "T00:00:00").replace(tzinfo=tz)
    except Exception:
        return None

try:
    tzk = datetime.timezone(datetime.timedelta(hours=9))
    nowk = datetime.datetime.now(tzk)
    wdk = ["월", "화", "수", "목", "금", "토", "일"]
    cal_path = "/tmp/r770-tile-cal.json"
    evs = None
    if os.path.exists(cal_path):
        try:
            evs = json.load(open(cal_path, encoding="utf-8"))
        except Exception:
            evs = None
    if isinstance(evs, dict):
        evs = evs.get("events") or evs.get("items") or []
    if isinstance(evs, list):
        up = []
        for e in evs:
            if not isinstance(e, dict):
                continue
            title = " ".join(str(e.get("t") or e.get("title") or e.get("summary") or "").split())
            if not title:
                continue
            if "로건" in title or "릴리" in title:
                continue
            cname = str(e.get("cal") or e.get("calendar") or "")
            if "근무" in cname:
                continue
            ev_st = _kst_dt(e.get("s") or e.get("start"), tzk)
            if not ev_st:
                continue
            ev_endraw = e.get("e") or e.get("end")
            ev_ed = _kst_dt(ev_endraw, tzk) if ev_endraw else ev_st
            if ev_ed is None:
                ev_ed = ev_st
            allday = bool(e.get("a") or e.get("all_day"))
            if ev_ed < nowk:
                continue
            up.append((ev_st, allday, title))
        up.sort(key=lambda x: x[0])
        cal_rows = []
        for ev_st, allday, title in up[:5]:
            cal_rows.append(["%d/%d(%s)" % (ev_st.month, ev_st.day, wdk[ev_st.weekday()]), ("종일" if allday else "%02d:%02d" % (ev_st.hour, ev_st.minute)), title])
        print("CAL|" + json.dumps(cal_rows, ensure_ascii=False))
    else:
        print("CAL|null")
except Exception:
    print("CAL|null")

# ── My Shift: textdb.dev store -> /tmp/r770-term-shift.json (cached 10 min, curl max-time 3) ──
try:
    shift_cache = "/tmp/r770-term-shift.json"
    shift_url = "https://textdb.dev/api/data/4d0e3219-99c9-44c5-b3db-1ef72b88de12"
    store = None
    if os.path.exists(shift_cache) and (time.time() - os.path.getmtime(shift_cache)) < 600:
        try:
            store = json.load(open(shift_cache, encoding="utf-8"))
        except Exception:
            store = None
    if store is None:
        fresh = None
        try:
            r = subprocess.run(["curl", "-sS", "-m", "3", shift_url], capture_output=True, text=True, timeout=4)
            if r.returncode == 0 and r.stdout.strip():
                d = json.loads(r.stdout).get("shifts", {})
                fresh = {"logan": d.get("logan", {}), "lilly": d.get("lilly", {})}
        except Exception:
            fresh = None
        if fresh is not None:
            store = fresh
            try:
                tmp = shift_cache + ".tmp"
                open(tmp, "w", encoding="utf-8").write(json.dumps(fresh, ensure_ascii=False))
                os.replace(tmp, shift_cache)
            except Exception:
                pass
        else:
            try:
                store = json.load(open(shift_cache, encoding="utf-8"))
            except Exception:
                store = None
    if isinstance(store, dict):
        tz2 = datetime.timezone(datetime.timedelta(hours=9))
        today2 = datetime.datetime.now(tz2).date()
        wdk2 = ["월", "화", "수", "목", "금", "토", "일"]
        srows = []
        for i in range(0, 15):
            dd = today2 + datetime.timedelta(days=i)
            dk = dd.strftime("%Y-%m-%d")
            row = {"dk": dk, "md": "%d/%d(%s)" % (dd.month, dd.day, wdk2[dd.weekday()])}
            for who in ("logan", "lilly"):
                ent = (store.get(who) or {}).get(dk) or {}
                typ = ent.get("type") or ""
                if typ == "work":
                    row[who] = str(ent.get("start") or "?") + "-" + str(ent.get("end") or "?")
                elif typ == "away":
                    row[who] = str(ent.get("label") or "AWAY")
                else:
                    row[who] = "OFF"
            srows.append(row)
        print("SHIFT|" + json.dumps(srows, ensure_ascii=False))
except Exception:
    pass

# ── fs: newest top-level download + screenshot (no recursion; skips dotfiles & partial downloads) ──
def _fs_newest(dirs, prefixes):
    best = None
    for d in dirs:
        try:
            ents = list(os.scandir(d))
        except Exception:
            continue
        for ent in ents:
            try:
                name = ent.name
                if name.startswith("."):
                    continue
                low = name.lower()
                if low.endswith((".crdownload", ".download", ".part", ".tmp", ".partial")):
                    continue
                if prefixes and not any(low.startswith(p) for p in prefixes):
                    continue
                if not ent.is_file():
                    continue
                st = ent.stat()
            except Exception:
                continue
            if best is None or st.st_mtime > best[0]:
                best = (st.st_mtime, st.st_size, ent.path)
    return best

SHOT_IMG = (".png", ".jpg", ".jpeg", ".heic", ".tiff", ".tif", ".gif", ".webp", ".bmp")

def _fs_newest_img(dirs, prefixes):
    best = None
    for d in dirs:
        try:
            ents = list(os.scandir(d))
        except Exception:
            continue
        for ent in ents:
            try:
                name = ent.name
                if name.startswith("."):
                    continue
                low = name.lower()
                if low.endswith((".crdownload", ".download", ".part", ".tmp", ".partial")):
                    continue
                if not low.endswith(SHOT_IMG):
                    continue
                if prefixes and not any(low.startswith(p) for p in prefixes):
                    continue
                if not ent.is_file():
                    continue
                st = ent.stat()
            except Exception:
                continue
            if best is None or st.st_mtime > best[0]:
                best = (st.st_mtime, st.st_size, ent.path)
    return best

try:
    dl_best = _fs_newest([os.path.expanduser("~/Downloads")], None)
    if dl_best:
        print("FS|dl|%d|%d|%s" % (int(dl_best[0] * 1000), int(dl_best[1]), dl_best[2]))
except Exception:
    pass
try:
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
    if os.path.isdir(desk) and os.path.realpath(desk) not in [os.path.realpath(x) for x in shot_dirs]:
        shot_dirs.append(desk)
    shot_best = _fs_newest_img(shot_dirs, ("스크린샷", "screenshot", "screen shot", "screen_shot"))
    if not shot_best:
        shot_best = _fs_newest_img(shot_dirs, None)
    if shot_best:
        print("FS|shot|%d|%d|%s" % (int(shot_best[0] * 1000), int(shot_best[1]), shot_best[2]))
except Exception:
    pass
R770PY`;

function parseAmbientSnapshot(out) {
  const snap = { sys: null, mem: null, disk: null, procs: [], batt: null, wifi: null, cal: null, shift: null, fs: null };
  for (const ln of String(out || "").split(/\r?\n/)) {
    if (ln.indexOf("FS|") === 0) {
      const f = ln.split("|");
      if (f.length >= 5 && (f[1] === "dl" || f[1] === "shot")) {
        if (!snap.fs) snap.fs = { dl: null, shot: null };
        snap.fs[f[1]] = {
          kind: f[1],
          mtime: parseInt(f[2], 10) || 0,
          size: parseInt(f[3], 10) || 0,
          path: f.slice(4).join("|"),
        };
      }
      continue;
    }
    if (ln.indexOf("BAT|") === 0) {
      const b = ln.split("|");
      if (b.length >= 3) {
        snap.batt = {
          pct: parseFloat(b[1]) || 0,
          state: String(b[2] || "unknown"),
          remain: String(b[3] || ""),
          ac: b[4] === "1",
        };
      }
      continue;
    }
    if (ln.indexOf("WIFI|") === 0) {
      try { const w = JSON.parse(ln.slice(5)); if (w && typeof w === "object") snap.wifi = w; } catch (e) {}
      continue;
    }
    if (ln.indexOf("CAL|") === 0) {
      try { const c = JSON.parse(ln.slice(4)); snap.cal = Array.isArray(c) ? c : null; } catch (e) { snap.cal = null; }
      continue;
    }
    if (ln.indexOf("SHIFT|") === 0) {
      try { const sh = JSON.parse(ln.slice(6)); if (Array.isArray(sh)) snap.shift = sh; } catch (e) {}
      continue;
    }
    const p = ln.split("|");
    if (p[0] === "SYS" && p.length >= 9) {
      snap.sys = {
        cpu: parseFloat(p[1]) || 0,
        load: [p[2] || "0", p[3] || "0", p[4] || "0"],
        boot: parseInt(p[5], 10) || 0,
        memTotal: parseInt(p[6], 10) || 0,
        ncpu: parseInt(p[7], 10) || 1,
        nproc: parseInt(p[8], 10) || 0,
      };
    } else if (p[0] === "MEM" && p.length >= 8) {
      snap.mem = {
        pagesize: parseInt(p[1], 10) || 16384,
        active: parseInt(p[2], 10) || 0,
        wired: parseInt(p[3], 10) || 0,
        comp: parseInt(p[4], 10) || 0,
        free: parseInt(p[5], 10) || 0,
        pageins: parseInt(p[6], 10) || 0,
        pageouts: parseInt(p[7], 10) || 0,
      };
    } else if (p[0] === "DISK" && p.length >= 3) {
      snap.disk = { total: parseInt(p[1], 10) || 0, free: parseInt(p[2], 10) || 0 };
    } else if (p[0] === "P" && p.length >= 4) {
      snap.procs.push({ pid: parseInt(p[1], 10) || 0, cpu: parseFloat(p[2]) || 0, rss: parseInt(p[3], 10) || 0 });
    }
  }
  return snap.sys ? snap : null;
}

const AMB_MODULES = [
  "./core/scheduler.ts",
  "./runtime/loop.ts",
  "./ipc/bridge.ts",
  "./mem/pager.ts",
  "./fs/watcher.ts",
  "./net/bridge.rs",
  "./ui/compositor.ts",
  "./cache/lru.ts",
  "./parse/ast.rs",
  "./worker/pool.ts",
  "./store/index.ts",
  "./build/graph.ts",
];
const AMB_SYMBOLS = ["ast::parser", "type::check", "fn::dispatch", "mod::link", "cfg::resolve", "ir::lower", "trait::impl", "expr::fold"];

/* 터미널 문법 팔레트 — 차분한 모노크롬 슬레이트 위에 포인트 2색(보라·민트)만, 일시정지 마지막 10초만 amber */
const AMB_PALETTE = {
  violet: "#B892FF",                 // $ prompt · command verb · blinking cursor
  mint: "#5BE8A0",                   // ok · done · verified · cached · 100% · filled pause bars · [dl]/[shot] tag
  ok: "#5BE8A0",                     // success/status tokens (same crisp mint)
  amber: "#FFBD59",                  // pause meter final 10s only
  text: "rgba(218,226,240,0.72)",    // primary text — Korean titles · values · dates · times · numbers
  filler: "rgba(195,204,220,0.52)",  // secondary — filler words · paths · hashes · flags · tags
  dim: "rgba(165,176,196,0.40)",     // connectors (|-  `-  >>  ---) · punctuation · brackets
};
const AMB_CURSOR_COLOR = "#B892FF";
const AMB_WORD_OK = new Set(["ok", "done", "verified", "cached"]);

const AMB_TOK_RE = /(?:\d{1,2}\/\d{1,2}\([가-힣]\)|\d{1,2}:\d{2}(?:-\d{1,2}:\d{2})?|\d{1,2}h\d{2}m|(?:\.\/|dist\/|out\/|src\/|scripts\/)[\w./-]*|--[A-Za-z][\w-]*|[A-Za-z_]\w*::[A-Za-z_]\w*|[A-Za-z_][\w-]*\.[A-Za-z_][\w.]*|0x[0-9a-f]+|(?=[0-9a-f]*[a-f])[0-9a-f]{4,}(?![A-Za-z0-9])|100%|\d+(?:\.\d+)?(?:ms|kB|MB|GB|G|M|k|%|dBm|Mbps|GHz)|\d+(?:\.\d+)?|[#]+-*|[가-힣]+|[A-Za-z_]\w*|---|->|>>|-[A-Za-z][\w-]*|\.\.\.?|\|-|`-|::|=|:|,|[\[\]()]|\$|\/|\s+|.)/g;

function ambPushSeg(segs, t, c) {
  if (!t) return;
  const last = segs[segs.length - 1];
  if (last && last.c === c) last.t += t;
  else segs.push({ t, c });
}

/* 포인트 색은 ok/done/verified/cached · 100%("mint") 와 $ 프롬프트("violet", tokenizer 가 바로 다음 단어를 칠함) 뿐 —
   나머지는 모두 모노크롬(primary text → secondary filler → dim connector) */
function ambTokClass(tok) {
  if (tok === "$") return "violet";
  if (tok === "100%") return "mint";
  if (AMB_WORD_OK.has(tok)) return "mint";
  if (/^(?:\|-|`-|>>|---|->|::|=|:|,|\/|\.\.\.?)$/.test(tok)) return "dim";
  if (tok === "[" || tok === "]" || tok === "(" || tok === ")") return "dim";
  if (/^\d{1,2}\/\d{1,2}\([가-힣]\)$/.test(tok)) return "text";     // 12/30(수)
  if (/^\d{1,2}:\d{2}(?:-\d{1,2}:\d{2})?$/.test(tok)) return "text";  // 19:55 · 09:45-18:45
  if (/^\d{1,2}h\d{2}m$/.test(tok)) return "text";                    // 3h40m
  if (tok === "종일") return "text";
  if (/^[가-힣]+$/.test(tok)) return "text";
  if (/^[0-9a-f]{4,}$/.test(tok) && /[a-f]/.test(tok)) return "filler"; // hex hashes (before numbers)
  if (/^\d/.test(tok)) return "text";                                  // numbers · ms · kB · %
  if (/^[#]+-*$/.test(tok)) return "filler";                           // progress bar body
  if (/^(?:--|-)[A-Za-z][\w-]*$/.test(tok)) return "filler";           // CLI flags
  if (/^(?:\.\/|dist\/|out\/|src\/|scripts\/)/.test(tok)) return "filler"; // paths
  if (tok.indexOf("::") >= 0) return "filler";                           // ast::parser
  if (/^0x[0-9a-f]+$/.test(tok)) return "filler";                        // hex
  if (/^[A-Za-z_][\w-]*\.[A-Za-z_][\w.]*$/.test(tok)) return "filler";   // ./x.ts · config.json
  if (/^[A-Za-z_]\w*$/.test(tok)) return "filler";                     // filler words · tags · verbs
  return "dim";
}

// 한 줄을 미리 토큰 조각으로 쪼개 둔다 — 부분 타자·덩어리 출력 중에도 색이 흔들리지 않고, 커서가 글자 끝을 따라간다
// (violet 은 `$` 와 그 바로 뒤의 명령어 토큰에만 들어간다)
function tokenizeAmbientLine(ln) {
  const s = String((ln && (ln.text || ln.body)) || "");
  if (ln && ln.tone === "info") return s ? [{ t: s, c: "filler" }] : [];
  const segs = [];
  AMB_TOK_RE.lastIndex = 0;
  let m;
  let expectVerb = false;
  while ((m = AMB_TOK_RE.exec(s)) !== null) {
    const tok = m[0];
    if (!tok) { AMB_TOK_RE.lastIndex += 1; continue; }
    let cls;
    if (tok === "$") {
      cls = "violet";
      expectVerb = true;
    } else if (/^\s+$/.test(tok)) {
      cls = "dim";
    } else if (expectVerb) {
      cls = "violet";
      expectVerb = false;
    } else {
      cls = ambTokClass(tok);
    }
    ambPushSeg(segs, tok, cls);
  }
  AMB_TOK_RE.lastIndex = 0;
  return segs;
}

/* 한글·CJK 넓은 글자를 반영한 터미널 표시 폭(반각=1, 전각=2) — 한글 제목이 줄을 넘지 않게 자른다 */
function ambColWidth(ch) {
  const c = String(ch || " ").codePointAt(0);
  if (
    (c >= 0x1100 && c <= 0x115f) || (c >= 0x2e80 && c <= 0x303e) || (c >= 0x3041 && c <= 0x33ff) ||
    (c >= 0x3400 && c <= 0x4dbf) || (c >= 0x4e00 && c <= 0x9fff) || (c >= 0xa000 && c <= 0xa4cf) ||
    (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff) || (c >= 0xfe30 && c <= 0xfe4f) ||
    (c >= 0xff00 && c <= 0xff60) || (c >= 0xffe0 && c <= 0xffe6)
  ) return 2;
  return 1;
}
function ambTextWidth(s) {
  const str = String(s || "");
  let w = 0;
  for (let i = 0; i < str.length; i++) w += ambColWidth(str.charAt(i));
  return w;
}
function ambClip(s, maxCols) {
  const str = String(s || "");
  const max = maxCols || AMB_MAX_COLS;
  if (ambTextWidth(str) <= max) return str;
  let w = 0, out = "";
  for (let i = 0; i < str.length; i++) {
    const ch = str.charAt(i);
    const cw = ambColWidth(ch);
    if (w + cw > max - 1) break;
    out += ch;
    w += cw;
  }
  return out.replace(/\s+$/, "") + "…";
}
function ambHrMin(remain) {
  const m = String(remain || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return "";
  const h = parseInt(m[1], 10), mi = parseInt(m[2], 10);
  if (!h && !mi) return "";
  return h ? `${h}h${pad(mi)}m` : `${mi}m`;
}
/* 결과 줄 중 진행바([####----]) 같은 줄은 5–9글자 덩어리로 빠르게 촤라락 보여준다 */
function ambLineBurst(ln) {
  if (!ln || ln.typed) return false;
  return /\[[#-]+\]/.test(String(ln.text || ""));
}
function ambFmtClock(ms) {
  const total = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
  return `${Math.floor(total / 60)}:${pad(total % 60)}`;
}
function ambPauseAction(raw) {
  const t = String(raw || "").trim().toLowerCase();
  if (t === "pause") return "pause";
  if (t === "resume") return "resume";
  return null;
}
/* 1분 일시정지 헤더 게이지 — 10초당 1칸, 6칸 ASCII 미터 [||||--] (빈 칸은 -) */
const AMB_PAUSE_SEGS = 6;
function ambPauseSegments(remainingMs) {
  const ms = Number(remainingMs);
  if (!isFinite(ms) || ms <= 0) return 0;
  return Math.max(0, Math.min(AMB_PAUSE_SEGS, Math.ceil(ms / 10000)));
}
/* 마지막 10초(1칸)만 amber — 그 전에는 mint */
function ambPauseBarColor(filled) {
  return filled === 1 ? AMB_PALETTE.amber : AMB_PALETTE.mint;
}

/* ── 새 스크린샷·다운로드 알림 — AMBIENT_CMD 가 4초마다 최신 1개씩 FS|dl·FS|shot 줄로 보내면
   첫 폴은 조용히 시드만 하고, 그 뒤 새 파일(mtime 증가 또는 다른 파일)만 스트림에 한 줄로 알린다 ── */
function ambIsImagePath(p) {
  return /\.(png|jpe?g|heic|tiff?|gif|webp|bmp)$/i.test(String(p || ""));
}
function ambBaseName(p) {
  const s = String(p || "");
  const i = s.lastIndexOf("/");
  return i >= 0 ? s.slice(i + 1) : s;
}
function ambFmtSize(bytes) {
  const n = Math.max(0, Number(bytes) || 0);
  if (n >= 1073741824) return (n / 1073741824).toFixed(1) + "G";
  if (n >= 1048576) return (n / 1048576).toFixed(1) + "M";
  if (n >= 1024) return Math.round(n / 1024) + "K";
  return Math.round(n) + "B";
}
function buildFsNotice(file) {
  const kind = file && file.kind === "shot" ? "shot" : "dl";
  const path = String((file && file.path) || "");
  const name = ambBaseName(path);
  const size = ambFmtSize(file && file.size);
  return {
    tag: "FS",
    fsNotice: true,
    kind,
    path,
    name,
    size,
    text: `[${kind}] new  ${name}  ${size}`,
  };
}
function ambNextFsNotices(seen, fs) {
  if (!fs) return { seen: seen || null, notices: [] };
  if (!seen) {
    return {
      seen: {
        dl: fs.dl && fs.dl.path ? { path: fs.dl.path, mtime: fs.dl.mtime } : null,
        shot: fs.shot && fs.shot.path ? { path: fs.shot.path, mtime: fs.shot.mtime } : null,
      },
      notices: [],
    };
  }
  const next = { dl: seen.dl || null, shot: seen.shot || null };
  const notices = [];
  ["dl", "shot"].forEach((k) => {
    const cur = fs[k];
    if (!cur || !cur.path) return;
    const prev = next[k];
    if (!prev) {
      next[k] = { path: cur.path, mtime: cur.mtime };
      return;
    }
    const newer = cur.mtime > prev.mtime || (cur.mtime === prev.mtime && cur.path !== prev.path);
    if (newer) {
      next[k] = { path: cur.path, mtime: cur.mtime };
      notices.push(buildFsNotice(cur));
    }
  });
  return { seen: next, notices };
}
/* 파일 알림 [copy]/[open]/[dir] 명령 — 경로는 항상 작은따옴표 + escSingle 로 감싸 공백·한글·따옴표·괄호 안전 */
function ambQuoteArgs(paths) {
  return (paths || []).map((p) => `'${escSingle(p)}'`).join(" ");
}
function ambOpenFileCmd(path) {
  return `open '${escSingle(String(path || ""))}' 2>/dev/null`;
}

/* ── 단축 명령: cal · todo · sche · set (+ help) ─────────────────────────────
   대소문자 무관 · 정확히 한 단어일 때만 → 다른 파서(일정 추가·AI·셸)보다 먼저 처리.
   결과는 앰비언트 스트림과 같은 토큰 팔레트·타이포(10px mono)로 찍고, 실행 즉시
   앰비언트를 AMBIENT_PAUSE_MS(1분) 동안 멈춰 결과를 차분히 읽을 수 있게 한다. */
const SHORTCUT_IDS = { cal: "cal", todo: "todo", sche: "sche", set: "set", help: "help" };
const SHORTCUT_PREVIEW = {
  cal: "cal · upcoming calendar (next 8)",
  todo: "todo · reminders / to do list",
  sche: "sche · shift schedule · next 7 days",
  set: "set · mac system status",
  help: "help · shortcut commands",
};
const SHORTCUT_MAX_COLS = 58;

function parseShortcutAction(raw, mode) {
  const m = mode || "auto";
  if (m !== "auto" && m !== "sh") return null;
  const t = String(raw || "").trim().toLowerCase();
  if (!t) return null;
  return SHORTCUT_IDS[t] || null;
}

const SHORTCUT_CAL_CMD = `/usr/bin/python3 - <<'R770PY'
import json, os, subprocess, datetime

tz = datetime.timezone(datetime.timedelta(hours=9))
now = datetime.datetime.now(tz)
wd = ["월", "화", "수", "목", "금", "토", "일"]
cal_path = "/tmp/r770-tile-cal.json"

def parse_dt(v):
    s = str(v or "").strip()
    if not s:
        return None
    try:
        if s.endswith("Z"):
            return datetime.datetime.fromisoformat(s[:-1]).replace(tzinfo=datetime.timezone.utc).astimezone(tz)
        if "T" in s:
            return datetime.datetime.fromisoformat(s[:19]).replace(tzinfo=tz)
        return datetime.datetime.fromisoformat(s[:10] + "T00:00:00").replace(tzinfo=tz)
    except Exception:
        return None

def load_cache():
    if not os.path.exists(cal_path):
        return None
    try:
        evs = json.load(open(cal_path, encoding="utf-8"))
    except Exception:
        return None
    if isinstance(evs, dict):
        evs = evs.get("events") or evs.get("items") or []
    return evs if isinstance(evs, list) else None

JXA = '''
  var out = [];
  try {
    var nowd = new Date();
    var from = new Date(nowd.getFullYear(), nowd.getMonth() - 1, 1, 0, 0, 0);
    var to = new Date(nowd.getFullYear(), nowd.getMonth() + 6, 1, 0, 0, 0);
    var app = Application("Calendar");
    var cals = app.calendars();
    for (var i = 0; i < cals.length; i++) {
      var c = cals[i];
      var nm = "";
      try { nm = String(c.name()); } catch (e) { continue; }
      if (nm.indexOf("가족") < 0 && nm.indexOf("개인") < 0) continue;
      if (nm.indexOf("근무") >= 0) continue;
      var evs = [];
      try { evs = c.events.whose({ startDate: { _greaterThanEquals: from } })(); } catch (e) { continue; }
      for (var j = 0; j < evs.length && j < 300; j++) {
        var ev = evs[j];
        var st = null;
        try { st = ev.startDate(); } catch (e) { continue; }
        if (!st || st.getTime() > to.getTime()) continue;
        var tt = "";
        try { tt = String(ev.summary()); } catch (e) { continue; }
        if (!tt) continue;
        var ad = false;
        try { ad = (ev.alldayEvent() === true); } catch (e) { ad = false; }
        out.push({ t: tt, s: st.toISOString(), a: ad });
      }
    }
  } catch (e) {}
  JSON.stringify(out);
'''

def live_events():
    try:
        r = subprocess.run(["osascript", "-l", "JavaScript", "-e", JXA], capture_output=True, text=True, timeout=8)
        if r.returncode == 0 and r.stdout.strip():
            evs = json.loads(r.stdout)
            if isinstance(evs, list):
                return evs
    except Exception:
        pass
    return None

evs = load_cache()
src = "cache"
if evs is None:
    evs = live_events()
    src = "live"
if evs is None:
    print("MISS|calendar cache not ready (/tmp/r770-tile-cal.json)")
    raise SystemExit(0)

up = []
for e in evs:
    if not isinstance(e, dict):
        continue
    title = " ".join(str(e.get("t") or e.get("title") or e.get("summary") or "").split())
    if not title:
        continue
    if "로건" in title or "릴리" in title:
        continue
    cname = str(e.get("cal") or e.get("calendar") or "")
    if "근무" in cname:
        continue
    st = parse_dt(e.get("s") or e.get("start"))
    if not st:
        continue
    ed = parse_dt(e.get("e") or e.get("end")) or st
    ad = bool(e.get("a") or e.get("all_day"))
    if ed < now and not (ad and ed.date() >= now.date()):
        continue
    up.append((st, ad, title))
up.sort(key=lambda x: x[0])
rows = up[:8]
print("SRC|" + src + "|" + str(len(up)))
for st, ad, title in rows:
    tm = "종일" if ad else ("%02d:%02d" % (st.hour, st.minute))
    print("ROW|%d/%d(%s)|%s|%s" % (st.month, st.day, wd[st.weekday()], tm, title.replace("|", " ")))
R770PY`;

const SHORTCUT_TODO_CMD = `/usr/bin/python3 - <<'R770PY'
import json, os, subprocess

rem_path = "/tmp/r770-tile-rem.json"

def load_cache():
    if not os.path.exists(rem_path):
        return None
    try:
        rems = json.load(open(rem_path, encoding="utf-8"))
    except Exception:
        return None
    if isinstance(rems, dict):
        rems = rems.get("todos") or rems.get("items") or rems.get("reminders") or []
    return rems if isinstance(rems, list) else None

JXA = '''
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
        out.push({ name: r.name(), list: ln, dueTs: dueTs, dueStr: dueStr });
      }
    }
    out.sort(function(a, b) { return a.dueTs - b.dueTs; });
  } catch (e) {}
  JSON.stringify(out.slice(0, 15));
'''

def live_items():
    try:
        r = subprocess.run(["osascript", "-l", "JavaScript", "-e", JXA], capture_output=True, text=True, timeout=8)
        if r.returncode == 0 and r.stdout.strip():
            items = json.loads(r.stdout)
            if isinstance(items, list):
                return items
    except Exception:
        pass
    return None

items = load_cache()
src = "cache"
if items is None:
    items = live_items()
    src = "live"
if items is None:
    print("MISS|reminders cache not ready (/tmp/r770-tile-rem.json)")
    raise SystemExit(0)

rows = []
for r in items:
    if not isinstance(r, dict):
        continue
    name = " ".join(str(r.get("name") or r.get("t") or r.get("title") or "").split())
    if not name:
        continue
    due = str(r.get("dueStr") or r.get("due") or r.get("d") or "").strip()
    if len(due) >= 10:
        due = due[5:7] + "/" + due[8:10]
    rows.append((name, due))
    if len(rows) >= 8:
        break
print("SRC|" + src + "|" + str(len(rows)))
for name, due in rows:
    print("ROW|%s|%s" % (name.replace("|", " "), due))
R770PY`;

const SHORTCUT_SCHE_CMD = `/usr/bin/python3 - <<'R770PY'
import json, os, subprocess, datetime, time

cache_path = "/tmp/r770-term-shift.json"
url = "https://textdb.dev/api/data/4d0e3219-99c9-44c5-b3db-1ef72b88de12"
store = None
src = "cache"
if os.path.exists(cache_path) and (time.time() - os.path.getmtime(cache_path)) < 600:
    try:
        store = json.load(open(cache_path, encoding="utf-8"))
    except Exception:
        store = None
if store is None:
    fresh = None
    try:
        r = subprocess.run(["curl", "-sS", "-m", "3", url], capture_output=True, text=True, timeout=4)
        if r.returncode == 0 and r.stdout.strip():
            d = json.loads(r.stdout).get("shifts", {})
            fresh = {"logan": d.get("logan", {}), "lilly": d.get("lilly", {})}
    except Exception:
        fresh = None
    if fresh is not None:
        store = fresh
        src = "live"
        try:
            tmp = cache_path + ".tmp"
            open(tmp, "w", encoding="utf-8").write(json.dumps(fresh, ensure_ascii=False))
            os.replace(tmp, cache_path)
        except Exception:
            pass
    else:
        try:
            store = json.load(open(cache_path, encoding="utf-8"))
        except Exception:
            store = None
        src = "stale" if store else "none"
if not isinstance(store, dict):
    print("MISS|shift cache not ready (/tmp/r770-term-shift.json) — My Shift unreachable")
    raise SystemExit(0)
tz = datetime.timezone(datetime.timedelta(hours=9))
today = datetime.datetime.now(tz).date()
wd = ["월", "화", "수", "목", "금", "토", "일"]
print("SRC|" + src + "|7")
for i in range(1, 8):
    dd = today + datetime.timedelta(days=i)
    dk = dd.strftime("%Y-%m-%d")
    vals = []
    for who in ("logan", "lilly"):
        ent = (store.get(who) or {}).get(dk) or {}
        typ = ent.get("type") or ""
        if typ == "work":
            v = str(ent.get("start") or "?") + "-" + str(ent.get("end") or "?")
        elif typ == "away":
            v = str(ent.get("label") or "AWAY")
        else:
            v = "OFF"
        vals.append(v.replace("|", " "))
    print("ROW|%d/%d(%s)|%s|%s" % (dd.month, dd.day, wd[dd.weekday()], vals[0], vals[1]))
R770PY`;

/* set --status — 앰비언트 스냅샷(배터리·와이파이·메모리·디스크·로드·CPU·부팅시각)을 그대로 트리로 찍는다 */
function buildSystemStatusLines(snap) {
  const lines = ["$ set --status"];
  if (!snap || !snap.sys) return lines.concat(["  `- system snapshot unavailable"]);
  const s = snap.sys || {};
  const m = snap.mem || null;
  const d = snap.disk || null;
  const gb = (b) => (b / 1073741824).toFixed(1) + "G";
  const rows = [];
  if (snap.batt && typeof snap.batt.pct === "number") {
    const b = snap.batt;
    const pct = Math.max(0, Math.min(100, Math.round(b.pct)));
    const w = 10;
    const f = Math.max(0, Math.min(w, Math.round((w * pct) / 100)));
    const bar = "#".repeat(f) + "-".repeat(w - f);
    const rem = ambHrMin(b.remain);
    rows.push(`batt   ${pct}%  ${String(b.state || "unknown")}${rem ? "  " + rem + " left" : ""}  [${bar}]`);
  } else {
    rows.push("batt   n/a");
  }
  if (snap.wifi && snap.wifi.state === "connected") {
    const w = snap.wifi;
    const raw = String(w.ssid || "").trim();
    const ssid = (!raw || /redacted/i.test(raw)) ? "(redacted)" : ambClip(raw, 20);
    const bits = [ssid];
    if (w.band) bits.push(String(w.band));
    if (w.ch) bits.push("ch " + w.ch);
    if (w.rate) bits.push(String(w.rate) + "Mbps");
    if (w.rssi) bits.push("rssi " + w.rssi + "dBm");
    rows.push("wifi   " + bits.join("  "));
  } else {
    rows.push("wifi   not connected");
  }
  if (m) {
    const pg = m.pagesize || 16384;
    const used = (m.active + m.wired + m.comp) * pg;
    const tot = s.memTotal || 0;
    const freeM = Math.round((m.free * pg) / 1048576);
    rows.push(`mem    ${gb(used)} / ${gb(tot)}  free ${freeM}M`);
  }
  if (d) rows.push(`disk   ${gb(d.free)} free / ${gb(d.total)}`);
  const upSec = s.boot ? Math.max(0, Math.floor(Date.now() / 1000 - s.boot)) : 0;
  const upD = Math.floor(upSec / 86400);
  const upH = Math.floor((upSec % 86400) / 3600);
  const upM = Math.floor((upSec % 3600) / 60);
  const upStr = (upD ? upD + "d " : "") + pad(upH) + "h " + pad(upM) + "m";
  rows.push(`load   ${s.load[0]}  ${s.load[1]}  ${s.load[2]}  cpu ${Math.round(s.cpu || 0)}%  ${s.ncpu || "?"} cores`);
  rows.push(`up     ${upStr}`);
  rows.forEach((r, i) => lines.push(ambClip("  " + (i === rows.length - 1 ? "`-" : "|-") + " " + r, SHORTCUT_MAX_COLS)));
  return lines;
}

async function runShortcutAction(act) {
  if (act === "set") {
    try {
      const snap = parseAmbientSnapshot(runOut(await run(AMBIENT_CMD)));
      if (snap) return buildSystemStatusLines(snap);
    } catch (e) {}
    return ["$ set --status", "  `- system snapshot unavailable"];
  }
  if (act === "help") {
    return [
      "$ help --shortcuts",
      "  |- cal    upcoming calendar (next 8)",
      "  |- todo   reminders / to do list",
      "  |- sche   work shift · next 7 days",
      "  |- set    batt · wifi · mem · disk · load · cpu · uptime",
      "  |- pause / resume · clear · shift · swap 1218",
      "  `- ?질문 AI · ??질문 GPT · 그 밖엔 셸 명령",
    ];
  }
  let cmd = "";
  if (act === "cal") cmd = SHORTCUT_CAL_CMD;
  else if (act === "todo") cmd = SHORTCUT_TODO_CMD;
  else if (act === "sche") cmd = SHORTCUT_SCHE_CMD;
  const head = act === "cal" ? "$ cal --next" : act === "todo" ? "$ todo --list" : "$ shift --next 7";
  if (!cmd) return [head, "  `- unknown shortcut"];
  let raw = "";
  try {
    raw = runOut(await run(cmd)).trim();
  } catch (e) {
    raw = "";
  }
  const rows = [];
  let miss = "";
  for (const ln of raw.split(/\r?\n/)) {
    const p = ln.split("|");
    if (p[0] === "MISS") miss = p[1] || "cache not ready";
    else if (p[0] === "ROW") rows.push(p.slice(1));
  }
  if (miss) return [head, "  `- " + ambClip(miss, SHORTCUT_MAX_COLS - 6)];
  if (!rows.length) {
    const empty = act === "cal" ? "no upcoming events" : act === "todo" ? "no open reminders" : "no shift data";
    return [head, "  `- " + empty];
  }
  const lines = [head];
  rows.forEach((r, i) => {
    const conn = i === rows.length - 1 ? "`-" : "|-";
    let body = "";
    if (act === "cal") body = `${r[0]} ${r[1]}  ${r[2] || ""}`;
    else if (act === "todo") body = `[ ] ${r[0]}` + (r[1] ? `  ${r[1]}` : "");
    else body = `${r[0]} logan: ${r[1] || "OFF"}  lilly: ${r[2] || "OFF"}`;
    lines.push(ambClip(`  ${conn} ${body}`, SHORTCUT_MAX_COLS));
  });
  return lines;
}

function ambRand(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}
function ambHex(n, len) {
  let s = (Math.abs(Math.floor(n)) >>> 0).toString(16);
  while (s.length < len) s = "0" + s;
  return s.slice(-len);
}

// 한 블록 = 실제 맥 지표(snap) + 개인 정보(배터리·와이파이·다음 일정 5·근무표)를 재료로 만든 터미널 로그 묶음
// 첫 줄은 `$ ...` 프롬프트(한 글자씩 타이핑) → 결과 줄은 촤르륵 캐스케이드 — 한 줄 최대 54칸(한글 2칸)
function buildBatteryBlock(batt, st) {
  if (!batt || typeof batt.pct !== "number") return null;
  const pct = Math.max(0, Math.min(100, Math.round(batt.pct)));
  const w = 10;
  const f = Math.max(0, Math.min(w, Math.round((w * pct) / 100)));
  const bar = "#".repeat(f) + "-".repeat(w - f);
  const state = String(batt.state || "unknown");
  const rem = ambHrMin(batt.remain);
  const tail = batt.ac ? "ac power" : "on battery";
  const v = (st && typeof st.battAlt === "number" ? st.battAlt++ : Math.floor(Math.random() * 2)) % 2;
  const head = { tone: "cmd", text: "$ pmset -g batt", typed: true };
  if (v === 0) {
    return [
      head,
      { tone: "sys", text: `  |- ${pct}%  ${state}` + (rem ? `  ${rem} left` : "") },
      { tone: "sys", text: `  \`- [${bar}] ${pct}%  ${tail}` },
    ];
  }
  return [
    head,
    { tone: "sys", text: `  |- [pwr] batt ${pct}%  ${state}` + (rem ? `  ${rem}` : "") },
    { tone: "sys", text: `  \`- [${bar}] ${pct}%  ${tail}` },
  ];
}

function buildWifiBlock(wifi, st) {
  if (!wifi || wifi.state === "off" || wifi.state === "none") return null;
  const raw = String(wifi.ssid || "").trim();
  const ssid = (!raw || raw === "<redacted>" || /redacted/i.test(raw)) ? "(redacted)" : ambClip(raw, 16);
  const chan = [wifi.band || "", wifi.ch ? "ch " + wifi.ch : ""].filter(Boolean).join(" ");
  const rssi = wifi.rssi ? "rssi " + String(wifi.rssi) + "dBm" : "";
  const rate = wifi.rate ? "rate " + String(wifi.rate) + "Mbps" : "";
  const v = (st && typeof st.wifiAlt === "number" ? st.wifiAlt++ : Math.floor(Math.random() * 2)) % 2;
  const head = { tone: "cmd", text: "$ networksetup -getairportnetwork en0", typed: true };
  if (v === 0) {
    const tail = [rate, rssi].filter(Boolean).join("  ") || "state connected";
    return [
      head,
      { tone: "sys", text: `  |- SSID  ${ssid}` + (chan ? `  ${chan}` : "") },
      { tone: "sys", text: `  \`- ${tail}` },
    ];
  }
  const tail = [rate, "state connected"].filter(Boolean).join("  ");
  return [
    head,
    { tone: "sys", text: `  |- wifi ${ssid}` + (chan ? `  ${chan}` : "") + (rssi ? `  ${rssi}` : "") },
    { tone: "sys", text: `  \`- ${tail}` },
  ];
}

function buildCalBlock(cal) {
  if (!Array.isArray(cal) || !cal.length) return null;
  const items = cal.slice(0, 5);
  const lines = [{ tone: "cmd", text: "$ cal --next 5", typed: true }];
  for (let i = 0; i < items.length; i++) {
    const it = items[i] || [];
    const date = String(it[0] || "");
    const tm = String(it[1] || "");
    const title = String(it[2] || "");
    if (!date && !title) continue;
    const conn = i === items.length - 1 ? "`-" : "|-";
    lines.push({ tone: "cal", text: `  ${conn} ${date} ${tm}  ${title}` });
  }
  return lines.length > 1 ? lines : null;
}

function buildShiftBlock(shift, st) {
  if (!Array.isArray(shift) || !shift.length) return null;
  const v = (st && typeof st.shiftAlt === "number" ? st.shiftAlt++ : 0) % 2;
  const tom = shift[1] || shift[0];
  if (v === 1) {
    const up = shift.slice(1).filter((r) => r && ((r.logan && r.logan !== "OFF") || (r.lilly && r.lilly !== "OFF"))).slice(0, 3);
    if (up.length) {
      const lines = [{ tone: "cmd", text: `$ shift --next ${up.length}`, typed: true }];
      up.forEach((r, i) => {
        const conn = i === up.length - 1 ? "`-" : "|-";
        lines.push({ tone: "shift", text: `  ${conn} ${r.md}  logan ${r.logan || "OFF"}  lilly ${r.lilly || "OFF"}` });
      });
      return lines;
    }
  }
  return [
    { tone: "cmd", text: "$ shift --tomorrow", typed: true },
    { tone: "shift", text: `  |- ${tom.md}  logan: ${tom.logan || "OFF"}` },
    { tone: "shift", text: `  \`- ${tom.md}  lilly: ${tom.lilly || "OFF"}` },
  ];
}

function buildAmbientBlock(snap, st) {
  const s = snap.sys || {};
  const m = snap.mem || null;
  const d = snap.disk || null;
  const procs = snap.procs || [];
  const pg = (m && m.pagesize) || 16384;
  const load = s.load || ["0", "0", "0"];
  const gb = (b) => (b / 1073741824).toFixed(1);
  const kbUnit = (kb) => {
    const v = kb / 1024;
    return v >= 1024 ? (v / 1024).toFixed(1) + "G" : Math.round(v) + "M";
  };
  const ms = (lo, hi, dec) => (lo + Math.random() * (hi - lo)).toFixed(dec === undefined ? 1 : dec) + "ms";
  const hex8 = () => ambHex(((s.boot || 0) ^ Math.floor(((m ? m.active : 0) + (st.seq + 1) * 2654435761 + Math.floor(Math.random() * 65536) * 40503) % 2147483647)) >>> 0, 8);
  const hex4 = () => hex8().slice(0, 4);
  const pickProc = () => (procs.length ? procs[Math.floor(Math.random() * Math.min(procs.length, 3))] : null);
  const pidOf = (p) => (p ? p.pid : 1000 + Math.floor(Math.random() * 8000));
  const rssOf = (p) => (p ? kbUnit(p.rss) : "120M");
  const bar = (pct, width) => {
    const w = width || 8;
    const f = Math.max(0, Math.min(w, Math.round((w * pct) / 100)));
    return "#".repeat(f) + "-".repeat(w - f);
  };

  const devTemplates = [
    // vite build — prompt + steps + tree child + progress + summary
    () => {
      const pct = 40 + Math.floor(Math.random() * 45);
      const tot = 24 + Math.floor(Math.random() * 20);
      const done = Math.max(1, Math.round((tot * pct) / 100));
      return [
        { tone: "cmd", text: "$ vite build --mode prod", typed: true },
        { tone: "build", text: `[1/4] resolve deps (${100 + Math.floor(Math.random() * 120)} pkgs)` },
        { tone: "build", text: `  |- ${ambRand(AMB_MODULES)} -> cached (${ms(0.2, 1.8)})` },
        { tone: "build", text: `[2/4] parse ast :: ${20 + Math.floor(Math.random() * 30)} modules` },
        { tone: "build", text: `  >> transform [${bar(pct)}] ${pct}%  ${done}/${tot}` },
        { tone: "ok", text: `--- build ok in ${ms(90, 240, 0)} (0 warnings) ---` },
      ];
    },
    // cargo check — prompt + compile + tree children + summary
    () => {
      const pr = pickProc();
      return [
        { tone: "cmd", text: "$ cargo check --workspace", typed: true },
        { tone: "build", text: `[1/3] compile ${ambRand(AMB_SYMBOLS)} [${hex8().slice(0, 6)}]` },
        { tone: "sys", text: `  |- ./net/bridge.rs [pid:${pidOf(pr)}] rss ${rssOf(pr)}` },
        { tone: "ok", text: `  \`- crc ${hex8()}  [verified]` },
        { tone: "ok", text: `--- check ok in ${ms(120, 320, 0)} (0 errors) ---` },
      ];
    },
    // tsc — prompt + typecheck + tree child + full bar + summary
    () => [
      { tone: "cmd", text: "$ tsc --noEmit --incremental", typed: true },
      { tone: "build", text: `[1/3] typecheck ${ambRand(AMB_SYMBOLS)} [${hex8().slice(0, 6)}]` },
      { tone: "build", text: `  |- ${ambRand(AMB_MODULES)} -> cached (${ms(0.3, 2.2)})` },
      { tone: "build", text: `  >> link      [${bar(100)}] 100%  ${ms(8, 26, 0)}` },
      { tone: "ok", text: `--- tsc done in ${ms(140, 380, 0)} ---` },
    ],
    // node sync — prompt + scan + tree child + gc + bundle ok
    () => [
      { tone: "cmd", text: "$ node scripts/sync-state.mjs", typed: true },
      { tone: "build", text: `[1/2] scan ${ambRand(AMB_MODULES)}  files=${120 + Math.floor(Math.random() * 880)}` },
      { tone: "ok", text: `  |- ${ambRand(AMB_MODULES)} -> cached (${ms(0.4, 1.9)})` },
      { tone: "mem", text: `  .. gc sweep: ${8 + Math.floor(Math.random() * 40)} objs -> ${2 + Math.floor(Math.random() * 9)} freed (${ms(0.2, 1.2)})` },
      { tone: "ok", text: `[ok] dist/bundle.${hex4()}.js  ${(18 + Math.random() * 64).toFixed(1)}kB` },
    ],
    // live system monitor — real vm_stat / sysctl / ps values
    () => {
      const pr = pickProc();
      const out = [
        { tone: "cmd", text: "$ sysmon --live", typed: true },
        { tone: "sys", text: `[sys] load ${load[0]} / ${load[1]}  cpu ${Math.round(s.cpu || 0)}%` },
        { tone: "sys", text: `  |- ${ambRand(AMB_MODULES)} [pid:${pidOf(pr)}] rss ${rssOf(pr)}` },
      ];
      if (m) {
        const usedG = gb((m.active + m.wired + m.comp) * pg);
        const totG = gb(s.memTotal || 0);
        const freeM = Math.round((m.free * pg) / 1048576);
        out.push({ tone: "mem", text: `[mem] ${usedG}G / ${totG}G  free ${freeM}M` });
        if (d) out.push({ tone: "io", text: `[io]  disk ${gb(d.free)}G free  in:${m.pageins}` });
      }
      out.push({ tone: "tick", text: "> watching for changes..." });
      return out;
    },
    // progress steps + summary (prompt + gc/transform/link + ok)
    () => {
      const pct = 25 + Math.floor(Math.random() * 50);
      const tot = 24 + Math.floor(Math.random() * 20);
      const done = Math.max(1, Math.round((tot * pct) / 100));
      return [
        { tone: "cmd", text: "$ node scripts/build.mjs", typed: true },
        { tone: "mem", text: `  .. gc sweep: ${8 + Math.floor(Math.random() * 40)} objs -> ${2 + Math.floor(Math.random() * 9)} freed (${ms(0.2, 1.2)})` },
        { tone: "build", text: `[3/4] transform [${bar(pct)}] ${pct}%  ${done}/${tot}` },
        { tone: "build", text: `[4/4] link      [${bar(100)}] 100%  ${ms(8, 26, 0)}` },
        { tone: "ok", text: `--- build ok in ${ms(90, 240, 0)} (0 warnings) ---` },
      ];
    },
    // parse tree block
    () => {
      const pr = pickProc();
      return [
        { tone: "cmd", text: "$ tsc --noEmit", typed: true },
        { tone: "build", text: `[2/4] parse ast :: ${20 + Math.floor(Math.random() * 30)} modules` },
        { tone: "build", text: `  |- ${ambRand(AMB_MODULES)} -> cached (${ms(0.2, 1.8)})` },
        { tone: "sys", text: `  |- ./net/bridge.rs [pid:${pidOf(pr)}] rss ${rssOf(pr)}` },
        { tone: "ok", text: `  \`- crc ${hex8()}  [verified]` },
      ];
    },
    // short prompt block
    () => [
      { tone: "cmd", text: "$ cargo check --workspace", typed: true },
      { tone: "build", text: `[1/2] bundle chunk-${hex4()}.js  gzip ${(6 + Math.random() * 14).toFixed(1)}kB` },
      { tone: "ok", text: `[ok] ${ambRand(AMB_MODULES)}  ${ms(0.3, 1.4)}` },
    ],
  ];

  // 개인 정보 블록(실제 값) — 있을 때만 덱에 들어간다
  const infoMap = {};
  if (snap.batt && typeof snap.batt.pct === "number") infoMap.batt = () => buildBatteryBlock(snap.batt, st);
  if (snap.wifi && snap.wifi.state === "connected") infoMap.wifi = () => buildWifiBlock(snap.wifi, st);
  if (Array.isArray(snap.cal) && snap.cal.length) infoMap.cal = () => buildCalBlock(snap.cal);
  if (Array.isArray(snap.shift) && snap.shift.length) infoMap.shift = () => buildShiftBlock(snap.shift, st);

  if (!st.noticed) st.noticed = {};
  if (typeof st.seq !== "number") st.seq = 0;
  if (!Array.isArray(st.deck)) st.deck = [];
  if (!Array.isArray(st.infoDeck)) st.infoDeck = [];
  if (typeof st.lastBlock !== "number") st.lastBlock = -1;
  if (typeof st.lastInfo !== "string") st.lastInfo = "";
  if (typeof st.infoGap !== "number") st.infoGap = AMB_INFO_GAP_MIN;
  if (typeof st.battAlt !== "number") st.battAlt = 0;
  if (typeof st.wifiAlt !== "number") st.wifiAlt = 0;
  if (typeof st.shiftAlt !== "number") st.shiftAlt = 0;

  const finalize = (lines) => lines.map((ln, i) => {
    const last = i === lines.length - 1;
    const typed = !!ln.typed;
    const gap = last
      ? AMB_BLOCK_PAUSE_MIN + Math.random() * (AMB_BLOCK_PAUSE_MAX - AMB_BLOCK_PAUSE_MIN)
      : typed
        ? AMB_ENTER_BEAT_MIN + Math.random() * (AMB_ENTER_BEAT_MAX - AMB_ENTER_BEAT_MIN)
        : AMB_OUT_LINE_MIN + Math.random() * (AMB_OUT_LINE_MAX - AMB_OUT_LINE_MIN);
    return {
      tone: ln.tone || "sys",
      text: ambClip(String(ln.text || "").replace(/\s*\r?\n\s*/g, " "), AMB_MAX_COLS),
      crisp: typed,
      typed,
      tight: !last,
      gapAfter: gap,
    };
  });

  // 캐시가 없을 때는 한 번만 조용히 알려 준다
  if (!infoMap.cal && !st.noticed.cal) {
    st.noticed.cal = true;
    return finalize([{ tone: "info", text: "[info] cal cache empty" }]);
  }
  if (!infoMap.shift && !st.noticed.shift) {
    st.noticed.shift = true;
    return finalize([{ tone: "info", text: "[info] shift cache empty" }]);
  }

  const infoKeys = Object.keys(infoMap);
  let lines = null;

  // 개발 블록 8–10개마다 한 번씩 개인 정보 블록(batt → wifi → cal → shift 순환)을 끼워 넣는다
  if (infoKeys.length && st.infoGap <= 0) {
    st.infoDeck = st.infoDeck.filter((k) => infoMap[k]);
    if (!st.infoDeck.length) {
      st.infoDeck = infoKeys.slice();
      for (let i = st.infoDeck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = st.infoDeck[i]; st.infoDeck[i] = st.infoDeck[j]; st.infoDeck[j] = t;
      }
      if (st.infoDeck.length > 1 && st.infoDeck[st.infoDeck.length - 1] === st.lastInfo) {
        const t = st.infoDeck[st.infoDeck.length - 1];
        st.infoDeck[st.infoDeck.length - 1] = st.infoDeck[0];
        st.infoDeck[0] = t;
      }
    }
    let guard = st.infoDeck.length;
    while (guard-- > 0 && !lines) {
      const k = st.infoDeck.pop();
      if (!k || !infoMap[k]) continue;
      const r = infoMap[k]();
      if (r && r.length) {
        lines = r;
        st.lastInfo = k;
        st.infoGap = AMB_INFO_GAP_MIN + Math.floor(Math.random() * (AMB_INFO_GAP_MAX - AMB_INFO_GAP_MIN + 1)); // 다음 정보 블록까지 개발 블록 8–10개
      }
    }
  }

  if (!lines) {
    if (!st.deck.length) {
      st.deck = [];
      for (let i = 0; i < devTemplates.length; i++) st.deck.push(i);
      for (let i = st.deck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = st.deck[i]; st.deck[i] = st.deck[j]; st.deck[j] = t;
      }
    }
    for (let guard = 0; guard < devTemplates.length && !lines; guard++) {
      const k = st.deck.pop();
      if (k === st.lastBlock && st.deck.length) { st.deck.unshift(k); continue; }
      const r = devTemplates[k]();
      if (r && r.length) {
        lines = r;
        st.lastBlock = k;
        st.infoGap = Math.max(0, st.infoGap - 1);
      }
    }
  }
  if (!lines) return null;
  return finalize(lines);
}

function capStreamLines(arr) {
  const out = [];
  let amb = 0;
  for (let i = arr.length - 1; i >= 0; i--) {
    const it = arr[i];
    if (it && it.amb) {
      if (amb >= AMBIENT_MAX) continue;
      amb++;
    }
    out.push(it);
    if (out.length >= STREAM_MAX) break;
  }
  return out.reverse();
}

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
home = os.path.expanduser("~")
wrap_dirs = [
    home + "/.local/bin",
    home + "/.claude/local",
    "/opt/homebrew/bin",
    "/usr/local/bin",
    home + "/.npm-global/bin",
    home + "/.bun/bin",
]
base_path = os.environ.get("PATH", "") or "/usr/bin:/bin:/usr/sbin:/sbin"
ext_path = ":".join(wrap_dirs) + ":" + base_path
cands = [os.environ.get("R770_CLAUDE_BIN", "").strip()]
cands += [d + "/claude" for d in wrap_dirs]
cands += [shutil.which("claude", path=ext_path) or ""]
claude = None
for c in cands:
    if c and os.path.isfile(c) and os.access(c, os.X_OK):
        claude = c
        break
if not claude:
    print("NO_CLAUDE")
    raise SystemExit(0)

# Attach lightweight local context (upcoming calendar)
ctx = []
try:
    KST = timezone(timedelta(hours=9))
    now = datetime.now(KST)
    raw = json.load(open("/tmp/r770-tile-cal.json", encoding="utf-8"))
    evs = raw.get("events") if isinstance(raw, dict) else raw
    up = []
    for e in (evs or []):
        if not isinstance(e, dict):
            continue
        t = str(e.get("t") or e.get("title") or "")
        st = str(e.get("s") or e.get("start") or "")
        if not t or not st:
            continue
        if "로건" in t or "릴리" in t:
            continue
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
env["PATH"] = ext_path
env.setdefault("HOME", home)
try:
    r = subprocess.run([claude, "-p", prompt], capture_output=True, text=True, timeout=30, env=env, cwd=home)
    out = (r.stdout or "").strip()
    err = (r.stderr or "").strip() or out
    if r.returncode == 0 and out:
        print("OK:" + out)
    else:
        low = ((r.stderr or "") + " " + out).lower()
        if any(k in low for k in ["not logged in", "invalid api key", "unauthorized", "authentication", "please log in", "/login", "api key"]):
            print("NEED_LOGIN:" + (err.replace(chr(10), " ")[:140] or "login required"))
        else:
            print("CLAUDE_ERR:" + ((err.replace(chr(10), " ")[:140]) or ("exit %d" % r.returncode)))
except subprocess.TimeoutExpired:
    print("CLAUDE_TIMEOUT:no answer in 30s")
except Exception as ex:
    print("CLAUDE_ERR:" + str(ex)[:140])
`;
  return Promise.resolve()
    .then(() => run(`/usr/bin/python3 -c '${escSingle(py)}' '${qEsc}' 2>&1`))
    .then((res) => {
      const out = runOut(res).trim();
      if (out.startsWith("OK:")) return { ok: true, provider: "claude-cli", text: out.slice(3).trim() };
      if (out === "NO_CLAUDE") return { ok: false, noCli: true, diag: "claude: not installed — probed ~/.local/bin · ~/.claude/local · /opt/homebrew/bin · /usr/local/bin · ~/.npm-global/bin · ~/.bun/bin" };
      if (out.startsWith("NEED_LOGIN:")) return { ok: false, needLogin: true, diag: "claude: not logged in — run `claude` in Terminal and /login" };
      if (out.startsWith("CLAUDE_TIMEOUT:")) return { ok: false, diag: "claude: timeout (30s, no answer)" };
      if (out.startsWith("CLAUDE_ERR:")) return { ok: false, diag: "claude: " + (out.slice(11).trim() || "cli error") };
      return { ok: false, diag: "claude: " + (out.slice(0, 120) || "cli error") };
    })
    .catch((e) => ({ ok: false, diag: "claude: " + String((e && e.message) || e) }));
}

function askAiQuery(question, preferProvider) {
  const prefer = preferProvider === "openai" ? "openai" : "gemini";
  const viaKeys = (claudeDiag) =>
    askAiQueryLegacy(question, prefer).then((lr) => {
      if (lr.ok) return lr;
      const diag = [];
      if (claudeDiag) diag.push(claudeDiag);
      diag.push(...(lr.diag || []));
      return {
        ok: false,
        err: lr.err || "AI backend unavailable",
        diag,
        hint: "AI 사용 불가 — Terminal에서 `claude` 로그인(/login) 하거나 ~/.r770-ai-keys.json 에 {\"gemini\":\"키\"} 추가",
      };
    });
  if (prefer === "openai") return viaKeys(null);
  return askClaudeCli(question).then((cr) => {
    if (cr.ok) return cr;
    return viaKeys(cr.diag || null);
  });
}

function askAiQueryLegacy(question, preferProvider) {
  const qB64 = btoa(unescape(encodeURIComponent(String(question || ""))));
  const pref = preferProvider === "openai" ? "openai" : "gemini";
  const py = `
import os, re, json, glob, base64, subprocess, sys
q = base64.b64decode('${qB64}').decode('utf-8')
pref = '${pref}'
CURL = '/usr/bin/curl' if os.path.exists('/usr/bin/curl') else 'curl'
gem = os.environ.get('GEMINI_API_KEY', '').strip()
oai = os.environ.get('OPENAI_API_KEY', '').strip()
kf = os.path.expanduser('~/.r770-ai-keys.json')
kf_exists = os.path.exists(kf)
kf_err = ''
if kf_exists:
  try:
    d = json.load(open(kf, encoding='utf-8'))
    if isinstance(d, dict):
      gem = gem or str(d.get('gemini') or d.get('GEMINI_API_KEY') or d.get('gemini_key') or '').strip()
      oai = oai or str(d.get('openai') or d.get('OPENAI_API_KEY') or d.get('openai_key') or '').strip()
  except Exception as ex:
    kf_err = str(ex)[:60]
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
    except Exception:
      pass
print('KEYFILE|' + kf + '|' + ('1' if kf_exists else '0') + '|' + kf_err.replace('|', ' '))

def call_curl(url, headers, payload):
  cmd = [CURL, '-sS', '-m', '25', '-X', 'POST', url]
  for k, v in headers.items():
    cmd += ['-H', k + ': ' + v]
  cmd += ['-d', json.dumps(payload)]
  out = subprocess.check_output(cmd, stderr=subprocess.STDOUT).decode('utf-8', errors='replace')
  return json.loads(out)

def run_gem():
  if not gem: return None, 'missing'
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
      parts = res['candidates'][0]['content']['parts']
      txt = ''.join(str(x.get('text') or '') for x in parts).strip()
      if txt:
        return ('gemini-2.5-flash+search', txt), ''
      return None, 'empty reply'
    return None, str((res.get('error') or {}).get('message') or res)[:100]
  except Exception as e:
    return None, str(e)[:100]

def run_oai():
  if not oai: return None, 'missing'
  try:
    res = call_curl(
      'https://api.openai.com/v1/chat/completions',
      {'Content-Type': 'application/json', 'Authorization': 'Bearer ' + oai},
      {'model': 'gpt-4o-mini', 'messages': [{'role': 'system', 'content': '간결하고 정확하게 한국어로 답해줘(최대 4줄).'}, {'role': 'user', 'content': q}]}
    )
    if 'choices' in res:
      txt = str(res['choices'][0]['message']['content']).strip()
      if txt:
        return ('gpt-4o-mini', txt), ''
      return None, 'empty reply'
    return None, str((res.get('error') or {}).get('message') or res)[:100]
  except Exception as e:
    return None, str(e)[:100]

order = [('openai', run_oai), ('gemini', run_gem)] if pref == 'openai' else [('gemini', run_gem), ('openai', run_oai)]
failed = []
for name, fn in order:
  ok, err = fn()
  if ok:
    print('PROVIDER:' + ok[0])
    print(ok[1])
    raise SystemExit(0)
  failed.append('PROV|' + name + '|' + (err or 'missing').replace('|', ' ').replace(chr(10), ' ').replace(chr(13), ' '))
for ln in failed:
  print(ln)
print('ERR:no working AI backend (claude · gemini · openai)')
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
      const diag = [];
      let err = "";
      for (const ln of out.split(/\r?\n/)) {
        const p = ln.split("|");
        if (p[0] === "KEYFILE" && p[1]) {
          diag.push(`key file: ${p[1]} ${p[2] === "1" ? "found" : "missing"}${p[3] ? " (" + p[3] + ")" : ""}`);
        } else if (p[0] === "PROV" && p[1]) {
          const st = p.slice(2).join("|").trim() || "error";
          if (st === "missing") diag.push(`${p[1]}: key missing — env · ~/.r770-ai-keys.json · v9 backup`);
          else diag.push(`${p[1]}: ${st.slice(0, 120)}`);
        } else if (ln.indexOf("ERR:") === 0) {
          err = ln.slice(4).trim();
        }
      }
      return { ok: false, err: err || "AI backend unavailable", diag };
    })
    .catch((e) => ({ ok: false, err: String((e && e.message) || e), diag: [] }));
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

// 클립보드 복사: "최근 스크린샷 5개 복사해줘" · "스크린샷 복사" · "최근 파일 3개 복사" · "copy last 5 screenshots"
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
  else if (/(이미지|사진|그림|\bimages?\b|\bphotos?\b)/i.test(s)) kind = "images";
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
    label: kind === "shots" ? `screenshots x${count}` : kind === "images" ? `images x${count}` : `files x${count}`,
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
elif kind == "images":
  label = "images"
  pool = {}
  for d in (os.path.expanduser("~/Downloads"), os.path.expanduser("~/Desktop")):
    for it in collect(d, lambda n: (n.lower().rsplit(".", 1)[-1] in IMG) if "." in n else False):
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

if len(paths) == 1 and kind in ("shots", "images"):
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

// 파일 검색·복사·Finder 열기: "다낭 일정 찾아줘" · "사업자등록증.pdf 복사해줘" · "계약서 폴더 열어줘"
function parseFileSearchAction(raw) {
  const orig = String(raw || "").trim();
  if (!orig || /^[?？]/.test(orig)) return null;
  if (/^[$!/.~]/.test(orig)) return null;
  const firstTok = orig.split(/\s+/)[0].toLowerCase();
  const blocked = ["cp", "mv", "ls", "cd", "cat", "echo", "printf", "git", "gh", "curl", "wget", "brew", "open", "rm", "python", "python3", "node", "npm", "npx", "osascript", "pbcopy", "pbpaste", "grep", "rg", "sed", "awk", "mkdir", "zip", "unzip", "tar", "killall", "pkill", "ps", "top", "df", "du", "mdfind"];
  if (blocked.indexOf(firstTok) >= 0) return null;
  if (firstTok === "find" && (/^find\s+[-./~$]/.test(orig) || /\s-[a-zA-Z]/.test(orig))) return null;

  const s = orig.replace(/[\s?？!~]+$/g, "").replace(/\.$/, "").trim();

  // 최근 저장한 이미지/사진/스크린샷/파일 열기·복사:
  // "최근 이미지 저장한 파일 켜줘" · "방금 저장한 사진 열어줘" · "최근 스크린샷 열어줘" · "마지막 다운로드 열어줘"
  // → 일정 추가·앱 실행(sysAct)보다 먼저 처리한다.
  const isLatestWord = /(최근|최신|방금|마지막|가장\s*최근|latest|recent|last)/i.test(s);
  const isOpenVerb = /(켜\s*줘|켜|열어\s*줘|열어\s*봐|열어|열기|보여\s*줘|보여줘|보여|실행해\s*줘|실행해|오픈|open|launch)\s*$/i.test(s);
  const isCopyVerb = /(복사|복붙|클립보드|copy)\s*(?:해\s*줘|해|줘)?\s*$/i.test(s);
  if (isLatestWord && (isOpenVerb || isCopyVerb)) {
    let latestKind = "";
    if (/(스크린\s*샷|스샷|캡처|캡쳐|screen\s*shots?|screenshots?|capture)/i.test(s)) latestKind = "shot";
    else if (/(이미지|사진|그림|\bimages?\b|\bphotos?\b)/i.test(s)) latestKind = "image";
    else if (/(파일|문서|다운로드|자료|\bfiles?\b|\bdocuments?\b|downloads?)/i.test(s)) latestKind = "file";
    if (latestKind) {
      return { mode: "open_latest", query: "", count: 1, latestKind, action: isCopyVerb && !isOpenVerb ? "copy" : "open" };
    }
  }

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

// 검색 결과/복사/Finder 열기 실행 (macOS python3)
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

if mode == "open_latest":
    import glob
    kind = sys.argv[4] if len(sys.argv) > 4 else "file"
    action = sys.argv[5] if len(sys.argv) > 5 else "open"
    EXT_IMG = ("png", "jpg", "jpeg", "heic", "webp", "gif", "tiff", "tif", "bmp")
    SHOT_PRE = ("스크린샷", "screenshot", "screen shot", "screen_shot", "화면 기록")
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
    for d in ("~/Downloads", "~/Desktop"):
        dd = os.path.expanduser(d)
        if os.path.isdir(dd) and os.path.realpath(dd) not in [os.path.realpath(x) for x in dirs]:
            dirs.append(dd)
    pool = {}
    for d in dirs:
        try:
            entries = glob.glob(os.path.join(d, "*"))
        except Exception:
            continue
        for p in entries:
            name = os.path.basename(p)
            if not name or name.startswith(".") or name.endswith((".crdownload", ".download", ".part", ".tmp")):
                continue
            try:
                if not os.path.isfile(p):
                    continue
                low = name.casefold()
                ext = low.rsplit(".", 1)[-1] if "." in low else ""
                if kind == "image" and ext not in EXT_IMG:
                    continue
                if kind == "shot" and not (ext in EXT_IMG and low.startswith(SHOT_PRE)):
                    continue
                st = os.stat(p)
            except Exception:
                continue
            pool[os.path.realpath(p)] = {"name": name, "path": p, "mtime": st.st_mtime, "img": ext in EXT_IMG}
    items = sorted(pool.values(), key=lambda x: x["mtime"], reverse=True)
    if not items:
        print("EMPTY:no recent " + kind + " found")
        raise SystemExit(0)
    it = items[0]
    if action == "copy":
        okc = False
        clip = "file"
        if it["img"]:
            try:
                r = subprocess.run(["osascript", "-e", "on run argv", "-e", "set p to (item 1 of argv) as text", "-e", "set the clipboard to (read (POSIX file p) as «class PNGf»)", "-e", "end run", it["path"]], capture_output=True, text=True, timeout=8)
                if r.returncode == 0:
                    okc = True
                    clip = "png"
            except Exception:
                pass
        if not okc:
            try:
                r = subprocess.run(["osascript", "-e", "on run argv", "-e", "set p to (item 1 of argv) as text", "-e", "set the clipboard to (POSIX file p)", "-e", "end run", it["path"]], capture_output=True, text=True, timeout=8)
                if r.returncode == 0:
                    okc = True
                    clip = "file"
            except Exception:
                pass
        if not okc:
            print("ERR:clipboard write failed")
            raise SystemExit(0)
        print("OK:" + json.dumps({"mode": "open_latest", "kind": kind, "action": "copy", "clip": clip, "match": {"name": it["name"], "path": it["path"], "img": it["img"]}, "found": len(items)}, ensure_ascii=True))
        raise SystemExit(0)
    try:
        r = subprocess.run(["open", it["path"]], capture_output=True, text=True, timeout=6)
        if r.returncode != 0:
            print("ERR:" + (((r.stderr or "").strip() or "open failed")[:120]))
            raise SystemExit(0)
    except SystemExit:
        raise
    except Exception as ex:
        print("ERR:" + str(ex)[:120])
        raise SystemExit(0)
    print("OK:" + json.dumps({"mode": "open_latest", "kind": kind, "action": "open", "match": {"name": it["name"], "path": it["path"], "img": it["img"]}, "found": len(items)}, ensure_ascii=True))
    raise SystemExit(0)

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
  const cmd = `/usr/bin/python3 -c '${escSingle(py)}' '${escSingle(act.mode)}' '${escSingle(act.query || "")}' '${act.count || 1}' '${escSingle(act.latestKind || "")}' '${escSingle(act.action || "open")}' 2>&1`;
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
          return { ok: false, empty: true, err: ln.slice(6).trim() || `no files matched "${act.query}"` };
        }
      }
      const errLn = lines.find((x) => x.indexOf("ERR:") === 0);
      return { ok: false, err: errLn ? errLn.slice(4) : String(out).trim().slice(0, 120) || "file search failed" };
    })
    .catch((e) => ({ ok: false, err: String((e && e.message) || e) }));
}

// 검색 결과 행 클릭 시 한 파일 클립보드 복사 (스크린샷/이미지 1개 → PNGf+폴백, 파일 1개 → POSIX file, 2개 이상 → JXA NSURL)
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
  const argPaths = ambQuoteArgs(paths);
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

// 검색 결과 행의 폴더 아이콘 → Finder에서 해당 파일 선택된 상태로 열기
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
  const t0 = todayStartOf(now);

  // 1. 슬래시 문법: "개인 / 1219 / 0945 /큰이모댁 방문/"
  //    "1/4-5 제주도" 같은 슬래시 날짜 범위를 슬래시 문법으로 오인하지 않도록 공백 슬래시(또는 끝 슬래시)일 때만 쓴다.
  const slashSyntax = /\s\/\s/.test(s) || /\/\s*$/.test(s);
  if (slashSyntax) {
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
            const dt = resolveMD(a, b, now);
            if (dt) { date = ymdOf(dt); continue; }
          }
          if (!time && a <= 23 && b <= 59) {
            time = `${pad(a)}:${pad(b)}`;
            continue;
          }
        }
        const mSep = /^(\d{1,2})[./-](\d{1,2})$/.exec(p);
        if (!date && mSep) {
          const dt = resolveMD(parseInt(mSep[1], 10), parseInt(mSep[2], 10), now);
          if (dt) { date = ymdOf(dt); continue; }
        }
        const tSep = /^(\d{1,2}):(\d{2})$/.exec(p);
        if (!time && tSep) {
          time = `${pad(tSep[1])}:${tSep[2]}`;
          continue;
        }
        titleParts.push(p);
      }
      if (titleParts.length && (date || time || kind === "reminder")) {
        const title = titleParts.join(" ").replace(/(^|\s)\/(?=\s|$)/g, " ").replace(/\s+/g, " ").trim();
        return { kind, scope, date, endDate: "", time, title, target: targetOf(kind, scope) };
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
  let endDate = "";
  let rangeApplied = false;

  const applyRange = (sd, ed) => {
    if (!sd || !ed) return false;
    let a = sd;
    let b = ed;
    if (b.getTime() < a.getTime()) {
      const nx = safeYmd(b.getFullYear() + 1, b.getMonth() + 1, b.getDate());
      if (nx) b = nx;
    }
    date = ymdOf(a);
    endDate = ymdOf(b);
    rangeApplied = true;
    return true;
  };

  const endFrom = (sdt, sm, ed, em, ey0) => {
    if (em !== null) {
      const ey = ey0 !== null ? ey0 : sdt.getFullYear();
      let edt = safeYmd(ey, em, ed);
      if (edt && edt.getTime() < sdt.getTime() && ey0 === null) edt = safeYmd(ey + 1, em, ed);
      return edt;
    }
    // 끝에 월이 없으면 같은 달 → 안 되면 다음 달 (예: "1월 30일-2일" → 2월 2일)
    const y0 = ey0 !== null ? ey0 : sdt.getFullYear();
    let edt = safeYmd(y0, sm, ed);
    if (!edt || edt.getTime() < sdt.getTime()) {
      const nm = sm === 12 ? 1 : sm + 1;
      const ny = sm === 12 ? y0 + 1 : y0;
      const alt = safeYmd(ny, nm, ed);
      if (alt) edt = alt;
    }
    return edt;
  };

  // 3a. 기간 — 한국어: "1월 4일-5일" · "1월 4일~1월 5일" · "1월 4일부터 5일까지" · "1월 30일-2월 2일" · "2027년 1월 4일-5일"
  if (!rangeApplied) {
    const KOR_RANGE = /(?:(\d{4}|\d{2})\s*년\s*)?(\d{1,2})\s*월\s*(\d{1,2})\s*일?\s*(?:부터|에서|~|～|-|–|—)\s*(?:(\d{4}|\d{2})\s*년\s*)?(?:(\d{1,2})\s*월\s*)?(\d{1,2})\s*일?(?:\s*까지)?/;
    const mR = s.match(KOR_RANGE);
    if (mR) {
      const sy = mR[1] ? normYear(mR[1]) : NaN;
      const sm = parseInt(mR[2], 10);
      const sd = parseInt(mR[3], 10);
      const ey0 = mR[4] ? normYear(mR[4]) : null;
      const em = mR[5] ? parseInt(mR[5], 10) : null;
      const ed = parseInt(mR[6], 10);
      const sdt = isFinite(sy) ? safeYmd(sy, sm, sd) : resolveMD(sm, sd, now);
      const edt = sdt ? endFrom(sdt, sm, ed, em, ey0) : null;
      if (applyRange(sdt, edt)) s = s.replace(mR[0], " ");
    }
  }

  // 3b. 기간 — 숫자: "1/4-5" · "1/4~5" · "1/4-1/5" · "1/4~1/6" · "2027/1/4-1/5"
  if (!rangeApplied) {
    const NUM_RANGE = /(^|[^\d./])(?:(\d{4})[./-])?(\d{1,2})[./](\d{1,2})\s*(?:부터|에서|~|～|-|–|—)\s*(?:(\d{4})[./-](\d{1,2})[./](\d{1,2})|(\d{1,2})[./](\d{1,2})|(\d{1,2}))(?![\d./])/;
    const mR = s.match(NUM_RANGE);
    if (mR) {
      const pre = mR[1] || "";
      const sy = mR[2] ? normYear(mR[2]) : NaN;
      const sm = parseInt(mR[3], 10);
      const sd = parseInt(mR[4], 10);
      const ey0 = mR[5] ? normYear(mR[5]) : null;
      let em = null;
      let ed = NaN;
      if (mR[6]) {
        em = parseInt(mR[6], 10);
        ed = parseInt(mR[7], 10);
      } else if (mR[8]) {
        em = parseInt(mR[8], 10);
        ed = parseInt(mR[9], 10);
      } else {
        ed = parseInt(mR[10], 10);
      }
      const sdt = isFinite(sy) ? safeYmd(sy, sm, sd) : resolveMD(sm, sd, now);
      const edt = sdt ? endFrom(sdt, sm, ed, em, ey0) : null;
      if (applyRange(sdt, edt)) s = s.replace(mR[0], pre + " ");
    }
  }

  // 3c. 기간 — ISO 전체 날짜: "2027-01-04~2027-01-06"
  if (!rangeApplied) {
    const ISO_RANGE = /(\d{4})[-.](\d{1,2})[-.](\d{1,2})\s*(?:부터|~|～|–|—)\s*(\d{4})[-.](\d{1,2})[-.](\d{1,2})/;
    const mR = s.match(ISO_RANGE);
    if (mR) {
      const sdt = safeYmd(normYear(mR[1]), parseInt(mR[2], 10), parseInt(mR[3], 10));
      const edt = safeYmd(normYear(mR[4]), parseInt(mR[5], 10), parseInt(mR[6], 10));
      if (applyRange(sdt, edt)) s = s.replace(mR[0], " ");
    }
  }

  // 3d. 기간 — 상대: "오늘-내일" · "내일~모레" · "오늘부터 내일까지"
  const REL_OFF = { 오늘: 0, 내일: 1, 모레: 2, 글피: 3 };
  if (!rangeApplied) {
    const REL_RANGE = /(오늘|내일|모레|글피)\s*(?:부터|에서|~|～|-|–|—)\s*(오늘|내일|모레|글피)(?:\s*까지)?/;
    const mR = s.match(REL_RANGE);
    if (mR) {
      const sdt = addDays(t0, REL_OFF[mR[1]]);
      const edt = addDays(t0, REL_OFF[mR[2]]);
      if (applyRange(sdt, edt)) s = s.replace(mR[0], " ");
    }
  }

  // 4. 단일 날짜
  if (!rangeApplied) {
    // 4a. 연도 포함: 2027-01-28 · 2027.1.28 · 2027/1/28
    if (!date) {
      const mFull = s.match(/(^|[^\d])(\d{4})[./-](\d{1,2})[./-](\d{1,2})(?![\d])/);
      if (mFull) {
        const dt = safeYmd(parseInt(mFull[2], 10), parseInt(mFull[3], 10), parseInt(mFull[4], 10));
        if (dt) { date = ymdOf(dt); s = s.replace(mFull[0], mFull[1] + " "); }
      }
    }
    // 4b. 한국어: 2027년 1월 28일 · 27년 1월 28일 · 1월 28일 (연도 없으면 오늘보다 과거일 때 내년)
    if (!date) {
      const mKor = s.match(/(?:(\d{4}|\d{2})\s*년\s*)?(\d{1,2})\s*월\s*(\d{1,2})\s*일?/);
      if (mKor) {
        const yy = mKor[1] ? normYear(mKor[1]) : NaN;
        const mo = parseInt(mKor[2], 10);
        const da = parseInt(mKor[3], 10);
        const dt = isFinite(yy) ? safeYmd(yy, mo, da) : resolveMD(mo, da, now);
        if (dt) { date = ymdOf(dt); s = s.replace(mKor[0], " "); }
      }
    }
    // 4c. 숫자: 1/28 · 1.28
    if (!date) {
      const mMD = s.match(/(^|[^\d./])(\d{1,2})[./](\d{1,2})(?![\d./])/);
      if (mMD) {
        const dt = resolveMD(parseInt(mMD[2], 10), parseInt(mMD[3], 10), now);
        if (dt) { date = ymdOf(dt); s = s.replace(mMD[0], mMD[1] + " "); }
      }
    }
    // 4d. 상대: 오늘 · 내일 · 모레 · 글피
    if (!date) {
      const mRel = s.match(/오늘|내일|모레|글피/);
      if (mRel) {
        date = ymdOf(addDays(t0, REL_OFF[mRel[0]]));
        s = s.replace(mRel[0], " ");
      }
    }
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

  // 4자리 숫자(예: 1219, 0945)도 자연어에서 날짜·시간으로 분리
  s = s.replace(/(^|\s)(\d{4})(?=\s|$)/g, (full, pre, num) => {
    const a = parseInt(num.slice(0, 2), 10);
    const b = parseInt(num.slice(2, 4), 10);
    if (!date && a >= 1 && a <= 12 && b >= 1 && b <= 31) {
      const dt = resolveMD(a, b, now);
      if (dt) { date = ymdOf(dt); return pre; }
    }
    if (!time && a <= 23 && b <= 59) {
      time = `${pad(a)}:${pad(b)}`;
      return pre;
    }
    return full;
  });

  if (!date && kind === "calendar") {
    date = ymdOf(t0);
  }

  const title = s
    .replace(/(^|\s)\/(?=\s|$)/g, " ")
    .replace(/(^|\s)(까지|부터)(?=\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim() || String(raw || "").trim();
  return { kind, scope, date, endDate, time, title, target: targetOf(kind, scope) };
}

function registerEntry(p) {
  const script = [
    "on run argv",
    "  set t to item 1 of argv",
    "  set dstr to item 2 of argv",
    "  set tstr to item 3 of argv",
    "  set mmode to item 4 of argv",
    "  set tgt to item 5 of argv",
    "  set edstr to item 6 of argv",
    '  set hasDay to (dstr is not "")',
    '  set hasEnd to (edstr is not "")',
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
    "  copy d0 to endD",
    '  if tstr is not "" then',
    "    set hh to (text 1 thru 2 of tstr) as integer",
    "    set mi to (text 4 thru 5 of tstr) as integer",
    "    set time of d0 to hh * 3600 + mi * 60",
    "    if hasEnd then",
    "      set ey to (text 1 thru 4 of edstr) as integer",
    "      set emo to (text 6 thru 7 of edstr) as integer",
    "      set eda to (text 9 thru 10 of edstr) as integer",
    "      set day of endD to 1",
    "      set year of endD to ey",
    "      set month of endD to emo",
    "      set day of endD to eda",
    "      set time of endD to hh * 3600 + mi * 60",
    "      if endD <= d0 then set endD to d0 + 3600",
    "    else",
    "      set endD to d0 + 3600",
    "    end if",
    "  else",
    "    if hasEnd then",
    "      set time of d0 to 0",
    "      set ey to (text 1 thru 4 of edstr) as integer",
    "      set emo to (text 6 thru 7 of edstr) as integer",
    "      set eda to (text 9 thru 10 of edstr) as integer",
    "      set day of endD to 1",
    "      set year of endD to ey",
    "      set month of endD to emo",
    "      set day of endD to eda",
    "      set time of endD to 86399",
    "    else",
    "      set time of d0 to 32400",
    "      set endD to d0 + 3600",
    "    end if",
    "  end if",
    '  if mmode is "cal" then',
    '    tell application "Calendar"',
    "      set chosen to missing value",
    "      repeat with c in calendars",
    "        if name of c is tgt then set chosen to c",
    "      end repeat",
    "      if chosen is missing value then set chosen to first calendar",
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
  const cmd = `cat > /tmp/r770-tile-add.applescript <<'R770SCPT'\n${script}\nR770SCPT\nrm -f /tmp/r770-tile-cal.json\nosascript /tmp/r770-tile-add.applescript '${escSingle(p.title)}' '${escSingle(p.date || "")}' '${escSingle(p.time || "")}' '${p.kind === "calendar" ? "cal" : "rem"}' '${escSingle(p.target || "")}' '${escSingle(p.endDate || "")}' 2>&1`;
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
  const [resFlash, setResFlash] = React.useState({});
  const resTimers = React.useRef({});
  const resClickTimer = React.useRef(null);
  const [spin, setSpin] = React.useState(0);
  const [tick, setTick] = React.useState(0);
  const runStartRef = React.useRef(0);
  const stickRef = React.useRef(true); // 사용자가 위로 스크롤하면 자동 스크롤 멈춤
  const smoothRef = React.useRef(false);
  const savedLinesRef = React.useRef([]);
  const ambRef = React.useRef({ beat: 0, seq: 0, fsSeq: 0, fsSeen: null, inflight: false, snap: null, deck: [], infoDeck: [], queue: [], lastBlock: -1, lastInfo: "", infoGap: AMB_INFO_GAP_MIN, noticed: {}, battAlt: 0, wifiAlt: 0, shiftAlt: 0 });
  const ambCtrlRef = React.useRef(null);
  const pushFsNoticeRef = React.useRef(null);
  const ambPauseUntilRef = React.useRef(0); // 앰비언트 일시정지 만료 시각(ms)
  const [pauseUntil, setPauseUntil] = React.useState(0);
  const [pauseNow, setPauseNow] = React.useState(0);

  React.useEffect(() => {
    if (!syncFlash) return;
    const t = setTimeout(() => setSyncFlash(false), 320);
    return () => clearTimeout(t);
  }, [syncFlash]);

  React.useEffect(() => {
    if (!busy) return;
    const iv = setInterval(() => {
      setSpin((v) => (v + 1) % SPIN.length);
      setTick(Date.now());
    }, 90);
    return () => clearInterval(iv);
  }, [busy]);

  React.useEffect(() => {
    return () => {
      Object.keys(resTimers.current).forEach((k) => clearTimeout(resTimers.current[k]));
      if (resClickTimer.current) clearTimeout(resClickTimer.current);
    };
  }, []);

  const term = React.useMemo(() => parseTerm(props.output), [props.output]);

  React.useEffect(() => {
    setHistList((prev) => (prev.length ? prev : term.cmds));
  }, [term.cmds]);

  const savedLines = React.useMemo(() => {
    if (term.logs && term.logs.length) return term.logs;
    return term.cmds.map((c) => ({ tag: "❯", tagColor: GREEN, text: c, textColor: TITLE }));
  }, [term.logs, term.cmds]);
  savedLinesRef.current = savedLines;

  React.useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    if (!stickRef.current) return;
    const smooth = smoothRef.current;
    smoothRef.current = false;
    const toBottom = () => {
      if (smooth && typeof el.scrollTo === "function") {
        try {
          el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
          return;
        } catch (e) {}
      }
      el.scrollTop = el.scrollHeight;
    };
    const raf = requestAnimationFrame(toBottom);
    return () => cancelAnimationFrame(raf);
  }, [sessionLines, savedLines.length, busy]);

  // 앰비언트 1분 일시정지 — 사용자 명령·질의를 보내면 결과가 화면에 머물도록 조용히 멈춘다
  const pauseAmbient = (ms) => {
    const until = Date.now() + (typeof ms === "number" ? ms : AMBIENT_PAUSE_MS);
    ambPauseUntilRef.current = until;
    setPauseNow(Date.now());
    setPauseUntil(until);
    if (ambCtrlRef.current) ambCtrlRef.current.pause();
  };
  const resumeAmbient = () => {
    ambPauseUntilRef.current = 0;
    setPauseUntil(0);
    setPauseNow(0);
    if (ambCtrlRef.current) ambCtrlRef.current.resume();
  };

  // 일시정지 중에는 0.5초마다 남은 시간을 갱신하고, 1분이 지나면 자동으로 조용히 재개한다
  React.useEffect(() => {
    if (!pauseUntil) return;
    setPauseNow(Date.now());
    const iv = setInterval(() => {
      const now = Date.now();
      setPauseNow(now);
      if (ambPauseUntilRef.current && now >= ambPauseUntilRef.current) {
        ambPauseUntilRef.current = 0;
        setPauseUntil(0);
        if (ambCtrlRef.current) ambCtrlRef.current.resume();
      }
    }, 500);
    return () => clearInterval(iv);
  }, [pauseUntil]);

  // live ambient stream (hybrid rhythm): 4초마다 실제 맥 지표·개인 정보를 폴링 →
  // `$ ...` 프롬프트는 한 글자씩 타이핑 → 엔터 비트 → 결과 줄은 촤르륵 캐스케이드 → 블록 끝나면 숨 고르기 (로그 파일에는 저장 안 함)
  React.useEffect(() => {
    let alive = true;
    let timer = null;
    let active = null; // 현재 출력 중인 줄 { id, full, total, visible, typed, gapAfter, chunk, chunkMs }
    const st = ambRef.current;
    st.beat = 0;
    st.seq = 0;
    st.fsSeq = 0;
    st.fsSeen = null;
    st.inflight = false;
    st.snap = null;
    st.deck = [];
    st.infoDeck = [];
    st.queue = [];
    st.lastBlock = -1;
    st.lastInfo = "";
    st.infoGap = AMB_INFO_GAP_MIN;
    st.noticed = {};
    st.battAlt = 0;
    st.wifiAlt = 0;
    st.shiftAlt = 0;

    const clearT = () => {
      if (timer) { clearTimeout(timer); timer = null; }
    };
    const setT = (fn, ms) => {
      clearT();
      timer = setTimeout(fn, ms);
    };
    const rand = (lo, hi) => lo + Math.random() * (hi - lo);
    const isPaused = () => Date.now() < ambPauseUntilRef.current;

    const poll = () => {
      if (!alive || st.inflight) return;
      st.inflight = true;
      Promise.resolve()
        .then(() => run(AMBIENT_CMD))
        .then((res) => {
          if (!alive) return;
          const snap = parseAmbientSnapshot(runOut(res));
          if (!snap) return;
          st.snap = snap;
          st.beat += 1;
          // 새 스크린샷·다운로드 감지 — 일시정지 중에도 이 폴에서 바로 알림 줄을 밀어 넣는다 (첫 폴은 조용히 시드)
          try {
            const fres = ambNextFsNotices(st.fsSeen, snap.fs);
            st.fsSeen = fres.seen;
            if (fres.notices.length && pushFsNoticeRef.current) {
              fres.notices.forEach((n) => {
                st.fsSeq += 1;
                pushFsNoticeRef.current({ ...n, id: "fs" + st.fsSeq });
              });
            }
          } catch (e) {}
        })
        .catch(() => {})
        .then(() => {
          st.inflight = false;
        });
    };

    const updateTyping = (id, visible, done) => {
      setSessionLines((prev) => {
        if (!prev || !prev.length) return prev;
        const last = prev[prev.length - 1];
        if (!last || !last.amb || last.id !== id) return prev;
        const next = prev.slice();
        if (done) {
          const clean = { ...last };
          delete clean.typing;
          delete clean.visible;
          next[next.length - 1] = clean;
        } else {
          next[next.length - 1] = { ...last, visible };
        }
        return next;
      });
    };

    const charMs = (a, ch) => {
      const isSpace = ch === " ";
      if (a.typed) return isSpace ? rand(AMB_TYPE_CRISP_SPACE_MIN, AMB_TYPE_CRISP_SPACE_MAX) : rand(AMB_TYPE_CRISP_MIN, AMB_TYPE_CRISP_MAX);
      return isSpace ? rand(AMB_TYPE_SPACE_MIN, AMB_TYPE_SPACE_MAX) : rand(AMB_TYPE_CHAR_MIN, AMB_TYPE_CHAR_MAX);
    };

    const step = () => {
      if (!alive || !active) return;
      const a = active;
      if (isPaused()) { active = null; updateTyping(a.id, 0, true); return; }
      const nextV = a.visible + a.chunk;
      if (nextV >= a.total) {
        a.visible = a.total;
        active = null;
        updateTyping(a.id, 0, true);
        setT(startLine, a.gapAfter);
        return;
      }
      a.visible = nextV;
      updateTyping(a.id, nextV, false);
      if (a.typed) {
        const nextCh = a.full.charAt(nextV);
        setT(step, charMs(a, nextCh));
      } else {
        setT(step, a.chunkMs);
      }
    };

    const startLine = () => {
      if (!alive) return;
      if (isPaused()) { active = null; return; }
      const snap = st.snap;
      if (!snap) { setT(startLine, 260); return; }
      if (!st.queue.length) {
        const block = buildAmbientBlock(snap, st);
        if (!block || !block.length) { setT(startLine, 320); return; }
        st.queue = block;
      }
      const ln = st.queue.shift();
      if (!ln) { setT(startLine, 320); return; }
      st.seq += 1;
      const segs = tokenizeAmbientLine(ln);
      const full = segs.map((x) => x.t).join("");
      const typed = !!ln.typed;
      const burst = ambLineBurst(ln);
      const item = {
        tag: "amb",
        amb: true,
        kind: ln.tone,
        tone: ln.tone,
        text: ln.text,
        segs,
        id: st.seq,
        typing: typed,
        visible: typed || burst ? 0 : undefined,
      };
      setSessionLines((prev) => capStreamLines([...(prev !== null ? prev : savedLinesRef.current), item]));
      if (typed) {
        // `$ ...` 프롬프트: 한 글자씩 또렷하게 타이핑 + 깜빡이는 커서
        active = { id: st.seq, full, total: full.length, visible: 0, typed: true, gapAfter: ln.gapAfter, chunk: 1 };
        setT(step, AMB_TYPE_START_DELAY);
      } else if (burst) {
        // 진행바·배터리 바처럼 덩어리로 빠르게 촤라락 (커서 없음)
        const chunk = AMB_CHUNK_MIN + Math.floor(Math.random() * (AMB_CHUNK_MAX - AMB_CHUNK_MIN + 1));
        active = { id: st.seq, full, total: full.length, visible: 0, typed: false, gapAfter: ln.gapAfter, chunk, chunkMs: rand(AMB_CHUNK_MS_MIN, AMB_CHUNK_MS_MAX) };
        setT(step, AMB_CHUNK_MS_MIN);
      } else {
        // 일반 결과 줄: 타자 없이 한 줄씩 촤르륵 (CSS 슬라이드·페이드인)
        active = null;
        setT(startLine, ln.gapAfter);
      }
    };

    // 사용자 명령이 들어오면 출력 중인 줄은 즉시 완성해 넘기고, 다음 앰비언트 줄은 잠시 뒤에 시작
    ambCtrlRef.current = {
      flush: () => {
        if (!active) return;
        clearT();
        const id = active.id;
        active = null;
        updateTyping(id, 0, true);
        if (!isPaused()) setT(startLine, 420);
      },
      pause: () => {
        clearT();
        if (active) {
          const id = active.id;
          active = null;
          updateTyping(id, 0, true);
        }
        st.queue = [];
      },
      resume: () => {
        if (!alive) return;
        clearT();
        active = null;
        st.queue = [];
        setT(startLine, 260);
      },
    };

    poll();
    const piv = setInterval(poll, AMBIENT_INTERVAL);
    setT(startLine, 120);
    return () => {
      alive = false;
      clearInterval(piv);
      clearT();
      ambCtrlRef.current = null;
    };
  }, []);

  const appendLogFile = (ln) => {
    try {
      const payload = escSingle(JSON.stringify(ln));
      run(`printf '%s\\n' '${payload}' >> /tmp/r770-term-log.jsonl && tail -n 40 /tmp/r770-term-log.jsonl > /tmp/r770-term-log.tmp && mv /tmp/r770-term-log.tmp /tmp/r770-term-log.jsonl`);
    } catch (e) {}
  };

  const pushLine = (ln) => {
    stickRef.current = true;
    smoothRef.current = false;
    if (ambCtrlRef.current) ambCtrlRef.current.flush();
    setSessionLines((prev) => {
      const base = prev !== null ? prev : savedLinesRef.current;
      return capStreamLines([...base, ln]);
    });
    appendLogFile(ln);
  };

  // 새 스크린샷·다운로드 알림 줄 — 앰비언트 타이핑 중이면 그 줄만 완성해 넘기고 알림을 끼워 넣는다
  // (일시정지 중에도 들어오므로 flush 가 아무 것도 안 하면 그대로 줄만 붙는다)
  const pushFsNotice = (notice) => {
    if (!notice) return;
    stickRef.current = true;
    smoothRef.current = false;
    if (ambCtrlRef.current) ambCtrlRef.current.flush();
    setSessionLines((prev) => {
      const base = prev !== null ? prev : savedLinesRef.current;
      return capStreamLines([...base, notice]);
    });
  };
  pushFsNoticeRef.current = pushFsNotice;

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



const runAgendaQuery = async (raw) => {
  const q = String(raw || "").replace(/'/g, "'\\''");
  const py = `
import json, os, re, sys
from datetime import date, datetime, timedelta, timezone

q = sys.argv[1].lower()
KST = timezone(timedelta(hours=9))
now = datetime.now(KST)
today = now.date()

def parse_dt(v):
    if not v: return None
    s = str(v).strip()
    try:
        if s.endswith("Z"):
            return datetime.fromisoformat(s[:-1]).replace(tzinfo=timezone.utc).astimezone(KST)
        if "+" in s[10:] or "-" in s[10:]:
            return datetime.fromisoformat(s).astimezone(KST)
        if "T" in s:
            return datetime.fromisoformat(s[:19]).replace(tzinfo=KST)
        return datetime.fromisoformat(s[:10] + "T00:00:00").replace(tzinfo=KST)
    except Exception:
        return None

cal_path = "/tmp/r770-tile-cal.json"
rem_path = "/tmp/r770-tile-rem.json"

want_todo = any(k in q for k in ["할 일", "할일", "투두", "todo", "reminder"])
if want_todo:
    if not os.path.exists(rem_path):
        print("NO_CACHE")
        raise SystemExit(0)
    rems = json.load(open(rem_path, encoding="utf-8"))
    if isinstance(rems, dict): rems = rems.get("items") or rems.get("reminders") or []
    if not rems:
        print("No reminders.")
    else:
        for r in rems[:8]:
            name = r.get("t") or r.get("name") or r.get("title") or ""
            due = (r.get("d") or r.get("due") or "")[:10]
            print(f"• {name}" + (f"  ({due[5:]})" if len(due) >= 10 else ""))
    raise SystemExit(0)

if not os.path.exists(cal_path):
    print("NO_CACHE")
    raise SystemExit(0)

evs = json.load(open(cal_path, encoding="utf-8"))
if isinstance(evs, dict): evs = evs.get("events") or evs.get("items") or []

parsed = []
for e in evs:
    title = str(e.get("t") or e.get("title") or e.get("summary") or "").strip()
    if not title: continue
    cal = str(e.get("cal") or e.get("calendar") or "")
    if "근무" in cal or "R770" in cal:
        continue
    dt = parse_dt(e.get("s") or e.get("start"))
    if not dt: continue
    all_day = bool(e.get("a") or e.get("all_day"))
    parsed.append((dt, all_day, title))
parsed.sort(key=lambda x: x[0])

def fmt(dt, all_day, title):
    wd = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][dt.weekday()]
    day_tag = "Today" if dt.date() == today else ("Tomorrow" if dt.date() == today + timedelta(days=1) else f"{dt.month}/{dt.day} ({wd})")
    tm = "All Day" if all_day else f"{dt.hour:02d}:{dt.minute:02d}"
    return f"{day_tag} {tm} · {title}"

# 1. Resolve specific date if mentioned (YYYY년/YYYY.MM.DD/YYYY-MM-DD, MM월 DD일, MM/DD, relative days, weekday)
#    연도 생략 시 오늘(00:00)보다 과거면 내년으로 넘긴다 (12월에 "1월 28일" → 내년 1월 28일)
def _mk_date(y, mo, da):
    try:
        return date(y, mo, da)
    except Exception:
        return None

def _resolve_md(mo, da):
    cand = _mk_date(today.year, mo, da)
    if cand is None:
        return None
    if cand < today:
        nx = _mk_date(today.year + 1, mo, da)
        if nx is not None:
            cand = nx
    return cand

target_date = None
m_full = re.search(r"(?:(\\d{4})[./-](\\d{1,2})[./-](\\d{1,2}))|(?:(\\d{2,4})\\s*년\\s*(\\d{1,2})\\s*월\\s*(\\d{1,2})\\s*일?)", q)
if m_full:
    if m_full.group(1):
        fy, fmo, fda = int(m_full.group(1)), int(m_full.group(2)), int(m_full.group(3))
    else:
        fy = int(m_full.group(4))
        fy = fy + 2000 if fy < 100 else fy
        fmo, fda = int(m_full.group(5)), int(m_full.group(6))
    target_date = _mk_date(fy, fmo, fda)
if target_date is None:
    m_md = re.search(r"(\\d{1,2})\\s*월\\s*(\\d{1,2})\\s*일?", q)
    if m_md:
        target_date = _resolve_md(int(m_md.group(1)), int(m_md.group(2)))
if target_date is None:
    m_num = re.search(r"(?<![\\d./])(\\d{1,2})[./](\\d{1,2})(?![\\d./])", q)
    if m_num:
        target_date = _resolve_md(int(m_num.group(1)), int(m_num.group(2)))
dow_map = {"월": 0, "화": 1, "수": 2, "목": 3, "금": 4, "토": 5, "일": 6}
if target_date is None:
    m_wd = re.search(r"(다다음\s*주|다음\s*주|이번\s*주|담주)?\s*(월|화|수|목|금|토|일)요일", q)
    if m_wd:
        scope = (m_wd.group(1) or "").replace(" ", "")
        wd_idx = dow_map[m_wd.group(2)]
        mon = today - timedelta(days=today.weekday())
        if "다다음" in scope:
            target_date = mon + timedelta(days=14 + wd_idx)
        elif "다음" in scope or scope == "담주":
            target_date = mon + timedelta(days=7 + wd_idx)
        elif "이번" in scope:
            target_date = mon + timedelta(days=wd_idx)
        else:
            diff = (wd_idx - today.weekday()) % 7
            target_date = today + timedelta(days=diff)

if target_date is None:
    if "글피" in q: target_date = today + timedelta(days=3)
    elif "모레" in q: target_date = today + timedelta(days=2)
    elif "내일" in q or "tomorrow" in q: target_date = today + timedelta(days=1)
    elif "오늘" in q or "today" in q: target_date = today

want_after_now = any(k in q for k in ["이후", "남은", "지금부터", "앞으로", "나머지", "after"])
if want_after_now and (target_date is None or target_date == today):
    if "오늘" in q or "today" in q or "남은" in q or "나머지" in q:
        hits = [x for x in parsed if x[0].date() == today and (x[0] >= now if not x[1] else True)]
        print("\\n".join(fmt(*x) for x in hits) if hits else "No remaining events today.")
    else:
        hits = [x for x in parsed if (x[0] >= now if not x[1] else x[0].date() >= today)]
        print("\\n".join(fmt(*x) for x in hits[:6]) if hits else "No upcoming events.")
elif target_date is not None:
    hits = [x for x in parsed if x[0].date() == target_date]
    wd = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][target_date.weekday()]
    print("\\n".join(fmt(*x) for x in hits) if hits else f"{target_date.month}/{target_date.day} ({wd}) · No events.")
elif any(k in q for k in ["다음주", "다음 주", "담주"]):
    mon = today - timedelta(days=today.weekday()) + timedelta(days=7)
    sun = mon + timedelta(days=6)
    hits = [x for x in parsed if mon <= x[0].date() <= sun]
    print("\\n".join(fmt(*x) for x in hits[:10]) if hits else f"Next week ({mon.month}/{mon.day}–{sun.month}/{sun.day}) · No events.")
elif any(k in q for k in ["이번주", "이번 주", "주간", "week"]):
    end_d = today + timedelta(days=7)
    hits = [x for x in parsed if today <= x[0].date() <= end_d]
    print("\\n".join(fmt(*x) for x in hits[:10]) if hits else "No events this week.")
elif any(k in q for k in ["다음", "담 ", "담일정", "next", "upcoming", "다가오는"]):
    upcoming = [x for x in parsed if (x[0] >= now if not x[1] else x[0].date() >= today)]
    print("\\n".join(fmt(*x) for x in upcoming[:4]) if upcoming else "No upcoming events.")
else:
    upcoming = [x for x in parsed if x[0].date() >= today]
    print("\\n".join(fmt(*x) for x in upcoming[:6]) if upcoming else "No upcoming events.")
`;
  const cmd = `/usr/bin/python3 -c '${py.replace(/'/g, "'\\''")}' '${q}'`;
  try {
    const out = await run(cmd);
    const txt = String(out || "").trim();
    if (!txt || txt === "NO_CACHE") return { ok: false, err: "Calendar cache not ready — click Dec 2026 to refresh" };
    return { ok: true, text: txt };
  } catch (e) {
    return { ok: false, err: String(e && e.message || e) };
  }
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

  const flashRes = (path, kind) => {
    if (!path) return;
    setResFlash((prev) => ({ ...prev, [path]: kind }));
    if (resTimers.current[path]) clearTimeout(resTimers.current[path]);
    resTimers.current[path] = setTimeout(() => {
      setResFlash((prev) => {
        if (!prev[path]) return prev;
        const next = { ...prev };
        delete next[path];
        return next;
      });
    }, 1700);
  };

  const copyResLine = async (ln) => {
    if (!ln || !ln.path) return;
    const r = await copyFilePaths([ln.path], !!ln.img);
    flashRes(ln.path, r.ok ? "copied" : "err");
  };

  const revealResLine = async (ln) => {
    if (!ln || !ln.path) return;
    const r = await revealFilePath(ln.path);
    flashRes(ln.path, r.ok ? "revealed" : "err");
  };

  const openResLine = (ln) => {
    if (!ln || !ln.path) return;
    try {
      Promise.resolve().then(() => run(ambOpenFileCmd(ln.path))).catch(() => {});
    } catch (e) {}
  };

  const handleResClick = (e, ln) => {
    e.stopPropagation();
    if (resClickTimer.current) clearTimeout(resClickTimer.current);
    resClickTimer.current = setTimeout(() => {
      resClickTimer.current = null;
      copyResLine(ln);
    }, 220);
  };

  const handleResDoubleClick = (e, ln) => {
    e.stopPropagation();
    if (resClickTimer.current) {
      clearTimeout(resClickTimer.current);
      resClickTimer.current = null;
    }
    openResLine(ln);
  };

  const handleResReveal = (e, ln) => {
    e.stopPropagation();
    if (resClickTimer.current) {
      clearTimeout(resClickTimer.current);
      resClickTimer.current = null;
    }
    revealResLine(ln);
  };

  // 새 파일 알림 줄의 [copy] · [open] · [dir] — 기존 클립보드·열기·Finder 헬퍼를 그대로 쓴다
  const handleFsAction = (e, ln, act) => {
    e.stopPropagation();
    if (!ln || !ln.path) return;
    if (act === "copy") copyResLine({ path: ln.path, img: ambIsImagePath(ln.path) });
    else if (act === "open") openResLine({ path: ln.path });
    else if (act === "dir") revealResLine({ path: ln.path });
  };

  const runInput = async () => {
    const raw = cmdText.trim();
    if (!raw || busy) return;
    const pauseAct = ambPauseAction(raw);
    if (pauseAct === "resume") {
      // `resume` — 앰비언트 일시정지를 즉시 풀고 바로 다시 흘려보낸다
      setCmdText("");
      setHistList((prev) => [...prev, raw].slice(-50));
      setHistIdx(-1);
      resumeAmbient();
      pushLine({ tag: "amb", tagColor: DIM, text: "▶ ambient resumed", textColor: META });
      return;
    }
    if (raw === "clear") {
      pauseAmbient();
      if (ambCtrlRef.current) ambCtrlRef.current.flush();
      setSessionLines([]);
      setCmdText("");
      try { run("rm -f /tmp/r770-term-log.jsonl"); } catch (e) {}
      return;
    }

    // 사용자 명령·질의 입력: 앰비언트 스트림을 1분간 조용히 멈춰 결과가 화면에 머물게 한다 (resume 제외)
    pauseAmbient();
    if (pauseAct === "pause") {
      setCmdText("");
      setHistList((prev) => [...prev, raw].slice(-50));
      setHistIdx(-1);
      pushLine({ tag: "amb", tagColor: DIM, text: `Ⅱ ambient paused · ${ambFmtClock(AMBIENT_PAUSE_MS)}`, textColor: META });
      return;
    }

    // 단축 명령: cal · todo · sche · set (+ help) — 대소문자 무관, 다른 파서보다 먼저 처리
    // (여기까지 오면 이미 pauseAmbient()가 걸려 있어 결과를 1분간 차분히 읽을 수 있다)
    const shortAct = (mode === "auto" || mode === "sh") ? parseShortcutAction(raw, mode) : null;
    if (shortAct) {
      setCmdText("");
      setHistList((prev) => [...prev, raw].slice(-50));
      setHistIdx(-1);
      setBusy(true);
      const t0s = Date.now();
      runStartRef.current = t0s;
      setTick(t0s);
      let outLines = [];
      try {
        outLines = await runShortcutAction(shortAct);
      } catch (e) {
        outLines = ["$ " + raw, "  `- " + String((e && e.message) || e)];
      }
      for (let i = 0; i < outLines.length; i++) {
        pushLine({
          tag: "vvd",
          vivid: true,
          tone: i === 0 ? "cmd" : "sys",
          text: outLines[i],
          reuse: i === 0 ? raw : undefined,
        });
        await sleep(i === 0 ? 30 : 16);
      }
      setBusy(false);
      return;
    }

    setCmdText("");
    setHistList((prev) => [...prev, raw].slice(-50));
    setHistIdx(-1);
    setBusy(true);
    const t0 = Date.now();
    runStartRef.current = t0;
    setTick(t0);

    // 클립보드 복사: "최근 스크린샷 5개 복사해줘" · "스크린샷 복사" · "최근 파일 3개 복사"
    const clipAct = (mode === "auto" || mode === "sh") ? parseClipboardAction(raw) : null;
    if (clipAct) {
      pushLine({ tag: "❯", tagColor: CYAN, text: raw, textColor: STRONG });
      await sleep(60);
      pushLine({ tag: "[1/3]", tagColor: DIM, text: `scan.${clipAct.kind === "shots" ? "screenshots" : clipAct.kind === "images" ? "images" : "files"}() -> recent ${clipAct.count}`, textColor: META });
      const res = await execClipboardAction(clipAct);
      const ms = Date.now() - t0;
      if (res.ok) {
        pushLine({ tag: "[2/3]", tagColor: DIM, text: `pbcopy.write(${res.mode} x${res.count}) -> clipboard ready`, textColor: WARN });
        const shown = Math.min(res.names.length, 5);
        for (let i = 0; i < shown; i++) {
          pushLine({ tag: "│", tagColor: GREEN, text: `${i + 1}. ${res.names[i]}`, textColor: STRONG });
          await sleep(18);
        }
        if (res.names.length > shown) {
          pushLine({ tag: "│", tagColor: GREEN, text: `… and ${res.names.length - shown} more`, textColor: META });
        }
        pushLine({ tag: "[3/3]", tagColor: GREEN, text: `✓ copy.ok · ${res.count} ${clipAct.kind === "shots" ? "screenshots" : "files"} (${ms}ms)`, textColor: GREEN });
      } else {
        pushLine({ tag: "[err]", tagColor: ERR, text: `✗ ${res.err} (${ms}ms)`, textColor: ERR });
      }
      setBusy(false);
      return;
    }

    // 파일 검색 · 특정 파일 복사 · Finder 위치 열기: "다낭 일정 찾아줘" · "사업자등록증.pdf 복사해줘" · "계약서 폴더 열어줘"
    const fileAct = (mode === "auto" || mode === "sh") ? parseFileSearchAction(raw) : null;
    if (fileAct) {
      pushLine({ tag: "❯", tagColor: CYAN, text: raw, textColor: STRONG });
      await sleep(60);
      pushLine({ tag: "[1/3]", tagColor: DIM, text: fileAct.mode === "open_latest" ? `file.latest(${fileAct.latestKind}) -> scanning Downloads/Desktop…` : `spotlight.find("${fileAct.query}") -> scanning...`, textColor: META });
      const res = await execFileAction(fileAct);
      const ms = Date.now() - t0;
      const missMsg = res && res.empty ? (res.err || `no files matched "${fileAct.query}"`) : (res && res.err) || "file action failed";
      if (fileAct.mode === "open_latest") {
        if (res.ok && res.match) {
          const mt = res.match;
          const verb = fileAct.action === "copy" ? "copy" : "open";
          pushLine({ tag: "[2/3]", tagColor: DIM, text: `${verb}.latest(${fileAct.latestKind}) -> ${mt.name}`, textColor: WARN });
          pushLine({ tag: "│", tagColor: GREEN, text: `${mt.name}`, textColor: STRONG });
          pushLine({ tag: "[3/3]", tagColor: GREEN, text: `✓ ${verb === "copy" ? "copied" : "opened"} ${mt.name} (${ms}ms)`, textColor: GREEN });
        } else {
          pushLine({ tag: "[err]", tagColor: ERR, text: `✗ ${missMsg} (${ms}ms)`, textColor: ERR });
        }
        setBusy(false);
        return;
      }
      if (fileAct.mode === "find") {
        if (res.ok && res.items.length) {
          pushLine({ tag: "[2/3]", tagColor: DIM, text: `mdfind -> ${res.count} match${res.count === 1 ? "" : "es"}${res.source ? " · " + res.source : ""}`, textColor: WARN });
          for (const it of res.items.slice(0, 8)) {
            pushLine({ tag: "RES", tagColor: CYAN, text: it.name, name: it.name, path: it.path, dir: it.dir, ago: it.ago, img: !!it.img, shot: !!it.shot });
            await sleep(18);
          }
          pushLine({ tag: "[3/3]", tagColor: GREEN, text: `✓ find.ok · ${res.count} files (${ms}ms) · click copy · hover folder`, textColor: GREEN });
        } else {
          pushLine({ tag: "[err]", tagColor: ERR, text: `✗ ${missMsg} (${ms}ms)`, textColor: ERR });
        }
        setBusy(false);
        return;
      }
      if (fileAct.mode === "copy") {
        if (res.ok) {
          pushLine({ tag: "[2/3]", tagColor: DIM, text: `pbcopy.write(${res.clip} x${res.count}) -> clipboard ready`, textColor: WARN });
          const names = res.names || [];
          const shown = Math.min(names.length, 5);
          for (let i = 0; i < shown; i++) {
            pushLine({ tag: "│", tagColor: GREEN, text: `${i + 1}. ${names[i]}`, textColor: STRONG });
            await sleep(18);
          }
          if (names.length > shown) {
            pushLine({ tag: "│", tagColor: GREEN, text: `… and ${names.length - shown} more`, textColor: META });
          }
          pushLine({ tag: "[3/3]", tagColor: GREEN, text: `✓ copy.ok · ${res.count} file${res.count === 1 ? "" : "s"} (${ms}ms)`, textColor: GREEN });
        } else {
          pushLine({ tag: "[err]", tagColor: ERR, text: `✗ ${missMsg} (${ms}ms)`, textColor: ERR });
        }
        setBusy(false);
        return;
      }
      if (fileAct.mode === "reveal") {
        if (res.ok && res.match) {
          const mt = res.match;
          pushLine({ tag: "[2/3]", tagColor: DIM, text: `finder.reveal("${mt.name}") -> open -R`, textColor: WARN });
          pushLine({ tag: "│", tagColor: GREEN, text: `${mt.name}  ·  ${mt.dir}`, textColor: STRONG });
          pushLine({ tag: "[3/3]", tagColor: GREEN, text: `✓ reveal.ok (${ms}ms)`, textColor: GREEN });
        } else {
          pushLine({ tag: "[err]", tagColor: ERR, text: `✗ ${missMsg} (${ms}ms)`, textColor: ERR });
        }
        setBusy(false);
        return;
      }
      setBusy(false);
      return;
    }

    if (isEventMutateQuery(raw)) {
      pushLine({ tag: "❯", tagColor: CYAN, text: raw, textColor: STRONG });
      const res = await runEventMutate(raw);
      const ms = Date.now() - t0;
      if (res.ok) {
        pushLine({ tag: "│", tagColor: GREEN, text: res.text, textColor: STRONG });
        pushLine({ tag: "[ok]", tagColor: GREEN, text: `✓ calendar (${ms}ms)`, textColor: GREEN });
      } else {
        pushLine({ tag: "[err]", tagColor: ERR, text: `✗ ${res.err}`, textColor: ERR });
      }
      setBusy(false);
      return;
    }

    if (isAgendaQuery(raw)) {
      pushLine({ tag: "❯", tagColor: CYAN, text: raw, textColor: STRONG });
      const res = await runAgendaQuery(raw);
      const ms = Date.now() - t0;
      if (res.ok) {
        for (const ln of res.text.split(/\r?\n/).filter((x) => x.trim())) {
          pushLine({ tag: "│", tagColor: CYAN, text: ln, textColor: STRONG });
          await sleep(18);
        }
        pushLine({ tag: "[ok]", tagColor: GREEN, text: `✓ calendar (${ms}ms)`, textColor: GREEN });
      } else {
        pushLine({ tag: "[err]", tagColor: ERR, text: `✗ ${res.err}`, textColor: ERR });
      }
      setBusy(false);
      return;
    }

    const isAsk = mode === "ask" || mode === "ai" || (mode === "auto" && /^[?？]/.test(raw));
    if (isAsk) {
      const isGpt = /^[?？]{2}/.test(raw);
      const q = raw.replace(/^[?？]+\s*/, "").trim();
      if (!q) { setBusy(false); return; }
      pushLine({ tag: "❯", tagColor: CYAN, text: `${isGpt ? "??" : "?"} ${q}`, textColor: STRONG });
      await sleep(70);
      pushLine({ tag: "[1/3]", tagColor: DIM, text: `auth.resolve(${isGpt ? "openai" : "gemini+search"}) -> checking...`, textColor: META });
      const res = await askAiQuery(q, isGpt ? "openai" : "gemini");
      const ms = Date.now() - t0;
      if (res.ok) {
        pushLine({ tag: "[2/3]", tagColor: DIM, text: `llm.stream(${res.provider}) -> 200 OK`, textColor: WARN });
        const ansLines = res.text.split(/\r?\n/).filter((x) => x.trim());
        for (const al of ansLines) {
          pushLine({ tag: "│", tagColor: CYAN, text: al, textColor: STRONG });
          await sleep(25);
        }
        pushLine({ tag: "[3/3]", tagColor: GREEN, text: `✓ ai.done (${ms}ms)`, textColor: GREEN });
      } else {
        pushLine({ tag: "[err]", tagColor: ERR, text: `✗ ${res.err} (${ms}ms)`, textColor: ERR });
        for (const d of res.diag || []) {
          pushLine({ tag: "[diag]", tagColor: DIM, text: d, textColor: META });
          await sleep(20);
        }
        if (res.hint) pushLine({ tag: "[hint]", tagColor: WARN, text: res.hint, textColor: WARN });
      }
      setBusy(false);
      return;
    }

    const sysAct = (mode === "auto" || mode === "sh") ? parseSystemAction(raw) : null;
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

    // AI / 자연어 캘린더·미리알림 등록 파이프라인 — 진짜 날짜·시간 단서가 있을 때만 일정 추가
    if (!isCalendarAddQuery(raw)) {
      pushLine({ tag: "❯", tagColor: GREEN, text: raw, textColor: STRONG });
      await sleep(60);
      pushLine({
        tag: "[hint]",
        tagColor: WARN,
        text: `⚠ 일정으로 인식할 날짜·시간이 없어 추가하지 않았어요 — "1월 28일 병원" · "?질문" · "최근 이미지 열어줘"`,
        textColor: WARN,
      });
      setBusy(false);
      return;
    }
    pushLine({ tag: "❯", tagColor: GREEN, text: raw, textColor: STRONG });
    await sleep(80);
    pushLine({ tag: "[1/5]", tagColor: DIM, text: `lex.tokenize(len=${raw.length}) -> ok`, textColor: META });
    await sleep(90);

    const parsed = parseNaturalEntry(raw);
    const whenStr = `${parsed.date}${parsed.endDate && parsed.endDate !== parsed.date ? "~" + parsed.endDate : ""}${parsed.time ? " " + parsed.time : parsed.kind === "calendar" ? " all-day" : ""}` || "unscheduled";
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
      pushLine({
        tag: "ok",
        tagColor: GREEN,
        text: `✓ ${fmtWhenLabel(parsed)} · ${parsed.title} → ${res.target || parsed.target}`,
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
  const hasRealLines = displayLines.some((l) => l && !l.amb);

  const livePreview = React.useMemo(() => {
    const raw = cmdText.trim();
    if (!raw || raw === "clear") return null;
    if (mode === "ask" || mode === "ai" || (mode === "auto" && /^[?？]/.test(raw))) {
      const isGpt = /^[?？]{2}/.test(raw);
      return { kind: "ai", text: `${isGpt ? "gpt-4o-mini" : "gemini 2.5 + search"} · ${raw.replace(/^[?？]+\s*/, "")}` };
    }
    const shortActPrev = (mode === "auto" || mode === "sh") ? parseShortcutAction(raw, mode) : null;
    if (shortActPrev) return { kind: "cmd", text: SHORTCUT_PREVIEW[shortActPrev] || `shortcut · ${shortActPrev}` };
    const sysAct = (mode === "auto" || mode === "sh") ? parseSystemAction(raw) : null;
    const clipAct = (mode === "auto" || mode === "sh") ? parseClipboardAction(raw) : null;
    if (clipAct) return { kind: "cmd", text: `Clipboard · ${clipAct.kind === "shots" ? "screenshots" : clipAct.kind === "images" ? "images" : "files"} x${clipAct.count}` };
    const fileAct = (mode === "auto" || mode === "sh") ? parseFileSearchAction(raw) : null;
    if (fileAct) {
      if (fileAct.mode === "open_latest") return { kind: "cmd", text: `${fileAct.action === "copy" ? "Copy" : "Open"} latest ${fileAct.latestKind}` };
      if (fileAct.mode === "find") return { kind: "cmd", text: `Search · "${fileAct.query}"` };
      if (fileAct.mode === "copy") return { kind: "cmd", text: `${fileAct.count > 1 ? `Copy x${fileAct.count}` : "Copy file"} · "${fileAct.query}"` };
      return { kind: "cmd", text: `Reveal · "${fileAct.query}"` };
    }
    if (isEventMutateQuery(raw)) return { kind: "cmd", text: `Calendar edit · ${raw}` };
    if (isAgendaQuery(raw)) return { kind: "ai", text: `Calendar · ${raw}` };
    if (sysAct) return { kind: "cmd", text: `System · ${sysAct.target} → ${sysAct.label}` };
    const useShell = mode === "sh" || (mode === "auto" && isShellInput(raw));
    if (useShell) return { kind: "cmd", text: `zsh · ${raw.replace(/^[$!]\s*/, "")}` };
    if (!isCalendarAddQuery(raw)) return null;
    const p = parseNaturalEntry(raw);
    return { kind: "cal", target: p.target, when: fmtWhenLabel(p), title: p.title };
  }, [cmdText, mode]);
  const MODES = [
    { id: "auto", label: "Auto" },
    { id: "sched", label: "Event" },
    { id: "ask", label: "AI" },
    { id: "sh", label: "Shell" },
  ];
  const SUGGEST = [
    { id: "sched", label: "Event", text: "tomorrow 3pm dentist", color: ACCENT },
    { id: "ask", label: "AI", text: "?Seoul weather today", color: GREEN },
    { id: "sh", label: "Shell", text: "volume 30%", color: WARN },
    { id: "auto", label: "Copy", text: "copy last 5 screenshots", color: CYAN },
  ];

  const hasText = !!cmdText.trim();
  const capsule = {
    display: "flex",
    alignItems: "center",
    gap: 8,
    height: 36,
    padding: "0 6px 0 12px",
    borderRadius: 999,
    boxSizing: "border-box",
    background: focused ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.12)",
    border: focused ? "1px solid rgba(10,132,255,0.85)" : "1px solid rgba(255,255,255,0.22)",
    boxShadow: focused
      ? "0 0 0 3px rgba(10,132,255,0.22), inset 0 1px 0 rgba(255,255,255,0.45)"
      : "inset 0 1px 0 rgba(255,255,255,0.35), 0 4px 14px rgba(0,0,0,0.18)",
    transition: "border-color 140ms ease, box-shadow 140ms ease, background 140ms ease",
  };

  // ambient 스트림 한 줄: 터미널 문법 토큰(보라·청록·민트·앰버)을 타자기처럼 찍어낸다 — 사용자 명령·결과보다 항상 뒤로
  const renderAmbientSpans = (ln, visible) => {
    const segs = ln.segs || tokenizeAmbientLine(ln);
    let left = typeof visible === "number" ? visible : Infinity;
    const out = [];
    for (let i = 0; i < segs.length && left > 0; i++) {
      const s = segs[i];
      const take = s.t.length <= left ? s.t.length : left;
      if (take > 0) {
        out.push(<span key={i} style={{ color: AMB_PALETTE[s.c] || AMB_PALETTE.dim }}>{s.t.slice(0, take)}</span>);
        left -= take;
      }
    }
    return out;
  };

  const pauseLeft = pauseUntil ? Math.max(0, pauseUntil - (pauseNow || Date.now())) : 0;
  const pauseSegs = ambPauseSegments(pauseLeft);
  const pauseBarColor = ambPauseBarColor(pauseSegs);

  const renderAmbient = (ln, idx, px, lh) => {
    const base = {
      fontFamily: MONO,
      fontSize: 10,
      lineHeight: `${lh}px`,
      minHeight: lh,
      letterSpacing: 0,
      whiteSpace: "pre-wrap",
      wordBreak: "break-word",
      padding: `0 ${px}px`,
      fontVariantNumeric: "tabular-nums",
      color: AMB_PALETTE.dim,
    };
    const typing = !!ln.typing;
    return (
      <div key={`amb-${ln.id || idx}`} className="r770lt-amb" style={base}>
        {renderAmbientSpans(ln, typeof ln.visible === "number" ? ln.visible : undefined)}
        {typing ? <span className="r770lt-cur" aria-hidden="true" /> : null}
      </div>
    );
  };

  // 단축 명령 결과(cal·todo·sche·set) — 앰비언트 스트림과 같은 토큰 색·타이포(10px mono · 14.5px)로 찍는다
  const renderVivid = (ln, idx) => {
    const segs = Array.isArray(ln.segs) && ln.segs.length ? ln.segs : tokenizeAmbientLine(ln);
    const reuse = ln.reuse || null;
    const base = {
      fontFamily: MONO,
      fontSize: 10,
      lineHeight: "14.5px",
      minHeight: 14.5,
      letterSpacing: 0,
      whiteSpace: "pre-wrap",
      wordBreak: "break-word",
      padding: "0 2px",
      fontVariantNumeric: "tabular-nums",
      color: AMB_PALETTE.dim,
      cursor: reuse ? "pointer" : "default",
    };
    return (
      <div
        key={`vvd-${ln.id || idx}`}
        className="r770lt-amb"
        title={reuse ? "Click to reuse" : undefined}
        onClick={reuse ? (e) => { e.stopPropagation(); setCmdText(reuse); focusInput(); } : undefined}
        style={base}
      >
        {segs.map((s, i) => (
          <span key={i} style={{ color: AMB_PALETTE[s.c] || AMB_PALETTE.dim }}>{s.t}</span>
        ))}
      </div>
    );
  };

  // 새 스크린샷·다운로드 알림 — [dl]/[shot] new  파일명  크기  [copy] [open] [dir] (10px mono, 1줄)
  const renderFsNotice = (ln, idx) => {
    const flash = resFlash[ln.path] || "";
    const accent = AMB_PALETTE.mint; // [dl]·[shot] 태그 둘 다 같은 포인트 민트
    const btn = (label, title, act, active) => (
      <span
        key={act}
        className="r770lt-fsb"
        title={title}
        onClick={(e) => handleFsAction(e, ln, act)}
        onDoubleClick={(e) => e.stopPropagation()}
        style={{ cursor: "pointer", color: active ? (flash === "err" ? ERR : AMB_PALETTE.ok) : AMB_PALETTE.dim, fontWeight: active ? 700 : 400 }}
      >
        [{label}]
      </span>
    );
    const copyLabel = flash === "copied" ? "copied" : flash === "err" ? "err" : "copy";
    const dirLabel = flash === "revealed" ? "finder" : "dir";
    return (
      <div
        key={`${idx}-fs`}
        className="r770lt-amb"
        title={ln.path}
        style={{ display: "flex", alignItems: "baseline", width: "100%", minWidth: 0, padding: "0 2px", boxSizing: "border-box", fontFamily: MONO, fontSize: 10, lineHeight: "14.5px", minHeight: 14.5, letterSpacing: 0, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}
      >
        <span style={{ flex: "1 1 auto", minWidth: 0, display: "flex", alignItems: "baseline", gap: 5, overflow: "hidden" }}>
          <span style={{ flex: "0 0 auto", color: accent }}>[{ln.kind}]</span>
          <span style={{ flex: "0 0 auto", color: AMB_PALETTE.dim }}>new</span>
          <span style={{ flex: "0 1 auto", minWidth: 0, color: AMB_PALETTE.text, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis" }}>{ln.name}</span>
          <span style={{ flex: "0 0 auto", color: AMB_PALETTE.filler }}>{ln.size}</span>
        </span>
        <span style={{ flex: "0 0 auto", display: "inline-flex", alignItems: "baseline", gap: 5, marginLeft: 8 }}>
          {btn(copyLabel, "Copy to clipboard", "copy", flash === "copied" || flash === "err")}
          {btn("open", "Open", "open", false)}
          {btn(dirLabel, "Reveal in Finder", "dir", flash === "revealed")}
        </span>
      </div>
    );
  };

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        borderRadius: 22,
        background: GLASS_BG,
        border: "1px solid rgba(255,255,255,0.14)",
        boxShadow: "0 12px 32px rgba(0,0,0,0.26), inset 0 1px 0 rgba(255,255,255,0.26)",
        WebkitBackdropFilter: GLASS_FILTER,
        backdropFilter: GLASS_FILTER,
        padding: 14,
        overflow: "hidden",
        fontFamily: SANS,
        textShadow: "none",
      }}
    >
      <style>{`
        @keyframes r770lt-slide { 0% { transform: translateX(-110%); } 100% { transform: translateX(310%); } }
        @keyframes r770lt-rot { to { transform: rotate(360deg); } }
        .r770lt-pill { height: 22px; padding: 0 11px; display: flex; align-items: center; justify-content: center; border-radius: 999px; font-size: 11.5px; font-weight: 500; letter-spacing: -0.01em; color: rgba(235,235,245,0.62); cursor: pointer; white-space: nowrap; transition: background 140ms ease, color 140ms ease; }
        .r770lt-pill:hover { color: #FFFFFF; }
        .r770lt-pill.is-on { background: rgba(255,255,255,0.26); color: #FFFFFF; font-weight: 700; box-shadow: 0 1px 4px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.45); }
        .r770lt-panel::-webkit-scrollbar { width: 0; height: 0; }
        .r770lt-sug { transition: background 120ms ease; }
        .r770lt-sug:hover { background: rgba(255,255,255,0.12); }
        .r770lt-cmd:hover { color: #A6D4FF !important; }
        .r770lt-inp::placeholder { color: rgba(235,235,245,0.42); }
        .r770lt-inp:focus { outline: none; }
        .r770lt-send:hover { filter: brightness(1.12); }
        .r770lt-send:active { transform: scale(0.94); }
        .r770lt-sync { opacity: 0.25; }
        .r770lt-sync:hover { opacity: 1 !important; background: rgba(255,255,255,0.16) !important; color: #FFFFFF !important; }
        .r770lt-sync:active { transform: scale(0.94); }
        .r770lt-host:hover { color: rgba(235,235,245,0.82) !important; }
        .r770lt-spin { animation: r770lt-rot 0.9s linear infinite; }
        .r770lt-res { transition: background 120ms ease; }
        .r770lt-res:hover { background: rgba(255,255,255,0.09); }
        .r770lt-reshit { cursor: pointer; }
        .r770lt-res:hover .r770lt-resname { color: #FFFFFF !important; }
        .r770lt-res .r770lt-resinfo { opacity: 1; transition: opacity 120ms ease; }
        .r770lt-res .r770lt-rescopied { opacity: 0; transition: opacity 120ms ease; }
        .r770lt-res .r770lt-resbtn { opacity: 0; pointer-events: none; transition: opacity 120ms ease; }
        .r770lt-res:hover .r770lt-resinfo { opacity: 0; }
        .r770lt-res:hover .r770lt-resbtn { opacity: 1; pointer-events: auto; }
        .r770lt-res.is-copied { background: rgba(48,209,88,0.16) !important; }
        .r770lt-res.is-copied .r770lt-resinfo { opacity: 0 !important; }
        .r770lt-res.is-copied .r770lt-resbtn { opacity: 0 !important; pointer-events: none !important; }
        .r770lt-res.is-copied .r770lt-rescopied { opacity: 1 !important; }
        .r770lt-res.is-copied .r770lt-resname { color: #30D158 !important; }
        .r770lt-res.is-copied .r770lt-resicon { color: #30D158 !important; }
        .r770lt-res.is-err { background: rgba(255,69,58,0.18) !important; }
        .r770lt-res.is-err .r770lt-resinfo { opacity: 0 !important; }
        .r770lt-res.is-err .r770lt-resbtn { opacity: 0 !important; pointer-events: none !important; }
        .r770lt-res.is-err .r770lt-rescopied { opacity: 1 !important; }
        .r770lt-res.is-err .r770lt-resname { color: #FF453A !important; }
        .r770lt-resbtn:hover { color: #FFFFFF !important; background: rgba(255,255,255,0.16) !important; }
        @keyframes r770lt-amb-in { from { opacity: 0; transform: translateY(1px); } to { opacity: 1; transform: none; } }
        .r770lt-amb { animation: r770lt-amb-in 120ms ease-out; }
        .r770lt-fsb { transition: color 120ms ease; }
        .r770lt-fsb:hover { color: #FFFFFF !important; }
        @keyframes r770lt-blink { 0%, 48% { opacity: 1; } 49%, 100% { opacity: 0; } }
        .r770lt-cur { display: inline-block; width: 5px; height: 9.5px; margin-left: 1.5px; vertical-align: -1px; background: ${AMB_CURSOR_COLOR}; animation: r770lt-blink 1.05s steps(1,end) infinite; }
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
          <div style={{ position: "absolute", top: 0, left: 0, width: "36%", height: "100%", borderRadius: 999, background: "linear-gradient(90deg, rgba(10,132,255,0), #0A84FF, rgba(10,132,255,0))", animation: "r770lt-slide 1.1s linear infinite" }} />
        </div>
      ) : null}

      {/* 헤더 : 단일 타이틀 클릭 = 새로고침 · 일시정지 중이면 오른쪽에 6칸 ASCII 미터 [||||--] + 남은 시간 (클릭하면 재개) */}
      <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", height: 22, marginBottom: 6 }}>
        <div onClick={doSync} title="Click to Refresh" style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
          <span style={{ fontSize: 13, lineHeight: "18px", fontWeight: 600, color: STRONG, letterSpacing: "-0.01em" }}>{busy ? "Working…" : "Command"}</span>
        </div>
        {pauseLeft > 0 ? (
          <div
            onClick={(e) => { e.stopPropagation(); resumeAmbient(); }}
            title="Ambient paused — click or type resume to restart"
            style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 5, fontFamily: MONO, fontSize: 10, lineHeight: "16px", fontVariantNumeric: "tabular-nums", letterSpacing: 0, cursor: "pointer" }}
          >
            <span style={{ color: AMB_PALETTE.dim }}>
              <span>[</span>
              <span style={{ color: pauseBarColor }}>{"|".repeat(pauseSegs)}</span>
              <span>{"-".repeat(AMB_PAUSE_SEGS - pauseSegs)}</span>
              <span>]</span>
            </span>
            <span style={{ color: AMB_PALETTE.filler }}>{ambFmtClock(pauseLeft)}</span>
          </div>
        ) : null}
      </div>

      {/* 결과 패널 */}
      <div
        ref={bodyRef}
        onClick={focusInput}
        onScroll={(e) => {
          const el = e.currentTarget;
          stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 28;
        }}
        className="r770lt-panel"
        style={{
          position: "relative",
          zIndex: 1,
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          borderRadius: 0,
          background: "transparent",
          border: "none",
          boxShadow: "none",
          padding: "4px 2px",
          overflowY: "auto",
          cursor: "text",
          WebkitMaskImage: "linear-gradient(to bottom, transparent 0px, black 12px)",
          maskImage: "linear-gradient(to bottom, transparent 0px, black 12px)",
        }}
      >
        <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 1 }}>
          {!hasRealLines ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
              <div style={{ fontSize: 10, lineHeight: "15px", color: DIM, padding: "0 6px 4px" }}>Events · Ask AI · Controls · Shell · cal / todo / sche / set</div>
              {SUGGEST.map((s) => (
                <div
                  key={s.id}
                  className="r770lt-sug"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMode(s.id);
                    setCmdText(s.text);
                    focusInput();
                  }}
                  style={{ display: "flex", alignItems: "center", gap: 8, height: 25, padding: "0 6px", borderRadius: 8, cursor: "pointer" }}
                >
                  <span style={{ flex: "0 0 28px", fontSize: 10, lineHeight: "14px", fontWeight: 700, color: s.color }}>{s.label}</span>
                  <span style={{ fontSize: 11, lineHeight: "15px", color: "rgba(228,234,246,0.86)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.text}</span>
                </div>
              ))}
              {displayLines.filter((l) => l && l.amb).map((ln, idx) => renderAmbient(ln, idx, 6, 14))}
            </div>
          ) : (
            displayLines.map((ln, idx) => {
              if (ln && ln.amb) return renderAmbient(ln, idx, 2, 14.5);
              if (ln && ln.vivid) return renderVivid(ln, idx);
              if (ln && ln.fsNotice) return renderFsNotice(ln, idx);
              const tag = String(ln.tag || "");
              const txt = String(ln.text || "");
              if (tag === "❯" || tag === "$" || tag === ">") {
                return (
                  <div key={`${idx}-u`} style={{ display: "flex", alignItems: "baseline", gap: 5, marginTop: idx === 0 ? 0 : 7, padding: "0 2px", fontFamily: MONO, fontSize: 10, lineHeight: "14.5px", letterSpacing: 0 }}>
                    <span style={{ flex: "0 0 auto", color: AMB_PALETTE.violet, fontWeight: 600 }}>$</span>
                    <span
                      className="r770lt-cmd"
                      title="Click to reuse"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCmdText(txt);
                        focusInput();
                      }}
                      style={{ flex: "1 1 auto", minWidth: 0, color: "rgba(222,216,248,0.92)", fontWeight: 500, cursor: "pointer", wordBreak: "break-word", whiteSpace: "pre-wrap" }}
                    >
                      {txt}
                    </span>
                  </div>
                );
              }
              if (tag === "RES") {
                const rpath = String(ln.path || "");
                const flash = resFlash[rpath] || "";
                const cls = `r770lt-res${flash === "copied" || flash === "revealed" ? " is-copied" : ""}${flash === "err" ? " is-err" : ""}`;
                const flashLabel = flash === "err" ? "Failed" : flash === "revealed" ? "Finder" : "Copied";
                return (
                  <div
                    key={`${idx}-r`}
                    className={cls}
                    title={`${rpath}\nClick to copy · Double-click to open · Folder: reveal in Finder`}
                    onClick={(e) => handleResClick(e, ln)}
                    onDoubleClick={(e) => handleResDoubleClick(e, ln)}
                    style={{ display: "flex", alignItems: "center", gap: 6, height: 21, minHeight: 21, padding: "0 2px", borderRadius: 4, boxSizing: "border-box", minWidth: 0, overflow: "hidden", fontFamily: MONO }}
                  >
                    <span className="r770lt-reshit" style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 6, height: "100%" }}>
                      <span className="r770lt-resicon" style={{ flex: "0 0 12px", display: "inline-flex", color: CYAN }}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
                          <path d="M14 3v5h5" />
                        </svg>
                      </span>
                      <span className="r770lt-resname" style={{ flex: 1, minWidth: 0, fontSize: 10.5, lineHeight: "15px", fontWeight: 500, letterSpacing: 0, color: "rgba(228,234,246,0.90)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{txt}</span>
                    </span>
                    <span style={{ position: "relative", flex: "0 0 150px", width: 150, height: 18, display: "inline-flex", alignItems: "center", justifyContent: "flex-end" }}>
                      <span className="r770lt-resinfo" style={{ position: "absolute", right: 1, top: "50%", transform: "translateY(-50%)", maxWidth: 150, fontSize: 9.5, lineHeight: "15px", color: META, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {ln.dir}{ln.ago ? ` · ${ln.ago}` : ""}
                      </span>
                      <span className="r770lt-rescopied" style={{ position: "absolute", right: 0, top: "50%", transform: "translateY(-50%)", fontSize: 9.5, lineHeight: "15px", fontWeight: 700, color: flash === "err" ? ERR : GREEN, whiteSpace: "nowrap" }}>{flashLabel}</span>
                      <button
                        className="r770lt-resbtn"
                        onClick={(e) => handleResReveal(e, ln)}
                        onDoubleClick={(e) => e.stopPropagation()}
                        title="Reveal in Finder"
                        style={{ width: 22, height: 17, padding: 0, border: "none", borderRadius: 999, display: "inline-flex", alignItems: "center", justifyContent: "center", background: "transparent", color: "rgba(235,235,245,0.62)", cursor: "pointer", outline: "none" }}
                      >
                        <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
                          <path d="M1.8 4.7c0-.75.6-1.35 1.35-1.35h3.05l1.45 1.55h5.4c.75 0 1.35.6 1.35 1.35v5.4c0 .75-.6 1.35-1.35 1.35H3.15c-.75 0-1.35-.6-1.35-1.35z" />
                        </svg>
                      </button>
                    </span>
                  </div>
                );
              }
              if (tag === "│") {
                return (
                  <div key={`${idx}-a`} style={{ fontFamily: MONO, fontSize: 10, lineHeight: "14.5px", letterSpacing: 0, color: "rgba(218,226,240,0.86)", whiteSpace: "pre-wrap", wordBreak: "break-word", padding: "0 2px" }}>
                    {txt}
                  </div>
                );
              }
              const isErr = tag === "[err]" || txt.indexOf("✗") >= 0 || txt.indexOf("✖") >= 0;
              const isOk = !isErr && (txt.indexOf("✓") >= 0 || txt.indexOf("✔") >= 0);
              const isWarn = !isErr && !isOk && txt.indexOf("⚠") >= 0;
              return (
                <div key={`${idx}-s`} style={{ minWidth: 0, fontFamily: MONO, fontSize: 9.5, lineHeight: "14px", letterSpacing: 0, padding: "0 2px", color: isErr ? "rgba(255,124,114,0.92)" : isOk ? AMB_PALETTE.ok : isWarn ? AMB_PALETTE.amber : AMB_PALETTE.filler, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                  {txt}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 실시간 파싱 미리보기 (높이 고정 — 입력 중 화면이 흔들리지 않게) */}
      <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", gap: 6, height: 18, marginTop: 6, paddingLeft: 6, fontSize: 10.5, lineHeight: "18px", whiteSpace: "nowrap", overflow: "hidden", color: META }}>
        {busy ? (
          <span style={{ display: "inline-flex", alignItems: "baseline", gap: 5, color: META, fontFamily: MONO, fontSize: 10.5, letterSpacing: 0 }}>
            <span style={{ color: CYAN }}>{SPIN[spin % SPIN.length]}</span>
            <span>processing…</span>
            <span style={{ color: DIM, fontVariantNumeric: "tabular-nums" }}>({Math.max(0, (tick || Date.now()) - runStartRef.current)}ms)</span>
          </span>
        ) : livePreview ? (
          <>
            <span style={{ flex: "0 0 5px", width: 5, height: 5, borderRadius: 999, background: livePreview.kind === "cal" ? ACCENT : livePreview.kind === "ai" ? GREEN : WARN }} />
            {livePreview.kind === "cal" ? (
              <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                <span style={{ color: ACCENT, fontWeight: 700 }}>{livePreview.target}</span>
                <span style={{ color: DIM }}>  ·  </span>
                <span style={{ color: STRONG, fontWeight: 500 }}>{livePreview.when}</span>
                <span style={{ color: DIM }}>  ·  </span>
                <span style={{ color: TITLE }}>{livePreview.title}</span>
              </span>
            ) : (
              <span style={{ color: livePreview.kind === "ai" ? GREEN : WARN, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis" }}>{livePreview.text}</span>
            )}
          </>
        ) : (
          <span style={{ color: DIM }}></span>
        )}
      </div>

      {/* 캡슐 입력창 */}
      <div onClick={focusInput} style={{ position: "relative", zIndex: 1, marginTop: 6, ...capsule }}>
        <svg style={{ flex: "0 0 15px" }} width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={focused ? ACCENT : GRAY} strokeWidth="2.4" strokeLinecap="round">
          <circle cx="11" cy="11" r="7" />
          <path d="M16.5 16.5 21 21" />
        </svg>
        <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", position: "relative" }}>
          <input
            ref={inputRef}
            className="r770lt-inp"
            type="text"
            value={cmdText}
            onChange={(e) => setCmdText(e.target.value)}
            onKeyDown={onKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            spellCheck={false}
            autoComplete="off"
            placeholder="Add event, ask AI, or run command…"
            style={{ width: "100%", background: "transparent", border: "none", outline: "none", padding: 0, margin: 0, color: STRONG, fontFamily: "inherit", fontSize: 13, lineHeight: "18px", letterSpacing: "-0.01em", caretColor: ACCENT, textShadow: "none", userSelect: "text", WebkitUserSelect: "text" }}
          />
        </div>
        <button
          className="r770lt-send"
          onClick={(e) => {
            e.stopPropagation();
            focusInput();
            runInput();
          }}
          title="Run (Enter)"
          style={{ flex: "0 0 24px", width: 24, height: 24, padding: 0, borderRadius: 999, border: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", outline: "none", background: hasText && !busy ? ACCENT : "rgba(255,255,255,0.14)", color: hasText ? "#FFFFFF" : "rgba(255,255,255,0.5)", boxShadow: hasText && !busy ? "0 1px 4px rgba(10,132,255,0.45), inset 0 1px 0 rgba(255,255,255,0.35)" : "none", transition: "background 140ms ease, color 140ms ease" }}
        >
          {busy ? (
            <svg className="r770lt-spin" width="13" height="13" viewBox="0 0 12 12">
              <circle cx="6" cy="6" r="4.2" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="1.6" />
              <path d="M6 1.8a4.2 4.2 0 0 1 4.2 4.2" fill="none" stroke="#FFFFFF" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 19V5" />
              <path d="M6 11l6-6 6 6" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
};

export const render = (props) => <TileTerm {...props} />;
