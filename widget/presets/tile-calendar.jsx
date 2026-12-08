import { React } from "uebersicht";

/* ══════════════════════════════════════════════════════════════════════
   r770 — TILE / calendar   460 × 250   (좌상단 24,24 기준 타일)
   왼쪽 : 미니 달력 (점 없음)  ·  오른쪽 : 다가오는 일정 한 줄씩
   날짜 클릭 → 그날 일정, 같은 날짜 다시 클릭 → 다가오는 일정
   데이터 : Calendar.app 의 '가족 일정' · '개인' 만 (3분 캐시)
   톤    : 짙은 불투명 카드 + 전체 모노스페이스 + 딱 떨어지는 정렬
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
printf '{"events":%s,"ts":%s}' "$CAL" "$SEC"
`;

export const refreshFrequency = 60000;

const MONO = `"SF Mono", Menlo, "Apple SD Gothic Neo", monospace`;

export const className = `
  position: fixed;
  top: 24px;
  left: 24px;
  width: 460px;
  height: 250px;
  box-sizing: border-box;
  font-family: ${MONO};
  color: #f2f4f7;
  letter-spacing: 0.2px;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

/* ── 상수 · 유틸 ─────────────────────────────────────────────────────── */

const WEEK = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const CYAN = "#2ad4e8";
const FAMILY = "#e8c092";   // 가족 일정 — 살짝 앰버
const PERSONAL = "#93dbe6"; // 개인 일정 — 살짝 시안
const GRAY = "#7b828d";
const DIM = "#646b76";

function pad(n) {
  return String(n).padStart(2, "0");
}
function ymd(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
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
      k: ev.k === "personal" ? "personal" : "family",
      key: ymd(s),
      lastKey: ymd(new Date(end.getTime() - 1)),
    });
  });
  out.sort((a, b) => a.s - b.s);
  return out;
}

/* ── 화면 ────────────────────────────────────────────────────────────── */

const TileCalendar = (props) => {
  const [sel, setSel] = React.useState(null);
  const [monthOff, setMonthOff] = React.useState(0);

  const events = readEvents(props);
  const now = new Date();
  const nowMs = now.getTime();
  const todayKey = ymd(now);

  const base = new Date(now.getFullYear(), now.getMonth() + monthOff, 1);
  const year = base.getFullYear();
  const month = base.getMonth();

  const startDow = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length < 42) cells.push(null);

  const upcoming = events.filter((ev) => ev.end.getTime() > nowMs).slice(0, 5);
  const dayEvents = sel
    ? events.filter((ev) => ev.key <= sel && sel <= ev.lastKey).slice(0, 5)
    : null;
  const list = dayEvents || upcoming;

  const pick = (day) => {
    if (!day) return;
    const key = `${year}-${pad(month + 1)}-${pad(day)}`;
    setSel((prev) => (prev === key ? null : key));
  };

  const navStyle = {
    background: "transparent",
    border: 0,
    color: GRAY,
    fontSize: 13,
    lineHeight: "14px",
    padding: "0px 4px",
    borderRadius: 4,
    cursor: "pointer",
    fontFamily: "inherit",
    letterSpacing: 0,
  };

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        boxSizing: "border-box",
        display: "flex",
        background: "rgba(20,22,26,0.90)",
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
        .r770tc-nav:hover { color: #ffffff !important; background: rgba(255,255,255,0.07) !important; }
        .r770tc-day { cursor: pointer; }
        .r770tc-day:hover .r770tc-num { background: rgba(255,255,255,0.07); }
        .r770tc-day:hover .r770tc-num.is-today { background: transparent; }
        .r770tc-num.is-sel, .r770tc-num.is-sel.is-today { background: ${CYAN}; color: #0a0d11; border-color: transparent; }
        .r770tc-day:hover .r770tc-num.is-sel { background: ${CYAN}; }
      `}</style>

      {/* ── 왼쪽 : 미니 달력 ── */}
      <div
        style={{
          flex: "1 1 55%",
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            height: 15,
            paddingLeft: 1,
          }}
        >
          <span style={{ fontSize: 10, color: GRAY, letterSpacing: 0.2 }}>
            {`// cal · ${pad(month + 1)}.${year}`}
          </span>
          <div style={{ display: "flex", gap: 0 }}>
            <button
              className="r770tc-nav"
              style={navStyle}
              onClick={() => setMonthOff((v) => v - 1)}
            >
              ‹
            </button>
            <button
              className="r770tc-nav"
              style={navStyle}
              onClick={() => setMonthOff((v) => v + 1)}
            >
              ›
            </button>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(7, 1fr)",
            marginTop: 9,
            marginBottom: 2,
          }}
        >
          {WEEK.map((w, i) => (
            <div
              key={w}
              style={{
                textAlign: "center",
                fontSize: 10,
                letterSpacing: 0.2,
                color: i === 0 ? "rgba(232,128,128,0.82)" : DIM,
              }}
            >
              {w}
            </div>
          ))}
        </div>

        <div
          style={{
            flex: 1,
            display: "grid",
            gridTemplateColumns: "repeat(7, 1fr)",
            gridTemplateRows: "repeat(6, 1fr)",
          }}
        >
          {cells.map((day, idx) => {
            if (!day) return <div key={`e${idx}`} />;
            const key = `${year}-${pad(month + 1)}-${pad(day)}`;
            const isToday = key === todayKey;
            const isSel = key === sel;
            return (
              <div
                key={key}
                className="r770tc-day"
                onClick={() => pick(day)}
                style={{ display: "flex", alignItems: "center", justifyContent: "center" }}
              >
                <span
                  className={`r770tc-num${isToday ? " is-today" : ""}${isSel ? " is-sel" : ""}`}
                  style={{
                    width: 24,
                    height: 20,
                    boxSizing: "border-box",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 4,
                    fontSize: 12,
                    fontVariantNumeric: "tabular-nums",
                    letterSpacing: 0.2,
                    color: isSel ? "#0a0d11" : isToday ? "#eafafd" : "#c9cdd4",
                    border: isToday ? `1px solid rgba(42,212,232,0.55)` : "1px solid transparent",
                    fontWeight: isSel ? 600 : 400,
                  }}
                >
                  {day}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── 가운데 : 세로 구분선 ── */}
      <div
        style={{
          flex: "0 0 1px",
          background: "rgba(255,255,255,0.08)",
          margin: "12px 12px",
        }}
      />

      {/* ── 오른쪽 : 일정 목록 ── */}
      <div
        style={{
          flex: "0 0 45%",
          maxWidth: "45%",
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-start",
          gap: 8,
        }}
      >
        {list.length === 0 ? (
          <div style={{ fontSize: 12, color: DIM, letterSpacing: 0.2 }}>일정 없음</div>
        ) : (
          list.map((ev, i) => (
            <div
              key={`${ev.key}-${i}`}
              style={{ display: "flex", alignItems: "baseline", gap: 7, minWidth: 0 }}
            >
              <span
                style={{
                  flex: "0 0 28px",
                  fontSize: 10,
                  color: GRAY,
                  fontVariantNumeric: "tabular-nums",
                  letterSpacing: 0.2,
                }}
              >
                {pad(ev.s.getMonth() + 1)}/{pad(ev.s.getDate())}
              </span>
              <span
                style={{
                  flex: 1,
                  minWidth: 0,
                  fontSize: 12,
                  letterSpacing: 0.2,
                  color: ev.k === "personal" ? PERSONAL : FAMILY,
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
      </div>
    </div>
  );
};

export const render = (props) => <TileCalendar {...props} />;
