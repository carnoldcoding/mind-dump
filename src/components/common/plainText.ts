/**
 * The attributes for a field whose words no dictionary knows: no red spell
 * check underlines, and no iPhone autocorrect replacing a name as it is typed.
 * A Review is full of game, place and character names, so the Review editor
 * sets `plain` on its fields; the rest of the site keeps the browser default.
 */
export const plainText = (plain?: boolean) =>
    plain ? { spellCheck: false, autoCorrect: 'off' } : {};
