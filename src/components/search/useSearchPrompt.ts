// What Search knows, apart from how it is drawn: the query, the grouped
// results, the highlight the arrow keys move, and opening a result. The
// desktop modal and the phone screen both draw this one state (spec D7).

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { useReviews, type Review } from "../../store/reviews";
import { useSearch, useSearchShortcut } from "./useSearch";
import { rankByTitle } from "../../utils/rankByTitle";
import { reviewPath } from "../../utils/categories";
import gameLight from "../../assets/game-light.svg";
import monitorLight from "../../assets/monitor-light.svg";
import bookLight from "../../assets/book-light.svg";

// Display order, and the order the arrow keys walk. Addresses come from
// utils/categories — this only decides how each group is titled and iconned.
export const GROUPS = [
    { type: "game", label: "GAMES", icon: gameLight },
    { type: "cinema", label: "CINEMA", icon: monitorLight },
    { type: "book", label: "BOOKS", icon: bookLight },
] as const;

// Stable per Review: focus stays in the input while the arrow keys move the
// highlight, so the active option can only be announced by id.
export const optionId = (review: Review) => `search-result-${review._id}`;

// Status is a three-value lifecycle (CONTEXT.md); these are the words for it
// on this surface. Anything unrecognised shows itself rather than nothing.
const STATUS_LABEL: Record<string, string> = {
    todo: "QUEUED",
    active: "IN PROGRESS",
    done: "FINISHED",
};

export const statusLabel = (review: Review): string | undefined =>
    STATUS_LABEL[review.status ?? ""] ?? review.status;

export function useSearchPrompt() {
    const { isOpen, open, close } = useSearch();
    const { reviews, loading } = useReviews();
    const navigate = useNavigate();
    const [query, setQuery] = useState("");
    const [highlighted, setHighlighted] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);

    useSearchShortcut(open);

    // Every Status, queued included — the old page excluded `todo`, which cost
    // the one question worth asking before capturing something: is it already
    // in here? (ADR-0003)
    const grouped = useMemo(() => {
        if (!query) return [];
        return GROUPS
            .map(group => ({
                ...group,
                results: rankByTitle(
                    reviews.filter(review => review.type === group.type),
                    query,
                ),
            }))
            .filter(group => group.results.length > 0);
    }, [reviews, query]);

    // The same list the eye walks, flattened — so "next result" means the next
    // one on screen, across group boundaries.
    const flat = useMemo(() => grouped.flatMap(group => group.results), [grouped]);

    useEffect(() => { setHighlighted(0); }, [query]);

    // Closing forgets what was typed, so the next open is a fresh prompt
    // rather than the last one's leftovers.
    useEffect(() => {
        if (!isOpen) setQuery("");
    }, [isOpen]);

    /**
     * Focus on attach rather than on `isOpen`. The modal owns its own presence
     * now, so the field mounts a commit *after* isOpen turns true — an effect
     * keyed on isOpen runs while this ref is still null, and opening Search no
     * longer put the caret in it. The field only exists while Search is open,
     * so attaching is the same moment.
     */
    const attachInput = (node: HTMLInputElement | null) => {
        inputRef.current = node;
        node?.focus();
    };

    // One navigation, replacing the entry that carries `?search` rather than
    // popping it and pushing the destination. Popping first would be a race:
    // `history.go(-1)` is asynchronous in a real browser, so the push lands
    // first and the deferred pop then walks back to `?search`, reopening
    // Search on top of the Review. A memory router applies `go` synchronously,
    // which is exactly why a test cannot show the difference.
    const openResult = useCallback((review: Review) => {
        navigate(reviewPath(review), { replace: true });
    }, [navigate]);

    useEffect(() => {
        if (!isOpen) return;

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                close();
                return;
            }
            if (!flat.length) return;

            if (event.key === "ArrowDown") {
                event.preventDefault();
                setHighlighted(i => (i + 1) % flat.length);
            } else if (event.key === "ArrowUp") {
                event.preventDefault();
                setHighlighted(i => (i - 1 + flat.length) % flat.length);
            } else if (event.key === "Enter") {
                event.preventDefault();
                const target = flat[highlighted];
                if (target) openResult(target);
            }
        };

        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [isOpen, flat, highlighted, openResult, close]);

    return { isOpen, close, loading, query, setQuery, grouped, flat, highlighted, openResult, attachInput };
}

export type SearchPrompt = ReturnType<typeof useSearchPrompt>;
