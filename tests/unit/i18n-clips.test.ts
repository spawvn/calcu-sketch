import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { clipId, pieces, plain, sentences } from '../../src/i18n/clips';

describe('the pieces of a line the recorded voice can say', () => {
  it('cuts a line into its sentences', () => {
    expect(sentences('Goed zo! Hoeveel is 156 : 4? Typ het getal.')).toEqual([
      'Goed zo!',
      'Hoeveel is 156 : 4?',
      'Typ het getal.',
    ]);
  });

  it('does not cut where the sentence goes on after its dots', () => {
    expect(sentences('Hij wordt wakker… en hij lacht! Dat kietelde!')).toEqual([
      'Hij wordt wakker… en hij lacht!',
      'Dat kietelde!',
    ]);
    expect(sentences('Nou ja… dat wás het.')).toEqual(['Nou ja… dat wás het.']);
  });

  it('keeps a number with a dot or a comma in one sentence', () => {
    expect(sentences('Dat kost € 1.250,50 samen. Klopt dat?')).toEqual([
      'Dat kost € 1.250,50 samen.',
      'Klopt dat?',
    ]);
  });

  it('keeps the sentences without a number, and those that follow one another together', () => {
    expect(pieces('Goed zo! Dat klopt. 6 × 14 = 84. Nu de volgende.')).toEqual([
      'Goed zo! Dat klopt.',
      'Nu de volgende.',
    ]);
    expect(pieces('156 : 4 = 39. Hoeveel blijft er over? Dat is de rest.')).toEqual([
      'Hoeveel blijft er over? Dat is de rest.',
    ]);
    expect(
      pieces('In de kan zit 1,5 liter sap. Je schenkt er 3/4 liter uit. Hoeveel blijft er over?'),
    ).toEqual(['Hoeveel blijft er over?']);
  });

  it('has nothing to say of a line that is all numbers', () => {
    expect(pieces('156 : 4 = ?')).toEqual([]);
    expect(pieces('6 rijen van 14.')).toEqual([]);
    expect(pieces('…')).toEqual([]);
  });

  it('gives a line without a number back whole', () => {
    const line = 'Hé! Hallo! Ja, jij! Ik ben Stip.';
    expect(pieces(line)).toEqual([line]);
  });

  it('reads the spaces that keep a sum on one line as ordinary spaces', () => {
    expect(plain('Hoeveel is\u00a0dat?  ')).toBe('Hoeveel is dat?');
    expect(clipId('Hoeveel is\u00a0dat?')).toBe(clipId('Hoeveel is dat?'));
  });

  it('names a piece the same way every time, and two pieces differently', () => {
    expect(clipId('Goed zo!')).toBe(clipId('Goed zo!'));
    expect(clipId('Goed zo!')).toMatch(/^[0-9a-z]{11}$/);
    expect(clipId('Goed zo!')).not.toBe(clipId('Goed zo.'));
    // the name is part of the sound files that are already made: it must never change
    expect(clipId('Hoeveel blijft er over?')).toBe('203vis038se');
  });

  it('uses no lookbehind, which Safari before 16.4 cannot read', () => {
    const src = readFileSync('src/i18n/clips.ts', 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
    expect(src).not.toMatch(/\(\?<[=!]/);
  });
});
