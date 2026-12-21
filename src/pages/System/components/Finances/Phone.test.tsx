import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { FinancesPhone } from "./Phone";
import { BootSequenceProvider } from "../../../../context/BootSequenceContext";
import { backend } from "../../../../api/backend";
import type { FinanceData } from "../../../../types/finances";

// The same boundary the desktop tests fake. These drive the phone screen as
// a thumb would; how it looks is checked by eye.
vi.mock("../../../../api/backend", () => ({
    backend: {
        getFinances: vi.fn(),
        addFinanceTransaction: vi.fn(),
        updateFinanceTransaction: vi.fn(),
        removeFinanceTransaction: vi.fn(),
        addFinanceAssignment: vi.fn(),
        updateFinanceAssignment: vi.fn(),
        removeFinanceAssignment: vi.fn(),
        fundFinanceTargets: vi.fn(),
        addFinanceEnvelope: vi.fn(),
        updateFinanceEnvelope: vi.fn(),
        reorderFinanceEnvelopes: vi.fn(),
        addFinanceSchedule: vi.fn(),
        updateFinanceSchedule: vi.fn(),
        removeFinanceSchedule: vi.fn(),
    },
}));

vi.mock("react-chartjs-2", () => ({
    Bar: () => <div data-testid="chart" />,
    Chart: () => <div data-testid="chart" />,
    Doughnut: () => <div data-testid="chart" />,
    Line: () => <div data-testid="chart" />,
}));

const mocked = vi.mocked(backend);

const sample = (): FinanceData => ({
    today: "2026-10-20",
    envelopes: [
        { _id: "g", name: "Groceries", sortOrder: 0, target: { kind: "fillTo", amount: 40000 }, archived: false },
        { _id: "f", name: "Fun", sortOrder: 1, target: null, archived: false },
        { _id: "o", name: "Old", sortOrder: 2, target: null, archived: true },
    ],
    transactions: [
        { _id: "t3", date: "2026-10-12", amount: 1000, kind: "spending", envelopeId: "f", payee: "Cinema", note: "", startingBalance: false, scheduleId: null },
        { _id: "t2", date: "2026-10-05", amount: 43000, kind: "spending", envelopeId: "g", payee: "Kroger", note: "", startingBalance: false, scheduleId: null },
        { _id: "t1", date: "2026-10-01", amount: 300000, kind: "income", envelopeId: null, payee: "Paycheck", note: "", startingBalance: false, scheduleId: "s1" },
        { _id: "t0", date: "2026-09-03", amount: 2500, kind: "spending", envelopeId: "f", payee: "Arcade", note: "", startingBalance: false, scheduleId: null },
    ],
    assignments: [{ _id: "a1", date: "2026-10-01", amount: 40000, envelopeId: "g", sourceEnvelopeId: null }],
    schedules: [{ _id: "s1", payee: "Paycheck", amount: 300000, kind: "income", envelopeId: null, note: "", days: [1, 15], lastRecorded: "2026-10-15", nextDue: "2026-11-01" }],
    summary: { unassigned: 260000, envelopes: { g: { balance: -3000, needed: 43000, gap: 43000 }, f: { balance: 0, needed: 0, gap: 0 }, o: { balance: 0, needed: 0, gap: 0 } } },
});

const renderPhone = async (data = sample()) => {
    mocked.getFinances.mockResolvedValue(data);
    render(
        <BootSequenceProvider>
            <MemoryRouter initialEntries={["/system?app=finances"]}><FinancesPhone /></MemoryRouter>
        </BootSequenceProvider>,
    );
    await screen.findByTestId("unassigned");
};

const tab = (name: string) => fireEvent.click(screen.getByRole("tab", { name }));

let width: number;
beforeEach(() => {
    width = window.innerWidth;
    window.innerWidth = 390;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 9, 20, 9, 30));
});

afterEach(() => {
    cleanup();
    window.innerWidth = width;
    vi.useRealTimers();
    vi.clearAllMocks();
});

describe("the bar and the divider (R45)", () => {
    it("names the app and the month, and carries the three tabs", async () => {
        await renderPhone();
        expect(screen.getByText("Finances", { selector: "span" })).toBeTruthy();
        expect(screen.getByText("October 2026")).toBeTruthy();
        expect(screen.getAllByRole("tab").map(t => t.textContent)).toEqual(["Envelopes", "Transactions", "Report"]);
    });

    it("says so when the read fails", async () => {
        mocked.getFinances.mockRejectedValue(new Error("down"));
        render(<BootSequenceProvider><MemoryRouter><FinancesPhone /></MemoryRouter></BootSequenceProvider>);
        expect(await screen.findByText("Couldn't reach the finances API.")).toBeTruthy();
    });
});

describe("Envelopes", () => {
    it("shows Unassigned, what Targets need, and the first Envelope picked", async () => {
        await renderPhone();
        expect(screen.getByTestId("unassigned").textContent).toBe("$2,600.00");
        expect(screen.getByText("Targets need $430.00 this month")).toBeTruthy();
        expect(screen.getByRole("heading", { name: "Groceries" })).toBeTruthy();
        expect(screen.getByText("From Unassigned")).toBeTruthy();
    });

    it("lists each active Envelope with its balance and what it needs, ✓ when nothing", async () => {
        await renderPhone();
        const groceries = screen.getByTestId("envelope-Groceries");
        expect(within(groceries).getByTestId("balance").textContent).toBe("-$30.00");
        expect(within(groceries).getByTestId("balance").innerHTML).toContain("text-red-800");
        expect(within(groceries).getByText("$430.00")).toBeTruthy();
        expect(within(screen.getByTestId("envelope-Fun")).getByText("—")).toBeTruthy();
        expect(screen.getByRole("button", { name: "Reorder Groceries" })).toBeTruthy();
    });

    it("swaps the top to the Envelope a row picks", async () => {
        await renderPhone();
        fireEvent.click(within(screen.getByTestId("envelope-Fun")).getByRole("button", { name: /^Fun/ }));
        expect(screen.getByRole("heading", { name: "Fun" })).toBeTruthy();
        expect(screen.getByText("Cinema")).toBeTruthy();
    });

    it("opens Assign / Move as a sheet, moving money to the picked Envelope", async () => {
        await renderPhone();
        fireEvent.click(screen.getByRole("button", { name: "Assign / Move" }));
        const sheet = await screen.findByRole("dialog", { name: "Assign / Move" });
        expect((within(sheet).getByLabelText("To") as HTMLSelectElement).value).toBe("g");
        expect(within(sheet).getByTestId("card-to")).toBeTruthy();
    });

    it("pins the sheet's buttons below its scrolling body", async () => {
        await renderPhone();
        fireEvent.click(screen.getByRole("button", { name: "Assign / Move" }));
        const sheet = await screen.findByRole("dialog", { name: "Assign / Move" });
        const body = sheet.querySelector("[data-modal-body]")!;
        const actions = sheet.querySelector("[data-modal-actions]")!;
        expect(within(actions as HTMLElement).getByRole("button", { name: "Save" })).toBeTruthy();
        expect(body.contains(actions)).toBe(false);
        expect(within(sheet).getByRole("button", { name: "Close" }).textContent).toBe("✕");
    });

    it("opens the picked Envelope's editor from Edit", async () => {
        await renderPhone();
        fireEvent.click(screen.getByRole("button", { name: "Edit" }));
        expect(await screen.findByRole("dialog", { name: "Groceries" })).toBeTruthy();
    });

    it("funds targets and reloads", async () => {
        mocked.fundFinanceTargets.mockResolvedValue(undefined as never);
        await renderPhone();
        fireEvent.click(screen.getByRole("button", { name: "Fund targets" }));
        await waitFor(() => expect(mocked.fundFinanceTargets).toHaveBeenCalledWith("2026-10-20"));
        await waitFor(() => expect(mocked.getFinances).toHaveBeenCalledTimes(2));
    });

    it("restores an archived Envelope", async () => {
        mocked.updateFinanceEnvelope.mockResolvedValue(undefined as never);
        await renderPhone();
        fireEvent.click(screen.getByRole("button", { name: "Restore" }));
        await waitFor(() => expect(mocked.updateFinanceEnvelope).toHaveBeenCalledWith("o", { archived: false }));
    });
});

describe("the log bar", () => {
    it("opens the payee field when the amount gets focus, logs today, and closes it", async () => {
        mocked.addFinanceTransaction.mockResolvedValue(undefined as never);
        await renderPhone();
        const bar = screen.getByRole("region", { name: "Log spending" });
        expect(within(bar).queryByLabelText("Payee")).toBeNull();
        fireEvent.focus(within(bar).getByLabelText("Spent $"));
        fireEvent.change(within(bar).getByLabelText("Spent $"), { target: { value: "12.50" } });
        fireEvent.change(within(bar).getByLabelText("Payee"), { target: { value: "Kroger" } });
        fireEvent.change(within(bar).getByLabelText("Envelope"), { target: { value: "g" } });
        fireEvent.click(within(bar).getByRole("button", { name: "Log" }));
        await waitFor(() => expect(mocked.addFinanceTransaction).toHaveBeenCalledWith({
            date: "2026-10-20", amount: 1250, kind: "spending", envelopeId: "g", payee: "Kroger",
        }));
        await waitFor(() => expect(within(bar).queryByLabelText("Payee")).toBeNull());
    });

    it("refuses to log without an amount", async () => {
        await renderPhone();
        fireEvent.click(within(screen.getByRole("region", { name: "Log spending" })).getByRole("button", { name: "Log" }));
        expect(screen.getByText("Enter an amount")).toBeTruthy();
        expect(mocked.addFinanceTransaction).not.toHaveBeenCalled();
    });

    it("sits on Envelopes and Transactions, not on the Report", async () => {
        await renderPhone();
        tab("Transactions");
        expect(screen.getByRole("region", { name: "Log spending" })).toBeTruthy();
        tab("Report");
        expect(screen.queryByRole("region", { name: "Log spending" })).toBeNull();
    });
});

describe("Transactions", () => {
    it("lists the month's Transactions and the schedules, with the newest picked", async () => {
        await renderPhone();
        tab("Transactions");
        expect(screen.getByRole("heading", { name: "Cinema" })).toBeTruthy();
        expect(screen.getByText("2026-10-12 · Fun")).toBeTruthy();
        expect(screen.getByText("1st, 15th · Income")).toBeTruthy();
        expect(screen.queryByText("Arcade")).toBeNull();
    });

    it("steps to an earlier month, and picks its first Transaction", async () => {
        await renderPhone();
        tab("Transactions");
        fireEvent.click(screen.getByRole("button", { name: "Previous month" }));
        expect(screen.getByText("September 2026", { selector: "span.flex-1" })).toBeTruthy();
        expect(screen.getByRole("heading", { name: "Arcade" })).toBeTruthy();
    });

    it("deletes the picked Transaction and reloads", async () => {
        mocked.removeFinanceTransaction.mockResolvedValue(undefined as never);
        await renderPhone();
        tab("Transactions");
        fireEvent.click(screen.getByRole("button", { name: /Kroger/ }));
        fireEvent.click(screen.getByRole("button", { name: "Delete" }));
        await waitFor(() => expect(mocked.removeFinanceTransaction).toHaveBeenCalledWith("t2"));
        await waitFor(() => expect(mocked.getFinances).toHaveBeenCalledTimes(2));
    });

    it("lists a schedule that repeats by weeks, and edits it (week-schedules R11)", async () => {
        const [paycheck] = sample().schedules;
        await renderPhone({ ...sample(), schedules: [{ ...paycheck, days: [], everyWeeks: 2, startDate: "2026-10-02", nextDue: "2026-10-30" }] });
        tab("Transactions");
        fireEvent.click(screen.getByRole("button", { name: /Every 2 weeks, next Oct 30 · Income/ }));
        const form = within(await screen.findByRole("dialog", { name: "Edit Schedule" }));
        expect((form.getByLabelText("Next date") as HTMLInputElement).value).toBe("2026-10-30");
    });

    it("opens a schedule's editor from its row", async () => {
        await renderPhone();
        tab("Transactions");
        fireEvent.click(screen.getByRole("button", { name: /1st, 15th/ }));
        expect(await screen.findByRole("dialog", { name: "Edit Schedule" })).toBeTruthy();
    });
});

describe("Report", () => {
    it("shows the month's tiles on top and the charts in the list", async () => {
        await renderPhone();
        tab("Report");
        expect(screen.getByTestId("tile-Income").textContent).toBe("$3,000.00");
        expect(screen.getByTestId("tile-Spending").textContent).toBe("$440.00");
        expect(screen.getByText("Spending by day")).toBeTruthy();
        expect(screen.getAllByTestId("chart").length).toBeGreaterThanOrEqual(6);
    });
});
