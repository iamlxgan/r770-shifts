export const command = `sh -c '
S=$(curl -sf "https://textdb.dev/api/data/4d0e3219-99c9-44c5-b3db-1ef72b88de12" || echo "{}")
F=$(curl -sf "https://textdb.dev/api/data/3fb19d8e-6756-4655-9827-39c0c27c7da9" || echo "{}")
printf "{\\"shiftsData\\":%s,\\"familyData\\":%s}" "$S" "$F"
'`;

export const refreshFrequency = 1800000; // 30분마다 갱신

export const className = `
  top: 28px;
  left: 28px;
  width: 568px;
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
  const month = now.getMonth(); // 0-indexed
  const todayDate = now.getDate();
  const todayKey = fmtKey(year, month, todayDate);

  const firstDay = new Date(year, month, 1);
  // 월요일=0 ... 일요일=6
  const startOffset = (firstDay.getDay() + 6) % 7;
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

  // 날짜별 가족 일정 매핑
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

  // 오늘 이후 다가오는 가족 일정 최대 2개
  const upcomingFamily = familyEvents
    .filter((ev) => (ev.end || ev.start) >= todayKey)
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 2);

  return (
    <div style={styles.glass}>
      {/* 상단 유리 광택 하이라이트 */}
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
                  ? "rgba(130, 195, 255, 0.85)"
                  : idx === 6
                  ? "rgba(255, 145, 155, 0.85)"
                  : "rgba(255, 255, 255, 0.62)",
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
              }}
            >
              <div style={styles.cellTop}>
                <span
                  style={{
                    ...styles.dayNum,
                    ...(isToday ? styles.todayNum : {}),
                    ...(!isToday && colIdx === 5
                      ? { color: "rgba(155, 210, 255, 0.92)" }
                      : {}),
                    ...(!isToday && colIdx === 6
                      ? { color: "rgba(255, 160, 170, 0.92)" }
                      : {}),
                  }}
                >
                  {day}
                </span>
                {hasFamily && <span style={styles.familyCornerDot} />}
              </div>

              <div style={styles.pills}>
                {loganTxt && (
                  <div style={{ ...styles.pill, ...styles.loganPill }}>
                    <span style={styles.pillText}>{loganTxt}</span>
                  </div>
                )}
                {lillyTxt && (
                  <div style={{ ...styles.pill, ...styles.lillyPill }}>
                    <span style={styles.pillText}>{lillyTxt}</span>
                  </div>
                )}
                {hasFamily && (
                  <div style={{ ...styles.pill, ...styles.familyPill }}>
                    <span style={styles.pillText}>{fams[0].title}</span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 하단 다가오는 가족 일정 */}
      {upcomingFamily.length > 0 && (
        <div style={styles.footer}>
          <span style={styles.footerLabel}>가족 일정</span>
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
    borderRadius: "28px",
    padding: "22px 22px 18px",
    background:
      "linear-gradient(155deg, rgba(255, 255, 255, 0.22) 0%, rgba(255, 255, 255, 0.09) 55%, rgba(255, 255, 255, 0.14) 100%)",
    backdropFilter: "blur(36px) saturate(185%)",
    WebkitBackdropFilter: "blur(36px) saturate(185%)",
    border: "1px solid rgba(255, 255, 255, 0.34)",
    boxShadow:
      "0 24px 60px rgba(0, 0, 0, 0.28), inset 0 1px 1px rgba(255, 255, 255, 0.48), inset 0 -1px 1px rgba(255, 255, 255, 0.10)",
  },
  specular: {
    position: "absolute",
    top: 0,
    left: "24px",
    right: "24px",
    height: "1px",
    background:
      "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.65) 50%, rgba(255,255,255,0) 100%)",
    pointerEvents: "none",
  },
  header: {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: "16px",
    padding: "0 4px",
  },
  titleWrap: {
    display: "flex",
    alignItems: "baseline",
    gap: "8px",
  },
  yearText: {
    fontSize: "15px",
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.68)",
    letterSpacing: "-0.2px",
  },
  monthText: {
    fontSize: "26px",
    fontWeight: 700,
    color: "#ffffff",
    letterSpacing: "-0.6px",
  },
  legend: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },
  legendItem: {
    display: "flex",
    alignItems: "center",
    gap: "5px",
    fontSize: "11.5px",
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.80)",
  },
  dot: {
    width: "7px",
    height: "7px",
    borderRadius: "50%",
    display: "inline-block",
  },
  weekRow: {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    gap: "6px",
    marginBottom: "8px",
  },
  weekDay: {
    textAlign: "center",
    fontSize: "11.5px",
    fontWeight: 600,
    letterSpacing: "0.2px",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    gap: "6px",
  },
  emptyCell: {
    minHeight: "74px",
  },
  cell: {
    minHeight: "74px",
    borderRadius: "14px",
    padding: "6px 5px",
    background: "rgba(255, 255, 255, 0.06)",
    border: "1px solid rgba(255, 255, 255, 0.10)",
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    boxSizing: "border-box",
    overflow: "hidden",
  },
  todayCell: {
    background:
      "linear-gradient(180deg, rgba(255, 255, 255, 0.26) 0%, rgba(255, 255, 255, 0.14) 100%)",
    border: "1px solid rgba(255, 255, 255, 0.55)",
    boxShadow: "0 6px 18px rgba(0, 0, 0, 0.18)",
  },
  familyCell: {
    background: "rgba(255, 184, 77, 0.09)",
    border: "1px solid rgba(255, 184, 77, 0.25)",
  },
  cellTop: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "0 2px",
  },
  dayNum: {
    fontSize: "12.5px",
    fontWeight: 600,
    color: "rgba(255, 255, 255, 0.90)",
    lineHeight: "18px",
  },
  todayNum: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "20px",
    height: "20px",
    borderRadius: "50%",
    background: "#ffffff",
    color: "#111111",
    fontSize: "11.5px",
    fontWeight: 700,
  },
  familyCornerDot: {
    width: "5px",
    height: "5px",
    borderRadius: "50%",
    background: "#FFB84D",
  },
  pills: {
    display: "flex",
    flexDirection: "column",
    gap: "2.5px",
    minWidth: 0,
  },
  pill: {
    borderRadius: "6px",
    padding: "1.5px 4px",
    fontSize: "10px",
    fontWeight: 600,
    lineHeight: "13px",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
    letterSpacing: "-0.2px",
  },
  pillText: {
    display: "block",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  loganPill: {
    background: "rgba(10, 132, 255, 0.34)",
    border: "1px solid rgba(100, 180, 255, 0.35)",
    color: "#EAF4FF",
  },
  lillyPill: {
    background: "rgba(255, 55, 95, 0.34)",
    border: "1px solid rgba(255, 130, 155, 0.35)",
    color: "#FFEBF0",
  },
  familyPill: {
    background: "rgba(255, 159, 10, 0.32)",
    border: "1px solid rgba(255, 200, 95, 0.38)",
    color: "#FFF4DF",
  },
  footer: {
    marginTop: "14px",
    paddingTop: "12px",
    borderTop: "1px solid rgba(255, 255, 255, 0.16)",
    display: "flex",
    alignItems: "center",
    gap: "12px",
    paddingLeft: "4px",
    paddingRight: "4px",
  },
  footerLabel: {
    fontSize: "11px",
    fontWeight: 600,
    color: "rgba(255, 255, 255, 0.58)",
    flexShrink: 0,
  },
  footerItems: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
    overflow: "hidden",
    flexWrap: "wrap",
  },
  footerItem: {
    display: "inline-flex",
    alignItems: "center",
    gap: "5px",
    fontSize: "11.5px",
  },
  footerDate: {
    fontWeight: 700,
    color: "#FFD280",
  },
  footerTitle: {
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.90)",
  },
  error: {
    marginTop: "8px",
    fontSize: "10px",
    color: "#ff8a80",
  },
};
