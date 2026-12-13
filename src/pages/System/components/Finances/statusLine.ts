import { backend } from "../../../../api/backend";
import { formatCents, todayIso } from "./money";
import type { FinanceSummary } from "../../../../types/finances";

/** `<amount> unassigned`, the amount formatted as Finances formats money. */
export function formatStatusLine(summary: FinanceSummary): string {
    return `${formatCents(summary.unassigned)} unassigned`;
}

/**
 * The one line System home shows under Finances (spec R39). It makes the same read
 * the app makes. A failed read throws, and the tile shows no line (spec D12).
 */
export async function financesStatusLine(): Promise<string | null> {
    const data = await backend.getFinances(todayIso());
    return formatStatusLine(data.summary);
}
