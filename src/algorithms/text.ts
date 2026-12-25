/** Alphabet / text helpers shared by the classical ciphers (A–Z only). */
import { AlgoError } from './types';

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export interface NormalizedText {
  /** Uppercased text reduced to A–Z */
  text: string;
  /** Letters outside A–Z that were removed (for the user warning) */
  removed: string[];
}

function isUnicodeLetter(ch: string): boolean {
  return /\p{L}/u.test(ch);
}

/**
 * Uppercase the input, keep only A–Z.
 * Non-letter characters (spaces, digits, punctuation) are dropped silently;
 * *letters* outside A–Z (e.g. Turkmen ä/ö, Cyrillic ж) are recorded so the UI
 * can warn the user that the cipher alphabet is A–Z (English).
 */
export function normalizeLetters(input: string): NormalizedText {
  const removed: string[] = [];
  let out = '';
  for (const ch of input) {
    const up = ch.toUpperCase();
    if (up.length === 1 && up >= 'A' && up <= 'Z') {
      out += up;
    } else if (isUnicodeLetter(ch)) {
      if (!removed.includes(ch)) removed.push(ch);
    }
    // non-letters: dropped silently
  }
  return { text: out, removed };
}

/** Normalize a key made of letters (same rules as text). */
export function normalizeKey(input: string): NormalizedText {
  return normalizeLetters(input);
}

/** Always-positive modulo. */
export function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/** Greatest common divisor (non-negative). */
export function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) {
    const t = b;
    b = a % b;
    a = t;
  }
  return a;
}

/** Modular inverse of a mod m, or null when it does not exist. */
export function modInverse(a: number, m: number): number | null {
  a = mod(a, m);
  let old_r = a;
  let r = m;
  let old_s = 1;
  let s = 0;
  while (r !== 0) {
    const q = Math.floor(old_r / r);
    const tmpR = r;
    r = old_r - q * r;
    old_r = tmpR;
    const tmpS = s;
    s = old_s - q * s;
    old_s = tmpS;
  }
  if (old_r !== 1) return null;
  return mod(old_s, m);
}

/** Hex string -> bytes. Throws AlgoError(errKey) on invalid characters. */
export function hexToBytes(hex: string, errKey: string): number[] {
  const clean = hex.replace(/\s+/g, '');
  if (clean.length % 2 !== 0) {
    throw new AlgoError(errKey, { reason: 'odd' });
  }
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 2) {
    const pair = clean.slice(i, i + 2);
    if (!/^[0-9a-fA-F]{2}$/.test(pair)) {
      throw new AlgoError('errors.invalidHex', { ch: pair });
    }
    bytes.push(parseInt(pair, 16));
  }
  return bytes;
}

/** Bytes -> uppercase hex string. */
export function bytesToHex(bytes: number[] | Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}
