import { describe, expect, it } from "vitest";
import { describeHistoryItem, envelopeHistory, envelopeNamer, totalNeeded } from "./envelopes";
import type { FinanceData } from "../../../../types/finances";

const data: FinanceData = {
    today: "2026-10-20",
    envelopes: [
        { _id: "g", name: "Groceries", sortOrder: 0, target: { kind: "fillTo", amount: 40000 }, archived: false },
        { _id: "f", name: "Fun", sortOrder: 1, target: null, archived: false },
        { _id: "o", name: "Old", sortOrder: 2, target: { kind: "fillTo", amount: 1000 }, archived: true },
    ],
    transactions: [
        { _id: "t2", date: "2026-10-05", amount: 43000, kind: "spending", envelopeId: "g", payee: "Kroger", note: "", startingBalance: false, scheduleId: null },
        { _id: "t3", date: "2026-10-07", amount: 900, kind: "spending", envelopeId: "g", payee: "", note: "", startingBalance: false, scheduleId: null },
        { _id: "t1", date: "2026-10-01", amount: 300000, kind: "income", envelopeId: null, payee: "Paycheck", note: "", startingBalance: false, scheduleId: null },
    ],
    assignments: [
        { _id: "a1", date: "2026-10-01", amount: 40000, envelopeId: "g", sourceEnvelopeId: null },
        { _id: "a2", date: "2026-10-10", amount: 2000, envelopeId: "f", sourceEnvelopeId: "g" },
    ],
    schedules: [],
    summary: {
        unassigned: 260000,
        envelopes: { g: { balance: -3000, needed: 3000, gap: 3000 }, f: { balance: 2000, needed: 0, gap: 0 }, o: { balance: 0, needed: 1000, gap: 1000 } },
    },
};

describe("envelopeHistory", () => {
    it("lists money in, money out and spending, newest first", () => {
        expect(envelopeHistory("g", data).map(i => [i.record._id, i.delta])).toEqual([
            ["a2", -2000], ["t3", -900], ["t2", -43000], ["a1", 40000],
        ]);
    });

    it("leaves out income, which belongs to no Envelope", () => {
        expect(envelopeHistory("f", data).map(i => i.record._id)).toEqual(["a2"]);
    });
});

describe("describeHistoryItem", () => {
    const nameOf = envelopeNamer(data);
    const [moveOut, unnamed, bought, fromUnassigned] = envelopeHistory("g", data);

    it("names the other end of a move", () => {
        expect(describeHistoryItem(fromUnassigned, "g", nameOf)).toBe("From Unassigned");
        expect(describeHistoryItem(moveOut, "g", nameOf)).toBe("To Fun");
    });

    it("names a purchase by its payee, else as spending", () => {
        expect(describeHistoryItem(bought, "g", nameOf)).toBe("Kroger");
        expect(describeHistoryItem(unnamed, "g", nameOf)).toBe("Spending");
    });
});

describe("totalNeeded", () => {
    it("adds what each active Target still needs, and skips archived Envelopes", () => {
        expect(totalNeeded(data)).toBe(3000);
    });
});
