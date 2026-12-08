import { React, run } from "uebersicht";

/* ══════════════════════════════════════════════════════════════════════
   r770 — V12 · terminal desk  (JS / hacking 스타일)
   화면 왼쪽 4/5 : 위단(sys + launch) / 아래단(calendar | reminders + ai)
   일정·할 일·질문은 콘솔처럼 한 줄씩 처리 과정을 쌓으며 올라간다.
   ══════════════════════════════════════════════════════════════════════ */

// core:start
// ── AI 설정 ───────────────────────────────────────────────────────────
// 키를 넣은 모델만 실제 호출합니다. 커밋할 때는 반드시 빈 문자열로 되돌리세요.
// 설치 명령이 perl로 주입합니다: gemini → openai → claude 순서로 사용.
const AI_CONFIG = {
  keys: {
    openai: "",
    gemini: "",
    claude: "",
  },
  models: {
    openai: "gpt-4o-mini",
    gemini: "gemini-2.5-flash",
    claude: "claude-3-5-haiku-latest",
  },
};

const AI_ORDER = ["gemini", "openai", "claude"];

// ── 팔레트 (의미 고정) ────────────────────────────────────────────────
const T = {
  bg: "#101215",
  panel: "rgba(22,24,28,0.72)",
  line: "#262a30",
  text: "#c9d1d9",
  sub: "#6e7681",
  faint: "#5f6b7a",
  // 의미 색
  cyan: "#4cc2ff",   // 개인 일정 · 선택 · 주 포인트
  amber: "#ffb454",  // 가족 일정 · 공유
  green: "#4ade80",  // 근무 · 성공
  violet: "#b388ff", // AI 영역
  pink: "#ff79c6",   // 보조 강조 · 섹션 마커
  red: "#ff6b6b",    // 경고 · 실패 · 마감 임박
  // 문법 하이라이팅
  kw: "#c792ea",
  str: "#a5e075",
  str2: "#ecc48d",
  num: "#4cc2ff",
  op: "#89ddff",
  cmt: "#5f6b7a",
};

const DAY_KO = ["일", "월", "화", "수", "목", "금", "토"];
const DOW_KO = { "일": 0, "월": 1, "화": 2, "수": 3, "목": 4, "금": 5, "토": 6 };
const HEAD_EN = ["mo", "tu", "we", "th", "fr", "sa", "su"];

function pad(n) { return String(n).padStart(2, "0"); }
function ymd(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
function mmdd(key) {
  const m = String(key || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${Number(m[2])}/${m[3]}` : "";
}
function mmddDash(key) {
  const m = String(key || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[2]}-${m[3]}` : "--";
}
function hhmm(iso) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function dayKeyOf(iso) {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "" : ymd(d);
}
function escSingle(s) { return String(s).replace(/'/g, "'\\''"); }
function escApple(s) { return String(s || "").replace(/\\/g, "\\\\").replace(/"/g, '\\"'); }
function runOut(res) {
  if (typeof res === "string") return res;
  return String((res && res.output) || "");
}
function sleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
function pctOf(n) {
  const v = Number(n);
  if (!isFinite(v)) return 0;
  return Math.min(100, Math.max(0, Math.round(v)));
}

/* ══════════════════════════════════════════════════════════════════════
   자연어 파서 — 한국어 한 문장을 calendar / reminder 로 쪼갠다
   ══════════════════════════════════════════════════════════════════════ */
const REM_WORDS = ["사기", "사야", "사올", "챙기기", "챙겨", "마감", "까지", "할일", "할 일", "투두", "하기", "제출", "보내기", "청소", "빨래", "수령", "준비물", "확인", "예약하기", "신청"];
const CAL_WORDS = ["약속", "모임", "미팅", "회의", "식사", "데이트", "방문", "치과", "병원", "생일", "기념일", "여행", "출발", "도착", "예약", "외식", "저녁", "점심", "근무", "출근"];
const FAM_WORDS = ["가족", "해인", "릴리", "아내", "와이프", "우리", "부모님", "장모님", "장인", "처남", "집", "엄마", "아빠", "어머니", "아버지", "신우", "부부"];
const WORK_WORDS = ["미팅", "회의", "업무", "매장", "회사", "출근", "스타필드", "리테일", "교육"];
const PRIV_WORDS = ["개인", "내꺼", "내 거", "혼자", "나만", "프라이빗"];

const WHEN_RE = /(오늘|내일|모레|글피|낼|이번\s*주|다음\s*주|담주|\d{1,2}\s*월|\d{1,2}\s*[/.]\s*\d{1,2}|\d{1,2}\s*시|요일)/;
const ASK_WORDS = ["?", "뭐", "무엇", "어때", "왜", "어떻게", "추천", "요약", "정리해", "번역", "비교", "계산", "가르쳐", "언제", "알려"];

function targetOf(kind, scope) {
  if (kind === "calendar") return scope === "personal" ? "개인" : "가족 일정";
  return scope === "personal" ? "To Do Personal" : "To Do";
}

function parseNatural(raw, now) {
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const src = String(raw || "").replace(/\s+/g, " ").trim();
  let s = ` ${src} `;
  let day = null;
  let time = "";
  let hasTime = false;

  const takeDay = (dt) => { if (!day) day = dt; };

  // 2026-12-08 · 2026.12.8
  let m = s.match(/(20\d{2})\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})/);
  if (m) { takeDay(new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))); s = s.replace(m[0], " "); }

  // 12월 8일
  if (!day) {
    m = s.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
    if (m) {
      const y = base.getFullYear();
      let dt = new Date(y, Number(m[1]) - 1, Number(m[2]));
      if (dt.getTime() < addDays(base, -30).getTime()) dt = new Date(y + 1, Number(m[1]) - 1, Number(m[2]));
      takeDay(dt);
      s = s.replace(m[0], " ");
    }
  }

  // 12/8 · 12.8
  if (!day) {
    m = s.match(/(\d{1,2})\s*[/.]\s*(\d{1,2})(?!\d)/);
    if (m) {
      const mm = Number(m[1]);
      const dd = Number(m[2]);
      if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
        const y = base.getFullYear();
        let dt = new Date(y, mm - 1, dd);
        if (dt.getTime() < addDays(base, -30).getTime()) dt = new Date(y + 1, mm - 1, dd);
        takeDay(dt);
        s = s.replace(m[0], " ");
      }
    }
  }

  // 9일 (이번 달)
  if (!day) {
    m = s.match(/(?:^|\s)(\d{1,2})\s*일(?:에|까지|부터)?(?=\s|$)/);
    if (m) {
      const dd = Number(m[1]);
      if (dd >= 1 && dd <= 31) {
        let dt = new Date(base.getFullYear(), base.getMonth(), dd);
        if (dt.getTime() < addDays(base, -14).getTime()) dt = new Date(base.getFullYear(), base.getMonth() + 1, dd);
        takeDay(dt);
        s = s.replace(m[0], " ");
      }
    }
  }

  // 상대 날짜
  if (!day) {
    const rel = [["글피", 3], ["모레", 2], ["내일", 1], ["오늘", 0], ["낼", 1]];
    for (let i = 0; i < rel.length; i++) {
      if (s.indexOf(rel[i][0]) >= 0) {
        takeDay(addDays(base, rel[i][1]));
        s = s.replace(rel[i][0], " ");
        break;
      }
    }
  }

  // 이번주 / 다음주 + 요일
  if (!day) {
    let dowCh = null;
    let scope = "";
    m = s.match(/(다다음\s*주|다음\s*주|이번\s*주|담주|다다음|다음|이번)\s*(월|화|수|목|금|토|일)\s*요일(?:까지|부터)?/);
    if (m) { scope = m[1].replace(/\s/g, ""); dowCh = m[2]; }
    else {
      const m2 = s.match(/(월|화|수|목|금|토|일)\s*요일(?:까지|부터)?/);
      if (m2) dowCh = m2[1];
    }
    if (dowCh) {
      let add = (DOW_KO[dowCh] - base.getDay() + 7) % 7;
      if (scope.indexOf("다다음") >= 0) add += 14;
      else if (scope.indexOf("다음") >= 0 || scope === "담주") add += 7;
      takeDay(addDays(base, add));
      if (m) s = s.replace(m[0], " ");
      else s = s.replace(/(월|화|수|목|금|토|일)\s*요일(?:까지|부터)?/, " ");
    }
  }

  // 시각 HH:MM
  m = s.match(/(\d{1,2})\s*:\s*(\d{2})/);
  if (m) {
    const h = Number(m[1]);
    const mi = Number(m[2]);
    if (h < 24 && mi < 60) { time = `${pad(h)}:${pad(mi)}`; hasTime = true; s = s.replace(m[0], " "); }
  }

  // 시각 N시 N분 / 저녁 7시 반
  if (!hasTime) {
    m = s.match(/(오전|오후|아침|점심|저녁|밤|새벽|낮)?\s*(\d{1,2})\s*시(?:\s*(반|\d{1,2})\s*분?)?/);
    if (m) {
      const mer = m[1] || "";
      let h = Number(m[2]);
      const mi = m[3] === "반" ? 30 : (m[3] ? Number(m[3]) : 0);
      if (mer === "오후" || mer === "저녁" || mer === "밤" || mer === "점심" || mer === "낮") { if (h < 12) h += 12; }
      else if (mer === "새벽") { if (h === 12) h = 0; }
      else if (!mer && h >= 1 && h <= 6) { h += 12; }
      if (h === 24) h = 0;
      if (h < 24 && mi < 60) { time = `${pad(h)}:${pad(mi)}`; hasTime = true; s = s.replace(m[0], " "); }
    }
  }

  let title = s
    .replace(/^\s*(add|추가|등록)\s+/i, " ")
    .replace(/^\s*(까지|부터|에|에서|쯤)\s+/, " ")
    .replace(/^\s*개인\s+/, " ")
    .replace(/\s+(에|에서|에는|까지|부터|쯤|정도|으로|로)$/, " ")
    .replace(/^[\s,.:;"'“”‘’]+|[\s,.:;"'“”‘’]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  const lowAll = `${title} ${src}`;
  const isRem = REM_WORDS.some((w) => lowAll.indexOf(w) >= 0);
  const isCal = CAL_WORDS.some((w) => lowAll.indexOf(w) >= 0);
  const fam = FAM_WORDS.some((w) => lowAll.indexOf(w) >= 0);
  const worky = WORK_WORDS.some((w) => lowAll.indexOf(w) >= 0);
  const priv = PRIV_WORDS.some((w) => lowAll.indexOf(w) >= 0);
  let kind = isRem ? "reminder" : "calendar";
  if (isRem && isCal && (day || hasTime)) kind = "calendar";
  const scope = fam ? "family" : (priv || worky) ? "personal" : "family";

  if (!title) title = kind === "calendar" ? "새 일정" : "새 할 일";

  return {
    kind,
    scope,
    title,
    date: day ? ymd(day) : "",
    hasDate: !!day,
    time: hasTime ? time : "",
    hasTime,
    notes: "",
    raw: src,
    target: targetOf(kind, scope),
  };
}

const CAL_TARGETS = ["가족 일정", "개인", "근무일정 로건", "근무일정 릴리", "기본"];
const REM_TARGETS = ["To Do", "To Do Personal", "Personal"];

function cleanTarget(kind, want, scope) {
  const t = String(want || "").trim();
  const list = kind === "calendar" ? CAL_TARGETS : REM_TARGETS;
  if (list.indexOf(t) >= 0) return t === "Personal" ? "To Do Personal" : t;
  return targetOf(kind, scope);
}

// AI가 돌려준 값으로 규칙 파서 결과를 덮어쓴다. AI가 비운 값은 규칙 결과를 살린다.
function mergeAi(rule, ai) {
  if (!ai || !ai.kind) return rule;
  const kind = ai.kind === "reminder" ? "reminder" : ai.kind === "calendar" ? "calendar" : rule.kind;
  const scope = ai.scope === "personal" ? "personal" : ai.scope === "family" ? "family" : rule.scope;
  const okDate = /^\d{4}-\d{2}-\d{2}$/.test(String(ai.date || ""));
  const okTime = /^\d{1,2}:\d{2}$/.test(String(ai.time || ""));
  const date = okDate ? ai.date : rule.date;
  const time = okTime ? ai.time : rule.time;
  const out = Object.assign({}, rule, {
    kind,
    scope,
    title: String(ai.title || "").trim() || rule.title,
    date,
    time,
    hasDate: !!date,
    hasTime: !!time,
    notes: String(ai.notes || "").trim(),
    ai: true,
  });
  out.target = cleanTarget(out.kind, ai.target, out.scope);
  if (out.kind === "reminder") {
    if (out.target.indexOf("Personal") >= 0) out.scope = "personal";
    else if (out.target === "To Do") out.scope = "family";
  } else if (out.target === "개인") {
    out.scope = "personal";
  } else if (CAL_TARGETS.indexOf(out.target) >= 0) {
    out.scope = "family";
  }
  return out;
}

function candidatesOf(p) {
  if (p.kind === "calendar") return p.scope === "personal" ? "개인" : "가족 일정";
  return p.scope === "personal" ? "To Do Personal|Personal" : "To Do";
}

function whenLabel(p) {
  if (p.kind === "reminder") return p.hasDate ? `due ${mmddDash(p.date)}` : "no due";
  return p.hasDate ? `${mmddDash(p.date)}${p.hasTime ? " " + p.time : " no time"}` : "undated";
}

function modeOf(raw) {
  const s = String(raw || "").trim();
  if (!s) return "add";
  if (s.indexOf("?") >= 0) return "ask";
  if (/^(ask|물어|알려줘)\b/i.test(s)) return "ask";
  if (ASK_WORDS.some((w) => s.indexOf(w) >= 0)) return "ask";
  if (WHEN_RE.test(s)) return "add";
  if (REM_WORDS.some((w) => s.indexOf(w) >= 0)) return "add";
  return "add";
}

// ── AI 요청 ───────────────────────────────────────────────────────────
function aiKey(p) { return String((AI_CONFIG.keys || {})[p] || "").trim(); }
function aiModel(p) { return String((AI_CONFIG.models || {})[p] || "").trim(); }
function aiReady() {
  const demo = globalThis.__V12_AI_READY__;
  if (Array.isArray(demo)) return demo.slice();
  return AI_ORDER.filter((p) => aiKey(p).length > 0);
}

function aiPromptAdd(raw, now) {
  return [
    "너는 개인 일정 관리 도우미다. 사용자가 적은 한 문장을 캘린더 일정 또는 미리알림으로 분류해 JSON만 출력한다.",
    `오늘은 ${ymd(now)} (${DAY_KO[now.getDay()]}요일, Asia/Seoul)이고 지금은 ${pad(now.getHours())}:${pad(now.getMinutes())}이다.`,
    "규칙:",
    "- kind: 약속·모임·식사·방문·예약·병원·근무처럼 날짜나 시간이 있는 일은 \"calendar\". 사야 할 것·챙길 것·하기·제출 같은 할 일은 \"reminder\".",
    "- scope: 가족·아내(해인)·부모님·집안일·부부는 \"family\". 본인 혼자·개인·업무는 \"personal\".",
    "- date: YYYY-MM-DD. 날짜가 없으면 \"\".",
    "- time: HH:MM 24시간. 시각이 없으면 \"\".",
    "- title: 날짜·시간·조사를 뺀 짧은 제목.",
    "- notes: 원문에서 남는 부가 정보. 없으면 \"\".",
    "출력 예: {\"kind\":\"calendar\",\"scope\":\"family\",\"title\":\"해인이랑 저녁\",\"date\":\"2026-12-09\",\"time\":\"19:00\",\"notes\":\"\"}",
    `문장: ${raw}`,
  ].join("\n");
}

function questionPrompt(raw, ctx, now) {
  const evs = ((ctx && ctx.eventsToday) || []).slice(0, 6).map((e) => `${e.time} ${e.title}`).join(", ") || "없음";
  const rem = ((ctx && ctx.reminders) || []).slice(0, 6).map((r) => r.name).join(", ") || "없음";
  return [
    "너는 차종성(로건)의 맥 바탕화면 위젯 어시스턴트다.",
    "한국어로, 인사말 없이, 3줄 이내로 짧게 답한다. 여러 항목이면 줄바꿈으로 나눈다.",
    `지금은 ${ymd(now)} ${pad(now.getHours())}:${pad(now.getMinutes())} (Asia/Seoul)이다.`,
    `오늘 일정: ${evs}`,
    `오늘 미리알림: ${rem}`,
    `질문: ${raw}`,
  ].join("\n");
}

function aiRequest(provider, prompt, opts) {
  const o = opts || {};
  const key = aiKey(provider);
  const model = aiModel(provider);
  const max = o.max || 320;
  if (provider === "gemini") {
    const body = JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: o.json
        ? { temperature: 0.1, maxOutputTokens: max, responseMimeType: "application/json" }
        : { temperature: 0.4, maxOutputTokens: max },
    });
    return `curl -sS -m 25 -X POST 'https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent' -H 'Content-Type: application/json' -H 'x-goog-api-key: ${escSingle(key)}' -d '${escSingle(body)}'`;
  }
  if (provider === "claude") {
    const body = JSON.stringify({ model, max_tokens: max, temperature: o.json ? 0.1 : 0.4, messages: [{ role: "user", content: prompt }] });
    return `curl -sS -m 25 -X POST 'https://api.anthropic.com/v1/messages' -H 'content-type: application/json' -H 'x-api-key: ${escSingle(key)}' -H 'anthropic-version: 2023-06-01' -d '${escSingle(body)}'`;
  }
  const payload = { model, messages: [{ role: "user", content: prompt }], temperature: o.json ? 0.1 : 0.4, max_tokens: max };
  if (o.json) payload.response_format = { type: "json_object" };
  const body = JSON.stringify(payload);
  return `curl -sS -m 25 -X POST 'https://api.openai.com/v1/chat/completions' -H 'Content-Type: application/json' -H 'Authorization: Bearer ${escSingle(key)}' -d '${escSingle(body)}'`;
}

function aiText(provider, j) {
  if (provider === "gemini") {
    const cand = (j.candidates && j.candidates[0]) || {};
    return ((cand.content && cand.content.parts) || []).map((x) => x.text || "").join("").trim();
  }
  if (provider === "claude") {
    return (j.content || []).map((c) => c.text || "").join("").trim();
  }
  const ch = (j.choices && j.choices[0]) || {};
  const msg = ch.message || {};
  if (typeof msg.content === "string") return msg.content.trim();
  if (Array.isArray(msg.content)) return msg.content.map((c) => (typeof c === "string" ? c : (c && c.text) || "")).join("").trim();
  return "";
}

function jsonInside(txt) {
  let s = String(txt || "").trim();
  s = s.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const a = s.indexOf("{");
  const b = s.lastIndexOf("}");
  if (a >= 0 && b > a) s = s.slice(a, b + 1);
  return JSON.parse(s);
}

// ── 미리알림 목록 고르기 ──────────────────────────────────────────────
const BLOCK = ["민원", "과태료", "압류", "지방세", "체납", "국민신문고", "범칙금"];

function blockedRem(title) {
  const s = String(title || "");
  for (let i = 0; i < BLOCK.length; i++) if (s.indexOf(BLOCK[i]) >= 0) return true;
  return false;
}

function dueTsOf(r) {
  if (!r || !r.due) return 9999999999999;
  const d = new Date(r.due);
  return isNaN(d.getTime()) ? 9999999999999 : d.getTime();
}

function pickRemLists(rem) {
  const lists = (rem && Array.isArray(rem.lists) ? rem.lists : []).map((l) => ({
    name: String((l && l.name) || ""),
    items: (Array.isArray(l && l.items) ? l.items : [])
      .filter((r) => r && r.name && !blockedRem(r.name))
      .sort((a, b) => dueTsOf(a) - dueTsOf(b)),
  }));
  const low = (l) => l.name.trim().toLowerCase();
  const famList = lists.find((l) => low(l) === "to do")
    || lists.find((l) => /to\s*do|todo/.test(low(l)) && !/personal/.test(low(l)))
    || lists[0]
    || { name: "", items: [] };
  const perList = lists.find((l) => /personal/.test(low(l)) && /to\s*do|todo/.test(low(l)))
    || lists.find((l) => low(l) === "personal")
    || lists.find((l) => /personal/.test(low(l)))
    || lists[0]
    || { name: "", items: [] };
  return { family: famList, personal: perList, all: lists };
}

// ── 캘린더 이벤트 → 날짜 키 ───────────────────────────────────────────
function eventSpans(ev) {
  if (!ev || !ev.s) return [];
  const startKey = dayKeyOf(ev.s);
  if (!startKey) return [];
  const endKey = ev.e ? dayKeyOf(ev.e) : "";
  if (!endKey || endKey === startKey) return [startKey];
  const start = new Date(startKey + "T00:00:00");
  const end = new Date(endKey + "T00:00:00");
  if (isNaN(end.getTime()) || end.getTime() < start.getTime()) return [startKey];
  const out = [];
  let d = start;
  let guard = 0;
  while (d.getTime() <= end.getTime() && guard < 21) {
    out.push(ymd(d));
    d = addDays(d, 1);
    guard += 1;
  }
  if (ev.a && out.length > 1) out.pop();
  return out;
}

function eventsOn(cal, key) {
  const out = [];
  (Array.isArray(cal) ? cal : []).forEach((ev) => {
    if (!ev) return;
    if (eventSpans(ev).indexOf(key) >= 0) out.push(ev);
  });
  return out.sort((a, b) => String(a.s || "").localeCompare(String(b.s || "")));
}

function dueLabel(dueIso, todayKey) {
  if (!dueIso) return "";
  const key = dayKeyOf(dueIso);
  if (!key) return "";
  if (key === todayKey) return "오늘";
  const diff = Math.round((new Date(key + "T00:00:00").getTime() - new Date(todayKey + "T00:00:00").getTime()) / 86400000);
  if (diff < 0) return `${-diff}일 지남`;
  if (diff === 0) return "오늘";
  if (diff === 1) return "내일";
  return mmdd(key);
}

function netText(bytesPerSec) {
  const n = Number(bytesPerSec) || 0;
  if (n <= 0) return "0";
  if (n >= 1048576) return `${(n / 1048576).toFixed(1)}M/s`;
  if (n >= 1024) return `${Math.round(n / 1024)}K/s`;
  return `${n}B/s`;
}

function localAnswer(raw, ctx) {
  const s = String(raw || "");
  const evs = (ctx && ctx.eventsToday) || [];
  const rem = (ctx && ctx.reminders) || [];
  if (/일정|스케줄|오늘|내일|주간|뭐\s*있|뭐야/.test(s)) {
    if (!evs.length) return ["오늘 등록된 일정이 없습니다."];
    const lines = [`오늘 일정 ${evs.length}건`];
    evs.slice(0, 4).forEach((e) => lines.push(`  ${e.time}  ${e.title}`));
    return lines;
  }
  if (/미리알림|할\s*일|투두|to\s*do/i.test(s)) {
    if (!rem.length) return ["미리알림이 비어 있습니다."];
    const lines = [`미리알림 ${rem.length}건`];
    rem.slice(0, 4).forEach((r) => lines.push(`  · ${r.name}`));
    return lines;
  }
  return [
    "API 키가 없어 로컬 규칙으로만 답합니다.",
    "일정·할 일을 적으면 그대로 등록되고, 질문은 키를 넣으면 답합니다.",
  ];
}
// core:end

/* ══════════════════════════════════════════════════════════════════════
   셸 — Calendar.app(4분 캐시) · Reminders.app(60초) · 맥 상태
   ══════════════════════════════════════════════════════════════════════ */
export const command = `
CACHE="/tmp/r770-v12-cal.json"
NOW=$(date +%s)

FRESH=0
if [ -s "$CACHE" ]; then
  MT=$(stat -f %m "$CACHE" 2>/dev/null || echo 0)
  [ $((NOW - MT)) -lt 240 ] && FRESH=1
fi

if [ "$FRESH" -eq 0 ]; then
  osascript -l JavaScript -e '
  var out = [];
  try {
    var now = new Date();
    var from = new Date(now.getFullYear(), now.getMonth() - 2, 1, 0, 0, 0);
    var to = new Date(now.getFullYear(), now.getMonth() + 3, 1, 0, 0, 0);
    var app = Application("Calendar");
    var cals = app.calendars();
    for (var i = 0; i < cals.length; i++) {
      var c = cals[i];
      var nm = "";
      try { nm = String(c.name()); } catch (e) { continue; }
      var sc = "";
      if (nm.indexOf("가족") >= 0) sc = "family";
      else if (nm.indexOf("근무") >= 0) sc = "shift";
      else if (nm.indexOf("개인") >= 0) sc = "personal";
      else continue;
      var evs = null;
      try {
        evs = c.events.whose({ startDate: { _greaterThanEquals: from } })();
      } catch (e) { evs = null; }
      if (evs) {
        var inRange = [];
        for (var v = 0; v < evs.length; v++) {
          var sd0 = null;
          try { sd0 = evs[v].startDate(); } catch (er) { continue; }
          if (sd0 && sd0.getTime() < to.getTime()) inRange.push(evs[v]);
        }
        evs = inRange;
      }
      if (!evs) {
        try {
          var all = c.events();
          evs = [];
          for (var q = 0; q < all.length; q++) {
            var d0 = null;
            try { d0 = all[q].startDate(); } catch (er) { continue; }
            if (d0 && d0.getTime() >= from.getTime() && d0.getTime() < to.getTime()) evs.push(all[q]);
          }
        } catch (e2) { evs = null; }
      }
      if (!evs) continue;
      for (var j = 0; j < evs.length && j < 400; j++) {
        var ev = evs[j];
        var st = null;
        try { st = ev.startDate(); } catch (e) { continue; }
        if (!st) continue;
        var en = null;
        try { en = ev.endDate(); } catch (e) { en = null; }
        var tt = "";
        try { tt = String(ev.summary()); } catch (e) { tt = ""; }
        var ad = false;
        try { ad = (ev.alldayEvent() === true); } catch (e) { ad = false; }
        out.push({ t: tt, s: st.toISOString(), e: en ? en.toISOString() : "", a: ad, c: nm, k: sc });
      }
    }
  } catch (e) {}
  JSON.stringify(out);
  ' > "$CACHE.tmp" 2>/dev/null
  if [ -s "$CACHE.tmp" ]; then mv "$CACHE.tmp" "$CACHE"; else rm -f "$CACHE.tmp"; fi
fi

CAL=$(cat "$CACHE" 2>/dev/null)
case "$CAL" in \\[*) : ;; *) CAL="[]" ;; esac

REM=$(osascript -l JavaScript -e '
var out = { lists: [] };
var BLOCK = ["민원", "과태료", "압류", "지방세", "체납", "국민신문고", "범칙금"];
function blocked(s) {
  var v = String(s || "");
  for (var i = 0; i < BLOCK.length; i++) { if (v.indexOf(BLOCK[i]) >= 0) return true; }
  return false;
}
try {
  var app = Application("Reminders");
  var ls = app.lists();
  for (var i = 0; i < ls.length && i < 15; i++) {
    var l = ls[i];
    var nm = "";
    try { nm = String(l.name()); } catch (e) { continue; }
    var items = null;
    try { items = l.reminders.whose({ completed: false })(); } catch (e) { items = null; }
    if (!items) {
      try {
        var allR = l.reminders();
        items = [];
        for (var q = 0; q < allR.length; q++) {
          var cp = false;
          try { cp = allR[q].completed(); } catch (e) { cp = false; }
          if (!cp) items.push(allR[q]);
        }
      } catch (e2) { items = []; }
    }
    var arr = [];
    for (var j = 0; j < items.length && j < 40; j++) {
      var r = items[j];
      var name = "";
      try { name = String(r.name()); } catch (e) { continue; }
      if (blocked(name)) continue;
      var id = "";
      try { id = String(r.id()); } catch (e) { id = ""; }
      var due = null;
      try { due = r.dueDate(); } catch (e) { due = null; }
      arr.push({ id: id, name: name, due: due ? due.toISOString() : "" });
    }
    out.lists.push({ name: nm, items: arr });
  }
} catch (e) { out.err = String(e); }
JSON.stringify(out);
' 2>/dev/null)
[ -z "$REM" ] && REM='{"lists":[]}'

# ── sys: cpu / gpu / ram / battery / net / load ──
CORES=$(sysctl -n hw.ncpu 2>/dev/null || echo 8)
[ -z "$CORES" ] && CORES=8
CPU=$(ps -A -o %cpu= 2>/dev/null | awk -v c="$CORES" '{s+=$1} END {if (c > 0) printf "%.0f", s/c}')
[ -z "$CPU" ] && CPU=0

GPU=$(ioreg -r -d 1 -w 0 -c "IOAccelerator" 2>/dev/null | grep -o '"Device Utilization %"=[0-9]*' | head -n1 | grep -o '[0-9]*$')
[ -z "$GPU" ] && GPU=0

LOAD=$(sysctl -n vm.loadavg 2>/dev/null | awk '{print $2}')
[ -z "$LOAD" ] && LOAD=0

TOTAL_MEM=$(sysctl -n hw.memsize 2>/dev/null)
[ -z "$TOTAL_MEM" ] && TOTAL_MEM=0
PSZ=$(pagesize 2>/dev/null)
[ -z "$PSZ" ] && PSZ=16384
MEM=$(vm_stat 2>/dev/null | awk -v total="$TOTAL_MEM" -v ps="$PSZ" '/Pages active:/{gsub(/[^0-9]/,"",$NF);a=$NF} /Pages wired down:/{gsub(/[^0-9]/,"",$NF);w=$NF} /Pages occupied by compressor:/{gsub(/[^0-9]/,"",$NF);c=$NF} END{used=(a+w+c)*ps/1073741824;tot=total/1073741824;pct=(tot>0)?(used/tot*100):0;printf "%.1f/%.0fG|%.0f",used,tot,pct}')
[ -z "$MEM" ] && MEM="--/--G|0"

BATT_RAW=$(pmset -g batt 2>/dev/null)
BAT=$(echo "$BATT_RAW" | grep -o '[0-9][0-9]*%' | head -n1 | tr -d '%')
[ -z "$BAT" ] && BAT=-1
BATS="ac"
if echo "$BATT_RAW" | grep -qi "discharging"; then BATS="dis"
elif echo "$BATT_RAW" | grep -qi "charging"; then BATS="chg"
elif echo "$BATT_RAW" | grep -qi "charged"; then BATS="full"
fi

SSID=$(ipconfig getsummary en0 2>/dev/null | awk -F' SSID : ' '/ SSID : /{print $2; exit}' | sed 's/["]//g' | cut -c1-18)
[ -z "$SSID" ] && SSID=$(networksetup -getairportnetwork en0 2>/dev/null | awk -F': ' '{print $2}' | cut -c1-18)
[ -z "$SSID" ] && SSID="--"

NETF="/tmp/r770-v12-net"
NET=$(netstat -ibn 2>/dev/null | awk 'NR > 1 && $1 ~ /^(en|utun|pdp_ip)/ { if ($7+0 > rx[$1]) rx[$1]=$7+0; if ($10+0 > tx[$1]) tx[$1]=$10+0 } END { r=0; t=0; for (i in rx) r+=rx[i]; for (i in tx) t+=tx[i]; printf "%.0f %.0f", r, t }')
NET_RX=$(echo "$NET" | awk '{print $1}')
NET_TX=$(echo "$NET" | awk '{print $2}')
[ -z "$NET_RX" ] && NET_RX=0
[ -z "$NET_TX" ] && NET_TX=0
CUR=$((NET_RX + NET_TX))
RATE=0
if [ -f "$NETF" ]; then
  P_T=$(awk '{print $1}' "$NETF" 2>/dev/null)
  P_B=$(awk '{print $2}' "$NETF" 2>/dev/null)
  if [ -n "$P_T" ] && [ -n "$P_B" ] && [ "$P_T" -gt 0 ] 2>/dev/null; then
    DT=$((NOW - P_T))
    [ "$DT" -lt 1 ] && DT=1
    if [ "$CUR" -ge "$P_B" ]; then RATE=$(( (CUR - P_B) / DT )); fi
  fi
fi
echo "$NOW $CUR" > "$NETF" 2>/dev/null

printf '{"cal":%s,"rem":%s,"ts":%s,"sys":{"cpu":%s,"gpu":%s,"mem":"%s","bat":%s,"bats":"%s","net":%s,"load":%s,"cores":%s,"ssid":"%s"}}' "$CAL" "$REM" "$NOW" "$CPU" "$GPU" "$MEM" "$BAT" "$BATS" "$RATE" "$LOAD" "$CORES" "$SSID"
`;

export const refreshFrequency = 60000;

export const className = `
  position: fixed;
  top: 24px;
  left: 24px;
  width: 79vw;
  min-width: 1180px;
  height: 78vh;
  min-height: 640px;
  box-sizing: border-box;
  font-family: "SF Mono", Menlo, Monaco, "Courier New", monospace;
  color: #c9d1d9;
  user-select: none;
  -webkit-font-smoothing: antialiased;
  background: rgba(16,18,21,0.93);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  border: 1px solid rgba(255,255,255,0.06);
  border-radius: 6px;
  overflow: hidden;
  box-shadow: 0 20px 60px rgba(0,0,0,0.45);
`;

/* ══════════════════════════════════════════════════════════════════════
   macOS 쪽 동작 — 등록 / 완료 / 앱 열기 / 새로고침 / 대화상자 입력
   ══════════════════════════════════════════════════════════════════════ */
const ADD_SCRIPT = [
  "on run argv",
  "  set t to item 1 of argv",
  "  set dstr to item 2 of argv",
  "  set tstr to item 3 of argv",
  "  set mmode to item 4 of argv",
  "  set namelist to item 5 of argv",
  "  set noteStr to item 6 of argv",
  '  set hasDay to (dstr is not "")',
  "  set d0 to current date",
  "  if hasDay then",
  "    set y to (text 1 thru 4 of dstr) as integer",
  "    set mo to (text 6 thru 7 of dstr) as integer",
  "    set da to (text 9 thru 10 of dstr) as integer",
  "    set day of d0 to 1",
  "    set year of d0 to y",
  "    set month of d0 to mo",
  "    set day of d0 to da",
  "    set time of d0 to 0",
  "  end if",
  '  if tstr is not "" then',
  "    set hh to (text 1 thru 2 of tstr) as integer",
  "    set mi to (text 4 thru 5 of tstr) as integer",
  "    set time of d0 to hh * 3600 + mi * 60",
  "  end if",
  '  if (not hasDay) and tstr is "" then set time of d0 to 32400',
  '  set AppleScript\'s text item delimiters to "|"',
  "  set cands to text items of namelist",
  '  set AppleScript\'s text item delimiters to ""',
  "  set chosen to missing value",
  '  if mmode is "cal" then',
  '    tell application "Calendar"',
  "      repeat with nm in cands",
  "        if chosen is missing value then",
  "          repeat with c in calendars",
  "            if name of c is (nm as text) then",
  "              set chosen to c",
  "              exit repeat",
  "            end if",
  "          end repeat",
  "        end if",
  "      end repeat",
  "      if chosen is missing value then set chosen to first calendar",
  '      set isAll to (hasDay and tstr is "")',
  "      set endD to d0 + 3600",
  "      tell chosen",
  "        set newEv to make new event with properties {summary:t, start date:d0, end date:endD, allday event:isAll}",
  '        if noteStr is not "" then set description of newEv to noteStr',
  "      end tell",
  '      return "calendar:" & (name of chosen)',
  "    end tell",
  "  else",
  '    tell application "Reminders"',
  "      repeat with nm in cands",
  "        if chosen is missing value then",
  "          repeat with l in lists",
  "            if name of l is (nm as text) then",
  "              set chosen to l",
  "              exit repeat",
  "            end if",
  "          end repeat",
  "        end if",
  "      end repeat",
  "      if chosen is missing value then set chosen to default list",
  "      if hasDay then",
  "        tell chosen to make new reminder with properties {name:t, due date:d0, remind me date:d0, body:noteStr}",
  "      else",
  "        tell chosen to make new reminder with properties {name:t, body:noteStr}",
  "      end if",
  '      return "reminder:" & (name of chosen)',
  "    end tell",
  "  end if",
  "end run",
].join("\n");

function registerEntry(p) {
  let date = p.date;
  if (p.kind === "calendar" && !date) date = ymd(new Date());
  const args = [
    `'${escSingle(p.title)}'`,
    `'${escSingle(date || "")}'`,
    `'${escSingle(p.time || "")}'`,
    `'${p.kind === "calendar" ? "cal" : "rem"}'`,
    `'${escSingle(candidatesOf(p))}'`,
    `'${escSingle(p.notes || "")}'`,
  ].join(" ");
  const cmd = `cat > /tmp/r770-v12-add.applescript <<'R770SCPT'\n${ADD_SCRIPT}\nR770SCPT\nosascript /tmp/r770-v12-add.applescript ${args} 2>&1`;
  return Promise.resolve()
    .then(() => run(cmd))
    .then((res) => {
      const out = runOut(res).trim();
      const lines = out.split("\n").filter((x) => String(x).trim());
      const last = lines.length ? lines[lines.length - 1].trim() : "";
      const ok = /^(calendar|reminder):/.test(last);
      return {
        ok,
        target: ok ? last.split(":").slice(1).join(":") : "",
        err: ok ? "" : (out.slice(0, 120) || "osascript error"),
      };
    })
    .catch((e) => ({ ok: false, target: "", err: String((e && e.message) || e) }));
}

function completeReminder(id) {
  const safe = String(id || "").replace(/["\\\n]/g, "");
  if (!safe) return;
  run(`osascript -l JavaScript -e 'Application("Reminders").reminders.byId("${safe}").completed = true;' 2>/dev/null`);
}

function refreshWidget() {
  run('rm -f /tmp/r770-v12-cal.json; osascript -e \'tell application id "tracesOf.Uebersicht" to refresh\' 2>/dev/null || osascript -e \'tell application "Übersicht" to refresh\' 2>/dev/null');
}

function launchApp(cmd) {
  run(cmd + " >/dev/null 2>&1");
}

async function dialogInput(initial) {
  const script = [
    'tell application "System Events" to activate',
    'set r to display dialog "일정 · 할 일 · 질문" default answer "' + escApple(initial || "") + '" with title "r770 v12" buttons {"cancel", "run"} default button "run"',
    "return text returned of r",
  ].join("\n");
  const res = await run(`osascript <<'R770DLOG'\n${script}\nR770DLOG\n`);
  const out = runOut(res).replace(/\n+$/, "");
  if (!out || /execution error|User canceled|-128/.test(out)) return null;
  const clean = out.split("\n").filter((x) => x.trim()).pop() || "";
  return clean.trim() || null;
}

/* ══════════════════════════════════════════════════════════════════════
   타이포 · 격자 · 스타일
   글자 단계: 10.5 / 12 / 13 / 15
   ══════════════════════════════════════════════════════════════════════ */
const GAP = 20;
const PAD = "12px 14px";

const S = {
  root: { position: "absolute", inset: 0, display: "flex", flexDirection: "column", gap: GAP, padding: GAP, boxSizing: "border-box" },
  scan: {
    position: "absolute",
    inset: 0,
    pointerEvents: "none",
    backgroundImage: "repeating-linear-gradient(to bottom, rgba(74,222,128,0.045) 0px, rgba(74,222,128,0.045) 1px, transparent 1px, transparent 3px)",
    opacity: 0.55,
  },
  top: { display: "flex", gap: GAP, flex: "0 0 120px", minHeight: 0, position: "relative" },
  bottom: { display: "flex", gap: GAP, flex: 1, minHeight: 0, position: "relative" },

  panel: {
    position: "relative",
    background: T.panel,
    border: "1px solid " + T.line,
    borderRadius: 5,
    padding: PAD,
    boxSizing: "border-box",
    minWidth: 0,
    minHeight: 0,
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
  },
  sysPanel: { flex: "0 0 46%", minWidth: 430 },
  launchPanel: { flex: "1 1 auto" },
  calPanel: { flex: "0 0 55%", minWidth: 0 },
  rightCol: { flex: "1 1 auto", minWidth: 0, display: "flex", flexDirection: "column", gap: GAP },
  remPanel: { flex: "0 0 41%", minHeight: 0 },
  aiPanel: { flex: "1 1 auto", minHeight: 0 },

  head: { display: "flex", alignItems: "center", gap: 8, height: 16, flexShrink: 0, fontSize: 10.5 },
  headRight: { marginLeft: "auto", display: "flex", alignItems: "center", gap: 8, fontSize: 10.5 },

  cmt: { fontSize: 10.5, color: T.cmt, fontStyle: "italic" },
  kw: { fontSize: 12, color: T.kw },
  op: { fontSize: 12, color: T.op },
  ident: { fontSize: 12, color: T.cyan },
  str: { fontSize: 12, color: T.str },
  code: { fontSize: 12, color: T.text },

  gridSys: { display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 24, rowGap: 0, marginTop: 8, flex: 1, alignContent: "center" },
  metric: { display: "flex", alignItems: "center", gap: 8, height: 24, minWidth: 0 },
  mKey: { fontSize: 12, color: T.kw, width: 46, flexShrink: 0 },
  bar: { position: "relative", width: 88, height: 4, flexShrink: 0, background: "#20242a", borderRadius: 1, overflow: "hidden" },
  barFill: { position: "absolute", left: 0, top: 0, height: "100%", borderRadius: 1 },
  mVal: { fontSize: 12, color: T.text, flex: 1, textAlign: "right", fontVariantNumeric: "tabular-nums", overflow: "hidden", whiteSpace: "nowrap" },

  launchRow: { display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap", flexShrink: 0 },
  launchBtn: {
    display: "inline-flex",
    alignItems: "center",
    height: 26,
    padding: "0 10px",
    border: "1px solid " + T.line,
    borderRadius: 3,
    fontSize: 12,
    color: T.text,
    background: "transparent",
    cursor: "pointer",
  },
  launchBtnHot: { border: "1px solid " + T.violet, color: T.violet, background: "rgba(179,136,255,0.08)", textShadow: "0 0 8px rgba(179,136,255,0.35)" },
  launchCmd: { marginTop: 6, fontSize: 10.5, height: 14, overflow: "hidden", whiteSpace: "nowrap", flexShrink: 0 },

  month: { fontSize: 13, color: T.text },
  year: { fontSize: 10.5, color: T.sub },
  navGroup: { display: "flex", gap: 4 },
  navBtn: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    height: 18,
    minWidth: 18,
    padding: "0 6px",
    border: "1px solid " + T.line,
    borderRadius: 3,
    fontSize: 10.5,
    color: T.sub,
    cursor: "pointer",
    lineHeight: "16px",
  },
  navBtnHot: { border: "1px solid " + T.cyan, color: T.cyan },

  decl: { display: "flex", alignItems: "baseline", gap: 4, height: 18, marginTop: 4, flexShrink: 0 },

  weekHead: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2, marginTop: 4, flexShrink: 0 },
  weekCell: { fontSize: 10.5, color: T.cmt, textAlign: "center", height: 14, lineHeight: "14px", fontStyle: "italic" },

  gridCal: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gridTemplateRows: "repeat(6, minmax(26px, 1fr))", gap: 2, marginTop: 2, flex: "1 1 auto", minHeight: 0, maxHeight: 258 },
  cell: { position: "relative", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, cursor: "pointer", borderRadius: 3, border: "1px solid transparent" },
  dayNum: { fontSize: 12, lineHeight: "17px", width: 19, height: 19, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 2, fontVariantNumeric: "tabular-nums" },
  dayNumToday: { border: "1px solid " + T.cyan, color: T.cyan },
  dayNumSel: { background: T.cyan, color: T.bg },
  dayNumDim: { color: "#3f4650" },
  dots: { display: "flex", gap: 3, height: 4, alignItems: "center" },
  dot: { width: 3.5, height: 3.5, borderRadius: 2 },

  sep: { height: 1, background: T.line, marginTop: 10, flexShrink: 0 },
  dayHead: { display: "flex", alignItems: "center", gap: 8, height: 20, marginTop: 8, flexShrink: 0, fontSize: 10.5 },
  agenda: { flex: "1 1 auto", minHeight: 0, overflowY: "auto", overflowX: "hidden", marginTop: 2 },
  evRow: { display: "flex", alignItems: "center", gap: 8, height: 20, minWidth: 0 },
  evTime: { fontSize: 12, color: T.num, width: 42, flexShrink: 0, fontVariantNumeric: "tabular-nums" },
  evDot: { width: 4, height: 4, borderRadius: 2, flexShrink: 0 },
  evTitle: { fontSize: 12, color: T.text, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  evCal: { fontSize: 10.5, color: T.cmt, flexShrink: 0, maxWidth: 96, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  addLine: { display: "flex", alignItems: "center", gap: 6, height: 18, marginTop: 4, flexShrink: 0, cursor: "pointer", fontSize: 10.5, color: T.sub },
  emptyLine: { fontSize: 10.5, color: T.cmt, fontStyle: "italic", padding: "4px 0 4px 2px" },
  closers: { fontSize: 10.5, color: T.cmt, fontStyle: "italic", marginTop: 2, flexShrink: 0 },

  remHead: { display: "flex", alignItems: "center", gap: 8, height: 16, flexShrink: 0, fontSize: 10.5 },
  togGroup: { display: "flex", gap: 12, marginLeft: "auto" },
  tog: { fontSize: 10.5, color: T.sub, cursor: "pointer", padding: "0 0 2px 0", borderBottom: "1px solid transparent" },
  togOn: { fontSize: 10.5, color: T.text, cursor: "pointer", padding: "0 0 2px 0", borderBottom: "1px solid " + T.cyan },
  remCount: { fontSize: 10.5, color: T.cmt, marginLeft: 4, flexShrink: 0, maxWidth: 120, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  block: { flex: "1 1 auto", minHeight: 0, overflowY: "auto", overflowX: "hidden", marginTop: 6 },
  line: { display: "flex", alignItems: "center", gap: 8, height: 19, minWidth: 0, flexShrink: 0 },
  tokens: { display: "flex", alignItems: "center", minWidth: 0, flex: "1 1 auto", gap: 0, whiteSpace: "pre", overflow: "hidden" },
  gutter: { fontSize: 10.5, color: "#3f4650", width: 16, flexShrink: 0, textAlign: "right", fontVariantNumeric: "tabular-nums" },
  check: { fontSize: 12, color: T.cyan, cursor: "pointer", flexShrink: 0 },
  checkHot: { fontSize: 12, color: T.green, cursor: "pointer", flexShrink: 0, textShadow: "0 0 8px rgba(74,222,128,0.4)" },
  objKey: { fontSize: 12, color: T.kw },
  objStr: { fontSize: 12, color: T.str },
  objNum: { fontSize: 12, color: T.num },
  objDue: { fontSize: 12, color: T.str2 },
  objDueLate: { fontSize: 12, color: T.red },

  chips: { display: "flex", alignItems: "center", gap: 5, marginLeft: "auto" },
  chip: { fontSize: 10.5, color: T.sub, border: "1px solid " + T.line, borderRadius: 3, padding: "1px 6px", cursor: "pointer", whiteSpace: "nowrap" },
  chipOn: { fontSize: 10.5, color: T.violet, border: "1px solid rgba(179,136,255,0.6)", background: "rgba(179,136,255,0.1)", borderRadius: 3, padding: "1px 6px", cursor: "pointer", whiteSpace: "nowrap", textShadow: "0 0 8px rgba(179,136,255,0.45)" },
  chipDim: { fontSize: 10.5, color: "#3f4650", border: "1px solid " + T.line, borderRadius: 3, padding: "1px 6px", cursor: "pointer", whiteSpace: "nowrap" },
  divY: { width: 1, height: 11, background: T.line, margin: "0 2px" },

  log: { flex: "1 1 auto", minHeight: 0, overflowY: "auto", overflowX: "hidden", marginTop: 8 },
  logLine: { display: "flex", gap: 6, fontSize: 12, lineHeight: "17px", whiteSpace: "pre-wrap", wordBreak: "break-word" },
  preDot: { flexShrink: 0, width: 34, fontSize: 10.5, lineHeight: "17px" },

  promptRow: { display: "flex", alignItems: "center", gap: 1, height: 28, marginTop: 8, paddingTop: 8, borderTop: "1px solid " + T.line, flexShrink: 0, fontSize: 12, whiteSpace: "pre" },
  input: {
    flex: "1 1 auto",
    minWidth: 20,
    height: 17,
    background: "transparent",
    border: "none",
    outline: "none",
    color: T.text,
    fontFamily: "inherit",
    fontSize: 12,
    padding: 0,
    margin: 0,
    caretColor: T.cyan,
    userSelect: "text",
    WebkitUserSelect: "text",
  },
  cursorBlock: { width: 7, height: 13, background: T.green, opacity: 0.9, flexShrink: 0, animation: "v12blink 1.1s step-end infinite" },
  runBtn: { fontSize: 10.5, color: T.sub, border: "1px solid " + T.line, borderRadius: 3, padding: "1px 6px", cursor: "pointer", flexShrink: 0, marginLeft: 4 },
  runBtnHot: { fontSize: 10.5, color: T.violet, border: "1px solid " + T.violet, borderRadius: 3, padding: "1px 6px", cursor: "pointer", flexShrink: 0, marginLeft: 4 },
};

/* ══════════════════════════════════════════════════════════════════════
   화면
   ══════════════════════════════════════════════════════════════════════ */
let lastGoodRoot = null;

function parseRoot(output) {
  try {
    const j = JSON.parse(output || "{}");
    if (j && (Array.isArray(j.cal) || j.rem || j.sys)) {
      lastGoodRoot = j;
      return j;
    }
  } catch (e) {}
  return lastGoodRoot || {};
}

const SCOPE_DOT = { family: T.amber, personal: T.cyan, shift: T.green, "": T.sub };
const SCOPE_NAME = { family: "family", personal: "personal", shift: "shift" };

function TerminalDesk({ output }) {
  const root = parseRoot(output);
  const cal = Array.isArray(root.cal) ? root.cal : [];
  const rem = root.rem || { lists: [] };
  const sys = root.sys || {};

  const [monthOffset, setMonthOffset] = React.useState(0);
  const [sel, setSel] = React.useState("");
  const [tab, setTab] = React.useState("family");
  const [input, setInput] = React.useState("");
  const [log, setLog] = React.useState([
    { id: "b1", pre: "//", preColor: null, s: "terminal desk ready · logan@mac", tone: "dim" },
    { id: "b2", pre: "//", preColor: null, s: "enter = 일정/할일 등록 · '?' = ask() · esc = clear", tone: "dim" },
  ]);
  const [busy, setBusy] = React.useState(false);
  const [model, setModel] = React.useState("all");
  const [hover, setHover] = React.useState("");
  const [doneIds, setDoneIds] = React.useState({});
  const [clock, setClock] = React.useState(new Date());

  const logRef = React.useRef(null);
  const inputRef = React.useRef(null);
  const idRef = React.useRef(0);

  React.useEffect(() => {
    const t = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  React.useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [log]);

  // ── 날짜 ──
  const todayKey = ymd(clock);
  const selKey = sel || todayKey;
  const view = new Date(clock.getFullYear(), clock.getMonth() + monthOffset, 1);
  const firstDow = (view.getDay() + 6) % 7;
  const gridStart = new Date(view.getFullYear(), view.getMonth(), 1 - firstDow);
  const cells = [];
  for (let i = 0; i < 42; i++) cells.push(addDays(gridStart, i));

  const dotMap = {};
  cal.forEach((ev) => {
    if (!ev) return;
    const sc = ev.k || "";
    eventSpans(ev).forEach((k) => {
      if (!dotMap[k]) dotMap[k] = {};
      dotMap[k][sc] = true;
    });
  });

  const dayEvents = eventsOn(cal, selKey);
  const todayEvents = eventsOn(cal, todayKey);

  const lists = pickRemLists(rem);
  const activeList = tab === "family" ? lists.family : lists.personal;
  const items = activeList.items.filter((r) => !doneIds[r.id]).slice(0, 30);

  // ── 로그 ──
  function push(s, tone, pre, preColor) {
    idRef.current += 1;
    const id = "l" + idRef.current;
    setLog((prev) => prev.concat([{ id, s, tone: tone || "dim", pre: pre || "", preColor: preColor || null }]));
    return id;
  }
  function patchLine(id, obj) {
    setLog((prev) => prev.map((l) => (l.id === id ? Object.assign({}, l, obj) : l)));
  }

  const ctx = {
    eventsToday: todayEvents.map((e) => ({ time: e.a ? "종일" : hhmm(e.s), title: e.t || "(제목 없음)" })),
    reminders: lists.family.items.map((r) => ({ name: r.name })),
  };

  function providerFor(m) {
    if (m === "siri") return null;
    if (m === "all") {
      const ready = aiReady();
      return ready.length ? ready[0] : null;
    }
    return aiKey(m) ? m : null;
  }

  function focusInput(prefill) {
    if (typeof prefill === "string") setInput(prefill);
    const el = inputRef.current;
    if (el) {
      try {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      } catch (e) {}
    }
    setTimeout(() => {
      const el2 = inputRef.current;
      if (el2) { try { el2.focus(); } catch (e) {} }
    }, 80);
  }

  async function flowAdd(text, now) {
    const t0 = Date.now();
    const rule = parseNatural(text, now);
    const p1 = push(`parse · "${text}"`, "run", "[1/4]", T.pink);
    await sleep(280);
    patchLine(p1, { tone: "dim" });

    const prov = providerFor(model);
    const p2 = push(`classify · ${prov ? aiModel(prov) : "local rules"}`, "run", "[2/4]", T.pink);
    let plan = rule;
    let usedAi = false;
    let aiErr = "";
    if (prov) {
      try {
        const res = await run(aiRequest(prov, aiPromptAdd(text, now), { json: true, max: 300 }));
        const txt = runOut(res);
        let j = null;
        try { j = JSON.parse(txt); } catch (e) { j = null; }
        if (j && j.error) throw new Error(String((j.error && j.error.message) || j.error));
        const body = j ? aiText(prov, j) : "";
        if (!body) throw new Error("no answer");
        plan = mergeAi(rule, jsonInside(body));
        usedAi = true;
      } catch (e) {
        aiErr = String((e && e.message) || e).slice(0, 40);
      }
    }
    patchLine(p2, {
      s: `classify → ${plan.scope} · ${whenLabel(plan)}${usedAi ? "" : "  (local rules · no key)"}`,
      tone: usedAi ? "ok" : "amber",
    });
    if (!usedAi && aiErr) push(`! ai ${aiErr}`, "red", "  ", null);
    await sleep(240);

    const applyLabel = plan.kind === "calendar" ? `Calendar.app ${plan.target}` : `Reminders.app ${plan.target}`;
    const p3 = push(`apply · ${applyLabel}`, "run", "[3/4]", T.pink);
    await sleep(200);
    const res = await registerEntry(plan);
    if (res.ok) {
      patchLine(p3, { s: `apply · ${applyLabel}${res.target && res.target !== plan.target ? " → " + res.target : ""}`, tone: "dim" });
      await sleep(260);
      push(`committed · ${whenLabel(plan)} · ${plan.title}`, "ok", "✓", T.green);
      const secs = ((Date.now() - t0) / 1000).toFixed(1);
      push(`resolved in ${secs}s`, "dim", "→", T.violet);
      refreshWidget();
    } else {
      patchLine(p3, { s: `apply · ${applyLabel}`, tone: "red" });
      await sleep(160);
      push(`${res.err || "failed"}`, "red", "✗", T.red);
    }
  }

  async function flowAsk(text, now) {
    const t0 = Date.now();
    push(`await ask("${text}")`, "prompt", ">", T.violet);
    const prov = providerFor(model);
    if (!prov) {
      push(model === "siri" ? "siri · local" : "local rules · no key", "amber", "·", T.violet);
      await sleep(240);
      const lines = localAnswer(text, ctx);
      for (let i = 0; i < lines.length; i++) { push(lines[i], "ans", " ", null); await sleep(150); }
      push(`resolved in ${((Date.now() - t0) / 1000).toFixed(1)}s`, "dim", "→", T.violet);
      return;
    }
    const m = aiModel(prov);
    const p = push(`calling ${m}`, "run", "·", T.violet);
    let body = "";
    try {
      const res = await run(aiRequest(prov, questionPrompt(text, ctx, now), { max: 500 }));
      const txt = runOut(res);
      let j = null;
      try { j = JSON.parse(txt); } catch (e) { j = null; }
      if (j && j.error) throw new Error("api error");
      if (j) body = aiText(prov, j);
    } catch (e) {
      body = "";
    }
    if (!body) {
      patchLine(p, { s: `${m} · no response`, tone: "red" });
      const lines = localAnswer(text, ctx);
      for (let i = 0; i < lines.length; i++) { push(lines[i], "ans", " ", null); await sleep(140); }
      push("local fallback", "amber", "→", T.violet);
      return;
    }
    patchLine(p, { s: `${m} · ${body.length} chars`, tone: "dim" });
    const lines = body.split(/\n+/).map((x) => x.trim()).filter(Boolean).slice(0, 14);
    for (let i = 0; i < lines.length; i++) { push(lines[i], "ans", " ", null); await sleep(140); }
    push(`resolved in ${((Date.now() - t0) / 1000).toFixed(1)}s`, "ok", "✓", T.green);
  }

  async function submit(raw) {
    const text = String(raw || "").trim();
    if (!text || busy) return;
    setBusy(true);
    setInput("");
    push(`logan@mac ~ $ ${text}`, "dim", "$", T.green);
    const now = new Date();
    try {
      if (modeOf(text) === "ask") await flowAsk(text, now);
      else await flowAdd(text, now);
    } catch (e) {
      push(String((e && e.message) || e).slice(0, 80), "red", "✗", T.red);
    }
    setBusy(false);
  }

  async function viaDialog() {
    const res = await dialogInput(input);
    if (res) submit(res);
  }

  function completeItem(item) {
    const id = String(item.id || "");
    if (!id) return;
    setDoneIds((prev) => Object.assign({}, prev, { [id]: true }));
    push(`completed · '${item.name}'`, "ok", "[x]", T.green);
    completeReminder(id);
    setTimeout(() => refreshWidget(), 600);
  }

  // ── sys 값 ──
  const cpu = pctOf(sys.cpu);
  const gpu = pctOf(sys.gpu);
  const memParts = String(sys.mem || "").split("|");
  const memText = memParts[0] || "--/--G";
  const memPct = pctOf(memParts[1]);
  const batNum = Number(sys.bat);
  const batOn = isFinite(batNum) && batNum >= 0;
  const bat = batOn ? pctOf(batNum) : 0;
  const bats = String(sys.bats || "ac");
  const batTxt = !batOn ? "'ac'" : bats === "chg" ? `${bat}%·chg` : bats === "dis" ? `${bat}%` : bats === "full" ? `${bat}%·full` : `${bat}%·ac`;
  const netRate = Number(sys.net) || 0;
  const load = Number(sys.load) || 0;
  const cores = Number(sys.cores) || 8;
  const ssid = String(sys.ssid || "--");

  const metrics = [
    { k: "cpu", pct: cpu, val: `${cpu}%`, color: T.cyan },
    { k: "gpu", pct: gpu, val: `${gpu}%`, color: T.violet },
    { k: "ram", pct: memPct, val: memText, color: T.green },
    { k: "bat", pct: bat, val: batTxt, color: batOn && bat < 20 ? T.red : batOn && bat < 50 ? T.amber : T.green },
    { k: "net", pct: pctOf(Math.min(100, (netRate / 4194304) * 100)), val: netText(netRate), color: T.cyan },
    { k: "load", pct: pctOf(Math.min(100, (load / Math.max(1, cores)) * 100)), val: load.toFixed(2), color: T.violet },
  ];

  const launchers = [
    { k: "finder", label: "finder", cmd: "open -a Finder" },
    { k: "settings", label: "settings", cmd: "open -a \"System Settings\" 2>/dev/null || open x-apple.systempreferences:" },
    { k: "terminal", label: "terminal", cmd: "open -a Terminal" },
    { k: "iterm", label: "iterm", cmd: "open -a iTerm 2>/dev/null || open -a Terminal" },
  ];

  const chips = [
    { k: "all", label: "All" },
    { k: "openai", label: "GPT" },
    { k: "gemini", label: "Gemini" },
    { k: "claude", label: "Claude" },
  ];

  function chipStyle(c) {
    const available = c.k === "all" ? aiReady().length > 0 : aiKey(c.k).length > 0;
    if (model === c.k) return S.chipOn;
    return available ? S.chip : S.chipDim;
  }

  const clockText = `${mmdd(todayKey)} ${DAY_KO[clock.getDay()].toUpperCase()} ${pad(clock.getHours())}:${pad(clock.getMinutes())}`;
  const hoverCmd = hover.indexOf("launch:") === 0 ? launchers.find((x) => "launch:" + x.k === hover) : null;
  const selDate = new Date(selKey + "T00:00:00");
  const isViewMonth = selDate.getMonth() === view.getMonth() && selDate.getFullYear() === view.getFullYear();

  return (
    <div style={S.root}>
      <style>{`
        @keyframes v12blink { 0%, 49% { opacity: 0.9 } 50%, 100% { opacity: 0 } }
        ::-webkit-scrollbar { width: 6px; height: 6px }
        ::-webkit-scrollbar-thumb { background: #2b3038; border-radius: 3px }
        ::-webkit-scrollbar-track { background: transparent }
        input::placeholder { color: #4f5b69 }
      `}</style>
      <div style={S.scan} />

      {/* ── 위 단 ── */}
      <div style={S.top}>
        <div style={Object.assign({}, S.panel, S.sysPanel)}>
          <div style={S.head}>
            <span style={{ color: T.pink, fontSize: 10.5 }}>//</span>
            <span style={S.cmt}>── sys ──────────────</span>
            <span style={S.headRight}>
              <span style={S.cmt}>wifi:</span>
              <span style={{ color: T.str, fontSize: 10.5 }}>{ssid}</span>
            </span>
          </div>
          <div style={S.gridSys}>
            {metrics.map((mt) => (
              <div key={mt.k} style={S.metric}>
                <span style={S.mKey}>{mt.k}:</span>
                <span style={S.bar}>
                  <span style={Object.assign({}, S.barFill, { width: `${mt.pct}%`, background: mt.color })} />
                </span>
                <span style={S.mVal}>{mt.val}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={Object.assign({}, S.panel, S.launchPanel)}>
          <div style={S.head}>
            <span style={{ color: T.pink, fontSize: 10.5 }}>//</span>
            <span style={S.cmt}>── launch ───────────</span>
            <span style={S.headRight}>
              <span style={{ color: T.cyan, fontSize: 10.5 }}>logan@mac</span>
              <span style={{ color: T.sub, fontSize: 10.5, fontVariantNumeric: "tabular-nums" }}>{clockText}</span>
            </span>
          </div>
          <div style={{ marginTop: 6, fontSize: 12, whiteSpace: "nowrap", overflow: "hidden", flexShrink: 0 }}>
            <span style={S.kw}>import</span>
            <span style={S.op}> {"{"} </span>
            <span style={S.ident}>finder</span>
            <span style={S.op}>, </span>
            <span style={S.ident}>settings</span>
            <span style={S.op}>, </span>
            <span style={S.ident}>terminal</span>
            <span style={S.op}> {"}"} </span>
            <span style={S.kw}>from</span>
            <span style={S.str}> 'apps'</span>
            <span style={S.op}>;</span>
          </div>
          <div style={S.launchRow}>
            {launchers.map((l) => (
              <span
                key={l.k}
                style={hover === "launch:" + l.k ? Object.assign({}, S.launchBtn, S.launchBtnHot) : S.launchBtn}
                onMouseEnter={() => setHover("launch:" + l.k)}
                onMouseLeave={() => setHover("")}
                onClick={() => launchApp(l.cmd)}
              >
                {l.label}
              </span>
            ))}
          </div>
          <div style={S.launchCmd}>
            {hoverCmd
              ? <span><span style={{ color: T.cmt }}>{"// "}</span><span style={{ color: T.green }}>{"$ " + hoverCmd.cmd.split(" || ")[0]}</span></span>
              : <span style={{ color: T.cmt }}>{"// click to open"}</span>}
          </div>
        </div>
      </div>

      {/* ── 아래 단 ── */}
      <div style={S.bottom}>
        {/* 캘린더 */}
        <div style={Object.assign({}, S.panel, S.calPanel)}>
          <div style={S.head}>
            <span style={{ color: T.pink, fontSize: 10.5 }}>/*</span>
            <span style={{ color: T.cmt, fontSize: 10.5, fontStyle: "italic" }}>calendar.js</span>
            <span style={{ color: T.pink, fontSize: 10.5 }}>*/</span>
            <span style={S.headRight}>
              <span style={S.month}>{view.getMonth() + 1}월</span>
              <span style={S.year}>{view.getFullYear()}</span>
              <span style={S.navGroup}>
                <span
                  style={hover === "nav:prev" ? Object.assign({}, S.navBtn, S.navBtnHot) : S.navBtn}
                  onMouseEnter={() => setHover("nav:prev")}
                  onMouseLeave={() => setHover("")}
                  onClick={() => setMonthOffset((o) => o - 1)}
                >
                  {"<"}
                </span>
                <span
                  style={hover === "nav:today" ? Object.assign({}, S.navBtn, S.navBtnHot) : S.navBtn}
                  onMouseEnter={() => setHover("nav:today")}
                  onMouseLeave={() => setHover("")}
                  onClick={() => { setMonthOffset(0); setSel(""); }}
                >
                  today
                </span>
                <span
                  style={hover === "nav:next" ? Object.assign({}, S.navBtn, S.navBtnHot) : S.navBtn}
                  onMouseEnter={() => setHover("nav:next")}
                  onMouseLeave={() => setHover("")}
                  onClick={() => setMonthOffset((o) => o + 1)}
                >
                  {">"}
                </span>
              </span>
            </span>
          </div>

          <div style={S.decl}>
            <span style={S.kw}>const</span>
            <span style={S.ident}>calendar</span>
            <span style={S.op}>= {"{"}</span>
          </div>

          <div style={S.weekHead}>
            {HEAD_EN.map((d, i) => (
              <span key={d} style={Object.assign({}, S.weekCell, i >= 5 ? { color: "#4a5560" } : null)}>{d}</span>
            ))}
          </div>

          <div style={S.gridCal}>
            {cells.map((d) => {
              const k = ymd(d);
              const inMonth = d.getMonth() === view.getMonth();
              const isToday = k === todayKey;
              const isSel = k === selKey;
              const dots = dotMap[k] || {};
              const dotKeys = ["family", "personal", "shift"].filter((x) => dots[x]);
              return (
                <div
                  key={k}
                  style={Object.assign({}, S.cell, isSel ? { background: "rgba(76,194,255,0.07)", border: "1px solid rgba(76,194,255,0.22)" } : null)}
                  onClick={() => setSel(k)}
                >
                  <span
                    style={Object.assign(
                      {},
                      S.dayNum,
                      isSel ? S.dayNumSel : isToday ? S.dayNumToday : null,
                      !inMonth && !isSel && !isToday ? S.dayNumDim : null
                    )}
                    onClick={(e) => {
                      if (e && e.stopPropagation) e.stopPropagation();
                      setSel(k);
                      focusInput(`${mmdd(k)} `);
                    }}
                  >
                    {d.getDate()}
                  </span>
                  <span style={S.dots}>
                    {dotKeys.map((x) => (
                      <span key={x} style={Object.assign({}, S.dot, { background: SCOPE_DOT[x] })} />
                    ))}
                  </span>
                </div>
              );
            })}
          </div>

          <div style={S.sep} />
          <div style={S.dayHead}>
            <span style={{ color: T.pink, fontSize: 10.5 }}>//</span>
            <span style={{ color: T.cmt, fontSize: 10.5, fontStyle: "italic" }}>
              {mmdd(selKey)} {DAY_KO[selDate.getDay()]}
              {isViewMonth ? "" : " (다른 달)"}
            </span>
            <span style={{ marginLeft: "auto", color: T.sub, fontSize: 10.5 }}>{dayEvents.length} ev</span>
          </div>
          <div style={S.agenda}>
            {dayEvents.length === 0 && <div style={S.emptyLine}>{"// 일정 없음"}</div>}
            {dayEvents.slice(0, 12).map((ev, i) => (
              <div key={`${ev.s}-${i}`} style={S.evRow}>
                <span style={S.evTime}>{ev.a ? "종일" : hhmm(ev.s) || "--:--"}</span>
                <span style={Object.assign({}, S.evDot, { background: SCOPE_DOT[ev.k || ""] })} />
                <span style={S.evTitle}>{ev.t || "(제목 없음)"}</span>
                <span style={S.evCal}>{SCOPE_NAME[ev.k || ""] || ""}</span>
              </div>
            ))}
          </div>
          <div style={S.addLine} onClick={() => focusInput(`${mmdd(selKey)} `)}>
            <span style={{ color: T.violet, fontSize: 12 }}>+</span>
            <span style={{ color: T.cmt }}>add</span>
            <span style={{ color: "#4a5560" }}>{`· ${mmdd(selKey)}`}</span>
          </div>
          <div style={S.closers}>{"};"}</div>
        </div>

        {/* 미리알림 + AI */}
        <div style={S.rightCol}>
          <div style={Object.assign({}, S.panel, S.remPanel)}>
            <div style={S.remHead}>
              <span style={{ color: T.pink, fontSize: 10.5 }}>/*</span>
              <span style={{ color: T.cmt, fontSize: 10.5, fontStyle: "italic" }}>reminders.js</span>
              <span style={{ color: T.pink, fontSize: 10.5 }}>*/</span>
              <span style={S.togGroup}>
                <span
                  style={tab === "personal" ? S.togOn : S.tog}
                  onMouseEnter={() => setHover("tab:personal")}
                  onMouseLeave={() => setHover("")}
                  onClick={() => setTab("personal")}
                >
                  Personal
                </span>
                <span
                  style={tab === "family" ? S.togOn : S.tog}
                  onMouseEnter={() => setHover("tab:family")}
                  onMouseLeave={() => setHover("")}
                  onClick={() => setTab("family")}
                >
                  Family
                </span>
              </span>
            </div>
            <div style={S.block}>
              <div style={S.line}>
                <span style={S.gutter}>01</span>
                <span style={S.tokens}>
                  <span style={S.kw}>const </span>
                  <span style={S.ident}>todos</span>
                  <span style={S.op}>{" = ["}</span>
                  <span style={{ paddingLeft: 10, fontSize: 10.5, color: T.cmt }}>{`// ${activeList.name || "--"}`}</span>
                </span>
              </div>
              {items.length === 0 && (
                <div style={S.line}>
                  <span style={S.gutter}>02</span>
                  <span style={S.emptyLine}>{"// 미리알림 없음"}</span>
                </div>
              )}
              {items.map((it, i) => {
                const dl = dueLabel(it.due, todayKey);
                const overdue = dl.indexOf("지남") >= 0;
                const label = it.name.length > 20 ? it.name.slice(0, 19) + "…" : it.name;
                return (
                  <div key={it.id || i} style={S.line}>
                    <span style={S.gutter}>{pad(i + 2)}</span>
                    <span
                      style={hover === "rem:" + (it.id || i) ? S.checkHot : S.check}
                      onMouseEnter={() => setHover("rem:" + (it.id || i))}
                      onMouseLeave={() => setHover("")}
                      onClick={() => completeItem(it)}
                    >
                      {hover === "rem:" + (it.id || i) ? "[x]" : "[ ]"}
                    </span>
                    <span style={S.tokens}>
                      <span style={S.op}>{"{"} </span>
                      <span style={S.objKey}>id</span>
                      <span style={S.op}>:</span>
                      <span style={S.objNum}>{String(i + 1)}</span>
                      <span style={S.op}>{", "}</span>
                      <span style={S.objKey}>text</span>
                      <span style={S.op}>:</span>
                      <span style={S.objStr}>{`'${label}'`}</span>
                      {dl ? (
                        <span>
                          <span style={S.op}>{", "}</span>
                          <span style={S.objKey}>due</span>
                          <span style={S.op}>:</span>
                          <span style={overdue ? S.objDueLate : S.objDue}>{`'${dl}'`}</span>
                        </span>
                      ) : null}
                      <span style={S.op}>{" },"}</span>
                    </span>
                  </div>
                );
              })}
              <div style={S.line}>
                <span style={S.gutter} />
                <span style={S.op}>];</span>
              </div>
            </div>
          </div>

          <div style={Object.assign({}, S.panel, S.aiPanel)}>
            <div style={S.remHead}>
              <span style={{ color: T.pink, fontSize: 10.5 }}>/*</span>
              <span style={{ color: T.cmt, fontSize: 10.5, fontStyle: "italic" }}>ai.js</span>
              <span style={{ color: T.pink, fontSize: 10.5 }}>*/</span>
              <span style={S.chips}>
                {chips.map((c) => (
                  <span key={c.k} style={chipStyle(c)} onClick={() => setModel(c.k)}>{c.label}</span>
                ))}
                <span style={S.divY} />
                <span
                  style={model === "siri" ? S.chipOn : S.chipDim}
                  onClick={() => setModel(model === "siri" ? "all" : "siri")}
                >
                  Siri
                </span>
              </span>
            </div>

            <div style={S.log} ref={logRef}>
              <div style={{ marginTop: "auto" }}>
                {log.map((l) => (
                  <div key={l.id} style={S.logLine}>
                    <span
                      style={Object.assign({}, S.preDot, {
                        color: l.preColor || T.cmt,
                        textShadow: l.tone === "ok" ? "0 0 8px rgba(74,222,128,0.35)" : null,
                      })}
                    >
                      {l.pre}
                    </span>
                    <span style={{ color: logColor(l.tone), textShadow: l.tone === "ok" ? "0 0 8px rgba(74,222,128,0.28)" : null }}>
                      {l.s}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div style={S.promptRow}>
              <span style={{ color: T.green, fontSize: 12 }}>{">"}</span>
              <span style={S.kw}>await</span>
              <span style={S.ident}>ask</span>
              <span style={S.op}>(</span>
              <span style={{ color: T.str2 }}>"</span>
              <input
                ref={inputRef}
                style={S.input}
                value={input}
                placeholder="내일 7시 해인이랑 저녁 · 우유 사기 · ?오늘 일정"
                disabled={busy}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") { e.preventDefault(); submit(input); }
                  if (e.key === "Escape") { setInput(""); }
                }}
              />
              <span style={{ color: T.str2 }}>"</span>
              <span style={S.op}>)</span>
              <span style={S.cursorBlock} />
              <span
                style={hover === "run" ? S.runBtnHot : S.runBtn}
                onMouseEnter={() => setHover("run")}
                onMouseLeave={() => setHover("")}
                onClick={viaDialog}
              >
                dialog
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function logColor(tone) {
  if (tone === "ok") return T.green;
  if (tone === "red") return T.red;
  if (tone === "amber") return T.amber;
  if (tone === "ans") return T.text;
  if (tone === "prompt") return T.violet;
  if (tone === "run") return "#9aa5b4";
  return T.sub;
}

export const render = ({ output }) => <TerminalDesk output={output} />;
