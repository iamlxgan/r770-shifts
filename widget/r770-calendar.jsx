export const command = `sh -c '
S=$(curl -sf "https://textdb.dev/api/data/4d0e3219-99c9-44c5-b3db-1ef72b88de12" || echo "{}")
F=$(curl -sf "https://textdb.dev/api/data/3fb19d8e-6756-4655-9827-39c0c27c7da9" || echo "{}")
printf "{\\"shiftsData\\":%s,\\"familyData\\":%s}" "$S" "$F"
'`;

export const refreshFrequency = 1800000;

export const className = `
  top: 24px;
  left: 24px;
  width: 396px;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Apple SD Gothic Neo", sans-serif;
  color: #ffffff;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

const DAYS_KO = ["월", "화", "수", "목", "금", "토", "일"];

function pad(n) {
  return String(n).padStart(2, "0");
}

function fmtKey(y, m, d) {
  return `${y}-${pad(m + 1)}-${pad(d)}`;
}

function shortShift(entry) {
  if (!entry) return null;
  if (entry.type === "work" && entry.start) {
    return entry.start.replace(":", "");
  }
  if (entry.type === "away") {
    return "OFF";
  }
  return null;
}

export const render = ({ output, error }) => {
  let shifts = {};
  let familyEvents = [];

  try {
    const parsed = JSON.parse(output || "{}");
    shifts = (parsed && parsed.shiftsData && parsed.shiftsData.shifts) || {};
    familyEvents = (parsed && parsed.familyData && parsed.familyData.events) || [];
  } catch (e) {}

  const loganShifts = shifts.logan || {};
  const lillyShifts = shifts.lilly || {};

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const todayDate = now.getDate();
  const todayKey = fmtKey(year, month, todayDate);

  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const familyByDay = {};
  familyEvents.forEach((ev) => {
    if (!ev.start) return;
    const s = new Date(ev.start + "T00:00:00");
    const e = new Date((ev.end || ev.start) + "T00:00:00");
    for (let cur = new Date(s); cur <= e; cur.setDate(cur.getDate() + 1)) {
      const k = fmtKey(cur.getFullYear(), cur.getMonth(), cur.getDate());
      if (!familyByDay[k]) familyByDay[k] = [];
      familyByDay[k].push(ev);
    }
  });

  const upcomingFamily = familyEvents
    .filter((ev) => (ev.end || ev.start) >= todayKey)
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 2);

  return (
    <div style={styles.glass}>
      {/* 상단 헤더 — 애플 순정 캘린더 스타일 */}
      <div style={styles.header}>
        <div style={styles.monthTitle}>{month + 1}월</div>
        <div style={styles.legend}>
          <span style={styles.legendItem}>
            <span style={{ ...styles.legendBar, background: "#3B9EFF" }} />
            로건
          </span>
          <span style={styles.legendItem}>
            <span style={{ ...styles.legendBar, background: "#FF5E7E" }} />
            릴리
          </span>
          <span style={styles.legendItem}>
            <span style={{ ...styles.legendBar, background: "#FFB340" }} />
            가족
          </span>
        </div>
      </div>

      {/* 요일 (월~일) */}
      <div style={styles.weekRow}>
        {DAYS_KO.map((day, idx) => (
          <div
            key={day}
            style={{
              ...styles.weekDay,
              color:
                idx >= 5
                  ? "rgba(255, 255, 255, 0.42)"
                  : "rgba(255, 255, 255, 0.65)",
            }}
          >
            {day}
          </div>
        ))}
      </div>

      {/* 날짜 그리드 — 박스/테두리 전혀 없는 여백 중심 */}
      <div style={styles.grid}>
        {cells.map((day, idx) => {
          if (!day) return <div key={`e-${idx}`} style={styles.cell} />;

          const key = fmtKey(year, month, day);
          const isToday = key === todayKey;
          const isPast = key < todayKey;
          const colIdx = idx % 7;

          const loganTxt = shortShift(loganShifts[key]);
          const lillyTxt = shortShift(lillyShifts[key]);
          const fams = familyByDay[key] || [];
          const hasFamily = fams.length > 0;

          return (
            <div
              key={key}
              style={{
                ...styles.cell,
                ...(isPast ? { opacity: 0.42 } : {}),
              }}
            >
              <div style={styles.dayRow}>
                <span
                  style={{
                    ...styles.dayNum,
                    ...(isToday ? styles.todayCircle : {}),
                    ...(!isToday && colIdx >= 5
                      ? { color: "rgba(255, 255, 255, 0.58)" }
                      : {}),
                  }}
                >
                  {day}
                </span>
                {hasFamily && <span style={styles.familyDot} />}
              </div>

              <div style={styles.events}>
                {loganTxt && (
                  <div style={styles.eventLine}>
                    <span style={{ ...styles.bar, background: "#3B9EFF" }} />
                    <span style={styles.eventText}>{loganTxt}</span>
                  </div>
                )}
                {lillyTxt && (
                  <div style={styles.eventLine}>
                    <span style={{ ...styles.bar, background: "#FF5E7E" }} />
                    <span style={styles.eventText}>{lillyTxt}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 하단 다가오는 가족 일정 — 애플 캘린더 리스트 스타일 */}
      {upcomingFamily.length > 0 && (
        <div style={styles.footer}>
          {upcomingFamily.map((ev, i) => {
            const s = ev.start.split("-");
            const e = (ev.end || ev.start).split("-");
            const range =
              ev.start === ev.end || !ev.end
                ? `${Number(s[1])}/${Number(s[2])}`
                : `${Number(s[1])}/${Number(s[2])}–${Number(e[2])}`;
            return (
              <div key={i} style={styles.footerRow}>
                <span style={styles.footerBar} />
                <span style={styles.footerTitle}>{ev.title}</span>
                <span style={styles.footerDate}>{range}</span>
              </div>
            );
          })}
        </div>
      )}

      {error && <div style={styles.error}>{String(error)}</div>}
    </div>
  );
};

const styles = {
  glass: {
    position: "relative",
    borderRadius: "26px",
    padding: "18px 20px 16px",
    background: "rgba(20, 22, 28, 0.44)",
    backdropFilter: "blur(44px) saturate(190%)",
    WebkitBackdropFilter: "blur(44px) saturate(190%)",
    border: "1px solid rgba(255, 255, 255, 0.22)",
    boxShadow:
      "0 24px 56px rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.34)",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "12px",
    padding: "0 4px",
  },
  monthTitle: {
    fontSize: "20px",
    fontWeight: 700,
    letterSpacing: "-0.5px",
    color: "#ffffff",
  },
  legend: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },
  legendItem: {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    fontSize: "10px",
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.72)",
  },
  legendBar: {
    width: "3px",
    height: "9px",
    borderRadius: "2px",
    display: "inline-block",
  },
  weekRow: {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    marginBottom: "6px",
  },
  weekDay: {
    textAlign: "center",
    fontSize: "10px",
    fontWeight: 600,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    rowGap: "6px",
    columnGap: "2px",
  },
  cell: {
    minHeight: "38px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "2px",
  },
  dayRow: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    height: "20px",
  },
  dayNum: {
    fontSize: "12px",
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.94)",
    lineHeight: "20px",
  },
  todayCircle: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "20px",
    height: "20px",
    borderRadius: "50%",
    background: "#FF3B30",
    color: "#ffffff",
    fontSize: "11px",
    fontWeight: 700,
  },
  familyDot: {
    position: "absolute",
    right: "-7px",
    top: "2px",
    width: "4.5px",
    height: "4.5px",
    borderRadius: "50%",
    background: "#FFB340",
  },
  events: {
    display: "flex",
    flexDirection: "column",
    gap: "1px",
    alignItems: "flex-start",
  },
  eventLine: {
    display: "flex",
    alignItems: "center",
    gap: "3px",
  },
  bar: {
    width: "2px",
    height: "8px",
    borderRadius: "1px",
    flexShrink: 0,
  },
  eventText: {
    fontSize: "9px",
    fontWeight: 500,
    letterSpacing: "-0.2px",
    color: "rgba(255, 255, 255, 0.84)",
    lineHeight: "10px",
  },
  footer: {
    marginTop: "10px",
    paddingTop: "10px",
    borderTop: "1px solid rgba(255, 255, 255, 0.14)",
    display: "flex",
    flexDirection: "column",
    gap: "5px",
    paddingLeft: "4px",
    paddingRight: "4px",
  },
  footerRow: {
    display: "flex",
    alignItems: "center",
    gap: "7px",
    fontSize: "11px",
  },
  footerBar: {
    width: "2.5px",
    height: "11px",
    borderRadius: "2px",
    background: "#FFB340",
    flexShrink: 0,
  },
  footerTitle: {
    color: "rgba(255, 255, 255, 0.92)",
    fontWeight: 500,
    flex: 1,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  footerDate: {
    color: "rgba(255, 255, 255, 0.55)",
    fontSize: "10.5px",
    fontWeight: 500,
  },
  error: {
    marginTop: "6px",
    fontSize: "9px",
    color: "#ff8a80",
  },
};
