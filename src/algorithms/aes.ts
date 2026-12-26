/**
 * AES-128 (FIPS-197), pure TypeScript, no dependencies.
 *
 * State is column-major: state[r][c] = input[r + 4c]  (r = row, c = column).
 * One encryption round is shown in the course order:
 *   XOR (AddRoundKey) → SubBytes → ShiftRows → MixColumns.
 * (The real cipher runs SubBytes→ShiftRows→MixColumns→AddRoundKey nine times
 * and a final round without MixColumns; both views are equivalent because the
 * round keys are independent.)
 *
 * Block mode: ECB over a single 16-byte block, PKCS#7 padding for text.
 */
import { AlgoError, AlgoResult, Step } from './types';
import { hexToBytes, bytesToHex } from './text';
import { utf8Bytes } from './sha256';
import { aesBlockTrace, MAX_TRACED_BLOCKS } from './traces';

export const AES_BLOCK = 16;

export type State = number[][];

// ---------------------------------------------------------------- S-box (GF)
function xtime(a: number): number {
  return ((a << 1) ^ (a & 0x80 ? 0x1b : 0)) & 0xff;
}

function gmul(a: number, b: number): number {
  let p = 0;
  for (let i = 0; i < 8; i++) {
    if (b & 1) p ^= a;
    const hi = a & 0x80;
    a = (a << 1) & 0xff;
    if (hi) a ^= 0x1b;
    b >>= 1;
  }
  return p;
}

function rotl8(x: number, n: number): number {
  return ((x << n) | (x >>> (8 - n))) & 0xff;
}

/** Build the AES S-box from the GF(2^8) inverse plus the affine transform. */
function buildSbox(): number[] {
  const inv = new Array<number>(256).fill(0);
  for (let i = 0; i < 256; i++) {
    if (i === 0) continue;
    for (let j = 1; j < 256; j++) {
      if (gmul(i, j) === 1) {
        inv[i] = j;
        break;
      }
    }
  }
  const sbox: number[] = [];
  for (let i = 0; i < 256; i++) {
    const b = inv[i];
    sbox.push(
      (b ^ rotl8(b, 1) ^ rotl8(b, 2) ^ rotl8(b, 3) ^ rotl8(b, 4) ^ 0x63) & 0xff
    );
  }
  return sbox;
}

export const SBOX: number[] = buildSbox();
export const INV_SBOX: number[] = (() => {
  const inv = new Array<number>(256).fill(0);
  SBOX.forEach((v, i) => {
    inv[v] = i;
  });
  return inv;
})();

const RCON = [0x01, 0x02, 0x04, 0x08, 0x10, 0x20, 0x40, 0x80, 0x1b, 0x36];

// ------------------------------------------------------------------- helpers
export function bytesToState(bytes: number[]): State {
  const s: State = [];
  for (let r = 0; r < 4; r++) {
    const row: number[] = [];
    for (let c = 0; c < 4; c++) row.push(bytes[r + 4 * c]);
    s.push(row);
  }
  return s;
}

export function stateToBytes(s: State): number[] {
  const out: number[] = [];
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) out.push(s[r][c]);
  return out;
}

const hexState = (s: State): string[][] =>
  s.map((row) => row.map((b) => b.toString(16).padStart(2, '0').toUpperCase()));

/** 11 round keys (each 16 bytes) for a 128-bit key. */
export function expandKey(keyBytes: number[]): number[][] {
  if (keyBytes.length !== 16) throw new AlgoError('errors.aesKeyLength');
  const w: number[][] = [];
  for (let i = 0; i < 4; i++) w.push(keyBytes.slice(i * 4, i * 4 + 4));
  for (let i = 4; i < 44; i++) {
    let temp = w[i - 1].slice();
    if (i % 4 === 0) {
      temp = [temp[1], temp[2], temp[3], temp[0]].map((b) => SBOX[b]);
      temp[0] ^= RCON[i / 4 - 1];
    }
    w.push(temp.map((b, j) => b ^ w[i - 4][j]));
  }
  const roundKeys: number[][] = [];
  for (let r = 0; r < 11; r++) {
    const rk: number[] = [];
    for (let i = 0; i < 4; i++) rk.push(...w[r * 4 + i]);
    roundKeys.push(rk);
  }
  return roundKeys;
}

/** XOR the round key into the state. */
export function addRoundKey(s: State, rk: number[]): State {
  const k = bytesToState(rk);
  return s.map((row, r) => row.map((b, c) => b ^ k[r][c]));
}

export function subBytes(s: State, inverse = false): State {
  const box = inverse ? INV_SBOX : SBOX;
  return s.map((row) => row.map((b) => box[b]));
}

export function shiftRows(s: State, inverse = false): State {
  return s.map((row, r) => {
    const shift = inverse ? (4 - r) % 4 : r;
    return row.map((_, c) => row[(c + shift) % 4]);
  });
}

export function mixColumns(s: State, inverse = false): State {
  const m = inverse
    ? [
        [0x0e, 0x0b, 0x0d, 0x09],
        [0x09, 0x0e, 0x0b, 0x0d],
        [0x0d, 0x09, 0x0e, 0x0b],
        [0x0b, 0x0d, 0x09, 0x0e],
      ]
    : [
        [0x02, 0x03, 0x01, 0x01],
        [0x01, 0x02, 0x03, 0x01],
        [0x01, 0x01, 0x02, 0x03],
        [0x03, 0x01, 0x01, 0x02],
      ];
  const out: State = [[], [], [], []];
  for (let r = 0; r < 4; r++) out[r] = new Array<number>(4).fill(0);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let v = 0;
      for (let k = 0; k < 4; k++) v ^= gmul(m[r][k], s[k][c]);
      out[r][c] = v;
    }
  }
  return out;
}

// -------------------------------------------------------------- block cipher
export function encryptBlock(block: number[], roundKeys: number[][]): number[] {
  let s = bytesToState(block);
  s = addRoundKey(s, roundKeys[0]);
  for (let r = 1; r <= 9; r++) {
    s = subBytes(s);
    s = shiftRows(s);
    s = mixColumns(s);
    s = addRoundKey(s, roundKeys[r]);
  }
  s = subBytes(s);
  s = shiftRows(s);
  s = addRoundKey(s, roundKeys[10]);
  return stateToBytes(s);
}

export function decryptBlock(block: number[], roundKeys: number[][]): number[] {
  let s = bytesToState(block);
  s = addRoundKey(s, roundKeys[10]);
  for (let r = 9; r >= 1; r--) {
    s = shiftRows(s, true);
    s = subBytes(s, true);
    s = addRoundKey(s, roundKeys[r]);
    s = mixColumns(s, true);
  }
  s = shiftRows(s, true);
  s = subBytes(s, true);
  s = addRoundKey(s, roundKeys[0]);
  return stateToBytes(s);
}

/** The teaching round: XOR → SubBytes → ShiftRows → MixColumns. */
export function courseRound(
  block: number[],
  roundKey: number[]
): { steps: Array<{ key: string; grid: string[][] }> } {
  let s = addRoundKey(bytesToState(block), roundKey);
  const steps: Array<{ key: string; grid: string[][] }> = [
    { key: 'steps.aes.addRoundKey', grid: hexState(s) },
  ];
  s = subBytes(s);
  steps.push({ key: 'steps.aes.subBytes', grid: hexState(s) });
  s = shiftRows(s);
  steps.push({ key: 'steps.aes.shiftRows', grid: hexState(s) });
  s = mixColumns(s);
  steps.push({ key: 'steps.aes.mixColumns', grid: hexState(s) });
  return { steps };
}

// ------------------------------------------------------------------ padding
function pkcs7Pad(bytes: number[]): number[] {
  const pad = AES_BLOCK - (bytes.length % AES_BLOCK || AES_BLOCK);
  const n = pad === 0 ? AES_BLOCK : pad;
  const out = bytes.slice();
  for (let i = 0; i < n; i++) out.push(n);
  return out;
}

function pkcs7Unpad(bytes: number[]): number[] {
  if (bytes.length === 0) return bytes;
  const n = bytes[bytes.length - 1];
  if (n < 1 || n > AES_BLOCK) return bytes;
  for (let i = bytes.length - n; i < bytes.length; i++) {
    if (bytes[i] !== n) return bytes;
  }
  return bytes.slice(0, bytes.length - n);
}

/** Parse user input: hex when it looks like hex, otherwise UTF-8 text. */
export function inputToBytes(value: string, hexMode: boolean): number[] {
  if (hexMode) return hexToBytes(value, 'errors.invalidHex');
  return utf8Bytes(value);
}

// ------------------------------------------------------------------- public
export interface AesOptions {
  /** true: the *plaintext* side is given as hex; false: as UTF-8 text */
  hexInput?: boolean;
  /** include the step-by-step trace */
  trace?: boolean;
  /** skip PKCS#7 padding (hex blocks only) */
  noPadding?: boolean;
}

/**
 * AES-128 in ECB block mode.
 *
 * - encrypt: input = UTF-8 text (or hex when `hexInput`), always PKCS#7 padded;
 *            output = uppercase hex ciphertext.
 * - decrypt: input = uppercase/lowercase hex ciphertext (always hex);
 *            output = hex of the recovered bytes, plus `info` with the text
 *            when the bytes are printable ASCII.
 */
export function aes128(
  text: string,
  key: string,
  decrypt: boolean,
  opts: AesOptions = {}
): AlgoResult {
  const hexInput = opts.hexInput ?? false;
  const trace = opts.trace ?? true;
  // hex mode works on raw blocks: no padding added or removed
  const noPadding = opts.noPadding ?? hexInput;

  // the key is 16 bytes: hex when the input mode is hex, otherwise UTF-8
  const keyBytes = hexInput
    ? hexToBytes(key, 'errors.aesKeyLength')
    : utf8Bytes(key);
  if (keyBytes.length !== 16) throw new AlgoError('errors.aesKeyLength');

  const roundKeys = expandKey(keyBytes);
  const steps: Step[] = [];
  const warnings: { key: string }[] = [];

  if (trace) {
    steps.push({
      key: 'steps.aes.keyExpansion',
      lines: roundKeys.map((rk, i) => `K${i}: ${bytesToHex(rk)}`),
    });
  }

  if (!decrypt) {
    const bytes = inputToBytes(text, hexInput);
    if (bytes.length === 0) throw new AlgoError('errors.emptyText');
    if (noPadding && bytes.length % AES_BLOCK !== 0) {
      throw new AlgoError('errors.aesCipherLength');
    }
    // whole hex blocks are used as they are; everything else gets PKCS#7
    const padded = noPadding ? bytes : pkcs7Pad(bytes);
    if (trace && !noPadding) {
      steps.push({
        key: 'steps.aes.padding',
        params: { blocks: padded.length / AES_BLOCK },
        lines: [bytesToHex(padded)],
      });
    }
    if (trace && padded.length === AES_BLOCK) {
      steps.push({ key: 'steps.aes.courseRound' });
      steps.push(...courseRound(padded, roundKeys[0]).steps);
    }
    const out: number[] = [];
    for (let off = 0; off < padded.length; off += AES_BLOCK) {
      const block = padded.slice(off, off + AES_BLOCK);
      const enc = encryptBlock(block, roundKeys);
      if (trace && off / AES_BLOCK < MAX_TRACED_BLOCKS) {
        steps.push({
          key: 'steps.detail.block',
          params: { n: off / AES_BLOCK + 1 },
          lines: [bytesToHex(block), bytesToHex(enc)],
          details: aesBlockTrace(block, roundKeys, false),
        });
      }
      out.push(...enc);
    }
    steps.push({ key: 'steps.common.result', lines: [bytesToHex(out)] });
    return { output: bytesToHex(out), steps, warnings };
  }

  // ---- decrypt: the ciphertext side is always hex
  const bytes = hexToBytes(text, 'errors.invalidHex');
  if (bytes.length === 0) throw new AlgoError('errors.emptyText');
  if (bytes.length % AES_BLOCK !== 0) throw new AlgoError('errors.aesCipherLength');

  const raw: number[] = [];
  for (let off = 0; off < bytes.length; off += AES_BLOCK) {
    const block = bytes.slice(off, off + AES_BLOCK);
    const dec = decryptBlock(block, roundKeys);
    if (trace && off / AES_BLOCK < MAX_TRACED_BLOCKS) {
      steps.push({
        key: 'steps.detail.block',
        params: { n: off / AES_BLOCK + 1 },
        lines: [bytesToHex(block), bytesToHex(dec)],
        details: aesBlockTrace(block, roundKeys, true),
      });
    }
    raw.push(...dec);
  }
  const plain = noPadding ? raw : pkcs7Unpad(raw);
  const hex = bytesToHex(plain);
  const asText = bytesToText(hex);
  if (asText !== undefined) {
    steps.push({ key: 'steps.aes.decryptedText', lines: [asText] });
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

/** Decrypted bytes as readable text when possible. */
export function bytesToText(hex: string): string | undefined {
  try {
    const bytes = hexToBytes(hex, 'errors.invalidHex');
    if (bytes.length === 0) return undefined;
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
