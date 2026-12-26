// The Library's rules (spec R7–R11, R15, R18a, R19, D9, D10): which Reviews a
// facet keeps, how a sort orders and bands the shelf, how long a Review has
// been in its stage, and the lifecycle bars of the status screen. Pure, so the
// desktop window and the phone screen share one definition.
import type { Review } from '../../../../store/reviews';
import { capturedAt } from '../../../../utils/capturedAt';
import { writtenSections } from '../../../../utils/critique';
import { rankByTitle } from '../../../../utils/rankByTitle';

export type Stage = 'needs' | 'all' | 'todo' | 'active' | 'done';
export type SortKey = 'recent' | 'waiting' | 'rating' | 'title' | 'year';
export type CategoryKey = 'game' | 'cinema' | 'book';

export const STAGES: { key: Stage; label: string }[] = [
    { key: 'needs', label: 'Needs you' },
    { key: 'all', label: 'All' },
    { key: 'todo', label: 'Queued' },
    { key: 'active', label: 'Started' },
    { key: 'done', label: 'Finished' },
];

export const CATEGORY_KEYS: CategoryKey[] = ['game', 'cinema', 'book'];

export const SORTS: { key: SortKey; label: string; short: string; hint: string }[] = [
    { key: 'recent', label: 'Recent', short: 'NEW', hint: 'Orders by the last capture or change of stage, newest first.' },
    { key: 'waiting', label: 'Waiting', short: 'WAIT', hint: 'Orders by time in the current stage, longest first.' },
    { key: 'rating', label: 'Rating', short: 'RATE', hint: 'Orders by score, highest first. Unrated last.' },
    { key: 'title', label: 'Title', short: 'A–Z', hint: 'Orders by title, A to Z.' },
    { key: 'year', label: 'Year', short: 'YEAR', hint: 'Orders by release year, newest first.' },
];

export type LibraryControls = {
    stage: Stage;
    /** Null is Any. */
    category: CategoryKey | null;
    sort: SortKey;
    /** A second press on the active sort reverses it. */
    reversed: boolean;
    query: string;
};

/** The facets the Library opens on: the newest work first (library-rows R9). */
export const NO_CONTROLS: LibraryControls = { stage: 'all', category: null, sort: 'recent', reversed: false, query: '' };

/** A Review that is `active`, or `done` with no Critique section written (R7). */
export const needsYou = (review: Review): boolean =>
    review.status === 'active' || (review.status === 'done' && writtenSections(review).length === 0);

const inStage = (stage: Stage) => (review: Review): boolean =>
    stage === 'all' ? true : stage === 'needs' ? needsYou(review) : review.status === stage;

const inCategory = (category: CategoryKey | null) => (review: Review): boolean =>
    category === null || review.type === category;

/** Search keeps a Review in or out; the sort orders what is left (R18a). */
const matching = (reviews: Review[], query: string): Review[] => {
    if (!query.trim()) return reviews;
    const hits = new Set(rankByTitle(reviews, query.trim()));
    return reviews.filter(review => hits.has(review));
};

// ── days ─────────────────────────────────────────────────────────────────

const DAY = 86_400_000;

/** A calendar day as a whole number, so a difference is a count of days. */
const dayOfDate = (date: Date): number => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY;

const dayOfIso = (iso: string | undefined): number | undefined => {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso?.trim() ?? '');
    if (!match) return undefined;
    return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / DAY;
};

const capturedDay = (review: Review): number | undefined => {
    const at = capturedAt(review._id);
    return at ? dayOfDate(at) : undefined;
};

/** The day of the last stage change (R10): capture, start, or finish. */
const stageChangedDay = (review: Review): number | undefined => {
    if (review.status === 'active') return dayOfIso(review.date_started);
    if (review.status === 'done') return dayOfIso(review.date_completed);
    return capturedDay(review);
};

/**
 * The day Recent orders by: the later of the capture and the last stage change
 * (library-rows R10). A game captured today is recent whatever its finish date
 * says, and so is an old queued game started today.
 */
const recentDay = (review: Review): number | undefined => {
    const days = [capturedDay(review), stageChangedDay(review)].filter((day): day is number => day !== undefined);
    return days.length ? Math.max(...days) : undefined;
};

/** Whole days in the current stage, or undefined when its date is not known (D10). */
export const daysInStage = (review: Review, today: Date): number | undefined => {
    const from = stageChangedDay(review);
    return from === undefined ? undefined : Math.max(0, dayOfDate(today) - from);
};

/** The release year, or undefined. */
export const releaseYear = (review: Review): number | undefined => {
    const year = Number(review.release_date?.trim().slice(0, 4));
    return Number.isFinite(year) && year > 0 ? year : undefined;
};

// ── order ────────────────────────────────────────────────────────────────

/** A sort's key for one Review: lower sorts first. Undefined sorts last in both directions. */
const sortValue = (sort: SortKey, review: Review, today: Date): number | string | undefined => {
    switch (sort) {
        case 'recent': {
            const day = recentDay(review);
            return day === undefined ? undefined : -day;
        }
        case 'waiting': {
            const days = daysInStage(review, today);
            return days === undefined ? undefined : -days;
        }
        case 'rating':
            return typeof review.rating === 'number' ? -review.rating : undefined;
        case 'title':
            return review.title.toLowerCase();
        case 'year': {
            const year = releaseYear(review);
            return year === undefined ? undefined : -year;
        }
    }
};

/** Breaks a tie on Recent: the last captured first (library-rows R11). */
const byCapture = (a: Review, b: Review): number =>
    (capturedAt(b._id)?.getTime() ?? 0) - (capturedAt(a._id)?.getTime() ?? 0);

/** The shelf: the facets and search applied, then sorted (R7–R9, R18a). */
export function applyLibrary(reviews: Review[], controls: LibraryControls, today: Date): Review[] {
    const kept = matching(reviews, controls.query).filter(inCategory(controls.category)).filter(inStage(controls.stage));
    const keyed = kept.map((review, index) => ({ review, index, value: sortValue(controls.sort, review, today) }));
    const known = keyed.filter(k => k.value !== undefined);
    const unknown = keyed.filter(k => k.value === undefined);
    known.sort((a, b) => {
        const order = typeof a.value === 'string'
            ? (a.value as string).localeCompare(b.value as string)
            : (a.value as number) - (b.value as number);
        return order || (controls.sort === 'recent' ? byCapture(a.review, b.review) : 0) || a.index - b.index;
    });
    if (controls.reversed) known.reverse();
    return [...known, ...unknown].map(k => k.review);
}

/** How many Reviews a stage chip would show, within the chosen Category and search. */
export const stageCount = (reviews: Review[], controls: LibraryControls, stage: Stage): number =>
    matching(reviews, controls.query).filter(inCategory(controls.category)).filter(inStage(stage)).length;

/** How many Reviews a Category chip would show, within the chosen stage and search. */
export const categoryCount = (reviews: Review[], controls: LibraryControls, category: CategoryKey | null): number =>
    matching(reviews, controls.query).filter(inStage(controls.stage)).filter(inCategory(category)).length;

// ── bands ────────────────────────────────────────────────────────────────

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** The band a Review falls in under a sort (R9). */
export function bandOf(review: Review, sort: SortKey, today: Date): string {
    switch (sort) {
        case 'recent': {
            const day = recentDay(review);
            if (day === undefined) return 'No date';
            const date = new Date(day * DAY);
            return `${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
        }
        case 'waiting': {
            const days = daysInStage(review, today);
            if (days === undefined) return 'No date';
            return days >= 180 ? '180+ days' : days >= 90 ? '90–179 days' : days >= 30 ? '30–89 days' : 'Under 30 days';
        }
        case 'rating': {
            const rating = review.rating;
            if (typeof rating !== 'number') return 'Unrated';
            return rating >= 4.5 ? '★ 4.5 – 5' : rating >= 4 ? '★ 4 – 4.4' : rating >= 3 ? '★ 3 – 3.9' : '★ under 3';
        }
        case 'title': {
            const first = review.title.trim().charAt(0).toUpperCase();
            return first <= 'F' ? 'A – F' : first <= 'L' ? 'G – L' : first <= 'R' ? 'M – R' : 'S – Z';
        }
        case 'year': {
            const year = releaseYear(review);
            return year === undefined ? 'No year' : `${Math.floor(year / 10) * 10}s`;
        }
    }
}

export type Band = { label: string; items: Review[] };

/** Cuts a sorted shelf into its bands, in order. */
export function bandsOf(shelf: Review[], sort: SortKey, today: Date): Band[] {
    const bands: Band[] = [];
    for (const review of shelf) {
        const label = bandOf(review, sort, today);
        const last = bands[bands.length - 1];
        if (last?.label === label) last.items.push(review);
        else bands.push({ label, items: [review] });
    }
    return bands;
}

// ── the status screen ────────────────────────────────────────────────────

export type LifecycleBars = {
    /** Capture to start, or capture to today while queued. */
    queued: number | null;
    /** Start to finish, or start to today while started. */
    inPlay: number | null;
    /** Finish to today, finished only. */
    since: number | null;
    current: 'queued' | 'inPlay' | 'since';
    /** Days the full bar stands for: the larger of 90 and the longest bar, rounded up to 30. */
    scale: number;
};

const span = (from: number | undefined, to: number | undefined): number | null =>
    from === undefined || to === undefined ? null : Math.max(0, to - from);

/** The three lifecycle bars (R15). */
export function lifecycleBars(review: Review, today: Date): LifecycleBars {
    const now = dayOfDate(today);
    const captured = capturedDay(review);
    const started = dayOfIso(review.date_started);
    const finished = dayOfIso(review.date_completed);
    const status = review.status;

    const queued = status === 'todo' ? span(captured, now) : span(captured, started);
    const inPlay = status === 'active' ? span(started, now) : status === 'done' ? span(started, finished) : null;
    const since = status === 'done' ? span(finished, now) : null;
    const longest = Math.max(90, queued ?? 0, inPlay ?? 0, since ?? 0);

    return {
        queued,
        inPlay,
        since,
        current: status === 'done' ? 'since' : status === 'active' ? 'inPlay' : 'queued',
        scale: Math.ceil(longest / 30) * 30,
    };
}

// ── readouts ─────────────────────────────────────────────────────────────

export type LibraryReadouts = {
    showing: number;
    /** Median days in stage over the unfinished Reviews shown. */
    medianWait: number | null;
    /** Mean rating over the finished Reviews shown, to one decimal. */
    averageRating: number | null;
};

/** The three readouts under the desktop rail (R19). */
export function libraryReadouts(shelf: Review[], today: Date): LibraryReadouts {
    const waits = shelf
        .filter(r => r.status === 'todo' || r.status === 'active')
        .map(r => daysInStage(r, today))
        .filter((d): d is number => d !== undefined)
        .sort((a, b) => a - b);
    const mid = Math.floor(waits.length / 2);
    const median = waits.length === 0 ? null : waits.length % 2 ? waits[mid] : Math.round((waits[mid - 1] + waits[mid]) / 2);

    const ratings = shelf
        .filter(r => r.status === 'done' && typeof r.rating === 'number')
        .map(r => r.rating as number);
    const average = ratings.length === 0 ? null : Math.round((ratings.reduce((s, r) => s + r, 0) / ratings.length) * 10) / 10;

    return { showing: shelf.length, medianWait: median, averageRating: average };
}
