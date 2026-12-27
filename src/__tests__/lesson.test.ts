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
