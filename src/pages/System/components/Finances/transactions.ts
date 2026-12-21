// How a Transaction or a schedule reads in a list. Shared by the desktop
// window and the phone screen.

import type { FinanceData, Schedule, Transaction } from "../../../../types/finances";
import { formatCents } from "./money";

/** 1 → "1st", 22 → "22nd", 13 → "13th". */
export function ordinal(n: number): string {
    const s = ["th", "st", "nd", "rd"];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

/** The row's name: the payee, else the note, else the kind. */
export function transactionTitle(t: Transaction): string {
    return t.payee || t.note || (t.kind === "income" ? "Income" : "Spending");
}

/** Where the money went or came from: an Envelope, Income, or the starting balance. */
export function transactionSource(t: Transaction, nameOf: (id: string | null) => string): string {
    return t.kind === "income" ? (t.startingBalance ? "Starting balance" : "Income") : nameOf(t.envelopeId);
}

/** "+$3,000.00" for income, "−$430.00" for spending. */
export function signedAmount(r: { kind: Transaction["kind"]; amount: number }): string {
    return `${r.kind === "income" ? "+" : "−"}${formatCents(r.amount)}`;
}

/** "2026-12-25" → "Dec 25". */
function shortDate(iso: string): string {
    return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

function scheduleRepeat(s: Schedule): string {
    if (!s.everyWeeks) return s.days.map(ordinal).join(", ");
    return `${s.everyWeeks === 1 ? "Every week" : `Every ${s.everyWeeks} weeks`}, next ${shortDate(s.nextDue)}`;
}

/**
 * "1st, 15th · Income" or "Every 2 weeks, next Dec 25 · Income": when a
 * schedule records, and where to.
 */
export function scheduleWhen(s: Schedule, nameOf: (id: string | null) => string): string {
    return `${scheduleRepeat(s)} · ${s.kind === "income" ? "Income" : nameOf(s.envelopeId)}`;
}

/** An Envelope's name by id, or "" when it has none. */
export function envelopeName(data: FinanceData): (id: string | null) => string {
    return id => data.envelopes.find(e => e._id === id)?.name ?? "";
}
