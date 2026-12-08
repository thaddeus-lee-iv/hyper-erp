export const FIELD_TYPES = {
    TEXT: 0,
    DATE: 1,
    DROPDOWN: 2,
    NUMBER: 3,
    CHECKBOX: 4,
    FOLDER: 10,
    CARD: 11,
} as const;

export type FieldTypeId = typeof FIELD_TYPES[keyof typeof FIELD_TYPES];

export interface FieldDef {
    key: string;
    name: string;
    type: FieldTypeId;
    options?: string[];
    isCalculated?: boolean;
    isIntegrated?: boolean;
}

export interface CardDef {
    key: string;
    name: string;
    fields: FieldDef[];
}

export interface FolderDef {
    key: string;
    name: string;
    cards: CardDef[];
}

export interface PresetClient {
    id: string;
    name: string;
    segment: string;
    region: string;
    programCode: string;
}

export interface EmployeePlan {
    id: string;
    firstName: string;
    lastName: string;
    department: string;
    title: string;
    location: string;
    state: string;
    email: string;
    phone: string;
    hireYearsAgo: number;
    seniority: 'Junior' | 'Mid' | 'Senior' | 'Lead';
    assignedClients: string[];
    rapidReady: boolean;
    spanish: 'None' | 'Conversational' | 'Business' | 'Native';
    contactMethods: { type: string; value: string; verified: boolean }[];
}

export interface CuratedCollectionPreset {
    name: string;
    createdBy: string;
    keys: string[];
    sharedWith: { userId: string; access: string }[];
}

export interface SeedPreset {
    id: 'staffing' | 'trucking';
    label: string;
    emailDomain: string;
    systemSetupTier: string;
    pagerLabel: string;
    rapidReadyDept: string;
    departments: readonly string[];
    clients: PresetClient[];
    deptTitles: Record<string, string[]>;
    deptCallTypes: Record<string, string[]>;
    commonFolders: FolderDef[];
    deptSpecializationFolders: Record<string, FolderDef>;
    curatedCollections: CuratedCollectionPreset[];
    clientFitsDept: (client: PresetClient, dept: string) => boolean;
    buildClientFolder: (client: PresetClient) => FolderDef;
    generateFieldValue: (plan: EmployeePlan, key: string, options?: string[]) => string | null;
    eventTitleFor: (dept: string, callType: string, city: string, state: string, clientName: string) => string;
}

export function isoDaysAgo(days: number): string {
    return new Date(Date.now() - days * 86_400_000).toISOString();
}
