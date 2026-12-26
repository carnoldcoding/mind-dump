// The Library's pieces, shared by the desktop window and the phone screen.
import { useRef, type ReactNode } from 'react';
import type { Review } from '../../../../store/reviews';
import { ReviewCover } from '../../../../components/review/ReviewCover';
import { SECTION_GLYPH, writtenSections } from '../../../../utils/critique';
import { useRevealTimeline } from '../../../../hooks/useRevealTimeline';
import { decode, fade, scanWipe } from '../../../../utils/motion';
import { HoldBar } from './HoldBar';
import { lifecycleBars, needsYou, releaseYear, type Band } from './library';
import { keyOf, type Library } from './useLibrary';
import { useShelfFlip } from './motion';
import { usePulse } from '../../../../hooks/usePulse';

const TYPE_ICON: Record<string, string> = {
    game: 'game-controller-sharp',
    cinema: 'videocam-sharp',
    book: 'book-sharp',
};

export const TypeIcon = ({ type, size = 11, light = false }: { type: string; size?: number; light?: boolean }) => (
    <ion-icon
        aria-hidden="true"
        name={TYPE_ICON[type] ?? 'document-sharp'}
        style={{ flexShrink: 0, fontSize: `${size}px`, color: light ? 'var(--color-nier-text-light)' : 'var(--color-nier-text-dark)' }}
    ></ion-icon>
);

/** Five squares, a rating read at a glance. */
export const Pips = ({ value }: { value?: number }) => {
    if (typeof value !== 'number') return null;
    return (
        <span className="inline-flex items-center gap-1" aria-label={`Rated ${value} of 5`}>
            {[0, 1, 2, 3, 4].map(i => (
                <span key={i} aria-hidden="true" className={`w-2 h-2 ${value >= i + 0.75 ? 'bg-nier-dark' : 'border border-nier-dark/40'}`} />
            ))}
        </span>
    );
};

const Eyebrow = ({ children }: { children: ReactNode }) => (
    <p className="text-eyebrow uppercase tracking-widest text-nier-text-dark/60">{children}</p>
);

const STATUS_TAB: Record<string, string> = { todo: 'Queued', active: 'Started' };

/** The stage in a word, or a finished Review's rating. */
const stageText = (review: Review): string =>
    review.status === 'done'
        ? (typeof review.rating === 'number' ? review.rating.toFixed(1) : '—')
        : STATUS_TAB[review.status ?? 'todo'];

// ── the shelf ────────────────────────────────────────────────────────────

/** A card: the cover with its stage tab and Needs you mark, then a foot of facts (R12). */
const Card = ({ review, selected, onPick, onHint }: {
    review: Review;
    selected: boolean;
    onPick: (review: Review) => void;
    onHint?: (text: string | null) => void;
}) => {
    const year = releaseYear(review);
    const written = writtenSections(review);
    return (
        <li data-k={keyOf(review)}>
            <button
                type="button"
                onClick={() => onPick(review)}
                onMouseEnter={() => onHint?.(`${review.title}${review.creator ? ` — ${review.creator}` : ''}`)}
                onMouseLeave={() => onHint?.(null)}
                aria-pressed={selected}
                aria-label={review.title}
                className={`relative w-full flex flex-col text-left ${selected ? 'outline-2 outline-nier-dark -outline-offset-2' : ''}`}
            >
                <span className="relative block aspect-[3/4] overflow-hidden">
                    <span className="absolute inset-0"><ReviewCover imagePath={review.image_path} fill /></span>
                    <span className={`absolute top-0 left-0 z-10 px-1.5 py-0.5 text-eyebrow uppercase tracking-widest ${
                        review.status === 'active' ? 'bg-nier-dark text-nier-text-light' : review.status === 'done' ? 'bg-nier-text-light' : 'bg-nier-100-lighter'
                    }`}>
                        {stageText(review)}
                    </span>
                    {needsYou(review) && <span aria-label="Needs you" className="absolute top-1 right-1 w-2 h-2 bg-nier-dark z-10" />}
                </span>
                <span className="block bg-nier-100-lighter/80 border-t border-nier-150 px-1.5 py-1">
                    <span className="block text-label uppercase tracking-wide truncate">{review.title}</span>
                    <span className="flex items-center justify-between gap-1 text-eyebrow uppercase text-nier-text-dark/60">
                        <span className="flex items-center gap-1"><TypeIcon type={review.type} size={10} />{year ?? '—'}</span>
                        {written.length > 0 && <span aria-label="Sections written" className="tracking-widest truncate">{written.map(s => SECTION_GLYPH[s] ?? '▪').join('')}</span>}
                    </span>
                </span>
            </button>
        </li>
    );
};

type ShelfProps = {
    lib: Library;
    onPick: (review: Review) => void;
    onHint?: (text: string | null) => void;
    empty: string;
};

/** The bands of a shelf, whatever a band's heading and items look like. */
const Bands = ({ lib, empty, children }: Pick<ShelfProps, 'lib' | 'empty'> & { children: (band: Band) => ReactNode }) => {
    const scope = useRef<HTMLDivElement>(null);
    useShelfFlip(scope, lib.shelf.map(keyOf).join() + lib.controls.sort);

    if (lib.loading) return <p className="text-body text-nier-text-dark/40 py-6 px-1">Loading…</p>;
    if (lib.error) return <p className="text-body py-6 px-1">Couldn't load the Library.</p>;
    if (lib.shelf.length === 0) return <p className="text-body text-nier-text-dark/50 py-6 px-1">{empty}</p>;

    return (
        <div ref={scope}>
            {lib.bands.map(band => (
                <section key={band.label} aria-label={band.label} className="mb-3">{children(band)}</section>
            ))}
        </div>
    );
};

const HEADING = 'sticky top-0 z-20 flex items-center gap-2 bg-nier-dark text-nier-text-light px-2 h-7 text-eyebrow uppercase tracking-widest';

/** The desktop's banded shelf: a sticky dark header for each band, then its cards three across (R11–R13). */
export const Shelf = ({ lib, onPick, onHint, empty }: ShelfProps) => {
    const max = Math.max(1, ...lib.bands.map(b => b.items.length));
    return (
        <Bands lib={lib} empty={empty}>
            {band => <>
                <h3 data-k={`band-${band.label}`} className={`${HEADING} mb-2`}>
                    <span className="whitespace-nowrap">{band.label}</span>
                    <span aria-hidden="true" className="flex-1 flex gap-0.5 justify-end">
                        {Array.from({ length: max }, (_, i) => <span key={i} className={`w-1.5 h-2.5 ${i < band.items.length ? 'bg-nier-text-light' : 'bg-nier-text-light/15'}`} />)}
                    </span>
                    <span className="tabular-nums w-5 text-right">{band.items.length}</span>
                </h3>
                <ul className="grid grid-cols-3 gap-2">
                    {band.items.map(review => (
                        <Card key={keyOf(review)} review={review} selected={review === lib.selected} onPick={onPick} onHint={onHint} />
                    ))}
                </ul>
            </>}
        </Bands>
    );
};

/** A phone's row: a small cover, the title, and one line of facts, all at one height (library-rows R1–R4). */
const Row = ({ review, selected, onPick }: { review: Review; selected: boolean; onPick: (review: Review) => void }) => (
    <li data-k={keyOf(review)}>
        <button type="button" onClick={() => onPick(review)} aria-pressed={selected} aria-label={review.title}
            className="relative w-full h-[72px] flex items-center gap-3 pr-3 text-left overflow-hidden bg-nier-100-lighter/80">
            <span className="relative h-full aspect-[3/4] flex-shrink-0 overflow-hidden">
                <span className="absolute inset-0"><ReviewCover imagePath={review.image_path} fill /></span>
            </span>
            <span className="flex-1 min-w-0">
                <span className="block text-label leading-tight uppercase tracking-wide line-clamp-2 break-words">{review.title}</span>
                <span className="flex items-center gap-1.5 text-eyebrow uppercase tracking-wide text-nier-text-dark/70">
                    <TypeIcon type={review.type} size={11} />
                    <span className="tabular-nums">{releaseYear(review) ?? '—'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{stageText(review)}</span>
                </span>
            </span>
            {needsYou(review) && <span role="img" aria-label="Needs you" className="w-2 h-2 bg-nier-dark flex-shrink-0" />}
            {/* Drawn over the cover, which would hide an outline. */}
            {selected && <span aria-hidden="true" className="absolute inset-0 z-10 border-2 border-nier-dark pointer-events-none" />}
        </button>
    </li>
);

/** The phone's banded shelf: one column of rows, each band under its label and count (library-rows R1, R5). */
export const RowShelf = ({ lib, onPick, empty }: ShelfProps) => (
    <Bands lib={lib} empty={empty}>
        {band => <>
            <h3 data-k={`band-${band.label}`} className={`${HEADING} justify-between mb-1`}>
                <span className="whitespace-nowrap">{band.label}</span>
                <span className="tabular-nums">{band.items.length}</span>
            </h3>
            <ul className="flex flex-col gap-1">
                {band.items.map(review => (
                    <Row key={keyOf(review)} review={review} selected={review === lib.selected} onPick={onPick} />
                ))}
            </ul>
        </>}
    </Bands>
);

// ── the head ─────────────────────────────────────────────────────────────

/**
 * The selected Review's head (R14). The cover wipes and the title decodes each
 * time the selection changes; `small` is the phone's head, without the description.
 */
export const Head = ({ review, small = false }: { review: Review; small?: boolean }) => {
    const scope = useRef<HTMLDivElement>(null);
    const title = review.title.toUpperCase();
    const year = releaseYear(review);
    useRevealTimeline(true, (tl) => {
        scanWipe(tl, '[data-head-cover]');
        fade(tl, '[data-head-title]', '<');
        decode(tl, '[data-head-title]', title, '<');
    }, scope, [keyOf(review)]);

    return (
        <div ref={scope} className={`flex ${small ? 'gap-3' : 'gap-4'}`}>
            <div data-head-cover className={`relative ${small ? 'w-16' : 'w-28 lg:w-36'} aspect-[3/4] flex-shrink-0`}>
                <div className="absolute inset-0"><ReviewCover imagePath={review.image_path} fill /></div>
            </div>
            <div className={`flex flex-col ${small ? 'gap-0.5' : 'gap-1.5'} min-w-0 flex-1`}>
                <p className="text-eyebrow uppercase tracking-widest text-nier-text-dark/60 flex items-center gap-1.5">
                    <TypeIcon type={review.type} />{review.type}{year && ` · ${year}`}
                </p>
                <h2 data-head-title className={`${small ? 'text-heading' : 'text-title'} uppercase tracking-wide leading-tight break-words`}>{title}</h2>
                {review.creator && <p className="text-label text-nier-text-dark/70 truncate">{review.creator}</p>}
                {review.status === 'done' && <Pips value={review.rating} />}
                {!small && typeof review.description === 'string' && review.description.trim() && (
                    <p className="text-label text-nier-text-dark/80 border-l-2 border-nier-dark/40 pl-2 mt-1">{review.description}</p>
                )}
            </div>
        </div>
    );
};

// ── the status screen ────────────────────────────────────────────────────

const Bar = ({ label, days, scale, live }: { label: string; days: number | null; scale: number; live: boolean }) => {
    const pulse = useRef<HTMLSpanElement>(null);
    usePulse(pulse, live && days !== null);
    const width = days === null ? 0 : Math.min(100, (days / scale) * 100);
    return (
        <div className="flex items-center gap-2">
            <span className="w-16 text-eyebrow uppercase tracking-widest text-nier-text-dark/70">{label}</span>
            <div className="relative flex-1 h-4 bg-nier-100-lighter border border-nier-dark/30">
                {Array.from({ length: Math.floor(scale / 30) }, (_, i) => (
                    <span key={i} aria-hidden="true" className="absolute top-0 bottom-0 w-px bg-nier-dark/15" style={{ left: `${(((i + 1) * 30) / scale) * 100}%` }} />
                ))}
                <span aria-hidden="true" className={`absolute inset-y-0 left-0 transition-[width] duration-400 ease-[steps(8)] motion-reduce:transition-none ${live ? 'bg-nier-dark' : 'bg-nier-dark/55'}`} style={{ width: `${width}%` }} />
                {live && days !== null && (
                    <span ref={pulse} aria-hidden="true" className="absolute top-1/2 -translate-y-1/2 w-1.5 h-1.5 bg-nier-dark" style={{ left: `calc(${width}% + 3px)` }} />
                )}
            </div>
            <span className="w-12 text-right text-label tabular-nums">{days === null ? '—' : `${days}d`}</span>
        </div>
    );
};

const CLIP = '[clip-path:polygon(6px_0,100%_0,100%_calc(100%-6px),calc(100%-6px)_100%,0_100%,0_6px)]';
const CLIP_INNER = '[clip-path:polygon(4px_0,100%_0,100%_calc(100%-4px),calc(100%-4px)_100%,0_100%,0_4px)]';

/** Lifecycle bars, Critique chips, the held stage move, and Edit (R15). */
export const StatusScreen = ({ review, lib, onHint }: { review: Review; lib: Library; onHint?: (text: string | null) => void }) => {
    const bars = lifecycleBars(review, lib.today);
    const written = writtenSections(review);
    const hint = (text: string) => ({ onMouseEnter: () => onHint?.(text), onMouseLeave: () => onHint?.(null) });
    const move = review.status === 'todo' ? { label: 'Hold to start', to: 'Started' } : review.status === 'active' ? { label: 'Hold to finish', to: 'Finished' } : null;

    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
                <Eyebrow>Lifecycle · days</Eyebrow>
                <Bar label="Queued" days={bars.queued} scale={bars.scale} live={bars.current === 'queued'} />
                <Bar label="In play" days={bars.inPlay} scale={bars.scale} live={bars.current === 'inPlay'} />
                <Bar label="Since" days={bars.since} scale={bars.scale} live={bars.current === 'since'} />
            </div>
            <div className="flex flex-col gap-1.5">
                <Eyebrow>Critique</Eyebrow>
                <div className="flex flex-wrap gap-1.5">
                    {written.map(section => (
                        <button key={section} type="button" onClick={() => lib.openEditor(review, 'critique', section)} {...hint(`Opens the ${section} section.`)}
                            className={`flex items-center gap-1.5 h-8 pl-1 pr-2 bg-nier-dark text-nier-text-light text-label uppercase tracking-widest ${CLIP}`}>
                            <span aria-hidden="true" className={`w-6 h-6 flex items-center justify-center bg-nier-text-light text-nier-text-dark ${CLIP_INNER}`}>{SECTION_GLYPH[section] ?? '▪'}</span>
                            {section}
                        </button>
                    ))}
                    <button type="button" onClick={() => lib.openEditor(review, 'critique')} {...hint('Adds a section to the Critique.')}
                        className="h-8 px-3 border border-dashed border-nier-dark/50 text-label uppercase tracking-widest text-nier-text-dark/60 hover:bg-nier-150/40">
                        ＋ section
                    </button>
                </div>
            </div>
            <div className="flex gap-1.5">
                {move && (
                    <div className="flex-1">
                        <HoldBar key={keyOf(review)} label={move.label} hint={`Hold to move ${review.title} to ${move.to}.`} onHint={onHint} onComplete={() => lib.advance(review)} />
                    </div>
                )}
                <button type="button" onClick={() => lib.openEditor(review, 'data')} {...hint('Opens the full editor.')}
                    className="h-11 px-5 bg-nier-150/60 hover:bg-nier-150 text-label uppercase tracking-widest">
                    Edit
                </button>
            </div>
            {lib.moveError && <p role="alert" className="text-label">{lib.moveError}</p>}
        </div>
    );
};

// ── search ───────────────────────────────────────────────────────────────

/** The title search field (R18a). */
export const SearchField = ({ lib, inputRef, autoFocus = false }: {
    lib: Library;
    inputRef?: React.Ref<HTMLInputElement>;
    autoFocus?: boolean;
}) => (
    <label className="flex items-center gap-2 h-9 px-2 border-b border-nier-150 flex-shrink-0">
        <span aria-hidden="true" className="text-label">&gt;</span>
        <input
            ref={inputRef}
            autoFocus={autoFocus}
            value={lib.controls.query}
            onChange={e => lib.setQuery(e.target.value)}
            onKeyDown={e => { if (e.key === 'Escape') lib.setQuery(''); }}
            aria-label="Search the Library"
            placeholder="search"
            className="flex-1 min-w-0 bg-transparent outline-none uppercase tracking-wide placeholder:text-nier-text-dark/35"
        />
        {lib.controls.query && (
            <button type="button" aria-label="Clear search" onClick={() => lib.setQuery('')} className="w-7 h-7 text-label">✕</button>
        )}
    </label>
);
