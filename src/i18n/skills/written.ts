/** Written sums and the head arithmetic before them: what Stip says, in both languages. */
export const writtenEn = {
  'sk.add.place.0': 'ones',
  'sk.add.place.1': 'tens',
  'sk.add.place.2': 'hundreds',
  'sk.add.place.3': 'thousands',
  'sk.add.place.4': 'ten thousands',
  'sk.add.one.0': 'one',
  'sk.add.one.1': 'ten',
  'sk.add.one.2': 'hundred',
  'sk.add.one.3': 'thousand',
  'sk.add.one.4': 'ten thousand',
  // in the head
  'sk.add.tens.plus': 'Jump {n} forward from {a}.',
  'sk.add.tens.minus': 'Jump {n} back from {a}.',
  'sk.add.tens.land': 'Where do you land?',
  'sk.add.tens.over': 'First jump {n}, just past the hundred. Where do you land?',
  'sk.add.tens.then': 'Now the other {n}. Where do you land?',
  'sk.add.tens.hint': 'Count in tens. The last digit stays the same.',
  'sk.add.tens.hint.two': 'Do it in two jumps. Jump just past the hundred first, then the rest.',
  'sk.add.tens.hundred.slip': 'You passed a hundred. Look at the hundreds again.',
  'sk.add.tens.ones.slip': '{n} is {t} tens. You jumped {t} ones.',
  'sk.add.tens.whole.slip': 'You already jumped {m} of the {n}. Only the rest is left.',
  'sk.add.fill': '{a} − {b}: these numbers are close together. So fill up from {b}.',
  'sk.add.fill.hint':
    'These numbers are close together. Fill up from {a} to {b}, with a stop at the hundred.',
  'sk.add.fill.first': 'How far is it from {a} to {b}?',
  'sk.add.fill.first.hint': 'Go to the next ten first. Then on to {b}.',
  'sk.add.fill.first.hint.near': 'The next ten is already {b}. How many more do you need?',
  'sk.add.fill.then': 'And from {a} to {b}?',
  'sk.add.fill.then.hint': 'Look at what comes after the {a}.',
  'sk.add.fill.both': 'Add the two jumps. How much is {a} − {b}?',
  'sk.add.fill.both.hint': 'Put the two jumps together.',
  'sk.add.fill.ten.slip': 'That is ten too many. Count on from the ten.',
  'sk.add.fill.half.slip': 'That is one jump, with {n} at one end. There are two jumps.',
  'sk.add.fill.flip.slip':
    'You always took the smaller digit from the larger. Fill up instead: how far is it from {a} to {b}?',
  'sk.add.clever.plus': '{near} is almost {round}. Add {round}. That is {off} too many, so take {off} off.',
  'sk.add.clever.minus':
    '{near} is almost {round}. Take away {round}. That is {off} too many, so put {off} back.',
  'sk.add.clever.rough.slip': 'That is with {round}. It has to be {near}: put the {off} right.',
  'sk.add.clever.see.plus': '{sum}. {near} is almost {round}: jump {round} on first, then {off} back.',
  'sk.add.clever.see.minus': '{sum}. {near} is almost {round}: jump {round} back first, then {off} on again.',
  'sk.add.clever.jump': 'First the round jump of {round}. Where do you land?',
  'sk.add.clever.jump.hint': 'A jump of {round}: only the hundreds change.',
  'sk.add.clever.early.slip':
    'That is the answer to the whole sum already. Where does the jump of {round} land?',
  'sk.add.clever.back.plus': 'You jumped {round}, but it was {near}. That is {off} too far: go {off} back.',
  'sk.add.clever.back.minus':
    'You took {round} off, but it was {near}. That is {off} too many: put {off} back on.',
  'sk.add.clever.back.hint': 'A small jump of {off}. Look which way the arrow goes.',
  'sk.add.clever.plus.slip': 'You added {round}, and that was too many. So which way does the {off} go?',
  'sk.add.clever.minus.slip': 'You took away {round}, and that was too many. So which way does the {off} go?',
  // adding
  'sk.add.kolom': 'Start on the left, with the hundreds. Write the zeros down too.',
  'sk.add.kolom.hint': 'Add the hundreds, then the tens, then the ones. Then put those together.',
  'sk.add.kolom.lost.slip':
    'Something got lost on the way. Count every part in full, also when there is an extra hundred or ten in it.',
  'sk.add.line': 'The {place}: how many together?',
  'sk.add.line.hint': 'Add the digits of the {place} first. Then put the zeros back.',
  'sk.add.line.hint.ones': 'Does it go past 10? Then fill up to 10 first.',
  'sk.add.line.hint.small': 'Start at {x} and add {y}.',
  'sk.add.zeros.slip': 'These are {place}. Write the zeros down too.',
  'sk.add.total': 'Put the lines together. How much is it?',
  'sk.add.total.hint': 'Start with the largest number, and add one line at a time.',
  'sk.add.minus.slip': 'You took them apart. This is a plus sum: add them.',
  'sk.add.cijfer': 'Start on the right, with the ones.',
  'sk.add.cijfer.hint': 'Put the numbers under each other. Start with the ones, and add column by column.',
  'sk.add.cijfer.hint.carry':
    'Put the numbers under each other and start with the ones. Is it 10 or more? Remember the 1 for the next column.',
  'sk.add.col': 'The {place}: how many together?',
  'sk.add.col.hint': 'Add the digits that stand under each other at the {place}.',
  'sk.add.col.carry': 'The {place}, with the one you remembered. How many together?',
  'sk.add.col.carry.hint': 'Add the two digits first. Then add the small number above the column.',
  'sk.add.col.alone': 'The {place}: nothing is added here. What do you write?',
  'sk.add.col.alone.carry': 'The {place}: there is only one digit. Add what you remembered.',
  'sk.add.col.alone.carry.hint': 'Nothing stands under the {x}. Just add the small number above the column.',
  'sk.add.carry.slip': 'You had {n} to remember. Add it too.',
  'sk.add.nocarry.slip': 'That is one too many. You had nothing to remember from the column before.',
  'sk.add.digit.slip': 'That is only the last digit. Type everything the {place} come to.',
  'sk.add.carry.lost.slip':
    'You forgot what you had to remember. At 10 or more, something goes along to the next column.',
  // taking away
  'sk.sub.kolom':
    'Start on the left, with the hundreds. Not enough at a place? Then write down how many you are short.',
  'sk.sub.kolom.hint': 'Go place by place, from the left. What you are short comes off at the end.',
  'sk.sub.line': 'The {place}: how much is left?',
  'sk.sub.line.hint': 'Take {y} away from {x}.',
  'sk.sub.line.short': 'The {place}: you have {x} and {y} has to come off. How many are you short?',
  'sk.sub.line.short.hint':
    'First take away the {x} you have. How many still have to come off? That is what you are short.',
  'sk.sub.line.swap.slip':
    'You do not exchange here. You have {x} and {y} has to come off: how many are you short?',
  'sk.sub.total': 'Put the lines together. What you are short comes off.',
  'sk.sub.total.hint': 'Start with the hundreds. Look at each line: add it, or take it off?',
  'sk.sub.total.slip': 'You added what you were short. A line with − in front comes off.',
  'sk.sub.flip.slip':
    'You always took the smaller digit from the larger. But the bottom number comes off the top number.',
  'sk.sub.paid.slip': 'You exchanged, but took nothing away at the next column. There it becomes 1 less.',
  'sk.sub.plus.slip': 'You added them. This is a minus sum: take the second number away.',
  'sk.sub.cijfer': 'Start on the right, with the ones. Not enough? Then exchange.',
  'sk.sub.cijfer.hint':
    'Put the numbers under each other and start with the ones. Not enough? Exchange 1 from the next column for 10.',
  'sk.sub.cijfer.hint.zero':
    'Put the numbers under each other and start with the ones. Not enough? Exchange 1 from the next column for 10. Is there a 0? Then go one column further, and that 0 becomes a 9.',
  'sk.sub.col': 'The {place}: how many are left?',
  'sk.sub.col.hint': 'Take the bottom digit away from the top one: {y} off {x}.',
  'sk.sub.col.new.hint': 'The top digit is crossed out. Use the new one: take {y} off {x}.',
  'sk.sub.col.alone': 'The {place}: nothing comes off here. What is left?',
  'sk.sub.col.alone.hint': 'There is no digit underneath. So the {x} stays.',
  'sk.sub.col.swap':
    'The {place}: {x} − {y} will not go. Exchange 1 {one} for 10 {place}. How many are left?',
  'sk.sub.col.zero':
    'The {place}: {x} − {y} will not go, and there is a 0 beside it. So the {g} becomes {h}, and you get 10 {place}. How many are left?',
  'sk.sub.col.swap.hint': 'Exchanging is also called borrowing. Now you have {x} {place}. Take {y} away.',
  'sk.sub.col.flip.slip':
    'You took {x} away from {y}. But the bottom digit comes off the top one. So exchange first.',
  'sk.sub.old.slip': 'That is one too many. Something was exchanged here: use the new digit.',
  'sk.sub.old.zero.slip': 'You used the old digit. Something was exchanged here: use the new digit.',
  // times
  'sk.mul.kolom': '{m} × {n}. Start with the hundreds, and write the zeros down too.',
  'sk.mul.kolom.hint':
    'Do {m} times the hundreds, {m} times the tens and {m} times the ones. Then put those together.',
  'sk.mul.kolom.lost.slip':
    'Something got lost on the way. Write every part down with its zeros, and then add them.',
  'sk.mul.line': 'The {place}: how much is that?',
  'sk.mul.line.hint': 'Use the small sum: {m} × {d}. Then put the zeros of {x} back.',
  'sk.mul.line.hint.ones': 'This one is in the tables.',
  'sk.mul.zeros.slip': 'That is times {d}. But here it says {x}, so there are zeros to come.',
  'sk.mul.plus.slip': 'You added. Here it is times.',
  'sk.mul.cijfer': '{m} × {n}. Start on the right, with the ones.',
  'sk.mul.cijfer.hint': 'Put {m} under the number. Do {m} times the ones, then the tens, then the hundreds.',
  'sk.mul.cijfer.hint.carry':
    'Do {m} times the ones, then the tens, then the hundreds. Add what you remembered each time.',
  'sk.mul.col': 'The {place}: how many is that?',
  'sk.mul.col.hint': 'This one is in the tables: {m} × {d}.',
  'sk.mul.col.carry': 'The {place}: first times, then add what you remembered.',
  'sk.mul.col.carry.hint': 'First do {m} × {d}. Then add the {n} you remembered.',
  'sk.mul.carry.slip': 'You had {n} to remember. Add it too.',
  'sk.mul.early.slip': 'You added the {n} too early. First times, then add the {n}.',
  'sk.mul.carry.lost.slip': 'You forgot what you had to remember. Add it at the next column.',
  'sk.mul.two': '{m} × {n}. First the ones of {m}, then the tens.',
  'sk.mul.two.hint': 'Make two sums of it: {o} × {n} and {t} × {n}. Then add them.',
  'sk.mul.two.ones': 'The first line: times {o}. How much is it?',
  'sk.mul.two.ones.hint': 'Split the number, or work from the ones and remember.',
  'sk.mul.two.tens': 'The second line: times {t}. How much is it?',
  'sk.mul.two.tens.hint': 'You multiply by a ten, so the last digit is a 0. In front of it goes {d} × {n}.',
  'sk.mul.two.total.hint': 'Add column by column, starting with the ones.',
  'sk.mul.zero.slip': 'That is times {d}. But you do times {t}: write a 0 first.',
  'sk.mul.zero.lost.slip': 'In the line of the tens the 0 is missing. You multiply by {t} there.',
  'sk.mul.half.slip': 'That is one of the two lines. Times {t} has to be added.',
  'sk.mul.cross.slip':
    'You did tens times tens and ones times ones. But each digit of the bottom number goes times the whole top number.',
  // dividing
  'sk.div.rest': 'rest',
  'sk.div.see':
    'Take a bite off each time: a number of times {by}, the largest bite first. Work out what is left.',
  'sk.div.bite': 'Take a bite: {t} × {by} = {n}. How much is left?',
  'sk.div.bite.table':
    'Take a bite: {t} × {by} = {n}. That is {k} times as much as {unit} × {by}. How much is left?',
  'sk.div.bite.hint': 'Take {n} off. Do it in parts: first the largest part, then the rest.',
  'sk.div.bite.hint.round': 'Take {n} off in one go.',
  'sk.div.bite.hint.all': 'You take off exactly as much as there was.',
  'sk.div.total': 'How many times did you take {by} away in all?',
  'sk.div.total.hint': 'Look at the right, next to the bites. Add the times together.',
  'sk.div.total.slip': 'You missed the last bite. Add that one too.',
  'sk.div.count.slip': 'That is how many bites you took. Count how many times is in each bite.',
  'sk.div.fit': 'How many whole times does {by} fit?',
  'sk.div.hint':
    'Take big bites off: 100 times {by}, 10 times {by}, or a few of those at once. Then add up the times.',
  'sk.div.hint.tens':
    'Take big bites off: 10 times {by}, or a few tens at once. Then take smaller bites. Then add up the times.',
  'sk.div.last.slip': 'There is still something left that {by} fits into. Take one more bite.',
  'sk.div.rest.ask': 'How much is left that {by} no longer fits into?',
  'sk.div.rest.hint': 'Look at what was left after the last bite.',
  'sk.div.rest.hint.bare': 'Work out {q} × {by}. How much is missing to the number you started with?',
  'sk.div.rest.times.slip': 'That is how many times it fits. The rest is what is left over.',
  'sk.div.rest.by.slip': 'If {by} were left, it would fit once more. The rest is less than {by}.',
} as const;

export const writtenNl: Record<keyof typeof writtenEn, string> = {
  'sk.add.place.0': 'eenheden',
  'sk.add.place.1': 'tientallen',
  'sk.add.place.2': 'honderdtallen',
  'sk.add.place.3': 'duizendtallen',
  'sk.add.place.4': 'tienduizendtallen',
  'sk.add.one.0': 'eenheid',
  'sk.add.one.1': 'tiental',
  'sk.add.one.2': 'honderdtal',
  'sk.add.one.3': 'duizendtal',
  'sk.add.one.4': 'tienduizendtal',
  // in the head
  'sk.add.tens.plus': 'Spring {n} vooruit vanaf {a}.',
  'sk.add.tens.minus': 'Spring {n} terug vanaf {a}.',
  'sk.add.tens.land': 'Waar kom je uit?',
  'sk.add.tens.over': 'Spring eerst {n}, net over het honderdtal. Waar kom je uit?',
  'sk.add.tens.then': 'Nu nog {n}. Waar kom je uit?',
  'sk.add.tens.hint': 'Tel met tientallen. Het laatste cijfer blijft hetzelfde.',
  'sk.add.tens.hint.two': 'Doe het in twee sprongen. Spring eerst net over het honderdtal, dan de rest.',
  'sk.add.tens.hundred.slip': 'Je ging over een honderdtal heen. Kijk nog eens naar de honderdtallen.',
  'sk.add.tens.ones.slip': '{n} is {t} tientallen. Jij sprong {t} eenheden.',
  'sk.add.tens.whole.slip': 'Je hebt van de {n} al {m} gesprongen. Alleen de rest moet nog.',
  'sk.add.fill': '{a} − {b}: deze getallen liggen dicht bij elkaar. Vul dus aan vanaf {b}.',
  'sk.add.fill.hint':
    'Deze getallen liggen dicht bij elkaar. Vul aan van {a} tot {b}, met een stop bij het honderdtal.',
  'sk.add.fill.first': 'Hoe ver is het van {a} naar {b}?',
  'sk.add.fill.first.hint': 'Ga eerst naar het volgende tiental. Dan door naar {b}.',
  'sk.add.fill.first.hint.near': 'Het volgende tiental is al {b}. Hoeveel moet er nog bij?',
  'sk.add.fill.then': 'En van {a} naar {b}?',
  'sk.add.fill.then.hint': 'Kijk wat er na de {a} nog bij komt.',
  'sk.add.fill.both': 'Tel de twee sprongen op. Hoeveel is {a} − {b}?',
  'sk.add.fill.both.hint': 'Tel de twee sprongen bij elkaar op.',
  'sk.add.fill.ten.slip': 'Dat is tien te veel. Tel verder vanaf het tiental.',
  'sk.add.fill.half.slip': 'Dat is één sprong, met {n} aan één kant. Er zijn twee sprongen.',
  'sk.add.fill.flip.slip':
    'Je haalde steeds het kleinste cijfer van het grootste af. Vul liever aan: hoe ver is het van {a} naar {b}?',
  'sk.add.clever.plus':
    '{near} is bijna {round}. Tel er {round} bij op. Dat is {off} te veel, dus haal er {off} af.',
  'sk.add.clever.minus':
    '{near} is bijna {round}. Haal er {round} af. Dat is {off} te veel, dus doe er {off} bij.',
  'sk.add.clever.rough.slip': 'Dat is met {round}. Het moet {near} zijn: maak die {off} nog goed.',
  'sk.add.clever.see.plus':
    '{sum}. {near} is bijna {round}: spring eerst {round} verder, en dan {off} terug.',
  'sk.add.clever.see.minus':
    '{sum}. {near} is bijna {round}: spring eerst {round} terug, en dan weer {off} verder.',
  'sk.add.clever.jump': 'Eerst de ronde sprong van {round}. Waar kom je uit?',
  'sk.add.clever.jump.hint': 'Een sprong van {round}: alleen de honderdtallen veranderen.',
  'sk.add.clever.early.slip': 'Dat is al het antwoord van de hele som. Waar komt de sprong van {round} uit?',
  'sk.add.clever.back.plus': 'Je sprong {round}, maar het was {near}. Dat is {off} te ver: ga {off} terug.',
  'sk.add.clever.back.minus':
    'Je haalde er {round} af, maar het was {near}. Dat is {off} te veel: doe er {off} weer bij.',
  'sk.add.clever.back.hint': 'Een klein sprongetje van {off}. Kijk welke kant de pijl op gaat.',
  'sk.add.clever.plus.slip':
    'Je telde er {round} bij op, en dat was te veel. Welke kant moet de {off} dan op?',
  'sk.add.clever.minus.slip': 'Je haalde er {round} af, en dat was te veel. Welke kant moet de {off} dan op?',
  // adding
  'sk.add.kolom': 'Begin links, bij de honderdtallen. Schrijf de nullen ook op.',
  'sk.add.kolom.hint':
    'Tel de honderdtallen op, dan de tientallen, dan de eenheden. Tel daarna alles bij elkaar.',
  'sk.add.kolom.lost.slip':
    'Er is onderweg iets kwijtgeraakt. Tel elk stuk helemaal mee, ook als er een honderdtal of tiental extra in zit.',
  'sk.add.line': 'De {place}: hoeveel samen?',
  'sk.add.line.hint': 'Tel eerst de cijfers van de {place} op. Zet dan de nullen er weer achter.',
  'sk.add.line.hint.ones': 'Kom je over de 10? Vul dan eerst aan tot 10.',
  'sk.add.line.hint.small': 'Begin bij {x} en tel er {y} bij.',
  'sk.add.zeros.slip': 'Dit zijn {place}. Schrijf de nullen ook op.',
  'sk.add.total': 'Tel de regels bij elkaar op. Hoeveel is het?',
  'sk.add.total.hint': 'Begin met het grootste getal en tel er steeds één regel bij.',
  'sk.add.minus.slip': 'Je hebt ze van elkaar afgehaald. Dit is een plussom: tel ze bij elkaar op.',
  'sk.add.cijfer': 'Begin rechts, bij de eenheden.',
  'sk.add.cijfer.hint': 'Zet de getallen onder elkaar. Begin bij de eenheden en tel kolom voor kolom op.',
  'sk.add.cijfer.hint.carry':
    'Zet de getallen onder elkaar en begin bij de eenheden. Is het 10 of meer? Onthoud de 1 voor de volgende kolom.',
  'sk.add.col': 'De {place}: hoeveel samen?',
  'sk.add.col.hint': 'Tel de cijfers op die bij de {place} onder elkaar staan.',
  'sk.add.col.carry': 'De {place}, met wat je hebt onthouden erbij. Hoeveel samen?',
  'sk.add.col.carry.hint': 'Tel eerst de twee cijfers op. Doe dan het kleine cijfer boven de kolom erbij.',
  'sk.add.col.alone': 'De {place}: hier komt niets bij. Wat schrijf je op?',
  'sk.add.col.alone.carry': 'De {place}: er staat maar één cijfer. Tel erbij wat je hebt onthouden.',
  'sk.add.col.alone.carry.hint':
    'Er staat niets onder de {x}. Doe alleen het kleine cijfer boven de kolom erbij.',
  'sk.add.carry.slip': 'Je moest nog {n} onthouden. Tel die er ook bij.',
  'sk.add.nocarry.slip': 'Dat is één te veel. Je had niets onthouden van de vorige kolom.',
  'sk.add.digit.slip': 'Dat is alleen het laatste cijfer. Typ alles wat je bij de {place} krijgt.',
  'sk.add.carry.lost.slip':
    'Je bent vergeten wat je moest onthouden. Bij 10 of meer gaat er iets mee naar de volgende kolom.',
  // taking away
  'sk.sub.kolom':
    'Begin links, bij de honderdtallen. Heb je ergens te weinig? Schrijf dan op hoeveel je tekort komt.',
  'sk.sub.kolom.hint': 'Werk per plaats, van links af. Wat je tekort komt, gaat er aan het eind af.',
  'sk.sub.line': 'De {place}: hoeveel blijft er over?',
  'sk.sub.line.hint': 'Haal {y} van {x} af.',
  'sk.sub.line.short': 'De {place}: je hebt {x} en er moet {y} af. Hoeveel kom je tekort?',
  'sk.sub.line.short.hint':
    'Haal eerst de {x} weg die je hebt. Hoeveel moet er dan nog af? Dat is je tekort.',
  'sk.sub.line.swap.slip': 'Hier wissel je niets in. Je hebt {x} en er moet {y} af: hoeveel kom je tekort?',
  'sk.sub.total': 'Neem de regels samen. Een tekort gaat eraf.',
  'sk.sub.total.hint': 'Begin met de honderdtallen. Kijk bij elke regel: komt het erbij of gaat het eraf?',
  'sk.sub.total.slip': 'Je hebt het tekort erbij geteld. Een regel met een − ervoor gaat eraf.',
  'sk.sub.flip.slip':
    'Je haalde steeds het kleinste cijfer van het grootste af. Maar het onderste getal gaat van het bovenste af.',
  'sk.sub.paid.slip':
    'Je hebt ingewisseld, maar bij de volgende kolom niets weggehaald. Daar wordt het 1 minder.',
  'sk.sub.plus.slip': 'Je hebt ze opgeteld. Dit is een minsom: haal het tweede getal eraf.',
  'sk.sub.cijfer': 'Begin rechts, bij de eenheden. Gaat het niet? Wissel dan in.',
  'sk.sub.cijfer.hint':
    'Zet de getallen onder elkaar en begin bij de eenheden. Gaat het niet? Wissel 1 van de volgende kolom in voor 10.',
  'sk.sub.cijfer.hint.zero':
    'Zet de getallen onder elkaar en begin bij de eenheden. Gaat het niet? Wissel 1 van de volgende kolom in voor 10. Staat daar een 0? Ga dan een kolom verder, en die 0 wordt een 9.',
  'sk.sub.col': 'De {place}: hoeveel blijven er over?',
  'sk.sub.col.hint': 'Haal het onderste cijfer van het bovenste af: {y} van de {x}.',
  'sk.sub.col.new.hint':
    'Het bovenste cijfer is doorgestreept. Reken met het nieuwe: haal {y} van de {x} af.',
  'sk.sub.col.alone': 'De {place}: hier gaat niets af. Wat blijft er over?',
  'sk.sub.col.alone.hint': 'Er staat geen cijfer onder. Dus de {x} blijft staan.',
  'sk.sub.col.swap':
    'De {place}: {x} − {y} gaat niet. Wissel 1 {one} in voor 10 {place}. Hoeveel blijven er over?',
  'sk.sub.col.zero':
    'De {place}: {x} − {y} gaat niet, en ernaast staat een 0. Dus wordt de {g} een {h}, en krijg jij er 10 {place} bij. Hoeveel blijven er over?',
  'sk.sub.col.swap.hint': 'Inwisselen heet ook wel lenen. Je hebt nu {x} {place}. Haal er {y} af.',
  'sk.sub.col.flip.slip':
    'Je haalde {x} van {y} af. Maar het onderste cijfer gaat van het bovenste af. Dus eerst inwisselen.',
  'sk.sub.old.slip': 'Dat is één te veel. Hier is iets ingewisseld: reken met het nieuwe cijfer.',
  'sk.sub.old.zero.slip':
    'Je rekende met het oude cijfer. Hier is iets ingewisseld: reken met het nieuwe cijfer.',
  // times
  'sk.mul.kolom': '{m} × {n}. Begin bij de honderdtallen en schrijf de nullen ook op.',
  'sk.mul.kolom.hint':
    'Doe {m} keer de honderdtallen, {m} keer de tientallen en {m} keer de eenheden. Tel daarna alles op.',
  'sk.mul.kolom.lost.slip':
    'Er is onderweg iets kwijtgeraakt. Schrijf elk stuk op met de nullen erbij en tel dan alles op.',
  'sk.mul.line': 'De {place}: hoeveel is dat?',
  'sk.mul.line.hint': 'Gebruik de kleine som: {m} × {d}. Zet dan de nullen van {x} er weer achter.',
  'sk.mul.line.hint.ones': 'Deze som komt uit de tafels.',
  'sk.mul.zeros.slip': 'Dat is keer {d}. Maar hier staat {x}, dus er horen nog nullen bij.',
  'sk.mul.plus.slip': 'Je hebt opgeteld. Hier is het keer.',
  'sk.mul.cijfer': '{m} × {n}. Begin rechts, bij de eenheden.',
  'sk.mul.cijfer.hint':
    'Zet {m} onder het getal. Doe {m} keer de eenheden, dan de tientallen, dan de honderdtallen.',
  'sk.mul.cijfer.hint.carry':
    'Doe {m} keer de eenheden, dan de tientallen, dan de honderdtallen. Tel er steeds bij wat je hebt onthouden.',
  'sk.mul.col': 'De {place}: hoeveel is dat?',
  'sk.mul.col.hint': 'Deze som komt uit de tafels: {m} × {d}.',
  'sk.mul.col.carry': 'De {place}: eerst keer, dan erbij wat je hebt onthouden.',
  'sk.mul.col.carry.hint': 'Doe eerst {m} × {d}. Tel dan de {n} erbij die je hebt onthouden.',
  'sk.mul.carry.slip': 'Je moest nog {n} onthouden. Tel die er ook bij.',
  'sk.mul.early.slip': 'Je telde de {n} er te vroeg bij. Eerst keer, dan de {n} erbij.',
  'sk.mul.carry.lost.slip': 'Je bent vergeten wat je moest onthouden. Tel het erbij in de volgende kolom.',
  'sk.mul.two': '{m} × {n}. Eerst de eenheden van {m}, dan de tientallen.',
  'sk.mul.two.hint': 'Maak er twee sommen van: {o} × {n} en {t} × {n}. Tel ze dan op.',
  'sk.mul.two.ones': 'De eerste regel: keer {o}. Hoeveel is het?',
  'sk.mul.two.ones.hint': 'Splits het getal, of werk vanaf de eenheden en onthoud.',
  'sk.mul.two.tens': 'De tweede regel: keer {t}. Hoeveel is het?',
  'sk.mul.two.tens.hint': 'Je doet keer een tiental, dus achteraan komt een 0. Daarvoor komt {d} × {n}.',
  'sk.mul.two.total.hint': 'Tel kolom voor kolom op. Begin bij de eenheden.',
  'sk.mul.zero.slip': 'Dat is keer {d}. Maar je doet keer {t}: schrijf eerst een 0 op.',
  'sk.mul.zero.lost.slip': 'In de regel van de tientallen mist de 0. Je doet daar keer {t}.',
  'sk.mul.half.slip': 'Dat is één van de twee regels. Keer {t} moet er nog bij.',
  'sk.mul.cross.slip':
    'Je deed tientallen keer tientallen en eenheden keer eenheden. Maar elk cijfer van het onderste getal gaat keer het hele bovenste getal.',
  // dividing
  'sk.div.rest': 'rest',
  'sk.div.see':
    'Haal er steeds een hap af: een aantal keer {by}, de grootste hap eerst. Reken uit wat er overblijft.',
  'sk.div.bite': 'Neem een hap: {t} × {by} = {n}. Hoeveel blijft er over?',
  'sk.div.bite.table':
    'Neem een hap: {t} × {by} = {n}. Dat is {k} keer zoveel als {unit} × {by}. Hoeveel blijft er over?',
  'sk.div.bite.hint': 'Haal {n} eraf. Doe het in stukken: eerst het grootste stuk, dan de rest.',
  'sk.div.bite.hint.round': 'Haal {n} er in één keer af.',
  'sk.div.bite.hint.all': 'Je haalt er precies evenveel af als er nog was.',
  'sk.div.total': 'Hoeveel keer heb je {by} er samen afgehaald?',
  'sk.div.total.hint': 'Kijk rechts, naast de happen. Tel op hoeveel keer het was.',
  'sk.div.total.slip': 'Je bent de laatste hap vergeten. Tel die er ook bij.',
  'sk.div.count.slip': 'Dat is hoeveel happen je nam. Tel hoeveel keer er in elke hap zit.',
  'sk.div.fit': 'Hoeveel hele keren past {by} erin?',
  'sk.div.hint':
    'Haal er grote happen af: 100 keer {by}, 10 keer {by}, of een paar daarvan tegelijk. Tel dan op hoeveel keer het was.',
  'sk.div.hint.tens':
    'Haal er grote happen af: 10 keer {by}, of een paar keer 10 tegelijk. Neem daarna kleinere happen. Tel dan op hoeveel keer het was.',
  'sk.div.last.slip': 'Er is nog iets over waar {by} in past. Neem nog een hap.',
  'sk.div.rest.ask': 'Hoeveel is er over waar {by} niet meer in past?',
  'sk.div.rest.hint': 'Kijk wat er na de laatste hap nog over was.',
  'sk.div.rest.hint.bare': 'Reken {q} × {by} uit. Hoeveel mis je nog tot het getal waar je mee begon?',
  'sk.div.rest.times.slip': 'Dat is hoeveel keer het past. De rest is wat er overblijft.',
  'sk.div.rest.by.slip': 'Was er {by} over, dan paste het nog een keer. De rest is kleiner dan {by}.',
};
