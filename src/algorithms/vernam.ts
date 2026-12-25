/**
 * Vernam cipher (one-time-pad style over A–Z):
 * c = (p + k) mod 26, key applied positionally.
 * The key should be as long as the message; a shorter key is repeated
 * with a warning (Vigenère-like), which is NOT a true one-time pad.
 */
import { AlgoError, AlgoResult, Step, Warning } from './types';
import { normalizeLetters, normalizeKey, mod } from './text';

export function vernam(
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
  if (k.length < t.length) {
    warnings.push({ key: 'warn.vernamShortKey' });
  }

  const steps: Step[] = [];
  steps.push({ key: 'steps.vernam.prepare', lines: [t] });

  let rep = '';
  for (let i = 0; i < t.length; i++) rep += k[i % k.length];
  steps.push({ key: 'steps.vernam.keyStream', lines: [rep] });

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
        ? `${t[i]}(${p}) − ${rep[i]}(${kv}) ≡ ${c} → ${cc}`
        : `${t[i]}(${p}) + ${rep[i]}(${kv}) ≡ ${c} → ${cc}`
    );
  }
  steps.push({ key: 'steps.vernam.xor', lines });
  steps.push({ key: 'steps.common.result', lines: [out] });

  return { output: out, steps, warnings };
}
