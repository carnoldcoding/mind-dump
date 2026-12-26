import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { makeReview } from "../../../../test/reviews";
import { backend } from "../../../../api/backend";
import { resetReviewsStore } from "../../../../store/reviews";
import { BootSequenceProvider } from "../../../../context/BootSequenceContext";
import { LibraryPhone } from "./Phone";

vi.mock("../../../../api/backend", () => ({
    backend: {
        getReviews: vi.fn(),
        getCreators: vi.fn(),
        saveReview: vi.fn(),
        searchMetadata: vi.fn(),
    },
}));
const mocked = vi.mocked(backend);

const setup = async () => {
    render(
        <BootSequenceProvider>
            <MemoryRouter><LibraryPhone /></MemoryRouter>
        </BootSequenceProvider>,
    );
    await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
};

const card = (title: string) => screen.queryByRole("button", { name: title });
const searchKey = () => screen.getByRole("button", { name: /search the library|close search/i });
const field = () => screen.queryByRole("textbox", { name: "Search the Library" });

beforeEach(() => {
    vi.stubEnv("VITE_DISABLE_ANIMATIONS", "true");
    vi.useFakeTimers({ shouldAdvanceTime: true });
    resetReviewsStore();
    vi.clearAllMocks();
    mocked.getCreators.mockResolvedValue([]);
    mocked.searchMetadata.mockResolvedValue({ results: [] });
    mocked.getReviews.mockResolvedValue([makeReview("Outer Wilds"), makeReview("Hades")]);
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllEnvs(); });

describe("the phone Library's search and capture rows (R41)", () => {
    it("closes and clears search with one press of ✕", async () => {
        await setup();
        fireEvent.click(searchKey());
        fireEvent.change(field()!, { target: { value: "hades" } });
        expect(card("Outer Wilds")).toBeNull();
        fireEvent.click(searchKey());
        expect(field()).toBeNull();
        expect(card("Outer Wilds")).not.toBeNull();
    });

    it("puts the search field in focus inside the tap, so iOS raises the keyboard", async () => {
        await setup();
        // A bare dispatch: fireEvent renders inside act before it returns, and
        // a real tap does not wait for React.
        searchKey().dispatchEvent(new MouseEvent("click", { bubbles: true }));
        expect(document.activeElement).toBe(field());
    });

    it("opening capture closes search and stops its text narrowing the shelf", async () => {
        await setup();
        fireEvent.click(searchKey());
        fireEvent.change(field()!, { target: { value: "hades" } });
        fireEvent.click(screen.getByRole("button", { name: "Capture" }));
        expect(field()).toBeNull();
        expect(card("Outer Wilds")).not.toBeNull();
        expect(searchKey()).toHaveProperty("textContent", "");
        fireEvent.click(screen.getByRole("button", { name: "Close capture" }));
        fireEvent.click(searchKey());
        expect(field()).not.toBeNull();
    });
});

describe("the phone Library's rows (library-rows R2, R4, R5)", () => {
    it("shows each Review's year and stage, or a finished one's rating", async () => {
        mocked.getReviews.mockResolvedValue([
            makeReview("Queued Game", { status: "todo", release_date: "2001-01-01", rating: undefined }),
            makeReview("Started Game", { status: "active", release_date: "2002-01-01", rating: undefined }),
            makeReview("Rated Game", { release_date: "2003-01-01", rating: 4 }),
            makeReview("Unrated Game", { release_date: "2004-01-01", rating: undefined }),
        ]);
        await setup();
        expect(card("Queued Game")!.textContent).toBe("Queued Game2001·Queued");
        expect(card("Started Game")!.textContent).toBe("Started Game2002·Started");
        expect(card("Rated Game")!.textContent).toBe("Rated Game2003·4.0");
        expect(card("Unrated Game")!.textContent).toBe("Unrated Game2004·—");
    });

    it("marks only a Review that needs you, and shows no Critique glyphs", async () => {
        const written = { story: "Long enough to count as written for this test." };
        mocked.getReviews.mockResolvedValue([
            makeReview("Written", { review: written, rating: 4 }),
            makeReview("Unwritten", { rating: 4 }),
        ]);
        await setup();
        expect(within(card("Unwritten")!).queryByLabelText("Needs you")).not.toBeNull();
        expect(within(card("Written")!).queryByLabelText("Needs you")).toBeNull();
        expect(card("Written")!.textContent).toBe("Written1999·4.0");
    });

    it("heads a band with its label and count alone, under every sort", async () => {
        await setup();
        for (const [key, text] of [[null, "JAN 20262"], ["WAIT", "180+ days2"], ["RATE", "★ 4.5 – 52"], ["A–Z", null], ["YEAR", "1990s2"]] as const) {
            if (key) fireEvent.click(screen.getByRole("tab", { name: new RegExp(`^${key}`) }));
            const headings = screen.getAllByRole("heading", { level: 3 });
            for (const heading of headings) expect(heading.children).toHaveLength(2);
            if (text) expect(headings.map(h => h.textContent)).toEqual([text]);
        }
    });
});

describe("the selection after a capture (library-rows R13)", () => {
    const before = [makeReview("Outer Wilds"), makeReview("Hades")];
    const capture = async (title: string) => {
        fireEvent.click(screen.getByRole("button", { name: "Capture" }));
        fireEvent.change(screen.getByRole("combobox", { name: "Title" }), { target: { value: title } });
        const section = screen.getByRole("region", { name: "Capture" });
        fireEvent.click(within(section).getByRole("button", { name: /capture/i }));
        await act(async () => { await vi.advanceTimersByTimeAsync(1000); });
    };
    const pressed = (title: string) => card(title)?.getAttribute("aria-pressed");
    const stage = (name: RegExp) => screen.getByRole("button", { name });

    it("selects the new Review and keeps filters that show it", async () => {
        await setup();
        fireEvent.click(stage(/^Queued/));
        mocked.getReviews.mockResolvedValue([...before, makeReview("Celeste", { status: "todo" })]);
        await capture("Celeste");
        expect(pressed("Celeste")).toBe("true");
        expect(stage(/^Queued/).getAttribute("aria-pressed")).toBe("true");
    });

    it("resets filters that would hide it, and keeps the sort", async () => {
        await setup();
        fireEvent.click(stage(/^Finished/));
        fireEvent.click(screen.getByRole("tab", { name: /^RATE/ }));
        mocked.getReviews.mockResolvedValue([...before, makeReview("Celeste", { status: "todo" })]);
        await capture("Celeste");
        expect(pressed("Celeste")).toBe("true");
        expect(stage(/^All/).getAttribute("aria-pressed")).toBe("true");
        expect(screen.getByRole("tab", { name: /^RATE/ }).getAttribute("aria-selected")).toBe("true");
    });

    it("leaves the selection and filters alone when the reload fails", async () => {
        await setup();
        fireEvent.click(stage(/^Finished/));
        fireEvent.click(card("Hades")!);
        mocked.getReviews.mockRejectedValue(new Error("offline"));
        await capture("Celeste");
        expect(pressed("Hades")).toBe("true");
        expect(stage(/^Finished/).getAttribute("aria-pressed")).toBe("true");
    });
});
