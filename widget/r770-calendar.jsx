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
const WEEK_FULL = ["일", "월", "화", "수", "목", "금", "토"];

function pad(n) {
  return String(n).padStart(2, "0");
}

function fmtKey(y, m, d) {
  return `${y}-${pad(m + 1)}-${pad(d)}`;
}

function fmtShiftShort(entry) {
  if (!entry) return null;
  if (entry.type === "work" && entry.start) return entry.start.replace(":", "");
  if (entry.type === "away") return "연차";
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
  const todayDow = WEEK_FULL[now.getDay()];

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

  // 오늘 상태
  const todayL = fmtShiftShort(loganShifts[todayKey]);
  const todayR = fmtShiftShort(lillyShifts[todayKey]);
  const todayStatus =
    !todayL && !todayR
      ? "부부 휴무"
      : `로건 ${todayL || "휴무"} · 릴리 ${todayR || "휴무"}`;

  // 다가오는 가족 일정 (최대 2개)
  const upcomingFamily = familyEvents
    .filter((ev) => (ev.end || ev.start) >= todayKey)
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 2);

  // 다가오는 근무 (오늘 이후 실제 출근 있는 날 최대 4일)
  const allDates = Array.from(
    new Set([...Object.keys(loganShifts), ...Object.keys(lillyShifts)])
  ).sort();

  const upcomingShifts = [];
  for (let i = 0; i < allDates.length; i++) {
    const k = allDates[i];
    if (k < todayKey) continue;
    const l = loganShifts[k];
    const r = lillyShifts[k];
    const hasWork = (l && l.type === "work") || (r && r.type === "work");
    if (!hasWork) continue;

    const dt = new Date(k + "T00:00:00");
    const label = `${dt.getMonth() + 1}/${dt.getDate()}(${WEEK_FULL[dt.getDay()]})`;
    const lTxt = fmtShiftShort(l) || "휴무";
    const rTxt = fmtShiftShort(r) || "휴무";
    upcomingShifts.push({ key: k, label, lTxt, rTxt });
    if (upcomingShifts.length >= 4) break;
  }

  return (
    <div style={styles.glass}>
      <div style={styles.columns}>
        {/* 왼쪽: 미니멀 월간 달력 (숫자 + 점만) */}
        <div style={styles.leftCol}>
          <div style={styles.leftHeader}>
            <span style={styles.monthTitle}>{month + 1}월</span>
            <span style={styles.yearSub}>{year}</span>
          </div>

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

          <div style={styles.grid}>
            {cells.map((day, idx) => {
              if (!day) return <div key={`e-${idx}`} style={styles.cell} />;

              const key = fmtKey(year, month, day);
              const isToday = key === todayKey;
              const isPast = key < todayKey;
              const colIdx = idx % 7;

              const hasLogan = Boolean(loganShifts[key]);
              const hasLilly = Boolean(lillyShifts[key]);
              const hasFamily = Boolean(familyByDay[key]);

              return (
                <div
                  key={key}
                  style={{
                    ...styles.cell,
                    ...(isPast ? { opacity: 0.4 } : {}),
                  }}
                >
                  <span
                    style={{
                      ...styles.dayNum,
                      ...(isToday ? styles.todayCircle : {}),
                      ...(!isToday && colIdx >= 5
                        ? { color: "rgba(255, 255, 255, 0.55)" }
                        : {}),
                    }}
                  >
                    {day}
                  </span>

                  <div style={styles.dotsRow}>
                    {hasLogan && (
                      <span style={{ ...styles.dot, background: "#3B9EFF" }} />
                    )}
                    {hasLilly && (
                      <span style={{ ...styles.dot, background: "#FF5E7E" }} />
                    )}
                    {hasFamily && (
                      <span style={{ ...styles.dot, background: "#FFB340" }} />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 세로 구분선 */}
        <div style={styles.divider} />

        {/* 오른쪽: 오늘 · 가족 일정 · 다가오는 근무 */}
        <div style={styles.rightCol}>
          <div style={styles.todayHeader}>
            <span style={styles.todayLabel}>
              오늘 {month + 1}/{todayDate}({todayDow})
            </span>
            <span style={styles.todayBadge}>{todayStatus}</span>
          </div>

          {/* 가족 일정 */}
          <div style={styles.section}>
            <div style={styles.sectionTitle}>가족 일정</div>
            {upcomingFamily.length === 0 ? (
              <div style={styles.emptyText}>예정된 일정 없음</div>
            ) : (
              upcomingFamily.map((ev, i) => {
                const s = ev.start.split("-");
                const e = (ev.end || ev.start).split("-");
                const range =
                  ev.start === ev.end || !ev.end
                    ? `${Number(s[1])}/${Number(s[2])}`
                    : `${Number(s[1])}/${Number(s[2])}–${Number(e[2])}`;
                return (
                  <div key={i} style={styles.itemRow}>
                    <span style={{ ...styles.bar, background: "#FFB340" }} />
                    <span style={styles.itemDate}>{range}</span>
                    <span style={styles.itemTitle}>{ev.title}</span>
                  </div>
                );
              })
            )}
          </div>

          {/* 다가오는 근무 */}
          <div style={styles.section}>
            <div style={styles.sectionTitle}>다가오는 근무</div>
            {upcomingShifts.map((s) => (
              <div key={s.key} style={styles.itemRow}>
                <span style={{ ...styles.bar, background: "#3B9EFF" }} />
                <span style={styles.itemDate}>{s.label}</span>
                <span style={styles.shiftPair}>
                  <span style={styles.loganTxt}>로건 {s.lTxt}</span>
                  <span style={styles.sep}>·</span>
                  <span style={styles.lillyTxt}>릴리 {s.rTxt}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {error && <div style={styles.error}>{String(error)}</div>}
    </div>
  );
};

const styles = {
  glass: {
    position: "relative",
    borderRadius: "24px",
    padding: "18px 20px",
    background: "rgba(20, 22, 28, 0.45)",
    backdropFilter: "blur(44px) saturate(190%)",
    WebkitBackdropFilter: "blur(44px) saturate(190%)",
    border: "1px solid rgba(255, 255, 255, 0.24)",
    boxShadow:
      "0 24px 56px rgba(0, 0, 0, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.34)",
  },
  columns: {
    display: "flex",
    alignItems: "stretch",
    gap: "18px",
  },
  leftCol: {
    width: "228px",
    flexShrink: 0,
  },
  leftHeader: {
    display: "flex",
    alignItems: "baseline",
    gap: "6px",
    marginBottom: "10px",
    paddingLeft: "4px",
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
    rowGap: "3px",
  },
  cell: {
    height: "28px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "2px",
  },
  dayNum: {
    fontSize: "11.5px",
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.92)",
    lineHeight: "18px",
  },
  todayCircle: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "19px",
    height: "19px",
    borderRadius: "50%",
    background: "#FF3B30",
    color: "#ffffff",
    fontSize: "11px",
    fontWeight: 700,
  },
  dotsRow: {
    display: "flex",
    alignItems: "center",
    gap: "2px",
    height: "4px",
  },
  dot: {
    width: "3.5px",
    height: "3.5px",
    borderRadius: "50%",
  },
  divider: {
    width: "1px",
    background: "rgba(255, 255, 255, 0.14)",
    flexShrink: 0,
  },
  rightCol: {
    flex: 1,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    gap: "10px",
  },
  todayHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "8px",
  },
  todayLabel: {
    fontSize: "13px",
    fontWeight: 700,
    color: "#ffffff",
    letterSpacing: "-0.2px",
  },
  todayBadge: {
    fontSize: "10.5px",
    fontWeight: 600,
    color: "rgba(255, 255, 255, 0.85)",
    background: "rgba(255, 255, 255, 0.12)",
    padding: "2px 7px",
    borderRadius: "999px",
  },
  section: {
    display: "flex",
    flexDirection: "column",
    gap: "5px",
  },
  sectionTitle: {
    fontSize: "10px",
    fontWeight: 600,
    color: "rgba(255, 255, 255, 0.50)",
    letterSpacing: "0.2px",
  },
  itemRow: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    fontSize: "11.5px",
    lineHeight: "15px",
  },
  bar: {
    width: "2.5px",
    height: "11px",
    borderRadius: "2px",
    flexShrink: 0,
  },
  itemDate: {
    fontSize: "11px",
    fontWeight: 600,
    color: "rgba(255, 255, 255, 0.68)",
    flexShrink: 0,
    minWidth: "46px",
  },
  itemTitle: {
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.94)",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  shiftPair: {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    fontSize: "11px",
    whiteSpace: "nowrap",
  },
  loganTxt: {
    color: "#8EC8FF",
    fontWeight: 500,
  },
  sep: {
    color: "rgba(255, 255, 255, 0.30)",
  },
  lillyTxt: {
    color: "#FF9EB2",
    fontWeight: 500,
  },
  emptyText: {
    fontSize: "11px",
    color: "rgba(255, 255, 255, 0.45)",
  },
  error: {
    marginTop: "6px",
    fontSize: "9px",
    color: "#ff8a80",
  },
};
