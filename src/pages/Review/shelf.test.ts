import { describe, expect, it } from "vitest";
import { makeReview } from "../../test/reviews";
import {
    activeFilterCount, emptyFilters, filterShelf, finishYearsOf, finishedReadout, genreCountsOf,
    genreOptionsFor, nextSpan, ratingBounds, ratingReadout, ratingSpanOf, releaseSpansOf, releasedBounds,
    releasedReadout, releasedSpanOf, spanLabel, type ShelfFilters,
} from "./shelf";

const titles = (reviews: { title: string }[]) => reviews.map(r => r.title);

const withFilters = (over: Partial<ShelfFilters>): ShelfFilters => ({ ...emptyFilters(), ...over });

describe("emptyFilters", () => {
    it("sets no bound and no genre", () => {
        expect(activeFilterCount(emptyFilters())).toBe(0);
    });

    it("keeps the genre a ?genre= link asked for", () => {
        expect(emptyFilters("rpg").genres).toEqual(["rpg"]);
    });
});

describe("filterShelf", () => {
    const shelf = [
        makeReview("Nioh", { rating: 4.5, genres: ["action", "rpg"], release_date: "2017-02-07", date_completed: "2026-05-18" }),
        makeReview("Doom", { rating: 3, genres: ["action"], release_date: "1993-12-10", date_completed: "2024-01-02" }),
        makeReview("Myst", { rating: undefined, genres: ["puzzle"], release_date: "", date_completed: "" }),
    ];

    it("passes everything with no filters", () => {
        expect(titles(filterShelf(shelf, emptyFilters()))).toEqual(["Nioh", "Doom", "Myst"]);
    });

    it("needs every selected genre", () => {
        expect(titles(filterShelf(shelf, withFilters({ genres: ["action"] })))).toEqual(["Nioh", "Doom"]);
        expect(titles(filterShelf(shelf, withFilters({ genres: ["action", "rpg"] })))).toEqual(["Nioh"]);
    });

    it("keeps ratings inside the range, ends included, and does not rule out an unrated Review", () => {
        const filters = withFilters({ ratingRange: { min: "4", max: "5" } });
        expect(titles(filterShelf(shelf, filters))).toEqual(["Nioh", "Myst"]);
    });

    it("keeps release dates inside the range", () => {
        const filters = withFilters({ dateReleasedRange: { start: "1990-01-01", end: "1994-12-31" } });
        expect(titles(filterShelf(shelf, filters))).toEqual(["Doom", "Myst"]);
    });

    it("keeps finish dates inside the range", () => {
        const filters = withFilters({ dateCompletedRange: { start: "2026-01-01", end: "2026-12-31" } });
        expect(titles(filterShelf(shelf, filters))).toEqual(["Nioh", "Myst"]);
    });
});

describe("activeFilterCount", () => {
    it("counts each genre, and each range with a bound once", () => {
        const filters = withFilters({
            genres: ["action", "rpg"],
            ratingRange: { min: "3", max: "4" },
            dateCompletedRange: { start: "2026-01-01", end: "2026-12-31" },
        });
        expect(activeFilterCount(filters)).toBe(4);
    });
});

describe("genreCountsOf", () => {
    it("counts the shown Reviews that carry each genre", () => {
        const counts = genreCountsOf(["action", "rpg", "horror"], [
            makeReview("Nioh", { genres: ["action", "rpg"] }),
            makeReview("Doom", { genres: ["action"] }),
        ]);
        expect([...counts]).toEqual([["action", 2], ["rpg", 1], ["horror", 0]]);
    });
});

describe("genreOptionsFor", () => {
    it("has genres for each Category shelf and none elsewhere", () => {
        expect(genreOptionsFor("/games").length).toBeGreaterThan(0);
        expect(genreOptionsFor("/cinema").length).toBeGreaterThan(0);
        expect(genreOptionsFor("/books").length).toBeGreaterThan(0);
        expect(genreOptionsFor("/")).toEqual([]);
    });
});

describe("the release and finish tracks", () => {
    it("covers the five-year spans from the oldest release to the newest, gaps included", () => {
        const spans = releaseSpansOf([
            makeReview("A", { release_date: "1993-12-10" }),
            makeReview("B", { release_date: "2007-05-01" }),
        ]);
        expect(spans).toEqual([1990, 1995, 2000, 2005]);
    });

    it("has no spans when nothing has a release date", () => {
        expect(releaseSpansOf([makeReview("A", { release_date: "" })])).toEqual([]);
    });

    it("names a span by its years", () => {
        expect(spanLabel(1995)).toBe("1995–99");
        expect(spanLabel(2000)).toBe("2000–04");
    });

    it("covers every finish year from the first to the last", () => {
        const years = finishYearsOf([
            makeReview("A", { date_completed: "2023-04-01" }),
            makeReview("B", { date_completed: "2026-01-01" }),
            makeReview("C", { date_completed: "" }),
        ]);
        expect(years).toEqual([2023, 2024, 2025, 2026]);
    });
});

describe("spans and their bounds", () => {
    it("turns a rating span into bounds and reads it back", () => {
        const span = { min: 6, max: 9 };
        const [min, max] = ratingBounds(span);
        expect([min, max]).toEqual(["3", "4.5"]);
        expect(ratingSpanOf(withFilters({ ratingRange: { min, max } }))).toEqual(span);
        expect(ratingReadout(span)).toBe("3.0 — 4.5 ★");
        expect(ratingReadout({ min: 8, max: 8 })).toBe("4.0 ★");
        expect(ratingReadout(null)).toBeNull();
    });

    it("turns a release span into whole years and reads it back", () => {
        const spans = [1990, 1995, 2000];
        const [start, end] = releasedBounds(spans, { min: 0, max: 1 });
        expect([start, end]).toEqual(["1990-01-01", "1999-12-31"]);
        expect(releasedSpanOf(withFilters({ dateReleasedRange: { start, end } }), spans)).toEqual({ min: 0, max: 1 });
        expect(releasedReadout(spans, { min: 0, max: 1 })).toBe("1990 — 1999");
        expect(releasedReadout(spans, { min: 2, max: 2 })).toBe("2000–04");
    });

    it("reads a finish span as its years", () => {
        expect(finishedReadout([2024, 2025, 2026], { min: 0, max: 2 })).toBe("2024 — 2026");
        expect(finishedReadout([2024, 2025, 2026], { min: 1, max: 1 })).toBe("2025");
    });
});

describe("nextSpan", () => {
    it("selects the tapped cell when nothing is selected", () => {
        expect(nextSpan(null, 4)).toEqual({ min: 4, max: 4 });
    });

    it("closes the span from one selected cell, in either direction", () => {
        expect(nextSpan({ min: 4, max: 4 }, 8)).toEqual({ min: 4, max: 8 });
        expect(nextSpan({ min: 4, max: 4 }, 1)).toEqual({ min: 1, max: 4 });
    });

    it("starts over after a span", () => {
        expect(nextSpan({ min: 1, max: 4 }, 7)).toEqual({ min: 7, max: 7 });
    });
});
