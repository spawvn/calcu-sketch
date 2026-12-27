/**
 * Lines that are always the same and have a number in them, written out the way the voice has to say them.
 * The voice model reads words, not figures. A line that is not here is said in its pieces without a number.
 *
 * "zes-en-dertig" with its hyphens is on purpose: written as one word, the model said "zevenendertig".
 *
 * A piece of a journey line can be here as well, when the model says it wrong as it is written and a word
 * spelled another way sounds the same: before the colon it said "honderdsten" as "honderd steen".
 */
import type { Lang } from '../../src/i18n';

export const SAID_AS: Record<Lang, Record<string, string>> = {
  nl: {
    'Zie je dat getal op zijn buik? 936. Dat is alle kleur die hij heeft uitgegumd. Die bleef aan hem plakken, en hij werd groter en groter.':
      'Zie je dat getal op zijn buik? Negenhonderd zes-en-dertig. Dat is alle kleur die hij heeft uitgegumd. Die bleef aan hem plakken, en hij werd groter en groter.',
    'Daar is hij. De Gemene Gum, met 936 op zijn buik. Stempel om de trap op te komen, verdeel om de sloten te openen. En dan … snijden we hem.':
      'Daar is hij. De Gemene Gum, met negenhonderd zes-en-dertig op zijn buik. Stempel om de trap op te komen, verdeel om de sloten te openen. En dan… snijden we hem.',
    '936 : 4 = 234. Je hebt de Gemene Gum klein gekregen. Alle kleuren zijn vrij!':
      'Negenhonderd zes-en-dertig gedeeld door vier is tweehonderdvierendertig. Je hebt de Gemene Gum klein gekregen. Alle kleuren zijn vrij!',
    // "bootjes" came out as "boetjes" in this line in every take: this spelling sounds the same and keeps the "oo"
    'Alle bootjes vol, dus de sluis gaat open. Goede reis, vissen!':
      'Alle boodjes vol, dus de sluis gaat open. Goede reis, vissen!',
    // the yawn is a sound, not a word: the caption has it, the voice says the rest
    '*gaaap* Van al dat verven word ik slaperig. Zullen we de rest voor morgen bewaren? Jij mag het zeggen.':
      'Van al dat verven word ik slaperig. Zullen we de rest voor morgen bewaren? Jij mag het zeggen.',
    'Hé! Ik ben Stip. Nieuw hier: de Rekenreis, met sommen van groep 6, 7 en 8. Tik op de blauwe knop!':
      'Hé! Ik ben Stip. Nieuw hier: de Rekenreis, met sommen van groep zes, zeven en acht. Tik op de blauwe knop!',
    'Wat is groen en oefent de tafel van 3? Een kikker: 3, 6, 9, plons!':
      'Wat is groen en oefent de tafel van drie? Een kikker: drie, zes, negen, plons!',
    'Rond af op honderdsten: twee cijfers achter de komma.':
      'Rond af op honderdste: twee cijfers achter de komma.',
  },
  en: {
    "Hey! I'm Dot. New here: the maths journey, with sums for groups 6, 7 and 8. Tap the blue button!":
      "Hey! I'm Dot. New here: the maths journey, with sums for groups six, seven and eight. Tap the blue button!",
    'See the number on his belly? 936. That is all the colour he rubbed out. It stuck to him, and he grew and grew.':
      'See the number on his belly? Nine hundred and thirty-six. That is all the colour he rubbed out. It stuck to him, and he grew and grew.',
    'There he is. The Evil Eraser, 936 on his belly. Stamp to climb the stairs, share to open the locks. And then … we cut him.':
      'There he is. The Evil Eraser, nine hundred and thirty-six on his belly. Stamp to climb the stairs, share to open the locks. And then… we cut him.',
    '936 : 4 = 234. You cut the Evil Eraser down to size. All the colours are free!':
      'Nine hundred and thirty-six divided by four is two hundred and thirty-four. You cut the Evil Eraser down to size. All the colours are free!',
    '*yaaawn* All that painting has made me sleepy. Shall we save the rest for tomorrow? You decide.':
      'All that painting has made me sleepy. Shall we save the rest for tomorrow? You decide.',
  },
};
