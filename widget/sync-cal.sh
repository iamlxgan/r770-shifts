#!/bin/bash
set -e
OUT="$HOME/Library/Application Support/Übersicht/family.json"
mkdir -p "$(dirname "$OUT")"

osascript -l JavaScript <<'EOF' > "${OUT}.tmp"
ObjC.import("Foundation");

function pad(n) { return String(n).padStart(2, "0"); }
function fmtDate(d) {
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}

const cal = Application("Calendar");
const now = new Date();
const from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
const to = new Date(now.getFullYear(), now.getMonth() + 2, 0, 23, 59, 59);

const targetCals = {
  "가족 일정": "family",
  "개인 일정": "personal",
  "직장 일정": "work"
};

const events = [];
const cals = cal.calendars();
for (let i = 0; i < cals.length; i++) {
  const c = cals[i];
  const name = c.name();
  const evType = targetCals[name];
  if (!evType) continue;

  const evs = c.events.whose({
    _and: [
      { startDate: { _greaterThanEquals: from } },
      { startDate: { _lessThanEquals: to } }
    ]
  })();

  for (let j = 0; j < evs.length; j++) {
    const e = evs[j];
    const title = (e.summary() || "").trim();
    if (!title || title === "새로운 이벤트") continue;
    const sd = e.startDate();
    let ed = e.endDate();
    if (e.alldayEvent() && ed > sd) {
      ed = new Date(ed.getTime() - 1000);
    }
    events.push({
      start: fmtDate(sd),
      end: fmtDate(ed),
      type: evType,
      title: title
    });
  }
}

JSON.stringify({ events: events, updated: new Date().toISOString() });
EOF

if [ -s "${OUT}.tmp" ]; then
  mv "${OUT}.tmp" "$OUT"
else
  rm -f "${OUT}.tmp"
fi
