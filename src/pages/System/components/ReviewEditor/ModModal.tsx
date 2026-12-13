import { useState, useEffect, useRef } from "react";
import { TextField } from "../../../../components/common/TextField";
import { BigTextField } from "../../../../components/common/BigTextField";
import { Button } from "../../../../components/common/Button";
import { Modal } from "../../../../components/common/Modal";
import { useRevealTimeline } from "../../../../hooks/useRevealTimeline";
import { cascade } from "../../../../utils/motion";
import { useIsPhone } from "../../../../hooks/useIsPhone";
import { SheetButton } from "./SheetButton";

export type Mod = {
    name: string;
    author?: string;
    url?: string;
    notes?: string;
};

type Props = {
    /** Kept mounted while closing, so the exit has something to play over. */
    open: boolean;
    mod?: Mod;
    onSave: (mod: Mod) => void;
    onClose: () => void;
};

const ModModal = ({ open, mod, onSave, onClose }: Props) => {
    const phone = useIsPhone();
    const [name,   setName]   = useState(mod?.name   ?? "");
    const [author, setAuthor] = useState(mod?.author  ?? "");
    const [url,    setUrl]    = useState(mod?.url     ?? "");
    const [notes,  setNotes]  = useState(mod?.notes   ?? "");
    const [error,  setError]  = useState("");

    // Heavy editor cascade over Modal's surface wipe: title Decodes, fields
    // Domino, keyed on `open` so it replays each time the editor opens.
    // Modal Wipes the surface; the article's contents then Cascade so nothing
    // arrives un-animated (ADR-0012). Keyed on `open` and the title so it replays
    // each open and when Add/Edit flips.
    const modalTitle = mod ? "Edit Mod" : "Add Mod";
    const articleScope = useRef<HTMLElement>(null);
    useRevealTimeline(open, (tl) => {
        if (articleScope.current) cascade(tl, articleScope.current, 0.1);
    }, articleScope, [open, modalTitle]);

    useEffect(() => {
        const prev = document.body.style.overflow;
        return () => { document.body.style.overflow = prev; };
    }, []);

    const handleSave = () => {
        if (!name.trim()) { setError("Name is required"); return; }
        onSave({
            name:   name.trim(),
            author: author.trim() || undefined,
            url:    url.trim()    || undefined,
            notes:  notes.trim()  || undefined,
        });
    };

    const fields = (
        <>
            <TextField plain label="Mod Name" value={name}   onChange={setName} />
            <TextField plain label="Author"   value={author} onChange={setAuthor} />
            <TextField plain label="URL"      value={url}    onChange={setUrl} />
            <BigTextField plain label="Notes" value={notes}  onChange={setNotes} />

            {error && <p className="text-red-800 text-body">{error}</p>}
        </>
    );

    // On a phone, Modal draws a sheet: a title strip with ✕, a scrolling
    // body, and the actions pinned at the bottom.
    if (phone) return (
        <Modal open={open} onClose={onClose} dismissOnOutsidePress={false} label="Mod">
            <article ref={articleScope} className="bg-nier-100-lighter relative flex flex-col">
                <div className="h-10 bg-nier-150 flex items-center justify-between gap-2 pl-3 pr-1 flex-shrink-0">
                    <span data-modal-title className="text-nier-text-dark text-label uppercase tracking-widest truncate">
                        {modalTitle}
                    </span>
                    <button
                        type="button"
                        aria-label="Close"
                        onClick={onClose}
                        className="w-10 h-10 flex-shrink-0 flex items-center justify-center text-label active:bg-nier-dark/15"
                    >✕</button>
                </div>

                <div data-modal-body className="flex-1 min-h-0 overflow-y-auto px-3 pt-5 pb-3 flex flex-col gap-4">
                    {fields}
                </div>

                <div className="flex gap-1.5 p-2 border-t border-nier-150 flex-shrink-0">
                    <SheetButton className="flex-1" onClick={onClose}>Cancel</SheetButton>
                    <SheetButton primary className="flex-1" onClick={handleSave}>Save</SheetButton>
                </div>
            </article>
        </Modal>
    );

    return (
        <Modal open={open} onClose={onClose} dismissOnOutsidePress={false} label="Mod" backdropClassName="z-[120] flex items-center justify-center p-4">
                <article ref={articleScope} className="bg-nier-100-lighter relative">

                    <div className="h-10 bg-nier-150 flex items-center justify-between px-5">
                        <span data-modal-title className="text-nier-text-dark text-title uppercase tracking-wide">
                            {modalTitle}
                        </span>
                        <div onClick={onClose} className="text-title leading-none cursor-pointer hover:text-nier-dark transition-colors">×</div>
                    </div>

                    <div data-modal-body className="p-5 flex flex-col gap-4">
                        {fields}

                        <div className="flex justify-end gap-2 pt-1">
                            <Button type="secondary" label="Cancel" handleClick={onClose} />
                            <Button type="primary"   label="Save"   handleClick={handleSave} />
                        </div>
                    </div>
                </article>
        </Modal>
    );
};

export default ModModal;
