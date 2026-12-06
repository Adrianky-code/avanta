/** Units as chains write them → as people read them. */
const UNIT: Record<string, string> = { кг: 'кг', kg: 'кг', гр: 'г', gr: 'г', г: 'г', g: 'г', мл: 'мл', ml: 'мл', л: 'л', l: 'л', бр: 'бр.', br: 'бр.' };
/** Between a number and its unit, so "500 г" never breaks over two lines. */
const NBSP = '\u00A0';
const SIZE = /(\d+(?:[.,]\d+)?)\s*(кг|kg|гр|gr|мл|ml|бр|br|г|g|л|l)\.?(?=[\s,)/]|$)/gi;
const LEADING_SIZE = /^(\d+(?:[.,]\d+)?)\s*(кг|kg|гр|gr|мл|ml|г|g|л|l)\.?\s+/i;
/** "6 X 1.5 Л": a multipack's count and size move together. */
const MULTI_SIZE = /(?:^|\s)(\d+)\s*[xхXХ*×]\s*(\d+(?:[.,]\d+)?)\s*(кг|kg|гр|gr|мл|ml|г|g|л|l)\.?(?=[\s,]|$)/i;
const MID_SIZE = /\s(\d+(?:[.,]\d+)?)\s*(кг|kg|гр|gr|мл|ml|г|g|л|l)\.?\s+(?=\S*[a-zа-я]{2})/i;

/**
 * A product name as the chain reported it, made easier to read: "500ГР МЛЯНО КАФЕ GOLD TIRA"
 * → "Мляно кафе GOLD TIRA, 500 г". Shouted Cyrillic becomes sentence case (Latin words, usually
 * brands, stay as written), units stay with their number and the pack size moves to the end.
 * Display only: matching always uses the original name.
 */
export function tidyName(raw: string): string {
  let s = raw.replace(/\s+/g, ' ').trim();
  let size = '';
  // a weight or volume at the start or in the middle ("БЕЛЛА 120Г СЕЛСКА ВИТА") moves to the end
  const multi = s.match(MULTI_SIZE);
  const lead = multi ? null : (s.match(LEADING_SIZE) ?? s.match(MID_SIZE));
  if (multi) {
    size = `${multi[1]}${NBSP}×${NBSP}${multi[2]}${NBSP}${UNIT[multi[3].toLowerCase()]}`;
    s = (s.slice(0, multi.index) + ' ' + s.slice(multi.index! + multi[0].length)).replace(/\s+/g, ' ').trim();
  } else if (lead) {
    size = `${lead[1]}${NBSP}${UNIT[lead[2].toLowerCase()]}`;
    s = (s.slice(0, lead.index) + ' ' + s.slice(lead.index! + lead[0].length)).replace(/\s+/g, ' ').trim();
  }
  const letters = s.replace(/[^a-zа-я]/gi, '');
  const upper = s.replace(/[^A-ZА-Я]/g, '');
  if (letters.length >= 4 && upper.length / letters.length > 0.7) {
    s = s.split(' ').map((w) => (/[а-я]/i.test(w) ? w.toLowerCase() : w)).join(' ');
  }
  s = s.replace(SIZE, (_, n: string, u: string) => `${n}${NBSP}${UNIT[u.toLowerCase()]}`);
  // "ЗЕЛЕ БЯЛО КГ": a bare unit at the end is the price basis
  s = s.replace(/([а-яa-z]{2})(?<!на) (кг|бр\.?)$/i, (_, w: string, u: string) => `${w} на${NBSP}${u.toLowerCase().startsWith('б') ? 'бр.' : 'кг'}`);
  s = s.charAt(0).toUpperCase() + s.slice(1);
  return size ? `${s}, ${size}` : s;
}
