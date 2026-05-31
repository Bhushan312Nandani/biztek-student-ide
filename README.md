# 🏆 BizTek Student IDE — LAN Competitive Programming Platform

**Solo end-to-end project** built for BizTek Challenge 2025 at Sukkur IBA University.

> Open-sourced after successful deployment supporting 50+ concurrent users.

> A full-stack, Docker-sandboxed, real-time competitive programming platform for local area network (LAN) events. Students write and execute code in a browser-based IDE while instructors manage the session from a secure admin dashboard.

---

## 📋 Table of Contents

- [System Overview](#system-overview)
- [System Architecture](#system-architecture)
- [Performance Analysis](#performance-analysis)
- [Security Model](#security-model)
- [Question Bank](#question-bank)
- [Prerequisites](#prerequisites)
- [Quick Start (One-Click)](#quick-start-one-click)
- [Manual Setup](#manual-setup)
- [How to Run for Students](#how-to-run-for-students)
- [How to Run as Admin](#how-to-run-as-admin)
- [Environment Variables](#environment-variables)
- [Project Structure](#project-structure)
- [Supported Languages](#supported-languages)
- [Troubleshooting](#troubleshooting)

---

## System Overview

BizTek Challenge is a **self-hosted, LAN-only** competitive programming environment built for in-person events (hackathons, labs, classroom competitions). It requires **no internet connection** to run after setup.

### Key Features

| Feature | Description |
|---|---|
| 🖊️ Monaco Editor | VS Code-quality editor in the browser (syntax highlighting, IntelliSense) |
| ⚡ Live Code Execution | Run Python, Java, C, C++, JavaScript, PHP — all sandboxed in Docker |
| 📡 Real-Time WebSocket | Instant sync between admin dashboard and all student clients |
| 🔒 Docker Sandboxing | Each language runs in an isolated container — host OS is protected |
| 🗂️ File System | Per-team virtual filesystem with multi-file project support |
| 📦 ZIP Submission | Students zip and submit their entire workspace with one click |
| 🤖 AI Question Generator | Admin can use Gemini AI to generate programming questions on-demand |
| 🏁 Session Control | Admin starts/stops rounds, sets timers, broadcasts questions live |
| 💾 Session Recovery | Student sessions auto-restore after browser crash (localStorage) |
| 🗃️ MongoDB Persistence | Question bank and competition state persisted across server restarts |

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        LAN NETWORK                          │
│                                                             │
│  ┌──────────────┐    WebSocket     ┌─────────────────────┐ │
│  │  STUDENT     │◄────────────────►│                     │ │
│  │  BROWSER     │  HTTP (REST)     │   NODE.JS SERVER    │ │
│  │  (React SPA) │◄────────────────►│   server.js         │ │
│  └──────────────┘                  │   Port: 8080        │ │
│                                    │                     │ │
│  ┌──────────────┐    WebSocket     │   - HTTP Server     │ │
│  │  ADMIN       │◄────────────────►│   - WebSocket (ws)  │ │
│  │  DASHBOARD   │  HTTP (REST)     │   - Static Serve    │ │
│  │  (React SPA) │◄────────────────►│   - Auth Endpoint   │ │
│  └──────────────┘                  │   - Rate Limiter    │ │
│                                    └──────┬──────────────┘ │
│                                           │                │
│                         ┌─────────────────▼──────────────┐ │
│                         │         DOCKER ENGINE          │ │
│                         │                                │ │
│                         │  runner-python   (python:3.10) │ │
│                         │  runner-javascript (node:20)   │ │
│                         │  runner-cpp      (gcc:latest)  │ │
│                         │  runner-c        (gcc:latest)  │ │
│                         │  runner-java  (eclipse-temurin)│ │
│                         │  runner-php      (php:8.2-cli) │ │
│                         │                                │ │
│                         │  Each container:               │ │
│                         │  - 0.5 CPU cores               │ │
│                         │  - 512 MB RAM limit            │ │
│                         │  - Execution timeout: 60s      │ │
│                         └────────────────────────────────┘ │
│                                           │                │
│                         ┌─────────────────▼──────────────┐ │
│                         │    MongoDB (localhost:27017)    │ │
│                         │    Database: bittech_db         │ │
│                         │    Collections:                 │ │
│                         │    - state (competition status) │ │
│                         │    - questions (question bank)  │ │
│                         └────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

### Data Flow

```
Student submits code
       │
       ▼
WebSocket → server.js
       │
       ▼
server.js receives SUBMIT_SOLUTION
       │
       ├── Saves ZIP to /submissions/{teamName}.zip
       └── Broadcasts NEW_SUBMISSION to Admin Dashboard

Student clicks RUN
       │
       ▼
HTTP POST /api/execute (code + language + stdin)
       │
       ▼ Rate limit check (30 req/min per IP)
       │
       ▼
Base64-encode code & input
       │
       ▼
docker exec -i runner-{language} sh -c "decode | compile | run < input"
       │
       ▼
stdout/stderr returned as JSON response
       │
       ▼
Displayed in Monaco Terminal tab
```

### Frontend Component Tree

```
App.tsx (global state: competition active, timer, questions)
├── Login.tsx          — Admin authentication (server-validated)
├── ServerDashboard.tsx — Admin control panel
│   ├── Session Controls (Start/Stop Round, Timer)
│   ├── Question Manager (Manual + AI Generator)
│   ├── Live Submissions feed
│   └── Connected Teams list
└── StudentIDE.tsx     — Student workspace
    ├── FileExplorer.tsx  — Virtual filesystem (create/rename/delete)
    ├── CodeEditor.tsx    — Monaco editor instance
    └── Terminal.tsx      — Output, input (stdin) tabs
```

---

## Performance Analysis

### Code Execution Engine

The execution engine uses **Base64 encoding** to safely pass code through shell commands to Docker containers, avoiding all shell-injection issues.

```
Encoding approach:
  code → Buffer.from(code).toString('base64') → passed to docker exec
  input → Buffer.from(input).toString('base64') → passed to docker exec

Inside container:
  echo '{b64}' | base64 -d > /tmp/run.py && python3 /tmp/run.py < /tmp/in.txt
```

### Measured Performance Benchmarks

Performance data was collected running actual competitive programming solutions through the BizTek execution engine:

#### Java — Matrix Multiplication (1500×1500)

| Metric | Value |
|---|---|
| Matrix size | 1500 × 1500 |
| Total MAC operations | 3,375,000,000 |
| Algorithm | Naive O(n³) + ForkJoin multithreading |
| Measured runtime | **38,592 ms (~38.6 seconds)** |
| Execution timeout | 60,000 ms (1 minute) |
| Output buffer | 500 MB |
| Assessment | ✅ Correct — within expected 30–50s range |

**Why 38 seconds is correct:**

```
Theoretical floor per core:
  3.375e9 ops / (6-12 GFLOPs/sec actual Java) = 0.28-0.56 sec/core

Realistic wall-clock slowdown factors:
  - Java double[][] has pointer-indirection per access (cache miss)
  - No cache-blocking (non-tiled access pattern)
  - No SIMD vectorization
  - JIT warm-up period (first few seconds not at peak)
  - Memory bandwidth contention across threads

Result: 30–50 seconds is expected. 38.6s is ✔ correct.
```

**Optimization Roadmap (from benchmark analysis):**

| Approach | Expected Speedup | Technique |
|---|---|---|
| Cache-blocking (tiling) | 3–6× faster | Improve cache locality |
| Strassen algorithm | ~6× faster | O(n^2.807) math |
| GPU (JOCL/JCuda) | 50–200× faster | 0.15s for same problem |

#### System Concurrency Performance

| Metric | Design Choice |
|---|---|
| WebSocket connections | Unlimited (Map-based tracking) |
| Rate limit | 30 code executions / minute / IP |
| Docker CPU per container | 0.5 cores (configurable) |
| Docker RAM per container | 512 MB (configurable) |
| Execution timeout | 60 seconds max |
| Reconnect strategy | Exponential backoff (2s fixed interval) |
| Message queue | In-memory queue for offline-then-reconnect |

---

## Security Model

### What Is Protected

| Threat | Mitigation |
|---|---|
| **Code injection** | All student code runs in isolated Docker containers with CPU/RAM limits and timeout |
| **Shell injection** | Code is Base64-encoded before passing to `docker exec` — no raw string interpolation |
| **Admin credential exposure** | Credentials validated **server-side** via `/api/auth/admin` — never in JS bundle |
| **Hardcoded secrets** | Admin user/password read from `ADMIN_USER`/`ADMIN_PASS` env vars |
| **Path traversal** | Submissions path is resolved and validated to stay within `submissions/` |
| **CORS abuse** | CORS restricted to LAN private IP ranges (192.168.x.x, 10.x.x.x, 172.16-31.x.x) |
| **DoS via execution** | Rate limiter: max 30 executions per minute per IP |
| **Clickjacking** | `X-Frame-Options: DENY` header set on all responses |
| **MIME sniffing** | `X-Content-Type-Options: nosniff` header set |
| **Secret leakage in repo** | `.env.local` and all `.env.*` files excluded via `.gitignore` |

### Accepted Risks (By Design)

> This system is designed for **trusted LAN environments only** (classroom, hackathon with known participants). The following are intentional design decisions, not bugs:

- No WebSocket authentication — any client on the LAN can register as a student team
- MongoDB has no auth (localhost only)
- Submissions are downloaded without authentication by the admin
- Default credentials in `.env.example` are weak — **change before real use**

---

## Question Bank

Questions are stored in `question_bank/questions.json`. The admin dashboard loads questions from MongoDB (seeded on first run). You can also add questions manually through the Admin Dashboard UI or using AI generation.

### Included Questions

| # | Title | Difficulty | Topic |
|---|---|---|---|
| 1 | Staircase Minimum Cost | Medium | Dynamic Programming |
| 2 | Matrix Multiplication | Hard | Performance / Linear Algebra |
| 3 | Two Sum | Easy | Hash Map |
| 4 | Longest Common Subsequence | Medium | DP / Strings |
| 5 | Balanced Parentheses | Easy | Stack |

See `question_bank/questions.json` for full problem statements, hints, and solution approaches.

---

## Prerequisites

Before running BizTek Challenge, ensure you have:

1. **Windows 10/11** (tested) or Linux
2. **Node.js v18+** — [Download](https://nodejs.org/)
3. **Docker Desktop** — [Download](https://www.docker.com/products/docker-desktop/)
4. **MongoDB Community Server** — [Download](https://www.mongodb.com/try/download/community)
5. **Git** (optional, for cloning)

---

## Quick Start (One-Click)

> **Run as Administrator** for firewall rules to apply automatically.

```bat
right-click start.bat → Run as administrator
```

This single script will:
1. Open firewall port 8080
2. Start all Docker language containers
3. Install Node.js dependencies
4. Build the React frontend
5. Start the unified server

After ~2-3 minutes, you'll see:
```
==================================================
   BIZTEK LOCAL DOCKER SERVER RUNNING
==================================================
PORT: 8080
AVAILABLE IPs (Share with Students):
 > Ethernet: http://192.168.1.100:8080
```

Share the IP URL with students. Open `http://localhost:8080` for the admin dashboard.

---

## Manual Setup

```bash
# 1. Clone the repository
git clone https://github.com/Bhushan312Nandani/biztek-student-ide.git
cd biztek-student-ide

# 2. Configure environment variables
cp .env.example .env.local
# Edit .env.local and change ADMIN_USER and ADMIN_PASS

# 3. Install dependencies
npm install

# 4. Start Docker containers
docker-compose up -d

# 5. Build the React frontend
npm run build

# 6. Start the server
node server.js
```

---

## How to Run for Students

1. **Get the Server IP** from the instructor (e.g., `192.168.1.100:8080`)
2. Open any modern browser and navigate to `http://192.168.1.100:8080`
3. Enter your **Team Name** in the Team Name field
4. The Server IP/Port field will **auto-detect** from the URL — leave it as-is
5. Click **"Join as Student"**
6. Wait for the instructor to start the competition round
7. When the round starts, questions appear in the left panel
8. Write your code in the Monaco editor, click **RUN** to test
9. Use the **INPUT (STDIN)** tab to provide test inputs
10. When ready, click **SUBMIT** to package and submit your workspace

### Student UI Guide

```
┌─────────────────────────────────────────────────────────┐
│  [File Explorer]  │  [Monaco Code Editor]              │
│                   │                                     │
│  📁 TEAM_NAME/    │  // Write your code here           │
│    📄 solution.py │                                     │
│    📄 helper.py   │                                     │
│                   │                                     │
│                   ├─────────────────────────────────────│
│                   │  [TERMINAL] [INPUT] [PROBLEM]       │
│                   │                                     │
│                   │  > Hello, World!                    │
├───────────────────┴─────────────────────────────────────┤
│  Team: Alpha | Time Left: 00:45:32 | [RUN] [SUBMIT]    │
└─────────────────────────────────────────────────────────┘
```

---

## How to Run as Admin

1. Open `http://localhost:8080` on the server machine
2. Click **"Open Admin Dashboard"**
3. Enter your admin credentials (set in `.env.local` as `ADMIN_USER` / `ADMIN_PASS`)
4. Default credentials: `Admin` / `Code-Master` *(change before production use)*

### Admin Workflow

```
1. Add Questions
   ├── Manual Entry: fill the form (title, description, I/O format, samples)
   └── AI Generator: type a topic + difficulty → Gemini generates a problem

2. Select Questions for this round (checkbox next to each question)

3. Set Duration (minutes)

4. Click "Start Round" → questions broadcast to all connected students

5. Monitor:
   ├── Connected Teams panel (right sidebar)
   └── Live Submissions panel (real-time as teams submit)

6. Click "End Round" to stop the timer for all students

7. Download submissions from the Live Submissions panel
```

---

## Environment Variables

Copy `.env.example` to `.env.local` and configure:

| Variable | Default | Description |
|---|---|---|
| `ADMIN_USER` | `Admin` | Admin dashboard username |
| `ADMIN_PASS` | `Code-Master` | Admin dashboard password — **change this!** |
| `MONGO_URL` | `mongodb://127.0.0.1:27017` | MongoDB connection string |
| `PORT` | `8080` | Server port |
| `API_KEY` | *(empty)* | Gemini API key for AI question generation |

> ⚠️ **Security Warning:** Always change `ADMIN_USER` and `ADMIN_PASS` before running on a real network. The defaults are intentionally simple for local testing only.

---

## Project Structure

```
biztek-student-ide/
├── .env.example          # Environment variables template (copy to .env.local)
├── .gitignore            # Excludes secrets, submissions, node_modules
├── docker-compose.yml    # Docker language runner containers
├── package.json          # Node.js dependencies
├── server.js             # Unified backend (HTTP + WebSocket + Docker bridge)
├── start.bat             # One-click Windows setup script
├── tsconfig.json         # TypeScript configuration
├── vite.config.ts        # Vite build configuration
├── index.html            # HTML entry point (Monaco, JSZip, TailwindCDN)
├── index.tsx             # React app entry
├── App.tsx               # Root component (routing + global state)
├── types.ts              # TypeScript type definitions
├── constants.ts          # Demo file system and demo question
│
├── components/           # Reusable UI components
│   ├── CodeEditor.tsx    # Monaco editor wrapper
│   ├── FileExplorer.tsx  # Virtual filesystem UI
│   └── Terminal.tsx      # Output/input panel
│
├── views/                # Page-level components
│   ├── Login.tsx         # Admin authentication page
│   ├── ServerDashboard.tsx  # Admin control panel
│   └── StudentIDE.tsx    # Full student IDE
│
├── services/             # Business logic / API clients
│   ├── geminiService.ts  # Gemini AI question generation
│   ├── sessionService.ts # localStorage session management
│   └── socketService.ts  # WebSocket client (auto-reconnect)
│
├── question_bank/        # Sample questions
│   ├── questions.json    # Structured question bank (5 questions)
│   └── *.txt             # Human-readable problem descriptions
│
├── perfomance/           # Performance benchmark notes
│   ├── Nice — ~43 seconds...txt   # Matrix multiply benchmark result
│   └── Your new runtime.txt       # Detailed performance analysis
│
├── java_src/             # Java source examples for testing
├── dist/                 # Built frontend (generated, not committed)
└── submissions/          # Student ZIP submissions (generated, not committed)
```

---

## Supported Languages

| Language | Docker Image | File | Compile Step |
|---|---|---|---|
| Python | `python:3.10` | `run.py` | None (interpreted) |
| JavaScript | `node:20` | `run.js` | None (interpreted) |
| C | `gcc:latest` | `run.c` | `gcc run.c -o app` |
| C++ | `gcc:latest` | `run.cpp` | `g++ run.cpp -o app` |
| Java | `eclipse-temurin:17` | `Main.java` | `javac Main.java` |
| PHP | `php:8.2-cli` | `run.php` | None (interpreted) |

> **Java Note:** Your public class must be named `Main`. The system automatically saves your code to `Main.java`.

---

## Troubleshooting

### Students cannot connect

1. Run `start.bat` as Administrator (right-click → Run as administrator)
2. Check Windows Firewall — port 8080 must be open
3. Ensure students are on the same LAN/Wi-Fi network
4. Share the correct IP from the server console output

### Docker containers not starting

```bat
docker ps  # Check running containers
docker-compose down && docker-compose up -d  # Restart all
```

### MongoDB not connecting

1. Start MongoDB service: `net start MongoDB` (Windows)
2. Or start MongoDB Compass and ensure it's listening on `127.0.0.1:27017`

### Code execution times out

- Default timeout is 60 seconds per execution
- Increase `EXECUTION_TIMEOUT` in `server.js` if needed
- For large matrix problems, 60 seconds may be needed for Java

### Frontend not loading

```bat
npm run build  # Rebuild the frontend
```

### AI question generation not working

1. Set `API_KEY` in `.env.local` with a valid Gemini API key
2. Get a key at: https://aistudio.google.com/app/apikey

---

## License

MIT License — Free to use for educational events.

---

*BizTek Challenge v4.0 (Stable) — Built for competitive programming events*
