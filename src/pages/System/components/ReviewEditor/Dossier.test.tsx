import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, cleanup, act, fireEvent, waitFor, within } from "@testing-library/react";
import { ReviewModal } from "./ReviewModal";
import { makeReview } from "../../../../test/reviews";
import { backend } from "../../../../api/backend";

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

const nioh = makeReview("Nioh", { type: "game", status: "active", slug: "nioh", creator: "Team Ninja", review: { story: "Written." } });

const openEditor = async () => {
    mocked.getCreators.mockResolvedValue([]);
    mocked.getReviews.mockResolvedValue([nioh]);
    mocked.getAudioTracks.mockResolvedValue([]);
    mocked.getImages.mockResolvedValue([]);
    mocked.saveReview.mockResolvedValue({ id: "id-Nioh" });
    render(<ReviewModal isOpen setIsOpen={() => {}} onReviewAdded={() => {}} editingReview={nioh} />);
    await waitFor(() => expect(mocked.getImages).toHaveBeenCalled());
    await act(async () => {});
};

const dossier = () => screen.getByRole("complementary", { name: "Review dossier" });

beforeEach(() => {
    vi.stubEnv("VITE_DISABLE_ANIMATIONS", "true");
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.clearAllMocks();
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllEnvs(); });

describe("the editor's Dossier (spec R2–R5, R12)", () => {
    it("shows a changed Title and Creator before any save", async () => {
        await openEditor();
        fireEvent.change(screen.getByLabelText("Creator"), { target: { value: "Koei Tecmo" } });
        fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Nioh Remastered" } });
        await act(async () => { vi.advanceTimersByTime(700); });
        expect(within(dossier()).getByText("Koei Tecmo")).toBeTruthy();
        expect(within(dossier()).getByText("NIOH REMASTERED")).toBeTruthy();
        expect(mocked.saveReview).not.toHaveBeenCalled();
    });

    it("shows the Review's own title as it opens, not a placeholder", async () => {
        await openEditor();
        expect(within(dossier()).getByText("NIOH")).toBeTruthy();
        expect(within(dossier()).queryByText("NEW REVIEW")).toBeNull();
    });

    it("waits for typing in Title to settle before the title changes", async () => {
        await openEditor();
        const title = screen.getByLabelText("Title");
        fireEvent.focus(title);
        fireEvent.change(title, { target: { value: "Nioh 2" } });
        await act(async () => { vi.advanceTimersByTime(300); });
        expect(within(dossier()).getByText("NIOH")).toBeTruthy();
        await act(async () => { vi.advanceTimersByTime(400); });
        expect(within(dossier()).getByText("NIOH 2")).toBeTruthy();
    });

    it("clears the chip's hint once the chip is pressed", async () => {
        await openEditor();
        const chip = within(dossier()).getByRole("button", { name: /story/i });
        fireEvent.mouseEnter(chip);
        expect(screen.getByText("Opens the story section.")).toBeTruthy();
        fireEvent.click(chip);
        await act(async () => {});
        expect(screen.queryByText("Opens the story section.")).toBeNull();
    });

    it("opens Critique on the section a chip names, with that section focused", async () => {
        await openEditor();
        fireEvent.click(within(dossier()).getByRole("button", { name: /story/i }));
        await act(async () => {});
        expect(screen.getByRole("tab", { name: /critique/i }).getAttribute("aria-selected")).toBe("true");
        const field = document.querySelector('[data-field="story"] textarea');
        expect(field).not.toBeNull();
        expect(document.activeElement).toBe(field);
    });

    // CONTEXT.md: a Critique is never a fraction, and an unwritten section is drawn as nothing.
    it("shows a chip only for a written section, and no count of sections", async () => {
        await openEditor();
        expect(within(dossier()).getByRole("button", { name: /story/i })).toBeTruthy();
        expect(within(dossier()).queryByRole("button", { name: /gameplay|graphics|sound/i })).toBeNull();
        expect(screen.getByRole("tab", { name: /critique/i }).textContent).not.toMatch(/\d/);
    });

    it("opens Critique on the first unwritten section from the ＋ chip", async () => {
        await openEditor();
        fireEvent.click(within(dossier()).getByRole("button", { name: "Add a section" }));
        await act(async () => {});
        expect(document.activeElement).toBe(document.querySelector('[data-field="gameplay"] textarea'));
    });
});

describe("no spell check in the editor (spec R13)", () => {
    const textFields = () => [...document.querySelectorAll<HTMLElement>('[role="dialog"] input:not([type="file"]):not([type="date"]):not([type="number"]), [role="dialog"] textarea')];

    it("turns off spell check and autocorrect in every Data and Critique field", async () => {
        await openEditor();
        const data = textFields();
        expect(data.length).toBeGreaterThan(3);
        fireEvent.click(screen.getByRole("tab", { name: /critique/i }));
        await act(async () => {});
        const all = [...data, ...textFields()];
        for (const field of all) {
            expect(field.getAttribute("spellcheck")).toBe("false");
            expect(field.getAttribute("autocorrect")).toBe("off");
        }
    });

    it("turns them off in the Mod editor too", async () => {
        await openEditor();
        fireEvent.click(screen.getByRole("tab", { name: /mods/i }));
        await act(async () => {});
        fireEvent.click(screen.getByRole("button", { name: /^\+ add$/i }));
        await act(async () => {});
        const fields = [...document.querySelectorAll<HTMLElement>('[role="dialog"][aria-label="Mod"] input, [role="dialog"][aria-label="Mod"] textarea')];
        expect(fields.length).toBe(4);
        for (const field of fields) {
            expect(field.getAttribute("spellcheck")).toBe("false");
            expect(field.getAttribute("autocorrect")).toBe("off");
        }
    });

    it("turns them off in the Media title fields and the delete confirm", async () => {
        await openEditor();
        fireEvent.click(screen.getByRole("tab", { name: /media/i }));
        await act(async () => {});
        const media = textFields();
        expect(media.length).toBeGreaterThanOrEqual(1);
        fireEvent.click(screen.getByRole("button", { name: "Delete" }));
        await act(async () => {});
        const confirm = screen.getByRole("textbox", { name: "Slug to confirm" });
        for (const field of [...media, confirm]) {
            expect(field.getAttribute("spellcheck")).toBe("false");
            expect(field.getAttribute("autocorrect")).toBe("off");
        }
    });
});
