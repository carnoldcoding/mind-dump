import { afterEach, describe, expect, it, vi } from "vitest";
import { bodyStatusLine, formatBodyStatus } from "./statusLine";
import { backend } from "../../../../api/backend";
import type { BodyData, BodySummary, LoggedSet } from "../../../../types/body";

vi.mock("../../../../api/backend", () => ({ backend: { getBody: vi.fn() } }));
const mocked = vi.mocked(backend);

// 2026-11-09 is a Monday.
const MONDAY = "2026-11-09";

const summary = (today: Partial<BodySummary["today"]> = {}): BodySummary => ({
    today: { date: MONDAY, weekday: 1, due: "upperA", dueDone: false, missed: [], ...today },
    grid: [],
    weight: { latest: null, average: null, count: 0, startLb: 245, targetLb: 216, change: null, lowest: null, toGo: null, pace: null, eta: null },
    bests: {},
    adherence: { workouts: { done: 0, planned: 0 }, stretches: { done: 0, days: 0 }, byWorkout: { upperA: { done: 0, planned: 0 }, lowerA: { done: 0, planned: 0 }, upperB: { done: 0, planned: 0 }, lowerB: { done: 0, planned: 0 } } },
    totals: { sessions: 0, sets: 0 },
    records: [],
    previous: {},
});

const set = (movementId: string, n: number): LoggedSet => ({ id: `${movementId}${n}`, movementId, full: 8 });

/** Upper A on Monday: three Movements of two Sets each. */
const data = (over: Partial<BodyData> = {}): BodyData => ({
    today: MONDAY,
    plan: {
        workouts: [
            { key: "upperA", name: "Upper A", weekday: 1, slots: [{ movementId: "push", pair: 1 }, { movementId: "pull", pair: 1 }, { movementId: "dip", pair: null }] },
            { key: "lowerA", name: "Lower A", weekday: 2, slots: [] },
        ],
        routine: { items: [{ name: "Pancake", sets: 2, seconds: 30 }] },
        phase: { name: "Phase 1", startLb: 245, targetLb: 216 },
    },
    movements: [
        { _id: "push", name: "Deep push-up", kind: "reps", rule: "pastFailure", sets: 2, loaded: false },
        { _id: "pull", name: "Pull-up", kind: "reps", rule: "pastFailure", sets: 2, loaded: false },
        { _id: "dip", name: "Dip", kind: "reps", rule: "failure", sets: 2, loaded: false },
    ],
    sessions: [],
    checks: [],
    weighins: [],
    summary: summary(),
    ...over,
});

afterEach(() => { vi.clearAllMocks(); });

describe("formatBodyStatus (spec R39)", () => {
    it("names the weekday and the Workout due, and counts the rows of Today", () => {
        // The spec's own example: the Weigh-in done, of five rows.
        expect(formatBodyStatus(data({ weighins: [{ date: MONDAY, lb: 240 }] }))).toBe("Monday · Upper A · 1 / 5");
    });

    it("starts from nothing done", () => {
        expect(formatBodyStatus(data())).toBe("Monday · Upper A · 0 / 5");
    });

    it("counts a Movement done when it has its Sets or was skipped, not when it is part done", () => {
        const today = data({
            checks: [{ date: MONDAY }],
            sessions: [{ _id: "s1", date: MONDAY, workoutKey: "upperA", sets: [set("push", 1), set("push", 2), set("pull", 1)], skipped: ["dip"] }],
        });
        // Stretches, push (2 of 2) and dip (skipped); pull has 1 of 2.
        expect(formatBodyStatus(today)).toBe("Monday · Upper A · 3 / 5");
    });

    it("reads only today's records", () => {
        const yesterday = "2026-11-08";
        const today = data({
            weighins: [{ date: yesterday, lb: 241 }],
            checks: [{ date: yesterday }],
            sessions: [{ _id: "s0", date: yesterday, workoutKey: "upperA", sets: [set("dip", 1), set("dip", 2)], skipped: [] }],
        });
        expect(formatBodyStatus(today)).toBe("Monday · Upper A · 0 / 5");
    });

    it("says Rest on a day with no Workout, and counts the Weigh-in and the Stretches", () => {
        const sunday = "2026-11-15";
        const rest = data({
            today: sunday,
            summary: summary({ date: sunday, weekday: 7, due: null }),
            weighins: [{ date: sunday, lb: 239 }],
            checks: [{ date: sunday }],
        });
        expect(formatBodyStatus(rest)).toBe("Sunday · Rest · 2 / 2");
    });

    it("says No Plan before the seed has run", () => {
        expect(formatBodyStatus(data({ plan: null, summary: null }))).toBe("Monday · No Plan");
    });
});

describe("bodyStatusLine (spec D12)", () => {
    it("makes the read the app makes, as of the browser's date", async () => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date(2026, 10, 9, 9, 30));
        try {
            mocked.getBody.mockResolvedValue(data());
            expect(await bodyStatusLine()).toBe("Monday · Upper A · 0 / 5");
            expect(mocked.getBody).toHaveBeenCalledWith(MONDAY);
        } finally {
            vi.useRealTimers();
        }
    });

    it("throws when the read fails, so the tile shows no line", async () => {
        mocked.getBody.mockRejectedValue(new Error("offline"));
        await expect(bodyStatusLine()).rejects.toThrow("offline");
    });
});
