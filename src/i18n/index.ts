import { BG } from './bg';

export type Lang = 'bg' | 'en';

/** Bulgarian when the phone is set to Bulgarian, otherwise English. */
export function deviceLang(): Lang {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale.toLowerCase().startsWith('bg') ? 'bg' : 'en';
  } catch {
    return 'bg';
  }
}

let current: Lang = deviceLang();

/**
 * The app remounts below the profile provider when the language changes (see LanguageGate),
 * so a module-level setting is enough and engine code can translate too.
 */
export function setLang(lang: Lang) {
  current = lang;
}

export function getLang() {
  return current;
}

export const locale = () => (current === 'bg' ? 'bg-BG' : 'en-GB');

type Vars = Record<string, string | number>;

function fill(text: string, vars?: Vars) {
  return vars ? text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : text;
}

/** Translate an English interface string. `{name}` placeholders are filled from `vars`. */
export function t(en: string, vars?: Vars) {
  return fill(current === 'bg' ? (BG[en] ?? en) : en, vars);
}

/** Count-dependent text: `one` for exactly 1, otherwise `other` (Bulgarian follows the same rule). `{n}` is the count. */
export function tn(n: number, one: string, other: string, vars?: Vars) {
  return t(n === 1 ? one : other, { n, ...vars });
}

/** The name of a food, recipe or anything else that carries both. */
export function nameOf(x: { en: string; bg: string }) {
  return current === 'bg' ? x.bg : x.en;
}

export function formatDate(d: Date, opts: Intl.DateTimeFormatOptions) {
  return d.toLocaleDateString(locale(), opts);
}

/** Marks a string for translation where it is defined; translate it with t() where it is shown. */
export const msg = (en: string) => en;
