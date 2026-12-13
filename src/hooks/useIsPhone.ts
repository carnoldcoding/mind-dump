import { useEffect, useState } from 'react';

/** The widest viewport that is a phone, in px. From 768 px up (Tailwind `md`) the site keeps its desktop layout. */
export const PHONE_MAX_WIDTH = 767;

const QUERY = `(max-width: ${PHONE_MAX_WIDTH}px)`;

/**
 * Whether the viewport is a phone. The first render reads the width at once,
 * like Layout's breakpoint, so a phone never paints the desktop tree first.
 * jsdom has no matchMedia, so the width is the fallback.
 */
export const isPhoneNow = (): boolean => {
    if (typeof window === 'undefined') return false;
    if (typeof window.matchMedia === 'function') return window.matchMedia(QUERY).matches;
    return window.innerWidth <= PHONE_MAX_WIDTH;
};

/** True under 768 px. Follows a resize or a rotation. */
export const useIsPhone = (): boolean => {
    const [phone, setPhone] = useState(isPhoneNow);

    useEffect(() => {
        const update = () => setPhone(isPhoneNow());
        window.addEventListener('resize', update);
        const list = typeof window.matchMedia === 'function' ? window.matchMedia(QUERY) : null;
        list?.addEventListener?.('change', update);
        return () => {
            window.removeEventListener('resize', update);
            list?.removeEventListener?.('change', update);
        };
    }, []);

    return phone;
};
