import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeReview } from "../test/reviews";
import type { Review as ReviewRecord } from "./reviews";
import { render, screen, cleanup, waitFor, act, fireEvent } from "@testing-library/react";
// From "react-router", not "react-router-dom": the pages import their hooks
// from the former, and the two resolve to separate module instances here — a
// Router from the wrong one provides a context the pages never see.
import { MemoryRouter, Route, Routes } from "react-router";
import Review from "../pages/Review";
import Now from "../pages/Now";
import LibraryWindow from "../pages/System/components/Library";
import { backend } from "../api/backend";
import { BootSequenceProvider } from "../context/BootSequenceContext";
import { resetReviewsStore } from "./reviews";

// The app's single boundary to the server — faking it here is what lets these
// tests drive whole surfaces as a user without knowing how they're built.
// Nothing below asserts on the store itself: its shape is implementation, and
// tests that reached into it would break on every refactor of it.
vi.mock("../api/backend", () => ({
    backend: {
        getReviews: vi.fn(),
        getCreators: vi.fn(),
        saveReview: vi.fn(),
        deleteReview: vi.fn(),
        getAudioTracks: vi.fn(),
        getImages: vi.fn(),
        deleteAudioTrack: vi.fn(),
        deleteImage: vi.fn(),
        uploadUrl: vi.fn(),
        searchMetadata: vi.fn(),
    },
}));

const mocked = vi.mocked(backend);

const review = (title: string, over: Partial<ReviewRecord> = {}) => makeReview(title, over);

// Boot gates every public page's first reveal behind a chain of timers. Fake
// timers plus a flush gets a test past it without waiting three real seconds.
const flushBoot = async () => {
    await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
};

const renderRoute = (path: string) =>
    render(
        <BootSequenceProvider>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path="/" element={<Now />} />
                    <Route path="/reviews/:category" element={<Review />} />
                </Routes>
            </MemoryRouter>
        </BootSequenceProvider>,
    );

// Asserts on what comes before what on screen, without caring which element
// the title happens to be rendered into.
const precedes = (earlier: string, later: string) => {
    const position = screen.getByText(earlier).compareDocumentPosition(screen.getByText(later));
    return Boolean(position & Node.DOCUMENT_POSITION_FOLLOWING);
};

const showCategory = async (category: string) => {
    const result = renderRoute(`/reviews/${category}`);
    await flushBoot();
    return result;
};

beforeEach(() => {
    vi.stubEnv("VITE_DISABLE_ANIMATIONS", "true");
    vi.useFakeTimers({ shouldAdvanceTime: true });
    // Module-level state outlives a single test in a way component state never
    // did — without this, the second test in the file sees the first's data.
    resetReviewsStore();
    vi.clearAllMocks();
    mocked.getCreators.mockResolvedValue([]);
    mocked.getAudioTracks.mockResolvedValue([]);
    mocked.getImages.mockResolvedValue([]);
    mocked.saveReview.mockResolvedValue({});
    mocked.searchMetadata.mockResolvedValue({ results: [] });
});

afterEach(() => {
    // vitest isn't configured with globals, so Testing Library's automatic
    // cleanup never registers — without this every render accumulates.
    cleanup();
    vi.useRealTimers();
    vi.unstubAllEnvs();
});

describe("the shared Review collection", () => {
    it("is fetched once however many surfaces read it", async () => {
        mocked.getReviews.mockResolvedValue([review("Nioh")]);

        await showCategory("games");
        await screen.findByText("Nioh");
        cleanup();

        // Navigating to another shelf, and then to Now — the same
        // collection each time, and no reason to ask for it again.
        await showCategory("cinema");
        cleanup();

        renderRoute("/");
        await flushBoot();

        expect(mocked.getReviews).toHaveBeenCalledTimes(1);
    });

    it("shows each Category only its own Reviews", async () => {
        mocked.getReviews.mockResolvedValue([
            review("Nioh", { type: "game" }),
            review("Inception", { type: "cinema" }),
        ]);

        await showCategory("games");

        expect(await screen.findByText("Nioh")).toBeDefined();
        expect(screen.queryByText("Inception")).toBeNull();
    });

    it("survives the fetch failing without the page falling over", async () => {
        mocked.getReviews.mockRejectedValue(new Error("offline"));

        await showCategory("games");

        // The shelf no longer throws the page away for a line of text. The
        // panel is the thing that reports on itself, so the fault turns up
        // where the panel says things: named in the caption bar, and in the
        // diagnostic line that reads NO ERROR when there isn't one.
        //
        // Still specific rather than /error/i — the reason the old assertion
        // was written that way holds. A looser match passed happily against a
        // bare "Error:", and would pass just as happily against a diagnostic
        // stuck on the wrong word.
        expect(await screen.findByText(/did not answer/i)).toBeDefined();
        expect(screen.getByText(/^error$/i)).toBeDefined();
    });
});

describe("ordering by when I finished something", () => {
    it("puts the most recently finished first, whatever the release dates say", async () => {
        mocked.getReviews.mockResolvedValue([
            // Released last, finished first: release order and completion
            // order disagree, so only one of them can produce this sequence.
            review("Finished First", { release_date: "12/12/2024", date_completed: "2026-01-05" }),
            review("Finished Last", { release_date: "01/01/1990", date_completed: "2026-07-05" }),
            review("Finished Between", { release_date: "06/06/2010", date_completed: "2026-03-20" }),
        ]);

        await showCategory("games");
        await screen.findByText("Finished Last");

        expect(precedes("Finished Last", "Finished Between")).toBe(true);
        expect(precedes("Finished Between", "Finished First")).toBe(true);
    });

    // The Library's Recent sort orders finished Reviews by when they were
    // finished, not by when they were released.
    it("sorts the Library by completion date, not release date", async () => {
        mocked.getReviews.mockResolvedValue([
            review("Old Game New Finish", { status: "done", release_date: "1990-01-01", date_completed: "2026-07-05" }),
            review("New Game Old Finish", { status: "done", release_date: "2024-12-12", date_completed: "2026-01-05" }),
        ]);

        render(<LibraryWindow />);
        await screen.findByText("Old Game New Finish");

        fireEvent.click(screen.getByRole("button", { name: /recent/i }));

        // Most recently finished first, which is the opposite of release order.
        expect(precedes("Old Game New Finish", "New Game Old Finish")).toBe(true);

        // Flipped, the oldest finish leads.
        fireEvent.click(screen.getByRole("button", { name: /recent/i }));
        expect(precedes("New Game Old Finish", "Old Game New Finish")).toBe(true);
    });
});

describe("the editor's Release Date control", () => {
    // A native <input type="date"> renders blank for anything that isn't ISO,
    // so a US-format release date showed as empty and cleared itself on save.
    it("shows a US-format release date instead of coming up blank", async () => {
        mocked.getReviews.mockResolvedValue([
            review("Nioh", { release_date: "02/07/2017" }),
        ]);

        render(<LibraryWindow />);
        fireEvent.click(await screen.findByRole("button", { name: "Nioh" }));
        fireEvent.click(screen.getByRole("button", { name: "Edit" }));

        const released = await screen.findByLabelText("Release Date");
        expect((released as HTMLInputElement).value).toBe("2017-02-07");
    });

    it("leaves a release date that is already ISO alone", async () => {
        mocked.getReviews.mockResolvedValue([
            review("Doom", { release_date: "2016-05-13" }),
        ]);

        render(<LibraryWindow />);
        fireEvent.click(await screen.findByRole("button", { name: "Doom" }));
        fireEvent.click(screen.getByRole("button", { name: "Edit" }));

        const released = await screen.findByLabelText("Release Date");
        expect((released as HTMLInputElement).value).toBe("2016-05-13");
    });
});

describe("a write from System", () => {
    it("is reflected the next time a surface reads the collection", async () => {
        mocked.getReviews.mockResolvedValue([review("Nioh")]);

        render(<LibraryWindow />);
        await screen.findByRole("button", { name: "Nioh" });

        // The collection the refetch will land on.
        mocked.getReviews.mockResolvedValue([review("Nioh"), review("Onimusha")]);

        // Capture is the Library's write that adds a Review.
        fireEvent.change(screen.getByRole("combobox", { name: "Title" }), { target: { value: "Onimusha" } });
        fireEvent.click(screen.getByRole("button", { name: "Capture" }));

        await waitFor(() => expect(mocked.saveReview).toHaveBeenCalled());
        expect(mocked.saveReview.mock.calls[0][0]).toMatchObject({ title: "Onimusha" });
        // The write invalidated the collection, so it was asked for again.
        await waitFor(() => expect(mocked.getReviews).toHaveBeenCalledTimes(2));
        expect(await screen.findByRole("button", { name: "Onimusha" })).toBeDefined();
    });
});
