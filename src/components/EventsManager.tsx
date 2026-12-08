import React, { useState, useEffect } from 'react';
import { Calendar, Building2, MapPin, Activity, ChevronRight, Info, Users } from 'lucide-react';
import EventEmployeeRecommendationsTab from './EventEmployeeRecommendationsTab';

interface HDCEvent {
    Id: string;
    Title: string;
    Location: string;
    CallType: string;
    Priority: string;
    Department: string;
    ClientId?: string;
    ClientName?: string;
}

export default function EventsManager() {
    const [events, setEvents] = useState<HDCEvent[]>([]);
    const [clients, setClients] = useState<{Id: string, Name: string}[]>([]);
    const [loading, setLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [activeEventId, setActiveEventId] = useState<string | null>(null);
    const [activeSubTab, setActiveSubTab] = useState<'details' | 'recommendations'>('details');

    // Form State
    const [formData, setFormData] = useState({
        Title: '',
        Location: '',
        CallType: 'Emergency',
        Priority: 'High',
        Department: 'Security',
        ClientId: ''
    });

    const fetchData = async () => {
        try {
            const [eventsRes, clientsRes] = await Promise.all([
                fetch('/api/events'),
                fetch('/api/clients')
            ]);
            
            const eventsData = await eventsRes.json();
            const clientsData = await clientsRes.json();
            
            setEvents(eventsData);
            setClients(clientsData);
        } catch (err) {
            console.error('Failed to load events/clients data', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const handleCreateEvent = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            const res = await fetch('/api/events', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: `evt-${Date.now()}`,
                    title: formData.Title,
                    location: formData.Location,
                    callType: formData.CallType,
                    priority: formData.Priority,
                    department: formData.Department,
                    client: formData.ClientId
                })
            });
            if (res.ok) {
                await fetchData();
                setFormData({
                    Title: '',
                    Location: '',
                    CallType: 'Emergency',
                    Priority: 'High',
                    Department: 'Security',
                    ClientId: ''
                });
            }
        } catch (err) {
            console.error(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    if (loading) {
        return <div className="p-8 text-center text-on-surface-variant font-medium">Loading semantic events...</div>;
    }

    return (
        <div className="space-y-8 h-full">
            <header className="flex justify-between items-end">
                <div>
                    <h1 className="text-2xl sm:text-3xl font-extrabold text-on-surface tracking-tight font-headline flex items-center gap-3">
                        <Calendar className="text-secondary shrink-0" size={32} />
                        Semantic Events Manager
                    </h1>
                    <p className="text-on-surface-variant font-medium mt-1 text-sm flex flex-wrap items-center gap-2">
                        <span>Define work containers and encode 8,192-bit HDC vectors for personnel matching.</span>
                        <span className="px-2 py-0.5 bg-secondary/10 text-secondary font-bold text-[10px] rounded uppercase">Vector Host</span>
                    </p>
                </div>
            </header>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                
                {/* Event Form */}
                <div 
                    data-demo="event-form"
                    className="xl:col-span-1 bg-surface-container-lowest rounded-2xl p-6 shadow-sm border border-outline-variant/10 self-start"
                >
                    <h2 className="text-lg font-bold mb-4 border-b border-outline-variant/20 pb-3 flex items-center gap-2">
                        <Building2 size={18} />
                        Create Semantic Event
                    </h2>
                    <form onSubmit={handleCreateEvent} className="space-y-4">
                        <div className="space-y-1">
                            <label className="text-xs font-bold text-on-surface-variant/80 uppercase tracking-wider">Client Assignment</label>
                            <select required name="ClientId" value={formData.ClientId} onChange={handleChange} className="w-full bg-surface-container-low border border-outline-variant/20 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-secondary/40 focus:border-secondary outline-none transition-all">
                                <option value="">Select a Client</option>
                                {clients.map(c => (
                                    <option key={c.Id} value={c.Id}>{c.Name}</option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Event Title</label>
                            <input required type="text" name="Title" value={formData.Title} onChange={handleChange} className="w-full bg-surface-container-low border border-outline-variant/25 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-secondary/40 focus:border-secondary outline-none transition-all" placeholder="e.g. Q4 Warehouse Inventory Surge" />
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-bold text-on-surface-variant uppercase tracking-wider">Location</label>
                            <input required type="text" name="Location" value={formData.Location} onChange={handleChange} className="w-full bg-surface-container-low border border-outline-variant/25 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-secondary/40 focus:border-secondary outline-none transition-all" placeholder="e.g. Atlanta, GA" />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-on-surface-variant/80 uppercase tracking-wider">Call Type</label>
                                <select name="CallType" value={formData.CallType} onChange={handleChange} className="w-full bg-surface-container-low border border-outline-variant/20 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-secondary/40 focus:border-secondary outline-none transition-all">
                                    <option>Emergency</option>
                                    <option>Routine</option>
                                    <option>VIP</option>
                                    <option>Audit</option>
                                </select>
                            </div>
                            <div className="space-y-1">
                                <label className="text-xs font-bold text-on-surface-variant/80 uppercase tracking-wider">Priority</label>
                                <select name="Priority" value={formData.Priority} onChange={handleChange} className="w-full bg-surface-container-low border border-outline-variant/20 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-secondary/40 focus:border-secondary outline-none transition-all">
                                    <option>Critical</option>
                                    <option>High</option>
                                    <option>Medium</option>
                                    <option>Low</option>
                                </select>
                            </div>
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-bold text-on-surface-variant/80 uppercase tracking-wider">Department</label>
                            <select name="Department" value={formData.Department} onChange={handleChange} className="w-full bg-surface-container-low border border-outline-variant/20 rounded-xl px-3 py-2.5 text-sm focus:ring-2 focus:ring-secondary/40 focus:border-secondary outline-none transition-all">
                                <option>Warehouse &amp; Fulfillment</option>
                                <option>Electrical &amp; Trades</option>
                                <option>Healthcare Staffing</option>
                                <option>Event Operations</option>
                                <option>IT Field Support</option>
                                <option>Facility Maintenance</option>
                                <option>Long-Haul Dry Van</option>
                                <option>Refrigerated Cold Chain</option>
                                <option>HazMat Tanker</option>
                                <option>Security</option>
                                <option>Maintenance</option>
                                <option>Medical</option>
                                <option>IT</option>
                            </select>
                        </div>

                        <button 
                            type="submit" 
                            disabled={isSubmitting}
                            className="w-full mt-2 bg-secondary text-on-secondary font-bold py-3 text-sm rounded-xl disabled:opacity-50 disabled:cursor-not-allowed hover:bg-secondary/90 transition-colors shadow-sm"
                        >
                            {isSubmitting ? 'Encoding Semantic Vector...' : 'Save & Encode Event'}
                        </button>
                    </form>
                </div>

                {/* Active Events */}
                <div className="xl:col-span-2 space-y-4">
                    {events.length === 0 ? (
                        <div className="bg-surface-container-low rounded-2xl p-10 text-center border border-outline-variant/10">
                            <MapPin className="mx-auto h-12 w-12 text-outline mb-4 opacity-50" />
                            <h3 className="text-lg font-semibold text-on-surface">No Semantic Events Found</h3>
                            <p className="text-on-surface-variant text-sm mt-1">Create an event to generate the first 8,192-bit row vector context.</p>
                        </div>
                    ) : (
                        events.map((evt, idx) => (
                            <div 
                                key={evt.Id} 
                                data-demo={idx === 0 ? "event-card-0" : undefined}
                                className={`bg-surface-container-lowest rounded-2xl p-5 shadow-sm border transition-all hover:shadow-md cursor-pointer mb-4
                                    ${activeEventId === evt.Id ? 'border-secondary ring-1 ring-secondary/20' : 'border-outline-variant/10'}`}
                                onClick={() => setActiveEventId(evt.Id)}
                            >
                                <div className="flex flex-col sm:flex-row gap-4 justify-between">
                                    <div className="space-y-2 flex-grow">
                                        <div className="flex items-center gap-2">
                                            <span className={`px-2.5 py-1 text-[10px] font-extrabold rounded-md uppercase tracking-wide
                                                ${evt.Priority === 'Critical' ? 'bg-red-500/10 text-red-700' :
                                                  evt.Priority === 'High' ? 'bg-orange-500/10 text-orange-700' : 
                                                  'bg-blue-500/10 text-blue-700'}`}>
                                                PRIORITY: {evt.Priority}
                                            </span>
                                        </div>
                                        <h3 className="text-lg font-bold text-on-surface flex flex-col sm:flex-row sm:items-center gap-2 border-b border-outline-variant/10 pb-2">
                                            <span>{evt.Title}</span>
                                            <div className="flex items-center gap-2">
                                                <span className="text-base font-medium text-on-surface-variant hidden sm:inline">|</span>
                                                <span className="text-sm font-bold text-secondary bg-secondary/5 px-2 py-0.5 rounded border border-secondary/10">{evt.Department}</span>
                                            </div>
                                        </h3>
                                        
                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3">
                                            <div>
                                                <span className="text-outline uppercase font-semibold text-[0.65rem] block mb-0.5">Client</span>
                                                <p className="text-xs font-bold text-on-surface">{evt.ClientName || 'N/A'}</p>
                                            </div>
                                            <div>
                                                <span className="text-outline uppercase font-semibold text-[0.65rem] block mb-0.5">Call Type</span>
                                                <p className="text-xs font-bold text-on-surface">{evt.CallType}</p>
                                            </div>
                                            <div>
                                                <span className="text-outline uppercase font-semibold text-[0.65rem] block mb-0.5">Location</span>
                                                <p className="text-xs font-bold text-on-surface">{evt.Location}</p>
                                            </div>
                                            <div>
                                                <span className="text-outline uppercase font-semibold text-[0.65rem] block mb-0.5">Status</span>
                                                <p className="text-xs font-bold text-green-600 flex items-center gap-1">
                                                    <Activity size={10} /> Active Vector
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center justify-center text-outline-variant">
                                        <ChevronRight />
                                    </div>
                                </div>

                                {activeEventId === evt.Id && (
                                    <div className="mt-6 border-t border-outline-variant/20 pt-4">
                                        <div className="flex gap-6 border-b border-outline-variant/10 mb-4">
                                            <button 
                                                className={`pb-2 text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${activeSubTab === 'details' ? 'text-secondary border-b-2 border-secondary' : 'text-on-surface-variant'}`}
                                                onClick={(e) => { e.stopPropagation(); setActiveSubTab('details'); }}
                                            >
                                                <Info size={16} /> Details
                                            </button>
                                            <button 
                                                data-demo="event-recommendations-btn"
                                                className={`pb-2 text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${activeSubTab === 'recommendations' ? 'text-secondary border-b-2 border-secondary' : 'text-on-surface-variant'}`}
                                                onClick={(e) => { e.stopPropagation(); setActiveSubTab('recommendations'); }}
                                            >
                                                <Users size={16} /> Semantic Recommendations
                                            </button>
                                        </div>
                                        
                                        {activeSubTab === 'recommendations' && (
                                            <div onClick={(e) => e.stopPropagation()}>
                                                <EventEmployeeRecommendationsTab eventId={evt.Id} />
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
    );
}
