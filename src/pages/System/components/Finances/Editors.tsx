import EnvelopeModal from "./EnvelopeModal";
import AssignModal from "./AssignModal";
import TransactionModal from "./TransactionModal";
import ScheduleModal from "./ScheduleModal";
import { useRetained } from "../../../../hooks/useRetained";
import type { FinanceData } from "../../../../types/finances";
import type { Editors } from "./useEditors";

/**
 * The four Finances editors. The desktop window and the phone screen both
 * draw these; on a phone each one is a sheet (spec R27).
 */
export const FinanceEditors = ({ data, editors, payees, onSaved }: {
    data: FinanceData | null;
    editors: Editors;
    payees: string[];
    onSaved: () => void;
}) => {
    const { editing, keys, open, close } = editors;

    // Each editor stays mounted after it closes and plays its exit over the
    // record it showed — see useRetained and docs/motion.md.
    const shownEnvelope = useRetained(editing?.kind === "envelope" ? editing : null);
    const shownAssignment = useRetained(editing?.kind === "assignment" ? editing : null);
    const shownTransaction = useRetained(editing?.kind === "transaction" ? editing : null);
    const shownSchedule = useRetained(editing?.kind === "schedule" ? editing : null);

    if (!data) return null;

    // A picker offers active Envelopes, plus the one a record already names
    // even if it has since been archived — editing an old Transaction must
    // not silently move it.
    const pickable = (keep: (string | null | undefined)[]) =>
        data.envelopes.filter(e => !e.archived || keep.includes(e._id));

    return (
        <>
            {shownEnvelope && (
                <EnvelopeModal
                    key={keys.envelope}
                    open={editing?.kind === "envelope"}
                    envelope={shownEnvelope.envelope}
                    data={data}
                    onClose={close}
                    onSaved={onSaved}
                    onEditAssignment={a => open({ kind: "assignment", assignment: a })}
                    onEditTransaction={t => open({ kind: "transaction", transaction: t })}
                />
            )}
            {shownAssignment && (
                <AssignModal
                    key={keys.assignment}
                    open={editing?.kind === "assignment"}
                    assignment={shownAssignment.assignment}
                    initialTo={shownAssignment.to}
                    envelopes={pickable([shownAssignment.assignment?.envelopeId, shownAssignment.assignment?.sourceEnvelopeId])}
                    summary={data.summary}
                    today={data.today}
                    onClose={close}
                    onSaved={onSaved}
                />
            )}
            {shownTransaction && (
                <TransactionModal
                    key={keys.transaction}
                    open={editing?.kind === "transaction"}
                    transaction={shownTransaction.transaction}
                    envelopes={pickable([shownTransaction.transaction?.envelopeId])}
                    payees={payees}
                    onClose={close}
                    onSaved={onSaved}
                />
            )}
            {shownSchedule && (
                <ScheduleModal
                    key={keys.schedule}
                    open={editing?.kind === "schedule"}
                    schedule={shownSchedule.schedule}
                    envelopes={pickable([shownSchedule.schedule?.envelopeId])}
                    payees={payees}
                    onClose={close}
                    onSaved={onSaved}
                />
            )}
        </>
    );
};
