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
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Apple SD Gothic Neo", sans-serif;
  color: #ffffff;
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
        tColor: tierColor(startMins),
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
    <div style={styles.glass}>
      <div style={styles.specular} />

      <div style={styles.header}>
        <div style={styles.titleWrap}>
          <span
            style={styles.title}
            title="Open My Shift"
            onClick={() =>
              run('open "https://iamlxgan.github.io/r770-shifts/?my=logan"')
            }
          >
            R770 Shifts
          </span>
          <span style={styles.summaryPill}>
            Today {todayCount}
            {onShiftCount > 0 ? ` · Working ${onShiftCount}` : ""}
          </span>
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
                      ? { color: "#FFD280" }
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
                      <span style={{ ...styles.bar, background: item.color }} />
                      <span style={{ ...styles.time, color: item.tColor }}>
                        {item.time}
                      </span>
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
  glass: {
    position: "relative",
    overflow: "hidden",
    borderRadius: "24px",
    padding: "14px 18px 14px",
    background:
      "linear-gradient(155deg, rgba(28, 34, 46, 0.46) 0%, rgba(20, 24, 34, 0.40) 100%)",
    backdropFilter: "blur(44px) saturate(190%)",
    WebkitBackdropFilter: "blur(44px) saturate(190%)",
    border: "1px solid rgba(255, 255, 255, 0.34)",
    boxShadow:
      "0 20px 50px rgba(0, 0, 0, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.46)",
    textShadow: "0 1px 3px rgba(0, 0, 0, 0.45)",
  },
  specular: {
    position: "absolute",
    top: 0,
    left: "20px",
    right: "60%",
    height: "1.5px",
    background:
      "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.72) 50%, rgba(255,255,255,0) 100%)",
    pointerEvents: "none",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "10px",
    padding: "0 2px",
  },
  titleWrap: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  title: {
    fontSize: "15px",
    fontWeight: 700,
    letterSpacing: "-0.3px",
    color: "#ffffff",
    cursor: "pointer",
  },
  summaryPill: {
    fontSize: "10px",
    fontWeight: 600,
    color: "rgba(255, 255, 255, 0.85)",
    background: "rgba(255, 255, 255, 0.12)",
    padding: "2px 7px",
    borderRadius: "999px",
  },
  refreshBtn: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "18px",
    height: "18px",
    borderRadius: "50%",
    background: "rgba(255, 255, 255, 0.12)",
    color: "rgba(255, 255, 255, 0.86)",
    fontSize: "11px",
    fontWeight: 700,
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
    background: "rgba(255, 255, 255, 0.06)",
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
    fontWeight: 700,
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
