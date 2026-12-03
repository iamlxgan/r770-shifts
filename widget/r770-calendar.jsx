export const command = `sh -c '
S=$(curl -sf "https://textdb.dev/api/data/4d0e3219-99c9-44c5-b3db-1ef72b88de12" || echo "{}")
F=$(curl -sf "https://textdb.dev/api/data/3fb19d8e-6756-4655-9827-39c0c27c7da9" || echo "{}")
printf "{\\"shiftsData\\":%s,\\"familyData\\":%s}" "$S" "$F"
'`;

export const refreshFrequency = 1800000;

export const className = `
  top: 24px;
  left: 24px;
  width: 540px;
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

// 연차(away) 제외, 실제 출근(work) 시간만 반환
function workTimeOnly(entry) {
  if (!entry || entry.type !== "work" || !entry.start) return null;
  return entry.start.replace(":", "");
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
  const startOffset = (firstDay.getDay() + 6) % 7; // 월~일
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  // 날짜별 가족 일정 및 연속 바(start/mid/end/single) 계산
  const familyByDay = {};
  familyEvents.forEach((ev) => {
    if (!ev.start) return;
    const endStr = ev.end || ev.start;
    const s = new Date(ev.start + "T00:00:00");
    const e = new Date(endStr + "T00:00:00");
    for (let cur = new Date(s); cur <= e; cur.setDate(cur.getDate() + 1)) {
      const k = fmtKey(cur.getFullYear(), cur.getMonth(), cur.getDate());
      const isStart = k === ev.start;
      const isEnd = k === endStr;
      let spanType = "mid";
      if (isStart && isEnd) spanType = "single";
      else if (isStart) spanType = "start";
      else if (isEnd) spanType = "end";
      familyByDay[k] = { ev, spanType };
    }
  });

  const upcomingFamily = familyEvents
    .filter((ev) => (ev.end || ev.start) >= todayKey)
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 3);

  return (
    <div style={styles.glass}>
      {/* 헤더 */}
      <div style={styles.header}>
        <div style={styles.titleWrap}>
          <span style={styles.monthTitle}>{month + 1}월</span>
          <span style={styles.yearSub}>{year}</span>
        </div>

        <div style={styles.legend}>
          <span style={styles.legendItem}>
            <span style={{ ...styles.legendDot, background: "#3B9EFF" }} />
            로건
          </span>
          <span style={styles.legendItem}>
            <span style={{ ...styles.legendDot, background: "#FF5E7E" }} />
            릴리
          </span>
          <span style={styles.legendItem}>
            <span style={{ ...styles.legendLine, background: "#FFB340" }} />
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

      {/* 날짜 그리드 — 고정 높이 셀로 밀림 방지 */}
      <div style={styles.grid}>
        {cells.map((day, idx) => {
          if (!day) return <div key={`e-${idx}`} style={styles.cell} />;

          const key = fmtKey(year, month, day);
          const isToday = key === todayKey;
          const isPast = key < todayKey;
          const colIdx = idx % 7;

          const loganTxt = workTimeOnly(loganShifts[key]);
          const lillyTxt = workTimeOnly(lillyShifts[key]);
          const fam = familyByDay[key];

          // 노란색 연속 줄 스타일
          let spanStyle = null;
          if (fam) {
            const st = fam.spanType;
            // 주 경계(월요일=0, 일요일=6)에 걸치면 끊어지는 모서리 둥글게 처리
            const roundLeft = st === "single" || st === "start" || colIdx === 0;
            const roundRight = st === "single" || st === "end" || colIdx === 6;
            spanStyle = {
              height: "3px",
              background: "#FFB340",
              marginLeft: roundLeft ? "6px" : "0px",
              marginRight: roundRight ? "6px" : "0px",
              borderTopLeftRadius: roundLeft ? "2px" : "0px",
              borderBottomLeftRadius: roundLeft ? "2px" : "0px",
              borderTopRightRadius: roundRight ? "2px" : "0px",
              borderBottomRightRadius: roundRight ? "2px" : "0px",
              alignSelf: "stretch",
            };
          }

          return (
            <div
              key={key}
              style={{
                ...styles.cell,
                ...(isPast ? { opacity: 0.4 } : {}),
              }}
            >
              <div style={styles.dayWrap}>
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
              </div>

              {/* 근무 시간 (고정 1줄 영역) */}
              <div style={styles.shiftSlot}>
                {(loganTxt || lillyTxt) && (
                  <div style={styles.shiftLine}>
                    {loganTxt && (
                      <span style={styles.shiftItem}>
                        <span style={{ ...styles.sDot, background: "#3B9EFF" }} />
                        {loganTxt}
                      </span>
                    )}
                    {lillyTxt && (
                      <span style={styles.shiftItem}>
                        <span style={{ ...styles.sDot, background: "#FF5E7E" }} />
                        {lillyTxt}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* 가족 일정 연속 노란 줄 (고정 슬롯) */}
              <div style={styles.familySlot}>
                {spanStyle && <div style={spanStyle} />}
              </div>
            </div>
          );
        })}
      </div>

      {/* 하단 가족 일정 리스트 */}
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
                <span style={styles.footerDate}>{range}</span>
                <span style={styles.footerTitle}>{ev.title}</span>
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
    borderRadius: "24px",
    padding: "16px 20px 14px",
    background:
      "linear-gradient(155deg, rgba(255, 255, 255, 0.22) 0%, rgba(38, 44, 58, 0.26) 100%)",
    backdropFilter: "blur(44px) saturate(190%)",
    WebkitBackdropFilter: "blur(44px) saturate(190%)",
    border: "1px solid rgba(255, 255, 255, 0.36)",
    boxShadow:
      "0 20px 50px rgba(0, 0, 0, 0.20), inset 0 1px 0 rgba(255, 255, 255, 0.50)",
    textShadow: "0 1px 2px rgba(0, 0, 0, 0.28)",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "10px",
    padding: "0 4px",
  },
  titleWrap: {
    display: "flex",
    alignItems: "baseline",
    gap: "6px",
  },
  monthTitle: {
    fontSize: "19px",
    fontWeight: 700,
    letterSpacing: "-0.4px",
    color: "#ffffff",
  },
  yearSub: {
    fontSize: "12px",
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.50)",
  },
  legend: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },
  legendItem: {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
    fontSize: "10px",
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.72)",
  },
  legendDot: {
    width: "5px",
    height: "5px",
    borderRadius: "50%",
    display: "inline-block",
  },
  legendLine: {
    width: "10px",
    height: "3px",
    borderRadius: "2px",
    display: "inline-block",
  },
  weekRow: {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    marginBottom: "4px",
  },
  weekDay: {
    textAlign: "center",
    fontSize: "10px",
    fontWeight: 600,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    rowGap: "2px",
    columnGap: "0px",
  },
  cell: {
    height: "38px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: "2px",
    paddingBottom: "2px",
    boxSizing: "border-box",
    overflow: "hidden",
  },
  dayWrap: {
    height: "18px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  dayNum: {
    fontSize: "11.5px",
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.94)",
    lineHeight: "18px",
  },
  todayCircle: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "18px",
    height: "18px",
    borderRadius: "50%",
    background: "#FF3B30",
    color: "#ffffff",
    fontSize: "10.5px",
    fontWeight: 700,
  },
  shiftSlot: {
    height: "11px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  shiftLine: {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    whiteSpace: "nowrap",
  },
  shiftItem: {
    display: "inline-flex",
    alignItems: "center",
    gap: "2px",
    fontSize: "9px",
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.86)",
    letterSpacing: "-0.3px",
  },
  sDot: {
    width: "4px",
    height: "4px",
    borderRadius: "50%",
    flexShrink: 0,
  },
  familySlot: {
    height: "4px",
    width: "100%",
    display: "flex",
    alignItems: "center",
  },
  footer: {
    marginTop: "10px",
    paddingTop: "8px",
    borderTop: "1px solid rgba(255, 255, 255, 0.14)",
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "14px",
    paddingLeft: "4px",
    paddingRight: "4px",
  },
  footerRow: {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    fontSize: "11px",
  },
  footerBar: {
    width: "8px",
    height: "3px",
    borderRadius: "2px",
    background: "#FFB340",
    flexShrink: 0,
  },
  footerDate: {
    color: "#FFD280",
    fontWeight: 600,
  },
  footerTitle: {
    color: "rgba(255, 255, 255, 0.92)",
    fontWeight: 500,
  },
  error: {
    marginTop: "6px",
    fontSize: "9px",
    color: "#ff8a80",
  },
};
