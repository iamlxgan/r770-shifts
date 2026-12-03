import { run } from "uebersicht";

export const command = `sh -c '
CPU=$(top -l 1 -n 0 2>/dev/null | awk "/CPU usage/ {gsub(/%/, \\"\\"); printf \\"%.0f\\", \\$3 + \\$5}")
GPU=$(ioreg -r -d 1 -w 0 -c "IOAccelerator" 2>/dev/null | grep -o "\\"Device Utilization %\\"=[0-9]*" | head -n1 | cut -d= -f2)
TOTAL_MEM=$(sysctl -n hw.memsize 2>/dev/null)
MEM_INFO=$(vm_stat 2>/dev/null | awk -v total="$TOTAL_MEM" "
  /page size of/ {ps=\\$8}
  /Pages active/ {gsub(/\\./,\\"\\",\\$3); a=\\$3}
  /Pages wired down/ {gsub(/\\./,\\"\\",\\$4); w=\\$4}
  /Pages occupied by compressor/ {gsub(/\\./,\\"\\",\\$5); c=\\$5}
  END {
    used=(a+w+c)*ps/1073741824;
    tot=total/1073741824;
    pct=(tot>0)?(used/tot*100):0;
    printf \\"%.1f|%.0f|%.0f\\", used, tot, pct
  }")
BATT=$(pmset -g batt 2>/dev/null | grep -Eo "[0-9]+%" | head -n1 | tr -d "%")
CHRG=$(pmset -g batt 2>/dev/null | grep -q "AC Power" && echo "1" || echo "0")
DISK=$(df -H / 2>/dev/null | awk "NR==2 {print \\$4}")
CHIP=$(sysctl -n machdep.cpu.brand_string 2>/dev/null)
printf "{\\"cpu\\":\\"%s\\",\\"gpu\\":\\"%s\\",\\"mem\\":\\"%s\\",\\"batt\\":\\"%s\\",\\"charging\\":\\"%s\\",\\"disk\\":\\"%s\\",\\"chip\\":\\"%s\\"}" "$CPU" "$GPU" "$MEM_INFO" "$BATT" "$CHRG" "$DISK" "$CHIP"
'`;

export const refreshFrequency = 5000;

export const className = `
  top: 24px;
  left: 786px;
  width: 218px;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Apple SD Gothic Neo", sans-serif;
  color: #ffffff;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

function barColor(pct) {
  if (pct >= 80) return "#FF5E6C";
  if (pct >= 55) return "#FFD280";
  return "#60B5FF";
}

export const render = ({ output, error }) => {
  let cpu = 0;
  let gpu = 0;
  let memUsed = "0.0";
  let memTotal = "0";
  let memPct = 0;
  let batt = "";
  let charging = false;
  let disk = "";
  let chip = "Mac";

  try {
    const d = JSON.parse(output || "{}");
    cpu = Number(d.cpu) || 0;
    gpu = Number(d.gpu) || 0;
    const mParts = (d.mem || "").split("|");
    memUsed = mParts[0] || "0.0";
    memTotal = mParts[1] || "0";
    memPct = Number(mParts[2]) || 0;
    batt = d.batt || "";
    charging = d.charging === "1";
    disk = d.disk || "";
    if (d.chip) chip = d.chip.replace("Apple ", "");
  } catch (e) {}

  const metrics = [
    { label: "CPU", val: `${cpu}%`, pct: cpu, color: barColor(cpu) },
    { label: "GPU", val: `${gpu}%`, pct: gpu, color: "#65D882" },
    {
      label: "RAM",
      val: `${memUsed}/${memTotal}G`,
      pct: memPct,
      color: barColor(memPct),
    },
  ];

  return (
    <div
      style={styles.glass}
      title="Open Activity Monitor"
      onClick={() => run('open -a "Activity Monitor"')}
    >
      <div style={styles.specular} />

      <div style={styles.header}>
        <span style={styles.title}>{chip}</span>
        <span style={styles.liveDot} />
      </div>

      <div style={styles.metrics}>
        {metrics.map((m) => (
          <div key={m.label} style={styles.metricRow}>
            <div style={styles.labelLine}>
              <span style={styles.label}>{m.label}</span>
              <span style={styles.val}>{m.val}</span>
            </div>
            <div style={styles.track}>
              <div
                style={{
                  ...styles.fill,
                  width: `${Math.min(100, Math.max(2, m.pct))}%`,
                  background: m.color,
                }}
              />
            </div>
          </div>
        ))}
      </div>

      <div style={styles.footer}>
        {batt && (
          <span style={styles.footItem}>
            {charging ? "⚡" : "🔋"} {batt}%
          </span>
        )}
        {disk && <span style={styles.footItem}>SSD {disk} free</span>}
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
    padding: "14px 16px 13px",
    background:
      "linear-gradient(155deg, rgba(28, 34, 46, 0.46) 0%, rgba(20, 24, 34, 0.40) 100%)",
    backdropFilter: "blur(44px) saturate(190%)",
    WebkitBackdropFilter: "blur(44px) saturate(190%)",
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
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "11px",
  },
  title: {
    fontSize: "13px",
    fontWeight: 700,
    letterSpacing: "-0.2px",
    color: "#ffffff",
  },
  liveDot: {
    width: "6px",
    height: "6px",
    borderRadius: "50%",
    background: "#28CD41",
    boxShadow: "0 0 6px rgba(40, 205, 65, 0.7)",
  },
  metrics: {
    display: "flex",
    flexDirection: "column",
    gap: "9px",
  },
  metricRow: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },
  labelLine: {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  label: {
    fontSize: "10.5px",
    fontWeight: 600,
    color: "rgba(255, 255, 255, 0.72)",
  },
  val: {
    fontSize: "11px",
    fontWeight: 700,
    color: "#ffffff",
  },
  track: {
    height: "5px",
    borderRadius: "3px",
    background: "rgba(255, 255, 255, 0.14)",
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    borderRadius: "3px",
    transition: "width 0.35s ease",
  },
  footer: {
    marginTop: "11px",
    paddingTop: "8px",
    borderTop: "1px solid rgba(255, 255, 255, 0.12)",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    fontSize: "10px",
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.72)",
  },
  footItem: {
    whiteSpace: "nowrap",
  },
  error: {
    marginTop: "6px",
    fontSize: "9px",
    color: "#ff8a80",
  },
};
