/** Detailed, collapsible traces for the block ciphers. */
import { Step } from './types';
import { bytesToHex } from './text';
import { SBOX, INV_SBOX, addRoundKey, bytesToState, mixColumns, shiftRows, State, stateToBytes, subBytes } from './aes';
import { BlowfishContext, f } from './blowfish';

/** Long messages: only the first blocks get a full trace. */
export const MAX_TRACED_BLOCKS = 4;

const grid = (s: State) => s.map((r) => r.map((b) => b.toString(16).padStart(2, '0').toUpperCase()));
const hex = (n: number) => (n >>> 0).toString(16).padStart(8, '0').toUpperCase();

export function aesBlockTrace(block: number[], keys: number[][], decrypt: boolean): Step[] {
  let s = bytesToState(block);
  const rounds: Step[] = [];
  let ops: Step[] = [];
  const h2 = (b: number) => b.toString(16).padStart(2, '0').toUpperCase();
  const mul = (a: number, m: number) => {
    let r = 0;
    for (; m; m >>= 1) {
      if (m & 1) r ^= a;
      a = ((a << 1) ^ (a & 0x80 ? 0x1b : 0)) & 0xff;
    }
    return r;
  };
  /** every cell of one operation, written out */
  const explain = (name: string, before: State, after: State, key?: number[]): string[] => {
    const out: string[] = [];
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        const x = before[r][c];
        const y = after[r][c];
        if (name === 'addRoundKey') out.push(`${h2(x)} ⊕ ${h2(key![r + 4 * c])} = ${h2(y)}`);
        if (name === 'subBytes') {
          const box = decrypt ? INV_SBOX : SBOX;
          out.push(`${h2(x)} → S-box[${h2(x)[0]}][${h2(x)[1]}] = ${h2(box[x])}`);
        }
        if (name === 'mixColumns') {
          const base = decrypt ? [14, 11, 13, 9] : [2, 3, 1, 1];
          const terms = [0, 1, 2, 3].map((k) => [before[k][c], base[(k - r + 4) % 4]]);
          out.push(
            terms.map(([v, m]) => `${h2(v)}·${h2(m)}`).join(' ⊕ ') +
              ` = ${terms.map(([v, m]) => h2(mul(v, m))).join(' ⊕ ')} = ${h2(y)}`
          );
        }
      }
    }
    if (name === 'shiftRows') {
      before.forEach((row, r) => out.push(`${r}: ${row.map(h2).join(' ')} → ${after[r].map(h2).join(' ')}`));
    }
    return out;
  };
  const op = (name: string, next: State, key?: number[]) => {
    const before = s;
    s = next;
    ops.push({
      key: 'steps.aes.' + name,
      note: `steps.learn.${name}.note`,
      grid: grid(s),
      details: [{ key: 'steps.detail.calc', lines: explain(name, before, next, key) }],
    });
  };
  const close = (round: number) => {
    rounds.push({ key: 'steps.detail.round', params: { n: round }, lines: [bytesToHex(stateToBytes(s))], details: ops });
    ops = [];
  };
  op('addRoundKey', addRoundKey(s, keys[decrypt ? 10 : 0]), keys[decrypt ? 10 : 0]);
  close(0);
  for (let r = 1; r <= 10; r++) {
    if (!decrypt) {
      op('subBytes', subBytes(s));
      op('shiftRows', shiftRows(s));
      if (r < 10) op('mixColumns', mixColumns(s));
      op('addRoundKey', addRoundKey(s, keys[r]), keys[r]);
    } else {
      op('shiftRows', shiftRows(s, true));
      op('subBytes', subBytes(s, true));
      op('addRoundKey', addRoundKey(s, keys[10 - r]), keys[10 - r]);
      if (r < 10) op('mixColumns', mixColumns(s, true));
    }
    close(r);
  }
  return rounds;
}

export function blowfishBlockTrace(ctx: BlowfishContext, block: number[], decrypt: boolean): Step[] {
  const word = (o: number) => ((block[o] << 24) | (block[o + 1] << 16) | (block[o + 2] << 8) | block[o + 3]) >>> 0;
  let L = word(0);
  let R = word(4);
  const order = Array.from({ length: 18 }, (_, i) => (decrypt ? 17 - i : i));
  const steps: Step[] = [];
  for (let i = 0; i < 16; i++) {
    const p = order[i];
    const x = (L ^ ctx.P[p]) >>> 0;
    const fx = f(ctx, x);
    const y = (R ^ fx) >>> 0;
    steps.push({
      key: 'steps.detail.round',
      params: { n: i + 1 },
      lines: [`L = ${hex(L)}  R = ${hex(R)}`],
      details: [{
        key: 'steps.detail.calc',
        note: 'steps.learn.feistel.note',
        lines: [`L ⊕ P${p + 1} = ${hex(L)} ⊕ ${hex(ctx.P[p])} = ${hex(x)}`, ...[24, 16, 8, 0].map((sh, j) => `S${j + 1}[${((x >>> sh) & 255).toString(16).padStart(2, '0').toUpperCase()}] = ${hex(ctx.S[j][(x >>> sh) & 255])}`), `((S1 + S2) ⊕ S3) + S4 = ${hex(fx)}`, `R ⊕ f = ${hex(y)}`, 'swap(L, R)'],
      }],
    });
    L = y;
    R = x;
  }
  const outL = (R ^ ctx.P[order[17]]) >>> 0;
  const outR = (L ^ ctx.P[order[16]]) >>> 0;
  steps.push({ key: 'steps.detail.final', lines: [`${hex(outL)} ${hex(outR)}`] });
  return steps;
}
