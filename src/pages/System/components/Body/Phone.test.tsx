import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { BodyPhone } from "./Phone";
import { backend } from "../../../../api/backend";
import type { BodyData, BodySummary } from "../../../../types/body";

// Body's phone screen: the same views as the desktop window, laid out as a
// Split. What each view does is tested on the window (index.test.tsx); here
// the question is whether the phone shows the right view and passes writes,
// refreshes and errors through.
vi.mock("../../../../api/backend", () => ({
    backend: { getBody: vi.fn(), setBodyWeighIn: vi.fn(), checkBodyRoutine: vi.fn() },
}));
// The boot sequence is not under test; the screen reveals at once.
vi.mock("../../../../hooks/useRevealSignal", () => ({ useRevealSignal: () => true }));
vi.mock("react-chartjs-2", () => ({ Line: () => <div data-testid="chart" /> }));

const mocked = vi.mocked(backend);

// 2026-11-09 is a Monday.
const TODAY = "2026-11-09";

const summary: BodySummary = {
    today: { date: TODAY, weekday: 1, due: "upperA", dueDone: false, missed: [] },
    grid: [],
    weight: { latest: null, average: null, count: 0, startLb: 245, targetLb: 216, change: null, lowest: null, toGo: null, pace: null, eta: null },
    bests: {},
    adherence: { workouts: { done: 0, planned: 0 }, stretches: { done: 0, days: 0 }, byWorkout: { upperA: { done: 0, planned: 0 }, lowerA: { done: 0, planned: 0 }, upperB: { done: 0, planned: 0 }, lowerB: { done: 0, planned: 0 } } },
    totals: { sessions: 0, sets: 0 },
    records: [],
    previous: {},
};

const sample = (over: Partial<BodyData> = {}): BodyData => ({
    today: TODAY,
    plan: {
        workouts: [
            { key: "upperA", name: "Upper A", weekday: 1, slots: [{ movementId: "push", pair: null }] },
            { key: "lowerA", name: "Lower A", weekday: 2, slots: [] },
        ],
        routine: { items: [{ name: "Pancake", sets: 2, seconds: 30 }] },
        phase: { name: "Phase 1", startLb: 245, targetLb: 216 },
    },
    movements: [{ _id: "push", name: "Deep push-up", kind: "reps", rule: "pastFailure", sets: 2, loaded: false }],
    sessions: [],
    checks: [],
    weighins: [],
    summary,
    ...over,
});

const renderPhone = async (data = sample()) => {
    mocked.getBody.mockResolvedValue(data);
    render(<MemoryRouter><BodyPhone /></MemoryRouter>);
    if (data.plan) await screen.findByText("Body · Monday");
};

const bar = () => screen.getByRole("banner");
const hint = () => screen.getByRole("status");
const pane = () => screen.getByTestId("body-phone-pane");

beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 9, 9, 30));
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.clearAllMocks();
});

describe("Body on a phone (spec R43)", () => {
    it("names the view and the Workout in the bar, and opens on the first thing due", async () => {
        await renderPhone();
        expect(within(bar()).getByText("Upper A")).toBeTruthy();
        expect(within(pane()).getByTestId("pane-title").textContent).toBe("Weight");
        expect(hint().textContent).toBe("Records the bodyweight of today.");
    });

    it("says Rest in the bar on a day with no Workout", async () => {
        await renderPhone(sample({ summary: { ...summary, today: { ...summary.today, due: null } } }));
        expect(within(bar()).getByText("Rest")).toBeTruthy();
    });

    it("switches view on the divider, with the Phase in the bar", async () => {
        await renderPhone();
        fireEvent.click(screen.getByRole("tab", { name: "Plan" }));
        expect(within(bar()).getByText("Body · Plan")).toBeTruthy();
        expect(within(bar()).getByText("Phase 1")).toBeTruthy();
        // The Workout chips sit at the top of the list.
        const list = screen.getByTestId("body-phone-list");
        expect(within(list).getByRole("button", { name: "Upper A" }).getAttribute("aria-pressed")).toBe("true");

        fireEvent.click(screen.getByRole("tab", { name: "Progress" }));
        expect(within(bar()).getByText("Body · Progress")).toBeTruthy();
        expect(screen.getByRole("tab", { name: "Progress" }).getAttribute("aria-selected")).toBe("true");
    });

    it("moves the selection to the next thing due after a save", async () => {
        await renderPhone();
        mocked.setBodyWeighIn.mockResolvedValue(undefined as never);
        mocked.getBody.mockResolvedValue(sample({ weighins: [{ date: TODAY, lb: 240 }] }));

        fireEvent.change(within(pane()).getByLabelText("Weight lb"), { target: { value: "240" } });
        fireEvent.click(within(pane()).getByRole("button", { name: "Save weigh-in" }));

        await waitFor(() => expect(within(pane()).getByTestId("pane-title").textContent).toBe("Stretches"));
        expect(mocked.setBodyWeighIn).toHaveBeenCalledWith(TODAY, 240);
        expect(hint().textContent).toBe("Marks the morning stretches done.");
    });

    it("reports a refused write in the hint bar", async () => {
        await renderPhone();
        mocked.checkBodyRoutine.mockRejectedValue(new Error("POST /api/body/routine/check failed (400): date must be today"));
        fireEvent.click(screen.getByTestId("row-stretches"));
        fireEvent.click(within(pane()).getByRole("button", { name: "Mark stretches done" }));
        expect((await within(hint()).findByRole("alert")).textContent).toBe("Date must be today");
    });

    it("says why there is nothing to show before the seed has run", async () => {
        await renderPhone(sample({ plan: null, summary: null }));
        expect(await screen.findByText(/No Plan yet/)).toBeTruthy();
    });
});
