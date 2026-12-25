import { DICTS, LANGS, interpolate, missingKeys, translate } from '../i18n';
import { METHODS } from '../methods/defs';

describe('i18n', () => {
  test('every language has every key', () => {
    expect(missingKeys()).toEqual({ tk: [], ru: [], en: [] });
  });

  test('no empty strings', () => {
    for (const lang of LANGS) {
      for (const [key, value] of Object.entries(DICTS[lang])) {
        expect(typeof value).toBe('string');
        expect(value.trim().length).toBeGreaterThan(0);
      }
    }
  });

  test('interpolation replaces named params', () => {
    expect(interpolate('Shift {k} of {n}', { k: 3, n: 26 })).toBe('Shift 3 of 26');
    expect(interpolate('keep {missing}', {})).toBe('keep {missing}');
  });

  test('translate falls back to English then to the key', () => {
    expect(translate('tk', 'common.encrypt')).toBe('Şifrlemek');
    expect(translate('tk', 'nope.key')).toBe('nope.key');
    expect(
      translate('ru', 'warn.nonAtoZ', { letters: 'Ş Ä' })
    ).toContain('Ş Ä');
  });

  test('every method has translated title and description', () => {
    for (const m of METHODS) {
      for (const lang of LANGS) {
        expect(translate(lang, m.titleKey)).not.toBe(m.titleKey);
        expect(translate(lang, m.descKey)).not.toBe(m.descKey);
      }
    }
  });

  test('algorithm-emitted keys are all translated', () => {
    const keys = [
      'steps.caesar.prepare',
      'steps.caesar.shift',
      'steps.caesar.map',
      'steps.common.result',
      'steps.vigenere.repeatKey',
      'steps.vernam.keyStream',
      'steps.playfair.square',
      'steps.hill.det',
      'steps.railfence.pattern',
      'steps.sha.digest',
      'steps.rsa.pow',
      'steps.aes.courseRound',
      'steps.aes.addRoundKey',
      'steps.blowfish.firstRound',
      'warn.nonAtoZ',
      'warn.rsaSmallNumbers',
      'errors.hillNotInvertible',
      'info.sha.match',
    ];
    for (const key of keys) {
      for (const lang of LANGS) {
        expect(translate(lang, key)).not.toBe(key);
      }
    }
  });
});
