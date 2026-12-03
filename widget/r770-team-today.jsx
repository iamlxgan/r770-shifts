import { run } from "uebersicht";

export const command = `sh -c '
S=$(curl -sf -m 4 "https://textdb.dev/api/data/4d0e3219-99c9-44c5-b3db-1ef72b88de12" || echo "{}")
P=$(curl -sf -m 4 "https://textdb.dev/api/data/86c4483f-52fc-4b2e-9254-b4c665ac32d0" || echo "{}")
printf "{\\"shiftsData\\":%s,\\"prefsData\\":%s}" "$S" "$P"
'`;

export const refreshFrequency = 1800000;

export const className = `
  top: 400px;
  left: 24px;
  width: 748px;
  font-family: "SF Mono", "JetBrains Mono", Menlo, Monaco, "Courier New", monospace;
  color: #c9d1d9;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

const DOW_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function pad(n) {
  return String(n).padStart(2, "0");
}

function fmtKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toMinutes(hhmm) {
  if (!hhmm) return null;
  const parts = hhmm.split(":");
  if (parts.length < 2) return null;
  return Number(parts[0]) * 60 + Number(parts[1]);
}

function tierColor(mins) {
  if (mins < 11 * 60) return "#70BEFF"; // 오픈
  if (mins < 13 * 60) return "#65D882"; // 미들
  return "#C98BFF"; // 마감
}

export const render = ({ output, error }) => {
  let members = [];
  let shifts = {};
  let prefs = {};

  try {
    const parsed = JSON.parse(output || "{}");
    members = (parsed && parsed.shiftsData && parsed.shiftsData.members) || [];
    shifts = (parsed && parsed.shiftsData && parsed.shiftsData.shifts) || {};
    prefs = (parsed && parsed.prefsData) || {};
  } catch (e) {}

  const memberMap = {};
  members.forEach((m) => {
    memberMap[m.id] = m;
  });

  const hidden = new Set(Array.isArray(prefs.hiddenMembers) ? prefs.hiddenMembers : []);
  const visibleIds = [];
  if (Array.isArray(prefs.memberOrder) && prefs.memberOrder.length > 0) {
    prefs.memberOrder.forEach((id) => {
      if (memberMap[id] && !hidden.has(id) && visibleIds.indexOf(id) === -1) {
        visibleIds.push(id);
      }
    });
  }
  members.forEach((m) => {
    if (!hidden.has(m.id) && visibleIds.indexOf(m.id) === -1) {
      visibleIds.push(m.id);
    }
  });

  const customColors = prefs.memberColors || {};
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();

  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const key = fmtKey(d);
    const list = [];
    visibleIds.forEach((id) => {
      const m = memberMap[id];
      const entry = shifts[id] && shifts[id][key];
      if (!entry || entry.type !== "work" || !entry.start) return;
      const startMins = toMinutes(entry.start);
      const endMins = toMinutes(entry.end);
      if (startMins === null) return;
      const color =
        customColors[id] === "none"
          ? "rgba(255,255,255,0.45)"
          : customColors[id] || m.color || "#60B5FF";
      const onShift =
        i === 0 && endMins !== null && nowMins >= startMins && nowMins < endMins;
      list.push({
        id,
        name: m.name || id,
        time: entry.start.replace(":", ""),
        startMins,
        color,
        onShift,
      });
    });
    list.sort((a, b) => a.startMins - b.startMins || a.name.localeCompare(b.name));
    days.push({
      offset: i,
      key,
      dow: d.getDay(),
      label: i === 0 ? "Today" : `${d.getMonth() + 1}/${d.getDate()}`,
      subLabel: `${d.getMonth() + 1}/${d.getDate()} ${DOW_EN[d.getDay()]}`,
      list,
    });
  }

  const todayCount = days[0] ? days[0].list.length : 0;
  const onShiftCount = days[0] ? days[0].list.filter((x) => x.onShift).length : 0;

  return (
    <div style={styles.terminal}>
      <div style={styles.scanlines} />

      <div style={styles.header}>
        <div style={styles.titleWrap}>
          <div style={styles.dots}>
            <span style={{ ...styles.dot, background: "#FF5F56" }} />
            <span style={{ ...styles.dot, background: "#FFBD2E" }} />
            <span style={{ ...styles.dot, background: "#27C93F" }} />
          </div>
          <span
            style={styles.title}
            title="Open My Shift"
            onClick={() =>
              run('open "https://iamlxgan.github.io/r770-shifts/?my=logan"')
            }
          >
            shifts — zsh · My Shifts
          </span>
          <span style={styles.summaryPill}>TODAY {todayCount}</span>
        </div>

        <span
          style={styles.refreshBtn}
          title="Refresh"
          onClick={() =>
            run('touch "$HOME/Library/Application Support/Übersicht/widgets/r770-team-today.jsx"')
          }
        >
          ↻
        </span>
      </div>

      <div style={styles.grid7}>
        {days.map((day, idx) => {
          const isToday = idx === 0;
          const isSat = day.dow === 6;
          const isSun = day.dow === 0;
          return (
            <div
              key={day.key}
              style={{
                ...styles.dayCol,
                ...(idx > 0 ? styles.dayColBorder : {}),
                ...(isToday ? styles.todayCol : {}),
              }}
            >
              <div style={styles.dayHead}>
                <span
                  style={{
                    ...styles.dayTitle,
                    ...(isToday
                      ? { color: "#3fb950" }
                      : isSat
                      ? { color: "rgba(130, 195, 255, 0.92)" }
                      : isSun
                      ? { color: "rgba(255, 145, 155, 0.92)" }
                      : {}),
                  }}
                >
                  {day.label}
                </span>
                <span style={styles.daySub}>
                  {isToday ? `${day.subLabel}` : DOW_EN[day.dow]}
                </span>
              </div>

              {day.list.length === 0 ? (
                <div style={styles.empty}>—</div>
              ) : (
                <div style={styles.list}>
                  {day.list.map((item) => (
                    <div key={item.id} style={styles.row}>
                      <span style={styles.time}>{item.time}</span>
                      <span style={styles.name}>{item.name}</span>
                      {item.onShift && <span style={styles.onDot} />}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {error && <div style={styles.error}>{String(error)}</div>}
    </div>
  );
};

const styles = {
  terminal: {
    position: "relative",
    overflow: "hidden",
    boxSizing: "border-box",
    height: "194px",
    borderRadius: "20px",
    padding: "11px 16px 12px",
    background:
      "linear-gradient(160deg, rgba(10, 14, 20, 0.78) 0%, rgba(6, 9, 13, 0.84) 100%)",
    backdropFilter: "blur(20px) saturate(140%)",
    WebkitBackdropFilter: "blur(20px) saturate(140%)",
    border: "1px solid rgba(255, 255, 255, 0.14)",
    boxShadow:
      "0 20px 50px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.16)",
  },
  scanlines: {
    position: "absolute",
    inset: 0,
    background:
      "repeating-linear-gradient(0deg, rgba(255,255,255,0.015) 0px, rgba(255,255,255,0.015) 1px, transparent 1px, transparent 3px)",
    pointerEvents: "none",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: "8px",
    marginBottom: "8px",
    borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
  },
  titleWrap: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  dots: {
    display: "flex",
    alignItems: "center",
    gap: "5px",
  },
  dot: {
    width: "7px",
    height: "7px",
    borderRadius: "50%",
  },
  title: {
    fontSize: "11px",
    fontWeight: 600,
    color: "#8b949e",
    cursor: "pointer",
  },
  summaryPill: {
    fontSize: "9.5px",
    fontWeight: 700,
    color: "#3fb950",
    background: "rgba(63, 185, 80, 0.12)",
    border: "1px solid rgba(63, 185, 80, 0.32)",
    padding: "1px 6px",
    borderRadius: "4px",
  },
  refreshBtn: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "18px",
    height: "18px",
    borderRadius: "4px",
    background: "rgba(255, 255, 255, 0.08)",
    color: "#8b949e",
    fontSize: "11px",
    cursor: "pointer",
  },
  grid7: {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
  },
  dayCol: {
    padding: "4px 6px 4px",
    minWidth: 0,
  },
  dayColBorder: {
    borderLeft: "1px solid rgba(255, 255, 255, 0.10)",
  },
  todayCol: {
    background: "rgba(63, 185, 80, 0.08)",
    borderRadius: "8px",
  },
  dayHead: {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: "6px",
  },
  dayTitle: {
    fontSize: "11px",
    fontWeight: 700,
    color: "#ffffff",
  },
  daySub: {
    fontSize: "9px",
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.55)",
  },
  list: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },
  row: {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    fontSize: "10px",
    minWidth: 0,
  },
  bar: {
    width: "2.5px",
    height: "10px",
    borderRadius: "2px",
    flexShrink: 0,
  },
  time: {
    fontSize: "9.5px",
    fontWeight: 600,
    color: "rgba(255, 255, 255, 0.72)",
    letterSpacing: "-0.2px",
    flexShrink: 0,
  },
  name: {
    fontSize: "10px",
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.94)",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  onDot: {
    width: "4px",
    height: "4px",
    borderRadius: "50%",
    background: "#28CD41",
    marginLeft: "auto",
    flexShrink: 0,
  },
  empty: {
    fontSize: "10px",
    color: "rgba(255, 255, 255, 0.35)",
  },
  error: {
    marginTop: "6px",
    fontSize: "9px",
    color: "#ff8a80",
  },
};
