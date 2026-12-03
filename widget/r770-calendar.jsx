export const command = `sh -c '
S=$(curl -sf "https://textdb.dev/api/data/4d0e3219-99c9-44c5-b3db-1ef72b88de12" || echo "{}")
F=$(curl -sf "https://textdb.dev/api/data/3fb19d8e-6756-4655-9827-39c0c27c7da9" || echo "{}")
printf "{\\"shiftsData\\":%s,\\"familyData\\":%s}" "$S" "$F"
'`;

export const refreshFrequency = 1800000; // 30분마다 갱신

export const className = `
  top: 24px;
  left: 24px;
  width: 424px;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Apple SD Gothic Neo", sans-serif;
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
    return "연차";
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
  } catch (e) {
    // fallback empty
  }

  const loganShifts = shifts.logan || {};
  const lillyShifts = shifts.lilly || {};

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const todayDate = now.getDate();
  const todayKey = fmtKey(year, month, todayDate);

  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // 월~일
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < startOffset; i++) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(d);
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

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
      <div style={styles.specular} />

      {/* 헤더 */}
      <div style={styles.header}>
        <div style={styles.titleWrap}>
          <span style={styles.yearText}>{year}년</span>
          <span style={styles.monthText}>{month + 1}월</span>
        </div>

        <div style={styles.legend}>
          <span style={styles.legendItem}>
            <span style={{ ...styles.dot, background: "#4DA3FF" }} />
            로건
          </span>
          <span style={styles.legendItem}>
            <span style={{ ...styles.dot, background: "#FF6B81" }} />
            릴리
          </span>
          <span style={styles.legendItem}>
            <span style={{ ...styles.dot, background: "#FFB84D" }} />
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
                idx === 5
                  ? "rgba(130, 195, 255, 0.90)"
                  : idx === 6
                  ? "rgba(255, 145, 155, 0.90)"
                  : "rgba(255, 255, 255, 0.70)",
            }}
          >
            {day}
          </div>
        ))}
      </div>

      {/* 날짜 그리드 */}
      <div style={styles.grid}>
        {cells.map((day, idx) => {
          if (!day) {
            return <div key={`empty-${idx}`} style={styles.emptyCell} />;
          }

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
                ...(isToday ? styles.todayCell : {}),
                ...(hasFamily && !isToday ? styles.familyCell : {}),
                ...(isPast ? { opacity: 0.46 } : {}),
              }}
            >
              <div style={styles.cellTop}>
                <span
                  style={{
                    ...styles.dayNum,
                    ...(isToday ? styles.todayNum : {}),
                    ...(!isToday && colIdx === 5
                      ? { color: "rgba(155, 210, 255, 0.95)" }
                      : {}),
                    ...(!isToday && colIdx === 6
                      ? { color: "rgba(255, 160, 170, 0.95)" }
                      : {}),
                  }}
                >
                  {day}
                </span>
                {hasFamily && (
                  <span style={styles.familyTag}>
                    {fams[0].title.split(" ")[0]}
                  </span>
                )}
              </div>

              {(loganTxt || lillyTxt) && (
                <div style={styles.shiftRow}>
                  {loganTxt && (
                    <span style={{ ...styles.pill, ...styles.loganPill }}>
                      {loganTxt}
                    </span>
                  )}
                  {lillyTxt && (
                    <span style={{ ...styles.pill, ...styles.lillyPill }}>
                      {lillyTxt}
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 하단 다가오는 가족 일정 */}
      {upcomingFamily.length > 0 && (
        <div style={styles.footer}>
          <span style={styles.footerLabel}>가족</span>
          <div style={styles.footerItems}>
            {upcomingFamily.map((ev, i) => {
              const sParts = ev.start.split("-");
              const eParts = (ev.end || ev.start).split("-");
              const dateRange =
                ev.start === ev.end || !ev.end
                  ? `${Number(sParts[1])}/${Number(sParts[2])}`
                  : `${Number(sParts[1])}/${Number(sParts[2])}~${Number(
                      eParts[2]
                    )}`;
              return (
                <span key={i} style={styles.footerItem}>
                  <span style={styles.footerDate}>{dateRange}</span>
                  <span style={styles.footerTitle}>{ev.title}</span>
                </span>
              );
            })}
          </div>
        </div>
      )}

      {error && <div style={styles.error}>{String(error)}</div>}
    </div>
  );
};

const styles = {
  glass: {
    position: "relative",
    overflow: "hidden",
    borderRadius: "22px",
    padding: "14px 15px 12px",
    background:
      "linear-gradient(155deg, rgba(18, 22, 32, 0.64) 0%, rgba(14, 18, 26, 0.50) 55%, rgba(20, 24, 34, 0.58) 100%)",
    backdropFilter: "blur(36px) saturate(180%)",
    WebkitBackdropFilter: "blur(36px) saturate(180%)",
    border: "1px solid rgba(255, 255, 255, 0.24)",
    boxShadow:
      "0 20px 48px rgba(0, 0, 0, 0.34), inset 0 1px 1px rgba(255, 255, 255, 0.32), inset 0 -1px 1px rgba(255, 255, 255, 0.08)",
  },
  specular: {
    position: "absolute",
    top: 0,
    left: "20px",
    right: "20px",
    height: "1px",
    background:
      "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.48) 50%, rgba(255,255,255,0) 100%)",
    pointerEvents: "none",
  },
  header: {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: "10px",
    padding: "0 3px",
  },
  titleWrap: {
    display: "flex",
    alignItems: "baseline",
    gap: "6px",
  },
  yearText: {
    fontSize: "12px",
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.65)",
    letterSpacing: "-0.2px",
  },
  monthText: {
    fontSize: "19px",
    fontWeight: 700,
    color: "#ffffff",
    letterSpacing: "-0.5px",
  },
  legend: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },
  legendItem: {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    fontSize: "10px",
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.85)",
  },
  dot: {
    width: "6px",
    height: "6px",
    borderRadius: "50%",
    display: "inline-block",
  },
  weekRow: {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    gap: "4px",
    marginBottom: "5px",
  },
  weekDay: {
    textAlign: "center",
    fontSize: "10px",
    fontWeight: 600,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    gap: "4px",
  },
  emptyCell: {
    minHeight: "38px",
  },
  cell: {
    minHeight: "38px",
    borderRadius: "9px",
    padding: "4px 3.5px",
    background: "rgba(255, 255, 255, 0.06)",
    border: "1px solid rgba(255, 255, 255, 0.10)",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    gap: "3px",
    boxSizing: "border-box",
    overflow: "hidden",
  },
  todayCell: {
    background:
      "linear-gradient(180deg, rgba(255, 255, 255, 0.24) 0%, rgba(255, 255, 255, 0.12) 100%)",
    border: "1px solid rgba(255, 255, 255, 0.58)",
    boxShadow: "0 4px 12px rgba(0, 0, 0, 0.22)",
  },
  familyCell: {
    background: "rgba(255, 168, 38, 0.14)",
    border: "1px solid rgba(255, 190, 75, 0.36)",
  },
  cellTop: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "2px",
    padding: "0 1px",
  },
  dayNum: {
    fontSize: "10.5px",
    fontWeight: 600,
    color: "rgba(255, 255, 255, 0.92)",
    lineHeight: "15px",
  },
  todayNum: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "16px",
    height: "16px",
    borderRadius: "50%",
    background: "#ffffff",
    color: "#111111",
    fontSize: "10px",
    fontWeight: 700,
  },
  familyTag: {
    fontSize: "8.5px",
    fontWeight: 700,
    color: "#FFD280",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    maxWidth: "28px",
  },
  shiftRow: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "2px",
  },
  pill: {
    borderRadius: "4px",
    padding: "1px 1px",
    fontSize: "8.5px",
    fontWeight: 600,
    lineHeight: "11px",
    textAlign: "center",
    whiteSpace: "nowrap",
    letterSpacing: "-0.3px",
  },
  loganPill: {
    background: "rgba(10, 132, 255, 0.45)",
    border: "1px solid rgba(110, 185, 255, 0.38)",
    color: "#F0F7FF",
  },
  lillyPill: {
    background: "rgba(255, 55, 95, 0.45)",
    border: "1px solid rgba(255, 135, 160, 0.38)",
    color: "#FFF0F3",
  },
  footer: {
    marginTop: "10px",
    paddingTop: "8px",
    borderTop: "1px solid rgba(255, 255, 255, 0.14)",
    display: "flex",
    alignItems: "center",
    gap: "8px",
    paddingLeft: "3px",
    paddingRight: "3px",
  },
  footerLabel: {
    fontSize: "10px",
    fontWeight: 600,
    color: "#FFD280",
    flexShrink: 0,
  },
  footerItems: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    overflow: "hidden",
    flexWrap: "wrap",
  },
  footerItem: {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    fontSize: "10.5px",
  },
  footerDate: {
    fontWeight: 700,
    color: "#FFD280",
  },
  footerTitle: {
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.92)",
  },
  error: {
    marginTop: "6px",
    fontSize: "9px",
    color: "#ff8a80",
  },
};
