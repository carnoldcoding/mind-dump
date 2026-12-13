import { describe, expect, it, vi } from "vitest";
import { financesStatusLine, formatStatusLine } from "./statusLine";
import { backend } from "../../../../api/backend";

vi.mock("../../../../api/backend", () => ({ backend: { getFinances: vi.fn() } }));

const summary = (unassigned: number) => ({ unassigned, envelopes: {} });

describe("formatStatusLine", () => {
    it("formats Unassigned the way Finances formats money", () => {
        expect(formatStatusLine(summary(260000))).toBe("$2,600.00 unassigned");
        expect(formatStatusLine(summary(5))).toBe("$0.05 unassigned");
    });

    it("shows $0 when every dollar has an Envelope", () => {
        expect(formatStatusLine(summary(0))).toBe("$0.00 unassigned");
    });

    it("keeps the minus sign when more was assigned than came in", () => {
        expect(formatStatusLine(summary(-3000))).toBe("-$30.00 unassigned");
    });
});

describe("financesStatusLine", () => {
    it("reads Finances for today and formats its Unassigned", async () => {
        vi.mocked(backend.getFinances).mockResolvedValue({ summary: summary(1200) } as never);
        await expect(financesStatusLine()).resolves.toBe("$12.00 unassigned");
        expect(backend.getFinances).toHaveBeenCalledWith(expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/));
    });

    it("throws when the read fails, so the tile shows no line", async () => {
        vi.mocked(backend.getFinances).mockRejectedValue(new Error("down"));
        await expect(financesStatusLine()).rejects.toThrow("down");
    });
});
