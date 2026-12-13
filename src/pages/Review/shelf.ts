// A Category shelf's filters, as pure functions. The desktop filter column and
// the phone Filter sheet both read and write the shelf through these.
import type { Review } from "../../store/reviews";
import { toIsoDate } from "../System/components/ReviewEditor/migration";
import { gameGenres, movieGenres, bookGenres } from "../../utils/helpers";

// The rating scale, asserted in one place. Every rating stored is between 3
// and 4.5 with a decimal, so the scale is five points and the useful grain is
// a half — which is eleven cells, the same count as the reference's slot row.
export const RATING_MAX = 5;
export const RATING_STEP = 0.5;
export const RATING_CELLS = Array.from({ length: RATING_MAX / RATING_STEP + 1 }, (_, i) => ({
    key: `${i * RATING_STEP}`,
    title: `${i * RATING_STEP} ★`,
}));

// Release dates are tracked in five-year spans. Decades were too coarse to
// separate a 2021 release from a 2029 one, and a cell per year over a
// collection reaching back to 1937 would be ninety of them.
export const RELEASE_SPAN = 5;

/** The span a year belongs to, named by the year it opens. */
export const spanStart = (year: number): number =>
    Math.floor(year / RELEASE_SPAN) * RELEASE_SPAN;

/** `1995–99`, or `2000–04` — the closing year short, since the opening one
 *  has already said which century it is. */
export const spanLabel = (start: number): string =>
    `${start}–${`${start + RELEASE_SPAN - 1}`.slice(-2)}`;

// The Category shelf's contextual line. A finished Review has a rating and a
// date it was finished; anything missing is simply left out rather than shown
// as a blank or a zero.
export const shelfLine = (review: Pick<Review, "rating" | "date_completed">): string =>
    [
        review.rating != null ? `${review.rating} ★` : null,
        review.date_completed?.trim() || null,
    ].filter(Boolean).join('  ·  ');

/** What narrows a shelf. Empty strings mean no bound. Genres combine with AND. */
export type ShelfFilters = {
    dateReleasedRange: { start: string; end: string };
    dateCompletedRange: { start: string; end: string };
    ratingRange: { min: string; max: string };
    genres: string[];
};

export type RangeField = 'ratingRange' | 'dateReleasedRange' | 'dateCompletedRange';

/** No bounds set, and the one genre a `?genre=` link asked for, if any. */
export const emptyFilters = (genre?: string | null): ShelfFilters => ({
    dateReleasedRange: { start: '', end: '' },
    dateCompletedRange: { start: '', end: '' },
    ratingRange: { min: '', max: '' },
    genres: genre ? [genre] : [],
});

/** The genres a Category offers, by its address. */
export const genreOptionsFor = (pathname: string): string[] => {
    if (pathname.includes('/games')) return gameGenres;
    if (pathname.includes('/cinema')) return movieGenres;
    if (pathname.includes('/books')) return bookGenres;
    return [];
};

/**
 * The Reviews that pass every filter. A Review with no value for a bound
 * (no release date, no finish date, no rating) is not ruled out by it.
 */
export const filterShelf = <T extends Review>(reviews: T[], filters: ShelfFilters): T[] =>
    reviews.filter(review => {
        // Release dates are read through the same reader the migration uses,
        // rather than a second, unvalidated copy of the conversion.
        if (filters.dateReleasedRange.start) {
            const releaseDate = toIsoDate(review.release_date ?? '');
            if (releaseDate && new Date(releaseDate) < new Date(filters.dateReleasedRange.start)) return false;
        }
        if (filters.dateReleasedRange.end) {
            const releaseDate = toIsoDate(review.release_date ?? '');
            if (releaseDate && new Date(releaseDate) > new Date(filters.dateReleasedRange.end)) return false;
        }

        // Both sides are ISO, so these compare as plain strings.
        const completedDate = review.date_completed?.trim();
        if (filters.dateCompletedRange.start && completedDate && completedDate < filters.dateCompletedRange.start) return false;
        if (filters.dateCompletedRange.end && completedDate && completedDate > filters.dateCompletedRange.end) return false;

        if (review.rating != null) {
            if (filters.ratingRange.min && review.rating < parseFloat(filters.ratingRange.min)) return false;
            if (filters.ratingRange.max && review.rating > parseFloat(filters.ratingRange.max)) return false;
        }

        if (filters.genres.length > 0) {
            const genres = review.genres ?? [];
            if (!filters.genres.every(genre => genres.includes(genre))) return false;
        }

        return true;
    });

/** How many filters are on: one for each genre, and one for each range with a bound. */
export const activeFilterCount = (filters: ShelfFilters): number =>
    filters.genres.length
    + [
        filters.ratingRange.min || filters.ratingRange.max,
        filters.dateReleasedRange.start || filters.dateReleasedRange.end,
        filters.dateCompletedRange.start || filters.dateCompletedRange.end,
    ].filter(Boolean).length;

/**
 * For each genre, how many of the shown Reviews carry it: what selecting it
 * would leave. A genre at 0 has nothing behind it.
 */
export const genreCountsOf = (genres: string[], shown: Review[]): Map<string, number> =>
    new Map(genres.map(genre => [genre, shown.filter(review => review.genres?.includes(genre)).length]));

/** The five-year spans the shelf covers, first to last, gaps included. */
export const releaseSpansOf = (shelved: Review[]): number[] => {
    const years = shelved
        .map(review => Number(toIsoDate(review.release_date ?? '')?.slice(0, 4)))
        .filter(year => Number.isFinite(year) && year > 0);
    if (years.length === 0) return [];
    const first = spanStart(Math.min(...years));
    const last = spanStart(Math.max(...years));
    return Array.from({ length: (last - first) / RELEASE_SPAN + 1 }, (_, i) => first + i * RELEASE_SPAN);
};

/** Every year from the first finish to the last, gaps included. */
export const finishYearsOf = (shelved: Review[]): number[] => {
    const years = shelved
        .map(review => Number(review.date_completed?.trim().slice(0, 4)))
        .filter(year => Number.isFinite(year) && year > 0);
    if (years.length === 0) return [];
    const first = Math.min(...years);
    return Array.from({ length: Math.max(...years) - first + 1 }, (_, i) => first + i);
};

/** A span of track cells, as indices from `min` to `max`. */
export type Span = { min: number; max: number };

/** Reads a range back off its two bounds, or null when either is missing or off the track. */
export const spanOf = (from: string, to: string, indexOf: (value: string) => number): Span | null => {
    if (!from || !to) return null;
    const min = indexOf(from);
    const max = indexOf(to);
    return min < 0 || max < 0 ? null : { min, max };
};

export const ratingSpanOf = (filters: ShelfFilters): Span | null =>
    spanOf(filters.ratingRange.min, filters.ratingRange.max, value => Math.round(parseFloat(value) / RATING_STEP));

export const releasedSpanOf = (filters: ShelfFilters, spans: number[]): Span | null =>
    spanOf(filters.dateReleasedRange.start, filters.dateReleasedRange.end,
        value => spans.indexOf(spanStart(Number(value.slice(0, 4)))));

export const finishedSpanOf = (filters: ShelfFilters, years: number[]): Span | null =>
    spanOf(filters.dateCompletedRange.start, filters.dateCompletedRange.end,
        value => years.indexOf(Number(value.slice(0, 4))));

/** The bounds a rating span sets. */
export const ratingBounds = (span: Span): [string, string] =>
    [`${span.min * RATING_STEP}`, `${span.max * RATING_STEP}`];

/** A release cell is a span, so the bounds run from its first day to the last day of the other. */
export const releasedBounds = (spans: number[], span: Span): [string, string] =>
    [`${spans[span.min]}-01-01`, `${spans[span.max] + RELEASE_SPAN - 1}-12-31`];

export const finishedBounds = (years: number[], span: Span): [string, string] =>
    [`${years[span.min]}-01-01`, `${years[span.max]}-12-31`];

/** What a rating span reads as, or null when there is none. */
export const ratingReadout = (span: Span | null): string | null => {
    if (!span) return null;
    const from = (span.min * RATING_STEP).toFixed(1);
    const to = (span.max * RATING_STEP).toFixed(1);
    return span.min === span.max ? `${from} ★` : `${from} — ${to} ★`;
};

export const releasedReadout = (spans: number[], span: Span | null): string | null => {
    if (!span) return null;
    return span.min === span.max
        ? spanLabel(spans[span.min])
        : `${spans[span.min]} — ${spans[span.max] + RELEASE_SPAN - 1}`;
};

export const finishedReadout = (years: number[], span: Span | null): string | null => {
    if (!span) return null;
    return span.min === span.max ? `${years[span.min]}` : `${years[span.min]} — ${years[span.max]}`;
};

/**
 * The span after a tap on a cell, for a track with no hover. With no span,
 * or a span wider than one cell, the tap selects that cell alone. With one
 * cell selected, the tap closes the span between the two, in either order.
 */
export const nextSpan = (span: Span | null, index: number): Span => {
    if (!span || span.min !== span.max) return { min: index, max: index };
    return { min: Math.min(index, span.min), max: Math.max(index, span.min) };
};
