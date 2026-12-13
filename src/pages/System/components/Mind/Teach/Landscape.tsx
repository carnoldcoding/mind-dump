import { useMindGraph } from "../../../../../store/mind";
import { ago, landscapeFigures, newDisciplineValue, OPEN_QUEST_CAP } from "../model";
import { useLastActive } from "./useTeach";

// The between-topics overview, shown in the right column when no discipline is
// active (the Minimap takes over once one is). A read-only snapshot of the whole
// landscape: what's in progress, how far along, and when you last worked.

const Row = ({ label, value, title }: { label: string; value: string; title?: string }) => (
    <div className="flex items-baseline justify-between gap-2" title={title}>
        <span className="text-eyebrow uppercase tracking-widest text-nier-text-dark/60">{label}</span>
        <span className="text-label text-nier-text-dark">{value}</span>
    </div>
);

const Landscape = () => {
    const { quests, disciplines } = useMindGraph();
    const lastActive = useLastActive();
    const { inProgress, mastered: masteredCount, due: dueCount, open: openUnmastered, room } = landscapeFigures(quests, disciplines);

    return (
        <div className="flex flex-col gap-3 p-3 border border-nier-150 bg-nier-100-lighter">
            <span className="text-eyebrow uppercase tracking-widest text-nier-text-dark font-semibold">Landscape</span>

            {/* in-progress quests */}
            <div className="flex flex-col gap-1">
                <span className="text-eyebrow uppercase tracking-widest text-nier-text-dark/60">In progress · {inProgress.length}</span>
                {inProgress.length === 0 && <span className="text-label text-nier-text-dark/50">nothing open</span>}
                {inProgress.map(q => (
                    <div key={q._id} className="flex items-baseline justify-between gap-2" title={`${q.domain}/${q.discipline}`}>
                        <span className="text-label text-nier-text-dark truncate">◐ {q.title}</span>
                        <span className="text-eyebrow uppercase tracking-widest text-nier-text-dark/60 flex-shrink-0">{q.streak}/3</span>
                    </div>
                ))}
            </div>

            <div className="flex flex-col gap-1 pt-1 border-t border-nier-dark/10">
                <Row label="Mastered" value={`${masteredCount}/${quests.length}`} />
                <Row label="Disciplines" value={String(disciplines.length)} />
                <Row label="Recalls due" value={String(dueCount)} />
                <Row
                    label="New discipline"
                    value={newDisciplineValue(room)}
                    title={room > 0
                        ? `${room} open-quest slot(s) free before the cap of ${OPEN_QUEST_CAP}.`
                        : `${openUnmastered} quests open (cap ${OPEN_QUEST_CAP}); a NEW discipline is blocked until you master some. New topics inside your existing disciplines are always allowed.`}
                />
                <Row label="Last active" value={ago(lastActive)} />
            </div>
        </div>
    );
};

export default Landscape;
