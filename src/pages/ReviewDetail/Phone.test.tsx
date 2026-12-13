import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, cleanup, act, fireEvent } from "@testing-library/react";
import { RouterProvider, createMemoryRouter } from "react-router";
import ReviewDetail from "./index";
import { backend } from "../../api/backend";
import { BootSequenceProvider } from "../../context/BootSequenceContext";

vi.mock("../../api/backend", () => ({
    backend: {
        getReviews: vi.fn(),
        getAudioTracks: vi.fn(),
        getImages: vi.fn(),
    },
}));

const mocked = vi.mocked(backend);

const review = (over: Record<string, unknown> = {}) => ({
    _id: "id-1",
    slug: "nioh-3",
    title: "Nioh 3",
    type: "game",
    status: "done",
    rating: 4.5,
    genres: ["action"],
    review: { story: "The story holds.", gameplay: "The combat sings.", graphics: "Sharp.", sound: "" },
    image_path: "",
    release_date: "2026-02-06",
    date_completed: "2026-07-05",
    creator: "Team Ninja",
    ...over,
});

const flushBoot = async () => {
    await act(async () => { await vi.advanceTimersByTimeAsync(4000); });
};

const showReview = async (path = "/games/nioh-3") => {
    const router = createMemoryRouter(
        [
            { path: "/:category/:slug", element: <ReviewDetail /> },
            { path: "/:category", element: <div>category shelf</div> },
        ],
        { initialEntries: [path] },
    );
    render(
        <BootSequenceProvider>
            <RouterProvider router={router} />
        </BootSequenceProvider>,
    );
    await flushBoot();
    return { router };
};

beforeEach(() => {
    vi.stubEnv("VITE_DISABLE_ANIMATIONS", "true");
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.clearAllMocks();
    mocked.getReviews.mockResolvedValue([review()]);
    mocked.getAudioTracks.mockResolvedValue([]);
    mocked.getImages.mockResolvedValue([]);
    window.innerWidth = 390;
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllEnvs();
    window.innerWidth = 1024;
});

// Spec R35: the Review page on a phone.
describe("a Review's page on a phone", () => {
    it("goes back to its Category from the bar", async () => {
        await showReview();
        await screen.findByRole("heading", { level: 1, name: "NIOH 3" });

        expect(screen.getByRole("link", { name: "Back" }).getAttribute("href")).toBe("/games");
    });

    it("shows the Critique of the section that is picked", async () => {
        await showReview();
        await screen.findByText("The story holds.");

        fireEvent.click(screen.getByRole("tab", { name: /gameplay/i }));
        await act(async () => {});

        expect(screen.getByText("The combat sings.")).toBeDefined();
        expect(screen.queryByText("The story holds.")).toBeNull();
    });

    it("says so when nothing is written yet", async () => {
        mocked.getReviews.mockResolvedValue([review({ status: "todo", review: { story: "", gameplay: "" } })]);

        await showReview();

        expect(await screen.findByText("Nioh 3 — not written up yet")).toBeDefined();
        expect(screen.queryByRole("tablist", { name: "Sections" })).toBeNull();
    });

    it("opens a screenshot full screen on a tap, and closes it on a tap", async () => {
        mocked.getImages.mockResolvedValue([{ _id: "s1", url: "/shot.png" }]);
        await showReview();
        await screen.findByText("The story holds.");

        fireEvent.click(screen.getByRole("tab", { name: /graphics/i }));
        await act(async () => {});
        fireEvent.click(screen.getByRole("button", { name: "Screenshot 1" }));
        await act(async () => {});

        expect(screen.getByRole("dialog", { name: "Screenshot" })).toBeDefined();

        fireEvent.click(screen.getByText("Screenshot 1 / 1"));
        await act(async () => {});

        expect(screen.queryByRole("dialog", { name: "Screenshot" })).toBeNull();
    });

    // Search opens a Review in place of the one on screen; the phone page must read the new one.
    it("reads the new Review when the address moves to another one", async () => {
        const { router } = await showReview();
        await screen.findByRole("heading", { level: 1, name: "NIOH 3" });

        mocked.getReviews.mockResolvedValue([review({ _id: "id-2", slug: "ico", title: "Ico" })]);
        await act(async () => { await router.navigate("/games/ico"); });

        expect(await screen.findByRole("heading", { level: 1, name: "ICO" })).toBeDefined();
        expect(mocked.getReviews).toHaveBeenLastCalledWith({ slug: "ico" });
    });
});
