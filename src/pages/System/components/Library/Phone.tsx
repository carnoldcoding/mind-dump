// The Library on a phone (spec R41): the bar with ⌕ and ＋, the selected
// Review's small head and status screen on top, the sorts on the divider,
// the facet chips, then the banded rows.
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { BarKey, Divider, PhoneBar, PhoneScreen } from '../../../../components/phone';
import { useRevealSignal } from '../../../../hooks/useRevealSignal';
import { useRevealTimeline } from '../../../../hooks/useRevealTimeline';
import { stepIn } from '../../../../utils/motion';
import { Capture } from './Capture';
import { CATEGORY_KEYS, SORTS, STAGES, type SortKey } from './library';
import { keyOf, useLibrary, type Library } from './useLibrary';
import { Head, RowShelf, SearchField, StatusScreen, TypeIcon } from './parts';
import { LibraryEditor } from '.';

const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) => (
    <button type="button" aria-pressed={on} onClick={onClick}
        className={`flex-shrink-0 flex items-center gap-1.5 px-2.5 h-8 text-label uppercase tracking-widest ${on ? 'bg-nier-dark text-nier-text-light' : 'bg-nier-150/50'}`}>
        {children}
    </button>
);

/** The facets as one sideways strip: the stages with counts, a rule, the Categories. */
const ChipStrip = ({ lib }: { lib: Library }) => (
    <div className="flex gap-1 overflow-x-auto no-scrollbar flex-shrink-0 px-2 pt-2">
        {STAGES.map(s => (
            <Chip key={s.key} on={lib.controls.stage === s.key} onClick={() => lib.setStage(s.key)}>
                {s.label}<span className="tabular-nums opacity-60">{lib.stageCount(s.key)}</span>
            </Chip>
        ))}
        <span aria-hidden="true" className="w-px bg-nier-150 flex-shrink-0 mx-1" />
        {[null, ...CATEGORY_KEYS].map(c => (
            <Chip key={c ?? 'any'} on={lib.controls.category === c} onClick={() => lib.setCategory(c)}>
                {c && <TypeIcon type={c} size={12} light={lib.controls.category === c} />}{c ?? 'Any'}<span className="tabular-nums opacity-60">{lib.categoryCount(c)}</span>
            </Chip>
        ))}
    </div>
);

export const LibraryPhone = () => {
    const lib = useLibrary();
    // Capture and search share the space under the bar: opening one closes the other.
    const [row, setRow] = useState<'capture' | 'search' | null>(null);
    // Search's text lives only while its row is open, so a hidden query never
    // narrows the shelf and ✕ always clears and closes in one press.
    // Opening search renders its row inside the tap (flushSync), so the field's
    // autoFocus lands while iOS still counts the tap and raises the keyboard.
    const toggle = (which: 'capture' | 'search') => {
        if (row === 'search') lib.setQuery('');
        const next = row === which ? null : which;
        if (next === 'search') flushSync(() => setRow(next));
        else setRow(next);
    };
    const searchOpen = row === 'search';

    const top = useRef<HTMLDivElement>(null);
    const revealed = useRevealSignal();
    useRevealTimeline(revealed, (tl) => stepIn(tl, '[data-library-top]'), top, [lib.selected ? keyOf(lib.selected) : '']);

    return (
        <PhoneScreen>
            <PhoneBar
                title="Library"
                sub={`${lib.reviews.length} reviews`}
                right={<>
                    <BarKey label={searchOpen ? 'Close search' : 'Search the Library'} on={searchOpen} onClick={() => toggle('search')}>
                        {searchOpen ? '✕' : <ion-icon name="search-sharp" style={{ fontSize: '18px' }}></ion-icon>}
                    </BarKey>
                    <BarKey label={row === 'capture' ? 'Close capture' : 'Capture'} on={row === 'capture'} onClick={() => toggle('capture')}>
                        {row === 'capture' ? '✕' : '＋'}
                    </BarKey>
                </>}
            />
            {row === 'capture' && <div className="p-2 border-b border-nier-150 flex-shrink-0"><Capture reviews={lib.reviews} onCaptured={() => { setRow(null); lib.captured(); }} /></div>}
            {searchOpen && <div className="bg-nier-100-lighter/60 flex-shrink-0"><SearchField lib={lib} autoFocus /></div>}

            <div ref={top} className="h-[46%] flex-shrink-0 overflow-y-auto p-3 bg-nier-100-lighter/40">
                {lib.selected && (
                    <div data-library-top className="flex flex-col gap-3">
                        <Head review={lib.selected} small />
                        <StatusScreen review={lib.selected} lib={lib} />
                    </div>
                )}
            </div>

            <Divider<SortKey>
                label="Sort"
                items={SORTS.map(s => [s.key, s.short])}
                value={lib.controls.sort}
                onChange={lib.setSort}
                suffix={lib.controls.reversed ? ' ▲' : ' ▼'}
            />
            <ChipStrip lib={lib} />
            {/* The gap above is a margin: as padding it would show rows above a stuck heading. */}
            <div className="flex-1 min-h-0 overflow-y-auto mt-2 px-2 pb-2">
                <RowShelf lib={lib} onPick={lib.select} empty={lib.controls.query ? 'Nothing matches that.' : 'Nothing here.'} />
            </div>
            <LibraryEditor lib={lib} />
        </PhoneScreen>
    );
};
