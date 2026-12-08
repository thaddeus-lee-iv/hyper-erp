import { Search, Users, Loader2, Cpu, X, Menu } from 'lucide-react';
import { Employee } from '../types';
import { useState, useEffect, useRef, useCallback } from 'react';

interface TopBarProps {
    employees: Employee[];
    currentEmployeeId: string;
    onEmployeeChange: (id: string) => void;
    currentViewerId: string;
    onViewerChange: (id: string) => void;
    onSearchResults?: (results: Employee[]) => void;
    onOpenMobileMenu?: () => void;
}

function useDebounce<T>(value: T, delay: number): T {
    const [debounced, setDebounced] = useState(value);
    useEffect(() => {
        const t = setTimeout(() => setDebounced(value), delay);
        return () => clearTimeout(t);
    }, [value, delay]);
    return debounced;
}

export default function TopBar({ employees, currentEmployeeId, onEmployeeChange, currentViewerId, onViewerChange, onSearchResults, onOpenMobileMenu }: TopBarProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [searchResults, setSearchResults] = useState<Employee[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const [isHDC, setIsHDC] = useState(false);
    const [isSearchFocused, setIsSearchFocused] = useState(false);
    const searchRef = useRef<HTMLDivElement>(null);
    const debouncedQuery = useDebounce(searchQuery, 350);

    const currentViewer = employees.find(e => e.id === currentViewerId) || employees[0];
    const currentSubject = employees.find(e => e.id === currentEmployeeId) || employees[0];

    // Close dropdown on outside click
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
                setIsDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    // Fire search when debounced query changes
    const runSearch = useCallback(async (q: string) => {
        if (!q.trim()) {
            setSearchResults([]);
            setIsDropdownOpen(false);
            setIsHDC(false);
            return;
        }
        setIsSearching(true);
        setIsDropdownOpen(true);
        try {
            const res = await fetch(`/api/employees/search?q=${encodeURIComponent(q)}`);
            const data: Employee[] = await res.json();
            setSearchResults(data);
            setIsHDC(true);
            onSearchResults?.(data);
        } catch {
            setSearchResults([]);
        } finally {
            setIsSearching(false);
        }
    }, [onSearchResults]);

    useEffect(() => {
        runSearch(debouncedQuery);
    }, [debouncedQuery, runSearch]);

    const handleSelect = (id: string) => {
        onEmployeeChange(id);
        setSearchQuery('');
        setIsDropdownOpen(false);
        setSearchResults([]);
        setIsHDC(false);
    };

    const displayResults = searchQuery.trim() ? searchResults : employees.slice(0, 10);

    return (
        <header className="bg-surface-container-lowest sticky top-0 z-30 flex justify-between items-center w-full px-4 md:px-8 py-2.5 md:py-3 shadow-sm gap-3 md:gap-4">
            <div className="flex items-center gap-3 lg:gap-8 flex-1 min-w-0">
                {onOpenMobileMenu && (
                    <button
                        type="button"
                        onClick={onOpenMobileMenu}
                        className="lg:hidden min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant/30 flex items-center gap-2 text-xs font-bold text-on-surface hover:bg-surface-container-high cursor-pointer shrink-0"
                        aria-label="Open navigation menu"
                    >
                        <Menu size={18} className="text-primary" />
                        <span>Menu</span>
                    </button>
                )}
                <div className="flex flex-col shrink-0">
                    <div className="text-lg sm:text-xl font-bold text-on-surface tracking-tight font-headline">HyperERP</div>
                    <div className="text-[10px] font-bold text-primary uppercase tracking-widest leading-none">Management Console</div>
                </div>

                {/* HDC-Powered Semantic Search */}
                <div className="relative flex-1 max-w-xl lg:max-w-2xl min-w-0" ref={searchRef}>
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        {isSearching
                            ? <Loader2 size={16} className="text-primary animate-spin" />
                            : isHDC
                            ? <Cpu size={16} className="text-primary" />
                            : <Search size={18} className="text-on-surface-variant" />
                        }
                    </div>
                    <input
                        data-demo="global-search"
                        className="block w-full bg-surface-container-low border border-outline-variant/25 rounded-xl py-2.5 pl-11 pr-10 text-sm focus:ring-2 focus:ring-primary/20 focus:border-primary placeholder:text-on-surface-variant outline-none transition-all"
                        placeholder={isHDC ? 'HDC vector match active...' : 'Search workforce by skill, role, or location...'}
                        type="text"
                        value={searchQuery}
                        onChange={e => setSearchQuery(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Escape') { setIsDropdownOpen(false); setIsSearchFocused(false); } }}
                        onBlur={() => setIsSearchFocused(false)}
                        onFocus={() => { setIsSearchFocused(true); if (displayResults.length > 0) setIsDropdownOpen(true); }}
                        onClick={() => setIsSearchFocused(true)}
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            aria-label="Clear search query"
                            className="absolute inset-y-0 right-2 px-2 flex items-center cursor-pointer"
                            onClick={() => { setSearchQuery(''); setSearchResults([]); setIsDropdownOpen(false); setIsHDC(false); }}
                        >
                            <X size={14} className="text-outline hover:text-on-surface" />
                        </button>
                    )}

                    {/* Sample-question chips; fire real semantic searches */}
                    {!searchQuery && isSearchFocused && (
                        <div className="absolute top-full left-0 right-0 mt-1.5 hidden lg:flex flex-wrap items-center gap-1.5 px-1 pointer-events-none z-20">
                            <span className="text-[9px] font-bold uppercase tracking-wider text-outline pointer-events-none">Try:</span>
                            {[
                                'CDL drivers in TX',
                                'background checks expiring',
                                'firearms certified Atlanta',
                                'medics with night-shift'
                            ].map(q => (
                                <button
                                    key={q}
                                    type="button"
                                    data-demo={`sample-chip-${q.replace(/\s+/g, '-').toLowerCase()}`}
                                    onClick={() => { setSearchQuery(q); setIsDropdownOpen(true); }}
                                    className="pointer-events-auto bg-primary/10 hover:bg-primary/20 text-primary text-[10px] font-medium px-2 py-0.5 rounded-md border border-primary/20 transition-colors cursor-pointer"
                                >{q}</button>
                            ))}
                        </div>
                    )}

                    {/* Dropdown */}
                    {isDropdownOpen && (
                        <div className="absolute top-full mt-2 left-0 right-0 bg-surface-container-lowest rounded-2xl shadow-2xl border border-outline-variant/30 overflow-hidden z-50 max-h-80 overflow-y-auto">
                            {isHDC && searchQuery && (
                                <div className="flex items-center gap-2 px-4 py-2 bg-primary/5 border-b border-outline-variant/15">
                                    <Cpu size={12} className="text-primary" />
                                    <span className="text-[10px] font-bold text-primary uppercase tracking-wider">HDC Vector Similarity Results</span>
                                </div>
                            )}
                            {(isSearching) ? (
                                <div className="flex items-center gap-3 px-4 py-3 text-sm text-on-surface-variant">
                                    <Loader2 size={14} className="animate-spin" /> Encoding 8,192-bit query vector...
                                </div>
                            ) : displayResults.length === 0 ? (
                                <div className="px-4 py-3 text-sm text-on-surface-variant">No matching personnel found.</div>
                            ) : displayResults.map(emp => (
                                <button
                                    key={emp.id}
                                    type="button"
                                    className={`w-full text-left flex items-center gap-3 px-4 py-2.5 min-h-11 hover:bg-primary/5 transition-colors cursor-pointer ${emp.id === currentEmployeeId ? 'bg-primary/10' : ''}`}
                                    onClick={() => handleSelect(emp.id)}
                                >
                                    <div className="w-7 h-7 rounded-full bg-secondary-container flex items-center justify-center text-primary text-xs font-bold shrink-0">
                                        {emp.firstName?.[0]}{emp.lastName?.[0]}
                                    </div>
                                    <div className="min-w-0">
                                        <div className="text-sm font-medium text-on-surface truncate">{emp.firstName} {emp.lastName}</div>
                                        <div className="text-xs text-on-surface-variant truncate">{emp.title || emp.department}</div>
                                    </div>
                                    <span className={`ml-auto text-[9px] font-bold uppercase px-2 py-0.5 rounded-md shrink-0 ${emp.status === 'ACTIVE' ? 'bg-emerald-500/15 text-emerald-800' : 'bg-surface-container-high text-on-surface-variant'}`}>
                                        {emp.status}
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <div className="hidden xl:flex items-center gap-4 ml-6">
                {/* Subject display (currently viewing) */}
                <div className="flex items-center gap-2 mr-2 border-r border-outline-variant/30 pr-4">
                    <div className="flex flex-col items-end">
                        <span className="text-[9px] font-extrabold text-outline uppercase tracking-widest leading-none mb-0.5">Reviewing Personnel</span>
                        <div className="flex items-center gap-2">
                            <Users size={14} className="text-primary" />
                            <span className="text-sm font-bold text-on-surface">
                                {currentSubject ? `${currentSubject.firstName} ${currentSubject.lastName}` : '-'}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Viewer switcher */}
                <div className="flex items-center gap-3 bg-primary/5 rounded-xl pl-4 pr-2 py-1.5 border border-primary/20">
                    <div className="flex flex-col items-end">
                        <label htmlFor="viewer-profile-select" className="text-[9px] font-extrabold text-primary uppercase tracking-wider leading-none mb-0.5">Manager Profile</label>
                        <select
                            id="viewer-profile-select"
                            className="bg-transparent text-xs font-medium text-on-surface cursor-pointer text-right"
                            value={currentViewerId}
                            onChange={(e) => onViewerChange(e.target.value)}
                        >
                            {employees.map(emp => (
                                <option key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName} ({emp.department})</option>
                            ))}
                        </select>
                    </div>
                    <div className="w-8 h-8 rounded-full bg-secondary-container flex items-center justify-center border border-primary/20 text-xs font-bold text-primary">
                        {currentViewer?.firstName?.[0]}{currentViewer?.lastName?.[0]}
                    </div>
                </div>
            </div>
        </header>
    );
}
