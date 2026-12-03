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

export const refreshFrequency = 1800000;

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

  // 2일 이상(연박) 일반 일정만 달력 형광펜 띠 대상 / blog=주황점, personal=빨간점, work=파란점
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
    if (endStr <= ev.start) return; // 1일 일반 일정은 달력 띠 제외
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
    .slice(0, 6);

  // 오늘 이후 이번 달 근무 시간이 서로 다른 날들 모으기 (이른 시간순)
  const diffShiftDays = [];
  for (let d = todayDate; d <= daysInMonth; d++) {
    const k = fmtKey(year, month, d);
    const lEntry = loganShifts[k];
    const rEntry = lillyShifts[k];
    const lTxt = workTimeOnly(lEntry);
    const rTxt = workTimeOnly(rEntry);
    if (!lTxt && !rTxt) continue;
    if (lTxt === rTxt) continue;

    const lMin = toMinutes(lEntry);
    const rMin = toMinutes(rEntry);
    const dt = new Date(k + "T00:00:00");
    const dow = WEEK_FULL[dt.getDay()];

    let first, second;
    if (lMin !== null && rMin !== null) {
      if (lMin <= rMin) {
        first = { who: "로건", time: lTxt, color: "#60B5FF" };
        second = { who: "릴리", time: rTxt, color: "#FF6B81" };
      } else {
        first = { who: "릴리", time: rTxt, color: "#FF6B81" };
        second = { who: "로건", time: lTxt, color: "#60B5FF" };
      }
    } else if (lTxt) {
      first = { who: "로건", time: lTxt, color: "#60B5FF" };
      second = { who: "릴리", time: "휴무", color: "rgba(255,255,255,0.45)" };
    } else {
      first = { who: "릴리", time: rTxt, color: "#FF6B81" };
      second = { who: "로건", time: "휴무", color: "rgba(255,255,255,0.45)" };
    }

    const gap = lMin !== null && rMin !== null ? Math.abs(lMin - rMin) : 0;
    diffShiftDays.push({
      key: k,
      label: `${month + 1}/${d}(${dow})`,
      first,
      second,
      bigGap: gap >= 120,
    });
  }

  const allWorkKeys = Object.keys(loganShifts)
    .concat(Object.keys(lillyShifts))
    .filter((k) => workTimeOnly(loganShifts[k]) || workTimeOnly(lillyShifts[k]))
    .sort();
  const lastKnownWorkKey = allWorkKeys.length > 0 ? allWorkKeys[allWorkKeys.length - 1] : "9999-99-99";

  return (
    <div style={styles.glass}>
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
        </div>

        <div style={styles.rightMeta}>
          {weatherLabel && (
            <span
              style={styles.weatherText}
              title="클릭하여 날씨 예보 열기"
              onClick={() => run('open "https://weather.naver.com/"')}
            >
              {weatherLabel}
            </span>
          )}
          <div style={styles.legend}>
            <span style={styles.legendItem}>
              <span style={{ ...styles.legendDot, background: "#70BEFF" }} />
              로건
            </span>
            <span style={styles.legendItem}>
              <span style={{ ...styles.legendDot, background: "#FF7A8E" }} />
              릴리
            </span>
            <span style={styles.legendItem}>
              <span style={{ ...styles.legendLine, background: "#FFD60A" }} />
              일정
            </span>
            <span style={styles.legendItem}>
              <span style={{ ...styles.legendDot, background: "#FF9500" }} />
              블로그
            </span>
            <span style={styles.legendItem}>
              <span style={{ ...styles.legendDot, background: "#FF3B30" }} />
              개인
            </span>
            <span style={styles.legendItem}>
              <span style={{ ...styles.legendDot, background: "#0A84FF" }} />
              회사
            </span>
          </div>
          <span
            style={styles.refreshBtn}
            title="즉시 새로고침"
            onClick={() =>
              run('touch "$HOME/Library/Application Support/Übersicht/widgets/r770-calendar.jsx"')
            }
          >
            ↻
          </span>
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

      {/* 날짜 그리드 — 근무 두 줄 시간순 배치 */}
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

          // 출근 시간순 정렬 (이른 사람 위, 늦은 사람 아래; 같으면 로건 위)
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
              marginLeft: padLeft ? "6px" : "0px",
              marginRight: padRight ? "6px" : "0px",
              borderTopLeftRadius: roundLeft ? "4px" : "0px",
              borderBottomLeftRadius: roundLeft ? "4px" : "0px",
              borderTopRightRadius: roundRight ? "4px" : "0px",
              borderBottomRightRadius: roundRight ? "4px" : "0px",
              width:
                padLeft && padRight
                  ? "calc(100% - 12px)"
                  : padLeft || padRight
                  ? "calc(100% - 6px)"
                  : "100%",
            };
          }

          return (
            <div
              key={key}
              style={{
                ...styles.cell,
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
                    {isPersonal && <span style={styles.personalRedDot} />}
                    {isWorkEv && <span style={styles.workBlueDot} />}
                    {isBlog && <span style={styles.blogOrangeDot} />}
                    {!isPast && hasDiff && <span style={styles.diffGreenDot} />}
                  </div>
                )}
              </div>

              {/* 근무 두 줄 (이른 시간 위 -> 늦은 시간 아래) */}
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

      {/* 하단: 일정 */}
      {upcomingFamily.length > 0 && (
        <div style={styles.footerSection}>
          <span style={styles.sectionBadge}>일정</span>
          <div style={styles.footerItems}>
            {upcomingFamily.map((ev, i) => {
              const s = ev.start.split("-");
              const e = (ev.end || ev.start).split("-");
              const range =
                ev.start === ev.end || !ev.end
                  ? `${Number(s[1])}/${Number(s[2])}`
                  : `${Number(s[1])}/${Number(s[2])}–${Number(e[2])}`;
              const dLeft = diffDays(todayKey, ev.start);
              const dLabel = dLeft > 0 ? `D-${dLeft}` : dLeft === 0 ? "D-Day" : "진행중";
              const evType = ev.type || "family";
              const isBlogEv = evType === "blog";
              const isPersonalEv = evType === "personal";
              const isWorkEvRow = evType === "work";
              const badgeStyle = isBlogEv
                ? { background: "#FF9500", color: "#ffffff" }
                : isPersonalEv
                ? { background: "#FF3B30", color: "#ffffff" }
                : isWorkEvRow
                ? { background: "#0A84FF", color: "#ffffff" }
                : {};
              const dateColor = isBlogEv
                ? { color: "#FFB340" }
                : isPersonalEv
                ? { color: "#FF6961" }
                : isWorkEvRow
                ? { color: "#64D2FF" }
                : {};
              return (
                <div key={i} style={styles.footerRow}>
                  <span style={{ ...styles.footerDate, ...dateColor }}>
                    {range}
                  </span>
                  <span style={styles.footerTitle}>{ev.title}</span>
                  <span style={{ ...styles.dDay, ...badgeStyle }}>{dLabel}</span>
                </div>
              );
            })}
          </div>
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
    padding: "16px 20px 15px",
    background:
      "linear-gradient(155deg, rgba(28, 34, 46, 0.46) 0%, rgba(20, 24, 34, 0.40) 100%)",
    backdropFilter: "blur(44px) saturate(190%)",
    WebkitBackdropFilter: "blur(44px) saturate(190%)",
    border: "1px solid rgba(255, 255, 255, 0.34)",
    boxShadow:
      "0 20px 50px rgba(0, 0, 0, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.46)",
    textShadow: "0 1px 3px rgba(0, 0, 0, 0.45)",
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
    flexDirection: "row",
    alignItems: "center",
    gap: "12px",
  },
  weatherText: {
    fontSize: "10.5px",
    fontWeight: 600,
    color: "rgba(255, 255, 255, 0.88)",
    background: "rgba(255, 255, 255, 0.10)",
    padding: "2px 7px",
    borderRadius: "999px",
    cursor: "pointer",
  },
  refreshBtn: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: "19px",
    height: "19px",
    borderRadius: "50%",
    background: "rgba(255, 255, 255, 0.12)",
    color: "rgba(255, 255, 255, 0.86)",
    fontSize: "11px",
    fontWeight: 700,
    cursor: "pointer",
    flexShrink: 0,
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
  diffGreenDot: {
    width: "3.5px",
    height: "3.5px",
    borderRadius: "50%",
    background: "#1E8E3E",
    flexShrink: 0,
  },
  blogOrangeDot: {
    width: "3.5px",
    height: "3.5px",
    borderRadius: "50%",
    background: "#FF9500",
    flexShrink: 0,
  },
  personalRedDot: {
    width: "3.5px",
    height: "3.5px",
    borderRadius: "50%",
    background: "#FF3B30",
    flexShrink: 0,
  },
  workBlueDot: {
    width: "3.5px",
    height: "3.5px",
    borderRadius: "50%",
    background: "#0A84FF",
    flexShrink: 0,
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
  familySlot: {
    height: "4px",
    width: "100%",
    display: "flex",
    alignItems: "center",
  },
  footerSection: {
    marginTop: "8px",
    paddingTop: "11px",
    borderTop: "1px solid rgba(255, 255, 255, 0.16)",
    display: "flex",
    alignItems: "center",
    gap: "10px",
    paddingLeft: "4px",
    paddingRight: "4px",
  },
  diffSection: {
    marginTop: "7px",
    paddingTop: "7px",
    borderTop: "1px solid rgba(255, 255, 255, 0.10)",
    display: "flex",
    alignItems: "center",
    gap: "10px",
    paddingLeft: "4px",
    paddingRight: "4px",
  },
  sectionBadge: {
    fontSize: "10.5px",
    fontWeight: 700,
    color: "#FFD280",
    minWidth: "28px",
    flexShrink: 0,
  },
  footerItems: {
    flex: 1,
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    columnGap: "14px",
    rowGap: "6px",
  },
  footerRow: {
    display: "inline-flex",
    alignItems: "center",
    gap: "5px",
    fontSize: "11px",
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
  diffItems: {
    display: "flex",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "8px",
  },
  diffChip: {
    display: "inline-flex",
    alignItems: "center",
    gap: "3px",
    fontSize: "10px",
  },
  diffChipBig: {
    background: "rgba(255, 210, 128, 0.22)",
    border: "1px solid rgba(255, 210, 128, 0.38)",
    padding: "1px 6px",
    borderRadius: "6px",
  },
  diffDate: {
    color: "rgba(255, 255, 255, 0.72)",
    fontWeight: 500,
  },
  diffSep: {
    color: "rgba(255, 255, 255, 0.30)",
  },
  error: {
    marginTop: "6px",
    fontSize: "9px",
    color: "#ff8a80",
  },
};
