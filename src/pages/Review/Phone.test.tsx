import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, cleanup, act, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import Review from "./index";
import { backend } from "../../api/backend";
import { BootSequenceProvider } from "../../context/BootSequenceContext";
import { resetReviewsStore } from "../../store/reviews";
import { makeReview } from "../../test/reviews";

vi.mock("../../api/backend", () => ({
    backend: { getReviews: vi.fn() },
}));

const mocked = vi.mocked(backend);

// A phone: every width query under 768 px matches.
const asPhone = () => vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query.includes("max-width: 767px"),
    addEventListener: () => {},
    removeEventListener: () => {},
}));

const showShelf = async (path = "/games") => {
    render(
        <BootSequenceProvider>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route path="/:category" element={<Review />} />
                </Routes>
            </MemoryRouter>
        </BootSequenceProvider>,
    );
    await act(async () => { await vi.advanceTimersByTimeAsync(6000); });
    await screen.findByRole("button", { name: /Nioh/ });
};

const topLink = () => screen.getAllByRole("link").find(link => link.getAttribute("href")?.startsWith("/games/"));

beforeEach(() => {
    vi.stubEnv("VITE_DISABLE_ANIMATIONS", "true");
    vi.useFakeTimers({ shouldAdvanceTime: true });
    asPhone();
    resetReviewsStore();
    vi.clearAllMocks();
    mocked.getReviews.mockResolvedValue([
        makeReview("Nioh", { genres: ["action", "rpg"], rating: 4.5, date_completed: "2026-05-18" }),
        makeReview("Doom", { genres: ["action"], rating: 3, date_completed: "2026-02-01" }),
        makeReview("Myst", { genres: ["puzzle"], rating: 4, date_completed: "2025-11-01" }),
        makeReview("Hades", { status: "active" }),
    ] as never);
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe("a Category shelf on a phone", () => {
    it("says how many finished Reviews are on the shelf", async () => {
        await showShelf();

        expect(screen.getByText("3 on shelf")).toBeDefined();
        expect(screen.queryByRole("button", { name: /Hades/ })).toBeNull();
    });

    it("opens on the newest finish, and the top band links to its page", async () => {
        await showShelf();

        expect(topLink()?.getAttribute("href")).toBe("/games/nioh");
    });

    it("selects a card on a tap, without leaving the page", async () => {
        await showShelf();
        fireEvent.click(screen.getByRole("button", { name: /Doom/ }));

        expect(topLink()?.getAttribute("href")).toBe("/games/doom");
    });

    it("narrows the cards by title search, and ✕ clears it", async () => {
        await showShelf();
        fireEvent.change(screen.getByRole("textbox", { name: "Search the shelf" }), { target: { value: "my" } });

        expect(screen.queryByRole("button", { name: /Nioh/ })).toBeNull();
        expect(screen.getByRole("button", { name: /Myst/ })).toBeDefined();

        fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
        expect(screen.getByRole("button", { name: /Nioh/ })).toBeDefined();
    });

    it("filters by genre in the sheet, and the Filter key and actions count it", async () => {
        await showShelf();
        fireEvent.click(screen.getByRole("button", { name: "Filter" }));
        await screen.findByRole("dialog", { name: "Filter" });

        fireEvent.click(screen.getByRole("button", { name: /^rpg/i }));

        expect(screen.getByRole("button", { name: "Show 1" })).toBeDefined();
        expect(screen.getByRole("button", { name: "Clear 1" })).toBeDefined();
        expect(screen.getByRole("button", { name: "Filter · 1" })).toBeDefined();
        // A genre with nothing left behind it cannot be pressed.
        expect((screen.getByRole("button", { name: /^puzzle/i }) as HTMLButtonElement).disabled).toBe(true);

        fireEvent.click(screen.getByRole("button", { name: "Clear 1" }));
        expect(screen.getByRole("button", { name: "Show 3" })).toBeDefined();
    });
});
