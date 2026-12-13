// Small pieces the Finances phone screen repeats, drawn as m/Finances.jsx
// draws them: no panels and no offset shadows (spec R23).
import type { ReactNode } from "react";
import { formatCents } from "../money";
import { monthLabel, monthOf, shiftMonth, type Month } from "../report";

/** A plain key, as the prototype's Btn draws it. */
export const phoneBtn =
    "px-3 h-9 text-label uppercase tracking-widest bg-nier-150/70 text-nier-text-dark active:bg-nier-150 disabled:opacity-35";

/** The row that adds one more item to a list. */
export const NewListRow = ({ label, onClick, last = false }: { label: string; onClick: () => void; last?: boolean }) => (
    <button
        type="button"
        onClick={onClick}
        className={`w-full h-11 px-3 text-left text-label uppercase tracking-widest bg-nier-150/30 active:bg-nier-150 ${last ? "" : "border-b border-nier-150"}`}
    >
        ＋ {label}
    </button>
);

export const Eyebrow = ({ children, className = "" }: { children: ReactNode; className?: string }) => (
    <p className={`text-eyebrow uppercase tracking-widest text-nier-text-dark/60 ${className}`}>{children}</p>
);

/** An amount, in the error color below $0. */
export const Money = ({ cents, signed = false }: { cents: number; signed?: boolean }) => (
    <span className={`tabular-nums ${cents < 0 ? "text-red-800" : ""}`}>
        {signed && cents > 0 ? "+" : ""}{formatCents(cents)}
    </span>
);

/** ‹ October 2026 ›, one month at a time; no month after today's. */
export const MonthStepper = ({ month, today, onMonth }: { month: Month; today: string; onMonth: (m: Month) => void }) => (
    <div className="flex items-center gap-2">
        <button type="button" aria-label="Previous month" onClick={() => onMonth(shiftMonth(month, -1))}
            className="w-9 h-9 border border-nier-dark active:bg-nier-dark/15">‹</button>
        <span className="flex-1 text-center text-label uppercase tracking-widest">{monthLabel(month)}</span>
        <button type="button" aria-label="Next month" onClick={() => onMonth(shiftMonth(month, 1))} disabled={month >= monthOf(today)}
            className="w-9 h-9 border border-nier-dark active:bg-nier-dark/15 disabled:opacity-35">›</button>
    </div>
);
