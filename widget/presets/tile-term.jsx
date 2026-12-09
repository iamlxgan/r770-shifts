import { React, run } from "uebersicht";

/* ══════════════════════════════════════════════════════════════════════
   r770 — TILE / term   460 × 240   (좌상단 24,566 기준 타일 — sys 바로 아래)
   실제 macOS zsh 터미널 : 최근 ~/.zsh_history + 직접 입력/실행 + 출력 표시
   클릭 : 프롬프트 클릭 → 바로 타이핑 & Enter 실행 / 상단 헤더 클릭 → Terminal 열기
   오른쪽 위 모서리 : ● sync (새로고침)
   ══════════════════════════════════════════════════════════════════════ */

export const command = `
USR=$(whoami 2>/dev/null || echo mac)
HST=$(hostname -s 2>/dev/null || echo MacBookPro)
HIST=$(tail -n 60 ~/.zsh_history 2>/dev/null | sed -E 's/^: [0-9]+:[0-9]+;//' | grep -v '^$' | tail -n 9)
printf "HOST=%s@%s\\n---HIST---\\n%s\\n" "$USR" "$HST" "$HIST"
`;

export const refreshFrequency = 15000;

export const className = `
  top: 566px;
  left: 24px;
  width: 460px;
  height: 240px;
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
const ERR = "#f87171";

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
  const [cmdText, setCmdText] = React.useState("");
  const [focused, setFocused] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [sessionLines, setSessionLines] = React.useState(null);
  const inputRef = React.useRef(null);
  const bodyRef = React.useRef(null);

  React.useEffect(() => {
    if (!syncFlash) return;
    const t = setTimeout(() => setSyncFlash(false), 320);
    return () => clearTimeout(t);
  }, [syncFlash]);

  const term = React.useMemo(() => parseTerm(props.output), [props.output]);

  React.useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [sessionLines, term.cmds.length]);

  const doSync = () => {
    setSyncFlash(true);
    setSessionLines(null);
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

  const focusInput = () => {
    if (inputRef.current) {
      try {
        inputRef.current.focus();
      } catch (e) {}
    }
  };

  const runCommand = async () => {
    const raw = cmdText.trim();
    if (!raw || busy) return;
    if (raw === "clear") {
      setSessionLines([]);
      setCmdText("");
      return;
    }

    const base =
      sessionLines !== null
        ? sessionLines
        : term.cmds.map((c) => ({ kind: "cmd", text: c }));
    const next = [...base, { kind: "cmd", text: raw }];
    setSessionLines(next);
    setCmdText("");
    setBusy(true);

    const escaped = raw.replace(/'/g, "'\\''");
    const shellCmd = `/bin/zsh -l -c '${escaped}' 2>&1 | head -n 20`;
    try {
      const out = await run(shellCmd);
      const outStr = String(out || "").replace(/\s+$/, "");
      if (outStr) {
        const outLines = outStr.split(/\r?\n/).map((l) => ({ kind: "out", text: l }));
        setSessionLines((prev) => [...(prev || next), ...outLines].slice(-30));
      }
    } catch (e) {
      setSessionLines((prev) =>
        [...(prev || next), { kind: "err", text: String((e && e.message) || "error") }].slice(-30)
      );
    } finally {
      setBusy(false);
    }
  };

  const onKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      runCommand();
    } else if (e.key === "Escape") {
      setCmdText("");
      if (inputRef.current) inputRef.current.blur();
    }
  };

  const displayLines =
    sessionLines !== null
      ? sessionLines
      : term.cmds.map((c) => ({ kind: "cmd", text: c }));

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
        .r770tm-open { cursor: pointer; }
        .r770tm-open:hover { color: #ffffff !important; }
        .r770tm-inp:focus { outline: none; }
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
        title="Terminal 앱 열기"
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

      {/* 히스토리 / 실행 로그 */}
      <div
        ref={bodyRef}
        onClick={focusInput}
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          gap: 3,
          marginTop: 8,
          marginBottom: 6,
          overflowY: "auto",
          cursor: "text",
        }}
      >
        {displayLines.length === 0 ? (
          <div style={{ fontSize: 10.5, color: DIM }}>ready</div>
        ) : (
          displayLines.map((ln, idx) => (
            <div
              key={`${idx}-${ln.text.slice(0, 10)}`}
              style={{
                display: "flex",
                alignItems: "baseline",
                gap: 6,
                fontSize: 10.5,
                lineHeight: "14px",
                minWidth: 0,
              }}
            >
              {ln.kind === "cmd" ? (
                <span style={{ flex: "0 0 auto", color: GREEN, fontSize: 10 }}>❯</span>
              ) : null}
              <span
                style={{
                  flex: 1,
                  minWidth: 0,
                  color: ln.kind === "err" ? ERR : ln.kind === "cmd" ? TITLE : META,
                  whiteSpace: "pre-wrap",
                  wordBreak: "break-all",
                }}
              >
                {ln.text}
              </span>
            </div>
          ))
        )}
      </div>

      {/* 하단 입력 프롬프트 */}
      <div
        onClick={focusInput}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 5,
          fontSize: 10.5,
          lineHeight: "15px",
          paddingTop: 6,
          borderTop: "1px solid rgba(255,255,255,0.06)",
          cursor: "text",
        }}
      >
        <span style={{ flex: "0 0 auto", color: GRAY }}>{`${term.host} ~ %`}</span>
        <div style={{ position: "relative", flex: 1, minWidth: 0, display: "flex", alignItems: "center" }}>
          <input
            ref={inputRef}
            className="r770tm-inp"
            type="text"
            value={cmdText}
            onChange={(e) => setCmdText(e.target.value)}
            onKeyDown={onKeyDown}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            spellCheck={false}
            autoComplete="off"
            style={{
              width: "100%",
              background: "transparent",
              border: "none",
              color: STRONG,
              fontFamily: "inherit",
              fontSize: 10.5,
              lineHeight: "15px",
              padding: 0,
              margin: 0,
              caretColor: GREEN,
              userSelect: "text",
              WebkitUserSelect: "text",
            }}
          />
          {!focused && !cmdText ? (
            <span
              style={{
                position: "absolute",
                left: 0,
                width: 2,
                height: 12,
                background: GREEN,
                pointerEvents: "none",
                animation: "r770tm-blink 1.1s steps(1) infinite",
              }}
            />
          ) : null}
        </div>
        {busy ? <span style={{ fontSize: 9.5, color: GREEN }}>...</span> : null}
      </div>
    </div>
  );
};

export const render = (props) => <TileTerm {...props} />;
