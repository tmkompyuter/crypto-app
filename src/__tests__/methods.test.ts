/**
 * Integration test of the method registry — the same `run` functions the UI
 * calls, so a broken wiring would fail here without a device.
 */
import { METHODS, methodById, RunParams, deriveRsa } from '../methods/defs';
import { FillMode } from '../algorithms/hill';

function params(overrides: Partial<RunParams> = {}): RunParams {
  return {
    text: '',
    key: '',
    decrypt: false,
    number: '',
    matrix: ['', '', '', ''],
    fill: 'rows' as FillMode,
    hexInput: false,
    compare: '',
    rsa: { p: '', q: '', e: '', n: '', d: '', message: '' },
    ...overrides,
  };
}

function exampleParams(id: string, decrypt = false): RunParams {
  const m = methodById(id as never)!;
  const p = params({
    text: m.example.text,
    key: m.example.key ?? '',
    number: m.example.number ?? '',
    decrypt,
  });
  if (m.example.matrix) p.matrix = m.example.matrix;
  if (m.example.rsa) {
    const { n, d } = deriveRsa(m.example.rsa.p, m.example.rsa.q, m.example.rsa.e);
    p.rsa = {
      ...m.example.rsa,
      n,
      d,
      message: m.example.text,
    };
  }
  return p;
}

describe('method registry', () => {
  test('every method has an example that produces output', () => {
    for (const m of METHODS) {
      const result = m.run(exampleParams(m.id));
      expect(`${m.id}:${result.output.length > 0}`).toBe(`${m.id}:true`);
      expect(result.steps.length).toBeGreaterThan(0);
    }
  });

  test('symmetric methods round-trip through the UI layer', () => {
    const ids = ['caesar', 'vigenere', 'vernam', 'playfair', 'hill', 'railfence'];
    for (const id of ids) {
      const m = methodById(id as never)!;
      const enc = m.run(exampleParams(id, false)).output;
      const dec = m.run({ ...exampleParams(id, true), text: enc }).output;
      expect(`${id}:${dec}`).toBe(`${id}:${m.example.text}`);
    }
  });

  test('AES round-trips through the UI layer', () => {
    const m = methodById('aes')!;
    const enc = m.run(exampleParams('aes')).output;
    const dec = m.run({ ...exampleParams('aes', true), text: enc }).output;
    expect(dec).toBe('43525950544F475241504859'); // "CRYPTOGRAPHY" in ASCII
  });

  test('Blowfish round-trips through the UI layer', () => {
    const m = methodById('blowfish')!;
    const enc = m.run(exampleParams('blowfish')).output;
    const dec = m.run({ ...exampleParams('blowfish', true), text: enc }).output;
    expect(dec).toBe('534543524554'); // "SECRET"
  });

  test('RSA encrypts and decrypts small numbers', () => {
    const m = methodById('rsa')!;
    const enc = m.run(exampleParams('rsa')).output;
    expect(enc).toBe('2790');
    const decParams = exampleParams('rsa', true);
    decParams.rsa.message = enc; // the ciphertext becomes the input number
    const dec = m.run(decParams).output;
    expect(dec).toBe('65');
  });

  test('SHA-256 method compares instead of decrypting', () => {
    const m = methodById('sha256')!;
    expect(m.hasDecrypt).toBe(false);
    const r = m.run(
      params({
        text: 'abc',
        compare:
          'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
      })
    );
    expect(r.output).toBe(
      'BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD'
    );
    expect(r.info?.key).toBe('info.sha.match');
  });

  test('Hill columns fill is accepted by the registry', () => {
    const m = methodById('hill')!;
    const r = m.run(params({ text: 'CATX', matrix: ['6', '2', '5', '3'], fill: 'columns' }));
    expect(r.output).toHaveLength(4);
  });

  test('categories group the eleven methods', () => {
    const byCat = (c: string) => METHODS.filter((m) => m.category === c).length;
    expect(byCat('classical')).toBe(6);
    expect(byCat('modern')).toBe(2);
    expect(byCat('publickey')).toBe(2);
    expect(byCat('hash')).toBe(1);
    expect(METHODS).toHaveLength(11);
  });
});
