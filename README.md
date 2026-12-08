# HyperERP: Semantic Workforce Readiness & EAV Platform

HyperERP is a domain-agnostic workforce management, resource-attribute explorer, and dispatch application built on React 19 + Vite, a Node.js Express API gateway, Microsoft SQL Server 2025, and a .NET 8 Hyperdimensional Computing (HDC) service.

The platform stores arbitrary client attributes without schema migrations (`ALTER TABLE`), encodes relational rows, Entity-Attribute-Value (EAV) custom fields, and dispatch histories into deterministic 8,192-bit (`1,024`-byte) binary hypervectors, and ranks records on CPU using bitwise `XOR` and Hamming similarity.

---

## System Architecture & Ownership Boundary

| Tier | Runtime / Stack | Default Port | Responsibility |
| :--- | :--- | :--- | :--- |
| **1. Frontend SPA** | React 19, TypeScript, Tailwind CSS 4, Vite | `3000` | Executive Dashboard, Custom Fields Explorer, Career Dossier & PDF export, Events & Dispatch Managers, Workforce Readiness Analytics, Guided Walkthrough (`DemoOverlay`). |
| **2. API Gateway** | Node.js, Express, `mssql`, Swagger UI | `3001` | Parameterized T-SQL queries, hierarchical EAV hydration, SQL view queries, and .NET HDC service integration (`/api-docs`). |
| **3. Relational Store** | SQL Server 2025 (`HyperERP`) | `1433` | Stores `Employees`, `Clients`, `Events`, `Dispatches`, self-referencing `ResourceAttribute` (Folder > Card > Attribute), `ResourceAttributeValue`, `v_SemanticEmployeeProfile`, `sp_GetSemanticSuggestions`, and `VARBINARY(1024)` `HdcVector` columns (`sql/eav_relational_schema.sql`, `sql/semantic_views_and_procs.sql`). |
| **4. HDC Engine** | .NET 8 Minimal API (`BinaryHdcService`) | `5055` | Standalone deterministic 8,192-bit hypervector encoder (`cl100k_base` subwords + character 3-gram fallback), XOR binding, majority-vote bundling, sequence permutation, and batch Hamming similarity. |

### Engineering Ownership Boundary
- **Owned End-to-End:** Relational SQL Server EAV & nested hierarchy schema (`ResourceAttribute` self-referencing Folder > Card > Attribute hierarchy), parameterized T-SQL `MERGE` and update queries, `v_SemanticEmployeeProfile` & `sp_GetSemanticSuggestions` views/procedures, inline 8,192-bit `VARBINARY(1024)` vector storage (`1,024` vs. `6,144` bytes comparing raw vector payload size against 1,536-dim `float32` embeddings), the 4-slot weighted matching basis (`Department=3`, `CallType=2`, `Location=2`, `Priority=2`), and the standalone .NET 8 HDC service (`BinaryHdcService`).
- **Workflow Boundary:** Built with a spec-driven, AI-augmented engineering workflow where system architecture, relational invariants, semantic slot weighting, PII dossier redaction rules, and database/API verification are specified and verified directly.

---

## Multi-Industry Presets (One Schema, Zero Code Changes)

Because the EAV schema and binary HDC basis are industry-agnostic, the same SQL Server database, Node.js gateway, .NET 8 engine, and React UI switch between industries via seed data alone:

1. **Preset 1 (Default): Temp & Contingent Staffing Agency (`--preset=staffing`)**
   - `144` workers across `8` trade and operational divisions (`Warehouse & Fulfillment`, `Electrical & Trades`, `Healthcare Staffing`, `Event Operations`, `IT Field Support`, `Facility Maintenance`, `Quality Assurance`, `Safety & Compliance`), `7` synthetic enterprise accounts, and `48` shift/project orders.
2. **Preset 2: Trucking & 3PL Freight Dispatch (`--preset=trucking`)**
   - `144` commercial drivers and fleet specialists across `8` freight divisions (`Long-Haul Dry Van`, `Refrigerated Cold Chain`, `HazMat Tanker`, `Flatbed & Heavy Haul`, `Intermodal Drayage`, `Regional LTL`, `Fleet Maintenance`, `DOT Safety & Compliance`), `7` shipper accounts, and `48` freight loads/routes.

Switch presets anytime without altering a single SQL table or UI component:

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

### 1. Resource Attributes Explorer & Smart Pruning
The `ResourceAttribute` and `ResourceAttributeValue` tables model a nested Entity-Attribute-Value hierarchy (`Folder > Card > Attribute`, supporting `Text Field`, `Dropdown`, `Checkbox`, `Date Selection`, and `Number`) with `Manual`, `Calculated`, and `Integrated` attribute modes. By default, the explorer prunes unpopulated attributes so operators only see cards that hold values for the selected worker. Toggling **Show Empty Fields** brings the unpopulated schema slots back into view.

Above the folder tree, `GET /api/suggested-collections` computes five collections on each profile load:
1. **Your Activity (`sem-1`):** Queries the viewer's last 5 edited fields, encodes their `Folder > Card > Field` path via `/encode-context-packet`, and returns the 3 closest catalogue fields.
2. **Department Activity (`sem-2`):** Encodes up to 10 fields edited in the last 30 days by colleagues in the viewer's department into a trend context packet.
3. **Role Profile (`sem-3`):** Inspects up to 25 peers sharing the subject's `Title` or `Department`, collects populated fields that are blank on the subject, and ranks the top 3 role-typical fields.
4. **Areas of Concern (`sem-4`):** Encodes a path-aware Compliance & Safety context packet (`License Expiry Status`, `Background Check Status`, `Drug Screen Status`, `MVR Status`, `Open Audit Findings`, `Safety Compliance Incidents` in `Compliance & Safety > Background & Screening`) to surface risk and screening fields.
5. **Subject Missing Fields (`sem-5`):** Runs a SQL query in `sp_GetSemanticSuggestions` that finds the 5 closest peers by shared populated-field count and lists the fields they have filled in that the subject is missing.

### 2. Aligned 4-Slot Weighted HDC Matching
Both `Events` and worker profiles (`v_SemanticEmployeeProfile`) project into the same 4-key weighted hypervector basis via `/encode-row-weighted` and `/batch-encode-row-weighted`:
- `Department` (weight `3`): Primary operational division (e.g., `Warehouse & Fulfillment`, `Electrical & Trades`, `Healthcare Staffing`, or `Long-Haul Dry Van`, `HazMat Tanker`, `Refrigerated Cold Chain`).
- `CallType` (weight `2`): Order/route classification (`Peak Shift Coverage`, `Panel Upgrade Install`, `Bulk Chemical Tanker`, `Dedicated OTR Linehaul`) and verified credentials.
- `Location` (weight `2`): Deployment state/metro and home/dispatch locations.
- `Priority` (weight `2`): Urgency and readiness tier (`Critical`, `High`, `Medium`, `Low`).

Each recommendation card includes an **Explain Why** drawer that breaks down experience versus skills points with database evidence tags, and a **Compare side-by-side** modal that plots two 8,192-bit vectors as `64 x 128` bit grids alongside their source text.

### 3. Personnel Career & Readiness Dossier (Print & PDF)
Clicking **Generate Career Report** on any worker header compiles a multi-page dossier containing an Executive Masthead, a 4-metric Operational KPI Summary, Top 3 Live HDC Event Affinities, a Field Deployment Ledger, and a Verified Qualification Matrix grouped by operational priority. The dossier automatically excludes `Personal Info`, `Payroll & Tax`, `Time Off & Leave`, SSNs, banking details, and medical fields, displays an explicit redaction count banner, and exports cleanly via `html2pdf.js` or browser `@media print`.

### 4. Workforce Readiness Analytics & Stress Simulator
Workforce Readiness Analytics scores the active workforce pool against open orders and groups candidates into **Elite (`>= 80%`)**, **Ready (`60% to 79%`)**, and **Developing (`< 60%`)** tiers. The Scenario Simulator runs a greedy contention model across concurrent events, removing assigned personnel from the available pool to expose staffing bottlenecks.

### 5. Interactive Guided Walkthrough (`DemoOverlay`)
Clicking **Watch Guided Walkthrough** in the sidebar launches a 9-chapter interactive tour with viewport-clamped spotlighting, chapter jump navigation, auto-expanding parent containers, playback speed control, and voice narration (`Gemini TTS`, `Kokoro`, or `Piper`).

---

## Local Setup & Commands

### Requirements
- Node.js `20+` and `npm`
- .NET 8 SDK (`dotnet --version` `8.0.x`)
- Microsoft SQL Server on port `1433`

### Environment Variables (`.env`)
Copy `.env.example` to `.env` and fill in your local SQL credentials:
```env
DB_SERVER=localhost
DB_DATABASE=HyperERP
DB_USER=sa
DB_PASSWORD=YourStrongPassword123!
DB_PORT=1433
HDC_ENGINE_URL=http://localhost:5055
GEMINI_API_KEY=your_optional_gemini_api_key_for_cloud_tts
```

### 1. Start the .NET 8 HDC Semantic Service (Port `5055`)
```bash
dotnet run --project src/hdc-dotnet/BinaryHdcService.csproj --launch-profile http
```
Swagger UI is served at `http://localhost:5055/swagger`.

### 2. Install Dependencies & Seed the Database
```bash
npm install

# Preset 1 (default): Temp & Contingent Staffing Agency (144 workers, 48 orders)
npm run seed:staffing
npx tsx src/scripts/seed_semantic_vectors.ts

# Optional Preset 2: Trucking & 3PL Freight Dispatch (144 drivers, 48 routes)
npm run seed:trucking
npx tsx src/scripts/seed_semantic_vectors.ts
```

### 3. Start the Node.js API Gateway & Vite Frontend
```bash
# Terminal A: Express API Gateway on http://localhost:3001
npm run server

# Terminal B: Vite React Dev Server on http://localhost:3000
npm run dev
```

### 4. Production Build Check
```bash
npm run build
```
