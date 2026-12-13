import { useCallback, useState } from "react";
import type { Assignment, Envelope, Schedule, Transaction } from "../../../../types/finances";

// Which editor is open, and over what. One at a time: opening a record from
// an Envelope's history closes the Envelope first, so modals never stack.
export type Editing =
    | { kind: "envelope"; envelope: Envelope | null }
    | { kind: "assignment"; assignment: Assignment | null; to?: string }
    | { kind: "transaction"; transaction: Transaction | null }
    | { kind: "schedule"; schedule: Schedule | null }
    | null;

type EditorKind = NonNullable<Editing>["kind"];

/** The open editor, and the keys that remount each one fresh. */
export function useEditors() {
    const [editing, setEditing] = useState<Editing>(null);
    // Bumped on each open of that editor, so it remounts with fresh fields
    // rather than whatever the last record left in them. One counter per
    // editor: a shared one would remount an editor during its exit.
    const [keys, setKeys] = useState<Record<EditorKind, number>>(
        { envelope: 0, assignment: 0, transaction: 0, schedule: 0 }
    );

    const open = useCallback((next: NonNullable<Editing>) => {
        setKeys(k => ({ ...k, [next.kind]: k[next.kind] + 1 }));
        setEditing(next);
    }, []);
    const close = useCallback(() => setEditing(null), []);

    return { editing, keys, open, close };
}

export type Editors = ReturnType<typeof useEditors>;
