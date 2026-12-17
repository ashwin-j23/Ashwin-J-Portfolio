# Ashwin J — Portfolio

Personal portfolio: DevOps · SecOps · Pentesting · AWS · Node.js backend.
Plain HTML / CSS / JavaScript — no framework, no build step.

**Live:** https://ashwinportfolio-iota.vercel.app

## What's inside

| Path | What it is |
|---|---|
| `index.html`, `style.css`, `script.js` | The portfolio (animations, role-fit scanner, mail chooser, live GitHub repos) |
| `Ashwin-J-Resume.pdf` | My resume (PDF). Replace this file to update it; `/resume.html` redirects here |
| `demos/` | HTML + CSS demos of each project (sample data only, no keys) |
| `assets/` | Favicon, real project logos, brand icons (Simple Icons, CC0) |
| `404.html` | Not-found page |
| `vercel.json`, `_headers` | Security headers (CSP, HSTS, nosniff, frame-deny, referrer, permissions) |
| `.well-known/security.txt` | How to report a security issue |
| `headers-grade.js` | Grades HTTP security headers; powers the terminal's `headers` / `curl -I` command, which checks this site's own live headers |
| `scripts/check-site.mjs` | Site checks: broken links/anchors, alt text, CSP-safe markup |
| `scripts/test-headers-grade.mjs` | Tests for the grader; fails CI if the headers in `vercel.json` drop below A+ or `_headers` drifts from it |
| `.github/workflows/ci.yml` | CI site checks on every push and pull request |

## Run locally
```bash
python3 -m http.server 5500   # then open http://localhost:5500
node scripts/check-site.mjs . # run the same checks as CI
node scripts/test-headers-grade.mjs .
```

## Deploy

**Vercel (recommended — security headers applied)**
Connected to this repo — every push to `main` redeploys automatically. (Setup: Framework Preset: Other, no build command, output directory = root.)
Commits must use the email linked to the GitHub account (`j.ashwinashwin2004@gmail.com`), otherwise Vercel blocks the deploy.
Netlify / Cloudflare Pages work the same way. Headers come from `vercel.json` (Vercel) or `_headers` (Netlify / Cloudflare). Check the result at https://securityheaders.com, or type `headers` in the site's terminal. Locally (`python3 -m http.server`) it grades F because only the deploy adds the headers.

## Updating
- Text lives in `index.html`; colours are CSS variables at the top of `style.css`.
- After editing CSS/JS, bump the `?v=` number on the `<link>`/`<script>` tags so browsers load the new files.
- Role-fit scanner skills, evidence and gaps live in `script.js` (`SKILLS`, `GAPS`, `TITLES`). When you learn something new, move it from `GAPS` to `SKILLS`.
- `security.txt` has an `Expires` date — renew it before 2027-11-07.
