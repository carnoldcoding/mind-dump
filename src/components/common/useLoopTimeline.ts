import { useSyncExternalStore, type RefObject } from 'react';
import { useGSAP } from '@gsap/react';
import { animationsDisabled, getMotionVersion, subscribeMotion } from '../../utils/animations';

/**
 * An ambient loop, such as a blinking cursor or a pulsing square, as GSAP
 * tweens rather than a CSS keyframe (spec D11).
 *
 * It builds only while motion is on, so with motion off the element rests
 * in its stylesheet state. It rebuilds when the motion seam changes, so the
 * dev chord and reduced motion reach it at once. Build with `repeat: -1`.
 */
export const useLoopTimeline = (build: () => void, scope: RefObject<HTMLElement | null>) => {
    const motionVersion = useSyncExternalStore(subscribeMotion, getMotionVersion, getMotionVersion);
    useGSAP(() => {
        if (animationsDisabled()) return;
        build();
    }, { scope, dependencies: [motionVersion], revertOnUpdate: true });
};
