import { run } from "uebersicht";

export const command = `
osascript -l JavaScript -e '
var app = Application("Reminders");
var out = [];
try {
  var lists = app.lists();
  for (var i = 0; i < lists.length; i++) {
    var l = lists[i];
    var lname = l.name();
    var items = l.reminders.whose({ completed: false })();
    for (var j = 0; j < items.length; j++) {
      var r = items[j];
      var d = null;
      try { d = r.dueDate(); } catch (e) {}
      var dueTs = d ? d.getTime() : 9999999999999;
      var dueStr = "";
      if (d) {
        dueStr = String(d.getMonth() + 1).padStart(2, "0") + "/" + String(d.getDate()).padStart(2, "0");
      }
      out.push({
        id: r.id(),
        name: r.name(),
        list: lname,
        dueTs: dueTs,
        dueStr: dueStr
      });
    }
  }
  out.sort(function(a, b) { return a.dueTs - b.dueTs; });
} catch (e) {}
JSON.stringify({ total: out.length, items: out.slice(0, 5) });
' 2>/dev/null || echo '{"total":0,"items":[]}'
`;

export const refreshFrequency = 60000;

export const className = `
  top: 608px;
  left: 404px;
  width: 368px;
  font-family: "SF Mono", "JetBrains Mono", Menlo, Monaco, "Courier New", monospace;
  color: #c9d1d9;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

function completeReminder(id) {
  const safeId = String(id).replace(/'/g, "'\\''");
  const script = `osascript -l JavaScript -e 'var app = Application("Reminders"); var r = app.reminders.byId("${safeId}"); r.completed = true;' 2>/dev/null; touch "$HOME/Library/Application Support/Übersicht/widgets/r770-reminders.jsx"`;
  run(script);
}

function addReminder() {
  const script = `osascript -e 'tell application "System Events"' -e 'activate' -e 'set t to text returned of (display dialog "새 미리알림 (To Do)" default answer "" with title "Reminders" buttons {"취소", "추가"} default button "추가")' -e 'end tell' -e 'if t is not "" then' -e 'tell application "Reminders"' -e 'try' -e 'tell list "To Do" to make new reminder with properties {name:t}' -e 'on error' -e 'try' -e 'tell default list to make new reminder with properties {name:t}' -e 'on error' -e 'tell list 1 to make new reminder with properties {name:t}' -e 'end try' -e 'end try' -e 'end tell' -e 'end if' 2>/dev/null && sleep 0.3 && touch "$HOME/Library/Application Support/Übersicht/widgets/r770-reminders.jsx"`;
  run(script);
}

export const render = ({ output, error }) => {
  let data = { total: 0, items: [] };
  try {
    data = JSON.parse((output || "").trim() || '{"total":0,"items":[]}');
  } catch (e) {
    data = { total: 0, items: [] };
  }

  const items = data.items || [];
  const total = data.total || 0;
  const nowTs = Date.now();

  return (
    <div style={styles.terminal}>
      <div style={styles.scanlines} />

      <div
        style={styles.titleBar}
        title="Open Reminders"
        onClick={() => run('open -a "Reminders"')}
      >
        <div style={styles.dots}>
          <span style={styles.idx}>[03]</span>
          <span style={styles.promptTitle}>
            reminders <span style={styles.promptSub}>— ~/todo</span>
          </span>
        </div>

        <div style={styles.rightMeta}>
          <span style={styles.statusCode}>{total} OPEN</span>
          <span
            style={styles.refreshBtn}
            title="Reload reminders"
            onClick={(e) => {
              e.stopPropagation();
              run(
                'touch "$HOME/Library/Application Support/Übersicht/widgets/r770-reminders.jsx"'
              );
            }}
          >
            ↻
          </span>
        </div>
      </div>

      <div style={styles.logBody}>
        {items.length === 0 ? (
          <div style={styles.logRow}>
            <span style={styles.tagDone}>[OK]</span>
            <span style={styles.msgMuted}>all tasks completed (0 pending)</span>
          </div>
        ) : (
          items.map((r, i) => {
            const isOverdue = r.dueTs < nowTs;
            return (
              <div
                key={r.id || i}
                style={styles.logRow}
                title="클릭하면 완료 처리"
                onClick={() => r.id && completeReminder(r.id)}
              >
                <span style={styles.checkbox}>[ ]</span>
                <span style={styles.msg}>{r.name}</span>
                {r.dueStr ? (
                  <span style={isOverdue ? styles.dueOver : styles.due}>
                    {r.dueStr}
                  </span>
                ) : (
                  <span style={styles.listTag}>{r.list}</span>
                )}
              </div>
            );
          })
        )}

        <div
          style={styles.cursorRow}
          title="클릭하여 새 미리알림 추가"
          onClick={(e) => {
            e.stopPropagation();
            addReminder();
          }}
        >
          <span style={styles.promptUser}>iamlxgan@mac</span>
          <span style={styles.promptSep}>:</span>
          <span style={styles.promptPath}>~/todo</span>
          <span style={styles.promptDollar}>$</span>
          <span style={styles.addHint}>+ add</span>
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
    border: "1px solid rgba(255, 255, 255, 0.18)",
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
  addHint: {
    color: "#6e7681",
    fontSize: "10px",
    marginRight: "4px",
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
  checkbox: {
    color: "#3fb950",
    fontWeight: 700,
    flexShrink: 0,
  },
  tagDone: {
    color: "#3fb950",
    fontWeight: 700,
    flexShrink: 0,
  },
  msg: {
    color: "#e6edf3",
    overflow: "hidden",
    textOverflow: "ellipsis",
    flex: 1,
    minWidth: 0,
  },
  msgMuted: {
    color: "#8b949e",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  due: {
    color: "#8b949e",
    fontSize: "10px",
    fontWeight: 600,
    flexShrink: 0,
  },
  dueOver: {
    color: "#ff7b72",
    fontSize: "10px",
    fontWeight: 700,
    flexShrink: 0,
  },
  listTag: {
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
    marginRight: "5px",
  },
  cursorBlock: {
    color: "#3fb950",
    fontSize: "10px",
    lineHeight: 1,
  },
  error: {
    marginTop: "6px",
    fontSize: "10px",
    color: "#ff7b72",
  },
};
