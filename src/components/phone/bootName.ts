/** The page name boot decodes, from the address. */
export const bootName = (pathname: string): string => {
    const first = pathname.split('/').filter(Boolean)[0];
    return (first ?? 'current').toUpperCase();
};
