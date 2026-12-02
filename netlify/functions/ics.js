exports.handler = async function(event) {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers, body: "" };
  }
  const url = (event.queryStringParameters && event.queryStringParameters.url || "").trim();
  if (!/^https:\/\/sm-cal\.apple\.com\/cal\/[a-zA-Z0-9]+/.test(url)) {
    return { statusCode: 400, headers, body: "Invalid Apple calendar subscription URL" };
  }
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0", "Accept": "text/calendar, text/plain, */*" }
    });
    if (!res.ok) {
      return { statusCode: res.status, headers, body: "Upstream error: " + res.status };
    }
    const text = await res.text();
    return {
      statusCode: 200,
      headers: { ...headers, "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "no-store" },
      body: text
    };
  } catch (e) {
    return { statusCode: 500, headers, body: String(e) };
  }
};
