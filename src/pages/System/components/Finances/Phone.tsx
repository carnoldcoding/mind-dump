// Finances on a phone (spec R4x). Placeholder: the desktop window inside the phone frame.
import FinancesWindow from '.';
import { PhoneBar, PhoneScreen } from '../../../../components/phone';

export const FinancesPhone = () => (
    <PhoneScreen>
        <PhoneBar title="Finances" />
        <div className="flex-1 min-h-0 flex flex-col p-2"><FinancesWindow /></div>
    </PhoneScreen>
);
