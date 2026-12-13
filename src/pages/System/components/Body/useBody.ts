import { useCallback, useEffect, useState } from "react";
import { backend } from "../../../../api/backend";
import { todayIso } from "../Finances/money";
import type { Ready } from "./today";
import type { BodyData } from "../../../../types/body";

// A local run can pin the date, to look at a training day on a rest day:
// VITE_BODY_TODAY=2026-11-16 in .env.local. Only the dev server reads it: a
// build ignores it, and so does a test run, which also loads .env.local.
export const bodyToday = (): string => (import.meta.env.MODE === "development" && import.meta.env.VITE_BODY_TODAY) || todayIso();

/** What Body shows in place of its views until it has a Plan. */
export function waitingText(data: BodyData | null, loadError: boolean): string {
    if (loadError) return "Couldn't reach the body API.";
    if (data === null) return "Loading…";
    return "No Plan yet. Run the Body seed in the backend.";
}

/**
 * Body's one read, shared by the desktop window and the phone screen. The
 * browser's date decides which day it is; the server runs in UTC. `refresh`
 * runs again after each write.
 */
export function useBodyData() {
    const [data, setData] = useState<BodyData | null>(null);
    const [loadError, setLoadError] = useState(false);

    const refresh = useCallback(async () => {
        try {
            setData(await backend.getBody(bodyToday()));
            setLoadError(false);
        } catch {
            setLoadError(true);
        }
    }, []);

    useEffect(() => { refresh(); }, [refresh]);

    const ready = data && data.plan && data.summary ? (data as Ready) : null;
    return { data, loadError, ready, refresh };
}
