// Single seam to the mind-dump-backend Express API. Every request the app
// makes — URL construction, JSON parsing, error shape — goes through here
// instead of being rebuilt at each call site.
import config from "../config";
import type { AudioTrack, Screenshot } from "../types";
import type { Review } from "../store/reviews";
import type { MindQuest, MindDiscipline, MindEvent, MindSession, MindTurn } from "../types/mind";
import type { AssignmentInput, FinanceData, ScheduleInput, Target, TransactionInput } from "../types/finances";
import type { BodyData, Movement, MovementInput, Phase, RoutineItem, Session, SetValues, Slot, WorkoutKey } from "../types/body";

type Params = Record<string, string | undefined>;

/**
 * One candidate from a metadata provider, already mapped onto the fields a
 * Review carries — the backend translates each provider's vocabulary, so
 * nothing here knows IGDB from TMDB.
 */
export type MetadataCandidate = {
    sourceId: string | null;
    title: string | null;
    /** Canonical ISO, or a bare year where that is all the source knows. */
    release_date: string | null;
    creator: string | null;
    genres: string[];
    platforms: string[];
    description: string | null;
    /** The provider's own URL — not ours until a cover is stored. */
    image: string | null;
};

function buildUrl(path: string, params?: Params, base: string = config.apiUri): string {
    const url = new URL(path, base);
    if (params) {
        for (const [key, value] of Object.entries(params)) {
            if (value !== undefined) url.searchParams.set(key, value);
        }
    }
    return url.toString();
}

async function request<T>(
    path: string,
    init: RequestInit & { params?: Params; base?: string } = {}
): Promise<T> {
    const { params, base, headers, ...rest } = init;
    const finalHeaders: Record<string, string> = { ...(headers as Record<string, string> | undefined) };
    if (rest.body && !finalHeaders["Content-Type"]) finalHeaders["Content-Type"] = "application/json";

    const res = await fetch(buildUrl(path, params, base), { ...rest, headers: finalHeaders });
    if (!res.ok) {
        // Include the backend's own message/error when it sent one, so callers can
        // show why a request failed instead of a bare status.
        let detail = "";
        try { const body = await res.json(); detail = body?.message || body?.error || ""; } catch { /* non-JSON body */ }
        throw new Error(`${rest.method ?? "GET"} ${path} failed (${res.status})${detail ? `: ${detail}` : ""}`);
    }
    if (res.status === 204) return undefined as T;
    return res.json() as Promise<T>;
}

// Gated routes (everything but public reads) are nginx-gated to the
// Tailscale tailnet, so they go through the server's tailnet-only hostname
// instead of the public one — see config.ts / ADR-0001.
const gated = { base: config.trustedApiUri };

export const backend = {
    // ── Trusted device ───────────────────────────────────────────────
    probeTrustedDevice: () =>
        fetch(buildUrl("/api/system/probe", undefined, config.trustedApiUri)).then(res => res.ok),

    // ── Reviews ───────────────────────────────────────────────────────
    getReviews: (params?: { type?: string; slug?: string; title?: string }) =>
        request<Review[]>("/api/posts", { params }),
    getCreators: (type: string) => request<string[]>("/api/posts/get_creators", { params: { type } }),
    saveReview: (payload: Record<string, unknown>, isUpdate: boolean) =>
        // add_post answers with the id it inserted; update_post with nothing the app reads.
        request<{ id?: string | number } | null>(isUpdate ? "/api/posts/update_post" : "/api/posts/add_post", {
            ...gated,
            method: "POST",
            body: JSON.stringify(payload),
        }),
    deleteReview: (slug: string) =>
        request<unknown>("/api/posts/remove_post", { ...gated, method: "POST", body: JSON.stringify({ slug }) }),

    // ── Metadata lookup ───────────────────────────────────────────────
    // Gated: these spend quota against third-party APIs and write to our own
    // storage, so nothing public reaches them.
    searchMetadata: (type: string, query: string) =>
        request<{ results: MetadataCandidate[] }>("/api/metadata/search", {
            ...gated,
            params: { type, q: query },
        }),
    // The full record for one chosen candidate. IGDB and TMDB return thin
    // search results — no developers, no director, no genre names — so this is
    // where most of what a lookup is for actually arrives.
    metadataDetails: (type: string, id: string) =>
        request<{ result: MetadataCandidate | null }>("/api/metadata/details", {
            ...gated,
            params: { type, id },
        }),
    /** Copies a provider's cover onto our own storage, returning our URL. */
    storeCover: (url: string) =>
        request<{ url: string }>("/api/metadata/cover", {
            ...gated,
            method: "POST",
            body: JSON.stringify({ url }),
        }),

    // ── Body ──────────────────────────────────────────────────────────
    // `today` is the browser's date: the server runs in UTC, and "what is
    // due today" is the user's day, not the server's.
    getBody: (today: string) => request<BodyData>("/api/body", { ...gated, params: { today } }),
    addBodyMovement: (payload: MovementInput) => bodyPost<Movement>("/movements/add", payload),
    updateBodyMovement: (id: string, payload: Partial<MovementInput>) => bodyPost<Movement>("/movements/update", { id, ...payload }),
    removeBodyMovement: (id: string) => bodyPost("/movements/remove", { id }),
    updateBodyWorkout: (key: WorkoutKey, payload: { weekday?: number; slots?: Slot[] }) =>
        bodyPost("/plan/update_workout", { key, ...payload }),
    updateBodyRoutine: (items: RoutineItem[]) => bodyPost("/plan/update_routine", { items }),
    updateBodyPhase: (phase: Phase) => bodyPost("/plan/update_phase", phase),
    startBodySession: (date: string, workoutKey: WorkoutKey) => bodyPost<Session>("/sessions/start", { date, workoutKey }),
    removeBodySession: (id: string) => bodyPost("/sessions/remove", { id }),
    addBodySet: (id: string, movementId: string, values: SetValues) => bodyPost<Session>("/sessions/add_set", { id, movementId, ...values }),
    updateBodySet: (id: string, setId: string, values: SetValues) => bodyPost<Session>("/sessions/update_set", { id, setId, ...values }),
    removeBodySet: (id: string, setId: string) => bodyPost<Session>("/sessions/remove_set", { id, setId }),
    skipBodyMovement: (id: string, movementId: string, skipped: boolean) => bodyPost<Session>("/sessions/skip", { id, movementId, skipped }),
    checkBodyRoutine: (date: string, done: boolean) => bodyPost("/routine/check", { date, done }),
    setBodyWeighIn: (date: string, lb: number) => bodyPost("/weighins/set", { date, lb }),
    removeBodyWeighIn: (date: string) => bodyPost("/weighins/remove", { date }),

    // ── Audio ─────────────────────────────────────────────────────────
    getAudioTracks: (postId: string) => request<AudioTrack[]>("/api/audio", { params: { post_id: postId } }),
    deleteAudioTrack: (id: string) => request<unknown>(`/api/audio/${id}`, { ...gated, method: "DELETE" }),

    // ── Images ────────────────────────────────────────────────────────
    getImages: (postId: string, type = "screenshot") =>
        request<Screenshot[]>("/api/images", { params: { post_id: postId, type } }),
    deleteImage: (id: string) => request<unknown>(`/api/images/${id}`, { ...gated, method: "DELETE" }),

    // Raw URL for the XHR-based upload flows (need progress events, so they
    // can't go through fetch-based `request`). Both callers (audio/image
    // upload) are gated routes.
    uploadUrl: (path: string) => buildUrl(path, undefined, config.trustedApiUri),

    // ── Mind (learning) ───────────────────────────────────────────────
    // All gated: the learning feature is private (System-only), and the
    // teaching turn spends against the Anthropic API. See spec §2.
    getMindGraph: () =>
        request<{ quests: MindQuest[]; disciplines: MindDiscipline[] }>("/api/mind/graph", gated),
    getMindDue: () => request<MindQuest[]>("/api/mind/due", gated),
    getMindEvents: (params?: { since?: string; until?: string; quest?: string }) =>
        request<MindEvent[]>("/api/mind/events", { ...gated, params }),
    createMindSession: (payload: Record<string, unknown> = {}) =>
        request<MindSession>("/api/mind/sessions", { ...gated, method: "POST", body: JSON.stringify(payload) }),
    getMindSession: (id: string) => request<MindSession>(`/api/mind/sessions/${id}`, gated),
    sendMindMessage: (id: string, userMessage: string) =>
        request<MindTurn>(`/api/mind/sessions/${id}/messages`, {
            ...gated,
            method: "POST",
            body: JSON.stringify({ userMessage }),
        }),
    // Answer the pending MC question. The backend grades the click and records
    // the answer; the response is a normal teaching turn built on the result.
    answerMindQuestion: (id: string, optionId: string) =>
        request<MindTurn>(`/api/mind/sessions/${id}/answer`, {
            ...gated,
            method: "POST",
            body: JSON.stringify({ optionId }),
        }),
    endMindSession: (id: string, summary?: string) =>
        request<void>(`/api/mind/sessions/${id}/end`, { ...gated, method: "POST", body: JSON.stringify({ summary }) }),

    // ── Finances ──────────────────────────────────────────────────────
    // All gated. `today` is the browser's date: the server runs in UTC, and
    // the read also records any Scheduled transactions that have come due.
    getFinances: (today: string) => request<FinanceData>("/api/finances", { ...gated, params: { today } }),
    addFinanceTransaction: (payload: TransactionInput) => financePost("/transactions/add", payload),
    updateFinanceTransaction: (id: string, payload: TransactionInput) => financePost("/transactions/update", { id, ...payload }),
    removeFinanceTransaction: (id: string) => financePost("/transactions/remove", { id }),
    addFinanceAssignment: (payload: AssignmentInput) => financePost("/assignments/add", payload),
    updateFinanceAssignment: (id: string, payload: AssignmentInput) => financePost("/assignments/update", { id, ...payload }),
    removeFinanceAssignment: (id: string) => financePost("/assignments/remove", { id }),
    fundFinanceTargets: (today: string) => financePost("/assignments/fund_targets", { today }),
    addFinanceEnvelope: (payload: { name: string; target?: Target | null }) => financePost("/envelopes/add", payload),
    updateFinanceEnvelope: (id: string, payload: { name?: string; target?: Target | null; archived?: boolean }) =>
        financePost("/envelopes/update", { id, ...payload }),
    reorderFinanceEnvelopes: (ids: string[]) => financePost("/envelopes/reorder", { ids }),
    addFinanceSchedule: (payload: ScheduleInput, today: string) => financePost("/schedules/add", { ...payload, today }),
    updateFinanceSchedule: (id: string, payload: ScheduleInput, today: string) =>
        financePost("/schedules/update", { id, ...payload, today }),
    removeFinanceSchedule: (id: string) => financePost("/schedules/remove", { id }),
};

function bodyPost<T = unknown>(path: string, payload: unknown) {
    return request<T>(`/api/body${path}`, { ...gated, method: "POST", body: JSON.stringify(payload) });
}

function financePost(path: string, payload: unknown) {
    return request<unknown>(`/api/finances${path}`, { ...gated, method: "POST", body: JSON.stringify(payload) });
}
