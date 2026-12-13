import { act, renderHook } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { useSystemApp } from './useSystemApp';

const wrapper = ({ children }: { children: ReactNode }) => <MemoryRouter initialEntries={['/system']}>{children}</MemoryRouter>;

const useProbe = () => ({ ...useSystemApp(), location: useLocation(), navigate: useNavigate() });

describe('useSystemApp', () => {
    it('opens an app into the address', () => {
        const { result } = renderHook(useProbe, { wrapper });
        expect(result.current.app).toBeNull();
        act(() => result.current.open('library'));
        expect(result.current.location.search).toBe('?app=library');
        expect(result.current.app).toBe('library');
    });

    it('returns to System home on back', () => {
        const { result } = renderHook(useProbe, { wrapper });
        act(() => result.current.open('library'));
        act(() => { result.current.navigate(-1); });
        expect(result.current.app).toBeNull();
        expect(result.current.location.pathname).toBe('/system');
    });

    it('ignores an app it does not know', () => {
        const { result } = renderHook(useProbe, { wrapper: ({ children }) => <MemoryRouter initialEntries={['/system?app=nope']}>{children}</MemoryRouter> });
        expect(result.current.app).toBeNull();
    });
});
