// ─── Access code for the episodes: on / off ─────────────────────────────────
//
// The episodes' videos are stored locked with an access code (see
// utils/lockedVideo.ts and README → «Серии по коду доступа»).
//
//   ''        → the code is required: viewers type it once to watch (now).
//   'T2025'   → switched off: the site opens every episode for everyone by
//               itself with this code, as if there were no lock at all.
//
// To switch the code off, write the code here and publish. Note that this
// makes the code public (this repository is open), so to switch it back on
// later, lock the videos again with a new code.
export const OPEN_FOR_EVERYONE_WITH_CODE = '';
