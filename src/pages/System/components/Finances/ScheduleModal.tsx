import { useState } from "react";
import { DateField } from "../../../../components/common/DateField";
import { TextField } from "../../../../components/common/TextField";
import { backend } from "../../../../api/backend";
import { centsToInput, parseDollars, todayIso } from "./money";
import { ChoiceToggle, EditorModal, EnvelopeSelect, ErrorLine, MoneyField, primaryBtn, secondaryBtn } from "./ui";
import { errorText } from "./errorText";
import { KindToggle } from "./TransactionModal";
import type { Envelope, Schedule, ScheduleRepeat, TransactionKind } from "../../../../types/finances";

type Props = {
    open: boolean;
    schedule: Schedule | null;
    envelopes: Envelope[];
    payees: string[];
    onClose: () => void;
    onSaved: () => void;
};

/** "1, 15" → [1, 15]. Null unless every part is a day of the month. */
function parseDays(text: string): number[] | null {
    const parts = text.split(/[\s,]+/).filter(Boolean);
    if (parts.length === 0) return null;
    const days = parts.map(Number);
    return days.every(d => Number.isInteger(d) && d >= 1 && d <= 31) ? days : null;
}

const REPEAT_OPTIONS = [{ value: "monthly", label: "Monthly" }, { value: "weeks", label: "Every N weeks" }] as const;
type RepeatKind = (typeof REPEAT_OPTIONS)[number]["value"];

/** The repeat the form describes, or what is wrong with it. */
function readRepeat(kind: RepeatKind, days: string, weeks: string, nextDate: string): ScheduleRepeat | string {
    if (kind === "monthly") {
        const list = parseDays(days);
        return list ? { days: list } : "Enter days of the month, 1–31, like 1, 15";
    }
    const everyWeeks = /^\d+$/.test(weeks.trim()) ? Number(weeks) : 0;
    if (everyWeeks < 1 || everyWeeks > 52) return "Enter a number of weeks, 1–52";
    if (!nextDate || nextDate < todayIso()) return "Pick a next date, today or later";
    return { everyWeeks, startDate: nextDate };
}

// Pay and bills that record themselves, on fixed days of each month (D14) or
// every N weeks (week-schedules R1). The first recording is today at the
// earliest — nothing is back-dated (R28) — and an edit changes future
// recordings only (R25). By weeks, the form opens on the next date still due,
// so saving it untouched keeps the same dates.
const ScheduleModal = ({ open, schedule, envelopes, payees, onClose, onSaved }: Props) => {
    const [kind, setKind] = useState<TransactionKind>(schedule?.kind ?? "spending");
    const [amount, setAmount] = useState(schedule ? centsToInput(schedule.amount) : "");
    const [envelopeId, setEnvelopeId] = useState(schedule?.envelopeId ?? "");
    const [payee, setPayee] = useState(schedule?.payee ?? "");
    const [note, setNote] = useState(schedule?.note ?? "");
    const [days, setDays] = useState(schedule ? schedule.days.join(", ") : "");
    const [repeatKind, setRepeatKind] = useState<RepeatKind>(schedule?.everyWeeks ? "weeks" : "monthly");
    const [weeks, setWeeks] = useState(String(schedule?.everyWeeks ?? 2));
    const [nextDate, setNextDate] = useState(schedule?.nextDue ?? "");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const handleSave = async () => {
        const cents = parseDollars(amount);
        const repeat = readRepeat(repeatKind, days, weeks, nextDate);
        if (cents == null) { setError("Enter an amount"); return; }
        if (typeof repeat === "string") { setError(repeat); return; }
        if (kind === "spending" && !envelopeId) { setError("Pick an Envelope"); return; }

        setSaving(true);
        setError("");
        const payload = {
            payee, note, kind, amount: cents, ...repeat,
            envelopeId: kind === "spending" ? envelopeId : null,
        };
        try {
            if (schedule) await backend.updateFinanceSchedule(schedule._id, payload, todayIso());
            else await backend.addFinanceSchedule(payload, todayIso());
            onSaved();
            onClose();
        } catch (e) {
            setError(errorText(e));
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!schedule) return;
        try {
            await backend.removeFinanceSchedule(schedule._id);
            onSaved();
            onClose();
        } catch (e) {
            setError(errorText(e));
        }
    };

    const actions = (
        <>
            <ErrorLine error={error} />
            <div className="flex justify-between gap-2 pt-1">
                {schedule ? <button onClick={handleDelete} className={secondaryBtn}>Delete</button> : <span />}
                <div className="flex gap-2">
                    <button onClick={onClose} className={secondaryBtn}>Cancel</button>
                    <button onClick={handleSave} disabled={saving} className={primaryBtn}>{saving ? "…" : "Save"}</button>
                </div>
            </div>
        </>
    );

    return (
        <EditorModal open={open} title={schedule ? "Edit Schedule" : "New Schedule"} onClose={onClose} actions={actions}>
            <KindToggle kind={kind} onChange={setKind} />
            <TextField label="Payee" value={payee} onChange={setPayee} autofillData={payees} suggestWhenEmpty />
            <MoneyField label="Amount $" value={amount} onChange={setAmount} />
            {kind === "spending"
                ? <EnvelopeSelect label="Envelope" envelopes={envelopes} value={envelopeId} onChange={setEnvelopeId} />
                : <p className="text-label text-nier-text-dark/60">Income goes to Unassigned.</p>}
            <ChoiceToggle options={REPEAT_OPTIONS} value={repeatKind} onChange={setRepeatKind} />
            {repeatKind === "monthly" ? (
                <>
                    <TextField label="Days of the month" value={days} onChange={setDays} />
                    <p className="text-label text-nier-text-dark/60">
                        A day the month lacks, like the 31st in November, records on the month's last day.
                    </p>
                </>
            ) : (
                <>
                    <TextField label="Weeks between" value={weeks} onChange={setWeeks} />
                    <DateField label="Next date" value={nextDate} onChange={setNextDate} />
                </>
            )}
            <TextField label="Note" value={note} onChange={setNote} />
        </EditorModal>
    );
};

export default ScheduleModal;
