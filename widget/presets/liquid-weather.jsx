import { React } from "uebersicht";

/* ══════════════════════════════════════════════════════════════════════
   r770 — LIQUID / weather   390 × 220   (top-right: top 24, right 24)
   Apple Weather · WWDC25 Liquid Glass (flicker-free WebKit tuned)
   Data: Open-Meteo (Hanam, KR · no API key · 10 min cache)
   UI  : 100% English · inline SVG icons · tabular-nums
   ══════════════════════════════════════════════════════════════════════ */

export const command = `
/usr/bin/python3 -c '
import json, os, time, urllib.request, ssl

CACHE = "/tmp/r770-liquid-wx.json"
TTL = 600
now = time.time()

if os.path.exists(CACHE):
    try:
        st = os.stat(CACHE)
        if now - st.st_mtime < TTL:
            with open(CACHE, "r", encoding="utf-8") as f:
                print(f.read())
                raise SystemExit(0)
    except SystemExit:
        raise
    except Exception:
        pass

url = (
    "https://api.open-meteo.com/v1/forecast"
    "?latitude=37.5393&longitude=127.2149"
    "&current=temperature_2m,weather_code"
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max"
    "&timezone=Asia%2FSeoul&forecast_days=7"
)
try:
    ctx = ssl.create_default_context()
    req = urllib.request.Request(url, headers={"User-Agent": "r770-liquid-wx/1.0"})
    with urllib.request.urlopen(req, timeout=8, context=ctx) as r:
        data = r.read().decode("utf-8")
    with open(CACHE + ".tmp", "w", encoding="utf-8") as f:
        f.write(data)
    os.replace(CACHE + ".tmp", CACHE)
    print(data)
except Exception:
    if os.path.exists(CACHE):
        with open(CACHE, "r", encoding="utf-8") as f:
            print(f.read())
    else:
        print("{}")
'
`;

export const refreshFrequency = 600000;

export const className = `
  position: fixed;
  top: 24px;
  right: 24px;
  width: 350px;
  height: 146px;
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

const STRONG = "#FFFFFF";
const TITLE = "rgba(255,255,255,0.92)";
const META = "rgba(235,235,245,0.62)";
const DIM = "rgba(235,235,245,0.42)";
const SANS = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Apple SD Gothic Neo", "Helvetica Neue", sans-serif';
const GLASS_BG =
  "linear-gradient(155deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.07) 42%, rgba(16,18,24,0.34) 100%), " +
  "linear-gradient(180deg, rgba(16,18,26,0.46) 0%, rgba(16,18,26,0.56) 100%)";
const GLASS_FILTER = "blur(18px) saturate(150%)";

const wmoLabel = (c) => {
  if (c === 0) return "Clear";
  if (c === 1) return "Mostly Clear";
  if (c === 2) return "Partly Cloudy";
  if (c === 3) return "Cloudy";
  if (c === 45 || c === 48) return "Fog";
  if (c >= 51 && c <= 57) return "Drizzle";
  if (c >= 61 && c <= 67) return "Rain";
  if (c >= 71 && c <= 77) return "Snow";
  if (c >= 80 && c <= 82) return "Showers";
  if (c >= 85 && c <= 86) return "Snow Showers";
  if (c >= 95) return "Thunderstorm";
  return "—";
};

const WxIcon = ({ code, size = 16 }) => {
  if (code === 0 || code === 1) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="4.8" fill="#FFD60A" />
        <g stroke="#FFD60A" strokeWidth="1.9" strokeLinecap="round">
          <line x1="12" y1="2.2" x2="12" y2="4.6" />
          <line x1="12" y1="19.4" x2="12" y2="21.8" />
          <line x1="2.2" y1="12" x2="4.6" y2="12" />
          <line x1="19.4" y1="12" x2="21.8" y2="12" />
          <line x1="5.1" y1="5.1" x2="6.8" y2="6.8" />
          <line x1="17.2" y1="17.2" x2="18.9" y2="18.9" />
          <line x1="18.9" y1="5.1" x2="17.2" y2="6.8" />
          <line x1="6.8" y1="17.2" x2="5.1" y2="18.9" />
        </g>
      </svg>
    );
  }
  if (code === 2) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <circle cx="9.2" cy="8.8" r="3.6" fill="#FFD60A" />
        <path
          d="M7.5 18.5h9.2a3.3 3.3 0 0 0 .3-6.58A4.6 4.6 0 0 0 8.2 10.6a3.4 3.4 0 0 0-.7 7.9Z"
          fill="rgba(255,255,255,0.92)"
        />
      </svg>
    );
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <path
          d="M6.5 14.5h11a3.2 3.2 0 0 0 .3-6.38A4.8 4.8 0 0 0 8.5 6.8a3.6 3.6 0 0 0-2 7.7Z"
          fill="rgba(255,255,255,0.9)"
        />
        <circle cx="8.5" cy="18.5" r="1.2" fill="#BFECFF" />
        <circle cx="12.2" cy="19.8" r="1.2" fill="#BFECFF" />
        <circle cx="15.8" cy="18.3" r="1.2" fill="#BFECFF" />
      </svg>
    );
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <path
          d="M6.5 14.5h11a3.2 3.2 0 0 0 .3-6.38A4.8 4.8 0 0 0 8.5 6.8a3.6 3.6 0 0 0-2 7.7Z"
          fill="rgba(255,255,255,0.88)"
        />
        <line x1="9" y1="17.2" x2="8" y2="20.4" stroke="#64D2FF" strokeWidth="1.9" strokeLinecap="round" />
        <line x1="13" y1="17.2" x2="12" y2="20.4" stroke="#64D2FF" strokeWidth="1.9" strokeLinecap="round" />
        <line x1="17" y1="17.2" x2="16" y2="20.4" stroke="#64D2FF" strokeWidth="1.9" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path
        d="M6.5 17.5h11.2a3.5 3.5 0 0 0 .3-6.98A5 5 0 0 0 8.2 9.1a3.7 3.7 0 0 0-1.7 8.4Z"
        fill="rgba(255,255,255,0.86)"
      />
    </svg>
  );
};

const dayName = (iso, idx) => {
  if (idx === 0) return "Today";
  const parts = String(iso || "").split("-");
  if (parts.length !== 3) return "";
  const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dt.getDay()];
};

export const render = ({ output }) => {
  let data = null;
  try {
    data = JSON.parse(output || "{}");
  } catch (e) {
    data = null;
  }

  const cur = data && data.current ? data.current : null;
  const daily = data && data.daily ? data.daily : null;
  const temp = cur && typeof cur.temperature_2m === "number" ? Math.round(cur.temperature_2m) : null;
  const curCode = cur && typeof cur.weather_code === "number" ? cur.weather_code : 3;

  const days = [];
  if (daily && Array.isArray(daily.time)) {
    for (let i = 0; i < Math.min(5, daily.time.length); i++) {
      days.push({
        label: dayName(daily.time[i], i),
        code: daily.weather_code ? daily.weather_code[i] : 3,
        hi: daily.temperature_2m_max ? Math.round(daily.temperature_2m_max[i]) : 0,
        lo: daily.temperature_2m_min ? Math.round(daily.temperature_2m_min[i]) : 0,
        pop: daily.precipitation_probability_max ? daily.precipitation_probability_max[i] : 0,
      });
    }
  }

  const weekMin = days.length ? Math.min(...days.map((d) => d.lo)) : 0;
  const weekMax = days.length ? Math.max(...days.map((d) => d.hi)) : 10;
  const span = Math.max(1, weekMax - weekMin);

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        padding: 12,
        boxSizing: "border-box",
        borderRadius: 26,
        display: "flex",
        flexDirection: "column",
        background: GLASS_BG,
        backdropFilter: GLASS_FILTER,
        WebkitBackdropFilter: GLASS_FILTER,
        border: "1px solid rgba(255,255,255,0.34)",
        boxShadow:
          "0 18px 42px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.55), inset 0 -1px 0 rgba(255,255,255,0.12)",
        fontFamily: SANS,
        textShadow: "0 1px 2px rgba(0,0,0,0.28)",
        overflow: "hidden",
      }}
    >
      {/* liquid sheen (1:1 matched with calendar/files/term) */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          borderRadius: 26,
          pointerEvents: "none",
          background: "radial-gradient(120% 90% at 10% -12%, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0) 55%)",
        }}
      />

      {/* Top: Location + Current temp */}
      <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", justifyContent: "space-between", height: 32, marginBottom: 5 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <span style={{ fontSize: 14, fontWeight: 700, color: STRONG, letterSpacing: "-0.01em" }}>Hanam</span>
            <svg width="10" height="10" viewBox="0 0 12 12" fill="rgba(255,255,255,0.85)">
              <path d="M10.8 1.2 1.2 5.4l4.1 1.3 1.3 4.1 4.2-9.6Z" />
            </svg>
          </div>
          <div style={{ fontSize: 11.5, color: META, fontWeight: 500 }}>
            {temp === null ? "Loading…" : wmoLabel(curCode)}
            {days.length ? `  ·  H:${days[0].hi}°  L:${days[0].lo}°` : ""}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <WxIcon code={curCode} size={22} />
          <span style={{ fontSize: 24, fontWeight: 400, lineHeight: "26px", letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums", color: STRONG }}>
            {temp === null ? "—" : `${temp}°`}
          </span>
        </div>
      </div>

      {/* Divider */}
      <div style={{ position: "relative", zIndex: 1, height: 1, marginBottom: 5, background: "linear-gradient(90deg, rgba(255,255,255,0.06), rgba(255,255,255,0.22) 20%, rgba(255,255,255,0.22) 80%, rgba(255,255,255,0.06))" }} />

      {/* 5-day forecast */}
      <div style={{ position: "relative", zIndex: 1, flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
        {days.length === 0 ? (
          <div style={{ fontSize: 11.5, color: DIM, padding: "12px 2px" }}>Weather unavailable</div>
        ) : (
          days.map((d, i) => {
            const leftPct = ((d.lo - weekMin) / span) * 100;
            const widthPct = Math.max(8, ((d.hi - d.lo) / span) * 100);
            return (
              <div key={d.label + i} style={{ display: "flex", alignItems: "center", gap: 8, height: 16.5, fontVariantNumeric: "tabular-nums" }}>
                <span style={{ width: 42, fontSize: 11, fontWeight: i === 0 ? 700 : 500, color: i === 0 ? STRONG : "rgba(255,255,255,0.88)" }}>{d.label}</span>
                <div style={{ width: 22, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <WxIcon code={d.code} size={16} />
                </div>
                <span style={{ width: 28, fontSize: 10, fontWeight: 600, color: d.pop >= 30 ? "#64D2FF" : "transparent", textAlign: "right" }}>
                  {d.pop >= 30 ? `${d.pop}%` : ""}
                </span>
                <span style={{ width: 26, fontSize: 11, fontWeight: 500, color: META, textAlign: "right" }}>{d.lo}°</span>
                <div style={{ position: "relative", flex: 1, height: 4.5, borderRadius: 999, background: "rgba(0,0,0,0.24)", overflow: "hidden" }}>
                  <div
                    style={{
                      position: "absolute",
                      top: 0,
                      bottom: 0,
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                      borderRadius: 999,
                      background: "linear-gradient(90deg, #64D2FF 0%, #FFD60A 65%, #FF9F0A 100%)",
                    }}
                  />
                </div>
                <span style={{ width: 26, fontSize: 11, fontWeight: 600, color: STRONG, textAlign: "right" }}>{d.hi}°</span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
