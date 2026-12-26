/** ElGamal with small school-level numbers. */
import { AlgoError, AlgoResult, Step } from './types';
import { bigModInverse, bigModPow, isPrime, parseBigInt } from './rsa';

export function elgamal(input: string, keys: string[], decrypt: boolean): AlgoResult {
  const num = (v: string) => parseBigInt(v, 'errors.elgamalNumber');
  const p = num(keys[0]);
  // the primality test is trial division, so p is limited
  if (p < 5n || p > 1000000000000n || !isPrime(p)) throw new AlgoError('errors.elgamalPrime');
  const g = num(keys[1]);
  const x = num(keys[2]);
  if (g < 2n || g >= p || x < 1n || x > p - 2n) throw new AlgoError('errors.elgamalRange');
  const y = bigModPow(g, x, p);
  const steps: Step[] = [
    { key: 'steps.elg.public', lines: [`y = g^x mod p = ${g}^${x} mod ${p} = ${y.value}`], details: [{ key: 'steps.detail.calc', lines: y.steps }] },
  ];
  const power = (key: string, label: string, base: bigint, exp: bigint) => {
    const r = bigModPow(base, exp, p);
    steps.push({ key, lines: [`${label} = ${base}^${exp} mod ${p} = ${r.value}`], details: [{ key: 'steps.detail.calc', lines: r.steps }] });
    return r.value;
  };
  if (!decrypt) {
    const m = num(input);
    const k = num(keys[3]);
    if (m >= p || k < 1n || k > p - 2n) throw new AlgoError('errors.elgamalRange');
    const c1 = power('steps.elg.c1', 'c1', g, k);
    const s = power('steps.elg.shared', 's', y.value, k);
    const c2 = (m * s) % p;
    steps.push({ key: 'steps.elg.c2', lines: [`c2 = m · s mod p = ${m} · ${s} mod ${p} = ${c2}`] });
    return { output: `${c1}, ${c2}`, steps };
  }
  const parts = input.trim().split(/[\s,;]+/);
  if (parts.length !== 2) throw new AlgoError('errors.elgamalCipher');
  const c1 = num(parts[0]);
  const c2 = num(parts[1]);
  if (c1 < 1n || c1 >= p || c2 >= p) throw new AlgoError('errors.elgamalRange');
  const s = power('steps.elg.shared', 's', c1, x);
  const inv = bigModInverse(s, p)!;
  const m = (c2 * inv) % p;
  steps.push({ key: 'steps.elg.plain', lines: [`s⁻¹ = ${inv}`, `m = c2 · s⁻¹ mod p = ${c2} · ${inv} mod ${p} = ${m}`] });
  return { output: m.toString(), steps };
}
