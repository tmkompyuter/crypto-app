import { methodById, MethodId } from '../methods/defs';
import { Step } from '../algorithms/types';

const base: any = { text: '', key: '', decrypt: false, number: '', matrix: ['', '', '', ''], fill: 'rows', hexInput: false, compare: '', rsa: { p: '', q: '', e: '', n: '', d: '', message: '' } };
const run = (id: MethodId, p: object) => methodById(id)!.run({ ...base, ...p });
const last = (s: Step[]) => s[s.length - 1].lines![0].replace(/ /g, '');

test.each(['aes', 'blowfish'] as const)('%s round traces end in the real result', (id) => {
  const key = '000102030405060708090A0B0C0D0E0F';
  const text = id === 'aes' ? '00112233445566778899AABBCCDDEEFF' : '0123456789ABCDEF';
  const enc = run(id, { text, key, hexInput: true });
  const dec = run(id, { text: enc.output, key, hexInput: true, decrypt: true });
  for (const [res, want] of [[enc, enc.output], [dec, text]] as const) {
    const block = res.steps.find((s) => s.key === 'steps.detail.block')!;
    expect(last(block.details!)).toBe(want);
  }
});

test('sha256 last traced round matches the digest', () => {
  const r = run('sha256', { text: 'abc' });
  const rounds = r.steps.find((s) => s.details)!.details![1].details!;
  expect(rounds).toHaveLength(64);
  const a = rounds[63].details![7].lines![0].slice(-8);
  expect(((0x6a09e667 + parseInt(a, 16)) >>> 0).toString(16).toUpperCase()).toBe(r.output.slice(0, 8));
});

test('elgamal round trip', () => {
  const matrix = ['467', '2', '127', '213'];
  for (let m = 0; m < 467; m++) {
    const c = run('elgamal', { text: String(m), matrix }).output;
    expect(run('elgamal', { text: c, matrix, decrypt: true }).output).toBe(String(m));
  }
  // y = 2^127 mod 467 = 132, c1 = 2^213 mod 467 = 29
  expect(run('elgamal', { text: '100', matrix }).output.startsWith('29,')).toBe(true);
});

test('every explanation used by a trace exists in all languages', () => {
  const langs = ['en', 'ru', 'tk'].map((l) => require(`../i18n/${l}`));
  const used = new Set<string>();
  const walk = (s: Step[]) => s.forEach((x) => { used.add(x.key); if (x.note) used.add(x.note); walk(x.details ?? []); });
  const key = '000102030405060708090A0B0C0D0E0F';
  walk(run('sha256', { text: 'abc' }).steps);
  walk(run('aes', { text: key, key, hexInput: true }).steps);
  walk(run('blowfish', { text: key, key, hexInput: true }).steps);
  for (const mod of langs) {
    const dict: any = mod.default ?? Object.values(mod)[0];
    expect([...used].filter((k) => !(k in dict))).toEqual([]);
  }
});
