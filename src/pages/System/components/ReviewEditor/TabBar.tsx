import type { Tab, TabId } from './tabs';

type TabBarProps = {
    tabs: Tab[];
    active: TabId;
    onSelect: (id: TabId) => void;
    /** Reported so the hint bar can describe what the pointer is over. */
    onHover: (id: TabId | undefined) => void;
    /** A short count after a tab's label, such as Mods'. Never on Critique (CONTEXT.md). */
    badges?: Partial<Record<TabId, string>>;
};

/**
 * The editor's section bar, drawn as a Split's dark divider (spec R6, R11).
 *
 * Three things carry the state, and none of them is a timeline: the active tab
 * inverts, an unavailable one dims, and both are *selection* — docs/motion.md
 * gives hover, focus, selection and press to Response, which is CSS
 * transitions, because they are driven by state rather than by a position and
 * have to survive being interrupted half-way.
 *
 * Arrow keys move between tabs only while focus is in the bar, which is the
 * standard tablist pattern and the reason this does not need a global key
 * handler: the modal is full of inputs where ← and → belong to the text
 * cursor, and a bar that claimed them would fight every field in it.
 */
export const TabBar = ({ tabs, active, onSelect, onHover, badges = {} }: TabBarProps) => {
    const selectable = tabs.filter(tab => tab.available);

    /**
     * Selection and focus move together, which is what roving tabindex means.
     *
     * Selecting alone is not enough: the tab left behind drops to
     * `tabIndex={-1}` while still holding focus, so the ring and the screen
     * reader lag a tab behind what is showing, and the next Tab leaves from
     * the wrong node.
     */
    const go = (id: TabId) => {
        onSelect(id);
        document.getElementById(`review-tab-${id}`)?.focus();
    };

    const step = (delta: number) => {
        const at = selectable.findIndex(tab => tab.id === active);
        // Wraps, so the bar has no dead ends — the reference's does the same.
        const next = selectable[(at + delta + selectable.length) % selectable.length];
        if (next) go(next.id);
    };

    const onKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'ArrowRight') { event.preventDefault(); step(1); }
        else if (event.key === 'ArrowLeft') { event.preventDefault(); step(-1); }
        else if (event.key === 'Home') { event.preventDefault(); go(selectable[0].id); }
        else if (event.key === 'End') { event.preventDefault(); go(selectable[selectable.length - 1].id); }
    };

    return (
        <div
            role="tablist"
            aria-label="Review sections"
            aria-orientation="horizontal"
            onKeyDown={onKeyDown}
            onMouseLeave={() => onHover(undefined)}
            // Each tab takes an equal share of the band, on a phone and a desktop.
            className="bg-nier-dark flex items-stretch shrink-0"
        >
            {tabs.map(tab => {
                const isActive = tab.id === active;

                return (
                    <button
                        key={tab.id}
                        role="tab"
                        type="button"
                        id={`review-tab-${tab.id}`}
                        aria-controls={`review-panel-${tab.id}`}
                        aria-selected={isActive}
                        aria-disabled={!tab.available}
                        // Roving: only the active tab is in the tab order, so
                        // Tab from the bar goes into the panel rather than
                        // walking along four buttons first.
                        tabIndex={isActive ? 0 : -1}
                        onClick={() => tab.available && onSelect(tab.id)}
                        onMouseEnter={() => onHover(tab.id)}
                        onFocus={() => onHover(tab.id)}
                        onBlur={() => onHover(undefined)}
                        className={[
                            'flex-1 h-10 text-label uppercase tracking-widest transition-colors duration-150',
                            // The active tab is the light page showing through the band.
                            isActive
                                ? 'bg-nier-100-lighter text-nier-text-dark'
                                : 'text-nier-text-light/80',
                            tab.available
                                ? isActive ? 'cursor-default' : 'cursor-pointer hover:text-nier-text-light hover:bg-nier-text-light/10'
                                // Present but inert. It keeps its slot so the
                                // bar does not reflow when a Category changes
                                // or the first save lands.
                                : 'opacity-35 cursor-default',
                        ].join(' ')}
                    >
                        {tab.label}
                        {badges[tab.id] && <span className="ml-1.5 opacity-60 tabular-nums">{badges[tab.id]}</span>}
                    </button>
                );
            })}
        </div>
    );
};
