import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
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
