// Title lookup across every Category and every Status, opened from the nav
// rather than visited as a page (ADR-0003).
//
// Search is a nav tab that opens rather than goes: the tab takes the active
// state while this is open, so the bar still says where you are. This renders
// nothing until then.
//
// Self-contained on purpose: it owns its open state (which lives in the URL),
// its keyboard shortcut and its results, so Layout renders it and passes it
// nothing.

import { Modal } from "../common/Modal";
import { useIsPhone } from "../../hooks/useIsPhone";
import { optionId, statusLabel, useSearchPrompt, type SearchPrompt } from "./useSearchPrompt";
import { SearchScreen } from "./SearchScreen";

/** One state, two drawings: a modal on the desktop, a whole screen on a phone (spec D7). */
export const SearchModal = () => {
    const prompt = useSearchPrompt();
    const phone = useIsPhone();
    return phone ? <SearchScreen prompt={prompt} /> : <DesktopSearch prompt={prompt} />;
};

const DesktopSearch = ({ prompt }: { prompt: SearchPrompt }) => {
    const { isOpen, close, loading, query, setQuery, grouped, flat, highlighted, openResult, attachInput } = prompt;

    return (
        <Modal
            open={isOpen}
            onClose={close}
            label="Search"
            backdropClassName="z-200 flex items-start justify-center p-4 pt-24"
            className="w-full max-w-2xl"
            shadow={false}
        >
                <aside data-modal-shadow className="absolute w-full h-full bg-nier-shadow top-1 left-1" />

                <div className="relative bg-nier-100 border border-nier-150">
                    <div className="h-10 bg-nier-150 flex items-center justify-between px-4">
                        <h3 className="text-nier-text-dark text-heading uppercase tracking-wider">Search</h3>
                        <button
                            onClick={close}
                            aria-label="Close search"
                            className="text-title leading-none cursor-pointer hover:text-nier-text-light"
                        >×</button>
                    </div>

                    <div className="p-4 flex flex-col gap-4" role="search">
                        <div className="flex items-center gap-2 border-b border-nier-dark/40">
                            <span aria-hidden="true" className="text-heading leading-none text-nier-text-dark">&gt;</span>
                            <input
                                ref={attachInput}
                                type="text"
                                aria-label="Search Reviews"
                                role="combobox"
                                aria-expanded={Boolean(query)}
                                aria-controls="search-results"
                                aria-autocomplete="list"
                                aria-activedescendant={flat[highlighted] ? optionId(flat[highlighted]) : undefined}
                                value={query}
                                onChange={event => setQuery(event.target.value)}
                                className="flex-1 min-w-0 bg-transparent focus:outline-none py-1 uppercase tracking-wide text-nier-text-dark"
                            />
                        </div>

                        {query && (
                            <div
                                id="search-results"
                                role="listbox"
                                aria-label="Search results"
                                className="max-h-[60vh] overflow-y-auto flex flex-col gap-4"
                            >
                                {grouped.map(group => (
                                    <div key={group.type}>
                                        <div className="flex items-center gap-2 mb-1">
                                            <img src={group.icon} className="bg-nier-dark p-0.5 w-4 h-4" alt="" />
                                            <h2 className="text-body uppercase tracking-wide">{group.label}</h2>
                                        </div>

                                        <ul className="flex flex-col" role="group" aria-label={group.label}>
                                            {group.results.map(review => {
                                                const isHighlighted = flat[highlighted]?._id === review._id;
                                                return (
                                                    <li key={`${review.type}-${review.slug}`} role="none">
                                                        <button
                                                            id={optionId(review)}
                                                            role="option"
                                                            aria-selected={isHighlighted}
                                                            onClick={() => openResult(review)}
                                                            className={`w-full flex gap-3 items-center px-2 py-1.5 cursor-pointer text-left ${
                                                                isHighlighted ? 'bg-nier-dark' : 'hover:bg-nier-150/60'
                                                            }`}
                                                        >
                                                            <div className="w-6 h-8 flex-shrink-0 bg-nier-150 overflow-hidden">
                                                                {review.image_path && (
                                                                    <img
                                                                        src={review.image_path}
                                                                        alt=""
                                                                        loading="lazy"
                                                                        className="w-full h-full object-cover"
                                                                    />
                                                                )}
                                                            </div>
                                                            <p className={`flex-1 truncate ${isHighlighted ? 'text-nier-text-light' : ''}`}>
                                                                {review.title}
                                                            </p>
                                                            <span className={`text-label uppercase tracking-wide flex-shrink-0 ${
                                                                isHighlighted ? 'text-nier-text-light/70' : 'text-nier-text-dark/50'
                                                            }`}>
                                                                {statusLabel(review)}
                                                            </span>
                                                        </button>
                                                    </li>
                                                );
                                            })}
                                        </ul>
                                    </div>
                                ))}

                                {/* "Nothing matches" is a claim about the
                                    collection, so it can only be made once the
                                    collection is here. Said too early it
                                    answers "have I already added that?" with a
                                    confident no. */}
                                {flat.length === 0 && (
                                    loading
                                        ? <p className="text-nier-text-dark/50">Still loading…</p>
                                        : <p className="text-nier-text-dark/50">Nothing matches that.</p>
                                )}
                            </div>
                        )}
                    </div>
                </div>
        </Modal>
    );
};
