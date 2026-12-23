/**
 * Stip's homework (docs/PLAN.md §3.7): a division Stip has worked out with one line wrong. The player finds
 * the line and types the number that should stand there. Only the count of sheets put right is kept; the
 * sheet in hand is made again from that count, so it is the same sheet until it is right.
 */
import { signal } from '@preact/signals';
import {
  answerHomework,
  type Homework,
  type HomeworkEvent,
  type HomeworkSlip,
  homeworkKinds,
  makeHomework,
  pickHomeworkLine,
} from '../core/backpages';
import { learner } from './game';
import { settings, updateSettings } from './services';
import { say } from './talk';

/** The sheet on the page, and which one it is. */
export const homework = signal<Homework | null>(null);
let sheetNo = -1;

const SLIPS: readonly HomeworkSlip[] = ['share', 'total', 'left'];

/**
 * The sheet with this number. The first one is a small division with a wrong share, the easiest slip to see;
 * after that the kinds of division the player has met take turns, and so do the three kinds of slip.
 */
export function homeworkSheet(n: number): Homework {
  const kinds = homeworkKinds(learner.peek());
  const kind = kinds[n % kinds.length] ?? 'small';
  const slip = SLIPS[(n + Math.floor(n / 3)) % SLIPS.length];
  return makeHomework(`homework:${n}`, kind, slip);
}

/** The sheet to check: the one in hand until it is right, then the next. */
export function openHomework(): Homework {
  const n = settings.peek().homeworkDone;
  const cur = homework.peek();
  if (cur && !cur.solved && sheetNo === n) return cur;
  const sheet = homeworkSheet(n);
  sheetNo = n;
  homework.value = sheet;
  return sheet;
}

/** What Stip says first about a sheet: the sum in words, so the voice can read it. */
export function greetHomework(sheet: Homework): void {
  if (sheet.picked !== null && !sheet.solved) say('homework.which');
  else say('homework.hello', { n: sheet.whole, d: sheet.divisor });
}

/** The player taps a line of the sheet. */
export function pickLine(line: number): HomeworkEvent[] {
  const cur = homework.peek();
  if (!cur) return [];
  const res = pickHomeworkLine(cur, line);
  homework.value = res.homework;
  return res.events;
}

/** The player types the number that should stand in the line. A sheet put right is counted at once. */
export function typeNumber(typed: number): HomeworkEvent[] {
  const cur = homework.peek();
  if (!cur) return [];
  const res = answerHomework(cur, typed);
  homework.value = res.homework;
  if (res.homework.solved && !cur.solved) updateSettings({ homeworkDone: settings.peek().homeworkDone + 1 });
  return res.events;
}

/** The game was started over or read again: no sheet is in hand. */
export function dropHomework(): void {
  homework.value = null;
  sheetNo = -1;
}
