import { TextField } from "../../../../components/common/TextField";
import { ShadowBox } from "../../../../components/common/ShadowBox";
import { useLogSpending } from "./useLogSpending";
import { EnvelopeSelect, ErrorLine, MoneyField, primaryBtn } from "./ui";
import type { Envelope } from "../../../../types/finances";

type Props = {
    envelopes: Envelope[];
    payees: string[];
    onSaved: () => void;
};

// Every purchase is typed in by hand (D1), so the cost of logging one decides
// whether purchases get logged at all. This bar sits above every tab, dated
// today, with only the three fields a purchase needs; a past date, a note or
// income go through the full form on the Transactions tab (D15). Two columns
// on a phone, one row from `sm` up, so it fits 360px without scrolling (R22).
const LogBar = ({ envelopes, payees, onSaved }: Props) => {
    const { amount, setAmount, envelopeId, setEnvelopeId, payee, setPayee, saving, error, log } = useLogSpending(onSaved);
    const handleLog = () => { log(); };

    return (
        <ShadowBox as="section" label="Log spending" wrapperClassName="shrink-0" className="bg-nier-100-lighter border border-nier-150">
            <div className="p-3 grid grid-cols-2 gap-2 sm:flex sm:items-end sm:gap-3">
                <div className="min-w-0 sm:w-32 sm:shrink-0">
                    <MoneyField label="Spent $" value={amount} onChange={setAmount} />
                </div>
                <div className="min-w-0 sm:flex-1">
                    <EnvelopeSelect label="Envelope" envelopes={envelopes} value={envelopeId} onChange={setEnvelopeId} />
                </div>
                <div className="min-w-0 sm:flex-1">
                    <TextField label="Payee" value={payee} onChange={setPayee} autofillData={payees} suggestWhenEmpty />
                </div>
                <button onClick={handleLog} disabled={saving} className={primaryBtn}>
                    {saving ? "…" : "Log"}
                </button>
            </div>
            {error && <div className="px-3 pb-2"><ErrorLine error={error} /></div>}
        </ShadowBox>
    );
};

export default LogBar;
