/**
 * The journeys on the grown-ups page: how far the group's journey is, place by place, and which of its skills
 * are hard right now. The numbers come from src/core/parent.ts; this file only words them.
 */
import { openPlaces } from '../app/flow';
import { journey, learner } from '../app/game';
import { GROUPS } from '../core/journey';
import { type JourneySkill, journeyProgress, journeySkills } from '../core/parent';
import { type Key, keepSums, t } from '../i18n';

/** The hard skills that are listed with their numbers: the rest of a long list helps nobody. */
const HARD_SHOWN = 6;

const nameOf = (s: JourneySkill): string => keepSums(t(`title.${s.skill}` as Key));

export function JourneyProgress() {
  const state = journey.value;
  const now = journeyProgress(state.group, openPlaces(state.group), state);
  const others = GROUPS.filter((g) => g !== state.group)
    .map((g) => journeyProgress(g, openPlaces(g), state))
    .filter((p) => p.done > 0);
  const skills = journeySkills(learner.value);
  const hard = skills.filter((s) => s.status === 'hard');
  const well = skills.filter((s) => s.status === 'well');
  const practising = skills.filter((s) => s.status === 'practising');
  const started = now.done > 0;

  return (
    <>
      <h2 class="num" id="p-journey">
        {t('parent.journey')}
      </h2>
      {!started ? (
        <p data-testid="journey-none">{t('parent.journey.none', { group: state.group })}</p>
      ) : (
        <>
          <p data-testid="journey-total">
            {t('parent.journey.total', {
              group: state.group,
              done: now.done,
              pages: now.pages,
              stars: now.stars,
              max: now.pages * 3,
            })}
          </p>
          <table class="ptable" data-testid="journey-places">
            <tbody>
              {now.places.map((p) => (
                <tr key={p.place} data-place={p.place} data-status={p.status}>
                  <th>{t(`line.${p.line}` as Key)}</th>
                  <td>
                    <span class={`chip ${p.status}`}>
                      {t(
                        p.status === 'notStarted'
                          ? 'parent.status.notStarted'
                          : (`parent.journey.status.${p.status}` as Key),
                      )}
                    </span>
                  </td>
                  <td>
                    {p.status === 'notStarted'
                      ? ''
                      : `${t('parent.journey.place', { done: p.done, pages: p.pages })}, ${t(
                          'parent.journey.stars',
                          { stars: p.stars, max: p.pages * 3 },
                        )}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>{t('parent.journey.why')}</p>
        </>
      )}
      {others.map((o) => (
        <p key={o.group} data-testid={`journey-other-${o.group}`}>
          {t('parent.journey.other', { group: o.group, done: o.done })}
        </p>
      ))}
      {skills.length > 0 && (
        <>
          <h3 class="num">{t('parent.journey.hard')}</h3>
          {hard.length === 0 ? (
            <p data-testid="journey-hard">{t('parent.journey.hard.none')}</p>
          ) : (
            <>
              <ul class="plist" data-testid="journey-hard">
                {hard.slice(0, HARD_SHOWN).map((s) => (
                  <li key={s.skill} data-skill={s.skill}>
                    <strong>{nameOf(s)}</strong>{' '}
                    {t('parent.journey.skill', {
                      clean: s.clean,
                      n: s.outOf,
                      level: s.level,
                      levels: s.levels,
                    })}
                  </li>
                ))}
              </ul>
              <p>{t('parent.journey.hard.why')}</p>
            </>
          )}
          {practising.length > 0 && (
            <p data-testid="journey-practising">
              <strong>{t('parent.journey.practising')}</strong>
              {': '}
              {practising.map(nameOf).join(' · ')}
            </p>
          )}
          {well.length > 0 && (
            <p data-testid="journey-well">
              <strong>{t('parent.journey.well')}</strong>
              {': '}
              {well.map(nameOf).join(' · ')}
            </p>
          )}
        </>
      )}
    </>
  );
}
