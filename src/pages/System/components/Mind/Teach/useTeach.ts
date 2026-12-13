// The Teach view's state and actions, shared by the desktop window and the
// phone screen. Each draws it its own way; this is the one copy of the logic.
import { useEffect, useMemo, useState } from "react";
import { useSessionStore, CONTINUE_MSG } from "../../../../../store/mindSession";
import { useMindGraph } from "../../../../../store/mind";
import { backend } from "../../../../../api/backend";
import { activeDisciplineFrom, awaitsContinue, openerChoices } from "../model";

export function useTeach() {
    const { turns, status, error, sessionId, init, send, answer, newSession } = useSessionStore();
    const { quests } = useMindGraph();
    const [draft, setDraft] = useState("");

    // Claude drives: the session resumes, or opens fresh, on mount.
    useEffect(() => { init(); }, [init]);

    // Active discipline = the one the most recent action touched.
    const activeDisciplineId = useMemo(() => activeDisciplineFrom(turns), [turns]);

    const openers = openerChoices(quests).map(c => ({
        key: c.key,
        label: c.label,
        onSelect: () => (c.display === false ? send(c.message, { display: false }) : send(c.message)),
    }));

    const busy = status === "sending" || status === "loading";
    const awaitingContinue = awaitsContinue(turns, busy);

    const submit = (text: string) => { if (text.trim() && !busy) { send(text); setDraft(""); } };
    const continueLesson = () => send(CONTINUE_MSG, { display: false });

    return {
        turns, status, error, sessionId, answer, newSession,
        draft, setDraft, submit, continueLesson,
        busy, awaitingContinue, openers, activeDisciplineId,
    };
}

// Last activity = the newest event's timestamp (events come sorted ascending),
// which stands in for "last session": there is no session-list endpoint yet.
export function useLastActive(): string | null {
    const [lastActive, setLastActive] = useState<string | null>(null);
    useEffect(() => {
        let live = true;
        backend.getMindEvents()
            .then(evs => { if (live && evs.length) setLastActive(evs[evs.length - 1].t); })
            .catch(() => { /* leave as "never"; the panel still renders */ });
        return () => { live = false; };
    }, []);
    return lastActive;
}
