/**
 * The way back. One arrow, in the same corner of the page on every screen that has a way back: the top left,
 * where it has always been on a page of sums. It goes one step back, to the screen this one was opened from,
 * and it costs nothing: what was half done waits where it was left.
 */
import { useEffect } from 'preact/hooks';
import { arrow } from '../app/goback';
import { layout } from '../app/state';
import { t } from '../i18n';
import { SkButton } from './Button';
import { Icon } from './Icons';

/** The side of the button. On a page of sums the row of stars starts clear of it (src/ui/Play.tsx). */
export const BACK_SIZE = 56;
/** How far it sits from the top and from the left of the page. */
export const BACK_INSET = 8;

export function BackButton({
  onPress,
  label,
  testid = 'back',
  disabled = false,
}: {
  onPress: () => void;
  /** What a screen reader says: where the arrow leads, when that is worth saying. */
  label?: string;
  testid?: string;
  disabled?: boolean;
}) {
  const l = layout.value;
  // the back gesture of an Android tablet presses the arrow that is showing
  useEffect(() => {
    const press = disabled ? null : onPress;
    arrow.press = press;
    return () => {
      if (arrow.press === press) arrow.press = null;
    };
  }, [onPress, disabled]);
  return (
    <div
      class="abs back-corner"
      style={{ left: `${l.page.x + BACK_INSET}px`, top: `${l.page.y + BACK_INSET}px` }}
    >
      <SkButton
        w={BACK_SIZE}
        h={BACK_SIZE}
        seed={9}
        r={12}
        label={label ?? t('common.back')}
        testid={testid}
        disabled={disabled}
        onPress={onPress}
      >
        <Icon name="back" size={32} />
      </SkButton>
    </div>
  );
}

/** The height of the row the arrow stands in, on a page that scrolls. */
export const HEAD_H = BACK_INSET + BACK_SIZE + BACK_INSET;

/**
 * The head of a page that scrolls: its title in the row of the arrow back, with a line under it. The page itself
 * begins under that line. So nothing of it can lie under the arrow, where a finger that meant a drawing or a
 * button would go back instead, and a heading that is jumped to is not covered by it.
 */
export function PageHead({ title }: { title: string }) {
  const l = layout.value;
  return (
    <div
      class="abs page-head"
      style={{
        left: `${l.page.x + 12}px`,
        top: `${l.page.y}px`,
        width: `${l.page.w - 24}px`,
        height: `${HEAD_H}px`,
      }}
    >
      <h1 class="back-head" data-testid="page-title">
        {title}
      </h1>
    </div>
  );
}
