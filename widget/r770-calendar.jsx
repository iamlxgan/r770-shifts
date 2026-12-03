import { run } from "uebersicht";

export const command = `sh -c '
S=$(curl -sf -m 4 "https://textdb.dev/api/data/4d0e3219-99c9-44c5-b3db-1ef72b88de12" || echo "{}")
LOCAL_F="$HOME/Library/Application Support/Übersicht/family.json"
if [ -f "$LOCAL_F" ]; then
  F=$(cat "$LOCAL_F")
else
  F=$(curl -sf -m 4 "https://textdb.dev/api/data/3fb19d8e-6756-4655-9827-39c0c27c7da9" || echo "{}")
fi
W=$(curl -sf -m 3 "https://wttr.in/Hanam?m&format=%t|%C" 2>/dev/null || echo "")
W_ESC=$(printf "%s" "$W" | sed "s/\\\"/\\\\\\\"/g")
printf "{\\"shiftsData\\":%s,\\"familyData\\":%s,\\"weather\\":\\"%s\\"}" "$S" "$F" "$W_ESC"
'`;

export const refreshFrequency = 1800000; // 30분마다 갱신

export const className = `
  top: 24px;
  left: 24px;
  width: 548px;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Apple SD Gothic Neo", sans-serif;
  color: #ffffff;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

const DAYS_KO = ["월", "화", "수", "목", "금", "토", "일"];
const WEEK_FULL = ["일", "월", "화", "수", "목", "금", "토"];

function pad(n) {
  return String(n).padStart(2, "0");
}

function fmtKey(y, m, d) {
  return `${y}-${pad(m + 1)}-${pad(d)}`;
}

function workTimeOnly(entry) {
  if (!entry || entry.type !== "work" || !entry.start) return null;
  return entry.start.replace(":", "");
}

function toMinutes(entry) {
  if (!entry || entry.type !== "work" || !entry.start) return null;
  const parts = entry.start.split(":");
  if (parts.length < 2) return null;
  return Number(parts[0]) * 60 + Number(parts[1]);
}

function parseWeatherKo(raw) {
  if (!raw || raw.indexOf("|") === -1) return "";
  const parts = raw.split("|");
  const temp = (parts[0] || "").replace("+", "").replace("C", "").trim();
  const cond = (parts[1] || "").toLowerCase();
  let ko = "맑음";
  if (cond.indexOf("rain") !== -1 || cond.indexOf("drizzle") !== -1 || cond.indexOf("shower") !== -1) {
    ko = "비";
  } else if (cond.indexOf("snow") !== -1 || cond.indexOf("sleet") !== -1) {
    ko = "눈";
  } else if (cond.indexOf("thunder") !== -1) {
    ko = "뇌우";
  } else if (cond.indexOf("cloud") !== -1 || cond.indexOf("overcast") !== -1 || cond.indexOf("fog") !== -1 || cond.indexOf("mist") !== -1) {
    ko = "흐림";
  }
  return temp ? `하남 ${temp} · ${ko}` : "";
}

function diffDays(fromKey, toKey) {
  const a = new Date(fromKey + "T00:00:00");
  const b = new Date(toKey + "T00:00:00");
  return Math.round((b - a) / 86400000);
}

export const render = ({ output, error }) => {
  let shifts = {};
  let familyEvents = [];
  let weatherRaw = "";

  try {
    const parsed = JSON.parse(output || "{}");
    shifts = (parsed && parsed.shiftsData && parsed.shiftsData.shifts) || {};
    familyEvents = (parsed && parsed.familyData && parsed.familyData.events) || [];
    weatherRaw = (parsed && parsed.weather) || "";
  } catch (e) {}

  const loganShifts = shifts.logan || {};
  const lillyShifts = shifts.lilly || {};
  const weatherLabel = parseWeatherKo(weatherRaw);

  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const todayDate = now.getDate();
  const todayKey = fmtKey(year, month, todayDate);
  const todayDow = WEEK_FULL[now.getDay()];

  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const familyByDay = {};
  familyEvents.forEach((ev) => {
    if (!ev.start) return;
    const endStr = ev.end || ev.start;
    const s = new Date(ev.start + "T00:00:00");
    const e = new Date(endStr + "T00:00:00");
    for (let cur = new Date(s); cur <= e; cur.setDate(cur.getDate() + 1)) {
      const k = fmtKey(cur.getFullYear(), cur.getMonth(), cur.getDate());
      const isStart = k === ev.start;
      const isEnd = k === endStr;
      let spanType = "mid";
      if (isStart && isEnd) spanType = "single";
      else if (isStart) spanType = "start";
      else if (isEnd) spanType = "end";
      familyByDay[k] = { ev, spanType };
    }
  });

  const upcomingFamily = familyEvents
    .filter((ev) => (ev.end || ev.start) >= todayKey)
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 3);

  // 25일 이후 다음 달 첫 주 미리보기
  let nextMonthPreview = "";
  if (todayDate >= 25) {
    const nm = month === 11 ? 0 : month + 1;
    const ny = month === 11 ? year + 1 : year;
    const items = [];
    for (let d = 1; d <= 7; d++) {
      const k = fmtKey(ny, nm, d);
      const fam = familyByDay[k];
      const l = workTimeOnly(loganShifts[k]);
      const r = workTimeOnly(lillyShifts[k]);
      if (fam && fam.spanType !== "mid") {
        items.push(`${nm + 1}/${d} ${fam.ev.title}`);
      } else if (l || r) {
        items.push(`${nm + 1}/${d} ${l || "휴"}/${r || "휴"}`);
      }
      if (items.length >= 2) break;
    }
    if (items.length > 0) {
      nextMonthPreview = `${nm + 1}월 첫 주: ${items.join(" · ")}`;
    }
  }

  return (
    <div style={styles.glass}>
      {/* 유리 반사광 하이라이트 */}
      <div style={styles.specular} />

      {/* 헤더 */}
      <div style={styles.header}>
        <div style={styles.titleWrap}>
          <span
            style={styles.monthTitle}
            title="클릭하여 My Shift 열기"
            onClick={() =>
              run('open "https://iamlxgan.github.io/r770-shifts/?my=logan"')
            }
          >
            {month + 1}월
          </span>
          <span style={styles.yearSub}>{year}</span>
          <span style={styles.todayPill}>
            오늘 {month + 1}/{todayDate}({todayDow})
          </span>
        </div>

        <div style={styles.rightMeta}>
          {weatherLabel && <span style={styles.weatherText}>{weatherLabel}</span>}
          <div style={styles.legend}>
            <span style={styles.legendItem}>
              <span style={{ ...styles.legendDot, background: "#3B9EFF" }} />
              로건
            </span>
            <span style={styles.legendItem}>
              <span style={{ ...styles.legendDot, background: "#FF5E7E" }} />
              릴리
            </span>
            <span style={styles.legendItem}>
              <span style={{ ...styles.legendDot, background: "#30D158" }} />
              휴무
            </span>
            <span style={styles.legendItem}>
              <span style={{ ...styles.legendLine, background: "#FFB340" }} />
              가족
            </span>
          </div>
        </div>
      </div>

      {/* 요일 (월~일) */}
      <div style={styles.weekRow}>
        {DAYS_KO.map((day, idx) => (
          <div
            key={day}
            style={{
              ...styles.weekDay,
              color:
                idx === 5
                  ? "rgba(130, 195, 255, 0.90)"
                  : idx === 6
                  ? "rgba(255, 145, 155, 0.90)"
                  : "rgba(255, 255, 255, 0.68)",
            }}
          >
            {day}
          </div>
        ))}
      </div>

      {/* 날짜 그리드 */}
      <div style={styles.grid}>
        {cells.map((day, idx) => {
          if (!day) return <div key={`e-${idx}`} style={styles.cell} />;

          const key = fmtKey(year, month, day);
          const isToday = key === todayKey;
          const isPast = key < todayKey;
          const colIdx = idx % 7;

          const loganTxt = workTimeOnly(loganShifts[key]);
          const lillyTxt = workTimeOnly(lillyShifts[key]);
          const fam = familyByDay[key];

          // 둘 다 출근도 가족 일정도 없는 날 = 공동 휴무
          const isJointOff = !loganTxt && !lillyTxt && !fam;

          // 출근 시간 2시간(120분) 이상 차이
          const lMin = toMinutes(loganShifts[key]);
          const rMin = toMinutes(lillyShifts[key]);
          const bigGap = lMin !== null && rMin !== null && Math.abs(lMin - rMin) >= 120;

          let spanStyle = null;
          if (fam) {
            const st = fam.spanType;
            const roundLeft = st === "single" || st === "start" || colIdx === 0;
            const roundRight = st === "single" || st === "end" || colIdx === 6;
            spanStyle = {
              height: "3px",
              background: "#FFB340",
              marginLeft: roundLeft ? "6px" : "0px",
              marginRight: roundRight ? "6px" : "0px",
              borderTopLeftRadius: roundLeft ? "2px" : "0px",
              borderBottomLeftRadius: roundLeft ? "2px" : "0px",
              borderTopRightRadius: roundRight ? "2px" : "0px",
              borderBottomRightRadius: roundRight ? "2px" : "0px",
              alignSelf: "stretch",
            };
          }

          return (
            <div
              key={key}
              style={{
                ...styles.cell,
                ...(isPast ? { opacity: 0.42 } : {}),
              }}
            >
              <div style={styles.dayWrap}>
                <span
                  style={{
                    ...styles.dayNum,
                    ...(isToday ? styles.todayCircle : {}),
                    ...(!isToday && colIdx === 5
                      ? { color: "rgba(155, 210, 255, 0.95)" }
                      : {}),
                    ...(!isToday && colIdx === 6
                      ? { color: "rgba(255, 160, 170, 0.95)" }
                      : {}),
                  }}
                >
                  {day}
                </span>
              </div>

              <div style={styles.shiftSlot}>
                {(loganTxt || lillyTxt) ? (
                  <div style={styles.shiftLine}>
                    {loganTxt && (
                      <span
                        style={{
                          ...styles.shiftItem,
                          ...(bigGap ? { color: "#FFD280", fontWeight: 700 } : {}),
                        }}
                      >
                        <span style={{ ...styles.sDot, background: "#3B9EFF" }} />
                        {loganTxt}
                      </span>
                    )}
                    {lillyTxt && (
                      <span
                        style={{
                          ...styles.shiftItem,
                          ...(bigGap ? { color: "#FFD280", fontWeight: 700 } : {}),
                        }}
                      >
                        <span style={{ ...styles.sDot, background: "#FF5E7E" }} />
                        {lillyTxt}
                      </span>
                    )}
                  </div>
                ) : isJointOff ? (
                  <span style={styles.offDot} />
                ) : null}
              </div>

              <div style={styles.familySlot}>
                {spanStyle && <div style={spanStyle} />}
              </div>
            </div>
          );
        })}
      </div>

      {/* 하단 가족 일정 + D-Day + 다음 달 예고 */}
      {(upcomingFamily.length > 0 || nextMonthPreview) && (
        <div style={styles.footer}>
          {upcomingFamily.map((ev, i) => {
            const s = ev.start.split("-");
            const e = (ev.end || ev.start).split("-");
            const range =
              ev.start === ev.end || !ev.end
                ? `${Number(s[1])}/${Number(s[2])}`
                : `${Number(s[1])}/${Number(s[2])}–${Number(e[2])}`;
            const dLeft = diffDays(todayKey, ev.start);
            const dLabel = dLeft > 0 ? `D-${dLeft}` : dLeft === 0 ? "D-Day" : "진행중";
            return (
              <div key={i} style={styles.footerRow}>
                <span style={styles.footerBar} />
                <span style={styles.footerDate}>{range}</span>
                <span style={styles.footerTitle}>{ev.title}</span>
                <span style={styles.dDay}>{dLabel}</span>
              </div>
            );
          })}
          {nextMonthPreview && (
            <div style={styles.nextMonthNote}>{nextMonthPreview}</div>
          )}
        </div>
      )}

      {error && <div style={styles.error}>{String(error)}</div>}
    </div>
  );
};

const styles = {
  glass: {
    position: "relative",
    overflow: "hidden",
    borderRadius: "24px",
    padding: "16px 20px 14px",
    background:
      "linear-gradient(155deg, rgba(255, 255, 255, 0.22) 0%, rgba(38, 44, 58, 0.26) 100%)",
    backdropFilter: "blur(44px) saturate(190%)",
    WebkitBackdropFilter: "blur(44px) saturate(190%)",
    border: "1px solid rgba(255, 255, 255, 0.36)",
    boxShadow:
      "0 20px 50px rgba(0, 0, 0, 0.20), inset 0 1px 0 rgba(255, 255, 255, 0.50)",
    textShadow: "0 1px 2px rgba(0, 0, 0, 0.28)",
  },
  specular: {
    position: "absolute",
    top: 0,
    left: "20px",
    right: "60%",
    height: "1.5px",
    background:
      "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.72) 50%, rgba(255,255,255,0) 100%)",
    pointerEvents: "none",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "10px",
    padding: "0 4px",
  },
  titleWrap: {
    display: "flex",
    alignItems: "center",
    gap: "7px",
  },
  monthTitle: {
    fontSize: "19px",
    fontWeight: 700,
    letterSpacing: "-0.4px",
    color: "#ffffff",
    cursor: "pointer",
  },
  yearSub: {
    fontSize: "12px",
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.55)",
  },
  todayPill: {
    fontSize: "10px",
    fontWeight: 600,
    color: "rgba(255, 255, 255, 0.88)",
    background: "rgba(255, 255, 255, 0.14)",
    padding: "2px 7px",
    borderRadius: "999px",
  },
  rightMeta: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: "3px",
  },
  weatherText: {
    fontSize: "10.5px",
    fontWeight: 600,
    color: "rgba(255, 255, 255, 0.88)",
  },
  legend: {
    display: "flex",
    alignItems: "center",
    gap: "9px",
  },
  legendItem: {
    display: "inline-flex",
    alignItems: "center",
    gap: "3.5px",
    fontSize: "9.5px",
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.78)",
  },
  legendDot: {
    width: "5px",
    height: "5px",
    borderRadius: "50%",
    display: "inline-block",
  },
  legendLine: {
    width: "9px",
    height: "3px",
    borderRadius: "2px",
    display: "inline-block",
  },
  weekRow: {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    marginBottom: "4px",
  },
  weekDay: {
    textAlign: "center",
    fontSize: "10px",
    fontWeight: 600,
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    rowGap: "2px",
    columnGap: "0px",
  },
  cell: {
    height: "38px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: "2px",
    paddingBottom: "2px",
    boxSizing: "border-box",
    overflow: "hidden",
  },
  dayWrap: {
    height: "18px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  dayNum: {
    fontSize: "11.5px",
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.94)",
    lineHeight: "18px",
  },
  todayCircle: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "18px",
    height: "18px",
    borderRadius: "50%",
    background: "#FF3B30",
    color: "#ffffff",
    fontSize: "10.5px",
    fontWeight: 700,
  },
  shiftSlot: {
    height: "11px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  shiftLine: {
    display: "flex",
    alignItems: "center",
    gap: "4px",
    whiteSpace: "nowrap",
  },
  shiftItem: {
    display: "inline-flex",
    alignItems: "center",
    gap: "2px",
    fontSize: "9px",
    fontWeight: 500,
    color: "rgba(255, 255, 255, 0.88)",
    letterSpacing: "-0.3px",
  },
  sDot: {
    width: "4px",
    height: "4px",
    borderRadius: "50%",
    flexShrink: 0,
  },
  offDot: {
    width: "4px",
    height: "4px",
    borderRadius: "50%",
    background: "rgba(48, 209, 88, 0.85)",
  },
  familySlot: {
    height: "4px",
    width: "100%",
    display: "flex",
    alignItems: "center",
  },
  footer: {
    marginTop: "10px",
    paddingTop: "8px",
    borderTop: "1px solid rgba(255, 255, 255, 0.16)",
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "12px",
    paddingLeft: "4px",
    paddingRight: "4px",
  },
  footerRow: {
    display: "inline-flex",
    alignItems: "center",
    gap: "5px",
    fontSize: "11px",
  },
  footerBar: {
    width: "8px",
    height: "3px",
    borderRadius: "2px",
    background: "#FFB340",
    flexShrink: 0,
  },
  footerDate: {
    color: "#FFD280",
    fontWeight: 600,
  },
  footerTitle: {
    color: "rgba(255, 255, 255, 0.94)",
    fontWeight: 500,
  },
  dDay: {
    fontSize: "9.5px",
    fontWeight: 700,
    color: "#111111",
    background: "#FFD280",
    padding: "0.5px 5px",
    borderRadius: "999px",
    textShadow: "none",
  },
  nextMonthNote: {
    width: "100%",
    fontSize: "10px",
    color: "rgba(255, 255, 255, 0.68)",
  },
  error: {
    marginTop: "6px",
    fontSize: "9px",
    color: "#ff8a80",
  },
};
