import { useState, type ReactNode } from "react";
import { Band, Split } from "../../../../../components/phone";
import { backend } from "../../../../../api/backend";
import { errorText } from "../errorText";
import { monthOf, type Month } from "../report";
import { envelopeName, scheduleWhen, signedAmount, transactionSource, transactionTitle } from "../transactions";
import { ErrorLine } from "../ui";
import type { Editors } from "../useEditors";
import type { FinanceData, Transaction } from "../../../../../types/finances";
import { MonthStepper, NewListRow, phoneBtn } from "./parts";
import { useListCascade, useTopStepIn } from "./motion";

type Props = {
    data: FinanceData;
    month: Month;
    onMonth: (m: Month) => void;
    divider: ReactNode;
    foot: ReactNode;
    editors: Editors;
    onChanged: () => void;
};

// Transactions on a phone (spec R45): the top holds the month and the picked
// Transaction, the list holds the month's Transactions and the schedules.
export const TransactionsView = ({ data, month, onMonth, divider, foot, editors, onChanged }: Props) => {
    const shown = data.transactions.filter(t => monthOf(t.date) === month);
    const [picked, setPicked] = useState<string | null>(null);
    const selected = shown.find(t => t._id === picked) ?? shown[0] ?? null;
    const [error, setError] = useState("");
    const { top, part } = useTopStepIn(selected?._id ?? month);
    const list = useListCascade();
    const nameOf = envelopeName(data);
    const { open } = editors;

    const remove = async (t: Transaction) => {
        setError("");
        try {
            await backend.removeFinanceTransaction(t._id);
            onChanged();
        } catch (e) {
            setError(errorText(e));
        }
    };

    const topView = (
        <div ref={top} className="p-3 flex flex-col gap-2">
            <MonthStepper month={month} today={data.today} onMonth={onMonth} />
            <div ref={part} className="border-t-2 border-nier-dark pt-2 flex flex-col gap-1">
                {selected ? (
                    <>
                        <div className="flex justify-between items-baseline gap-2">
                            <h2 className="text-heading uppercase tracking-wide truncate">{transactionTitle(selected)}</h2>
                            <span className="text-title tabular-nums shrink-0">{signedAmount(selected)}</span>
                        </div>
                        <p className="text-label uppercase tracking-wide text-nier-text-dark/60">
                            {selected.date} · {transactionSource(selected, nameOf)}{selected.scheduleId ? " · scheduled" : ""}
                        </p>
                        <div className="flex gap-1.5 mt-1">
                            <button type="button" onClick={() => open({ kind: "transaction", transaction: selected })} className={`${phoneBtn} h-10 flex-1`}>Edit</button>
                            <button type="button" onClick={() => remove(selected)} className={`${phoneBtn} h-10`}>Delete</button>
                        </div>
                        <ErrorLine error={error} />
                    </>
                ) : (
                    <p className="text-label text-nier-text-dark/50 uppercase tracking-widest">No Transactions this month.</p>
                )}
            </div>
        </div>
    );

    return (
        <Split top={topView} divider={divider} foot={foot}>
            <div ref={list}>
                {shown.map(t => (
                    <button
                        key={t._id}
                        type="button"
                        onClick={() => setPicked(t._id)}
                        aria-pressed={t._id === selected?._id}
                        className={`w-full flex items-center gap-3 h-14 px-3 border-b border-nier-150 text-left ${t._id === selected?._id ? "bg-nier-dark text-nier-text-light" : "active:bg-nier-150/50"}`}
                    >
                        <span className="text-eyebrow tabular-nums w-10 shrink-0">{t.date.slice(5)}</span>
                        <span className="flex-1 min-w-0 flex flex-col">
                            <span className="truncate uppercase">
                                {transactionTitle(t)}
                                {t.scheduleId && <span className="opacity-50 normal-case"> · scheduled</span>}
                            </span>
                            <span className="text-label opacity-60 truncate">{transactionSource(t, nameOf)}</span>
                        </span>
                        <span className="tabular-nums shrink-0">{signedAmount(t)}</span>
                    </button>
                ))}
                <NewListRow label="New Transaction" onClick={() => open({ kind: "transaction", transaction: null })} />
                <Band className="mt-3" right={data.schedules.length}>Scheduled</Band>
                {data.schedules.length === 0 && (
                    <p className="px-3 py-3 text-label text-nier-text-dark/50 uppercase tracking-widest border-b border-nier-150">
                        Pay and bills that record themselves.
                    </p>
                )}
                {data.schedules.map(s => (
                    <button
                        key={s._id}
                        type="button"
                        onClick={() => open({ kind: "schedule", schedule: s })}
                        className="w-full flex items-center gap-3 h-14 px-3 border-b border-nier-150 text-left active:bg-nier-150/50"
                    >
                        <span className="flex-1 min-w-0 flex flex-col">
                            <span className="truncate uppercase">{s.payee || "Untitled"}</span>
                            <span className="text-label text-nier-text-dark/60 truncate">{scheduleWhen(s, nameOf)}</span>
                        </span>
                        <span className="tabular-nums shrink-0">{signedAmount(s)}</span>
                    </button>
                ))}
                <NewListRow label="New Schedule" onClick={() => open({ kind: "schedule", schedule: null })} last />
            </div>
        </Split>
    );
};
