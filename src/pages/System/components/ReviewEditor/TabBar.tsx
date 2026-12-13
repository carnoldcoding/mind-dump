import type { Tab, TabId } from './tabs';
import { useIsPhone } from '../../../../hooks/useIsPhone';

type TabBarProps = {
    tabs: Tab[];
    active: TabId;
    onSelect: (id: TabId) => void;
    /** Reported so the hint bar can describe what the pointer is over. */
    onHover: (id: TabId | undefined) => void;
};

/**
 * The editor's section bar, in the register the reference's menus use.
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
export const TabBar = ({ tabs, active, onSelect, onHover }: TabBarProps) => {
    const phone = useIsPhone();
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
            // On a phone the bar sticks to the top of the sheet's scrolling
            // body, and each tab takes an equal share of the width.
            className={phone
                ? 'sticky top-0 z-10 bg-nier-100-lighter flex items-stretch gap-1 px-3 py-1.5 shrink-0'
                : 'nier-dot-pattern flex items-stretch gap-1 px-4 pt-2 shrink-0'}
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
                            phone
                                ? 'flex-1 h-9 text-label uppercase tracking-widest transition-colors duration-150'
                                : 'px-3 py-1 text-label uppercase tracking-widest transition-colors duration-150',
                            isActive
                                ? 'bg-nier-dark text-nier-text-light'
                                : phone ? 'bg-nier-150/50 text-nier-text-dark' : 'text-nier-text-dark',
                            tab.available
                                ? isActive ? 'cursor-default' : phone ? 'active:bg-nier-150' : 'cursor-pointer hover:bg-nier-150'
                                // Present but inert. It keeps its slot so the
                                // bar does not reflow when a Category changes
                                // or the first save lands.
                                : 'opacity-35 cursor-default',
                        ].join(' ')}
                    >
                        {tab.label}
                    </button>
                );
            })}
        </div>
    );
};
