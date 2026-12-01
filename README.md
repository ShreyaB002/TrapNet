# TrapNet — Deception-Driven Cyber Threat Detection & SOC Platform

**Don't Just Detect Threats. Understand Their Behaviour.**  
*Deception-driven intelligence for smarter cybersecurity.*

TrapNet deploys controlled digital decoys (Cowrie SSH/Telnet sensors, an interactive Fake Enterprise Web Portal, and a Custom SCADA/API Decoy) to capture suspicious interactions, correlate session activity, compute deterministic 5-factor explainable risk scores, map evidence-supported MITRE ATT&CK techniques, and compile downloadable PDF investigation reports.

> Traditional security systems protect and monitor real infrastructure. TrapNet adds controlled digital decoys that help security teams observe suspicious behaviour, understand attack patterns and investigate threats with greater context.

---

## Core Architecture & Features

1. **Overview Dashboard**: Six core metrics (`Total Events`, `Active Incidents`, `Critical Alerts`, `Contained Threats`, `Active Honeypots`, `Suspicious Sessions`), an interactive Global Threat Activity Map separating verified vs. simulated/unknown origins, a WebSocket-powered Live Threat Timeline, and Recharts visualizations.
2. **Deception Network**: Interactive **Three.js 3D Deception Sandbox** with studio PBR rendering, procedural composite decoy server racks, exploded isolation-layer slider, and zero-occlusion collapsible bottom dock—paired with honeypot management cards, Cowrie ingestion endpoints, and live SCADA/Web Portal test triggers.
3. **Live Threats**: Real-time WebSocket event table with severity, telemetry origin (`Real Telemetry` vs `Simulated Demo`), search filtering, and an Event Telemetry Detail drawer.
4. **Investigation Center**: Session queue, chronological attack timeline, **5-Factor Explainable Risk Score (0–100)** (`Severity /25`, `Frequency /20`, `Behaviour /30`, `Progression /15`, `Confidence /10`), evidence-backed MITRE ATT&CK mapping, analyst notes, status transitions, and **PDF Investigation Summary Export** (`PDFKit`).
5. **Security Insights**: Risk distribution analytics, honeypot & protocol performance, and observed MITRE ATT&CK tactic/technique coverage.
6. **Demonstration Mode**: Explicit `Start Demo Simulation`, `Inject Test Burst`, and `Reset Demo Data` controls (reset clears simulated records only while preserving real captured telemetry).

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Recharts, Three.js (PBR + OrbitControls + RoomEnvironment)
- **Backend**: Node.js, Express, TypeScript (`tsx`), WebSockets (`ws`), PDFKit (`report.pdf` compiler)
- **Database**: SQLite (`better-sqlite3` with WAL mode)
- **Honeypot Sensors**: Cowrie SSH/Telnet JSON ingestion (`/api/ingest/cowrie`), Interactive Fake Web Portal (`/decoy-portal`), Custom SCADA/API Decoy (`/api/decoy/scada/*`)
- **Deployment**: Docker & Docker Compose (`docker-compose.yml`, isolated `trapnet_dmz_isolated` internal bridge)

---

## Folder Structure

```text
├── server.ts                  # Express HTTP, WebSocket (/ws), and Vite server entry point
├── server/
│   ├── auth.ts                # scrypt password hashing, HMAC Bearer tokens, RBAC & rate limiting
│   ├── db.ts                  # SQLite schema, WAL setup, default decoys, audit logging
│   ├── engine.ts              # 10-step normalization, correlation, behaviour rules, 5-factor risk & MITRE
│   ├── demo.ts                # Explicit Demo Simulation, Test Burst & safe Reset controller
│   ├── reports.ts             # PDFKit server-side investigation report compiler
│   └── routes.ts              # REST API routes (auth, dashboard, honeypots, events, sessions, decoys)
├── shared/
│   └── types.ts               # Shared TypeScript interfaces across backend & frontend
├── src/
│   ├── components/            # SocLayout, DeceptionScene3D (Three.js), GlobalThreatMap, SeverityTag
│   ├── pages/                 # LandingPage, LoginPage, DecoyPortalPage, and 5 SOC views
│   └── lib/api.ts             # Typed API client & reconnecting WebSocket hook
├── honeypots/cowrie/          # Cowrie SSH/Telnet sensor configuration
└── docker-compose.yml         # Isolated container deployment blueprint
```

---

## Environment Configuration

Copy `.env.example` to `.env` and configure any optional secrets:

```bash
cp .env.example .env
```

- `TRAPNET_SESSION_SECRET`: Signing secret for Bearer session tokens (auto-generated in-memory if omitted).
- `TRAPNET_INGEST_KEY`: Optional shared secret checked on `X-TrapNet-Ingest-Key` for external Cowrie forwarders.
- `TRAPNET_ADMIN_PASSWORD`: Optional initial Administrator password for headless bootstrapping.
- `TRAPNET_DB_PATH`: SQLite database file path (defaults to `./data/trapnet.db`).

---

## Installation & Startup

```bash
# Install dependencies
npm install

# Start development server (Express + WebSockets + Vite on port 3000)
npm run dev

# Or build and run production bundle
npm run build
npm start
```

### First-Run Operator Setup
When starting with a fresh database and no `TRAPNET_ADMIN_PASSWORD` environment variable, navigating to **Launch Console** opens the **First-Run Operator Setup** screen where you can set your Administrator password (and optionally provision a `Security Analyst` account at `analyst@trapnet.local`) hashed via `scrypt` on the server.

---

## Docker Deployment (with Isolated Cowrie Container)

```bash
docker compose up --build -d
```

- `trapnet-core` runs on port `3000`.
- `cowrie-honeypot` runs inside `trapnet_dmz_isolated` (`internal: true`) with `cap_drop: ALL` and `no-new-privileges:true`, exposing SSH (`2222`) and Telnet (`2223`) without access to production databases.
