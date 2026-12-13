import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';

export type SystemApp = 'library' | 'body' | 'mind' | 'finances';
export const SYSTEM_APPS: SystemApp[] = ['library', 'body', 'mind', 'finances'];

const PARAM = 'app';

/**
 * On a phone the open System app lives in the address, `/system?app=library`
 * (spec D6). Opening pushes a history entry, so the phone's back key returns
 * to System home instead of leaving System.
 */
export function useSystemApp() {
    const location = useLocation();
    const navigate = useNavigate();
    const value = new URLSearchParams(location.search).get(PARAM);
    const app = SYSTEM_APPS.includes(value as SystemApp) ? (value as SystemApp) : null;

    const open = useCallback((next: SystemApp) => {
        const params = new URLSearchParams(location.search);
        params.set(PARAM, next);
        navigate({ pathname: location.pathname, search: `?${params.toString()}` });
    }, [location.pathname, location.search, navigate]);

    return { app, open };
}
