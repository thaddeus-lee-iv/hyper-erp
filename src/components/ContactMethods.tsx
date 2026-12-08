import { Contact, CheckCircle2, Clock } from 'lucide-react';
import { Employee } from '../types';

export default function ContactMethods({ employee }: { employee: Employee }) {
    const verifiedCount = employee.contactMethods.filter(m => m.verified).length;
    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between px-2">
                <h3 className="text-lg font-bold flex items-center gap-2 font-headline">
                    <Contact className="text-primary" size={20} />
                    Contact Methods
                </h3>
                <span className="text-xs font-semibold text-on-surface-variant">
                    {verifiedCount} of {employee.contactMethods.length} verified
                </span>
            </div>
            <div className="bg-surface-container-lowest rounded-xl overflow-x-auto shadow-sm border border-outline-variant/15">
                <table className="w-full text-left border-collapse">
                    <thead className="bg-surface-container-low text-[10px] uppercase font-bold text-on-surface-variant tracking-wider">
                        <tr>
                            <th className="px-6 py-4">Channel &amp; Value</th>
                            <th className="px-6 py-4">Verification Status</th>
                        </tr>
                    </thead>
                    <tbody className="text-sm divide-y divide-surface-container-high">
                        {employee.contactMethods.map((method) => (
                            <tr key={method.id} className="hover:bg-surface-container-low transition-colors duration-200">
                                <td className="px-6 py-4">
                                    <div className="font-semibold text-on-surface">{method.type}</div>
                                    <div className="text-xs text-on-surface-variant">{method.value}</div>
                                </td>
                                <td className="px-6 py-4">
                                    {method.verified ? (
                                        <span className="flex items-center gap-1.5 text-emerald-800 font-bold text-xs">
                                            <CheckCircle2 size={16} className="fill-emerald-100" />
                                            Verified
                                        </span>
                                    ) : (
                                        <span className="flex items-center gap-1.5 text-on-surface-variant font-bold text-xs">
                                            <Clock size={16} />
                                            Pending Verification
                                        </span>
                                    )}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
