/** Adds up what the simulated learners did, per profile, for the assertions and for the printed table. */
import { median, minutes, type PageResult, type StoryRun } from './runner';

export interface PageMean {
  id: string;
  /** How often the page was played, over all runs. */
  plays: number;
  /** First tries right over first tries, summed over all plays of the page. */
  firstTryRate: number;
  /** How many first tries that rate rests on. */
  firstTries: number;
  /** The standard error of that rate, taking each play of the page as one sample. */
  standardError: number;
  medianMinutes: number;
  maxMinutes: number;
}

export interface ProfileStats {
  profile: string;
  runs: number;
  /** Story pages played, detours included: mean, smallest and largest over the runs. */
  pagesMean: number;
  pagesMin: number;
  pagesMax: number;
  detoursMean: number;
  detoursMin: number;
  detoursMax: number;
  /** Detours per gate (chapters 1 to 4): the smallest seen in any run. */
  minDetoursPerGate: number[];
  /** First tries right over first tries, all pages after the prologue. */
  firstTryRate: number;
  /** Page time over every page played. */
  medianMinutes: number;
  maxMinutes: number;
  /** The longest fact page and the longest Cut & Share page that have a time stop. */
  maxFactMinutes: number;
  maxCutShareMinutes: number;
  maxBossMinutes: number;
  /** Maths time over maths plus scene time, and the same with drawing time counted in. */
  mathsShare: number;
  mathsShareWithDrawing: number;
  /** Of all single sums asked, the share shown with a picture (See or Half-see). */
  pictureShare: number;
  /** Of all problems played, the share that were repairs of an item missed earlier in the page. */
  repairShare: number;
  /** Per page: sums shown with a picture, items that came back as repairs, problems finished, numbers confirmed. */
  picturesPerPage: number;
  repairsPerPage: number;
  problemsPerPage: number;
  answersPerPage: number;
  plannedPerPage: number;
  /** The highest box any fact reached in any run, and secure facts and skills at the end, at most. */
  topBox: number;
  maxSecureFacts: number;
  maxSecureSkills: number;
  /** Tables placed by the probes: the fewest in any run, for × and for :. */
  minPlacedTables: number;
  minPlacedDivTables: number;
  /** The highest method level reached in any run, for small and for big splits. */
  topSmallLevel: number;
  topBigLevel: number;
  swapsTyped: number;
  swapsRecognised: number;
  /** Pages that ended on the time stop or by easing off, as a share of all pages. */
  timeStops: number;
  easedOff: number;
  perPage: PageMean[];
}

const sum = (values: number[]): number => values.reduce((a, b) => a + b, 0);
const mean = (values: number[]): number => (values.length ? sum(values) / values.length : 0);

function standardError(values: number[]): number {
  if (values.length < 2) return 1;
  const m = mean(values);
  const variance = sum(values.map((v) => (v - m) ** 2)) / (values.length - 1);
  return Math.sqrt(variance / values.length);
}

export function summarise(profile: string, runs: StoryRun[]): ProfileStats {
  const pages: PageResult[] = runs.flatMap((r) => r.pages);
  const played = pages.filter((p) => p.kind !== 'prologue');
  const byId = new Map<string, PageResult[]>();
  for (const p of played) {
    const list = byId.get(p.id) ?? [];
    list.push(p);
    byId.set(p.id, list);
  }
  const perPage: PageMean[] = [...byId.entries()].map(([id, list]) => ({
    id,
    plays: list.length,
    firstTryRate: sum(list.map((p) => p.firstRight)) / Math.max(1, sum(list.map((p) => p.firstTries))),
    firstTries: sum(list.map((p) => p.firstTries)),
    standardError: standardError(list.map((p) => p.firstRight / Math.max(1, p.firstTries))),
    medianMinutes: median(list.map((p) => minutes(p.mathsMs))),
    maxMinutes: Math.max(...list.map((p) => minutes(p.mathsMs))),
  }));
  const maths = sum(pages.map((p) => p.mathsMs));
  const scenes = sum(pages.map((p) => p.sceneMs));
  const drawing = sum(pages.map((p) => p.drawingMs));
  const stopped = played.filter((p) => p.kind === 'fact' || p.kind === 'cutshare' || p.kind === 'detour');
  const maxOf = (list: PageResult[]): number =>
    list.length ? Math.max(...list.map((p) => minutes(p.mathsMs))) : 0;
  return {
    profile,
    runs: runs.length,
    pagesMean: mean(runs.map((r) => r.pages.length)),
    pagesMin: Math.min(...runs.map((r) => r.pages.length)),
    pagesMax: Math.max(...runs.map((r) => r.pages.length)),
    detoursMean: mean(runs.map((r) => r.detours)),
    detoursMin: Math.min(...runs.map((r) => r.detours)),
    detoursMax: Math.max(...runs.map((r) => r.detours)),
    minDetoursPerGate: [0, 1, 2, 3].map((i) => Math.min(...runs.map((r) => r.detoursPerGate[i] ?? 0))),
    firstTryRate: sum(played.map((p) => p.firstRight)) / Math.max(1, sum(played.map((p) => p.firstTries))),
    medianMinutes: median(played.map((p) => minutes(p.mathsMs))),
    maxMinutes: maxOf(played),
    maxFactMinutes: maxOf(stopped.filter((p) => !p.cutShare)),
    maxCutShareMinutes: maxOf(stopped.filter((p) => p.cutShare)),
    maxBossMinutes: maxOf(played.filter((p) => p.kind === 'boss')),
    mathsShare: maths / (maths + scenes),
    mathsShareWithDrawing: maths / (maths + scenes + drawing),
    pictureShare: sum(played.map((p) => p.pictures)) / Math.max(1, sum(played.map((p) => p.sums))),
    picturesPerPage: mean(played.map((p) => p.pictures)),
    repairShare: sum(played.map((p) => p.repairs)) / Math.max(1, sum(played.map((p) => p.problems))),
    repairsPerPage: mean(played.map((p) => p.repairs)),
    problemsPerPage: mean(played.map((p) => p.problems)),
    answersPerPage: mean(played.map((p) => p.answers)),
    plannedPerPage: mean(played.map((p) => p.planned)),
    topBox: Math.max(...runs.map((r) => r.topBox)),
    maxSecureFacts: Math.max(...runs.map((r) => r.secureFacts)),
    maxSecureSkills: Math.max(...runs.map((r) => r.secureSkills)),
    minPlacedTables: Math.min(...runs.map((r) => r.placedTables)),
    minPlacedDivTables: Math.min(...runs.map((r) => r.placedDivTables)),
    topSmallLevel: Math.max(...runs.map((r) => r.learner.method.small.level)),
    topBigLevel: Math.max(...runs.map((r) => r.learner.method.big.level)),
    swapsTyped: sum(pages.map((p) => p.swapsTyped)),
    swapsRecognised: sum(pages.map((p) => p.swapsRecognised)),
    timeStops: played.filter((p) => p.end === 'timeStop').length / Math.max(1, played.length),
    easedOff: played.filter((p) => p.end === 'easedOff').length / Math.max(1, played.length),
    perPage,
  };
}

const pct = (x: number): string => `${(x * 100).toFixed(1)}%`;
const num = (x: number, digits = 1): string => x.toFixed(digits);

/** A short table of per-profile numbers, printed when SIM_RUNS is set. */
export function table(all: ProfileStats[]): string {
  const header = [
    'profile',
    'runs',
    'pages (min–max)',
    'detours (min–max)',
    'first try',
    'page min: median',
    'max',
    'max fact',
    'max C&S',
    'max boss',
    'maths',
    'with drawing',
    'pictures',
    'repairs/page',
    'repairs',
    'problems/page',
    'answers/page',
    'top box',
    'secure',
  ];
  const rows = all.map((s) => [
    s.profile,
    String(s.runs),
    `${num(s.pagesMean)} (${s.pagesMin}–${s.pagesMax})`,
    `${num(s.detoursMean)} (${s.detoursMin}–${s.detoursMax})`,
    pct(s.firstTryRate),
    num(s.medianMinutes, 2),
    num(s.maxMinutes, 2),
    num(s.maxFactMinutes, 2),
    num(s.maxCutShareMinutes, 2),
    num(s.maxBossMinutes, 2),
    pct(s.mathsShare),
    pct(s.mathsShareWithDrawing),
    pct(s.pictureShare),
    num(s.repairsPerPage, 2),
    pct(s.repairShare),
    num(s.problemsPerPage),
    num(s.answersPerPage),
    String(s.topBox),
    String(s.maxSecureFacts),
  ]);
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => (r[i] ?? '').length)));
  const line = (cells: string[]): string => cells.map((c, i) => c.padEnd(widths[i] ?? 0)).join('  ');
  return [line(header), line(widths.map((w) => '-'.repeat(w))), ...rows.map(line)].join('\n');
}

/** Per-page first-try rates and page times for one profile. */
export function pageTable(s: ProfileStats): string {
  const lines = s.perPage.map(
    (p) =>
      `  ${p.id.padEnd(9)} plays ${String(p.plays).padStart(5)}  first try ${pct(p.firstTryRate).padStart(6)}  median ${num(p.medianMinutes, 2)} min  max ${num(p.maxMinutes, 2)} min`,
  );
  return [`${s.profile}: per page`, ...lines].join('\n');
}
