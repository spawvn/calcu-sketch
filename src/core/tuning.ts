/**
 * Every number of the adaptive engine (docs/PLAN.md §4.3) in one table.
 * These are starting values: the simulated learners are tested against them and they are tuned after real play.
 * Any change here is a change to the plan and belongs in docs/DECISIONS.md.
 */
export const TUNING = {
  /** Answer time, in milliseconds. */
  time: {
    /** Quick: this or less for an answer of one or two digits. */
    quickMs: 5000,
    /** One second more for each further digit. */
    quickPerExtraDigitMs: 1000,
    /** Instant: this or less. */
    instantMs: 3000,
    /** A wrong answer faster than this is a guess. A right one that fast is luck and moves no box. */
    guessMs: 1000,
  },

  box: {
    max: 5,
    /** A slow first try moves a fact up only while it is below this box. */
    slowBelow: 3,
    /** An answer given with a picture lifts a fact to this box at most. */
    pictureMax: 3,
    /** Right after a hint: becomes this if it was higher. */
    afterHint: 2,
    /** Wrong, and not a guess: becomes this if it was higher. */
    afterMiss: 1,
    /** Where placement puts a fact. */
    placed: 3,
  },

  due: {
    /** Box 0 or 1: once more later in this page, and in the next page. */
    lowPages: 1,
    /** Box 2: two pages on. */
    box2Pages: 2,
    /** Box 3: tomorrow; in three days if the last answer was slow. */
    box3Days: 1,
    box3SlowDays: 3,
    box4Days: 3,
    /** Box 5: in a week, doubling after each clean review, up to four weeks. */
    box5Days: 7,
    box5MaxDays: 28,
  },

  support: {
    /** Clean answers in a row that fade a fact's support one level. */
    fadeAfterClean: 2,
    /** The same after three detours ("more support"). */
    fadeAfterCleanMoreSupport: 3,
    /** The same while the first-try rate is above the steering band. */
    fadeAfterCleanLeaningHarder: 1,
  },

  method: {
    /** Clean problems in a row that move a method level up. */
    upAfterClean: 2,
    /** This many shaky problems among the last `downWindow` move it down. */
    downAfterShaky: 2,
    downWindow: 3,
    /** After this many cuts by the player, Stip finishes the cutting with tidy cuts. */
    maxPlayerCuts: 4,
  },

  page: {
    /** A fact page plans this many actions. */
    minActions: 6,
    maxActions: 18,
    /** As many as fit about three and a half minutes. */
    targetMs: 210_000,
    /** At least this share of a fact page is its own step. */
    ownShare: 1 / 3,
    /** New facts a page, and after three detours. */
    newFacts: 3,
    newFactsMoreSupport: 2,
    /** No new facts while more than this many facts sit in box 0 or 1. */
    pauseNewAbove: 6,
    /** Due reviews offered in a day. */
    reviewsPerDay: 30,
    /** A repair comes back after this many other items. */
    repairAfterMin: 2,
    repairAfterMax: 4,
    /** A fact that stays in box 0 or 1 after a right answer comes once more after this many items. */
    againAfterMin: 3,
    againAfterMax: 5,
    /** The same item is repaired at most this often in one page; after that it waits for the next page. */
    maxRepairsPerItem: 2,
    /** Divisions on a Cut & Share page, and the review facts beside them. */
    divisionsChapter4: 3,
    divisionsChapter5Min: 2,
    divisionsChapter5Max: 3,
    /** A third division is planned in chapter 5 while the page's estimate stays under this. */
    cutShareTargetMs: 240_000,
    reviewFactsOnCutShare: 4,
    /** The time stop, on page time. */
    timeStopMs: 300_000,
    timeStopCutShareMs: 360_000,
    /** The time stop waits until this much is done. */
    timeStopMinActions: 6,
    timeStopMinDivisions: 1,
    /**
     * On a fact page, no sum of several steps (a split multiplication, a ladder) is started this close to
     * the time stop: the page ends at the next finished action, and a long one would carry it far past.
     */
    noLongSumBeforeStopMs: 60_000,
    /** Page time leaves out anything beyond this without a touch. */
    idleCapMs: 20_000,
  },

  neverStuck: {
    /** The miss at which Stip breaks the sum into small steps. */
    stepsAtMiss: 2,
    /** The miss from which Stip shows the answer. */
    showAtMiss: 3,
    /** After this many shown answers the rest of the page is easy wins … */
    easeOffAfterShown: 3,
    /** … and it ends within this many more actions. */
    easeOffActions: 4,
  },

  placement: {
    /** The order in which tables are probed. */
    tableOrder: [2, 5, 3, 4, 6, 7, 8, 9],
    /** Probing stops once this many tables in a row have failed. */
    stopAfterFailedTables: 2,
    /** Placed facts get due dates spread over this many days. */
    spreadDays: 7,
  },

  gates: {
    /** Of the facts asked so far, this share in `minBox` or higher. */
    boxShare: 0.7,
    minBox: 2,
    /** Of the last `bareWindow` first tries without a picture, this share right; fewer than `bareMin`: not met. */
    bareWindow: 20,
    bareRight: 0.8,
    bareMin: 10,
    /** Chapter 3: this many of the last `tensWindow` tens and hundreds sums right on the first try. */
    tensWindow: 20,
    tensRight: 15,
    /** Chapter 4: small splits at this method level or higher. */
    smallSplitLevel: 2,
    /** After this many detours the next chapter opens anyway, with more support. One: a way round leads somewhere. */
    maxDetours: 1,
  },

  steering: {
    /** The first-try rate over this many first tries, repairs left out … */
    window: 30,
    /** … leans easier below this … */
    low: 0.75,
    /** … and harder above this. */
    high: 0.92,
    /** No leaning before this many first tries are on record. */
    minTries: 10,
    /** Leaning easier: this many more easy wins a page. */
    extraEasyWins: 2,
  },

  secure: {
    /** A fact: right first try in `factRight` of its last `factGoes` goes without a picture … */
    factGoes: 5,
    factRight: 4,
    /** … and quick in at least this many of them ("typically in under about 5 seconds"). */
    factQuick: 3,
    /** Tens and hundreds: this first-try rate over the last `tensWindow`. */
    tensWindow: 20,
    tensRate: 0.85,
    /** Splits and remainders: `splitClean` of the last `splitWindow` with no wrong step. */
    splitWindow: 10,
    splitClean: 8,
    /** Small splits count from this level up (a freely chosen cut), big splits from this one (on paper). */
    smallSplitLevel: 2,
    bigSplitLevel: 4,
  },

  /** The player's own pace, used to plan page length (see Learner.pace). */
  pace: {
    /** How much one answer moves the running average. */
    weight: 0.08,
    /** One answer counts as at least this much, and at most this much, of the assumed time. */
    min: 0.3,
    max: 3,
    /**
     * How much longer a page takes than the builder's estimate (see Learner.overrun): where it starts, how
     * much one page moves the running average, and the least and the most one page counts as.
     */
    overrunStart: 1.2,
    overrunWeight: 0.3,
    overrunMin: 0.7,
    overrunMax: 2.5,
  },

  backPages: {
    /** Sums in a "bring to life" mini page. */
    bringToLifeSums: 3,
    /** Spare ink drops in the Ink Tower. */
    towerDrops: 3,
    /** Floors of the Ink Tower before the next, harder kind of sum takes over. */
    towerFloorsPerKind: 2,
    /** Stip's homework: wrong lines picked before Stip points at the right one. */
    homeworkPointAfter: 2,
    /** Stip's homework: wrong numbers typed before the right one is shown. */
    homeworkShowAfter: 2,
  },
} as const;

export type Tuning = typeof TUNING;
