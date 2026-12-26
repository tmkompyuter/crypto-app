import { buildFrames, skipSection } from '../animation/frames';
import { METHODS, methodById } from '../methods/defs';

const base: any = { text: '', key: '', decrypt: false, number: '', matrix: ['', '', '', ''], fill: 'rows', hexInput: true, compare: '', rsa: { p: '', q: '', e: '', n: '', d: '', message: '' } };

test('AES animation ends every operation on the real state', () => {
  const key = '000102030405060708090A0B0C0D0E0F';
  for (const decrypt of [false, true]) {
    const res = methodById('aes')!.run({ ...base, text: '00112233445566778899AABBCCDDEEFF', key, decrypt });
    const frames = buildFrames(res.steps);
    frames.forEach((f, i) => {
      if (f.step.grid && frames[i + 1]?.step !== f.step) expect(f.grid).toEqual(f.step.grid);
    });
    expect(skipSection(frames, 0, 1)).toBeGreaterThan(0);
  }
});

test('every method can be animated from its example', () => {
  for (const m of METHODS) {
    const e = m.example;
    const res = m.run({ ...base, hexInput: false, text: e.text, key: e.key ?? '', number: e.number ?? '', matrix: e.matrix ?? base.matrix,
      rsa: e.rsa ? { ...base.rsa, ...e.rsa, message: e.text } : base.rsa });
    expect(buildFrames(res.steps).length).toBeGreaterThan(0);
  }
});
