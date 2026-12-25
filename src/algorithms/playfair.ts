/**
 * Playfair cipher.
 * - 5×5 square built from the key (I/J share one cell), then A–Z without J.
 * - Digraphs; identical letters are split with filler X; odd length padded X.
 * - Same row → shift right; same column → shift down; else rectangle swap.
 */
import { AlgoError, AlgoResult, Step, Warning } from './types';
import { normalizeLetters, normalizeKey } from './text';

export type PlayfairSquare = string[][];

/** Build the 5×5 Playfair square. */
export function buildPlayfairSquare(key: string): PlayfairSquare {
  const { text: k } = normalizeKey(key);
  const seen: string[] = [];
  const add = (ch: string) => {
    const c = ch === 'J' ? 'I' : ch;
    if (!seen.includes(c)) seen.push(c);
  };
  for (const ch of k) add(ch);
  for (const ch of 'ABCDEFGHIKLMNOPQRSTUVWXYZ') add(ch);
  const square: PlayfairSquare = [];
  for (let r = 0; r < 5; r++) square.push(seen.slice(r * 5, r * 5 + 5));
  return square;
}

function findPos(square: PlayfairSquare, ch: string): [number, number] {
  const target = ch === 'J' ? 'I' : ch;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      if (square[r][c] === target) return [r, c];
    }
  }
  return [-1, -1]; // unreachable for A–Z
}

/** Split plaintext into digraphs, inserting filler X as needed. */
function toDigraphs(t: string): Array<[string, string]> {
  const digraphs: Array<[string, string]> = [];
  let i = 0;
  while (i < t.length) {
    const a = t[i];
    let b = i + 1 < t.length ? t[i + 1] : 'X';
    if (a === b) {
      b = 'X';
      i += 1; // consume only `a`; the twin starts the next pair
    } else {
      i += 2;
    }
    digraphs.push([a, b]);
  }
  return digraphs;
}

export function playfair(
  text: string,
  key: string,
  decrypt: boolean
): AlgoResult {
  const { text: t, removed } = normalizeLetters(text);
  if (!t) throw new AlgoError('errors.emptyText');
  if (!normalizeKey(key).text) throw new AlgoError('errors.emptyKey');

  const warnings: Warning[] = removed.length
    ? [{ key: 'warn.nonAtoZ', params: { letters: removed.join(' ') } }]
    : [];

  const square = buildPlayfairSquare(key);
  const steps: Step[] = [];
  steps.push({ key: 'steps.playfair.square', grid: square });

  let digraphs: Array<[string, string]>;
  if (decrypt) {
    // ciphertext must be even; pad an odd tail with X
    const padded = t.length % 2 === 1 ? t + 'X' : t;
    digraphs = [];
    for (let i = 0; i < padded.length; i += 2) {
      digraphs.push([padded[i], padded[i + 1]]);
    }
  } else {
    digraphs = toDigraphs(t.replace(/J/g, 'I'));
  }
  steps.push({
    key: 'steps.playfair.digraphs',
    lines: [digraphs.map(([a, b]) => a + b).join(' ')],
  });

  let out = '';
  const pairSteps: Step[] = [];
  for (const [a, b] of digraphs) {
    const [r1, c1] = findPos(square, a);
    const [r2, c2] = findPos(square, b);
    let x: string;
    let y: string;
    let ruleKey: string;
    if (r1 === r2) {
      // same row: shift right (encrypt) / left (decrypt)
      const dc = decrypt ? -1 : 1;
      x = square[r1][(c1 + dc + 5) % 5];
      y = square[r2][(c2 + dc + 5) % 5];
      ruleKey = 'steps.playfair.pairRow';
    } else if (c1 === c2) {
      const dr = decrypt ? -1 : 1;
      x = square[(r1 + dr + 5) % 5][c1];
      y = square[(r2 + dr + 5) % 5][c2];
      ruleKey = 'steps.playfair.pairCol';
    } else {
      x = square[r1][c2];
      y = square[r2][c1];
      ruleKey = 'steps.playfair.pairRect';
    }
    out += x + y;
    pairSteps.push({ key: ruleKey, params: { a, b, x, y } });
  }

  steps.push(...pairSteps);
  steps.push({ key: 'steps.common.result', lines: [out] });

  return { output: out, steps, warnings };
}
