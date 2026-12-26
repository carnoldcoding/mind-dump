// The Library window on the desktop (spec R19–R22): Capture across the top,
// then the facet rail, the sorted banded shelf, and the selected Review's head
// and status screen. It replaces the Backlog and Reviews windows (ADR-0014).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Panel } from '../../../../components/common/Panel';
import { useRevealTimeline } from '../../../../hooks/useRevealTimeline';
import { cascade, wipe } from '../../../../utils/motion';
import { ReviewModal } from '../ReviewEditor/ReviewModal';
import { invalidateReviews } from '../../../../store/reviews';
import { Capture } from './Capture';
import { CATEGORY_KEYS, SORTS, STAGES } from './library';
import { useLibrary, type Library } from './useLibrary';
import { Head, SearchField, Shelf, StatusScreen, TypeIcon } from './parts';

const RailRow = ({ on, label, count, onClick, icon }: { on: boolean; label: string; count: number; onClick: () => void; icon?: ReactNode }) => (
    <button type="button" onClick={onClick} aria-pressed={on}
        className={`w-full flex items-center justify-between gap-2 px-2 h-8 text-label uppercase tracking-widest transition-colors duration-100 ${on ? 'bg-nier-dark text-nier-text-light' : 'hover:bg-nier-150/60'}`}>
        <span className="flex items-center gap-1.5 whitespace-nowrap">{icon}{label}</span>
        <span className="tabular-nums opacity-70">{count}</span>
    </button>
);

const Readout = ({ label, value }: { label: string; value: ReactNode }) => (
    <div className="flex items-baseline justify-between gap-3 text-label">
        <span className="uppercase tracking-wide text-nier-text-dark/70">{label}</span>
        <span className="uppercase tabular-nums">{value}</span>
    </div>
);

/** Stage, then Category, then the three readouts of the shelf as shown (R7, R8, R19). */
const Rail = ({ lib }: { lib: Library }) => (
    <nav aria-label="Library facets" className="w-40 flex-shrink-0 flex flex-col min-h-0 overflow-y-auto">
        <p className="text-eyebrow uppercase tracking-widest text-nier-text-dark/50 px-2 pt-1">Stage</p>
        {STAGES.map(s => <RailRow key={s.key} on={lib.controls.stage === s.key} label={s.label} count={lib.stageCount(s.key)} onClick={() => lib.setStage(s.key)} />)}
        <p className="text-eyebrow uppercase tracking-widest text-nier-text-dark/50 px-2 pt-3">Category</p>
        {[null, ...CATEGORY_KEYS].map(c => (
            <RailRow key={c ?? 'any'} on={lib.controls.category === c} label={c ?? 'Any'} count={lib.categoryCount(c)} onClick={() => lib.setCategory(c)}
                icon={c ? <TypeIcon type={c} size={12} light={lib.controls.category === c} /> : undefined} />
        ))}
        <div className="mt-auto flex flex-col gap-1 px-2 pt-4 border-t border-nier-150">
            <Readout label="Showing" value={lib.readouts.showing} />
            <Readout label="Median wait" value={lib.readouts.medianWait === null ? '—' : `${lib.readouts.medianWait}d`} />
            <Readout label="Avg rating" value={lib.readouts.averageRating === null ? '—' : lib.readouts.averageRating.toFixed(1)} />
        </div>
    </nav>
);

const SortKeys = ({ lib, onHint }: { lib: Library; onHint: (text: string | null) => void }) => (
    <div className="flex items-center gap-1 flex-shrink-0">
        <span className="text-eyebrow uppercase tracking-widest text-nier-text-dark/50 mr-1">Sort</span>
        {SORTS.map(s => {
            const on = lib.controls.sort === s.key;
            return (
                <button key={s.key} type="button" aria-pressed={on} onClick={() => lib.setSort(s.key)}
                    onMouseEnter={() => onHint(s.hint)} onMouseLeave={() => onHint(null)}
                    className={`flex items-center gap-1 px-2 h-8 text-label uppercase tracking-widest ${on ? 'bg-nier-dark text-nier-text-light' : 'bg-nier-150/50 hover:bg-nier-150'}`}>
                    {s.label}{on && <span aria-hidden="true" className="text-eyebrow">{lib.controls.reversed ? '▲' : '▼'}</span>}
                </button>
            );
        })}
    </div>
);

const LibraryWindow = () => {
    const lib = useLibrary();
    const [hint, setHint] = useState<string | null>(null);
    const search = useRef<HTMLInputElement>(null);
    const root = useRef<HTMLDivElement>(null);

    const scope = useRef<HTMLDivElement>(null);
    const panelRef = useRef<HTMLElement>(null);
    useRevealTimeline(true, (tl) => {
        wipe(tl, '[data-panel-surface]');
        if (panelRef.current) cascade(tl, panelRef.current, 0.15);
    }, scope);

    // `/` in the window focuses the search, unless a text field already has focus (R19).
    useEffect(() => {
        const el = root.current;
        if (!el) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== '/') return;
            const target = event.target as HTMLElement | null;
            if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
            event.preventDefault();
            search.current?.focus();
        };
        el.addEventListener('keydown', onKey);
        return () => el.removeEventListener('keydown', onKey);
    }, []);

    const idle = `${lib.bands.length} bands by ${SORTS.find(s => s.key === lib.controls.sort)!.label.toLowerCase()} · ${lib.shelf.length} shown`;
    const empty = lib.controls.query ? 'Nothing matches that.' : 'Nothing here.';

    return (
        <>
            <Panel wrapperRef={scope} wrapperClassName="h-full" className="bg-nier-100 border border-nier-150 h-full" frameRef={panelRef}>
                <div ref={root} tabIndex={-1} className="p-4 flex flex-col gap-3 flex-1 min-h-0 outline-none">
                    <Capture reviews={lib.reviews} onCaptured={lib.captured} />
                    <div className="flex gap-4 flex-1 min-h-0">
                        <Rail lib={lib} />
                        <div className="w-[22rem] lg:w-[25rem] flex-shrink-0 flex flex-col gap-2 min-h-0">
                            <SearchField lib={lib} inputRef={search} />
                            <SortKeys lib={lib} onHint={setHint} />
                            <div data-reveal-own className="flex-1 min-h-0 overflow-y-auto pr-1">
                                <Shelf lib={lib} onPick={lib.select} onHint={setHint} empty={empty} />
                            </div>
                        </div>
                        <div className="flex-1 min-w-0 min-h-0 overflow-y-auto pl-4 bg-nier-100/80">
                            {lib.selected && (
                                <div className="flex flex-col gap-4 pr-1">
                                    <Head review={lib.selected} />
                                    <StatusScreen review={lib.selected} lib={lib} onHint={setHint} />
                                </div>
                            )}
                        </div>
                    </div>
                </div>
                <div className="relative flex-shrink-0 flex items-center gap-3 px-4 py-2">
                    <span data-hairline aria-hidden="true" className="absolute top-0 left-0 w-full h-px bg-nier-150 origin-left" />
                    <span aria-hidden="true" className="w-1 h-5 bg-nier-dark flex-shrink-0" />
                    <p role="status" className="text-label uppercase tracking-wide truncate text-nier-text-dark/70">{hint ?? idle}</p>
                </div>
            </Panel>
            <LibraryEditor lib={lib} />
        </>
    );
};

/** Today's editor, opened on the tab and section the Library asked for (R4, R15, D5). */
export const LibraryEditor = ({ lib }: { lib: Library }) => (
    <ReviewModal
        isOpen={lib.editorOpen}
        setIsOpen={lib.setEditorOpen}
        onReviewAdded={() => { invalidateReviews(); }}
        editingReview={lib.editor?.review ?? null}
        initialTab={lib.editor?.tab}
        initialSection={lib.editor?.section}
    />
);

export default LibraryWindow;
