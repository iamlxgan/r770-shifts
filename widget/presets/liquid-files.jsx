import { React, run } from "uebersicht";

/* ══════════════════════════════════════════════════════════════════════
   r770 — LIQUID / files   420 × 220   (top 256, left 24)
   WWDC25 Liquid Glass (macOS Tahoe · iOS 26) 디자인 기조
   좌: 최근 저장 파일(~/Downloads) · 우: 최근 스크린샷(스크린캡처 위치 + ~/Desktop)
   파일 이름 클릭 = 클립보드에 파일 복사(osascript) · 더블클릭 = 열기
   hover 폴더 아이콘 = Finder에서 보기 · 헤더 클릭 = 새로고침
   ══════════════════════════════════════════════════════════════════════ */

export const command = `
/usr/bin/python3 -c '
import os, json, time, glob, subprocess

now = time.time()
IMG = ("png", "jpg", "jpeg", "heic", "tiff", "tif", "gif", "webp", "bmp")
SHOT_PREFIX = ("스크린샷", "screenshot", "screen shot", "screen_shot")

def is_shot_name(name):
  low = name.lower()
  ext = low.rsplit(".", 1)[-1] if "." in low else ""
  return ext in IMG and low.startswith(SHOT_PREFIX)

def ago_of(mtime):
  age = max(0, int(now - mtime))
  if age < 60: return "now"
  if age < 3600: return str(age // 60) + "m"
  if age < 86400: return str(age // 3600) + "h"
  return str(age // 86400) + "d"

def size_of(sz):
  if sz >= 1048576: return "%.1fMB" % (sz / 1048576.0)
  if sz >= 1024: return str(sz // 1024) + "KB"
  return str(sz) + "B"

def collect(d, pred):
  out = []
  try:
    entries = glob.glob(os.path.join(d, "*"))
  except Exception:
    return out
  for p in entries:
    name = os.path.basename(p)
    if name.startswith(".") or name.endswith((".crdownload", ".download", ".part")):
      continue
    try:
      if not os.path.isfile(p):
        continue
      if not pred(name):
        continue
      st = os.stat(p)
    except Exception:
      continue
    out.append({"src": "file", "name": name, "path": p, "mtime": st.st_mtime, "ago": ago_of(st.st_mtime), "size": size_of(st.st_size)})
  out.sort(key=lambda x: x["mtime"], reverse=True)
  return out

shot_dirs = []
try:
  r = subprocess.run(["defaults", "read", "com.apple.screencapture", "location"], capture_output=True, text=True, timeout=2)
  loc = (r.stdout or "").strip().strip(chr(34)).strip()
  if loc:
    loc = os.path.expanduser(loc)
    if os.path.isdir(loc):
      shot_dirs.append(loc)
except Exception:
  pass
desk = os.path.expanduser("~/Desktop")
if os.path.isdir(desk):
  shot_dirs.append(desk)

pool = {}
for d in shot_dirs:
  for it in collect(d, is_shot_name):
    it["src"] = "shot"
    pool[it["path"]] = it
shots = sorted(pool.values(), key=lambda x: x["mtime"], reverse=True)[:12]

files = collect(os.path.expanduser("~/Downloads"), lambda n: not is_shot_name(n))[:12]

print(json.dumps({"files": files, "shots": shots}, ensure_ascii=True))
' 2>/dev/null || echo '{"files":[],"shots":[]}'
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
  return (
    <span style={{ flex: "0 0 16px", width: 16, height: 16, display: "inline-flex" }}>
      <svg width="16" height="16" viewBox="0 0 18 18">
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
  const [copied, setCopied] = React.useState({ p: "", n: 0 });

  React.useEffect(() => {
    if (!syncFlash) return;
    const t = setTimeout(() => setSyncFlash(false), 320);
    return () => clearTimeout(t);
  }, [syncFlash]);

  React.useEffect(() => {
    if (!copied.p) return;
    const t = setTimeout(() => setCopied((c) => ({ p: "", n: c.n })), 1600);
    return () => clearTimeout(t);
  }, [copied]);

  const lists = React.useMemo(() => {
    try {
      const raw = JSON.parse(String(props.output || "").trim() || "{}");
      if (Array.isArray(raw)) {
        return {
          files: raw.filter((it) => it && it.src !== "shot"),
          shots: raw.filter((it) => it && it.src === "shot"),
        };
      }
      return {
        files: Array.isArray(raw && raw.files) ? raw.files : [],
        shots: Array.isArray(raw && raw.shots) ? raw.shots : [],
      };
    } catch (e) {
      return { files: [], shots: [] };
    }
  }, [props.output]);

  const fileRows = lists.files.slice(0, 7);
  const shotRows = lists.shots.slice(0, 7);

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
    } catch (err) {}
  };

  // Finder에 파일 자체를 복사 (다른 창에서 ⌘V 로 붙여넣기). 실패하면 경로 문자열 pbcopy 폴백.
  const copyFile = (p) => {
    const aq = String(p || "").replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    const as = `set the clipboard to (POSIX file "${aq}")`;
    const cmd =
      `osascript -e '${escSingle(as)}' 2>/dev/null && echo r770ok || ` +
      `{ printf '%s' '${escSingle(p)}' | pbcopy && echo r770ok; }`;
    try {
      Promise.resolve()
        .then(() => run(cmd))
        .then((out) => {
          if (String(out || "").indexOf("r770ok") >= 0) setCopied((c) => ({ p, n: c.n + 1 }));
        })
        .catch(() => {});
    } catch (err) {}
  };

  const iconBtn = {
    position: "absolute",
    right: -1,
    top: "50%",
    transform: "translateY(-50%)",
    width: 22,
    height: 17,
    padding: 0,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    border: "none",
    borderRadius: 999,
    background: "transparent",
    color: "rgba(235,235,245,0.62)",
    cursor: "pointer",
    outline: "none",
  };

  const renderCol = (label, items, emptyText) => (
    <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
      <div style={{ height: 14, lineHeight: "14px", marginBottom: 4, padding: "0 5px", fontSize: 9.5, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: DIM, whiteSpace: "nowrap" }}>
        {label}
      </div>
      {items.length === 0 ? (
        <div style={{ fontSize: 11, lineHeight: "18px", color: DIM, padding: "2px 5px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{emptyText}</div>
      ) : (
        items.map((it) => (
          <div
            key={it.path}
            className={`r770lf-row${copied.p === it.path ? " is-copied" : ""}`}
            onDoubleClick={() => openFile(it.path)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 5,
              height: 20.5,
              minHeight: 20.5,
              padding: "0 5px 0 4px",
              borderRadius: 7,
              boxSizing: "border-box",
              minWidth: 0,
              overflow: "hidden",
            }}
          >
            <span
              className="r770lf-hit"
              onClick={() => copyFile(it.path)}
              title={`${it.path}\nClick name to copy · Double-click to open`}
              style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 6, height: "100%" }}
            >
              <FileIcon name={it.name} />
              <span className="r770lf-name" style={{ flex: 1, minWidth: 0, fontSize: 11, lineHeight: "15px", color: TITLE, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", letterSpacing: "-0.01em" }}>
                {it.name}
              </span>
            </span>
            <span style={{ position: "relative", flex: "0 0 30px", width: 30, height: 17, display: "inline-flex", alignItems: "center", justifyContent: "flex-end" }}>
              <span className="r770lf-ago" style={{ position: "absolute", right: 1, top: "50%", transform: "translateY(-50%)", fontSize: 9.5, lineHeight: "15px", color: META, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{it.ago}</span>
              <span className="r770lf-copied" style={{ position: "absolute", right: 0, top: "50%", transform: "translateY(-50%)", fontSize: 9, lineHeight: "15px", fontWeight: 700, color: GREEN, whiteSpace: "nowrap" }}>Copied</span>
              <button onClick={(e) => revealFile(e, it.path)} onDoubleClick={(e) => e.stopPropagation()} className="r770lf-iconbtn" title="Reveal in Finder" style={iconBtn}>
                <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
                  <path d="M1.8 4.7c0-.75.6-1.35 1.35-1.35h3.05l1.45 1.55h5.4c.75 0 1.35.6 1.35 1.35v5.4c0 .75-.6 1.35-1.35 1.35H3.15c-.75 0-1.35-.6-1.35-1.35z" />
                </svg>
              </button>
            </span>
          </div>
        ))
      )}
    </div>
  );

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
        .r770lf-row { cursor: default; transition: background 120ms ease; }
        .r770lf-row:hover { background: rgba(255,255,255,0.09); }
        .r770lf-hit { cursor: pointer; }
        .r770lf-row:hover .r770lf-name { color: #FFFFFF !important; }
        .r770lf-row .r770lf-ago { opacity: 1; transition: opacity 120ms ease; }
        .r770lf-row .r770lf-copied { opacity: 0; transition: opacity 120ms ease; }
        .r770lf-row .r770lf-iconbtn { opacity: 0; pointer-events: none; transition: opacity 120ms ease; }
        .r770lf-row:hover .r770lf-ago { opacity: 0; }
        .r770lf-row:hover .r770lf-iconbtn { opacity: 1; pointer-events: auto; }
        .r770lf-row.is-copied { background: rgba(48,209,88,0.16) !important; }
        .r770lf-row.is-copied .r770lf-ago { opacity: 0 !important; }
        .r770lf-row.is-copied .r770lf-iconbtn { opacity: 0 !important; pointer-events: none !important; }
        .r770lf-row.is-copied .r770lf-copied { opacity: 1 !important; }
        .r770lf-row.is-copied .r770lf-name { color: #30D158 !important; }
        .r770lf-iconbtn:hover { color: #FFFFFF !important; background: rgba(255,255,255,0.16) !important; }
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

      {/* 헤더 */}
      <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", height: 22 }}>
        <div className="r770lf-title" onClick={doSync} title="Click to Refresh" style={{ display: "flex", alignItems: "center", cursor: "pointer" }}>
          <span style={{ fontSize: 13, lineHeight: "18px", fontWeight: 600, color: STRONG, letterSpacing: "-0.01em" }}>Recent Files</span>
        </div>
      </div>

      {/* 좌: 최근 저장 파일 · 우: 스크린샷 */}
      <div style={{ position: "relative", zIndex: 1, flex: 1, minHeight: 0, marginTop: 8, display: "flex", alignItems: "stretch", gap: 8, overflow: "hidden" }}>
        {renderCol("Files", fileRows, "No recent files")}
        <div style={{ flex: "0 0 1px", background: "rgba(255,255,255,0.10)", margin: "1px 0" }} />
        {renderCol("Screenshots", shotRows, "No screenshots")}
      </div>
    </div>
  );
};

export const render = (props) => <LiquidFiles {...props} />;
