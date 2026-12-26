/**
 * SHA-256 — a hash, therefore NOT reversible.
 * Only two operations are offered: compute a digest, and compare a text
 * with an expected digest. No "decrypt".
 */
import { AlgoResult, Step } from './types';

const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

const H0 = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
  0x1f83d9ab, 0x5be0cd19,
];

const M32 = 0xffffffff;

function rotr(x: number, n: number): number {
  return ((x >>> n) | (x << (32 - n))) & M32;
}

export function utf8Bytes(str: string): number[] {
  const out: number[] = [];
  for (const ch of str) {
    const cp = ch.codePointAt(0)!;
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) {
      out.push(0xc0 | (cp >> 6), 0x80 | (cp & 0x3f));
    } else if (cp < 0x10000) {
      out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
    } else {
      out.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 0x3f),
        0x80 | ((cp >> 6) & 0x3f),
        0x80 | (cp & 0x3f)
      );
    }
  }
  return out;
}

/** Pad the message to whole 512-bit blocks (append 1 bit, zeros, 64-bit length). */
export function padMessage(bytes: number[]): number[] {
  const msg = bytes.slice();
  const bitLen = bytes.length * 8;
  msg.push(0x80);
  while (msg.length % 64 !== 56) msg.push(0);
  // 64-bit big-endian length; we only need the low 32 bits for practical sizes
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  msg.push(
    (hi >>> 24) & 0xff,
    (hi >>> 16) & 0xff,
    (hi >>> 8) & 0xff,
    hi & 0xff,
    (lo >>> 24) & 0xff,
    (lo >>> 16) & 0xff,
    (lo >>> 8) & 0xff,
    lo & 0xff
  );
  return msg;
}

function compress(
  h: number[],
  block: number[]
): { h: number[]; w: number[] } {
  const w = new Array<number>(64).fill(0);
  for (let i = 0; i < 16; i++) {
    w[i] =
      ((block[i * 4] << 24) |
        (block[i * 4 + 1] << 16) |
        (block[i * 4 + 2] << 8) |
        block[i * 4 + 3]) >>>
      0;
  }
  for (let i = 16; i < 64; i++) {
    const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
    const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
    w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
  }
  let [a, b, c, d, e, f, g, hh] = h;
  for (let i = 0; i < 64; i++) {
    const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
    const ch = (e & f) ^ (~e & g);
    const temp1 = (hh + S1 + ch + K[i] + w[i]) >>> 0;
    const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
    const maj = (a & b) ^ (a & c) ^ (b & c);
    const temp2 = (S0 + maj) >>> 0;
    hh = g;
    g = f;
    f = e;
    e = (d + temp1) >>> 0;
    d = c;
    c = b;
    b = a;
    a = (temp1 + temp2) >>> 0;
  }
  return {
    h: [
      (h[0] + a) >>> 0,
      (h[1] + b) >>> 0,
      (h[2] + c) >>> 0,
      (h[3] + d) >>> 0,
      (h[4] + e) >>> 0,
      (h[5] + f) >>> 0,
      (h[6] + g) >>> 0,
      (h[7] + hh) >>> 0,
    ],
    w,
  };
}

const hex8 = (n: number) => (n >>> 0).toString(16).padStart(8, '0').toUpperCase();

/** Plain digest of a UTF-8 string, uppercase hex. */
export function sha256Hex(text: string): string {
  const bytes = utf8Bytes(text);
  const padded = padMessage(bytes);
  let h = H0.slice();
  for (let off = 0; off < padded.length; off += 64) {
    h = compress(h, padded.slice(off, off + 64)).h;
  }
  return h.map(hex8).join('');
}

/** Message schedule and all 64 rounds of one block, as collapsible steps. */
function traceBlock(start: number[], w: number[]): Step[] {
  const words: Step[] = w.map((v, i) => ({
    key: 'steps.detail.word',
    params: { n: i },
    lines:
      i < 16
        ? [`W${i} = ${hex8(v)}`]
        : [`W${i} = W${i - 16} + σ0(W${i - 15}) + W${i - 7} + σ1(W${i - 2}) = ${hex8(v)}`],
  }));
  let [a, b, c, d, e, f, g, h] = start;
  const rounds: Step[] = [];
  for (let i = 0; i < 64; i++) {
    const S1 = (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) >>> 0;
    const ch = ((e & f) ^ (~e & g)) >>> 0;
    const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
    const S0 = (rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) >>> 0;
    const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
    const t2 = (S0 + maj) >>> 0;
    h = g; g = f; f = e; e = (d + t1) >>> 0;
    d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    rounds.push({
      key: 'steps.detail.round',
      params: { n: i + 1 },
      lines: [
        `Σ1 = ${hex8(S1)}  Ch = ${hex8(ch)}`,
        `K = ${hex8(K[i])}  W = ${hex8(w[i])}`,
        `T1 = h + Σ1 + Ch + K + W = ${hex8(t1)}`,
        `Σ0 = ${hex8(S0)}  Maj = ${hex8(maj)}`,
        `T2 = Σ0 + Maj = ${hex8(t2)}`,
        `a=${hex8(a)} b=${hex8(b)} c=${hex8(c)} d=${hex8(d)}`,
        `e=${hex8(e)} f=${hex8(f)} g=${hex8(g)} h=${hex8(h)}`,
      ],
    });
  }
  return [
    { key: 'steps.detail.schedule', details: words },
    { key: 'steps.detail.rounds', details: rounds },
  ];
}

/** Digest with a full step trace for the Steps screen. */
export function sha256(text: string): AlgoResult {
  const steps: Step[] = [];
  const bytes = utf8Bytes(text);

  steps.push({
    key: 'steps.sha.input',
    params: { chars: text.length, bytes: bytes.length },
    lines: [bytes.map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ')],
  });

  const padded = padMessage(bytes);
  steps.push({
    key: 'steps.sha.padding',
    params: { blocks: padded.length / 64, bits: padded.length * 8 },
    lines: [padded.map((b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ')],
  });

  let h = H0.slice();
  steps.push({ key: 'steps.sha.init', lines: h.map(hex8) });

  const blockCount = padded.length / 64;
  for (let b = 0; b < blockCount; b++) {
    const block = padded.slice(b * 64, b * 64 + 64);
    const start = h;
    const res = compress(h, block);
    h = res.h;
    steps.push({
      key: 'steps.sha.block',
      params: { block: b + 1, total: blockCount },
      lines: h.map(hex8),
      details: b < 4 ? traceBlock(start, res.w) : undefined,
    });
  }

  const digest = h.map(hex8).join('');
  steps.push({ key: 'steps.sha.digest', lines: [digest] });
  steps.push({ key: 'steps.sha.noReverse' });

  return { output: digest, steps };
}

/** Compare a text against an expected digest (the only "reverse-like" check). */
export function sha256Compare(text: string, expected: string): AlgoResult {
  const res = sha256(text);
  const norm = expected.replace(/\s+/g, '').toUpperCase();
  const match = norm.length > 0 && norm === res.output;
  return {
    ...res,
    steps: [
      ...res.steps,
      {
        key: 'steps.sha.compare',
        lines: [`${res.output}`, `${norm || '-'}`],
      },
    ],
    info: {
      key: match ? 'info.sha.match' : 'info.sha.noMatch',
    },
  };
}
