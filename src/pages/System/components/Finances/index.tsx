import { useMemo, useRef, useState } from "react";
import { useRevealTimeline } from "../../../../hooks/useRevealTimeline";
import { cascade, wipe } from "../../../../utils/motion";
import { Panel } from "../../../../components/common/Panel";
import { TabStrip } from "../../../../components/common/TabStrip";
import LogBar from "./LogBar";
import EnvelopesTab from "./EnvelopesTab";
import TransactionsTab from "./TransactionsTab";
import ReportTab from "./ReportTab";
import { FinanceEditors } from "./Editors";
import { useEditors } from "./useEditors";
import { useFinanceData } from "./useFinanceData";
import { todayIso } from "./money";
import { monthOf, payeeSuggestions, type Month } from "./report";

type ActiveTab = "envelopes" | "transactions" | "report";

const TABS: { id: ActiveTab; label: string }[] = [
    { id: "envelopes", label: "Envelopes" },
    { id: "transactions", label: "Transactions" },
    { id: "report", label: "Report" },
];

// Zero-based budgeting, as a System app (specs/mind-dump-finances.md). Runs as
// a tab on the SYSTEM.OS desktop like Body: the Desktop owns the frame chrome
// and the close control, so this window has no title bar of its own.
const FinancesWindow = () => {
    // Mind's split (docs/motion.md): the frame Wipes and the chrome — the tab
    // strip — Cascades once, on open. The log bar Cascades once, when the data
    // first lands. Only the tab content Cascades again, on a tab change, so
    // the strip and the log bar stay put while it fades in under them. A
    // reload after a save animates nothing; the numbers change in place.
    const scope = useRef<HTMLDivElement>(null);
    const panelRef = useRef<HTMLElement>(null);
    const logRef = useRef<HTMLDivElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    useRevealTimeline(true, (tl) => { wipe(tl, '[data-panel-surface]'); }, scope);
    useRevealTimeline(true, (tl) => { if (panelRef.current) cascade(tl, panelRef.current, 0.15); }, scope);

    const { data, loadError, refresh } = useFinanceData();
    const [activeTab, setActiveTab] = useState<ActiveTab>("envelopes");
    const [month, setMonth] = useState<Month>(monthOf(todayIso()));
    const editors = useEditors();
    const { open } = editors;

    useRevealTimeline(true, (tl) => { if (logRef.current) cascade(tl, logRef.current, 0); }, scope, [data === null]);
    useRevealTimeline(true, (tl) => { if (contentRef.current) cascade(tl, contentRef.current, 0); }, scope, [data === null, activeTab]);

    const payees = useMemo(() => (data ? payeeSuggestions(data.transactions) : []), [data]);
    const activeEnvelopes = useMemo(() => data?.envelopes.filter(e => !e.archived) ?? [], [data]);

    return (
        <>
            <Panel
                wrapperRef={scope}
                wrapperClassName="h-full"
                className="bg-nier-100 border border-nier-150 h-full"
                frameRef={panelRef}
            >
                <div className="flex flex-col h-full min-h-0">
                    <TabStrip tabs={TABS} active={activeTab} onChange={setActiveTab} />

                    <div className="p-4 flex flex-col gap-4 flex-1 overflow-y-auto min-h-0">
                        {data === null ? (
                            <div className="h-64 bg-nier-100-lighter border border-nier-150 flex items-center justify-center">
                                <span className="text-nier-text-dark/40 text-label uppercase tracking-widest">
                                    {loadError ? "Couldn't reach the finances API." : "Loading…"}
                                </span>
                            </div>
                        ) : (
                            <>
                                <div ref={logRef} data-reveal-own>
                                    <LogBar envelopes={activeEnvelopes} payees={payees} onSaved={refresh} />
                                </div>

                                <div ref={contentRef} data-reveal-own className="flex flex-col gap-4">
                                    {activeTab === "envelopes" && (
                                        <EnvelopesTab
                                            data={data}
                                            onChanged={refresh}
                                            onOpenEnvelope={id => open({ kind: "envelope", envelope: id === "new" ? null : data.envelopes.find(e => e._id === id) ?? null })}
                                            onAssign={() => open({ kind: "assignment", assignment: null })}
                                        />
                                    )}
                                    {activeTab === "transactions" && (
                                        <TransactionsTab
                                            data={data}
                                            month={month}
                                            onMonth={setMonth}
                                            onEditTransaction={t => open({ kind: "transaction", transaction: t === "new" ? null : t })}
                                            onEditSchedule={s => open({ kind: "schedule", schedule: s === "new" ? null : s })}
                                        />
                                    )}
                                    {activeTab === "report" && <ReportTab data={data} month={month} onMonth={setMonth} />}
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </Panel>

            <FinanceEditors data={data} editors={editors} payees={payees} onSaved={refresh} />
        </>
    );
};

export default FinancesWindow;
