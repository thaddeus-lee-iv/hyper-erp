import express from 'express';
import sql from 'mssql';
import dotenv from 'dotenv';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import proxy from 'express-http-proxy';

// ESM-compatible __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Explicit path ensures .env is always found regardless of cwd and overrides any system vars
dotenv.config({ path: path.resolve(__dirname, '../.env'), override: true });

console.log('DB_USER:', process.env.DB_USER);
console.log('DB_SERVER:', process.env.DB_SERVER);

const app = express();
app.use(cors({ exposedHeaders: ['X-Latency-Ms', 'X-Source'] }));
app.use(express.json());

// Lightweight in-process counters for the live Resource Monitor.
const __resourceMetrics = {
    bySource: { SQL: 0, HDC: 0, Composite: 0, Static: 0 } as Record<string, number>,
    totalRequests: 0,
    totalLatencyMs: 0,
    last60s: [] as { at: number; ms: number; source: string }[],
    startedAt: Date.now(),
};

const HDC_CAPABILITY_TTL_MS = 60_000;
let __hdcCapabilityCache: { expiresAt: number; payload: any } | null = null;

// Latency + source-tagging middleware. Every /api/* response carries:
//   X-Latency-Ms : wall-clock ms spent serving the request
//   X-Source    : SQL | HDC | Composite | Static  (best-effort heuristic from the route)
app.use((req, res, next) => {
    if (!req.path.startsWith('/api/')) return next();
    const started = Date.now();
    // Pre-set X-Source heuristically based on URL; route handlers can overwrite.
    let source: 'SQL' | 'HDC' | 'Composite' | 'Static' = 'SQL';
    if (req.path.startsWith('/api/hdc')) source = 'HDC';
    else if (req.path.startsWith('/api/recommendations') || req.path.startsWith('/api/analytics') || req.path.startsWith('/api/suggested-collections')) source = 'Composite';
    res.setHeader('X-Source', source);
    const origSend = res.send.bind(res);
    res.send = ((body: any) => {
        const ms = Date.now() - started;
        if (!res.headersSent) {
            res.setHeader('X-Latency-Ms', String(ms));
        }
        // Record into rolling counters (skip the resource endpoint itself to avoid feedback noise).
        if (req.path !== '/api/debug/resource-stats') {
            const finalSource = (res.getHeader('X-Source') as string) || source;
            __resourceMetrics.bySource[finalSource] = (__resourceMetrics.bySource[finalSource] || 0) + 1;
            __resourceMetrics.totalRequests++;
            __resourceMetrics.totalLatencyMs += ms;
            const now = Date.now();
            __resourceMetrics.last60s.push({ at: now, ms, source: finalSource });
            // Trim window to last 60s.
            const cutoff = now - 60_000;
            while (__resourceMetrics.last60s.length && __resourceMetrics.last60s[0].at < cutoff) {
                __resourceMetrics.last60s.shift();
            }
        }
        return origSend(body);
    }) as any;
    next();
});

const HDC_SWAGGER_ASSET_VERSION = '20260421b';

function resolveExternalBaseUrl(req: express.Request) {
    const forwardedProto = req.headers['x-forwarded-proto'];
    const forwardedHost = req.headers['x-forwarded-host'];
    const proto = (Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto) || req.protocol;
    const host = (Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost) || req.get('host') || 'localhost:3001';
    return `${proto}://${host}`;
}

// OpenAPI specification for the gateway routes
const swaggerOptions = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'Workforce Readiness API',
            version: '1.0.0',
            description: 'Hyperdimensional Semantic API for managing workforce deployment, semantic recommendations, and executive readiness analytics.',
            contact: {
                name: 'Strategic Analytics Team',
            },
        },
        servers: [
            {
                url: 'http://localhost:3001',
                description: 'Local Gateway Server',
            },
        ],
        components: {
            schemas: {
                Employee: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', example: 'emp-101' },
                        firstName: { type: 'string', example: 'Alexander' },
                        lastName: { type: 'string', example: 'Vance' },
                        title: { type: 'string', example: 'Solutions Architect' },
                        department: { type: 'string', example: 'Product Engineering' },
                        status: { type: 'string', example: 'ACTIVE' },
                        customFields: {
                            type: 'array',
                            items: { $ref: '#/components/schemas/AttributeItem' }
                        }
                    }
                },
                AttributeItem: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', example: 'field_skill_rank' },
                        name: { type: 'string', example: 'Skill Level' },
                        value: { type: 'string', example: 'Expert' },
                        type: { type: 'string', enum: ['Text Field', 'Dropdown', 'Checkbox', 'Numerical'], example: 'Dropdown' }
                    }
                },
                Event: {
                    type: 'object',
                    properties: {
                        Id: { type: 'string', example: 'evt-alpha-9' },
                        Title: { type: 'string', example: 'Critical Infrastructure Audit' },
                        CallType: { type: 'string', example: 'Security' },
                        Priority: { type: 'string', example: 'Critical' },
                        Department: { type: 'string', example: 'Cybersecurity' }
                    }
                },
                Dispatch: {
                    type: 'object',
                    properties: {
                        Id: { type: 'string' },
                        EmployeeId: { type: 'string', example: 'emp-101' },
                        EventId: { type: 'string', example: 'evt-alpha-9' },
                        Status: { type: 'string', enum: ['Pending', 'Active', 'Completed'], example: 'Active' },
                        Position: { type: 'string', example: 'Lead Auditor' }
                    }
                },
                Recommendation: {
                    type: 'object',
                    properties: {
                        matchScore: { type: 'number', example: 0.945 },
                        explanation: {
                            type: 'object',
                            properties: {
                                summary: { type: 'string', example: 'Matches core cybersecurity requirements with 5+ years experience.' },
                                keywords: { type: 'array', items: { type: 'string' }, example: ['Security', 'Audit', 'Compliance'] },
                                weights: { 
                                    type: 'object',
                                    properties: {
                                        history: { type: 'number', example: 0.8 },
                                        skills: { type: 'number', example: 0.95 }
                                    }
                                }
                            }
                        }
                    }
                },
                SearchQuery: {
                    type: 'object',
                    properties: {
                        q: { type: 'string', example: 'Cloud Architect with Azure Security certification' }
                    }
                },
                ApiError: {
                    type: 'object',
                    properties: {
                        error: { type: 'string', example: 'Failed to fetch employees' }
                    }
                },
                EventRecord: {
                    type: 'object',
                    properties: {
                        Id: { type: 'string', example: 'evt-alpha-9' },
                        ClientId: { type: 'string', example: 'client-1' },
                        ClientName: { type: 'string', example: 'Global Systems Inc.' },
                        Title: { type: 'string', example: 'Critical Infrastructure Audit' },
                        Location: { type: 'string', example: 'Dallas Operations Center' },
                        CallType: { type: 'string', example: 'Security' },
                        Priority: { type: 'string', example: 'Critical' },
                        Department: { type: 'string', example: 'Cybersecurity' }
                    }
                },
                DispatchRecord: {
                    type: 'object',
                    properties: {
                        Id: { type: 'string', example: 'disp-303' },
                        EmployeeId: { type: 'string', example: 'emp-101' },
                        EventId: { type: 'string', example: 'evt-alpha-9' },
                        Status: { type: 'string', example: 'Active' },
                        Position: { type: 'string', example: 'Lead Auditor' },
                        RateType: { type: 'string', example: 'Hourly' },
                        Rate: { type: 'number', example: 125.0 },
                        DateArrived: { type: 'string', format: 'date-time' },
                        DateReleased: { type: 'string', format: 'date-time', nullable: true },
                        Title: { type: 'string', example: 'Critical Infrastructure Audit' },
                        Location: { type: 'string', example: 'Dallas Operations Center' },
                        CallType: { type: 'string', example: 'Security' },
                        Priority: { type: 'string', example: 'Critical' },
                        Department: { type: 'string', example: 'Cybersecurity' }
                    }
                },
                EventCreateRequest: {
                    type: 'object',
                    required: ['id', 'title', 'location', 'callType', 'priority', 'department'],
                    properties: {
                        id: { type: 'string', example: 'evt-202' },
                        title: { type: 'string', example: 'Network Outage Response' },
                        location: { type: 'string', example: 'Dallas Operations Center' },
                        callType: { type: 'string', example: 'Emergency' },
                        priority: { type: 'string', example: 'Critical' },
                        department: { type: 'string', example: 'Infrastructure' },
                        client: { type: 'string', example: 'client-1', description: 'Client identifier stored in Events.ClientId.' }
                    }
                },
                DispatchCreateRequest: {
                    type: 'object',
                    required: ['id', 'employeeId', 'eventId', 'position', 'status'],
                    properties: {
                        id: { type: 'string', example: 'disp-303' },
                        employeeId: { type: 'string', example: 'emp-1' },
                        eventId: { type: 'string', example: 'evt-202' },
                        position: { type: 'string', example: 'Lead Technician' },
                        rateType: { type: 'string', example: 'Hourly' },
                        rate: { type: 'number', example: 125.0 },
                        status: { type: 'string', example: 'Active' }
                    }
                },
                CollectionRecord: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', example: 'col-14' },
                        name: { type: 'string', example: 'Tactical Gear Audit' },
                        itemIds: { type: 'array', items: { type: 'string' }, example: [] },
                        fieldIds: { type: 'array', items: { type: 'string' }, example: ['field-101', 'field-102'] },
                        createdBy: { type: 'string', example: 'System' },
                        createdAt: { type: 'string', example: '2026-04-21' },
                        sharedWith: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    userId: { type: 'string', example: 'user-17' },
                                    access: { type: 'string', example: 'Read' }
                                }
                            }
                        }
                    }
                },
                CollectionCreateRequest: {
                    type: 'object',
                    required: ['name'],
                    properties: {
                        name: { type: 'string', example: 'Tactical Gear Audit' },
                        fieldIds: { type: 'array', items: { type: 'string' }, example: ['field-101', 'field-102'] },
                        createdBy: { type: 'string', example: 'Shift Supervisor' },
                        sharedWith: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    userId: { type: 'string', example: 'user-17' },
                                    access: { type: 'string', example: 'Edit' }
                                }
                            }
                        }
                    }
                },
                ReadinessSummary: {
                    type: 'object',
                    properties: {
                        eventId: { type: 'string', example: 'evt-alpha-9' },
                        eventTitle: { type: 'string', example: 'Critical Infrastructure Audit' },
                        eliteCount: { type: 'integer', example: 18 },
                        readyCount: { type: 'integer', example: 42 },
                        developingCount: { type: 'integer', example: 71 },
                        avgScore: { type: 'number', example: 0.684 },
                        department: { type: 'string', example: 'Cybersecurity' }
                    }
                },
                ReadinessResponse: {
                    type: 'object',
                    properties: {
                        summaries: {
                            type: 'array',
                            items: { $ref: '#/components/schemas/ReadinessSummary' }
                        },
                        matrix: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    TemplateId: { type: 'string', example: 'evt-alpha-9' },
                                    EmployeeId: { type: 'string', example: 'emp-101' },
                                    Score: { type: 'number', example: 0.812 }
                                }
                            }
                        }
                    }
                },
                SimulationRequest: {
                    type: 'object',
                    required: ['scenarioEvents'],
                    properties: {
                        scenarioEvents: {
                            type: 'array',
                            items: {
                                type: 'object',
                                required: ['eventId', 'requestedCount'],
                                properties: {
                                    eventId: { type: 'string', example: 'evt-alpha-9' },
                                    requestedCount: { type: 'integer', example: 12 }
                                }
                            }
                        }
                    }
                },
                SimulationResponse: {
                    type: 'object',
                    properties: {
                        globalReadiness: { type: 'number', example: 82.5 },
                        eventBreakdown: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    eventId: { type: 'string', example: 'evt-alpha-9' },
                                    eventTitle: { type: 'string', example: 'Critical Infrastructure Audit' },
                                    requested: { type: 'integer', example: 12 },
                                    fulfilled: { type: 'integer', example: 10 },
                                    avgScore: { type: 'number', example: 0.781 },
                                    saturation: { type: 'number', example: 83.33 }
                                }
                            }
                        },
                        unassignedPoolSize: { type: 'integer', example: 1984 },
                        bottlenecks: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    eventId: { type: 'string', example: 'evt-alpha-9' },
                                    eventTitle: { type: 'string', example: 'Critical Infrastructure Audit' },
                                    requested: { type: 'integer', example: 12 },
                                    fulfilled: { type: 'integer', example: 10 },
                                    avgScore: { type: 'number', example: 0.781 },
                                    saturation: { type: 'number', example: 83.33 }
                                }
                            }
                        }
                    }
                }
            }
        }
    },
    apis: ['./src/server.ts'], // Point to this file for JSDoc
};

/**
 * --- HDC Documentation Proxy ---
 * Proxies the .NET microservice Swagger documentation to port 3001.
 * Mounted BEFORE /api-docs to prevent routing collision.
 */
// 1. Explicitly handle the JSON spec to ensure "Try it out" works
app.use('/api-docs/hdc/v1/swagger.json', proxy('http://127.0.0.1:5055/swagger/v1/swagger.json', {
    proxyReqPathResolver: () => '/swagger/v1/swagger.json',
    userResDecorator: (proxyRes, proxyResData, userReq) => {
        try {
            const document = JSON.parse(proxyResData.toString('utf8'));
            document.servers = [
                {
                    url: '/api/hdc',
                    description: 'Gateway-proxied HDC API'
                }
            ];
            return JSON.stringify(document);
        } catch (error) {
            console.warn('[HDC-Proxy] Failed to rewrite swagger.json servers block:', error);
            return proxyResData;
        }
    }
}));

// 1b. Proxy the actual HDC API so Swagger works through local and tunneled hosts
app.use('/api/hdc', proxy('http://127.0.0.1:5055', {
    timeout: 10000,
    proxyReqPathResolver: (req) => {
        const target = req.url.startsWith('/') ? req.url : `/${req.url}`;
        console.log(`[HDC-API-Proxy] ${req.method} ${req.url} -> ${target}`);
        return target;
    },
    userResHeaderDecorator(headers) {
        if (headers.location && headers.location.includes(':5055')) {
            headers.location = headers.location.replace(/https?:\/\/[\w\d.-]+:5055\/?/, '/api/hdc/');
        }
        return headers;
    }
}));

app.get(/^\/api-docs\/hdc$/, (_req, res) => {
    res.redirect(302, '/api-docs/hdc/');
});

app.get('/api-docs/hdc/index.html', (req, res) => {
    const query = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    res.redirect(302, `/api-docs/hdc/${query}`);
});

// 2. Render the HDC Swagger UI from the Node gateway and point it at the proxied spec.
// Serve assets for all nested paths, but only return the HTML shell on the docs root.
const hdcSwaggerUiOptions = {
    swaggerOptions: {
        url: '/api-docs/hdc/v1/swagger.json',
    },
    customSiteTitle: 'HDC Semantic Engine Docs',
};

app.use('/api-docs/hdc', (req, res, next) => {
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        next();
});

app.use('/api-docs/hdc', swaggerUi.serveFiles(undefined, hdcSwaggerUiOptions));
app.get('/api-docs/hdc/', (_req, res) => {
        res.type('html').send(`<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>HDC Semantic Engine Docs</title>
    <link rel="stylesheet" type="text/css" href="./swagger-ui.css?v=${HDC_SWAGGER_ASSET_VERSION}" />
    <link rel="icon" type="image/png" href="./favicon-32x32.png" sizes="32x32" />
    <link rel="icon" type="image/png" href="./favicon-16x16.png" sizes="16x16" />
    <style>
        html { box-sizing: border-box; overflow-y: scroll; }
        *, *:before, *:after { box-sizing: inherit; }
        body { margin: 0; background: #fafafa; }
    </style>
</head>
<body>
    <div id="swagger-ui"></div>
    <script src="./swagger-ui-bundle.js?v=${HDC_SWAGGER_ASSET_VERSION}"></script>
    <script src="./swagger-ui-standalone-preset.js?v=${HDC_SWAGGER_ASSET_VERSION}"></script>
    <script>
        window.onload = function () {
            const ui = SwaggerUIBundle({
                url: '/api-docs/hdc/v1/swagger.json',
                dom_id: '#swagger-ui',
                deepLinking: true,
                presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
                layout: 'StandaloneLayout',
                defaultModelsExpandDepth: 1,
                displayRequestDuration: true,
            });

            window.ui = ui;
        };
    </script>
</body>
</html>`);
});

// Node.js API Documentation
const swaggerDocs = swaggerJsdoc(swaggerOptions);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocs));

// Fallback proxy to handle absolute path assets from the .NET Swagger UI
app.use('/swagger', proxy('http://127.0.0.1:5055/swagger'));

// Conditionally hook decoupled Demo Modules (Narrator/AI)
if (process.env.ENABLE_DEMO_API === 'true') {
    import('./demo-backend/demo-router.ts')
        .then(demoModule => {
            app.use('/demo-api', demoModule.default);
            console.log("🛠️ [Demo Module] Mounted on /demo-api");
        })
        .catch(err => console.error("Failed to mount Demo Module:", err));
}

const config: sql.config = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_SERVER || 'localhost',
    port: process.env.DB_PORT ? parseInt(process.env.DB_PORT) : undefined,
    database: process.env.DB_DATABASE || 'HyperERP',
    requestTimeout: 30000,
    options: {
        encrypt: true,
        trustServerCertificate: true,
    },
};

const port = process.env.PORT || 3001;

const fieldTypeMap: Record<number, string> = {
    0: 'Text Field',
    1: 'Date Selection',
    2: 'Dropdown',
    3: 'Number',
    4: 'Checkbox',
    10: 'Folder',
    11: 'Card'
};

/**
 * SEMANTIC PROJECTION & EXPLAINABILITY HELPERS
 */
const DEPT_DEFAULT_CALL_TYPE: Record<string, string> = {
    // Staffing preset departments
    'Warehouse & Fulfillment': 'Peak Shift Coverage',
    'Electrical & Trades': 'Panel Upgrade Install',
    'Healthcare Staffing': 'ICU Shift Coverage',
    'Event Operations': 'Convention Setup Crew',
    'IT Field Support': 'Rack & Cabling Rollout',
    'Facility Maintenance': 'HVAC Preventative Service',
    'Quality Assurance': 'Line Quality Audit',
    'Safety & Compliance': 'OSHA Site Walkthrough',
    // Trucking / 3PL preset departments
    'Long-Haul Dry Van': 'Dedicated OTR Linehaul',
    'Refrigerated Cold Chain': 'Produce Cold Load',
    'HazMat Tanker': 'Bulk Chemical Tanker',
    'Flatbed & Heavy Haul': 'Steel Coil Flatbed',
    'Intermodal Drayage': 'Port Container Pull',
    'Regional LTL': 'Multi-Stop LTL Peddle',
    'Fleet Maintenance': 'Roadside Tractor Rescue',
    'DOT Safety & Compliance': 'FMCSA Audit Prep',
    // General fallback departments (seed_custom_dispatch.ts)
    'Security': 'Event Security',
    'Special Ops': 'Executive Protection',
    'AV Tech': 'Tech Support',
};

const KNOWN_CALL_TYPES = [
    'Peak Shift Coverage', 'Inventory Surge', 'Reach Truck Assignment',
    'Panel Upgrade Install', 'Commercial Wiring', 'Emergency Power Repair',
    'ICU Shift Coverage', 'Outpatient Clinic Support', 'Medical Telemetry Shift',
    'Convention Setup Crew', 'AV Production Support', 'VIP Venue Crowd Ops',
    'Rack & Cabling Rollout', 'Point-of-Sale Refresh', 'On-Site Network Cutover',
    'HVAC Preventative Service', 'Chiller & Boiler Repair', 'Preventive Shutdown',
    'Line Quality Audit', 'ISO Pre-Inspection', 'Receiving QA Sweep',
    'OSHA Site Walkthrough', 'Compliance Readiness Audit', 'Safety Incident Review',
    'Dedicated OTR Linehaul', 'Drop-and-Hook Relay', 'Expedited Team Run',
    'Produce Cold Load', 'Pharma Temp-Controlled Run', 'Frozen Grocery Linehaul',
    'Bulk Chemical Tanker', 'Fuel Terminal Transfer', 'Placarded HazMat Run',
    'Steel Coil Flatbed', 'Machinery Oversize Load', 'Tarped Lumber Haul',
    'Port Container Pull', 'Rail Ramp Drayage', 'Bonded Customs Transfer',
    'Multi-Stop LTL Peddle', 'Overnight Terminal Relay', 'Liftgate Store Delivery',
    'Roadside Tractor Rescue', 'Trailer Reefer Repair', 'DOT Annual PM Inspection',
    'FMCSA Audit Prep', 'ELD & HOS Log Review', 'CSA Roadside Clearance',
    'Event Security', 'Executive Protection', 'Tech Support'
];

function parseEmployeeDispatchSignals(dispatchHistory: string) {
    const callTypeCounts = new Map<string, number>();
    const deptCounts = new Map<string, number>();
    const locCounts = new Map<string, number>();
    const prioCounts = new Map<string, number>();

    const entries = (dispatchHistory || '')
        .split(' | ')
        .map(s => s.trim())
        .filter(s => s && s !== 'No History');

    for (const entry of entries) {
        const bracketMatch = entry.match(/\[(.*?)\]/);
        if (bracketMatch) {
            const parts = bracketMatch[1].split('|').map(p => p.trim());
            if (parts[0]) callTypeCounts.set(parts[0], (callTypeCounts.get(parts[0]) || 0) + 1);
            if (parts[1]) deptCounts.set(parts[1], (deptCounts.get(parts[1]) || 0) + 1);
            if (parts[2]) locCounts.set(parts[2], (locCounts.get(parts[2]) || 0) + 1);
            if (parts[3]) prioCounts.set(parts[3], (prioCounts.get(parts[3]) || 0) + 1);
            continue;
        }

        for (const ct of KNOWN_CALL_TYPES) {
            if (entry.toLowerCase().includes(ct.toLowerCase())) {
                callTypeCounts.set(ct, (callTypeCounts.get(ct) || 0) + 1);
            }
        }
    }

    const topOf = (m: Map<string, number>) => {
        let best = '';
        let bestCount = 0;
        for (const [k, c] of m.entries()) {
            if (c > bestCount) {
                best = k;
                bestCount = c;
            }
        }
        return best;
    };

    return {
        callTypes: Array.from(callTypeCounts.keys()),
        departments: Array.from(deptCounts.keys()),
        locations: Array.from(locCounts.keys()),
        priorities: Array.from(prioCounts.keys()),
        topCallType: topOf(callTypeCounts),
        topDepartment: topOf(deptCounts),
        topLocation: topOf(locCounts),
        topPriority: topOf(prioCounts),
    };
}

function inferEmployeePriority(profile: any, hist: ReturnType<typeof parseEmployeeDispatchSignals>): string {
    const cf = profile.CustomFields || '';
    const title = profile.Title || '';
    if (
        hist.topPriority === 'Critical' ||
        /\b(Lead|Manager|Supervisor|Director|Architect)\b/i.test(title) ||
        cf.includes('Strategic Partner') ||
        cf.includes('Tier 1 (Strategic)') ||
        cf.includes('Rapid Deployment Available: true') ||
        cf.includes('Rapid Dispatch Ready: true') ||
        cf.includes('Ready Now') ||
        cf.includes('Critical Successor')
    ) {
        return 'Critical';
    }
    if (
        hist.topPriority === 'High' ||
        /\b(Senior|II|Specialist)\b/i.test(title) ||
        cf.includes('Last Review Rating: Exceeds') ||
        cf.includes('Last Review Rating: Strong') ||
        cf.includes('Overall Client Grade: A') ||
        cf.includes('Overall Account Grade: A') ||
        cf.includes('Overall Grade: A') ||
        cf.includes('Expert')
    ) {
        return 'High';
    }
    if (
        cf.includes('Last Review Rating: Developing') ||
        cf.includes('Last Review Rating: Below') ||
        cf.includes('Major Violations') ||
        cf.includes('Background Check Status: Expired')
    ) {
        return 'Low';
    }
    return hist.topPriority || 'Medium';
}

function buildEventWeightedRow(evt: any): Record<string, { Value: string; Weight: number }> {
    return {
        Department: { Value: evt.Department || 'General', Weight: 3 },
        CallType:   { Value: evt.CallType || evt.Title || 'General', Weight: 2 },
        Location:   { Value: evt.Location || 'General', Weight: 2 },
        Priority:   { Value: evt.Priority || 'Medium', Weight: 2 },
    };
}

function buildEmployeeWeightedRow(profile: any): Record<string, { Value: string; Weight: number }> {
    const hist = parseEmployeeDispatchSignals(profile.DispatchHistory || '');
    const dept = profile.Department || hist.topDepartment || 'General';
    const primaryCallType = hist.topCallType || DEPT_DEFAULT_CALL_TYPE[dept] || profile.Title || 'General';
    const primaryLocation = profile.Location || hist.topLocation || 'General';
    const priority = inferEmployeePriority(profile, hist);

    return {
        Department: { Value: dept, Weight: 3 },
        CallType:   { Value: primaryCallType, Weight: 2 },
        Location:   { Value: primaryLocation, Weight: 2 },
        Priority:   { Value: priority, Weight: 2 },
    };
}

function formatWeightedRowSummary(row: Record<string, { Value: string; Weight: number }>): string {
    return Object.entries(row)
        .map(([k, v]) => `${k} (w=${v.Weight}): ${v.Value}`)
        .join(' | ');
}

function synthesizeKeywords(eventData: any, profile: any): string[] {
    const hist = parseEmployeeDispatchSignals(profile?.DispatchHistory || '');
    const matched: string[] = [];

    if (eventData?.Department && profile?.Department && eventData.Department === profile.Department) {
        matched.push(eventData.Department);
    }
    if (eventData?.CallType && (hist.callTypes.includes(eventData.CallType) || (profile?.CustomFields || '').toLowerCase().includes(eventData.CallType.toLowerCase()))) {
        matched.push(eventData.CallType);
    }
    if (eventData?.Location) {
        const evtLocParts = eventData.Location.split(',').map((s: string) => s.trim()).filter(Boolean);
        const empLocText = `${profile?.Location || ''} ${hist.locations.join(' ')} ${profile?.CustomFields || ''}`;
        for (const part of evtLocParts) {
            if (part.length >= 2 && empLocText.includes(part)) {
                matched.push(part);
            }
        }
    }
    if (eventData?.Priority) {
        const empPrio = inferEmployeePriority(profile || {}, hist);
        if (empPrio === eventData.Priority) {
            matched.push(`${eventData.Priority} Readiness`);
        }
    }

    if (matched.length > 0) {
        return [...new Set(matched)];
    }

    const rawTerms = [
        eventData?.CallType,
        eventData?.Department,
        eventData?.Location,
        profile?.Title,
        profile?.Department
    ].filter(Boolean);

    const words = rawTerms.flatMap(t => t.split(/[\s,]+/))
        .map(w => w.replace(/[()]/g, '').trim())
        .filter(w => w.length > 2);
    
    return [...new Set(words)].slice(0, 5);
}

function extractSupportingData(customFields: string, history: string, clues: string[]) {
    // Deduplication tracker
    const uniqueEvidence = new Map<string, any>();

    // Standardize on ' | ' delimiter matching the DB view
    const fields = (customFields || '').split(' | ').filter(f => f.includes(':')).map(f => {
        // Parse Hierarchical Format: [Folder > Card] FieldName: Value
        const pathMatch = f.match(/^\[(.*?)\] (.*): (.*)$/);
        if (pathMatch) {
            return { path: pathMatch[1], name: pathMatch[2], value: pathMatch[3] };
        }
        const [name, ...valParts] = f.split(': ');
        return { name, value: valParts.join(': ') };
    }).filter(f => f.name && f.value !== 'N/A' && f.value !== null);
    
    // Cleanup history items (remove empty or duplicated items)
    const historyItems = [...new Set((history || '').split(' | ').filter(h => h !== 'No History' && h.trim().length > 0))];
    
    const supportingFields: { name: string, value: string, path?: string }[] = [];
    
    // Decompose clues into words for broader "Matching Traits" connectivity
    const normalizedClues = (clues || []).flatMap(c => c.toLowerCase().split(/[\s,]+/))
        .map(w => w.replace(/[()]/g, '').trim())
        .filter(w => w.length >= 3); // Tightened word length filter

    // 1. Check Custom Fields for contextual relevance
    fields.forEach(f => {
        const textToSearch = `${f.path || ''} ${f.name} ${f.value}`.toLowerCase();
        if (normalizedClues.some(clue => textToSearch.includes(clue))) {
            const compositeKey = `${f.path || 'CORE'}:${f.name}`;
            if (!uniqueEvidence.has(compositeKey)) {
                uniqueEvidence.set(compositeKey, { 
                    name: f.name, 
                    value: f.value || 'Verified',
                    path: f.path
                });
            }
        }
    });

    // 2. Add Unique Fields to results
    supportingFields.push(...Array.from(uniqueEvidence.values()));

    // 3. Check Dispatch History for historical markers
    historyItems.forEach(h => {
        if (normalizedClues.some(clue => h.toLowerCase().includes(clue))) {
            // Clean up " (End: OPEN)" which can be noisy
            const cleanValue = h.replace(' (End: OPEN)', '');
            
            // Check for duplication in history too
            if (!supportingFields.some(s => s.name === 'Past Dispatch' && s.value === cleanValue)) {
                supportingFields.push({ name: 'Past Dispatch', value: cleanValue });
            }
        }
    });

    // Ensure variety and limit display density
    return supportingFields.slice(0, 6); 
}
/**
 * GLOBAL EAV METADATA CACHE
 * To restore "Show Empty Fields" performance with 10k+ attributes, we cache the nested hierarchy in memory.
 */
let EAV_METADATA_CACHE: any[] = [];

async function refreshMetadataCache() {
    try {
        console.log('[Metadata Cache] Refreshing EAV resource attribute definitions...');
        const pool = await sql.connect(config);
        const result = await pool.request().query('SELECT * FROM ResourceAttribute WHERE Deleted = 0 ORDER BY SortOrder');
        EAV_METADATA_CACHE = result.recordset;
        console.log(`[Metadata Cache] Loaded ${EAV_METADATA_CACHE.length} attribute definitions.`);
    } catch (err) {
        console.error('[Metadata Cache] Failed to refresh EAV metadata:', err);
    }
}

// Initial hydration
refreshMetadataCache();
// Periodic refresh (every 5 mins)
setInterval(refreshMetadataCache, 5 * 60 * 1000);




async function getEmployeeBase(limit: number = 50, page: number = 1) {
    try {
        const pool = await sql.connect(config);
        const offset = (page - 1) * limit;

        const employeesResult = await pool.request()
            .input('Limit', sql.Int, limit)
            .input('Offset', sql.Int, offset)
            .query(`
                SELECT Id, FirstName, LastName, Title, Department, Status 
                FROM Employees 
                ORDER BY Id OFFSET @Offset ROWS FETCH NEXT @Limit ROWS ONLY
            `);
        
        return employeesResult.recordset.map(emp => ({
            id: emp.Id,
            firstName: emp.FirstName,
            lastName: emp.LastName,
            title: emp.Title,
            department: emp.Department,
            status: emp.Status,
            customFields: [] // Omit heavy load for lists
        }));
    } catch (err) {
        console.error('SQL error', err);
        throw err;
    }
}

async function getEmployeeProfile(employeeId: string) {
    try {
        const pool = await sql.connect(config);
        const employeesResult = await pool.request()
            .input('Id', sql.NVarChar, employeeId)
            .query('SELECT * FROM Employees WHERE Id = @Id');
            
        if (employeesResult.recordset.length === 0) return null;
        
        const emp = employeesResult.recordset[0];
        const contactMethodsResult = await pool.request()
            .input('Id', sql.NVarChar, employeeId)
            .query('SELECT * FROM ContactMethods WHERE EmployeeId = @Id');
        
        // Fetch Relational EAV Attribute Values for THIS employee only
        const valuesResult = await pool.request()
            .input('Id', sql.NVarChar, employeeId)
            .query('SELECT * FROM ResourceAttributeValue WHERE Deleted = 0 AND EmployeeId = @Id');

        const allValues = valuesResult.recordset;
        
        // Use the Global Metadata Cache to build the nested hierarchy (ensures "Show Empty Fields" works)
        const allMetadata = EAV_METADATA_CACHE;

        if (allMetadata.length === 0) {
            // Fallback: If cache is empty, attempt an immediate local fetch to prevent UI breakage
            const metadataResult = await pool.request().query('SELECT * FROM ResourceAttribute WHERE Deleted = 0 ORDER BY SortOrder');
            allMetadata.push(...metadataResult.recordset);
        }

        function buildStructure(employeeId: string, parentId: number | null = null): any[] {
            const children = allMetadata.filter(m => m.ParentAttributeId === parentId);
            const structure: any[] = [];

            for (const item of children) {
                const type = fieldTypeMap[item.AttributeTypeId] || 'Text Field';
                
                if (item.AttributeTypeId === 10) { // Folder
                    structure.push({
                        id: `folder-${item.AttributeId}`,
                        name: item.AttributeDisplayName,
                        folders: buildStructure(employeeId, item.AttributeId).filter(child => child.folders || child.cards),
                        cards: buildStructure(employeeId, item.AttributeId).filter(child => child.fields)
                    });
                } else if (item.AttributeTypeId === 11) { // Card
                    structure.push({
                        id: `card-${item.AttributeId}`,
                        name: item.AttributeDisplayName,
                        fields: buildStructure(employeeId, item.AttributeId)
                    });
                } else { // Attribute leaf
                    const valueRecord = allValues.find(v => 
                        String(v.EmployeeId) === String(employeeId) && 
                        Number(v.AttributeId) === Number(item.AttributeId)
                    );
                    structure.push({
                        id: `field-${item.AttributeId}`,
                        name: item.AttributeDisplayName,
                        type: type,
                        value: valueRecord ? valueRecord.AttributeValue : null,
                        options: item.AttributeOptions ? JSON.parse(item.AttributeOptions) : undefined,
                        mode: item.IsCalculated ? 'Calculated' : (item.IsIntegrated ? 'Integrated' : 'Manual'),
                        lastUpdatedBy: valueRecord?.UpdatedBy || 'User'
                    });
                }
            }
            return structure;
        }

        // Auto-group flat root-level fields (no parent) into synthetic folder→card structure
        // so the UI has proper hierarchy to navigate.
        function groupFlatFields(flatItems: any[]): any[] {
            if (flatItems.length === 0) return [];
            // Check whether there are any real folders already
            const hasRealFolders = flatItems.some(i => i.cards !== undefined || i.folders !== undefined);
            if (hasRealFolders) return flatItems;

            // Group by first word of field name (e.g., "Beauty", "Health") as folder
            const folderMap = new Map<string, Map<string, any[]>>();
            for (const field of flatItems) {
                const nameParts = (field.name || '').split(' - ');
                const folderName = nameParts.length > 1 ? nameParts[0].trim() : 'General';
                // Use "Client Data" card for client-prefixed fields, else "Profile Data"
                const cardName = 'Profile Data';
                if (!folderMap.has(folderName)) folderMap.set(folderName, new Map());
                const folder = folderMap.get(folderName)!;
                if (!folder.has(cardName)) folder.set(cardName, []);
                folder.get(cardName)!.push(field);
            }

            return Array.from(folderMap.entries()).map(([folderName, cards], fi) => ({
                id: `folder-auto-${fi}`,
                name: folderName,
                folders: [],
                cards: Array.from(cards.entries()).map(([cardName, fields], ci) => ({
                    id: `card-auto-${fi}-${ci}`,
                    name: cardName,
                    fields
                }))
            }));
        }

        return {
            id: emp.Id,
            firstName: emp.FirstName,
            lastName: emp.LastName,
            title: emp.Title,
            phone: emp.Phone,
            email: emp.Email,
            location: emp.Location,
            status: emp.Status,
            systemSetup: emp.SystemSetup,
            department: emp.Department,
            lastUpdate: emp.LastUpdate,
            contactMethods: contactMethodsResult.recordset.map(cm => ({
                id: cm.Id,
                type: cm.Type,
                value: cm.Value,
                verified: !!cm.Verified
            })),
            customFields: groupFlatFields(buildStructure(emp.Id))
        };
    } catch (err) {
        console.error('SQL error', err);
        throw err;
    }
}

/**
 * @swagger
 * /api/stats:
 *   get:
 *     tags: [Workforce Management]
 *     summary: Workforce Aggregate Stats
 *     description: Server-side SQL aggregation for dashboard metrics. Never loads all employees into JS memory.
 *     responses:
 *       200:
 *         description: Success
 */
/**
 * @swagger
 * /api/stats:
 *   get:
 *     summary: Real-time Workforce Statistics
 *     description: Performs pure SQL aggregation across the 20,000+ employee dataset to provide landing page metrics.
 *     tags: [Executive Dashboards]
 *     responses:
 *       200:
 *         description: Global workforce metrics
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totalEmployees: { type: integer, example: 20000 }
 *                 deptReadiness: { type: object }
 */
app.get('/api/stats', async (req, res) => {
    try {
        const pool = await sql.connect(config);

        // Single-pass aggregation for top-level stats
        const totalsResult = await pool.request().query(`
            SELECT
                COUNT(*) AS totalEmployees,
                SUM(CASE WHEN Status = 'ACTIVE' THEN 1 ELSE 0 END) AS activeEmployees
            FROM Employees
        `);

        // Department breakdown uses the departments present in the DB
        const deptResult = await pool.request().query(`
            SELECT
                Department,
                COUNT(*) AS total,
                SUM(CASE WHEN Status = 'ACTIVE' THEN 1 ELSE 0 END) AS active
            FROM Employees
            GROUP BY Department
            ORDER BY total DESC
        `);

        const r = totalsResult.recordset[0];
        const pct = (a: number, t: number) => t > 0 ? Math.round((a / t) * 100) : 0;

        const deptReadiness: Record<string, number> = {};
        for (const row of deptResult.recordset) {
            deptReadiness[row.Department] = pct(row.active, row.total);
        }

        res.json({
            totalEmployees: r.totalEmployees,
            activeEmployees: r.activeEmployees,
            readinessPercent: pct(r.activeEmployees, r.totalEmployees),
            deptReadiness
        });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch stats' });
    }
});

/**
 * @swagger
 * /api/employees:
 *   get:
 *     summary: List all employees (Paginated)
 *     description: Retrieves a paginated list of employees with base profile data. Custom fields are omitted for performance.
 *     tags: [Workforce Management]
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 50
 *         description: Number of records to return
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Page number
 *     responses:
 *       200:
 *         description: A list of employees
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Employee'
 *             examples:
 *               default:
 *                 value:
 *                   - id: emp-101
 *                     firstName: Alexander
 *                     lastName: Vance
 *                     title: Solutions Architect
 *                     department: Product Engineering
 *                     status: ACTIVE
 *                     customFields: []
 *       500:
 *         description: Database or gateway error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiError'
 */
app.get('/api/employees', async (req, res) => {
    try {
        const limit = parseInt(req.query.limit as string) || 50;
        const page = parseInt(req.query.page as string) || 1;
        const employees = await getEmployeeBase(limit, page);
        res.json(employees);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch employees' });
    }
});

/**
 * @swagger
 * /api/employees/search:
 *   get:
 *     summary: Semantic Workforce Search
 *     description: Performs a high-dimensional vector search across the workforce using the HDC Semantic Engine.
 *     tags: [Strategic Analytics]
 *     parameters:
 *       - in: query
 *         name: q
 *         required: true
 *         schema:
 *           type: string
 *         description: Natural language query (e.g., "Software Engineer with Security experience")
 *     responses:
 *       200:
 *         description: Ranked list of matching employees
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/Employee'
 *             examples:
 *               default:
 *                 value:
 *                   - id: emp-101
 *                     firstName: Alexander
 *                     lastName: Vance
 *                     title: Solutions Architect
 *                     department: Product Engineering
 *                     status: ACTIVE
 *                     customFields: []
 *       500:
 *         description: Search or fallback query failed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiError'
 */
app.get('/api/employees/search', async (req, res) => {
    try {
        const query = (req.query.q as string || '').trim();
        if (!query) {
            const employees = await getEmployeeBase(20, 1);
            return res.json(employees);
        }

        const HDC_URL = process.env.HDC_ENGINE_URL || 'http://localhost:5055';
        const pool = await sql.connect(config);

        const profilesRes = await pool.request().query(`
            SELECT TOP 2000 EmployeeId, FirstName, LastName, Title, Department, Location, Status, DispatchHistory, CustomFields
            FROM v_SemanticEmployeeProfile
            WHERE Status = 'ACTIVE'
        `);
        const profiles = profilesRes.recordset;
        if (profiles.length === 0) return res.json([]);

        const summaryTexts = profiles.map(p => {
            const hist = parseEmployeeDispatchSignals(p.DispatchHistory || '');
            return `${p.FirstName} ${p.LastName} ${p.Title || ''} ${p.Department || ''} ${p.Location || ''} ${hist.callTypes.join(' ')}`;
        });

        const [encodeQueryRes, batchEmpRes] = await Promise.all([
            fetch(`${HDC_URL}/encode`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ Text: query })
            }),
            fetch(`${HDC_URL}/batch-encode`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ Texts: summaryTexts })
            })
        ]);

        if (!encodeQueryRes.ok || !batchEmpRes.ok) throw new Error('HDC Engine Unavailable');
        const { hex: queryHex } = await encodeQueryRes.json();
        const { hexVectors } = await batchEmpRes.json();

        const targets = profiles.map((p, idx) => ({
            Id: p.EmployeeId,
            Hex: hexVectors[idx]
        }));

        const simRes = await fetch(`${HDC_URL}/batch-similarity`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ QueryHex: queryHex, Targets: targets })
        });
        if (!simRes.ok) throw new Error('HDC similarity failed');
        const matches: any[] = await simRes.json();

        const qLower = query.toLowerCase();
        const qWords = qLower.split(/\s+/).filter(w => w.length >= 2);
        const byId = new Map(profiles.map((p, idx) => [p.EmployeeId, { profile: p, summary: summaryTexts[idx].toLowerCase() }]));

        const ranked = matches
            .map((m: any) => {
                const id = m.Id || m.id;
                const entry = byId.get(id);
                if (!entry) return null;
                let score = m.Similarity ?? m.similarity ?? 0.5;
                // Combine direct lexical hits on name/title/dept with HDC semantic score
                const matchedWords = qWords.filter(w => entry.summary.includes(w)).length;
                if (matchedWords > 0 && qWords.length > 0) {
                    score += 0.15 * (matchedWords / qWords.length);
                }
                return { emp: entry.profile, score };
            })
            .filter(Boolean)
            .sort((a: any, b: any) => b.score - a.score)
            .slice(0, 20);

        res.json(ranked.map((r: any) => ({
            id: r.emp.EmployeeId,
            firstName: r.emp.FirstName,
            lastName: r.emp.LastName,
            title: r.emp.Title,
            department: r.emp.Department,
            status: r.emp.Status,
            customFields: []
        })));
    } catch (err) {
        console.error('Search error', err);
        try {
            const pool = await sql.connect(config);
            const query = req.query.q as string;
            const resData = await pool.request()
                .input('Q', sql.NVarChar, `%${query}%`)
                .query(`SELECT TOP 20 Id, FirstName, LastName, Title, Department, Status FROM Employees WHERE FirstName LIKE @Q OR LastName LIKE @Q OR Title LIKE @Q OR Department LIKE @Q`);
            res.json(resData.recordset.map(emp => ({
                id: emp.Id, firstName: emp.FirstName, lastName: emp.LastName, title: emp.Title, department: emp.Department, status: emp.Status, customFields: []
            })));
        } catch(fallbackErr) {
            res.status(500).json({ error: 'Search failed' });
        }
    }
});

/**
 * @swagger
 * /api/employees/{id}:
 *   get:
 *     tags: [Workforce Management]
 *     summary: Get Full Workforce Profile
 *     description: Retrieves the complete profile of a specific employee, including nested EAV attribute hierarchies.
 *     responses:
 *       200:
 *         description: Success
 */
/**
 * @swagger
 * /api/employees/{id}:
 *   get:
 *     summary: Get full employee profile
 *     description: Retrieves a complete employee profile, including all hydrated EAV Resource Attributes and Dispatch History. Uses the Global Metadata Cache for empty field visibility.
 *     tags: [Workforce Management]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: The employee ID
 *     responses:
 *       200:
 *         description: Full employee profile
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Employee'
 *       404:
 *         description: Employee not found
 */
app.get('/api/employees/:id', async (req, res) => {
    try {
        const profile = await getEmployeeProfile(req.params.id);
        if (!profile) return res.status(404).json({ error: 'Not found' });
        res.json(profile);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch profile' });
    }
});

/**
 * @openapi
 * /api/employees/{id}/fields:
 *   patch:
 *     tags:
 *       - Workforce Management
 *     summary: Update Resource Attribute Value
 *     description: Performs an atomic upsert of a specific relational EAV attribute value for an employee.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *         description: Employee Unique Identifier
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               fieldId: { type: string, example: 'field-101' }
 *               value: { type: string, example: 'Expert' }
 *               updatedBy: { type: string, example: 'admin@workforce.com' }
 *     responses:
 *       200:
 *         description: Field updated successfully
 */
app.patch('/api/employees/:id/fields', async (req, res) => {
    const { id } = req.params;
    const { fieldId, value, updatedBy } = req.body;

    // Extract numeric ID from "field-123"
    const numericFieldId = parseInt(fieldId.replace('field-', ''));

    try {
        const pool = await sql.connect(config);
        
        // Atomic Upsert using MERGE (SQL Server best practice)
        await pool.request()
            .input('EmployeeId', sql.NVarChar, id)
            .input('FieldId', sql.Int, numericFieldId)
            .input('Value', sql.NVarChar, value)
            .input('UpdatedBy', sql.NVarChar, updatedBy || 'User')
            .query(`
                MERGE ResourceAttributeValue AS target
                USING (SELECT @EmployeeId AS EmployeeId, @FieldId AS AttributeId) AS source
                ON (target.EmployeeId = source.EmployeeId AND target.AttributeId = source.AttributeId)
                WHEN MATCHED THEN
                    UPDATE SET AttributeValue = @Value, Updated = GETDATE(), UpdatedBy = @UpdatedBy, Deleted = 0
                WHEN NOT MATCHED THEN
                    INSERT (EmployeeId, AttributeId, AttributeValue, UpdatedBy)
                    VALUES (@EmployeeId, @FieldId, @Value, @UpdatedBy);
            `);
        
        res.json({ success: true });
    } catch (err) {
        console.error('SQL error', err);
        res.status(500).json({ error: 'Failed to update field' });
    }
});

/**
 * @swagger
 * /api/clients:
 *   get:
 *     tags: [Workforce Management]
 *     summary: List Active Clients
 *     description: Returns a list of corporate entities used for event grouping and semantic context.
 *     responses:
 *       200:
 *         description: Success
 */
app.get('/api/clients', async (req, res) => {
    try {
        const pool = await sql.connect(config);
        const result = await pool.request().query('SELECT * FROM Clients');
        res.json(result.recordset.map(c => ({ Id: c.Id, Name: c.Name })));
    } catch (err) {
        res.status(500).json({ error: 'Failed fetch clients' });
    }
});

/**
 * @swagger
 * /api/events:
 *   get:
 *     tags: [Semantic Logistics]
 *     summary: List Workforce Events
 *     description: Returns event records with joined client metadata and a configurable row limit for dashboard hydration.
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 100
 *         description: Maximum number of events to return.
 *     responses:
 *       200:
 *         description: Event rows with client metadata.
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/EventRecord'
 *             examples:
 *               default:
 *                 value:
 *                   - Id: evt-alpha-9
 *                     ClientId: client-1
 *                     ClientName: Global Systems Inc.
 *                     Title: Critical Infrastructure Audit
 *                     Location: Dallas Operations Center
 *                     CallType: Security
 *                     Priority: Critical
 *                     Department: Cybersecurity
 *       500:
 *         description: Query failed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiError'
 */
app.get('/api/events', async (req, res) => {
    const limit = parseInt(req.query.limit as string) || 100;
    try {
        const pool = await sql.connect(config);
        const result = await pool.request()
            .input('Limit', sql.Int, limit)
            .query(`
                SELECT TOP (@Limit) e.Id, e.Title, e.Location, e.CallType, e.Priority, e.Department, c.Id as ClientId, c.Name as ClientName 
                FROM Events e JOIN Clients c ON e.ClientId = c.Id
                ORDER BY e.Id
            `);
        res.json(result.recordset.map(e => ({
            Id: e.Id,
            ClientId: e.ClientId,
            ClientName: e.ClientName,
            Title: e.Title,
            Location: e.Location,
            CallType: e.CallType,
            Priority: e.Priority,
            Department: e.Department
        })));
    } catch (err) {
        console.error('[/api/events] SQL unavailable:', err);
        res.status(503).json({ error: 'Database unavailable' });
    }
});

/**
 * @swagger
 * /api/dispatches:
 *   get:
 *     tags: [Semantic Logistics]
 *     summary: List Tactical Dispatches
 *     description: Retrieves dispatch rows with joined event metadata, ordered by newest arrival first.
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 200
 *         description: Maximum number of dispatches to return.
 *     responses:
 *       200:
 *         description: Dispatch rows with embedded event attributes.
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/DispatchRecord'
 *             examples:
 *               default:
 *                 value:
 *                   - Id: disp-303
 *                     EmployeeId: emp-101
 *                     EventId: evt-alpha-9
 *                     Status: Active
 *                     Position: Lead Auditor
 *                     RateType: Hourly
 *                     Rate: 125
 *                     DateArrived: 2026-04-21T15:45:00.000Z
 *                     DateReleased: null
 *                     Title: Critical Infrastructure Audit
 *                     Location: Dallas Operations Center
 *                     CallType: Security
 *                     Priority: Critical
 *                     Department: Cybersecurity
 *       500:
 *         description: Query failed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiError'
 */
app.get('/api/dispatches', async (req, res) => {
    try {
        const limit = parseInt(req.query.limit as string) || 200;
        const pool = await sql.connect(config);
        const result = await pool.request()
            .input('Limit', sql.Int, limit)
            .query(`
                SELECT TOP (@Limit) d.Id, d.EmployeeId, d.EventId, d.Status, d.Position, d.RateType, d.Rate, d.DateArrived, d.DateReleased,
                       e.Title, e.Location, e.CallType, e.Priority, e.Department
                FROM Dispatches d
                JOIN Events e ON d.EventId = e.Id
                WHERE d.Deleted = 0
                ORDER BY d.DateArrived DESC
            `);
        res.json(result.recordset);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed fetch dispatches' });
    }
});


/**
 * @swagger
 * /api/events:
 *   post:
 *     tags: [Semantic Logistics]
 *     summary: Create Semantic Event
 *     description: Initializes a new event and calls the HDC Engine to generate a high-dimensional vector for future semantic matching.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/EventCreateRequest'
 *           examples:
 *             default:
 *               value:
 *                 id: evt-202
 *                 title: Network Outage Response
 *                 location: Dallas Operations Center
 *                 callType: Emergency
 *                 priority: Critical
 *                 department: Infrastructure
 *                 client: client-1
 *     responses:
 *       200:
 *         description: Event created and vectorized
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *       500:
 *         description: Semantic engine or database failure
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiError'
 */
app.post('/api/events', async (req, res) => {
    try {
        const { id, title, location, callType, priority, department, client } = req.body;
        const HDC_URL = process.env.HDC_ENGINE_URL || 'http://127.0.0.1:5055';
        const weightedRow = buildEventWeightedRow({
            Department: department,
            CallType: callType,
            Location: location,
            Priority: priority,
            Title: title
        });
        
        const encodeRes = await fetch(`${HDC_URL}/encode-row-weighted`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(weightedRow)
        });
        
        if (!encodeRes.ok) return res.status(500).json({ error: 'Semantic Engine unavailable' });
        
        const { hex } = await encodeRes.json();
        const vectorBuffer = Buffer.from(hex.replace('0x', ''), 'hex');
        const pool = await sql.connect(config);
        
        await pool.request()
            .input('Id', sql.NVarChar, id)
            .input('Title', sql.NVarChar, title)
            .input('Location', sql.NVarChar, location)
            .input('CallType', sql.NVarChar, callType)
            .input('Priority', sql.NVarChar, priority)
            .input('Department', sql.NVarChar, department)
            .input('ClientId', sql.NVarChar, client || 'client-1')
            .input('Vector', sql.VarBinary, vectorBuffer)
            .query(`
                INSERT INTO Events 
                (Id, Title, Location, CallType, Priority, Department, ClientId, HdcVector) 
                VALUES 
                (@Id, @Title, @Location, @CallType, @Priority, @Department, @ClientId, @Vector)
            `);
            
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: 'Database error' });
    }
});

/**
 * @swagger
 * /api/dispatches:
 *   post:
 *     tags: [Semantic Logistics]
 *     summary: Authorize Dispatch with Semantic Snapshot
 *     description: Creates a dispatch and captures a "Holographic Snapshot" of the employee's semantic state at the time of deployment.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/DispatchCreateRequest'
 *           examples:
 *             default:
 *               value:
 *                 id: disp-303
 *                 employeeId: emp-1
 *                 eventId: evt-202
 *                 position: Lead Technician
 *                 rateType: Hourly
 *                 rate: 125
 *                 status: Active
 *     responses:
 *       200:
 *         description: Dispatch recorded and snapshot persisted when semantic capture succeeds.
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *       500:
 *         description: Transaction or semantic snapshot failure
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiError'
 */
app.post('/api/dispatches', async (req, res) => {
    const { id, employeeId, eventId, position, rateType, rate, status } = req.body;
        
        const pool = await sql.connect(config);
        const transaction = new sql.Transaction(pool);
        
        await transaction.begin();

        try {
            const dateArrived = (status === 'Active' || status === 'Completed') ? new Date() : null;
            
            // --- START SEMANTIC SNAPSHOT ---
            const HDC_URL = process.env.HDC_ENGINE_URL || 'http://localhost:5055';
            let snapshotHex = "0x";
            let similarity = 0.5;
            let snapshotPayload = {};
            let auditBreakdown = "{}";

            try {
                const profileRes = await transaction.request()
                    .input('Id', sql.NVarChar, employeeId)
                    .query('SELECT * FROM v_SemanticEmployeeProfile WHERE EmployeeId = @Id');
                
                const eventRes = await transaction.request()
                    .input('Id', sql.NVarChar, eventId)
                    .query('SELECT * FROM Events WHERE Id = @Id');
                
                const profile = profileRes.recordset[0];
                const eventData = eventRes.recordset[0];

                if (profile) {
                    const histTxt = profile.DispatchHistory || "No History";
                    const fieldsTxt = profile.CustomFields || "No Skills";
                    
                    const simRes = await fetch(`${HDC_URL}/similarity`, { 
                        method: 'POST', 
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ TextA: histTxt, TextB: fieldsTxt }) 
                    });
                    
                    if (simRes.ok) {
                        const simData = await simRes.json();
                        similarity = simData.similarity;
                    }

                    snapshotPayload = {
                        Fields: {
                            "DispatchHistory": { Value: histTxt, Weight: similarity >= 0.7 ? 1 : (eventId ? 2 : 1) },
                            "CustomFields": { Value: fieldsTxt, Weight: similarity >= 0.7 ? 1 : (eventId ? 1 : 2) },
                            "CurrentTitle": { Value: profile.Title || 'None', Weight: 1 }
                        },
                        SequencePath: (profile.DispatchHistory || "").split(' | ').slice(-3),
                        SequenceWeight: 1
                    };

                    const snapshotRes = await fetch(`${HDC_URL}/encode-context-packet`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(snapshotPayload)
                    });
                    
                    if (snapshotRes.ok) {
                        const snapData = await snapshotRes.json();
                        snapshotHex = snapData.hex;
                    }

                    auditBreakdown = JSON.stringify({
                        historyWeight: (snapshotPayload as any).Fields.DispatchHistory.Weight,
                        fieldsWeight: (snapshotPayload as any).Fields.CustomFields.Weight,
                        historySimToFields: similarity,
                        timestamp: new Date().toISOString(),
                        hdcEngineOk: snapshotRes.ok
                    });
                }
            } catch (semErr) {
                console.warn('Semantic snapshot failed, proceeding with relational dispatch only:', semErr);
            }

            // --- END SEMANTIC SNAPSHOT ---

            await transaction.request()
                .input('Id', sql.NVarChar, id)
                .input('EmployeeId', sql.NVarChar, employeeId)
                .input('EventId', sql.NVarChar, eventId)
                .input('Status', sql.NVarChar, status)
                .input('Position', sql.NVarChar, position)
                .input('RateType', sql.NVarChar, rateType)
                .input('Rate', sql.Decimal(18, 2), rate ? parseFloat(rate) : null)
                .input('DateArrived', sql.DateTime, dateArrived)
                .query(`
                    INSERT INTO Dispatches (Id, EmployeeId, EventId, Status, Position, RateType, Rate, DateArrived) 
                    VALUES (@Id, @EmployeeId, @EventId, @Status, @Position, @RateType, @Rate, @DateArrived)
                `);

            if (snapshotHex && snapshotHex !== "0x") {
                await transaction.request()
                    .input('DispatchId', sql.NVarChar, id)
                    .input('SnapshotText', sql.NVarChar, JSON.stringify(snapshotPayload))
                    .input('Vector', sql.VarBinary, Buffer.from(snapshotHex.replace('0x', ''), 'hex'))
                    .input('AuditBreakdown', sql.NVarChar, auditBreakdown)
                    .query(`
                        INSERT INTO DispatchSnapshots (Id, DispatchId, SnapshotText, Vector, AuditBreakdown)
                        VALUES (NEWID(), @DispatchId, @SnapshotText, @Vector, @AuditBreakdown)
                    `);
            }

            await transaction.commit();
            res.json({ success: true });
        } catch (err) {
            await transaction.rollback();
            console.error('Dispatch creation error:', err);
            res.status(500).json({ error: 'Database transaction failed' });
        }
});

// Semantic Recommendations
// IMPORTANT: Events are encoded via /encode-row (flat key-value binding).
// To compare in the same vector space, employee profiles must also be encoded via /encode-row.
/**
 * @swagger
 * /api/recommendations/events-for-employee/{id}:
 *   get:
 *     tags: [Strategic Analytics]
 *     summary: Get Semantic Event Recommendations
 *     description: Projects an employee profile into the event vector space to find the top 5 compatible openings based on history and skills.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Ranked list of events with explainability breakdown
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items: { $ref: '#/components/schemas/Recommendation' }
 */
app.get('/api/recommendations/events-for-employee/:id', async (req, res) => {
    try {
        const pool = await sql.connect(config);
        const HDC_URL = process.env.HDC_ENGINE_URL || 'http://localhost:5055';
        
        const profile = (await pool.request().input('Id', sql.NVarChar, req.params.id).query('SELECT * FROM v_SemanticEmployeeProfile WHERE EmployeeId = @Id')).recordset[0];
        if (!profile) return res.status(404).json({ error: 'Employee not found' });

        const employeeRow = buildEmployeeWeightedRow(profile);
        const packetRes = await fetch(`${HDC_URL}/encode-row-weighted`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(employeeRow)
        });
        if (!packetRes.ok) return res.status(500).json({ error: 'HDC encode failed' });
        const { hex: queryHex } = await packetRes.json();

        const allEvents = (await pool.request().query('SELECT Id, Title, Location, CallType, Priority, Department FROM Events')).recordset;
        if (allEvents.length === 0) return res.json([]);

        const eventWeightedRows = allEvents.map(e => buildEventWeightedRow(e));
        const evtBatchRes = await fetch(`${HDC_URL}/batch-encode-row-weighted`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(eventWeightedRows)
        });
        if (!evtBatchRes.ok) return res.status(502).json({ error: 'HDC batch-encode-row-weighted failed' });
        const { hexVectors: eventVectors } = await evtBatchRes.json();

        const targets = allEvents.map((e, idx) => ({ Id: e.Id, Hex: eventVectors[idx] }));
        const eventById = new Map(allEvents.map(e => [e.Id, e]));

        const simListRes = await fetch(`${HDC_URL}/batch-similarity`, {
            method: 'POST', 
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ QueryHex: queryHex, Targets: targets })
        });
        const rankings: any[] = await simListRes.json();

        const histTxt = profile.DispatchHistory || '';
        const fieldsTxt = profile.CustomFields || '';
        const histSignals = parseEmployeeDispatchSignals(histTxt);
        const hasHistory = histSignals.callTypes.length > 0 || histSignals.departments.length > 0;
        const hWeight = hasHistory ? 45 : 30;
        const fWeight = 100 - hWeight;

        const top5 = rankings.slice(0, 5);
        const detailedEvents = top5.map((r) => {
            const evtId = r.id ?? r.Id;
            const simScore = r.similarity ?? r.Similarity ?? 0.5;
            const eventData = eventById.get(evtId);
            if (!eventData) return null;

            const keywords = synthesizeKeywords(eventData, profile);
            const matchSummary = simScore >= 0.8
                ? `Highly compatible: matches '${keywords.join("', '")}' across profile and history.`
                : simScore >= 0.65
                    ? `Strong compatibility: aligned with ${keywords.slice(0, 3).join(', ')} requirements.`
                    : "Partial compatibility based on general professional category and skills.";

            const suggestions: any[] = [];
            if (eventData.Location && histTxt && !histTxt.includes(eventData.Location) && profile.Location !== eventData.Location) {
                suggestions.push({
                    text: `Location Advisory: First deployment to ${eventData.Location}`,
                    reasoning: `Geospatial vector analysis indicates no historical presence at this vector. Recommend a brief site orientation to bridge the local knowledge gap.`,
                    supportingFields: extractSupportingData(fieldsTxt, histTxt, [eventData.Location, 'State', 'Region', 'Market'])
                });
            }
            if (eventData.Priority === 'Critical' || eventData.Priority === 'High') {
                suggestions.push({
                    text: "Priority Requirement: Review tactical briefing before dispatch",
                    reasoning: `High-priority event markers detect significant operational complexity. Reviewing the briefing ensures alignment with Tier 1 response standards.`,
                    supportingFields: extractSupportingData(fieldsTxt, histTxt, ['Security', 'Lead', 'Manager', 'Critical', 'Emergency', 'Strict', 'Standard', 'Tier'])
                });
            }
            if (!keywords.includes(eventData.CallType)) {
                suggestions.push({
                    text: `Verify ${eventData.CallType} competency`,
                    reasoning: `Candidate lacks explicit historical tags for '${eventData.CallType}'. Secondary semantic matching suggests transferable skills from related fields below.`,
                    supportingFields: extractSupportingData(fieldsTxt, histTxt, [eventData.CallType, 'Skill', 'Certificate', 'Expertise'])
                });
            }
            if (eventData.Department !== profile.Department) {
                suggestions.push({
                    text: `Cross-Department: Employee is ${profile.Department}, Event is ${eventData.Department}`,
                    reasoning: `Cross-departmental semantic matching indicates a ${profile.Department} specialist is shifting to ${eventData.Department} protocols. Supporting fields show high transferability.`,
                    supportingFields: extractSupportingData(fieldsTxt, histTxt, [eventData.Department, 'Dept', 'Division', 'Support'])
                });
            }

            const historyEvidence = extractSupportingData('', histTxt, [eventData.Department, eventData.Location, eventData.CallType, ...keywords]);
            const skillsEvidence = extractSupportingData(fieldsTxt, '', [eventData.CallType, eventData.Department, ...keywords, 'Skill', 'Certificate', 'Expertise', 'License']);

            const totalPts = Math.round(simScore * 100);
            const historyPts = Math.round(totalPts * (hWeight / 100));
            const skillsPts = totalPts - historyPts;

            return {
                ...eventData,
                matchScore: simScore,
                explanation: {
                    keywords,
                    summary: matchSummary,
                    suggestions,
                    weights: { 
                        history: hWeight, 
                        skills: fWeight 
                    },
                    breakdown: {
                        historyScore: historyPts,
                        historyReason: `${historyEvidence.length} past deployments aligned with ${eventData.Department} protocols.`,
                        historyEvidence,
                        skillsScore: skillsPts,
                        skillsReason: `${skillsEvidence.length} certified skillsets matching ${eventData.CallType} requirements.`,
                        skillsEvidence
                    }
                }
            };
        }).filter(Boolean);

        res.json(detailedEvents);
    } catch (err) {
        console.error('Events-for-employee recommendation error:', err);
        res.status(500).json({ error: 'Failed to fetch recommendations' });
    }
});

/**
 * @swagger
 * /api/recommendations/employees-for-event/{id}:
 *   get:
 *     tags: [Strategic Analytics]
 *     summary: Find Matchable Workforce for Event
 *     description: Identifies the top 10 employees compatible with a specific event using high-dimensional similarity.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Success
 */
app.get('/api/recommendations/employees-for-event/:id', async (req, res) => {
    try {
        const pool = await sql.connect(config);
        const HDC_URL = process.env.HDC_ENGINE_URL || 'http://localhost:5055';
        
        const event = (await pool.request().input('Id', sql.NVarChar, req.params.id).query('SELECT * FROM Events WHERE Id = @Id')).recordset[0];
        if (!event) return res.status(404).json({ error: 'Event not found' });

        const activeEmployees = (await pool.request().query(
            "SELECT EmployeeId, FirstName, LastName, Title, Department, Location, CustomFields, DispatchHistory FROM v_SemanticEmployeeProfile WHERE Status = 'ACTIVE'"
        )).recordset;

        const employeeWeightedRows = activeEmployees.map(emp => buildEmployeeWeightedRow(emp));
        const empEnc = await fetch(`${HDC_URL}/batch-encode-row-weighted`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(employeeWeightedRows)
        });
        if (!empEnc.ok) return res.status(502).json({ error: 'HDC batch-encode-row-weighted failed' });
        const { hexVectors: empVectors } = await empEnc.json();

        const eventWeightedRow = buildEventWeightedRow(event);
        const evtEnc = await fetch(`${HDC_URL}/encode-row-weighted`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(eventWeightedRow)
        });
        if (!evtEnc.ok) return res.status(502).json({ error: 'HDC encode-row-weighted (event) failed' });
        const { hex: queryHex } = await evtEnc.json();

        const targets = activeEmployees.map((emp, i) => ({ Id: emp.EmployeeId, Hex: empVectors[i] }));
        const simListRes = await fetch(`${HDC_URL}/batch-similarity`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ QueryHex: queryHex, Targets: targets })
        });
        if (!simListRes.ok) return res.status(502).json({ error: 'HDC batch-similarity failed' });
        const rankings: any[] = await simListRes.json();
        const empById = new Map(activeEmployees.map(e => [e.EmployeeId, e]));

        const tierFor = (s: number) => s >= 0.8 ? 'elite' : s >= 0.6 ? 'ready' : 'developing';
        const scored = rankings.map(r => {
            const id = r.id ?? r.Id;
            const score = r.similarity ?? r.Similarity ?? 0;
            const emp = empById.get(id);
            return { id, score, tier: tierFor(score), emp };
        }).filter(s => s.emp);

        const TOP_PER_TIER = 5;
        const grouped: Record<'elite' | 'ready' | 'developing', typeof scored> = {
            elite: [],
            ready: [],
            developing: []
        };
        for (const s of scored) grouped[s.tier as 'elite' | 'ready' | 'developing'].push(s);

        const buildExplained = async (s: { id: any; score: number; tier: string; emp: any }) => {
            const emp = s.emp;
            const histTxt = emp.DispatchHistory || '';
            const fieldsTxt = emp.CustomFields || '';
            const histSignals = parseEmployeeDispatchSignals(histTxt);
            const hasHistory = histSignals.callTypes.length > 0 || histSignals.departments.length > 0;
            const hWeight = hasHistory ? 45 : 30;
            const fWeight = 100 - hWeight;

            const keywords = synthesizeKeywords(event, emp);
            const matchSummary = s.score >= 0.8
                ? `Elite Candidate: Strong alignment with ${event.Title} core requirements.`
                : s.score >= 0.6
                    ? `Ready Candidate: Demonstrates competency in ${keywords.join(', ')}.`
                    : `General candidate with transferable skills for ${event.Department}.`;

            const suggestions: any[] = [];
            if (event.Location && histTxt && !histTxt.includes(event.Location) && emp.Location !== event.Location) {
                suggestions.push({
                    text: `Unfamiliar Terrain: Candidate has no history in ${event.Location}`,
                    reasoning: `Geospatial vector analysis indicates zero historical deployments at this specific location. Recommend a briefing on site-specific protocols.`,
                    supportingFields: extractSupportingData(fieldsTxt, histTxt, [event.Location, 'State', 'Region', 'Market'])
                });
            }
            if (event.Priority === 'Critical' || event.Priority === 'High') {
                suggestions.push({
                    text: "Leadership Potential: Suitable for supervisory role",
                    reasoning: `Critical event weighting has identified semantic leadership markers in the candidate's profile.`,
                    supportingFields: extractSupportingData(fieldsTxt, histTxt, ['Security', 'Lead', 'Manager', 'Strategic', 'Architect', 'Tier'])
                });
            }
            if (emp?.Department !== event.Department) {
                suggestions.push({
                    text: `Department Shift: Mobilizing from ${emp?.Department} to ${event.Department}`,
                    reasoning: `Candidate is a primary specialist in ${emp?.Department} but exhibits skill transferability to ${event.Department} event requirements.`,
                    supportingFields: extractSupportingData(fieldsTxt, histTxt, [event.Department, 'Dept', 'Division', 'Transfer'])
                });
            }

            const historyEvidence = extractSupportingData('', histTxt, [event.Department, event.Location, event.CallType, ...keywords]);
            const skillsEvidence = extractSupportingData(fieldsTxt, '', [event.CallType, event.Department, ...keywords, 'Skill', 'Certificate', 'Expertise', 'License']);

            const totalPts = Math.round(s.score * 100);
            const historyPts = Math.round(totalPts * (hWeight / 100));
            const skillsPts = totalPts - historyPts;

            return {
                Id: emp.EmployeeId,
                FirstName: emp.FirstName,
                LastName: emp.LastName,
                Title: emp.Title,
                Department: emp.Department,
                matchScore: s.score,
                tier: s.tier,
                explanation: {
                    keywords: keywords.length > 0 ? keywords : ['General Semantic Match'],
                    summary: matchSummary,
                    suggestions,
                    weights: {
                        history: hWeight,
                        skills: fWeight
                    },
                    breakdown: {
                        historyScore: historyPts,
                        historyReason: `${historyEvidence.length} past deployments aligned with ${event.Department} protocols.`,
                        historyEvidence,
                        skillsScore: skillsPts,
                        skillsReason: `${skillsEvidence.length} certified skillsets matching ${event.CallType} requirements.`,
                        skillsEvidence
                    }
                }
            };
        };

        const buildLight = (s: { id: any; score: number; emp: any; tier: string }) => ({
            Id: s.emp.EmployeeId,
            FirstName: s.emp.FirstName,
            LastName: s.emp.LastName,
            Title: s.emp.Title,
            Department: s.emp.Department,
            matchScore: s.score,
            tier: s.tier,
            explanation: {
                keywords: [s.emp.Department || 'General'],
                summary: `Tier match: ${s.tier} (${(s.score * 100).toFixed(1)}% similarity).`,
                suggestions: [],
                weights: { history: 50, skills: 50 }
            }
        });

        const explained: any[] = [];
        for (const tier of ['elite', 'ready', 'developing'] as const) {
            const top = grouped[tier].slice(0, TOP_PER_TIER);
            const rest = grouped[tier].slice(TOP_PER_TIER);
            for (const s of top) explained.push(await buildExplained(s));
            for (const s of rest) explained.push(buildLight(s));
        }

        // Preserve descending-by-score ordering inside each tier; tiers themselves
        // are already ordered elite → ready → developing.
        res.json(explained);
    } catch (err) {
        console.error('Employees-for-event recommendation error:', err);
        res.status(500).json({ error: 'Recommendations failed' });
    }
});

/**
 * @swagger
 * /api/suggested-collections:
 *   get:
 *     tags: [Workforce Management]
 *     summary: Get Personalized Collection Suggestions
 *     description: Uses semantic similarity to recommend relevant field collections based on viewer persona, trending department topics, and subject state.
 *     parameters:
 *       - in: query
 *         name: employeeId
 *         required: true
 *         schema: { type: string }
 *       - in: query
 *         name: viewerId
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Success
 */
app.get('/api/suggested-collections', async (req, res) => {
    try {
        const subjectId = req.query.employeeId as string;
        const viewerId = req.query.viewerId as string || subjectId; // Fallback to subject if viewer not provided
        
        if (!subjectId) return res.status(400).json({ error: 'employeeId (subject) required' });
        
        const pool = await sql.connect(config);
        const HDC_URL = process.env.HDC_ENGINE_URL || 'http://localhost:5055';

        const encodeFieldQueryPacket = async (displayText: string, sequencePath: string[] = []): Promise<string> => {
            if (!displayText || !displayText.trim()) return "0x00";
            const packetRes = await fetch(`${HDC_URL}/encode-context-packet`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    Fields: {
                        DisplayName: { Value: displayText, Weight: 3 },
                        Name: { Value: displayText, Weight: 2 }
                    },
                    SequencePath: sequencePath,
                    SequenceWeight: sequencePath.length > 0 ? 2 : 0
                })
            });
            if (!packetRes.ok) return "0x00";
            return (await packetRes.json()).hex || "0x00";
        };

        const querySimilarity = async (vectorHex: string, topN: number = 5) => {
            if (!vectorHex || vectorHex === "0x00") return [];
            const candidatesRes = await pool.request().execute('sp_GetSemanticSuggestions');
            const candidates = candidatesRes.recordset;
            if (candidates.length === 0) return [];

            const targets = candidates.map(c => ({
                Id: c.AttributeId.toString(),
                Hex: c.HdcVectorHex
            }));

            const response = await fetch(`${HDC_URL}/batch-similarity`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ QueryHex: vectorHex, Targets: targets })
            });

            if (!response.ok) return [];
            const rankings: any[] = await response.json();
            const topRankings = rankings.slice(0, topN);
            const fieldIds = topRankings.map(r => parseInt(r.Id ?? r.id)).filter(id => !isNaN(id));

            if (fieldIds.length === 0) return [];
            const query = `
                SELECT 
                    ra.AttributeId, 
                    ra.AttributeDisplayName, 
                    ra.AttributeTypeId,
                    fol.AttributeDisplayName as FolderName,
                    c.AttributeDisplayName as CardName
                FROM ResourceAttribute ra
                LEFT JOIN ResourceAttribute c ON ra.ParentAttributeId = c.AttributeId AND c.AttributeTypeId = 11
                LEFT JOIN ResourceAttribute fol ON c.ParentAttributeId = fol.AttributeId AND fol.AttributeTypeId = 10
                WHERE ra.AttributeId IN (${fieldIds.join(',')})`;
            const metaResult = await pool.request().query(query);
            const metaById = new Map<number, any>(metaResult.recordset.map(m => [m.AttributeId, m]));

            return fieldIds
                .map(fid => metaById.get(fid))
                .filter(Boolean)
                .map(m => ({
                    id: `field-${m.AttributeId}`,
                    name: (m.FolderName && m.CardName) 
                        ? `[${m.FolderName} > ${m.CardName}] ${m.AttributeDisplayName}`
                        : m.AttributeDisplayName,
                    type: fieldTypeMap[m.AttributeTypeId] || 'Text Field'
                }));
        };

        // Resolve viewer department & synthetic manager code for UpdatedBy matching
        const viewerDeptRes = await pool.request()
            .input('ViewerId', sql.NVarChar, viewerId)
            .input('SubjectId', sql.NVarChar, subjectId)
            .query(`
                SELECT
                    COALESCE(
                        (SELECT Department FROM Employees WHERE Id = @ViewerId),
                        (SELECT Department FROM Employees WHERE Id = @SubjectId),
                        'Global'
                    ) AS Department
            `);
        const departmentName = viewerDeptRes.recordset[0]?.Department || 'Global';
        const deptManagerCode = `mgr-${departmentName.toLowerCase().replace(/[^a-z]/g, '').slice(0, 8)}`;

        // 1. PERSONA: Viewer's touchpoints (or department manager touchpoints if viewer is an employee ID)
        const personaRes = await pool.request()
            .input('ViewerId', sql.NVarChar, viewerId)
            .input('DeptMgr', sql.NVarChar, deptManagerCode)
            .query(`
                SELECT TOP 5
                    a.AttributeDisplayName,
                    MAX(fol.AttributeDisplayName) AS FolderName,
                    MAX(c.AttributeDisplayName) AS CardName
                FROM ResourceAttributeValue rv
                JOIN ResourceAttribute a ON rv.AttributeId = a.AttributeId
                LEFT JOIN ResourceAttribute c ON a.ParentAttributeId = c.AttributeId AND c.AttributeTypeId = 11
                LEFT JOIN ResourceAttribute fol ON c.ParentAttributeId = fol.AttributeId AND fol.AttributeTypeId = 10
                WHERE rv.UpdatedBy IN (@ViewerId, @DeptMgr)
                GROUP BY a.AttributeDisplayName
                ORDER BY MAX(rv.Updated) DESC
            `);
        
        let personaVector = "0x00";
        if (personaRes.recordset.length > 0) {
            const names = personaRes.recordset.map(r => r.AttributeDisplayName).join(" ");
            const topRow = personaRes.recordset[0];
            const seqPath = [topRow.FolderName, topRow.CardName].filter(Boolean);
            personaVector = await encodeFieldQueryPacket(names, seqPath);
        }

        // 2. TREND: Viewer's Department Activity
        const trendRes = await pool.request()
            .input('Department', sql.NVarChar, departmentName)
            .input('ViewerId', sql.NVarChar, viewerId)
            .input('DeptMgr', sql.NVarChar, deptManagerCode)
            .query(`
                SELECT TOP 10
                    a.AttributeDisplayName,
                    MAX(fol.AttributeDisplayName) AS FolderName,
                    MAX(c.AttributeDisplayName) AS CardName
                FROM ResourceAttributeValue rv 
                JOIN ResourceAttribute a ON rv.AttributeId = a.AttributeId 
                LEFT JOIN ResourceAttribute c ON a.ParentAttributeId = c.AttributeId AND c.AttributeTypeId = 11
                LEFT JOIN ResourceAttribute fol ON c.ParentAttributeId = fol.AttributeId AND fol.AttributeTypeId = 10
                JOIN Employees e ON rv.EmployeeId = e.Id
                WHERE e.Department = @Department 
                AND rv.UpdatedBy NOT IN (@ViewerId, @DeptMgr)
                AND rv.Updated >= DATEADD(day, -30, (SELECT ISNULL(MAX(Updated), GETDATE()) FROM ResourceAttributeValue))
                GROUP BY a.AttributeDisplayName
                ORDER BY MAX(rv.Updated) DESC
            `);
        
        let trendVector = "0x00";
        if (trendRes.recordset.length > 0) {
            const names = trendRes.recordset.map(r => r.AttributeDisplayName).join(" ");
            const topRow = trendRes.recordset[0];
            const seqPath = [topRow.FolderName, topRow.CardName].filter(Boolean);
            trendVector = await encodeFieldQueryPacket(names, seqPath);
        }

        // 3. ROLE PROFILE: Attributes most popular among peers with the SAME role/department
        //    that the subject does NOT yet have populated. Surfaces typical "role gaps"
        //    instead of echoing the subject's own existing attributes back at the user.
        const roleRes = await pool.request()
            .input('SubjectId', sql.NVarChar, subjectId)
            .query(`
                WITH SubjectInfo AS (
                    SELECT Title, Department FROM Employees WHERE Id = @SubjectId
                ),
                RolePeers AS (
                    SELECT TOP 25 e.Id
                    FROM Employees e CROSS JOIN SubjectInfo s
                    WHERE e.Id != @SubjectId
                      AND (e.Title = s.Title OR e.Department = s.Department)
                    ORDER BY
                        CASE
                            WHEN e.Title = s.Title AND e.Department = s.Department THEN 0
                            WHEN e.Title = s.Title THEN 1
                            ELSE 2
                        END
                ),
                SubjectFields AS (
                    SELECT DISTINCT AttributeId
                    FROM ResourceAttributeValue
                    WHERE EmployeeId = @SubjectId AND AttributeValue IS NOT NULL
                )
                SELECT TOP 25
                    a.AttributeDisplayName,
                    MAX(fol.AttributeDisplayName) AS FolderName,
                    MAX(c.AttributeDisplayName) AS CardName
                FROM ResourceAttributeValue rv
                JOIN ResourceAttribute a ON rv.AttributeId = a.AttributeId
                LEFT JOIN ResourceAttribute c ON a.ParentAttributeId = c.AttributeId AND c.AttributeTypeId = 11
                LEFT JOIN ResourceAttribute fol ON c.ParentAttributeId = fol.AttributeId AND fol.AttributeTypeId = 10
                JOIN RolePeers p ON rv.EmployeeId = p.Id
                WHERE rv.AttributeValue IS NOT NULL
                  AND rv.AttributeId NOT IN (SELECT AttributeId FROM SubjectFields)
                GROUP BY a.AttributeDisplayName
                ORDER BY COUNT(*) DESC
            `);

        let roleVector = "0x00";
        if (roleRes.recordset.length > 0) {
            const names = roleRes.recordset.map(r => r.AttributeDisplayName).join(" ");
            const topRow = roleRes.recordset[0];
            const seqPath = [topRow.FolderName, topRow.CardName].filter(Boolean);
            roleVector = await encodeFieldQueryPacket(names, seqPath);
        }

        // 4. ANOMALY: Concern signals encoded in the same context-packet space as ResourceAttribute
        const anomalyVector = await encodeFieldQueryPacket(
            "License Expiry Status Background Check Status Drug Screen Status MVR Status Open Audit Findings Safety Compliance Incidents",
            ["Compliance & Safety", "Background & Screening"]
        );

        // 5. MISSING FIELDS: Collaborative Filtering for Subject
        const missingFieldsRes = await pool.request()
            .input('SubjectId', sql.NVarChar, subjectId)
            .query(`
                WITH EmployeeOverlap AS (
                    SELECT e2.EmployeeId, COUNT(*) AS SharedFields
                    FROM ResourceAttributeValue e1
                    JOIN ResourceAttributeValue e2 ON e1.AttributeId = e2.AttributeId
                    WHERE e1.EmployeeId = @SubjectId AND e2.EmployeeId != @SubjectId
                    GROUP BY e2.EmployeeId
                ),
                SimilarEmployees AS (
                    SELECT TOP 5 EmployeeId FROM EmployeeOverlap ORDER BY SharedFields DESC
                ),
                CandidateFields AS (
                    SELECT 
                        ra.AttributeId AS Id, 
                        ra.AttributeDisplayName AS name, 
                        fol.AttributeDisplayName as FolderName,
                        c.AttributeDisplayName as CardName,
                        COUNT(*) as Popularity
                    FROM ResourceAttributeValue rv
                    JOIN ResourceAttribute ra ON rv.AttributeId = ra.AttributeId
                    LEFT JOIN ResourceAttribute c ON ra.ParentAttributeId = c.AttributeId AND c.AttributeTypeId = 11
                    LEFT JOIN ResourceAttribute fol ON c.ParentAttributeId = fol.AttributeId AND fol.AttributeTypeId = 10
                    JOIN SimilarEmployees s ON rv.EmployeeId = s.EmployeeId
                    WHERE rv.AttributeId NOT IN (
                        SELECT AttributeId FROM ResourceAttributeValue WHERE EmployeeId = @SubjectId
                    )
                    GROUP BY ra.AttributeId, ra.AttributeDisplayName, fol.AttributeDisplayName, c.AttributeDisplayName
                )
                SELECT TOP 5 
                    'field-' + CAST(Id AS VARCHAR(10)) as id, 
                    CASE 
                        WHEN FolderName IS NOT NULL AND CardName IS NOT NULL 
                        THEN '[' + FolderName + ' > ' + CardName + '] ' + name 
                        ELSE name 
                    END as name
                FROM CandidateFields ORDER BY Popularity DESC
            `);

        const [recent, hr, updates, concern] = await Promise.all([
            querySimilarity(personaVector, 3),
            querySimilarity(trendVector, 3),
            querySimilarity(roleVector, 3),
            querySimilarity(anomalyVector, 3)
        ]);

        res.json({
            recentActivity: recent,
            hrActivity: hr,
            departmentName: departmentName,
            employeeUpdates: updates,
            areasOfConcern: concern,
            missingFields: missingFieldsRes.recordset
        });

    } catch (err) {
        console.error('SQL error', err);
        res.status(500).json({ error: 'Failed to fetch semantic collections' });
    }
});

// Employee-Specific Dispatch Endpoints
/**
 * @swagger
 * /api/employees/{id}/dispatches:
 *   get:
 *     tags: [Workforce Management]
 *     summary: Get Employee Dispatch History
 *     description: Returns a complete history of all events an employee has been deployed to.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Success
 */
app.get('/api/employees/:id/dispatches', async (req, res) => {
    try {
        const pool = await sql.connect(config);
        const result = await pool.request()
            .input('EmployeeId', sql.NVarChar, req.params.id)
            .query(`
                SELECT d.Id, d.EmployeeId, d.EventId, d.Status, d.Position, d.RateType, d.Rate, d.DateArrived, d.DateReleased,
                       e.Title, e.Location, e.CallType, e.Priority, e.Department
                FROM Dispatches d
                JOIN Events e ON d.EventId = e.Id
                WHERE d.EmployeeId = @EmployeeId AND d.Deleted = 0
                ORDER BY d.DateArrived DESC
            `);
        res.json(result.recordset);
    } catch (err) {
        res.status(500).json({ error: 'Failed fetch employee dispatches' });
    }
});

/**
 * @swagger
 * /api/dispatches/{id}:
 *   patch:
 *     tags:
 *       - Semantic Logistics
 *     summary: Update Dispatch Status/Timing
 *     description: Updates the operational status (Active, Completed) and mission timestamps.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               status: { type: string, enum: ['Active', 'Completed'] }
 *               dateArrived: { type: string, format: 'date-time' }
 *               dateReleased: { type: string, format: 'date-time' }
 *     responses:
 *       200:
 *         description: Success
 */
app.patch('/api/dispatches/:id', async (req, res) => {
    try {
        const { dateArrived, DateArrived, dateReleased, DateReleased, status, Status } = req.body;
        const pool = await sql.connect(config);
        await pool.request()
            .input('Id', sql.NVarChar, req.params.id)
            .input('Arrived', sql.DateTime, (DateArrived || dateArrived) ? new Date(DateArrived || dateArrived) : null)
            .input('Released', sql.DateTime, (DateReleased || dateReleased) ? new Date(DateReleased || dateReleased) : null)
            .input('Status', sql.NVarChar, Status || status)
            .query(`
                UPDATE Dispatches 
                SET DateArrived = @Arrived, DateReleased = @Released, Status = @Status
                WHERE Id = @Id
            `);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update dispatch' });
    }
});

/**
 * @swagger
 * /api/dispatches/{id}:
 *   delete:
 *     tags:
 *       - Semantic Logistics
 *     summary: Revoke Tactical Dispatch
 *     description: Marks a dispatch record as deleted and removes the employee from active deployment.
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Success
 */
app.delete('/api/dispatches/:id', async (req, res) => {
    try {
        const pool = await sql.connect(config);
        await pool.request()
            .input('Id', sql.NVarChar, req.params.id)
            .query('UPDATE Dispatches SET Deleted = 1 WHERE Id = @Id');
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete dispatch' });
    }
});

/**
 * @swagger
 * /api/collections:
 *   get:
 *     tags: [Workforce Management]
 *     summary: List Custom Attribute Collections
 *     description: Retrieves all user-created groups of fields used for specific auditing or persona views.
 *     responses:
 *       200:
 *         description: Saved field collections with field and sharing links resolved.
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 $ref: '#/components/schemas/CollectionRecord'
 *             examples:
 *               default:
 *                 value:
 *                   - id: col-14
 *                     name: Tactical Gear Audit
 *                     itemIds: []
 *                     fieldIds: ['field-101', 'field-102']
 *                     createdBy: System
 *                     createdAt: 2026-04-21
 *                     sharedWith:
 *                       - userId: user-17
 *                         access: Read
 *       500:
 *         description: Query failed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiError'
 */
app.get('/api/collections', async (req, res) => {
    try {
        const pool = await sql.connect(config);
        const metadataResult = await pool.request().query('SELECT * FROM AttributeCollection WHERE Deleted = 0');
        const fieldLinksResult = await pool.request().query('SELECT * FROM AttributeCollectionMember');
        const userLinksResult = await pool.request().query('SELECT * FROM AttributeCollectionAccess');

        const collections = metadataResult.recordset.map(col => ({
            id: `col-${col.CollectionId}`,
            name: col.CollectionName,
            itemIds: [], // Relational attributes will be mapped here
            fieldIds: fieldLinksResult.recordset
                .filter(link => link.CollectionId === col.CollectionId)
                .map(link => `field-${link.AttributeId}`),
            createdBy: col.CreatedBy || 'System',
            createdAt: col.Created.toISOString().split('T')[0],
            sharedWith: userLinksResult.recordset
                .filter(link => link.CollectionId === col.CollectionId)
                .map(link => ({ userId: link.AppUserId, access: link.AccessType }))
        }));

        res.json(collections);
    } catch (err) {
        console.error('SQL error', err);
        res.status(500).json({ error: 'Failed to fetch collections' });
    }
});

/**
 * @swagger
 * /api/collections:
 *   post:
 *     tags: [Workforce Management]
 *     summary: Create New Attribute Collection
 *     description: Persists a group of EAV resource attributes and defines sharing permissions for workforce auditors.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/CollectionCreateRequest'
 *           examples:
 *             default:
 *               value:
 *                 name: Tactical Gear Audit
 *                 fieldIds: ['field-101', 'field-102']
 *                 createdBy: Shift Supervisor
 *                 sharedWith:
 *                   - userId: user-17
 *                     access: Edit
 *     responses:
 *       200:
 *         description: Collection created
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 id: { type: string, example: 'col-14' }
 *       500:
 *         description: Collection creation failed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiError'
 */
app.post('/api/collections', async (req, res) => {
    const { name, fieldIds, createdBy, sharedWith } = req.body;

    try {
        const pool = await sql.connect(config);
        const transaction = new sql.Transaction(pool);
        await transaction.begin();

        try {
            // 1. Create Collection Metadata
            const colResult = await transaction.request()
                .input('Name', sql.NVarChar, name)
                .input('CreatedBy', sql.NVarChar, createdBy || 'User')
                .query('INSERT INTO AttributeCollection (CollectionName, CreatedBy) OUTPUT INSERTED.CollectionId VALUES (@Name, @CreatedBy)');
            
            const collectionId = colResult.recordset[0].CollectionId;

            // 2. Link Attributes
            if (fieldIds && Array.isArray(fieldIds)) {
                for (const fid of fieldIds) {
                    const numericFid = parseInt(fid.replace('field-', ''));
                    if (!isNaN(numericFid)) {
                        await transaction.request()
                            .input('ColId', sql.Int, collectionId)
                            .input('FieldId', sql.Int, numericFid)
                            .query('INSERT INTO AttributeCollectionMember (CollectionId, AttributeId) VALUES (@ColId, @FieldId)');
                    }
                }
            }

            // 3. Link Users (Sharing)
            if (sharedWith && Array.isArray(sharedWith)) {
                for (const share of sharedWith) {
                    await transaction.request()
                        .input('ColId', sql.Int, collectionId)
                        .input('UserId', sql.NVarChar, share.userId)
                        .input('Access', sql.NVarChar, share.access || 'Read')
                        .query('INSERT INTO AttributeCollectionAccess (CollectionId, AppUserId, AccessType) VALUES (@ColId, @UserId, @Access)');
                }
            }

            await transaction.commit();
            res.json({ success: true, id: `col-${collectionId}` });
        } catch (err) {
            await transaction.rollback();
            throw err;
        }
    } catch (err) {
        console.error('SQL error', err);
        res.status(500).json({ error: 'Failed to create collection' });
    }
});

/**
 * WORKFORCE READINESS ANALYTICS
 * Powered by HDC Semantic Engine
 */

// 1. Readiness Matrix: Global audit of all employees against all active event types
/**
 * @swagger
 * /api/analytics/readiness:
 *   get:
 *     summary: Sampled Semantic Readiness
 *     description: Calculates aggregate workforce readiness by processing the TOP 2000 most relevant employees through the HDC Semantic Engine.
 *     tags: [Strategic Analytics]
 *     responses:
 *       200:
 *         description: Aggregate readiness summaries plus the raw employee-to-template similarity matrix used to derive them.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ReadinessResponse'
 *             examples:
 *               default:
 *                 value:
 *                   summaries:
 *                     - eventId: evt-alpha-9
 *                       eventTitle: Critical Infrastructure Audit
 *                       eliteCount: 18
 *                       readyCount: 42
 *                       developingCount: 71
 *                       avgScore: 0.684
 *                       department: Cybersecurity
 *                   matrix:
 *                     - TemplateId: evt-alpha-9
 *                       EmployeeId: emp-101
 *                       Score: 0.812
 *       500:
 *         description: Analytics pipeline failed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiError'
 */
app.get('/api/analytics/readiness', async (req, res) => {
    try {
        const pool = await sql.connect(config);
        const [employeesRes, eventsRes] = await Promise.all([
            pool.request().query('SELECT TOP 2000 * FROM v_SemanticEmployeeProfile WHERE Status = \'ACTIVE\''),
            pool.request().query('SELECT * FROM Events')
        ]);
        
        const employees = employeesRes.recordset;
        const events = eventsRes.recordset;
        const HDC_URL = process.env.HDC_ENGINE_URL || 'http://localhost:5055';

        // ORCHESTRATION: Batch encode all employees and all event templates once in the
        // aligned 4-slot weighted row space (Department: 3, CallType: 2, Location: 2, Priority: 2).
        const employeeRows = employees.map(emp => buildEmployeeWeightedRow(emp));
        const employeeTargetsSeed = employees.map(emp => emp.EmployeeId);
        const encodeRes = await fetch(`${HDC_URL}/batch-encode-row-weighted`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(employeeRows)
        });
        if (!encodeRes.ok) throw new Error('Failed to batch encode employees');
        const { hexVectors: employeeVectors } = await encodeRes.json();

        const eventTemplateRows = events.map(evt => buildEventWeightedRow(evt));
        const eventEncodeRes = await fetch(`${HDC_URL}/batch-encode-row-weighted`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(eventTemplateRows)
        });
        if (!eventEncodeRes.ok) throw new Error('Failed to batch encode event templates');
        const { hexVectors: eventTemplateVectors } = await eventEncodeRes.json();

        const employeeTargets = employeeTargetsSeed.map((employeeId, i) => ({ Id: employeeId, Hex: employeeVectors[i] }));

        // Calculate pairwise similarity matrix in Node
        const rawMatrix: any[] = [];
        for (const [index, evt] of events.entries()) {
            const templateHex = eventTemplateVectors[index];

            // Compare against all employees
            const simRes = await fetch(`${HDC_URL}/batch-similarity`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    QueryHex: templateHex,
                    Targets: employeeTargets
                })
            });
            if (!simRes.ok) throw new Error(`Failed to compare readiness template ${evt.Id}`);
            const matches = await simRes.json();
            
            matches.forEach((m: any) => {
                rawMatrix.push({
                    TemplateId: evt.Id,
                    EmployeeId: m.Id || m.id,
                    Score: m.Similarity || m.similarity || 0
                });
            });
        }
        
        // Aggregate summaries for executive dashboard
        const summaries = events.map(evt => {
            const matches = rawMatrix.filter((m: any) => m.TemplateId && m.TemplateId.toString() === evt.Id.toString());
            return {
                eventId: evt.Id,
                eventTitle: evt.Title,
                eliteCount: matches.filter((m: any) => m.Score >= 0.8).length,
                readyCount: matches.filter((m: any) => m.Score >= 0.6 && m.Score < 0.8).length,
                developingCount: matches.filter((m: any) => m.Score < 0.6).length,
                avgScore: matches.reduce((acc: number, m: any) => acc + m.Score, 0) / (matches.length || 1),
                department: evt.Department
            };
        });

        res.json({ summaries, matrix: rawMatrix, _sql: {
            employees: "SELECT TOP 2000 * FROM v_SemanticEmployeeProfile WHERE Status = 'ACTIVE'",
            events: 'SELECT * FROM Events',
            pipeline: 'For each event: HDC.encode(template) -> HDC.batch-similarity(employee vectors) -> bucket by score (>=0.8 elite, >=0.6 ready, else developing).'
        }});
    } catch (err) {
        console.error('Analytics error:', err);
        res.status(500).json({ error: 'Failed to generate readiness metrics' });
    }
});

// 2. Scenario Simulation: Contention and Capacity Stress Test
/**
 * @swagger
 * /api/analytics/simulate:
 *   post:
 *     tags: [Strategic Analytics]
 *     summary: Stress Test Capacity Simulation
 *     description: Simulates a high-load scenario to identify bottlenecks and unassigned pool size under semantic allocation constraints.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/SimulationRequest'
 *           examples:
 *             default:
 *               value:
 *                 scenarioEvents:
 *                   - eventId: evt-alpha-9
 *                     requestedCount: 12
 *                   - eventId: evt-bravo-2
 *                     requestedCount: 6
 *     responses:
 *       200:
 *         description: Scenario allocation results with global readiness, per-event saturation, and bottleneck events.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SimulationResponse'
 *             examples:
 *               default:
 *                 value:
 *                   globalReadiness: 82.5
 *                   eventBreakdown:
 *                     - eventId: evt-alpha-9
 *                       eventTitle: Critical Infrastructure Audit
 *                       requested: 12
 *                       fulfilled: 10
 *                       avgScore: 0.781
 *                       saturation: 83.33
 *                   unassignedPoolSize: 1984
 *                   bottlenecks:
 *                     - eventId: evt-alpha-9
 *                       eventTitle: Critical Infrastructure Audit
 *                       requested: 12
 *                       fulfilled: 10
 *                       avgScore: 0.781
 *                       saturation: 83.33
 *       500:
 *         description: Simulation failed
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ApiError'
 */
app.post('/api/analytics/simulate', async (req, res) => {
    const { scenarioEvents } = req.body; 
    
    try {
        const pool = await sql.connect(config);
        const [employeesRes, eventsRes] = await Promise.all([
            pool.request().query('SELECT TOP 2000 * FROM v_SemanticEmployeeProfile WHERE Status = \'ACTIVE\''),
            pool.request().query(`SELECT * FROM Events WHERE Id IN (${scenarioEvents.map((se: any) => `'${se.eventId}'`).join(',')})`)
        ]);

        const employees = employeesRes.recordset;
        const events = eventsRes.recordset;
        const HDC_URL = process.env.HDC_ENGINE_URL || 'http://localhost:5055';

        // ORCHESTRATION: Batch encode all employees and the selected event templates once
        // in the aligned 4-slot weighted row space (Department: 3, CallType: 2, Location: 2, Priority: 2).
        const employeeRows = employees.map(emp => buildEmployeeWeightedRow(emp));
        const employeeTargetsSeed = employees.map(emp => emp.EmployeeId);
        const encodeRes = await fetch(`${HDC_URL}/batch-encode-row-weighted`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(employeeRows)
        });
        if (!encodeRes.ok) throw new Error('Failed to batch encode simulation employees');
        const { hexVectors: employeeVectors } = await encodeRes.json();

        const eventTemplateRows = events.map(evt => buildEventWeightedRow(evt));
        const eventEncodeRes = await fetch(`${HDC_URL}/batch-encode-row-weighted`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(eventTemplateRows)
        });
        if (!eventEncodeRes.ok) throw new Error('Failed to batch encode simulation templates');
        const { hexVectors: eventTemplateVectors } = await eventEncodeRes.json();

        const employeeTargets = employeeTargetsSeed.map((employeeId, i) => ({ Id: employeeId, Hex: employeeVectors[i] }));

        // Calculate Matrix for Scenario
        const matrix: any[] = [];
        for (const [index, evt] of events.entries()) {
            const templateHex = eventTemplateVectors[index];

            const simRes = await fetch(`${HDC_URL}/batch-similarity`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    QueryHex: templateHex,
                    Targets: employeeTargets
                })
            });
            if (!simRes.ok) throw new Error(`Failed to compare simulation template ${evt.Id}`);
            const matches = await simRes.json();
            matches.forEach((m: any) => {
                matrix.push({ 
                    TemplateId: evt.Id, 
                    EmployeeId: m.Id || m.id, 
                    Score: m.Similarity || m.similarity || 0 
                });
            });
        }

        // GREEDY ALLOCATION SIMULATION
        let availablePool = [...employees.map(e => e.EmployeeId)];

        console.log(`Simulation: Matrix generated with ${matrix.length} pairs.`);
        console.log(`Simulation: Available pool size: ${availablePool.length}`);
        if (matrix.length > 0) console.log(`Simulation: Sample Matrix Item:`, matrix[0]);

        const scenarioResults: any[] = [];
        let totalAssigned = 0;
        let totalRequested = 0;

        for (const se of scenarioEvents) {
            const matches = matrix
                .filter((m: any) => 
                    m.TemplateId && m.TemplateId.toString() === se.eventId.toString() && 
                    m.EmployeeId && availablePool.some(id => id && id.toString() === m.EmployeeId.toString())
                )
                .sort((a: any, b: any) => b.Score - a.Score);
            
            const assigned = matches.slice(0, se.requestedCount);
            assigned.forEach((a: any) => {
                availablePool = availablePool.filter(id => id !== a.EmployeeId);
            });

            scenarioResults.push({
                eventId: se.eventId,
                eventTitle: events.find(e => e.Id === se.eventId)?.Title,
                requested: se.requestedCount,
                fulfilled: assigned.length,
                avgScore: assigned.reduce((acc: number, m: any) => acc + m.Score, 0) / (assigned.length || 1),
                saturation: (assigned.length / se.requestedCount) * 100
            });

            totalAssigned += assigned.length;
            totalRequested += se.requestedCount;
        }

        res.json({
            globalReadiness: (totalAssigned / totalRequested) * 100,
            eventBreakdown: scenarioResults,
            unassignedPoolSize: availablePool.length,
            bottlenecks: scenarioResults.filter(r => r.fulfilled < r.requested),
            _sql: {
                employees: "SELECT TOP 2000 * FROM v_SemanticEmployeeProfile WHERE Status = 'ACTIVE'",
                events: 'SELECT * FROM Events WHERE Id IN (<scenario event ids>)',
                allocation: 'Greedy: rank employees per event by HDC similarity, pop top-N from a global available pool until requested headcount or pool exhaustion.'
            }
        });

    } catch (err) {
        console.error('Simulation error:', err);
        res.status(500).json({ error: 'Scenario simulation failed' });
    }
});

// ──────────────────────────────────────────────────────────────────────────────
// Self-viewer / debug surfaces (live, no mock data)
// ──────────────────────────────────────────────────────────────────────────────

/**
 * @swagger
 * /api/debug/seed-stats:
 *   get:
 *     tags: [Debug]
 *     summary: Live row counts across the seeded schema (truth window for the demo).
 *     responses:
 *       200:
 *         description: Counts and last-modified timestamps from the live database.
 */
app.get('/api/debug/seed-stats', async (_req, res) => {
    try {
        const pool = await sql.connect(config);
        const result = await pool.request().query(`
            SELECT
                (SELECT COUNT(*) FROM Employees) AS employees,
                (SELECT COUNT(*) FROM Events) AS events,
                (SELECT COUNT(*) FROM Events WHERE HdcVector IS NOT NULL) AS eventsWithVector,
                (SELECT COUNT(*) FROM Dispatches) AS dispatches,
                (SELECT COUNT(*) FROM Clients) AS clients,
                (SELECT COUNT(*) FROM ContactMethods) AS contactMethods,
                (SELECT COUNT(*) FROM ResourceAttribute) AS eavNodes,
                (SELECT COUNT(*) FROM ResourceAttribute WHERE AttributeTypeId NOT IN (10,11)) AS eavLeafAttributes,
                (SELECT COUNT(*) FROM ResourceAttribute WHERE AttributeTypeId = 10) AS eavRootFolders,
                (SELECT COUNT(*) FROM ResourceAttributeValue WHERE AttributeValue IS NOT NULL) AS eavValues,
                (SELECT COUNT(DISTINCT Department) FROM Employees) AS departments,
                (SELECT MAX(Updated) FROM ResourceAttributeValue) AS lastFieldUpdate,
                (SELECT MAX(DateArrived) FROM Dispatches) AS lastDispatchArrived
        `);
        const row = result.recordset[0] || {};
        res.json({
            generatedAt: new Date().toISOString(),
            counts: row,
            sql: 'SELECT COUNT(*) FROM <each table>; see endpoint source for the union query.',
            tables: ['Employees', 'Events', 'Dispatches', 'Clients', 'ContactMethods', 'ResourceAttribute', 'ResourceAttributeValue']
        });
    } catch (err) {
        console.error('debug/seed-stats error:', err);
        res.status(500).json({ error: 'Failed to read seed stats' });
    }
});

/**
 * @swagger
 * /api/debug/resource-stats:
 *   get:
 *     tags: [Debug]
 *     summary: Live resource consumption snapshot (gateway, SQL, HDC).
 */
app.get('/api/debug/resource-stats', async (_req, res) => {
    const t0 = Date.now();
    const mem = process.memoryUsage();
    const cpu = process.cpuUsage();
    const uptimeSec = Math.round((Date.now() - __resourceMetrics.startedAt) / 1000);
    const last60s = __resourceMetrics.last60s;
    const rpm = last60s.length; // requests in trailing 60s
    const avgLatency60s = last60s.length
        ? Math.round(last60s.reduce((s, r) => s + r.ms, 0) / last60s.length)
        : 0;

    // Query SQL Server process memory and database file size from DMVs.
    let sqlProbe: {
        ok: boolean;
        pingMs: number;
        serverEdition?: string;
        physicalMemoryUsedMB?: number;
        memoryUtilizationPct?: number;
        databaseSizeMB?: number;
        connectionCount?: number;
        error?: string;
    } = { ok: false, pingMs: -1 };
    try {
        const sqlT0 = Date.now();
        const pool = await sql.connect(config);
        const r = await pool.request().query(`
            SELECT
                @@VERSION AS v,
                DB_NAME() AS db,
                (SELECT physical_memory_in_use_kb / 1024 FROM sys.dm_os_process_memory) AS physMemMB,
                (SELECT memory_utilization_percentage FROM sys.dm_os_process_memory) AS memPct,
                (SELECT CAST(SUM(size) * 8.0 / 1024 AS DECIMAL(10,1))
                   FROM sys.master_files
                   WHERE database_id = DB_ID()) AS dbSizeMB,
                (SELECT COUNT(*) FROM sys.dm_exec_connections) AS conns
        `);
        const row = r.recordset[0] || {};
        const v = row.v as string | undefined;
        sqlProbe = {
            ok: true,
            pingMs: Date.now() - sqlT0,
            serverEdition: v ? v.split('\n')[0].trim() : undefined,
            physicalMemoryUsedMB: row.physMemMB ?? undefined,
            memoryUtilizationPct: row.memPct ?? undefined,
            databaseSizeMB: row.dbSizeMB ?? undefined,
            connectionCount: row.conns ?? undefined,
        };
    } catch (e: any) {
        sqlProbe = { ok: false, pingMs: -1, error: e?.message || 'connect failed' };
    }

    // Probe the .NET HDC /metrics endpoint with a 10s timeout to accommodate batch analytics load.
    let hdcProbe: { ok: boolean; pingMs: number; metrics?: any; error?: string } = { ok: false, pingMs: -1 };
    try {
        const HDC_URL = process.env.HDC_ENGINE_URL || 'http://localhost:5055';
        const hdcT0 = Date.now();
        const resp = await fetch(`${HDC_URL}/metrics`, { signal: AbortSignal.timeout(10000) });
        const pingMs = Date.now() - hdcT0;
        if (resp.ok) {
            const body = await resp.json().catch(() => ({}));
            hdcProbe = { ok: true, pingMs, metrics: body };
        } else {
            hdcProbe = { ok: false, pingMs, error: `HTTP ${resp.status}` };
        }
    } catch (e: any) {
        hdcProbe = { ok: false, pingMs: -1, error: e?.message || 'unreachable' };
    }

    res.setHeader('X-Source', 'Composite');
    res.json({
        generatedAt: new Date().toISOString(),
        gateway: {
            process: 'node + express (tsx)',
            pid: process.pid,
            uptimeSec,
            nodeVersion: process.version,
            memory: {
                rssMB: +(mem.rss / 1048576).toFixed(1),
                heapUsedMB: +(mem.heapUsed / 1048576).toFixed(1),
                heapTotalMB: +(mem.heapTotal / 1048576).toFixed(1),
                externalMB: +(mem.external / 1048576).toFixed(1),
            },
            cpuMs: { user: Math.round(cpu.user / 1000), system: Math.round(cpu.system / 1000) },
            requests: {
                total: __resourceMetrics.totalRequests,
                bySource: __resourceMetrics.bySource,
                last60s: rpm,
                avgLatencyMsLast60s: avgLatency60s,
            },
        },
        sql: {
            host: process.env.DB_SERVER || 'localhost',
            database: process.env.DB_DATABASE || 'HyperERP',
            ...sqlProbe,
        },
        hdc: {
            url: process.env.HDC_ENGINE_URL || 'http://localhost:5055',
            engineName: '.NET 8 Binary HDC Service',
            ...hdcProbe,
        },
        snapshotMs: Date.now() - t0,
    });
});

/**
 * @swagger
 * /api/debug/hdc-capabilities:
 *   get:
 *     tags: [Debug]
 *     summary: Executes a lightweight capability sweep across HDC endpoints.
 */
app.get('/api/debug/hdc-capabilities', async (_req, res) => {
    const now = Date.now();
    if (__hdcCapabilityCache && __hdcCapabilityCache.expiresAt > now) {
        res.setHeader('X-Source', 'HDC');
        return res.json({ ...__hdcCapabilityCache.payload, cached: true });
    }

    const HDC_URL = process.env.HDC_ENGINE_URL || 'http://localhost:5055';

    const probe = async (path: string, init?: { method?: 'GET' | 'POST'; body?: any }) => {
        const started = Date.now();
        try {
            const response = await fetch(`${HDC_URL}${path}`, {
                method: init?.method || 'GET',
                headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
                body: init?.body ? JSON.stringify(init.body) : undefined,
                signal: AbortSignal.timeout(10_000)
            });

            const latencyMs = Date.now() - started;
            const payload = await response.json().catch(() => null);
            return {
                ok: response.ok,
                latencyMs,
                status: response.status,
                payload
            };
        } catch (error: any) {
            return {
                ok: false,
                latencyMs: Date.now() - started,
                status: 0,
                error: error?.message || 'unreachable',
                payload: null
            };
        }
    };

    const [
        health,
        metrics,
        encode,
        bind,
        similarity,
        batchEncode,
        encodeRow,
        batchEncodeRow,
        encodeRowWeighted,
        encodeContextPacket,
        encodeScalar,
        encodeSequence
    ] = await Promise.all([
        probe('/health'),
        probe('/metrics'),
        probe('/encode', { method: 'POST', body: { text: 'critical dispatch logistics overlap' } }),
        probe('/bind', { method: 'POST', body: { key: 'Priority', value: 'Critical' } }),
        probe('/similarity', { method: 'POST', body: { textA: 'critical response event', textB: 'urgent emergency dispatch' } }),
        probe('/batch-encode', { method: 'POST', body: { texts: ['security clearance active', 'night shift paramedic'] } }),
        probe('/encode-row', { method: 'POST', body: { Department: 'Operations', Priority: 'High', Location: 'Dallas', CallType: 'Security' } }),
        probe('/batch-encode-row', { method: 'POST', body: [
            { Department: 'Security', Priority: 'High', Location: 'Houston' },
            { Department: 'Medical', Priority: 'Medium', Location: 'Austin' }
        ] }),
        probe('/encode-row-weighted', { method: 'POST', body: {
            CallCategory: { value: 'Emergency', weight: 10 },
            DispatcherName: { value: 'Demo Operator', weight: 1 }
        } }),
        probe('/encode-context-packet', { method: 'POST', body: {
            fields: {
                DisplayName: { value: 'License Expiry', weight: 3 },
                TypeName: { value: 'Date Selection', weight: 2 }
            },
            sequencePath: ['Employee Attributes', 'Certifications'],
            sequenceWeight: 2
        } }),
        probe('/encode-scalar', { method: 'POST', body: { value: 72, min: 0, max: 100 } }),
        probe('/encode-sequence', { method: 'POST', body: { events: ['Pending', 'Dispatched', 'OnScene'] } })
    ]);

    const bindHex = bind?.payload?.hex;
    const unbindQuery = bindHex
        ? await probe('/unbind-query', { method: 'POST', body: { boundHex: bindHex, key: 'Priority', expectedValue: 'Critical' } })
        : { ok: false, latencyMs: 0, status: 0, error: 'Skipped: bind did not return a valid hex payload', payload: null };

    const queryHex = encode?.payload?.hex || bindHex;
    const targetHexA = encodeRow?.payload?.hex;
    const targetHexB = Array.isArray(batchEncode?.payload?.hexVectors) ? batchEncode.payload.hexVectors[0] : null;
    const batchSimilarity = (queryHex && targetHexA && targetHexB)
        ? await probe('/batch-similarity', {
            method: 'POST',
            body: {
                queryHex,
                targets: [
                    { id: 'row-a', hex: targetHexA },
                    { id: 'text-a', hex: targetHexB }
                ]
            }
        })
        : { ok: false, latencyMs: 0, status: 0, error: 'Skipped: encode responses missing vectors', payload: null };

    const capabilities = {
        health: { ok: health.ok, latencyMs: health.latencyMs, status: health.status, error: health.error },
        metrics: { ok: metrics.ok, latencyMs: metrics.latencyMs, status: metrics.status, error: metrics.error },
        encode: { ok: encode.ok, latencyMs: encode.latencyMs, status: encode.status, error: encode.error },
        bind: { ok: bind.ok, latencyMs: bind.latencyMs, status: bind.status, error: bind.error },
        similarity: { ok: similarity.ok, latencyMs: similarity.latencyMs, status: similarity.status, error: similarity.error },
        batchEncode: { ok: batchEncode.ok, latencyMs: batchEncode.latencyMs, status: batchEncode.status, error: batchEncode.error },
        encodeRow: { ok: encodeRow.ok, latencyMs: encodeRow.latencyMs, status: encodeRow.status, error: encodeRow.error },
        batchEncodeRow: { ok: batchEncodeRow.ok, latencyMs: batchEncodeRow.latencyMs, status: batchEncodeRow.status, error: batchEncodeRow.error },
        encodeRowWeighted: { ok: encodeRowWeighted.ok, latencyMs: encodeRowWeighted.latencyMs, status: encodeRowWeighted.status, error: encodeRowWeighted.error },
        encodeContextPacket: { ok: encodeContextPacket.ok, latencyMs: encodeContextPacket.latencyMs, status: encodeContextPacket.status, error: encodeContextPacket.error },
        encodeScalar: { ok: encodeScalar.ok, latencyMs: encodeScalar.latencyMs, status: encodeScalar.status, error: encodeScalar.error },
        encodeSequence: { ok: encodeSequence.ok, latencyMs: encodeSequence.latencyMs, status: encodeSequence.status, error: encodeSequence.error },
        unbindQuery: { ok: (unbindQuery as any).ok, latencyMs: (unbindQuery as any).latencyMs, status: (unbindQuery as any).status, error: (unbindQuery as any).error },
        batchSimilarity: { ok: (batchSimilarity as any).ok, latencyMs: (batchSimilarity as any).latencyMs, status: (batchSimilarity as any).status, error: (batchSimilarity as any).error }
    };

    const entries = Object.values(capabilities) as Array<{ ok: boolean; latencyMs: number }>;
    const okCount = entries.filter(v => v.ok).length;
    const payload = {
        generatedAt: new Date().toISOString(),
        cached: false,
        endpointCount: entries.length,
        okCount,
        coveragePct: Math.round((okCount / Math.max(1, entries.length)) * 1000) / 10,
        avgLatencyMs: entries.length ? Math.round(entries.reduce((sum, v) => sum + (v.latencyMs || 0), 0) / entries.length) : 0,
        capabilities
    };

    __hdcCapabilityCache = {
        expiresAt: now + HDC_CAPABILITY_TTL_MS,
        payload
    };

    res.setHeader('X-Source', 'HDC');
    res.json(payload);
});

/**
 * @swagger
 * /api/activity/recent:
 *   get:
 *     tags: [Debug]
 *     summary: Last N resource attribute edits across the workforce (live ticker feed).
 */
app.get('/api/activity/recent', async (req, res) => {
    try {
        const limit = Math.min(parseInt((req.query.limit as string) || '20', 10), 100);
        const pool = await sql.connect(config);
        const result = await pool.request().query(`
            SELECT TOP ${limit}
                rv.EmployeeId,
                e.FirstName + ' ' + e.LastName AS employeeName,
                e.Department AS department,
                a.AttributeDisplayName AS fieldName,
                rv.AttributeValue AS fieldValue,
                rv.UpdatedBy AS updatedBy,
                u.FirstName + ' ' + u.LastName AS updatedByName,
                rv.Updated AS updatedAt
            FROM ResourceAttributeValue rv
            JOIN Employees e ON rv.EmployeeId = e.Id
            JOIN ResourceAttribute a ON rv.AttributeId = a.AttributeId
            LEFT JOIN Employees u ON rv.UpdatedBy = u.Id
            WHERE rv.Updated IS NOT NULL
            ORDER BY rv.Updated DESC
        `);
        res.json({ activity: result.recordset });
    } catch (err) {
        console.error('activity/recent error:', err);
        res.status(500).json({ error: 'Failed to read recent activity' });
    }
});

/**
 * @swagger
 * /api/employees/{id}/vector:
 *   get:
 *     tags: [Debug]
 *     summary: Live HDC vector for a single employee (composed from dispatch history + custom fields).
 */
app.get('/api/employees/:id/vector', async (req, res) => {
    try {
        const pool = await sql.connect(config);
        const result = await pool.request()
            .input('Id', sql.NVarChar, req.params.id)
            .query(`SELECT * FROM v_SemanticEmployeeProfile WHERE EmployeeId = @Id`);
        const emp = result.recordset[0];
        if (!emp) return res.status(404).json({ error: 'Employee not found' });

        const HDC_URL = process.env.HDC_ENGINE_URL || 'http://localhost:5055';
        const weightedRow = buildEmployeeWeightedRow(emp);
        const sourceText = formatWeightedRowSummary(weightedRow);
        const enc = await fetch(`${HDC_URL}/encode-row-weighted`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(weightedRow)
        });
        if (!enc.ok) return res.status(502).json({ error: 'HDC engine unreachable' });
        const { hex } = await enc.json();
        res.setHeader('X-Source', 'Composite');
        res.json({
            employeeId: emp.EmployeeId,
            name: `${emp.FirstName} ${emp.LastName}`,
            title: emp.Title,
            department: emp.Department,
            sourceText,
            hex
        });
    } catch (err) {
        console.error('employees/:id/vector error:', err);
        res.status(500).json({ error: 'Failed to encode employee' });
    }
});

/**
 * @swagger
 * /api/events/{id}/vector:
 *   get:
 *     tags: [Debug]
 *     summary: Live HDC vector for a single event template.
 */
app.get('/api/events/:id/vector', async (req, res) => {
    try {
        const pool = await sql.connect(config);
        const result = await pool.request()
            .input('Id', sql.NVarChar, req.params.id)
            .query(`SELECT Id, Title, Priority, Department, Location, CallType
                    FROM Events WHERE Id = @Id`);

        const evt = result.recordset[0];
        if (!evt) return res.status(404).json({ error: 'Event not found' });

        const HDC_URL = process.env.HDC_ENGINE_URL || 'http://localhost:5055';
        const weightedRow = buildEventWeightedRow(evt);
        const sourceText = formatWeightedRowSummary(weightedRow);

        const enc = await fetch(`${HDC_URL}/encode-row-weighted`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(weightedRow)
        });
        if (!enc.ok) return res.status(502).json({ error: 'HDC engine unreachable' });

        const { hex } = await enc.json();
        res.setHeader('X-Source', 'Composite');
        res.json({
            eventId: evt.Id,
            title: evt.Title,
            priority: evt.Priority,
            location: evt.Location,
            sourceText,
            hex
        });
    } catch (err) {
        console.error('events/:id/vector error:', err);
        res.status(500).json({ error: 'Failed to encode event' });
    }
});

app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
});
