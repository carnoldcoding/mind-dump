// Mind on a phone (spec R4x). Placeholder: the desktop window inside the phone frame.
import MindWindow from '.';
import { PhoneBar, PhoneScreen } from '../../../../components/phone';

export const MindPhone = () => (
    <PhoneScreen>
        <PhoneBar title="Mind" />
        <div className="flex-1 min-h-0 flex flex-col p-2"><MindWindow /></div>
    </PhoneScreen>
);
