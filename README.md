# CloudPulse

A single-user uptime monitor for the Frigga Cloud Labs software developer assessment.

A successful deployment tells you little about whether visitors can still reach a service an hour later. CloudPulse periodically requests public websites and APIs, measures latency, and groups consecutive failures into incidents. The dashboard refreshes every 15 seconds and supports dark and light themes.

**Run this demo behind access controls.** Anyone who can reach the API can read, change or delete monitors and trigger outbound requests. There is no authentication.

## Quick start

Use Node.js 22 LTS (tested on 22.22.1), npm and MongoDB Atlas or a local MongoDB replica set. Transactions require replica set support.

```sh
npm install
cp server/.env.example server/.env
cp client/.env.example client/.env
# Fill in MONGODB_URI before starting
npm run dev
```

1. In Atlas create a cluster and a database user with read/write access to the cloudpulse database. Allow your current IP in Network Access.
2. Copy the connection string from Connect → Drivers. Replace the username and password with the database credentials, URL-encode special characters and include /cloudpulse before the query string.
3. Set MONGODB_URI in server/.env. Keep .env files private. For hosting, allow the backend's outbound IP.
4. Open [CloudPulse](http://localhost:5173). Check [API readiness](http://localhost:5000/api/health). Add a public URL you have permission to monitor, open Monitors and select its name. Use Check now or wait for the next worker scan.

| File | Variable | Local value |
|---|---|---|
| server/.env | MONGODB_URI | Required Atlas connection string |
| server/.env | PORT | 5000 |
| server/.env | CLIENT_URL | http://localhost:5173 |
| server/.env | NODE_ENV | development |
| client/.env | VITE_API_URL | http://localhost:5000/api |

Use the exact frontend origin without a trailing slash. Vite embeds its public API URL at build time. Never put credentials in VITE variables.

## Architecture

```mermaid
flowchart LR
  Browser[React dashboard] -->|Axios| API[Express API]
  API -->|Mongoose| DB[(MongoDB)]
  API -->|Manual| Worker[Check service]
  Cron[node-cron] -->|Due monitors| Worker
  Worker -->|DNS validation and pinned GET| Target[Public service]
  Worker -->|Transaction| DB
```

The Vite client uses TypeScript, React Router, Tailwind CSS, Lucide, native dialog controls, Sonner and lazy-loaded Recharts. Express runs the API and scheduler in one persistent Node process. Zod validates inputs. Helmet, CORS and rate limiting guard the HTTP boundary.

### Monitoring and persistence

- **Monitor** stores configuration, enabled state, next due time and the last outcome. The worker scans the enabled/time index every 10 seconds for up to 60 due monitors. A shared six-request queue and a per-monitor lock coordinate scheduled and manual checks. The next interval starts at completion.
- **HealthCheck** records latency in milliseconds, HTTP code, outcome, sanitized error and timestamp. A monitor/time index supports history. A 30-day TTL index expires old checks asynchronously. Pending and paused monitors generate no synthetic results.
- **Incident** records start, first failure reason, recovery and duration in milliseconds. A partial unique index permits one ongoing incident per monitor. The first failure opens an incident even for a new monitor. Later failures preserve its start. A 2xx response resolves it. Pausing leaves it open until a successful check. Monitor deletion also removes its checks and incidents.
- Each completed probe writes all related changes in one transaction. HTTP 200–299 means Operational. Other codes, DNS errors, blocked destinations, oversized responses and timeouts count as Down. Uptime equals 100 × successful checks / completed checks. Average latency includes failures. Both use retained checks and show N/A without samples. The chart shows the latest 60 individual checks, across services on Overview and scoped on details.

## REST API

All paths below start with /api. Success returns `{"data": ...}`. Errors return `{"error":"message"}`. Creation returns 201. Other successes return 200. Typical errors include 400 for validation, 404 for missing resources, 409 for busy or paused monitors, 413 for large bodies, 429 for throttling and 503 for database unavailability on readiness checks.

| Method | Path | Function |
|---|---|---|
| GET | /health | Database readiness |
| GET, POST | /monitors | List or create |
| GET, PATCH, DELETE | /monitors/:id | Read, partially update or permanently delete |
| PATCH | /monitors/:id/toggle | Pause or resume |
| POST | /monitors/:id/check | Run a check and return the saved result |
| GET | /health-checks, /monitors/:id/health-checks | Check history |
| GET | /incidents, /monitors/:id/incidents | Incident history |
| GET | /dashboard/stats | Counts, uptime and average latency |
| GET | /dashboard/response-times | Chronological response samples |

History accepts page (default 1), limit (default 20, max 100), monitorId and status (Operational/Down or Ongoing/Resolved). The response data contains items, total, page and limit. Dashboard routes accept monitorId. Search and monitor status filters run in the client.

```sh
curl -X POST http://localhost:5000/api/monitors \
  -H 'Content-Type: application/json' \
  -d '{"name":"Example","url":"https://example.org","description":"Public page","interval":5,"timeout":5000,"isEnabled":true}'
```

Name and URL are required. Interval accepts 1, 5 or 10 minutes and defaults to 5. Timeout accepts 500–30000 ms and defaults to 5000. Monitoring defaults to enabled.

## Verification

```sh
npm test
npm run typecheck
npm run lint
npm run build
```

Vitest and Supertest start a disposable MongoDB 7.0.24 replica set. The first run downloads mongod. For offline use set MONGOMS_SYSTEM_BINARY to a compatible installed executable. DNS and outbound requests are mocked in the API suite. React Testing Library exercises monitor submission.

Local verification passed 13 tests across two suites, TypeScript checks, ESLint and both production builds. A separate browser smoke test used a real temporary replica set and example.org, checked a scheduled HTTP 200 and triggered a manual check from details. Atlas and hosting remain unverified.

## Screenshot

![Running CloudPulse overview with real check data](docs/screenshots/overview.png)

## Security and deployment

- Only HTTP(S) URLs without embedded credentials are accepted. The probe resolves and screens all addresses before each request, pins the socket to a validated address and preserves the hostname for TLS. Redirects and proxy forwarding are disabled. Responses are capped at 2 MiB with decompression disabled. Avoid secrets in URLs. Use outbound firewall rules as defense in depth.
- API rate limit is 240 requests per minute per client IP. CORS controls browser origins only. Restrict network access and add authentication before public use. Configure proxy trust for your hosting topology before relying on IP limits.
- **Vercel** — use client as the project root with workspace dependencies available, Vite build command npm run build and dist output. Set VITE_API_URL to the HTTPS backend URL ending in /api. client/vercel.json rewrites SPA navigation to index.html.
- **Render or Railway** — use the repository root, install with npm ci --include=dev, build with npm run build -w server and start with npm start -w server. Set NODE_ENV=production, MONGODB_URI and CLIENT_URL to the deployed origin. Use the provider's PORT and /api/health readiness path. Keep one always-on instance. Sleeping stops monitoring and missed checks are not replayed. Short-lived serverless functions cannot host this worker.

## Limitations and next steps

Locks are process-local. Multiple replicas require distributed leases. Editing a URL preserves the monitor's historical data. Large installations would benefit from server-side monitor pagination, precomputed aggregates and separate worker capacity. Future extensions could include alert delivery and per-user access controls.

## Project files

Generated output, local environment files and installed packages are omitted.

```text
cloudpulse/
├── .gitignore
├── README.md
├── client
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── src
│   │   ├── App.tsx
│   │   ├── components
│   │   │   ├── charts
│   │   │   │   └── Latency.tsx
│   │   │   ├── dashboard
│   │   │   │   └── Summary.tsx
│   │   │   ├── monitors
│   │   │   │   ├── Form.test.tsx
│   │   │   │   └── Form.tsx
│   │   │   └── ui
│   │   │       └── common.tsx
│   │   ├── hooks
│   │   │   └── useData.ts
│   │   ├── main.tsx
│   │   ├── pages
│   │   │   └── History.tsx
│   │   ├── services
│   │   │   └── api.ts
│   │   ├── style.css
│   │   └── types
│   │       └── index.ts
│   ├── tsconfig.json
│   ├── vercel.json
│   └── vite.config.mjs
├── docs
│   ├── CODE0_USAGE.md
│   └── screenshots
│       └── overview.png
├── eslint.config.mjs
├── package-lock.json
├── package.json
└── server
    ├── .env.example
    ├── package.json
    ├── src
    │   ├── app.ts
    │   ├── config
    │   │   └── env.ts
    │   ├── controllers
    │   │   ├── history.ts
    │   │   └── monitors.ts
    │   ├── index.ts
    │   ├── middleware
    │   │   └── errors.ts
    │   ├── models
    │   │   └── index.ts
    │   ├── routes
    │   │   └── api.ts
    │   ├── services
    │   │   ├── monitoring.ts
    │   │   └── probe.ts
    │   └── validators
    │       └── input.ts
    ├── tests
    │   └── api.test.ts
    └── tsconfig.json
```

## Code0 usage

The [Code0 activity record](docs/CODE0_USAGE.md) is pending. The extension was installed after initial implementation and testing.
