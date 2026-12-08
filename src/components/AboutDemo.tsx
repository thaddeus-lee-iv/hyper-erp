import React, { useEffect, useRef, useState } from 'react';
import { Database, Server, Cpu, Network, Code, Layers, FileJson, ShieldCheck, Expand, X, User as UserIcon, Activity, AlertTriangle, Users as UsersIcon, Scale, Zap, DollarSign, GitMerge, Lock, EyeOff, Fingerprint, WifiOff, Gamepad2 } from 'lucide-react';
import mermaid from 'mermaid';

function Mermaid({ chart, minWidth = 0 }: { chart: string; minWidth?: number }) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        mermaid.initialize({
            startOnLoad: true,
            theme: 'base',
            securityLevel: 'loose',
            fontFamily: 'Inter, sans-serif',
            themeVariables: {
                primaryColor: '#eef4fb',
                primaryTextColor: '#12304c',
                primaryBorderColor: '#5f86ad',
                lineColor: '#6c7a8a',
                secondaryColor: '#f6f8fb',
                tertiaryColor: '#ffffff',
                mainBkg: '#ffffff',
                textColor: '#1f2937',
                clusterBkg: '#f4f7fb',
                clusterBorder: '#cdd7e3',
                fontSize: '16px'
            }
        });
        if (ref.current) {
            const id = 'mermaid-' + Math.random().toString(36).substring(2, 9);
            mermaid.render(id, chart).then(({ svg }) => {
                if (ref.current) {
                    ref.current.innerHTML = svg;
                    const svgElement = ref.current.querySelector('svg');
                    if (svgElement) {
                        svgElement.style.width = '100%';
                        svgElement.style.height = 'auto';
                        svgElement.style.maxWidth = '100%';
                        if (minWidth > 0) {
                            svgElement.style.minWidth = `${minWidth}px`;
                        }
                    }
                }
            }).catch(e => console.error(e));
        }
    }, [chart, minWidth]);
    return <div ref={ref} className="mermaid-diagram overflow-auto py-4" />;
}

interface AboutDemoProps {
    onNavigate?: (tab: 'dashboard' | 'directory' | 'dispatch' | 'events' | 'analytics' | 'about' | 'docs-node' | 'docs-hdc' | 'game') => void;
}

export default function AboutDemo({ onNavigate }: AboutDemoProps) {
    const [expandedDiagram, setExpandedDiagram] = useState<{ title: string; chart: string; minWidth?: number } | null>(null);

    useEffect(() => {
        if (!expandedDiagram) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setExpandedDiagram(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [expandedDiagram]);

    const systemMermaidChart = `
flowchart LR
    classDef ui fill:#381E7210,stroke:#381E72,color:#381E72,stroke-width:2px
    classDef api fill:#69000510,stroke:#690005,color:#690005,stroke-width:2px
    classDef db fill:#00325810,stroke:#003258,color:#003258,stroke-width:2px
    classDef hdc fill:#00390B10,stroke:#00390B,color:#00390B,stroke-width:2px
    classDef note fill:#f7f2e8,stroke:#b38a3b,color:#5a4311,stroke-width:1.5px

    subgraph UI ["Vite + React (Frontend)"]
        Exp[Attribute Explorer]:::ui
        Dash[Dashboard Aggregates]:::ui
        Sim[Scenario Simulator]:::ui
    end

    subgraph API ["Node.js API Gateway"]
        Orch[Request Orchestrator]:::api
        Cache[(Metadata Cache)]:::api
        Agg[SQL Stats Aggregator]:::api
        Cache --> Orch
        Orch --> Agg
    end

    subgraph DB ["SQL Server 2025"]
        View[Semantic Views]:::db
        Rel[(Relational Tables)]:::db
        EAV[(Resource Attribute EAV)]:::db
        Rel --- EAV
        View --> Rel
    end

    subgraph HDC [".NET HDC Engine"]
        Token[Subword TikToken]:::hdc
        Enc[HDC Vector Encoder]:::hdc
        SimMat[Hamming Similarity Cluster]:::hdc
        Token --> Enc
        Enc --> SimMat
    end

    Exp --> Orch
    Sim --> Orch
    Dash --> Agg
    Agg --> Rel
    Orch --> Rel
    Orch --> EAV
    Orch --> View
    View -- "4-Slot Row Payload" --> Token
    Enc -- "8,192-bit Vector" --> SimMat
    SimMat -- "Hamming Score" --> Orch
    Orch -- "Ranked Results" --> Sim
    `;

    const architectureChart = `
flowchart LR
    classDef tier fill:#ffffff,stroke:#003258,color:#003258,stroke-width:2px,rx:8,ry:8
    classDef ui fill:#eef4fb,stroke:#003258,color:#003258,stroke-width:2px,rx:8,ry:8
    classDef api fill:#fff7e6,stroke:#8a5a11,color:#5a4311,stroke-width:2px,rx:8,ry:8
    classDef db fill:#f0fbef,stroke:#1d5a2a,color:#0e3a1a,stroke-width:2px,rx:8,ry:8
    classDef hdc fill:#fbeef4,stroke:#8a1158,color:#581138,stroke-width:2px,rx:8,ry:8

    UI["<b>1. Browser UI</b><br/><span style='font-size:11px'>React + Vite<br/>Explorer, Dashboard, Suggestions</span>"]:::ui
    API["<b>2. API Gateway</b><br/><span style='font-size:11px'>Node.js + Express<br/>Routes, cache, orchestration</span>"]:::api
    DB["<b>3. SQL Server 2025</b><br/><span style='font-size:11px'>Tables, EAV, semantic views,<br/>stored procedures</span>"]:::db
    HDC["<b>4. .NET HDC Engine</b><br/><span style='font-size:11px'>Encodes text into 8,192-bit vectors<br/>Compares with Hamming distance</span>"]:::hdc

    UI -- "HTTP request" --> API
    API -- "SQL query" --> DB
    DB -- "Rows + pre-built vectors" --> API
    API -- "Encode / similarity" --> HDC
    HDC -- "Ranked matches" --> API
    API -- "JSON response" --> UI
    `;

    const hdcPipelineChart = `
flowchart LR
    classDef input fill:#00325810,stroke:#003258,color:#003258,stroke-width:2px
    classDef process fill:#00390B10,stroke:#00390B,color:#00390B,stroke-width:2px
    classDef output fill:#69000510,stroke:#690005,color:#690005,stroke-width:2px

    A[Relational row + EAV payload]:::input --> B[Normalize text and attribute names]:::process
    B --> C[Generate deterministic token vectors]:::process
    C --> D[Bind keys to values with XOR]:::process
    D --> E[Bundle record into one 8,192-bit vector]:::process
    E --> F[Compare via Hamming similarity]:::process
    F --> G[Repeatable score used by search and simulation]:::output
    `;

    const relationalSchemaChart = `
flowchart TD
    classDef core fill:#eef4fb,stroke:#003258,color:#003258,stroke-width:2px
    classDef eav fill:#fff7e6,stroke:#8a5a11,color:#5a4311,stroke-width:2px
    classDef ops fill:#f0fbef,stroke:#1d5a2a,color:#0e3a1a,stroke-width:2px
    classDef view fill:#fbeef4,stroke:#8a1158,color:#581138,stroke-width:2px,stroke-dasharray: 4 3

    subgraph PEOPLE [" Core People & Clients "]
        Emp["Employees<br/><span style='font-size:11px'>Id, FirstName, LastName,<br/>Title, Department, Email...</span>"]:::core
        CM["ContactMethods<br/><span style='font-size:11px'>EmployeeId, Type, Value...</span>"]:::core
        Cli["Clients<br/><span style='font-size:11px'>Id, Name</span>"]:::core
    end

    subgraph FIELDS [" Resource Attribute Hierarchy (EAV) "]
        RA["ResourceAttribute<br/><span style='font-size:11px'>AttributeId, Parent, Type<br/>(Folder / Card / Attribute)</span>"]:::eav
        RAV["ResourceAttributeValue<br/><span style='font-size:11px'>EmployeeId, AttributeId,<br/>Value, Updated, UpdatedBy</span>"]:::eav
        Col["AttributeCollection<br/><span style='font-size:11px'>CollectionId, Name, Owner</span>"]:::eav
        ColF["AttributeCollectionMember<br/><span style='font-size:11px'>(many-to-many)</span>"]:::eav
        ColU["AttributeCollectionAccess<br/><span style='font-size:11px'>Sharing & access</span>"]:::eav
    end

    subgraph OPS [" Operational Records "]
        Evt["Events<br/><span style='font-size:11px'>Id, ClientId, Title,<br/>CallType, Priority, Department</span>"]:::ops
        Disp["Dispatches<br/><span style='font-size:11px'>EmployeeId, EventId,<br/>Status, Position, Rate</span>"]:::ops
    end

    subgraph SEMANTIC [" Semantic Layer (Views & Vectors) "]
        SemView["v_SemanticEmployeeProfile<br/><span style='font-size:11px'>flattens person + EAV + dispatches</span>"]:::view
        AttrCtx["vw_ResourceAttributeContext<br/><span style='font-size:11px'>Folder &gt; Card &gt; Attribute path</span>"]:::view
        Vec["HdcVector columns<br/><span style='font-size:11px'>1024-byte binary on Events &amp; EAV</span>"]:::view
    end

    Emp --1..*--> CM
    Emp --1..*--> RAV
    RA --self-ref--> RA
    RA --1..*--> RAV
    Col --M:N--> RA
    Col --1..*--> ColF
    ColF --> RA
    Col --1..*--> ColU
    Cli --1..*--> Evt
    Emp --1..*--> Disp
    Evt --1..*--> Disp

    Emp -.projected.-> SemView
    RAV -.projected.-> SemView
    Disp -.projected.-> SemView
    RA -.flattened.-> AttrCtx
    RA -.encoded.-> Vec
    Evt -.encoded.-> Vec
    `;

    const suggestionBucketsChart = `
flowchart LR
    classDef input fill:#eef4fb,stroke:#003258,color:#003258,stroke-width:2px
    classDef vec fill:#f0fbef,stroke:#1d5a2a,color:#0e3a1a,stroke-width:2px
    classDef out fill:#fff7e6,stroke:#8a5a11,color:#5a4311,stroke-width:2px

    Viewer["Viewer (you)"]:::input
    Subject["Subject's Role Peers<br/>(same Title / Department)"]:::input
    Dept["Viewer's Department<br/>(last 30 days, others' edits)"]:::input
    Anom["Compliance &amp; Screening Anchor:<br/>License Expiry / Background Check /<br/>Drug Screen / MVR / Audit Findings"]:::input
    Peers["Peers w/ overlapping<br/>field footprint"]:::input

    Viewer --> Vp["Persona context packet<br/>(viewer's last 5 touched fields)"]:::vec
    Subject --> Vs["Role Profile context packet<br/>(fields peers have that subject doesn't)"]:::vec
    Dept --> Vt["Trend context packet<br/>(dept's recent edits)"]:::vec
    Anom --> Va["Compliance context packet<br/>(Compliance &amp; Safety path)"]:::vec
    Peers --> Mf["Collaborative-filter SQL<br/>(pure SQL overlap)"]:::vec

    Vp --> R1["Your Activity"]:::out
    Vt --> R2["{Department} Activity"]:::out
    Vs --> R3["Role Profile"]:::out
    Va --> R4["Areas of Concern"]:::out
    Mf --> R5["Subject Missing Fields"]:::out
    `;

    const openDiagram = (title: string, chart: string, minWidth?: number) => {
        setExpandedDiagram({ title, chart, minWidth });
    };

    return (
        <div className="space-y-8 pb-12">
            <header className="flex flex-wrap justify-between items-end gap-4 border-b border-outline-variant/20 pb-4">
                <div>
                    <h1 className="text-3xl font-extrabold text-on-surface tracking-tight font-headline flex items-center gap-3">
                        <InfoIcon className="text-primary" size={32} />
                        About this Demo
                    </h1>
                    <p className="text-on-surface-variant font-medium mt-2 text-sm flex items-center gap-2">
                        <span>System architecture, SQL Server EAV schema, and 8,192-bit HDC vector ranking</span>
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <a
                        href="/game1.md"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 min-h-11 rounded-xl border border-outline-variant/40 bg-surface px-3.5 py-2 text-xs font-bold tracking-wide text-on-surface-variant hover:bg-surface-container-high transition-colors"
                    >
                        <FileJson size={14} />
                        Implementation Plan
                    </a>
                    <button
                        type="button"
                        onClick={() => onNavigate?.('game')}
                        className="inline-flex items-center gap-2 min-h-11 rounded-xl bg-primary text-on-primary px-4 py-2 text-xs font-black uppercase tracking-widest shadow-sm hover:bg-primary-container transition-colors cursor-pointer"
                    >
                        <Gamepad2 size={14} />
                        Launch Holographic Dispatcher
                    </button>
                </div>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* 1. HDC Engine Overview */}
                <section className="bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-outline-variant/10">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-3 bg-primary/10 rounded-xl">
                            <Cpu className="text-primary" size={24} />
                        </div>
                        <h2 className="text-xl font-bold font-headline">HDC Semantic Engine (.NET 8)</h2>
                    </div>
                    <p className="text-on-surface-variant text-sm leading-relaxed mb-4">
                        The High-Density Context (HDC) service scores and ranks records across the app. It converts relational columns, custom fields, and dispatch histories into repeatable 8,192-bit binary vectors (`1,024` bytes) so the gateway can compare thousands of records locally in a few milliseconds.
                    </p>
                    <div className="p-3 bg-primary/5 rounded-xl border border-primary/15 mb-4">
                        <h4 className="font-bold text-xs text-primary mb-1">Why pair HDC with a hosted LLM?</h4>
                        <p className="text-xs text-on-surface-variant leading-relaxed">
                            HDC handles fast, deterministic bulk ranking on CPU, while a hosted LLM is reserved for on-demand prose explanations when a user clicks into a single match. The comparison table below breaks down the cost and latency numbers.
                        </p>
                    </div>
                    <ul className="space-y-3 text-sm text-on-surface-variant">
                        <li className="flex items-start gap-2">
                            <Code size={16} className="text-primary mt-0.5 shrink-0" />
                            <span>The tokenizer splits text into <code className="font-mono">cl100k_base</code> subwords and falls back to character 3-grams only for out-of-vocabulary tokens, while filtering out stop words and non-discriminative filler so common words do not flatten similarity scores.</span>
                        </li>
                        <li className="flex items-start gap-2">
                            <Layers size={16} className="text-primary mt-0.5 shrink-0" />
                            <span>Each token hashes deterministically via <code className="font-mono">SHA-256</code> into an 8,192-bit vector. Field keys bind to their values with bitwise <code className="font-mono">XOR</code>, multiple slots bundle via weighted majority voting, and folder paths permute by bit rotation to preserve hierarchy.</span>
                        </li>
                        <li className="flex items-start gap-2">
                            <Network size={16} className="text-primary mt-0.5 shrink-0" />
                            <span>The engine computes similarity with bitwise <code className="font-mono">XOR</code> and hardware <code className="font-mono">PopCount</code> (Hamming distance) across 128 <code className="font-mono">ulong</code> words, running batch comparisons across 2,000+ profiles on CPU in under 60 ms.</span>
                        </li>
                    </ul>
                    <div className="mt-5 bg-surface-container-low p-2 rounded-xl border border-outline-variant/10 overflow-hidden shadow-inner">
                        <div className="flex items-center justify-between gap-3 px-4 pt-2">
                            <h4 className="font-bold text-[10px] uppercase tracking-widest text-on-surface-variant/60">How A Record Becomes A Score</h4>
                            <button
                                type="button"
                                onClick={() => openDiagram('How A Record Becomes A Score', hdcPipelineChart, 1100)}
                                className="inline-flex items-center gap-1 rounded-lg border border-outline-variant/40 bg-surface px-3 py-1 text-[11px] font-semibold text-on-surface-variant transition-colors hover:bg-surface-container-high cursor-pointer"
                            >
                                <Expand size={12} />
                                Expand
                            </button>
                        </div>
                        <Mermaid chart={hdcPipelineChart} minWidth={1100} />
                    </div>
                </section>

                {/* 2. System Architecture */}
                <section className="bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-outline-variant/10">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-3 bg-tertiary/10 rounded-xl">
                            <Server className="text-tertiary" size={24} />
                        </div>
                        <h2 className="text-xl font-bold font-headline">Application Architecture</h2>
                    </div>
                    <p className="text-on-surface-variant text-sm leading-relaxed mb-4">
                        Each process in HyperERP has a distinct boundary: the React SPA renders the operator views, the Node.js gateway joins SQL data with HDC scores, SQL Server 2025 stores the relational and EAV tables, and the .NET 8 service executes vector algebra.
                    </p>
                    <ul className="space-y-3 text-sm text-on-surface-variant">
                        <li className="flex items-start gap-2">
                            <div className="min-w-1 h-4 mt-1 bg-tertiary rounded-full"></div>
                            <span>The React 19 + Vite frontend handles tree navigation, inline field editing, and print/PDF dossier export while keeping all ranking and similarity math on the server where it can be inspected.</span>
                        </li>
                        <li className="flex items-start gap-2">
                            <div className="min-w-1 h-4 mt-1 bg-tertiary rounded-full"></div>
                            <span>The Node.js Express gateway caches the <code className="font-mono">ResourceAttribute</code> nested hierarchy in memory, hydrates employee EAV values on demand, and coordinates batch calls to the .NET HDC engine on port <code className="font-mono">5055</code>.</span>
                        </li>
                        <li className="flex items-start gap-2">
                            <div className="min-w-1 h-4 mt-1 bg-tertiary rounded-full"></div>
                            <span>SQL Server 2025 stores pre-computed <code className="font-mono">VARBINARY(1024)</code> vectors on <code className="font-mono">Events</code> and <code className="font-mono">ResourceAttribute</code> rows and projects employee histories through <code className="font-mono">v_SemanticEmployeeProfile</code>.</span>
                        </li>
                    </ul>
                </section>

                {/* 1b. HDC Security & Privacy */}
                <section className="bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-outline-variant/10 lg:col-span-2">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-3 bg-error/10 rounded-xl">
                            <ShieldCheck className="text-error" size={24} />
                        </div>
                        <h2 className="text-xl font-bold font-headline">HDC Security &amp; Data Privacy</h2>
                    </div>
                    <p className="text-on-surface-variant text-sm leading-relaxed mb-4">
                        Because the HDC service runs locally and compares opaque binary vectors rather than raw text prompts, employee records stay inside your network boundary without third-party model retention.
                    </p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-4 bg-error/5 rounded-xl border border-error/15">
                            <h4 className="font-bold text-sm text-on-surface mb-2 flex items-center gap-2"><WifiOff size={16} className="text-error" /> Local Loopback Execution</h4>
                            <p className="text-xs text-on-surface-variant leading-relaxed">
                                Encoding, similarity, and ranking run inside the local .NET 8 process over loopback. Employee PII, custom fields, and dispatch records stay on the host machine. The optional cloud TTS narration only receives scripted walkthrough sentences.
                            </p>
                        </div>
                        <div className="p-4 bg-primary/5 rounded-xl border border-primary/15">
                            <h4 className="font-bold text-sm text-on-surface mb-2 flex items-center gap-2"><EyeOff size={16} className="text-primary" /> One-Way Binary Fingerprints</h4>
                            <p className="text-xs text-on-surface-variant leading-relaxed">
                                An 8,192-bit HDC vector is a lossy superposition created by <code className="font-mono">SHA-256</code> token seeding, <code className="font-mono">XOR</code> binding, and majority-vote bundling. You cannot invert a vector back into the underlying name, license number, or note.
                            </p>
                        </div>
                        <div className="p-4 bg-tertiary/5 rounded-xl border border-tertiary/15">
                            <h4 className="font-bold text-sm text-on-surface mb-2 flex items-center gap-2"><Fingerprint size={16} className="text-tertiary" /> Reproducible Audits</h4>
                            <p className="text-xs text-on-surface-variant leading-relaxed">
                                Identical inputs always produce the exact same 1,024-byte vector and Hamming score. Reviewers can replay any historical recommendation from the SQL row and engine version with zero sampling drift.
                            </p>
                        </div>
                        <div className="p-4 bg-secondary/5 rounded-xl border border-secondary/15">
                            <h4 className="font-bold text-sm text-on-surface mb-2 flex items-center gap-2"><Lock size={16} className="text-secondary" /> Database-Enforced Access</h4>
                            <p className="text-xs text-on-surface-variant leading-relaxed">
                                The .NET engine is stateless and stores no records of its own. It only encodes and compares payloads supplied by the Node gateway, so SQL Server permissions and gateway session checks govern access.
                            </p>
                        </div>
                        <div className="p-4 bg-primary/5 rounded-xl border border-primary/15">
                            <h4 className="font-bold text-sm text-on-surface mb-2 flex items-center gap-2"><ShieldCheck size={16} className="text-primary" /> Immune to Prompt Injection</h4>
                            <p className="text-xs text-on-surface-variant leading-relaxed">
                                Free-text fields are tokenized and hashed into bit positions rather than executed as instructions. Text entered into a custom field cannot alter ranking logic or exfiltrate other rows.
                            </p>
                        </div>
                        <div className="p-4 bg-tertiary/5 rounded-xl border border-tertiary/15">
                            <h4 className="font-bold text-sm text-on-surface mb-2 flex items-center gap-2"><Activity size={16} className="text-tertiary" /> Zero Model Retention</h4>
                            <p className="text-xs text-on-surface-variant leading-relaxed">
                                The encoder uses fixed mathematical projections with no training weights. Dropping or re-seeding the <code className="font-mono">HdcVector</code> column in SQL Server immediately purges the stored vectors.
                            </p>
                        </div>
                    </div>
                    <div className="mt-4 p-3 bg-surface-container-low rounded-xl border border-outline-variant/20">
                        <p className="text-xs text-on-surface-variant leading-relaxed">
                            <strong className="text-on-surface">Standard operational security still applies:</strong> enforce TLS between internal services, use least-privilege SQL Server credentials, log gateway requests, and encrypt database volumes at rest.
                        </p>
                    </div>
                </section>

                {/* 1c. HDC vs. Hosted LLMs (Copilot / OpenAI) */}
                <section className="bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-outline-variant/10 lg:col-span-2">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-3 bg-primary/10 rounded-xl">
                            <Scale className="text-primary" size={24} />
                        </div>
                        <h2 className="text-xl font-bold font-headline">Why not just use Copilot or an OpenAI LLM?</h2>
                    </div>
                    <p className="text-on-surface-variant text-sm leading-relaxed mb-6">
                        Hosted LLMs (GPT-4o, GPT-4.1, Claude, Copilot) and HDC handle different stages of the workflow. HDC ranks thousands of records in milliseconds on CPU, while an LLM is suited for drafting prose on a single record when a user asks for a written summary.
                    </p>

                    {/* Side-by-side capability comparison */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                        <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant/10">
                            <h4 className="font-bold text-sm text-on-surface mb-2 flex items-center gap-2"><Cpu size={16} className="text-primary" /> HDC engine (this app)</h4>
                            <ul className="text-[11px] text-on-surface-variant/85 leading-relaxed list-disc pl-4 space-y-1.5">
                                <li>Ranks 20,000 employee profiles against an event or 269 catalogue fields in milliseconds.</li>
                                <li>Produces bit-for-bit repeatable vectors and Hamming scores on every run.</li>
                                <li>Runs as a self-contained .NET 8 process on standard CPU cores with zero per-request API fees.</li>
                                <li>Outputs similarity scores and matched field IDs rather than generated sentences.</li>
                            </ul>
                        </div>
                        <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant/10">
                            <h4 className="font-bold text-sm text-on-surface mb-2 flex items-center gap-2"><Cpu size={16} className="text-tertiary" /> Hosted LLM (Copilot / OpenAI / Claude)</h4>
                            <ul className="text-[11px] text-on-surface-variant/85 leading-relaxed list-disc pl-4 space-y-1.5">
                                <li>Writes natural-language summaries, answers open-ended questions, and drafts emails from a single profile.</li>
                                <li>Uses probabilistic sampling, so repeated prompts can return different phrasing or rankings.</li>
                                <li>Requires outbound network calls, token billing, and rate-limit management.</li>
                                <li>Cannot rank 20,000 full employee profiles in a single sub-100 ms request window.</li>
                            </ul>
                        </div>
                    </div>

                    {/* Cost comparison */}
                    <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant/10 mb-4">
                        <h4 className="font-bold text-sm text-on-surface mb-3 flex items-center gap-2"><DollarSign size={16} className="text-error" /> Cost comparison: ranking 20,000 employees against one event</h4>
                        <div className="overflow-x-auto">
                            <table className="w-full text-[11px] text-on-surface-variant">
                                <thead>
                                    <tr className="text-left text-on-surface-variant/60 uppercase tracking-wider text-[10px] border-b border-outline-variant/20">
                                        <th className="py-2 pr-3 font-bold">Approach</th>
                                        <th className="py-2 pr-3 font-bold">Per-call work</th>
                                        <th className="py-2 pr-3 font-bold">Cost per ranking</th>
                                        <th className="py-2 pr-3 font-bold">Cost @ 10k rankings/day</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-outline-variant/10">
                                    <tr>
                                        <td className="py-2 pr-3 font-bold text-on-surface">HDC (this app)</td>
                                        <td className="py-2 pr-3">1 query encode + 20k Hamming compares</td>
                                        <td className="py-2 pr-3 text-primary font-bold">~$0.0001 (CPU only)</td>
                                        <td className="py-2 pr-3 text-primary font-bold">~$1 / day</td>
                                    </tr>
                                    <tr>
                                        <td className="py-2 pr-3 font-bold text-on-surface">OpenAI text-embedding-3-large</td>
                                        <td className="py-2 pr-3">1 query embed + cached corpus embeds + cosine</td>
                                        <td className="py-2 pr-3">~$0.0002 query + storage</td>
                                        <td className="py-2 pr-3">~$2 / day + vector DB</td>
                                    </tr>
                                    <tr>
                                        <td className="py-2 pr-3 font-bold text-on-surface">GPT-4o chat completion ranking</td>
                                        <td className="py-2 pr-3">Send 20k profiles as chunked context</td>
                                        <td className="py-2 pr-3 text-error">~$1.50 - $4.00 per ranking</td>
                                        <td className="py-2 pr-3 text-error font-bold">~$15,000 - $40,000 / day</td>
                                    </tr>
                                    <tr>
                                        <td className="py-2 pr-3 font-bold text-on-surface">Copilot Enterprise per-seat</td>
                                        <td className="py-2 pr-3">Interactive user license</td>
                                        <td className="py-2 pr-3">~$30 / user / month</td>
                                        <td className="py-2 pr-3">Built for chat, not batch API ranking</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <p className="text-[10px] text-on-surface-variant/60 italic mt-3 leading-relaxed">
                            Estimates use public list pricing (<code className="font-mono">text-embedding-3-large</code> at $0.13 / 1M tokens and GPT-4o at $5 / 1M input + $15 / 1M output). Actual enterprise costs depend on payload length and caching.
                        </p>
                    </div>

                    {/* Latency comparison */}
                    <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant/10 mb-6">
                        <h4 className="font-bold text-sm text-on-surface mb-3 flex items-center gap-2"><Zap size={16} className="text-tertiary" /> Latency comparison on the same workload</h4>
                        <div className="overflow-x-auto">
                            <table className="w-full text-[11px] text-on-surface-variant">
                                <thead>
                                    <tr className="text-left text-on-surface-variant/60 uppercase tracking-wider text-[10px] border-b border-outline-variant/20">
                                        <th className="py-2 pr-3 font-bold">Operation</th>
                                        <th className="py-2 pr-3 font-bold">HDC (CPU, local)</th>
                                        <th className="py-2 pr-3 font-bold">Hosted embedding API</th>
                                        <th className="py-2 pr-3 font-bold">GPT-4o chat completion</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-outline-variant/10">
                                    <tr>
                                        <td className="py-2 pr-3 font-bold text-on-surface">Encode one record</td>
                                        <td className="py-2 pr-3 text-primary font-bold">&lt; 5&nbsp;ms</td>
                                        <td className="py-2 pr-3">~150&nbsp;ms (network round-trip)</td>
                                        <td className="py-2 pr-3 text-error">800&nbsp;ms - 3&nbsp;s</td>
                                    </tr>
                                    <tr>
                                        <td className="py-2 pr-3 font-bold text-on-surface">Compare 1 vs. 20,000</td>
                                        <td className="py-2 pr-3 text-primary font-bold">~50&nbsp;ms (XOR + PopCount)</td>
                                        <td className="py-2 pr-3">~80&nbsp;ms (vector-DB cosine, e.g. pgvector)</td>
                                        <td className="py-2 pr-3 text-error">10&nbsp;s+ (chunked prompts)</td>
                                    </tr>
                                    <tr>
                                        <td className="py-2 pr-3 font-bold text-on-surface">Re-run identical query</td>
                                        <td className="py-2 pr-3 text-primary font-bold">Identical score every run</td>
                                        <td className="py-2 pr-3">Identical score (cached embeddings)</td>
                                        <td className="py-2 pr-3 text-error">Rank order can vary across runs</td>
                                    </tr>
                                    <tr>
                                        <td className="py-2 pr-3 font-bold text-on-surface">External dependency</td>
                                        <td className="py-2 pr-3 text-primary font-bold">None (local CPU)</td>
                                        <td className="py-2 pr-3">Provider availability + auth</td>
                                        <td className="py-2 pr-3 text-error">Provider availability + rate limits</td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* How to use them together */}
                    <div className="bg-primary/5 p-4 rounded-xl border border-primary/15">
                        <h4 className="font-bold text-sm text-primary mb-3 flex items-center gap-2"><GitMerge size={16} className="text-primary" /> How HDC and an LLM fit together</h4>
                        <p className="text-xs text-on-surface-variant leading-relaxed mb-3">
                            Use HDC for every search, filter, and batch ranking call, and invoke an LLM only when a user asks for a natural-language summary of a specific match:
                        </p>
                        <ol className="text-[11px] text-on-surface-variant/85 leading-relaxed list-decimal pl-5 space-y-1.5">
                            <li>Every event and EAV attribute row has an 8,192-bit vector in SQL Server, and employee profiles are batch-encoded into aligned 4-slot weighted vectors so Hamming distance can rank candidates in milliseconds.</li>
                            <li>The Node gateway attaches the matched <code className="font-mono">Folder &gt; Card &gt; Field</code> paths, dispatch records, and experience vs. skills point breakdowns directly from SQL so the UI can explain scores without waiting on a chat model.</li>
                            <li>If a manager opens the Live AI Co-Presenter or requests a written narrative for one candidate, the gateway only needs to send that single candidate's evidence rather than the 20,000-employee table.</li>
                        </ol>
                    </div>
                </section>

                {/* 3. Database Integrity & Structure */}
                <section className="bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-outline-variant/10 lg:col-span-2">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-3 bg-error/10 rounded-xl">
                            <Database className="text-error" size={24} />
                        </div>
                        <h2 className="text-xl font-bold font-headline">Relational Structure &amp; Integrity</h2>
                    </div>
                    <p className="text-on-surface-variant text-sm leading-relaxed mb-6">
                        Microsoft SQL Server 2025 stores core personnel rows, dispatch history, and the Entity-Attribute-Value (EAV) custom field hierarchy, while SQL views project those records into consistent inputs for the HDC engine.
                    </p>
                    
                    <div className="space-y-6">
                        <div className="bg-surface-container-low p-2 rounded-xl border border-outline-variant/10 overflow-hidden shadow-inner">
                            <div className="flex items-center justify-between gap-3 px-4 pt-2">
                                <h4 className="font-bold text-[10px] uppercase tracking-widest text-on-surface-variant/60">System Architecture: Four Process Tiers</h4>
                                <button
                                    type="button"
                                    onClick={() => openDiagram('System Architecture', architectureChart, 1100)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-outline-variant/40 bg-surface px-3 py-1 text-[11px] font-semibold text-on-surface-variant transition-colors hover:bg-surface-container-high cursor-pointer"
                                >
                                    <Expand size={12} />
                                    Expand
                                </button>
                            </div>
                            <Mermaid chart={architectureChart} minWidth={1100} />
                            <p className="px-4 pb-3 text-[11px] text-on-surface-variant/70 italic leading-relaxed">
                                The browser communicates with the Node.js API gateway on port 3001. The gateway queries SQL Server 2025, sends text and vector payloads to the .NET 8 HDC service on port 5055, and returns ranked JSON to the UI.
                            </p>
                        </div>

                        <div className="bg-surface-container-low p-2 rounded-xl border border-outline-variant/10 overflow-hidden shadow-inner">
                            <div className="flex items-center justify-between gap-3 px-4 pt-2">
                                <h4 className="font-bold text-[10px] uppercase tracking-widest text-on-surface-variant/60">Relational Schema (Tables, Keys, &amp; Semantic Projections)</h4>
                                <button
                                    type="button"
                                    onClick={() => openDiagram('Relational Schema (Tables, Keys, & Semantic Projections)', relationalSchemaChart, 1100)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-outline-variant/40 bg-surface px-3 py-1 text-[11px] font-semibold text-on-surface-variant transition-colors hover:bg-surface-container-high cursor-pointer"
                                >
                                    <Expand size={12} />
                                    Expand
                                </button>
                            </div>
                            <Mermaid chart={relationalSchemaChart} minWidth={1100} />
                            <p className="px-4 pb-3 text-[11px] text-on-surface-variant/70 italic leading-relaxed">
                                Blue boxes show core personnel and client tables, amber shows the self-referencing <code className="font-mono">ResourceAttribute</code> nested EAV hierarchy (Folders contain Cards, which contain Attributes), green shows Events and Dispatches, and the dashed pink band shows the SQL views and <code className="font-mono">VARBINARY(1024)</code> vector columns used by the semantic engine.
                            </p>
                        </div>

                        <details className="bg-surface-container-low rounded-xl border border-outline-variant/10 group">
                            <summary className="flex items-center justify-between cursor-pointer px-4 py-3 text-[11px] font-bold uppercase tracking-widest text-on-surface-variant/60 hover:bg-surface-container-high rounded-xl">
                                <span>Detailed data flow (every component &amp; cache)</span>
                                <span className="text-[10px] font-normal text-on-surface-variant/60 italic group-open:hidden">click to expand</span>
                            </summary>
                            <div className="p-2">
                                <div className="flex items-center justify-end px-4 pt-2">
                                    <button
                                        type="button"
                                        onClick={() => openDiagram('Full-Stack Data Flow & Semantic Orchestration', systemMermaidChart, 1200)}
                                        className="inline-flex items-center gap-1 rounded-lg border border-outline-variant/40 bg-surface px-3 py-1 text-[11px] font-semibold text-on-surface-variant transition-colors hover:bg-surface-container-high cursor-pointer"
                                    >
                                        <Expand size={12} />
                                        Expand
                                    </button>
                                </div>
                                <Mermaid chart={systemMermaidChart} minWidth={1200} />
                            </div>
                        </details>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                            <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant/10">
                                <h4 className="font-bold text-sm text-on-surface mb-2 flex items-center gap-2"><ShieldCheck size={16} className="text-error" /> Entity-Attribute-Value (EAV)</h4>
                                <p className="text-xs text-on-surface-variant leading-relaxed">Tenant-specific attributes live in <code className="font-mono">ResourceAttribute</code> and <code className="font-mono">ResourceAttributeValue</code> so accounts can add folders, cards, and attributes without schema migrations, while the Node gateway caches the nested hierarchy in memory.</p>
                            </div>
                            <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant/10">
                                <h4 className="font-bold text-sm text-on-surface mb-2 flex items-center gap-2"><Layers size={16} className="text-error" /> Aligned 4-Slot Weighted Profiles</h4>
                                <p className="text-xs text-on-surface-variant leading-relaxed">SQL Server projects personnel through <code className="font-mono">v_SemanticEmployeeProfile</code>. Both Events and Employees are encoded into the same 4-key weighted hypervector basis (<code className="font-mono">Department: 3, CallType: 2, Location: 2, Priority: 2</code>) via <code className="font-mono">/batch-encode-row-weighted</code>.</p>
                            </div>
                            <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant/10">
                                <h4 className="font-bold text-sm text-on-surface mb-2 flex items-center gap-2"><Database size={16} className="text-error" /> Client-Ready Career Dossiers</h4>
                                <p className="text-xs text-on-surface-variant leading-relaxed">The Personnel Career &amp; Readiness Dossier combines dispatch KPIs, top 3 HDC event affinities, and verified credential folders into a print- and PDF-ready sheet while automatically redacting <code className="font-mono">Personal Info</code>, <code className="font-mono">Payroll &amp; Tax</code>, <code className="font-mono">Time Off &amp; Leave</code>, SSNs, banking, and medical fields.</p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* 3b. Suggested Collections & Semantic Suggestions */}
                <section className="bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-outline-variant/10 lg:col-span-2">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-3 bg-tertiary/10 rounded-xl">
                            <Cpu className="text-tertiary" size={24} />
                        </div>
                        <h2 className="text-xl font-bold font-headline">Suggested Collections &amp; Semantic Suggestions</h2>
                    </div>
                    <p className="text-on-surface-variant text-sm leading-relaxed mb-6">
                        When you open the Custom Fields Explorer for an employee, <code className="font-mono">GET /api/suggested-collections</code> returns five focused field collections. Four collections encode <code className="font-mono">Folder &gt; Card &gt; Field</code> context packets into 8,192-bit vectors and rank the 269 catalogue fields by Hamming similarity; the fifth runs a SQL peer-overlap query.
                    </p>

                    <div className="bg-surface-container-low p-2 rounded-xl border border-outline-variant/10 overflow-hidden shadow-inner mb-6">
                        <div className="flex items-center justify-between gap-3 px-4 pt-2">
                            <h4 className="font-bold text-[10px] uppercase tracking-widest text-on-surface-variant/60">How each suggestion list is built</h4>
                            <button
                                type="button"
                                onClick={() => openDiagram('How each suggestion list is built', suggestionBucketsChart, 1100)}
                                className="inline-flex items-center gap-1 rounded-lg border border-outline-variant/40 bg-surface px-3 py-1 text-[11px] font-semibold text-on-surface-variant transition-colors hover:bg-surface-container-high cursor-pointer"
                            >
                                <Expand size={12} />
                                Expand
                            </button>
                        </div>
                        <Mermaid chart={suggestionBucketsChart} minWidth={1100} />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant/10">
                            <h4 className="font-bold text-sm text-on-surface mb-1 flex items-center gap-2"><UserIcon size={16} className="text-tertiary" /> Your Activity</h4>
                            <p className="text-[11px] text-on-surface-variant/75 mb-2">Surfaces fields related to the ones you personally edit most often.</p>
                            <p className="text-[11px] text-on-surface-variant leading-relaxed">
                                Queries the last 5 distinct attributes you edited on any employee along with their <code className="font-mono">vw_ResourceAttributeContext</code> folder and card paths, encodes them via <code className="font-mono">/encode-context-packet</code> (<code className="font-mono">DisplayName: 3, Name: 2, SequencePath: [Folder, Card], SequenceWeight: 2</code>), and returns the 3 closest catalogue attributes.
                            </p>
                        </div>

                        <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant/10">
                            <h4 className="font-bold text-sm text-on-surface mb-1 flex items-center gap-2"><UsersIcon size={16} className="text-tertiary" /> {'{Department}'} Activity</h4>
                            <p className="text-[11px] text-on-surface-variant/75 mb-2">Shows what colleagues in your department have been updating over the last 30 days.</p>
                            <p className="text-[11px] text-on-surface-variant leading-relaxed">
                                Pulls up to 10 fields edited in the past 30 days by other members of your department, encodes their <code className="font-mono">Folder &gt; Card &gt; Field</code> context packet into a single trend vector, and returns the 3 closest matches labeled with your live department name.
                            </p>
                        </div>

                        <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant/10">
                            <h4 className="font-bold text-sm text-on-surface mb-1 flex items-center gap-2"><Activity size={16} className="text-tertiary" /> Role Profile</h4>
                            <p className="text-[11px] text-on-surface-variant/75 mb-2">Highlights role-typical fields that peers in the same job title track but this employee is missing.</p>
                            <p className="text-[11px] text-on-surface-variant leading-relaxed">
                                Inspects up to 25 peers who share the subject&apos;s <code className="font-mono">Title</code> or <code className="font-mono">Department</code>, gathers the fields those peers have populated that are still blank on this employee, and encodes their folder, card, and field names via <code className="font-mono">/encode-context-packet</code> to rank the 3 closest missing fields.
                            </p>
                        </div>

                        <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant/10">
                            <h4 className="font-bold text-sm text-on-surface mb-1 flex items-center gap-2"><AlertTriangle size={16} className="text-error" /> Areas of Concern</h4>
                            <p className="text-[11px] text-on-surface-variant/75 mb-2">Pinpoints compliance, licensing, and screening fields across the catalogue.</p>
                            <p className="text-[11px] text-on-surface-variant leading-relaxed">
                                Encodes a path-aware compliance context packet (<code className="font-mono">License Expiry Status Background Check Status Drug Screen Status MVR Status Open Audit Findings Safety Compliance Incidents</code> in <code className="font-mono">Compliance &amp; Safety &gt; Background &amp; Screening</code>) via <code className="font-mono">/encode-context-packet</code> and returns the 3 closest risk and compliance fields.
                            </p>
                        </div>

                        <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant/10 md:col-span-2">
                            <h4 className="font-bold text-sm text-on-surface mb-1 flex items-center gap-2"><UsersIcon size={16} className="text-tertiary" /> Subject Missing Fields</h4>
                            <p className="text-[11px] text-on-surface-variant/75 mb-2">Finds fields populated on the 5 employees whose overall field footprint most closely overlaps with this person.</p>
                            <p className="text-[11px] text-on-surface-variant leading-relaxed">
                                Runs a SQL collaborative-filtering query inside <code className="font-mono">sp_GetSemanticSuggestions</code>: it counts how many populated fields each employee shares with the subject, selects the top 5 peers by overlap count, and returns the top 5 fields those peers have filled in that the subject has left blank.
                            </p>
                        </div>
                    </div>

                    <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant/10">
                            <h4 className="font-bold text-xs uppercase tracking-wider text-on-surface-variant/70 mb-2">Pre-computed Catalogue Vectors</h4>
                            <p className="text-[11px] text-on-surface-variant leading-relaxed">Every attribute row in <code className="font-mono">ResourceAttribute</code> stores its 1,024-byte <code className="font-mono">HdcVector</code> at seed time. <code className="font-mono">sp_GetSemanticSuggestions</code> returns those stored vectors so the gateway never has to re-encode the catalogue definitions on page load.</p>
                        </div>
                        <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant/10">
                            <h4 className="font-bold text-xs uppercase tracking-wider text-on-surface-variant/70 mb-2">Batch Hamming Comparison</h4>
                            <p className="text-[11px] text-on-surface-variant leading-relaxed">For each collection, the gateway sends one query vector and the candidate catalogue vectors to <code className="font-mono">POST /batch-similarity</code>. The .NET engine counts matching bits via <code className="font-mono">XOR</code> and <code className="font-mono">PopCount</code> and returns the highest-scoring field IDs.</p>
                        </div>
                        <div className="bg-surface-container-low p-4 rounded-xl border border-outline-variant/10">
                            <h4 className="font-bold text-xs uppercase tracking-wider text-on-surface-variant/70 mb-2">Native SQL Storage</h4>
                            <p className="text-[11px] text-on-surface-variant leading-relaxed">Binary HDC vectors fit in a standard <code className="font-mono">VARBINARY(1024)</code> column in SQL Server, produce identical scores on any CPU architecture, and require no external vector database or GPU runtime.</p>
                        </div>
                    </div>
                </section>

                {/* 4. API Endpoints Reference */}
                <section className="bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-outline-variant/10">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-3 bg-secondary/10 rounded-xl">
                            <FileJson className="text-secondary" size={24} />
                        </div>
                        <h2 className="text-xl font-bold font-headline">Node.js API Gateway (Port 3001)</h2>
                    </div>
                    <p className="text-on-surface-variant text-sm leading-relaxed mb-4">
                        The Express server on port <code className="font-mono">3001</code> exposes REST endpoints for employee profiles, EAV field updates, dispatches, semantic recommendations, readiness simulations, and proxied OpenAPI documentation.
                    </p>
                    <div className="space-y-2 mb-4">
                        {[
                            'GET /api/employees',
                            'GET /api/employees/search',
                            'GET /api/employees/:id/vector',
                            'GET /api/events',
                            'GET /api/events/:id/vector',
                            'GET /api/dispatches',
                            'POST /api/dispatches',
                            'GET /api/suggested-collections',
                            'GET /api/recommendations/events-for-employee/:id',
                            'GET /api/recommendations/employees-for-event/:id',
                            'GET /api/analytics/readiness',
                            'POST /api/analytics/simulate'
                        ].map(route => (
                            <div key={route} className="flex items-center gap-2">
                                <span className="px-2 py-0.5 bg-surface-container-highest text-[10px] font-bold font-mono rounded tracking-wider text-on-surface">{route.split(' ')[0]}</span>
                                <span className="text-xs font-mono text-on-surface-variant">{route.split(' ')[1]}</span>
                            </div>
                        ))}
                    </div>
                </section>
                
                {/* 5. .NET API Endpoints Reference */}
                <section className="bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-outline-variant/10">
                    <div className="flex items-center gap-3 mb-4">
                        <div className="p-3 bg-primary/10 rounded-xl">
                            <Cpu className="text-primary" size={24} />
                        </div>
                        <h2 className="text-xl font-bold font-headline">.NET 8 HDC Interface (Port 5055)</h2>
                    </div>
                    <p className="text-on-surface-variant text-sm leading-relaxed mb-4">
                        The .NET 8 minimal API on port <code className="font-mono">5055</code> provides stateless endpoints for encoding text, weighted rows, hierarchical context packets, scalar values, and ordered sequences, plus batch Hamming similarity.
                    </p>
                    <div className="space-y-2 mb-4">
                        {[
                            'POST /encode',
                            'POST /bind',
                            'POST /similarity',
                            'POST /batch-encode',
                            'POST /encode-row',
                            'POST /batch-encode-row',
                            'POST /encode-row-weighted',
                            'POST /batch-encode-row-weighted',
                            'POST /encode-context-packet',
                            'POST /encode-scalar',
                            'POST /encode-sequence',
                            'POST /unbind-query',
                            'POST /batch-similarity'
                        ].map(route => (
                            <div key={route} className="flex items-center gap-2">
                                <span className="px-2 py-0.5 bg-surface-container-highest text-[10px] font-bold font-mono rounded tracking-wider text-primary">{route.split(' ')[0]}</span>
                                <span className="text-xs font-mono text-on-surface-variant">{route.split(' ')[1]}</span>
                            </div>
                        ))}
                    </div>
                    
                    <div className="p-3 bg-secondary/10 rounded-xl border border-secondary/20 mt-4">
                        <h4 className="font-bold text-xs text-secondary mb-1">Vector Math: Hamming Distance</h4>
                        <p className="text-xs text-on-surface-variant leading-relaxed">
                            Two 8,192-bit vectors are compared by XORing their 128 <code className="font-mono">ulong</code> words and summing set bits with hardware <code className="font-mono">BitOperations.PopCount</code>: <code className="font-mono">Similarity = 1.0 - (differingBits / 8192.0)</code>. Orthogonal vectors baseline at <code className="font-mono">50%</code>, while aligned domain profiles score in the <code className="font-mono">65%–95%</code> range.
                        </p>
                    </div>
                </section>
            </div>
            
            {/* API Navigators */}
            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-outline-variant/20 pt-8">
                <button 
                    onClick={() => onNavigate?.('docs-node')}
                    className="flex items-center justify-between p-4 bg-secondary/5 hover:bg-secondary/10 border border-secondary/20 rounded-xl transition-all group text-left w-full cursor-pointer"
                >
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-secondary/10 rounded-lg text-secondary">
                            <FileJson size={20} />
                        </div>
                        <div>
                            <h4 className="font-bold text-sm text-on-surface">Node.js API Navigator</h4>
                            <p className="text-xs text-on-surface-variant">OpenAPI Specification (Port 3001)</p>
                        </div>
                    </div>
                    <Network size={16} className="text-secondary opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>

                <button 
                    onClick={() => onNavigate?.('docs-hdc')}
                    className="flex items-center justify-between p-4 bg-primary/5 hover:bg-primary/10 border border-primary/20 rounded-xl transition-all group text-left w-full cursor-pointer"
                >
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-primary/10 rounded-lg text-primary">
                            <Cpu size={20} />
                        </div>
                        <div>
                            <h4 className="font-bold text-sm text-on-surface">HDC Engine Specs</h4>
                            <p className="text-xs text-on-surface-variant">OpenAPI Specification (Proxied from Port 5055)</p>
                        </div>
                    </div>
                    <Network size={16} className="text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
            </div>

            <div className="mt-6 text-center text-on-surface-variant">
                 <p className="text-xs opacity-60">Live Swagger pages require the local Node.js (3001) and .NET 8 (5055) services to be running.</p>
            </div>

            {expandedDiagram ? (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-sm">
                    <div className="flex max-h-[92vh] w-full max-w-7xl flex-col overflow-hidden rounded-3xl border border-outline-variant/20 bg-surface-container-lowest shadow-2xl">
                        <div className="flex items-center justify-between gap-4 border-b border-outline-variant/20 px-6 py-4">
                            <div>
                                <h3 className="text-lg font-bold text-on-surface">{expandedDiagram.title}</h3>
                                <p className="text-sm text-on-surface-variant">Full-width diagram view.</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setExpandedDiagram(null)}
                                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-outline-variant/30 bg-surface-container-low text-on-surface-variant transition-colors hover:bg-surface-container-high cursor-pointer"
                                aria-label="Close expanded diagram"
                            >
                                <X size={18} />
                            </button>
                        </div>
                        <div className="overflow-auto p-6">
                            <Mermaid chart={expandedDiagram.chart} minWidth={expandedDiagram.minWidth ?? 1200} />
                        </div>
                    </div>
                </div>
            ) : null}
        </div>
    );
}

function InfoIcon(props: any) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <circle cx="12" cy="12" r="10" />
            <path d="M12 16v-4" />
            <path d="M12 8h.01" />
        </svg>
    );
}
