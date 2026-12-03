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
  width: 368px;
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

function toMinutes(entry) {
  if (!entry || entry.type !== "work" || !entry.start) return null;
  const parts = entry.start.split(":");
  if (parts.length < 2) return null;
  return Number(parts[0]) * 60 + Number(parts[1]);
}

function workTimeOnly(entry) {
  if (!entry || entry.type !== "work" || !entry.start) return null;
  return entry.start.replace(":", "");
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

  // 종성 님 전용 설정(groups)에 들어 있는 멤버만 순서·색상 유지 (없으면 전체)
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
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const todayKey = fmtKey(today);
  const tomorrowKey = fmtKey(tomorrow);

  function buildDayList(dateKey) {
    const list = [];
    visibleIds.forEach((id) => {
      const m = memberMap[id];
      const entry = shifts[id] && shifts[id][dateKey];
      const time = workTimeOnly(entry);
      const mins = toMinutes(entry);
      if (!time || mins === null) return;
      const color =
        customColors[id] === "none"
          ? "rgba(255,255,255,0.45)"
          : customColors[id] || m.color || "#60B5FF";
      list.push({ id, name: m.name || id, time, mins, color });
    });
    list.sort((a, b) => a.mins - b.mins || a.name.localeCompare(b.name));
    return list;
  }

  const todayList = buildDayList(todayKey);
  const tomorrowList = buildDayList(tomorrowKey);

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

      <div style={styles.cols}>
        {/* Today */}
        <div style={styles.col}>
          <div style={styles.colHead}>
            <span style={styles.colLabel}>Today</span>
            <span style={styles.colDate}>
              {today.getMonth() + 1}/{today.getDate()} {DOW_EN[today.getDay()]}
            </span>
          </div>
          {todayList.length === 0 ? (
            <div style={styles.empty}>No shifts</div>
          ) : (
            <div style={styles.list}>
              {todayList.map((item) => (
                <div key={item.id} style={styles.row}>
                  <span style={{ ...styles.bar, background: item.color }} />
                  <span style={styles.time}>{item.time}</span>
                  <span style={styles.name}>{item.name}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div style={styles.divider} />

        {/* Tomorrow */}
        <div style={styles.col}>
          <div style={styles.colHead}>
            <span style={styles.colLabel}>Tomorrow</span>
            <span style={styles.colDate}>
              {tomorrow.getMonth() + 1}/{tomorrow.getDate()} {DOW_EN[tomorrow.getDay()]}
            </span>
          </div>
          {tomorrowList.length === 0 ? (
            <div style={styles.empty}>No shifts</div>
          ) : (
            <div style={styles.list}>
              {tomorrowList.map((item) => (
                <div key={item.id} style={styles.row}>
                  <span style={{ ...styles.bar, background: item.color }} />
                  <span style={styles.time}>{item.time}</span>
                  <span style={styles.name}>{item.name}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {error && <div style={styles.error}>{String(error)}</div>}
    </div>
  );
};

const styles = {
  glass: {
    position: "relative",
    overflow: "hidden",
    borderRadius: "22px",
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
  },
  titleWrap: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
  },
  title: {
    fontSize: "15px",
    fontWeight: 700,
    letterSpacing: "-0.3px",
    color: "#ffffff",
    cursor: "pointer",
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
  cols: {
    display: "flex",
    alignItems: "stretch",
    gap: "12px",
  },
  col: {
    flex: 1,
    minWidth: 0,
  },
  divider: {
    width: "1px",
    background: "rgba(255, 255, 255, 0.14)",
    flexShrink: 0,
  },
  colHead: {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginBottom: "7px",
  },
  colLabel: {
    fontSize: "10.5px",
    fontWeight: 700,
    color: "#FFD280",
    letterSpacing: "0.2px",
  },
  colDate: {
    fontSize: "10px",
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.58)",
  },
  list: {
    display: "flex",
    flexDirection: "column",
    gap: "5px",
  },
  row: {
    display: "flex",
    alignItems: "center",
    gap: "7px",
    fontSize: "11px",
  },
  bar: {
    width: "3px",
    height: "12px",
    borderRadius: "2px",
    flexShrink: 0,
  },
  time: {
    fontSize: "10.5px",
    fontWeight: 600,
    color: "rgba(255, 255, 255, 0.82)",
    width: "32px",
    flexShrink: 0,
  },
  name: {
    fontSize: "11px",
    fontWeight: 500,
    color: "#ffffff",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  empty: {
    fontSize: "10.5px",
    color: "rgba(255, 255, 255, 0.45)",
  },
  error: {
    marginTop: "6px",
    fontSize: "9px",
    color: "#ff8a80",
  },
};
