/** Small helpers for driving a page by hand in tests: one state object, one call per confirmed number. */
import { pageById } from '../../src/content/curriculum';
import type { AnswerLog, LogEntry, SessionEvent } from '../../src/core/events';
import { type Clock, type Learner, newLearner } from '../../src/core/learner';
import type { PageDef } from '../../src/core/pages';
import {
  addPageTime,
  answer,
  currentView,
  type PageSession,
  requestHint,
  type StepView,
  startPage,
} from '../../src/core/session';

export const CLOCK: Clock = { now: 1_800_000_000_000, day: 20_000 };

export interface Drive {
  session: PageSession;
  learner: Learner;
  /** The events of the last call. */
  events: SessionEvent[];
  /** Every event so far, and every log entry. */
  all: SessionEvent[];
  log: LogEntry[];
  clock: Clock;
}

export function open(
  page: PageDef | string,
  learner: Learner = newLearner(),
  seed: number | string = 1,
  clock: Clock = CLOCK,
): Drive {
  const def = typeof page === 'string' ? pageById(page) : page;
  const started = startPage(learner, def, clock, seed);
  const d: Drive = { ...started, all: [], log: [], clock: { ...clock } };
  keep(d, started.events);
  return d;
}

function keep(d: Drive, events: SessionEvent[]): void {
  d.events = events;
  d.all.push(...events);
  for (const e of events) if (e.type === 'log') d.log.push(e.entry);
}

/** What is on screen. Throws when the page is finished. */
export function view(d: Drive): StepView {
  const v = currentView(d.session);
  if (!v) throw new Error('The page is finished');
  return v;
}

/** Confirms a number. Returns the events of this answer. */
export function type(d: Drive, typed: number, ms = 4000): SessionEvent[] {
  d.clock.now += ms;
  const result = answer(d.session, d.learner, typed, ms, d.clock);
  d.session = result.session;
  d.learner = result.learner;
  keep(d, result.events);
  return result.events;
}

/** Confirms the right number for whatever is on screen. */
export const right = (d: Drive, ms = 4000): SessionEvent[] => type(d, view(d).expected, ms);

/** A number the step in hand does not accept: zero for a cut, one more than the answer for anything else. */
export const wrongNumber = (v: StepView): number => (v.step === 'cut' ? 0 : v.expected + 1);

/** Confirms a wrong number for whatever is on screen. */
export const wrong = (d: Drive, ms = 4000): SessionEvent[] => type(d, wrongNumber(view(d)), ms);

export function hint(d: Drive): SessionEvent[] {
  const result = requestHint(d.session, d.learner, d.clock);
  d.session = result.session;
  d.learner = result.learner;
  keep(d, result.events);
  return result.events;
}

export function wait(d: Drive, ms: number): void {
  d.session = addPageTime(d.session, ms);
}

/** Plays the page to its end, every answer right, unless `decide` types something else. */
export function finish(
  d: Drive,
  decide: (v: StepView) => { typed: number; ms?: number } = (v) => ({ typed: v.expected }),
): Drive {
  for (let guard = 0; !d.session.finished; guard++) {
    if (guard > 3000) throw new Error(`Stuck on ${d.session.page.id}`);
    const move = decide(view(d));
    type(d, move.typed, move.ms ?? 4000);
  }
  return d;
}

export const eventsOf = <T extends SessionEvent['type']>(
  events: readonly SessionEvent[],
  kind: T,
): Extract<SessionEvent, { type: T }>[] =>
  events.filter((e): e is Extract<SessionEvent, { type: T }> => e.type === kind);

export const answersIn = (log: readonly LogEntry[]): AnswerLog[] =>
  log.filter((e): e is AnswerLog => e.kind === 'answer');

/** The problems of a page in the order they came up: item and role. */
export const problemsOf = (d: Drive): { problem: string; role: string }[] =>
  eventsOf(d.all, 'next').map((e) => ({ problem: e.problem, role: e.role }));
