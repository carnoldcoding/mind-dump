import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useIsPhone } from './useIsPhone';

const setWidth = (width: number) => {
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
};

describe('useIsPhone', () => {
    afterEach(() => setWidth(1024));

    it('is a phone under 768 px', () => {
        setWidth(767);
        expect(renderHook(() => useIsPhone()).result.current).toBe(true);
    });

    it('is not a phone at 768 px', () => {
        setWidth(768);
        expect(renderHook(() => useIsPhone()).result.current).toBe(false);
    });

    it('follows a resize', () => {
        setWidth(1024);
        const { result } = renderHook(() => useIsPhone());
        expect(result.current).toBe(false);
        act(() => {
            setWidth(390);
            window.dispatchEvent(new Event('resize'));
        });
        expect(result.current).toBe(true);
    });
});
