// Body on a phone (spec R4x). Placeholder: the desktop window inside the phone frame.
import BodyWindow from '.';
import { PhoneBar, PhoneScreen } from '../../../../components/phone';

export const BodyPhone = () => (
    <PhoneScreen>
        <PhoneBar title="Body" />
        <div className="flex-1 min-h-0 flex flex-col p-2"><BodyWindow /></div>
    </PhoneScreen>
);
