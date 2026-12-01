/**
 * Single source of truth for the product name and tagline.
 * Change the brand here — every page reads from this file instead of
 * hard-coding the name, so a future rename touches one line, not forty.
 */
export const APP_NAME = 'forNow';
export const APP_NAME_PARTS = ['for', 'Now']; // used where the two halves get different styling
export const TAGLINE = 'Rent what you need, for now.';
export const DESCRIPTION =
  'forNow is the DAIICT campus rental marketplace — borrow cameras, tools, cycles and more exclusively among @dau.ac.in students, by the day.';

export const CAMPUS_NAME = 'DAIICT';
export const CAMPUS_FULL_NAME = 'Dhirubhai Ambani Institute of Information and Communication Technology, Gandhinagar, India';

// Display-only — just drives the sign-in page copy. The actual restriction
// is enforced server-side (ALLOWED_EMAIL_DOMAIN in server/.env), so changing
// this alone does not change who can sign in.
export const CAMPUS_EMAIL_DOMAIN = 'dau.ac.in';
