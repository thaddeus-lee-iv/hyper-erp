export interface DemoStep {
    id: string;
    phase: string;
    narration: string;
    speakerNotes?: string;
    targetSelector: string;
    /** Optional selector to smoothly shift the spotlight to after a click action completes */
    focusAfterClick?: string;
    /** Delay in ms (at 1x speed) before executing a click action so the viewer sees the target highlighted first */
    clickDelayMs?: number;
    tab?: 'dashboard' | 'directory' | 'dispatch' | 'events' | 'analytics';
    subtab?: 'fields' | 'dispatches' | 'recommendations';
    action?: 'click' | 'type' | 'scroll' | 'wait' | 'nav' | 'openLiveChat';
    actionValue?: string;
    duration: number;
}

export const DEMO_SCRIPT: DemoStep[] = [
    // --- PART 0: EXECUTIVE OVERVIEW ---
    {
        id: 'p0-1',
        phase: 'Part 0: Executive Overview',
        narration: "Welcome to HyperERP. The dashboard pulls live totals from SQL Server: active personnel across our 144-worker roster, open dispatches, and department readiness.",
        speakerNotes: "Introduce the live SQL dashboard metrics.",
        targetSelector: '[data-demo="dashboard-root"]',
        tab: 'dashboard',
        action: 'wait',
        duration: 8500
    },

    // --- PART 1: THE PROBLEM WITH CUSTOM FIELDS ---
    {
        id: 'p1-1',
        phase: 'Part 1: The Custom Fields Problem',
        narration: "Enterprise HR profiles often collect hundreds of custom fields over time. Opening the Employees directory shows how we keep those profiles readable.",
        speakerNotes: "Click the Employees tab in the left navigation, then frame the directory.",
        targetSelector: '[data-demo="nav-employees"]',
        focusAfterClick: '[data-demo="folder-tree"]',
        clickDelayMs: 1100,
        tab: 'directory',
        subtab: 'fields',
        action: 'click',
        duration: 7500
    },
    {
        id: 'p1-2',
        phase: 'Part 1: The Custom Fields Problem',
        narration: "Rather than digging through nested folders and blank inputs, you can filter the field tree from the search bar or let the view prune empty fields automatically.",
        speakerNotes: "Point out the search bar in the Custom Fields Explorer.",
        targetSelector: '[data-demo="global-search"]',
        tab: 'directory',
        subtab: 'fields',
        action: 'wait',
        duration: 8000
    },
    {
        id: 'p1-3',
        phase: 'Part 1: The Custom Fields Problem',
        narration: "By default, the explorer hides every unpopulated custom field. You only see cards that hold a value for this employee.",
        speakerNotes: "Scroll the pruned card grid in the Custom Fields Explorer.",
        targetSelector: '[data-demo="field-cards-grid"]',
        tab: 'directory',
        subtab: 'fields',
        action: 'scroll',
        actionValue: '+180',
        duration: 7500
    },
    {
        id: 'p1-3b',
        phase: 'Part 1: The Custom Fields Problem',
        narration: "Turning on Show Empty Fields brings the unpopulated schema slots back into the grid.",
        speakerNotes: "Click the Show Empty Fields toggle, then frame the card grid.",
        targetSelector: '[data-demo="show-empty-toggle"]',
        focusAfterClick: '[data-demo="field-cards-grid"]',
        clickDelayMs: 1100,
        tab: 'directory',
        subtab: 'fields',
        action: 'click',
        duration: 6500
    },
    {
        id: 'p1-3c',
        phase: 'Part 1: The Custom Fields Problem',
        narration: "Those dashed Not Set cards are the empty fields that clutter standard HR screens. Without pruning, you have to scroll past dozens of blank inputs to find one real value.",
        speakerNotes: "Scroll the main card grid filled with Not Set dashed cards.",
        targetSelector: '[data-demo="field-cards-grid"]',
        tab: 'directory',
        subtab: 'fields',
        action: 'scroll',
        actionValue: '+280',
        duration: 8500
    },
    {
        id: 'p1-4',
        phase: 'Part 1: The Custom Fields Problem',
        narration: "Turning Show Empty Fields back off returns the view to populated fields only.",
        speakerNotes: "Click the toggle again to hide empty fields.",
        targetSelector: '[data-demo="show-empty-toggle"]',
        focusAfterClick: '[data-demo="field-cards-grid"]',
        clickDelayMs: 1000,
        tab: 'directory',
        subtab: 'fields',
        action: 'click',
        duration: 6000
    },

    // --- PART 2: FLEXIBLE DATA ARCHITECTURE ---
    {
        id: 'p2-1',
        phase: 'Part 2: Flexible Data Architecture',
        narration: "SQL Server stores these fields in a self-referencing Entity-Attribute-Value table. Clients can add folders, cards, and custom fields without running schema migrations.",
        speakerNotes: "Highlight the folder tree structure.",
        targetSelector: '[data-demo="folder-tree"]',
        tab: 'directory',
        subtab: 'fields',
        action: 'wait',
        duration: 8500
    },
    {
        id: 'p2-2',
        phase: 'Part 2: Flexible Data Architecture',
        narration: "Some fields are manual, while others are calculated or synced from external systems. Clicking any manual card edits its value inline and writes straight to SQL.",
        speakerNotes: "Show the field cards on the right.",
        targetSelector: '[data-demo="field-cards-grid"]',
        tab: 'directory',
        subtab: 'fields',
        action: 'wait',
        duration: 8000
    },

    // --- PART 3: SMART COLLECTIONS & SEMANTIC SUGGESTIONS ---
    {
        id: 'p3-1',
        phase: 'Part 3: Smart Collections',
        narration: "Above the folder tree, the gateway builds five Suggested Collections based on who is signed in and which employee profile is open.",
        speakerNotes: "Highlight the Suggested Collections section in the sidebar.",
        targetSelector: '[data-demo="suggested-collections"]',
        tab: 'directory',
        subtab: 'fields',
        action: 'wait',
        duration: 8000
    },
    {
        id: 'p3-2',
        phase: 'Part 3: Smart Collections',
        narration: "Your Activity takes the last five fields you edited, encodes their folder and card path into an 8,192-bit vector, and surfaces the three closest fields in the catalogue.",
        speakerNotes: "Click on the Your Activity suggested collection, then show the filtered cards.",
        targetSelector: '[data-demo="collection-your-activity"]',
        focusAfterClick: '[data-demo="field-cards-grid"]',
        clickDelayMs: 1200,
        tab: 'directory',
        subtab: 'fields',
        action: 'click',
        duration: 8500
    },
    {
        id: 'p3-3',
        phase: 'Part 3: Smart Collections',
        narration: "Subject Missing Fields compares this employee against the five peers with the highest field overlap to surface common fields that were left blank.",
        speakerNotes: "Click on the Subject Missing Fields collection, then show the missing field cards.",
        targetSelector: '[data-demo="collection-missing-fields"]',
        focusAfterClick: '[data-demo="field-cards-grid"]',
        clickDelayMs: 1200,
        tab: 'directory',
        subtab: 'fields',
        action: 'click',
        duration: 8500
    },

    // --- PART 4: CAREER REPORTS & EMPLOYEE RECOMMENDATIONS ---
    {
        id: 'p4-1',
        phase: 'Part 4: Employee Recommendations',
        narration: "When you need to share an employee's qualifications with a client, click Generate Career Report to open a formatted dossier.",
        speakerNotes: "Highlight Generate Career Report, click it, and frame the opened dossier modal.",
        targetSelector: '[data-demo="generate-career-report-btn"]',
        focusAfterClick: '[data-demo="career-report-modal"]',
        clickDelayMs: 1200,
        tab: 'directory',
        subtab: 'fields',
        action: 'click',
        duration: 7500
    },
    {
        id: 'p4-1b',
        phase: 'Part 4: Employee Recommendations',
        narration: "The dossier combines dispatch KPIs, top HDC event affinities, deployment history, and verified credentials, while automatically redacting Social Security numbers, banking, and medical fields.",
        speakerNotes: "Point out the PII redaction banner, KPI summary strip, and Download PDF button.",
        targetSelector: '[data-demo="career-report-modal"]',
        tab: 'directory',
        subtab: 'fields',
        action: 'wait',
        duration: 9500
    },
    {
        id: 'p4-1c',
        phase: 'Part 4: Employee Recommendations',
        narration: "Closing the dossier brings us back to the employee header.",
        speakerNotes: "Highlight the close button, click it, and return to the employee subtabs.",
        targetSelector: '[data-demo="career-report-close"]',
        focusAfterClick: '[data-demo="subtab-recommendations"]',
        clickDelayMs: 1000,
        tab: 'directory',
        subtab: 'fields',
        action: 'click',
        duration: 5000
    },
    {
        id: 'p4-2',
        phase: 'Part 4: Employee Recommendations',
        narration: "Opening the Semantic Recommendations tab ranks active events that fit this employee's background.",
        speakerNotes: "Click the Semantic Recommendations sub-tab and frame the top recommendation card.",
        targetSelector: '[data-demo="subtab-recommendations"]',
        focusAfterClick: '[data-demo="recommendation-card-0"]',
        clickDelayMs: 1000,
        tab: 'directory',
        subtab: 'recommendations',
        action: 'click',
        duration: 7000
    },
    {
        id: 'p4-3',
        phase: 'Part 4: Employee Recommendations',
        narration: "The .NET 8 HDC service encodes the employee profile and each active event into aligned 4-slot weighted 8,192-bit vectors and ranks them by Hamming similarity.",
        speakerNotes: "Highlight the first recommendation card.",
        targetSelector: '[data-demo="recommendation-card-0"]',
        tab: 'directory',
        subtab: 'recommendations',
        action: 'wait',
        duration: 9000
    },
    {
        id: 'p4-4',
        phase: 'Part 4: Employee Recommendations',
        narration: "Clicking Explain Why opens the score breakdown, showing how many points came from past dispatch history versus verified custom-field skills.",
        speakerNotes: "Click the Explain Why button and frame the expanded recommendation card.",
        targetSelector: '[data-demo="explain-btn-0"]',
        focusAfterClick: '[data-demo="recommendation-card-0"]',
        clickDelayMs: 1100,
        tab: 'directory',
        subtab: 'recommendations',
        action: 'click',
        duration: 8500
    },

    // --- PART 5: MANAGING SEMANTIC EVENTS ---
    {
        id: 'p5-1',
        phase: 'Part 5: Semantic Events',
        narration: "When you start from an open event and need to staff a team, open the Events Manager.",
        speakerNotes: "Click the Events tab in the sidebar, then frame the event creation form.",
        targetSelector: '[data-demo="nav-events"]',
        focusAfterClick: '[data-demo="event-form"]',
        clickDelayMs: 1000,
        tab: 'events',
        action: 'click',
        duration: 6500
    },
    {
        id: 'p5-2',
        phase: 'Part 5: Semantic Events',
        narration: "Saving a new event encodes its department, call type, location, and priority into a 1,024-byte vector in SQL Server.",
        speakerNotes: "Highlight the Create Semantic Event form.",
        targetSelector: '[data-demo="event-form"]',
        tab: 'events',
        action: 'wait',
        duration: 8500
    },
    {
        id: 'p5-3',
        phase: 'Part 5: Semantic Events',
        narration: "Selecting an event card opens its details and candidate matching panel.",
        speakerNotes: "Click the first event card in the list.",
        targetSelector: '[data-demo="event-card-0"]',
        focusAfterClick: '[data-demo="event-card-0"]',
        clickDelayMs: 1000,
        tab: 'events',
        action: 'click',
        duration: 6000
    },

    // --- PART 6: EVENT-TO-EMPLOYEE MATCHING & DISPATCH ---
    {
        id: 'p6-1',
        phase: 'Part 6: Event-to-Employee Matching',
        narration: "Clicking Semantic Recommendations scores the active employee pool against this event's vector.",
        speakerNotes: "Click Semantic Recommendations inside the expanded event, then frame the top candidate.",
        targetSelector: '[data-demo="event-recommendations-btn"]',
        focusAfterClick: '[data-demo="recommendation-card-0"]',
        clickDelayMs: 1000,
        tab: 'events',
        action: 'click',
        duration: 7500
    },
    {
        id: 'p6-2',
        phase: 'Part 6: Event-to-Employee Matching',
        narration: "Clicking Explain Why on the top candidate shows their experience versus skills split and the database fields that matched.",
        speakerNotes: "Click Explain Why on the top recommended employee card.",
        targetSelector: '[data-demo="explain-btn-0"]',
        focusAfterClick: '[data-demo="recommendation-card-0"]',
        clickDelayMs: 1000,
        tab: 'events',
        action: 'click',
        duration: 8000
    },
    {
        id: 'p6-3',
        phase: 'Part 6: Event-to-Employee Matching',
        narration: "You can inspect the exact licenses, specialties, and past dispatches behind the score, then click Request Dispatch to assign the specialist.",
        speakerNotes: "Highlight the expanded candidate card.",
        targetSelector: '[data-demo="recommendation-card-0"]',
        tab: 'events',
        action: 'wait',
        duration: 8000
    },
    {
        id: 'p6-4',
        phase: 'Part 6: Event-to-Employee Matching',
        narration: "Assigned personnel appear in the Dispatch Manager, where coordinators track check-ins, arrival times, and release dates.",
        speakerNotes: "Click the Dispatch tab in the sidebar, then frame the dispatch list.",
        targetSelector: '[data-demo="nav-dispatch"]',
        focusAfterClick: '[data-demo="dispatch-list"]',
        clickDelayMs: 1000,
        tab: 'dispatch',
        action: 'click',
        duration: 7500
    },
    {
        id: 'p6-5',
        phase: 'Part 6: Event-to-Employee Matching',
        narration: "Completed dispatches join into the employee's semantic profile view, updating their experience vector for future event rankings.",
        speakerNotes: "Highlight the active dispatch list.",
        targetSelector: '[data-demo="dispatch-list"]',
        tab: 'dispatch',
        action: 'wait',
        duration: 8000
    },

    // --- PART 7: WORKFORCE READINESS & STRESS TESTING ---
    {
        id: 'p7-1',
        phase: 'Part 7: Workforce Analytics',
        narration: "Workforce Readiness Analytics aggregates capability scores across the active pool.",
        speakerNotes: "Click the Analytics tab in the sidebar, then frame the analytics overview.",
        targetSelector: '[data-demo="nav-analytics"]',
        focusAfterClick: '[data-demo="analytics-root"]',
        clickDelayMs: 1000,
        tab: 'analytics',
        action: 'click',
        duration: 6500
    },
    {
        id: 'p7-2',
        phase: 'Part 7: Workforce Analytics',
        narration: "The gateway samples active profiles from SQL Server and runs batch Hamming comparisons in the .NET 8 service to calculate fleet affinity.",
        speakerNotes: "Show the Workforce Analytics overview.",
        targetSelector: '[data-demo="analytics-root"]',
        tab: 'analytics',
        action: 'wait',
        duration: 8500
    },
    {
        id: 'p7-3',
        phase: 'Part 7: Workforce Analytics',
        narration: "Capability Coverage groups personnel into Elite, Ready, and Developing tiers for each event template so you can spot bench depth at a glance.",
        speakerNotes: "Highlight the Capability Coverage section.",
        targetSelector: '[data-demo="analytics-coverage"]',
        tab: 'analytics',
        action: 'wait',
        duration: 8500
    },
    {
        id: 'p7-3b',
        phase: 'Part 7: Workforce Analytics',
        narration: "Clicking Expand Detail loads the ranked candidates inside each readiness tier.",
        speakerNotes: "Click Expand Detail on the first Capability Coverage card.",
        targetSelector: '[data-demo="analytics-expand-coverage"]',
        focusAfterClick: '[data-demo="analytics-coverage"]',
        clickDelayMs: 1000,
        tab: 'analytics',
        action: 'click',
        duration: 7500
    },
    {
        id: 'p7-4',
        phase: 'Part 7: Workforce Analytics',
        narration: "On the right, the Scenario Simulator models concurrent events to test whether the active roster can staff multiple surges at the same time.",
        speakerNotes: "Highlight the Scenario Simulator.",
        targetSelector: '[data-demo="analytics-simulator"]',
        tab: 'analytics',
        action: 'wait',
        duration: 8000
    },
    {
        id: 'p7-5',
        phase: 'Part 7: Workforce Analytics',
        narration: "Clicking Run Stress Test assigns top-scoring personnel to each event in turn and removes them from the available pool, highlighting any unfulfilled positions.",
        speakerNotes: "Click the Run Stress Test button, then frame the simulator results.",
        targetSelector: '[data-demo="analytics-run-sim"]',
        focusAfterClick: '[data-demo="analytics-simulator"]',
        clickDelayMs: 1100,
        tab: 'analytics',
        action: 'click',
        duration: 8500
    },

    // --- PART 8: DEEP DIVE: SEMANTIC SUGGESTIONS & RECOMMENDATIONS ---
    {
        id: 'p8-0',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Returning to the Employees tab, we can inspect how each of the five Suggested Collections and vector comparisons is computed.",
        speakerNotes: "Navigate back to the Employees directory for the semantic deep dive.",
        targetSelector: '[data-demo="nav-employees"]',
        focusAfterClick: '[data-demo="suggested-collections"]',
        clickDelayMs: 1000,
        tab: 'directory',
        subtab: 'fields',
        action: 'click',
        duration: 7000
    },
    {
        id: 'p8-1',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Four of the five Suggested Collections encode Folder, Card, and Field paths into 8,192-bit context-packet vectors and rank the 269 catalogue fields by Hamming distance. The fifth uses a SQL peer-overlap query.",
        speakerNotes: "Focus the Suggested Collections header in the sidebar.",
        targetSelector: '[data-demo="suggested-collections"]',
        tab: 'directory',
        subtab: 'fields',
        action: 'wait',
        duration: 10000
    },
    {
        id: 'p8-2',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Your Activity queries the last five distinct fields you edited, encodes their folder and card context packet, and returns the three closest catalogue fields.",
        speakerNotes: "Click Your Activity to filter the explorer to the viewer's persona matches.",
        targetSelector: '[data-demo="collection-your-activity"]',
        focusAfterClick: '[data-demo="field-cards-grid"]',
        clickDelayMs: 1200,
        tab: 'directory',
        subtab: 'fields',
        action: 'click',
        duration: 9000
    },
    {
        id: 'p8-3',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Department Activity pulls up to 10 fields edited in the last 30 days by other members of your department and encodes them into a single context packet.",
        speakerNotes: "Click Department Activity to show team-wide trending fields.",
        targetSelector: '[data-demo="collection-dept-activity"]',
        focusAfterClick: '[data-demo="field-cards-grid"]',
        clickDelayMs: 1200,
        tab: 'directory',
        subtab: 'fields',
        action: 'click',
        duration: 9000
    },
    {
        id: 'p8-4',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Role Profile checks up to 25 peers who share this employee's Title or Department, gathers the fields those peers have populated that are blank here, and ranks the three closest catalogue matches.",
        speakerNotes: "Click Role Profile to show role-typical fields the subject is missing.",
        targetSelector: '[data-demo="collection-sem-3"]',
        focusAfterClick: '[data-demo="field-cards-grid"]',
        clickDelayMs: 1200,
        tab: 'directory',
        subtab: 'fields',
        action: 'click',
        duration: 10000
    },
    {
        id: 'p8-5',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Areas of Concern encodes a Compliance and Safety context packet covering license expiry, background checks, drug screening, and MVR status to surface critical risk fields.",
        speakerNotes: "Click Areas of Concern to show compliance and risk-related fields.",
        targetSelector: '[data-demo="collection-sem-4"]',
        focusAfterClick: '[data-demo="field-cards-grid"]',
        clickDelayMs: 1200,
        tab: 'directory',
        subtab: 'fields',
        action: 'click',
        duration: 10000
    },
    {
        id: 'p8-6',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Subject Missing Fields runs purely in SQL: it finds the five employees with the highest count of shared populated fields and lists the fields they have filled in that this employee is missing.",
        speakerNotes: "Click Subject Missing Fields to show the SQL collaborative-filtering gap list.",
        targetSelector: '[data-demo="collection-missing-fields"]',
        focusAfterClick: '[data-demo="field-cards-grid"]',
        clickDelayMs: 1200,
        tab: 'directory',
        subtab: 'fields',
        action: 'click',
        duration: 10000
    },
    {
        id: 'p8-7',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Clicking the active collection again clears the filter, and clicking Why on any bucket opens the plain-language explanation inline.",
        speakerNotes: "Click Subject Missing Fields again to clear the collection filter.",
        targetSelector: '[data-demo="collection-missing-fields"]',
        focusAfterClick: '[data-demo="suggested-collections"]',
        clickDelayMs: 1100,
        tab: 'directory',
        subtab: 'fields',
        action: 'click',
        duration: 7500
    },
    {
        id: 'p8-8',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Switching back to Semantic Recommendations on the employee profile, we can compare two event hypervectors side by side.",
        speakerNotes: "Switch to the Semantic Recommendations sub-tab.",
        targetSelector: '[data-demo="subtab-recommendations"]',
        focusAfterClick: '[data-demo="recommendation-card-0"]',
        clickDelayMs: 1000,
        tab: 'directory',
        subtab: 'recommendations',
        action: 'click',
        duration: 7500
    },
    {
        id: 'p8-8a',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Click Compare on the first recommended event card to add it to the comparison bar.",
        speakerNotes: "Click Compare on the first recommended event card.",
        targetSelector: '[data-demo="employee-compare-toggle-0"]',
        clickDelayMs: 900,
        tab: 'directory',
        subtab: 'recommendations',
        action: 'click',
        duration: 5500
    },
    {
        id: 'p8-8b',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Select the second event card so two events are queued for inspection.",
        speakerNotes: "Click Compare on the second recommended event card.",
        targetSelector: '[data-demo="employee-compare-toggle-1"]',
        focusAfterClick: '[data-demo="employee-compare-open"]',
        clickDelayMs: 900,
        tab: 'directory',
        subtab: 'recommendations',
        action: 'click',
        duration: 5500
    },
    {
        id: 'p8-8c',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Clicking Compare side-by-side fetches the live 8,192-bit vectors for both events.",
        speakerNotes: "Click Compare side-by-side to open the live vector comparison modal.",
        targetSelector: '[data-demo="employee-compare-open"]',
        focusAfterClick: '[data-demo="employee-compare-modal"]',
        clickDelayMs: 1000,
        tab: 'directory',
        subtab: 'recommendations',
        action: 'click',
        duration: 6500
    },
    {
        id: 'p8-8d',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Each 64-by-128 grid plots all 8,192 bits alongside the raw event text that was encoded.",
        speakerNotes: "Highlight the side-by-side event vector comparison modal.",
        targetSelector: '[data-demo="employee-compare-modal"]',
        tab: 'directory',
        subtab: 'recommendations',
        action: 'wait',
        duration: 8000
    },
    {
        id: 'p8-8e',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Close the event comparison dialog to continue.",
        speakerNotes: "Close the event comparison modal.",
        targetSelector: '[data-demo="employee-compare-close"]',
        focusAfterClick: '[data-demo="recommendation-card-0"]',
        clickDelayMs: 950,
        tab: 'directory',
        subtab: 'recommendations',
        action: 'click',
        duration: 4500
    },
    {
        id: 'p8-9',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Opening the Events Manager lets us run the same bit-grid comparison across candidate profiles.",
        speakerNotes: "Click the Events tab in the sidebar.",
        targetSelector: '[data-demo="nav-events"]',
        focusAfterClick: '[data-demo="event-card-0"]',
        clickDelayMs: 1000,
        tab: 'events',
        action: 'click',
        duration: 6500
    },
    {
        id: 'p8-10',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Select the first event card to open its panel.",
        speakerNotes: "Click the first event card to expand it.",
        targetSelector: '[data-demo="event-card-0"]',
        focusAfterClick: '[data-demo="event-recommendations-btn"]',
        clickDelayMs: 950,
        tab: 'events',
        action: 'click',
        duration: 5000
    },
    {
        id: 'p8-11',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "The gateway encodes Department, Call Type, Location, and Priority with weights 3, 2, 2, and 2, then scores the active workforce in a single batch request.",
        speakerNotes: "Click Semantic Recommendations inside the event card.",
        targetSelector: '[data-demo="event-recommendations-btn"]',
        focusAfterClick: '[data-demo="recommendation-card-0"]',
        clickDelayMs: 1000,
        tab: 'events',
        action: 'click',
        duration: 8500
    },
    {
        id: 'p8-12',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Opening Explain Why shows the candidate's matched credentials and dispatch history.",
        speakerNotes: "Click Explain Why on the top candidate card to reveal the explainability drawer.",
        targetSelector: '[data-demo="explain-btn-0"]',
        focusAfterClick: '[data-demo="recommendation-card-0"]',
        clickDelayMs: 1000,
        tab: 'events',
        action: 'click',
        duration: 7500
    },
    {
        id: 'p8-13',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Select Compare on the first candidate card.",
        speakerNotes: "Click the Compare pill on the first candidate card.",
        targetSelector: '[data-demo="event-employee-compare-toggle-0"]',
        clickDelayMs: 900,
        tab: 'events',
        action: 'click',
        duration: 5000
    },
    {
        id: 'p8-14',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Select Compare on the second candidate card to queue both employees.",
        speakerNotes: "Click the Compare pill on the second candidate card.",
        targetSelector: '[data-demo="event-employee-compare-toggle-1"]',
        focusAfterClick: '[data-demo="event-employee-compare-open"]',
        clickDelayMs: 900,
        tab: 'events',
        action: 'click',
        duration: 5500
    },
    {
        id: 'p8-15',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Click Compare side-by-side to encode both employee profiles live from the SQL semantic view.",
        speakerNotes: "Click Compare side-by-side to open the modal.",
        targetSelector: '[data-demo="event-employee-compare-open"]',
        focusAfterClick: '[data-demo="event-employee-compare-modal"]',
        clickDelayMs: 1000,
        tab: 'events',
        action: 'click',
        duration: 7000
    },
    {
        id: 'p8-15b',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "The modal displays both candidates' 8,192-bit grids and the flattened SQL profile text behind each vector.",
        speakerNotes: "Highlight the opened side-by-side employee vector comparison modal.",
        targetSelector: '[data-demo="event-employee-compare-modal"]',
        tab: 'events',
        action: 'wait',
        duration: 8500
    },
    {
        id: 'p8-16',
        phase: 'Part 8: Semantic Deep Dive',
        narration: "Close the comparison modal to finish the tour.",
        speakerNotes: "Close the side-by-side comparison modal.",
        targetSelector: '[data-demo="event-employee-compare-close"]',
        focusAfterClick: '[data-demo="event-card-0"]',
        clickDelayMs: 950,
        tab: 'events',
        action: 'click',
        duration: 4500
    },

    // --- PART 9: INTERACTIVE Q&A ---
    {
        id: 'p9-1',
        phase: 'Part 9: Live AI Co-Presenter',
        narration: "That wraps up the walkthrough. The Live AI Co-Presenter panel is now open if you want to ask questions about the SQL schema, custom fields, or the .NET 8 HDC engine.",
        speakerNotes: "Open the Ask AI voice assistant panel to conclude the tour.",
        targetSelector: 'body',
        action: 'openLiveChat',
        duration: 11000
    }
];
