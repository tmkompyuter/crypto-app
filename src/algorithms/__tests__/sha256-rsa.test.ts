import { sha256, sha256Hex, sha256Compare, utf8Bytes, padMessage } from '../sha256';
import {
  rsa,
  rsaGenerateKeyPair,
  rsaKeySteps,
  bigModPow,
  bigModInverse,
  isPrime,
  messageToNumber,
} from '../rsa';
import { AlgoError } from '../types';

describe('SHA-256', () => {
  test('"abc" digest', () => {
    expect(sha256Hex('abc')).toBe(
      'BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD'
    );
  });

  test('empty string digest', () => {
    expect(sha256Hex('')).toBe(
      'E3B0C44298FC1C149AFBF4C8996FB92427AE41E4649B934CA495991B7852B855'
    );
  });

  test('multi-block message (> 55 bytes)', () => {
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe(
      '248D6A61D20638B8E5C026930C3E6039A33CE45964FF2167F6ECEDD419DB06C1'
    );
  });

  test('padding adds one block when needed', () => {
    expect(padMessage(utf8Bytes('abc')).length).toBe(64);
    expect(padMessage(utf8Bytes('a'.repeat(56))).length).toBe(128);
  });

  test('compare reports match and mismatch', () => {
    const good = sha256Compare(
      'abc',
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
    expect(good.info?.key).toBe('info.sha.match');
    const bad = sha256Compare('abc', 'DEADBEEF');
    expect(bad.info?.key).toBe('info.sha.noMatch');
  });

  test('no decryption API exists (hash is one-way)', () => {
    const mod = require('../sha256');
    expect(mod.sha256Decrypt).toBeUndefined();
  });

  test('steps are produced', () => {
    const r = sha256('abc');
    expect(r.steps.length).toBeGreaterThan(3);
    expect(r.output).toHaveLength(64);
  });
});

describe('RSA', () => {
  const kp = rsaGenerateKeyPair(61n, 53n, 17n);

  test('classic key pair p=61 q=53 e=17', () => {
    expect(kp.n).toBe(3233n);
    expect(kp.phi).toBe(3120n);
    expect(kp.d).toBe(2753n);
  });

  test('encrypt 65 -> 2790', () => {
    expect(rsa('65', { n: 3233n, e: 17n }, { decrypt: false }).output).toBe(
      '2790'
    );
  });

  test('decrypt 2790 -> 65', () => {
    expect(rsa('2790', { n: 3233n, d: 2753n }, { decrypt: true }).output).toBe(
      '65'
    );
  });

  test('round trip of a larger number', () => {
    const enc = rsa('3000', { n: 3233n, e: 17n }, { decrypt: false }).output;
    expect(rsa(enc, { n: 3233n, d: 2753n }, { decrypt: true }).output).toBe('3000');
  });

  test('message too big throws', () => {
    expect(() => rsa('9999', { n: 3233n, e: 17n }, { decrypt: false })).toThrow(
      AlgoError
    );
  });

  test('non-prime input throws', () => {
    expect(() => rsaGenerateKeyPair(60n, 53n, 17n)).toThrow(AlgoError);
    expect(() => rsaGenerateKeyPair(61n, 61n, 17n)).toThrow(AlgoError);
  });

  test('exponent not coprime with phi throws', () => {
    // phi(61,53) = 3120, e = 4 shares factor 2
    expect(() => rsaGenerateKeyPair(61n, 53n, 4n)).toThrow(AlgoError);
  });

  test('missing private exponent throws', () => {
    expect(() => rsa('2790', { n: 3233n }, { decrypt: true })).toThrow(AlgoError);
  });

  test('small modulus gives an insecure warning', () => {
    const r = rsa('65', { n: 3233n, e: 17n }, { decrypt: false });
    expect(r.warnings?.some((w) => w.key === 'warn.rsaSmallNumbers')).toBe(true);
  });

  test('bigModPow / bigModInverse / isPrime', () => {
    expect(bigModPow(4n, 13n, 497n).value).toBe(445n);
    expect(bigModInverse(17n, 3120n)).toBe(2753n);
    expect(isPrime(997n)).toBe(true);
    expect(isPrime(999n)).toBe(false);
  });

  test('key setup steps contain n, phi and d', () => {
    const r = rsaKeySteps(61n, 53n, 17n);
    const joined = r.steps.map((s) => (s.lines || []).join(' ')).join(' | ');
    expect(joined).toContain('3233');
    expect(joined).toContain('3120');
    expect(joined).toContain('2753');
  });

  test('text message maps to a number', () => {
    expect(messageToNumber('HI')).toBe(0x4849n);
    expect(messageToNumber('123')).toBe(123n);
  });
});
