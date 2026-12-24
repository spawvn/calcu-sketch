/**
 * The learning overview of the grown-ups page (docs/PLAN.md §4.5): this week, the journeys, the ladder of skills, the
 * times-table grid, where slips happen in the division method, and what is tricky right now. All numbers
 * come from src/core/parent.ts; this file only words them.
 */
import { useEffect, useState } from 'preact/hooks';
import { clubMembers, journeyReleased } from '../app/flow';
import { clockNow, learner, readLog } from '../app/game';
import { allDrawings, drawingsRev, settings } from '../app/services';
import type { LogEntry } from '../core/events';
import { parseItem } from '../core/items';
import { factOf, isKnown } from '../core/learner';
import {
  divisionFactsOf,
  divisionSlips,
  factHistory,
  type GridCell,
  skillStatuses,
  timesTableGrid,
  trickyFacts,
  weekStats,
} from '../core/parent';
import { TUNING } from '../core/tuning';
import { isEmpty } from '../draw/model';
import { type Key, keepSums, lang, t } from '../i18n';
import { JourneyProgress } from './JourneyProgress';

/** A fact's id as the sum a grown-up reads: `m:7:8` is 7 × 8, `d:56:7` is 56 : 7. */
export function sumOf(id: string): string {
  const [kind, a, b] = id.split(':');
  return kind === 'm' || kind === 'tm' || kind === 'sm' ? `${a} × ${b}` : `${a} : ${b}`;
}

const shortDay = (ms: number): string =>
  new Date(ms).toLocaleDateString(lang.value === 'nl' ? 'nl-NL' : 'en-GB', {
    day: 'numeric',
    month: 'short',
  });

function CellDetail({ cell, log }: { cell: GridCell; log: readonly LogEntry[] }) {
  const l = learner.value;
  const max = TUNING.box.max;
  const history = factHistory(log, cell.item).slice(-6).reverse();
  return (
    <div class="pbox" data-testid="cell-detail">
      <p>
        <strong class="num">
          {cell.a} × {cell.b} = {cell.product}
        </strong>
      </p>
      {!cell.tracked ? (
        <p>{t('parent.grid.untracked')}</p>
      ) : cell.strength === null ? (
        <p>{t('parent.grid.new')}</p>
      ) : (
        <p>
          {cell.asked === 0
            ? t('parent.grid.placed', { box: cell.strength, max })
            : t('parent.grid.fact', { asked: cell.asked, misses: cell.misses, box: cell.strength, max })}
          {cell.secure ? ` ${t('parent.grid.secure')}` : ''}
        </p>
      )}
      {cell.tracked &&
        divisionFactsOf(cell.a, cell.b).map((id) => {
          const f = factOf(l, id);
          return (
            <p key={id}>
              <span class="num">{sumOf(id)}</span>
              {': '}
              {!isKnown(f)
                ? t('parent.grid.new')
                : f.asked === 0
                  ? t('parent.grid.placed', { box: f.box, max })
                  : t('parent.grid.fact', { asked: f.asked, misses: f.misses, box: f.box, max })}
            </p>
          );
        })}
      {history.length > 0 && (
        <ul class="plist">
          {history.map((e) => (
            <li key={e.id}>
              {t(e.right ? 'parent.grid.answer.right' : 'parent.grid.answer.wrong', {
                when: shortDay(e.at),
                typed: e.typed,
                s: (e.ms / 1000).toFixed(1),
              })}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Progress() {
  const l = learner.value;
  const [log, setLog] = useState<LogEntry[]>([]);
  const [picked, setPicked] = useState<GridCell | null>(null);
  useEffect(() => {
    void readLog().then(setLog);
  }, []);
  void drawingsRev.value;

  const today = clockNow().day;
  const week = weekStats(log, today);
  const drawMinutes = Math.round(
    settings.value.drawTime.filter(([d]) => d > today - 7 && d <= today).reduce((n, [, ms]) => n + ms, 0) /
      60_000,
  );
  const made = allDrawings().filter((d) => d.kind !== 'name' && !isEmpty(d)).length;
  const alive = clubMembers().length;
  const grid = timesTableGrid(l);
  const slips = divisionSlips(l);
  const tricky = trickyFacts(l);

  return (
    <>
      <h2 class="num" id="p-week">
        {t('parent.week')}
      </h2>
      <ul class="plist" data-testid="week">
        <li>{t('parent.week.days', { n: week.days })}</li>
        <li data-testid="week-pages">{t('parent.week.pages', { n: week.pages })}</li>
        <li>{t('parent.week.minutes', { maths: Math.round(week.mathsMinutes), draw: drawMinutes })}</li>
        <li data-testid="week-answers">
          {week.firstTryRate === null
            ? t('parent.week.answers.none')
            : t('parent.week.answers', { n: week.answers, rate: Math.round(week.firstTryRate * 100) })}
        </li>
        <li>{t('parent.week.drawings', { made, alive })}</li>
      </ul>

      {journeyReleased() && <JourneyProgress />}

      <h2 class="num" id="p-ladder">
        {t('parent.ladder')}
      </h2>
      <p>{t('parent.ladder.why')}</p>
      <table class="ptable" data-testid="ladder">
        <tbody>
          {skillStatuses(l).map((s) => (
            <tr key={s.skill} data-skill={s.skill} data-status={s.status}>
              <th>{keepSums(t(`parent.skill.${s.skill}` as Key))}</th>
              <td>
                <span class={`chip ${s.status}`}>{t(`parent.status.${s.status}` as Key)}</span>
              </td>
              <td>
                {s.status === 'notStarted'
                  ? ''
                  : t(`parent.skill.${s.skill}.progress` as Key, { done: s.done, outOf: s.outOf })}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 class="num" id="p-grid">
        {t('parent.grid')}
      </h2>
      <p>{t('parent.grid.why')}</p>
      <div class="pgrid" data-testid="grid">
        <span class="gh" />
        {grid[0]?.map((c) => (
          <span key={`h${c.b}`} class="gh num">
            {c.b}
          </span>
        ))}
        {grid.map((row) => (
          <>
            <span key={`r${row[0]?.a}`} class="gh num">
              {row[0]?.a}
            </span>
            {row.map((c) => (
              <button
                key={c.item + c.a}
                type="button"
                class={`gc num ${!c.tracked ? 'gu' : c.strength === null ? 'gn' : `g${c.strength}`} ${
                  picked && picked.a === c.a && picked.b === c.b ? 'on' : ''
                }`}
                data-testid={`cell-${c.a}-${c.b}`}
                aria-label={`${c.a} × ${c.b}`}
                onClick={() => setPicked(picked && picked.a === c.a && picked.b === c.b ? null : c)}
              >
                {c.product}
              </button>
            ))}
          </>
        ))}
      </div>
      <p class="plegend">
        <span class="gc gn" /> {t('parent.grid.legend.new')} <span class="gc g0" /> <span class="gc g2" />{' '}
        <span class="gc g4" /> <span class="gc g5" /> {t('parent.grid.legend.strong')}
      </p>
      {picked && <CellDetail cell={picked} log={log} />}

      <h2 class="num" id="p-method">
        {t('parent.method')}
      </h2>
      <p>
        {t('parent.method.levels', { small: l.method.small.level, big: l.method.big.level })}{' '}
        {slips.most
          ? t('parent.method.most', { step: t(`parent.method.${slips.most}` as Key) })
          : t('parent.method.none')}
      </p>
      <table class="ptable" data-testid="method">
        <tbody>
          {slips.steps.map((s) => (
            <tr key={s.step}>
              <th>{t(`parent.method.${s.step}` as Key)}</th>
              <td>{t('parent.method.count', { misses: s.misses, tries: s.tries })}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 class="num" id="p-tricky">
        {t('parent.tricky')}
      </h2>
      {tricky.length === 0 ? (
        <p data-testid="tricky">{t('parent.tricky.none')}</p>
      ) : (
        <ul class="plist" data-testid="tricky">
          {tricky.map((f) => {
            const item = parseItem(f.item);
            return (
              <li key={f.item} data-kind={item.kind}>
                <span class="num">{sumOf(f.item)}</span>
                {': '}
                {t('parent.tricky.fact', { misses: f.misses, asked: f.asked })}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
