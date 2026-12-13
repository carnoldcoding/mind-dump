import type { ReactNode } from 'react';

type Props = {
    children: ReactNode;
    onClick: () => void;
    /** The dark key: the action the sheet exists for. */
    primary?: boolean;
    className?: string;
};

/** A 40 px key in a phone sheet's action area, sized for a thumb. */
export const SheetButton = ({ children, onClick, primary = false, className = '' }: Props) => (
    <button
        type="button"
        onClick={onClick}
        className={`px-3 h-10 text-label uppercase tracking-widest transition-colors duration-100 ${
            primary
                ? 'bg-nier-dark text-nier-text-light active:bg-nier-text-dark'
                : 'bg-nier-150/70 text-nier-text-dark active:bg-nier-150'
        } ${className}`}
    >
        {children}
    </button>
);
