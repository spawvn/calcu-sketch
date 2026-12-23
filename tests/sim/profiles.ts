/**
 * The simulated learners of docs/PLAN.md §6.5, as a table of parameters.
 * These numbers describe the children, not the engine: they are committed before the engine is tuned, and a
 * later change to any of them belongs in docs/DECISIONS.md.
 */

export type ProfileName =
  | 'knowsEverything'
  | 'typical'
  | 'struggler'
  | 'guesser'
  | 'echo'
  | 'copier'
  | 'digitSwapper';

export interface Profile {
  name: ProfileName;
  /**
   * How it answers: 'model' works sums out from what it knows; 'guesser' types a random number within a second;
   * 'echo' types something wrong first and then copies what the act-out showed; 'copier' types only what Stip
   * has shown.
   */
  kind: 'model' | 'guesser' | 'echo' | 'copier';
  /** Pages played in a day. */
  pagesPerDay: number;
  /** The chance that a fact is known at the start: facts with a factor of 2 to 5, and facts with both factors 6 to 9. */
  knowsEasy: number;
  knowsHard: number;
  /** The chance that a division fact is known when its multiplication fact is. */
  knowsDivision: number;
  /** The chance that a fact not yet known is learned each time its answer is acted out or shown. */
  learnRate: number;
  /** Seconds for an answer that is known, and for one that is counted or worked out. */
  knownSeconds: [number, number];
  workedSeconds: [number, number];
  /** The chance of a slip on something known. */
  slip: number;
  /** The chance of getting an unknown fact right: by counting a full picture, with half a picture, with none. */
  rightAtSee: number;
  rightAtHalf: number;
  rightAtBare: number;
  /** The chance of stamping or dealing by hand when a full picture allows it. */
  usesHand: number;
  /** The chance of the right number straight after a wrong one was acted out. */
  rightAfterActOut: number;
  /** One two-digit answer in this many is typed with its digits reversed (0: never). */
  swapOneIn: number;
  /** The chance of losing or adding a zero in a tens or hundreds sum. */
  zeroSlip: number;
  /** Division method: the chance of an unfair or impossible cut, a wrong subtraction, a wrong total. */
  cutError: number;
  leftError: number;
  totalError: number;
  /** The chance that a right cut is the tidy school cut. */
  tidyCut: number;
  /** Each finished division multiplies the three method error chances by this. */
  methodPractice: number;
}

const model = (part: Partial<Profile> & Pick<Profile, 'name'>): Profile => ({
  kind: 'model',
  pagesPerDay: 3,
  knowsEasy: 1,
  knowsHard: 1,
  knowsDivision: 1,
  learnRate: 1,
  knownSeconds: [2, 3],
  workedSeconds: [2, 3],
  slip: 0,
  rightAtSee: 1,
  rightAtHalf: 1,
  rightAtBare: 1,
  usesHand: 0,
  rightAfterActOut: 1,
  swapOneIn: 0,
  zeroSlip: 0,
  cutError: 0,
  leftError: 0,
  totalError: 0,
  tidyCut: 1,
  methodPractice: 1,
  ...part,
});

const typical: Profile = model({
  name: 'typical',
  knowsHard: 0.75,
  knowsDivision: 0.9,
  learnRate: 0.5,
  knownSeconds: [3, 8],
  workedSeconds: [6, 14],
  slip: 0.05,
  rightAtSee: 0.92,
  rightAtHalf: 0.7,
  rightAtBare: 0.35,
  usesHand: 0.2,
  rightAfterActOut: 0.92,
  zeroSlip: 0.05,
  cutError: 0.08,
  leftError: 0.08,
  totalError: 0.05,
  tidyCut: 0.85,
  methodPractice: 0.93,
});

export const PROFILES: Record<ProfileName, Profile> = {
  /** Always right, in 2 to 3 seconds. */
  knowsEverything: model({ name: 'knowsEverything' }),

  /**
   * Knows the easy tables and about three in four of the hard facts, learns from every answer and act-out,
   * takes 3 to 8 seconds; slips are next-door facts, small gaps and now and then swapped digits.
   */
  typical,

  /** Knows about half the facts, learns half as fast, takes 6 to 15 seconds, counts when there is a picture. */
  struggler: model({
    name: 'struggler',
    pagesPerDay: 2,
    knowsEasy: 0.6,
    knowsHard: 0.3,
    knowsDivision: 0.75,
    learnRate: 0.25,
    knownSeconds: [6, 15],
    workedSeconds: [10, 22],
    slip: 0.07,
    rightAtSee: 0.9,
    rightAtHalf: 0.55,
    rightAtBare: 0.2,
    usesHand: 0.6,
    rightAfterActOut: 0.8,
    zeroSlip: 0.1,
    cutError: 0.16,
    leftError: 0.14,
    totalError: 0.09,
    tidyCut: 0.7,
    methodPractice: 0.96,
  }),

  /** Types a random number within a second, every time. */
  guesser: model({ name: 'guesser', kind: 'guesser', knownSeconds: [0.3, 0.9] }),

  /** Types something wrong first, copies what the act-out showed, and repeats that on the repair. */
  echo: model({ name: 'echo', kind: 'echo', knownSeconds: [3, 5] }),

  /** Types only what Stip has shown. */
  copier: model({ name: 'copier', kind: 'copier', knownSeconds: [2, 4] }),

  /** As typical, with one two-digit answer in six reversed. */
  digitSwapper: { ...typical, name: 'digitSwapper', swapOneIn: 6 },
};

export const PROFILE_NAMES = Object.keys(PROFILES) as ProfileName[];
