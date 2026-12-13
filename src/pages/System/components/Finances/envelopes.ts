// Envelope figures the desktop window and the phone screen both show. Pure,
// over the FinanceData the app already holds.

import type { Assignment, FinanceData, Transaction } from "../../../../types/finances";

export type HistoryItem = { type: "assignment" | "transaction"; record: Assignment | Transaction; delta: number };

/** Everything that moved this Envelope's balance, newest first. */
export function envelopeHistory(id: string, data: FinanceData): HistoryItem[] {
    const items: HistoryItem[] = [];
    for (const a of data.assignments) {
        if (a.envelopeId === id) items.push({ type: "assignment", record: a, delta: a.amount });
        else if (a.sourceEnvelopeId === id) items.push({ type: "assignment", record: a, delta: -a.amount });
    }
    for (const t of data.transactions) {
        if (t.kind === "spending" && t.envelopeId === id) items.push({ type: "transaction", record: t, delta: -t.amount });
    }
    return items.sort((a, b) => (a.record.date < b.record.date ? 1 : a.record.date > b.record.date ? -1 : 0));
}

/** "From Unassigned" or "To Rent": the other end of an Assignment, seen from `self`. */
export function describeAssignment(a: Assignment, self: string, nameOf: (id: string | null) => string): string {
    return a.envelopeId === self ? `From ${nameOf(a.sourceEnvelopeId)}` : `To ${nameOf(a.envelopeId)}`;
}

/** How one history row reads: the other end of a move, or what was bought. */
export function describeHistoryItem(item: HistoryItem, self: string, nameOf: (id: string | null) => string): string {
    if (item.type === "assignment") return describeAssignment(item.record as Assignment, self, nameOf);
    const t = item.record as Transaction;
    return t.payee || t.note || "Spending";
}

/** An Envelope's name by id; a null id is Unassigned. */
export function envelopeNamer(data: FinanceData): (id: string | null) => string {
    return id => (id ? data.envelopes.find(e => e._id === id)?.name ?? "?" : "Unassigned");
}

/** What every active Envelope's Target still needs this month. */
export function totalNeeded(data: FinanceData): number {
    return data.envelopes
        .filter(e => !e.archived)
        .reduce((n, e) => n + (data.summary.envelopes[e._id]?.needed ?? 0), 0);
}
