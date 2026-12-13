// Teach on a phone (spec R44): the conversation at full width, under a status
// strip that holds what the desktop Minimap and Landscape columns hold.
import { useEffect, useRef, useState } from "react";
import { useMindGraph } from "../../../../../store/mind";
import type { Turn } from "../../../../../store/mindSession";
import { levelForLogos } from "../../../../../utils/mindLevel";
import { useRevealSignal } from "../../../../../hooks/useRevealSignal";
import { useRevealTimeline } from "../../../../../hooks/useRevealTimeline";
import { cascade, decode, fade, growth, stepIn } from "../../../../../utils/motion";
import { Dots } from "../../../../../components/phone";
import { BOSS_EVERY, ago, disciplineOf, isDue, landscapeFigures, newDisciplineValue, questGlyph } from "../model";
import { readResult, type Milestone } from "../Teach/readResult";
import { useLastActive, type useTeach } from "../Teach/useTeach";

type Teach = ReturnType<typeof useTeach>;

const Eyebrow = ({ children }: { children: React.ReactNode }) => (
    <p className="text-eyebrow uppercase tracking-widest text-nier-text-dark/60">{children}</p>
);

/** The 40 px strip: the active discipline at a glance; a tap lists what is open and the Landscape figures. */
const StatusStrip = ({ disciplineId }: { disciplineId: string | null }) => {
    const { quests, disciplines } = useMindGraph();
    const lastActive = useLastActive();
    const [open, setOpen] = useState(false);
    const scope = useRef<HTMLDivElement>(null);
    useRevealTimeline(open, (tl) => { stepIn(tl, "[data-strip-more]"); }, scope, [open]);

    const disc = disciplines.find(d => d._id === disciplineId) ?? null;
    const nodes = disc ? quests.filter(q => disciplineOf(q) === disc._id) : [];
    const sinceBoss = disc?.questsSinceBoss ?? 0;
    const f = landscapeFigures(quests, disciplines);

    return (
        <div ref={scope} className="flex-shrink-0 border-b border-nier-dark/25 bg-nier-100-lighter/50">
            <button type="button" onClick={() => setOpen(o => !o)} aria-expanded={open}
                aria-label={open ? "Hide the Landscape" : "Show the Landscape"}
                className="w-full flex items-center gap-2 px-3 h-10 text-label uppercase tracking-widest text-left active:bg-nier-150/60">
                {disc ? (
                    <>
                        <b className="flex-shrink-0 truncate max-w-[35%]">{disc.title || disc.slug}</b>
                        <span className="flex-shrink-0">L{levelForLogos(disc.logos)}</span>
                        <span className="min-w-0 overflow-hidden whitespace-nowrap tracking-[0.2em]">
                            {nodes.map(q => {
                                const g = questGlyph(q);
                                return <span key={q._id} className={g.dim ? "opacity-40" : ""}>{g.mark}{isDue(q) && "▸"}</span>;
                            })}
                        </span>
                        <span className="ml-auto flex-shrink-0" aria-label={`Boss Phase ${sinceBoss} of ${BOSS_EVERY}`}>
                            {Array.from({ length: BOSS_EVERY }).map((_, i) => <span key={i} className={i < sinceBoss ? "" : "opacity-30"}>◈</span>)}
                        </span>
                        <span className="flex-shrink-0 tabular-nums">{disc.logos} Λ</span>
                    </>
                ) : (
                    <span className="flex-1 truncate text-nier-text-dark/50">No active discipline</span>
                )}
                <span aria-hidden="true" className="flex-shrink-0 opacity-50">{open ? "▴" : "▾"}</span>
            </button>
            {open && (
                <div data-strip-more className="px-3 pb-3 flex flex-col gap-1 text-label max-h-[40dvh] overflow-y-auto">
                    <Eyebrow>In progress · {f.inProgress.length}</Eyebrow>
                    {f.inProgress.length === 0 && <p className="text-nier-text-dark/50">nothing open</p>}
                    {f.inProgress.map(q => (
                        <div key={q._id} className="flex justify-between gap-2">
                            <span className="truncate">◐ {q.title}</span>
                            <span className="tabular-nums flex-shrink-0">{q.streak}/3</span>
                        </div>
                    ))}
                    <div className="border-t border-nier-150 mt-1 pt-1 grid grid-cols-2 gap-x-4 gap-y-0.5">
                        <Dots k="Mastered" v={`${f.mastered}/${f.total}`} />
                        <Dots k="Disciplines" v={f.disciplines} />
                        <Dots k="Recalls due" v={f.due} />
                        <Dots k="New discipline" v={newDisciplineValue(f.room)} />
                        <Dots k="Last active" v={ago(lastActive)} />
                    </div>
                </div>
            )}
        </div>
    );
};

const UserTurn = ({ text }: { text: string }) => {
    const scope = useRef<HTMLDivElement>(null);
    useRevealTimeline(true, tl => fade(tl, "[data-fade]"), scope);
    return (
        <div ref={scope} className="flex justify-end">
            <p data-fade className="max-w-[85%] bg-nier-dark text-nier-text-light px-3 py-2 text-body whitespace-pre-wrap">{text}</p>
        </div>
    );
};

const AssistantTurn = ({ turn, active, busy, onAnswer }: {
    turn: Extract<Turn, { role: "assistant" }>; active: boolean; busy: boolean; onAnswer: (optionId: string, text: string) => void;
}) => {
    const clickable = active && !busy;
    const scope = useRef<HTMLDivElement>(null);
    const results = (turn.results || []).map(r => readResult(r)).filter(Boolean) as { line: string; milestone: Milestone }[];
    const milestone = results.map(r => r.milestone).find(Boolean) || null;

    // The same entrance as the desktop turn: prose fades, a milestone decodes and its Logos bar grows.
    useRevealTimeline(true, tl => {
        fade(tl, "[data-fade]");
        if (milestone && scope.current?.querySelector("[data-decode]")) decode(tl, "[data-decode]", milestone.label, "<0.1");
        if (scope.current?.querySelector("[data-logosbar]")) growth(tl, "[data-logosbar]", "<");
    }, scope, [turn.id]);

    return (
        <div ref={scope} className="flex flex-col gap-2">
            {turn.say && <p data-fade className="max-w-[92%] border-l-2 border-nier-dark pl-3 text-body whitespace-pre-wrap">{turn.say}</p>}
            {turn.question && (
                <div data-fade className="flex flex-col gap-1.5">
                    {turn.question.stem && <p className="text-label text-nier-text-dark/80">{turn.question.stem}</p>}
                    {turn.question.options.map(opt => (
                        <button key={opt.id} type="button" disabled={!clickable} onClick={() => onAnswer(opt.id, opt.text)}
                            className="flex items-center gap-3 min-h-11 px-3 py-1 text-left text-body border border-nier-dark active:bg-nier-dark active:text-nier-text-light disabled:border-nier-dark/40 disabled:text-nier-text-dark/40">
                            <span className="uppercase tracking-widest text-label">{opt.id}</span>{opt.text}
                        </button>
                    ))}
                </div>
            )}
            {results.length > 0 && (
                <div data-fade className="flex flex-col gap-0.5">
                    {results.map((r, i) => <p key={i} className="text-label uppercase tracking-widest">{r.line}</p>)}
                </div>
            )}
            {milestone && (
                <div className="flex flex-col gap-1">
                    <p data-decode className="text-heading uppercase tracking-[0.3em] tabular-nums">{milestone.label}</p>
                    {milestone.logos > 0 && <>
                        <span data-logosbar className="block w-24 h-1.5 bg-nier-dark" />
                        <span className="text-label">+{milestone.logos} Λ</span>
                    </>}
                </div>
            )}
        </div>
    );
};

/** A 44 px row, the shape every choice in the conversation takes. */
const Row = ({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) => (
    <button type="button" onClick={onClick} disabled={disabled}
        className="flex items-center min-h-11 px-3 text-left text-label border border-nier-dark active:bg-nier-dark active:text-nier-text-light disabled:opacity-35">
        {children}
    </button>
);

export const TeachPhone = ({ teach }: { teach: Teach }) => {
    const { turns, status, error, sessionId, answer, newSession, draft, setDraft, submit, continueLesson, busy, awaitingContinue, openers, activeDisciplineId } = teach;
    const scrollRef = useRef<HTMLDivElement>(null);
    const scope = useRef<HTMLDivElement>(null);
    const revealed = useRevealSignal();
    useRevealTimeline(revealed, (tl) => { if (scope.current) cascade(tl, scope.current); }, scope);

    // Keep the newest turn in view.
    useEffect(() => {
        const el = scrollRef.current;
        if (el) el.scrollTop = el.scrollHeight;
    }, [turns.length, status]);

    const lastAssistantId = [...turns].reverse().find(t => t.role === "assistant")?.id;

    return (
        <div ref={scope} className="flex-1 min-h-0 flex flex-col">
            <StatusStrip disciplineId={activeDisciplineId} />
            <div ref={scrollRef} data-reveal-own className="flex-1 min-h-0 overflow-y-auto px-3 py-3 flex flex-col gap-4">
                {status === "error" && <p className="text-label text-nier-text-dark/70 whitespace-pre-wrap">{error || "Couldn't reach the teaching API."}</p>}
                {turns.length === 0 && status === "ready" && (
                    <div className="flex flex-col gap-1.5">
                        <p className="text-label text-nier-text-dark/80">What should we focus on?</p>
                        {openers.map(o => <Row key={o.key} onClick={o.onSelect} disabled={busy}>{o.label}</Row>)}
                    </div>
                )}
                {turns.map(t => t.role === "user"
                    ? <UserTurn key={t.id} text={t.text} />
                    : <AssistantTurn key={t.id} turn={t} active={t.id === lastAssistantId} busy={busy} onAnswer={answer} />)}
                {busy && <p className="text-label uppercase tracking-widest text-nier-text-dark/50">computing…</p>}
                {awaitingContinue && <Row onClick={continueLesson}><span className="uppercase tracking-widest">Continue ▸</span></Row>}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); submit(draft); }}
                className="flex gap-1.5 p-2 border-t-2 border-nier-dark flex-shrink-0 bg-nier-100">
                <button type="button" onClick={() => newSession()} disabled={busy} aria-label="New session" title="New session"
                    className="w-11 h-11 flex-shrink-0 text-title border border-nier-150 active:bg-nier-dark active:text-nier-text-light disabled:opacity-35">+</button>
                <input value={draft} onChange={e => setDraft(e.target.value)} disabled={busy || !sessionId}
                    placeholder="Answer, or ask…" aria-label="Answer, or ask"
                    className="flex-1 min-w-0 h-11 px-2 text-body bg-nier-100-lighter border border-nier-150 outline-none focus:border-nier-dark placeholder:text-nier-text-dark/40" />
                <button type="submit" disabled={busy || !draft.trim()}
                    className="h-11 px-4 flex-shrink-0 bg-nier-dark text-nier-text-light text-label uppercase tracking-widest disabled:opacity-35">Send</button>
            </form>
        </div>
    );
};
