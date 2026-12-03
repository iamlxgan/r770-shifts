import { run } from "uebersicht";

export const command = `
osascript -l JavaScript -e '
ObjC.import("Foundation");
function fetchStr(url) {
  var nsUrl = $.NSURL.URLWithString(url);
  var data = $.NSData.dataWithContentsOfURL(nsUrl);
  if (!data) return "";
  return $.NSString.alloc.initWithDataEncoding(data, $.NSUTF8StringEncoding).js;
}
var out = [];
try {
  var rss = fetchStr("https://feeds.macrumors.com/MacRumors-All");
  var items = rss.split("<item>").slice(1, 3);
  items.forEach(function(it) {
    var t = (it.match(/<title><!\\[CDATA\\[([\\s\\S]*?)\\]\\]><\\/title>/) || it.match(/<title>([\\s\\S]*?)<\\/title>/) || [])[1] || "";
    var l = (it.match(/<link>([\\s\\S]*?)<\\/link>/) || [])[1] || "";
    t = t.replace(/<[^>]+>/g, "").replace(/\\s+/g, " ").trim();
    if (t && l) out.push({ tag: "APPLE", score: "", title: t, url: l.trim() });
  });
} catch (e) {}
try {
  var idsRaw = fetchStr("https://hacker-news.firebaseio.com/v0/topstories.json");
  var ids = JSON.parse(idsRaw || "[]").slice(0, 3);
  ids.forEach(function(id) {
    var raw = fetchStr("https://hacker-news.firebaseio.com/v0/item/" + id + ".json");
    var obj = JSON.parse(raw || "{}");
    if (obj && obj.title) {
      out.push({
        tag: "HN",
        score: obj.score ? "▲" + obj.score : "",
        title: obj.title,
        url: obj.url || ("https://news.ycombinator.com/item?id=" + id)
      });
    }
  });
} catch (e) {}
JSON.stringify(out);
' 2>/dev/null || echo "[]"
`;

export const refreshFrequency = 900000;

export const className = `
  top: 608px;
  left: 24px;
  width: 368px;
  font-family: "SF Mono", "JetBrains Mono", Menlo, Monaco, "Courier New", monospace;
  color: #c9d1d9;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

function pad(n) {
  return String(n).padStart(2, "0");
}

function getHost(url) {
  try {
    const m = String(url).match(/^https?:\/\/(?:www\.)?([^/?#]+)/i);
    return m ? m[1] : "";
  } catch (e) {
    return "";
  }
}

export const render = ({ output, error }) => {
  let rows = [];
  try {
    rows = JSON.parse((output || "").trim() || "[]");
  } catch (e) {
    rows = [];
  }

  const now = new Date();
  const ts = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

  return (
    <div style={styles.terminal}>
      <div style={styles.scanlines} />

      <div
        style={styles.titleBar}
        title="Open Terminal"
        onClick={() => run('open -a "Terminal"')}
      >
        <div style={styles.dots}>
          <span style={styles.idx}>[02]</span>
          <span style={styles.promptTitle}>
            tech.log <span style={styles.promptSub}>— ~/feeds</span>
          </span>
        </div>

        <div style={styles.rightMeta}>
          <span style={styles.statusCode}>200 OK</span>
          <span
            style={styles.refreshBtn}
            title="Reload feed"
            onClick={(e) => {
              e.stopPropagation();
              run(
                'touch "$HOME/Library/Application Support/Übersicht/widgets/r770-techlog.jsx"'
              );
            }}
          >
            ↻
          </span>
        </div>
      </div>

      <div style={styles.logBody}>
        {rows.length === 0 ? (
          <div style={styles.logRow}>
            <span style={styles.ts}>[{ts}]</span>
            <span style={styles.tagWarn}>[SYNC]</span>
            <span style={styles.msg}>fetching upstream feeds (hn · macrumors)...</span>
          </div>
        ) : (
          rows.slice(0, 5).map((r, i) => {
            const isApple = r.tag === "APPLE";
            const host = getHost(r.url);
            return (
              <div
                key={i}
                style={styles.logRow}
                title={r.url}
                onClick={() => r.url && run(`open "${r.url.replace(/"/g, '\\"')}"`)}
              >
                <span style={isApple ? styles.tagApple : styles.tagHn}>
                  [{r.tag}
                  {r.score ? ` ${r.score}` : ""}]
                </span>
                <span style={styles.msg}>{r.title}</span>
              </div>
            );
          })
        )}

        <div
          style={styles.cursorRow}
          title="Open Terminal"
          onClick={() => run('open -a "Terminal"')}
        >
          <span style={styles.promptUser}>iamlxgan@mac</span>
          <span style={styles.promptSep}>:</span>
          <span style={styles.promptPath}>~/feeds</span>
          <span style={styles.promptDollar}>$</span>
          <span style={styles.cursorBlock}>█</span>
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
    height: "178px",
    borderRadius: "12px",
    padding: "11px 16px 12px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    background:
      "linear-gradient(160deg, rgba(10, 14, 20, 0.78) 0%, rgba(6, 9, 13, 0.84) 100%)",
    backdropFilter: "blur(20px) saturate(140%)",
    WebkitBackdropFilter: "blur(20px) saturate(140%)",
    border: "1px solid rgba(255, 255, 255, 0.14)",
    boxShadow:
      "0 20px 50px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.16)",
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
    cursor: "pointer",
  },
  dots: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
  },
  dot: {
    width: "8px",
    height: "8px",
    borderRadius: "50%",
  },
  idx: {
    fontSize: "10.5px",
    fontWeight: 700,
    color: "#3fb950",
  },
  promptTitle: {
    fontSize: "10.5px",
    fontWeight: 600,
    color: "#e6edf3",
    letterSpacing: "-0.2px",
  },
  promptSub: {
    fontWeight: 400,
    color: "#6e7681",
  },
  rightMeta: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
  },
  statusCode: {
    fontSize: "9.5px",
    fontWeight: 700,
    color: "#3fb950",
    background: "rgba(63, 185, 80, 0.12)",
    border: "1px solid rgba(63, 185, 80, 0.32)",
    padding: "1px 6px",
    borderRadius: "4px",
  },
  refreshBtn: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "18px",
    height: "18px",
    borderRadius: "4px",
    background: "rgba(255, 255, 255, 0.08)",
    color: "#8b949e",
    fontSize: "11px",
    cursor: "pointer",
  },
  logBody: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    flex: 1,
  },
  logRow: {
    display: "flex",
    alignItems: "baseline",
    gap: "7px",
    fontSize: "11px",
    lineHeight: 1.35,
    cursor: "pointer",
    whiteSpace: "nowrap",
    overflow: "hidden",
  },
  ts: {
    color: "#6e7681",
    flexShrink: 0,
  },
  tagApple: {
    color: "#58a6ff",
    fontWeight: 700,
    flexShrink: 0,
  },
  tagHn: {
    color: "#3fb950",
    fontWeight: 700,
    flexShrink: 0,
  },
  tagWarn: {
    color: "#d29922",
    fontWeight: 700,
    flexShrink: 0,
  },
  msg: {
    color: "#e6edf3",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  host: {
    color: "#6e7681",
    fontSize: "10px",
    flexShrink: 0,
  },
  cursorRow: {
    display: "flex",
    alignItems: "center",
    gap: "2px",
    marginTop: "auto",
    paddingTop: "4px",
    fontSize: "10.5px",
    cursor: "pointer",
  },
  promptUser: {
    color: "#3fb950",
    fontWeight: 700,
  },
  promptSep: {
    color: "#8b949e",
  },
  promptPath: {
    color: "#58a6ff",
    fontWeight: 600,
  },
  promptDollar: {
    color: "#8b949e",
    marginLeft: "2px",
    marginRight: "5px",
  },
  cursorBlock: {
    color: "#3fb950",
    fontSize: "10px",
  },
  error: {
    marginTop: "4px",
    fontSize: "9px",
    color: "#ff7b72",
  },
};
