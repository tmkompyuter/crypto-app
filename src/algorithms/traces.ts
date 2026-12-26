/** Detailed, collapsible traces for the block ciphers. */
import { Step } from './types';
import { bytesToHex } from './text';
import { addRoundKey, bytesToState, mixColumns, shiftRows, State, stateToBytes, subBytes } from './aes';
import { BlowfishContext, f } from './blowfish';

/** Long messages: only the first blocks get a full trace. */
export const MAX_TRACED_BLOCKS = 4;

const grid = (s: State) => s.map((r) => r.map((b) => b.toString(16).padStart(2, '0').toUpperCase()));
const hex = (n: number) => (n >>> 0).toString(16).padStart(8, '0').toUpperCase();

export function aesBlockTrace(block: number[], keys: number[][], decrypt: boolean): Step[] {
  let s = bytesToState(block);
  const rounds: Step[] = [];
  let ops: Step[] = [];
  const op = (name: string, next: State) => {
    s = next;
    ops.push({ key: 'steps.aes.' + name, grid: grid(s) });
  };
  const close = (round: number) => {
    rounds.push({ key: 'steps.detail.round', params: { n: round }, lines: [bytesToHex(stateToBytes(s))], details: ops });
    ops = [];
  };
  op('addRoundKey', addRoundKey(s, keys[decrypt ? 10 : 0]));
  close(0);
  for (let r = 1; r <= 10; r++) {
    if (!decrypt) {
      op('subBytes', subBytes(s));
      op('shiftRows', shiftRows(s));
      if (r < 10) op('mixColumns', mixColumns(s));
      op('addRoundKey', addRoundKey(s, keys[r]));
    } else {
      op('shiftRows', shiftRows(s, true));
      op('subBytes', subBytes(s, true));
      op('addRoundKey', addRoundKey(s, keys[10 - r]));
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
        lines: [`L ⊕ P${p + 1} = ${hex(L)} ⊕ ${hex(ctx.P[p])} = ${hex(x)}`, `f(${hex(x)}) = ${hex(fx)}`, `R ⊕ f = ${hex(y)}`, 'swap(L, R)'],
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
