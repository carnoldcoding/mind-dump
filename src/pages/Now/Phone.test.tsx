import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, cleanup, act, fireEvent, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import Now from "./index";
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

const showNow = async () => {
    render(
        <BootSequenceProvider>
            <MemoryRouter initialEntries={["/"]}>
                <Routes>
                    <Route path="/" element={<Now />} />
                </Routes>
            </MemoryRouter>
        </BootSequenceProvider>,
    );
    await act(async () => { await vi.advanceTimersByTimeAsync(6000); });
};

// The top band is the one link on the screen that is not a bar key.
const topLink = () => screen.getAllByRole("link").find(link => link.getAttribute("href")?.match(/^\/(games|cinema|books)\//));

beforeEach(() => {
    vi.stubEnv("VITE_DISABLE_ANIMATIONS", "true");
    vi.useFakeTimers({ shouldAdvanceTime: true });
    asPhone();
    resetReviewsStore();
    vi.clearAllMocks();
    mocked.getReviews.mockResolvedValue([
        makeReview("Nioh 3", { status: "active", type: "game" }),
        makeReview("Frieren", { status: "active", type: "cinema" }),
        makeReview("Hollow Knight", { status: "todo", type: "game" }),
        makeReview("Doom", { status: "done", type: "game", rating: 4.5 }),
    ] as never);
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

describe("Current on a phone", () => {
    it("draws its own bar instead of the desktop panel", async () => {
        await showNow();

        expect(await screen.findByText("Current")).toBeDefined();
        expect(screen.getByText("what's on now")).toBeDefined();
        expect(screen.queryByText("CURRENT VIEW PANEL")).toBeNull();
    });

    it("opens on the first in-progress Review, and the top band links to its page", async () => {
        await showNow();
        await screen.findByRole("button", { name: /Nioh 3/ });

        expect(topLink()?.getAttribute("href")).toBe("/games/nioh-3");
    });

    it("selects a row on a tap, without leaving the page", async () => {
        await showNow();
        fireEvent.click(await screen.findByRole("button", { name: /Frieren/ }));

        expect(topLink()?.getAttribute("href")).toBe("/cinema/frieren");
        expect(screen.getByRole("button", { name: /Frieren/ }).getAttribute("aria-pressed")).toBe("true");
    });

    it("selects the first row of a list it switches to", async () => {
        await showNow();
        await screen.findByRole("button", { name: /Nioh 3/ });

        fireEvent.click(screen.getByRole("tab", { name: "Finished" }));

        expect(topLink()?.getAttribute("href")).toBe("/games/doom");
        const list = screen.getByRole("list", { name: "Finished" });
        expect(within(list).getByText("4.5 ★")).toBeDefined();
    });

    it("counts what is in progress on the divider", async () => {
        await showNow();
        await screen.findByRole("button", { name: /Nioh 3/ });

        expect(screen.getByRole("tab", { name: "In progress 2" })).toBeDefined();
    });
});
