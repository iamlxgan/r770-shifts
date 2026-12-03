import { run } from "uebersicht";

export const command = `
IFACE=$(route -n get default 2>/dev/null | awk '/interface:/{print $2; exit}')
[ -z "$IFACE" ] && IFACE="en0"
SSID=$(networksetup -getairportnetwork "$IFACE" 2>/dev/null | sed 's/Current Wi-Fi Network: //')
[ -z "$SSID" ] && SSID="Wired / Offline"
LIP=$(ipconfig getifaddr "$IFACE" 2>/dev/null || echo "-")
PIP=$(curl -sf -m 2 https://api.ipify.org 2>/dev/null || echo "-")
PING=$(ping -c 1 -W 1000 8.8.8.8 2>/dev/null | awk -F'time=' '/time=/{print $2}' | awk '{print $1}')
[ -z "$PING" ] && PING="--"
echo "SSID=$SSID"
echo "LIP=$LIP"
echo "PIP=$PIP"
echo "PING=$PING"
echo "IFACE=$IFACE"
`;

export const refreshFrequency = 120000;

export const className = `
  top: 608px;
  right: 24px;
  width: 218px;
  font-family: "SF Mono", "JetBrains Mono", Menlo, Monaco, "Courier New", monospace;
  color: #c9d1d9;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

export const render = ({ output, error }) => {
  let ssid = "-";
  let lip = "-";
  let pip = "-";
  let ping = "--";
  let iface = "en0";

  (output || "").split("\n").forEach((line) => {
    const eq = line.indexOf("=");
    if (eq < 0) return;
    const k = line.slice(0, eq);
    const v = line.slice(eq + 1).trim();
    if (k === "SSID" && v) ssid = v;
    else if (k === "LIP" && v) lip = v;
    else if (k === "PIP" && v) pip = v;
    else if (k === "PING" && v) ping = v;
    else if (k === "IFACE" && v) iface = v;
  });

  const online = ping !== "--";

  return (
    <div
      style={styles.terminal}
      title="Open Network Settings"
      onClick={() =>
        run('open "x-apple.systempreferences:com.apple.Network-Settings.extension"')
      }
    >
      <div style={styles.scanlines} />

      <div style={styles.titleBar}>
        <div style={styles.dots}>
          <span style={styles.idx}>[05]</span>
          <span style={styles.titleText}>netstat</span>
        </div>
        <span
          style={styles.refreshBtn}
          title="Refresh"
          onClick={(e) => {
            e.stopPropagation();
            run(
              'touch "$HOME/Library/Application Support/Übersicht/widgets/r770-netstat.jsx"'
            );
          }}
        >
          ↻
        </span>
      </div>

      <div style={styles.rows}>
        <div style={styles.row}>
          <span style={styles.key}>WIFI</span>
          <span style={styles.val}>{ssid}</span>
        </div>
        <div style={styles.row}>
          <span style={styles.key}>LOCAL</span>
          <span style={styles.val}>{lip}</span>
        </div>
        <div style={styles.row}>
          <span style={styles.key}>PUB</span>
          <span style={styles.val}>{pip}</span>
        </div>
      </div>

      <div style={styles.footer}>
        <span style={styles.footKey}>PING 8.8.8.8 ({iface})</span>
        <span style={{ ...styles.pingVal, color: online ? "#3fb950" : "#ff7b72" }}>
          {online ? `${ping}ms` : "DOWN"}
        </span>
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
    height: "178px",
    borderRadius: "20px",
    padding: "11px 14px 12px",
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
  refreshBtn: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "17px",
    height: "17px",
    borderRadius: "4px",
    background: "rgba(255, 255, 255, 0.08)",
    color: "#8b949e",
    fontSize: "10.5px",
    cursor: "pointer",
  },
  rows: {
    display: "flex",
    flexDirection: "column",
    gap: "5px",
    padding: "6px 0",
  },
  row: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    fontSize: "10px",
    gap: "8px",
  },
  key: {
    color: "#6e7681",
    fontWeight: 600,
    flexShrink: 0,
  },
  val: {
    color: "#e6edf3",
    fontWeight: 500,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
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
  pingVal: {
    fontWeight: 700,
    fontVariantNumeric: "tabular-nums",
  },
  error: {
    marginTop: "4px",
    fontSize: "9px",
    color: "#ff7b72",
  },
};
