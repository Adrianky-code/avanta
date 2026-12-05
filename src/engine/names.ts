/** Units as chains write them → as people read them. */
const UNIT: Record<string, string> = { кг: 'кг', kg: 'кг', гр: 'г', gr: 'г', г: 'г', g: 'г', мл: 'мл', ml: 'мл', л: 'л', l: 'л' };
const SIZE = /(\d+(?:[.,]\d+)?)\s*(кг|kg|гр|gr|мл|ml|г|g|л|l)\.?(?=[\s,]|$)/gi;
const LEADING_SIZE = /^(\d+(?:[.,]\d+)?)\s*(кг|kg|гр|gr|мл|ml|г|g|л|l)\.?\s+/i;

/**
 * A product name as the chain reported it, made easier to read: "500ГР МЛЯНО КАФЕ GOLD TIRA"
 * → "Мляно кафе GOLD TIRA, 500 г". Shouted Cyrillic becomes sentence case (Latin words, usually
 * brands, stay as written), units get a space and a leading pack size moves to the end.
 * Display only: matching always uses the original name.
 */
export function tidyName(raw: string): string {
  let s = raw.replace(/\s+/g, ' ').trim();
  let size = '';
  const lead = s.match(LEADING_SIZE);
  if (lead) {
    size = `${lead[1]} ${UNIT[lead[2].toLowerCase()]}`;
    s = s.slice(lead[0].length);
  }
  const letters = s.replace(/[^a-zа-я]/gi, '');
  const upper = s.replace(/[^A-ZА-Я]/g, '');
  if (letters.length >= 4 && upper.length / letters.length > 0.7) {
    s = s.split(' ').map((w) => (/[а-я]/i.test(w) ? w.toLowerCase() : w)).join(' ');
  }
  s = s.replace(SIZE, (_, n: string, u: string) => `${n} ${UNIT[u.toLowerCase()]}`);
  s = s.charAt(0).toUpperCase() + s.slice(1);
  return size ? `${s}, ${size}` : s;
}
