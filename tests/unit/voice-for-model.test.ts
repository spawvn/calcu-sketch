import { describe, expect, it } from 'vitest';
import { forModel } from '../../scripts/voice/for-model';

describe('a line as the voice model is given it', () => {
  it('writes a unit that stands alone in full, and leaves the same letters in a word alone', () => {
    expect(forModel('Hoeveel cm is dat?', 'nl')).toBe('Hoeveel centimeter is dat?');
    expect(forModel('Dat is de oppervlakte in m².', 'nl')).toBe('Dat is de oppervlakte in vierkante meter.');
    expect(forModel('m is a bigger unit than cm.', 'en')).toBe('Metres is a bigger unit than centimetres.');
    expect(forModel('Kijk naar de maat.', 'nl')).toBe('Kijk naar de maat.');
  });

  it('says a sign in words and a word in capitals as a word', () => {
    expect(forModel('Je deed tientallen × tientallen.', 'nl')).toBe('Je deed tientallen keer tientallen.');
    expect(forModel('Dat is ZO gemeen!', 'nl')).toBe('Dat is zo gemeen!');
  });

  it('spells the words the Dutch voice stumbles over the way it says them right', () => {
    expect(forModel('De tienduizendtallen: hoeveel samen?', 'nl')).toBe(
      'De tien duizendtallen: hoeveel samen?',
    );
    expect(forModel('Hoeveel are is dat?', 'nl')).toBe('Hoeveel aare is dat?');
    expect(forModel('are is een grotere maat dan m².', 'nl')).toBe(
      'Aare is een grotere maat dan vierkante meter.',
    );
    // a word that only has the letters in it is left as it is
    expect(forModel('Hoeveel hectare is dat?', 'nl')).toBe('Hoeveel hectare is dat?');
    expect(forModel('De honderdduizendtallen staan vooraan.', 'nl')).toBe(
      'De honderdduizendtallen staan vooraan.',
    );
    // and English, where "are" is a word of its own, is not touched
    expect(forModel('How many are there?', 'en')).toBe('How many are there?');
  });
});
