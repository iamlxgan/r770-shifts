import { run } from "uebersicht";

export const command = `
TS=$(date "+%H:%M:%S")
echo "===HIST==="
tail -n 10 "$HOME/.zsh_history" 2>/dev/null | sed -E 's/^: [0-9]+:[0-9]+;//' | tail -n 8
echo "===PROC==="
ps -Arco pid=,pcpu=,pmem=,comm= -r 2>/dev/null | head -n 9
echo "===NET==="
lsof -iTCP -sTCP:ESTABLISHED -n -P 2>/dev/null | awk 'NR>1 {print $1, $9}' | head -n 8
echo "===SYS==="
LOAD=$(sysctl -n vm.loadavg 2>/dev/null | awk '{print $2, $3, $4}')
MEM_FREE=$(vm_stat 2>/dev/null | awk '/Pages free/{gsub(/\\./,"",$3); print $3}')
echo "$TS|$LOAD|$MEM_FREE"
`;

export const refreshFrequency = 5000;

export const className = `
  top: 24px;
  left: 786px;
  right: 256px;
  font-family: "SF Mono", "JetBrains Mono", Menlo, Monaco, "Courier New", monospace;
  color: #c9d1d9;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

export const render = ({ output, error }) => {
  const text = output || "";
  const hist = [];
  const procs = [];
  const nets = [];
  let sysLine = "";
  let mode = "";

  text.split("\n").forEach((line) => {
    const t = line.trim();
    if (t === "===HIST===") { mode = "hist"; return; }
    if (t === "===PROC===") { mode = "proc"; return; }
    if (t === "===NET===") { mode = "net"; return; }
    if (t === "===SYS===") { mode = "sys"; return; }
    if (!t) return;
    if (mode === "hist") hist.push(t);
    else if (mode === "proc") procs.push(t);
    else if (mode === "net") nets.push(t);
    else if (mode === "sys") sysLine = t;
  });

  const sysParts = sysLine.split("|");
  const ts = sysParts[0] || "--:--:--";
  const load = sysParts[1] || "0.00 0.00 0.00";

  return (
    <div
      style={styles.terminal}
      title="Open Terminal"
      onClick={() => run('open -a "Terminal"')}
    >
      <div style={styles.scanlines} />

      <div style={styles.titleBar}>
        <div style={styles.dots}>
          <span style={styles.idx}>[07]</span>
          <span style={styles.titleText}>
            tty0 <span style={styles.titleSub}>— live.stream</span>
          </span>
        </div>
        <span style={styles.liveBadge}>● LIVE</span>
      </div>

      <div style={styles.body}>
        <div style={styles.secTag}>── ~/.zsh_history (tail -n 8)</div>
        <div style={styles.block}>
          {hist.length === 0 ? (
            <div style={styles.rowMuted}>$ echo "waiting for shell commands..."</div>
          ) : (
            hist.map((cmd, i) => (
              <div key={i} style={styles.row}>
                <span style={styles.prompt}>$</span>
                <span style={styles.cmdTxt}>{cmd}</span>
              </div>
            ))
          )}
        </div>

        <div style={styles.secTag}>── ps -Arco pid,cpu,mem,comm</div>
        <div style={styles.block}>
          {procs.map((p, i) => (
            <div key={i} style={styles.row}>
              <span style={styles.ts}>[{ts}]</span>
              <span style={styles.procTxt}>{p}</span>
            </div>
          ))}
        </div>

        <div style={styles.secTag}>── lsof -iTCP ESTABLISHED</div>
        <div style={styles.block}>
          {nets.length === 0 ? (
            <div style={styles.rowMuted}>[{ts}] no active sockets</div>
          ) : (
            nets.map((n, i) => (
              <div key={i} style={styles.row}>
                <span style={styles.netTag}>[TCP]</span>
                <span style={styles.netTxt}>{n}</span>
              </div>
            ))
          )}
        </div>
      </div>

      <div style={styles.footer}>
        <span style={styles.footKey}>LOAD AVG {load}</span>
        <span style={styles.footVal}>SYNC {ts}</span>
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
    height: "762px",
    borderRadius: "12px",
    padding: "11px 16px 12px",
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
    borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
  },
  dots: {
    display: "flex",
    alignItems: "center",
    gap: "5px",
  },
  idx: {
    fontSize: "10.5px",
    fontWeight: 700,
    color: "#3fb950",
  },
  titleText: {
    fontSize: "10.5px",
    fontWeight: 600,
    color: "#e6edf3",
  },
  titleSub: {
    fontWeight: 400,
    color: "#6e7681",
  },
  liveBadge: {
    fontSize: "9.5px",
    fontWeight: 700,
    color: "#3fb950",
    background: "rgba(63, 185, 80, 0.12)",
    border: "1px solid rgba(63, 185, 80, 0.32)",
    padding: "1px 6px",
    borderRadius: "4px",
  },
  body: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    padding: "8px 0",
    overflow: "hidden",
  },
  secTag: {
    fontSize: "9.5px",
    color: "#3fb950",
    fontWeight: 700,
    marginBottom: "3px",
  },
  block: {
    display: "flex",
    flexDirection: "column",
    gap: "3px",
    marginBottom: "6px",
  },
  row: {
    display: "flex",
    alignItems: "baseline",
    gap: "6px",
    fontSize: "10px",
    lineHeight: 1.3,
    whiteSpace: "nowrap",
    overflow: "hidden",
  },
  rowMuted: {
    fontSize: "10px",
    color: "#6e7681",
  },
  prompt: {
    color: "#3fb950",
    fontWeight: 700,
    flexShrink: 0,
  },
  cmdTxt: {
    color: "#e6edf3",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  ts: {
    color: "#6e7681",
    flexShrink: 0,
  },
  procTxt: {
    color: "#8b949e",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  netTag: {
    color: "#58a6ff",
    fontWeight: 700,
    flexShrink: 0,
  },
  netTxt: {
    color: "#8b949e",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  footer: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: "6px",
    borderTop: "1px solid rgba(255, 255, 255, 0.08)",
    fontSize: "9.5px",
  },
  footKey: {
    color: "#6e7681",
  },
  footVal: {
    color: "#3fb950",
    fontWeight: 700,
  },
  error: {
    fontSize: "9px",
    color: "#ff7b72",
  },
};
