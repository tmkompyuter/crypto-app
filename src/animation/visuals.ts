/** Picture-style animations per method. Pure logic: boards of cells with highlights. */
import { Step } from '../algorithms/types';
import { expandKey, INV_SBOX, SBOX } from '../algorithms/aes';
import { hexToBytes } from '../algorithms/text';
import { utf8Bytes } from '../algorithms/sha256';
import { messageToNumber } from '../algorithms/rsa';
import { MethodId, RunParams, deriveRsa } from '../methods/defs';
import { Frame } from './frames';

export interface Board {
  label?: string;
  cells: string[][];
  /** highlighted [row, column] pairs */
  hot?: [number, number][];
  small?: boolean;
}

const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const clean = (s: string) => s.toUpperCase().replace(/[^A-Z]/g, '');
const h2 = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

function maker(method: string) {
  const frames: Frame[] = [];
  let section = 0;
  return {
    frames,
    next: () => section++,
    add(boards: Board[], lines: string[] = [], kind?: string, params?: Record<string, string | number>) {
      const step: Step = kind
        ? { key: `anim.${kind}`, note: `anim.${kind}.note`, params }
        : { key: `methods.${method}`, note: `anim.${method}` };
      frames.push({ step, path: [], done: 0, lines, boards, section: -1 - section });
    },
  };
}

/** S-box as a 16×16 table with the looked-up cell marked. */
export function sboxBoard(value: number, inverse = false): Board {
  const d = '0123456789ABCDEF';
  const cells = [['', ...d], ...Array.from({ length: 16 }, (_, r) => [d[r], ...(inverse ? INV_SBOX : SBOX).slice(r * 16, r * 16 + 16).map(h2)])];
  const r = (value >> 4) + 1;
  const c = (value & 15) + 1;
  return { label: `S-box[${d[value >> 4]}][${d[value & 15]}]`, cells, hot: [[r, 0], [0, c], [r, c]], small: true };
}

function letters(m: ReturnType<typeof maker>, text: string, shifts: number[], decrypt: boolean) {
  let out = '';
  [...text].forEach((ch, i) => {
    const s = shifts[i % shifts.length];
    const from = A.indexOf(ch);
    const to = (from + (decrypt ? 26 - s : s)) % 26;
    out += A[to];
    const alphabet = chunk([...A], 13);
    const pos = (n: number): [number, number] => [Math.floor(n / 13), n % 13];
    const show = (hot: number, result: string): Board[] => [
      { cells: [[...text]], hot: [[0, i]], small: true },
      { cells: alphabet, hot: [pos(hot)], small: true },
      { cells: [[...result.padEnd(text.length, '·')]], small: true },
    ];
    m.next();
    m.add(show(from, out.slice(0, -1)), [`${ch} = ${from}`]);
    m.add(show(to, out), [`(${from} ${decrypt ? '−' : '+'} ${s}) mod 26 = ${to} → ${A[to]}`]);
  });
}

export function buildVisuals(id: MethodId, p: RunParams): Frame[] {
  const m = maker(id);
  const t = clean(p.text);

  if (id === 'caesar') letters(m, t, [(((Number(p.number) % 26) + 26) % 26)], p.decrypt);
  if (id === 'vigenere' || id === 'vernam') letters(m, t, [...clean(p.key)].map((c) => A.indexOf(c)), p.decrypt);

  if (id === 'playfair') {
    const sq = [...new Set((clean(p.key) + A).replace(/J/g, 'I'))];
    const x = p.decrypt ? t : t.replace(/J/g, 'I');
    let out = '';
    for (let i = 0; i < x.length; ) {
      const a = x[i];
      let b = x[i + 1] ?? 'X';
      // only encryption splits double letters; ciphertext is read in plain pairs
      if (a === b && !p.decrypt) { b = 'X'; i += 1; } else i += 2;
      const at = (ch: string): [number, number] => [Math.floor(sq.indexOf(ch) / 5), sq.indexOf(ch) % 5];
      const [ar, ac] = at(a);
      const [br, bc] = at(b);
      const d = p.decrypt ? 4 : 1;
      let res: [number, number][];
      let rule: string;
      if (ar === br) { res = [[ar, (ac + d) % 5], [br, (bc + d) % 5]]; rule = p.decrypt ? '←' : '→'; }
      else if (ac === bc) { res = [[(ar + d) % 5, ac], [(br + d) % 5, bc]]; rule = p.decrypt ? '↑' : '↓'; }
      else { res = [[ar, bc], [br, ac]]; rule = '▭'; }
      const pair = res.map(([r, c]) => sq[r * 5 + c]).join('');
      m.next();
      m.add([{ cells: chunk(sq, 5), hot: [at(a), at(b)] }], [`${a}${b}`, `= ${out}`], 'pfFind', { pair: a + b });
      out += pair;
      m.add([{ cells: chunk(sq, 5), hot: res }], [`${a}${b}  ${rule}  ${pair}`, `= ${out}`], ar === br ? 'pfRow' : ac === bc ? 'pfCol' : 'pfRect', { pair });
    }
  }

  if (id === 'railfence') {
    const n = Number(p.number);
    const rail = [...t].map((_, i) => { const k = i % (2 * n - 2); return k < n ? k : 2 * n - 2 - k; });
    // positions in reading order: rail by rail
    const order = Array.from({ length: n }, (_, r) => rail.map((v, i) => (v === r ? i : -1)).filter((i) => i >= 0)).flat();
    const grid = Array.from({ length: n }, () => Array<string>(t.length).fill('·'));
    const fill = p.decrypt ? order : [...t].map((_, i) => i);
    fill.forEach((col, k) => {
      grid[rail[col]][col] = t[p.decrypt ? k : col];
      m.add([{ cells: grid.map((r) => r.slice()), hot: [[rail[col], col]], small: true }]);
    });
    m.next();
    let out = '';
    (p.decrypt ? [...t].map((_, i) => i) : order).forEach((col) => {
      out += grid[rail[col]][col];
      m.add([{ cells: grid.map((r) => r.slice()), hot: [[rail[col], col]], small: true }], [`= ${out}`]);
    });
  }

  if (id === 'hill') {
    let k = p.matrix.map(Number);
    if (p.fill === 'columns') k = [k[0], k[2], k[1], k[3]];
    const mod = (v: number) => ((v % 26) + 26) % 26;
    if (p.decrypt) {
      const det = mod(k[0] * k[3] - k[1] * k[2]);
      const inv = Array.from({ length: 26 }, (_, i) => i).find((i) => (det * i) % 26 === 1) ?? 0;
      k = [k[3], -k[1], -k[2], k[0]].map((v) => mod(v * inv));
    }
    const x = t.length % 2 ? t + 'X' : t;
    let out = '';
    for (let i = 0; i < x.length; i += 2) {
      const v = [A.indexOf(x[i]), A.indexOf(x[i + 1])];
      m.next();
      for (let r = 0; r < 2; r++) {
        const sum = k[r * 2] * v[0] + k[r * 2 + 1] * v[1];
        out += A[sum % 26];
        m.add(
          [
            { label: 'K', cells: [[String(k[0]), String(k[1])], [String(k[2]), String(k[3])]], hot: [[r, 0], [r, 1]] },
            { label: `${x[i]}${x[i + 1]}`, cells: [[String(v[0])], [String(v[1])]], hot: [[0, 0], [1, 0]] },
          ],
          [`${k[r * 2]}·${v[0]} + ${k[r * 2 + 1]}·${v[1]} = ${sum}`, `${sum} mod 26 = ${sum % 26} → ${A[sum % 26]}`, `= ${out}`]
        );
      }
    }
  }

  if (id === 'aes') {
    const key = p.hexInput ? hexToBytes(p.key, 'errors.aesKeyLength') : utf8Bytes(p.key);
    const rk = expandKey(key);
    const words = rk.flatMap((r) => chunk(r, 4));
    const board = (upto: number, hot: number[]): Board => ({
      cells: words.slice(0, upto + 1).map((w, i) => [`W${i}`, ...w.map(h2)]).slice(Math.max(0, upto - 7)),
      hot: hot.flatMap((w) => [1, 2, 3, 4].map((c) => [w - Math.max(0, upto - 7), c] as [number, number])),
    });
    for (let i = 4; i < 44; i++) {
      m.next();
      if (i % 4 === 0) {
        const w = words[i - 1];
        const rot = [w[1], w[2], w[3], w[0]];
        const sub = rot.map((b) => SBOX[b]);
        m.add([board(i - 1, [i - 1])], [`RotWord: ${w.map(h2).join(' ')} → ${rot.map(h2).join(' ')}`], 'rot', { n: i });
        rot.forEach((b, j) => m.add([sboxBoard(b)], [`SubWord ${j + 1}/4: ${h2(b)} → ${h2(sub[j])}`], 'subWord', { n: i }));
        const rcon = words[i][0] ^ words[i - 4][0] ^ sub[0];
        m.add([board(i, [i - 4, i])], [`W${i} = SubWord ⊕ Rcon(${h2(rcon)}) ⊕ W${i - 4}`], 'rcon', { n: i });
      } else {
        m.add([board(i, [i - 4, i - 1, i])], [`W${i} = W${i - 4} ⊕ W${i - 1}`], 'xorWord', { n: i });
      }
    }
  }

  if (id === 'rsa' || id === 'elgamal') {
    const power = (label: string, base: bigint, exp: bigint, mod: bigint) => {
      const rows: string[][] = [['bit', 'result', 'base']];
      let r = 1n;
      let b = base % mod;
      m.next();
      for (let e = exp; e > 0n; e >>= 1n) {
        const bit = e & 1n;
        if (bit) r = (r * b) % mod;
        rows.push([String(bit), String(r), String(b)]);
        m.add([{ label: `${label} = ${base}^${exp} mod ${mod}`, cells: rows.slice(), hot: [[rows.length - 1, 0], [rows.length - 1, 1]] }],
          [bit ? `1 → result × ${b} mod ${mod} = ${r}` : `0 → result = ${r}`]);
        b = (b * b) % mod;
      }
      return r;
    };
    if (id === 'rsa') {
      const k = p.rsa.p && p.rsa.q && (!p.rsa.n || !p.rsa.d) ? deriveRsa(p.rsa.p, p.rsa.q, p.rsa.e) : p.rsa;
      const exp = BigInt(p.decrypt ? p.rsa.d || k.d : p.rsa.e);
      power(p.decrypt ? 'm' : 'c', messageToNumber(p.rsa.message || p.text), exp, BigInt(p.rsa.n || k.n));
    } else {
      const [P, g, x, k] = p.matrix.map((v) => BigInt(v || '0'));
      const y = power('y', g, x, P);
      if (p.decrypt) {
        const [c1, c2] = p.text.trim().split(/[\s,;]+/).map((v) => BigInt(v));
        const s = power('s', c1, x, P);
        const inv = power('s⁻¹', s, P - 2n, P);
        m.add([{ cells: [['c2', 's⁻¹', 'm'], [String(c2), String(inv), String((c2 * inv) % P)]], hot: [[1, 2]] }]);
      } else {
        const msg = BigInt(p.text.trim());
        const c1 = power('c1', g, k, P);
        const s = power('s', y, k, P);
        m.add([{ cells: [['c1', 'c2'], [String(c1), String((msg * s) % P)]], hot: [[1, 0], [1, 1]] }], [`c2 = ${msg} × ${s} mod ${P}`]);
      }
    }
  }

  return m.frames;
}

/** SHA-256 registers and Blowfish halves are drawn from their own calculation traces. */
export function traceVisuals(id: MethodId, steps: Step[]): Frame[] {
  const m = maker(id);
  if (id === 'sha256') {
    const rounds = steps.find((s) => s.details)?.details?.[1]?.details ?? [];
    rounds.forEach((round, i) => {
      const before = round.details![0].lines!.map((l) => l.slice(-8));
      const out = round.details![7].lines!.map((l) => l.slice(-8));
      const table = (hot: [number, number][]): Board[] => [
        { label: `${i + 1} / 64`, cells: [...'abcdefgh'].map((n, r) => [n, before[r], '→', out[r]]), hot },
      ];
      m.next();
      m.add(table([0, 1, 2, 4, 5, 6].map((r) => [r, 1])), ['b←a  c←b  d←c  f←e  g←f  h←g']);
      m.add(table([0, 1, 2, 4, 5, 6].map((r) => [r + 1, 3])), ['b←a  c←b  d←c  f←e  g←f  h←g']);
      m.add(table([[0, 3]]), [`a = T1 + T2 = ${out[0]}`]);
      m.add(table([[4, 3]]), [`e = d + T1 = ${out[4]}`]);
    });
  }
  if (id === 'blowfish') {
    const block = steps.find((s) => s.details);
    (block?.details ?? []).forEach((round, i) => {
      const lr = round.lines?.[0].match(/[0-9A-F]{8}/g);
      const calc = round.details?.[0].lines;
      if (!lr || !calc || lr.length < 2) return;
      m.next();
      calc.forEach((line, j) =>
        m.add([{ label: `${i + 1} / 16`, cells: [['L', 'R'], [lr[0], lr[1]]], hot: j < 1 ? [[1, 0]] : [[1, 1]] }], calc.slice(0, j + 1))
      );
    });
  }
  return m.frames;
}
