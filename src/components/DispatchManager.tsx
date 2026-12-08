import React, { useState, useEffect } from 'react';
import { MapPin, CheckCircle2, Play, Activity, Link as LinkIcon, User, Clock, CheckCircle, Trash2, Edit2, X, Save } from 'lucide-react';
import { Employee, DispatchRecord } from '../types';

interface DispatchManagerProps {
    employeeId?: string;
    borderless?: boolean;
}

export default function DispatchManager({ employeeId }: DispatchManagerProps) {
    const [dispatches, setDispatches] = useState<DispatchRecord[]>([]);
    const [events, setEvents] = useState<any[]>([]);
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [loading, setLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editData, setEditData] = useState<Partial<DispatchRecord>>({});

    // Form State for Global Mode
    const [formData, setFormData] = useState({
        EmployeeId: '',
        EventId: '',
        Position: 'Guard',
        RateType: 'Hourly',
        Rate: '',
        Status: 'Scheduled'
    });

    const fetchData = async () => {
        try {
            const url = employeeId 
                ? `/api/employees/${employeeId}/dispatches`
                : '/api/dispatches';
            
            const [dispatchesRes, eventsRes, employeesRes] = await Promise.all([
                fetch(url),
                fetch('/api/events?limit=100'),
                // Lightweight list only; omit nested EAV attributes
                fetch('/api/employees?limit=50&page=1')
            ]);
            
            const dispatchesData = await dispatchesRes.json();
            const eventsData = await eventsRes.json();
            const employeesData = await employeesRes.json();
            
            setDispatches(dispatchesData);
            setEvents(eventsData);
            setEmployees(employeesData);
            
            if (!employeeId && eventsData.length > 0 && employeesData.length > 0 && !formData.EmployeeId) {
                setFormData(prev => ({
                    ...prev,
                    EmployeeId: employeesData[0].id,
                    EventId: eventsData[0].Id
                }));
            }
        } catch (err) {
            console.error('Failed to load dispatch data', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
        setEditingId(null);
    }, [employeeId]);

    const handleUpdateDispatch = async (id: string, updates: Partial<DispatchRecord>) => {
        try {
            const res = await fetch(`/api/dispatches/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(updates)
            });
            if (res.ok) {
                await fetchData();
                setEditingId(null);
            }
        } catch (err) {
            console.error('Update failed', err);
        }
    };

    const handleDeleteDispatch = async (id: string) => {
        if (!window.confirm('Are you sure you want to delete this dispatch?')) return;
        try {
            const res = await fetch(`/api/dispatches/${id}`, {
                method: 'DELETE'
            });
            if (res.ok) {
                await fetchData();
            }
        } catch (err) {
            console.error('Delete failed', err);
        }
    };

    const handleCreateDispatch = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const res = await fetch('/api/dispatches', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: `dsp-${Date.now()}`,
                    employeeId: formData.EmployeeId,
                    eventId: formData.EventId,
                    position: formData.Position,
                    rateType: formData.RateType,
                    rate: formData.Rate,
                    status: formData.Status
                })
            });
            if (res.ok) {
                await fetchData();
                setFormData(prev => ({
                    ...prev,
                    Position: 'Guard',
                    RateType: 'Hourly',
                    Rate: '',
                    Status: 'Scheduled'
                }));
            }
        } catch (err) {
            console.error(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    if (loading) {
        return <div className="p-8 text-center text-on-surface-variant font-medium">Loading dispatches...</div>;
    }

    return (
        <div className="space-y-8 h-full">
            {!employeeId && (
                <header className="flex justify-between items-end">
                    <div>
                        <h1 className="text-3xl font-extrabold text-on-surface tracking-tight font-headline flex items-center gap-3">
                            <Activity className="text-primary" size={32} />
                            Dispatch Linker
                        </h1>
                        <p className="text-on-surface-variant font-medium mt-1 text-sm flex items-center gap-2">
                            <span>Assign employees to active semantic events and track their status.</span>
                            <span className="px-2 py-0.5 bg-primary/10 text-primary font-bold text-[10px] rounded uppercase">Relational Link</span>
                        </p>
                    </div>
                </header>
            )}

            <div className={`grid grid-cols-1 ${employeeId ? '' : 'xl:grid-cols-3'} gap-6`}>
                
                {/* Assignment Form - Only in Global Mode */}
                {!employeeId && (
                    <div className="xl:col-span-1 bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-outline-variant/10 self-start">
                        <h2 className="text-lg font-bold mb-4 border-b border-outline-variant/20 pb-3 flex items-center gap-2">
                            <LinkIcon size={18} />
                            New Dispatch Assignment
                        </h2>
                        <form onSubmit={handleCreateDispatch} className="space-y-4">
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-on-surface-variant/80 uppercase tracking-wider">Employee</label>
                                <select 
                                    name="EmployeeId" 
                                    value={formData.EmployeeId} 
                                    onChange={(e) => setFormData({...formData, EmployeeId: e.target.value})} 
                                    className="w-full bg-surface-container-low border border-outline-variant/20 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-primary/40 focus:border-primary outline-none transition-all"
                                >
                                    {employees.map(emp => (
                                        <option key={emp.id} value={emp.id}>{emp.firstName} {emp.lastName} ({emp.title})</option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-on-surface-variant/80 uppercase tracking-wider">Event</label>
                                <select 
                                    name="EventId" 
                                    value={formData.EventId} 
                                    onChange={(e) => setFormData({...formData, EventId: e.target.value})} 
                                    className="w-full bg-surface-container-low border border-outline-variant/20 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-primary/40 focus:border-primary outline-none transition-all"
                                >
                                    {events.map(evt => (
                                        <option key={evt.Id} value={evt.Id}>{evt.Title} - {evt.Location}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-on-surface-variant/80 uppercase tracking-wider">Assigned Position</label>
                                <input required type="text" value={formData.Position} onChange={(e) => setFormData({...formData, Position: e.target.value})} className="w-full bg-surface-container-low border border-outline-variant/20 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-primary/40 focus:border-primary outline-none transition-all" placeholder="e.g. Guard" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-on-surface-variant/80 uppercase tracking-wider">Rate Type</label>
                                    <select value={formData.RateType} onChange={(e) => setFormData({...formData, RateType: e.target.value})} className="w-full bg-surface-container-low border border-outline-variant/20 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-primary/40 focus:border-primary outline-none transition-all">
                                        <option>Hourly</option>
                                        <option>Flat</option>
                                        <option>Salary</option>
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <label className="text-xs font-bold text-on-surface-variant/80 uppercase tracking-wider">Rate</label>
                                    <input required type="number" step="0.01" value={formData.Rate} onChange={(e) => setFormData({...formData, Rate: e.target.value})} className="w-full bg-surface-container-low border border-outline-variant/20 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-primary/40 focus:border-primary outline-none transition-all" placeholder="35.50" />
                                </div>
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-on-surface-variant/80 uppercase tracking-wider">Status</label>
                                <select value={formData.Status} onChange={(e) => setFormData({...formData, Status: e.target.value})} className="w-full bg-surface-container-low border border-outline-variant/20 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-primary/40 focus:border-primary outline-none transition-all">
                                    <option>Scheduled</option>
                                    <option>Active</option>
                                    <option>Completed</option>
                                    <option>Cancelled</option>
                                </select>
                            </div>
                            <button type="submit" disabled={isSubmitting} className="w-full mt-2 bg-primary text-on-primary font-bold py-3 text-sm rounded-xl disabled:opacity-50 hover:bg-primary/90 transition-colors shadow-sm">
                                {isSubmitting ? 'Linking...' : 'Dispatch Employee'}
                            </button>
                        </form>
                    </div>
                )}

                {/* Dispatch List */}
                <div data-demo="dispatch-list" className={`${employeeId ? 'w-full' : 'xl:col-span-2'} space-y-4`}>
                    {dispatches.length === 0 ? (
                        <div className="bg-surface-container-low rounded-2xl p-10 text-center border border-outline-variant/10">
                            <MapPin className="mx-auto h-12 w-12 text-outline mb-4 opacity-50" />
                            <h3 className="text-lg font-semibold text-on-surface">No Dispatches Found</h3>
                            <p className="text-on-surface-variant text-sm mt-1">{employeeId ? 'This employee has no historical activity.' : 'Assign an employee to an event to get started.'}</p>
                        </div>
                    ) : (
                        dispatches.map(dispatch => {
                            const isEditing = editingId === dispatch.Id;
                            
                            return (
                                <div key={dispatch.Id} className="bg-surface-container-lowest rounded-2xl p-5 shadow-sm border border-outline-variant/10 flex flex-col gap-4 transition-all hover:shadow-md">
                                    <div className="flex flex-col sm:flex-row gap-4 justify-between">
                                        <div className="space-y-2 flex-grow">
                                            <div className="flex items-center gap-2">
                                                {isEditing ? (
                                                    <select 
                                                        value={editData.Status || dispatch.Status}
                                                        onChange={(e) => setEditData({...editData, Status: e.target.value})}
                                                        className="text-[10px] font-extrabold bg-surface-container-high border-none rounded-md px-2 py-1 outline-none"
                                                    >
                                                        <option>Scheduled</option>
                                                        <option>Active</option>
                                                        <option>Completed</option>
                                                        <option>Cancelled</option>
                                                    </select>
                                                ) : (
                                                    <span className={`px-2.5 py-1 text-[10px] font-extrabold rounded-md uppercase tracking-wide
                                                        ${dispatch.Status === 'Completed' ? 'bg-green-500/10 text-green-700' :
                                                        dispatch.Status === 'Active' ? 'bg-primary/10 text-primary' : 
                                                        'bg-yellow-500/10 text-yellow-700'}`}>
                                                        {dispatch.Status}
                                                    </span>
                                                )}
                                                <span className={`px-2.5 py-1 text-[10px] font-extrabold rounded-md uppercase tracking-wide
                                                    ${dispatch.Priority === 'Critical' ? 'bg-red-500/10 text-red-700' :
                                                      dispatch.Priority === 'High' ? 'bg-orange-500/10 text-orange-700' : 
                                                      'bg-blue-500/10 text-blue-700'}`}>
                                                    PRIORITY: {dispatch.Priority}
                                                </span>
                                            </div>
                                            <h3 className="text-lg font-bold text-on-surface flex items-center gap-2 border-b border-outline-variant/10 pb-2">
                                                <User size={18} className="text-on-surface-variant opacity-70" />
                                                {!employeeId && `EMPLOYEE ${dispatch.EmployeeId.split('-')[1] || dispatch.EmployeeId}`}
                                                <span className="text-base font-medium text-on-surface-variant">{dispatch.Title} <span className="opacity-50 font-normal">@ {dispatch.Location}</span></span>
                                            </h3>
                                        </div>

                                        <div className="flex gap-2 self-start">
                                            {isEditing ? (
                                                <>
                                                    <button onClick={() => handleUpdateDispatch(dispatch.Id, editData)} className="p-2 bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-colors">
                                                        <Save size={16} />
                                                    </button>
                                                    <button onClick={() => setEditingId(null)} className="p-2 bg-surface-container-high text-on-surface-variant rounded-lg hover:bg-surface-container-highest transition-colors">
                                                        <X size={16} />
                                                    </button>
                                                </>
                                            ) : (
                                                <>
                                                    <button onClick={() => { setEditingId(dispatch.Id); setEditData({Status: dispatch.Status, DateArrived: dispatch.DateArrived, DateReleased: dispatch.DateReleased}); }} className="p-2 hover:bg-surface-container-high rounded-lg text-on-surface-variant transition-colors">
                                                        <Edit2 size={16} />
                                                    </button>
                                                    <button onClick={() => handleDeleteDispatch(dispatch.Id)} className="p-2 hover:bg-error/10 rounded-lg text-error transition-colors">
                                                        <Trash2 size={16} />
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-surface-container-low/30 rounded-xl p-4">
                                        <div>
                                            <span className="text-outline uppercase font-bold text-[0.6rem] flex items-center gap-1 mb-1">
                                                <Play size={10} className="text-primary" /> Arrival
                                            </span>
                                            {isEditing ? (
                                                <input 
                                                    type="datetime-local" 
                                                    value={editData.DateArrived ? new Date(editData.DateArrived).toISOString().slice(0, 16) : ''}
                                                    onChange={(e) => setEditData({...editData, DateArrived: e.target.value})}
                                                    className="bg-surface-container-high text-[10px] font-bold py-1 px-2 rounded outline-none"
                                                />
                                            ) : (
                                                <p className="text-xs font-bold text-on-surface">{dispatch.DateArrived ? new Date(dispatch.DateArrived).toLocaleString() : 'Not Checked In'}</p>
                                            )}
                                        </div>
                                        <div>
                                            <span className="text-outline uppercase font-bold text-[0.6rem] flex items-center gap-1 mb-1">
                                                <CheckCircle size={10} className="text-primary" /> Released
                                            </span>
                                            {isEditing ? (
                                                <input 
                                                    type="datetime-local" 
                                                    value={editData.DateReleased ? new Date(editData.DateReleased).toISOString().slice(0, 16) : ''}
                                                    onChange={(e) => setEditData({...editData, DateReleased: e.target.value})}
                                                    className="bg-surface-container-high text-[10px] font-bold py-1 px-2 rounded outline-none"
                                                />
                                            ) : (
                                                <p className="text-xs font-bold text-on-surface">{dispatch.DateReleased ? new Date(dispatch.DateReleased).toLocaleString() : 'Active / Unreleased'}</p>
                                            )}
                                        </div>
                                        <div>
                                            <span className="text-outline uppercase font-bold text-[0.6rem] flex items-center gap-1 mb-1">
                                                <Clock size={10} className="text-primary" /> Position
                                            </span>
                                            <p className="text-xs font-bold text-on-surface uppercase">{dispatch.Position}</p>
                                        </div>
                                        <div>
                                            <span className="text-outline uppercase font-bold text-[0.6rem] flex items-center gap-1 mb-1">
                                                <Activity size={10} className="text-primary" /> Call Type
                                            </span>
                                            <p className="text-xs font-bold text-on-surface uppercase">{dispatch.CallType}</p>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>
        </div>
    );
}
