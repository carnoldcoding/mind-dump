import { useState } from "react";
import { backend } from "../../../../api/backend";
import { todayIso } from "./money";
import { errorText } from "./errorText";
import { moveItem } from "../../../../utils/reorder";
import type { Envelope, FinanceData } from "../../../../types/finances";

/**
 * What the Envelopes tab does, on the desktop and on a phone: fund the
 * Targets, reorder by drag, and restore an archived Envelope. Each action
 * reports its error in `error` and reloads through `onChanged`.
 */
export function useEnvelopeActions(data: FinanceData, onChanged: () => void) {
    const [funding, setFunding] = useState(false);
    const [error, setError] = useState("");

    const active = data.envelopes.filter(e => !e.archived);
    const archived = data.envelopes.filter(e => e.archived);

    const run = async (work: () => Promise<unknown>) => {
        setError("");
        try { await work(); onChanged(); } catch (e) { setError(errorText(e)); }
    };

    const fund = async () => {
        setFunding(true);
        await run(() => backend.fundFinanceTargets(todayIso()));
        setFunding(false);
    };

    const restore = (id: string) => run(() => backend.updateFinanceEnvelope(id, { archived: false }));

    // A drop shows at once. The local order holds only while the data it was
    // made from is current: the next load brings the server's order, and with
    // it any Envelope added or restored since. A failed write drops the local
    // order, so the list returns to the old one (envelope-ux R8).
    const [order, setOrder] = useState<{ ids: string[]; madeFrom: Envelope[] } | null>(null);
    const shown = order && order.madeFrom === data.envelopes
        ? order.ids.map(id => active.find(e => e._id === id)).filter((e): e is Envelope => !!e)
        : active;

    const move = async (from: number, to: number) => {
        const ids = moveItem(shown.map(e => e._id), from, to);
        setOrder({ ids, madeFrom: data.envelopes });
        setError("");
        try {
            await backend.reorderFinanceEnvelopes(ids);
            onChanged();
        } catch (e) {
            setOrder(null);
            setError(errorText(e));
        }
    };

    return { shown, archived, funding, error, fund, move, restore };
}
