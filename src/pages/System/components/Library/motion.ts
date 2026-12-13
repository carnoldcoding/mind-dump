// The Library's own motion, on GSAP so the motion switch and reduced motion
// reach it like every other surface (spec D11, ADR-0007).
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import gsap from 'gsap';
import { animationsDisabled } from '../../../../utils/animations';

/** A card slides to its new place in six steps (R13). */
export const FLIP_MOVE = { duration: 0.36, ease: 'steps(6)' };
/** A card new to the shelf wipes in, in six steps, staggered. */
export const FLIP_ENTER = { duration: 0.26, ease: 'steps(6)', stagger: 0.025 };

/**
 * The stepped FLIP. Before each paint it measures every `[data-k]` child
 * against where it was, then plays each card from its old place to its new
 * one. Cards that were not there before wipe in.
 */
export function useShelfFlip(scope: RefObject<HTMLElement | null>, order: string) {
    const last = useRef(new Map<string, DOMRect>());

    useLayoutEffect(() => {
        const root = scope.current;
        if (!root) return;
        const now = new Map<string, DOMRect>();
        const entering: HTMLElement[] = [];
        root.querySelectorAll<HTMLElement>('[data-k]').forEach(el => {
            const key = el.dataset.k!;
            const rect = el.getBoundingClientRect();
            now.set(key, rect);
            if (animationsDisabled()) return;
            const before = last.current.get(key);
            if (!before) {
                if (last.current.size) entering.push(el);
                return;
            }
            const dx = before.left - rect.left;
            const dy = before.top - rect.top;
            if (dx || dy) gsap.fromTo(el, { x: dx, y: dy }, { x: 0, y: 0, ...FLIP_MOVE, clearProps: 'transform' });
        });
        if (entering.length) {
            gsap.fromTo(entering.slice(0, 12), { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', ...FLIP_ENTER, clearProps: 'clipPath' });
        }
        last.current = now;
    }, [scope, order]);
}

/** The pulsing square at the end of the live lifecycle bar: two steps, forever. */
export function usePulse(target: RefObject<HTMLElement | null>, on: boolean) {
    useEffect(() => {
        const el = target.current;
        if (!el || !on || animationsDisabled()) return;
        const tween = gsap.to(el, { opacity: 0.15, duration: 0.6, ease: 'steps(1)', repeat: -1, yoyo: true });
        return () => { tween.kill(); gsap.set(el, { clearProps: 'opacity' }); };
    }, [target, on]);
}
