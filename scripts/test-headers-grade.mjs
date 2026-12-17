// Tests for headers-grade.js (no dependencies): node scripts/test-headers-grade.mjs
// Reads files from the repo root next to this script, never from a path given on the command line.
// Also checks that the headers we actually ship (vercel.json and _headers) grade A+ and agree.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const repoFile = (name) => fileURLToPath(new URL("../" + name, import.meta.url));
const require = createRequire(import.meta.url);
const { gradeHeaders, parseCsp } = require(repoFile("headers-grade.js"));

let failed = 0;
const test = (name, fn) => {
  try { fn(); console.log("  ✓ " + name); }
  catch (e) { failed++; console.error("  ✗ " + name + "\n    " + e.message); }
};

// Headers shipped on every page
const vercel = JSON.parse(readFileSync(repoFile("vercel.json"), "utf8"));
const shipped = Object.fromEntries(vercel.headers.find((h) => h.source === "/(.*)").headers.map((h) => [h.key, h.value]));
const netlify = {};
let inRoot = false;
for (const line of readFileSync(repoFile("_headers"), "utf8").split("\n")) {
  if (/^\S/.test(line)) inRoot = line.trim() === "/*";
  else if (inRoot && line.includes(":")) { const i = line.indexOf(":"); netlify[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
}

console.log("headers-grade");
test("shipped vercel.json headers grade A+ with every check passing", () => {
  const r = gradeHeaders(shipped);
  assert.equal(r.grade, "A+", JSON.stringify(r.checks.filter((c) => c.status !== "pass")));
  assert.equal(r.score, 100);
  assert.equal(r.passed, r.total);
});
test("_headers (Netlify / Cloudflare) matches vercel.json", () => assert.deepEqual(netlify, shipped));
test("CSP lets the page read its own headers (connect-src 'self')", () => {
  assert.ok(parseCsp(shipped["Content-Security-Policy"])["connect-src"].includes("'self'"));
});
test("no headers at all is an F with nothing passing", () => {
  const r = gradeHeaders({});
  assert.equal(r.grade, "F"); assert.equal(r.score, 0); assert.equal(r.passed, 0); assert.equal(r.total, 7);
});
test("header names are case-insensitive and Headers-like objects work", () => {
  const map = new Map(Object.entries(shipped).map(([k, v]) => [k.toLowerCase(), v]));
  assert.equal(gradeHeaders({ get: (n) => map.get(n.toLowerCase()) ?? null }).grade, "A+");
  assert.equal(gradeHeaders(Object.fromEntries(Object.entries(shipped).map(([k, v]) => [k.toUpperCase(), v]))).grade, "A+");
});
test("'unsafe-inline' scripts and a short HSTS are marked down", () => {
  const r = gradeHeaders({ ...shipped, "Content-Security-Policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'", "Strict-Transport-Security": "max-age=86400" });
  const csp = r.checks.find((c) => c.name === "Content-Security-Policy"), hsts = r.checks.find((c) => c.name === "Strict-Transport-Security");
  assert.equal(csp.points, 15); assert.equal(csp.status, "warn"); assert.match(csp.note, /unsafe-inline/);
  assert.equal(hsts.points, 6); assert.equal(r.grade, "B");
});
test("X-Frame-Options alone covers clickjacking", () => {
  const r = gradeHeaders({ "X-Frame-Options": "sameorigin" });
  assert.equal(r.checks.find((c) => c.name === "Clickjacking").status, "pass");
});
test("version banners cost points", () => {
  const r = gradeHeaders({ ...shipped, "X-Powered-By": "Express", Server: "nginx/1.27.0" });
  assert.equal(r.score, 95); assert.match(r.checks.at(-1).note, /x-powered-by, server/);
});
test("a leaky Referrer-Policy is a warning", () => {
  const c = gradeHeaders({ "Referrer-Policy": "unsafe-url" }).checks.find((x) => x.name === "Referrer-Policy");
  assert.equal(c.status, "warn"); assert.equal(c.points, 3);
});

if (failed) { console.error(`\n✗ ${failed} test(s) failed`); process.exit(1); }
console.log("✓ All header-grade tests passed.");
