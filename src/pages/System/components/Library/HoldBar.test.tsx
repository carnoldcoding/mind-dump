import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HoldBar } from './HoldBar';

describe('HoldBar (R15, A2)', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => { cleanup(); vi.useRealTimers(); });

    const setup = () => {
        const onComplete = vi.fn();
        render(<HoldBar label="Hold to start" onComplete={onComplete} />);
        return { onComplete, bar: screen.getByRole('button', { name: /hold to start/i }) };
    };

    it('moves the stage once after 720 ms of hold', () => {
        const { onComplete, bar } = setup();
        fireEvent.pointerDown(bar);
        act(() => { vi.advanceTimersByTime(720); });
        expect(onComplete).toHaveBeenCalledTimes(1);
        act(() => { vi.advanceTimersByTime(2000); });
        expect(onComplete).toHaveBeenCalledTimes(1);
    });

    it('moves nothing when released at 630 ms', () => {
        const { onComplete, bar } = setup();
        fireEvent.pointerDown(bar);
        act(() => { vi.advanceTimersByTime(630); });
        fireEvent.pointerUp(bar);
        act(() => { vi.advanceTimersByTime(2000); });
        expect(onComplete).not.toHaveBeenCalled();
    });

    it('cancels when the pointer leaves the bar', () => {
        const { onComplete, bar } = setup();
        fireEvent.pointerDown(bar);
        act(() => { vi.advanceTimersByTime(400); });
        fireEvent.pointerLeave(bar);
        act(() => { vi.advanceTimersByTime(2000); });
        expect(onComplete).not.toHaveBeenCalled();
    });

    it('a tap never moves the stage', () => {
        const { onComplete, bar } = setup();
        fireEvent.click(bar);
        act(() => { vi.advanceTimersByTime(2000); });
        expect(onComplete).not.toHaveBeenCalled();
    });

    it('a held Space key works like a held press', () => {
        const { onComplete, bar } = setup();
        fireEvent.keyDown(bar, { key: ' ' });
        act(() => { vi.advanceTimersByTime(720); });
        expect(onComplete).toHaveBeenCalledTimes(1);
    });
});
