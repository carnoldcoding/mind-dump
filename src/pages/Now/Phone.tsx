// Current (Now) on a phone (spec R33): a Split. The selected Review on top,
// the three lists on the divider, the rows of one list below.
import { useMemo, useRef, useState } from 'react';
import Loader from '../../components/common/Loader';
import { ReviewCover } from '../../components/review/ReviewCover';
import { Divider, PhoneScreen, PublicBar, Split } from '../../components/phone';
import { useReviews, type Review } from '../../store/reviews';
import { useRevealSignal } from '../../hooks/useRevealSignal';
import { useRevealTimeline } from '../../hooks/useRevealTimeline';
import { activityLabel, nowLists, yearOf } from './lists';
import { stepIn } from '../../utils/motion';
import { Pips, SelectionTop, TopLine } from './SelectionTop';

type ListKey = 'now' | 'next' | 'done';

const STATUS_LABEL: Record<string, string> = { todo: 'Queued', active: 'Started' };

const EMPTY: Record<ListKey, string> = {
    now: 'Nothing in progress.',
    next: 'Nothing queued up.',
    done: 'Nothing finished yet.',
};

const keyOf = (review: Review) => `${review.type}-${review.slug}`;

/** What a row says on the right: the activity, the Category, or the rating. */
const rowValue = (list: ListKey, review: Review): string | undefined => {
    if (list === 'now') return activityLabel(review);
    if (list === 'next') return review.type;
    return review.rating != null ? `${review.rating.toFixed(1)} ★` : undefined;
};

const NowTop = ({ review }: { review: Review }) => {
    const year = yearOf(review);
    const creator = review.creator?.trim();
    const finished = review.date_completed?.trim();
    return (
        <SelectionTop review={review}>
            <TopLine dim>{[review.type, year, creator].filter(Boolean).join(' · ')}</TopLine>
            <TopLine>{review.status === 'done' ? `Finished${finished ? ` ${finished}` : ''}` : STATUS_LABEL[review.status ?? ''] ?? review.status}</TopLine>
            {review.status === 'done' && <Pips value={review.rating} />}
        </SelectionTop>
    );
};

const NowPhone = () => {
    const { reviews, loading, error } = useReviews();
    const lists = useMemo(() => nowLists(reviews), [reviews]);
    const [list, setList] = useState<ListKey>('now');
    const [selectedKey, setSelectedKey] = useState<string | null>(null);

    const rowsOf = (key: ListKey) =>
        key === 'now' ? lists.inProgress : key === 'next' ? lists.queued : lists.recentlyFinished;
    const rows = rowsOf(list);
    // Nothing picked yet falls back to the list's first row.
    const selected = rows.find(review => keyOf(review) === selectedKey) ?? rows[0];

    // Switching list selects its first row.
    const switchList = (key: ListKey) => {
        setList(key);
        const first = rowsOf(key)[0];
        setSelectedKey(first ? keyOf(first) : null);
    };

    // The rows step in on arrival and each time the list changes.
    const revealed = useRevealSignal();
    const listScope = useRef<HTMLUListElement>(null);
    useRevealTimeline(revealed, (tl) => {
        stepIn(tl, '[data-now-row]');
    }, listScope, [list, loading]);

    const top = error
        ? <p className="p-3 text-label uppercase tracking-wide text-nier-text-dark/70">Collection unreachable — the API did not answer.</p>
        : loading
            ? <div className="h-full flex items-center justify-center"><Loader /></div>
            : selected
                ? <NowTop key={keyOf(selected)} review={selected} />
                : <p className="p-3 text-nier-text-dark/50">{EMPTY[list]}</p>;

    return (
        <PhoneScreen>
            <PublicBar title="Current" sub="what's on now" />
            <Split
                topClassName="h-[30%]"
                top={top}
                divider={(
                    <Divider<ListKey>
                        label="Lists"
                        value={list}
                        onChange={switchList}
                        items={[
                            ['now', `In progress ${loading || error ? '—' : lists.inProgress.length}`],
                            ['next', 'Up next'],
                            ['done', 'Finished'],
                        ]}
                    />
                )}
            >
                <ul ref={listScope} aria-label={list === 'now' ? 'In progress' : list === 'next' ? 'Up next' : 'Finished'}
                    className="p-2 flex flex-col gap-0.5">
                    {rows.map(review => {
                        const on = selected != null && keyOf(selected) === keyOf(review);
                        const value = rowValue(list, review);
                        return (
                            <li key={keyOf(review)} data-now-row>
                                <button type="button" aria-pressed={on} onClick={() => setSelectedKey(keyOf(review))}
                                    className={`w-full flex items-center gap-2 h-12 pr-3 text-left ${on ? 'bg-nier-dark text-nier-text-light' : 'bg-nier-150/60 active:bg-nier-150'}`}>
                                    <span aria-hidden="true" className="w-5 text-center text-label">{on ? '➤' : ''}</span>
                                    <span className="w-7 h-9 flex-shrink-0 overflow-hidden">
                                        <ReviewCover imagePath={review.image_path} fill full={on} />
                                    </span>
                                    <span className="flex-1 min-w-0 truncate uppercase tracking-wide">{review.title}</span>
                                    {value && <span className="flex-shrink-0 text-label uppercase opacity-70">{value}</span>}
                                </button>
                            </li>
                        );
                    })}
                    {!loading && rows.length === 0 && (
                        <li className="px-2 py-2 text-nier-text-dark/50">{error ? 'Unavailable.' : EMPTY[list]}</li>
                    )}
                </ul>
            </Split>
        </PhoneScreen>
    );
};

export default NowPhone;
