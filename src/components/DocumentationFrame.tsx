import { ExternalLink } from 'lucide-react';

interface DocumentationFrameProps {
    src: string;
    title: string;
}

export default function DocumentationFrame({ src, title }: DocumentationFrameProps) {
    return (
        <div className="flex flex-col h-[calc(100vh-140px)] w-full bg-surface-container-lowest rounded-2xl border border-outline-variant/10 overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 bg-surface-container-high border-b border-outline-variant/20">
                <div>
                    <h2 className="text-xl font-bold font-headline text-on-surface">{title}</h2>
                    <p className="text-xs text-on-surface-variant italic">Proxied Architectural Specification</p>
                </div>
                <a 
                    href={src} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-3 py-1.5 bg-primary/10 text-primary rounded-lg text-xs font-bold hover:bg-primary/20 transition-all border border-primary/20"
                >
                    <ExternalLink size={14} />
                    Open in New Window
                </a>
            </div>
            <div className="flex-1 w-full bg-white relative">
                {/* 
                  We point to the proxied path. 
                  Because it is same-origin (port 3000 -> 3000/api-docs),
                  there are no CORS or X-Frame issues.
                */}
                <iframe 
                    src={src} 
                    className="absolute inset-0 w-full h-full border-none"
                    title={title}
                />
            </div>
        </div>
    );
}
