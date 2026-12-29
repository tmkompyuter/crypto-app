import { toSteps } from '../animation/summary';
import { buildLesson } from '../animation/lesson';
import { METHODS, methodById } from '../methods/defs';

const base: any = { text: '', key: '', decrypt: false, number: '', matrix: ['', '', '', ''], fill: 'rows', hexInput: false, compare: '', rsa: { p: '', q: '', e: '', n: '', d: '', message: '' } };

test('SHA lesson adds up to the real hash, in order', () => {
  const p = { ...base, text: 'abc' };
  const res = methodById('sha256')!.run(p);
  const pages = buildLesson('sha256', p, res.steps, res.output);
  const added = pages.filter((f) => f.step.key === 'lesson.sha.add').map((f) => f.lines[0].slice(-8));
  expect(added.join('')).toBe(res.output);
  const i = pages.findIndex((f) => f.step.key === 'lesson.sha.newWord');
  expect(pages[i - 1].step.key).toBe('lesson.sha.s1');
  expect(pages[i + 1].step.key).toBe('lesson.sha.S1');
});

test('every lesson page has its texts in all languages', () => {
  const dicts = ['en', 'ru', 'tk'].map((l) => { const m = require(`../i18n/${l}`); return m.default ?? Object.values(m)[0]; });
  for (const m of METHODS) {
    const e = m.example;
    const p: any = { ...base, text: e.text, key: e.key ?? '', number: e.number ?? '', matrix: e.matrix ?? base.matrix,
      rsa: e.rsa ? { ...base.rsa, ...e.rsa, message: e.text } : base.rsa };
    const res = m.run(p);
    for (const f of buildLesson(m.id, p, res.steps, res.output)) {
      for (const k of [f.step.key, f.step.note, ...f.path.map((s) => s.key)]) {
        if (k) for (const d of dicts) expect([k, k in d]).toEqual([k, true]);
      }
    }
  }
});

test('playfair decrypt lesson and blowfish demo lesson', () => {
  const p: any = { ...base, text: 'WTPVATUUIFPFTHRVEC', key: 'DXSGJSUO', decrypt: true };
  const res = methodById('playfair')!.run(p);
  const pages = buildLesson('playfair', p, res.steps, res.output);
  expect(pages[pages.length - 2].lines.join(' ').split('= ').pop()).toBe(res.output);
  const q: any = { ...base, text: '0000000000000000', hexInput: true };
  const demo = methodById('blowfish')!.run(q);
  expect(buildLesson('blowfish', q, demo.steps, demo.output).length).toBeGreaterThan(20);
});

test('blowfish lesson reaches the real output, with and without key, both ways', () => {
  for (const [key, decrypt] of [['', false], ['0011223344556677', false], ['0011223344556677', true]] as const) {
    const p: any = { ...base, text: '0123456789ABCDEF', key, decrypt, hexInput: true };
    const res = methodById('blowfish')!.run(p);
    const pages = buildLesson('blowfish', p, res.steps, res.output);
    expect(pages.find((f) => f.step.key === 'lesson.bf.join')!.lines[0]).toBe(res.output);
  }
});

test('elgamal lesson encrypts to the real output and opens it again', () => {
  const p: any = { ...base, text: '100', matrix: ['467', '2', '127', '213'] };
  const res = methodById('elgamal')!.run(p);
  const pages = buildLesson('elgamal', p, res.steps, res.output);
  const sent = pages.find((f) => f.step.key === 'lesson.elg.send')!.lines[0];
  expect(sent.endsWith(`(${res.output})`)).toBe(true);
  expect(pages.find((f) => f.step.key === 'lesson.elg.m2')!.lines[1]).toBe('m = 100');
});

test('show steps keeps the order and merges animation frames', () => {
  for (const m of METHODS) {
    const e = m.example;
    const p: any = { ...base, text: e.text, key: e.key ?? '', number: e.number ?? '', matrix: e.matrix ?? base.matrix,
      rsa: e.rsa ? { ...base.rsa, ...e.rsa, message: e.text } : base.rsa };
    const res = m.run(p);
    const frames = buildLesson(m.id, p, res.steps, res.output);
    const steps = toSteps(frames);
    expect(steps[steps.length - 1].details![0].lines![0]).toBe(res.output);
    expect(steps.reduce((n, s) => n + s.details!.length, 0)).toBeLessThanOrEqual(frames.length);
    expect(steps.some((s) => s.key === 'lesson.basic')).toBe(false);
  }
});
