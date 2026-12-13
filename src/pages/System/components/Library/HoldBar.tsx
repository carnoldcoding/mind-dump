import { useEffect, useRef, useState } from 'react';

/** The hold fills in 8 steps of 90 ms: 720 ms in all (R15). */
export const HOLD_STEPS = 8;
export const HOLD_STEP_MS = 90;

type Props = {
    label: string;
    onComplete: () => void;
    /** What the hint bar says while the pointer is over the bar. */
    onHint?: (text: string | null) => void;
    hint?: string;
};

/**
 * A stage move that needs a held press. Release before the end cancels and
 * empties the bar, so a stray tap never moves a stage.
 */
export const HoldBar = ({ label, onComplete, onHint, hint }: Props) => {
    const [step, setStep] = useState(0);
    const timer = useRef<ReturnType<typeof setInterval> | null>(null);
    const done = useRef(false);

    const stop = () => {
        if (timer.current) clearInterval(timer.current);
        timer.current = null;
        if (!done.current) setStep(0);
    };

    const start = () => {
        if (timer.current) return;
        done.current = false;
        let at = 0;
        timer.current = setInterval(() => {
            at += 1;
            setStep(at);
            if (at >= HOLD_STEPS) {
                done.current = true;
                if (timer.current) clearInterval(timer.current);
                timer.current = null;
                onComplete();
            }
        }, HOLD_STEP_MS);
    };

    useEffect(() => () => { if (timer.current) clearInterval(timer.current); }, []);

    return (
        <button
            type="button"
            aria-label={label}
            onPointerDown={start}
            onPointerUp={stop}
            onPointerLeave={() => { stop(); onHint?.(null); }}
            onPointerCancel={stop}
            onPointerEnter={() => onHint?.(hint ?? null)}
            onKeyDown={event => {
                if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) { event.preventDefault(); start(); }
            }}
            onKeyUp={event => { if (event.key === ' ' || event.key === 'Enter') stop(); }}
            onContextMenu={event => event.preventDefault()}
            className="relative h-11 w-full select-none touch-none border border-nier-dark bg-nier-100-lighter overflow-hidden text-label uppercase tracking-widest"
        >
            <span aria-hidden="true" className="absolute inset-y-0 left-0 bg-nier-dark" style={{ width: `${(step / HOLD_STEPS) * 100}%` }} />
            <span aria-hidden="true" className="absolute inset-0 flex">
                {Array.from({ length: HOLD_STEPS - 1 }, (_, i) => <span key={i} className="flex-1 border-r border-nier-dark/20" />)}
                <span className="flex-1" />
            </span>
            <span className={`relative ${step > HOLD_STEPS / 2 ? 'text-nier-text-light' : ''}`}>{label}</span>
        </button>
    );
};
