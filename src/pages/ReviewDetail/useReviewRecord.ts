import { useEffect, useState } from "react";
import { backend } from "../../api/backend";
import { normaliseReview } from "../../store/reviews";
import type { AudioTrack } from "../../types";

export type Mod = { name: string; author?: string; url?: string; notes?: string };
export type Screenshot = { _id: string; url: string; title?: string };

/** The section names a Review page shows, keyed by the Critique field. */
export const reviewPropMap = {
    story:          'Story',
    gameplay:       'Gameplay',
    graphics:       'Graphics',
    sound:          'Sound',
    world:          'World',
    characters:     'Characters',
    writing:        'Writing',
    cinematography: 'Cinematography',
    casting:        'Casting',
} as const;

export const sectionLabel = (key: string): string =>
    reviewPropMap[key as keyof typeof reviewPropMap] ?? key;

/** Who made it, from whichever field the Category fills. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the page's record is untyped, as before.
export const creatorOf = (data: any): string =>
    data.creator || data.director || data.author || data.developers?.[0] || '—';

/**
 * One Review page's record, read by slug once on mount, then its mods, audio
 * tracks and screenshots. Shared by the desktop page and the phone page.
 */
export const useReviewRecord = (slug: string | undefined) => {
    const [loading,   setLoading]   = useState<boolean>(false);
    const [error,     setError]     = useState<string | null>(null);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the page's record is untyped, as before.
    const [data,      setData]      = useState<any>(null);
    const [mods,        setMods]        = useState<Mod[]>([]);
    const [tracks,      setTracks]      = useState<AudioTrack[]>([]);
    const [screenshots, setScreenshots] = useState<Screenshot[]>([]);

    useEffect(() => {
        if (!slug) return;
        const fetchPost = async () => {
            try {
                setLoading(true);
                setError(null);
                const d = await backend.getReviews({ slug });
                // This page is the one surface that does not read the shared
                // collection — it fetches its own record by slug — so the
                // store's coercion never touches it and it applies the same
                // one itself. Without this, `rating` here is whatever the API
                // sent, which for most records is a string.
                setData(d[0] ? normaliseReview(d[0]) : d[0]);
            } catch {
                setError('Network error');
            } finally {
                setLoading(false);
            }
        };
        fetchPost();
        // Read once on mount, as the page always has.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Load mods once data lands, then fetch audio tracks and screenshots.
    useEffect(() => {
        if (!data) return;
        setMods(data.mods ?? []);

        backend.getAudioTracks(data._id).then(setTracks).catch(() => { /* network error */ });
        backend.getImages(data._id, 'screenshot').then(setScreenshots).catch(() => { /* network error */ });
    }, [data]);

    return { loading, error, data, mods, tracks, screenshots };
};
