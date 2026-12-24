/** Phones and tablets: a finger is the main way in. Computers never match. */
export const isTouchScreen = () => window.matchMedia?.("(pointer: coarse)").matches ?? false;
