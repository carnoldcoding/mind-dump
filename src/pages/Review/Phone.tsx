// A Category shelf (/games, /cinema, /books) on a phone (spec R34): a Split.
// The selected Review on top, a divider that carries the search and the
// Filter key, and the cards three across below. Filter opens a sheet with the
// same filters as the desktop filter column.
import { useRef, useState } from 'react';
import Loader from '../../components/common/Loader';
import { Modal } from '../../components/common/Modal';
import { ReviewCover } from '../../components/review/ReviewCover';
import { Band, PhoneScreen, PublicBar, Split } from '../../components/phone';
import type { Review as ReviewRecord } from '../../store/reviews';
import { useRevealSignal } from '../../hooks/useRevealSignal';
import { useRevealTimeline } from '../../hooks/useRevealTimeline';
import { yearOf } from '../Now/lists';
import { cardWipe } from '../../utils/motion';
import { Pips, SelectionTop, TopLine } from '../Now/SelectionTop';
import {
    RATING_CELLS, RATING_MAX, RELEASE_SPAN, finishedBounds, finishedReadout, nextSpan, ratingBounds,
    ratingReadout, releasedBounds, releasedReadout, spanLabel, type Span,
} from './shelf';
import { useStepFlip } from './useStepFlip';
import type { Shelf } from './useShelf';

const ShelfTop = ({ review }: { review: ReviewRecord }) => {
    const finished = review.date_completed?.trim();
    return (
        <SelectionTop review={review}>
            <Pips value={review.rating} />
            <TopLine dim>{[yearOf(review), review.creator?.trim()].filter(Boolean).join(' · ')}</TopLine>
            {finished && <TopLine>Finished {finished}</TopLine>}
        </SelectionTop>
    );
};

/**
 * A range track for a thumb: no hover preview. A tap selects one cell; a
 * second tap closes the span; the next tap starts over (see `nextSpan`).
 */
const Track = ({ label, cells, selection, onChange, onClear, ticks, readout }: {
    label: string;
    cells: { key: string; title: string }[];
    selection: Span | null;
    onChange: (span: Span) => void;
    onClear: () => void;
    ticks: [string, string];
    readout: string | null;
}) => (
    <div className="flex flex-col gap-1">
        <div className="flex justify-between items-center text-label min-h-8">
            <span className="uppercase tabular-nums">{readout ?? 'Any'}</span>
            {selection && <button type="button" onClick={onClear} aria-label={`Clear the ${label} range`} className="w-8 h-8">✕</button>}
        </div>
        <div className="flex gap-px">
            {cells.map((cell, index) => {
                const on = selection != null && index >= selection.min && index <= selection.max;
                return (
                    <button key={cell.key} type="button" title={cell.title} aria-label={cell.title} aria-pressed={on}
                        onClick={() => onChange(nextSpan(selection, index))}
                        className={`flex-1 min-w-0 h-8 ${on ? 'bg-nier-dark' : 'border border-nier-dark/40'}`} />
                );
            })}
        </div>
        <div className="flex justify-between text-eyebrow text-nier-text-dark/60">
            <span>{ticks[0]}</span><span>{ticks[1]}</span>
        </div>
    </div>
);

/** The Filter sheet's content: a title strip, the filters, and the actions pinned at the foot. */
const FilterSheet = ({ shelf, onClose }: { shelf: Shelf; onClose: () => void }) => {
    const {
        filters, shown, genreCounts, visibleGenres, releaseSpans, finishYears,
        ratingSpan, releasedSpan, finishedSpan, activeFilters, setRange, toggleGenre, clearFilters,
    } = shelf;
    return (
        <div className="flex flex-col">
            <div className="h-10 flex items-center justify-between bg-nier-150 px-3 flex-shrink-0">
                <span className="text-label uppercase tracking-widest">Filter</span>
                <button type="button" onClick={onClose} aria-label="Close filters" className="w-8 h-8 text-label">✕</button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-3">
                <Band>Genre</Band>
                <div className="flex flex-col">
                    {visibleGenres.map(genre => {
                        const on = filters.genres.includes(genre);
                        const count = genreCounts.get(genre) ?? 0;
                        return (
                            <button key={genre} type="button" disabled={!on && count === 0} aria-pressed={on}
                                onClick={() => toggleGenre(genre)}
                                className={`flex items-center gap-2 h-11 px-2 border-b border-nier-150 uppercase text-label tracking-wide disabled:opacity-35 ${on ? 'bg-nier-dark text-nier-text-light' : ''}`}>
                                <span aria-hidden="true" className="w-4">{on ? '➤' : count ? '■' : '□'}</span>
                                <span className="flex-1 text-left">{genre}</span>
                                <span className="tabular-nums opacity-70">{count}</span>
                            </button>
                        );
                    })}
                </div>

                <Band>Rating</Band>
                <Track
                    label="rating"
                    cells={RATING_CELLS}
                    selection={ratingSpan}
                    ticks={['0', `${RATING_MAX}`]}
                    readout={ratingReadout(ratingSpan)}
                    onChange={span => setRange('ratingRange', ratingBounds(span))}
                    onClear={() => setRange('ratingRange', ['', ''])}
                />

                {/* As on the desktop: no track on a shelf with nothing to narrow. */}
                {releaseSpans.length > 0 && (
                    <>
                        <Band>Released</Band>
                        <Track
                            label="release"
                            cells={releaseSpans.map(start => ({ key: `${start}`, title: spanLabel(start) }))}
                            selection={releasedSpan}
                            ticks={[`${releaseSpans[0]}`, `${releaseSpans[releaseSpans.length - 1] + RELEASE_SPAN - 1}`]}
                            readout={releasedReadout(releaseSpans, releasedSpan)}
                            onChange={span => setRange('dateReleasedRange', releasedBounds(releaseSpans, span))}
                            onClear={() => setRange('dateReleasedRange', ['', ''])}
                        />
                    </>
                )}

                {finishYears.length > 1 && (
                    <>
                        <Band>Finished</Band>
                        <Track
                            label="finish"
                            cells={finishYears.map(year => ({ key: `${year}`, title: `${year}` }))}
                            selection={finishedSpan}
                            ticks={[`${finishYears[0]}`, `${finishYears[finishYears.length - 1]}`]}
                            readout={finishedReadout(finishYears, finishedSpan)}
                            onChange={span => setRange('dateCompletedRange', finishedBounds(finishYears, span))}
                            onClear={() => setRange('dateCompletedRange', ['', ''])}
                        />
                    </>
                )}
            </div>
            <div className="flex gap-1.5 p-2 border-t border-nier-150 flex-shrink-0">
                {activeFilters > 0 && (
                    <button type="button" onClick={clearFilters}
                        className="px-3 h-10 text-label uppercase tracking-widest bg-nier-150/70 active:bg-nier-150 text-nier-text-dark">
                        Clear {activeFilters}
                    </button>
                )}
                <button type="button" onClick={onClose}
                    className="flex-1 px-3 h-10 text-label uppercase tracking-widest bg-nier-dark text-nier-text-light active:bg-nier-text-dark">
                    Show {shown.length}
                </button>
            </div>
        </div>
    );
};

const ShelfPhone = ({ shelf }: { shelf: Shelf }) => {
    const { category = '', loading, error, query, setQuery, shelved, shown, activeFilters } = shelf;
    const [sheet, setSheet] = useState(false);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    // The tapped card, or the first one shown when the filters hide it.
    const selected = shown.find(review => review._id === selectedId) ?? shown[0];

    // The cards wipe in on arrival and on a new Category; after that, a search
    // or a filter moves them with the stepped FLIP.
    const revealed = useRevealSignal();
    const grid = useRef<HTMLUListElement>(null);
    useRevealTimeline(revealed, (tl) => {
        cardWipe(tl, '[data-phone-card]');
    }, grid, [loading, category]);
    useStepFlip(grid, shown.map(review => review._id).join('|'), category);

    const emptyText = error ? 'Unavailable.' : 'No matching reviews.';

    const top = error
        ? <p className="p-3 text-label uppercase tracking-wide text-nier-text-dark/70">Collection unreachable — the API did not answer.</p>
        : loading
            ? <div className="h-full flex items-center justify-center"><Loader /></div>
            : selected
                ? <ShelfTop key={selected._id} review={selected} />
                : <p className="p-3 text-nier-text-dark/50">{emptyText}</p>;

    const divider = (
        <div className="flex items-stretch h-10 bg-nier-dark text-nier-text-light flex-shrink-0">
            <label className="flex-1 min-w-0 flex items-center gap-2 px-3">
                <span aria-hidden="true" className="text-label">&gt;</span>
                <input value={query} onChange={e => setQuery(e.target.value)} placeholder="search" aria-label="Search the shelf"
                    className="flex-1 min-w-0 bg-transparent outline-none uppercase tracking-wide placeholder:text-nier-text-light/40" />
                {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="w-8 h-8">✕</button>}
            </label>
            <button type="button" onClick={() => setSheet(true)}
                className={`px-4 text-eyebrow uppercase tracking-widest ${activeFilters ? 'bg-nier-text-light text-nier-text-dark' : 'border-l border-nier-text-light/20 active:bg-nier-text-light/20'}`}>
                Filter{activeFilters ? ` · ${activeFilters}` : ''}
            </button>
        </div>
    );

    return (
        <PhoneScreen>
            <PublicBar title={category} sub={`${loading || error ? '—' : shelved.length} on shelf`} />
            <Split topClassName="h-[30%]" top={top} divider={divider}>
                <ul ref={grid} aria-label={`${category} shelf`} className="p-2 grid grid-cols-3 gap-2 content-start">
                    {!loading && shown.map(review => {
                        const on = selected?._id === review._id;
                        return (
                            <li key={review._id} data-phone-card data-flip-key={review._id}>
                                <button type="button" aria-pressed={on} onClick={() => setSelectedId(review._id)}
                                    className={`relative w-full block text-left ${on ? 'outline-2 outline-nier-dark -outline-offset-2' : ''}`}>
                                    <span className="relative block aspect-[3/4]">
                                        <span className="absolute inset-0"><ReviewCover imagePath={review.image_path} fill full={on} /></span>
                                        {review.rating != null && (
                                            <span className="absolute top-0 left-0 px-1.5 bg-nier-text-light text-eyebrow tabular-nums">{review.rating.toFixed(1)}</span>
                                        )}
                                    </span>
                                    <span className="block bg-nier-100-lighter/80 border-t border-nier-150 px-1.5 py-1 text-label uppercase truncate">{review.title}</span>
                                </button>
                            </li>
                        );
                    })}
                    {!loading && shown.length === 0 && (
                        <li className="col-span-full text-nier-text-dark/50 py-4">{emptyText}</li>
                    )}
                </ul>
            </Split>
            <Modal open={sheet} onClose={() => setSheet(false)} label="Filter" sheet>
                <FilterSheet shelf={shelf} onClose={() => setSheet(false)} />
            </Modal>
        </PhoneScreen>
    );
};

export default ShelfPhone;
