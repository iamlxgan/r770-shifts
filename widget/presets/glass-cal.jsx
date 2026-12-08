import { React, run } from "uebersicht";

/* ══════════════════════════════════════════════════════════════════════
   r770 — GLASS / cal   440 × 250   (좌상단 44, 28)
   macOS 풍 프로스트 다크 글래스 카드 · 애플식 정갈한 본문 + 터미널 포인트

   기능 (tile-calendar a403d42 에서 그대로)
   · 월요일 시작 달력 · 월 이동 ‹ › · `cal` 클릭 → 오늘
   · 날짜 클릭 → 그날 일정 보기 + Calendar.app 새 일정 창, 같은 날짜 다시 클릭 → 다가오는 일정
   · 우상단 `● sync` → 캐시 삭제 + Übersicht 새로고침 (3분 캐시)
   · My Shift 근무 데이터 — 날짜 아래 초록 점, 하단 요약 줄에 근무 한 줄
   데이터 : Calendar.app 의 '가족 일정' · '근무일정 로건' · '근무일정 릴리' · '개인' 만
   ══════════════════════════════════════════════════════════════════════ */

export const command = `
CACHE="/tmp/r770-glass-cal.json"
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
      if (nm.indexOf("가족") >= 0) sc = "family";
      else if (nm.indexOf("근무") >= 0) sc = "shift";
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
printf '{"events":%s,"ts":%s}' "$CAL" "$SEC"
`;

export const refreshFrequency = 60000;

/* ── 팔레트 ──────────────────────────────────────────────────────────── */

const ACCENT = "#4ade80";                       // 터미널 그린 — 포인트 전용
const TEXT = "rgba(245, 247, 250, 0.92)";       // 본문 날짜·일정 제목
const SUB = "rgba(235, 240, 245, 0.38)";        // 요일·시각·보조 라벨
const DIM = "rgba(235, 240, 245, 0.30)";        // 빈 상태·+more
const ON_ACCENT = "#0b1014";                    // 선택일 위 글자색

const SANS = `-apple-system, BlinkMacSystemFont, "SF Pro Display", "Apple SD Gothic Neo", "Helvetica Neue", system-ui, sans-serif`;
const MONO = `"SF Mono", "JetBrains Mono", Menlo, ui-monospace, monospace`;

export const className = `
  position: fixed;
  top: 44px;
  left: 28px;
  width: 440px;
  height: 250px;
  box-sizing: border-box;
  font-family: ${SANS};
  color: ${TEXT};
  letter-spacing: -0.01em;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

/* ── 상수 · 유틸 ─────────────────────────────────────────────────────── */

const WEEK = ["M", "T", "W", "T", "F", "S", "S"];
const DOW3 = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const MON3 = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

function pad(n) {
  return String(n).padStart(2, "0");
}
function ymd(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function md(d) {
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}`;
}
function mdOf(key) {
  return `${key.slice(5, 7)}/${key.slice(8, 10)}`;
}
function dowOf(key) {
  const d = new Date(`${key}T00:00:00`);
  return isNaN(d.getTime()) ? "" : DOW3[d.getDay()];
}
function hhmm(d) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function runOut(res) {
  if (typeof res === "string") return res;
  return String((res && res.output) || "");
}

function readEvents(res) {
  let raw = [];
  try {
    const parsed = JSON.parse(runOut(res) || "{}");
    raw = (parsed && parsed.events) || [];
  } catch (e) {
    raw = [];
  }
  if (!Array.isArray(raw)) return [];
  const out = [];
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
      k: ev.k === "personal" || ev.k === "shift" ? ev.k : "family",
      key: ymd(s),
      lastKey: ymd(new Date(end.getTime() - 1)),
    });
  });
  out.sort((a, b) => a.s - b.s);
  return out;
}

// 하루짜리 키 목록 (여러 날 일정은 최대 31일까지)
function spanKeys(ev) {
  const keys = [];
  let d = new Date(ev.s.getFullYear(), ev.s.getMonth(), ev.s.getDate());
  const last = new Date(ev.end.getTime() - 1);
  for (let i = 0; i < 31; i++) {
    keys.push(ymd(d));
    if (d.getTime() >= last.getTime()) break;
    d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  }
  return keys;
}

/* ── 화면 ────────────────────────────────────────────────────────────── */

const GlassCal = (props) => {
  const [sel, setSel] = React.useState(null);
  const [monthOff, setMonthOff] = React.useState(0);
  const [syncFlash, setSyncFlash] = React.useState(false);

  const events = readEvents(props);
  const now = new Date();
  const nowMs = now.getTime();
  const todayKey = ymd(now);

  const base = new Date(now.getFullYear(), now.getMonth() + monthOff, 1);
  const year = base.getFullYear();
  const month = base.getMonth();

  const startDow = (new Date(year, month, 1).getDay() + 6) % 7; // 월요일 시작
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length < 42) cells.push(null);

  // 일정 점 — 가족/개인은 회색, 근무는 초록
  const dotMap = {};
  events.forEach((ev) => {
    spanKeys(ev).forEach((k) => {
      const slot = dotMap[k] || (dotMap[k] = { family: false, personal: false, shift: false });
      slot[ev.k] = true;
    });
  });

  const upcoming = events.filter((ev) => ev.end.getTime() > nowMs && ev.k !== "shift");
  const dayEvents = sel ? events.filter((ev) => ev.k !== "shift" && ev.key <= sel && sel <= ev.lastKey) : null;
  const all = dayEvents || upcoming;
  const shown = all.slice(0, 5);
  const more = all.length - shown.length;

  // 하단 요약 — 선택일(없으면 오늘)의 근무
  const focusKey = sel || todayKey;
  const focusShifts = events.filter((ev) => ev.k === "shift" && ev.key <= focusKey && focusKey <= ev.lastKey);
  const focusCount = events.filter((ev) => ev.k !== "shift" && ev.key <= focusKey && focusKey <= ev.lastKey).length;

  const pickDay = (day) => {
    if (!day) return;
    const key = `${year}-${pad(month + 1)}-${pad(day)}`;
    const same = sel === key;
    setSel(same ? null : key);
    if (!same) openCalendarAt(year, month + 1, day);
  };

  const backToday = () => {
    setMonthOff(0);
    setSel(null);
  };

  // ● sync — 캐시를 지우고 Übersicht 새로고침, 0.3초 밝게 깜박인다
  const doSync = () => {
    setSyncFlash(true);
    const cmd =
      "rm -f /tmp/r770-glass-cal.json; " +
      "osascript -e 'tell application id \"tracesOf.Uebersicht\" to refresh' 2>/dev/null || " +
      "osascript -e 'tell application \"Übersicht\" to refresh' 2>/dev/null";
    try {
      Promise.resolve()
        .then(() => run(cmd))
        .catch(() => {});
    } catch (e) {}
    setTimeout(() => setSyncFlash(false), 300);
  };

  const navStyle = {
    width: 16,
    height: 16,
    padding: 0,
    background: "transparent",
    border: 0,
    borderRadius: 4,
    color: "rgba(235, 240, 245, 0.42)",
    fontFamily: SANS,
    fontSize: 14,
    lineHeight: "14px",
    cursor: "pointer",
    transition: "color 120ms ease-out",
  };

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        background: "rgba(28, 32, 38, 0.56)",
        backdropFilter: "blur(28px) saturate(160%)",
        WebkitBackdropFilter: "blur(28px) saturate(160%)",
        border: "1px solid rgba(255, 255, 255, 0.16)",
        borderRadius: 24,
        boxShadow: "0 16px 40px rgba(0, 0, 0, 0.28)",
        padding: "18px 20px",
        overflow: "hidden",
      }}
    >
      <style>{`
        .gc-nav:hover { color: rgba(255, 255, 255, 0.95) !important; }
        .gc-cal { cursor: pointer; transition: color 120ms ease-out; }
        .gc-cal:hover { color: #7ef0a5 !important; }
        .gc-sync { cursor: pointer; transition: color 120ms ease-out; }
        .gc-sync:hover { color: rgba(255, 255, 255, 0.95) !important; }
        .gc-sync:hover .gc-dot { box-shadow: 0 0 8px rgba(74, 222, 128, 0.55); }
        .gc-day { cursor: pointer; }
        .gc-day:hover .gc-num { background: rgba(255, 255, 255, 0.07); }
        .gc-day:hover .gc-num.is-today { background: rgba(74, 222, 128, 0.12); }
        .gc-day:hover .gc-num.is-sel { background: #4ade80; }
      `}</style>

      {/* ── 머리 : cal · DEC 2026            ‹ › ● sync ── */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          height: 16,
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline" }}>
          <span
            className="gc-cal"
            onClick={backToday}
            title="today"
            style={{ fontFamily: MONO, fontSize: 10, letterSpacing: "0.02em", color: ACCENT }}
          >
            cal
          </span>
          <span style={{ fontFamily: MONO, fontSize: 10, color: "rgba(255,255,255,0.26)", margin: "0 7px" }}>·</span>
          <span
            style={{
              fontFamily: MONO,
              fontSize: 10,
              letterSpacing: "0.14em",
              color: "rgba(240, 244, 248, 0.72)",
            }}
          >
            {`${MON3[month]} ${year}`}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center" }}>
          <div style={{ display: "flex", gap: 2 }}>
            <button className="gc-nav" style={navStyle} onClick={() => setMonthOff((v) => v - 1)} title="previous month">
              ‹
            </button>
            <button className="gc-nav" style={navStyle} onClick={() => setMonthOff((v) => v + 1)} title="next month">
              ›
            </button>
          </div>
          <span
            className="gc-sync"
            onClick={doSync}
            title="refresh"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              marginLeft: 14,
              fontFamily: MONO,
              fontSize: 9.5,
              letterSpacing: "0.08em",
              color: "rgba(235, 240, 245, 0.50)",
              whiteSpace: "nowrap",
            }}
          >
            <span
              className="gc-dot"
              style={{
                width: 5,
                height: 5,
                borderRadius: "50%",
                background: ACCENT,
                opacity: syncFlash ? 1 : 0.9,
                boxShadow: syncFlash ? `0 0 8px ${ACCENT}` : "none",
                transition: "opacity 120ms ease-out, box-shadow 120ms ease-out",
              }}
            />
            sync
          </span>
        </div>
      </div>

      {/* ── 본문 : 달력 · 일정 ── */}
      <div style={{ flex: 1, minHeight: 0, display: "flex", gap: 16, marginTop: 10 }}>
        {/* 달력 */}
        <div style={{ flex: "0 0 196px", minWidth: 0, display: "flex", flexDirection: "column", minHeight: 0 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(7, 1fr)",
              height: 12,
              alignItems: "center",
            }}
          >
            {WEEK.map((w, i) => (
              <div
                key={`w${i}`}
                style={{
                  textAlign: "center",
                  fontSize: 9,
                  fontWeight: 500,
                  letterSpacing: "0.10em",
                  color: SUB,
                }}
              >
                {w}
              </div>
            ))}
          </div>

          <div
            style={{
              flex: 1,
              minHeight: 0,
              display: "grid",
              gridTemplateColumns: "repeat(7, 1fr)",
              gridTemplateRows: "repeat(6, 1fr)",
              marginTop: 3,
            }}
          >
            {cells.map((day, idx) => {
              if (!day) return <div key={`e${idx}`} />;
              const key = `${year}-${pad(month + 1)}-${pad(day)}`;
              const isToday = key === todayKey;
              const isSel = key === sel;
              const dots = dotMap[key] || {};
              return (
                <div
                  key={key}
                  className="gc-day"
                  onClick={() => pickDay(day)}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 1,
                    minHeight: 0,
                  }}
                >
                  <span
                    className={`gc-num${isToday ? " is-today" : ""}${isSel ? " is-sel" : ""}`}
                    style={{
                      width: 19,
                      height: 19,
                      flexShrink: 0,
                      boxSizing: "border-box",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: "50%",
                      fontSize: 11,
                      fontVariantNumeric: "tabular-nums",
                      letterSpacing: 0,
                      color: isSel ? ON_ACCENT : isToday ? ACCENT : TEXT,
                      fontWeight: isSel || isToday ? 600 : 400,
                      background: isSel ? ACCENT : "transparent",
                      transition: "background 120ms ease-out, color 120ms ease-out",
                    }}
                  >
                    {day}
                  </span>
                  <span style={{ display: "flex", gap: 2, height: 2.5, alignItems: "center" }}>
                    {dots.shift ? (
                      <span style={{ width: 3, height: 3, borderRadius: "50%", background: ACCENT, opacity: 0.9 }} />
                    ) : null}
                    {dots.family || dots.personal ? (
                      <span
                        style={{ width: 3, height: 3, borderRadius: "50%", background: "rgba(255,255,255,0.34)" }}
                      />
                    ) : null}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 일정 */}
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", minHeight: 0 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              height: 12,
              flexShrink: 0,
              fontSize: 9,
              fontWeight: 500,
              letterSpacing: "0.10em",
              color: SUB,
            }}
          >
            {sel ? `${mdOf(sel)} ${dowOf(sel)}` : "UPCOMING"}
          </div>

          <div
            style={{
              flex: 1,
              minHeight: 0,
              display: "flex",
              flexDirection: "column",
              gap: 5,
              marginTop: 8,
              overflow: "hidden",
            }}
          >
            {all.length === 0 ? (
              <div style={{ fontSize: 11, color: DIM, letterSpacing: 0 }}>no events</div>
            ) : (
              shown.map((ev, i) => (
                <div key={`${ev.key}-${i}`} style={{ display: "flex", alignItems: "baseline", gap: 8, minWidth: 0 }}>
                  <span
                    style={{
                      flex: "0 0 34px",
                      fontSize: 10,
                      color: SUB,
                      fontVariantNumeric: "tabular-nums",
                      letterSpacing: 0,
                    }}
                  >
                    {dayEvents ? (ev.a ? "all-day" : hhmm(ev.s)) : md(ev.s)}
                  </span>
                  <span
                    style={{
                      flex: 1,
                      minWidth: 0,
                      fontSize: 11.5,
                      color: TEXT,
                      letterSpacing: "-0.01em",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {ev.title}
                  </span>
                </div>
              ))
            )}
            {more > 0 ? <div style={{ fontSize: 10, color: DIM }}>{`+${more} more`}</div> : null}
          </div>
        </div>
      </div>

      {/* ── 하단 요약 : 선택일(없으면 오늘) · 근무 ── */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          height: 14,
          flexShrink: 0,
          marginTop: 10,
          fontFamily: MONO,
          fontSize: 9.5,
          letterSpacing: "0.03em",
          color: SUB,
          whiteSpace: "nowrap",
        }}
      >
        <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
          <span style={{ color: ACCENT, opacity: 0.75 }}>{"// "}</span>
          {`${mdOf(focusKey)} ${dowOf(focusKey).toLowerCase()}`}
          <span style={{ color: DIM }}>{" · "}</span>
          {focusCount === 0 ? "no events" : `${focusCount} ${focusCount === 1 ? "event" : "events"}`}
        </span>
        {focusShifts.length > 0 ? (
          <span
            style={{
              flexShrink: 0,
              minWidth: 0,
              maxWidth: "52%",
              overflow: "hidden",
              textOverflow: "ellipsis",
              color: ACCENT,
              opacity: 0.85,
            }}
          >
            {focusShifts.map((ev) => ev.title).join("  ·  ")}
          </span>
        ) : null}
      </div>
    </div>
  );
};

/* Calendar.app 을 그 날짜(09:00)로 보여준 뒤 File ▸ New Event 메뉴를 클릭해 새 일정 창을 띄운다.
   키스트로크는 쓰지 않는다(검색·태그 입력에 글자가 들어가는 문제). 렌더를 막지 않게 비동기로 던진다. */
function openCalendarAt(y, mo, da) {
  const lines = [
    "set d to current date",
    `set year of d to ${y}`,
    "set day of d to 1",
    `set month of d to ${mo}`,
    `set day of d to ${da}`,
    "set time of d to 9 * 3600",
    'tell application "Calendar" to activate',
    'tell application "Calendar" to view calendar at d',
    "delay 0.35",
    'tell application "System Events"',
    '  tell process "Calendar"',
    "    try",
    '      click menu item "New Event" of menu 1 of menu bar item "File" of menu bar 1',
    "    on error",
    "      try",
    "        click menu item 1 of menu 1 of menu bar item 4 of menu bar 1",
    "      end try",
    "    end try",
    "  end tell",
    "end tell",
  ];
  const cmd = "osascript " + lines.map((l) => `-e '${String(l).replace(/'/g, "'\\''")}'`).join(" ") + " 2>/dev/null";
  try {
    Promise.resolve()
      .then(() => run(cmd))
      .catch(() => {});
  } catch (e) {}
}

export const render = (props) => <GlassCal {...props} />;
