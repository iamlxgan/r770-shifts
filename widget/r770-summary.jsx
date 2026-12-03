import { run } from "uebersicht";

export const command = 'date "+%H:%M"';
export const refreshFrequency = 10000;

export const className = `
  top: 24px;
  right: 24px;
  width: 218px;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Apple SD Gothic Neo", sans-serif;
  color: #ffffff;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

function pad(n) {
  return String(n).padStart(2, "0");
}

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export const render = () => {
  const now = new Date();
  const hh = pad(now.getHours());
  const mm = pad(now.getMinutes());
  const dateLine = `${WEEKDAYS[now.getDay()]}, ${MONTHS[now.getMonth()]} ${now.getDate()}`;

  // Cupertino (America/Los_Angeles)
  let cupTime = "";
  try {
    cupTime = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Los_Angeles",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(now);
  } catch (e) {
    cupTime = "";
  }

  return (
    <div
      style={styles.glass}
      title="Open Clock"
      onClick={() => run('open -a "Clock"')}
    >
      <div style={styles.specular} />

      <div style={styles.topLine}>{dateLine}</div>

      <div style={styles.clockWrap}>
        <span style={styles.clock}>{hh}:{mm}</span>
      </div>

      <div style={styles.footer}>
        <span style={styles.footKey}>Cupertino</span>
        <span style={styles.footVal}>{cupTime || "--:--"}</span>
      </div>
    </div>
  );
};

const styles = {
  glass: {
    position: "relative",
    overflow: "hidden",
    boxSizing: "border-box",
    height: "194px",
    borderRadius: "24px",
    padding: "14px 16px 14px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    background:
      "linear-gradient(155deg, rgba(28, 34, 46, 0.46) 0%, rgba(20, 24, 34, 0.40) 100%)",
    backdropFilter: "blur(20px) saturate(160%)",
    WebkitBackdropFilter: "blur(20px) saturate(160%)",
    border: "1px solid rgba(255, 255, 255, 0.34)",
    boxShadow:
      "0 20px 50px rgba(0, 0, 0, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.46)",
    textShadow: "0 1px 3px rgba(0, 0, 0, 0.45)",
    cursor: "pointer",
  },
  specular: {
    position: "absolute",
    top: 0,
    left: "18px",
    right: "55%",
    height: "1.5px",
    background:
      "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.72) 50%, rgba(255,255,255,0) 100%)",
    pointerEvents: "none",
  },
  topLine: {
    fontSize: "11px",
    fontWeight: 600,
    color: "rgba(255, 255, 255, 0.68)",
    letterSpacing: "-0.1px",
  },
  clockWrap: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "4px 0",
  },
  clock: {
    fontSize: "50px",
    fontWeight: 700,
    lineHeight: 1,
    letterSpacing: "-2px",
    fontVariantNumeric: "tabular-nums",
    color: "#ffffff",
  },
  footer: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: "8px",
    borderTop: "1px solid rgba(255, 255, 255, 0.12)",
    fontSize: "10.5px",
  },
  footKey: {
    color: "rgba(255, 255, 255, 0.58)",
    fontWeight: 500,
  },
  footVal: {
    color: "rgba(255, 255, 255, 0.88)",
    fontWeight: 600,
    fontVariantNumeric: "tabular-nums",
  },
};
