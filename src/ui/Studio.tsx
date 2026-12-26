/** The studio's tools, beside the page in landscape and under it in portrait. */
import { useEffect, useRef, useState } from 'preact/hooks';
import { clockNow } from '../app/game';
import { addDrawTime } from '../app/services';
import { layout } from '../app/state';
import { MOVES, PALETTE, type SizeIndex } from '../draw/model';
import { PARTS } from '../draw/puppet';
import { C } from '../engine/sketch';
import { type Key, t } from '../i18n';
import type { StudioScene, StudioTool } from '../scenes/studio';
import { BackButton } from './BackButton';
import { SkButton } from './Button';
import { Icon, PuppetIcon } from './Icons';
import { useReadOut } from './read-out';
import { Bubble, Stip } from './Stip';

const TOOLS: StudioTool[] = ['pen', 'marker', 'eraser', 'eye'];
const SIZES: SizeIndex[] = [0, 1, 2];
const G = 8;

interface Props {
  scene: StudioScene;
  prompt: Key;
  /** Creatures get to choose how they move. */
  creature: boolean;
  onDone: () => void;
  /** Leaves the drawing as it was when it was opened. Null where the tick is the only way on. */
  onBack: (() => void) | null;
}

export function Studio({ scene, prompt, creature, onDone, onBack }: Props) {
  const l = layout.value;
  const p = l.panel;
  const land = l.orientation === 'landscape';
  // reading the signals makes the toolbar follow the scene
  const changes = scene.changed.value;
  // Drawing time for "this week" on the grown-ups page: counted while the page is in view and something was
  // drawn in the last minute, so a studio left open overnight adds nothing.
  const active = useRef(performance.now());
  useEffect(() => {
    active.current = performance.now();
  }, [changes]);
  useEffect(() => {
    const STEP = 5000;
    let owed = 0;
    const tick = window.setInterval(() => {
      if (document.visibilityState === 'visible' && performance.now() - active.current < 60_000) owed += STEP;
    }, STEP);
    return () => {
      window.clearInterval(tick);
      addDrawTime(clockNow().day, owed);
    };
  }, []);
  const tool = scene.tool.value;
  const colour = scene.colour.value;
  const size = scene.size.value;
  // read so the buttons follow what the page is doing
  void scene.busy.value;
  // the puppet workshop: creatures only, and while it is open its parts take the place of the ways to move
  const puppet = creature && scene.puppet.value;
  const part = scene.part.value;
  // The arrow leaves a drawing as it was. When something was changed Stip asks first: one touch must not throw
  // away what somebody has just made. Drawing on, or the arrow once more, puts the question away.
  // It is asked about the drawing as it stands: a next change makes it a question about something else.
  const [askedAt, setAskedAt] = useState<number | null>(null);
  const asking = askedAt === changes;
  const back = () => {
    if (!onBack) return;
    if (scene.altered) setAskedAt(asking ? null : scene.changed.peek());
    else onBack();
  };
  const line = t(
    asking
      ? 'studio.keep'
      : !puppet
        ? prompt
        : part === 'body'
          ? 'puppet.say.body'
          : part.startsWith('arm')
            ? 'puppet.say.arm'
            : 'puppet.say.leg',
  );
  useReadOut(line);
  const latched = scene.latched.value;
  const ignored = scene.ignored.value;
  const [wobble, setWobble] = useState(false);
  useEffect(() => {
    if (ignored === 0) return;
    setWobble(true);
    const id = window.setTimeout(() => setWobble(false), 500);
    return () => window.clearTimeout(id);
  }, [ignored]);

  const pad = 6;
  const iw = p.w - pad * 2;
  const ih = p.h - pad * 2;
  // column widths: one column in landscape, three in portrait
  const w1 = land ? iw : Math.floor((iw - 2 * G) * 0.36);
  const w2 = land ? iw : Math.floor((iw - 2 * G) * 0.36);
  const w3 = land ? iw : iw - 2 * G - w1 - w2;
  const headH = land ? 96 : 84;
  const toolN = creature ? 5 : 4;
  const toolW = Math.floor((w1 - (toolN - 1) * G) / toolN);
  const toolH = Math.min(toolW, land ? 72 : 64);
  const fiveW = Math.floor((w1 - 4 * G) / 5);
  const fiveH = land ? 54 : 50;
  const moveW = Math.floor((w2 - 4 * G) / 5);
  const moveH = land ? 54 : 52;
  const actH = 58;
  const doneH = land ? 70 : Math.max(76, Math.min(150, ih - actH - G));
  const colW = Math.floor((w2 - 3 * G) / 4);
  const fixed = land
    ? headH + toolH + fiveH + (creature ? moveH + G : 0) + actH + doneH + 5 * G
    : creature
      ? moveH + G
      : 0;
  const colH = Math.max(32, Math.min(64, Math.floor((ih - fixed - 3 * G) / 4)));
  const actW = Math.floor((w3 - (latched ? 2 : 1) * G) / (latched ? 3 : 2));

  const head = (
    <div class="st-row st-head" style={{ height: `${headH}px` }}>
      <Stip size={land ? 76 : 62} />
      <Bubble w={w1 - (land ? 92 : 76)} h={headH - 8} text={line} testid="studio-prompt" />
    </div>
  );
  const tools = (
    <div class="st-row">
      {TOOLS.map((k, i) => (
        <SkButton
          key={k}
          w={toolW}
          h={toolH}
          seed={40 + i}
          label={t(`tool.${k}` as Key)}
          testid={`tool-${k}`}
          active={tool === k}
          fill={tool === k ? '#fff3b8' : C.white}
          onPress={() => {
            scene.tool.value = k;
          }}
        >
          <Icon name={k} size={Math.min(44, toolH - 14)} />
        </SkButton>
      ))}
      {creature && (
        <SkButton
          w={toolW}
          h={toolH}
          seed={44}
          label={t('tool.puppet')}
          testid="tool-puppet"
          active={puppet}
          fill={puppet ? '#d7efff' : C.white}
          onPress={() => void scene.setPuppet(!scene.puppet.value)}
        >
          <PuppetIcon part="all" size={Math.min(44, toolH - 12)} />
        </SkButton>
      )}
    </div>
  );
  const sizes = (
    <div class="st-row">
      {SIZES.map((s) => {
        const dot = 6 + s * 8;
        return (
          <SkButton
            key={s}
            w={fiveW}
            h={fiveH}
            seed={50 + s}
            label={t('tool.size', { n: s + 1 })}
            testid={`size-${s}`}
            active={size === s}
            disabled={tool === 'eye'}
            fill={size === s ? '#fff3b8' : C.white}
            onPress={() => {
              scene.size.value = s;
            }}
          >
            <span
              class="dot"
              style={{
                width: `${dot}px`,
                height: `${dot}px`,
                background: tool === 'eraser' ? '#ff7fb0' : PALETTE[colour],
              }}
            />
          </SkButton>
        );
      })}
      <SkButton
        w={fiveW}
        h={fiveH}
        seed={54}
        label={t('tool.undo')}
        testid="undo"
        disabled={!scene.canUndo}
        onPress={() => scene.undo()}
      >
        <Icon name="undo" size={Math.min(36, fiveH - 14)} />
      </SkButton>
      <SkButton
        w={fiveW}
        h={fiveH}
        seed={55}
        label={t('tool.redo')}
        testid="redo"
        disabled={!scene.canRedo}
        onPress={() => scene.redo()}
      >
        <Icon name="redo" size={Math.min(36, fiveH - 14)} />
      </SkButton>
    </div>
  );
  const colours = (
    <div class="st-grid" style={{ width: `${w2}px` }}>
      {PALETTE.map((hex, i) => (
        <SkButton
          key={hex}
          w={colW}
          h={colH}
          seed={60 + i}
          r={12}
          label={t('tool.colour', { n: i + 1 })}
          testid={`colour-${i}`}
          active={colour === i}
          fill={hex}
          onPress={() => {
            scene.colour.value = i;
            if (scene.tool.value === 'eraser' || scene.tool.value === 'eye') scene.tool.value = 'pen';
          }}
        >
          {colour === i && (
            <span
              class="pick"
              style={{ background: i === 0 || i === 2 || i === 10 || i === 11 ? '#fffdf6' : C.ink }}
            />
          )}
        </SkButton>
      ))}
    </div>
  );
  const moves = puppet ? (
    <div class="st-row" data-testid="puppet-parts">
      {PARTS.map((k, i) => (
        <SkButton
          key={k}
          w={moveW}
          h={moveH}
          seed={85 + i}
          label={t(`puppet.part.${k}` as Key)}
          testid={`part-${k}`}
          active={part === k}
          fill={part === k ? '#d7efff' : C.white}
          onPress={() => {
            scene.part.value = k;
            // a part is drawn, not rubbed out or given eyes: back to the pen unless a marker is in hand
            if (scene.tool.value === 'eraser' || scene.tool.value === 'eye') scene.tool.value = 'pen';
          }}
        >
          <PuppetIcon part={k} size={Math.min(40, moveH - 10)} />
        </SkButton>
      ))}
    </div>
  ) : (
    creature && (
      <div class="st-row">
        {MOVES.map((m, i) => (
          <SkButton
            key={m}
            w={moveW}
            h={moveH}
            seed={80 + i}
            label={t(`move.${m}` as Key)}
            testid={`move-${m}`}
            active={scene.drawing.move === m}
            disabled={scene.empty}
            fill={scene.drawing.move === m ? '#d7efff' : C.white}
            onPress={() => void scene.setMove(m)}
          >
            <Icon name={m} size={Math.min(38, moveH - 12)} />
          </SkButton>
        ))}
      </div>
    )
  );
  const actions = asking ? (
    <div class="st-row">
      <SkButton
        w={w3}
        h={actH}
        seed={93}
        label={t('tool.discard')}
        testid="discard"
        fill="#ffe0d4"
        onPress={() => onBack?.()}
      >
        <span class="btn-small">{t('tool.discard')}</span>
      </SkButton>
    </div>
  ) : (
    <div class="st-row">
      <SkButton
        w={actW}
        h={actH}
        seed={90}
        label={t('tool.clear')}
        testid="clear"
        hold={700}
        disabled={scene.empty}
        fill="#ffe0d4"
        onPress={() => scene.clear()}
      >
        <Icon name="clear" size={38} />
      </SkButton>
      <SkButton
        w={actW}
        h={actH}
        seed={91}
        label={t('tool.surprise')}
        testid="surprise"
        disabled={!scene.canSurprise}
        fill="#fff3b8"
        onPress={() => void scene.surprise()}
      >
        <Icon name="surprise" size={40} />
      </SkButton>
      {latched && (
        <div class={wobble ? 'wobble' : ''}>
          <SkButton
            w={actW}
            h={actH}
            seed={92}
            label={t('studio.penOnly')}
            testid="pen-only"
            fill="#d7efff"
            onPress={() => scene.releaseLatch()}
          >
            <Icon name="pencilOnly" size={38} />
          </SkButton>
        </div>
      )}
    </div>
  );
  const done = (
    <SkButton
      w={w3}
      h={doneH}
      seed={95}
      label={t(asking ? 'tool.keep' : 'tool.done')}
      testid="done"
      fill="#8fdc78"
      onPress={onDone}
    >
      {asking ? <span class="btn-small">{t('tool.keep')}</span> : <Icon name="done" size={46} />}
    </SkButton>
  );

  return (
    <>
      <div
        class={`abs studio ${land ? 'land' : 'port'}`}
        data-testid="studio"
        style={{ left: `${p.x + pad}px`, top: `${p.y + pad}px`, width: `${iw}px`, height: `${ih}px` }}
      >
        {land ? (
          <>
            {head}
            {tools}
            {sizes}
            {colours}
            {moves}
            {actions}
            {done}
          </>
        ) : (
          <>
            <div class="st-col" style={{ width: `${w1}px` }}>
              {head}
              {tools}
              {sizes}
            </div>
            <div class="st-col" style={{ width: `${w2}px` }}>
              {colours}
              {moves}
            </div>
            <div class="st-col st-last" style={{ width: `${w3}px` }}>
              {actions}
              {done}
            </div>
          </>
        )}
      </div>
      {onBack && <BackButton onPress={back} />}
    </>
  );
}
