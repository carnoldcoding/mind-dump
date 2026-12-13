import { useMemo, useState, type ReactNode } from "react";
import { Band, Split } from "../../../../../components/phone";
import { DragHandle, SortableList } from "../../../../../components/common/Sortable";
import { useSortableRow } from "../../../../../hooks/useSortableRow";
import { describeTarget, formatCents } from "../money";
import { describeHistoryItem, envelopeHistory, envelopeNamer, totalNeeded } from "../envelopes";
import { useEnvelopeActions } from "../useEnvelopeActions";
import { ErrorLine } from "../ui";
import type { Editors } from "../useEditors";
import type { Assignment, Envelope, FinanceData, Transaction } from "../../../../../types/finances";
import { Eyebrow, Money, NewListRow, phoneBtn } from "./parts";
import { useListCascade, useTopStepIn } from "./motion";

type Props = {
    data: FinanceData;
    divider: ReactNode;
    foot: ReactNode;
    editors: Editors;
    onChanged: () => void;
};

// Envelopes on a phone (spec R45): the top holds Unassigned and the picked
// Envelope, the list holds every Envelope. A tap on a row picks it; Edit
// opens its editor.
export const EnvelopesView = ({ data, divider, foot, editors, onChanged }: Props) => {
    const { shown, archived, funding, error, fund, move, restore } = useEnvelopeActions(data, onChanged);
    const [picked, setPicked] = useState<string | null>(null);
    const selected = shown.find(e => e._id === picked) ?? shown[0] ?? null;
    const { top, part } = useTopStepIn(selected?._id);
    const list = useListCascade();

    const unassigned = data.summary.unassigned;
    const targetsNeed = totalNeeded(data);
    const { open } = editors;

    const topView = (
        <div ref={top} className="p-3 flex flex-col gap-3">
            <div className="flex items-end justify-between gap-2">
                <div className="min-w-0">
                    <Eyebrow>Unassigned</Eyebrow>
                    <p data-testid="unassigned" className="text-title"><Money cents={unassigned} /></p>
                    <p className="text-eyebrow uppercase tracking-wide text-nier-text-dark/60">
                        Targets need {formatCents(targetsNeed)} this month
                    </p>
                </div>
                <div className="flex flex-col gap-1 shrink-0">
                    <button type="button" onClick={fund} disabled={funding || unassigned <= 0 || targetsNeed === 0} className={phoneBtn}>
                        {funding ? "…" : "Fund targets"}
                    </button>
                    <button type="button" onClick={() => open({ kind: "assignment", assignment: null, to: selected?._id })} className={phoneBtn}>
                        Assign / Move
                    </button>
                </div>
            </div>
            <ErrorLine error={error} />
            {selected ? (
                <div ref={part}>
                    <EnvelopeDetail envelope={selected} data={data} editors={editors} />
                </div>
            ) : (
                <p className="border-t-2 border-nier-dark pt-2 text-label text-nier-text-dark/50 uppercase tracking-widest">
                    Add an Envelope to begin.
                </p>
            )}
        </div>
    );

    return (
        <Split top={topView} divider={divider} foot={foot}>
            <div ref={list}>
                <NewListRow label="New Envelope" onClick={() => open({ kind: "envelope", envelope: null })} />
                <SortableList onMove={move}>
                    {shown.map((e, i) => (
                        <EnvelopeRow key={e._id} index={i} envelope={e} data={data} on={e._id === selected?._id} onPick={() => setPicked(e._id)} />
                    ))}
                </SortableList>
                {archived.length > 0 && (
                    <>
                        <Band className="mt-3" right={archived.length}>Archived</Band>
                        {archived.map(e => (
                            <div key={e._id} className="flex items-center justify-between gap-3 h-12 px-3 border-b border-nier-150">
                                <span className="text-label text-nier-text-dark/70 uppercase tracking-wide truncate">{e.name}</span>
                                <button type="button" onClick={() => restore(e._id)} className={phoneBtn}>Restore</button>
                            </div>
                        ))}
                    </>
                )}
            </div>
        </Split>
    );
};

/** The picked Envelope: its figures, Edit, and everything that moved its balance. */
const EnvelopeDetail = ({ envelope, data, editors }: { envelope: Envelope; data: FinanceData; editors: Editors }) => {
    const { balance = 0, needed = 0 } = data.summary.envelopes[envelope._id] ?? {};
    const history = useMemo(() => envelopeHistory(envelope._id, data), [envelope._id, data]);
    const nameOf = envelopeNamer(data);
    const { open } = editors;

    return (
        <div className="border-t-2 border-nier-dark pt-2 flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-heading uppercase tracking-wide truncate">{envelope.name}</h2>
                <button type="button" onClick={() => open({ kind: "envelope", envelope })}
                    className="h-9 px-1 text-label uppercase tracking-widest underline underline-offset-4">Edit</button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-label">
                <div><Eyebrow>Balance</Eyebrow><Money cents={balance} /></div>
                <div><Eyebrow>Target</Eyebrow>{describeTarget(envelope.target)}</div>
                <div><Eyebrow>Needed</Eyebrow><span className="tabular-nums">{envelope.target ? formatCents(needed) : "—"}</span></div>
            </div>
            <Eyebrow className="mt-1">History</Eyebrow>
            {history.length === 0 ? (
                <p className="text-label text-nier-text-dark/50">Nothing yet.</p>
            ) : history.map(item => (
                <button
                    key={`${item.type}-${item.record._id}`}
                    type="button"
                    onClick={() => item.type === "assignment"
                        ? open({ kind: "assignment", assignment: item.record as Assignment })
                        : open({ kind: "transaction", transaction: item.record as Transaction })}
                    className="flex items-center gap-2 text-label text-left border-b border-nier-150 min-h-9 active:bg-nier-150/50"
                >
                    <span className="tabular-nums text-nier-text-dark/60 w-24 shrink-0">{item.record.date}</span>
                    <span className="flex-1 min-w-0 truncate">{describeHistoryItem(item, envelope._id, nameOf)}</span>
                    <Money cents={item.delta} signed />
                </button>
            ))}
        </div>
    );
};

const EnvelopeRow = ({ envelope, index, data, on, onPick }: {
    envelope: Envelope;
    index: number;
    data: FinanceData;
    on: boolean;
    onPick: () => void;
}) => {
    const { balance = 0, needed = 0 } = data.summary.envelopes[envelope._id] ?? {};
    const { ref, handleRef, isDragging } = useSortableRow(envelope._id, index);
    return (
        <div
            ref={ref}
            data-testid={`envelope-${envelope.name}`}
            className={`flex items-center h-12 pl-1 border-b border-nier-150 ${on ? "bg-nier-dark text-nier-text-light" : isDragging ? "bg-nier-150/50" : ""}`}
        >
            <DragHandle handleRef={handleRef} label={`Reorder ${envelope.name}`} className={on ? "" : "text-nier-text-dark/60"} />
            <button type="button" onClick={onPick} aria-pressed={on} className="flex-1 min-w-0 h-full flex items-center gap-2 pr-2 text-left">
                <span className="flex-1 min-w-0 truncate uppercase tracking-wide">{envelope.name}</span>
                <span data-testid="balance" className="w-24 text-right"><Money cents={balance} /></span>
                <span className="w-20 text-right text-label tabular-nums opacity-70">
                    {!envelope.target ? "—" : needed ? formatCents(needed) : "✓"}
                </span>
            </button>
        </div>
    );
};
