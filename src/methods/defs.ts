/**
 * Method registry: pure data + a `run` function per method.
 * The UI only renders fields based on these definitions, so algorithms stay
 * completely independent from React Native.
 */
import { AlgoResult } from '../algorithms/types';
import { caesar } from '../algorithms/caesar';
import { vigenere } from '../algorithms/vigenere';
import { vernam } from '../algorithms/vernam';
import { playfair } from '../algorithms/playfair';
import { hill, FillMode } from '../algorithms/hill';
import { railFence } from '../algorithms/railfence';
import { aes128 } from '../algorithms/aes';
import { blowfish, blowfishNoKeyDemo } from '../algorithms/blowfish';
import { rsa, rsaGenerateKeyPair, rsaKeySteps } from '../algorithms/rsa';
import { elgamal } from '../algorithms/elgamal';
import { sha256Compare } from '../algorithms/sha256';
import { AlgoError } from '../algorithms/types';

export type Category = 'classical' | 'modern' | 'publickey' | 'hash';
export type MethodId =
  | 'caesar'
  | 'vigenere'
  | 'vernam'
  | 'playfair'
  | 'hill'
  | 'railfence'
  | 'aes'
  | 'blowfish'
  | 'rsa'
  | 'elgamal'
  | 'sha256';

export type FieldKind = 'none' | 'number' | 'textKey' | 'matrix' | 'rsa' | 'elgamal' | 'hash';

export interface MethodDef {
  id: MethodId;
  category: Category;
  titleKey: string;
  descKey: string;
  field: FieldKind;
  hasDecrypt: boolean;
  /** sample values used by the "Example" button */
  example: {
    text: string;
    key?: string;
    number?: string;
    matrix?: [string, string, string, string];
    rsa?: { p: string; q: string; e: string };
  };
  run: (p: RunParams) => AlgoResult;
}

export interface RunParams {
  text: string;
  key: string;
  decrypt: boolean;
  number: string;
  matrix: [string, string, string, string];
  fill: FillMode;
  hexInput: boolean;
  compare: string;
  rsa: { p: string; q: string; e: string; n: string; d: string; message: string };
}

const emptyRsa = { p: '', q: '', e: '', n: '', d: '', message: '' };

export const METHODS: MethodDef[] = [
  {
    id: 'caesar',
    category: 'classical',
    titleKey: 'methods.caesar',
    descKey: 'methods.caesar.desc',
    field: 'number',
    hasDecrypt: true,
    example: { text: 'CRYPTOGRAPHICMETHOD', number: '7' },
    run: (p) => {
      if (!p.number.trim()) throw new AlgoError('errors.invalidShift');
      return caesar(p.text, Number(p.number), p.decrypt);
    },
  },
  {
    id: 'vigenere',
    category: 'classical',
    titleKey: 'methods.vigenere',
    descKey: 'methods.vigenere.desc',
    field: 'textKey',
    hasDecrypt: true,
    example: { text: 'ATTACKATDAWN', key: 'LEMON' },
    run: (p) => vigenere(p.text, p.key, p.decrypt),
  },
  {
    id: 'vernam',
    category: 'classical',
    titleKey: 'methods.vernam',
    descKey: 'methods.vernam.desc',
    field: 'textKey',
    hasDecrypt: true,
    example: { text: 'HELLO', key: 'XMCKL' },
    run: (p) => vernam(p.text, p.key, p.decrypt),
  },
  {
    id: 'playfair',
    category: 'classical',
    titleKey: 'methods.playfair',
    descKey: 'methods.playfair.desc',
    field: 'textKey',
    hasDecrypt: true,
    example: { text: 'CRYPTOGRAPHY', key: 'EASY' },
    run: (p) => playfair(p.text, p.key, p.decrypt),
  },
  {
    id: 'hill',
    category: 'classical',
    titleKey: 'methods.hill',
    descKey: 'methods.hill.desc',
    field: 'matrix',
    hasDecrypt: true,
    // det = 9·7 − 4·5 = 43 ≡ 17 (mod 26) and gcd(17, 26) = 1 → invertible
    example: { text: 'GOAL', matrix: ['9', '4', '5', '7'] },
    run: (p) => {
      const nums = p.matrix.map((v) => Number(v));
      if (nums.some((n) => !Number.isFinite(n))) {
        throw new AlgoError('errors.hillKeyFormat');
      }
      return hill(p.text, nums, p.fill, p.decrypt);
    },
  },
  {
    id: 'railfence',
    category: 'classical',
    titleKey: 'methods.railfence',
    descKey: 'methods.railfence.desc',
    field: 'number',
    hasDecrypt: true,
    example: { text: 'WEARETHEBESTSTUDENTS', number: '2' },
    run: (p) => railFence(p.text, Number(p.number), p.decrypt),
  },
  {
    id: 'aes',
    category: 'modern',
    titleKey: 'methods.aes',
    descKey: 'methods.aes.desc',
    field: 'textKey',
    hasDecrypt: true,
    example: { text: 'CRYPTOGRAPHY', key: '0123456789abcdef' },
    run: (p) =>
      aes128(p.text, p.key, p.decrypt, {
        hexInput: p.hexInput,
        trace: true,
      }),
  },
  {
    id: 'blowfish',
    category: 'modern',
    titleKey: 'methods.blowfish',
    descKey: 'methods.blowfish.desc',
    field: 'textKey',
    hasDecrypt: true,
    example: { text: 'SECRET', key: 'mykey' },
    // no key + hex input + encrypt = course demo with the initial P-array
    run: (p) =>
      !p.key && p.hexInput && !p.decrypt
        ? blowfishNoKeyDemo(p.text)
        : blowfish(p.text, p.key, p.decrypt, {
            hexInput: p.hexInput,
            trace: true,
          }),
  },
  {
    id: 'rsa',
    category: 'publickey',
    titleKey: 'methods.rsa',
    descKey: 'methods.rsa.desc',
    field: 'rsa',
    hasDecrypt: true,
    example: { text: '65', rsa: { p: '61', q: '53', e: '17' } },
    run: (p) => {
      const { p: P, q: Q, e, message } = p.rsa;
      let { n, d } = p.rsa;
      const msg = message || p.text;
      // derive the key pair from p, q, e when given, and show those steps
      let keySteps: AlgoResult['steps'] = [];
      if (P && Q && e && (!n || !d)) {
        const pair = deriveRsa(P, Q, e);
        if (!n || n === pair.n) {
          n = pair.n;
          d = d || pair.d;
          keySteps = rsaKeySteps(BigInt(P), BigInt(Q), BigInt(e)).steps;
        }
      }
      if (!n) throw new AlgoError('errors.rsaBadNumber');
      const res = rsa(msg, { n, e, d }, { decrypt: p.decrypt });
      return { ...res, steps: [...keySteps, ...res.steps] };
    },
  },
  {
    id: 'elgamal',
    category: 'publickey',
    titleKey: 'methods.elgamal',
    descKey: 'methods.elgamal.desc',
    field: 'elgamal',
    hasDecrypt: true,
    // the four "matrix" fields hold p, g, x, k
    example: { text: '100', matrix: ['467', '2', '127', '213'] },
    run: (p) => elgamal(p.text, p.matrix, p.decrypt),
  },
  {
    id: 'sha256',
    category: 'hash',
    titleKey: 'methods.sha256',
    descKey: 'methods.sha256.desc',
    field: 'hash',
    hasDecrypt: false,
    example: { text: 'abc' },
    run: (p) => sha256Compare(p.text, p.compare),
  },
];

export function methodsByCategory(category: Category): MethodDef[] {
  return METHODS.filter((m) => m.category === category);
}

export function methodById(id: MethodId): MethodDef | undefined {
  return METHODS.find((m) => m.id === id);
}

/** Helper for the RSA screen: build n and d from p, q, e. */
export function deriveRsa(p: string, q: string, e: string) {
  const kp = rsaGenerateKeyPair(BigInt(p || '0'), BigInt(q || '0'), BigInt(e || '0'));
  return { n: kp.n.toString(), d: kp.d.toString() };
}

export { emptyRsa };
