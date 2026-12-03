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
SWAP=$(sysctl -n vm.swapusage 2>/dev/null | awk "{for(i=1;i<=NF;i++) if(\\$i==\\"used\\") print \\$(i+2)}")
DISK_INFO=$(df -H / 2>/dev/null | awk "NR==2 {gsub(/%/,\\"\\",\\$5); printf \\"%s|%s|%s\\", \\$3, \\$2, \\$5}")
BATT=$(pmset -g batt 2>/dev/null | grep -Eo "[0-9]+%" | head -n1 | tr -d "%")
CHRG=$(pmset -g batt 2>/dev/null | grep -q "AC Power" && echo "1" || echo "0")
CYCLES=$(ioreg -r -c AppleSmartBattery 2>/dev/null | awk "/\\"CycleCount\\" =/ {print \\$3; exit}")
UP=$(uptime 2>/dev/null | sed -E "s/.*up ([^,]+).*/\\1/" | xargs)
CHIP=$(sysctl -n machdep.cpu.brand_string 2>/dev/null)
TOPS=$(ps -Arco pcpu=,comm= -r 2>/dev/null | head -n 3 | awk "{c=\\$1; \\$1=\\"\\"; sub(/^ /,\\"...\\",\\$0); name=\\$0; sub(/^\\.\\.\\./,\\"\\",name); printf \\"%s:%.0f|\\", name, c}")
printf "{\\"cpu\\":\\"%s\\",\\"gpu\\":\\"%s\\",\\"mem\\":\\"%s\\",\\"swap\\":\\"%s\\",\\"disk\\":\\"%s\\",\\"batt\\":\\"%s\\",\\"charging\\":\\"%s\\",\\"cycles\\":\\"%s\\",\\"up\\":\\"%s\\",\\"chip\\":\\"%s\\",\\"tops\\":\\"%s\\"}" "$CPU" "$GPU" "$MEM_INFO" "$SWAP" "$DISK_INFO" "$BATT" "$CHRG" "$CYCLES" "$UP" "$CHIP" "$TOPS"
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
  let swap = "0M";
  let diskUsed = "0";
  let diskTotal = "0";
  let diskPct = 0;
  let batt = "";
  let charging = false;
  let cycles = "";
  let up = "";
  let chip = "Mac";
  let tops = [];

  try {
    const d = JSON.parse(output || "{}");
    cpu = Number(d.cpu) || 0;
    gpu = Number(d.gpu) || 0;
    const mParts = (d.mem || "").split("|");
    memUsed = mParts[0] || "0.0";
    memTotal = mParts[1] || "0";
    memPct = Number(mParts[2]) || 0;
    swap = d.swap || "0.00M";
    const dkParts = (d.disk || "").split("|");
    diskUsed = dkParts[0] || "0";
    diskTotal = dkParts[1] || "0";
    diskPct = Number(dkParts[2]) || 0;
    batt = d.batt || "";
    charging = d.charging === "1";
    cycles = d.cycles || "";
    up = d.up || "";
    if (d.chip) chip = d.chip.replace("Apple ", "");
    if (d.tops) {
      tops = d.tops
        .split("|")
        .filter(Boolean)
        .map((row) => {
          const idx = row.lastIndexOf(":");
          return {
            name: row.slice(0, idx),
            pct: row.slice(idx + 1),
          };
        });
    }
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
    {
      label: "SSD",
      val: `${diskUsed}/${diskTotal}`,
      pct: diskPct,
      color: "#C98BFF",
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

      <div style={styles.section}>
        <div style={styles.subTitle}>Top Apps</div>
        <div style={styles.topList}>
          {tops.map((t, i) => (
            <div key={i} style={styles.topRow}>
              <span style={styles.topName}>{t.name}</span>
              <span style={styles.topPct}>{t.pct}%</span>
            </div>
          ))}
        </div>
      </div>

      <div style={styles.footer}>
        <div style={styles.footLine}>
          <span style={styles.footKey}>Swap</span>
          <span style={styles.footVal}>{swap}</span>
        </div>
        <div style={styles.footLine}>
          <span style={styles.footKey}>Battery</span>
          <span style={styles.footVal}>
            {charging ? "⚡ " : ""}
            {batt}%{cycles ? ` · ${cycles}cy` : ""}
          </span>
        </div>
        <div style={styles.footLine}>
          <span style={styles.footKey}>Uptime</span>
          <span style={styles.footVal}>{up}</span>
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
    borderRadius: "24px",
    padding: "16px 16px 14px",
    minHeight: "328px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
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
    marginBottom: "10px",
  },
  title: {
    fontSize: "13.5px",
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
    fontSize: "10.5px",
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
  section: {
    marginTop: "12px",
    paddingTop: "10px",
    borderTop: "1px solid rgba(255, 255, 255, 0.12)",
  },
  subTitle: {
    fontSize: "9.5px",
    fontWeight: 600,
    color: "rgba(255, 255, 255, 0.55)",
    marginBottom: "6px",
    letterSpacing: "0.2px",
  },
  topList: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },
  topRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    fontSize: "10.5px",
    gap: "6px",
  },
  topName: {
    color: "rgba(255, 255, 255, 0.90)",
    fontWeight: 500,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  topPct: {
    color: "rgba(255, 255, 255, 0.72)",
    fontWeight: 600,
    flexShrink: 0,
  },
  footer: {
    marginTop: "10px",
    paddingTop: "9px",
    borderTop: "1px solid rgba(255, 255, 255, 0.12)",
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },
  footLine: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    fontSize: "10px",
  },
  footKey: {
    color: "rgba(255, 255, 255, 0.58)",
    fontWeight: 500,
  },
  footVal: {
    color: "rgba(255, 255, 255, 0.90)",
    fontWeight: 600,
  },
  error: {
    marginTop: "6px",
    fontSize: "9px",
    color: "#ff8a80",
  },
};
