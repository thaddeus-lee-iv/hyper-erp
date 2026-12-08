import React, { useState, useEffect } from 'react';
import { Employee, Event, Client, DispatchRecord } from '../types';
import { MapPin, Calendar, CheckCircle2, Play, Building2, User } from 'lucide-react';

interface DispatchBoardProps {
    employees: Employee[];
}

export default function DispatchBoard({ employees }: DispatchBoardProps) {
    const [events, setEvents] = useState<Event[]>([]);
    const [clients, setClients] = useState<Client[]>([]);
    const [dispatches, setDispatches] = useState<DispatchRecord[]>([]);
    const [loading, setLoading] = useState(true);

    const [selectedEmployee, setSelectedEmployee] = useState('');
    const [selectedEvent, setSelectedEvent] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const fetchData = async () => {
        try {
            const [eventsRes, clientsRes, dispatchesRes] = await Promise.all([
                fetch('/api/events'),
                fetch('/api/clients'),
                fetch('/api/dispatches')
            ]);
            
            const eventsData = await eventsRes.json();
            const clientsData = await clientsRes.json();
            const dispatchesData = await dispatchesRes.json();
            
            setEvents(eventsData);
            setClients(clientsData);
            setDispatches(dispatchesData);
        } catch (err) {
            console.error('Failed to load dispatch data', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleCreateDispatch = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedEmployee || !selectedEvent) return;
        
        setIsSubmitting(true);
        try {
            const newId = `disp-${Date.now()}`;
            const res = await fetch('/api/dispatches', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: newId,
                    employeeId: selectedEmployee,
                    eventId: selectedEvent,
                    status: 'Scheduled'
                })
            });
            if (res.ok) {
                await fetchData();
                setSelectedEmployee('');
                setSelectedEvent('');
            }
        } catch (err) {
            console.error(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleUpdateStatus = async (id: string, action: 'arrive' | 'complete') => {
        try {
            const now = new Date().toISOString();
            const payload = action === 'arrive' 
                ? { status: 'Active', dateArrived: now }
                : { status: 'Completed', dateReleased: now };
                
            await fetch(`/api/dispatches/${id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            fetchData();
        } catch (err) {
            console.error('Failed to update status', err);
        }
    };

    if (loading) {
        return <div className="p-8 text-center text-outline-variant font-medium">Loading Dispatch Data...</div>;
    }

    return (
        <div className="space-y-8">
            <header className="flex justify-between items-end">
                <div>
                    <h1 className="text-3xl font-extrabold text-on-surface tracking-tight font-headline">Dispatch Board</h1>
                    <p className="text-on-surface-variant font-medium mt-1 text-sm">Manage employee assignments and deployments</p>
                </div>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Assignment Form */}
                <div className="lg:col-span-1 bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-outline-variant/10 self-start">
                    <h2 className="text-lg font-bold mb-4 border-b border-outline-variant/20 pb-3">New Assignment</h2>
                    <form onSubmit={handleCreateDispatch} className="space-y-4">
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-on-surface-variant/80 uppercase tracking-wider">Employee</label>
                            <select 
                                required
                                value={selectedEmployee}
                                onChange={(e) => setSelectedEmployee(e.target.value)}
                                className="w-full bg-surface-container-low border border-outline-variant/20 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-primary/40 focus:border-primary outline-none transition-all"
                            >
                                <option value="" disabled>Select Employee...</option>
                                {employees.map(e => (
                                    <option key={e.id} value={e.id}>{e.firstName} {e.lastName} ({e.title})</option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-bold text-on-surface-variant/80 uppercase tracking-wider">Event / Location</label>
                            <select 
                                required
                                value={selectedEvent}
                                onChange={(e) => setSelectedEvent(e.target.value)}
                                className="w-full bg-surface-container-low border border-outline-variant/20 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-primary/40 focus:border-primary outline-none transition-all"
                            >
                                <option value="" disabled>Select Event...</option>
                                {events.map(e => (
                                    <option key={e.id} value={e.id}>{e.title} - {e.clientName}</option>
                                ))}
                            </select>
                        </div>

                        <button 
                            type="submit" 
                            disabled={isSubmitting || !selectedEmployee || !selectedEvent}
                            className="w-full mt-4 bg-primary text-on-primary font-bold py-3 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:bg-primary/90 transition-colors shadow-sm"
                        >
                            {isSubmitting ? 'Assigning...' : 'Dispatch Employee'}
                        </button>
                    </form>
                </div>

                {/* Active Dispatches */}
                <div className="lg:col-span-2 space-y-4">
                    {dispatches.length === 0 ? (
                        <div className="bg-surface-container-low rounded-2xl p-10 text-center border border-outline-variant/10">
                            <MapPin className="mx-auto h-12 w-12 text-outline mb-4" />
                            <h3 className="text-lg font-semibold text-on-surface">No Active Dispatches</h3>
                            <p className="text-on-surface-variant text-sm mt-1">Assign an employee to see them here.</p>
                        </div>
                    ) : (
                        dispatches.map(dispatch => {
                            const emp = employees.find(e => e.id === dispatch.EmployeeId);
                            const employeeName = emp ? `${emp.firstName} ${emp.lastName}` : dispatch.EmployeeId;
                            const evt = events.find(e => e.id === dispatch.EventId);
                            const clientName = evt?.clientName || dispatch.Location || dispatch.Department;

                            return (
                            <div key={dispatch.Id} className="bg-surface-container-lowest rounded-2xl p-5 shadow-sm border border-outline-variant/10 flex flex-col sm:flex-row gap-4 justify-between transition-all hover:shadow-md">
                                <div className="space-y-2">
                                    <div className="flex items-center gap-2">
                                        <span className={`px-2.5 py-1 text-xs font-extrabold rounded-md uppercase tracking-wide
                                            ${dispatch.Status === 'Completed' ? 'bg-green-500/10 text-green-700' :
                                              dispatch.Status === 'Active' ? 'bg-primary/10 text-primary' : 
                                              'bg-yellow-500/10 text-yellow-700'}`}>
                                            {dispatch.Status}
                                        </span>
                                        <span className="text-xs font-bold text-outline uppercase">{new Date(dispatch.DateArrived || Date.now()).toLocaleDateString()}</span>
                                    </div>
                                    <h3 className="text-lg font-bold text-on-surface flex items-center gap-2">
                                        <User size={18} className="text-primary" />
                                        {employeeName}
                                    </h3>
                                    <div className="space-y-1 text-sm text-on-surface-variant">
                                        <div className="flex items-center gap-2">
                                            <Building2 size={14} className="opacity-70" /> {dispatch.Title} ({clientName})
                                        </div>
                                    </div>
                                    
                                    <div className="text-xs bg-surface-container py-2 px-3 rounded-lg grid grid-cols-2 gap-4 mt-3">
                                        <div>
                                            <span className="text-outline uppercase font-semibold text-[0.65rem]">Arrived</span>
                                            <p className="font-medium text-on-surface">{dispatch.DateArrived ? new Date(dispatch.DateArrived).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'Pending'}</p>
                                        </div>
                                        <div>
                                            <span className="text-outline uppercase font-semibold text-[0.65rem]">Released</span>
                                            <p className="font-medium text-on-surface">{dispatch.DateReleased ? new Date(dispatch.DateReleased).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'Pending'}</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex sm:flex-col gap-2 justify-center shrink-0">
                                    {dispatch.Status === 'Scheduled' && (
                                        <button 
                                            onClick={() => handleUpdateStatus(dispatch.Id, 'arrive')}
                                            className="flex-1 bg-primary/10 hover:bg-primary/20 text-primary font-bold text-sm py-2 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                                        >
                                            <Play size={16} /> Check In
                                        </button>
                                    )}
                                    {dispatch.Status === 'Active' && (
                                        <button 
                                            onClick={() => handleUpdateStatus(dispatch.Id, 'complete')}
                                            className="flex-1 bg-green-500/10 hover:bg-green-500/20 text-green-700 font-bold text-sm py-2 px-4 rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer"
                                        >
                                            <CheckCircle2 size={16} /> Complete
                                        </button>
                                    )}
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
