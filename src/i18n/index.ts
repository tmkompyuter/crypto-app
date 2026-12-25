/** Translation lookup with parameter interpolation. */
import en, { Dict } from './en';
import ru from './ru';
import tk from './tk';

export type Lang = 'tk' | 'ru' | 'en';

export const LANGS: Lang[] = ['tk', 'ru', 'en'];

export const DICTS: Record<Lang, Dict> = { tk, ru, en };

export type TParams = Record<string, string | number>;

/** Replace {name} placeholders; missing params are left visible. */
export function interpolate(template: string, params?: TParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name)
      ? String(params[name])
      : match
  );
}

/** Look up `key` in `lang`, falling back to English and then to the key. */
export function translate(lang: Lang, key: string, params?: TParams): string {
  const dict = DICTS[lang] ?? DICTS.en;
  const raw =
    (dict as Record<string, string>)[key] ??
    (DICTS.en as Record<string, string>)[key] ??
    key;
  return interpolate(raw, params);
}

/** Key coverage check used by the tests (all languages, same keys). */
export function missingKeys(): Record<Lang, string[]> {
  const base = Object.keys(en);
  const out = {} as Record<Lang, string[]>;
  for (const lang of LANGS) {
    const keys = Object.keys(DICTS[lang]);
    out[lang] = base.filter((k) => !keys.includes(k));
  }
  return out;
}
