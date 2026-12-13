import { useLayoutEffect, useRef, type RefObject } from 'react';
import gsap from 'gsap';
import { animationsDisabled } from '../../utils/animations';
import { CARD_WIPE, cardDelay } from '../Now/phoneMotion';

/** Seconds and steps of a card's slide to its new place. */
export const FLIP_SLIDE = { duration: 0.36, steps: 6 };

/**
 * The stepped FLIP of a shelf: when `order` changes, each child marked
 * `data-flip-key` slides from where it was to where it is now in six hard
 * steps, and a card that was not there before wipes in. It reacts to changes
 * only. The first layout, and the first after `scope` changes (a new
 * Category), belong to the shelf's own entrance, so it only measures them.
 */
export const useStepFlip = (ref: RefObject<HTMLElement | null>, order: string, scope: string) => {
    const before = useRef(new Map<string, DOMRect>());
    const lastScope = useRef<string | null>(null);
    // True once this scope has laid out at least one card.
    const primed = useRef(false);

    useLayoutEffect(() => {
        const root = ref.current;
        if (!root) return;
        const cards = Array.from(root.querySelectorAll<HTMLElement>('[data-flip-key]'));
        if (lastScope.current !== scope) primed.current = false;
        const animate = primed.current && !animationsDisabled();
        const after = new Map<string, DOMRect>();

        cards.forEach((card, index) => {
            const key = card.dataset.flipKey ?? '';
            const rect = card.getBoundingClientRect();
            after.set(key, rect);
            if (!animate) return;
            const was = before.current.get(key);
            if (was) {
                const dx = was.left - rect.left;
                const dy = was.top - rect.top;
                if (dx || dy) {
                    gsap.fromTo(card, { x: dx, y: dy },
                        { x: 0, y: 0, duration: FLIP_SLIDE.duration, ease: `steps(${FLIP_SLIDE.steps})`, clearProps: 'transform', overwrite: 'auto' });
                }
            } else {
                gsap.fromTo(card, { clipPath: 'inset(0 100% 0 0)' }, {
                    clipPath: 'inset(0 0% 0 0)', duration: CARD_WIPE.duration, ease: `steps(${CARD_WIPE.steps})`,
                    delay: cardDelay(index), clearProps: 'clipPath', immediateRender: true,
                });
            }
        });

        before.current = after;
        lastScope.current = scope;
        if (cards.length > 0) primed.current = true;
    }, [ref, order, scope]);
};
