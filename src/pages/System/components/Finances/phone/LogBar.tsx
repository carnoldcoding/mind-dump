import { useId, useRef, useState } from "react";
import { useRevealTimeline } from "../../../../../hooks/useRevealTimeline";
import { useLogSpending } from "../useLogSpending";
import { ErrorLine } from "../ui";
import type { Envelope } from "../../../../../types/finances";
import { stepIn } from "../../../../../utils/motion";

const field = "h-11 bg-nier-100-lighter border border-nier-150 outline-none focus:border-nier-dark";

/**
 * The log bar on a phone, pinned to the bottom edge (spec R45): amount,
 * Envelope, Log. The payee field opens when the amount gets focus, and
 * closes again after a purchase is logged.
 */
export const PhoneLogBar = ({ envelopes, payees, onSaved }: { envelopes: Envelope[]; payees: string[]; onSaved: () => void }) => {
    const { amount, setAmount, envelopeId, setEnvelopeId, payee, setPayee, saving, error, log } = useLogSpending(onSaved);
    const [payeeOpen, setPayeeOpen] = useState(false);
    const payeeRef = useRef<HTMLInputElement>(null);
    const suggestions = useId();

    useRevealTimeline(payeeOpen, (tl) => {
        if (payeeRef.current) stepIn(tl, payeeRef.current);
    }, payeeRef, [payeeOpen]);

    const handleLog = async () => {
        if (await log()) setPayeeOpen(false);
    };

    return (
        <section aria-label="Log spending" className="flex-shrink-0 border-t-2 border-nier-dark bg-nier-150 p-1.5 flex flex-col gap-1.5">
            {payeeOpen && (
                <>
                    <input ref={payeeRef} aria-label="Payee" placeholder="Payee" value={payee} onChange={e => setPayee(e.target.value)}
                        list={suggestions} className={`${field} px-2`} />
                    <datalist id={suggestions}>{payees.map(p => <option key={p} value={p} />)}</datalist>
                </>
            )}
            <div className="flex gap-1.5">
                <label className="flex items-center bg-nier-100-lighter border border-nier-150 px-2 w-28 shrink-0 focus-within:border-nier-dark">
                    <span aria-hidden="true" className="text-label">$</span>
                    <input aria-label="Spent $" inputMode="decimal" placeholder="Spent" value={amount}
                        onChange={e => setAmount(e.target.value)} onFocus={() => setPayeeOpen(true)}
                        className="w-full min-w-0 h-11 bg-transparent outline-none pl-1" />
                </label>
                <select aria-label="Envelope" value={envelopeId} onChange={e => setEnvelopeId(e.target.value)} className={`${field} flex-1 min-w-0 px-2`}>
                    <option value="" disabled>Envelope</option>
                    {envelopes.map(e => <option key={e._id} value={e._id}>{e.name}</option>)}
                </select>
                <button type="button" onClick={handleLog} disabled={saving}
                    className="h-11 px-4 bg-nier-dark text-nier-text-light text-label uppercase tracking-widest disabled:opacity-35">
                    {saving ? "…" : "Log"}
                </button>
            </div>
            {error && <div className="px-1"><ErrorLine error={error} /></div>}
        </section>
    );
};
