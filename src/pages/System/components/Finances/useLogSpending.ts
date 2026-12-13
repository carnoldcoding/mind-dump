import { useState } from "react";
import { backend } from "../../../../api/backend";
import { parseDollars, todayIso } from "./money";
import { errorText } from "./errorText";

/**
 * The log bar's fields and its one action, shared by the desktop bar and the
 * phone's. A purchase is dated today; `log` resolves true when it was saved.
 */
export function useLogSpending(onSaved: () => void) {
    const [amount, setAmount] = useState("");
    const [envelopeId, setEnvelopeId] = useState("");
    const [payee, setPayee] = useState("");
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const log = async (): Promise<boolean> => {
        const cents = parseDollars(amount);
        if (cents == null) { setError("Enter an amount"); return false; }
        if (!envelopeId) { setError("Pick an Envelope"); return false; }

        setSaving(true);
        setError("");
        try {
            await backend.addFinanceTransaction({
                date: todayIso(), amount: cents, kind: "spending", envelopeId, payee: payee.trim(),
            });
            // The Envelope stays picked: several purchases in a row often
            // come out of the same one.
            setAmount("");
            setPayee("");
            onSaved();
            return true;
        } catch (e) {
            setError(errorText(e));
            return false;
        } finally {
            setSaving(false);
        }
    };

    return { amount, setAmount, envelopeId, setEnvelopeId, payee, setPayee, saving, error, log };
}
