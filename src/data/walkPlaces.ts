/**
 * Where each episode's hero is met on the 3D walk.
 *
 * The voyage is not a list of cards: the visitor scrolls through the ship and
 * arrives at one person at a time, in the room that person actually belonged
 * to. The place carries the class and the job before a word is read — the
 * designer on the bridge among his drawings, the emigrant in a third-class
 * berth, the millionaire in a promenade suite.
 *
 * `plate` is the room, a wide photoreal frame in the series' own grade
 * (public/walk/places/<id>.webp). `figure` is the hero cut out with alpha,
 * standing in it (public/walk/figures/<id>.webp). Either may be missing while
 * the art is being made: the scene falls back to the episode poster and a
 * neutral interior, so the structure can be walked before every plate exists.
 */
export interface WalkPlace {
  /** Episode number this place belongs to. */
  episode: number;
  /** File stem for the room plate and the figure. */
  id: string;
  /** Where we are, shown as a small line above the name. */
  where: string;
  /** Which side the text column sits on — alternating keeps the walk from feeling like a list. */
  side: 'left' | 'right';
  /** How deep into the ship we are, 0 = boat deck, 1 = the lowest berth. Drives the light. */
  depth: number;
  /**
   * How far the night has gone by the time we reach this person, 0 = the ship
   * is dry and lit, 1 = she is going down. The walk IS the night: the water
   * rises from station to station, the deck tilts, the lamps go colder. Each
   * hero is met at the hour their own story puts them there.
   */
  flood: number;
  /** Ship's time at this station, shown with the place. */
  time: string;
}

export const WALK_PLACES: WalkPlace[] = [
  { episode: 1, id: 'bridge', where: 'The bridge', side: 'left', depth: 0, flood: 0.00, time: '10 April, noon' },
  { episode: 2, id: 'writing-room', where: 'The à la carte restaurant', side: 'right', depth: 0.2, flood: 0.05, time: '12 April, evening' },
  { episode: 3, id: 'crew-corridor', where: 'Crew corridor', side: 'left', depth: 0.7, flood: 0.10, time: '14 April, 22:00' },
  { episode: 4, id: 'promenade-suite', where: 'Promenade suite B-52', side: 'right', depth: 0.15, flood: 0.18, time: '14 April, 23:00' },
  { episode: 5, id: 'third-class-berth', where: 'Third-class berth', side: 'left', depth: 0.9, flood: 0.30, time: '14 April, 23:40' },
  { episode: 6, id: 'first-class-lounge', where: 'First-class lounge', side: 'right', depth: 0.2, flood: 0.42, time: '15 April, 00:20' },
  { episode: 7, id: 'grand-staircase', where: 'The grand staircase', side: 'left', depth: 0.25, flood: 0.56, time: '15 April, 00:55' },
  { episode: 8, id: 'second-class-cabin', where: 'Second-class cabin', side: 'right', depth: 0.5, flood: 0.68, time: '15 April, 01:20' },
  { episode: 9, id: 'smoking-room', where: 'First-class smoking room', side: 'left', depth: 0.2, flood: 0.82, time: '15 April, 01:45' },
  { episode: 10, id: 'first-class-cabin', where: 'First-class cabin C-55', side: 'right', depth: 0.2, flood: 0.95, time: '15 April, 02:10' },
];

/** The last station: the people who made the series, aboard the ship they rebuilt. */
export const CREW_PLACE = { id: 'boat-deck-dawn', where: 'Boat deck, dawn' };

export const placeOf = (episode: number): WalkPlace | undefined =>
  WALK_PLACES.find((p) => p.episode === episode);

/** The words a place's name and hour are shown in, taken from the language's `walk` strings. */
export interface WalkWords {
  aprilOf: string;
  noon: string;
  evening: string;
  places: Record<string, string>;
}

/** The place's name in the visitor's language (English when a translation is missing). */
export const placeName = (place: WalkPlace, w: WalkWords) => w.places[place.id] ?? place.where;

/** "14 April, 23:00" in the visitor's language; `time` is stored as English: "<day> April, <hour | noon | evening>". */
export const placeTime = (place: WalkPlace, w: WalkWords) => {
  const m = /^(\d+) April, (.+)$/.exec(place.time);
  if (!m) return place.time;
  const at = m[2] === 'noon' ? w.noon : m[2] === 'evening' ? w.evening : m[2];
  return `${w.aprilOf.replace('{d}', m[1])}, ${at}`;
};
