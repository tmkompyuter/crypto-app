/**
 * RSA with small school-level numbers.
 * Keys are built from two primes p, q and a public exponent e.
 * All arithmetic is BigInt; the step trace shows n, φ(n), d and the
 * square-and-multiply exponentiation.
 */
import { AlgoError, AlgoResult, Step, Warning } from './types';
import { utf8Bytes } from './sha256';

export interface RsaPublicKey {
  n: bigint;
  e: bigint;
}

export interface RsaPrivateKey {
  n: bigint;
  d: bigint;
}

export interface RsaKeyPair {
  p: bigint;
  q: bigint;
  e: bigint;
  d: bigint;
  n: bigint;
  phi: bigint;
}

function egcd(a: bigint, b: bigint): [bigint, bigint, bigint] {
  if (b === 0n) return [a, 1n, 0n];
  const [g, x, y] = egcd(b, a % b);
  return [g, y, x - (a / b) * y];
}

/** Modular inverse of a mod m, or null. */
export function bigModInverse(a: bigint, m: bigint): bigint | null {
  const [g, x] = egcd(((a % m) + m) % m, m);
  if (g !== 1n) return null;
  return ((x % m) + m) % m;
}

export function bigModPow(
  base: bigint,
  exp: bigint,
  mod: bigint
): { value: bigint; steps: string[] } {
  const steps: string[] = [];
  let result = 1n;
  let b = base % mod;
  let e = exp;
  steps.push(`base=${b}, exp=${e}, mod=${mod}`);
  while (e > 0n) {
    if (e & 1n) {
      result = (result * b) % mod;
      steps.push(`bit 1 → result = result·base mod m = ${result}`);
    } else {
      steps.push('bit 0 → result unchanged');
    }
    b = (b * b) % mod;
    steps.push(`base = base² mod m = ${b}`);
    e >>= 1n;
  }
  return { value: result, steps };
}

export function isPrime(n: bigint): boolean {
  if (n < 2n) return false;
  if (n % 2n === 0n) return n === 2n;
  for (let i = 3n; i * i <= n; i += 2n) if (n % i === 0n) return false;
  return true;
}

/** Build a key pair from p, q, e. Throws AlgoError on invalid input. */
export function rsaGenerateKeyPair(
  p: bigint,
  q: bigint,
  e: bigint
): RsaKeyPair {
  if (p <= 1n || q <= 1n) throw new AlgoError('errors.rsaPrimeTooSmall');
  if (!isPrime(p) || !isPrime(q)) throw new AlgoError('errors.rsaNotPrime');
  if (p === q) throw new AlgoError('errors.rsaSamePrimes');
  const n = p * q;
  const phi = (p - 1n) * (q - 1n);
  if (e <= 1n || e >= phi) throw new AlgoError('errors.rsaBadExponent');
  if (gcdBig(e, phi) !== 1n) {
    throw new AlgoError('errors.rsaExponentNotCoprime');
  }
  const d = bigModInverse(e, phi);
  if (d === null) throw new AlgoError('errors.rsaExponentNotCoprime');
  return { p, q, e, d, n, phi };
}

export function gcdBig(a: bigint, b: bigint): bigint {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) {
    const t = b;
    b = a % b;
    a = t;
  }
  return a;
}

export function parseBigInt(value: string, errKey: string): bigint {
  const s = value.trim();
  if (!/^\d+$/.test(s)) throw new AlgoError(errKey);
  return BigInt(s);
}

/** Text → BigInt (falls back to UTF-8 bytes as a big-endian integer). */
export function messageToNumber(message: string): bigint {
  const trimmed = message.trim();
  if (/^\d+$/.test(trimmed)) return BigInt(trimmed);
  const bytes = utf8Bytes(message);
  if (bytes.length === 0) throw new AlgoError('errors.emptyText');
  let hex = '';
  for (const b of bytes) hex += b.toString(16).padStart(2, '0');
  return BigInt('0x' + hex);
}

export interface RsaOptions {
  /** true = decrypt with d, false = encrypt with e */
  decrypt: boolean;
}

/**
 * RSA encrypt / decrypt.
 * `key` supplies n plus either e (encrypt) or d (decrypt).
 */
export function rsa(
  message: string,
  key: { n: string | bigint; e?: string | bigint; d?: string | bigint },
  opts: RsaOptions
): AlgoResult {
  const n = typeof key.n === 'bigint' ? key.n : parseBigInt(key.n, 'errors.rsaBadNumber');
  const expRaw = opts.decrypt ? key.d : key.e;
  if (expRaw === undefined || expRaw === '') {
    throw new AlgoError(
      opts.decrypt ? 'errors.rsaMissingD' : 'errors.rsaMissingE'
    );
  }
  const exp =
    typeof expRaw === 'bigint' ? expRaw : parseBigInt(expRaw, 'errors.rsaBadNumber');
  if (n < 3n) throw new AlgoError('errors.rsaBadNumber');
  if (exp < 1n) throw new AlgoError('errors.rsaBadNumber');

  const m = messageToNumber(message);
  if (m >= n) throw new AlgoError('errors.rsaMessageTooBig', { n: n.toString() });

  const steps: Step[] = [];
  steps.push({
    key: opts.decrypt ? 'steps.rsa.setupDecrypt' : 'steps.rsa.setupEncrypt',
    params: { n: n.toString(), exp: exp.toString() },
    lines: [`m = ${m.toString()}`],
  });

  const pow = bigModPow(m, exp, n);
  steps.push({ key: 'steps.rsa.pow', lines: pow.steps });
  const out = pow.value;
  steps.push({
    key: opts.decrypt ? 'steps.rsa.plain' : 'steps.rsa.cipher',
    lines: [`${out.toString()}`],
  });

  const warnings: Warning[] = [];
  if (n < 1000000n) warnings.push({ key: 'warn.rsaSmallNumbers' });

  // a decrypted value may be transportable text (UTF-8 bytes)
  let textOut: string | undefined;
  if (opts.decrypt) {
    try {
      const hex = out.toString(16).padStart(2, '0');
      const even = hex.length % 2 ? '0' + hex : hex;
      const bytes: number[] = [];
      for (let i = 0; i < even.length; i += 2) {
        bytes.push(parseInt(even.slice(i, i + 2), 16));
      }
      const decoded = BufferFromBytes(bytes);
      if (/^[\x20-\x7E\u00A0-\uFFFF]+$/.test(decoded)) textOut = decoded;
    } catch {
      textOut = undefined;
    }
  }

  return {
    output: out.toString(),
    steps,
    warnings,
    ...(textOut ? { info: { key: 'info.rsaText', params: { text: textOut } } } : {}),
  };
}

/** Show the full key-setup arithmetic for the Steps screen. */
export function rsaKeySteps(p: bigint, q: bigint, e: bigint): AlgoResult {
  const kp = rsaGenerateKeyPair(p, q, e);
  const steps: Step[] = [
    { key: 'steps.rsa.p', params: { p: p.toString(), q: q.toString() } },
    { key: 'steps.rsa.n', lines: [`n = ${p} · ${q} = ${kp.n}`] },
    {
      key: 'steps.rsa.phi',
      lines: [`φ(n) = (${p}−1)·(${q}−1) = ${kp.phi}`],
    },
    { key: 'steps.rsa.d', lines: [`d = e⁻¹ mod φ(n) = ${kp.d}`] },
    {
      key: 'steps.rsa.publicKey',
      lines: [`(${kp.n}, ${kp.e})`],
    },
    { key: 'steps.rsa.privateKey', lines: [`(${kp.n}, ${kp.d})`] },
  ];
  return {
    output: JSON.stringify({
      n: kp.n.toString(),
      e: kp.e.toString(),
      d: kp.d.toString(),
      phi: kp.phi.toString(),
    }),
    steps,
    warnings: (kp.n < 1000000n ? [{ key: 'warn.rsaSmallNumbers' }] : []) as Warning[],
  };
}

/** Decode UTF-8 bytes without assuming a global TextDecoder. */
function BufferFromBytes(bytes: number[]): string {
  let out = '';
  let i = 0;
  while (i < bytes.length) {
    const b = bytes[i];
    let cp = 0;
    if (b < 0x80) {
      cp = b;
      i += 1;
    } else if ((b & 0xe0) === 0xc0) {
      cp = ((b & 0x1f) << 6) | (bytes[i + 1] & 0x3f);
      i += 2;
    } else if ((b & 0xf0) === 0xe0) {
      cp = ((b & 0x0f) << 12) | ((bytes[i + 1] & 0x3f) << 6) | (bytes[i + 2] & 0x3f);
      i += 3;
    } else {
      cp =
        ((b & 0x07) << 18) |
        ((bytes[i + 1] & 0x3f) << 12) |
        ((bytes[i + 2] & 0x3f) << 6) |
        (bytes[i + 3] & 0x3f);
      i += 4;
    }
    out += String.fromCodePoint(cp);
  }
  return out;
}
