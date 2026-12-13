import { createContext, useContext } from "react";

// Body's phone screen and its desktop window draw the same panes and rows. On
// a phone those parts draw at thumb size (spec R43): 56 px squares, a larger
// number field, taller rows. The phone screen turns this on around them; the
// desktop never does, so its classes stay as they were.

export const PhoneSize = createContext(false);

/** True inside Body's phone screen. */
export const usePhoneSize = (): boolean => useContext(PhoneSize);
