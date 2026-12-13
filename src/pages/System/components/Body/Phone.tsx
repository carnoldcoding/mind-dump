// Body on a phone (spec R43). Each view keeps the desktop's state and writes
// and is laid out in a Split (PhoneSplit.tsx). The shared rows, squares and
// number field draw at thumb size inside PhoneSize.
import { useState } from "react";
import { PhoneBar, PhoneScreen } from "../../../../components/phone";
import { PlanPhone } from "./PlanTab";
import type { BodyTab } from "./PhoneSplit";
import { ProgressPhone } from "./ProgressTab";
import { PhoneSize } from "./size";
import { TodayPhone } from "./TodayTab";
import { useBodyData, waitingText } from "./useBody";

const VIEWS = { today: TodayPhone, plan: PlanPhone, progress: ProgressPhone };

export const BodyPhone = () => {
    const { data, loadError, ready, refresh } = useBodyData();
    const [tab, setTab] = useState<BodyTab>("today");

    if (!ready) {
        return (
            <PhoneScreen>
                <PhoneBar title="Body" />
                <div className="flex-1 flex items-center justify-center px-6 text-center">
                    <span className="text-label uppercase tracking-widest text-nier-text-dark/40">{waitingText(data, loadError)}</span>
                </div>
            </PhoneScreen>
        );
    }

    const View = VIEWS[tab];
    return (
        <PhoneSize.Provider value={true}>
            <View key={tab} tab={tab} onTab={setTab} data={ready} onChanged={refresh} />
        </PhoneSize.Provider>
    );
};
