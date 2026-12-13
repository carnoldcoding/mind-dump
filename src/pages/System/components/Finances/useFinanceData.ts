import { useCallback, useEffect, useState } from "react";
import { backend } from "../../../../api/backend";
import { todayIso } from "./money";
import type { FinanceData } from "../../../../types/finances";

/**
 * The one read Finances makes, shared by the desktop window and the phone
 * screen. Each read also records any Scheduled transactions that have come
 * due (R26), so the app always opens on today's numbers. A failed read keeps
 * the last data and sets `loadError`.
 */
export function useFinanceData() {
    const [data, setData] = useState<FinanceData | null>(null);
    const [loadError, setLoadError] = useState(false);

    const refresh = useCallback(async () => {
        try {
            setData(await backend.getFinances(todayIso()));
            setLoadError(false);
        } catch {
            setLoadError(true);
        }
    }, []);

    useEffect(() => { refresh(); }, [refresh]);

    return { data, loadError, refresh };
}
