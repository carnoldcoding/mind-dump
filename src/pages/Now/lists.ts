// The three lists Now shows, shared by the desktop panel and the phone Split.
import type { Review } from "../../store/reviews";
import { byNewestCompleted } from "../../utils/completionDate";

// How many queued Reviews the up-next list shows, and how many finished ones
// the last list carries.
export const UP_NEXT_CAP = 5;
export const RECENTLY_FINISHED_CAP = 5;

// Grouped by what you're doing with it, not by what kind of thing it is —
// "playing" and "reading" are different activities (story 2). The addresses
// these map to live in utils/categories.
export const ACTIVITIES = [
    { type: "game", label: "PLAYING" },
    { type: "cinema", label: "WATCHING" },
    { type: "book", label: "READING" },
] as const;

export const activityLabel = (review: Review): string =>
    ACTIVITIES.find(activity => activity.type === review.type)?.label ?? review.type.toUpperCase();

// Absence, not falsiness — a finished thing rated 0 was rated.
export const ratingCaption = (review: Review): string | undefined =>
    review.rating != null ? `${review.rating} ★` : undefined;

export type NowLists = {
    /** Everything `active`, games first, then cinema, then books. */
    inProgress: Review[];
    /** The first queued (`todo`) Reviews, up to UP_NEXT_CAP. */
    queued: Review[];
    /** The newest finished Reviews, up to RECENTLY_FINISHED_CAP. */
    recentlyFinished: Review[];
};

/** Splits the collection into the three lists Now shows. */
export const nowLists = (reviews: Review[]): NowLists => ({
    inProgress: ACTIVITIES.flatMap(activity =>
        reviews.filter(r => r.status === "active" && r.type === activity.type),
    ),
    queued: reviews.filter(r => r.status === "todo").slice(0, UP_NEXT_CAP),
    recentlyFinished: reviews
        .filter(r => r.status === "done")
        .sort(byNewestCompleted)
        .slice(0, RECENTLY_FINISHED_CAP),
});

/** The release year, when the release date starts with one. */
export const yearOf = (review: Pick<Review, "release_date">): string | undefined =>
    review.release_date?.trim().match(/^\d{4}/)?.[0];
