/** Caesar cipher: shift each A–Z letter by k positions. */
import { AlgoError, AlgoResult, Step } from './types';
import { normalizeLetters, mod } from './text';

export function caesar(
  text: string,
  shift: number,
  decrypt: boolean
): AlgoResult {
  if (!Number.isFinite(shift)) {
    throw new AlgoError('errors.invalidShift');
  }
  const k = mod(Math.trunc(shift), 26);
  const eff = decrypt ? mod(-k, 26) : k;
  const { text: t, removed } = normalizeLetters(text);

  const steps: Step[] = [];
  const warnings = removed.length
    ? [{ key: 'warn.nonAtoZ', params: { letters: removed.join(' ') } }]
    : [];

  steps.push({ key: 'steps.caesar.prepare', lines: [t] });
  steps.push({ key: 'steps.caesar.shift', params: { k: eff } });

  const lines: string[] = [];
  let out = '';
  for (const ch of t) {
    const p = ch.charCodeAt(0) - 65;
    const c = mod(p + eff, 26);
    const cc = String.fromCharCode(65 + c);
    out += cc;
    lines.push(`${ch} → ${cc}`);
  }
  steps.push({ key: 'steps.caesar.map', lines });
  steps.push({ key: 'steps.common.result', lines: [out] });

  return { output: out, steps, warnings };
}

/** All 25 non-trivial shifts of the ciphertext (unknown-key mode). */
export function caesarBruteForce(cipher: string): {
  shift: number;
  text: string;
}[] {
  const { text } = normalizeLetters(cipher);
  const res: { shift: number; text: string }[] = [];
  for (let k = 1; k <= 25; k++) {
    res.push({ shift: k, text: caesar(text, k, true).output });
  }
  return res;
}
