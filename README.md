# HyperERP

Industry-agnostic workforce management, Entity-Attribute-Value (EAV) explorer, and semantic dispatch application built on React 19, Node.js/Express, Microsoft SQL Server 2025, and a .NET 8 binary Hyperdimensional Computing (HDC) service.

[Seven Swell AI Labs (Track 01)](https://sevenswell.ai/#track-01) | [hdc-dotnet (.NET 8 Engine)](https://github.com/thaddeus-lee-iv/hdc-dotnet) | [MIT License](./LICENSE)

---

## Screenshots

### 1. Live 8,192-Bit Hypervector Comparison (20 ms .NET 8 Encode)
![Side-by-side live HDC vector comparison modal in HyperERP](./docs/screenshots/fig-1-hdc-vectors.webp)

Side-by-side inspection of two 8,192-bit dispatch vectors (`3,773` active bits at `46.1%` density vs. `3,791` active bits at `46.3%` density) encoded in `20 ms` from live SQL Server `Events` rows, displaying the weighted 4-slot source projection: `Department (w=3)`, `CallType (w=2)`, `Location (w=2)`, and `Priority (w=2)`.

### 2. Workforce Readiness Tiers & Greedy Staffing Stress Simulator
![Workforce Readiness Analytics and Greedy Staffing Simulator in HyperERP](./docs/screenshots/fig-2-readiness-simulator.webp)

Vector readiness scoring partitions the 144-worker pool into `Elite (7)`, `Ready (11)`, and `Developing (126)` tiers, while the Greedy Staffing Simulator stress-tests concurrent orders (`100.0% Readiness Index`, `5 / 5 Fulfilled` on two concurrent Cascadia Retail Logistics orders at `83.5%` match depth, `134` reserve assets) with inspectable SQL (`<> Show SQL`).

### 3. Bidirectional Worker-to-Event Match & Expanded EAV Evidence
![Suggested Event Dispatches view with expanded Experience and Skills EAV evidence](./docs/screenshots/fig-3-dispatch-match.webp)

`82%` Hamming match card decomposing into `Experience Contribution (+37 pts)` across 3 past dispatches and `Skills Contribution (+45 pts)` across 6 `ResourceAttribute` EAV paths (`Cost Center`, `Prior Internal Title`, `Highest Degree`, `Shift Availability`, `Prior Title`, and `Warehouse & Material Handling`).

### 4. Live `POST /api/hdc/encode-row-weighted` Binary Payload (11 ms)
![Gateway-proxied OpenAPI workbench executing POST /api/hdc/encode-row-weighted](./docs/screenshots/fig-4-console-spec.webp)

Gateway-proxied OpenAPI workbench executing `POST /api/hdc/encode-row-weighted` against Kestrel (`.NET 8`), returning HTTP `200` with the raw `0xC310...` 1,024-byte (`content-length: 2060` hex) `VARBINARY(1024)` vector payload in `x-latency-ms: 11` (`x-source: HDC`).

### 5. SQL Server Relational, `ResourceAttribute` EAV & Semantic Schema
![Entity-relationship and semantic projection schema diagram for HyperERP](./docs/screenshots/fig-5-relational-schema.webp)

SQL Server table topology linking `Employees`, `Clients`, `Events`, and `Dispatches` to the self-referencing `ResourceAttribute` hierarchy (`Folder > Card > Attribute`) and collection junctions, projected through `v_SemanticEmployeeProfile`, `vw_ResourceAttributeContext`, and inline `1,024`-byte `HdcVector` columns.

---

## Why SQL Server EAV + Binary HDC

- **The Problem:** Adding contextual search, field recommendations, or dispatch matching to an enterprise ERP usually forces teams to deploy a separate floating-point vector database, duplicate their ETL pipelines, and maintain rigid wide tables whenever client attributes change.
- **The Mechanism:** HyperERP separates field definitions from worker values in a self-referencing SQL Server EAV schema (`ResourceAttribute` + `ResourceAttributeValue` with parameterized `T-SQL MERGE` upserts) and delegates encoding to a standalone .NET 8 Minimal API service (`BinaryHdcService`) using SHA-256 seeded token/trigram vectors, `XOR` key-value binding, weighted majority-vote bundling, and cyclic permutation.
- **Measured Trade-off:** Vectors store inline inside SQL Server as `VARBINARY(1024)` (`1,024` raw bytes per record vs. `6,144` raw bytes for a 1,536-dimensional `float32` vector, comparing raw vector payload size only) and rank on CPU via SQL Server 2022+/2025 `BIT_COUNT` Hamming similarity without an external vector database.

---

## Architecture & Ownership Boundary

| Tier | Runtime / Stack | Default Port | Responsibility |
| :--- | :--- | :--- | :--- |
| **1. Frontend SPA** | React 19, TypeScript, Tailwind CSS 4, Vite | `3000` | Executive Dashboard, Custom Fields Explorer, Career Dossier & PDF export, Events & Dispatch Managers, Workforce Readiness Analytics, Guided Walkthrough (`DemoOverlay`). |
| **2. API Gateway** | Node.js, Express, `mssql`, Swagger UI | `3001` | Parameterized T-SQL queries, hierarchical EAV hydration, SQL view queries, and proxied .NET HDC service endpoints (`/api-docs`, `/api-docs/hdc`). |
| **3. Relational Store** | SQL Server 2025 (`HyperERP`) | `1433` | Stores `Employees`, `Clients`, `Events`, `Dispatches`, self-referencing `ResourceAttribute` (`Folder > Card > Attribute`), `ResourceAttributeValue`, `v_SemanticEmployeeProfile`, `sp_GetSemanticSuggestions`, and `VARBINARY(1024)` `HdcVector` columns (`sql/eav_relational_schema.sql`, `sql/semantic_views_and_procs.sql`). |
| **4. HDC Engine** | .NET 8 Minimal API (`BinaryHdcService`) | `5055` | Deterministic 8,192-bit binary hypervector encoding, `XOR` binding, weighted majority-vote bundling, sequence permutation, context-packet encoding, and batch Hamming similarity. |

### Engineering Ownership Boundary
- **Owned End-to-End:** Relational SQL Server EAV hierarchy (`ResourceAttribute`), parameterized `T-SQL MERGE` upserts, `v_SemanticEmployeeProfile` and `sp_GetSemanticSuggestions`, inline `VARBINARY(1024)` vector storage, the 4-slot weighted matching basis (`Department=3`, `CallType=2`, `Location=2`, `Priority=2`), and the standalone .NET 8 `BinaryHdcService` contract.
- **Workflow Boundary:** Built with a spec-driven, AI-augmented engineering workflow where relational invariants, slot weights, PII dossier redaction rules, and API verification were specified and validated directly.

---

## Multi-Industry Presets

Because the `ResourceAttribute` schema and 4-slot HDC basis are industry-agnostic, the same SQL Server tables, Express gateway, .NET 8 service, and React UI switch domains through seed presets alone with zero `ALTER TABLE` migrations:

1. **Temp & Contingent Staffing (`--preset=staffing`, default):** `144` workers across `8` divisions (`Warehouse & Fulfillment`, `Electrical & Trades`, `Healthcare Staffing`, `Event Operations`, `IT Field Support`, `Facility Maintenance`, `Quality Assurance`, `Safety & Compliance`), `7` client accounts, and `48` shift/project order templates (`40` active / `160` completed dispatches in default seed).
2. **Trucking & 3PL Freight Dispatch (`--preset=trucking`):** `144` commercial drivers and fleet specialists across `8` freight divisions (`Long-Haul Dry Van`, `Refrigerated Cold Chain`, `HazMat Tanker`, `Flatbed & Heavy Haul`, `Intermodal Drayage`, `Regional LTL`, `Fleet Maintenance`, `DOT Safety & Compliance`), `7` shipper accounts, and `48` freight load/route templates.

Switch presets anytime:

```bash
# Default: Temp & Contingent Staffing Agency
npm run seed:staffing
npx tsx src/scripts/seed_semantic_vectors.ts

# Switch entire platform to Trucking & 3PL Freight Dispatch
npm run seed:trucking
npx tsx src/scripts/seed_semantic_vectors.ts
```

---

## Core Modules

### 1. Resource Attributes Explorer & 5-Signal Context Packets
`ResourceAttribute` and `ResourceAttributeValue` model nested `Folder > Card > Attribute` hierarchies (`Text Field`, `Dropdown`, `Checkbox`, `Date Selection`, `Number`) with `Manual`, `Calculated`, and `Integrated` modes. By default, the explorer prunes unpopulated attributes; toggling **Show Empty Fields** reveals empty schema slots.

Above the tree, `GET /api/suggested-collections` combines HDC context packets with SQL overlap counts across five signals:
1. **Your Activity (`sem-1`):** Encodes the viewer's last 5 edited `Folder > Card > Field` paths via `/encode-context-packet` and returns the 3 closest catalog fields.
2. **Department Activity (`sem-2`):** Encodes up to 10 fields edited in the last 30 days by peers in the viewer's department.
3. **Role Profile (`sem-3`):** Inspects up to 25 peers sharing `Title` or `Department` and ranks the top 3 unpopulated role-typical fields.
4. **Areas of Concern (`sem-4`):** Encodes a Compliance & Safety context packet (`License Expiry Status`, `Background Check Status`, `Drug Screen Status`, `MVR Status`, `Open Audit Findings`, `Safety Compliance Incidents`) to surface screening gaps.
5. **Subject Missing Fields (`sem-5`):** Queries `sp_GetSemanticSuggestions` for the 5 closest peers by shared populated-field count and lists fields they populate that the subject lacks.

### 2. Aligned 4-Slot Weighted HDC Matching
Both `Events` and `v_SemanticEmployeeProfile` project into one shared 8,192-bit basis via `/encode-row-weighted` and `/batch-encode-row-weighted`:
- `Department` (weight `3`): Primary operational division.
- `CallType` (weight `2`): Order or freight classification plus verified credentials.
- `Location` (weight `2`): Deployment metro/state and worker base location.
- `Priority` (weight `2`): Urgency and readiness tier (`Critical`, `High`, `Medium`, `Low`).

Each recommendation card expands into experience vs. skills evidence backed by SQL history and opens the **Compare** modal plotting two `64 x 128` bit grids alongside their weighted source text.

### 3. Workforce Readiness Analytics & Greedy Staffing Simulator
Scores the 144-worker pool against order templates into **Elite (`>= 80%`)**, **Ready (`60% to 79%`)**, and **Developing (`< 60%`)** tiers. The Scenario Simulator runs a greedy contention model across concurrent events, removing assigned workers from the available pool to surface capacity bottlenecks alongside inspectable SQL.

### 4. PII-Redacted Career Dossier (Print & PDF)
Clicking **Generate Career Report** compiles a multi-page readiness dossier (Executive Masthead, 4-metric KPI Summary, Top 3 Live HDC Event Affinities, Field Deployment Ledger, and Verified Qualification Matrix). It strips `Personal Info`, `Payroll & Tax`, `Time Off & Leave`, SSNs, banking details, and medical fields, shows an explicit redaction count banner, and exports via `html2pdf.js` or `@media print`.

### 5. Interactive Guided Walkthrough (`DemoOverlay`)
Clicking **Watch Guided Walkthrough** launches a 9-chapter tour with viewport-clamped spotlighting, chapter navigation, auto-expanding parent containers, speed control, and voice narration (`Gemini TTS`, `Kokoro`, or `Piper`).

---

## Quick Start

### Prerequisites
- Node.js `20+` and `npm`
- .NET 8 SDK (`8.0.x`)
- Microsoft SQL Server listening on port `1433`

### 1. Configure Environment
Copy `.env.example` to `.env` and set your local SQL Server credentials:

```env
DB_SERVER=localhost
DB_DATABASE=HyperERP
DB_USER=sa
DB_PASSWORD=YourStrongPassword123!
DB_PORT=1433
HDC_ENGINE_URL=http://localhost:5055
GEMINI_API_KEY=your_optional_gemini_api_key_for_cloud_tts
```

### 2. Install Dependencies, Apply Schema & Seed Data

```bash
npm install
npm run apply-schema

# Preset 1 (default): Temp & Contingent Staffing Agency (144 workers, 48 orders)
npm run seed:staffing
npx tsx src/scripts/seed_semantic_vectors.ts
```

### 3. Start All Services

```bash
# Single command (Vite :3000 + Express :3001 + .NET 8 BinaryHdcService :5055)
npm run dev:all
```

Or start each tier in its own terminal:

```bash
npm run hdc     # .NET 8 BinaryHdcService on http://localhost:5055 (Swagger: /swagger)
npm run server  # Express API Gateway on http://localhost:3001 (Swagger: /api-docs)
npm run dev     # Vite React SPA on http://localhost:3000
```

### 4. Type Check & Build

```bash
npm run lint
npm run build
```

---

## Project Structure

```text
hyper-erp/
|-- docs/
|   |-- screenshots/                         # Track 01 WebP figures (fig-1 .. fig-5)
|   `-- 06_Semantic_Collections_Integration.md
|-- sql/
|   |-- eav_relational_schema.sql            # Core tables + ResourceAttribute EAV schema
|   `-- semantic_views_and_procs.sql         # v_SemanticEmployeeProfile & sp_GetSemanticSuggestions
|-- src/
|   |-- hdc-dotnet/                          # .NET 8 Minimal API BinaryHdcService (:5055)
|   |-- scripts/
|   |   |-- presets/                         # Staffing & Trucking/3PL seed presets
|   |   |-- apply_schema.ts                  # Schema bootstrap script
|   |   |-- seed_massive.ts                  # Synthetic 144-worker / 48-order generator
|   |   `-- seed_semantic_vectors.ts         # Populates VARBINARY(1024) HdcVector columns
|   |-- components/                          # Explorer, Dispatch, Analytics, Dossier, Tour UI
|   `-- server.ts                            # Express API gateway (:3001) & HDC proxy
`-- package.json
```

---

## Scope & Limitations

- **Payload vs. System Memory:** The `1,024` vs. `6,144` byte ratio compares raw vector payload size (`VARBINARY(1024)` vs. 1,536-dim `float32`), not total SQL Server buffer pool RAM or learned-embedding accuracy.
- **Deterministic Overlap Scoring:** Hamming similarity scores measure weighted token and attribute overlap rather than held-out prediction accuracy.
- **Synthetic Dataset & Query Cap:** Seeded with `144` synthetic workers across `8` divisions and `48` order/route templates (`40` active / `160` completed dispatches in the default runtime seed), with greedy staffing simulator queries capped at `2,000` active rows.

---

## License & Author

Licensed under the [MIT License](./LICENSE).

Built by **Thaddeus Sylvester Lee** (Data Engineer & SQL Warehouse Architect, [Seven Swell AI Labs](https://sevenswell.ai/)).
