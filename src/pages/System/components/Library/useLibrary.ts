import { useCallback, useEffect, useMemo, useState } from 'react';
import { invalidateReviews, useReviews, useReviewsStore, type Review } from '../../../../store/reviews';
import { backend } from '../../../../api/backend';
import { datesForTransition } from '../../../../utils/lifecycle';
import type { TabId } from '../ReviewEditor/tabs';
import {
    NO_CONTROLS,
    applyLibrary,
    bandsOf,
    categoryCount,
    libraryReadouts,
    stageCount,
    type CategoryKey,
    type LibraryControls,
    type SortKey,
    type Stage,
} from './library';

/** A Review's identity in the Library. Slug alone is not one: two Categories can hold the same slug. */
export const keyOf = (review: Review) => `${review.type}-${review.slug}`;

export type EditorTarget = { review: Review; tab: TabId; section?: string };

/** Everything the desktop window and the phone screen share: data, facets, selection, moves. */
export function useLibrary() {
    const { reviews, loading, error } = useReviews();
    const [controls, setControls] = useState<LibraryControls>(NO_CONTROLS);
    const [selectedKey, setSelectedKey] = useState<string | null>(null);
    const [editor, setEditor] = useState<EditorTarget | null>(null);
    const [editorOpen, setEditorOpen] = useState(false);
    const [moveError, setMoveError] = useState<string | null>(null);

    // Today, read once per mount: a shelf that re-sorts at midnight would move under the pointer.
    const [today] = useState(() => new Date());

    const shelf = useMemo(() => applyLibrary(reviews, controls, today), [reviews, controls, today]);
    const bands = useMemo(() => bandsOf(shelf, controls.sort, today), [shelf, controls.sort, today]);
    const readouts = useMemo(() => libraryReadouts(shelf, today), [shelf, today]);

    // The selection starts on the first card, and moves to the first card shown when the facets hide it (R17).
    const selected = shelf.find(r => keyOf(r) === selectedKey) ?? shelf[0];
    useEffect(() => {
        if (selected && keyOf(selected) !== selectedKey) setSelectedKey(keyOf(selected));
    }, [selected, selectedKey]);

    const setStage = (stage: Stage) => setControls(c => ({ ...c, stage }));
    const setCategory = (category: CategoryKey | null) => setControls(c => ({ ...c, category }));
    const setQuery = (query: string) => setControls(c => ({ ...c, query }));
    /** A second press on the active sort reverses it (R9). */
    const setSort = (sort: SortKey) =>
        setControls(c => (c.sort === sort ? { ...c, reversed: !c.reversed } : { ...c, sort, reversed: false }));

    /**
     * Reloads after a capture and selects the new Review (library-rows R13).
     * The new one is the id the list did not hold before: a remake can share
     * its original's slug. A failed reload brings no new id, so nothing moves.
     */
    const captured = async () => {
        const before = new Set(useReviewsStore.getState().reviews.map(r => r._id));
        await invalidateReviews();
        const added = useReviewsStore.getState().reviews.filter(r => !before.has(r._id));
        const newest = applyLibrary(added, NO_CONTROLS, today)[0];
        if (!newest) return;
        setControls(c => applyLibrary([newest], c, today).length ? c : { ...NO_CONTROLS, sort: c.sort, reversed: c.reversed });
        setSelectedKey(keyOf(newest));
    };

    /** Moves a Review one stage on, stamping its dates the way the editor does (R3). */
    const advance = useCallback(async (review: Review) => {
        const to = review.status === 'todo' ? 'active' : review.status === 'active' ? 'done' : null;
        if (!to) return;
        setMoveError(null);
        try {
            await backend.saveReview({ slug: review.slug, status: to, ...datesForTransition(review.status, to) }, true);
            await invalidateReviews();
        } catch {
            setMoveError(`Could not move ${review.title}: the write failed.`);
        }
    }, []);

    const openEditor = (review: Review, tab: TabId = 'data', section?: string) => {
        setEditor({ review, tab, section });
        setEditorOpen(true);
    };

    return {
        reviews,
        loading,
        error,
        controls,
        today,
        shelf,
        bands,
        readouts,
        selected,
        select: (review: Review) => setSelectedKey(keyOf(review)),
        setStage,
        setCategory,
        setSort,
        setQuery,
        stageCount: (stage: Stage) => stageCount(reviews, controls, stage),
        categoryCount: (category: CategoryKey | null) => categoryCount(reviews, controls, category),
        captured,
        advance,
        moveError,
        editor,
        editorOpen,
        setEditorOpen,
        openEditor,
    };
}

export type Library = ReturnType<typeof useLibrary>;
