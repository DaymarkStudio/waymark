# WAYMARK

Daymark's tool for planning wayfinding and signage: plans, sign types, the sign index, client review rounds, production, and exports (Location Plans, Sign schedule, Sign types, Specification Document, Client review, CSV, backup).

Plain HTML, JavaScript and CSS. No build step.

## Files

- `index.html` – the hosted app. It expects a data runtime (projects, signs, rounds, comments, uploaded files) to be provided by the host.
- `preview.html` – the local preview. It loads `preview-runtime.js`, which keeps everything in the browser (IndexedDB), so the app runs from a folder with no server.
- `*.js` – the app, split by area (`core.js` data, `plan*.js` plan view, `pages.js` Index and Production, `check.js` review and the client portal, `exports*.js` PDF and SVG exports, and so on).
- `base.css`, `ui.css` – styles.
- `fonts/` – Suisse Int'l and Suisse Int'l Mono. **Licensed to Daymark. Keep this repository private.**
- `localassets.js` – the same fonts and wordmark, embedded for the local preview.
- `brand/` – Daymark wordmark, beacon and the browser-tab icons (`favicon.svg`, `favicon-32.png`, `apple-touch-icon.png`).

## Hosting on Cloudflare

- `_worker.js` – the server. It serves the app and a small API: projects in D1, plan PDFs and photos in Workers KV.
- `cf-runtime.js` – connects the app to that API. The server adds it to the page; nothing else loads it.
- `wrangler.jsonc` – tells Cloudflare how to run it, including the IDs of the live database and file storage. Don't change or remove them.
- `.assetsignore` – files that are never served (the server code, the local preview, this README).

Team members sign in with their name and the team password. Clients use `/review/` links; each project has its own key in the link, and a client can only answer that project's review, suggest signs and leave comments. Tabs check for changes every 3 seconds while in use, so the team and clients see each other's answers without reloading.

Everything here runs on Cloudflare's free plan with no card: Workers, D1 and Workers KV.

### Set up (once)

1. Workers & Pages › Create › Import a repository › DaymarkStudio/WAYMARK. Leave the build settings as they are and deploy. (The first time, GitHub asks to let Cloudflare see the repo. That needs an owner of the DaymarkStudio organisation.)
2. In the new `waymark` Worker: Settings › Variables and Secrets › Add. Type: Secret. Name: `TEAM_PASSWORD`. Value: the team password. Deploy. For email alerts, see `Set up email alerts.md` in the WAYMARK folder.
3. Open the site (Settings › Domains & Routes shows the address), sign in, and import project backups.

### Moving projects in

In the local preview, open a project’s ··· menu and choose Back up project. On the live site, click import a project backup on the Projects page and pick that file.

### Updating

Upload the changed files to GitHub (Add file › Upload files), keeping folders such as `brand` as folders. Cloudflare builds each commit in about a minute; check for the green Ready under Deployments.

### Email alerts

The `NOTIFY_WEBHOOK` secret holds the Google Apps Script link that emails the team when a client sends their review. If alerts stop, sign in and open `/api/alert-test` on the site: it sends a test and says what's wrong.

### Changing the team password

Change the `TEAM_PASSWORD` secret. Everyone is signed out and signs in again with the new one.

### Limits on the free plan

100,000 requests a day, resetting at 1pm NZ time (an open tab checks for changes every 3 seconds while in use, every 15 when idle, every 60 in the background; the app's own files don't count). 5 GB of D1 data. 1 GB of plans and photos in KV. If either runs short, the Workers Paid plan (US$5 a month) lifts the request limit, and an R2 bucket bound as `FILES` gives 10 GB of file storage (older files still load from KV).

## Working copy

The working copy lives in the Daymark team folder:
`Daymark / • Resources / Software & Code / Custom Tools / WAYMARK / app`
