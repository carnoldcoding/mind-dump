import { useMemo, useState } from "react";
import { Divider, PhoneBar, PhoneScreen, Split } from "../../../../components/phone";
import { FinanceEditors } from "./Editors";
import { useEditors } from "./useEditors";
import { useFinanceData } from "./useFinanceData";
import { todayIso } from "./money";
import { monthLabel, monthOf, payeeSuggestions, type Month } from "./report";
import { EnvelopesView } from "./phone/EnvelopesView";
import { TransactionsView } from "./phone/TransactionsView";
import { ReportView } from "./phone/ReportView";
import { PhoneLogBar } from "./phone/LogBar";

type Tab = "envelopes" | "transactions" | "report";

const TABS: [Tab, string][] = [["envelopes", "Envelopes"], ["transactions", "Transactions"], ["report", "Report"]];

/**
 * Finances on a phone (spec R45), as m/Finances.jsx: a Split whose divider
 * carries the three tabs, with the log bar pinned to the bottom edge on
 * Envelopes and Transactions. It shares the read, the actions and the
 * editors with the desktop window; every editor opens as a sheet.
 */
export const FinancesPhone = () => {
    const { data, loadError, refresh } = useFinanceData();
    const [tab, setTab] = useState<Tab>("envelopes");
    const [month, setMonth] = useState<Month>(monthOf(todayIso()));
    const editors = useEditors();

    const payees = useMemo(() => (data ? payeeSuggestions(data.transactions) : []), [data]);
    const activeEnvelopes = useMemo(() => data?.envelopes.filter(e => !e.archived) ?? [], [data]);

    // Envelope figures are always today's; the other tabs show the month they step to.
    const shownMonth = tab === "envelopes" ? monthOf(data?.today ?? todayIso()) : month;

    const divider = <Divider label="Finances" items={TABS} value={tab} onChange={setTab} />;
    const foot = <PhoneLogBar envelopes={activeEnvelopes} payees={payees} onSaved={refresh} />;

    return (
        <PhoneScreen>
            <PhoneBar title="Finances" sub={monthLabel(shownMonth)} />
            {data === null ? (
                <Split
                    top={
                        <p className="p-3 text-label text-nier-text-dark/50 uppercase tracking-widest">
                            {loadError ? "Couldn't reach the finances API." : "Loading…"}
                        </p>
                    }
                    divider={divider}
                >
                    {null}
                </Split>
            ) : tab === "envelopes" ? (
                <EnvelopesView data={data} divider={divider} foot={foot} editors={editors} onChanged={refresh} />
            ) : tab === "transactions" ? (
                <TransactionsView data={data} month={month} onMonth={setMonth} divider={divider} foot={foot} editors={editors} onChanged={refresh} />
            ) : (
                <ReportView data={data} month={month} onMonth={setMonth} divider={divider} />
            )}
            <FinanceEditors data={data} editors={editors} payees={payees} onSaved={refresh} />
        </PhoneScreen>
    );
};
