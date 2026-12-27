import { blowfishBlockTrace, MAX_TRACED_BLOCKS } from './traces';
/**
 * Blowfish (Bruce Schneier, 1993), 64-bit block, variable key length.
 * Pure TypeScript with the standard π-digit P-array and S-boxes.
 *
 * The first round is exposed separately for the course mode:
 *   L ^= P1; R ^= f(L); L ^= P2; R ^= f(L) ...
 * and the no-key example uses the *initial* P-array (P1 = 243F6A88).
 *
 * Block mode: ECB over 8-byte blocks, PKCS#7 padding for text.
 */
import { AlgoError, AlgoResult, Step, Warning } from './types';
import { hexToBytes, bytesToHex } from './text';
import { utf8Bytes } from './sha256';
import { P_INIT, S_INIT } from './blowfish-constants';

export const BF_BLOCK = 8;

export interface BlowfishContext {
  P: number[];
  S: number[][];
}

const M = 0xffffffff;

export function f(ctx: BlowfishContext, x: number): number {
  const a = (x >>> 24) & 0xff;
  const b = (x >>> 16) & 0xff;
  const c = (x >>> 8) & 0xff;
  const d = x & 0xff;
  const S = ctx.S;
  return ((((S[0][a] + S[1][b]) >>> 0) ^ S[2][c]) + S[3][d]) >>> 0;
}

/** 16 double-rounds then the undo of the final swap; returns [L, R]. */
function encryptPair(
  ctx: BlowfishContext,
  l0: number,
  r0: number
): [number, number] {
  let L = l0 >>> 0;
  let R = r0 >>> 0;
  for (let i = 0; i < 16; i += 2) {
    L = (L ^ ctx.P[i]) >>> 0;
    R = (R ^ f(ctx, L)) >>> 0;
    R = (R ^ ctx.P[i + 1]) >>> 0;
    L = (L ^ f(ctx, R)) >>> 0;
  }
  // undo the final swap: high word ^= P18, low word ^= P17
  R = (R ^ ctx.P[17]) >>> 0;
  L = (L ^ ctx.P[16]) >>> 0;
  return [R, L];
}

function decryptPair(
  ctx: BlowfishContext,
  l0: number,
  r0: number
): [number, number] {
  let L = l0 >>> 0;
  let R = r0 >>> 0;
  for (let i = 17; i > 1; i -= 2) {
    L = (L ^ ctx.P[i]) >>> 0;
    R = (R ^ f(ctx, L)) >>> 0;
    R = (R ^ ctx.P[i - 1]) >>> 0;
    L = (L ^ f(ctx, R)) >>> 0;
  }
  // final step of the inverse: high word ^= P1, low word ^= P2
  R = (R ^ ctx.P[0]) >>> 0;
  L = (L ^ ctx.P[1]) >>> 0;
  return [R, L];
}

/** The initial context, before any key is mixed in. */
export function initialContext(): BlowfishContext {
  return { P: P_INIT.slice(), S: S_INIT.map((box) => box.slice()) };
}

/** Key schedule: XOR key bytes into P, then re-encrypt the P/S tables. */
export function expandKey(keyBytes: number[]): BlowfishContext {
  if (keyBytes.length === 0) throw new AlgoError('errors.emptyKey');
  const ctx = initialContext();
  let j = 0;
  for (let i = 0; i < 18; i++) {
    let word = 0;
    for (let k = 0; k < 4; k++) {
      word = ((word << 8) | keyBytes[j % keyBytes.length]) >>> 0;
      j++;
    }
    ctx.P[i] = (ctx.P[i] ^ word) >>> 0;
  }
  let l = 0;
  let r = 0;
  for (let i = 0; i < 18; i += 2) {
    [l, r] = encryptPair(ctx, l, r);
    ctx.P[i] = l;
    ctx.P[i + 1] = r;
  }
  for (let b = 0; b < 4; b++) {
    for (let i = 0; i < 256; i += 2) {
      [l, r] = encryptPair(ctx, l, r);
      ctx.S[b][i] = l;
      ctx.S[b][i + 1] = r;
    }
  }
  return ctx;
}

function blockToWords(block: number[]): [number, number] {
  const l =
    ((block[0] << 24) | (block[1] << 16) | (block[2] << 8) | block[3]) >>> 0;
  const r =
    ((block[4] << 24) | (block[5] << 16) | (block[6] << 8) | block[7]) >>> 0;
  return [l, r];
}

function wordsToBytes(l: number, r: number): number[] {
  return [
    (l >>> 24) & 0xff,
    (l >>> 16) & 0xff,
    (l >>> 8) & 0xff,
    l & 0xff,
    (r >>> 24) & 0xff,
    (r >>> 16) & 0xff,
    (r >>> 8) & 0xff,
    r & 0xff,
  ];
}

export function encryptBlock(
  ctx: BlowfishContext,
  block: number[]
): number[] {
  const [l, r] = blockToWords(block);
  const [x, y] = encryptPair(ctx, l, r);
  return wordsToBytes(x, y);
}

export function decryptBlock(
  ctx: BlowfishContext,
  block: number[]
): number[] {
  const [l, r] = blockToWords(block);
  const [x, y] = decryptPair(ctx, l, r);
  return wordsToBytes(x, y);
}

function pkcs7Pad(bytes: number[]): number[] {
  const rem = bytes.length % BF_BLOCK;
  const n = BF_BLOCK - (rem === 0 && bytes.length > 0 ? BF_BLOCK : rem);
  const pad = n === 0 ? BF_BLOCK : n;
  const out = bytes.slice();
  for (let i = 0; i < pad; i++) out.push(pad);
  return out;
}

function pkcs7Unpad(bytes: number[]): number[] {
  const n = bytes[bytes.length - 1];
  if (n < 1 || n > BF_BLOCK) return bytes;
  for (let i = bytes.length - n; i < bytes.length; i++) {
    if (bytes[i] !== n) return bytes;
  }
  return bytes.slice(0, bytes.length - n);
}

/**
 * First round shown separately, using P1..P2 (and the S-boxes).
 * Returned grid: [L after XOR with P1, R after f(L), L after XOR with P2, R after f].
 */
export function firstRoundTrace(
  ctx: BlowfishContext,
  l0: number,
  r0: number
): Step[] {
  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, '0').toUpperCase();
  let L = l0 >>> 0;
  let R = r0 >>> 0;
  const out: Step[] = [
    { key: 'steps.blowfish.input', lines: [`L = ${hex(L)}`, `R = ${hex(R)}`] },
  ];
  L = (L ^ ctx.P[0]) >>> 0;
  out.push({
    key: 'steps.blowfish.xorP1',
    params: { p1: hex(ctx.P[0]) },
    lines: [`L = ${hex(L)}`],
  });
  R = (R ^ f(ctx, L)) >>> 0;
  out.push({ key: 'steps.blowfish.fR', lines: [`R = ${hex(R)}`] });
  L = (L ^ ctx.P[1]) >>> 0;
  out.push({
    key: 'steps.blowfish.xorP2',
    params: { p2: hex(ctx.P[1]) },
    lines: [`L = ${hex(L)}`],
  });
  R = (R ^ f(ctx, L)) >>> 0;
  out.push({ key: 'steps.blowfish.fR', lines: [`R = ${hex(R)}`] });
  out.push({
    key: 'steps.blowfish.roundDone',
    params: { p1: hex(ctx.P[0]), p2: hex(ctx.P[1]) },
  });
  return out;
}

export interface BlowfishOptions {
  /** true: the *plaintext* side is given as hex; false: as UTF-8 text */
  hexInput?: boolean;
  /** Show the round-by-round course trace. */
  trace?: boolean;
  /** skip PKCS#7 padding (hex blocks only) */
  noPadding?: boolean;
}

/**
 * Blowfish in ECB block mode.
 *
 * - encrypt: input = UTF-8 text (or hex when `hexInput`), always PKCS#7 padded;
 *            output = uppercase hex ciphertext.
 * - decrypt: input = hex ciphertext (always hex);
 *            output = hex of the recovered bytes, plus `info` with the text
 *            when the bytes are printable ASCII.
 */
export function blowfish(
  text: string,
  key: string,
  decrypt: boolean,
  opts: BlowfishOptions = {}
): AlgoResult {
  const hexInput = opts.hexInput ?? false;
  const trace = opts.trace ?? true;
  // hex mode works on raw blocks: no padding added or removed
  const noPadding = opts.noPadding ?? hexInput;

  const keyBytes = hexInput ? hexToBytes(key, 'errors.invalidHex') : utf8Bytes(key);
  if (keyBytes.length === 0) throw new AlgoError('errors.emptyKey');
  if (keyBytes.length > 56) throw new AlgoError('errors.blowfishKeyTooLong');

  const ctx = expandKey(keyBytes);
  const steps: Step[] = [];
  const warnings: Warning[] = [];

  if (trace) {
    steps.push({
      key: 'steps.blowfish.keySchedule',
      lines: ctx.P.slice(0, 18).map(
        (p, i) => `P${i + 1} = ${(p >>> 0).toString(16).padStart(8, '0').toUpperCase()}`
      ),
    });
  }

  if (!decrypt) {
    const bytes = hexInput ? hexToBytes(text, 'errors.invalidHex') : utf8Bytes(text);
    if (bytes.length === 0) throw new AlgoError('errors.emptyText');
    if (noPadding && bytes.length % BF_BLOCK !== 0) {
      throw new AlgoError('errors.blowfishCipherLength');
    }
    // whole hex blocks are used as they are; everything else gets PKCS#7
    const padded = noPadding ? bytes : pkcs7Pad(bytes);
    if (trace && padded.length === BF_BLOCK) {
      const [l0, r0] = blockToWords(padded);
      steps.push({ key: 'steps.blowfish.firstRound' });
      steps.push(...firstRoundTrace(ctx, l0, r0));
    }
    if (trace && !noPadding) {
      steps.push({
        key: 'steps.blowfish.padding',
        params: { blocks: padded.length / BF_BLOCK },
        lines: [bytesToHex(padded)],
      });
    }
    const out: number[] = [];
    for (let off = 0; off < padded.length; off += BF_BLOCK) {
      const block = padded.slice(off, off + BF_BLOCK);
    const res = encryptBlock(ctx, block);
    if (trace && off / BF_BLOCK < MAX_TRACED_BLOCKS) {
      steps.push({
        key: 'steps.detail.block',
        params: { n: off / BF_BLOCK + 1 },
        lines: [bytesToHex(block), bytesToHex(res)],
        details: blowfishBlockTrace(ctx, block, false),
      });
    }
    out.push(...res);
    }
    steps.push({ key: 'steps.common.result', lines: [bytesToHex(out)] });
    return { output: bytesToHex(out), steps, warnings };
  }

  // ---- decrypt: ciphertext is always hex
  const bytes = hexToBytes(text, 'errors.invalidHex');
  if (bytes.length === 0) throw new AlgoError('errors.emptyText');
  if (bytes.length % BF_BLOCK !== 0) throw new AlgoError('errors.blowfishCipherLength');

  const raw: number[] = [];
  for (let off = 0; off < bytes.length; off += BF_BLOCK) {
    const block = bytes.slice(off, off + BF_BLOCK);
    const res = decryptBlock(ctx, block);
    if (trace && off / BF_BLOCK < MAX_TRACED_BLOCKS) {
      steps.push({
        key: 'steps.detail.block',
        params: { n: off / BF_BLOCK + 1 },
        lines: [bytesToHex(block), bytesToHex(res)],
        details: blowfishBlockTrace(ctx, block, true),
      });
    }
    raw.push(...res);
  }
  const plain = noPadding ? raw : pkcs7Unpad(raw);
  const hex = bytesToHex(plain);
  const asText = cutUtf8(hex);
  if (asText !== undefined) {
    steps.push({ key: 'steps.blowfish.decryptedText', lines: [asText] });
  }
  steps.push({ key: 'steps.common.result', lines: [hex] });
  return {
    output: hex,
    steps,
    warnings,
    ...(asText !== undefined
      ? { info: { key: 'info.text', params: { text: asText } } }
      : {}),
  };
}

function cutUtf8(hex: string): string | undefined {
  try {
    const bytes = hexToBytes(hex, 'errors.invalidHex');
    let out = '';
    for (const b of bytes) {
      if (b < 0x20 || b > 0x7e) return undefined;
      out += String.fromCharCode(b);
    }
    return out;
  } catch {
    return undefined;
  }
}

/**
 * No-key demonstration: a single block encrypted with the *initial* P-array
 * and S-boxes (P1 = 243F6A88), i.e. key schedule skipped entirely.
 */
export function blowfishNoKeyDemo(blockHex: string): AlgoResult {
  const bytes = hexToBytes(blockHex, 'errors.invalidHex');
  if (bytes.length !== BF_BLOCK) throw new AlgoError('errors.blowfishBlockLength');
  const ctx = initialContext();
  const [l0, r0] = blockToWords(bytes);
  const steps: Step[] = [
    {
      key: 'steps.blowfish.initialP',
      lines: [
        `P1 = ${ctx.P[0].toString(16).padStart(8, '0').toUpperCase()}`,
        `P2 = ${ctx.P[1].toString(16).padStart(8, '0').toUpperCase()}`,
      ],
    },
    ...firstRoundTrace(ctx, l0, r0),
  ];
  const enc = encryptBlock(ctx, bytes);
  steps.push({
    key: 'steps.detail.block',
    params: { n: 1 },
    lines: [bytesToHex(bytes), bytesToHex(enc)],
    details: blowfishBlockTrace(ctx, bytes, false),
  });
  steps.push({ key: 'steps.common.result', lines: [bytesToHex(enc)] });
  return {
    output: bytesToHex(enc),
    steps,
    warnings: [{ key: 'warn.blowfishNoKey' }],
  };
}
