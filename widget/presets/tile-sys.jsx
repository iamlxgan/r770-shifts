import { React, run } from "uebersicht";

/* ══════════════════════════════════════════════════════════════════════
   r770 — TILE / sys   460 × 125   (좌상단 24,427 기준 타일 — wx 바로 아래)
   왼쪽 : CPU · RAM · DISK 게이지 바 + 배터리/업타임
   오른쪽 : // top 상위 프로세스 4개
   오른쪽 위 모서리 : ● sync (새로고침)
   톤    : 짙은 불투명 카드 + 전체 모노스페이스 + cal/wx와 세로선 일치
   ══════════════════════════════════════════════════════════════════════ */

export const command = `
CORES=$(sysctl -n hw.ncpu 2>/dev/null || echo 8)
CPU=$(ps -A -o %cpu= 2>/dev/null | awk -v c="$CORES" '{s+=$1} END {v=int(s/c+0.5); if(v>100)v=100; if(v<0)v=0; printf "%d", v}')

MEM_BYTES=$(sysctl -n hw.memsize 2>/dev/null || echo 17179869184)
PGSZ=$(pagesize 2>/dev/null || echo 16384)
RAM_INFO=$(vm_stat 2>/dev/null | awk -v mb="$MEM_BYTES" -v ps="$PGSZ" '
  /Pages active:/ { gsub(/[^0-9]/,"",$NF); a=$NF }
  /Pages wired down:/ { gsub(/[^0-9]/,"",$NF); w=$NF }
  /Pages occupied by compressor:/ { gsub(/[^0-9]/,"",$NF); c=$NF }
  END {
    used=(a+w+c)*ps;
    tot=mb;
    pct=int((used*100)/tot + 0.5);
    if(pct>100)pct=100;
    printf "%d|%.1f|%.0f", pct, used/1073741824, tot/1073741824
  }')

DISK_INFO=$(df -k / 2>/dev/null | awk 'NR==2 {
  pct=$5; gsub(/[^0-9]/,"",pct);
  avail=$4/1048576;
  printf "%d|%.0f", pct, avail
}')

BAT=$(pmset -g batt 2>/dev/null | awk '
  /[0-9]+%/ {
    match($0, /[0-9]+%/);
    p=substr($0, RSTART, RLENGTH-1);
    st=($0 ~ /charging|charged|AC Power/) ? "ac" : "bat";
    printf "%s|%s", p, st;
    exit
  }')
if [ -z "$BAT" ]; then BAT="--|ac"; fi

UP=$(uptime 2>/dev/null | sed -E 's/.*up ([^,]+).*/\\1/' | xargs)
WIFI=$(networksetup -getairportnetwork en0 2>/dev/null | sed -E 's/^Current Wi-Fi Network: //' | grep -v 'You are not associated' || true)

PROCS=$(ps -Arc -o %cpu= -o comm= 2>/dev/null | awk '
  $2 !~ /^(ps|awk|sh|sed|xargs)$/ {
    name=$2;
    sub(/^.*\\//, "", name);
    printf "%s=%.1f\\n", name, $1;
    n++;
    if(n>=4) exit
  }')

printf "CPU=%s\\nRAM=%s\\nDISK=%s\\nBAT=%s\\nUP=%s\\nWIFI=%s\\n---PROCS---\\n%s\\n" "$CPU" "$RAM_INFO" "$DISK_INFO" "$BAT" "$UP" "$WIFI" "$PROCS"
`;

export const refreshFrequency = 5000;

export const className = `
  top: 427px;
  left: 24px;
  width: 460px;
  height: 125px;
  font-family: "Share Tech Mono", "Galmuri11", "Menlo", monospace;
  color: #c9cdd4;
  user-select: none;
  -webkit-font-smoothing: antialiased;
  box-sizing: border-box;
`;

const GREEN = "#4ade80";
const STRONG = "#f3f4f6";
const TITLE = "#d8dee9";
const GRAY = "#8b949e";
const META = "#7d8590";
const DIM = "#6e7681";
const WARN = "#f59e0b";
const CRIT = "#f87171";

function barColor(pct) {
  if (pct >= 85) return CRIT;
  if (pct >= 65) return WARN;
  return GREEN;
}

function parseSys(raw) {
  const res = {
    cpu: 0,
    ramPct: 0,
    ramUsed: "--",
    ramTot: "--",
    diskPct: 0,
    diskAvail: "--",
    batPct: "--",
    batState: "ac",
    up: "",
    wifi: "",
    procs: [],
  };
  const lines = String(raw || "").split(/\r?\n/);
  let inProcs = false;
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i].trim();
    if (!ln) continue;
    if (ln === "---PROCS---") {
      inProcs = true;
      continue;
    }
    if (inProcs) {
      const eq = ln.lastIndexOf("=");
      if (eq > 0) {
        const name = ln.slice(0, eq);
        const val = parseFloat(ln.slice(eq + 1)) || 0;
        res.procs.push({ name, val });
      }
      continue;
    }
    if (ln.indexOf("CPU=") === 0) {
      res.cpu = parseInt(ln.slice(4), 10) || 0;
    } else if (ln.indexOf("RAM=") === 0) {
      const p = ln.slice(4).split("|");
      res.ramPct = parseInt(p[0], 10) || 0;
      res.ramUsed = p[1] || "--";
      res.ramTot = p[2] || "--";
    } else if (ln.indexOf("DISK=") === 0) {
      const p = ln.slice(5).split("|");
      res.diskPct = parseInt(p[0], 10) || 0;
      res.diskAvail = p[1] || "--";
    } else if (ln.indexOf("BAT=") === 0) {
      const p = ln.slice(4).split("|");
      res.batPct = p[0] || "--";
      res.batState = p[1] || "ac";
    } else if (ln.indexOf("UP=") === 0) {
      res.up = ln.slice(3);
    } else if (ln.indexOf("WIFI=") === 0) {
      res.wifi = ln.slice(5);
    }
  }
  return res;
}

const GaugeRow = ({ label, pct, detail }) => {
  const c = barColor(pct);
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 7,
        fontSize: 10,
        lineHeight: "14px",
        fontVariantNumeric: "tabular-nums",
      }}
    >
      <span style={{ flex: "0 0 28px", color: META, fontSize: 9.5 }}>{label}</span>
      <div
        style={{
          flex: 1,
          height: 4,
          borderRadius: 2,
          background: "rgba(255,255,255,0.08)",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${Math.max(2, Math.min(100, pct))}%`,
            height: "100%",
            borderRadius: 2,
            background: c,
            transition: "width 240ms ease",
          }}
        />
      </div>
      <span style={{ flex: "0 0 28px", textAlign: "right", color: STRONG, fontSize: 10 }}>
        {`${pct}%`}
      </span>
      <span style={{ flex: "0 0 54px", textAlign: "right", color: DIM, fontSize: 9 }}>
        {detail}
      </span>
    </div>
  );
};

const TileSys = (props) => {
  const [syncFlash, setSyncFlash] = React.useState(false);

  React.useEffect(() => {
    if (!syncFlash) return;
    const t = setTimeout(() => setSyncFlash(false), 320);
    return () => clearTimeout(t);
  }, [syncFlash]);

  const sys = React.useMemo(() => parseSys(props.output), [props.output]);

  const doSync = () => {
    setSyncFlash(true);
    const cmd =
      'osascript -e \'tell application id "tracesOf.Uebersicht" to refresh\' 2>/dev/null || ' +
      'osascript -e \'tell application "Übersicht" to refresh\' 2>/dev/null';
    try {
      Promise.resolve()
        .then(() => run(cmd))
        .catch(() => {});
    } catch (e) {}
  };

  const openActivityMonitor = () => {
    try {
      Promise.resolve()
        .then(() => run('open -a "Activity Monitor" 2>/dev/null'))
        .catch(() => {});
    } catch (e) {}
  };

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        background: "rgba(20,22,26,0.84)",
        border: "1px solid rgba(255,255,255,0.07)",
        borderRadius: 16,
        boxShadow: "0 12px 32px rgba(0,0,0,0.35)",
        WebkitBackdropFilter: "blur(20px)",
        backdropFilter: "blur(20px)",
        padding: "13px 16px",
        overflow: "hidden",
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap');
        @import url('https://cdn.jsdelivr.net/npm/galmuri/dist/galmuri.css');
        .r770ts-sync:hover { color: #ffffff !important; }
        .r770ts-open { cursor: pointer; }
        .r770ts-open:hover .r770ts-title { color: #ffffff !important; }
      `}</style>

      {/* 오른쪽 위 모서리 : ● sync */}
      <span
        onClick={doSync}
        title="새로고침"
        className="r770ts-sync"
        style={{
          position: "absolute",
          top: 13,
          right: 16,
          height: 15,
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
          fontSize: 10,
          lineHeight: "15px",
          letterSpacing: 0.2,
          color: syncFlash ? STRONG : DIM,
          cursor: "pointer",
          transition: "color 120ms ease",
          zIndex: 2,
        }}
      >
        <span
          style={{
            width: 5,
            height: 5,
            borderRadius: "50%",
            background: GREEN,
            boxShadow: syncFlash ? `0 0 6px ${GREEN}` : "none",
            opacity: syncFlash ? 1 : 0.85,
          }}
        />
        sync
      </span>

      {/* 본문 2열 */}
      <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "stretch" }}>
        {/* 왼쪽 : CPU · RAM · DISK */}
        <div
          onClick={openActivityMonitor}
          className="r770ts-open"
          style={{
            flex: "1 1 55%",
            display: "flex",
            flexDirection: "column",
            minWidth: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "baseline", gap: 7, height: 15 }}>
            <span style={{ fontSize: 10, color: GRAY, letterSpacing: 0.2 }}>sys</span>
            <span
              className="r770ts-title"
              style={{ fontSize: 12, color: STRONG, letterSpacing: 1, fontWeight: 600 }}
            >
              MAC
            </span>
            <span style={{ marginLeft: "auto", fontSize: 9.5, color: DIM, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 120 }}>
              {[sys.wifi, sys.batPct !== "--" ? `${sys.batState} ${sys.batPct}%` : ""].filter(Boolean).join(" · ")}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              marginTop: 10,
            }}
          >
            <GaugeRow label="cpu" pct={sys.cpu} detail={sys.up ? `up ${sys.up}` : ""} />
            <GaugeRow label="ram" pct={sys.ramPct} detail={`${sys.ramUsed}/${sys.ramTot}G`} />
            <GaugeRow label="ssd" pct={sys.diskPct} detail={`${sys.diskAvail}G free`} />
          </div>
        </div>

        {/* 가운데 : 세로 구분선 */}
        <div style={{ flex: "0 0 1px", background: "rgba(255,255,255,0.08)", margin: "4px 12px" }} />

        {/* 오른쪽 : // top 프로세스 */}
        <div
          onClick={openActivityMonitor}
          className="r770ts-open"
          style={{
            flex: "0 0 45%",
            maxWidth: "45%",
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-start",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              height: 15,
              fontSize: 10,
              color: GRAY,
              letterSpacing: 0.2,
              paddingRight: 44,
            }}
          >
            // top
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 4,
              marginTop: 7,
            }}
          >
            {sys.procs.length === 0 ? (
              <div style={{ fontSize: 11, color: DIM }}>no data</div>
            ) : (
              sys.procs.map((p, i) => (
                <div
                  key={p.name + i}
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    justifyContent: "space-between",
                    fontSize: 10.5,
                    lineHeight: "14px",
                    fontVariantNumeric: "tabular-nums",
                    gap: 10,
                  }}
                >
                  <span
                    style={{
                      flex: 1,
                      minWidth: 0,
                      color: TITLE,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {p.name}
                  </span>
                  <span style={{ flex: "0 0 auto", color: i === 0 && p.val >= 30 ? WARN : META, fontSize: 10 }}>
                    {`${p.val.toFixed(1)}%`}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const render = (props) => <TileSys {...props} />;
