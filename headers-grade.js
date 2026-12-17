/* Security-header grader used by the terminal's `curl -I` / `headers` command.
   Pure function, no DOM: takes a header lookup and returns a score, a letter grade and
   one finding per check. Loaded in the browser as a classic script (sets
   window.gradeHeaders) and in Node by scripts/test-headers-grade.mjs. */
(function (root) {
  "use strict";

  const YEAR = 31536000;
  const SAFE_REFERRER = ["no-referrer", "same-origin", "strict-origin", "strict-origin-when-cross-origin"];

  // CSP text -> { directive: [sources] }
  function parseCsp(csp) {
    const out = {};
    for (const part of String(csp || "").split(";")) {
      const [name, ...vals] = part.trim().split(/\s+/);
      if (name) out[name.toLowerCase()] = vals.map((v) => v.toLowerCase());
    }
    return out;
  }

  // get(name) returns the header value or null. Accepts a Headers object, a Map or a plain object.
  function toGetter(h) {
    if (h && typeof h.get === "function") return (n) => h.get(n);
    const lower = {};
    for (const k of Object.keys(h || {})) lower[k.toLowerCase()] = h[k];
    return (n) => (n.toLowerCase() in lower ? lower[n.toLowerCase()] : null);
  }

  function gradeHeaders(headers) {
    const get = toGetter(headers);
    const checks = [];
    const SHORT = { "Content-Security-Policy": "csp", "Strict-Transport-Security": "hsts", "X-Content-Type-Options": "nosniff", "Clickjacking": "framing", "Referrer-Policy": "referrer", "Permissions-Policy": "permissions", "Cross-Origin-Opener-Policy": "coop", "Version banners": "banners" };
    const add = (name, max, points, status, note) => checks.push({ name, short: SHORT[name], max, points, status, note });

    // 1. Content-Security-Policy (25)
    const cspRaw = get("content-security-policy");
    const csp = parseCsp(cspRaw);
    if (!cspRaw) add("Content-Security-Policy", 25, 0, "fail", "missing — scripts from anywhere can run");
    else {
      const scripts = csp["script-src"] || csp["default-src"];
      let pts = 25; const notes = [];
      if (!scripts) { pts -= 15; notes.push("no script-src or default-src"); }
      else {
        if (scripts.includes("'unsafe-inline'")) { pts -= 10; notes.push("script-src allows 'unsafe-inline'"); }
        if (scripts.includes("'unsafe-eval'")) { pts -= 5; notes.push("script-src allows 'unsafe-eval'"); }
        if (scripts.some((s) => s === "*" || s === "https:" || s === "http:")) { pts -= 10; notes.push("script-src allows any host"); }
      }
      if (!(csp["object-src"] || []).includes("'none'") && !(csp["default-src"] || []).includes("'none'")) { pts -= 3; notes.push("object-src not 'none'"); }
      if (!csp["base-uri"]) { pts -= 2; notes.push("no base-uri"); }
      pts = Math.max(0, pts);
      add("Content-Security-Policy", 25, pts, pts === 25 ? "pass" : pts >= 15 ? "warn" : "fail",
        notes.length ? notes.join(" · ") : "scripts from self only");
    }

    // 2. Strict-Transport-Security (20)
    const hsts = get("strict-transport-security");
    if (!hsts) add("Strict-Transport-Security", 20, 0, "fail", "missing — first visit can be downgraded to http");
    else {
      const m = /max-age\s*=\s*"?(\d+)/i.exec(hsts);
      const age = m ? +m[1] : 0;
      let pts = age >= YEAR ? 20 : age >= YEAR / 2 ? 12 : age > 0 ? 6 : 0;
      const sub = /includesubdomains/i.test(hsts), pre = /preload/i.test(hsts);
      const parts = [`${Math.round(age / 86400)} days`];
      if (sub) parts.push("subdomains"); if (pre) parts.push("preload");
      add("Strict-Transport-Security", 20, pts, pts === 20 ? "pass" : pts ? "warn" : "fail", parts.join(" · "));
    }

    // 3. X-Content-Type-Options (10)
    const xcto = get("x-content-type-options");
    if (xcto && /nosniff/i.test(xcto)) add("X-Content-Type-Options", 10, 10, "pass", "nosniff");
    else add("X-Content-Type-Options", 10, 0, "fail", "missing — browser may MIME-sniff responses");

    // 4. Clickjacking: X-Frame-Options or CSP frame-ancestors (15)
    const xfo = (get("x-frame-options") || "").toUpperCase();
    const fa = csp["frame-ancestors"];
    if ((fa && (fa.includes("'none'") || fa.includes("'self'"))) || xfo === "DENY" || xfo === "SAMEORIGIN") {
      const how = fa ? "frame-ancestors " + fa.join(" ") : "X-Frame-Options " + xfo;
      add("Clickjacking", 15, 15, "pass", how);
    } else add("Clickjacking", 15, 0, "fail", "page can be framed by any site");

    // 5. Referrer-Policy (10)
    const rp = (get("referrer-policy") || "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean).pop();
    if (!rp) add("Referrer-Policy", 10, 0, "fail", "missing — full URLs may leak to other sites");
    else if (SAFE_REFERRER.includes(rp)) add("Referrer-Policy", 10, 10, "pass", rp);
    else add("Referrer-Policy", 10, 3, "warn", rp + " leaks full URLs");

    // 6. Permissions-Policy (10)
    const pp = get("permissions-policy");
    if (!pp) add("Permissions-Policy", 10, 0, "fail", "missing — powerful features not locked down");
    else {
      const off = (pp.match(/=\(\)/g) || []).length;
      add("Permissions-Policy", 10, 10, "pass", `${off} feature${off === 1 ? "" : "s"} off`);
    }

    // 7. Cross-Origin-Opener-Policy (10)
    const coop = (get("cross-origin-opener-policy") || "").toLowerCase();
    if (coop === "same-origin") add("Cross-Origin-Opener-Policy", 10, 10, "pass", "same-origin");
    else if (coop) add("Cross-Origin-Opener-Policy", 10, 5, "warn", coop);
    else add("Cross-Origin-Opener-Policy", 10, 0, "fail", "missing — other windows keep a handle to this one");

    // Information leaks: version banners cost points
    const leaks = ["x-powered-by", "x-aspnet-version", "x-aspnetmvc-version"].filter((n) => get(n));
    const server = get("server");
    if (server && /\d/.test(server)) leaks.push("server");
    if (leaks.length) add("Version banners", 0, -5, "warn", "exposes " + leaks.join(", "));

    const score = Math.max(0, Math.min(100, checks.reduce((s, c) => s + c.points, 0)));
    const grade = score >= 95 ? "A+" : score >= 85 ? "A" : score >= 70 ? "B" : score >= 55 ? "C" : score >= 40 ? "D" : "F";
    const passed = checks.filter((c) => c.status === "pass").length;
    return { score, grade, passed, total: checks.filter((c) => c.max > 0).length, checks };
  }

  root.gradeHeaders = gradeHeaders;
  if (typeof module !== "undefined" && module.exports) module.exports = { gradeHeaders, parseCsp };
})(typeof window !== "undefined" ? window : globalThis);
