import React, { useState, useEffect, useMemo } from 'react';
import { Network, Filter, Plus, Folder, FolderOpen, MoreVertical, Calendar, ChevronDown, Edit3, LayoutTemplate, CheckSquare, Square, Calculator, RefreshCw, Search, ChevronLeft, ChevronRight, X, Library, Save, Share2, Trash2, Bookmark, Cpu, Info } from 'lucide-react';
import { Employee, CustomFolder, CustomCard, CustomField, Collection } from '../types';

type SelectedItem = 
    | { type: 'folder', folder: CustomFolder, path: string[] } 
    | { type: 'card', card: CustomCard, path: string[] }
    | { type: 'collection', collection: Collection };

const FieldCard: React.FC<{ 
    field: CustomField, 
    onUpdate: (id: string, val: string | null, updatedBy: 'User' | 'Process') => void,
    isSelected?: boolean,
    onToggleSelect?: (id: string) => void
}> = ({ 
    field, 
    onUpdate, 
    isSelected, 
    onToggleSelect 
}) => {
    const [isEditing, setIsEditing] = useState(false);
    const [value, setValue] = useState(field.value || (field.type === 'Checkbox' ? 'false' : ''));

    // Sync local state if external value changes
    useEffect(() => {
        setValue(field.value || (field.type === 'Checkbox' ? 'false' : ''));
    }, [field.value, field.type]);

    const mode = field.mode || 'Manual';
    const isCalculated = mode === 'Calculated';
    const isIntegrated = mode === 'Integrated';
    const showProcessInfo = isCalculated || (isIntegrated && field.lastUpdatedBy === 'Process');

    const normalizedValue = (field.value ?? '').toString().trim().toLowerCase();
    const isEmpty = normalizedValue === '' || (field.type === 'Checkbox' && normalizedValue !== 'true');

    let Icon = MoreVertical;
    if (field.type === 'Date Selection') Icon = Calendar;
    if (field.type === 'Dropdown') Icon = ChevronDown;
    if (field.type === 'Checkbox') Icon = CheckSquare;
    if (isCalculated) Icon = Calculator;
    if (isEmpty && !isEditing && !isCalculated) Icon = Edit3;

    const handleBlur = () => {
        setIsEditing(false);
        const newValue = value.trim() === '' ? null : value;
        if (newValue !== field.value) {
            onUpdate(field.id, newValue, 'User');
        }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            handleBlur();
        } else if (e.key === 'Escape') {
            setValue(field.value || (field.type === 'Checkbox' ? 'false' : ''));
            setIsEditing(false);
        }
    };

    const handleClick = () => {
        if (isCalculated) return;
        setIsEditing(true);
    };

    const renderInfoText = () => {
        if (!showProcessInfo) return null;
        return (
            <div className="mt-3 pt-2 border-t border-outline-variant/15 text-[9px] text-outline flex items-center gap-1 uppercase tracking-wider font-semibold">
                <RefreshCw size={10} />
                <span>
                    {isCalculated ? 'Calculated' : 'Automated'} 
                    {field.lastUpdatedByProcessAt ? ` · ${field.lastUpdatedByProcessAt}` : ''}
                </span>
            </div>
        );
    };

    if (isEditing) {
        return (
            <div className={`p-4 bg-surface-container-lowest border-b-2 border-primary rounded-lg shadow-md transition-all ${isSelected ? 'ring-2 ring-primary ring-offset-2' : ''}`}>
                <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                        {onToggleSelect && (
                            <button 
                                onClick={(e) => { e.stopPropagation(); onToggleSelect(field.id); }}
                                className={`p-1 rounded transition-colors ${isSelected ? 'text-primary' : 'text-on-surface-variant/20 hover:text-primary/50'}`}
                            >
                                <Bookmark size={14} fill={isSelected ? "currentColor" : "none"} />
                            </button>
                        )}
                        <span className="text-[10px] font-bold text-primary uppercase">{field.type}</span>
                    </div>
                    <Icon size={14} className="text-primary" />
                </div>
                <label className="block text-xs font-bold text-on-surface mb-1">{field.name}</label>
                
                {field.type === 'Dropdown' ? (
                    <select
                        autoFocus
                        className="w-full bg-surface-container-low border border-outline-variant/50 rounded px-2 py-1.5 text-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                        onBlur={handleBlur}
                        onKeyDown={handleKeyDown}
                    >
                        <option value="">Select an option...</option>
                        {field.options?.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                    </select>
                ) : field.type === 'Checkbox' ? (
                    <div className="flex items-center gap-2 mt-1">
                        <input
                            autoFocus
                            type="checkbox"
                            className="w-4 h-4 text-primary bg-surface-container-low border-outline-variant/50 rounded focus:ring-primary cursor-pointer"
                            checked={value === 'true'}
                            onChange={(e) => setValue(e.target.checked ? 'true' : 'false')}
                            onBlur={handleBlur}
                            onKeyDown={handleKeyDown}
                        />
                        <span className="text-sm text-on-surface">{value === 'true' ? 'Yes' : 'No'}</span>
                    </div>
                ) : (
                    <input
                        autoFocus
                        type={field.type === 'Date Selection' ? 'date' : field.type === 'Number' ? 'number' : 'text'}
                        className="w-full bg-surface-container-low border border-outline-variant/50 rounded px-2 py-1.5 text-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                        onBlur={handleBlur}
                        onKeyDown={handleKeyDown}
                    />
                )}
                {renderInfoText()}
            </div>
        );
    }

    if (isEmpty) {
        return (
            <div 
                onClick={handleClick}
                className={`p-4 bg-surface-container-low border-b-2 border-outline-variant/30 rounded-lg border-dashed group transition-all ${isCalculated ? '' : 'hover:border-primary/40 cursor-pointer'} ${isSelected ? 'ring-2 ring-primary ring-offset-2 bg-primary/5' : ''}`}
            >
                <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                        {onToggleSelect && (
                            <button 
                                type="button"
                                onClick={(e) => { e.stopPropagation(); onToggleSelect(field.id); }}
                                className={`p-1 rounded transition-colors ${isSelected ? 'text-primary' : 'text-outline hover:text-primary'}`}
                                aria-label={`Bookmark ${field.name}`}
                            >
                                <Bookmark size={14} fill={isSelected ? "currentColor" : "none"} />
                            </button>
                        )}
                        <span className="text-[10px] font-bold text-outline uppercase">{field.type}</span>
                    </div>
                    <Icon size={14} className="text-outline group-hover:text-primary transition-colors" />
                </div>
                <label className="block text-xs font-bold text-on-surface-variant mb-1">{field.name}</label>
                <p className="text-sm font-medium text-outline italic">Not set</p>
                {renderInfoText()}
            </div>
        );
    }

    return (
        <div 
            onClick={handleClick}
            className={`p-4 bg-surface-container-lowest border-b-2 border-primary/20 rounded-lg shadow-sm group transition-all ${isCalculated ? '' : 'hover:shadow-md cursor-pointer'} ${isSelected ? 'ring-2 ring-primary ring-offset-2 bg-primary/5' : ''}`}
        >
            <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                    {onToggleSelect && (
                        <button 
                            type="button"
                            onClick={(e) => { e.stopPropagation(); onToggleSelect(field.id); }}
                            className={`p-1 rounded transition-colors ${isSelected ? 'text-primary' : 'text-outline hover:text-primary'}`}
                            aria-label={`Bookmark ${field.name}`}
                        >
                            <Bookmark size={14} fill={isSelected ? "currentColor" : "none"} />
                        </button>
                    )}
                    <span className="text-[10px] font-bold text-outline uppercase">{field.type}</span>
                </div>
                <Icon size={14} className="text-outline group-hover:text-primary transition-colors" />
            </div>
            <label className="block text-xs font-bold text-on-surface mb-1">{field.name}</label>
            {field.type === 'Dropdown' ? (
                <p className="text-sm font-medium text-on-surface-variant">{field.value}</p>
            ) : field.type === 'Checkbox' ? (
                <div className="flex items-center gap-2">
                    {field.value === 'true' ? <CheckSquare size={16} className="text-primary" /> : <Square size={16} className="text-on-surface-variant/50" />}
                    <p className="text-sm font-medium text-on-surface-variant">{field.value === 'true' ? 'Yes' : 'No'}</p>
                </div>
            ) : (
                <p className="text-sm font-medium text-on-surface-variant">{field.value}</p>
            )}
            {renderInfoText()}
        </div>
    );
}

export default function CustomFieldsExplorer({ 
    employee, 
    onUpdateField,
    viewerId 
}: { 
    employee: Employee, 
    onUpdateField: (id: string, val: string | null, updatedBy: string) => void,
    viewerId: string
}) {
    const [suggestedCollections, setSuggestedCollections] = useState<Collection[]>([]);
    
    // Fetch real Semantic suggestions backed by HDC SQL Server logic
    useEffect(() => {
        const fetchSemantics = async () => {
            try {
                // Now passes both Viewer (manager context) and Subject (employee data)
                const res = await fetch(`/api/suggested-collections?employeeId=${employee.id}&viewerId=${viewerId}`);
                const data = await res.json();
                
                // Map backend Event HDC results into UI buckets defined by user
                const mapToCollection = (id: string, name: string, records: any[]): Collection => {
                    return {
                        id,
                        name,
                        itemIds: [], 
                        fieldIds: (records || []).map(r => r?.id?.toString() || ""),
                        createdBy: 'Semantic Engine (HDC)', 
                        createdAt: new Date().toISOString().split('T')[0]
                    };
                };

                const dynamicCollections = [
                    mapToCollection('sem-1', 'Your Activity', data.recentActivity || []),
                    mapToCollection('sem-2', `${data.departmentName || 'Department'} Activity`, data.hrActivity || []),
                    mapToCollection('sem-3', 'Role Profile', data.employeeUpdates || []),
                    mapToCollection('sem-4', 'Areas of Concern', data.areasOfConcern || []),
                    mapToCollection('sem-5', 'Subject Missing Fields', data.missingFields || [])
                ];
                setSuggestedCollections(dynamicCollections);
            } catch (err) {
                console.error("Failed to load semantic collections", err);
                setSuggestedCollections([]);
            }
        }
        fetchSemantics();
    }, [employee.id, viewerId]);

    const SUGGESTED_COLLECTIONS = suggestedCollections;

    const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
    const [selectedFieldIds, setSelectedFieldIds] = useState<string[]>([]);
    const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [collections, setCollections] = useState<Collection[]>(() => {
        let saved: string | null = null; try { saved = localStorage.getItem('employee_collections'); } catch {}
        if (saved) {
            try {
                return JSON.parse(saved);
            } catch (e) {
                console.error('Failed to parse collections', e);
            }
        }
        return [
            { id: 'c1', name: 'Onboarding Essentials', itemIds: ['f1', 'c1'], fieldIds: [], createdBy: 'Admin', createdAt: '2024-03-10' },
            { id: 'c2', name: 'Payroll & Benefits', itemIds: ['f2', 'c3'], fieldIds: [], createdBy: 'HR Manager', createdAt: '2024-03-12' }
        ];
    });
    const [isSavingCollection, setIsSavingCollection] = useState(false);
    const [editingCollectionId, setEditingCollectionId] = useState<string | null>(null);
    const [updateContents, setUpdateContents] = useState(false);
    const [newCollectionName, setNewCollectionName] = useState('');
    const [isCollectionsExpanded, setIsCollectionsExpanded] = useState(false);
    const [isSuggestedCollectionsExpanded, setIsSuggestedCollectionsExpanded] = useState(true);
    const [openExplainerId, setOpenExplainerId] = useState<string | null>(null);
    const [activeCollectionIds, setActiveCollectionIds] = useState<string[]>([]);
    const [showEmptyFields, setShowEmptyFields] = useState(false);
    const [typeFilter, setTypeFilter] = useState<string>('ALL');
    const [isAddFieldOpen, setIsAddFieldOpen] = useState(false);
    const [addFieldSearch, setAddFieldSearch] = useState('');
    const [addFieldEditingId, setAddFieldEditingId] = useState<string | null>(null);
    const [addFieldEditValue, setAddFieldEditValue] = useState('');

    const FIELD_TYPE_OPTIONS = ['ALL', 'Text Field', 'Date Selection', 'Dropdown', 'Number', 'Checkbox'];
    const cycleTypeFilter = () => {
        const idx = FIELD_TYPE_OPTIONS.indexOf(typeFilter);
        setTypeFilter(FIELD_TYPE_OPTIONS[(idx + 1) % FIELD_TYPE_OPTIONS.length]);
    };

    useEffect(() => {
        if (!isSavingCollection && !isAddFieldOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsSavingCollection(false);
                setIsAddFieldOpen(false);
                setEditingCollectionId(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isSavingCollection, isAddFieldOpen]);

    useEffect(() => {
        try { localStorage.setItem('employee_collections', JSON.stringify(collections)); } catch {}
    }, [collections]);

    // Always re-open the explorer in a clean "current view" state for each subject.
    useEffect(() => {
        setSelectedItemIds([]);
        setSelectedFieldIds([]);
        setActiveCollectionIds([]);
        setSearchTerm('');
        setShowEmptyFields(false);
        setTypeFilter('ALL');
    }, [employee.id]);

    const handleSaveCollection = () => {
        if (!newCollectionName.trim()) return;
        
        const combinedItemIds = new Set<string>(selectedItemIds);
        const combinedFieldIds = new Set<string>(selectedFieldIds);

        activeCollectionIds.forEach(colId => {
            const col = [...collections, ...SUGGESTED_COLLECTIONS].find(c => c.id === colId);
            if (col) {
                col.itemIds.forEach(id => combinedItemIds.add(id));
                col.fieldIds.forEach(id => combinedFieldIds.add(id));
            }
        });

        if (editingCollectionId) {
            setCollections(prev => prev.map(c => c.id === editingCollectionId ? {
                ...c,
                name: newCollectionName,
                ...(updateContents ? {
                    itemIds: Array.from(combinedItemIds),
                    fieldIds: Array.from(combinedFieldIds)
                } : {})
            } : c));
            setEditingCollectionId(null);
            setUpdateContents(false);
        } else {
            const newId = `col-${Date.now()}`;
            const newCol: Collection = {
                id: newId,
                name: newCollectionName,
                itemIds: Array.from(combinedItemIds),
                fieldIds: Array.from(combinedFieldIds),
                createdBy: 'Current User',
                createdAt: new Date().toISOString().split('T')[0]
            };
            setCollections(prev => [...prev, newCol]);
            setActiveCollectionIds([newId]);
        }

        setNewCollectionName('');
        setIsSavingCollection(false);
        setUpdateContents(false);
    };

    const editCollection = (col: Collection, e: React.MouseEvent) => {
        e.stopPropagation();
        setEditingCollectionId(col.id);
        setNewCollectionName(col.name);
        setUpdateContents(false);
        setIsSavingCollection(true);
    };

    const deleteCollection = (id: string, e: React.MouseEvent) => {
        e.stopPropagation();
        setCollections(prev => prev.filter(c => c.id !== id));
        setActiveCollectionIds(prev => prev.filter(activeId => activeId !== id));
    };

    const toggleSelection = (id: string) => {
        setActiveCollectionIds([]);
        setSelectedItemIds(prev => {
            if (prev.includes(id)) {
                return prev.filter(item => item !== id);
            }
            return [...prev, id];
        });
    };

    const toggleFieldSelection = (id: string) => {
        setActiveCollectionIds([]);
        setSelectedFieldIds(prev => {
            if (prev.includes(id)) {
                return prev.filter(item => item !== id);
            }
            return [...prev, id];
        });
    };

    const toggleCollection = (col: Collection) => {
        setActiveCollectionIds(prev => {
            if (prev.length === 1 && prev[0] === col.id) {
                return [];
            }
            return [col.id];
        });
    };

    const findItems = (folders: CustomFolder[], ids: string[] = [], path: string[] = []): SelectedItem[] => {
        let results: SelectedItem[] = [];
        for (const folder of folders) {
            if (ids.includes(folder.id)) {
                results.push({ type: 'folder', folder, path: [...path, folder.name] });
            }
            if (folder.cards) {
                for (const card of folder.cards) {
                    if (ids.includes(card.id)) {
                        results.push({ type: 'card', card, path: [...path, folder.name, card.name] });
                    }
                }
            }
            if (folder.folders) {
                results = [...results, ...findItems(folder.folders, ids, [...path, folder.name])];
            }
        }
        return results;
    };

    const getCollectionPreview = (col: Collection) => {
        const items = findItems(employee.customFields, col.itemIds);
        const fieldNames: string[] = [];
        
        items.forEach(item => {
            if (item.type === 'card') {
                item.card.fields.forEach(f => fieldNames.push(f.name));
            } else if (item.type === 'folder') {
                const traverse = (f: CustomFolder) => {
                    f.cards?.forEach(c => c.fields.forEach(fld => fieldNames.push(fld.name)));
                    f.folders?.forEach(traverse);
                };
                traverse(item.folder);
            }
        });
        
        const findField = (folders: CustomFolder[], id: string): string | null => {
            for (const folder of folders) {
                if (folder.cards) {
                    for (const card of folder.cards) {
                        const field = card.fields.find(f => f.id === id);
                        if (field) return field.name;
                    }
                }
                if (folder.folders) {
                    const found = findField(folder.folders, id);
                    if (found) return found;
                }
            }
            return null;
        };
        
        col.fieldIds?.forEach(fid => {
            if (!fid) return;
            const name = findField(employee.customFields, fid);
            if (name) fieldNames.push(name);
        });

        const uniqueNames = Array.from(new Set(fieldNames));
        if (uniqueNames.length === 0) return "No fields";
        return uniqueNames.slice(0, 3).join(', ') + (uniqueNames.length > 3 ? '...' : '');
    };

    const hasValue = (f: CustomField) => {
        if (f.value === null || f.value === undefined || f.value === '') return false;
        if (f.type === 'Checkbox' && f.value === 'false') return false;
        return true;
    };

    // Flatten only manual/custom fields for the Add Field modal (excludes Calculated/Integrated)
    const allFieldsFlat = useMemo(() => {
        const results: { field: CustomField, card: CustomCard, path: string[] }[] = [];
        const traverse = (folders: CustomFolder[], path: string[] = []) => {
            for (const folder of folders) {
                const currentPath = [...path, folder.name];
                if (folder.cards) {
                    for (const card of folder.cards) {
                        for (const field of card.fields) {
                            const mode = field.mode || 'Manual';
                            if (mode !== 'Calculated') {
                                results.push({ field, card, path: currentPath });
                            }
                        }
                    }
                }
                if (folder.folders) traverse(folder.folders, currentPath);
            }
        };
        traverse(employee.customFields);
        return results;
    }, [employee.customFields]);

    const addFieldResults = useMemo(() => {
        if (!addFieldSearch.trim()) return allFieldsFlat.slice(0, 20);
        const q = addFieldSearch.toLowerCase();
        return allFieldsFlat.filter(({ field, card, path }) =>
            field.name.toLowerCase().includes(q) ||
            card.name.toLowerCase().includes(q) ||
            path.some(p => p.toLowerCase().includes(q))
        ).slice(0, 30);
    }, [allFieldsFlat, addFieldSearch]);

    const prunedFields = useMemo(() => {
        if (showEmptyFields) return employee.customFields;

        const filterPruned = (folders: CustomFolder[]): CustomFolder[] => {
            return folders.map(folder => {
                const prunedSubFolders = folder.folders ? filterPruned(folder.folders) : [];
                const prunedCards = folder.cards ? folder.cards.filter(card => 
                    card.fields.some(hasValue)
                ) : [];

                if (prunedSubFolders.length > 0 || prunedCards.length > 0) {
                    return {
                        ...folder,
                        folders: prunedSubFolders.length > 0 ? prunedSubFolders : undefined,
                        cards: prunedCards.length > 0 ? prunedCards : undefined
                    };
                }
                return null;
            }).filter(Boolean) as CustomFolder[];
        };

        return filterPruned(employee.customFields);
    }, [employee.customFields, showEmptyFields]);

    const filteredFields = useMemo(() => {
        const baseFields = prunedFields;
        if (!searchTerm && typeFilter === 'ALL') return baseFields;

        const filterRecursive = (folders: CustomFolder[]): CustomFolder[] => {
            return folders.map(folder => {
                const filteredSubFolders = folder.folders ? filterRecursive(folder.folders) : [];
                const filteredCards = folder.cards ? folder.cards.map(card => {
                    const typeMatchedFields = typeFilter === 'ALL'
                        ? card.fields
                        : card.fields.filter(f => f.type === typeFilter);
                    return { ...card, fields: typeMatchedFields };
                }).filter(card => 
                    card.fields.length > 0 && (
                        !searchTerm ||
                        card.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                        card.fields.some(f => f.name.toLowerCase().includes(searchTerm.toLowerCase()))
                    )
                ) : [];

                const matchesFolder = searchTerm ? folder.name.toLowerCase().includes(searchTerm.toLowerCase()) : false;

                if ((matchesFolder && typeFilter === 'ALL') || filteredSubFolders.length > 0 || filteredCards.length > 0) {
                    return {
                        ...folder,
                        folders: filteredSubFolders.length > 0 ? filteredSubFolders : undefined,
                        cards: filteredCards.length > 0 ? filteredCards : undefined
                    };
                }
                return null;
            }).filter(Boolean) as CustomFolder[];
        };

        return filterRecursive(baseFields);
    }, [prunedFields, searchTerm, typeFilter]);

    const isDefaultView = selectedItemIds.length === 0 && selectedFieldIds.length === 0 && activeCollectionIds.length === 0;

    const selectedDataItems = useMemo(() => {
        if (isDefaultView) {
            // Default view: Flatten the entire nested structure into card items with full paths
            const items: SelectedItem[] = [];
            const traverseAll = (folders: CustomFolder[], path: string[] = []) => {
                for (const folder of folders) {
                    const currentPath = [...path, folder.name];
                    if (folder.cards) {
                        for (const card of folder.cards) {
                            items.push({ type: 'card' as const, card, path: currentPath });
                        }
                    }
                    if (folder.folders) traverseAll(folder.folders, currentPath);
                }
            };
            traverseAll(filteredFields);
            return items;
        }

        const explicit = findItems(prunedFields, selectedItemIds);
        
        const collectionItems: SelectedItem[] = [...collections, ...SUGGESTED_COLLECTIONS]
            .filter(c => activeCollectionIds.includes(c.id))
            .map(c => ({ type: 'collection', collection: c }));
        
        // Also include cards that have selected fields but aren't explicitly selected in sidebar
        const withFields: SelectedItem[] = [];
        const traverse = (folders: CustomFolder[], path: string[] = []) => {
            for (const folder of folders) {
                const currentPath = [...path, folder.name];
                if (folder.cards) {
                    for (const card of folder.cards) {
                        if (card.fields.some(f => selectedFieldIds.includes(f.id))) {
                            if (!selectedItemIds.includes(card.id)) {
                                withFields.push({ type: 'card', card, path: [...currentPath, card.name] });
                            }
                        }
                    }
                }
                if (folder.folders) traverse(folder.folders, currentPath);
            }
        };
        traverse(prunedFields);
        
        return [...collectionItems, ...explicit, ...withFields];
    }, [prunedFields, filteredFields, isDefaultView, selectedItemIds, selectedFieldIds, activeCollectionIds, collections]);

    const highlightText = (text: string, query: string) => {
        if (!query) return <span>{text}</span>;
        const parts = text.split(new RegExp(`(${query})`, 'gi'));
        return (
            <span>
                {parts.map((part, i) => 
                    part.toLowerCase() === query.toLowerCase() ? (
                        <mark key={i} className="bg-primary/30 text-on-primary-container rounded-sm px-0.5 border-b border-primary/50">{part}</mark>
                    ) : (
                        part
                    )
                )}
            </span>
        );
    };

    const renderTree = (folders: CustomFolder[]) => {
        return folders.map(folder => {
            const isSelected = selectedItemIds.includes(folder.id);
            const hasSubFolders = folder.folders && folder.folders.length > 0;
            const hasCards = folder.cards && folder.cards.length > 0;
            const hasChildren = hasSubFolders || hasCards;

            return (
                <div key={folder.id} className="space-y-1 mt-1">
                    <div
                        onClick={() => toggleSelection(folder.id)}
                        className={`flex items-center gap-2 px-2 py-2 rounded-lg cursor-pointer transition-colors ${
                            isSelected
                                ? 'bg-secondary-container text-on-secondary-container'
                                : 'text-on-surface-variant hover:bg-surface-container-high'
                        }`}
                    >
                        {isSelected ? <FolderOpen size={16} className="fill-secondary-container" /> : <Folder size={16} />}
                        <span 
                            data-demo={folder.name === 'Personal Info' ? 'profile-folder' : undefined}
                            className={`text-xs truncate ${isSelected ? 'font-bold' : 'font-medium'}`}
                        >
                            {highlightText(folder.name, searchTerm)}
                        </span>
                    </div>
                    
                    {hasChildren && (
                        <div className="ml-4 border-l-2 border-outline-variant/30 pl-2 space-y-1">
                            {folder.folders && renderTree(folder.folders)}
                            {folder.cards && folder.cards.map(card => {
                                const isCardSelected = selectedItemIds.includes(card.id);
                                return (
                                    <div
                                        key={card.id}
                                        onClick={() => toggleSelection(card.id)}
                                        className={`flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer transition-colors ${
                                            isCardSelected
                                                ? 'bg-secondary-container text-on-secondary-container'
                                                : 'text-on-surface-variant hover:bg-surface-container-high'
                                        }`}
                                    >
                                        <LayoutTemplate size={14} className={isCardSelected ? "text-primary" : ""} />
                                        <span className={`text-[11px] truncate ${isCardSelected ? 'font-bold' : 'font-medium'}`}>
                                            {highlightText(card.name, searchTerm)}
                                        </span>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>
            );
        });
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between px-2">
                <h3 className="text-lg font-bold flex items-center gap-2 font-headline">
                    <Network className="text-primary" size={20} />
                    Custom Fields Explorer
                    {(selectedItemIds.length > 0 || selectedFieldIds.length > 0) && (
                        <span className="bg-primary text-on-primary text-[10px] font-bold px-2 py-0.5 rounded-sm animate-in zoom-in duration-300">
                            {selectedItemIds.length + selectedFieldIds.length}
                        </span>
                    )}
                </h3>
                <div className="flex gap-2">
                    {(selectedItemIds.length > 1 || selectedFieldIds.length > 0 || activeCollectionIds.length > 0) && (
                        <button 
                            onClick={() => { setSelectedItemIds([]); setSelectedFieldIds([]); setActiveCollectionIds([]); }}
                            className="flex items-center text-error hover:bg-error/10 rounded-lg px-3 py-1.5 gap-2 transition-colors cursor-pointer text-xs font-bold"
                        >
                            Clear All
                        </button>
                    )}
                    {(selectedItemIds.length > 0 || selectedFieldIds.length > 0) && (
                        <button 
                            data-demo="save-collection-btn"
                            onClick={() => {
                                setEditingCollectionId(null);
                                setNewCollectionName('');
                                setIsSavingCollection(true);
                            }}
                            className="flex items-center bg-secondary text-on-secondary rounded-lg px-3 py-1.5 gap-2 hover:bg-secondary-container hover:text-on-secondary-container transition-colors cursor-pointer"
                            title="Save current selection as collection"
                        >
                            <Save size={14} />
                            <span className="text-xs font-semibold">Save Collection</span>
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={cycleTypeFilter}
                        className={`flex items-center rounded-lg px-3 py-1.5 min-h-9 gap-2 border transition-colors cursor-pointer ${
                            typeFilter !== 'ALL'
                                ? 'bg-primary/10 text-primary border-primary/30'
                                : 'bg-surface-container-low text-on-surface border-outline-variant/25 hover:bg-surface-container-high'
                        }`}
                        title="Click to cycle field type filter"
                    >
                        <Filter size={14} />
                        <span className="text-xs font-semibold">
                            {typeFilter === 'ALL' ? 'Filter Types: All' : `Type: ${typeFilter}`}
                        </span>
                    </button>
                    <button 
                        type="button"
                        onClick={() => { setIsAddFieldOpen(true); setAddFieldSearch(''); setAddFieldEditingId(null); }}
                        className="flex items-center bg-primary rounded-lg px-3 py-1.5 min-h-9 gap-2 text-on-primary hover:bg-primary-container transition-colors cursor-pointer"
                    >
                        <Plus size={14} />
                        <span className="text-xs font-semibold">Add Field</span>
                    </button>
                </div>
            </div>

            <div className="bg-surface-container-lowest rounded-xl overflow-hidden flex h-150 shadow-sm border border-outline-variant/10 relative">
                {/* Sidebar Tree */}
                <div 
                    data-demo="folder-tree"
                    className={`bg-surface-container-low border-r border-outline-variant/20 flex flex-col transition-all duration-300 ease-in-out ${
                        isSidebarCollapsed ? 'w-12' : 'w-1/3 min-w-60'
                    }`}
                >
                    <div className="p-3 border-b border-outline-variant/10 flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                            {!isSidebarCollapsed && (
                                <div className="relative flex-1">
                                    <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant/40" />
                                    <input 
                                        data-demo="global-search"
                                        type="text"
                                        placeholder="Search fields..."
                                        className="w-full bg-surface-container-lowest border border-outline-variant/30 rounded-lg pl-9 pr-8 py-1.5 text-xs focus:outline-none focus:border-primary"
                                        value={searchTerm}
                                        onChange={(e) => setSearchTerm(e.target.value)}
                                    />
                                    {searchTerm && (
                                        <button 
                                            onClick={() => setSearchTerm('')}
                                            className="absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant/40 hover:text-on-surface"
                                        >
                                            <X size={12} />
                                        </button>
                                    )}
                                </div>
                            )}
                            <button 
                                onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                                className="p-1.5 hover:bg-surface-container-high rounded-lg transition-colors text-on-surface-variant"
                                title={isSidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
                            >
                                {isSidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
                            </button>
                        </div>
                        
                        {!isSidebarCollapsed && (
                            <div className="flex items-center justify-between px-1">
                                <label className="flex items-center gap-2 cursor-pointer group">
                                    <div 
                                        data-demo="show-empty-toggle"
                                        onClick={() => setShowEmptyFields(!showEmptyFields)}
                                        className={`w-7 h-4 rounded-full relative transition-colors duration-200 ${showEmptyFields ? 'bg-primary' : 'bg-outline-variant/50'}`}
                                    >
                                        <div className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full transition-transform duration-200 ${showEmptyFields ? 'translate-x-3' : ''}`} />
                                    </div>
                                    <span className="text-[10px] font-bold text-on-surface-variant group-hover:text-primary transition-colors">
                                        Show Empty Fields
                                    </span>
                                </label>
                                <div className="text-[10px] text-on-surface-variant/40 font-medium">
                                    {showEmptyFields ? 'All Fields' : 'Populated Only'}
                                </div>
                            </div>
                        )}
                    </div>
                    
                    {!isSidebarCollapsed && (
                        <div className="flex-1 overflow-y-auto custom-scrollbar">
                            {/* Suggested Collections Section */}
                            <div className="border-b border-outline-variant/10">
                                <button 
                                    type="button"
                                    data-demo="suggested-collections"
                                    onClick={() => setIsSuggestedCollectionsExpanded(!isSuggestedCollectionsExpanded)}
                                    className="w-full flex items-center justify-between px-4 py-3 hover:bg-surface-container-high transition-colors"
                                >
                                    <div className="flex items-center gap-2 text-tertiary">
                                        <Cpu size={16} />
                                        <span className="text-xs font-bold uppercase tracking-wider">Suggested Collections</span>
                                        <span className="bg-tertiary/10 text-tertiary text-[10px] px-1.5 py-0.5 rounded-sm">{SUGGESTED_COLLECTIONS.length}</span>
                                    </div>
                                    <ChevronDown size={14} className={`transition-transform duration-200 ${isSuggestedCollectionsExpanded ? '' : '-rotate-90'}`} />
                                </button>
                                
                                {isSuggestedCollectionsExpanded && (
                                    <div className="px-2 pb-3 space-y-1">
                                        {SUGGESTED_COLLECTIONS.map(col => {
                                            const isActive = activeCollectionIds.includes(col.id);
                                            const preview = getCollectionPreview(col);
                                            const explainerByName: Record<string, string> = {
                                                'Your Activity': 'Fields related to the ones you edit most often.\n\nThe gateway takes the last 5 distinct fields you updated on any employee, encodes their Folder > Card > Field path into an 8,192-bit context-packet vector, and compares it against the catalogue fields. You see the 3 closest matches.',
                                                'Role Profile': 'Fields that peers in the same role have populated, but this employee is still missing.\n\nThe gateway checks up to 25 peers who share this employee\'s Title or Department, collects the fields they have filled in that are blank on this profile, and encodes them as a path-aware context packet to rank the 3 closest catalogue fields.',
                                                'Areas of Concern': 'Compliance, licensing, and background-screening fields across the catalogue.\n\nThe gateway encodes a Compliance & Safety context packet (License Expiry Status, Background Check Status, Drug Screen Status, MVR Status, Open Audit Findings, and Safety Compliance Incidents) and returns the 3 closest risk and compliance fields.',
                                                'Subject Missing Fields': 'Fields populated on the 5 employees whose overall field footprint overlaps most with this person.\n\n1) Count how many populated fields each employee shares with this subject.\n2) Select the 5 closest peers by that overlap count.\n3) List the fields those peers have filled in that this subject is missing, ordered by frequency.\n\nThis bucket runs as a pure SQL query without the HDC engine.',
                                            };
                                            const isDeptActivity = col.id === 'sem-2';
                                            const explainer = isDeptActivity
                                                ? `Fields related to what colleagues in your department have updated in the past 30 days.\n\nThe gateway pulls up to 10 fields recently edited by other members of your department, encodes their Folder > Card > Field path into a context-packet vector, and returns the 3 closest catalogue matches.`
                                                : explainerByName[col.name] || `Suggested by the semantic engine. Includes: ${preview}`;
                                            return (
                                                <div key={col.id}>
                                                <div 
                                                    data-demo={`collection-${col.id === 'sem-1' ? 'your-activity' : col.id === 'sem-2' ? 'dept-activity' : col.id === 'sem-5' ? 'missing-fields' : col.id}`}
                                                    onClick={() => toggleCollection(col)}
                                                    title={`Includes: ${preview}`}
                                                    className={`group flex items-center justify-between p-2 rounded-lg cursor-pointer transition-all ${
                                                        isActive 
                                                            ? 'bg-tertiary/10 ring-1 ring-tertiary/30' 
                                                            : 'hover:bg-surface-container-high'
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <Cpu 
                                                            size={14} 
                                                            className={isActive ? 'text-tertiary' : 'text-secondary shrink-0'} 
                                                        />
                                                        <div className="min-w-0">
                                                            <p className={`text-[11px] font-bold truncate ${isActive ? 'text-tertiary' : 'text-on-surface'}`}>
                                                                {col.name}
                                                            </p>
                                                            <p className="text-[9px] text-outline truncate italic">
                                                                {preview}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={(e) => { e.stopPropagation(); setOpenExplainerId(openExplainerId === col.id ? null : col.id); }}
                                                        aria-label={`Why am I seeing "${col.name}"?`}
                                                        className={`shrink-0 ml-2 px-2 py-1 rounded-md text-[9px] font-bold uppercase tracking-wider transition-colors flex items-center gap-1 ${openExplainerId === col.id ? 'bg-tertiary text-on-tertiary' : 'bg-tertiary/10 text-tertiary hover:bg-tertiary/20'}`}
                                                    >
                                                        <Info size={10} /> Why?
                                                    </button>
                                                </div>
                                                {openExplainerId === col.id && (
                                                    <div className="mx-2 mb-2 p-3 bg-tertiary/5 border border-tertiary/20 rounded-lg text-[11px] text-on-surface-variant whitespace-pre-line leading-relaxed animate-in fade-in slide-in-from-top-1 duration-200">
                                                        <div className="text-[9px] font-bold uppercase tracking-wider text-tertiary mb-1">Why am I seeing this?</div>
                                                        {explainer}
                                                    </div>
                                                )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* Collections Section */}
                            <div className="border-b border-outline-variant/10">
                                <button 
                                    onClick={() => setIsCollectionsExpanded(!isCollectionsExpanded)}
                                    className="w-full flex items-center justify-between px-4 py-3 hover:bg-surface-container-high transition-colors"
                                >
                                    <div className="flex items-center gap-2 text-primary">
                                        <Library size={16} />
                                        <span className="text-xs font-bold uppercase tracking-wider">Collections</span>
                                        <span className="bg-primary/10 text-primary text-[10px] px-1.5 py-0.5 rounded-sm">{collections.length}</span>
                                    </div>
                                    <ChevronDown size={14} className={`transition-transform duration-200 ${isCollectionsExpanded ? '' : '-rotate-90'}`} />
                                </button>
                                
                                {isCollectionsExpanded && (
                                    <div className="px-2 pb-3 space-y-1">
                                        {collections.map(col => {
                                            const isActive = activeCollectionIds.includes(col.id);
                                            const preview = getCollectionPreview(col);
                                            return (
                                                <div 
                                                    key={col.id}
                                                    onClick={() => toggleCollection(col)}
                                                    title={`Includes: ${preview}`}
                                                    className={`group flex items-center justify-between p-2 rounded-lg cursor-pointer transition-all ${
                                                        isActive 
                                                            ? 'bg-primary/10 ring-1 ring-primary/30' 
                                                            : 'hover:bg-surface-container-high'
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <Bookmark 
                                                            size={14} 
                                                            className={isActive ? 'text-primary' : 'text-secondary shrink-0'} 
                                                            fill={isActive ? 'currentColor' : 'none'}
                                                        />
                                                        <div className="min-w-0">
                                                            <p className={`text-[11px] font-bold truncate ${isActive ? 'text-primary' : 'text-on-surface'}`}>
                                                                {col.name}
                                                            </p>
                                                            <p className="text-[9px] text-outline truncate italic">
                                                                {preview} · By {col.createdBy}
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                        <button 
                                                            onClick={(e) => editCollection(col, e)}
                                                            className="p-1 hover:bg-primary/10 rounded text-primary"
                                                            title="Edit Collection"
                                                        >
                                                            <Edit3 size={12} />
                                                        </button>
                                                        <button 
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                // Mock sharing
                                                                alert(`Collection "${col.name}" shared! Link copied to clipboard.`);
                                                            }}
                                                            className="p-1 hover:bg-secondary/10 rounded text-secondary"
                                                            title="Share Collection"
                                                        >
                                                            <Share2 size={12} />
                                                        </button>
                                                        <button 
                                                            onClick={(e) => deleteCollection(col.id, e)}
                                                            className="p-1 hover:bg-error/10 rounded text-error"
                                                            title="Delete Collection"
                                                        >
                                                            <Trash2 size={12} />
                                                        </button>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                        {collections.length === 0 && (
                                            <p className="text-[10px] text-center py-4 text-on-surface-variant/40 italic">No collections yet</p>
                                        )}
                                    </div>
                                )}
                            </div>

                            {/* Tree View Section */}
                            <div className="p-4 space-y-1">
                                <div className="flex items-center gap-2 text-on-surface-variant/60 mb-2 px-1">
                                    <Network size={14} />
                                    <span className="text-[10px] font-bold uppercase tracking-wider">Fields Explorer</span>
                                </div>
                                {filteredFields.length > 0 ? (
                                    renderTree(filteredFields)
                                ) : (
                                    <div className="text-center py-8">
                                        <p className="text-xs text-on-surface-variant/40">No results found</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                {/* Save Collection Modal Overlay */}
                {isSavingCollection && (
                    <div className="absolute inset-0 z-50 flex items-center justify-center bg-surface-dim/40 backdrop-blur-sm animate-in fade-in duration-200">
                        <div className="bg-surface-container-lowest p-6 rounded-2xl shadow-2xl border border-outline-variant/20 w-full max-w-sm mx-4 animate-in zoom-in-95 duration-200">
                            <h4 className="text-lg font-bold mb-4 flex items-center gap-2">
                                <Save className="text-primary" size={20} />
                                {editingCollectionId ? 'Edit Collection' : 'Save Collection'}
                            </h4>
                            <p className="text-xs text-on-surface-variant mb-4">
                                {editingCollectionId 
                                    ? `Rename your collection or update its contents.` 
                                    : `Save the current selection (${selectedItemIds.length} items) as a reusable collection.`}
                            </p>
                            <input 
                                autoFocus
                                type="text"
                                placeholder="Collection name..."
                                className={`w-full bg-surface-container-low border border-outline-variant/50 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary ${editingCollectionId && (selectedItemIds.length > 0 || selectedFieldIds.length > 0 || activeCollectionIds.length > 0) ? 'mb-4' : 'mb-6'}`}
                                value={newCollectionName}
                                onChange={(e) => setNewCollectionName(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && handleSaveCollection()}
                            />
                            {editingCollectionId && (selectedItemIds.length > 0 || selectedFieldIds.length > 0 || activeCollectionIds.length > 0) && (
                                <label className="flex items-center gap-2 mb-6 cursor-pointer">
                                    <input 
                                        type="checkbox" 
                                        checked={updateContents}
                                        onChange={(e) => setUpdateContents(e.target.checked)}
                                        className="rounded border-outline-variant/50 text-primary focus:ring-primary"
                                    />
                                    <span className="text-sm text-on-surface-variant">Overwrite contents with current selection</span>
                                </label>
                            )}
                            <div className="flex justify-end gap-3">
                                <button 
                                    onClick={() => {
                                        setIsSavingCollection(false);
                                        setEditingCollectionId(null);
                                        setUpdateContents(false);
                                    }}
                                    className="px-4 py-2 text-sm font-bold text-on-surface-variant hover:bg-surface-container-high rounded-lg transition-colors"
                                >
                                    Cancel
                                </button>
                                <button 
                                    onClick={handleSaveCollection}
                                    disabled={!newCollectionName.trim()}
                                    className="px-4 py-2 text-sm font-bold bg-primary text-on-primary rounded-lg hover:bg-primary-container transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    Save
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Add Field Modal Overlay */}
                {isAddFieldOpen && (
                    <div className="absolute inset-0 z-50 flex items-center justify-center bg-surface-dim/40 backdrop-blur-sm animate-in fade-in duration-200">
                        <div className="bg-surface-container-lowest p-6 rounded-2xl shadow-2xl border border-outline-variant/20 w-full max-w-xl mx-4 max-h-[80%] flex flex-col animate-in zoom-in-95 duration-200">
                            <div className="flex items-center justify-between mb-4">
                                <h4 className="text-lg font-bold flex items-center gap-2">
                                    <Plus className="text-primary" size={20} />
                                    Quick Field Editor
                                </h4>
                                <button 
                                    onClick={() => setIsAddFieldOpen(false)}
                                    className="p-1 hover:bg-surface-container-high rounded-md text-on-surface-variant/40 hover:text-on-surface transition-colors"
                                >
                                    <X size={16} />
                                </button>
                            </div>
                            <p className="text-xs text-on-surface-variant mb-3">
                                Search for any custom field across all folders and cards. Click a field to edit its value directly.
                            </p>
                            <div className="relative mb-4">
                                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant/40" />
                                <input 
                                    autoFocus
                                    type="text"
                                    placeholder="Search by field name, card, or folder..."
                                    className="w-full bg-surface-container-low border border-outline-variant/50 rounded-lg pl-9 pr-8 py-2.5 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                                    value={addFieldSearch}
                                    onChange={(e) => setAddFieldSearch(e.target.value)}
                                />
                                {addFieldSearch && (
                                    <button 
                                        onClick={() => setAddFieldSearch('')}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant/40 hover:text-on-surface"
                                    >
                                        <X size={14} />
                                    </button>
                                )}
                            </div>
                            <div className="text-[10px] font-bold text-on-surface-variant/50 uppercase tracking-wider mb-2 px-1">
                                {addFieldResults.length} field{addFieldResults.length !== 1 ? 's' : ''} found
                            </div>
                            <div className="flex-1 overflow-y-auto space-y-1 custom-scrollbar min-h-0 max-h-100">
                                {addFieldResults.map(({ field, card, path }) => {
                                    const isEditing = addFieldEditingId === field.id;
                                    const isEmpty = field.value === null || field.value === '' ;
                                    return (
                                        <div 
                                            key={field.id}
                                            className={`rounded-lg border transition-all ${
                                                isEditing 
                                                    ? 'border-primary bg-primary/5 p-4' 
                                                    : 'border-outline-variant/10 hover:border-outline-variant/30 hover:bg-surface-container-low p-3 cursor-pointer'
                                            }`}
                                            onClick={() => {
                                                if (!isEditing) {
                                                    setAddFieldEditingId(field.id);
                                                    setAddFieldEditValue(field.value || (field.type === 'Checkbox' ? 'false' : ''));
                                                }
                                            }}
                                        >
                                            <div className="flex items-center justify-between mb-1">
                                                <div className="flex items-center gap-2 min-w-0">
                                                    <span className="text-[9px] font-bold text-on-surface-variant/40 uppercase tracking-wider shrink-0">{field.type}</span>
                                                    <span className="text-xs font-bold text-on-surface truncate">{field.name}</span>
                                                </div>
                                                {!isEditing && (
                                                    <span className={`text-xs shrink-0 ml-2 ${isEmpty ? 'text-on-surface-variant/30 italic' : 'text-on-surface-variant font-medium'}`}>
                                                        {isEmpty ? 'Not set' : (field.type === 'Checkbox' ? (field.value === 'true' ? 'Yes' : 'No') : field.value)}
                                                    </span>
                                                )}
                                            </div>
                                            <p className="text-[10px] text-on-surface-variant/40 truncate">
                                                {path.join(' / ')} / {card.name}
                                            </p>
                                            {isEditing && (
                                                <div className="mt-3 space-y-3">
                                                    {field.type === 'Dropdown' ? (
                                                        <select
                                                            autoFocus
                                                            className="w-full bg-surface-container-low border border-outline-variant/50 rounded-lg px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                                                            value={addFieldEditValue}
                                                            onChange={(e) => setAddFieldEditValue(e.target.value)}
                                                        >
                                                            <option value="">Select an option...</option>
                                                            {field.options?.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                                                        </select>
                                                    ) : field.type === 'Checkbox' ? (
                                                        <label className="flex items-center gap-3 cursor-pointer">
                                                            <input
                                                                autoFocus
                                                                type="checkbox"
                                                                className="w-5 h-5 text-primary bg-surface-container-low border-outline-variant/50 rounded focus:ring-primary cursor-pointer"
                                                                checked={addFieldEditValue === 'true'}
                                                                onChange={(e) => setAddFieldEditValue(e.target.checked ? 'true' : 'false')}
                                                            />
                                                            <span className="text-sm text-on-surface">{addFieldEditValue === 'true' ? 'Yes' : 'No'}</span>
                                                        </label>
                                                    ) : (
                                                        <input
                                                            autoFocus
                                                            type={field.type === 'Date Selection' ? 'date' : field.type === 'Number' ? 'number' : 'text'}
                                                            className="w-full bg-surface-container-low border border-outline-variant/50 rounded-lg px-3 py-2 text-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                                                            value={addFieldEditValue}
                                                            onChange={(e) => setAddFieldEditValue(e.target.value)}
                                                            onKeyDown={(e) => {
                                                                if (e.key === 'Enter') {
                                                                    const newVal = addFieldEditValue.trim() === '' ? null : addFieldEditValue;
                                                                    onUpdateField(field.id, newVal, 'User');
                                                                    setAddFieldEditingId(null);
                                                                } else if (e.key === 'Escape') {
                                                                    setAddFieldEditingId(null);
                                                                }
                                                            }}
                                                            placeholder={`Enter ${field.name.toLowerCase()}...`}
                                                        />
                                                    )}
                                                    <div className="flex justify-end gap-2">
                                                        <button
                                                            onClick={(e) => { e.stopPropagation(); setAddFieldEditingId(null); }}
                                                            className="px-3 py-1.5 text-xs font-bold text-on-surface-variant hover:bg-surface-container-high rounded-lg transition-colors"
                                                        >
                                                            Cancel
                                                        </button>
                                                        <button
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                const newVal = addFieldEditValue.trim() === '' ? null : addFieldEditValue;
                                                                onUpdateField(field.id, newVal, 'User');
                                                                setAddFieldEditingId(null);
                                                            }}
                                                            className="px-3 py-1.5 text-xs font-bold bg-primary text-on-primary rounded-lg hover:bg-primary-container transition-colors"
                                                        >
                                                            Save
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                                {addFieldResults.length === 0 && (
                                    <div className="py-8 text-center text-on-surface-variant/30">
                                        <Search size={32} className="mx-auto mb-3 opacity-20" />
                                        <p className="text-sm font-medium">No fields match "{addFieldSearch}"</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* Content Area */}
                <div data-demo="field-cards-grid" className="flex-1 p-6 bg-surface-container-lowest overflow-y-auto flex flex-col custom-scrollbar">
                    {selectedDataItems.length > 0 ? (
                        <div className="space-y-12">
                            {selectedDataItems.map((item, index) => {
                                if (item.type === 'collection') {
                                    const isSuggested = item.collection.id.startsWith('sc-') || item.collection.id.startsWith('sem-');
                                    const cardsWithFields: { card: CustomCard, folderPath: string[], fields: CustomField[] }[] = [];
                                    const traverse = (folders: CustomFolder[], path: string[] = []) => {
                                        for (const folder of folders) {
                                            const currentPath = [...path, folder.name];
                                            if (folder.cards) {
                                                for (const card of folder.cards) {
                                                    let validFields = card.fields.filter(f => item.collection.fieldIds?.includes(f.id));
                                                    if (!showEmptyFields && !isSuggested) {
                                                        validFields = validFields.filter(hasValue);
                                                    }
                                                    if (validFields.length > 0) {
                                                        cardsWithFields.push({ card, folderPath: currentPath, fields: validFields });
                                                    }
                                                }
                                            }
                                            if (folder.folders) traverse(folder.folders, currentPath);
                                        }
                                    };
                                    traverse(employee.customFields);

                                    return (
                                        <div key={`collection-${item.collection.id}`} className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                                            <div className="mb-6 flex items-center justify-between">
                                                <div>
                                                    <p className={`text-[10px] font-bold ${isSuggested ? 'text-tertiary' : 'text-primary'} uppercase tracking-widest mb-1`}>
                                                        {isSuggested ? 'Suggested Collection' : 'Collection'}
                                                    </p>
                                                    <h4 className="text-xl font-bold font-headline flex items-center gap-2">
                                                        {isSuggested ? (
                                                            <Cpu size={20} className="text-tertiary" />
                                                        ) : (
                                                            <Bookmark size={20} className="text-primary" fill="currentColor" />
                                                        )}
                                                        {item.collection.name}
                                                    </h4>
                                                </div>
                                                {!isDefaultView && (
                                                    <button 
                                                        onClick={() => toggleCollection(item.collection)}
                                                        className="p-1 hover:bg-surface-container-low rounded-md text-on-surface-variant/40 hover:text-error transition-colors"
                                                    >
                                                        <X size={16} />
                                                    </button>
                                                )}
                                            </div>
                                            
                                            <div className="space-y-8">
                                                {cardsWithFields.map((cwf, i) => (
                                                    <div key={i}>
                                                        <h5 className="text-sm font-bold text-on-surface-variant mb-4 flex items-center gap-2">
                                                            <LayoutTemplate size={16} />
                                                            {cwf.folderPath.join(' / ')} / {cwf.card.name}
                                                        </h5>
                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                            {cwf.fields.map(field => (
                                                                <FieldCard 
                                                                    key={field.id} 
                                                                    field={field} 
                                                                    onUpdate={onUpdateField}
                                                                    isSelected={selectedFieldIds.includes(field.id)}
                                                                    onToggleSelect={toggleFieldSelection}
                                                                />
                                                            ))}
                                                        </div>
                                                    </div>
                                                ))}
                                                {cardsWithFields.length === 0 && (
                                                    <div className="py-12 flex items-center justify-center flex-col text-on-surface-variant/30 border-2 border-dashed border-outline-variant/10 rounded-xl">
                                                        <Bookmark size={48} className="mb-4 opacity-20" />
                                                        <p className="text-sm font-medium">No fields in this collection</p>
                                                    </div>
                                                )}
                                            </div>
                                            {index < selectedDataItems.length - 1 && (
                                                <div className="mt-12 border-t border-outline-variant/10" />
                                            )}
                                        </div>
                                    );
                                }

                                return (
                                    <div key={`${item.type}-${item.type === 'folder' ? item.folder.id : item.card.id}`} className="animate-in fade-in slide-in-from-bottom-2 duration-300">
                                    <div className="mb-6 flex items-center justify-between">
                                        <div>
                                            <p className="text-[10px] font-bold text-primary uppercase tracking-widest mb-1">
                                                {item.type === 'folder' ? 'Directory' : 'Card'} / {item.path.join(' / ')}
                                            </p>
                                            <h4 className="text-xl font-bold font-headline flex items-center gap-2">
                                                {item.type === 'folder' ? <Folder size={20} className="text-primary" /> : <LayoutTemplate size={20} className="text-primary" />}
                                                {item.type === 'folder' ? item.folder.name : item.card.name}
                                            </h4>
                                        </div>
                                        {!isDefaultView && (
                                            <button 
                                                onClick={() => toggleSelection(item.type === 'folder' ? item.folder.id : item.card.id)}
                                                className="p-1 hover:bg-surface-container-low rounded-md text-on-surface-variant/40 hover:text-error transition-colors"
                                            >
                                                <X size={16} />
                                            </button>
                                        )}
                                    </div>

                                    {item.type === 'folder' ? (
                                        (() => {
                                            const folderCards = item.folder.cards || [];
                                            const filteredFolderCards = showEmptyFields 
                                                ? folderCards 
                                                : folderCards.filter(c => c.fields.some(hasValue));

                                            return filteredFolderCards.length > 0 ? (
                                                <div className="space-y-8">
                                                    {filteredFolderCards.map(card => {
                                                        const fieldsToShow = showEmptyFields 
                                                            ? card.fields 
                                                            : card.fields.filter(hasValue);
                                                        
                                                        return (
                                                            <div key={card.id}>
                                                                <h5 className="text-sm font-bold text-on-surface-variant mb-4 flex items-center gap-2">
                                                                    <LayoutTemplate size={16} />
                                                                    {card.name}
                                                                </h5>
                                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                                    {fieldsToShow.map(field => (
                                                                        <FieldCard 
                                                                            key={field.id} 
                                                                            field={field} 
                                                                            onUpdate={onUpdateField}
                                                                            isSelected={selectedFieldIds.includes(field.id)}
                                                                            onToggleSelect={toggleFieldSelection}
                                                                        />
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            ) : (
                                                <div className="py-12 flex items-center justify-center flex-col text-on-surface-variant/30 border-2 border-dashed border-outline-variant/10 rounded-xl">
                                                    <FolderOpen size={48} className="mb-4 opacity-20" />
                                                    <p className="text-sm font-medium">
                                                        {showEmptyFields ? "No cards in this folder" : "No populated cards in this folder"}
                                                    </p>
                                                </div>
                                            );
                                        })()
                                    ) : (
                                        (() => {
                                            const fieldsToShow = showEmptyFields 
                                                ? item.card.fields 
                                                : item.card.fields.filter(hasValue);

                                            return fieldsToShow.length > 0 ? (
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    {fieldsToShow.map(field => (
                                                        <FieldCard 
                                                            key={field.id} 
                                                            field={field} 
                                                            onUpdate={onUpdateField}
                                                            isSelected={selectedFieldIds.includes(field.id)}
                                                            onToggleSelect={toggleFieldSelection}
                                                        />
                                                    ))}
                                                </div>
                                            ) : (
                                                <div className="py-12 flex items-center justify-center flex-col text-on-surface-variant/30 border-2 border-dashed border-outline-variant/10 rounded-xl">
                                                    <LayoutTemplate size={48} className="mb-4 opacity-20" />
                                                    <p className="text-sm font-medium">
                                                        {showEmptyFields ? "No fields in this card" : "No populated fields in this card"}
                                                    </p>
                                                </div>
                                            );
                                        })()
                                    )}
                                    {index < selectedDataItems.length - 1 && (
                                        <div className="mt-12 border-t border-outline-variant/10" />
                                    )}
                                </div>
                            );
                        })}
                    </div>
                    ) : (
                        <div className="flex-1 flex items-center justify-center flex-col text-on-surface-variant/30">
                            <div className="w-24 h-24 rounded-full bg-surface-container-low flex items-center justify-center mb-4">
                                <Network size={40} className="opacity-20" />
                            </div>
                            <p className="text-sm font-medium">Select folders or cards from the sidebar to explore fields</p>
                            <p className="text-xs mt-1">You can select multiple items to view them together</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
