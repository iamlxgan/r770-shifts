import { React, run } from "uebersicht";

/* ══════════════════════════════════════════════════════════════════════
   r770 — TILE / todo   320 × 250   (cal 바로 오른쪽: left 498, top 24)
   미리알림 To Do · To Do Personal 목록 + 클릭 완료 체크
   ══════════════════════════════════════════════════════════════════════ */

export const command = `
osascript -l JavaScript -e '
var app = Application("Reminders");
var out = [];
try {
  var lists = app.lists();
  for (var i = 0; i < lists.length; i++) {
    var l = lists[i];
    var lname = l.name();
    if (lname !== "To Do" && lname !== "To Do Personal") continue;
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
JSON.stringify({ total: out.length, items: out.slice(0, 20) });
' 2>/dev/null || echo '{"total":0,"items":[]}'
`;

export const refreshFrequency = 45000;

export const className = `
  top: 24px;
  left: 498px;
  width: 320px;
  height: 250px;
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

const escSingle = (s) => String(s || "").replace(/'/g, "'\\''");

const TileTodo = (props) => {
  const [syncFlash, setSyncFlash] = React.useState(false);
  const [filter, setFilter] = React.useState("all"); // all | personal | family
  const [doneIds, setDoneIds] = React.useState({});

  React.useEffect(() => {
    if (!syncFlash) return;
    const t = setTimeout(() => setSyncFlash(false), 320);
    return () => clearTimeout(t);
  }, [syncFlash]);

  const data = React.useMemo(() => {
    try {
      const j = JSON.parse(String(props.output || "").trim() || '{"total":0,"items":[]}');
      return { total: j.total || 0, items: Array.isArray(j.items) ? j.items : [] };
    } catch (e) {
      return { total: 0, items: [] };
    }
  }, [props.output]);

  const filtered = React.useMemo(() => {
    return data.items
      .filter((it) => !doneIds[it.id])
      .filter((it) => {
        if (filter === "personal") return it.list === "To Do Personal";
        if (filter === "family") return it.list === "To Do";
        return true;
      })
      .slice(0, 8);
  }, [data.items, filter, doneIds]);

  const doSync = () => {
    setSyncFlash(true);
    const cmd =
      'osascript -e \'tell application id "tracesOf.Uebersicht" to refresh\' 2>/dev/null || ' +
      'osascript -e \'tell application "Übersicht" to refresh\' 2>/dev/null';
    try {
      Promise.resolve().then(() => run(cmd)).catch(() => {});
    } catch (e) {}
  };

  const toggleDone = (id) => {
    setDoneIds((prev) => ({ ...prev, [id]: true }));
    const safe = escSingle(id).replace(/"/g, '\\"');
    const cmd =
      `osascript -l JavaScript -e 'var app = Application("Reminders"); var r = app.reminders.byId("${safe}"); r.completed = true;' 2>/dev/null; ` +
      `osascript -e 'tell application id "tracesOf.Uebersicht" to refresh' 2>/dev/null`;
    try {
      Promise.resolve().then(() => run(cmd)).catch(() => {});
    } catch (e) {}
  };

  const openReminders = () => {
    try {
      Promise.resolve().then(() => run('open -a "Reminders" 2>/dev/null')).catch(() => {});
    } catch (e) {}
  };

  const cycleFilter = (e) => {
    e.stopPropagation();
    setFilter((f) => (f === "all" ? "personal" : f === "personal" ? "family" : "all"));
  };

  const nowTs = Date.now();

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
        .r770td-sync:hover { color: #ffffff !important; }
        .r770td-open { cursor: pointer; }
        .r770td-open:hover { color: #ffffff !important; }
        .r770td-mode { cursor: pointer; transition: color 120ms ease, border-color 120ms ease; }
        .r770td-mode:hover { color: #ffffff !important; border-color: rgba(255,255,255,0.28) !important; }
        .r770td-row { cursor: pointer; border-radius: 5px; transition: background 120ms ease; }
        .r770td-row:hover { background: rgba(255,255,255,0.045); }
        .r770td-row:hover .r770td-box { border-color: #4ade80 !important; color: #4ade80 !important; }
      `}</style>

      {/* 오른쪽 위 모서리 : ● sync */}
      <span
        onClick={doSync}
        title="새로고침"
        className="r770td-sync"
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
        <span style={{ fontSize: 10, color: GRAY, letterSpacing: 0.2 }}>todo</span>
        <span
          onClick={openReminders}
          className="r770td-open"
          title="미리알림 열기"
          style={{ fontSize: 12, color: STRONG, letterSpacing: 1, fontWeight: 600 }}
        >
          REMINDERS
        </span>
        <span
          onClick={cycleFilter}
          className="r770td-mode"
          title="목록 전환 (all / personal / family)"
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
          {filter}
        </span>
        <span style={{ marginLeft: "auto", fontSize: 10, color: DIM, fontVariantNumeric: "tabular-nums" }}>
          {`${Math.max(0, data.total - Object.keys(doneIds).length)}`}
        </span>
      </div>

      {/* 목록 */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          gap: 3,
          marginTop: 10,
          paddingTop: 8,
          borderTop: "1px solid rgba(255,255,255,0.06)",
          overflow: "hidden",
        }}
      >
        {filtered.length === 0 ? (
          <div style={{ fontSize: 10.5, color: DIM, marginTop: 4 }}>no open tasks</div>
        ) : (
          filtered.map((it) => {
            const overdue = it.dueTs < nowTs;
            const isPersonal = it.list === "To Do Personal";
            return (
              <div
                key={it.id}
                onClick={() => toggleDone(it.id)}
                className="r770td-row"
                title="클릭하면 완료 처리됩니다"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 7,
                  padding: "2.5px 4px",
                  minWidth: 0,
                }}
              >
                <span
                  className="r770td-box"
                  style={{
                    flex: "0 0 auto",
                    width: 10,
                    height: 10,
                    borderRadius: 2.5,
                    border: `1px solid ${isPersonal ? "rgba(103,232,249,0.45)" : "rgba(255,255,255,0.22)"}`,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 8,
                    color: "transparent",
                  }}
                >
                  ✓
                </span>
                <span
                  style={{
                    flex: 1,
                    minWidth: 0,
                    fontSize: 9.8,
                    lineHeight: "14px",
                    color: TITLE,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    transform: "translateY(1.2px)",
                  }}
                >
                  {it.name}
                </span>
                {it.dueStr ? (
                  <span
                    style={{
                      flex: "0 0 auto",
                      fontSize: 9.5,
                      color: overdue ? WARN : META,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {it.dueStr}
                  </span>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export const render = (props) => <TileTodo {...props} />;
