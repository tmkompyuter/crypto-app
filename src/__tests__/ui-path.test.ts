import { methodById, MethodId, RunParams } from '../methods/defs';

const base: RunParams = {
  text: '', key: '', decrypt: false, number: '', matrix: ['', '', '', ''],
  fill: 'rows', hexInput: false, compare: '',
  rsa: { p: '', q: '', e: '', n: '', d: '', message: '' },
};
const run = (id: MethodId, p: Partial<RunParams>) => methodById(id)!.run({ ...base, ...p });

describe('same path as the UI', () => {
  test.each([
    ['aes', '00112233445566778899AABBCCDDEEFF', '000102030405060708090A0B0C0D0E0F', '69C4E0D86A7B0430D8CDB78070B4C55A'],
    ['blowfish', '0000000000000000', '0000000000000000', '4EF997456198DD78'],
  ] as const)('%s hex round trip', (id, text, key, out) => {
    const enc = run(id, { text, key, hexInput: true });
    expect(enc.output).toBe(out);
    expect(enc.steps.some((s) => /courseRound|firstRound/.test(s.key))).toBe(true);
    expect(run(id, { text: out, key, hexInput: true, decrypt: true }).output).toBe(text);
  });

  test('blowfish demo without key', () => {
    const r = run('blowfish', { text: '0000000000000000', hexInput: true });
    expect(r.steps[0].key).toBe('steps.blowfish.initialP');
  });

  test('rsa works from p, q, e alone', () => {
    const rsa = { ...base.rsa, p: '61', q: '53', e: '17', message: '65' };
    const enc = run('rsa', { rsa });
    expect(enc.output).toBe('2790');
    expect(enc.steps[0].key).toBe('steps.rsa.p');
    expect(run('rsa', { rsa: { ...rsa, message: '2790' }, decrypt: true }).output).toBe('65');
  });

  test('caesar rejects an empty shift', () => {
    expect(() => run('caesar', { text: 'ABC' })).toThrow('errors.invalidShift');
  });
});

test('playfair treats J as I before splitting pairs', () => {
  const r = run('playfair', { text: 'IJ', key: 'EASY' });
  const x = run('playfair', { text: 'II', key: 'EASY' });
  expect(r.output).toBe(x.output);
  expect(r.output).toHaveLength(4);
});
