import { useEffect, type RefObject } from 'react';
import gsap from 'gsap';
import { animationsDisabled } from '../utils/animations';

/**
 * A pulsing square: two steps, forever, while `on`. The end of the Library's
 * live lifecycle bar, and the selected node of Mind's graph on a phone.
 * `subject` restarts it on a new element, such as a new selection.
 */
export function usePulse(target: RefObject<Element | null>, on: boolean, subject?: unknown) {
    useEffect(() => {
        const el = target.current;
        if (!el || !on || animationsDisabled()) return;
        const tween = gsap.to(el, { opacity: 0.15, duration: 0.6, ease: 'steps(1)', repeat: -1, yoyo: true });
        return () => { tween.kill(); gsap.set(el, { clearProps: 'opacity' }); };
    }, [target, on, subject]);
}
