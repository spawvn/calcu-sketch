import { describe, expect, it } from 'vitest';
import { SKILLS } from '../../src/core/skills/registry';
import type { Say } from '../../src/core/skills/types';
import { type Lang, tableOf, tSay } from '../../src/i18n';
import { spoken } from '../../src/i18n/spoken';
import { everyExercise } from '../sim/skillcheck';

describe('a line as the voice says it', () => {
  it('says the divide sign, which the voice takes for a pause', () => {
    expect(spoken('156 : 4', 'nl')).toBe('156 gedeeld door 4');
    expect(spoken('Hoeveel is 156 : 4?', 'nl')).toBe('Hoeveel is 156 gedeeld door 4?');
    expect(spoken('50,88 : 9,6', 'nl')).toBe('50,88 gedeeld door 9,6');
    expect(spoken('Elke trede is : 10.', 'nl')).toBe('Elke trede is gedeeld door 10.');
    expect(spoken(': 96', 'nl')).toBe('gedeeld door 96');
    expect(spoken('156 : 4', 'en')).toBe('156 divided by 4');
    // the numbers are written the Dutch way in English too: the English voice gets a decimal point
    expect(spoken('17,5 : 2,5', 'en')).toBe('17.5 divided by 2.5');
    expect(spoken('1.250.000 is 13, 14 or 15 times as much', 'en')).toBe(
      '1250000 is 13, 14 or 15 times as much',
    );
    // a sum that is kept on one line in the bubble has other spaces
    expect(spoken('156\u00a0:\u00a04', 'nl')).toBe('156\u00a0gedeeld door\u00a04');
  });

  it('leaves the colon of a sentence and of a clock alone', () => {
    expect(spoken('De eenheden: 5', 'nl')).toBe('De eenheden: 5');
    expect(spoken('De trein gaat om 11:55.', 'nl')).toBe('De trein gaat om 11:55.');
    expect(spoken('816 − 784: deze getallen liggen dicht bij elkaar.', 'nl')).toBe(
      '816 min 784: deze getallen liggen dicht bij elkaar.',
    );
  });

  it('reads a scale as a ratio, not as a division', () => {
    expect(spoken('Een kaart heeft schaal 1 : 200.', 'nl')).toBe('Een kaart heeft schaal 1 op 200.');
    expect(spoken('Je tekent op schaal 1 : 100.000.', 'nl')).toBe('Je tekent op schaal 1 op 100.000.');
    expect(spoken('The map has scale 1 : 100.000.', 'en')).toBe('The map has scale 1 to 100000.');
  });

  it('says the minus sign and the about sign, which the voice skips', () => {
    expect(spoken('Hoeveel is er nog over? 84 − 40.', 'nl')).toBe('Hoeveel is er nog over? 84 min 40.');
    expect(spoken('Een regel met een − ervoor gaat eraf.', 'nl')).toBe(
      'Een regel met een min ervoor gaat eraf.',
    );
    expect(spoken('84 − 40', 'en')).toBe('84 minus 40');
    expect(spoken('48 ≈ 50', 'nl')).toBe('48 is ongeveer 50');
    expect(spoken('48 ≈ 50', 'en')).toBe('48 is about 50');
    // a word with a hyphen is no sum
    expect(spoken('een e-mail van 3 regels', 'nl')).toBe('een e-mail van 3 regels');
  });

  it('names a fraction, which the voice reads with "slash"', () => {
    expect(spoken('Hoeveel is 3/4 van 20?', 'nl')).toBe('Hoeveel is 3 4e van 20?');
    expect(spoken('1/2 liter', 'nl')).toBe('een half liter');
    expect(spoken('3/2', 'nl')).toBe('3 tweede');
    expect(spoken('7/20 en 1/100', 'nl')).toBe('7 20e en 1 100e');
    expect(spoken('even groot: 1/8.', 'nl')).toBe('even groot: 1 8e.');
    expect(spoken('In de kan zit 1 1/5 liter.', 'nl')).toBe('In de kan zit 1 en 1 5e liter.');
    expect(spoken('2 1/2', 'nl')).toBe('2 en een half');

    expect(spoken('How much is 3/4 of 20?', 'en')).toBe('How much is 3 quarters of 20?');
    expect(spoken('1/2 and 3/2', 'en')).toBe('1 half and 3 halves');
    expect(spoken('1/4, 2/3, 1/5, 5/8', 'en')).toBe('1 quarter, 2 thirds, 1 fifth, 5 eighths');
    expect(spoken('3/14 and 1/21', 'en')).toBe('3 14ths and 1 21st');
    expect(spoken('The jug holds 1 1/5 litres.', 'en')).toBe('The jug holds 1 and 1 fifth litres.');
  });

  it('says "is" for the equals sign in Dutch, and an amount as it is said', () => {
    expect(spoken('156 : 4 = 39', 'nl')).toBe('156 gedeeld door 4 is 39');
    expect(spoken('156 : 4 = 39', 'en')).toBe('156 divided by 4 = 39');
    expect(spoken('Het kost € 11,94.', 'nl')).toBe('Het kost 11 euro 94.');
    expect(spoken('van € 3,00 en € 3,05', 'nl')).toBe('van 3 euro en 3 euro 5');
    expect(spoken('Rond € 387 af.', 'nl')).toBe('Rond € 387 af.');
    expect(spoken('a book for € 10,15 and a pen for € 1,00', 'en')).toBe(
      'a book for 10 euros 15 and a pen for 1 euro',
    );
  });

  it('spells out a square and a cubic unit for the English voice', () => {
    expect(spoken('How many cm² is that?', 'en')).toBe('How many square centimetres is that?');
    expect(spoken('1 dm³ is 1 litre, and 4 dm is 40 cm.', 'en')).toBe(
      '1 cubic decimetres is 1 litre, and 4 decimetres is 40 cm.',
    );
    // the Dutch voice says "vierkante centimeter" by itself
    expect(spoken('Hoeveel cm² is dat?', 'nl')).toBe('Hoeveel cm² is dat?');
    expect(spoken('Hoeveel m² en hoeveel m³?', 'nl')).toBe('Hoeveel m² en hoeveel m³?');
  });

  it('writes out a bare m and l for the Dutch voice, which reads them as letters', () => {
    expect(spoken('In het echt is een boot 8 m lang.', 'nl')).toBe('In het echt is een boot 8 meter lang.');
    expect(spoken('Van m naar km zijn het 3 treden.', 'nl')).toBe('Van meter naar km zijn het 3 treden.');
    expect(spoken('Van l naar m³ is één trede. In de fles zit 2 l.', 'nl')).toBe(
      'Van liter naar m³ is één trede. In de fles zit 2 liter.',
    );
    // not inside a word, and not a shortened word
    expect(spoken("m'n melk in de emmer, 5 ml en 3 dl", 'nl')).toBe("m'n melk in de emmer, 5 ml en 3 dl");
  });

  it('keeps fractions that stand side by side apart, and a date or a longer run of slashes as it is', () => {
    expect(spoken('1/2 1/4 3/4', 'nl')).toBe('een half 1 4e 3 4e');
    expect(spoken('(1/2)', 'nl')).toBe('(een half)');
    expect(spoken('2 1/2 en 3 1/4', 'nl')).toBe('2 en een half en 3 en 1 4e');
    expect(spoken('op 24/12/2026', 'nl')).toBe('op 24/12/2026');
    expect(spoken('5 m, 12 m en 2 l', 'nl')).toBe('5 meter, 12 meter en 2 liter');
    expect(spoken('1.250.000 and 2.500', 'en')).toBe('1250000 and 2500');
  });

  it('has no pattern that looks behind itself, which an older iPad cannot read', async () => {
    const { readFileSync } = await import('node:fs');
    const code = readFileSync(new URL('../../src/i18n/spoken.ts', import.meta.url), 'utf8')
      .split('\n')
      .filter((line) => !/^\s*(\/\/|\*|\/\*)/.test(line))
      .join('\n');
    expect(code).not.toMatch(/\(\?<[=!]/);
  });

  it('leaves what the voices read well', () => {
    for (const line of ['6 × 7', '25% van 80', '0,68 × 8,3', '902 + 2153', 'Goed zo!']) {
      expect(spoken(line, 'nl')).toBe(line);
    }
  });

  it('leaves no sign the voice cannot say in any line of any skill, in both languages', () => {
    const left = /−|≈|\d\/\d|(^|\s):\s/;
    for (const lang of ['nl', 'en'] as Lang[]) {
      for (const { ex, at } of everyExercise(SKILLS.values(), 12)) {
        const lines: (Say | null | undefined)[] = [
          ex.story,
          ...ex.steps.flatMap((s) => [s.ask, s.hint?.say, ...s.slips.map((x) => x.say)]),
        ];
        for (const line of lines) {
          if (!line) continue;
          const said = spoken(tSay(line, lang), lang);
          if (left.test(said)) throw new Error(`${at} (${lang}): "${said}"`);
        }
      }
      // and the lines of the story pages, with a number where they have a blank
      for (const text of Object.values(tableOf(lang) as Record<string, string>)) {
        const said = spoken(text.replace(/\{[a-z]+\}/gi, '7'), lang);
        expect(said).not.toMatch(left);
      }
    }
  });
});
