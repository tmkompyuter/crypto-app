import { caesar, caesarBruteForce } from '../caesar';
import { vigenere } from '../vigenere';
import { vernam } from '../vernam';
import { playfair, buildPlayfairSquare } from '../playfair';
import { hill, hillInverse, hillMatrix } from '../hill';
import { railFence, railFenceBruteForce } from '../railfence';
import { AlgoError } from '../types';
import { normalizeLetters, modInverse, gcd } from '../text';

describe('helpers', () => {
  test('normalizeLetters keeps A-Z and records other letters', () => {
    const r = normalizeLetters('Şeker ä 42, ok!');
    expect(r.text).toBe('EKEROK');
    expect(r.removed).toEqual(['Ş', 'ä']);
  });

  test('modInverse', () => {
    expect(modInverse(3, 26)).toBe(9);
    expect(modInverse(2, 26)).toBeNull();
    expect(gcd(4, 26)).toBe(2);
  });
});

describe('Caesar', () => {
  test('encrypt CRYPTOGRAPHICMETHOD k=7', () => {
    expect(caesar('CRYPTOGRAPHICMETHOD', 7, false).output).toBe(
      'JYFWAVNYHWOPJTLAOVK'
    );
  });

  test('decrypt round trip', () => {
    expect(caesar('JYFWAVNYHWOPJTLAOVK', 7, true).output).toBe(
      'CRYPTOGRAPHICMETHOD'
    );
  });

  test('non A-Z letters produce a warning', () => {
    const r = caesar('Привет AB', 3, false);
    expect(r.output).toBe('DE');
    expect(r.warnings?.length).toBe(1);
    expect(r.warnings?.[0].key).toBe('warn.nonAtoZ');
  });

  test('brute force returns 25 candidates', () => {
    const all = caesarBruteForce('JYFWAVNYHWOPJTLAOVK');
    expect(all).toHaveLength(25);
    expect(all.find((c) => c.shift === 7)?.text).toBe('CRYPTOGRAPHICMETHOD');
  });
});

describe('Vigenère', () => {
  test('ATTACKATDAWN + LEMON = LXFOPVEFRNHR', () => {
    expect(vigenere('ATTACKATDAWN', 'LEMON', false).output).toBe(
      'LXFOPVEFRNHR'
    );
  });

  test('decrypt round trip', () => {
    expect(vigenere('LXFOPVEFRNHR', 'LEMON', true).output).toBe(
      'ATTACKATDAWN'
    );
  });

  test('empty key throws', () => {
    expect(() => vigenere('ABC', '', false)).toThrow(AlgoError);
  });
});

describe('Vernam', () => {
  test('HELLO + XMCKL = EQNVZ', () => {
    expect(vernam('HELLO', 'XMCKL', false).output).toBe('EQNVZ');
  });

  test('decrypt round trip', () => {
    expect(vernam('EQNVZ', 'XMCKL', true).output).toBe('HELLO');
  });

  test('short key warns but still works', () => {
    const r = vernam('HELLO', 'XM', false);
    expect(r.output).toHaveLength(5);
    expect(r.warnings?.some((w) => w.key === 'warn.vernamShortKey')).toBe(true);
  });
});

describe('Playfair', () => {
  test('square from key EASY', () => {
    expect(buildPlayfairSquare('EASY')).toEqual([
      ['E', 'A', 'S', 'Y', 'B'],
      ['C', 'D', 'F', 'G', 'H'],
      ['I', 'K', 'L', 'M', 'N'],
      ['O', 'P', 'Q', 'R', 'T'],
      ['U', 'V', 'W', 'X', 'Z'],
    ]);
  });

  test('decrypt GOAROPMXDVCNGIBOCTFA with EASY', () => {
    expect(playfair('GOAROPMXDVCNGIBOCTFA', 'EASY', true).output).toBe(
      'CRYPTOGRAPHICMETHODS'
    );
  });

  test('round trip with I/J and double letters', () => {
    const enc = playfair('HIDETHEGOLDINTHETREESTUMP', 'PLAYFAIR EXAMPLE', false);
    const dec = playfair(enc.output, 'PLAYFAIR EXAMPLE', true);
    // the filler X inserted between the double E of "TREE" stays in the output
    expect(dec.output).toBe('HIDETHEGOLDINTHETREXESTUMP');
  });
});

describe('Hill 2x2', () => {
  test('key [6,2,5,3] rows: CATX -> MKEI', () => {
    expect(hill('CATX', [6, 2, 5, 3], 'rows', false).output).toBe('MKEI');
  });

  test('key [9,4,5,7] rows: GOAL -> GYSZ', () => {
    expect(hill('GOAL', [9, 4, 5, 7], 'rows', false).output).toBe('GYSZ');
  });

  test('decrypt round trip', () => {
    const enc = hill('CRYPTOGRAPHY', [9, 4, 5, 7], 'rows', false);
    expect(hill(enc.output, [9, 4, 5, 7], 'rows', true).output).toBe(
      'CRYPTOGRAPHY'
    );
  });

  test('odd length padded with X', () => {
    expect(hill('CAT', [6, 2, 5, 3], 'rows', false).output).toHaveLength(4);
  });

  test('columns fill transposes the matrix', () => {
    expect(hillMatrix([6, 2, 5, 3], 'columns')).toEqual([
      [6, 5],
      [2, 3],
    ]);
  });

  test('non-invertible key throws on decrypt', () => {
    // det = 2*2-1*2 = 2 -> gcd(2,26)=2
    expect(hillInverse([[2, 1], [2, 2]])).toBeNull();
    expect(() => hill('MKEI', [2, 1, 2, 2], 'rows', true)).toThrow(AlgoError);
    try {
      hill('MKEI', [2, 1, 2, 2], 'rows', true);
    } catch (e) {
      expect((e as AlgoError).key).toBe('errors.hillNotInvertible');
    }
  });
});

describe('Rail Fence', () => {
  test('2 rails: WEARETHEBESTSTUDENTS', () => {
    expect(railFence('WEARETHEBESTSTUDENTS', 2, false).output).toBe(
      'WAEHBSSUETERTEETTDNS'
    );
  });

  test('decrypt round trip 3 rails', () => {
    const enc = railFence('CRYPTOGRAPHYISFUN', 3, false);
    expect(railFence(enc.output, 3, true).output).toBe('CRYPTOGRAPHYISFUN');
  });

  test('invalid rails throw', () => {
    expect(() => railFence('ABC', 1, false)).toThrow(AlgoError);
  });

  test('brute force covers all rails', () => {
    const all = railFenceBruteForce('WAEHBSSUETERTEETTDNS');
    expect(all.length).toBe(18);
    expect(all.find((c) => c.rails === 2)?.text).toBe(
      'WEARETHEBESTSTUDENTS'
    );
  });
});
