import { useMemo, type ReactNode } from "react";
import { Band, Split } from "../../../../../components/phone";
import { envelopeColors } from "../palette";
import { summaryTiles, type Month } from "../report";
import {
    EnvelopeTrend, IncomeVsSpending, LargestPurchasesChart, MonthPace, SavingsRate, SpendingCalendar,
    SpendingShare, SpendingVsTargetChart,
} from "../ReportTab";
import type { FinanceData } from "../../../../../types/finances";
import { Eyebrow, MonthStepper } from "./parts";
import { useListCascade, useTopStepIn } from "./motion";

type Props = {
    data: FinanceData;
    month: Month;
    onMonth: (m: Month) => void;
    divider: ReactNode;
};

/** One chart under its band, at full width. A fixed height for a chart.js canvas. */
const PhoneChart = ({ title, height, children }: { title: string; height?: string; children: ReactNode }) => (
    <section>
        <Band>{title}</Band>
        <div data-reveal-own className={`w-full bg-nier-100-lighter/60 ${height ? `${height} px-2 pt-2 pb-2` : ""}`}>{children}</div>
    </section>
);

// The Report on a phone (spec R45): the top holds the month and its summary
// tiles; the list holds the Report's charts, one under another.
export const ReportView = ({ data, month, onMonth, divider }: Props) => {
    const { transactions, envelopes } = data;
    const colors = useMemo(() => envelopeColors(envelopes), [envelopes]);
    const nameOf = (id: string) => envelopes.find(e => e._id === id)?.name ?? "?";
    const tiles = summaryTiles(transactions, month);
    const { top, part } = useTopStepIn(month);
    const list = useListCascade();
    const shared = { transactions, month, envelopes, colors, nameOf };

    const topView = (
        <div ref={top} className="p-3 flex flex-col gap-2">
            <MonthStepper month={month} today={data.today} onMonth={onMonth} />
            <div ref={part} className="grid grid-cols-2 gap-1">
                {tiles.map(tile => (
                    <div key={tile.label} className="bg-nier-100-lighter border border-nier-150 p-2">
                        <Eyebrow>{tile.label}</Eyebrow>
                        <p data-testid={`tile-${tile.label}`} className={`text-heading tabular-nums ${tile.negative ? "text-red-800" : ""}`}>{tile.value}</p>
                    </div>
                ))}
            </div>
        </div>
    );

    return (
        <Split top={topView} divider={divider}>
            <div ref={list} className="p-3 flex flex-col gap-4">
                <PhoneChart title="Income vs spending · 12 months" height="h-64"><IncomeVsSpending transactions={transactions} month={month} /></PhoneChart>
                <PhoneChart title="Where it went" height="h-64"><SpendingShare {...shared} /></PhoneChart>
                <PhoneChart title="Month pace" height="h-60"><MonthPace transactions={transactions} month={month} today={data.today} /></PhoneChart>
                <PhoneChart title="Spending vs Target"><SpendingVsTargetChart transactions={transactions} month={month} envelopes={envelopes} /></PhoneChart>
                <PhoneChart title="Spending by day"><SpendingCalendar transactions={transactions} month={month} /></PhoneChart>
                <PhoneChart title="Envelope trend · 12 months" height="h-72"><EnvelopeTrend {...shared} /></PhoneChart>
                <PhoneChart title="Savings rate · 12 months" height="h-60"><SavingsRate transactions={transactions} month={month} /></PhoneChart>
                <PhoneChart title="Largest purchases" height="h-72"><LargestPurchasesChart transactions={transactions} month={month} /></PhoneChart>
            </div>
        </Split>
    );
};
