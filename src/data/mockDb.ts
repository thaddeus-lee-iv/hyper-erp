// Intentionally empty: all data is now sourced live from SQL Server via the
// Node gateway (`/api/...`) and the .NET HDC engine. This file is kept only as
// a stub for any legacy import sites; do not add seed/fixture data here.

import type { Employee, Collection } from '../types';

export const mockEmployees: Employee[] = [];
export const mockCollections: Collection[] = [];

export function generateSuggestedCollectionsForUser(_browsedEmployee: Employee): Collection[] {
    return [];
}
