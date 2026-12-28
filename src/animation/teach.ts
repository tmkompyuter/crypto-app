/** Beginner lessons: the basic ideas, then AES, Blowfish and ElGamal told step by step. */
import { expandKey, f as feistel, initialContext } from '../algorithms/blowfish';
import { hexToBytes } from '../algorithms/text';
import { utf8Bytes } from '../algorithms/sha256';
import { bigModPow } from '../algorithms/rsa';
import { RunParams } from '../methods/defs';
import { Frame } from './frames';
import type { Board } from './visuals';

export interface Book {
  chapter(key?: string, params?: Record<string, string | number>): void;
  page(name: string, lines?: string[], boards?: Board[], params?: Record<string, string | number>): void;
  append(more: Frame[]): void;
}

const h2 = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
const h8 = (n: number) => (n >>> 0).toString(16).padStart(8, '0').toUpperCase();
const b8 = (n: number) => n.toString(2).padStart(8, '0');
const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

export function basics(b: Book, which: ('bit' | 'hex' | 'xor' | 'rotate' | 'mod')[]) {
  const examples = {
    bit: ["'a' = 97 = 01100001", '8 bit = 1 byte'],
    hex: ['0 1 2 3 4 5 6 7 8 9 A B C D E F', '0110 0001 = 6 1 → 61'],
    xor: ['  1100', '⊕ 1010', '= 0110'],
    rotate: ['1011 0001', 'ROTR1 → 1101 1000', 'SHR1  → 0101 1000'],
    mod: ['17 mod 5 = 2   (17 = 3·5 + 2)', 'FFFFFFFF + 2 = 1  (mod 2³²)'],
  };
  b.chapter('lesson.basic');
  which.forEach((w) => b.page(`basic.${w}`, examples[w]));
}

/** AES: the calculation frames, with "what and why" pages put in front of them. */
export function aesRounds(b: Book, frames: Frame[]) {
  basics(b, ['bit', 'hex', 'xor']);
  let round = -1;
  let group: Frame[] = [];
  const flush = () => {
    if (group.length) b.append(group);
    group = [];
  };
  let previous: Frame['step'] | undefined;
  frames.forEach((frame) => {
    const n = Number(frame.path[0]?.params?.n ?? -1);
    if (frame.step !== previous && frame.step.grid) {
      flush();
      if (n !== round) {
        round = n;
        b.chapter('steps.detail.round', { n });
        b.page(n === 0 ? 'aes.first' : n === 10 ? 'aes.last' : 'aes.round', [], undefined, { n });
      }
      const op = frame.step.key.split('.').pop()!;
      if (n <= 1) {
        b.page(`aes.why.${op}`);
        if (op === 'mixColumns') {
          b.page('aes.times', ['57·02: 01010111 → 10101110 = AE', 'AE·02: 10101110 → 01011100 ⊕ 1B = 47', '57·03 = (57·02) ⊕ 57 = AE ⊕ 57 = F9']);
        }
      }
    }
    if (frame.step.grid) group.push(frame);
    previous = frame.step;
  });
  flush();
}

export function blowfishLesson(b: Book, p: RunParams, inputHex: string) {
  const demo = !p.key && p.hexInput && !p.decrypt;
  const key = demo ? [] : p.hexInput ? hexToBytes(p.key, 'errors.invalidHex') : utf8Bytes(p.key);
  const start = initialContext();
  const ctx = demo ? start : expandKey(key);
  const table = (words: number[], from = 0): Board => ({
    cells: chunk(words.map((w, i) => `P${i + 1 + from} ${h8(w)}`), 2),
    small: false,
  });
  b.chapter();
  b.page('blowfish.goal', [p.text]);
  basics(b, ['bit', 'hex', 'xor', 'mod']);
  b.chapter('lesson.bf.prepare');
  b.page('bf.idea', ['L | R  →  16 ×  →  L | R']);
  b.page('bf.boxes', ['P1 … P18', 'S1, S2, S3, S4 (256)'], [table(start.P)]);
  if (demo) {
    b.page('bf.noKey');
  } else {
    let j = 0;
    start.P.forEach((value, i) => {
      const word = [0, 1, 2, 3].reduce((w) => ((w << 8) | key[j++ % key.length]) >>> 0, 0);
      if (i < 3) b.page('bf.mixKey', [`${h8(value)} ⊕ ${h8(word)} = ${h8(value ^ word)}`], undefined, { n: i + 1 });
    });
    b.page('bf.fill', ['00000000 00000000 → P1 P2', 'P1 P2 → P3 P4', '… (9 + 512 = 521)']);
    b.page('bf.ready', [], [table(ctx.P)]);
  }
  const bytes = hexToBytes(inputHex, 'errors.invalidHex');
  const word = (o: number) => ((bytes[o] << 24) | (bytes[o + 1] << 16) | (bytes[o + 2] << 8) | bytes[o + 3]) >>> 0;
  let L = word(0);
  let R = word(4);
  const halves = (hot: number[]): Board => ({ cells: [['L', 'R'], [h8(L), h8(R)]], hot: hot.map((c) => [1, c] as [number, number]) });
  b.page('bf.split', [inputHex], [halves([0, 1])]);
  const order = Array.from({ length: 18 }, (_, i) => (p.decrypt ? 17 - i : i));
  for (let i = 0; i < 16; i++) {
    b.chapter('lesson.bf.round', { n: i + 1 });
    const k = order[i];
    const x = (L ^ ctx.P[k]) >>> 0;
    b.page('bf.xorP', [`L  ${h8(L)}`, `P${k + 1} ${h8(ctx.P[k])}`, `⊕  ${h8(x)}`], [halves([0])], { k: k + 1 });
    L = x;
    const q = [x >>> 24, (x >>> 16) & 255, (x >>> 8) & 255, x & 255];
    b.page('bf.cut', [`${h8(x)} → ${q.map(h2).join(' | ')}`], [halves([0])]);
    const s = q.map((v, n) => ctx.S[n][v] >>> 0);
    b.page('bf.lookup', s.map((v, n) => `S${n + 1}[${h2(q[n])}] = ${h8(v)}`));
    const one = (s[0] + s[1]) >>> 0;
    const two = (one ^ s[2]) >>> 0;
    const out = feistel(ctx, x);
    b.page('bf.add1', [`${h8(s[0])} + ${h8(s[1])} = ${h8(one)}`]);
    b.page('bf.xor3', [`${h8(one)} ⊕ ${h8(s[2])} = ${h8(two)}`]);
    b.page('bf.add4', [`${h8(two)} + ${h8(s[3])} = ${h8(out)}`]);
    const y = (R ^ out) >>> 0;
    b.page('bf.xorR', [`R  ${h8(R)}`, `f  ${h8(out)}`, `⊕  ${h8(y)}`], [halves([1])]);
    R = y;
    [L, R] = [R, L];
    b.page('bf.swap', [], [halves([0, 1])]);
  }
  b.chapter('lesson.bf.finish');
  [L, R] = [R, L];
  b.page('bf.unswap', [], [halves([0, 1])]);
  R = (R ^ ctx.P[order[16]]) >>> 0;
  L = (L ^ ctx.P[order[17]]) >>> 0;
  b.page('bf.lastXor', [`R ⊕ P${order[16] + 1} = ${h8(R)}`, `L ⊕ P${order[17] + 1} = ${h8(L)}`], [halves([0, 1])]);
  b.page('bf.join', [`${h8(L)}${h8(R)}`]);
}

export function elgamalLesson(b: Book, p: RunParams) {
  const [P, g, x, k] = p.matrix.map((v) => BigInt(v || '0'));
  /** base^exp mod P, one binary digit of the exponent per page */
  const power = (label: string, base: bigint, exp: bigint) => {
    b.page('elg.binary', [`${label} = ${base}^${exp} mod ${P}`, `${exp} = ${exp.toString(2)}₂`]);
    let result = 1n;
    let square = base % P;
    for (let e = exp, i = 1; e > 0n; e >>= 1n, i++) {
      const bit = Number(e & 1n);
      const before = result;
      if (bit) result = (result * square) % P;
      b.page(bit ? 'elg.bit1' : 'elg.bit0', [
        bit ? `${before} × ${square} mod ${P} = ${result}` : `= ${result}`,
        ...(e > 1n ? [`${square}² mod ${P} = ${(square * square) % P}`] : []),
      ], undefined, { n: i });
      square = (square * square) % P;
    }
    return result;
  };
  b.chapter();
  b.page('elgamal.goal', [p.text]);
  basics(b, ['mod']);
  b.page('elg.story');
  b.page('elg.hard', ['2^x mod 467 = 132  →  x = ?']);
  b.chapter('lesson.elg.keys');
  b.page('elg.p', [`p = ${P}`]);
  b.page('elg.g', [`g = ${g}`]);
  b.page('elg.x', [`x = ${x}`]);
  const y = power('y', g, x);
  b.page('elg.public', [`(p, g, y) = (${P}, ${g}, ${y})`]);

  let c1: bigint;
  let c2: bigint;
  if (!p.decrypt) {
    const m = BigInt(p.text.trim());
    b.chapter('lesson.elg.lock');
    b.page('elg.m', [`m = ${m}`]);
    b.page('elg.k', [`k = ${k}`]);
    c1 = power('c1', g, k);
    b.page('elg.c1', [`c1 = ${c1}`]);
    const s = power('s', y, k);
    b.page('elg.s', [`s = ${s}`]);
    c2 = (m * s) % P;
    b.page('elg.c2', [`${m} × ${s} = ${m * s}`, `${m * s} mod ${P} = ${c2}`]);
    b.page('elg.send', [`(c1, c2) = (${c1}, ${c2})`]);
  } else {
    [c1, c2] = p.text.trim().split(/[\s,;]+/).map((v) => BigInt(v));
    b.page('elg.send', [`(c1, c2) = (${c1}, ${c2})`]);
  }

  b.chapter('lesson.elg.opening');
  b.page('elg.open', [`x = ${x},  c1 = ${c1},  c2 = ${c2}`]);
  const s = power('s', c1, x);
  b.page('elg.same', [`c1^x = (g^k)^x = g^(x·k) = (g^x)^k = y^k`, `s = ${s}`]);
  b.page('elg.inverseIdea', [`s × s⁻¹ mod ${P} = 1`, `s⁻¹ = s^(p−2) mod p`]);
  const inv = bigModPow(s, P - 2n, P).value;
  power('s⁻¹', s, P - 2n);
  b.page('elg.check', [`${s} × ${inv} mod ${P} = ${(s * inv) % P}`]);
  const m = (c2 * inv) % P;
  b.page('elg.m2', [`${c2} × ${inv} mod ${P} = ${m}`, `m = ${m}`]);
}
