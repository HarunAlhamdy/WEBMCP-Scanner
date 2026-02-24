# WebMCP Standard Scanner

A free web tool that checks whether your website is ready for AI agents using the **Web Model Context Protocol (WebMCP)**.

**Is your website AI Ready?** Scan a URL to assess compatibility with WebMCP and AI agents.

---

## What is WebMCP?

WebMCP is a standardized way for websites to "talk" directly to AI agents. Instead of an AI guessing how your site works by scraping code, WebMCP provides a clear **Tool Contract** that defines specific actions (searching, booking, filtering) for the AI to perform with high precision.

---

## What the Scanner Does

The scanner analyzes a given URL and runs **12+ checks** across:

| Category | Checks |
|----------|--------|
| **Discovery** | WebMCP manifest (`/.well-known/mcp.json`), `llms.txt`, `robots.txt` |
| **Structure** | Semantic HTML, structured data (JSON-LD), meta tags |
| **Quality** | Security headers, accessibility, performance |
| **AI-Ready** | Link health, content density, readability, AI-SEO |

Each check returns **pass**, **warn**, or **fail** with an overall weighted score out of 100. The results dashboard includes recommendations for improving compatibility.

---

## Usage

1. Enter one or more URLs in the scanner form.
2. Run the scan (rate limit: 10 scans per 15 minutes per IP).
3. Review the results—score, per-check breakdown, and actionable recommendations.

---

## Tech Stack

- **Frontend:** React, TypeScript, Vite
- **Backend:** Firebase Cloud Functions
- **Database:** Firebase Realtime Database (stats, rate limiting)

---

## Project Structure

- `Final-WebMCP-main/` – React frontend
- `functions/` – Firebase Cloud Functions (scan API, stats)

---

## Setup & Deploy

1. **Firebase**: Create a Firebase project and run `firebase use <project-id>`
2. **Build**: `npm run build`
3. **Deploy**: `firebase deploy`

---

## API

- `POST /api/scan` – Run a scan. Body: `{ url: string, authToken?: string }`
- `GET /api/stats` – Fetch visit and scan counts
- `POST /api/stats/visit` – Increment visits
- `POST /api/stats/scan` – Increment scans (body: `{ count: number }`)

---

## Credits

By [Harun](https://thehiflex.com) & [Zain Khan](https://www.linkedin.com/in/zainukhan/)
