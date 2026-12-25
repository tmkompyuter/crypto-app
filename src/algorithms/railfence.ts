/**
 * Rail Fence cipher: write the text in a zigzag over N rails,
 * then read rail by rail.
 */
import { AlgoError, AlgoResult, Step } from './types';
import { normalizeLetters } from './text';

/** Which rail each character of a length-n text belongs to. */
function railPattern(n: number, rails: number): number[] {
  const pattern: number[] = [];
  let rail = 0;
  let dir = 1;
  for (let i = 0; i < n; i++) {
    pattern.push(rail);
    if (rail === 0) dir = 1;
    else if (rail === rails - 1) dir = -1;
    rail += dir;
  }
  return pattern;
}

/** Fence rows rendered with dots for gaps (language-neutral). */
function fenceRows(t: string, rails: number): string[] {
  const pattern = railPattern(t.length, rails);
  const rows: string[] = [];
  for (let r = 0; r < rails; r++) {
    let line = '';
    for (let i = 0; i < t.length; i++) {
      line += pattern[i] === r ? t[i] : '.';
    }
    rows.push(line);
  }
  return rows;
}

export function railFence(
  text: string,
  rails: number,
  decrypt: boolean
): AlgoResult {
  if (!Number.isInteger(rails) || rails < 2) {
    throw new AlgoError('errors.invalidRails');
  }
  const { text: t, removed } = normalizeLetters(text);
  if (!t) throw new AlgoError('errors.emptyText');
  if (rails >= t.length) {
    throw new AlgoError('errors.railsTooBig', { n: t.length - 1 });
  }

  const warnings = removed.length
    ? [{ key: 'warn.nonAtoZ', params: { letters: removed.join(' ') } }]
    : [];

  const steps: Step[] = [];
  const pattern = railPattern(t.length, rails);
  const rows = fenceRows(t, rails);

  if (!decrypt) {
    steps.push({
      key: 'steps.railfence.pattern',
      params: { rails },
      grid: rows.map((line) => line.split('')),
    });
    // read rail by rail
    const railLines: string[] = [];
    let out = '';
    for (let r = 0; r < rails; r++) {
      let railText = '';
      for (let i = 0; i < t.length; i++) {
        if (pattern[i] === r) railText += t[i];
      }
      out += railText;
      railLines.push(`${r + 1}: ${railText}`);
    }
    steps.push({ key: 'steps.railfence.rows', lines: railLines });
    steps.push({ key: 'steps.railfence.read', lines: [out] });
    steps.push({ key: 'steps.common.result', lines: [out] });
    return { output: out, steps, warnings };
  }

  // Decrypt: split ciphertext per rail using the pattern counts, then
  // walk the zigzag picking characters in order.
  const counts: number[] = new Array(rails).fill(0);
  for (const p of pattern) counts[p]++;
  const segments: string[] = [];
  let idx = 0;
  for (let r = 0; r < rails; r++) {
    segments.push(t.slice(idx, idx + counts[r]));
    idx += counts[r];
  }
  steps.push({
    key: 'steps.railfence.segments',
    params: { rails },
    lines: segments.map((s, r) => `${r + 1}: ${s}`),
  });

  const fill = segments.map((s) => s.split(''));
  let out = '';
  const pickLines: string[] = [];
  for (let i = 0; i < t.length; i++) {
    const r = pattern[i];
    const ch = fill[r].shift()!;
    out += ch;
    pickLines.push(`${i + 1}→${r + 1}: ${ch}`);
  }
  steps.push({ key: 'steps.railfence.rebuild', lines: pickLines });
  steps.push({ key: 'steps.common.result', lines: [out] });
  return { output: out, steps, warnings };
}

/** All possible rail counts (2 .. len-1) — unknown-key mode. */
export function railFenceBruteForce(cipher: string): {
  rails: number;
  text: string;
}[] {
  const { text } = normalizeLetters(cipher);
  const res: { rails: number; text: string }[] = [];
  if (text.length < 3) return res;
  for (let r = 2; r <= text.length - 1; r++) {
    res.push({ rails: r, text: railFence(text, r, true).output });
  }
  return res;
}
