import { useEffect, useMemo, useRef, useState } from 'react';
import { PhoneScreen, PublicBar } from '../../../components/phone';
import { useReviews, type Review } from '../../../store/reviews';
import { writtenSections } from '../../../utils/critique';
import { useRevealSignal } from '../../../hooks/useRevealSignal';
import { useRevealTimeline } from '../../../hooks/useRevealTimeline';
import { domino } from '../../../utils/motion';
import { bodyStatusLine } from '../components/Body/statusLine';
import { mindStatusLine } from '../components/Mind/statusLine';
import { financesStatusLine } from '../components/Finances/statusLine';
import type { SystemApp } from './useSystemApp';

const Folder = () => (
    <svg aria-hidden="true" viewBox="0 0 56 46" width="44" height="36" className="flex-shrink-0">
        <polygon points="0,10 0,44 52,44 52,10 22,10 18,4 0,4" fill="#48483D" />
        <polygon points="1,11 17,11 21,5 1,5" fill="#3A3A31" />
        <rect x="3" y="15" width="46" height="26" fill="#3A3A31" />
        <line x1="7" y1="20" x2="45" y2="20" stroke="#BDB7A8" strokeWidth=".8" strokeOpacity=".5" />
        <line x1="7" y1="25" x2="45" y2="25" stroke="#BDB7A8" strokeWidth=".8" strokeOpacity=".35" />
    </svg>
);

const APPS: { id: SystemApp; label: string; what: string }[] = [
    { id: 'library', label: 'Library', what: 'Holds every Review, from capture to Critique.' },
    { id: 'body', label: 'Body', what: "Today's Workout, the Plan, and progress." },
    { id: 'mind', label: 'Mind', what: 'Teaching sessions and the Quest map.' },
    { id: 'finances', label: 'Finances', what: 'Envelopes, Transactions, and the month.' },
];

/** `<n> started · <n> unwritten`: unwritten is `done` with no Critique section. */
export const libraryStatusLine = (reviews: Review[]): string => {
    const started = reviews.filter(r => r.status === 'active').length;
    const unwritten = reviews.filter(r => r.status === 'done' && writtenSections(r).length === 0).length;
    return `${started} started · ${unwritten} unwritten`;
};

const useClock = () => {
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(id);
    }, []);
    return now;
};

/** System home on a phone (spec R39): one tile for each app, each with the line that says whether it needs you. */
export const SystemHome = ({ onOpen }: { onOpen: (app: SystemApp) => void }) => {
    const { reviews } = useReviews();
    const now = useClock();
    const [lines, setLines] = useState<Partial<Record<SystemApp, string>>>({});

    // The same reads the apps make, on mount. A failed read leaves its tile without a line (spec D12).
    useEffect(() => {
        let live = true;
        const reads: [SystemApp, () => Promise<string | null>][] = [['body', bodyStatusLine], ['mind', mindStatusLine], ['finances', financesStatusLine]];
        reads.forEach(([id, read]) => {
            read().then(line => { if (live && line) setLines(prev => ({ ...prev, [id]: line })); }).catch(() => {});
        });
        return () => { live = false; };
    }, []);

    const library = useMemo(() => (reviews.length ? libraryStatusLine(reviews) : undefined), [reviews]);
    const revealed = useRevealSignal();
    const scope = useRef<HTMLDivElement>(null);
    useRevealTimeline(revealed, (tl) => domino(tl, '[data-system-tile]'), scope);

    return (
        <PhoneScreen>
            <PublicBar title="System.OS" sub="trusted device" />
            <div ref={scope} className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-2">
                {APPS.map(app => {
                    const line = app.id === 'library' ? library : lines[app.id];
                    return (
                        <button key={app.id} type="button" data-system-tile onClick={() => onOpen(app.id)}
                            className="flex items-center gap-3 p-3 text-left bg-nier-150/50 active:bg-nier-dark active:text-nier-text-light border-l-4 border-nier-dark">
                            <Folder />
                            <span className="flex-1 min-w-0 flex flex-col">
                                <span className="text-title uppercase tracking-wide leading-tight">{app.label}</span>
                                {line && <span className="text-label uppercase tracking-wide tabular-nums">{line}</span>}
                                <span className="text-eyebrow text-nier-text-dark/60">{app.what}</span>
                            </span>
                            <span aria-hidden="true" className="text-label">▸</span>
                        </button>
                    );
                })}
            </div>
            <div className="h-9 flex items-center justify-between px-3 bg-nier-150 border-t border-nier-dark/20 flex-shrink-0 text-eyebrow uppercase tracking-widest">
                <span className="opacity-50">Mind Dump OS</span>
                <span className="tabular-nums opacity-70">
                    {now.toLocaleDateString([], { year: 'numeric', month: '2-digit', day: '2-digit' })} · {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </span>
            </div>
        </PhoneScreen>
    );
};
