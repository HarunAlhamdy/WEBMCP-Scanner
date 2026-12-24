# WebMCP Scanner — Project Context

**Last updated:** 2026-12-24  
**Live site:** https://www.webmcpscan.com (also https://webmcpscan.com)  
**Hosting fallback:** https://webmcpscan-8b14c.web.app  
**GitHub:** https://github.com/HarunAlhamdy/WEBMCP-Scanner  

This file is the working memory for agents and humans continuing the project. Prefer it over chat history when resuming work.

---

## 1. What this product is

**WebMCP Scan** is a free tool that scores websites on three separate pillars: **Browser WebMCP** (`document.modelContext`, `registerTool`, `toolname`/`tooldescription`, optional live Chromium runtime), **server-side MCP** (`/.well-known/mcp.json`, schemas, endpoints), and **AI SEO** (`llms.txt`, robots.txt, JSON-LD). Shared engine: `packages/scanner-core` (CLI + GitHub Action). Keep this core stable for the upcoming macOS app merge.

Credits: **Harun** (thehiflex.com) & **Zain Khan**.

### Surfaces

| Surface | Role |
|--------|------|
| **Web app** (`webmcpscan.com`) | Primary product: Standard / Advanced / SMART scans, leaderboard, about/docs, desktop download page, agentic feasibility wizard, sponsors |
| **Windows desktop app** (`webmcp_scanner_desktop`) | Native Flutter app: same scan modes, projects, history, benchmark, scheduler, exports; free MSI download |
| **Cloud API** | Firebase Cloud Function `api` — scan, stats, leaderboard, license validate, installer download |

### Related tools hung off the same domain

- `/agentic` — Agentic AI Use Case Feasibility wizard (Excel-backed scoring + Decision Brief)
- `/aiskillsfinder` — separate product link in nav
- `/vibecodesurvey/` — Vibe Code Survey

---

## 2. Goals (product)

1. Stay the go-to **free WebMCP / AI-readiness scanner** (no signup for core use).
2. Offer **SMART** AI recommendations (Vertex/Gemini) without letting free tier get abused.
3. Ship a **Windows desktop** installer as a first-class path (unlimited local use vs web quotas).
4. Keep **leaderboard** useful and partitioned by scan mode (regular / advanced / smart).
5. Host everything on a **dedicated Firebase project** (`webmcpscan`), not the old `andventure-map` project for the public site.
6. Keep the marketing site uncluttered (nav, no GoFundMe CTAs).

---

## 3. Architecture & local layout

Code is split across machines/folders (not always one monorepo checkout):

| Path | Contents |
|------|----------|
| `D:\thehiflex\Final-WebMCP-main\` | **Canonical web frontend** (React + Vite + Tailwind). Build with `npm run build:standalone` → `D:\thehiflex\build\scanner-dist\` |
| `D:\webMCP scanner (Desktop)\webmcp-firebase\` | Firebase project config, **Cloud Functions** (`functions/`), deployed hosting mirror (`hosting-dist/`) |
| `D:\webMCP scanner (Desktop)\webmcp_scanner_desktop\` | Flutter Windows desktop app + MSI scripts |
| `D:\webMCP scanner (Desktop)\webmcp-scanner\` | Older/simpler Vite copy; **not** the full production UI — prefer `Final-WebMCP-main` |

### Firebase project: `webmcpscan`

- **Hosting site ID:** `webmcpscan-8b14c` (target name `webmcpscan` in `.firebaserc`)
- **Also exists:** `webmcpscan-app` (unused for main site)
- **RTDB:** `https://webmcpscan-default-rtdb.firebaseio.com`
- **Functions region:** `us-central1`, codebase name `webmcp`
- **Public function URL:** `https://us-central1-webmcpscan.cloudfunctions.net/api`
- Hosting rewrites `/api/**` → `api` function

### Deploy recipe (web)

```text
cd D:\thehiflex\Final-WebMCP-main
npm run build:standalone

robocopy D:\thehiflex\build\scanner-dist "D:\webMCP scanner (Desktop)\webmcp-firebase\hosting-dist" /MIR
# robocopy exit codes 0–7 are OK

cd "D:\webMCP scanner (Desktop)\webmcp-firebase"
firebase deploy --only "hosting:webmcpscan,functions:webmcp:api" --project webmcpscan
```

### Important: do not switch Cursor workspace root mid-chat

Calling `move_agent_to_root` to another folder tends to **interrupt the chat**. Use absolute paths instead.

---

## 4. Key product decisions (why things are the way they are)

### Firebase / hosting

- **Migrated off `andventure-map`** to project **`webmcpscan`** so the scanner has its own billing, RTDB, and hosting.
- Custom domains: **`www.webmcpscan.com`** and apex **`webmcpscan.com`** are attached to site `webmcpscan-8b14c`. DNS points at Firebase (`199.36.158.100`).
- Frontend Firebase config uses project `webmcpscan` (apiKey / appId / RTDB / storage bucket fields in `firebase.ts`).

### SMART / AI recommendations

- Backend tries **Vertex AI first**, then Gemini Developer API fallback.
- Env: `USE_VERTEX_AI=true`, `VERTEX_AI_PROJECT=andventure-map` (cross-project — new project lacked reliable publisher model access / needed Agent Platform API).
- **Agent Platform API** (`aiplatform.googleapis.com`) must be enabled on consumer project `webmcpscan`; IAM `aiplatform.user` granted for webmcpscan SA on `andventure-map` where models run.
- Timeouts raised: overall SMART ~45s, per-attempt ~18s (was timing out mid-call).
- Working path verified: `vertex:andventure-map:global:gemini-2.5-flash`.
- Gemini prepaid key can return **402** when credits depleted — Vertex path is the reliable one.

### Rate limits (abuse control without accounts)

| Mode | Limit | Storage |
|------|--------|---------|
| Regular / Advanced | 10 scans / 15 min / IP | RTDB `webmcp/ratelimit` |
| **SMART** | **2 scans / day / IP** (was 3; tightened 2026-12-15) | RTDB `webmcp/smartlimit` |
| Desktop installer download | Burst limit per IP; free stream from GCS | RTDB + Storage |

SMART quota increments on **successful** scans. Message: `SMART scan limit: 2 per day. Resets at midnight.`

App Check can be skipped for SMART when `SKIP_APPCHECK_FOR_SMART=true` (used when reCAPTCHA/App Check was failing). Production currently skips App Check on the API. The `webmcpscan` web app has no reCAPTCHA site secret registered, and hosting builds have shipped without `VITE_RECAPTCHA_SITE_KEY`. The frontend should attach an App Check token when it can get one, then let the API accept or reject the SMART request.

### Desktop installer distribution

- Free download via `GET /api/download-installer` when `DESKTOP_FREE_DOWNLOAD` is not `"false"`.
- File served by **streaming from GCS** (not V4 signed URLs — avoids Cloud Functions signBlob IAM pain).
- Bucket: **`webmcpscan-installers`** (custom name). Default `*.firebasestorage.app` bucket creation failed with **domain ownership** error — not a Blaze plan block.
- Env (Cloud Functions `.env` — note reserved prefixes):
  - `DESKTOP_STORAGE_BUCKET=webmcpscan-installers` (**not** `FIREBASE_STORAGE_BUCKET` — Firebase rejects that reserved prefix)
  - `DESKTOP_INSTALLER_PATH=installers/WebMCP_Scanner_Installer.msi`
  - `DESKTOP_FREE_DOWNLOAD=true`
- Local MSI build artifact: `webmcp_scanner_desktop\build\installer\WebMCP_Scanner_Installer.msi`
- Gumroad paid flow exists but is **paused** in UI (`GUMROAD_PAUSED = true` on Desktop page).

### UI / marketing

- Top nav was overcrowded (~11 pills). **Decision:** two-row header — primary (Scan, Leaderboard, Desktop, What is WebMCP?, Agentic) + secondary wrapping row (About, Contact, Privacy, Changelog, AiSkillsFinder, Vibe Survey). Dropdown “More” menu was abandoned (clipped by `overflow-x-auto`).
- **All GoFundMe links removed** (web hero, desktop page, Flutter settings). Support → mailto `webmcpscan@gmail.com` where needed.
- Sponsors marquee includes ITSGovernance + ITSMetrics logos among others.
- Agentic Feasibility lives under `/agentic` with Excel download from the assessment framework workbook.

### Node / runtime

- Cloud Functions on **Node 22** (Node 20 decommissioned).

---

## 5. API sketch (production `api` function)

Notable routes (see `webmcp-firebase/functions/src/index.ts` for source of truth):

- `POST /api/scan` — `{ url, authToken?, advanced?, smart?, scanType?, privateScan? }` → score, checks, optional `smartRecommendations` / `smartMeta`
- `GET /api/leaderboard?type=regular|advanced|smart`
- Stats visit/scan counters
- `GET /api/download-installer` — free MSI stream (or Gumroad `sale_id` when paid mode on)
- `POST /api/license/validate` — Gumroad Pro key for desktop (paid tier can be disabled in app)
- Sponsor click beacon

Leaderboard is **partitioned by `scanType`**, Top 20, deduped by canonical origin (www vs bare, paths collapsed).

---

## 6. Secrets & env (do not commit real values)

Live secrets live in `webmcp-firebase/functions/.env` (loaded on deploy). Known keys include:

- `GEMINI_API_KEY`
- `USE_VERTEX_AI`, `VERTEX_AI_PROJECT`
- `SKIP_APPCHECK_FOR_SMART`
- `GUMROAD_ACCESS_TOKEN`, `GUMROAD_PRO_PRODUCT_ID`
- `DESKTOP_STORAGE_BUCKET`, `DESKTOP_FREE_DOWNLOAD`, `DESKTOP_INSTALLER_PATH`

Frontend uses `VITE_*` as needed (`VITE_SKIP_APPCHECK`, desktop flags, Firebase public config).

---

### Nav (PR #1 follow-up)

- Centered primary pill + enlarged secondary row live in `SiteHeader.tsx`.
- Full page set (Leaderboard, Desktop, What is WebMCP?, Contact, Privacy, Changelog) is in this repo under `Final-WebMCP-main/`.

## 7. What's done recently (as of 2026-12-15)

- [x] New Firebase project `webmcpscan` + hosting/RTDB/functions
- [x] Scan API + leaderboard restored on new project
- [x] Frontend pointed at webmcpscan Firebase config; hosting deploy
- [x] Sponsor logos (ITSGovernance, ITSMetrics)
- [x] SMART Vertex path fixed (API enable + cross-project + timeouts)
- [x] DNS cutover for www + apex to `webmcpscan-8b14c`
- [x] MSI uploaded to `gs://webmcpscan-installers/installers/...`; download endpoint verified
- [x] Nav decluttered (two-row); GoFundMe removed
- [x] SMART daily cap reduced to **2/day/IP**

---

## 8. What’s left / open risks

### Product / ops

- [ ] **Keep Vertex native on `webmcpscan` long-term** (optional): enable models/quota on webmcpscan itself so we don’t depend on `andventure-map` forever.
- [ ] **Gemini billing / prepaid** — Developer API fallback may still 402 if key empty; monitor Vertex spend.
- [ ] **App Check** — API currently skips SMART App Check (`SKIP_APPCHECK_FOR_SMART=true`). Re-enable only after registering a `webmcpscan` reCAPTCHA v3 key, baking `VITE_RECAPTCHA_SITE_KEY` into the hosting build, and confirming tokens verify.
- [ ] **Gumroad desktop paid flow** — paused; decide whether free forever or re-enable `$9` path.
- [ ] **Desktop Flutter nav** — lightly tightened; larger NavigationRail redesign optional.
- [ ] **Repo hygiene** — production sources live in multiple folders; GitHub `WEBMCP-Scanner` is an older snapshot. Consider syncing `Final-WebMCP-main` + `webmcp-firebase/functions` into GitHub regularly (without secrets).
- [ ] **CDN / cache** — after hosting deploys, hard-refresh if old nav/assets appear.

### Known footguns

1. Env keys starting with `FIREBASE_` / `X_GOOGLE_` / `EXT_` are **rejected** by Firebase Functions `.env` loader.
2. Creating bucket `webmcpscan.firebasestorage.app` fails domain ownership — use a plain GCS bucket name.
3. SMART “unavailable” with `SERVICE_DISABLED` → enable `aiplatform.googleapis.com` on `webmcpscan` and wait for propagation.
4. SMART 429 “2 per day” is by **hashed IP** in RTDB; clearing `webmcp/smartlimit` resets for testing only.
5. Don’t use workspace-root switches mid-agent-session.

### Possible next product ideas (not committed)

- Stronger SMART anti-abuse (browser fingerprint / proof-of-work) if IP limits aren’t enough
- Sync desktop releases automatically into Storage on CI
- Unify GitHub monorepo with desktop + web + functions

---

## 9. Quick verification checklist

```text
# Site + nav
https://www.webmcpscan.com/          → 200, two-row nav, no GoFundMe, no More dropdown

# Scan API
POST https://us-central1-webmcpscan.cloudfunctions.net/api/scan
  body: {"url":"https://example.com","smart":true}
  expect smartMeta.status === "ok" (or clear 429 after 2 SMART/day)

# Installer
GET  .../api/download-installer
  → Content-Disposition: WebMCP_Scanner_Installer.msi (~17MB)
```

---

## 10. People & contacts

- Product / eng: Harun — https://thehiflex.com  
- Co-credit: Zain Khan — LinkedIn  
- Support email used in product: webmcpscan@gmail.com  

---

*If this file conflicts with live code, trust the deployed Firebase project `webmcpscan` and `Final-WebMCP-main` / `webmcp-firebase/functions` sources over older GitHub snapshots.*

