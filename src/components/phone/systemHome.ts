/**
 * Router state on the entry System home pushes when it opens an app. The home
 * key reads it to step back to that home entry instead of pushing a new one,
 * which would leave the app one back-press away (spec D6).
 */
export const OPENED_FROM_SYSTEM_HOME = 'openedFromSystemHome';
