// Mind on a phone (spec R44). Teach and Map are the two modes, switched by the
// two keys in the bar. The screen is its own tree; the state and actions are
// the desktop window's, shared through useTeach and the Mind store.
import { useState } from "react";
import { BarKey, PhoneBar, PhoneScreen } from "../../../../components/phone";
import { useMindGraph } from "../../../../store/mind";
import { useTeach } from "./Teach/useTeach";
import { TeachPhone } from "./phone/TeachPhone";
import { MapPhone } from "./phone/MapPhone";

type View = "teach" | "map";

export const MindPhone = () => {
    const [view, setView] = useState<View>("teach");
    // Held here, so a draft and the session survive a trip to the Map.
    const teach = useTeach();
    const { disciplines } = useMindGraph();
    const active = disciplines.find(d => d._id === teach.activeDisciplineId);
    const sub = view === "map" ? "map" : active ? `session · ${active.title || active.slug}` : "session";

    return (
        <PhoneScreen>
            <PhoneBar
                title="Mind"
                sub={sub}
                right={<>
                    <BarKey label="Teach" on={view === "teach"} onClick={() => setView("teach")}><span aria-hidden="true" className="text-label">☰</span></BarKey>
                    <BarKey label="Map" on={view === "map"} onClick={() => setView("map")}><span aria-hidden="true" className="text-label">◎</span></BarKey>
                </>}
            />
            {view === "teach" ? <TeachPhone teach={teach} /> : <MapPhone />}
        </PhoneScreen>
    );
};
