import { run } from "uebersicht";

export const command = `
LOAD=$(sysctl -n vm.loadavg 2>/dev/null | awk '{print $2}')
BATT=$(pmset -g batt 2>/dev/null | grep -Eo '[0-9]+%' | head -n1)
CHRG=$(pmset -g batt 2>/dev/null | grep -q 'AC Power' && echo "⚡" || echo "")
NOW=$(date "+%m/%d %a %H:%M KST")
echo "$LOAD|$CHRG$BATT|$NOW"
`;

export const refreshFrequency = 30000;

export const className = `
  bottom: 84px;
  left: 24px;
  right: 24px;
  font-family: "SF Mono", "JetBrains Mono", Menlo, Monaco, "Courier New", monospace;
  color: #8b949e;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

export const render = ({ output }) => {
  const parts = (output || "").trim().split("|");
  const load = parts[0] || "0.00";
  const batt = parts[1] || "--%";
  const nowStr = parts[2] || "";

  const tabs = [
    { id: "0:cal*", active: true, cmd: 'open -a "Calendar"' },
    {
      id: "1:shifts",
      active: false,
      cmd: 'open "https://iamlxgan.github.io/r770-shifts/?my=logan"',
    },
    { id: "2:techlog", active: false, cmd: 'open -a "Terminal"' },
    { id: "3:todo", active: false, cmd: 'open -a "Reminders"' },
    { id: "4:weather", active: false, cmd: 'open "https://weather.naver.com/"' },
    { id: "5:btop", active: false, cmd: 'open -a "Activity Monitor"' },
    {
      id: "6:netstat",
      active: false,
      cmd: 'open "x-apple.systempreferences:com.apple.Network-Settings.extension"',
    },
    { id: "7:tty0", active: false, cmd: 'open -a "Terminal"' },
    { id: "8:finder", active: false, cmd: 'open -a "Finder"' },
    { id: "9:settings", active: false, cmd: 'open -a "System Settings"' },
  ];

  return (
    <div style={styles.bar}>
      <div style={styles.left}>
        <span
          style={styles.session}
          title="Open Terminal"
          onClick={() => run('open -a "Terminal"')}
        >
          [iamlxgan@mac]
        </span>

        <div style={styles.tabs}>
          {tabs.map((t) => (
            <span
              key={t.id}
              style={t.active ? styles.tabActive : styles.tab}
              onClick={() => run(t.cmd)}
            >
              {t.id}
            </span>
          ))}
        </div>
      </div>

      <div style={styles.right}>
        <span style={styles.meta}>LOAD {load}</span>
        <span style={styles.sep}>│</span>
        <span style={styles.meta}>BAT {batt}</span>
        <span style={styles.sep}>│</span>
        <span style={styles.clock}>{nowStr}</span>
      </div>
    </div>
  );
};

const styles = {
  bar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    height: "26px",
    padding: "0 10px 0 0",
    borderRadius: "8px",
    background: "rgba(10, 14, 20, 0.86)",
    backdropFilter: "blur(16px)",
    WebkitBackdropFilter: "blur(16px)",
    border: "1px solid rgba(255, 255, 255, 0.18)",
    boxShadow: "0 8px 24px rgba(0, 0, 0, 0.35)",
    fontSize: "10.5px",
    overflow: "hidden",
  },
  left: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    minWidth: 0,
  },
  session: {
    display: "inline-flex",
    alignItems: "center",
    height: "26px",
    padding: "0 10px",
    background: "#3fb950",
    color: "#0b1116",
    fontWeight: 700,
    letterSpacing: "-0.2px",
    cursor: "pointer",
    flexShrink: 0,
  },
  tabs: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    overflow: "hidden",
  },
  tabActive: {
    color: "#e6edf3",
    fontWeight: 700,
    cursor: "pointer",
  },
  tab: {
    color: "#6e7681",
    fontWeight: 500,
    cursor: "pointer",
  },
  right: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    flexShrink: 0,
  },
  meta: {
    color: "#8b949e",
    fontWeight: 500,
  },
  sep: {
    color: "rgba(255, 255, 255, 0.16)",
  },
  clock: {
    color: "#3fb950",
    fontWeight: 700,
    fontVariantNumeric: "tabular-nums",
  },
};
