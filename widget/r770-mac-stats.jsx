import { run } from "uebersicht";

export const command = `
CPU=$(ps -A -o %cpu= 2>/dev/null | awk '{s+=$1} END {printf "%.0f", s/8}')
GPU=$(ioreg -r -d 1 -w 0 -c "IOAccelerator" 2>/dev/null | tr ',' '\n' | grep '"Device Utilization %"' | head -n1 | awk -F= '{print $2}')
TOTAL_MEM=$(sysctl -n hw.memsize 2>/dev/null)
MEM_INFO=$(vm_stat 2>/dev/null | awk -v total="$TOTAL_MEM" '/page size of/{ps=$8} /Pages active/{gsub(/\./,"",$3);a=$3} /Pages wired down/{gsub(/\./,"",$4);w=$4} /Pages occupied by compressor/{gsub(/\./,"",$5);c=$5} END{used=(a+w+c)*ps/1073741824; tot=total/1073741824; pct=(tot>0)?(used/tot*100):0; printf "%.1f|%.0f|%.0f", used, tot, pct}')
SWAP=$(sysctl -n vm.swapusage 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i=="used") print $(i+2)}')
DISK_INFO=$(df -H / 2>/dev/null | awk 'NR==2 {gsub(/%/,"",$5); printf "%s|%s|%s", $3, $2, $5}')
BATT=$(pmset -g batt 2>/dev/null | grep -Eo '[0-9]+%' | head -n1 | tr -d '%')
CHRG=$(pmset -g batt 2>/dev/null | grep -q 'AC Power' && echo 1 || echo 0)
CYCLES=$(ioreg -r -c AppleSmartBattery 2>/dev/null | awk '/"CycleCount" =/{print $3; exit}')
UP=$(uptime 2>/dev/null | sed -E 's/.*up ([^,]+).*/\\1/' | xargs)
CHIP=$(sysctl -n machdep.cpu.brand_string 2>/dev/null)
echo "CPU=$CPU"
echo "GPU=$GPU"
echo "MEM=$MEM_INFO"
echo "SWAP=$SWAP"
echo "DISK=$DISK_INFO"
echo "BATT=$BATT"
echo "CHRG=$CHRG"
echo "CYCLES=$CYCLES"
echo "UP=$UP"
echo "CHIP=$CHIP"
ps -Arco pcpu=,comm= -r 2>/dev/null | head -n 3 | while read -r pct name; do
  echo "TOP=$pct|$name"
done
`;

export const refreshFrequency = 300000;

export const className = `
  top: 232px;
  right: 24px;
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
  const tops = [];

  (output || "").split("\n").forEach((line) => {
    const eq = line.indexOf("=");
    if (eq < 0) return;
    const k = line.slice(0, eq);
    const v = line.slice(eq + 1).trim();
    if (k === "CPU") cpu = Math.round(Number(v) || 0);
    else if (k === "GPU") gpu = Math.round(Number(v) || 0);
    else if (k === "MEM") {
      const p = v.split("|");
      memUsed = p[0] || "0.0";
      memTotal = p[1] || "0";
      memPct = Number(p[2]) || 0;
    } else if (k === "SWAP" && v) swap = v;
    else if (k === "DISK") {
      const p = v.split("|");
      diskUsed = p[0] || "0";
      diskTotal = p[1] || "0";
      diskPct = Number(p[2]) || 0;
    } else if (k === "BATT") batt = v;
    else if (k === "CHRG") charging = v === "1";
    else if (k === "CYCLES") cycles = v;
    else if (k === "UP") up = v;
    else if (k === "CHIP" && v) chip = v.replace("Apple ", "");
    else if (k === "TOP" && v) {
      const bar = v.indexOf("|");
      if (bar >= 0) {
        const pct = Math.round(Number(v.slice(0, bar)) || 0);
        const rawName = v.slice(bar + 1).trim();
        const shortName = rawName.split("/").pop() || rawName;
        tops.push({ name: shortName, pct });
      }
    }
  });

  const metrics = [
    { label: "CPU", val: `${cpu}%`, pct: cpu },
    { label: "GPU", val: `${gpu}%`, pct: gpu },
    {
      label: "RAM",
      val: `${memUsed}/${memTotal}G`,
      pct: memPct,
    },
    {
      label: "SSD",
      val: `${diskUsed}/${diskTotal}`,
      pct: diskPct,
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
        <span style={styles.title}>Macintosh</span>
        <span
          style={styles.refreshBtn}
          title="Refresh stats"
          onClick={(e) => {
            e.stopPropagation();
            run('touch "$HOME/Library/Application Support/Übersicht/widgets/r770-mac-stats.jsx"');
          }}
        >
          ↻
        </span>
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
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {tops.length > 0 && (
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
      )}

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
    background: "rgba(255, 255, 255, 0.68)",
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
