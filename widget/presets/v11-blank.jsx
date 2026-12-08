import { React } from "uebersicht";

/* ══════════════════════════════════════════════════════════════════════
   r770 — V11 · blank
   요소 0개. 진짜 맥 터미널 창 하나만 바탕화면에 놓인 상태.
   데이터도, 섹션도, 탭도 없다. 프롬프트 한 줄과 깜빡이는 커서뿐.
   여기서부터 하나씩 다시 얹는다.
   ══════════════════════════════════════════════════════════════════════ */

// 창이 놓이는 자리와 크기 — 바탕화면 위에 여백 40px 두고 놓인 창
export const className = `
  position: fixed;
  top: 40px;
  left: 40px;
  width: 1120px;
  height: 640px;
  font-family: "SF Mono", "Menlo", "JetBrains Mono", monospace;
  color: #c8ccd4;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

// 시계만 분 단위로 갱신되면 된다 (커서 깜빡임은 CSS가 따로 돈다)
export const refreshFrequency = 10000;

const DAYS_EN = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

function pad(n) {
  return String(n).padStart(2, "0");
}

// 미리보기 렌더에서만 시각을 고정한다 (실제 위젯에서는 늘 현재 시각)
function nowDate() {
  const demo = globalThis.__V11_NOW_DEMO__;
  return demo ? new Date(demo) : new Date();
}

function BlankView() {
  const now = nowDate();
  const clock = `${pad(now.getMonth() + 1)}/${pad(now.getDate())} ${DAYS_EN[now.getDay()]} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

  return (
    <div style={S.win}>
      <style>{"@keyframes r770v11cursor{0%,49%{opacity:1}50%,100%{opacity:0}}"}</style>

      {/* ── 타이틀바 ── */}
      <div style={S.titleBar}>
        <div style={S.lights}>
          <span style={{ ...S.dot, background: "#ff5f57" }} />
          <span style={{ ...S.dot, background: "#febc2e" }} />
          <span style={{ ...S.dot, background: "#28c840" }} />
        </div>
        <div style={S.title}>logan@mac — ~ — zsh</div>
        <div style={S.clock}>{clock}</div>
      </div>

      {/* ── 본문: 비어 있음. 프롬프트 한 줄 + 블록 커서 ── */}
      <div style={S.body}>
        <div style={S.promptLine}>
          <span style={{ color: "#7ec699" }}>logan@mac</span>
          <span style={{ color: "#9cdcfe" }}> ~ </span>
          <span style={{ color: "#6e7681" }}>$</span>
          <span style={S.cursor} />
        </div>
      </div>

      {/* ── 상태바 ── */}
      <div style={S.statusBar}>
        <span style={S.mode}>NORMAL</span>
        <span style={{ ...S.statusItem, marginLeft: "18px" }}>main*</span>
        <span style={{ flex: 1 }} />
        <span style={S.statusItem}>utf-8</span>
        <span style={S.statusSep}>·</span>
        <span style={S.statusItem}>zsh</span>
      </div>
    </div>
  );
}

export const render = () => <BlankView />;

const S = {
  win: {
    width: "100%",
    height: "100%",
    background: "#1e1e20",
    border: "1px solid #2b2d31",
    borderRadius: "10px",
    boxShadow: "0 24px 64px rgba(0,0,0,0.55)",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    boxSizing: "border-box",
  },

  titleBar: {
    position: "relative",
    height: "36px",
    flexShrink: 0,
    background: "#252628",
    borderBottom: "1px solid #2b2d31",
    boxSizing: "border-box",
  },
  lights: {
    position: "absolute",
    left: "20px",
    top: 0,
    height: "36px",
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  dot: {
    width: "12px",
    height: "12px",
    borderRadius: "50%",
    display: "inline-block",
  },
  title: {
    position: "absolute",
    left: 0,
    right: 0,
    height: "36px",
    lineHeight: "36px",
    textAlign: "center",
    fontSize: "13px",
    letterSpacing: "0.2px",
    color: "#c8ccd4",
    whiteSpace: "nowrap",
    pointerEvents: "none",
  },
  clock: {
    position: "absolute",
    right: "20px",
    top: 0,
    height: "36px",
    lineHeight: "36px",
    fontSize: "11px",
    letterSpacing: "0.6px",
    color: "#6e7681",
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  },

  body: {
    flex: 1,
    minHeight: 0,
    padding: "14px 20px 0",
    boxSizing: "border-box",
  },
  promptLine: {
    display: "flex",
    alignItems: "center",
    fontSize: "13px",
    lineHeight: "20px",
    letterSpacing: "0.2px",
    whiteSpace: "pre",
  },
  cursor: {
    width: "8px",
    height: "17px",
    marginLeft: "7px",
    borderRadius: "1px",
    background: "#4ade80",
    display: "inline-block",
    flexShrink: 0,
    animation: "r770v11cursor 1s step-end infinite",
  },

  statusBar: {
    height: "20px",
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    padding: "0 20px",
    background: "#252628",
    borderTop: "1px solid #2b2d31",
    boxSizing: "border-box",
    fontSize: "10.5px",
    color: "#6e7681",
  },
  mode: {
    color: "#9aa1ab",
    fontWeight: 700,
    letterSpacing: "0.7px",
  },
  statusItem: {
    letterSpacing: "0.5px",
  },
  statusSep: {
    margin: "0 6px",
    color: "#4b5058",
  },
};
