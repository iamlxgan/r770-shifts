import { run } from "uebersicht";

export const command = `sh -c '
S=$(curl -sf -m 4 "https://textdb.dev/api/data/4d0e3219-99c9-44c5-b3db-1ef72b88de12" || echo "{}")
F_REMOTE=$(curl -sf -m 4 "https://textdb.dev/api/data/3fb19d8e-6756-4655-9827-39c0c27c7da9" || echo "{}")
LOCAL_F="$HOME/Library/Application Support/Übersicht/family.json"
if [ -f "$LOCAL_F" ]; then
  F_LOCAL=$(cat "$LOCAL_F")
else
  F_LOCAL="{}"
fi
W=$(curl -sf -m 3 "https://wttr.in/Hanam?m&format=%t|%C" 2>/dev/null || echo "")
W_ESC=$(printf "%s" "$W" | sed "s/\\\"/\\\\\\\"/g")
OFF=$(cat /tmp/r770-cal-offset 2>/dev/null || echo "0")
printf "{\\"shiftsData\\":%s,\\"familyData\\":%s,\\"localFamilyData\\":%s,\\"weather\\":\\"%s\\",\\"monthOffset\\":%s}" "$S" "$F_REMOTE" "$F_LOCAL" "$W_ESC" "$OFF"
'`;

export const refreshFrequency = 1800000;

export const className = `
  top: 24px;
  left: 24px;
  width: 748px;
  font-family: "SF Mono", "JetBrains Mono", Menlo, Monaco, "Courier New", monospace;
  color: #c9d1d9;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

const DAYS_EN = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const MONTHS_EN = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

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

function parseWeatherEn(raw) {
  if (!raw || raw.indexOf("|") === -1) return "";
  const parts = raw.split("|");
  const temp = (parts[0] || "").replace("+", "").replace("C", "").trim();
  const cond = (parts[1] || "").toLowerCase();
  let en = "Clear";
  if (cond.indexOf("rain") !== -1 || cond.indexOf("drizzle") !== -1 || cond.indexOf("shower") !== -1) {
    en = "Rain";
  } else if (cond.indexOf("snow") !== -1 || cond.indexOf("sleet") !== -1) {
    en = "Snow";
  } else if (cond.indexOf("thunder") !== -1) {
    en = "Storm";
  } else if (cond.indexOf("cloud") !== -1 || cond.indexOf("overcast") !== -1 || cond.indexOf("fog") !== -1 || cond.indexOf("mist") !== -1) {
    en = "Cloudy";
  }
  return temp ? `Hanam ${temp} · ${en}` : "";
}

function calshowTimestamp(y, m, d) {
  const targetSec = Math.floor(new Date(y, m, d, 9, 0, 0).getTime() / 1000);
  return targetSec - 978307200; // macOS CFAbsoluteTime (2001-01-01)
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
  let monthOffset = 0;

  try {
    const parsed = JSON.parse(output || "{}");
    shifts = (parsed && parsed.shiftsData && parsed.shiftsData.shifts) || {};
    const remoteEvs = (parsed && parsed.familyData && parsed.familyData.events) || [];
    const localEvs = (parsed && parsed.localFamilyData && parsed.localFamilyData.events) || [];
    const baseRemote = localEvs.length > 0 ? remoteEvs.filter((ev) => ev && ev.type === "blog") : remoteEvs;
    const seen = {};
    familyEvents = [];
    localEvs.concat(baseRemote).forEach((ev) => {
      if (!ev || !ev.start || !ev.title) return;
      const k = `${ev.start}|${ev.title}`;
      if (seen[k]) return;
      seen[k] = true;
      familyEvents.push(ev);
    });
    weatherRaw = (parsed && parsed.weather) || "";
    monthOffset = Number(parsed && parsed.monthOffset) || 0;
  } catch (e) {}

  const loganShifts = shifts.logan || {};
  const lillyShifts = shifts.lilly || {};
  const weatherLabel = parseWeatherEn(weatherRaw);

  const now = new Date();
  const todayKey = fmtKey(now.getFullYear(), now.getMonth(), now.getDate());
  const viewDate = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const familyByDay = {};
  const blogByDay = {};
  const personalByDay = {};
  const workByDay = {};
  familyEvents.forEach((ev) => {
    if (!ev.start) return;
    const endStr = ev.end || ev.start;
    if (ev.type === "blog") {
      blogByDay[ev.start] = ev;
      return;
    }
    if (ev.type === "personal") {
      personalByDay[ev.start] = ev;
      return;
    }
    if (ev.type === "work") {
      workByDay[ev.start] = ev;
      return;
    }
    if (endStr <= ev.start) return;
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

  const monthPrefix = `${year}-${pad(month + 1)}-`;
  const monthEndKey = fmtKey(year, month, daysInMonth);
  const monthEvents = familyEvents
    .filter((ev) => (ev.end || ev.start) >= monthPrefix && ev.start <= monthEndKey)
    .sort((a, b) => a.start.localeCompare(b.start));
  const pastEvents = monthEvents.filter((ev) => (ev.end || ev.start) < todayKey).slice(-3);
  const futureEvents = monthEvents.filter((ev) => (ev.end || ev.start) >= todayKey).slice(0, 8);
  const upcomingEvents = pastEvents.concat(futureEvents);

  const allWorkKeys = Object.keys(loganShifts)
    .concat(Object.keys(lillyShifts))
    .filter((k) => workTimeOnly(loganShifts[k]) || workTimeOnly(lillyShifts[k]))
    .sort();
  const lastKnownWorkKey = allWorkKeys.length > 0 ? allWorkKeys[allWorkKeys.length - 1] : "9999-99-99";

  return (
    <div style={styles.glass}>
      <div style={styles.specular} />

      {/* 상단 공통 헤더 */}
      <div style={styles.header}>
        <div style={styles.titleWrap}>
          <div style={styles.dots}>
            <span style={{ ...styles.dot, background: "#FF5F56" }} />
            <span style={{ ...styles.dot, background: "#FFBD2E" }} />
            <span style={{ ...styles.dot, background: "#27C93F" }} />
          </div>
          <span style={styles.termTag}>cal — zsh</span>
          <span
            style={styles.navBtn}
            title="Previous month"
            onClick={() =>
              run(
                `echo ${monthOffset - 1} > /tmp/r770-cal-offset && touch "$HOME/Library/Application Support/Übersicht/widgets/r770-calendar-wide.jsx"`
              )
            }
          >
            ‹
          </span>
          <span style={styles.monthCenterBox}>
            <span
              style={styles.monthTitle}
              title="Open My Shift"
              onClick={() =>
                run('open "https://iamlxgan.github.io/r770-shifts/?my=logan"')
              }
            >
              {MONTHS_EN[month]}
            </span>
            <span
              style={{ ...styles.yearSub, cursor: monthOffset !== 0 ? "pointer" : "default" }}
              title={monthOffset !== 0 ? "Back to current month" : ""}
              onClick={() => {
                if (monthOffset !== 0) {
                  run(
                    `echo 0 > /tmp/r770-cal-offset && touch "$HOME/Library/Application Support/Übersicht/widgets/r770-calendar-wide.jsx"`
                  );
                }
              }}
            >
              {year}
            </span>
          </span>
          <span
            style={styles.navBtn}
            title="Next month"
            onClick={() =>
              run(
                `echo ${monthOffset + 1} > /tmp/r770-cal-offset && touch "$HOME/Library/Application Support/Übersicht/widgets/r770-calendar-wide.jsx"`
              )
            }
          >
            ›
          </span>
        </div>

        <div style={styles.rightMeta}>
          {weatherLabel && (
            <span
              style={styles.weatherText}
              title="Open Weather Forecast"
              onClick={() => run('open "https://weather.naver.com/"')}
            >
              {weatherLabel}
            </span>
          )}
          <span
            style={styles.refreshBtn}
            title="Sync local Calendar & refresh"
            onClick={() =>
              run('bash "$HOME/Library/Application Support/Übersicht/sync-cal.sh" >/dev/null 2>&1; echo 0 > /tmp/r770-cal-offset && touch "$HOME/Library/Application Support/Übersicht/widgets/r770-calendar-wide.jsx"')
            }
          >
            ↻
          </span>
        </div>
      </div>

      {/* 본문 2단: 왼쪽 달력 | 오른쪽 일정 리스트 */}
      <div style={styles.mainColumns}>
        {/* 왼쪽 달력 */}
        <div style={styles.leftCol}>
          <div style={styles.weekRow}>
            {DAYS_EN.map((day, idx) => (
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

          <div style={styles.grid}>
            {cells.map((day, idx) => {
              const rowIdx = Math.floor(idx / 7);
              if (!day) {
                return (
                  <div
                    key={`e-${idx}`}
                    style={{
                      ...styles.cell,
                      ...(rowIdx > 0 ? styles.cellRowBorder : {}),
                    }}
                  />
                );
              }

              const key = fmtKey(year, month, day);
              const isToday = key === todayKey;
              const isPast = key < todayKey;
              const isUnpublished = key > lastKnownWorkKey;
              const colIdx = idx % 7;

              const lEntry = loganShifts[key];
              const rEntry = lillyShifts[key];
              const loganTxt = workTimeOnly(lEntry);
              const lillyTxt = workTimeOnly(rEntry);
              const lMin = toMinutes(lEntry);
              const rMin = toMinutes(rEntry);
              const hasDiff = Boolean((loganTxt || lillyTxt) && loganTxt !== lillyTxt);

              const shiftLines = [];
              if (loganTxt && lillyTxt) {
                if (lMin <= rMin) {
                  shiftLines.push({ time: loganTxt, color: "#70BEFF" });
                  shiftLines.push({ time: lillyTxt, color: "#FF7A8E" });
                } else {
                  shiftLines.push({ time: lillyTxt, color: "#FF7A8E" });
                  shiftLines.push({ time: loganTxt, color: "#70BEFF" });
                }
              } else if (loganTxt) {
                shiftLines.push({ time: loganTxt, color: "#70BEFF" });
              } else if (lillyTxt) {
                shiftLines.push({ time: lillyTxt, color: "#FF7A8E" });
              }

              const fam = familyByDay[key];
              const isBlog = Boolean(blogByDay[key]);
              const isPersonal = Boolean(personalByDay[key]);
              const isWorkEv = Boolean(workByDay[key]);
              let highlightWrapStyle = {};
              if (fam) {
                const st = fam.spanType;
                const roundLeft = st === "single" || st === "start";
                const roundRight = st === "single" || st === "end";
                const padLeft = roundLeft || colIdx === 0;
                const padRight = roundRight || colIdx === 6;
                highlightWrapStyle = {
                  background: "rgba(255, 210, 50, 0.34)",
                  marginLeft: padLeft ? "5px" : "0px",
                  marginRight: padRight ? "5px" : "0px",
                  borderTopLeftRadius: roundLeft ? "4px" : "0px",
                  borderBottomLeftRadius: roundLeft ? "4px" : "0px",
                  borderTopRightRadius: roundRight ? "4px" : "0px",
                  borderBottomRightRadius: roundRight ? "4px" : "0px",
                  width:
                    padLeft && padRight
                      ? "calc(100% - 10px)"
                      : padLeft || padRight
                      ? "calc(100% - 5px)"
                      : "100%",
                };
              }

              const calTs = calshowTimestamp(year, month, day);

              return (
                <div
                  key={key}
                  title={`Open ${month + 1}/${day} in Calendar`}
                  onClick={() =>
                    run(
                      `open "calshow:${calTs}" && sleep 0.45 && osascript -e 'tell application "System Events" to tell process "Calendar" to keystroke "n" using command down' || true`
                    )
                  }
                  style={{
                    ...styles.cell,
                    cursor: "pointer",
                    ...(rowIdx > 0 ? styles.cellRowBorder : {}),
                    ...(isToday ? styles.todayCellBg : {}),
                    ...(isPast ? { opacity: 0.55 } : isUnpublished && !fam ? { opacity: 0.65 } : {}),
                  }}
                >
                  <div style={{ ...styles.dayWrap, ...highlightWrapStyle }}>
                    <span
                      style={{
                        ...styles.dayNum,
                        ...(isToday ? styles.todayCircle : {}),
                        ...(!isToday && fam
                          ? { color: "#ffffff", fontWeight: 700 }
                          : !isToday && colIdx === 5
                          ? { color: "rgba(155, 210, 255, 0.95)" }
                          : !isToday && colIdx === 6
                          ? { color: "rgba(255, 160, 170, 0.95)" }
                          : {}),
                      }}
                    >
                      {day}
                    </span>
                    {(isPersonal || isWorkEv || isBlog || (!isPast && hasDiff)) && (
                      <div style={styles.dotsCol}>
                        {isPersonal && <span style={styles.dotPersonal} />}
                        {isWorkEv && <span style={styles.dotWork} />}
                        {isBlog && <span style={styles.dotBlog} />}
                        {!isPast && hasDiff && <span style={styles.dotDiff} />}
                      </div>
                    )}
                  </div>

                  <div style={styles.shiftSlot}>
                    {shiftLines.map((line, i) => (
                      <div
                        key={i}
                        style={{
                          ...styles.shiftLineText,
                          color: line.color,
                        }}
                      >
                        {line.time}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 세로 구분선 */}
        <div style={styles.colDivider} />

        {/* 오른쪽: 디데이 / 날짜 / 일정 순 리스트 */}
        <div
          style={{ ...styles.rightCol, cursor: "pointer" }}
          title="Open Calendar"
          onClick={() => run('open -a Calendar')}
        >
          <div style={styles.rightSectionTitle}>Schedule</div>
          {upcomingEvents.length === 0 ? (
            <div style={styles.emptyNote}>No upcoming events</div>
          ) : (
            <div style={styles.eventList}>
              {upcomingEvents.map((ev, i) => {
                const s = ev.start.split("-");
                const e = (ev.end || ev.start).split("-");
                const range =
                  ev.start === ev.end || !ev.end
                    ? `${Number(s[1])}/${Number(s[2])}`
                    : `${Number(s[1])}/${Number(s[2])}–${Number(e[2])}`;
                const endStr = ev.end || ev.start;
                const isPastEv = endStr < todayKey;
                const dLeft = diffDays(todayKey, ev.start);
                const dLabel = isPastEv
                  ? "Done"
                  : dLeft > 0
                  ? `D-${dLeft}`
                  : dLeft === 0
                  ? "D-Day"
                  : "Now";

                const evType = ev.type || "family";
                const barColor =
                  evType === "blog"
                    ? "#FF9500"
                    : evType === "personal"
                    ? "#FF3B30"
                    : evType === "work"
                    ? "#0A84FF"
                    : "#FFD60A";

                return (
                  <div
                    key={i}
                    style={{
                      ...styles.eventRow,
                      ...(isPastEv ? { opacity: 0.28 } : {}),
                    }}
                  >
                    <span style={styles.barDayGroup}>
                      <span style={{ ...styles.eventBar, background: barColor }} />
                      <span style={styles.dDay}>{dLabel}</span>
                    </span>
                    <span style={styles.eventDate}>{range}</span>
                    <span style={styles.eventSep} />
                    <span style={styles.eventTitleWrap}>
                      <span style={styles.eventTitle}>{ev.title}</span>
                      {isPastEv && <span style={styles.strikeLine} />}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {error && <div style={styles.error}>{String(error)}</div>}
    </div>
  );
};

const styles = {
  glass: {
    position: "relative",
    overflow: "hidden",
    minHeight: "328px",
    borderRadius: "20px",
    padding: "14px 18px 14px",
    background:
      "linear-gradient(160deg, rgba(10, 14, 20, 0.78) 0%, rgba(6, 9, 13, 0.84) 100%)",
    backdropFilter: "blur(20px) saturate(140%)",
    WebkitBackdropFilter: "blur(20px) saturate(140%)",
    border: "1px solid rgba(63, 185, 80, 0.28)",
    boxShadow:
      "0 20px 50px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.16)",
  },
  specular: {
    position: "absolute",
    inset: 0,
    background:
      "repeating-linear-gradient(0deg, rgba(255,255,255,0.015) 0px, rgba(255,255,255,0.015) 1px, transparent 1px, transparent 3px)",
    pointerEvents: "none",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: "8px",
    marginBottom: "10px",
    borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
  },
  titleWrap: {
    display: "flex",
    alignItems: "center",
    gap: "6px",
  },
  dots: {
    display: "flex",
    alignItems: "center",
    gap: "5px",
    marginRight: "4px",
  },
  dot: {
    width: "7px",
    height: "7px",
    borderRadius: "50%",
  },
  termTag: {
    fontSize: "10.5px",
    color: "#8b949e",
    marginRight: "6px",
  },
  monthCenterBox: {
    width: "148px",
    display: "inline-flex",
    alignItems: "baseline",
    justifyContent: "center",
    gap: "6px",
    flexShrink: 0,
  },
  navBtn: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "18px",
    height: "18px",
    borderRadius: "4px",
    background: "rgba(255, 255, 255, 0.08)",
    color: "#8b949e",
    fontSize: "13px",
    fontWeight: 600,
    lineHeight: "1",
    cursor: "pointer",
  },
  monthTitle: {
    fontSize: "15px",
    fontWeight: 700,
    letterSpacing: "-0.3px",
    color: "#e6edf3",
    cursor: "pointer",
  },
  yearSub: {
    fontSize: "11px",
    fontWeight: 500,
    color: "#6e7681",
  },
  rightMeta: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
  },
  weatherText: {
    fontSize: "10px",
    fontWeight: 600,
    color: "#3fb950",
    background: "rgba(63, 185, 80, 0.12)",
    border: "1px solid rgba(63, 185, 80, 0.3)",
    padding: "2px 6px",
    borderRadius: "4px",
    cursor: "pointer",
  },
  refreshBtn: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "18px",
    height: "18px",
    borderRadius: "4px",
    background: "rgba(255, 255, 255, 0.12)",
    color: "rgba(255, 255, 255, 0.86)",
    fontSize: "11px",
    fontWeight: 700,
    cursor: "pointer",
    flexShrink: 0,
  },
  mainColumns: {
    display: "flex",
    alignItems: "stretch",
    gap: "16px",
  },
  leftCol: {
    width: "446px",
    flexShrink: 0,
  },
  colDivider: {
    width: "1px",
    background: "rgba(255, 255, 255, 0.14)",
    flexShrink: 0,
  },
  rightCol: {
    flex: 1,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
  rightSectionTitle: {
    fontSize: "10.5px",
    fontWeight: 700,
    color: "#FFD280",
    letterSpacing: "0.2px",
  },
  eventList: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
  eventRow: {
    display: "grid",
    gridTemplateColumns: "45px 48px 1px 1fr",
    alignItems: "center",
    gap: "7px",
    fontSize: "11px",
  },
  barDayGroup: {
    display: "inline-flex",
    alignItems: "center",
    gap: "4px",
  },
  eventSep: {
    width: "1px",
    height: "10px",
    background: "rgba(255, 255, 255, 0.18)",
  },
  eventBar: {
    width: "3px",
    height: "13px",
    borderRadius: "2px",
    flexShrink: 0,
  },
  dDay: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    height: "15px",
    fontSize: "9px",
    fontWeight: 700,
    lineHeight: "1",
    color: "#ffffff",
    background: "rgba(255, 255, 255, 0.16)",
    padding: "0 4px",
    borderRadius: "4px",
    textShadow: "none",
  },
  eventDate: {
    color: "rgba(255, 255, 255, 0.85)",
    fontWeight: 600,
    fontSize: "10.5px",
    whiteSpace: "nowrap",
  },
  eventTitleWrap: {
    position: "relative",
    display: "inline-block",
    minWidth: 0,
    maxWidth: "100%",
    paddingLeft: "2px",
    overflow: "hidden",
    justifySelf: "start",
  },
  eventTitle: {
    display: "block",
    color: "rgba(255, 255, 255, 0.94)",
    fontWeight: 500,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  strikeLine: {
    position: "absolute",
    left: "2px",
    right: 0,
    top: "50%",
    height: "1px",
    background: "rgba(255, 255, 255, 0.78)",
    transform: "translateY(-50%)",
    pointerEvents: "none",
  },
  emptyNote: {
    fontSize: "11px",
    color: "rgba(255, 255, 255, 0.50)",
  },
  weekRow: {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    marginBottom: "4px",
  },
  weekDay: {
    textAlign: "center",
    fontSize: "9.5px",
    fontWeight: 600,
    letterSpacing: "0.4px",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(7, 1fr)",
    rowGap: "3px",
    columnGap: "0px",
  },
  cell: {
    height: "46px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "flex-start",
    gap: "3px",
    paddingTop: "4px",
    paddingBottom: "3px",
    boxSizing: "border-box",
    overflow: "hidden",
  },
  cellRowBorder: {
    borderTop: "1px solid rgba(255, 255, 255, 0.07)",
  },
  todayCellBg: {
    background: "rgba(255, 255, 255, 0.07)",
    borderRadius: "8px",
  },
  dayWrap: {
    position: "relative",
    height: "19px",
    width: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box",
  },
  dayNum: {
    fontSize: "12px",
    fontWeight: 600,
    color: "#ffffff",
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
  dotsCol: {
    position: "absolute",
    left: "calc(50% + 12px)",
    top: "50%",
    transform: "translateY(-50%)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "1.5px",
  },
  dotDiff: {
    width: "4.5px",
    height: "4.5px",
    borderRadius: "50%",
    background: "#28CD41",
    flexShrink: 0,
  },
  dotBlog: {
    width: "4.5px",
    height: "4.5px",
    borderRadius: "50%",
    background: "#FF9500",
    flexShrink: 0,
  },
  dotPersonal: {
    width: "4.5px",
    height: "4.5px",
    borderRadius: "50%",
    background: "#FF3B30",
    flexShrink: 0,
  },
  dotWork: {
    width: "4.5px",
    height: "4.5px",
    borderRadius: "50%",
    background: "#0A84FF",
    flexShrink: 0,
  },
  shiftSlot: {
    height: "21px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: "1px",
  },
  shiftLineText: {
    fontSize: "10px",
    fontWeight: 600,
    lineHeight: "10.5px",
    letterSpacing: "-0.2px",
  },
  error: {
    marginTop: "6px",
    fontSize: "9px",
    color: "#ff8a80",
  },
};
