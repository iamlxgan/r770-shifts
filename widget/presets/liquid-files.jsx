import { React, run } from "uebersicht";

/* ══════════════════════════════════════════════════════════════════════
   r770 — LIQUID / files   460 × 268   (top 286, left 24)
   WWDC25 Liquid Glass (macOS Tahoe · iOS 26) 디자인 기조
   ~/Downloads + ~/Desktop 스크린샷 최신 파일 10개 · 시간순 통합
   행 클릭 = 열기 · `복사` = Finder에 파일로 복사(osascript) · 폴더 아이콘 = Finder에서 보기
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
      if age < 60: ago = "now"
      elif age < 3600: ago = f"{age//60}m"
      elif age < 86400: ago = f"{age//3600}h"
      else: ago = f"{age//86400}d"
      sz = st.st_size
      if sz >= 1048576: sz_s = f"{sz/1048576:.1f}MB"
      elif sz >= 1024: sz_s = f"{sz//1024}KB"
      else: sz_s = f"{sz}B"
      items.append({"src": src, "name": name, "path": p, "mtime": st.st_mtime, "ago": ago, "size": sz_s})
    except Exception:
      pass

items.sort(key=lambda x: x["mtime"], reverse=True)
print(json.dumps(items[:24], ensure_ascii=False))
' 2>/dev/null || echo '[]'
`;

export const refreshFrequency = 30000;

export const className = `
  position: fixed;
  top: 256px;
  left: 24px;
  width: 420px;
  height: 220px;
  box-sizing: border-box;
  transform: translateZ(0);
  -webkit-transform: translateZ(0);
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Apple SD Gothic Neo", "Helvetica Neue", sans-serif;
  color: #ffffff;
  letter-spacing: -0.01em;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

const ACCENT = "#0A84FF";
const RED = "#FF453A";
const GREEN = "#30D158";
const ORANGE = "#FF9F0A";
const STRONG = "#FFFFFF";
const TITLE = "rgba(255,255,255,0.92)";
const META = "rgba(235,235,245,0.62)";
const DIM = "rgba(235,235,245,0.42)";
const SANS = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Apple SD Gothic Neo", "Helvetica Neue", sans-serif';
const GLASS_BG = "rgba(14, 16, 22, 0.44)";
const GLASS_FILTER = "blur(18px) saturate(140%)";

const escSingle = (s) => String(s || "").replace(/'/g, "'\\''");

const FILTERS = [
  { id: "all", label: "All" },
  { id: "dl", label: "Downloads" },
  { id: "shot", label: "Desktop" },
];

function kindOf(name) {
  const m = /\.([a-z0-9]+)$/i.exec(String(name || ""));
  const ext = m ? m[1].toLowerCase() : "";
  if (["png", "jpg", "jpeg", "heic", "gif", "webp", "svg", "tif", "tiff", "bmp", "raw", "avif"].indexOf(ext) >= 0) return "img";
  if (ext === "pdf") return "pdf";
  if (["xls", "xlsx", "csv", "numbers", "ppt", "pptx", "key"].indexOf(ext) >= 0) return "sheet";
  if (["zip", "gz", "tgz", "tar", "7z", "rar", "dmg", "iso", "pkg"].indexOf(ext) >= 0) return "zip";
  if (["mp4", "mov", "m4v", "avi", "mkv", "webm"].indexOf(ext) >= 0) return "video";
  if (["js", "mjs", "ts", "tsx", "jsx", "py", "json", "html", "css", "sh", "zsh", "yml", "yaml", "xml", "swift"].indexOf(ext) >= 0) return "code";
  return "doc";
}

const KIND_COLOR = {
  img: ACCENT,
  pdf: RED,
  sheet: GREEN,
  zip: ORANGE,
  video: ACCENT,
  code: "rgba(255,255,255,0.26)",
  doc: "rgba(255,255,255,0.22)",
};

const FileIcon = ({ name }) => {
  const kind = kindOf(name);
  const bg = KIND_COLOR[kind] || KIND_COLOR.doc;
  return (
    <span style={{ flex: "0 0 18px", width: 18, height: 18, display: "inline-flex" }}>
      <svg width="18" height="18" viewBox="0 0 18 18">
        <rect x="1" y="1" width="16" height="16" rx="5" fill="rgba(255,255,255,0.14)" />
        {kind === "img" ? (
          <g>
            <circle cx="11.7" cy="6.3" r="1.3" fill="#FFFFFF" opacity="0.95" />
            <path d="M4.4 12.6 L7.2 9.3 L9.2 11.3 L11 9.5 L13.6 12.6" fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        ) : null}
        {kind === "video" ? <path d="M7 5.4 L11.6 8 L7 10.6 Z" fill="#FFFFFF" /> : null}
        {kind === "zip" ? (
          <g fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round">
            <path d="M8 4.2v1.4M8 6.8v1.4M8 9.4v1.4M8 12v1.4" />
            <path d="M10.4 4.6v1.2M10.4 7.2v1.2M10.4 9.8v1.2" />
          </g>
        ) : null}
        {kind === "sheet" ? (
          <g fill="none" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round">
            <path d="M4.6 6h8.8M4.6 9h8.8M4.6 12h8.8M9 4.6v8.8" />
          </g>
        ) : null}
        {kind === "code" ? (
          <g fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6.6 6 L4.4 9 L6.6 12" />
            <path d="M11.4 6 L13.6 9 L11.4 12" />
          </g>
        ) : null}
        {kind === "pdf" ? (
          <g fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round">
            <path d="M5.2 6.4h7.6M5.2 9h7.6M5.2 11.6h4.8" />
          </g>
        ) : null}
        {kind === "doc" ? (
          <g fill="none" stroke="#FFFFFF" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5.4 4.8h4.4l2.8 2.8v5.6H5.4z" />
          </g>
        ) : null}
      </svg>
    </span>
  );
};

const LiquidFiles = (props) => {
  const [syncFlash, setSyncFlash] = React.useState(false);
  const [filter, setFilter] = React.useState("all"); // all | dl | shot
  const [copied, setCopied] = React.useState("");

  React.useEffect(() => {
    if (!syncFlash) return;
    const t = setTimeout(() => setSyncFlash(false), 320);
    return () => clearTimeout(t);
  }, [syncFlash]);

  React.useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(""), 1500);
    return () => clearTimeout(t);
  }, [copied]);

  const items = React.useMemo(() => {
    try {
      const arr = JSON.parse(String(props.output || "").trim() || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }, [props.output]);

  const visible = React.useMemo(() => {
    return items.filter((it) => filter === "all" || it.src === filter).slice(0, 7);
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

  // Finder에 파일 자체를 복사 (다른 창에서 ⌘V 로 붙여넣기). 실패하면 경로 문자열 pbcopy 폴백.
  const copyFile = (e, p) => {
    e.stopPropagation();
    const aq = String(p || "").replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    const as = `set the clipboard to (POSIX file "${aq}")`;
    const cmd =
      `osascript -e '${escSingle(as)}' 2>/dev/null && echo r770ok || ` +
      `{ printf '%s' '${escSingle(p)}' | pbcopy && echo r770ok; }`;
    try {
      Promise.resolve()
        .then(() => run(cmd))
        .then((out) => {
          if (String(out || "").indexOf("r770ok") >= 0) setCopied(p);
        })
        .catch(() => {});
    } catch (err) {}
  };

  const openDownloads = () => {
    try {
      Promise.resolve().then(() => run('open "$HOME/Downloads" 2>/dev/null')).catch(() => {});
    } catch (e) {}
  };

  const copyBtn = {
    flex: "0 0 auto",
    height: 17,
    lineHeight: "15px",
    padding: "0 7px",
    borderRadius: 999,
    fontSize: 10,
    fontWeight: 600,
    letterSpacing: "-0.01em",
    fontFamily: "inherit",
    color: "rgba(255,255,255,0.92)",
    background: "rgba(255,255,255,0.14)",
    border: "1px solid rgba(255,255,255,0.18)",
    cursor: "pointer",
    outline: "none",
    boxSizing: "border-box",
    textShadow: "inherit",
  };
  const iconBtn = {
    flex: "0 0 20px",
    width: 20,
    height: 17,
    padding: 0,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    border: "none",
    borderRadius: 999,
    background: "transparent",
    color: "rgba(235,235,245,0.55)",
    cursor: "pointer",
    outline: "none",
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
        borderRadius: 22,
        background: GLASS_BG,
        border: "1px solid rgba(255,255,255,0.14)",
        boxShadow: "0 12px 32px rgba(0,0,0,0.26), inset 0 1px 0 rgba(255,255,255,0.26)",
        WebkitBackdropFilter: GLASS_FILTER,
        backdropFilter: GLASS_FILTER,
        padding: 14,
        overflow: "hidden",
        fontFamily: SANS,
        textShadow: "none",
      }}
    >
      <style>{`
        .r770lf-row { cursor: pointer; transition: background 120ms ease; }
        .r770lf-row:hover { background: rgba(255,255,255,0.10); }
        .r770lf-row .r770lf-copy, .r770lf-row .r770lf-iconbtn { opacity: 0; transition: opacity 140ms ease; }
        .r770lf-row:hover .r770lf-copy, .r770lf-row:hover .r770lf-iconbtn, .r770lf-copy.is-copied { opacity: 1 !important; }
        .r770lf-row:hover .r770lf-name { color: #FFFFFF !important; }
        .r770lf-copy:hover { background: rgba(255,255,255,0.26) !important; color: #FFFFFF !important; }
        .r770lf-copy.is-copied { background: rgba(48,209,88,0.30) !important; border-color: rgba(48,209,88,0.60) !important; color: #30D158 !important; }
        .r770lf-iconbtn:hover { color: #FFFFFF !important; background: rgba(255,255,255,0.16) !important; }
        .r770lf-seg { height: 20px; padding: 0 9px; display: flex; align-items: center; justify-content: center; border-radius: 999px; font-size: 11px; font-weight: 500; letter-spacing: -0.01em; color: rgba(235,235,245,0.62); cursor: pointer; user-select: none; white-space: nowrap; transition: background 140ms ease, color 140ms ease; }
        .r770lf-seg:hover { color: #FFFFFF; }
        .r770lf-seg.is-on { background: rgba(255,255,255,0.26); color: #FFFFFF; font-weight: 700; box-shadow: 0 1px 4px rgba(0,0,0,0.22), inset 0 1px 0 rgba(255,255,255,0.45); }
        .r770lf-title:hover span:last-child { color: #FFFFFF !important; }
        .r770lf-sync { opacity: 0.25; }
        .r770lf-sync:hover { opacity: 1 !important; background: rgba(255,255,255,0.16) !important; color: #FFFFFF !important; }
        .r770lf-sync:active { transform: scale(0.94); }
      `}</style>

      {/* liquid sheen */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          borderRadius: 22,
          pointerEvents: "none",
          background: "radial-gradient(120% 80% at 10% -15%, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0) 50%)",
        }}
      />

      {/* 우상단 동기화 버튼 */}
      <button
        className="r770lf-sync"
        onClick={doSync}
        title="Refresh"
        style={{
          position: "absolute",
          top: 12,
          right: 12,
          zIndex: 3,
          width: 26,
          height: 26,
          padding: 0,
          borderRadius: 999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "rgba(255,255,255,0.12)",
          border: "1px solid rgba(255,255,255,0.22)",
          boxShadow: "inset 0 1px 0 rgba(255,255,255,0.4), 0 2px 6px rgba(0,0,0,0.18)",
          color: syncFlash ? "#FFFFFF" : "rgba(235,235,245,0.78)",
          cursor: "pointer",
          outline: "none",
          transition: "background 120ms ease, color 120ms ease, transform 120ms ease",
        }}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 12a8 8 0 1 1-2.6-5.9" />
          <path d="M20 4v4.2h-4.2" />
        </svg>
      </button>

      {/* 헤더 */}
      <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", height: 24, paddingRight: 30, gap: 8 }}>
        <div className="r770lf-title" onClick={openDownloads} title="Open Downloads" style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={ACCENT} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7.5V12l3 2" />
          </svg>
          <span style={{ fontSize: 13, lineHeight: "18px", fontWeight: 700, color: STRONG, letterSpacing: "-0.01em" }}>Recent Files</span>
        </div>
        <div style={{ flex: 1 }} />
        <div style={{ display: "flex", padding: 2, borderRadius: 999, background: "rgba(0,0,0,0.22)", border: "1px solid rgba(255,255,255,0.16)", boxSizing: "border-box" }}>
          {FILTERS.map((f) => (
            <div key={f.id} className={`r770lf-seg${filter === f.id ? " is-on" : ""}`} onClick={() => setFilter(f.id)}>
              {f.label}
            </div>
          ))}
        </div>
      </div>

      {/* 최근 파일 10개 */}
      <div style={{ position: "relative", zIndex: 1, flex: 1, minHeight: 0, marginTop: 8, display: "flex", flexDirection: "column", overflow: "hidden" }}>
        {visible.length === 0 ? (
          <div style={{ fontSize: 11.5, lineHeight: "18px", color: DIM, padding: "6px 6px" }}>No recent files</div>
        ) : (
          visible.map((it) => (
            <div
              key={it.path}
              className="r770lf-row"
              onClick={() => openFile(it.path)}
              title={`${it.path}\nClick to open`}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                height: 20.5,
                minHeight: 20.5,
                padding: "0 6px",
                borderRadius: 8,
                boxSizing: "border-box",
                minWidth: 0,
              }}
            >
              <FileIcon name={it.name} />
              <span className="r770lf-name" style={{ flex: 1, minWidth: 0, fontSize: 11.5, lineHeight: "15px", color: TITLE, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {it.name}
              </span>
              <span style={{ flex: "0 0 38px", textAlign: "right", fontSize: 10, lineHeight: "15px", color: DIM, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{it.size}</span>
              <span style={{ flex: "0 0 42px", textAlign: "right", fontSize: 10, lineHeight: "15px", color: META, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{it.ago}</span>
              <button onClick={(e) => copyFile(e, it.path)} className={`r770lf-copy${copied === it.path ? " is-copied" : ""}`} title="Copy file — paste with ⌘V in Finder" style={copyBtn}>
                {copied === it.path ? "Copied" : "Copy"}
              </button>
              <button onClick={(e) => revealFile(e, it.path)} className="r770lf-iconbtn" title="Reveal in Finder" style={iconBtn}>
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
                  <path d="M1.8 4.7c0-.75.6-1.35 1.35-1.35h3.05l1.45 1.55h5.4c.75 0 1.35.6 1.35 1.35v5.4c0 .75-.6 1.35-1.35 1.35H3.15c-.75 0-1.35-.6-1.35-1.35z" />
                </svg>
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export const render = (props) => <LiquidFiles {...props} />;
