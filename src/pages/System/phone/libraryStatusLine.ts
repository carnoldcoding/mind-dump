import type { Review } from '../../../store/reviews';
import { writtenSections } from '../../../utils/critique';

/** `<n> started · <n> unwritten`: unwritten is `done` with no Critique section. */
export const libraryStatusLine = (reviews: Review[]): string => {
    const started = reviews.filter(r => r.status === 'active').length;
    const unwritten = reviews.filter(r => r.status === 'done' && writtenSections(r).length === 0).length;
    return `${started} started · ${unwritten} unwritten`;
};
