import { run } from "uebersicht";

export const command = `
CORES=$(sysctl -n hw.ncpu 2>/dev/null || echo 8)
CPU=$(ps -A -o %cpu= 2>/dev/null | awk -v c="$CORES" '{s+=$1} END {printf "%.0f", s/c}')
GPU=$(ioreg -r -d 1 -w 0 -c "IOAccelerator" 2>/dev/null | tr ',' '\n' | grep '"Device Utilization %"' | head -n1 | awk -F= '{print $2}')
TOTAL_MEM=$(sysctl -n hw.memsize 2>/dev/null)
MEM_INFO=$(vm_stat 2>/dev/null | awk -v total="$TOTAL_MEM" '/page size of/{ps=$8} /Pages active/{gsub(/\./,"",$3);a=$3} /Pages wired down/{gsub(/\./,"",$4);w=$4} /Pages occupied by compressor/{gsub(/\./,"",$5);c=$5} END{used=(a+w+c)*ps/1073741824; tot=total/1073741824; pct=(tot>0)?(used/tot*100):0; printf "%.1f|%.0f|%.0f", used, tot, pct}')
SWAP=$(sysctl -n vm.swapusage 2>/dev/null | awk '{for(i=1;i<=NF;i++) if($i=="used") print $(i+2)}')
DISK_INFO=$(df -H / 2>/dev/null | awk 'NR==2 {gsub(/%/,"",$5); printf "%s|%s|%s", $3, $2, $5}')
BATT=$(pmset -g batt 2>/dev/null | grep -Eo '[0-9]+%' | head -n1 | tr -d '%')
CHRG=$(pmset -g batt 2>/dev/null | grep -q 'AC Power' && echo 1 || echo 0)
CYCLES=$(ioreg -r -c AppleSmartBattery 2>/dev/null | awk '/"CycleCount" =/{print $3; exit}')
UP=$(uptime 2>/dev/null | sed -E 's/.*up ([^,]+).*/\\1/' | xargs)
echo "CPU=$CPU"
echo "GPU=$GPU"
echo "MEM=$MEM_INFO"
echo "SWAP=$SWAP"
echo "DISK=$DISK_INFO"
echo "BATT=$BATT"
echo "CHRG=$CHRG"
echo "CYCLES=$CYCLES"
echo "UP=$UP"
ps -Arco pcpu=,comm= -r 2>/dev/null | head -n 3 | while read -r pct name; do
  echo "TOP=$pct|$name"
done
`;

export const refreshFrequency = 5000;

export const className = `
  top: 232px;
  right: 24px;
  width: 218px;
  font-family: "SF Mono", "JetBrains Mono", Menlo, Monaco, "Courier New", monospace;
  color: #c9d1d9;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

function asciiBar(pct, len = 18) {
  const clamped = Math.min(100, Math.max(0, Math.round(pct)));
  const filled = Math.round((clamped / 100) * len);
  return {
    on: "|".repeat(filled),
    off: ".".repeat(Math.max(0, len - filled)),
  };
}

function barColor(pct) {
  if (pct >= 80) return "#ff7b72";
  if (pct >= 55) return "#d29922";
  return "#3fb950";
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
    { label: "CPU", val: `${cpu}%`, pct: cpu, color: "#c9d1d9" },
    { label: "GPU", val: `${gpu}%`, pct: gpu, color: "#c9d1d9" },
    {
      label: "RAM",
      val: `${memUsed}/${memTotal}G`,
      pct: memPct,
      color: "#c9d1d9",
    },
    {
      label: "SSD",
      val: `${diskUsed}/${diskTotal}`,
      pct: diskPct,
      color: "#c9d1d9",
    },
  ];

  return (
    <div
      style={styles.terminal}
      title="Open Activity Monitor"
      onClick={() => run('open -a "Activity Monitor"')}
    >
      <div style={styles.scanlines} />

      <div style={styles.titleBar}>
        <div style={styles.dots}>
          <span style={styles.idx}>[05]</span>
          <span style={styles.titleText}>btop</span>
        </div>
        <span
          style={styles.refreshBtn}
          title="Refresh stats"
          onClick={(e) => {
            e.stopPropagation();
            run(
              'touch "$HOME/Library/Application Support/Übersicht/widgets/r770-mac-stats.jsx"'
            );
          }}
        >
          ↻
        </span>
      </div>

      <div style={styles.secTag}>── sys.metrics</div>

      <div style={styles.metrics}>
        {metrics.map((m) => {
          const b = asciiBar(m.pct, 17);
          return (
            <div key={m.label} style={styles.metricRow}>
              <div style={styles.labelLine}>
                <span style={styles.label}>{m.label}</span>
                <span style={styles.val}>{m.val}</span>
              </div>
              <div style={styles.asciiLine}>
                <span style={styles.bracket}>[</span>
                <span style={{ color: m.color }}>{b.on}</span>
                <span style={styles.barOff}>{b.off}</span>
                <span style={styles.bracket}>]</span>
              </div>
            </div>
          );
        })}
      </div>

      {tops.length > 0 && (
        <div style={styles.section}>
          <div style={styles.secTag}>── top.proc</div>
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
          <span style={styles.footKey}>SWAP</span>
          <span style={styles.footVal}>{swap}</span>
        </div>
        <div style={styles.footLine}>
          <span style={styles.footKey}>BATT</span>
          <span style={styles.footVal}>
            {charging ? "⚡" : ""}
            {batt}%{cycles ? ` · ${cycles}cy` : ""}
          </span>
        </div>
        <div style={styles.footLine}>
          <span style={styles.footKey}>UP</span>
          <span style={styles.footVal}>{up}</span>
        </div>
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
    borderRadius: "12px",
    padding: "12px 14px 12px",
    height: "362px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    background:
      "linear-gradient(160deg, rgba(10, 14, 20, 0.78) 0%, rgba(6, 9, 13, 0.84) 100%)",
    backdropFilter: "blur(20px) saturate(140%)",
    WebkitBackdropFilter: "blur(20px) saturate(140%)",
    border: "1px solid rgba(255, 255, 255, 0.18)",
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
    marginBottom: "8px",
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
  secTag: {
    fontSize: "9.5px",
    fontWeight: 600,
    color: "#6e7681",
    marginBottom: "6px",
  },
  metrics: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },
  metricRow: {
    display: "flex",
    flexDirection: "column",
    gap: "2px",
  },
  labelLine: {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
    fontSize: "10px",
  },
  label: {
    fontWeight: 700,
    color: "#8b949e",
  },
  val: {
    fontWeight: 600,
    color: "#3fb950",
  },
  asciiLine: {
    fontSize: "10.5px",
    lineHeight: 1.1,
    letterSpacing: "0.4px",
    whiteSpace: "nowrap",
  },
  bracket: {
    color: "#6e7681",
  },
  barOff: {
    color: "rgba(255, 255, 255, 0.16)",
  },
  section: {
    marginTop: "10px",
    paddingTop: "8px",
    borderTop: "1px solid rgba(255, 255, 255, 0.08)",
  },
  topList: {
    display: "flex",
    flexDirection: "column",
    gap: "3px",
  },
  topRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    fontSize: "10px",
    gap: "6px",
  },
  topName: {
    color: "#c9d1d9",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  topPct: {
    color: "#3fb950",
    fontWeight: 600,
    flexShrink: 0,
  },
  footer: {
    marginTop: "10px",
    paddingTop: "8px",
    borderTop: "1px solid rgba(255, 255, 255, 0.08)",
    display: "flex",
    flexDirection: "column",
    gap: "3px",
  },
  footLine: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    fontSize: "9.5px",
  },
  footKey: {
    color: "#6e7681",
    fontWeight: 600,
  },
  footVal: {
    color: "#c9d1d9",
    fontWeight: 600,
  },
  error: {
    marginTop: "4px",
    fontSize: "9px",
    color: "#ff7b72",
  },
};
