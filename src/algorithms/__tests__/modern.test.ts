import {
  aes128,
  expandKey,
  encryptBlock,
  decryptBlock,
  courseRound,
  bytesToState,
  stateToBytes,
  SBOX,
  bytesToText,
} from '../aes';
import { hexToBytes, bytesToHex } from '../text';
import {
  blowfish,
  expandKey as bfExpandKey,
  encryptBlock as bfEncryptBlock,
  decryptBlock as bfDecryptBlock,
  blowfishNoKeyDemo,
  initialContext,
} from '../blowfish';
import { P_INIT } from '../blowfish-constants';
import { AlgoError } from '../types';

const H = (s: string) => hexToBytes(s, 'errors.invalidHex');

describe('AES-128', () => {
  test('S-box first values', () => {
    expect(SBOX.slice(0, 4)).toEqual([0x63, 0x7c, 0x77, 0x7b]);
  });

  test('FIPS-197 key expansion', () => {
    const rk = expandKey(H('2b7e151628aed2a6abf7158809cf4f3c'));
    // FIPS-197 A.1: w[4..7] = A0FAFE17 88542CB1 23A33939 2A6C7605
    expect(bytesToHex(rk[1])).toBe('A0FAFE1788542CB123A339392A6C7605');
    expect(rk).toHaveLength(11);
  });

  test('FIPS-197 appendix C.1 block: 3243f6a8... / 2b7e1516...', () => {
    const key = H('000102030405060708090a0b0c0d0e0f');
    const pt = H('00112233445566778899aabbccddeeff');
    const rk = expandKey(key);
    expect(bytesToHex(encryptBlock(pt, rk))).toBe(
      '69C4E0D86A7B0430D8CDB78070B4C55A'
    );
    expect(bytesToHex(decryptBlock(H('69C4E0D86A7B0430D8CDB78070B4C55A'), rk))).toBe(
      '00112233445566778899AABBCCDDEEFF'
    );
  });

  test('course round XOR→SubBytes→ShiftRows→MixColumns', () => {
    const key = H('000102030405060708090a0b0c0d0e0f');
    const rk = expandKey(key);
    const pt = H('00112233445566778899aabbccddeeff');
    const round = courseRound(pt, rk[0]);
    const last = round.steps[round.steps.length - 1];
    expect(last.key).toBe('steps.aes.mixColumns');
    const flat = last.grid.map((row) => row.join('')).join('');
    expect(flat).toBe('5F57F71D72F5BEB964BC3BF91592291A');
  });

  test('state is column-major', () => {
    const s = bytesToState(H('00112233445566778899aabbccddeeff'));
    expect(s[0][0]).toBe(0x00);
    expect(s[1][0]).toBe(0x11);
    expect(s[0][1]).toBe(0x44);
    expect(bytesToHex(stateToBytes(s))).toBe('00112233445566778899AABBCCDDEEFF');
  });

  test('text round trip with PKCS#7 padding', () => {
    const enc = aes128('CRYPTOGRAPHY', '0123456789abcdef', false, {
      trace: false,
    });
    expect(enc.output).toHaveLength(32); // 16-byte block → 32 hex chars
    const dec = aes128(enc.output, '0123456789abcdef', true, { trace: false });
    expect(dec.output).toBe('43525950544F475241504859');
    expect(dec.info?.key).toBe('info.text');
    expect(bytesToText(dec.output)).toBe('CRYPTOGRAPHY');
  });

  test('hex round trip, 2 blocks', () => {
    const key = '000102030405060708090a0b0c0d0e0f';
    const pt = '00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff';
    const enc = aes128(pt, key, false, {
      hexInput: true,
      trace: false,
      noPadding: true,
    });
    expect(enc.output).toHaveLength(64);
    expect(
      aes128(enc.output, key, true, {
        hexInput: true,
        trace: false,
        noPadding: true,
      }).output
    ).toBe(pt.toUpperCase());
  });

  test('key must be 16 bytes', () => {
    expect(() => aes128('ABC', 'short', false, { trace: false })).toThrow(AlgoError);
  });

  test('ciphertext length must be a multiple of 16', () => {
    expect(() =>
      aes128('0011', '0123456789abcdef', true, { hexInput: true, trace: false })
    ).toThrow(AlgoError);
  });

  test('steps include key expansion and course round', () => {
    const keys = aes128('HELLO', '0123456789abcdef', false).steps.map((s) => s.key);
    expect(keys).toContain('steps.aes.keyExpansion');
    expect(keys).toContain('steps.aes.courseRound');
  });
});

describe('Blowfish', () => {
  test('initial P-array starts with the π digits', () => {
    expect(P_INIT[0]).toBe(0x243f6a88);
    expect(P_INIT[17]).toBe(0x8979fb1b);
  });

  test('all-zero key, all-zero block → 4EF997456198DD78', () => {
    const ctx = bfExpandKey([0, 0, 0, 0, 0, 0, 0, 0]);
    const enc = bfEncryptBlock(ctx, [0, 0, 0, 0, 0, 0, 0, 0]);
    expect(bytesToHex(enc)).toBe('4EF997456198DD78');
    expect(bytesToHex(bfDecryptBlock(ctx, enc))).toBe('0000000000000000');
  });

  test('text round trip', () => {
    const enc = blowfish('SECRET', 'mykey', false, { trace: false });
    expect(enc.output).toHaveLength(16);
    const dec = blowfish(enc.output, 'mykey', true, { trace: false });
    expect(dec.output).toBe(bytesToHex(Array.from('SECRET').map((c) => c.charCodeAt(0))));
    expect(dec.info?.key).toBe('info.text');
  });

  test('hex round trip with 16-byte input', () => {
    const key = '0123456789abcdef';
    const pt = '00112233445566778899aabbccddeeff';
    const enc = blowfish(pt, key, false, {
      hexInput: true,
      trace: false,
      noPadding: true,
    });
    expect(enc.output).toHaveLength(32);
    expect(
      blowfish(enc.output, key, true, {
        hexInput: true,
        trace: false,
        noPadding: true,
      }).output
    ).toBe(pt.toUpperCase());
  });

  test('first round is shown separately with P1 = 243F6A88', () => {
    const r = blowfish('HELLO', 'k', false);
    const keys = r.steps.map((s) => s.key);
    expect(keys).toContain('steps.blowfish.firstRound');
    const pStep = r.steps.find((s) => s.key === 'steps.blowfish.xorP1');
    // with a key the schedule rewrites P, so P1 is the expanded value
    expect(pStep?.params?.p1).toBe(
      (bfExpandKey(Array.from('k').map((c) => c.charCodeAt(0))).P[0] >>> 0)
        .toString(16)
        .padStart(8, '0')
        .toUpperCase()
    );
  });

  test('no-key demo uses the initial P-array', () => {
    const r = blowfishNoKeyDemo('0000000000000000');
    expect(r.warnings?.[0].key).toBe('warn.blowfishNoKey');
    expect(r.steps[0].key).toBe('steps.blowfish.initialP');
    expect(r.output).toMatch(/^[0-9A-F]{16}$/);
    // same as the key schedule with no key XOR influence
    const ctx = initialContext();
    expect(r.output).toBe(bytesToHex(bfEncryptBlock(ctx, [0, 0, 0, 0, 0, 0, 0, 0])));
  });

  test('empty key throws', () => {
    expect(() => blowfish('ABC', '', false)).toThrow(AlgoError);
  });

  test('key longer than 56 bytes throws', () => {
    expect(() => blowfish('ABC', 'k'.repeat(57), false)).toThrow(AlgoError);
  });
});

describe('no-key-free modern ciphers are separate', () => {
  test('aes and blowfish require a key argument', () => {
    expect(() => aes128('X', '', false, { trace: false })).toThrow();
    expect(() => aes128('X', 'short', false, { trace: false })).toThrow();
    expect(() => blowfish('X', '', false, { trace: false })).toThrow();
  });
});
