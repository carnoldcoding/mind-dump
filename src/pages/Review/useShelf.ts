// A Category shelf's state: the finished Reviews of the Category in the
// address, the search, the filters, and everything counted off them. The
// desktop panel and the phone Split draw the same shelf from this.
import { useEffect, useMemo, useState } from "react";
import { useLocation, useParams } from "react-router";
import { useReviews } from "../../store/reviews";
import { byNewestCompleted } from "../../utils/completionDate";
import { rankByTitle } from "../../utils/rankByTitle";
import { genresInUse } from "../../utils/visibleGenres";
import {
    activeFilterCount, emptyFilters, filterShelf, finishYearsOf, finishedSpanOf, genreCountsOf,
    genreOptionsFor, ratingSpanOf, releaseSpansOf, releasedSpanOf, type RangeField, type ShelfFilters,
} from "./shelf";

export const useShelf = () => {
    const location = useLocation();
    const { category } = useParams<{ category: string }>();
    const genreParam = new URLSearchParams(location.search).get('genre');

    // The whole collection, fetched once for the session.
    const { reviews, loading, error } = useReviews();
    const [query, setQuery] = useState('');
    const [filters, setFilters] = useState<ShelfFilters>(() => emptyFilters(genreParam));

    // A new Category starts with no filters, except a `?genre=` it was sent with.
    useEffect(() => {
        setFilters(emptyFilters(genreParam));
        // eslint-disable-next-line react-hooks/exhaustive-deps -- resets on a new address only, as the shelf always has.
    }, [location.pathname]);

    const genreOptions = useMemo(() => genreOptionsFor(location.pathname), [location.pathname]);

    // Category comes from the URL in plural form; the `type` on a Review is
    // singular (see CONTEXT.md).
    const posts = useMemo(() => {
        if (!category) return [];
        const type = category.endsWith('s') ? category.slice(0, -1) : category;
        return reviews.filter(review => review.type === type);
    }, [reviews, category]);

    // A shelf is finished work (ADR-0004), and every number on the page counts
    // against it, so the search and the filters run over it too.
    const shelved = useMemo(() => posts.filter(review => review.status === 'done'), [posts]);

    const filtered = useMemo(
        () => filterShelf(query ? rankByTitle(shelved, query) : shelved, filters),
        [shelved, query, filters],
    );

    // In the order the cards show, so every count and caption reads the same list.
    const shown = useMemo(() => [...filtered].sort(byNewestCompleted), [filtered]);

    const genreCounts = useMemo(() => genreCountsOf(genreOptions, filtered), [genreOptions, filtered]);

    // Only genres some finished Review on this shelf has. From the whole
    // shelf, not the filtered view, so the rows stay put as filters toggle.
    const visibleGenres = useMemo(() => genresInUse(shelved, genreOptions), [shelved, genreOptions]);

    const releaseSpans = useMemo(() => releaseSpansOf(shelved), [shelved]);
    const finishYears = useMemo(() => finishYearsOf(shelved), [shelved]);

    /** Both bounds at once: a track sets a span, never a single end. */
    const setRange = (field: RangeField, bounds: [string, string]) =>
        setFilters(prev => ({
            ...prev,
            [field]: field === 'ratingRange'
                ? { min: bounds[0], max: bounds[1] }
                : { start: bounds[0], end: bounds[1] },
        }));

    const toggleGenre = (genre: string) =>
        setFilters(prev => ({
            ...prev,
            genres: prev.genres.includes(genre)
                ? prev.genres.filter(g => g !== genre)
                : [...prev.genres, genre],
        }));

    const clearFilters = () => setFilters(emptyFilters());

    return {
        category,
        loading,
        error,
        query,
        setQuery,
        filters,
        shelved,
        shown,
        genreCounts,
        visibleGenres,
        releaseSpans,
        finishYears,
        ratingSpan: ratingSpanOf(filters),
        releasedSpan: releasedSpanOf(filters, releaseSpans),
        finishedSpan: finishedSpanOf(filters, finishYears),
        activeFilters: activeFilterCount(filters),
        setRange,
        toggleGenre,
        clearFilters,
    };
};

export type Shelf = ReturnType<typeof useShelf>;
