import { React, run } from "uebersicht";

/* ══════════════════════════════════════════════════════════════════════
   r770 — TILE / wx   460 × 125   (좌상단 24,288 기준 타일 — cal 바로 아래)
   왼쪽 : 현재 기온 · 상태 · 최고/최저 · 강수확률
   오른쪽 : 오늘 + 3일 예보 한 줄씩
   오른쪽 위 모서리 : ● sync (캐시 삭제 + 새로고침)
   데이터 : Open-Meteo 하남시 (37.5392, 127.2149) 10분 캐시
   톤    : 짙은 불투명 카드 + 전체 모노스페이스 + 딱 떨어지는 정렬
   ══════════════════════════════════════════════════════════════════════ */

export const command = `
CACHE="/tmp/r770-tile-wx.json"
FRESH=0
if [ -f "$CACHE" ]; then
  MTIME=$(stat -f %m "$CACHE" 2>/dev/null || echo 0)
  NOW=$(date +%s)
  if [ $((NOW - MTIME)) -lt 600 ] && [ -s "$CACHE" ]; then
    FRESH=1
  fi
fi

if [ "$FRESH" -eq 0 ]; then
  TMP=$(curl -fsSL --max-time 4 "https://api.open-meteo.com/v1/forecast?latitude=37.5392&longitude=127.2149&current=temperature_2m,weather_code,precipitation_probability&hourly=temperature_2m,precipitation_probability&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FSeoul&forecast_days=5" 2>/dev/null || true)
  if [ -n "$TMP" ]; then
    printf "%s" "$TMP" > "$CACHE.tmp" && mv "$CACHE.tmp" "$CACHE"
  fi
fi

if [ -s "$CACHE" ]; then
  cat "$CACHE"
else
  echo '{}'
fi
`;

export const refreshFrequency = 300000;

export const className = `
  top: 288px;
  left: 24px;
  width: 460px;
  height: 125px;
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

function wmoText(code) {
  const c = Number(code);
  if (c === 0) return "clear";
  if (c === 1) return "mostly clear";
  if (c === 2) return "partly cloudy";
  if (c === 3) return "overcast";
  if (c === 45 || c === 48) return "fog";
  if (c >= 51 && c <= 57) return "drizzle";
  if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return "rain";
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return "snow";
  if (c >= 95) return "storm";
  return "cloudy";
}

function wmoShort(code) {
  const c = Number(code);
  if (c === 0) return "clear";
  if (c === 1 || c === 2) return "cloudy";
  if (c === 3) return "overcast";
  if (c === 45 || c === 48) return "fog";
  if (c >= 51 && c <= 57) return "drizzle";
  if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return "rain";
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return "snow";
  if (c >= 95) return "storm";
  return "cloudy";
}

function dayTag(iso, idx) {
  if (idx === 0) return "today";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!m) return "--/--";
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const names = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
  return `${m[2]}/${m[3]} ${names[d.getDay()]}`;
}

function parseWx(raw) {
  try {
    const j = JSON.parse(String(raw || "{}"));
    const cur = j.current || {};
    const daily = j.daily || {};
    const times = Array.isArray(daily.time) ? daily.time : [];
    const maxs = Array.isArray(daily.temperature_2m_max) ? daily.temperature_2m_max : [];
    const mins = Array.isArray(daily.temperature_2m_min) ? daily.temperature_2m_min : [];
    const pops = Array.isArray(daily.precipitation_probability_max)
      ? daily.precipitation_probability_max
      : [];
    const codes = Array.isArray(daily.weather_code) ? daily.weather_code : [];

    const days = times.slice(0, 5).map((t, idx) => ({
      tag: dayTag(t, idx),
      code: codes[idx],
      hi: maxs[idx] != null ? Math.round(maxs[idx]) : null,
      lo: mins[idx] != null ? Math.round(mins[idx]) : null,
      pop: pops[idx] != null ? Math.round(pops[idx]) : null,
    }));

    const hTimes = Array.isArray(j.hourly && j.hourly.time) ? j.hourly.time : [];
    const hTemps = Array.isArray(j.hourly && j.hourly.temperature_2m) ? j.hourly.temperature_2m : [];
    const hPops = Array.isArray(j.hourly && j.hourly.precipitation_probability)
      ? j.hourly.precipitation_probability
      : [];
    const curHourPrefix = String(cur.time || "").slice(0, 13);
    let startIdx = hTimes.findIndex((t) => String(t).slice(0, 13) > curHourPrefix);
    if (startIdx < 0) startIdx = 0;
    const slots = [0, 3, 6, 9]
      .map((off) => {
        const idx = startIdx + off;
        if (idx >= hTimes.length || hTemps[idx] == null) return null;
        const hh = String(hTimes[idx]).slice(11, 13);
        const pop = hPops[idx] != null ? Math.round(hPops[idx]) : 0;
        return { hh: `${hh}h`, temp: Math.round(hTemps[idx]), pop };
      })
      .filter(Boolean);

    return {
      ok: cur.temperature_2m != null,
      temp: cur.temperature_2m != null ? Math.round(cur.temperature_2m) : null,
      code: cur.weather_code,
      pop: cur.precipitation_probability != null ? Math.round(cur.precipitation_probability) : null,
      slots,
      days,
    };
  } catch (e) {
    return { ok: false, slots: [], days: [] };
  }
}

const TileWx = (props) => {
  const [syncFlash, setSyncFlash] = React.useState(false);

  React.useEffect(() => {
    if (!syncFlash) return;
    const t = setTimeout(() => setSyncFlash(false), 320);
    return () => clearTimeout(t);
  }, [syncFlash]);

  const wx = React.useMemo(() => parseWx(props.output), [props.output]);

  const doSync = () => {
    setSyncFlash(true);
    const cmd =
      "rm -f /tmp/r770-tile-wx.json; " +
      'osascript -e \'tell application id "tracesOf.Uebersicht" to refresh\' 2>/dev/null || ' +
      'osascript -e \'tell application "Übersicht" to refresh\' 2>/dev/null';
    try {
      Promise.resolve()
        .then(() => run(cmd))
        .catch(() => {});
    } catch (e) {}
  };

  const openWeatherApp = () => {
    try {
      Promise.resolve()
        .then(() => run('open -a "Weather" 2>/dev/null'))
        .catch(() => {});
    } catch (e) {}
  };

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
        .r770tw-sync:hover { color: #ffffff !important; }
        .r770tw-open { cursor: pointer; }
        .r770tw-open:hover .r770tw-temp { color: #ffffff !important; }
      `}</style>

      {/* 오른쪽 위 모서리 : ● sync */}
      <span
        onClick={doSync}
        title="새로고침"
        className="r770tw-sync"
        style={{
          position: "absolute",
          top: 13,
          right: 16,
          height: 14,
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
          fontSize: 10,
          lineHeight: "14px",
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

      {/* 본문 2열 */}
      <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "stretch" }}>
        {/* 왼쪽 : 현재 날씨 */}
        <div
          onClick={openWeatherApp}
          className="r770tw-open"
          style={{
            flex: "1 1 55%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            minWidth: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "baseline", gap: 7, height: 15 }}>
            <span style={{ fontSize: 10, color: GRAY, letterSpacing: 0.2 }}>wx</span>
            <span style={{ fontSize: 12, color: STRONG, letterSpacing: 1, fontWeight: 600 }}>
              HANAM
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 6 }}>
            <span
              className="r770tw-temp"
              style={{
                fontSize: 26,
                lineHeight: "28px",
                fontWeight: 600,
                color: STRONG,
                fontVariantNumeric: "tabular-nums",
                letterSpacing: -0.5,
              }}
            >
              {wx.ok ? `${wx.temp}°` : "--°"}
            </span>
            <span
              style={{
                fontSize: 11,
                color: GRAY,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {wx.ok ? wmoText(wx.code) : "offline"}
            </span>
            {wx.pop != null ? (
              <span
                style={{
                  marginLeft: "auto",
                  fontSize: 10,
                  color: wx.pop >= 50 ? GREEN : DIM,
                  fontVariantNumeric: "tabular-nums",
                  flex: "0 0 auto",
                }}
              >
                {`${wx.pop}%`}
              </span>
            ) : null}
          </div>

          <div
            style={{
              marginTop: "auto",
              display: "grid",
              gridTemplateColumns: "repeat(4, 1fr)",
              gap: 4,
              paddingTop: 6,
              borderTop: "1px solid rgba(255,255,255,0.06)",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {wx.slots.map((s) => (
              <div
                key={s.hh}
                style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 2 }}
              >
                <span style={{ fontSize: 9, color: META, lineHeight: "11px" }}>{s.hh}</span>
                <div style={{ display: "flex", alignItems: "baseline", gap: 3, lineHeight: "13px" }}>
                  <span style={{ fontSize: 11, color: TITLE, fontWeight: 500 }}>{`${s.temp}°`}</span>
                  {s.pop >= 30 ? (
                    <span style={{ fontSize: 8.5, color: s.pop >= 50 ? GREEN : DIM }}>
                      {`${s.pop}%`}
                    </span>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 가운데 : 세로 구분선 */}
        <div style={{ flex: "0 0 1px", background: "rgba(255,255,255,0.08)", margin: "4px 12px" }} />

        {/* 오른쪽 : 오늘 + 3일 예보 (4일치) */}
        <div
          style={{
            flex: "0 0 45%",
            maxWidth: "45%",
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-start",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              height: 15,
              fontSize: 10,
              color: GRAY,
              letterSpacing: 0.2,
              paddingRight: 44,
            }}
          >
            // forecast
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 3,
              marginTop: 5,
            }}
          >
            {wx.days.length === 0 ? (
              <div style={{ fontSize: 11, color: DIM }}>no forecast</div>
            ) : (
              wx.days.map((d, i) => (
                <div
                  key={d.tag + i}
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    justifyContent: "space-between",
                    fontSize: 10.5,
                    lineHeight: "13px",
                    fontVariantNumeric: "tabular-nums",
                    gap: 6,
                  }}
                >
                  <span style={{ flex: "0 0 64px", color: i === 0 ? STRONG : META, fontSize: 10 }}>
                    {d.tag}
                  </span>
                  <span
                    style={{
                      flex: 1,
                      color: TITLE,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {wmoShort(d.code)}
                  </span>
                  <span style={{ flex: "0 0 auto", color: STRONG, fontSize: 10 }}>
                    {d.lo != null && d.hi != null ? `${d.lo}°/${d.hi}°` : "--"}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const render = (props) => <TileWx {...props} />;
