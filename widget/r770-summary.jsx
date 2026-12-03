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

// 5x7 dot-matrix font for 0-9
const DIGITS = {
  "0": [
    "01110",
    "10001",
    "10011",
    "10101",
    "11001",
    "10001",
    "01110",
  ],
  "1": [
    "00100",
    "01100",
    "00100",
    "00100",
    "00100",
    "00100",
    "01110",
  ],
  "2": [
    "01110",
    "10001",
    "00001",
    "00110",
    "01000",
    "10000",
    "11111",
  ],
  "3": [
    "01110",
    "10001",
    "00001",
    "00110",
    "00001",
    "10001",
    "01110",
  ],
  "4": [
    "00010",
    "00110",
    "01010",
    "10010",
    "11111",
    "00010",
    "00010",
  ],
  "5": [
    "11111",
    "10000",
    "11110",
    "00001",
    "00001",
    "10001",
    "01110",
  ],
  "6": [
    "00110",
    "01000",
    "10000",
    "11110",
    "10001",
    "10001",
    "01110",
  ],
  "7": [
    "11111",
    "00001",
    "00010",
    "00100",
    "01000",
    "01000",
    "01000",
  ],
  "8": [
    "01110",
    "10001",
    "10001",
    "01110",
    "10001",
    "10001",
    "01110",
  ],
  "9": [
    "01110",
    "10001",
    "10001",
    "01111",
    "00001",
    "00010",
    "01100",
  ],
};

function DotDigit({ ch }) {
  const mat = DIGITS[ch] || DIGITS["0"];
  return (
    <div style={styles.digitGrid}>
      {mat.map((row, r) => (
        <div key={r} style={styles.digitRow}>
          {row.split("").map((bit, c) => (
            <span
              key={c}
              style={{
                ...styles.led,
                background: bit === "1" ? "#e6edf3" : "rgba(255, 255, 255, 0.08)",
                boxShadow:
                  bit === "1" ? "0 0 4px rgba(255, 255, 255, 0.35)" : "none",
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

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
          <span style={styles.idx}>[03]</span>
          <span style={styles.titleText}>clock</span>
        </div>
        <span style={styles.tzBadge}>KST</span>
      </div>

      <div style={styles.dateRow}>{dateLine}</div>

      <div style={styles.matrixWrap}>
        <DotDigit ch={hh[0]} />
        <DotDigit ch={hh[1]} />
        <div style={styles.colonCol}>
          <span style={styles.colonLed} />
          <span style={styles.colonLed} />
        </div>
        <DotDigit ch={mm[0]} />
        <DotDigit ch={mm[1]} />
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
    border: "1px solid rgba(255, 255, 255, 0.14)",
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
  idx: {
    fontSize: "10px",
    fontWeight: 700,
    color: "#3fb950",
  },
  titleText: {
    marginLeft: "2px",
    fontSize: "10px",
    fontWeight: 600,
    color: "#e6edf3",
  },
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
    fontSize: "10px",
    fontWeight: 600,
    color: "#8b949e",
    letterSpacing: "0.4px",
  },
  matrixWrap: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "7px",
    padding: "4px 0",
  },
  digitGrid: {
    display: "flex",
    flexDirection: "column",
    gap: "2px",
  },
  digitRow: {
    display: "flex",
    gap: "2px",
  },
  led: {
    width: "4.8px",
    height: "4.8px",
    borderRadius: "50%",
  },
  colonCol: {
    display: "flex",
    flexDirection: "column",
    gap: "9px",
    padding: "0 1px",
  },
  colonLed: {
    width: "4.8px",
    height: "4.8px",
    borderRadius: "50%",
    background: "#3fb950",
    boxShadow: "0 0 5px rgba(63, 185, 80, 0.55)",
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
    color: "#e6edf3",
    fontWeight: 700,
    fontVariantNumeric: "tabular-nums",
  },
};
