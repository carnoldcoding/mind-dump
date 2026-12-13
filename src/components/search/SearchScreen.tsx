// Search on a phone (spec R36, D7): a whole screen with no panel. A dark
// prompt strip on top, then the results under Category bands. It draws the
// same state as the desktop modal, so ✕, Escape and back all close it to the
// page it opened from: the page never left, only `?search` did.

import { useRef } from "react";
import gsap from "gsap";
import { Modal } from "../common/Modal";
import { Band } from "../phone";
import { useLoopTimeline } from "../../hooks/useLoopTimeline";
import { useRevealTimeline } from "../../hooks/useRevealTimeline";
import { wipe } from "../../utils/motion";
import type { Review } from "../../store/reviews";
import { optionId, statusLabel, type SearchPrompt } from "./useSearchPrompt";

/** The block cursor: on half a second, off half a second. */
const Cursor = () => {
    const ref = useRef<HTMLSpanElement>(null);
    useLoopTimeline(() => {
        gsap.timeline({ repeat: -1 })
            .to(ref.current, { opacity: 0, duration: 0.5, ease: "steps(1)" })
            .to(ref.current, { opacity: 1, duration: 0.5, ease: "steps(1)" });
    }, ref);
    return <span ref={ref} aria-hidden="true" className="w-2 h-5 bg-nier-text-light flex-shrink-0" />;
};

type Group = { type: string; label: string; icon: string; results: Review[] };

/** One Category's results. It wipes in when it first appears, as a query starts to match it. */
const ResultGroup = ({ group, highlightedId, onOpen }: {
    group: Group;
    highlightedId?: string;
    onOpen: (review: Review) => void;
}) => {
    const ref = useRef<HTMLElement>(null);
    useRevealTimeline(true, (tl) => {
        if (ref.current) wipe(tl, ref.current);
    }, ref);

    return (
        <section ref={ref}>
            <Band right={group.results.length}>
                <span className="flex items-center gap-2">
                    <img src={group.icon} alt="" className="w-3.5 h-3.5" />
                    {group.label}
                </span>
            </Band>
            <ul role="group" aria-label={group.label}>
                {group.results.map(review => {
                    const isHighlighted = review._id === highlightedId;
                    return (
                        <li key={`${review.type}-${review.slug}`} role="none">
                            <button
                                type="button"
                                id={optionId(review)}
                                role="option"
                                aria-selected={isHighlighted}
                                onClick={() => onOpen(review)}
                                className={`w-full flex items-center gap-3 h-14 px-2 border-b border-nier-150 text-left ${
                                    isHighlighted ? "bg-nier-150/60" : "active:bg-nier-150/60"
                                }`}
                            >
                                <span className="w-8 h-11 flex-shrink-0 bg-nier-150 overflow-hidden">
                                    {review.image_path && (
                                        <img src={review.image_path} alt="" loading="lazy" className="w-full h-full object-cover" />
                                    )}
                                </span>
                                <span className="flex-1 min-w-0 truncate uppercase tracking-wide">{review.title}</span>
                                <span className="flex-shrink-0 text-label uppercase text-nier-text-dark/50">{statusLabel(review)}</span>
                            </button>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
};

export const SearchScreen = ({ prompt }: { prompt: SearchPrompt }) => {
    const { isOpen, close, loading, query, setQuery, grouped, flat, highlighted, openResult, attachInput } = prompt;

    return (
        <Modal
            open={isOpen}
            onClose={close}
            label="Search"
            backdropClassName="z-[200] flex"
            className="w-full h-dvh flex flex-col bg-nier-100"
            shadow={false}
            sheet={false}
        >
            <div role="search" className="flex items-stretch h-14 bg-nier-dark text-nier-text-light flex-shrink-0">
                <label className="flex-1 min-w-0 flex items-center gap-2 px-3">
                    <span aria-hidden="true" className="text-title">&gt;</span>
                    <input
                        ref={attachInput}
                        type="text"
                        aria-label="Search Reviews"
                        role="combobox"
                        aria-expanded={Boolean(query)}
                        aria-controls="search-results"
                        aria-autocomplete="list"
                        aria-activedescendant={flat[highlighted] ? optionId(flat[highlighted]) : undefined}
                        autoComplete="off"
                        autoCapitalize="off"
                        spellCheck={false}
                        enterKeyHint="search"
                        value={query}
                        onChange={event => setQuery(event.target.value)}
                        className="flex-1 min-w-0 bg-transparent outline-none uppercase tracking-wide text-heading text-nier-text-light"
                    />
                    <Cursor />
                </label>
                <button
                    type="button"
                    onClick={close}
                    aria-label="Close search"
                    className="w-14 flex-shrink-0 flex items-center justify-center text-title border-l border-nier-text-light/20 active:bg-nier-text-light/20"
                >✕</button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-2 flex flex-col gap-3">
                {!query && <p className="p-2 text-nier-text-dark/50">Type a title.</p>}
                {query && (
                    <div id="search-results" role="listbox" aria-label="Search results" className="flex flex-col gap-3">
                        {grouped.map(group => (
                            <ResultGroup key={group.type} group={group} highlightedId={flat[highlighted]?._id} onOpen={openResult} />
                        ))}
                        {/* "Nothing matches" is a claim about the collection,
                            so it waits for the collection to arrive. */}
                        {flat.length === 0 && (
                            <p className="p-2 text-nier-text-dark/50">{loading ? "Still loading…" : "Nothing matches that."}</p>
                        )}
                    </div>
                )}
            </div>
        </Modal>
    );
};
