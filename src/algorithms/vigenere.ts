/** Vigenère cipher: repeating letter key, addition mod 26. */
import { AlgoError, AlgoResult, Step, Warning } from './types';
import { normalizeLetters, normalizeKey, mod } from './text';

export function vigenere(
  text: string,
  key: string,
  decrypt: boolean
): AlgoResult {
  const { text: t, removed } = normalizeLetters(text);
  const { text: k } = normalizeKey(key);
  if (!k) throw new AlgoError('errors.emptyKey');
  if (!t) throw new AlgoError('errors.emptyText');

  const warnings: Warning[] = removed.length
    ? [{ key: 'warn.nonAtoZ', params: { letters: removed.join(' ') } }]
    : [];

  const steps: Step[] = [];
  steps.push({ key: 'steps.vigenere.prepare', lines: [t] });

  // repeat key to text length
  let rep = '';
  for (let i = 0; i < t.length; i++) rep += k[i % k.length];
  steps.push({ key: 'steps.vigenere.repeatKey', lines: [rep] });

  const lines: string[] = [];
  let out = '';
  for (let i = 0; i < t.length; i++) {
    const p = t.charCodeAt(i) - 65;
    const kv = rep.charCodeAt(i) - 65;
    const c = decrypt ? mod(p - kv, 26) : mod(p + kv, 26);
    const cc = String.fromCharCode(65 + c);
    out += cc;
    lines.push(
      decrypt
        ? `${t[i]} − ${rep[i]} = ${cc}`
        : `${t[i]} + ${rep[i]} = ${cc}`
    );
  }
  steps.push({ key: 'steps.vigenere.map', lines });
  steps.push({ key: 'steps.common.result', lines: [out] });

  return { output: out, steps, warnings };
}
