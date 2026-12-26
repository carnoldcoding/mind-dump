import { describe, expect, it } from 'vitest';
import type { Review } from '../../../../store/reviews';
import {
    NO_CONTROLS,
    applyLibrary,
    bandsOf,
    categoryCount,
    daysInStage,
    libraryReadouts,
    lifecycleBars,
    needsYou,
    stageCount,
    type LibraryControls,
} from './library';

const TODAY = new Date(2026, 11, 13, 15, 0);

/** An ObjectId whose timestamp is local noon of the given day. */
const idAt = (y: number, m: number, d: number) =>
    Math.floor(new Date(y, m - 1, d, 12).getTime() / 1000).toString(16).padStart(8, '0') + '0000000000000000';

const review = (over: Partial<Review> & { title: string }): Review => ({
    _id: over._id ?? `id-${over.title}`,
    slug: over.title.toLowerCase().replace(/\s+/g, '-'),
    type: 'game',
    status: 'todo',
    ...over,
});

const story = { review: { story: 'Long enough to count as written for this test.' } };

const A = review({ title: 'Alan Wake', status: 'todo', _id: idAt(2026, 6, 1), release_date: '2010-05-14' });
const B = review({ title: 'Bloodborne', status: 'active', _id: idAt(2026, 9, 1), date_started: '2026-11-13', release_date: '2015-03-24' });
const C = review({ title: 'Celeste', status: 'done', _id: idAt(2026, 1, 1), date_started: '2026-02-01', date_completed: '2026-12-03', rating: 4.6, ...story });
const D = review({ title: 'Dune', type: 'book', status: 'done', date_completed: '2026-10-01', rating: 3.2 });
const E = review({ title: 'Eraserhead', type: 'cinema', status: 'todo', release_date: '1977-03-19' });

const ALL = [A, B, C, D, E];
const titles = (rs: Review[]) => rs.map(r => r.title);
const controls = (over: Partial<LibraryControls> = {}): LibraryControls => ({ ...NO_CONTROLS, ...over });

describe('needsYou', () => {
    it('is an active Review, or a done one with nothing written', () => {
        expect(needsYou(A)).toBe(false);
        expect(needsYou(B)).toBe(true);
        expect(needsYou(C)).toBe(false);
        expect(needsYou(D)).toBe(true);
    });
});

describe('opening controls (library-rows R9)', () => {
    it('open on Stage All, Category Any, sort Recent, newest first', () => {
        expect(NO_CONTROLS).toMatchObject({ stage: 'all', category: null, sort: 'recent', reversed: false, query: '' });
    });
});

describe('counts', () => {
    it('counts each stage within the chosen Category', () => {
        expect(stageCount(ALL, controls(), 'all')).toBe(5);
        expect(stageCount(ALL, controls(), 'needs')).toBe(2);
        expect(stageCount(ALL, controls(), 'todo')).toBe(2);
        expect(stageCount(ALL, controls(), 'active')).toBe(1);
        expect(stageCount(ALL, controls(), 'done')).toBe(2);
        expect(stageCount(ALL, controls({ category: 'game' }), 'all')).toBe(3);
    });

    it('counts each Category within the chosen stage', () => {
        expect(categoryCount(ALL, controls(), null)).toBe(5);
        expect(categoryCount(ALL, controls({ stage: 'done' }), 'game')).toBe(1);
        expect(categoryCount(ALL, controls({ stage: 'done' }), 'book')).toBe(1);
        expect(categoryCount(ALL, controls({ stage: 'done' }), 'cinema')).toBe(0);
    });

    it('counts only search matches (R18a)', () => {
        expect(stageCount(ALL, controls({ query: 'bl' }), 'all')).toBe(1);
        expect(categoryCount(ALL, controls({ query: 'e' }), 'cinema')).toBe(1);
    });
});

describe('sorts', () => {
    it('Rating: highest first, unrated last', () => {
        expect(titles(applyLibrary(ALL, controls({ sort: 'rating' }), TODAY)).slice(0, 2)).toEqual(['Celeste', 'Dune']);
    });

    it('Title: A to Z, and a second press reverses', () => {
        expect(titles(applyLibrary(ALL, controls({ sort: 'title' }), TODAY))).toEqual(['Alan Wake', 'Bloodborne', 'Celeste', 'Dune', 'Eraserhead']);
        expect(titles(applyLibrary(ALL, controls({ sort: 'title', reversed: true }), TODAY))).toEqual(['Eraserhead', 'Dune', 'Celeste', 'Bloodborne', 'Alan Wake']);
    });

    it('Year: newest release first, no year last', () => {
        expect(titles(applyLibrary(ALL, controls({ sort: 'year' }), TODAY))).toEqual(['Bloodborne', 'Alan Wake', 'Eraserhead', 'Celeste', 'Dune']);
    });

    it('Recent: newest stage change first, no date last (D10)', () => {
        // C finished Dec 3, B started Nov 13, D finished Oct 1, A captured Jun 1, E has no capture date.
        expect(titles(applyLibrary(ALL, controls({ sort: 'recent' }), TODAY))).toEqual(['Celeste', 'Bloodborne', 'Dune', 'Alan Wake', 'Eraserhead']);
    });

    it('Waiting: longest in stage first, no date still last when reversed', () => {
        expect(titles(applyLibrary(ALL, controls({ sort: 'waiting' }), TODAY))).toEqual(['Alan Wake', 'Dune', 'Bloodborne', 'Celeste', 'Eraserhead']);
        expect(titles(applyLibrary(ALL, controls({ sort: 'waiting', reversed: true }), TODAY))).toEqual(['Celeste', 'Bloodborne', 'Dune', 'Alan Wake', 'Eraserhead']);
    });

    // A second press reverses every sort; a Review with no value for it stays last.
    it('Recent reversed: oldest change first, no date still last', () => {
        expect(titles(applyLibrary(ALL, controls({ sort: 'recent', reversed: true }), TODAY))).toEqual(['Alan Wake', 'Dune', 'Bloodborne', 'Celeste', 'Eraserhead']);
    });

    it('Rating reversed: lowest first, unrated still last', () => {
        const shelf = titles(applyLibrary(ALL, controls({ sort: 'rating', reversed: true }), TODAY));
        expect(shelf.slice(0, 2)).toEqual(['Dune', 'Celeste']);
        expect(shelf.slice(2).sort()).toEqual(['Alan Wake', 'Bloodborne', 'Eraserhead']);
    });

    it('Year reversed: oldest release first, no year still last', () => {
        const shelf = titles(applyLibrary(ALL, controls({ sort: 'year', reversed: true }), TODAY));
        expect(shelf.slice(0, 3)).toEqual(['Eraserhead', 'Alan Wake', 'Bloodborne']);
        expect(shelf.slice(3).sort()).toEqual(['Celeste', 'Dune']);
    });

    it('a stage facet narrows the shelf', () => {
        expect(titles(applyLibrary(ALL, controls({ stage: 'needs', sort: 'title' }), TODAY))).toEqual(['Bloodborne', 'Dune']);
    });
});

// The later of the capture and the last stage change (library-rows R10–R12).
describe('Recent', () => {
    const recent = (rs: Review[], reversed = false) => titles(applyLibrary(rs, controls({ sort: 'recent', reversed }), TODAY));
    const heading = (r: Review) => bandsOf([r], 'recent', TODAY)[0].label;

    const oldFinish = review({ title: 'Old Finish', status: 'done', _id: idAt(2026, 12, 10), date_completed: '2019-05-01' });
    const noFinish = review({ title: 'No Finish', status: 'done', _id: idAt(2026, 11, 20) });
    const noStart = review({ title: 'No Start', status: 'active', _id: idAt(2026, 12, 5) });

    it('puts a new capture first when its finish date is older', () => {
        expect(recent([C, oldFinish])).toEqual(['Old Finish', 'Celeste']);
        expect(heading(oldFinish)).toBe('DEC 2026');
    });

    it('uses the capture date when the stage has no date', () => {
        expect(recent([B, noFinish, noStart, E])).toEqual(['No Start', 'No Finish', 'Bloodborne', 'Eraserhead']);
        expect(heading(noStart)).toBe('DEC 2026');
        expect(heading(noFinish)).toBe('NOV 2026');
        expect(heading(E)).toBe('No date');
    });

    it('orders one day by capture time, last captured first, and reverses it', () => {
        const later = (_id: string, seconds: number) => (parseInt(_id.slice(0, 8), 16) + seconds).toString(16) + _id.slice(8);
        const noon = idAt(2026, 12, 9);
        const first = review({ title: 'First', _id: noon });
        const second = review({ title: 'Second', _id: later(noon, 60) });
        const third = review({ title: 'Third', _id: later(noon, 120) });
        expect(recent([second, first, third])).toEqual(['Third', 'Second', 'First']);
        expect(recent([second, first, third], true)).toEqual(['First', 'Second', 'Third']);
    });

    it('leaves the days in stage on the stage date', () => {
        expect(daysInStage(noStart, TODAY)).toBeUndefined();
        expect(daysInStage(review({ title: 'Y', status: 'done', _id: idAt(2026, 12, 10), date_completed: '2026-12-03' }), TODAY)).toBe(10);
        expect(titles(applyLibrary([noStart, B], controls({ sort: 'waiting' }), TODAY))).toEqual(['Bloodborne', 'No Start']);
    });
});

describe('search (R18a)', () => {
    it('narrows the shelf to title matches and keeps the sort order', () => {
        expect(titles(applyLibrary(ALL, controls({ sort: 'title', query: 'e' }), TODAY))).toEqual(['Alan Wake', 'Bloodborne', 'Celeste', 'Dune', 'Eraserhead']);
        expect(titles(applyLibrary(ALL, controls({ sort: 'rating', query: 'er' }), TODAY))).toEqual(['Eraserhead']);
        expect(applyLibrary(ALL, controls({ query: 'zzz' }), TODAY)).toEqual([]);
    });
});

describe('days in stage (R10)', () => {
    it('counts from the date of the last stage change', () => {
        expect(daysInStage(A, TODAY)).toBe(195);
        expect(daysInStage(B, TODAY)).toBe(30);
        expect(daysInStage(C, TODAY)).toBe(10);
        expect(daysInStage(E, TODAY)).toBeUndefined();
    });

    it('has no age for a started Review with no start date (D10)', () => {
        expect(daysInStage(review({ title: 'X', status: 'active' }), TODAY)).toBeUndefined();
    });
});

describe('bands (R9)', () => {
    const labels = (rs: Review[], sort: LibraryControls['sort']) =>
        bandsOf(applyLibrary(rs, controls({ sort }), TODAY), sort, TODAY).map(b => `${b.label}:${b.items.length}`);

    it('Recent bands by month, then No date', () => {
        expect(labels(ALL, 'recent')).toEqual(['DEC 2026:1', 'NOV 2026:1', 'OCT 2026:1', 'JUN 2026:1', 'No date:1']);
    });

    it('Waiting bands by age', () => {
        expect(labels(ALL, 'waiting')).toEqual(['180+ days:1', '30–89 days:2', 'Under 30 days:1', 'No date:1']);
    });

    it('Rating bands, then Unrated', () => {
        expect(labels(ALL, 'rating')).toEqual(['★ 4.5 – 5:1', '★ 3 – 3.9:1', 'Unrated:3']);
    });

    it('Title bands by letter run', () => {
        const more = [...ALL, review({ title: 'Halo' }), review({ title: 'Metroid' }), review({ title: 'Zelda' })];
        expect(labels(more, 'title')).toEqual(['A – F:5', 'G – L:1', 'M – R:1', 'S – Z:1']);
    });

    it('Year bands by decade, then No year', () => {
        expect(labels(ALL, 'year')).toEqual(['2010s:2', '1970s:1', 'No year:2']);
    });
});

describe('lifecycle bars (R15)', () => {
    it('a queued Review has one bar, from capture to today', () => {
        expect(lifecycleBars(A, TODAY)).toEqual({ queued: 195, inPlay: null, since: null, current: 'queued', scale: 210 });
    });

    it('a started Review: capture to start, then start to today', () => {
        expect(lifecycleBars(B, TODAY)).toEqual({ queued: 73, inPlay: 30, since: null, current: 'inPlay', scale: 90 });
    });

    it('a finished Review: all three bars', () => {
        expect(lifecycleBars(C, TODAY)).toEqual({ queued: 31, inPlay: 305, since: 10, current: 'since', scale: 330 });
    });

    it('a missing date leaves its bars empty (D10)', () => {
        expect(lifecycleBars(D, TODAY)).toEqual({ queued: null, inPlay: null, since: 73, current: 'since', scale: 90 });
    });
});

describe('readouts (R19)', () => {
    it('Showing, Median wait of unfinished only, Avg rating of finished only', () => {
        expect(libraryReadouts(ALL, TODAY)).toEqual({ showing: 5, medianWait: 113, averageRating: 3.9 });
        expect(libraryReadouts([], TODAY)).toEqual({ showing: 0, medianWait: null, averageRating: null });
    });
});
