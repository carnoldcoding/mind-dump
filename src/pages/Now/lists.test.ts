import { describe, expect, it } from "vitest";
import { makeReview } from "../../test/reviews";
import { nowLists, yearOf } from "./lists";

const titles = (reviews: { title: string }[]) => reviews.map(r => r.title);

describe("nowLists", () => {
    it("puts games first, then cinema, then books, in the in-progress list", () => {
        const lists = nowLists([
            makeReview("Dune", { type: "book", status: "active" }),
            makeReview("Frieren", { type: "cinema", status: "active" }),
            makeReview("Nioh 3", { type: "game", status: "active" }),
        ]);

        expect(titles(lists.inProgress)).toEqual(["Nioh 3", "Frieren", "Dune"]);
    });

    it("caps the up-next list at five, in collection order", () => {
        const queued = ["A", "B", "C", "D", "E", "F"].map(t => makeReview(t, { status: "todo" }));

        expect(titles(nowLists(queued).queued)).toEqual(["A", "B", "C", "D", "E"]);
    });

    it("orders the finished list by when it was finished, newest first, and caps it at five", () => {
        const lists = nowLists([
            makeReview("Jan", { date_completed: "2026-01-10" }),
            makeReview("Jun", { date_completed: "2026-06-10" }),
            makeReview("Mar", { date_completed: "2026-03-10" }),
            makeReview("Dec", { date_completed: "2025-12-10" }),
            makeReview("Sep", { date_completed: "2026-09-10" }),
            makeReview("Oct", { date_completed: "2025-10-10" }),
        ]);

        expect(titles(lists.recentlyFinished)).toEqual(["Sep", "Jun", "Mar", "Jan", "Dec"]);
    });

    it("keeps each Status in its own list", () => {
        const lists = nowLists([
            makeReview("Playing", { status: "active" }),
            makeReview("Queued", { status: "todo" }),
            makeReview("Done", { status: "done" }),
        ]);

        expect(titles(lists.inProgress)).toEqual(["Playing"]);
        expect(titles(lists.queued)).toEqual(["Queued"]);
        expect(titles(lists.recentlyFinished)).toEqual(["Done"]);
    });
});

describe("yearOf", () => {
    it("reads the year off an ISO release date", () => {
        expect(yearOf({ release_date: "2017-02-07" })).toBe("2017");
    });

    it("has no year for a missing or unreadable date", () => {
        expect(yearOf({})).toBeUndefined();
        expect(yearOf({ release_date: "" })).toBeUndefined();
        expect(yearOf({ release_date: "soon" })).toBeUndefined();
    });
});
