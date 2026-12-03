import { run } from "uebersicht";

export const command = `
osascript -l JavaScript -e '
ObjC.import("Foundation");
function fetchJson(url) {
  var nsUrl = $.NSURL.URLWithString(url);
  var data = $.NSData.dataWithContentsOfURL(nsUrl);
  if (!data) return null;
  var str = $.NSString.alloc.initWithDataEncoding(data, $.NSUTF8StringEncoding).js;
  return JSON.parse(str);
}
var out = { ok: false };
try {
  var j = fetchJson("https://wttr.in/Hanam?format=j1");
  var aq = null;
  try { aq = fetchJson("https://air-quality-api.open-meteo.com/v1/air-quality?latitude=37.5393&longitude=127.2148&current=pm2_5"); } catch (e) {}
  var pm25 = (aq && aq.current && aq.current.pm2_5 !== undefined) ? Math.round(Number(aq.current.pm2_5)) : null;
  if (j) {
    var cur = (j.current_condition && j.current_condition[0]) || {};
    var w = j.weather || [];
    var days = [];
    var dNames = ["오늘", "내일", "모레"];
    var wEng = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    for (var i = 0; i < Math.min(3, w.length); i++) {
      var dObj = new Date(w[i].date + "T00:00:00");
      var hArr = w[i].hourly || [];
      var maxRain = 0;
      var desc = "";
      hArr.forEach(function(h) {
        var r = Number(h.chanceofrain || 0);
        if (r > maxRain) maxRain = r;
      });
      if (hArr[4] && hArr[4].weatherDesc && hArr[4].weatherDesc[0]) {
        desc = hArr[4].weatherDesc[0].value;
      }
      days.push({
        dow: wEng[dObj.getDay()],
        label: dNames[i],
        min: w[i].mintempC,
        max: w[i].maxtempC,
        rain: maxRain,
        desc: desc
      });
    }
    out = {
      ok: true,
      temp: cur.temp_C || "--",
      feels: cur.FeelsLikeC || "--",
      hum: cur.humidity || "--",
      desc: (cur.weatherDesc && cur.weatherDesc[0] && cur.weatherDesc[0].value) || "Clear",
      pm25: pm25,
      days: days
    };
  }
} catch (e) {}
JSON.stringify(out);
' 2>/dev/null || echo '{"ok":false}'
`;

export const refreshFrequency = 900000;

export const className = `
  top: 24px;
  right: 24px;
  width: 218px;
  font-family: "SF Mono", "JetBrains Mono", Menlo, Monaco, "Courier New", monospace;
  color: #c9d1d9;
  user-select: none;
  -webkit-font-smoothing: antialiased;
`;

function shortDesc(raw) {
  const s = String(raw || "").toLowerCase();
  if (s.includes("rain") || s.includes("drizzle") || s.includes("shower")) return "Rain";
  if (s.includes("snow") || s.includes("sleet")) return "Snow";
  if (s.includes("thunder")) return "Storm";
  if (s.includes("cloud") || s.includes("overcast") || s.includes("fog") || s.includes("mist")) return "Cloudy";
  return "Clear";
}

function pmStatus(pm) {
  if (pm === null || pm === undefined) return { label: "--", color: "#6e7681" };
  if (pm <= 15) return { label: "좋음", color: "#3fb950" };
  if (pm <= 35) return { label: "보통", color: "#58a6ff" };
  if (pm <= 75) return { label: "나쁨", color: "#d29922" };
  return { label: "매우나쁨", color: "#ff7b72" };
}

export const render = ({ output, error }) => {
  let d = { ok: false, temp: "--", feels: "--", hum: "--", desc: "Clear", pm25: null, days: [] };
  try {
    d = JSON.parse((output || "").trim() || '{"ok":false}');
  } catch (e) {}

  const days = d.days || [];
  const today = days[0] || { min: "--", max: "--", rain: 0 };
  const curCond = shortDesc(d.desc);
  const pm = pmStatus(d.pm25);

  return (
    <div
      style={styles.terminal}
      title="Open Weather"
      onClick={() => run('open "https://weather.naver.com/"')}
    >
      <div style={styles.scanlines} />

      <div style={styles.titleBar}>
        <div style={styles.dots}>
          <span style={styles.idx}>[04]</span>
          <span style={styles.titleText}>weather</span>
        </div>
        <span style={styles.tzBadge}>HANAM</span>
      </div>

      <div style={styles.heroRow}>
        <span style={styles.bigTemp}>{d.temp}°</span>
        <div style={styles.heroMeta}>
          <span style={styles.condTxt}>{curCond} · 체감 {d.feels}°</span>
          <span style={styles.rangeTxt}>
            L {today.min}° / H {today.max}°
          </span>
        </div>
      </div>

      <div style={styles.forecastList}>
        {days.map((day, idx) => {
          const cond = shortDesc(day.desc);
          const isRain = day.rain >= 40 || cond === "Rain";
          return (
            <div key={idx} style={styles.fRow}>
              <span style={styles.fDow}>{day.dow}</span>
              <span style={styles.fLabel}>{day.label}</span>
              <span style={isRain ? styles.fRain : styles.fCond}>
                {isRain ? `Rain ${day.rain}%` : cond}
              </span>
              <span style={styles.fTemp}>
                {day.min}°/{day.max}°
              </span>
            </div>
          );
        })}
      </div>

      <div style={styles.footer}>
        <span style={styles.footKey}>PM2.5 {d.pm25 !== null ? d.pm25 : "--"}</span>
        <span style={{ ...styles.footVal, color: pm.color }}>{pm.label} · 습도 {d.hum}%</span>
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
    height: "194px",
    borderRadius: "12px",
    padding: "11px 14px 11px",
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
    cursor: "pointer",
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
    paddingBottom: "7px",
    borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
  },
  dots: {
    display: "flex",
    alignItems: "center",
    gap: "5px",
  },
  idx: {
    fontSize: "10px",
    fontWeight: 700,
    color: "#3fb950",
  },
  titleText: {
    marginLeft: "2px",
    fontSize: "10px",
    fontWeight: 600,
    color: "#e6edf3",
  },
  tzBadge: {
    fontSize: "9.5px",
    fontWeight: 700,
    color: "#3fb950",
    background: "rgba(63, 185, 80, 0.12)",
    border: "1px solid rgba(63, 185, 80, 0.32)",
    padding: "1px 6px",
    borderRadius: "4px",
  },
  heroRow: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "2px 0",
  },
  bigTemp: {
    fontSize: "28px",
    fontWeight: 700,
    color: "#e6edf3",
    letterSpacing: "-1px",
    lineHeight: 1,
  },
  heroMeta: {
    display: "flex",
    flexDirection: "column",
    gap: "2px",
  },
  condTxt: {
    fontSize: "10px",
    color: "#c9d1d9",
    fontWeight: 600,
  },
  rangeTxt: {
    fontSize: "9.5px",
    color: "#6e7681",
  },
  forecastList: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    paddingTop: "4px",
    borderTop: "1px solid rgba(255, 255, 255, 0.07)",
  },
  fRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    fontSize: "9.5px",
    lineHeight: 1.25,
  },
  fDow: {
    color: "#6e7681",
    width: "26px",
  },
  fLabel: {
    color: "#8b949e",
    width: "28px",
  },
  fCond: {
    color: "#c9d1d9",
    flex: 1,
  },
  fRain: {
    color: "#58a6ff",
    fontWeight: 600,
    flex: 1,
  },
  fTemp: {
    color: "#e6edf3",
    fontVariantNumeric: "tabular-nums",
  },
  footer: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: "6px",
    borderTop: "1px solid rgba(255, 255, 255, 0.08)",
    fontSize: "9.5px",
  },
  footKey: {
    color: "#8b949e",
  },
  footVal: {
    fontWeight: 700,
  },
  error: {
    fontSize: "9px",
    color: "#ff7b72",
  },
};
