import { backend } from "../../../../api/backend";
import { weekdayName } from "./text";
import { todayOf } from "./today";
import type { Ready } from "./today";
import { bodyToday } from "./useBody";
import type { BodyData } from "../../../../types/body";

/** 1 = Monday … 7 = Sunday, from an ISO date. Built from the parts, so no time zone moves the day. */
function isoWeekday(date: string): number {
    const [y, m, d] = date.split("-").map(Number);
    return ((new Date(y, m - 1, d).getDay() + 6) % 7) + 1;
}

/**
 * `<weekday> · <Workout due> · <done> / <total>` (spec R39). The count is the
 * rows of Today: the Weigh-in, the Stretches, and each Movement of the
 * Workout, done when it has its Sets or was skipped. On a rest day the Workout
 * is `Rest`, as Today names it, and the count is the Weigh-in and the
 * Stretches. With no Plan yet there is nothing to count: `<weekday> · No Plan`.
 */
export function formatBodyStatus(data: BodyData): string {
    if (!data.plan || !data.summary) return `${weekdayName(isoWeekday(data.today))} · No Plan`;
    const ready = data as Ready;
    const { workout, day } = todayOf(ready);
    const done = (day.weighed ? 1 : 0) + (day.stretched ? 1 : 0) + day.rows.filter(r => r.done).length;
    const total = 2 + day.rows.length;
    return `${weekdayName(ready.summary.today.weekday)} · ${workout?.name ?? "Rest"} · ${done} / ${total}`;
}

/**
 * The one line System home shows under Body (spec R39). It makes the same read
 * the app makes. A failed read throws, and the tile shows no line (spec D12).
 */
export async function bodyStatusLine(): Promise<string | null> {
    return formatBodyStatus(await backend.getBody(bodyToday()));
}
