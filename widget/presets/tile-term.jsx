import { React, run } from "uebersicht";

/* ══════════════════════════════════════════════════════════════════════
   r770 — TILE / term   460 × 175   (좌상단 24,566 기준 타일 — sys 바로 아래)
   실제 macOS zsh 터미널 감성 : 최근 ~/.zsh_history 명령어 + 프롬프트 커서
   클릭 : 명령어 줄 클릭 시 클립보드 복사 / 상단·프롬프트 클릭 시 Terminal 열기
   오른쪽 위 모서리 : ● sync (새로고침)
   ══════════════════════════════════════════════════════════════════════ */

export const command = `
USR=$(whoami 2>/dev/null || echo mac)
HST=$(hostname -s 2>/dev/null || echo MacBookPro)
HIST=$(tail -n 40 ~/.zsh_history 2>/dev/null | sed -E 's/^: [0-9]+:[0-9]+;//' | grep -v '^$' | tail -n 6)
printf "HOST=%s@%s\\n---HIST---\\n%s\\n" "$USR" "$HST" "$HIST"
`;

export const refreshFrequency = 10000;

export const className = `
  top: 566px;
  left: 24px;
  width: 460px;
  height: 175px;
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

function parseTerm(raw) {
  const lines = String(raw || "").split(/\r?\n/);
  let host = "mac@MacBookPro";
  const cmds = [];
  let inHist = false;
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    if (!ln.trim()) continue;
    if (ln === "---HIST---") {
      inHist = true;
      continue;
    }
    if (!inHist && ln.indexOf("HOST=") === 0) {
      host = ln.slice(5).trim() || host;
      continue;
    }
    if (inHist) {
      cmds.push(ln.trim());
    }
  }
  return { host, cmds };
}

const TileTerm = (props) => {
  const [syncFlash, setSyncFlash] = React.useState(false);
  const [copiedIdx, setCopiedIdx] = React.useState(-1);

  React.useEffect(() => {
    if (!syncFlash) return;
    const t = setTimeout(() => setSyncFlash(false), 320);
    return () => clearTimeout(t);
  }, [syncFlash]);

  React.useEffect(() => {
    if (copiedIdx < 0) return;
    const t = setTimeout(() => setCopiedIdx(-1), 900);
    return () => clearTimeout(t);
  }, [copiedIdx]);

  const term = React.useMemo(() => parseTerm(props.output), [props.output]);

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

  const openTerminal = () => {
    try {
      Promise.resolve()
        .then(() => run('open -a "Terminal" 2>/dev/null'))
        .catch(() => {});
    } catch (e) {}
  };

  const copyCmd = (cmd, idx) => {
    setCopiedIdx(idx);
    const escaped = String(cmd || "").replace(/'/g, "'\\''");
    try {
      Promise.resolve()
        .then(() => run(`printf '%s' '${escaped}' | pbcopy`))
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
        @keyframes r770tm-blink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
        .r770tm-sync:hover { color: #ffffff !important; }
        .r770tm-cmd { cursor: pointer; border-radius: 4px; padding: 1px 4px; margin: 0 -4px; }
        .r770tm-cmd:hover { background: rgba(255,255,255,0.06); }
        .r770tm-open { cursor: pointer; }
        .r770tm-open:hover { color: #ffffff !important; }
      `}</style>

      {/* 오른쪽 위 모서리 : ● sync */}
      <span
        onClick={doSync}
        title="새로고침"
        className="r770tm-sync"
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

      {/* 헤더 */}
      <div
        onClick={openTerminal}
        className="r770tm-open"
        title="Terminal 열기"
        style={{
          display: "flex",
          alignItems: "baseline",
          gap: 7,
          height: 15,
          paddingRight: 48,
        }}
      >
        <span style={{ fontSize: 10, color: GRAY, letterSpacing: 0.2 }}>term</span>
        <span style={{ fontSize: 12, color: STRONG, letterSpacing: 1, fontWeight: 600 }}>ZSH</span>
        <span
          style={{
            fontSize: 10,
            color: META,
            marginLeft: 4,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {`${term.host} ~ %`}
        </span>
      </div>

      {/* 최근 명령어 리스트 */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-start",
          gap: 4,
          marginTop: 9,
          overflow: "hidden",
        }}
      >
        {term.cmds.length === 0 ? (
          <div style={{ fontSize: 10.5, color: DIM }}>no zsh history</div>
        ) : (
          term.cmds.map((c, idx) => (
            <div
              key={`${idx}-${c.slice(0, 12)}`}
              onClick={() => copyCmd(c, idx)}
              className="r770tm-cmd"
              title="클릭하여 복사"
              style={{
                display: "flex",
                alignItems: "baseline",
                gap: 6,
                fontSize: 10.5,
                lineHeight: "15px",
                minWidth: 0,
              }}
            >
              <span style={{ flex: "0 0 auto", color: GREEN, fontSize: 10 }}>❯</span>
              <span
                style={{
                  flex: 1,
                  minWidth: 0,
                  color: copiedIdx === idx ? GREEN : TITLE,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {copiedIdx === idx ? "copied to clipboard" : c}
              </span>
            </div>
          ))
        )}
      </div>

      {/* 하단 프롬프트 커서 */}
      <div
        onClick={openTerminal}
        className="r770tm-open"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 5,
          fontSize: 10.5,
          lineHeight: "14px",
          color: META,
          paddingTop: 6,
          borderTop: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        <span style={{ color: GRAY }}>{`${term.host} ~ %`}</span>
        <span
          style={{
            width: 6,
            height: 11,
            background: GREEN,
            display: "inline-block",
            animation: "r770tm-blink 1.1s steps(1) infinite",
          }}
        />
      </div>
    </div>
  );
};

export const render = (props) => <TileTerm {...props} />;
