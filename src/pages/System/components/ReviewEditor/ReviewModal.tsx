import { TextField } from "../../../../components/common/TextField"
import { SelectField } from "../../../../components/common/SelectField"
import { DateField } from "../../../../components/common/DateField"
import { MutliSelectField } from "../../../../components/common/MultiSelectField"
import { BigTextField } from "../../../../components/common/BigTextField"
import { ImageTextField } from "../../../../components/common/ImageTextField"
import { useState, useEffect, useRef } from "react"
import { Button } from "../../../../components/common/Button"
import { backend } from "../../../../api/backend"
import { useMediaUpload } from "./useMediaUpload"
import { NumTextField } from "../../../../components/common/NumTextField"
import { transformKeysToSnakeCase } from "../../../../utils/helpers"
import { datesForTransition } from "../../../../utils/lifecycle"
import { generateSlug } from "../../../../utils/slug"
import { toIsoDate } from "./migration"
import { gameGenres, gameGenreKinds, movieGenres, bookGenres, type GameGenreKind } from "../../../../utils/genres"
import { genresOfKind, withGenresOfKind } from "../../../../utils/genreKinds"
import { useRetained } from "../../../../hooks/useRetained"
import ModModal from "./ModModal"
import type { Mod } from "./ModModal"
import type { AudioTrack } from "../../../../types"
import type { Review as StoredReview } from "../../../../store/reviews"
import { SECTION_GLYPH, sectionsFor } from "../../../../utils/critique"
import AudioPlayer from "../../../ReviewDetail/AudioPlayer"
import { Modal } from "../../../../components/common/Modal"
import { TabBar } from "./TabBar"
import { FieldRow } from "./FieldRow"
import { DEFAULT_TAB, hintFor, resolveTab, tabsFor, type TabId } from "./tabs"
import { useRevealTimeline } from "../../../../hooks/useRevealTimeline"
import { cascade, stepIn } from "../../../../utils/motion"
import { Dossier } from "./Dossier"
import { useIsPhone } from "../../../../hooks/useIsPhone"
import { SheetButton } from "./SheetButton"

/** A game's Genres, one field per kind, in the order the editor shows them. */
const GAME_GENRE_FIELDS: { kind: GameGenreKind; hintKey: string; label: string }[] = [
    { kind: 'genre', hintKey: 'genres', label: 'Genre' },
    { kind: 'perspective', hintKey: 'perspectives', label: 'Perspective' },
    { kind: 'playMode', hintKey: 'playModes', label: 'Play mode' },
];

/** A Critique: one written section per name the Category uses (utils/critique). */
type Critique = Record<string, string>;
type Category = 'game' | 'cinema' | 'book';

/** The editor's form state. camelCase; the record it saves is snake_case. */
type Review = {
    title: string;
    slug: string;
    type: Category;
    creator: string;
    description: string;
    releaseDate: string;
    dateStarted: string;
    dateCompleted: string;
    genres: string[];
    review: Critique;
    rating: number;
    imagePath: string;
    status: string;
};

/** The stored fields the editor reads that the shared Review type leaves loose. */
type ReviewRecord = StoredReview & {
    description?: string;
    developers?: string[];
    director?: string;
    author?: string;
    review?: Critique;
    mods?: Mod[];
};

type SaveStatus = 'idle' | 'unsaved' | 'saving' | 'saved' | 'error';

/** The phone sheet's one scrolling body. On a desktop the children stand on their own. */

interface Arguments {
    isOpen: boolean;
    setIsOpen: (open: boolean) => void;
    onReviewAdded: () => void;
    editingReview?: StoredReview | null;
    /** The tab to open on. Applied on each open; defaults to Data. */
    initialTab?: TabId;
    /**
     * With initialTab 'critique', the section to open at: it scrolls into
     * view and its field takes focus. Applied on each open.
     */
    initialSection?: string;
}

/** Words in a Critique section, for the count beside its label. */
const wordCount = (text?: string) => (text?.trim() ? text.trim().split(/\s+/).length : 0);

const EMPTY_REVIEW: Partial<Review> = {
    title: '', slug: '', description: '', releaseDate: '', dateStarted: '', dateCompleted: '',
    creator: '', genres: [], review: {}, rating: 0, imagePath: '', status: '',
};

export const ReviewModal = ({ isOpen, setIsOpen, onReviewAdded, editingReview, initialTab, initialSection }: Arguments) => {
    const phone = useIsPhone();
    const [type, setType]               = useState<Category>('game');
    const [review, setReview]           = useState<Partial<Review>>(EMPTY_REVIEW);
    const [creatorList, setCreatorList] = useState<string[]>([]);
    const [saveStatus, setSaveStatus]   = useState<SaveStatus>('idle');
    const [slugManual, setSlugManual]   = useState(false);
    const [deleteStage, setDeleteStage] = useState<'idle' | 'confirm'>('idle');
    const [deleteInput, setDeleteInput] = useState('');
    const [deleteError, setDeleteError] = useState('');
    const [mods, setMods]               = useState<Mod[]>([]);
    const [modModal, setModModal]       = useState<{ mod?: Mod; index?: number } | null>(null);
    const shownModModal                 = useRetained(modModal);
    const [tracks, setTracks]           = useState<AudioTrack[]>([]);
    const [uploadFile, setUploadFile]   = useState<File | null>(null);
    const [uploadTitle, setUploadTitle] = useState('');
    const audioUpload = useMediaUpload('/api/audio/upload');
    const fileInputRef = useRef<HTMLInputElement>(null);

    // ── Sections ─────────────────────────────────────────────────────
    // What the reader asked for, which is not always what is showing: a
    // Category change can take a tab away underneath them. resolveTab decides.
    const [chosenTab, setChosenTab] = useState<TabId>(DEFAULT_TAB);
    const [hoveredTab, setHoveredTab] = useState<TabId | undefined>(undefined);
    const [focusedField, setFocusedField] = useState<string | null>(null);

    // Read when the modal opens, not watched: a change while open must not
    // refill the form or move the reader.
    const initialTabRef = useRef(initialTab);
    const initialSectionRef = useRef(initialSection);
    initialTabRef.current = initialTab;
    initialSectionRef.current = initialSection;
    /** The Critique section still to focus, once its field is on screen. */
    const pendingSection = useRef<string | null>(null);
    /** Counts the Dossier's section presses, so a press on the open tab still focuses. */
    const [sectionAsks, setSectionAsks] = useState(0);
    /** What the Dossier's pointer is over, for the hint line. */
    const [dossierHint, setDossierHint] = useState<string | null>(null);

    /**
     * The id of a Review this modal created, so Media stops being dead on a
     * newly captured one. Autosave writes the record within seconds; without
     * keeping what the write returned there is nothing to file an upload
     * under, and the tab stayed unavailable for the whole session.
     */
    const [createdId, setCreatedId] = useState<string | null>(null);

    const [images, setImages]               = useState<{ _id: string; url: string; title?: string }[]>([]);
    const [imgFiles, setImgFiles]           = useState<File[]>([]);
    const [imgTitle, setImgTitle]           = useState('');
    const imageUpload = useMediaUpload('/api/images/upload');
    const imgFileInputRef = useRef<HTMLInputElement>(null);

    // Refs for values needed inside timer callbacks (avoids stale closures)
    const reviewRef        = useRef(review);
    const typeRef          = useRef(type);
    const modsRef          = useRef(mods);
    const editingReviewRef = useRef(editingReview);
    const isNewlySaved     = useRef(false);
    const autosaveTimer    = useRef<ReturnType<typeof setTimeout> | null>(null);

    reviewRef.current        = review;
    typeRef.current          = type;
    modsRef.current          = mods;
    editingReviewRef.current = editingReview;

    // Scroll lock is the shared overlay contract's job now (Modal calls
    // useScrollLock), so the ad-hoc body-overflow toggle that used to live
    // here is gone — it locked the body, which no longer scrolls anyway.

    /**
     * Whether the reader has changed anything since this open. Autosave waits
     * for it: filling the form is itself a change to `review`, and autosave
     * used to answer it by writing back whatever the form was filled with.
     * That form is filled from the collection, which is fetched once per page
     * session — so a tab opened before the Review was edited on another device
     * wrote the old copy over the new one, a few seconds after merely opening.
     */
    const edited = useRef(false);

    // The editor's state is camelCase; the record is snake_case.
    const fillFrom = (stored: StoredReview) => {
        const record = stored as ReviewRecord;
        setReview({
            title:         record.title         || '',
            slug:          record.slug          || '',
            description:   record.description   || '',
            // The control is a native <input type="date">, which only
            // understands ISO and renders blank for anything else — so a
            // US-format release date showed as empty and silently cleared
            // itself on the next save. Stored release dates are a mix of
            // both formats; converting on the way in means editing one
            // leaves it canonical.
            releaseDate:   toIsoDate(record.release_date || '') || '',
            dateStarted:   record.date_started   || '',
            dateCompleted: record.date_completed || '',
            creator:       record.creator || record.developers?.[0] || record.director || record.author || '',
            genres:        record.genres        || [],
            review:        record.review        || {},
            rating:        record.rating        || 0,
            imagePath:     record.image_path    || '',
            status:        record.status        || '',
        });
        setType((record.type || 'game') as Category);
        setMods(record.mods ?? []);
    };

    // ── Load / reset when modal opens or editing target changes ─────
    useEffect(() => {
        if (!isOpen) return;
        edited.current = false;
        let current = true;

        if (editingReview) {
            // The collection's copy shows at once; the stored record replaces
            // it when it lands, unless the reader has already started typing.
            fillFrom(editingReview);
            backend.getReviews({ slug: editingReview.slug })
                .then(found => {
                    if (current && found?.[0] && !edited.current) fillFrom(found[0]);
                })
                .catch(() => { /* keep the collection's copy */ });
            setSlugManual(true);     // existing slug — don't auto-override
            fetchTracks(editingReview._id);
            fetchImages(editingReview._id);
        } else {
            setReview(EMPTY_REVIEW);
            setType('game');
            setMods([]);
            setTracks([]);
            setUploadFile(null);
            setUploadTitle('');
            setImages([]);
            setImgFiles([]);
            setImgTitle('');
            setSlugManual(false);
            isNewlySaved.current = false;
            setCreatedId(null);
        }

        // Every open starts on the tab the caller asks for, or Data. Where the
        // last Review was left says nothing about this one.
        setChosenTab(initialTabRef.current ?? DEFAULT_TAB);
        pendingSection.current = initialTabRef.current === 'critique' ? initialSectionRef.current ?? null : null;
        setFocusedField(null);
        setSaveStatus('idle');
        return () => { current = false; };
    }, [editingReview, isOpen]);

    const genreOptions = type === 'game' ? gameGenres : type === 'cinema' ? movieGenres : bookGenres;

    // ── Fetch creators when type changes ─────────────────────────────
    useEffect(() => {
        backend.getCreators(type).then(setCreatorList).catch(() => { /* silently ignore */ });
    }, [type]);

    // ── Autosave: 2.5s after last change ────────────────────────────
    useEffect(() => {
        if (!isOpen || !edited.current || !review.title?.trim() || !review.slug?.trim()) return;

        setSaveStatus('unsaved');

        if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
        autosaveTimer.current = setTimeout(() => {
            const isUpdate = !!editingReviewRef.current || isNewlySaved.current;
            performSave(reviewRef.current, typeRef.current, isUpdate, false);
        }, 2500);

        return () => {
            if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
        };
    }, [review, type, isOpen]);

    // ── Core save function ───────────────────────────────────────────
    const performSave = async (
        currentReview: Partial<Review>,
        currentType: string,
        isUpdate: boolean,
        closeAfter: boolean,
    ) => {
        const parsed = transformKeysToSnakeCase(currentReview);

        setSaveStatus('saving');

        try {
            const written = await backend.saveReview(
                { ...parsed, type: currentType, mods: modsRef.current },
                isUpdate,
            );
            setSaveStatus('saved');
            isNewlySaved.current = true;
            // add_post answers with the id it inserted. Keeping it is what
            // lets Media open on a Review this modal has only just created —
            // uploads are filed under it, and until now the response was
            // dropped and the tab stayed shut until a reopen.
            if (!isUpdate && written?.id) setCreatedId(String(written.id));
            if (closeAfter) {
                onReviewAdded();
                resetAndClose();
            } else {
                setTimeout(() => setSaveStatus(s => s === 'saved' ? 'idle' : s), 2500);
            }
        } catch {
            setSaveStatus('error');
        }
    };

    const resetAndClose = () => {
        setReview(EMPTY_REVIEW);
        setType('game');
        setMods([]);
        setModModal(null);
        setSlugManual(false);
        isNewlySaved.current = false;
        setSaveStatus('idle');
        setDeleteStage('idle');
        setDeleteInput('');
        setDeleteError('');
        setIsOpen(false);
    };

    const handleDelete = async () => {
        if (deleteInput !== editingReview?.slug) {
            setDeleteError('Incorrect keyword');
            return;
        }
        try {
            await backend.deleteReview(editingReview.slug);
            onReviewAdded();
            resetAndClose();
        } catch {
            setDeleteError('Delete failed');
        }
    };

    // Close: flush unsaved changes first, then refresh list
    const handleClose = async () => {
        if (autosaveTimer.current) clearTimeout(autosaveTimer.current);

        if (saveStatus === 'unsaved' && review.title?.trim() && review.slug?.trim()) {
            const isUpdate = !!editingReview || isNewlySaved.current;
            await performSave(review, type, isUpdate, false);
        }

        onReviewAdded();
        resetAndClose();
    };

    const handleSave = () => {
        if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
        const isUpdate = !!editingReview || isNewlySaved.current;
        performSave(review, type, isUpdate, true);
    };

    // ── Field handlers ───────────────────────────────────────────────
    const handleFieldChange = (field: string, value: string | number | string[]) => {
        edited.current = true;
        const previousStatus = review.status;

        if (sectionsFor(type).includes(field)) {
            setReview(prev => ({
                ...prev,
                review: { ...prev.review, [field]: value as string },
            }));
            return;
        }

        // Auto-generate slug from title (until user edits slug manually)
        if (field === 'title' && !slugManual) {
            setReview(prev => ({ ...prev, title: value as string, slug: generateSlug(value as string) }));
            return;
        }

        // A Status change stamps a date. The rule lives in one place because
        // the Backlog's status control applies it too, and it used to be
        // written out at both.
        if (field === 'status') {
            const stamped = datesForTransition(previousStatus, value as string);
            setReview(prev => ({
                ...prev,
                status: value as string,
                // The editor's state is camelCase; the record is snake_case.
                // Keyed on the field's PRESENCE, not its truth: un-starting
                // returns date_started: '' to clear it, and a truthiness guard
                // would silently drop that empty-string clear.
                ...('date_started' in stamped ? { dateStarted: stamped.date_started } : {}),
                ...('date_completed' in stamped ? { dateCompleted: stamped.date_completed } : {}),
            }));
            return;
        }

        setReview(prev => ({ ...prev, [field]: value }));
    };

    const handleSlugChange = (value: string) => {
        edited.current = true;
        setSlugManual(true);
        setReview(prev => ({ ...prev, slug: value }));
    };

    const handleTypeChange = (newType: string) => {
        const t = newType as Category;
        edited.current = true;
        setType(t);
        const reviewDefaults: Record<Category, Critique> = {
            game:   { story: '', gameplay: '', graphics: '', sound: '' },
            cinema: { story: '', cinematography: '', casting: '', sound: '' },
            book:   { story: '', world: '', characters: '', writing: '' },
        };
        setReview(prev => ({
            title: prev.title, slug: prev.slug, description: prev.description,
            creator: prev.creator, releaseDate: prev.releaseDate,
            rating: prev.rating, status: prev.status, imagePath: prev.imagePath,
            genres: prev.genres, dateStarted: prev.dateStarted, dateCompleted: prev.dateCompleted,
            review: reviewDefaults[t],
        } as Partial<Review>));
    };

    // ── Audio track helpers ──────────────────────────────────────────
    const fetchTracks = async (postId: string) => {
        backend.getAudioTracks(postId).then(setTracks).catch(() => { /* network error */ });
    };

    const handleAudioUpload = async () => {
        if (!uploadFile || !reviewId) return;
        const file  = uploadFile;
        const title = uploadTitle || file.name.replace(/\.[^.]+$/, '');

        const ok = await audioUpload.upload([file], () => {
            const form = new FormData();
            form.append('file', file);
            form.append('post_id', reviewId);
            form.append('title', title);
            return form;
        });

        if (ok) {
            setUploadFile(null);
            setUploadTitle('');
            if (fileInputRef.current) fileInputRef.current.value = '';
            fetchTracks(reviewId);
        }
    };

    const handleAudioDelete = async (trackId: string) => {
        try {
            await backend.deleteAudioTrack(trackId);
            setTracks(prev => prev.filter(t => t._id !== trackId));
        } catch { /* network error */ }
    };

    // ── Image helpers ────────────────────────────────────────────────
    const fetchImages = async (postId: string) => {
        backend.getImages(postId, 'screenshot').then(setImages).catch(() => { /* network error */ });
    };

    const handleImageUpload = async () => {
        if (!imgFiles.length || !reviewId) return;
        const total = imgFiles.length;

        await imageUpload.upload(imgFiles, file => {
            const form = new FormData();
            form.append('file', file);
            form.append('post_id', reviewId);
            form.append('type', 'screenshot');
            form.append('title', (total === 1 && imgTitle) ? imgTitle : file.name.replace(/\.[^.]+$/, ''));
            return form;
        });

        setImgFiles([]);
        setImgTitle('');
        if (imgFileInputRef.current) imgFileInputRef.current.value = '';
        fetchImages(reviewId);
    };

    const handleImageDelete = async (imageId: string) => {
        try {
            await backend.deleteImage(imageId);
            setImages(prev => prev.filter(img => img._id !== imageId));
        } catch { /* network error */ }
    };

    // ── What is showing ──────────────────────────────────────────────
    // Either the Review we were handed, or the one we have since written.
    const reviewId: string | null = editingReview?._id ?? createdId;
    const tabs = tabsFor({ type, saved: !!reviewId });
    const activeTab = resolveTab(chosenTab, tabs);
    const hint = dossierHint ?? hintFor({ field: focusedField, tab: activeTab, tabs, hovered: hoveredTab });
    const sections = sectionsFor(type);
    const writtenCount = sections.filter(section => review.review?.[section]?.trim()).length;
    const openSection = (section: string) => {
        pendingSection.current = section;
        setChosenTab('critique');
        setSectionAsks(n => n + 1);
    };

    // The rows of whichever section is open arrive one after another. Rebuilt
    // on the tab, which is what replays it — a different section is a different
    // entrance. The panel carries data-reveal-own, so the article Cascade below
    // steps over it and leaves this Domino to run on tab switches.
    //
    // `ready` is true rather than gated on the boot signal: the modal is not
    // part of the page's reveal, and Modal has already played it in.
    const panelScope = useRef<HTMLDivElement>(null);
    useRevealTimeline(
        isOpen,
        (timeline) => { if (panelScope.current) stepIn(timeline, panelScope.current); },
        panelScope,
        [activeTab, isOpen],
    );

    // Modal Wipes the surface; the article's chrome then Cascades so nothing
    // arrives un-animated (ADR-0012) — the title Decodes, the tab bar and footer
    // fill in. Keyed on the title, not the tab, so switching sections replays the
    // panel Domino above without re-cascading the whole header.
    const articleScope = useRef<HTMLElement>(null);
    const modalTitle = editingReview ? `Edit — ${editingReview.title}` : 'New Review';
    useRevealTimeline(
        isOpen,
        (timeline) => { if (articleScope.current) cascade(timeline, articleScope.current, 0.1); },
        articleScope,
        [isOpen, modalTitle],
    );

    // A fallback has to be committed, not just displayed. Leaving the original
    // choice in place would make it temporary: switching back to a game would
    // return the reader to Mods unasked, mid-edit on Data — the same move the
    // fallback exists to prevent, only later and more surprising.
    useEffect(() => {
        if (activeTab !== chosenTab) setChosenTab(activeTab);
    }, [activeTab, chosenTab]);

    // Focus the section the caller asked for once its field is drawn. It waits
    // for the Critique tab and for the Review's Category, which decides the
    // sections; it runs once per open.
    useEffect(() => {
        const section = pendingSection.current;
        if (!isOpen || !section || activeTab !== 'critique') return;
        const field = panelScope.current?.querySelector<HTMLElement>(`[data-field="${section}"] textarea`);
        if (!field) return;
        pendingSection.current = null;
        field.scrollIntoView?.({ block: 'nearest' });
        field.focus({ preventScroll: true });
    }, [isOpen, activeTab, type, sectionAsks]);

    if (!isOpen) return null;

    // A Data row that spans both desktop columns.
    const span = phone ? '' : 'col-span-2';

    // Upload controls: 40 px keys on a phone, for a thumb.
    const ctl = phone ? 'h-10' : 'h-9';

    const saveLabel = (() => {
        if (saveStatus === 'saving')  return 'Saving…';
        if (saveStatus === 'unsaved') return 'Unsaved changes';
        if (saveStatus === 'saved')   return 'Saved';
        if (saveStatus === 'error')   return 'Save failed';
        return null;
    })();


    return (
        <Modal
            open={isOpen}
            onClose={handleClose}
            dismissOnOutsidePress={false}
            label="Review"
            backdropClassName="z-[110] overflow-y-auto flex flex-col items-center justify-start sm:justify-center p-2 sm:p-4"
            className="w-full max-w-5xl"
        >
            {/* One height whatever the section. The frame is the constant and
                its contents change inside it, so the bar and the hint line do
                not move under the pointer when a section is switched. */}
            {/* On a phone, Modal draws a sheet and stretches this article to
                fill it, so the article sets no height of its own. */}
            <article ref={articleScope} className={phone
                ? 'bg-nier-100-lighter relative w-full flex flex-col'
                : 'bg-nier-100-lighter relative w-full h-[calc(100dvh-1rem)] sm:h-[calc(100dvh-2rem)] sm:max-h-[46rem] flex flex-col'}>

                {/* Header. The section is a suffix in the reference's register:
                    the subject, then which part of it is open. A phone shows
                    the tab in the bar below, so its title strip drops it. */}
                {phone ? (
                    <div className="h-10 w-full bg-nier-150 flex items-center justify-between gap-2 pl-3 pr-1 flex-shrink-0 min-w-0">
                        <h3 className="text-nier-text-dark text-label uppercase tracking-widest truncate min-w-0">
                            <span data-modal-title>{modalTitle}</span>
                        </h3>
                        <button
                            type="button"
                            aria-label="Close"
                            onClick={handleClose}
                            className="w-10 h-10 flex-shrink-0 flex items-center justify-center text-label active:bg-nier-dark/15"
                        >✕</button>
                    </div>
                ) : (
                <div className="h-10 w-full bg-nier-150 flex items-center justify-between px-5 flex-shrink-0 gap-3 min-w-0">
                    <h3 className="text-nier-text-dark text-title uppercase tracking-wide truncate min-w-0">
                        <span data-modal-title>{modalTitle}</span>
                        <span className="text-body tracking-[0.2em] text-nier-text-dark/50 ml-3">
                            · {tabs.find(t => t.id === activeTab)?.label}
                        </span>
                    </h3>
                    <button
                        type="button"
                        aria-label="Close"
                        onClick={handleClose}
                        className="text-title leading-none cursor-pointer hover:text-nier-dark transition-colors duration-150 flex-shrink-0"
                    >×</button>
                </div>
                )}

                {/* The Dossier keeps the Review in view: a column on a desktop,
                    the top band on a phone (spec R1, R10). Only the form under
                    the tab divider scrolls. */}
                <div className={phone ? 'flex-1 min-h-0 flex flex-col' : 'flex-1 min-h-0 grid grid-cols-[15rem_minmax(0,1fr)]'}>
                <div className={phone
                    ? 'h-[30%] flex-shrink-0 overflow-hidden p-3 bg-nier-100'
                    : 'overflow-y-auto p-4 bg-nier-150/30 border-r border-nier-150'}>
                    <Dossier
                        title={review.title || ''}
                        type={type}
                        releaseDate={review.releaseDate}
                        creator={review.creator}
                        status={review.status}
                        rating={Number(review.rating) || undefined}
                        imagePath={review.imagePath}
                        sections={sections}
                        critique={review.review ?? {}}
                        counts={{ genres: review.genres?.length ?? 0, mods: type === 'game' ? mods.length : null, screenshots: images.length, soundtrack: tracks.length }}
                        onSection={openSection}
                        onHint={setDossierHint}
                        small={phone}
                    />
                </div>
                <div className="flex-1 min-h-0 flex flex-col">
                <TabBar
                    tabs={tabs}
                    active={activeTab}
                    onSelect={setChosenTab}
                    onHover={setHoveredTab}
                    badges={{ critique: `${writtenCount}/${sections.length}`, ...(type === 'game' ? { mods: String(mods.length) } : {}) }}
                />

                <div
                    ref={panelScope}
                    data-reveal-own
                    role="tabpanel"
                    id={`review-panel-${activeTab}`}
                    aria-labelledby={`review-tab-${activeTab}`}
                    className={phone
                        ? 'flex-1 min-h-0 overflow-y-auto px-3 pt-3 pb-4 flex flex-col gap-3'
                        : 'flex-1 min-h-0 overflow-y-auto px-4 py-4 flex flex-col gap-3'}
                >
                    {activeTab === 'data' && (
                        // Two columns on a desktop (spec R7): the long fields span both.
                        <div className={phone ? 'flex flex-col gap-3' : 'grid grid-cols-2 gap-x-4 gap-y-3'}>
                            <FieldRow field="title" onFocusField={setFocusedField} className={span}>
                                <TextField plain
                                    label="Title"
                                    value={review.title || ''}
                                    onChange={(v: string) => handleFieldChange('title', v)}
                                />
                            </FieldRow>

                            <FieldRow field="slug" onFocusField={setFocusedField}>
                                <TextField plain label="Slug" value={review.slug || ''} onChange={handleSlugChange} />
                                {!slugManual && review.slug && (
                                    <p className="text-label text-nier-text-dark/40 px-1 leading-none pt-0.5">auto-generated</p>
                                )}
                            </FieldRow>

                            {/* CONTEXT.md calls this a Category. `type` is the
                                field it is stored in, not the word for it. */}
                            <FieldRow field="type" onFocusField={setFocusedField}>
                                <SelectField
                                    label="Category"
                                    value={type}
                                    onChange={handleTypeChange}
                                    options={['game', 'cinema', 'book']}
                                />
                            </FieldRow>

                            <FieldRow field="creator" onFocusField={setFocusedField}>
                                <TextField plain
                                    label="Creator"
                                    value={review.creator || ''}
                                    autofillData={creatorList}
                                    onChange={(v: string) => handleFieldChange('creator', v)}
                                />
                            </FieldRow>

                            <FieldRow field="releaseDate" onFocusField={setFocusedField}>
                                <DateField
                                    label="Release Date"
                                    value={review.releaseDate || ''}
                                    onChange={(v) => handleFieldChange('releaseDate', v)}
                                />
                            </FieldRow>

                            <FieldRow field="rating" onFocusField={setFocusedField}>
                                <NumTextField plain
                                    label="Rating"
                                    value={review.rating?.toString() || ''}
                                    onChange={(v) => handleFieldChange('rating', v)}
                                />
                            </FieldRow>

                            <FieldRow field="status" onFocusField={setFocusedField}>
                                <SelectField
                                    label="Status"
                                    value={review.status}
                                    onChange={(v) => handleFieldChange('status', v)}
                                    options={['todo', 'active', 'done']}
                                />
                            </FieldRow>

                            {type === 'game' ? GAME_GENRE_FIELDS.map(({ kind, hintKey, label }) => (
                                // One field per kind, all writing the one
                                // genres list — the split only eases authoring.
                                <FieldRow key={kind} field={hintKey} onFocusField={setFocusedField} className={span}>
                                    <MutliSelectField
                                        label={label}
                                        options={gameGenreKinds[kind]}
                                        value={genresOfKind(review.genres || [], kind)}
                                        onChange={(v) => handleFieldChange('genres', withGenresOfKind(review.genres || [], kind, v))}
                                    />
                                </FieldRow>
                            )) : (
                                <FieldRow field="genres" onFocusField={setFocusedField} className={span}>
                                    <MutliSelectField
                                        label="Genres"
                                        options={genreOptions}
                                        value={review.genres || []}
                                        onChange={(v) => handleFieldChange('genres', v)}
                                    />
                                </FieldRow>
                            )}

                            <FieldRow field="imagePath" onFocusField={setFocusedField} className={span}>
                                <ImageTextField plain
                                    label="Image Path"
                                    value={review.imagePath || ''}
                                    onChange={(v) => handleFieldChange('imagePath', v)}
                                />
                            </FieldRow>

                            <FieldRow field="description" onFocusField={setFocusedField} className={span}>
                                <TextField plain
                                    label="Description"
                                    value={review.description || ''}
                                    onChange={(v: string) => handleFieldChange('description', v)}
                                />
                            </FieldRow>
                        </div>
                    )}

                    {/* A Category offers at most four sections and requires
                        none of them, so nothing here counts what is written or
                        marks a section absent. See CONTEXT.md. */}
                    {activeTab === 'critique' && sectionsFor(type).map((field) => (
                        <FieldRow key={field} field={field} onFocusField={setFocusedField}>
                            <div className="relative">
                            {/* The section's length beside its label (spec R8). */}
                            <span className="absolute right-2 -top-2 z-10 px-1 bg-nier-100-lighter text-eyebrow tabular-nums text-nier-text-dark/50">
                                {wordCount(review.review?.[field])} words
                            </span>
                            <BigTextField plain
                                // A phone names the section with its glyph, as the Library chips do.
                                label={phone && SECTION_GLYPH[field] ? `${SECTION_GLYPH[field]} ${field}` : field}
                                value={review.review?.[field] || ''}
                                onChange={(v) => handleFieldChange(field, v)}
                            />
                            </div>
                        </FieldRow>
                    ))}

                    {activeTab === 'mods' && (
                        <>
                            <div data-tab-row className="flex items-center justify-between">
                                <span className="text-eyebrow uppercase tracking-widest text-nier-text-dark/50">
                                    Mods{mods.length > 0 ? ` (${mods.length})` : ''}
                                </span>
                                {phone ? (
                                    <SheetButton onClick={() => setModModal({})}>＋ Add</SheetButton>
                                ) : (
                                <button
                                    onClick={() => setModModal({})}
                                    className="text-eyebrow uppercase tracking-wide px-2 py-0.5 border border-nier-dark rounded-sm cursor-pointer hover:bg-nier-text-dark hover:text-nier-100-lighter transition-colors"
                                >
                                    + Add
                                </button>
                                )}
                            </div>
                            {mods.length === 0 ? (
                                <p data-tab-row className="text-label text-nier-text-dark/35 italic">No mods added.</p>
                            ) : (
                                <ul className="flex flex-col divide-y divide-nier-150/30 border border-nier-150">
                                    {mods.map((mod, i) => phone ? (
                                        // No hover on a phone, so edit and remove always show.
                                        <li key={i} data-tab-row className="flex items-center gap-2 px-2 h-14">
                                            <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                                                <span className="text-body text-nier-text-dark truncate">{mod.name}</span>
                                                {mod.author && <span className="text-label text-nier-text-dark/50 truncate">{mod.author}</span>}
                                            </div>
                                            <button
                                                type="button"
                                                aria-label={`Edit ${mod.name}`}
                                                onClick={() => setModModal({ mod, index: i })}
                                                className="w-10 h-10 shrink-0 bg-nier-150/50 active:bg-nier-150"
                                            >✎</button>
                                            <button
                                                type="button"
                                                aria-label={`Remove ${mod.name}`}
                                                onClick={() => setMods(prev => prev.filter((_, idx) => idx !== i))}
                                                className="w-10 h-10 shrink-0 bg-nier-150/50 active:bg-nier-150"
                                            >✕</button>
                                        </li>
                                    ) : (
                                        <li key={i} data-tab-row className="flex items-center justify-between gap-3 px-3 py-2 group hover:bg-nier-150/20 transition-colors">
                                            <div className="flex flex-col gap-0.5 min-w-0">
                                                <span className="text-body text-nier-text-dark truncate">{mod.name}</span>
                                                {mod.author && <span className="text-label text-nier-text-dark/50">{mod.author}</span>}
                                            </div>
                                            <div className="flex gap-3 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                                                <button
                                                    onClick={() => setModModal({ mod, index: i })}
                                                    className="text-body text-nier-text-dark/40 hover:text-nier-text-dark cursor-pointer transition-colors"
                                                >✎</button>
                                                <button
                                                    onClick={() => setMods(prev => prev.filter((_, idx) => idx !== i))}
                                                    className="text-body text-nier-text-dark/30 hover:text-red-800 cursor-pointer transition-colors"
                                                >×</button>
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </>
                    )}

                    {activeTab === 'media' && (
                        <>
                            <span data-tab-row className="text-eyebrow uppercase tracking-widest text-nier-text-dark/50">
                                Screenshots{images.length > 0 ? ` (${images.length})` : ''}
                            </span>

                            {images.length > 0 && (
                                <div data-tab-row className={phone ? 'grid grid-cols-3 gap-1' : 'grid grid-cols-3 sm:grid-cols-4 gap-2'}>
                                    {images.map(img => (
                                        <div key={img._id} className="relative group aspect-video bg-nier-150/20 overflow-hidden">
                                            <a href={img.url} target="_blank" rel="noreferrer">
                                                <img src={img.url} alt={img.title || 'Screenshot'} className="w-full h-full object-cover" />
                                            </a>
                                            {phone ? (
                                                // No hover on a phone, so remove always shows.
                                                <button
                                                    type="button"
                                                    aria-label={`Remove ${img.title || 'screenshot'}`}
                                                    onClick={() => handleImageDelete(img._id)}
                                                    className="absolute top-0 right-0 w-7 h-7 bg-nier-dark/80 text-nier-text-light text-label flex items-center justify-center"
                                                >✕</button>
                                            ) : (
                                            <button
                                                onClick={() => handleImageDelete(img._id)}
                                                className="absolute top-1 right-1 w-5 h-5 bg-black/60 text-white text-label flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer hover:bg-red-800"
                                            >×</button>
                                            )}
                                            {img.title && (
                                                <div className="absolute bottom-0 left-0 right-0 bg-black/50 px-1.5 py-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <span className="text-eyebrow text-white truncate block">{img.title}</span>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div data-tab-row className="flex flex-col gap-1.5">
                                <div className="flex flex-col sm:flex-row gap-2">
                                    <div
                                        className={`sm:flex-1 flex items-center gap-2 px-3 ${ctl} border border-dashed border-nier-150 cursor-pointer hover:bg-nier-150/20 transition-colors`}
                                        onClick={() => imgFileInputRef.current?.click()}
                                    >
                                        <span className="text-body text-nier-text-dark/80 truncate flex-1">
                                            {imgFiles.length === 0 ? 'Select images...' : imgFiles.length === 1 ? imgFiles[0].name : `${imgFiles.length} files selected`}
                                        </span>
                                        <span className="text-label uppercase tracking-widest text-nier-text-dark/50 shrink-0">Browse</span>
                                    </div>
                                    <div className="flex gap-2">
                                        {imgFiles.length <= 1 && (
                                            <input
                                                type="text"
                                                spellCheck={false}
                                                autoCorrect="off"
                                                placeholder="Title (opt)"
                                                value={imgTitle}
                                                onChange={e => setImgTitle(e.target.value)}
                                                className={`flex-1 sm:w-36 sm:flex-none px-3 ${ctl} bg-nier-100-lighter border border-nier-150 text-body outline-none`}
                                            />
                                        )}
                                        <button
                                            onClick={handleImageUpload}
                                            disabled={imageUpload.uploading || !imgFiles.length}
                                            className={`px-3 ${ctl} text-body bg-nier-dark text-nier-text-light hover:bg-nier-text-dark cursor-pointer disabled:opacity-40 disabled:cursor-default shrink-0`}
                                        >
                                            {imageUpload.uploading
                                                ? imageUpload.progress.total > 1
                                                    ? `${imageUpload.progress.current}/${imageUpload.progress.total} — ${imageUpload.progress.filePct}%`
                                                    : `${imageUpload.progress.filePct}%`
                                                : imgFiles.length > 1 ? `Upload ${imgFiles.length}` : 'Upload'}
                                        </button>
                                    </div>
                                </div>
                                {imageUpload.uploading && (
                                    <div className="w-full bg-nier-150/30 h-1">
                                        <div
                                            className="bg-nier-text-dark h-1 transition-all duration-200"
                                            style={{ width: `${Math.round(((imageUpload.progress.current - 1) / imageUpload.progress.total + imageUpload.progress.filePct / 100 / imageUpload.progress.total) * 100)}%` }}
                                        />
                                    </div>
                                )}
                                <input
                                    ref={imgFileInputRef}
                                    type="file"
                                    accept="image/*"
                                    multiple
                                    className="hidden"
                                    onChange={e => {
                                        const files = Array.from(e.target.files ?? []);
                                        if (!files.length) return;
                                        setImgFiles(files);
                                        if (files.length === 1 && !imgTitle)
                                            setImgTitle(files[0].name.replace(/\.[^.]+$/, ''));
                                        else
                                            setImgTitle('');
                                    }}
                                />
                            </div>

                            <span data-tab-row className="text-eyebrow uppercase tracking-widest text-nier-text-dark/50 border-t border-nier-150 pt-4">
                                Soundtrack{tracks.length > 0 ? ` (${tracks.length})` : ''}
                            </span>

                            {tracks.length > 0 && (
                                <ul data-tab-row className="flex flex-col divide-y divide-nier-150/30 border border-nier-150">
                                    {tracks.map((track, i) => phone ? (
                                        // Two lines on a phone: the player needs the width,
                                        // and remove always shows.
                                        <li key={track._id} className="flex flex-col gap-1 px-2 py-1.5">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className="text-label font-mono shrink-0 tabular-nums">
                                                    {String(i + 1).padStart(2, '0')}
                                                </span>
                                                <span className="text-label uppercase tracking-wide text-nier-text-dark flex-1 truncate">{track.title}</span>
                                                <button
                                                    type="button"
                                                    aria-label={`Remove ${track.title}`}
                                                    onClick={() => handleAudioDelete(track._id)}
                                                    className="w-10 h-10 shrink-0 bg-nier-150/50 active:bg-nier-150"
                                                >✕</button>
                                            </div>
                                            <AudioPlayer compact src={track.url} title={track.title} index={i} />
                                        </li>
                                    ) : (
                                        <li key={track._id} className="flex items-center gap-3 px-3 py-2 group hover:bg-nier-150/20 transition-colors">
                                            <span className="text-eyebrow text-nier-text-dark/40 font-mono shrink-0 tabular-nums">
                                                {String(i + 1).padStart(2, '0')}
                                            </span>
                                            <span className="text-label uppercase tracking-wide text-nier-text-dark w-32 truncate shrink-0">{track.title}</span>
                                            <AudioPlayer compact src={track.url} title={track.title} index={i} />
                                            <button
                                                onClick={() => handleAudioDelete(track._id)}
                                                className="text-body text-nier-text-dark/30 hover:text-red-800 cursor-pointer transition-colors opacity-0 group-hover:opacity-100 shrink-0"
                                            >×</button>
                                        </li>
                                    ))}
                                </ul>
                            )}

                            <div data-tab-row className="flex flex-col gap-1.5">
                                <div className="flex flex-col sm:flex-row gap-2">
                                    <div
                                        className={`sm:flex-1 flex items-center gap-2 px-3 ${ctl} border border-dashed border-nier-150 cursor-pointer hover:bg-nier-150/20 transition-colors`}
                                        onClick={() => fileInputRef.current?.click()}
                                    >
                                        <span className="text-body text-nier-text-dark/80 truncate flex-1">
                                            {uploadFile ? uploadFile.name : 'Select MP3...'}
                                        </span>
                                        <span className="text-label uppercase tracking-widest text-nier-text-dark/50 shrink-0">Browse</span>
                                    </div>
                                    <div className="flex gap-2">
                                        <input
                                            type="text"
                                            spellCheck={false}
                                            autoCorrect="off"
                                            placeholder="Title"
                                            value={uploadTitle}
                                            onChange={e => setUploadTitle(e.target.value)}
                                            className={`flex-1 sm:w-36 sm:flex-none px-3 ${ctl} bg-nier-100-lighter border border-nier-150 text-body outline-none`}
                                        />
                                        <button
                                            onClick={handleAudioUpload}
                                            disabled={audioUpload.uploading || !uploadFile}
                                            className={`px-3 ${ctl} text-body bg-nier-dark text-nier-text-light hover:bg-nier-text-dark cursor-pointer disabled:opacity-40 disabled:cursor-default shrink-0`}
                                        >
                                            {audioUpload.uploading ? `${audioUpload.progress.filePct}%` : 'Upload'}
                                        </button>
                                    </div>
                                </div>
                                {audioUpload.uploading && (
                                    <div className="w-full bg-nier-150/30 h-1">
                                        <div className="bg-nier-text-dark h-1 transition-all duration-200" style={{ width: `${audioUpload.progress.filePct}%` }} />
                                    </div>
                                )}
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="audio/mpeg,audio/mp3,.mp3"
                                    className="hidden"
                                    onChange={e => {
                                        const f = e.target.files?.[0];
                                        if (!f) return;
                                        setUploadFile(f);
                                        if (!uploadTitle) setUploadTitle(f.name.replace(/\.[^.]+$/, ''));
                                    }}
                                />
                            </div>
                        </>
                    )}
                </div>
                </div>
                </div>

                {/* The bottom band. It describes, in the flat third person the
                    reference uses, and the actions sit at the other end of it.
                    Deleting takes the whole row: it is the one moment the band
                    stops describing and starts asking for something. On a
                    phone the band takes two rows, the line then the keys, so
                    nothing is squeezed; the delete confirm takes all of it. */}
                {phone ? (
                <div className="flex flex-col gap-1.5 p-2 border-t border-nier-150 flex-shrink-0">
                    {deleteStage === 'confirm' ? (
                        <>
                            <p className="text-label text-nier-text-dark/60">
                                Type to confirm: <span className="italic">{editingReview?.slug}</span>
                            </p>
                            <input
                                autoFocus
                                aria-label="Slug to confirm"
                                spellCheck={false}
                                autoCorrect="off"
                                className="h-10 px-2 bg-nier-100-lighter border border-nier-150 outline-none focus:border-nier-dark text-body"
                                type="text"
                                value={deleteInput}
                                onChange={(e) => { setDeleteInput(e.target.value); setDeleteError(''); }}
                            />
                            <div className="flex gap-1.5">
                                <SheetButton className="flex-1" onClick={() => { setDeleteStage('idle'); setDeleteInput(''); setDeleteError(''); }}>Cancel</SheetButton>
                                <SheetButton primary className="flex-1" onClick={handleDelete}>Confirm delete</SheetButton>
                            </div>
                            {deleteError && <p className="text-red-700 text-label">{deleteError}</p>}
                        </>
                    ) : (
                        <>
                            <div className="flex items-center gap-2 min-w-0">
                                <span aria-hidden="true" className="w-1 h-4 bg-nier-dark flex-shrink-0" />
                                <p className="text-eyebrow uppercase tracking-wide text-nier-text-dark/70 flex-1 truncate">{hint}</p>
                                <span className={`text-label italic shrink-0 transition-opacity duration-200 ${
                                    saveLabel ? 'opacity-100' : 'opacity-0'
                                } ${saveStatus === 'error' ? 'text-red-700' : 'text-nier-text-dark/60'}`}>
                                    {saveLabel ?? '—'}
                                </span>
                            </div>
                            <div className="flex gap-1.5">
                                {editingReview && (
                                    <SheetButton className="px-4" onClick={() => setDeleteStage('confirm')}>Delete</SheetButton>
                                )}
                                <SheetButton primary className="flex-1" onClick={handleSave}>{editingReview ? 'Update' : 'Save'}</SheetButton>
                            </div>
                        </>
                    )}
                </div>
                ) : (
                <div className="flex items-center justify-between gap-4 px-5 py-3 border-t border-nier-150 flex-shrink-0 min-h-[56px]">
                    {deleteStage === 'confirm' ? (
                        <div className="flex flex-col gap-1.5 w-full">
                            <p className="text-label text-nier-text-dark/60">
                                Type to confirm: <span className="italic">{editingReview?.slug}</span>
                            </p>
                            <div className="flex gap-2 items-center">
                                <input
                                    autoFocus
                                    aria-label="Slug to confirm"
                                    spellCheck={false}
                                    autoCorrect="off"
                                    className="focus:outline focus:border-nier-dark border border-nier-150 flex-1 px-2 py-2 text-body bg-nier-100-lighter"
                                    type="text"
                                    value={deleteInput}
                                    onChange={(e) => { setDeleteInput(e.target.value); setDeleteError(''); }}
                                />
                                <Button type="secondary" label="Cancel" handleClick={() => { setDeleteStage('idle'); setDeleteInput(''); setDeleteError(''); }} />
                                <Button type="primary" label="Confirm Delete" handleClick={handleDelete} />
                            </div>
                            {deleteError && <p className="text-red-700 text-label">{deleteError}</p>}
                        </div>
                    ) : (
                        <>
                            <p className="text-label text-nier-text-dark/60 truncate min-w-0">{hint}</p>
                            <div className="flex gap-2 items-center shrink-0">
                                <span className={`text-body italic transition-opacity duration-200 ${
                                    saveLabel ? 'opacity-100' : 'opacity-0'
                                } ${saveStatus === 'error' ? 'text-red-700' : 'text-nier-text-dark/60'}`}>
                                    {saveLabel ?? '—'}
                                </span>
                                {editingReview && (
                                    <Button type="secondary" label="Delete" handleClick={() => setDeleteStage('confirm')} />
                                )}
                                <Button type="primary" label={editingReview ? 'Update' : 'Save'} handleClick={handleSave} />
                            </div>
                        </>
                    )}
                </div>
                )}

            </article>

            {/* Kept mounted so it can play its exit; the record it is
                editing is retained for the same reason. */}
            {shownModModal && (
                <ModModal
                    open={!!modModal}
                    mod={shownModModal.mod}
                    onSave={mod => {
                        setMods(prev => {
                            const next = [...prev];
                            if (shownModModal.index != null) next[shownModModal.index] = mod;
                            else next.push(mod);
                            return next;
                        });
                        setModModal(null);
                    }}
                    onClose={() => setModModal(null)}
                />
            )}
        </Modal>
    );
};
