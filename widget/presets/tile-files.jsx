import { React, run } from "uebersicht";

/* ══════════════════════════════════════════════════════════════════════
   r770 — TILE / files   460 × 125   (wx 자리 대체: top 288, left 24)
   ~/Downloads + ~/Desktop 스크린샷 최신 파일 4개 · 클릭 시 바로 열기
   ══════════════════════════════════════════════════════════════════════ */

export const command = `
/usr/bin/python3 -c '
import os, json, time, glob

now = time.time()
items = []
for src, pat in [("dl", os.path.expanduser("~/Downloads/*")), ("shot", os.path.expanduser("~/Desktop/*"))]:
  for p in glob.glob(pat):
    name = os.path.basename(p)
    if name.startswith(".") or name.endswith(".crdownload") or name.endswith(".download"):
      continue
    if src == "shot" and not any(k in name.lower() for k in ["스크린샷", "screenshot", "screen shot", ".png", ".jpg", ".jpeg", ".pdf"]):
      continue
    try:
      st = os.stat(p)
      if os.path.isdir(p) and src == "shot":
        continue
      age = max(0, int(now - st.st_mtime))
      if age < 60: ago = f"{age}s"
      elif age < 3600: ago = f"{age//60}m"
      elif age < 86400: ago = f"{age//3600}h"
      else: ago = f"{age//86400}d"
      sz = st.st_size
      if sz >= 1048576: sz_s = f"{sz/1048576:.1f}M"
      elif sz >= 1024: sz_s = f"{sz//1024}K"
      else: sz_s = f"{sz}B"
      items.append({"src": src, "name": name, "path": p, "mtime": st.st_mtime, "ago": ago, "size": sz_s})
    except Exception:
      pass

items.sort(key=lambda x: x["mtime"], reverse=True)
print(json.dumps(items[:16], ensure_ascii=False))
' 2>/dev/null || echo '[]'
`;

export const refreshFrequency = 10000;

export const className = `
  top: 288px;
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
const CYAN = "#67e8f9";

const escSingle = (s) => String(s || "").replace(/'/g, "'\\''");

const TileFiles = (props) => {
  const [syncFlash, setSyncFlash] = React.useState(false);
  const [filter, setFilter] = React.useState("all"); // all | dl | shot

  React.useEffect(() => {
    if (!syncFlash) return;
    const t = setTimeout(() => setSyncFlash(false), 320);
    return () => clearTimeout(t);
  }, [syncFlash]);

  const items = React.useMemo(() => {
    try {
      const arr = JSON.parse(String(props.output || "").trim() || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }, [props.output]);

  const visible = React.useMemo(() => {
    return items
      .filter((it) => filter === "all" || it.src === filter)
      .slice(0, 4);
  }, [items, filter]);

  const doSync = () => {
    setSyncFlash(true);
    const cmd =
      'osascript -e \'tell application id "tracesOf.Uebersicht" to refresh\' 2>/dev/null || ' +
      'osascript -e \'tell application "Übersicht" to refresh\' 2>/dev/null';
    try {
      Promise.resolve().then(() => run(cmd)).catch(() => {});
    } catch (e) {}
  };

  const openFile = (p) => {
    try {
      Promise.resolve().then(() => run(`open '${escSingle(p)}' 2>/dev/null`)).catch(() => {});
    } catch (e) {}
  };

  const revealFile = (e, p) => {
    e.stopPropagation();
    try {
      Promise.resolve().then(() => run(`open -R '${escSingle(p)}' 2>/dev/null`)).catch(() => {});
    } catch (e) {}
  };

  const openDownloads = () => {
    try {
      Promise.resolve().then(() => run('open "$HOME/Downloads" 2>/dev/null')).catch(() => {});
    } catch (e) {}
  };

  const cycleFilter = (e) => {
    e.stopPropagation();
    setFilter((f) => (f === "all" ? "dl" : f === "dl" ? "shot" : "all"));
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
        padding: "12px 16px",
        overflow: "hidden",
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&display=swap');
        @import url('https://cdn.jsdelivr.net/npm/galmuri/dist/galmuri.css');
        .r770tf-sync:hover { color: #ffffff !important; }
        .r770tf-open { cursor: pointer; }
        .r770tf-open:hover { color: #ffffff !important; }
        .r770tf-mode { cursor: pointer; transition: color 120ms ease, border-color 120ms ease; }
        .r770tf-mode:hover { color: #ffffff !important; border-color: rgba(255,255,255,0.28) !important; }
        .r770tf-row { cursor: pointer; border-radius: 4px; transition: background 120ms ease; }
        .r770tf-row:hover { background: rgba(255,255,255,0.05); }
        .r770tf-row:hover .r770tf-name { color: #ffffff !important; }
        .r770tf-rev { cursor: pointer; transition: color 120ms ease; }
        .r770tf-rev:hover { color: #4ade80 !important; }
      `}</style>

      {/* 오른쪽 위 모서리 : ● sync */}
      <span
        onClick={doSync}
        title="새로고침"
        className="r770tf-sync"
        style={{
          position: "absolute",
          top: 12,
          right: 16,
          height: 16,
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
          fontSize: 11.5,
          lineHeight: "16px",
          letterSpacing: 0.2,
          color: syncFlash ? STRONG : GRAY,
          cursor: "pointer",
          transition: "color 120ms ease",
          zIndex: 2,
        }}
      >
        <span
          style={{
            width: 6,
            height: 6,
            borderRadius: "50%",
            background: GREEN,
            boxShadow: syncFlash ? `0 0 6px ${GREEN}` : "none",
            opacity: syncFlash ? 1 : 0.9,
          }}
        />
        sync
      </span>

      {/* 상단 통일 헤더 */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 7,
          height: 15,
          paddingRight: 52,
        }}
      >
        <span style={{ fontSize: 10, color: GRAY, letterSpacing: 0.2 }}>fs</span>
        <span
          onClick={openDownloads}
          className="r770tf-open"
          title="Downloads 폴더 열기"
          style={{ fontSize: 12, color: STRONG, letterSpacing: 1, fontWeight: 600 }}
        >
          RECENT
        </span>
        <span
          onClick={cycleFilter}
          className="r770tf-mode"
          title="필터 전환 (all / dl / shot)"
          style={{
            fontSize: 9,
            lineHeight: "12px",
            padding: "0 5px",
            borderRadius: 4,
            border: "1px solid rgba(255,255,255,0.12)",
            color: filter === "all" ? META : GREEN,
            marginLeft: 2,
          }}
        >
          {`[${filter}]`}
        </span>
      </div>

      {/* 최근 파일 4개 */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          marginTop: 8,
          paddingTop: 6,
          borderTop: "1px solid rgba(255,255,255,0.06)",
          overflow: "hidden",
        }}
      >
        {visible.length === 0 ? (
          <div style={{ fontSize: 10.5, color: DIM }}>no recent files</div>
        ) : (
          visible.map((it) => (
            <div
              key={it.path}
              onClick={() => openFile(it.path)}
              className="r770tf-row"
              title="클릭하여 파일 열기"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                padding: "1.5px 4px",
                minWidth: 0,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <span
                style={{
                  flex: "0 0 30px",
                  fontSize: 9,
                  color: it.src === "shot" ? CYAN : GREEN,
                }}
              >
                {it.src === "shot" ? "shot" : "dl"}
              </span>
              <span
                className="r770tf-name"
                style={{
                  flex: 1,
                  minWidth: 0,
                  fontSize: 9.8,
                  lineHeight: "13px",
                  color: TITLE,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  transform: "translateY(0.2px)",
                }}
              >
                {it.name}
              </span>
              <span style={{ flex: "0 0 auto", fontSize: 9.2, color: DIM }}>
                {it.size}
              </span>
              <span style={{ flex: "0 0 24px", textAlign: "right", fontSize: 9.2, color: META }}>
                {it.ago}
              </span>
              <span
                onClick={(e) => revealFile(e, it.path)}
                className="r770tf-rev"
                title="Finder에서 위치 보기"
                style={{ flex: "0 0 auto", fontSize: 9, color: DIM, paddingLeft: 2 }}
              >
                ↗
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const render = (props) => <TileFiles {...props} />;
