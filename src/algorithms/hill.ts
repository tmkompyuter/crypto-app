/**
 * Hill cipher (2×2), A=0..Z=25, arithmetic mod 26.
 * The 4 key numbers fill the matrix by rows or by columns (user choice).
 * Decryption requires the key matrix to be invertible mod 26 (gcd(det,26)=1);
 * otherwise an AlgoError('errors.hillNotInvertible') is thrown.
 */
import { AlgoError, AlgoResult, Step, Warning } from './types';
import { normalizeLetters, mod, gcd, modInverse } from './text';

export type FillMode = 'rows' | 'columns';

/** Assemble the 2×2 matrix from 4 numbers (0..25) and the fill mode. */
export function hillMatrix(key: number[], fill: FillMode): number[][] {
  if (key.length !== 4 || key.some((n) => !Number.isInteger(n))) {
    throw new AlgoError('errors.hillKeyFormat');
  }
  const k = key.map((n) => mod(n, 26));
  return fill === 'rows'
    ? [
        [k[0], k[1]],
        [k[2], k[3]],
      ]
    : [
        [k[0], k[2]],
        [k[1], k[3]],
      ];
}

function det2(m: number[][]): number {
  return mod(m[0][0] * m[1][1] - m[0][1] * m[1][0], 26);
}

/** Inverse of a 2×2 matrix mod 26, or null when not invertible. */
export function hillInverse(m: number[][]): number[][] | null {
  const d = det2(m);
  if (gcd(d, 26) !== 1) return null;
  const di = modInverse(d, 26)!;
  return [
    [mod(di * m[1][1], 26), mod(-di * m[0][1], 26)],
    [mod(-di * m[1][0], 26), mod(di * m[0][0], 26)],
  ];
}

function gridOf(m: number[][]): string[][] {
  return m.map((row) => row.map((n) => String(n)));
}

export function hill(
  text: string,
  key: number[],
  fill: FillMode,
  decrypt: boolean
): AlgoResult {
  const { text: t, removed } = normalizeLetters(text);
  if (!t) throw new AlgoError('errors.emptyText');

  const warnings: Warning[] = removed.length
    ? [{ key: 'warn.nonAtoZ', params: { letters: removed.join(' ') } }]
    : [];

  let m = hillMatrix(key, fill);
  const steps: Step[] = [];
  steps.push({
    key: fill === 'rows' ? 'steps.hill.matrixRows' : 'steps.hill.matrixCols',
    grid: gridOf(m),
  });

  if (decrypt) {
    const d = det2(m);
    steps.push({ key: 'steps.hill.det', params: { det: d } });
    const inv = hillInverse(m);
    if (!inv) {
      throw new AlgoError('errors.hillNotInvertible', {
        det: d,
        gcd: gcd(d, 26),
      });
    }
    steps.push({ key: 'steps.hill.inverse', grid: gridOf(inv) });
    m = inv;
  }

  // pad to even length with X
  const padded = t.length % 2 === 1 ? t + 'X' : t;
  if (padded !== t) {
    steps.push({ key: 'steps.hill.pad', lines: [padded] });
  }

  const mulLines: string[] = [];
  let out = '';
  for (let i = 0; i < padded.length; i += 2) {
    const p1 = padded.charCodeAt(i) - 65;
    const p2 = padded.charCodeAt(i + 1) - 65;
    const c1 = mod(m[0][0] * p1 + m[0][1] * p2, 26);
    const c2 = mod(m[1][0] * p1 + m[1][1] * p2, 26);
    const x1 = String.fromCharCode(65 + c1);
    const x2 = String.fromCharCode(65 + c2);
    out += x1 + x2;
    mulLines.push(
      `${m[0][0]}·${p1} + ${m[0][1]}·${p2} ≡ ${c1} → ${x1}; ` +
        `${m[1][0]}·${p1} + ${m[1][1]}·${p2} ≡ ${c2} → ${x2}`
    );
  }
  steps.push({ key: 'steps.hill.multiply', lines: mulLines });
  steps.push({ key: 'steps.common.result', lines: [out] });

  return { output: out, steps, warnings };
}
