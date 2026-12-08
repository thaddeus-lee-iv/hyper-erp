export type ContactMethod = {
    id: string;
    type: string;
    value: string;
    verified: boolean;
};

export type FieldType = 'Text Field' | 'Date Selection' | 'Dropdown' | 'Number' | 'Checkbox';

export type FieldMode = 'Manual' | 'Calculated' | 'Integrated';

export type CustomField = {
    id: string;
    name: string;
    type: FieldType;
    value: string | null;
    options?: string[];
    mode?: FieldMode;
    lastUpdatedByProcessAt?: string;
    lastUpdatedBy?: 'User' | 'Process';
};

export type CustomCard = {
    id: string;
    name: string;
    fields: CustomField[];
};

export type CustomFolder = {
    id: string;
    name: string;
    folders?: CustomFolder[];
    cards?: CustomCard[];
};

export type Employee = {
    id: string;
    firstName: string;
    lastName: string;
    title: string;
    phone: string;
    email: string;
    location: string;
    status: 'ACTIVE' | 'INACTIVE' | 'ON LEAVE';
    systemSetup: string;
    department: string;
    lastUpdate: string;
    contactMethods: ContactMethod[];
    customFields: CustomFolder[];
};

export type Collection = {
    id: string;
    name: string;
    itemIds: string[];
    fieldIds: string[];
    createdBy: string;
    createdAt: string;
};

export type Client = {
    id: string;
    name: string;
};

export type Event = {
    id: string;
    clientId: string;
    clientName: string;
    title: string;
    location: string;
};

export type DispatchRecord = {
    Id: string;
    EmployeeId: string;
    EventId: string;
    DateArrived: string | null;
    DateReleased: string | null;
    Status: string;
    Position: string;
    RateType: string;
    Rate: number;
    Title: string;    // From Event join
    Location: string; // From Event join
    CallType: string; // From Event join
    Priority: string; // From Event join
    Department: string; // From Event join
};
