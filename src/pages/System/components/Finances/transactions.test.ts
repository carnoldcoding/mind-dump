import { describe, expect, it } from "vitest";
import { ordinal, scheduleWhen, signedAmount, transactionSource, transactionTitle } from "./transactions";
import type { Schedule, Transaction } from "../../../../types/finances";

const tx = (over: Partial<Transaction>): Transaction => ({
    _id: "t", date: "2026-10-05", amount: 43000, kind: "spending", envelopeId: "g",
    payee: "", note: "", startingBalance: false, scheduleId: null, ...over,
});
const nameOf = (id: string | null) => (id === "g" ? "Groceries" : "");

describe("ordinal", () => {
    it("gives each day of the month its suffix", () => {
        expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 31].map(ordinal)).toEqual(
            ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "31st"],
        );
    });
});

describe("transactionTitle", () => {
    it("is the payee, else the note, else the kind", () => {
        expect(transactionTitle(tx({ payee: "Kroger", note: "milk" }))).toBe("Kroger");
        expect(transactionTitle(tx({ note: "milk" }))).toBe("milk");
        expect(transactionTitle(tx({}))).toBe("Spending");
        expect(transactionTitle(tx({ kind: "income", envelopeId: null }))).toBe("Income");
    });
});

describe("transactionSource", () => {
    it("names the Envelope for spending, and Income or the starting balance for income", () => {
        expect(transactionSource(tx({}), nameOf)).toBe("Groceries");
        expect(transactionSource(tx({ kind: "income", envelopeId: null }), nameOf)).toBe("Income");
        expect(transactionSource(tx({ kind: "income", envelopeId: null, startingBalance: true }), nameOf)).toBe("Starting balance");
    });
});

describe("signedAmount", () => {
    it("adds a plus to income and a minus to spending", () => {
        expect(signedAmount({ kind: "income", amount: 300000 })).toBe("+$3,000.00");
        expect(signedAmount({ kind: "spending", amount: 43000 })).toBe("−$430.00");
    });
});

describe("scheduleWhen", () => {
    const schedule = (over: Partial<Schedule>): Schedule => ({
        _id: "s", payee: "Paycheck", amount: 300000, kind: "income", envelopeId: null, note: "", days: [1, 15], lastRecorded: "", nextDue: "2026-11-01", ...over,
    });

    it("lists the days and where the money goes", () => {
        expect(scheduleWhen(schedule({}), nameOf)).toBe("1st, 15th · Income");
        expect(scheduleWhen(schedule({ kind: "spending", envelopeId: "g", days: [3] }), nameOf)).toBe("3rd · Groceries");
    });

    it("gives the interval and the next date for a schedule that repeats by weeks (week-schedules R10)", () => {
        const weekly = { days: [], startDate: "2026-12-25", nextDue: "2026-12-25" };
        expect(scheduleWhen(schedule({ ...weekly, everyWeeks: 2 }), nameOf)).toBe("Every 2 weeks, next Dec 25 · Income");
        expect(scheduleWhen(schedule({ ...weekly, everyWeeks: 1, nextDue: "2027-01-01" }), nameOf)).toBe("Every week, next Jan 1 · Income");
    });
});
