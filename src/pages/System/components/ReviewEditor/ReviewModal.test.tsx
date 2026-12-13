import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, cleanup, act, fireEvent, waitFor } from "@testing-library/react";
import { ReviewModal } from "./ReviewModal";
import { makeReview } from "../../../../test/reviews";
import { backend } from "../../../../api/backend";
import type { Review } from "../../../../store/reviews";

vi.mock("../../../../api/backend", () => ({
    backend: {
        getCreators: vi.fn(),
        getReviews: vi.fn(),
        saveReview: vi.fn(),
        deleteReview: vi.fn(),
        getAudioTracks: vi.fn(),
        getImages: vi.fn(),
        deleteAudioTrack: vi.fn(),
        deleteImage: vi.fn(),
        uploadUrl: vi.fn(),
    },
}));

const mocked = vi.mocked(backend);

// The editor is a heavy form, and the bug was silent data loss: it read "Saved"
// while typing, but closing by a path other than the × threw away everything
// typed since the last autosave. The fix routes every close path through the
// flush, so this asserts the behaviour rather than the wiring — type, close,
// and the newest value reaches saveReview.
const openEditor = async (stored?: Review) => {
    mocked.getCreators.mockResolvedValue([]);
    mocked.getReviews.mockResolvedValue(stored ? [stored] : []);
    mocked.getAudioTracks.mockResolvedValue([]);
    mocked.getImages.mockResolvedValue([]);
    mocked.saveReview.mockResolvedValue({ id: "id-Nioh" });

    const result = render(
        <ReviewModal
            isOpen
            setIsOpen={() => {}}
            onReviewAdded={() => {}}
            editingReview={makeReview("Nioh", { type: "game", status: "active", slug: "nioh" })}
        />,
    );
    // The load effect fetches this Review's media on open.
    await waitFor(() => expect(mocked.getImages).toHaveBeenCalled());
    await act(async () => {});
    return result;
};

describe("ReviewModal close flush", () => {
    beforeEach(() => {
        vi.stubEnv("VITE_DISABLE_ANIMATIONS", "true");
        vi.clearAllMocks();
        cleanup();
    });

    it("saves the latest edit when closed by Escape, not only by the × button", async () => {
        await openEditor();

        fireEvent.change(screen.getByLabelText("Title"), {
            target: { value: "Nioh Remastered" },
        });
        await act(async () => {});

        // Close before the 2.5s autosave could fire on its own — the flush on
        // close is what must persist the edit.
        fireEvent.keyDown(window, { key: "Escape" });
        await act(async () => {});

        await waitFor(() => expect(mocked.saveReview).toHaveBeenCalled());
        const [payload, isUpdate] = mocked.saveReview.mock.calls.at(-1)!;
        expect(payload).toMatchObject({ title: "Nioh Remastered" });
        // An existing Review is an update, not a fresh insert.
        expect(isUpdate).toBe(true);
    });
});

// The collection the editor opens from is fetched once per page session, so a
// tab left open while the Review was written on another device holds an old
// copy. Opening it used to autosave that copy over the stored one.
describe("ReviewModal stale copy", () => {
    beforeEach(() => {
        vi.stubEnv("VITE_DISABLE_ANIMATIONS", "true");
        vi.clearAllMocks();
        cleanup();
        vi.useFakeTimers({ shouldAdvanceTime: true });
    });

    it("does not save when opened and left untouched", async () => {
        await openEditor();
        await act(async () => { vi.advanceTimersByTime(5000); });

        expect(mocked.saveReview).not.toHaveBeenCalled();
        vi.useRealTimers();
    });

    it("edits the stored record, not the collection's older copy", async () => {
        await openEditor(makeReview("Nioh", {
            type: "game", status: "active", slug: "nioh",
            review: { story: "Written on another device." },
        }));

        fireEvent.change(screen.getByLabelText("Title"), {
            target: { value: "Nioh Remastered" },
        });
        await act(async () => { vi.advanceTimersByTime(3000); });

        await waitFor(() => expect(mocked.saveReview).toHaveBeenCalled());
        const [payload] = mocked.saveReview.mock.calls.at(-1)!;
        expect(payload).toMatchObject({
            title: "Nioh Remastered",
            review: { story: "Written on another device." },
        });
        vi.useRealTimers();
    });
});

// Library opens the editor where the reader pressed: a Critique chip opens it
// on that section. Both props apply on every open, not only the first.
describe("ReviewModal opening place", () => {
    const nioh = makeReview("Nioh", { type: "game", status: "active", slug: "nioh" });
    const inception = makeReview("Inception", { type: "cinema", status: "done", slug: "inception" });

    beforeEach(() => {
        vi.stubEnv("VITE_DISABLE_ANIMATIONS", "true");
        vi.clearAllMocks();
        cleanup();
        mocked.getCreators.mockResolvedValue([]);
        mocked.getReviews.mockResolvedValue([]);
        mocked.getAudioTracks.mockResolvedValue([]);
        mocked.getImages.mockResolvedValue([]);
    });

    const editor = (props: Partial<Parameters<typeof ReviewModal>[0]> = {}) => (
        <ReviewModal isOpen setIsOpen={() => {}} onReviewAdded={() => {}} editingReview={nioh} {...props} />
    );

    // The tab's label, without the count a tab can carry after it.
    const selectedTab = () =>
        screen.getAllByRole("tab").find(tab => tab.getAttribute("aria-selected") === "true")?.firstChild?.textContent;

    /** The textarea of a Critique section, found by the label drawn over it. */
    // By the row's field name: the Dossier's chips carry the section's name too.
    const sectionField = (section: string) =>
        document.querySelector<HTMLTextAreaElement>(`[data-field="${section}"] textarea`);

    it("opens on Data when no tab is asked for", async () => {
        render(editor());
        await act(async () => {});
        expect(selectedTab()).toBe("DATA");
    });

    it("opens on the tab it is asked for", async () => {
        render(editor({ initialTab: "critique" }));
        await act(async () => {});
        expect(selectedTab()).toBe("CRITIQUE");
        expect(screen.getByRole("tabpanel").id).toBe("review-panel-critique");
    });

    it("falls back to Data when the asked-for tab is unavailable", async () => {
        render(editor({ editingReview: inception, initialTab: "mods" }));
        await act(async () => {});
        expect(selectedTab()).toBe("DATA");
    });

    it("focuses the asked-for Critique section and scrolls it into view", async () => {
        // jsdom has no layout, so it has no scrollIntoView to spy on.
        const scrolled: Element[] = [];
        const before = Element.prototype.scrollIntoView;
        Element.prototype.scrollIntoView = function (this: Element) { scrolled.push(this); };

        render(editor({ initialTab: "critique", initialSection: "gameplay" }));
        await act(async () => {});

        const field = sectionField("gameplay");
        expect(field).toBeTruthy();
        expect(document.activeElement).toBe(field);
        expect(scrolled).toContain(field);
        // The focused field's hint replaces the tab's.
        expect(screen.getByText("Records judgement on gameplay.")).toBeTruthy();
        Element.prototype.scrollIntoView = before;
    });

    it("focuses a section that only another Category offers", async () => {
        render(editor({ editingReview: inception, initialTab: "critique", initialSection: "casting" }));
        await act(async () => {});
        expect(document.activeElement).toBe(sectionField("casting"));
    });

    it("applies the tab and section again on each open", async () => {
        const { rerender } = render(editor({ initialTab: "critique", initialSection: "story" }));
        await act(async () => {});

        // The reader moves to Data, then the editor closes.
        fireEvent.click(screen.getByRole("tab", { name: "DATA" }));
        await act(async () => {});
        expect(selectedTab()).toBe("DATA");
        rerender(editor({ isOpen: false, initialTab: "critique", initialSection: "story" }));
        await act(async () => {});

        rerender(editor({ initialTab: "critique", initialSection: "sound" }));
        await act(async () => {});
        expect(selectedTab()).toBe("CRITIQUE");
        expect(document.activeElement).toBe(sectionField("sound"));
    });
});

// On a phone the editor is a sheet with its own action area. Deleting still
// asks for the slug, there, before anything is removed.
describe("ReviewModal on a phone", () => {
    const width = window.innerWidth;

    beforeEach(() => {
        vi.stubEnv("VITE_DISABLE_ANIMATIONS", "true");
        vi.clearAllMocks();
        cleanup();
        window.innerWidth = 390;
    });

    afterEach(() => {
        window.innerWidth = width;
    });

    it("deletes only after the slug is typed in the action area", async () => {
        mocked.deleteReview.mockResolvedValue(undefined as never);
        await openEditor();

        fireEvent.click(screen.getByRole("button", { name: "Delete" }));
        const confirm = screen.getByLabelText("Slug to confirm");

        fireEvent.change(confirm, { target: { value: "nio" } });
        fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));
        await act(async () => {});
        expect(mocked.deleteReview).not.toHaveBeenCalled();
        expect(screen.getByText("Incorrect keyword")).toBeTruthy();

        fireEvent.change(confirm, { target: { value: "nioh" } });
        fireEvent.click(screen.getByRole("button", { name: "Confirm delete" }));
        await act(async () => {});
        expect(mocked.deleteReview).toHaveBeenCalledWith("nioh");
    });
});
