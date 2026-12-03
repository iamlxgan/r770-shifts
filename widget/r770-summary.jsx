import { run } from "uebersicht";

const FAMILY_EP = "https://textdb.dev/api/data/3fb19d8e-6756-4655-9827-39c0c27c7da9";

export const command = `
FAM_LOCAL=""
if [ -f "$HOME/Library/Application Support/Übersicht/family.json" ]; then
  FAM_LOCAL=$(cat "$HOME/Library/Application Support/Übersicht/family.json")
fi
FAM_REMOTE=$(curl -s --max-time 6 "${FAMILY_EP}" || echo "{}")
echo "$FAM_LOCAL"
echo "===FAM_SPLIT==="
echo "$FAM_REMOTE"
`;

export const refreshFrequency = 1800000;

export const className = `
  top: 400px;
  left: 786px;
  width: 218px;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Apple SD Gothic Neo", sans-serif;
  color: #ffffff;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

function safeParse(str) {
  try {
    return str && str.trim() ? JSON.parse(str) : null;
  } catch (e) {
    return null;
  }
}

function pad(n) {
  return String(n).padStart(2, "0");
}

function daysBetween(aStr, bStr) {
  const [ay, am, ad] = aStr.split("-").map(Number);
  const [by, bm, bd] = bStr.split("-").map(Number);
  const a = new Date(ay, am - 1, ad).getTime();
  const b = new Date(by, bm - 1, bd).getTime();
  return Math.round((b - a) / 86400000);
}

const CAT_META = [
  { key: "family", label: "가족", color: "#FFD60A" },
  { key: "personal", label: "개인", color: "#FF5E6C" },
  { key: "work", label: "회사", color: "#60B5FF" },
  { key: "blog", label: "블로그", color: "#FF9500" },
];

export const render = ({ output, error }) => {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const todayStr = `${y}-${pad(m)}-${pad(now.getDate())}`;
  const monthPrefix = `${y}-${pad(m)}`;

  const parts = (output || "").split("===FAM_SPLIT===");
  const localRaw = safeParse(parts[0]);
  const remoteRaw = safeParse(parts[1]);

  let events = [];
  if (Array.isArray(localRaw)) {
    const remoteEvents = Array.isArray(remoteRaw)
      ? remoteRaw
      : (remoteRaw && remoteRaw.events) || [];
    const remoteBlogs = remoteEvents.filter((e) => e && e.type === "blog");
    events = localRaw.concat(remoteBlogs);
  } else if (remoteRaw) {
    events = Array.isArray(remoteRaw) ? remoteRaw : remoteRaw.events || [];
  }

  // Filter upcoming events in this month (end >= todayStr and overlaps this month)
  const remaining = events
    .filter((ev) => {
      if (!ev || !ev.start) return false;
      const end = ev.end || ev.start;
      const inMonth =
        ev.start.startsWith(monthPrefix) || end.startsWith(monthPrefix);
      return inMonth && end >= todayStr;
    })
    .sort((a, b) => a.start.localeCompare(b.start));

  const counts = { family: 0, personal: 0, work: 0, blog: 0 };
  remaining.forEach((ev) => {
    const t = ev.type || "family";
    if (counts[t] !== undefined) counts[t] += 1;
    else counts.family += 1;
  });

  const nextEv = remaining[0] || null;
  let nextLabel = "남은 일정이 없어요";
  let nextColor = "rgba(255, 255, 255, 0.35)";
  let nextDday = "";
  if (nextEv) {
    const d = daysBetween(todayStr, nextEv.start);
    nextDday = d <= 0 ? "오늘" : `D-${d}`;
    nextLabel = nextEv.title || "일정";
    const found = CAT_META.find((c) => c.key === (nextEv.type || "family"));
    if (found) nextColor = found.color;
  }

  return (
    <div
      style={styles.glass}
      title="Open Calendar"
      onClick={() => run('open -a "Calendar"')}
    >
      <div style={styles.specular} />

      <div style={styles.header}>
        <span style={styles.title}>{m}월 남은 일정</span>
        <span
          style={styles.refreshBtn}
          title="Refresh"
          onClick={(e) => {
            e.stopPropagation();
            run(
              'bash "$HOME/Library/Application Support/Übersicht/sync-cal.sh" >/dev/null 2>&1; touch "$HOME/Library/Application Support/Übersicht/widgets/r770-summary.jsx"'
            );
          }}
        >
          ↻
        </span>
      </div>

      <div style={styles.body}>
        <div style={styles.bigBox}>
          <span style={styles.bigNum}>{remaining.length}</span>
          <span style={styles.bigUnit}>건</span>
        </div>

        <div style={styles.catCol}>
          {CAT_META.map((c) => {
            const cnt = counts[c.key];
            return (
              <div key={c.key} style={styles.catRow}>
                <span
                  style={{
                    ...styles.catDot,
                    background: c.color,
                    opacity: cnt > 0 ? 1 : 0.35,
                  }}
                />
                <span
                  style={{
                    ...styles.catLabel,
                    opacity: cnt > 0 ? 0.92 : 0.45,
                  }}
                >
                  {c.label}
                </span>
                <span
                  style={{
                    ...styles.catCount,
                    opacity: cnt > 0 ? 1 : 0.4,
                  }}
                >
                  {cnt}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div style={styles.nextRow}>
        <span style={{ ...styles.nextBar, background: nextColor }} />
        {nextDday && <span style={styles.nextDday}>{nextDday}</span>}
        <span style={styles.nextTitle}>{nextLabel}</span>
      </div>

      {error && <div style={styles.error}>{String(error)}</div>}
    </div>
  );
};

const styles = {
  glass: {
    position: "relative",
    overflow: "hidden",
    borderRadius: "24px",
    padding: "14px 16px 14px",
    minHeight: "126px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    background:
      "linear-gradient(155deg, rgba(28, 34, 46, 0.46) 0%, rgba(20, 24, 34, 0.40) 100%)",
    backdropFilter: "blur(20px) saturate(160%)",
    WebkitBackdropFilter: "blur(20px) saturate(160%)",
    border: "1px solid rgba(255, 255, 255, 0.34)",
    boxShadow:
      "0 20px 50px rgba(0, 0, 0, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.46)",
    textShadow: "0 1px 3px rgba(0, 0, 0, 0.45)",
    cursor: "pointer",
  },
  specular: {
    position: "absolute",
    top: 0,
    left: "18px",
    right: "55%",
    height: "1.5px",
    background:
      "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.72) 50%, rgba(255,255,255,0) 100%)",
    pointerEvents: "none",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "6px",
  },
  title: {
    fontSize: "12px",
    fontWeight: 700,
    letterSpacing: "-0.2px",
    color: "rgba(255, 255, 255, 0.88)",
  },
  refreshBtn: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "18px",
    height: "18px",
    borderRadius: "50%",
    background: "rgba(255, 255, 255, 0.12)",
    color: "rgba(255, 255, 255, 0.86)",
    fontSize: "11px",
    fontWeight: 700,
    cursor: "pointer",
  },
  body: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    padding: "2px 0 6px",
  },
  bigBox: {
    display: "flex",
    alignItems: "baseline",
    gap: "3px",
    paddingLeft: "2px",
  },
  bigNum: {
    fontSize: "40px",
    fontWeight: 700,
    lineHeight: 1,
    letterSpacing: "-1.5px",
    color: "#ffffff",
  },
  bigUnit: {
    fontSize: "12px",
    fontWeight: 600,
    color: "rgba(255, 255, 255, 0.65)",
  },
  catCol: {
    display: "flex",
    flexDirection: "column",
    gap: "3px",
    minWidth: "82px",
  },
  catRow: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    fontSize: "10.5px",
  },
  catDot: {
    width: "6.5px",
    height: "6.5px",
    borderRadius: "50%",
    flexShrink: 0,
  },
  catLabel: {
    color: "#ffffff",
    fontWeight: 500,
    flex: 1,
  },
  catCount: {
    color: "#ffffff",
    fontWeight: 700,
  },
  nextRow: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
    paddingTop: "8px",
    borderTop: "1px solid rgba(255, 255, 255, 0.12)",
    fontSize: "10.5px",
  },
  nextBar: {
    width: "3px",
    height: "11px",
    borderRadius: "2px",
    flexShrink: 0,
  },
  nextDday: {
    fontWeight: 700,
    color: "rgba(255, 255, 255, 0.92)",
    flexShrink: 0,
  },
  nextTitle: {
    color: "rgba(255, 255, 255, 0.78)",
    fontWeight: 500,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  error: {
    marginTop: "4px",
    fontSize: "9px",
    color: "#ff8a80",
  },
};
