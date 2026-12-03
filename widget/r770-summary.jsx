import { run } from "uebersicht";

export const command = 'date "+%H:%M"';
export const refreshFrequency = 10000;

export const className = `
  top: 24px;
  right: 24px;
  width: 218px;
  font-family: "SF Mono", "JetBrains Mono", Menlo, Monaco, "Courier New", monospace;
  color: #c9d1d9;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

function pad(n) {
  return String(n).padStart(2, "0");
}

const WEEKDAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

export const render = () => {
  const now = new Date();
  const hh = pad(now.getHours());
  const mm = pad(now.getMinutes());
  const dateLine = `${WEEKDAYS[now.getDay()]} · ${MONTHS[now.getMonth()]} ${pad(now.getDate())}`;

  let cupTime = "--:--";
  try {
    cupTime = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Los_Angeles",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(now);
  } catch (e) {}

  return (
    <div
      style={styles.terminal}
      title="Open Clock"
      onClick={() => run('open -a "Clock"')}
    >
      <div style={styles.scanlines} />

      <div style={styles.titleBar}>
        <div style={styles.dots}>
          <span style={{ ...styles.dot, background: "#FF5F56" }} />
          <span style={{ ...styles.dot, background: "#FFBD2E" }} />
          <span style={{ ...styles.dot, background: "#27C93F" }} />
          <span style={styles.titleText}>clock — zsh</span>
        </div>
        <span style={styles.tzBadge}>KST</span>
      </div>

      <div style={styles.dateRow}>{dateLine}</div>

      <div style={styles.clockWrap}>
        <span style={styles.clock}>{hh}:{mm}</span>
      </div>

      <div style={styles.footer}>
        <span style={styles.footKey}>CUPERTINO</span>
        <span style={styles.footVal}>{cupTime}</span>
      </div>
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
    padding: "12px 14px 12px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    background:
      "linear-gradient(160deg, rgba(10, 14, 20, 0.78) 0%, rgba(6, 9, 13, 0.84) 100%)",
    backdropFilter: "blur(20px) saturate(140%)",
    WebkitBackdropFilter: "blur(20px) saturate(140%)",
    border: "1.5px solid rgba(63, 185, 80, 0.45)",
    boxShadow:
      "0 20px 50px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.16)",
    cursor: "pointer",
  },
  scanlines: {
    position: "absolute",
    inset: 0,
    background:
      "repeating-linear-gradient(0deg, rgba(255,255,255,0.015) 0px, rgba(255,255,255,0.015) 1px, transparent 1px, transparent 3px)",
    pointerEvents: "none",
  },
  titleBar: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: "8px",
    borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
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
  titleText: {
    marginLeft: "4px",
    fontSize: "10px",
    color: "#8b949e",
  },
  tzBadge: {
    fontSize: "9px",
    fontWeight: 700,
    color: "#3fb950",
    background: "rgba(63, 185, 80, 0.12)",
    border: "1px solid rgba(63, 185, 80, 0.3)",
    padding: "1px 5px",
    borderRadius: "4px",
  },
  dateRow: {
    fontSize: "10.5px",
    fontWeight: 600,
    color: "#8b949e",
    letterSpacing: "0.4px",
  },
  clockWrap: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  clock: {
    fontSize: "44px",
    fontWeight: 700,
    lineHeight: 1,
    letterSpacing: "-1.5px",
    fontVariantNumeric: "tabular-nums",
    color: "#e6edf3",
  },
  footer: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: "8px",
    borderTop: "1px solid rgba(255, 255, 255, 0.08)",
    fontSize: "10px",
  },
  footKey: {
    color: "#6e7681",
    fontWeight: 600,
  },
  footVal: {
    color: "#3fb950",
    fontWeight: 700,
    fontVariantNumeric: "tabular-nums",
  },
};
